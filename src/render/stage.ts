// The stage: parallax background and the sweets everybody stands on.
// All art is baked once per size; a frame only copies sprites and strokes a few kite strings.

import { PLATS } from '../game/data.ts';
import type { State } from '../game/types.ts';
import { C, INK_W, type Camera, type Stage } from './contracts.ts';
import { bake, circle, rng, type G, type P, type Sprite } from './stage/kit.ts';
import { bakeSlab, bakeSnore } from './stage/slab.ts';
import { bakeBoat, bakeCloudLeft, bakeCloudRight, bakeIceBar, bakeJelly, bakePia, bakeWafers } from './stage/sweets.ts';
import { SUN, bakeClouds, bakeFloaters, bakeKites, bakeMoon, bakeRays, bakeSky, bakeSun, type Kite } from './stage/sky.ts';
import { bakeFar, bakeFoam, bakeLake, bakeNear, type Strip } from './stage/strips.ts';

interface Art {
  rays: Sprite;
  sun: Sprite;
  moon: Sprite;
  stars: Sprite;
  clouds: Sprite[];
  kites: Kite[];
  floaters: Sprite[];
  far: Strip;
  near: Strip;
  lake: Strip;
  foam: Strip;
  plats: Sprite[]; // same order as PLATS
  snore: Sprite;
}

const PLAT_BAKERS = [bakeSlab, bakeCloudLeft, bakeCloudRight, bakeWafers, bakeIceBar, bakePia, bakeJelly, bakeBoat];
const PLAT_X = PLATS.map((p) => (p.x0 + p.x1) / 2);

// Parallax: 0 is glued to the screen, 1 moves with the fighters.
const SKY = 0.03;
const CLOUDS = 0.09;
const FAR = 0.17;
const NEAR = 0.28;
const LAKE = 0.42;
const AIR = 0.55;
const FOAM_X = 0.72;
const FOAM_Y = 0.5; // slower up and down, so the cream stays at the bottom edge

// sprite, x, y, size, drift in units per second
const CLOUD_ROW: readonly (readonly [number, number, number, number, number])[] = [
  [1, -760, -236, 0.95, 5], [0, 330, -118, 1, 3.4], [4, 880, -176, 0.9, 4.4], [2, -120, -262, 0.9, 6.4],
  [3, -640, -92, 0.95, 3.8], [2, 620, -290, 1.1, 6], [1, 60, -60, 0.7, 2.6],
];
const CLOUD_SPAN = 2100;

// kite, x, y, size, string end x, y, sway phase
const KITE_ROW: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0, 178, -212, 0.9, -262, -4, 0], [1, -560, -196, 0.8, -300, 10, 1.7], [2, 470, -232, 0.82, 300, 40, 3.1],
  [3, 880, -178, 0.86, 700, 40, 4.4], [2, -930, -170, 0.7, -1010, 40, 5.2],
];

// floater, x, y, size, speed x, speed y, spin
const AIR_ROW: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0, -330, 40, 0.95, 4, -13, 0], [1, 520, -60, 0.95, -4, -11, 0], [2, 60, 220, 0.9, 3, -12, 0], [0, 930, 180, 0.8, -3, -14, 0],
  [3, -700, -200, 1, 15, 17, 0.7], [4, -200, 60, 1.05, 13, 20, -0.6], [5, 260, -260, 1, 17, 16, 0.8], [3, 700, 90, 0.9, 14, 19, -0.7],
  [6, -480, 180, 0.9, 7, 11, 0.5], [7, 390, 200, 0.9, 6, 12, -0.4], [8, 40, -140, 0.85, 8, 10, 0.6], [4, 980, -120, 0.95, 15, 18, 0.7],
];
const AIR_W = 2300; // wider than the widest view at this depth
const AIR_H = 1300;

/** Stars for the strip of sky above the clouds. */
const bakeStars = (scale: number): Sprite => bake(-860, -400, 1720, 260, scale * 0.6, (g) => {
  const rnd = rng(12);
  g.fillStyle = '#FFF4C8';
  for (let i = 0; i < 80; i++) {
    const x = rnd(-850, 850);
    const y = -395 + rnd() ** 1.6 * 230;
    const r = i % 4 ? rnd(1, 2) : rnd(4, 7);
    g.globalAlpha = rnd(0.5, 1);
    g.beginPath();
    if (i % 4) circle(g, x, y, r);
    else { g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); }
    g.fill();
  }
});

const wrap = (v: number, span: number): number => v - Math.floor(v / span + 0.5) * span;

const put = (g: G, s: Sprite, x: number, y: number, k: number): void => {
  g.drawImage(s.c, x + s.x * k, y + s.y * k, s.w * k, s.h * k);
};

export function createStage(): Stage {
  let w = 1280;
  let h = 720;
  let unit = 1; // device pixels per unit at normal zoom
  let baked = 0;
  let sky: Sprite | null = null;
  let art: Art | null = null;

  function resize(nw: number, nh: number): void {
    const fresh = nw !== w || nh !== h || !sky;
    w = nw;
    h = nh;
    unit = h / 720;
    if (fresh) sky = bakeSky(w / unit / 2 + 40, Math.min(1, unit) * 0.75);
    // Quarter steps, so dragging the window edge does not redraw everything.
    const s = Math.max(0.75, Math.min(1.5, Math.ceil(unit * 4) / 4));
    if (s === baked) return;
    baked = s;
    const near = s * 1.2;
    art = {
      rays: bakeRays(s), sun: bakeSun(s), moon: bakeMoon(s), stars: bakeStars(s), clouds: bakeClouds(s), kites: bakeKites(s), floaters: bakeFloaters(s),
      far: bakeFar(s), near: bakeNear(s), lake: bakeLake(s), foam: bakeFoam(s * 0.8),
      plats: PLAT_BAKERS.map((f) => f(near)), snore: bakeSnore(near),
    };
  }

  // Current layer: pixels per layer unit and the screen position of its origin.
  let z = 1;
  let ox = 0;
  let oy = 0;
  function depth(cam: Camera, p: number, px = p): void {
    z = unit * (cam.zoom / unit) ** p;
    ox = w / 2 - cam.x * px * z;
    oy = h / 2 - cam.y * p * z;
  }

  function drawStrip(g: G, s: Strip, fillBelow: boolean): void {
    const span = s.span * z;
    const y = Math.round(oy + s.art.y * z);
    const sh = Math.ceil(s.art.h * z);
    let x = ox + s.art.x * z;
    x -= Math.ceil(x / span) * span;
    if (y < h) for (; x < w; x += span) if (x + s.art.w * z > 0) g.drawImage(s.art.c, x, y, s.art.w * z, sh);
    const end = y + sh - 1;
    if (fillBelow && end < h) {
      g.fillStyle = s.floor;
      g.fillRect(0, end, w, h - end);
    }
  }

  function drawKite(g: G, a: Art, row: (typeof KITE_ROW)[number], t: number): void {
    const [kind, kx, ky, k, sx, sy, ph] = row;
    const sway = Math.sin(t * 0.7 + ph);
    const bob = Math.sin(t * 1.13 + ph * 2);
    const x = ox + (kx + sway * 15) * z;
    const y = oy + (ky + bob * 8) * z;
    const ex = ox + sx * z;
    const ey = oy + sy * z;
    if (Math.max(x, ex) < -150 * z || Math.min(x, ex) > w + 150 * z) return;
    const kite = a.kites[kind]!;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo((x + ex) / 2 + sway * 10 * z, (y + ey) / 2 + 46 * z, ex, ey);
    g.stroke();
    const rot = sway * 0.13 + (kx < sx ? -0.12 : 0.12);
    const c = Math.cos(rot) * z * k;
    const s = Math.sin(rot) * z * k;
    const [tx, ty] = kite.tailAt;
    const swing = rot * 0.4 + Math.sin(t * 1.9 + ph) * 0.2;
    const tc = Math.cos(swing) * z * k;
    const ts = Math.sin(swing) * z * k;
    g.setTransform(tc, ts, -ts, tc, x + tx * c - ty * s, y + tx * s + ty * c);
    put(g, kite.tail, 0, 0, 1);
    g.setTransform(c, s, -s, c, x, y);
    put(g, kite.body, 0, 0, 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Share of sunset and night in the picture right now; the rest is day.
  let dusk = 0;
  let night = 0;
  function mood(s: State): void {
    const k = s.mapK * s.mapK * (3 - 2 * s.mapK);
    dusk = (s.mapFrom === 1 ? 1 - k : 0) + (s.map === 1 ? k : 0);
    night = (s.mapFrom === 2 ? 1 - k : 0) + (s.map === 2 ? k : 0);
  }

  function back(g: G, cam: Camera, t: number, state: State): void {
    mood(state);
    if (!art || !sky) resize(w, h);
    const a = art!;
    // The sky ignores zoom.
    const sx = w / 2 - cam.x * SKY * unit;
    const sy = h / 2 - cam.y * SKY * unit;
    put(g, sky!, sx, sy, unit);
    const [ux, uy]: P = SUN;
    const x = sx + ux * unit;
    const y = sy + (uy + dusk * 60 + night * 420) * unit; // sets behind the hills
    const c = Math.cos(t * 0.06) * unit;
    const s = Math.sin(t * 0.06) * unit;
    g.setTransform(c, s, -s, c, x, y);
    put(g, a.rays, 0, 0, 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
    put(g, a.sun, x, y + Math.sin(t * 0.8) * 3 * unit, unit);

    depth(cam, CLOUDS);
    for (const [i, cx, cy, k, v] of CLOUD_ROW) put(g, a.clouds[i]!, ox + wrap(cx + v * t, CLOUD_SPAN) * z, oy + cy * z, k * z);

    depth(cam, FAR);
    drawStrip(g, a.far, false);
    depth(cam, NEAR);
    drawStrip(g, a.near, false);
    g.strokeStyle = '#B9BCDD';
    g.lineWidth = 1.6 * z;
    for (const row of KITE_ROW) drawKite(g, a, row, t);
    depth(cam, LAKE);
    drawStrip(g, a.lake, true);

    depth(cam, AIR);
    const px = (ox - w / 2) / z;
    const py = (oy - h / 2) / z;
    for (const [i, fx, fy, k, vx, vy, spin] of AIR_ROW) {
      const gx = w / 2 + wrap(fx + vx * t + px + Math.sin(t * 0.9 + fx) * 14, AIR_W) * z;
      const gy = h / 2 + wrap(fy + vy * t + py, AIR_H) * z;
      if (gx < -90 * z || gx > w + 90 * z || gy < -120 * z || gy > h + 90 * z) continue;
      const r = spin ? t * spin + fx : Math.sin(t * 1.1 + fx) * 0.1;
      const cc = Math.cos(r) * z * k;
      const ss = Math.sin(r) * z * k;
      g.setTransform(cc, ss, -ss, cc, gx, gy);
      put(g, a.floaters[i]!, 0, 0, 1);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);

    depth(cam, FOAM_Y, FOAM_X);
    drawStrip(g, a.foam, true);

    // Other times of day are one colour wash over the finished background.
    g.globalCompositeOperation = 'multiply';
    if (dusk > 0.01) wash(g, '#FFC6A8', dusk);
    if (night > 0.01) wash(g, '#6268B4', night);
    g.globalCompositeOperation = 'source-over';
    if (night > 0.01) {
      g.globalAlpha = night;
      put(g, a.stars, sx, sy, Math.max(unit, w / 1700));
      put(g, a.moon, sx + ux * unit, sy + (uy + (1 - night) * 260) * unit, unit * 1.15);
      g.globalAlpha = 1;
    }
  }

  function wash(g: G, color: string, alpha: number): void {
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }

  function platforms(g: G, t: number, s: State): void {
    if (!art) resize(w, h);
    const a = art!;
    for (let i = PLATS.length - 1; i > 0; i--) {
      const p = s.plats[i]!;
      put(g, a.plats[i]!, PLAT_X[i]! + p.x0 - PLATS[i]!.x0, p.y, 1);
    }
    const left = s.plats[0]!.x0 - PLATS[0]!.x0;
    const right = s.plats[8]!.x0;
    const cake = a.plats[0]!;
    if (right - left < 0.5) put(g, cake, 0, 0, 1);
    else {
      const cut = -cake.x / cake.w; // where x = 0 falls in the picture
      const cw = cake.c.width;
      const ch = cake.c.height;
      g.drawImage(cake.c, 0, 0, cw * cut, ch, cake.x + left, cake.y, cake.w * cut, cake.h);
      g.drawImage(cake.c, cw * cut, 0, cw * (1 - cut), ch, right, cake.y, cake.w * (1 - cut), cake.h);
      // Close the cut faces with the same border and ink.
      g.fillStyle = C.cream;
      g.fillRect(left, -6, 6, 158);
      g.fillRect(right - 6, -6, 6, 158);
      g.fillStyle = C.ink;
      g.fillRect(left - INK_W, 0, INK_W, 148);
      g.fillRect(right, 0, INK_W, 148);
    }
    // Snore bubble: swells, then shrinks back with the breath.
    const k = 0.55 + 0.45 * Math.sin(t * 1.5);
    put(g, a.snore, 2 + right, 78, 0.34 + k * 0.3);
  }

  // Nothing in front: pale shapes over the saturated cake only looked like smudges.
  function front(): void {}

  return { resize, back, platforms, front };
}
