// Tút Cơm: an old household rice cooker that learned to walk. The pot is the head.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const POT = '#FFF3DC';
const SHADE = '#F1D9C0';
const MINT = '#74DDB9';
const DEEP = '#43B793';
const PALE = '#BDF5E0';
const CORAL = '#FF6F61';
const STEEL = '#D8CDEC';
const RUBBER = '#8565A8';
const SCREEN = '#38204A';
const GLOW = '#C9FFEC';
const AMBER = '#FFD95E';
const WOOD = '#EBAE74';
const WATER = '#8ADCF7';

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function stroke(g: G, w: number, color: string, path: () => void): void {
  g.beginPath();
  path();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

function blob(g: G, color: string, x: number, y: number, rx: number, ry = rx, rot = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fillStyle = color;
  g.fill();
}

function inked(g: G, fill: string, w: number, path: () => void): void {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = w;
  g.stroke();
}

function cloudPath(g: G, x: number, y: number, s: number, turn: number): void {
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TAU;
    g.arc(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.58, s * 0.48, a - 1.45, a + 1.45);
  }
  g.closePath();
}

function dropPath(g: G, x: number, y: number, s: number): void {
  g.moveTo(x, y - s * 1.7);
  g.quadraticCurveTo(x + s * 1.1, y - s * 0.2, x + s, y + s * 0.3);
  g.arc(x, y + s * 0.3, s, 0, Math.PI);
  g.quadraticCurveTo(x - s * 1.1, y - s * 0.2, x, y - s * 1.7);
}

function flower(g: G, x: number, y: number, s: number, petal: string): void {
  g.fillStyle = petal;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    g.arc(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.5, a, a + TAU);
  }
  g.fill();
  blob(g, C.mung, x, y, s * 0.4);
}

// ---- face ------------------------------------------------------------------------------------

const EYES = [[-6.5, 1], [19.5, 0.92]] as const; // x, width
const EY = -7;
const MX = 6.5; // mouth centre
const MY = 13;

function screenFace(g: G, r: Rig): void {
  const { t, mood } = r;
  g.lineCap = g.lineJoin = 'round';
  // One slanted reflection on the glass
  g.beginPath();
  g.moveTo(24, -19.5);
  g.lineTo(29, -18.5);
  g.lineTo(17, 5);
  g.lineTo(9, 5);
  g.closePath();
  g.fillStyle = '#4D3263';
  g.fill();

  for (const [x, w] of EYES) {
    const s = x < MX ? 1 : -1;
    switch (mood) {
      case 'idle':
        blob(g, '#4F9C93', x, EY, 11 * w, 11.6);
        blob(g, GLOW, x, EY, 9.4 * w, 10);
        blob(g, SCREEN, x + 1.4, EY + 0.6, 6.6 * w, 7.4);
        blob(g, DEEP, x + 1.4, EY + 4.6, 4 * w, 2.6);
        blob(g, '#fff', x - 0.9, EY - 2.6, 3, 3.3);
        blob(g, '#fff', x + 4 * w, EY + 2.8, 1.5);
        break;
      case 'blink':
        stroke(g, 4, GLOW, () => { g.moveTo(x - 7, EY); g.quadraticCurveTo(x, EY + 6.5, x + 7, EY); });
        break;
      case 'win':
        stroke(g, 4.6, GLOW, () => { g.moveTo(x - 7, EY + 4.5); g.quadraticCurveTo(x, EY - 11, x + 7, EY + 4.5); });
        break;
      case 'atk':
        // Lids slant towards the middle.
        g.beginPath();
        if (s > 0) g.ellipse(x, EY + 0.6, 9.8 * w, 10, 0, -0.1, Math.PI + 0.75);
        else g.ellipse(x, EY + 0.6, 9.8 * w, 10, 0, -0.75, Math.PI + 0.1);
        g.closePath();
        g.fillStyle = AMBER;
        g.fill();
        blob(g, SCREEN, x + 1.6 * s + 0.8, EY + 3.2, 4.6 * w, 4.8);
        blob(g, '#fff', x + 1.6 * s - 0.8, EY + 1.6, 1.8);
        stroke(g, 4, CORAL, () => { g.moveTo(x - s * 9, EY - 9.6); g.lineTo(x + s * 8.4, EY - 2.6); });
        break;
      case 'hurt':
        stroke(g, 4.6, '#FFA6BE', () => { g.moveTo(x - s * 6, EY - 7); g.lineTo(x + s * 6, EY); g.lineTo(x - s * 6, EY + 7); });
        break;
      case 'dizzy':
        stroke(g, 3, AMBER, () => {
          g.moveTo(x, EY);
          for (let i = 1; i <= 24; i++) {
            const a = i * 0.6 + t * 7 * s;
            g.lineTo(x + Math.cos(a) * (0.6 + i * 0.36) * w, EY + Math.sin(a) * (0.6 + i * 0.36));
          }
        });
        break;
      case 'sad':
        blob(g, '#BFE9FF', x, EY + 1, 9.4 * w, 9.8);
        blob(g, SCREEN, x + 1, EY + 1, 7.2 * w, 7.8);
        blob(g, WATER, x + 1, EY + 5.6, 5.4 * w, 3 + Math.sin(t * 6) * 0.5);
        blob(g, '#fff', x - 1.2, EY - 1.8, 3.4, 3.6);
        blob(g, '#fff', x + 4 * w, EY + 2, 1.9);
        // Worried lid: a slope rising towards the middle.
        g.beginPath();
        g.moveTo(x - s * 12, EY - 12);
        g.lineTo(x + s * 9, EY - 12);
        g.lineTo(x - s * 12, EY - 2.4);
        g.closePath();
        g.fillStyle = SCREEN;
        g.fill();
        break;
    }
  }
}

/** The COOK/WARM lever, which doubles as a tongue. */
function lever(g: G, x: number, y: number, rot: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  inked(g, CORAL, 2.4, () => g.roundRect(-4 * s, -1, 8 * s, 9 * s, [1, 1, 4 * s, 4 * s]));
  stroke(g, 1.6, '#FFC2B4', () => { g.moveTo(-1.2 * s, 2); g.lineTo(-1.2 * s, 5 * s); });
  g.restore();
}

function shout(g: G, w: number, h: number): void {
  const path = () => {
    g.moveTo(MX - w, MY - 4);
    g.quadraticCurveTo(MX, MY - 2, MX + w, MY - 4);
    g.bezierCurveTo(MX + w, MY - 4 + h * 1.3, MX - w, MY - 4 + h * 1.3, MX - w, MY - 4);
    g.closePath();
  };
  g.save();
  g.beginPath();
  path();
  g.fillStyle = '#7A2145';
  g.fill();
  g.clip();
  g.fillStyle = '#fff';
  g.fillRect(MX - w, MY - 6, w * 2, 5.6);
  blob(g, CORAL, MX, MY - 3 + h, w * 0.6, h * 0.42);
  g.restore();
  stroke(g, 3, C.ink, path);
}

function mouth(g: G, r: Rig): void {
  const { t, mood } = r;
  g.lineCap = g.lineJoin = 'round';
  blob(g, '#FF9DB4', -15.5, 12.5, 5.6, 3.8);
  blob(g, '#FF9DB4', 28, 12, 4.8, 3.7);
  // Two pilot lights: red cooks, orange keeps warm.
  const hot = mood === 'atk' || mood === 'hurt';
  if (mood !== 'win' && mood !== 'atk') {
    inked(g, hot ? '#FF4058' : '#C9667C', 1.8, () => g.arc(-6.5, 12, 2.5, 0, TAU));
    inked(g, hot ? '#C98A5A' : '#FFA63D', 1.8, () => g.arc(19.5, 11.7, 2.5, 0, TAU));
  }
  switch (mood) {
    case 'idle':
    case 'blink':
      lever(g, MX + 2.6, MY + 2, -0.12 + Math.sin(t * 2.2) * 0.06);
      stroke(g, 3.2, C.ink, () => { g.moveTo(MX - 7.5, MY - 1.5); g.quadraticCurveTo(MX, MY + 6.5, MX + 7.5, MY - 1.5); });
      break;
    case 'atk':
      shout(g, 11.5, 12);
      break;
    case 'win':
      shout(g, 13, 14);
      break;
    case 'hurt':
      lever(g, MX + 6, MY + 1, -0.9, 0.95);
      stroke(g, 3.2, C.ink, () => {
        g.moveTo(MX - 8, MY + 2);
        g.lineTo(MX - 4, MY - 2);
        g.lineTo(MX, MY + 2);
        g.lineTo(MX + 4, MY - 2);
        g.lineTo(MX + 8, MY + 2);
      });
      break;
    case 'dizzy':
      lever(g, MX + 4, MY + 1, 0.25 + Math.sin(t * 8) * 0.2, 1.15);
      stroke(g, 3.2, C.ink, () => {
        g.moveTo(MX - 9, MY + 1);
        g.quadraticCurveTo(MX - 6, MY - 4, MX - 3, MY);
        g.quadraticCurveTo(MX, MY + 4, MX + 3, MY);
        g.quadraticCurveTo(MX + 6, MY - 4, MX + 9, MY + 1);
      });
      break;
    case 'sad': {
      const q = Math.sin(t * 9) * 0.7;
      stroke(g, 3.2, C.ink, () => {
        g.moveTo(MX - 7, MY + 4 + q);
        g.quadraticCurveTo(MX - 4, MY - 2.5, MX, MY + 0.5 - q);
        g.quadraticCurveTo(MX + 4, MY - 2.5, MX + 7, MY + 4 + q);
      });
      break;
    }
  }
}

// ---- pot -------------------------------------------------------------------------------------

/** Move numbers, see `Rig.move`. */
const KNOCK = 0, WHEELS = 1, LID = 2, HISS = 3, LAUNCH = 4, BOIL = 5, LIFT = 6, CRUST = 7, BEAM = 10, WHIRL = 11, JET = 14;

/** How far the lid stands open, in radians. */
function lidOpen(r: Rig): number {
  const { t, mood } = r;
  const rattle = Math.sin(t * 47) * 0.05;
  if (r.charge > 0) return 0.12 + r.charge * 0.3 + rattle * (1 + r.charge * 1.6); // pressure builds up
  if (r.move === CRUST) return r.wind < 0.6 ? 0.06 : r.hit > 0 || r.wind < 1 ? 0.85 + rattle : 0.3; // the crackers come from inside
  if (r.move === BEAM) return r.wind < 0.7 ? 0.1 + rattle : 0.5 + rattle * 1.8;
  if (r.move === HISS) return r.hit > 0 ? 0.2 + rattle * 2.4 : 0.08 + rattle;
  if (r.pose === 'upper') return 0.06 + 0.85 * clamp((-r.pf[1] - 30) / 62) + rattle * 0.5;
  if (r.pose === 'rocket') return r.hit > 0 ? 0.42 + rattle * 1.6 : 0.16 + rattle;
  if (mood === 'atk') return (r.hit > 0 ? 0.26 : 0.1) + rattle;
  if (mood === 'win') return 0.12 + 0.3 * Math.abs(Math.sin(t * 6));
  if (mood === 'hurt') return 0.3;
  if (r.air) return clamp(r.vy * 0.022, 0, 0.26);
  // Every few seconds the water boils and the lid chatters.
  return Math.max(0, Math.sin(t * 1.6) - 0.72) * (0.14 + rattle * 2.4) + r.run * Math.abs(Math.sin(t * 13)) * 0.07;
}

function lid(p: Pen): void {
  // Knob and vent first so the dome covers their feet. Origin is the hinge at the back.
  p.shape(CORAL, (g) => g.ellipse(35, -23.5, 7.6, 6.4, 0, 0, TAU));
  p.shape(STEEL, (g) => g.roundRect(51, -17, 8, 9, 3), 3.4);
  p.shape(MINT, (g) => {
    g.moveTo(-1, 2);
    g.bezierCurveTo(0, -13, 14, -19, 35, -19);
    g.bezierCurveTo(56, -19, 70, -13, 71, 2);
    g.quadraticCurveTo(35, 7, -1, 2);
    g.closePath();
  });
  p.detail((g) => {
    g.lineCap = 'round';
    blob(g, '#FFB5A8', 32.6, -25.6, 2.5, 1.7, -0.3);
    stroke(g, 3.6, PALE, () => { g.moveTo(9, -7.5); g.quadraticCurveTo(14, -12.5, 22, -14.2); });
    flower(g, 34, -8, 5.4, '#fff');
    flower(g, 52, -5.5, 4, '#FFB3C7');
    flower(g, 17.5, -4, 3.6, '#FFB3C7');
  });
}

function pot(p: Pen, r: Rig): void {
  const { t, mood } = r;
  const open = lidOpen(r);

  // Handles as ears
  const wag = mood === 'sad' ? 0.35 : mood === 'win' ? -0.25 : 0;
  p.at(-36, -7, wag, () => p.shape(DEEP, (g) => g.roundRect(-8, -8, 14, 16, 6)));
  p.at(39, -7, -wag, () => p.shape(DEEP, (g) => g.roundRect(-6, -8, 12, 16, 6)));

  // Steam from the vent: two puffs on a loop
  if (mood !== 'sad' && mood !== 'dizzy') {
    for (let i = 0; i < 2; i++) {
      const q = (t * 0.55 + i * 0.5) % 1;
      const s = Math.sin(q * Math.PI) * 6.4;
      if (s > 3.6) p.shape('#fff', (g) => cloudPath(g, 20 + Math.sin(q * 6) * 3 - r.run * q * 26, -39 - q * 19, s, i), 2.6);
    }
  }

  if (open > 0.12) {
    // Fluffy rice peeks out under the lid.
    p.shape('#fff', (g) => {
      g.moveTo(-28, -20);
      g.quadraticCurveTo(-27, -30, -16, -28);
      g.quadraticCurveTo(-9, -36, 1, -30);
      g.quadraticCurveTo(11, -36, 17, -28);
      g.quadraticCurveTo(29, -29, 31, -20);
      g.closePath();
    }, 3.4);
  }

  p.shape(POT, (g) => {
    g.moveTo(-34, -22);
    g.lineTo(37, -22);
    g.bezierCurveTo(42, -8, 41, 14, 32, 26);
    g.quadraticCurveTo(1, 35, -30, 26);
    g.bezierCurveTo(-39, 14, -40, -8, -34, -22);
    g.closePath();
  });
  p.detail((g) => {
    g.beginPath();
    g.moveTo(-33, -19);
    g.bezierCurveTo(-37, -6, -36, 8, -32, 18);
    g.lineTo(-24, 20);
    g.bezierCurveTo(-29, 8, -29, -6, -26, -19);
    g.closePath();
    g.fillStyle = SHADE;
    g.fill();
  });
  // Painted band
  p.shape(MINT, (g) => {
    g.moveTo(-34.8, 18);
    g.quadraticCurveTo(2, 27, 36.6, 18);
    g.quadraticCurveTo(35, 22.5, 32, 26);
    g.quadraticCurveTo(1, 35, -30, 26);
    g.quadraticCurveTo(-33, 22.5, -34.8, 18);
    g.closePath();
  }, 3.6);
  p.detail((g) => {
    for (const [x, y] of [[-25, 24], [-12, 26.6], [2, 27.4], [16, 26.4], [28, 23.8]] as const) blob(g, '#FFF7E8', x, y, 1.9);
  });

  // Face window
  p.shape(SCREEN, (g) => g.roundRect(-20.5, -19.5, 54, 25.5, 11.5), 3.8);
  p.detail((g) => {
    screenFace(g, r);
    mouth(g, r);
    if (mood === 'hurt') {
      inked(g, WATER, 2, () => dropPath(g, -27, -14, 2.8));
    }
  });

  const askew = mood === 'dizzy';
  p.at(-34 + (askew ? 5 : 0), -22 - (askew ? 9 : 0), askew ? 0.2 + Math.sin(t * 9) * 0.06 : -open, () => lid(p));

  p.detail((g) => {
    g.lineCap = g.lineJoin = 'round';
    if (mood === 'sad') {
      // Condensation runs down the pot.
      const q = (t * 0.55) % 1;
      inked(g, WATER, 2.4, () => dropPath(g, -28.5, -12 + q * 24, 4.2));
    }
    if (askew) {
      for (const s of [-1, 1]) {
        stroke(g, 3, C.ink, () => {
          for (let i = 0; i <= 18; i++) {
            const a = i * 0.6 - t * 6 * s;
            const d = 0.5 + i * 0.42;
            g.lineTo(3 + s * 19 + Math.cos(a) * d, -52 + Math.sin(t * 5 + s) * 2 + Math.sin(a) * d * 0.8);
          }
        });
      }
    }
  });
}

// ---- limbs and tools -------------------------------------------------------------------------

function limb(p: Pen, x0: number, y0: number, x1: number, y1: number, ex: number, ey: number): void {
  p.tube(STEEL, 11, [[x0, y0], [ex, ey]]);
  p.tube(STEEL, 11, [[ex, ey], [x1, y1]]);
  p.shape(MINT, (g) => g.arc(ex, ey, 5.2, 0, TAU), 3.4);
}

/** `heap` 0..1: more and more rice piled on for a charged throw. */
function paddle(p: Pen, heap = 0): void {
  p.tube('#D9925A', 9.5, [[-4, 0], [15, 0]]);
  p.shape(WOOD, (g) => {
    g.moveTo(12, -4);
    g.bezierCurveTo(16, -12, 36, -14, 37, 0);
    g.bezierCurveTo(36, 14, 16, 12, 12, 4);
    g.closePath();
  });
  if (heap > 0.05) p.shape('#fff', (g) => cloudPath(g, 26, -1, 7 + heap * 11, 0.4), 3.4);
  else p.detail((g) => inked(g, '#fff', 2.4, () => cloudPath(g, 26, -0.5, 6, 0.4)));
}

function ladle(p: Pen): void {
  p.tube(STEEL, 8.5, [[-3, 0], [18, 0]]);
  p.shape(STEEL, (g) => {
    g.moveTo(17, 7);
    g.bezierCurveTo(16, -13, 40, -13, 38, 7);
    g.quadraticCurveTo(27.5, 10, 17, 7);
    g.closePath();
  });
  p.detail((g) => {
    g.lineCap = 'round';
    stroke(g, 3, '#fff', () => { g.moveTo(22.5, -2); g.quadraticCurveTo(25, -5.2, 29, -4.8); });
  });
}

/** Tools rest at `rest` and line up with the arm as it reaches out. */
function aim(rest: number, dx: number, dy: number): number {
  const k = clamp((Math.hypot(dx, dy) - 17) / 14);
  let d = Math.atan2(dy, dx) - rest;
  d -= Math.round(d / TAU) * TAU;
  return rest + d * k;
}

function hand(p: Pen, x: number, y: number): void {
  p.shape(MINT, (g) => g.arc(x, y, 7.2, 0, TAU));
}

function stub(p: Pen, x: number, y: number, wheel: boolean, t: number, far: boolean): void {
  if (wheel) {
    p.at(x, y - 5, t * 26, () => {
      p.shape(RUBBER, (g) => g.arc(0, 0, 9.5, 0, TAU));
      p.detail((g) => {
        blob(g, AMBER, 0, 0, 4.4);
        stroke(g, 2.6, C.ink, () => { g.moveTo(-5.5, 0); g.lineTo(5.5, 0); g.moveTo(0, -5.5); g.lineTo(0, 5.5); });
      });
    });
    return;
  }
  p.shape(far ? '#70528F' : RUBBER, (g) => {
    g.moveTo(x - 9.5, y + 3);
    g.bezierCurveTo(x - 11, y - 12, x + 11, y - 13, x + 13, y + 3);
    g.closePath();
  });
  if (!far) p.detail((g) => { g.lineCap = 'round'; stroke(g, 2.8, '#B79AD4', () => { g.moveTo(x - 3.5, y - 5.2); g.lineTo(x + 2, y - 5.8); }); });
}

function cord(p: Pen, r: Rig): void {
  const swing = Math.sin(r.t * 2.7) * 4 - r.run * 7;
  const lag = clamp(-r.vy * 1.1, -14, 14);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 9; i++) {
    const k = i / 9;
    pts.push([-17 - k * 31 + swing * k * k, -15 + Math.sin(k * 4.2) * 7 + k * k * 5 + lag * k * k]);
  }
  p.tube(C.orange, 8, pts, 4);
  const [x, y] = pts[9]!;
  p.at(x, y, -2.75 + swing * 0.035 - lag * 0.03, () => {
    p.tube(STEEL, 5, [[10, -3.6], [17, -3.6]], 3);
    p.tube(STEEL, 5, [[10, 3.6], [17, 3.6]], 3);
    p.shape(CORAL, (g) => g.roundRect(-3, -7.5, 14, 15, 5), 4);
  });
}

function draw(p: Pen, r: Rig): void {
  if (r.pose === 'dash') {
    // The shared pose dives forward; this one stays upright and rolls on its feet.
    const k = clamp((r.pb[0] + 18) / 52);
    const to = (a: number, b: number) => a + (b - a) * k;
    const up: Rig = {
      ...r,
      ff: [to(r.ff[0], 13), to(r.ff[1], -1)],
      fb: [to(r.fb[0], -11), to(r.fb[1], -1)],
      pb: [to(r.pb[0], -30), to(r.pb[1], -34)],
    };
    p.at(0, -36 - 3 * k, -0.4 * k, () => p.at(0, 36, 0, () => robot(p, up)));
  } else robot(p, r);
}

function robot(p: Pen, r: Rig): void {
  const { t, head, body } = r;
  const wheels = r.pose === 'dash' && r.wind > 0.7;
  const thrown = r.move === LAUNCH && r.wind >= 1;

  // Hands swing clear of the wide pot. With the hammer the grip must stay on r.pf.
  const wide = (y: number) => 11 + 10 * clamp(1 - Math.abs(y + 56) / 26);
  const low = (y: number) => 5 * clamp((y + 48) / 20);
  let fx = r.pf[0];
  let fy = r.pf[1];
  let back = 0; // 1 when the paddle is drawn back low, clear of the face
  if (!r.armed) {
    // A raised wind-up goes over the lid instead of across the eyes.
    const over = clamp((12 - fx) / 24) * clamp((-fy - 44) / 12);
    if (r.move === KNOCK) fy = Math.max(fy, -66); // already high in the shared pose
    fx += wide(fy);
    back = clamp((2 - r.pf[0]) / 13) * (1 - over);
    fy += low(fy) - over * 34 + back * 7;
  }
  const bx = r.pb[0] - wide(r.pb[1]);
  const by = r.pb[1] + low(r.pb[1]);
  const flap = Math.sin(t * 3.1) * 0.06;

  cord(p, r);

  const lx = body[0] - 17;
  const ly = body[1] - 1;
  limb(p, lx, ly, bx, by, (lx + bx) / 2 - 4 - Math.max(0, -by - 42) * 0.3, (ly + by) / 2 + 4);
  p.at(bx, by, aim(-Math.PI + 0.8 + flap, bx - lx, by - ly), () => ladle(p));
  hand(p, bx, by);

  p.tube(STEEL, 12, [[body[0] - 10, -14], [r.fb[0] - 1, r.fb[1] - 5]]);
  stub(p, r.fb[0] - 2, r.fb[1], wheels, t, true);
  p.tube(STEEL, 12, [[body[0] + 10, -14], [r.ff[0] + 1, r.ff[1] - 5]]);

  // Neck and mint base
  p.tube(STEEL, 20, [[body[0], body[1] - 6], [head[0], head[1] + 24]]);
  p.shape(DEEP, (g) => g.roundRect(body[0] - 22, body[1] - 11, 44, 24, 9));
  p.detail((g) => {
    g.fillStyle = MINT;
    g.beginPath();
    g.roundRect(body[0] - 15, body[1] - 8.6, 34.6, 14.5, 6);
    g.fill();
    // Timer dial, set to "nearly done"
    inked(g, '#FFF7E8', 2.4, () => g.arc(body[0] + 5, body[1] + 5, 4.8, 0, TAU));
    stroke(g, 2.2, CORAL, () => { g.moveTo(body[0] + 5, body[1] + 5); g.lineTo(body[0] + 7.4, body[1] + 2.8); });
  });
  stub(p, r.ff[0], r.ff[1], wheels, t, false);

  p.at(head[0], head[1], r.headRot, () => pot(p, r));

  const sx = body[0] + 18;
  const sy = body[1] - 1;
  limb(p, sx, sy, fx, fy, (sx + fx) / 2 + 4 + Math.max(0, -fy - 42) * 0.42, (sy + fy) / 2 + 5);
  if (!r.armed && !thrown) p.at(fx, fy, aim(-0.72 - flap + back * 3.3, fx - sx, fy - sy), () => paddle(p, r.charge), 1 + r.charge * 0.25);
  hand(p, fx, fy);
  if (r.charge > 0.3) {
    // Nearly boiling over
    for (let i = 0; i < 3; i++) {
      const q = (t * 2.4 + i / 3) % 1;
      const s = Math.sin(q * Math.PI) * (6 + r.charge * 6);
      if (s > 3.6) p.shape('#fff', (g) => cloudPath(g, head[0] - 26 + i * 26, head[1] - 34 - q * 26, s, i), 3);
    }
  }
}

// ---- strike effects --------------------------------------------------------------------------

function steam(g: G, x: number, y: number, s: number, turn: number): void {
  if (s < 2) return;
  inked(g, '#fff', 3.4, () => cloudPath(g, x, y, s, turn));
  blob(g, '#CDEFF7', x + s * 0.18, y + s * 0.34, s * 0.5, s * 0.26);
}

function grain(g: G, x: number, y: number, a: number, s = 1): void {
  inked(g, '#fff', 2.8, () => g.ellipse(x, y, 6 * s, 3.4 * s, a, 0, TAU));
}

/** Metallic "ting": a four-pointed spark. */
function ting(g: G, x: number, y: number, s: number, fill: string = AMBER): void {
  if (s < 2) return;
  inked(g, fill, 3.2, () => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU - Math.PI / 2;
      const b = a + Math.PI / 4;
      if (i) g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      else g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      g.lineTo(x + Math.cos(b) * s * 0.36, y + Math.sin(b) * s * 0.36);
    }
    g.closePath();
  });
  blob(g, '#fff', x, y, s * 0.2);
}

/** Tapered arc centred on (x, y). */
function swoosh(g: G, x: number, y: number, rad: number, a0: number, a1: number, thick: number, fill: string): void {
  if (thick < 0.6) return;
  const am = (a0 + a1) / 2;
  const x0 = x + Math.cos(a0) * rad, y0 = y + Math.sin(a0) * rad;
  const x1 = x + Math.cos(a1) * rad, y1 = y + Math.sin(a1) * rad;
  inked(g, fill, clamp(thick * 0.42, 1.6, 3.4), () => { // a thin one must not turn into plain ink
    g.arc(x, y, rad, a0, a1);
    g.quadraticCurveTo(
      2 * (x + Math.cos(am) * (rad - thick)) - (x0 + x1) / 2,
      2 * (y + Math.sin(am) * (rad - thick)) - (y0 + y1) / 2, x0, y0);
    g.closePath();
  });
}

/** One jet of steam hanging down from (x, y0). */
function jet(g: G, x: number, y0: number, len: number, w: number, lean: number, fill = '#fff'): void {
  inked(g, fill, 3.6, () => {
    g.moveTo(x - w * 0.5, y0);
    g.quadraticCurveTo(x - w * 1.1, y0 + len * 0.5, x + lean, y0 + len);
    g.quadraticCurveTo(x + w * 1.1, y0 + len * 0.5, x + w * 0.5, y0);
    g.closePath();
  });
}

/** Flash of friction where a wheel meets the ground. */
function sparks(g: G, x: number, y: number, k: number, f: number): void {
  for (const [c, w] of [[C.ink, 7.4], [AMBER, 3.6]] as const) {
    stroke(g, w, c, () => {
      for (let i = 0; i < 3; i++) {
        const a = Math.PI + 0.2 + i * 0.4;
        const d = 10 + k * 16;
        g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
        g.lineTo(x + Math.cos(a) * (d + 14 * f), y + Math.sin(a) * (d + 14 * f));
      }
    });
  }
}

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  if (r.hit <= 0) return;
  // Progress through this hit alone; r.hit runs over all hits of the move.
  const first = m.hits[0]!.a;
  const at = first + r.hit * (m.hits[m.hits.length - 1]!.b - first + 1);
  const k = clamp((at - h.a) / (h.b - h.a + 1));
  const e = 1 - (1 - k) * (1 - k);
  const f = 0.5 + 0.5 * Math.min(1, (1 - k) * 2);
  if (r.move !== LIFT) g.globalAlpha *= clamp((1 - k) * 5, 0.3, 1);
  g.lineCap = g.lineJoin = 'round';

  switch (r.move) {
    case KNOCK: {
      // The paddle comes down flat: arc from above, "ting" where it lands.
      const a = 0.35 + e * 0.35;
      swoosh(g, h.x - h.r * 1.3, h.y + 8, h.r * 2.05, a - 1.5, a, 15 * f, WOOD);
      ting(g, h.x + h.r * 0.55, h.y + h.r * 0.6, h.r * 0.66 * f);
      for (let i = 0; i < 4; i++) {
        const b = -2.1 + i * 0.62;
        const d = h.r * (0.55 + 0.75 * e);
        grain(g, h.x + 12 + Math.cos(b) * d, h.y + 14 + Math.sin(b) * d, b, f);
      }
      return;
    }
    case WHEELS: {
      stroke(g, 5, C.ink, () => { g.moveTo(-26, 1); g.lineTo(-52 - e * 42, 1); g.moveTo(-34, -5); g.lineTo(-50 - e * 22, -5); });
      sparks(g, -14, -4, k, f);
      const rad = h.r * (0.95 + 0.2 * e);
      swoosh(g, h.x, h.y, rad, -0.95, 0.75, 11 * f, MINT);
      swoosh(g, h.x + 10, h.y, rad * 1.15, -0.7, 0.5, 7 * f, AMBER);
      for (let i = 0; i < 3; i++) steam(g, -34 - e * 26 - i * 9, -14 - i * 14, (12 - i * 2.4) * f, i);
      return;
    }
    case LID: {
      // The lid pops: a column of steam and a fountain of rice, higher the second time.
      const up = h.g ? 10 : 0;
      steam(g, h.x - 3, h.y + 14 - e * 12 - up, (17 + up * 0.4) * f, 0);
      steam(g, h.x + 14, h.y + 4 - e * 16 - up, 13 * f, 1);
      steam(g, h.x - 14, h.y - 2 - e * 16 - up, 12 * f, 2);
      for (let i = 0; i < 5; i++) {
        const b = -Math.PI / 2 + (i - 2) * 0.46;
        const d = h.r * (0.6 + 0.5 * e) + up;
        grain(g, h.x + Math.cos(b) * d, h.y + 6 + Math.sin(b) * d, b, f);
      }
      // The rim still rings.
      for (const s of [-1, 1]) {
        const x = h.x + s * (30 + e * 8);
        swoosh(g, x - s * 14, h.y + 34, 20, s > 0 ? -0.8 : Math.PI - 0.8, s > 0 ? 0.8 : Math.PI + 0.8, 6 * f, h.g ? CORAL : MINT);
      }
      return;
    }
    case HISS: {
      // Vents to both sides, rolling away along the floor
      for (const s of [-1, 1]) {
        g.save();
        g.scale(s, 1);
        inked(g, '#fff', 3.4, () => {
          g.moveTo(18, -22);
          g.quadraticCurveTo(38 + e * 10, -24, 48 + e * 24, -12);
          g.quadraticCurveTo(38 + e * 10, -6, 18, -13);
          g.closePath();
        });
        for (let i = 3; i >= 0; i--) {
          const d = 30 + i * 13 + e * (12 + i * 9);
          steam(g, d, -10 - (i % 2) * 11 - e * i * 3, (11 + i * 2.6) * (0.55 + 0.45 * f), i + k * 2);
        }
        g.restore();
      }
      return;
    }
    case BOIL: {
      const last = h.g === 2;
      if (!last) {
        // Bubbling over while he pushes
        for (let i = 0; i < 5; i++) {
          const q = (k + i * 0.37) % 1;
          inked(g, i % 2 ? WATER : '#fff', 3, () => g.arc(h.x - 8 + ((i * 17) % 40), h.y + 24 - q * 58, 4 + (i % 3) * 2.4, 0, TAU));
        }
        swoosh(g, h.x, h.y, h.r * (0.9 + 0.16 * e), -0.8, 0.7, 9 * f, h.g ? C.orange : AMBER);
        return;
      }
      swoosh(g, h.x - 8, h.y, h.r * (1.1 + 0.25 * e), -1.1, 1, 17 * f, CORAL);
      swoosh(g, h.x - 8, h.y, h.r * (0.8 + 0.2 * e), -0.9, 0.8, 9 * f, AMBER);
      ting(g, h.x + h.r * 0.75, h.y - 2, h.r * 0.72 * f, '#fff');
      for (let i = 0; i < 4; i++) {
        const b = -1.3 + i * 0.85;
        steam(g, h.x + Math.cos(b) * h.r * (0.9 + 0.5 * e), h.y + Math.sin(b) * h.r * (0.9 + 0.5 * e), (12 - i) * f, i);
      }
      return;
    }
    case LIFT: {
      // Two steam jets under the base, breaking into puffs.
      const flick = Math.sin(r.t * 50) * 3;
      for (const s of [-1, 1]) {
        jet(g, s * 10, -2, 30 + flick * s, 10, s * 3);
        blob(g, '#BDE9F5', s * 10, 7, 3, 8);
      }
      for (let i = 0; i < 4; i++) {
        const q = (r.t * 3.2 + i / 4) % 1;
        steam(g, (i % 2 ? 1 : -1) * (8 + q * 20), 14 + q * 26, 10 * (1 - q * 0.6), i);
      }
      return;
    }
    case JET: {
      // Everything he has, straight down, and it is hot.
      const flick = Math.sin(r.t * 55) * 4;
      const len = h.y + h.r + 6;
      jet(g, 0, -6, len + flick, 34 * f, 0, CORAL);
      jet(g, 0, -6, len * 0.84 - flick, 22 * f, 0, AMBER);
      jet(g, 0, -6, len * 0.62 + flick, 12 * f, 0);
      for (const s of [-1, 1]) {
        steam(g, s * (20 + e * 22), len - 8 - e * 8, 14 * f, s);
        steam(g, s * (12 + e * 34), len - 22 - e * 14, 9 * f, s + 1);
        inked(g, WATER, 2.6, () => dropPath(g, s * (24 + e * 26), len - 26 - e * 22, 4.4 * f));
      }
      return;
    }
    case WHIRL: {
      // Rings of wind across the front of the hips, below the face.
      const a = 1.35 - e * 1.1;
      g.save();
      g.translate(h.x, h.y + 8);
      g.scale(1, 0.4);
      swoosh(g, 0, 0, h.r * 0.98, a, a + 1.75, 20 * f, WOOD);
      swoosh(g, 0, 0, h.r * 0.68, a + 0.1, a + 1.6, 13 * f, '#fff');
      g.restore();
      for (let i = 0; i < 5; i++) {
        const b = a + (i / 5) * TAU + 0.4;
        grain(g, h.x + Math.cos(b) * h.r * (0.9 + 0.2 * e), h.y + Math.sin(b) * h.r * 0.45 - e * 10, b, f);
      }
      ting(g, h.x + h.r * 0.86, h.y - 12, 13 * f);
      return;
    }
  }
}

export const bot: CharArt = { main: DEEP, accent: CORAL, draw, strike };
