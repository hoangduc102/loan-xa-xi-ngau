// Draws a fighter: placement, sticker outline, and the character's own art on top.

import { CHARS, type CharId } from './chars/index.ts';
import { ATTACK, type Fighter } from '../game/types.ts';
import { moveOf, scaleOf } from '../game/sim.ts';
import { C, INK_W, STICKER_W, type Mood, type Pen, type Rig } from './contracts.ts';
import { drawHat } from './hats.ts';
import { placeFighter, type Placed } from './rig.ts';

type G = CanvasRenderingContext2D;

/** See Pen in contracts.ts. One instance is reused for every fighter and both passes. */
class StickerPen implements Pen {
  private g!: G;
  private sticker = false;
  private flash = false;
  private rim: string = C.cream;

  begin(g: G, sticker: boolean, flash: boolean, rim: string = C.cream): void {
    this.g = g;
    this.rim = rim;
    this.sticker = sticker;
    this.flash = flash;
    g.lineJoin = 'round';
    g.lineCap = 'round';
  }

  shape(fill: string, path: (g: G) => void, ink: number = INK_W): void {
    const g = this.g;
    g.beginPath();
    path(g);
    if (this.sticker) {
      g.strokeStyle = this.rim;
      g.lineWidth = STICKER_W;
      g.stroke();
      return;
    }
    g.fillStyle = this.flash ? '#fff' : fill;
    g.fill();
    if (ink > 0) {
      g.strokeStyle = C.ink;
      g.lineWidth = ink;
      g.stroke();
    }
  }

  tube(color: string, width: number, points: readonly (readonly [number, number])[], ink: number = INK_W): void {
    const g = this.g;
    g.beginPath();
    g.moveTo(points[0]![0], points[0]![1]);
    if (points.length === 3) g.quadraticCurveTo(points[1]![0], points[1]![1], points[2]![0], points[2]![1]);
    else for (let i = 1; i < points.length; i++) g.lineTo(points[i]![0], points[i]![1]);
    if (this.sticker) {
      g.strokeStyle = this.rim;
      g.lineWidth = width + STICKER_W;
      g.stroke();
      return;
    }
    g.strokeStyle = C.ink;
    g.lineWidth = width + ink;
    g.stroke();
    g.strokeStyle = this.flash ? '#fff' : color;
    g.lineWidth = Math.max(0.5, width - ink);
    g.stroke();
  }

  detail(draw: (g: G) => void): void {
    if (this.sticker || this.flash) return;
    this.g.save();
    draw(this.g);
    this.g.restore();
  }

  at(x: number, y: number, rot: number, draw: () => void, sx = 1, sy = sx): void {
    const g = this.g;
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    draw();
    g.restore();
  }
}

const pen = new StickerPen();
const PIVOT = -36; // spins and leans turn around the middle of the body

function place(g: G, p: Placed, face: number, k: number): void {
  g.scale(face * k, k);
  g.translate(0, p.lift + PIVOT);
  g.rotate(p.rot);
  // A spin passes through zero width; a character is never as thin as paper.
  const sx = Math.abs(p.sx) < 0.42 ? (p.sx < 0 ? -0.42 : 0.42) : p.sx;
  g.scale(sx, p.sy);
  g.translate(0, -PIVOT);
}

export interface FighterLook {
  t: number; // seconds
  sub: number; // fraction of a tick since the last simulated one
  won: boolean;
  hat: number;
  /** Colour of the cut edge. Things are cut out white; fighters in the colour of their player. */
  rim: string;
  /** Draws the found weapon in hand: 0 hammer, 1 pan, 2 rod, 3 water pistol. */
  weapon: (g: G, kind: number, t: number) => void;
}

/** World space: draws the fighter at (x, y). */
export function drawFighter(g: G, f: Fighter, x: number, y: number, look: FighterLook): void {
  // Blink while invulnerable after a respawn.
  if (f.inv > 0 && Math.floor(f.inv / 5) % 2 === 0) g.globalAlpha = 0.55;
  const art = CHARS[f.char];
  const p = placeFighter(f, look.t, look.sub, look.won);
  const shiver = f.stop > 0 && f.act !== ATTACK ? (f.stop % 2 ? 4 : -4) : 0;
  const flash = f.stop > 9 && f.act !== ATTACK;

  g.save();
  g.translate(x + shiver, y);
  place(g, p, f.face, scaleOf(f));
  const r = p.rig;
  for (let pass = 0; pass < 2; pass++) {
    pen.begin(g, pass === 0, flash, look.rim);
    art.draw(pen, r);
    if (look.hat) drawHat(pen, look.hat, f.char, r);
  }
  if (r.armed) {
    g.save();
    g.translate(r.pf[0], r.pf[1]);
    g.rotate(weaponAngle(r));
    look.weapon(g, f.weapon, look.t);
    g.restore();
  }
  g.restore();

  if (f.act === ATTACK && f.move !== 8) {
    const m = moveOf(f);
    for (const h of m.hits) {
      if (f.af < h.a || f.af > h.b + 2) continue;
      g.save();
      g.translate(x, y);
      g.scale(f.face * scaleOf(f), scaleOf(f));
      g.lineJoin = g.lineCap = 'round';
      art.strike(g, r, h, m);
      g.restore();
      break;
    }
  }
  g.globalAlpha = 1;
}

function weaponAngle(r: Rig): number {
  if (r.move !== 8 || r.pose === 'aim') return r.pose === 'aim' ? 1.57 : 0.35 + Math.sin(r.t * 3) * 0.05;
  if (r.wind < 0.65) return 0.35 - (r.wind / 0.65) * 1.5;
  if (r.wind < 1) return -1.15 + ((r.wind - 0.65) / 0.35) * 2.9;
  return 1.75;
}

const still: Rig = {
  head: [2, -58], headRot: 0, body: [0, -24], pf: [20, -25], pb: [-18, -25], ff: [10, -3], fb: [-10, -3],
  mood: 'idle', t: 0, run: 0, air: false, vy: 0, pose: null, move: -1, wind: 0, hit: 0, charge: 0, armed: false,
};

/** Fills a canvas with a standing character, for the menu, HUD and result. */
export function drawPortrait(canvas: HTMLCanvasElement, char: CharId, mood: Mood, t: number, hat = 0, bust = false): void {
  const g = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  const b = Math.sin(t * 3.1);
  const hop = mood === 'win' ? Math.abs(Math.sin(t * 6)) : 0;
  const rig: Rig = {
    ...still, t, mood: mood === 'idle' && (t * 0.31) % 1 < 0.045 ? 'blink' : mood,
    head: [2, -58 + b * 1.1],
    headRot: mood === 'win' ? Math.sin(t * 6) * 0.14 : mood === 'sad' ? 0.12 : 0,
    pf: mood === 'win' ? [26, -70 - hop * 10] : [20, -25 + b],
    pb: mood === 'win' ? [-26, -70 - hop * 10] : [-18, -25 + b],
  };
  // The tallest hats and hair reach about 130 units; the bust crops to the head.
  const k = bust ? h / 92 : Math.min(h / (mood === 'win' ? 158 : 140), w / 104);
  g.translate(w / 2 - 2 * k, bust ? h * 1.16 : h - 9 * k - hop * 10 * k);
  g.scale(k, k);
  for (let pass = 0; pass < 2; pass++) {
    pen.begin(g, pass === 0, false);
    CHARS[char].draw(pen, rig);
    if (hat) drawHat(pen, hat, char, rig);
  }
}
