// Nhóc Lì: just out of bed, plaster on the nose, a honeycomb slipper on each hand.
// The small drawing helpers exported here are shared with na.ts, ngo.ts and coc.ts.

import type { Hit, Pose } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig, type XY } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const SKIN = '#F5B480';
const SKIN_LOW = '#E3935F';
const HAIR = '#7B4032';
const HAIR_HI = '#A96249';
const SHIRT = '#FFFFFF';
const SHIRT_LOW = '#DDD6EE';
const SHORTS = '#EF4A5F';
const SHORTS_LOW = '#C9324F';
const IVORY = '#FFF0C4';
const SOLE = '#F3B94E';
const HOLE = '#A9643C';
const MOUTH = '#8C2B4B';
const TONGUE = '#FF8FA6';
const TEAR = '#8FD8FF';

// ---------------------------------------------------------------- shared helpers

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function dot(g: G, fill: string, x: number, y: number, rx: number, ry = rx, rot = 0): void {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}

/** Curved line from a to b through control c. */
export function curve(g: G, color: string, w: number, ax: number, ay: number, cx: number, cy: number, bx: number, by: number): void {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(ax, ay);
  g.quadraticCurveTo(cx, cy, bx, by);
  g.stroke();
}

/** Glossy dark eye with a coloured glow at the bottom and two sparkles. */
export function shinyEye(g: G, x: number, y: number, rx: number, ry: number, glow: string): void {
  dot(g, C.ink, x, y, rx, ry);
  dot(g, glow, x + 0.2, y + ry * 0.42, rx * 0.68, ry * 0.42);
  dot(g, '#fff', x - rx * 0.26, y - ry * 0.38, rx * 0.44, ry * 0.36);
  dot(g, '#fff', x + rx * 0.4, y + ry * 0.36, rx * 0.22, ry * 0.17);
}

/** Dizzy eye: white ball with a turning spiral. */
export function swirlEye(g: G, x: number, y: number, r: number, turn: number): void {
  dot(g, '#fff', x, y, r);
  g.strokeStyle = C.ink;
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2.3;
  g.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = turn + i * 0.75;
    const d = (r - 1.6) * (i / 14);
    if (i) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else g.moveTo(x, y);
  }
  g.stroke();
}

/** Star path with n points; also used for four-point sparkles. */
export function starPath(g: G, x: number, y: number, R: number, r: number, rot: number, n = 5): void {
  for (let i = 0; i < n * 2; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / n;
    const d = i % 2 ? r : R;
    if (i) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

export function inked(g: G, fill: string, ink: number): void {
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = ink;
  g.stroke();
}

/** Tapered swoosh along an ellipse arc, thickest near its leading end a1. */
export function swoosh(
  g: G, fill: string, x: number, y: number, rx: number, ry: number, a0: number, a1: number, w: number, ink = 4,
): void {
  const n = Math.max(12, Math.ceil(Math.abs(a1 - a0) * 8)); // long arcs stay round
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = mix(a0, a1, i / n);
    g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
  }
  for (let i = n - 1; i > 0; i--) {
    const u = i / n;
    const a = mix(a0, a1, u);
    const d = 1 - (w / rx) * Math.sin(Math.PI * u ** 1.7);
    g.lineTo(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d);
  }
  g.closePath();
  inked(g, fill, ink);
}

/** Sleeve or arm control point: raised hands swing out around the face instead of across it. */
export function elbow(sx: number, sy: number, hx: number, hy: number, side: number): [number, number] {
  const up = clamp((-40 - hy) / 28, 0, 1);
  return [mix((sx + hx) / 2, side * 55, up), mix((sy + hy) / 2 + 4, -58, up)];
}

// Unit direction something held in the hand points to: `gx, gy` at rest, along the arm once stretched.
export function aim(sx: number, sy: number, hx: number, hy: number, gx: number, gy: number): number {
  const dx = hx - sx;
  const dy = hy - sy;
  const d = Math.hypot(dx, dy) || 1;
  const k = clamp((d - 13) / 16, 0, 1);
  return Math.atan2(mix(gy, dy / d, k), mix(gx, dx / d, k));
}

/** Round dust or mud puff. */
export function puff(g: G, fill: string, light: string, x: number, y: number, s: number, turn: number, ink = 3.2): void {
  if (s < 2) return;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * Math.PI * 2;
    g.arc(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.55, s * 0.45, a - 1.25, a + 1.25);
  }
  g.closePath();
  inked(g, fill, ink);
  dot(g, light, x - s * 0.22, y - s * 0.28, s * 0.36, s * 0.24, -0.4);
}

/** Pointed streak from (x, y) along direction `a`, thickest at its start. */
export function streak(g: G, fill: string, x: number, y: number, a: number, len: number, w: number, ink = 3.2): void {
  const c = Math.cos(a);
  const s = Math.sin(a);
  g.beginPath();
  g.moveTo(x - s * w, y + c * w);
  g.quadraticCurveTo(x - c * w, y - s * w, x + s * w, y - c * w);
  g.lineTo(x + c * len, y + s * len);
  g.closePath();
  inked(g, fill, ink);
}

// Where rig.ts puts the front hand at rest and at the moment of the blow.
const REST_PF: XY = [20, -25];
const BLOW_PF: Partial<Record<Pose, XY>> = {
  jab: [47, -38], dash: [44, -34], upper: [13, -98], sweep: [40, -12], kick: [4, -34], throw: [42, -40], headbutt: [-14, -20],
  spin: [34, -40], slam: [27, -58], boo: [34, -62], pulse: [34, -66], cross: [-12, -28], overhead: [50, -34], clap: [43, -56],
  stomp: [28, -20], twirl: [46, -46], back: [44, -58], hug: [43, -42], aim: [46, -48], crouch: [22, -14], glide: [25, -80], drink: [12, -64],
};

/** How much of the wind-up pose (`w`) and of the strike pose (`s`) the body is in; the rest is REST. */
export const phase = { w: 0, s: 0 };

/** Sets `phase` for this frame, so that props can follow a path of their own from pose to pose. */
export function readPhase(r: Rig): void {
  phase.w = phase.s = 0;
  if (!r.pose) return;
  if (r.wind < 0.65) {
    const k = r.wind / 0.65;
    phase.w = 1 - (1 - k) * (1 - k);
  } else if (r.wind < 1) {
    phase.s = (r.wind - 0.65) / 0.35;
    phase.w = 1 - phase.s;
  } else if (r.hit > 0) phase.s = 1;
  else {
    const to = BLOW_PF[r.pose] ?? REST_PF;
    const d = Math.hypot(to[0] - REST_PF[0], to[1] - REST_PF[1]);
    phase.s = d ? clamp(Math.hypot(r.pf[0] - REST_PF[0], r.pf[1] - REST_PF[1]) / d, 0, 1) : 0;
  }
}

/** Rest, wind-up and strike value mixed by `phase`. */
export const keyed = (rest: number, wind: number, blow: number) => rest + (wind - rest) * phase.w + (blow - rest) * phase.s;

/**
 * A found weapon is drawn at `r.pf` whatever a character does with its own body. This gives the
 * rig whose front hand still lands there after `p.at(0, py, turn, ..., sx, sy)` about that point.
 */
export function gripping(r: Rig, turn: number, sx = 1, sy = 1, py = -36): Rig {
  if (!r.armed) return r;
  const x = r.pf[0];
  const y = r.pf[1] - py;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return { ...r, pf: [(x * c + y * s) / sx, (y * c - x * s) / sy + py] };
}

// ---------------------------------------------------------------- Lì

const headPath = (g: G) => {
  g.moveTo(-32, 0);
  g.bezierCurveTo(-32, -22, -17, -32, 1, -32);
  g.bezierCurveTo(21, -32, 34, -22, 34, -1);
  g.bezierCurveTo(37, 17, 22, 26, 5, 26);
  g.bezierCurveTo(-15, 26, -35, 18, -32, 0);
};

// Fringe: filled without ink so it melts into the back hair; only its lower edge gets a line.
const fringeEdge = (g: G) => {
  g.moveTo(-34, 5);
  g.bezierCurveTo(-29, 9, -21, 4, -20, -10);
  g.bezierCurveTo(-16, -2, -6, -3, -4, -14);
  g.bezierCurveTo(1, -5, 13, -7, 15, -18);
  g.bezierCurveTo(20, -8, 31, -5, 35, -9);
};
const fringe = (g: G) => {
  fringeEdge(g);
  g.bezierCurveTo(35, -26, 18, -36, 1, -36);
  g.bezierCurveTo(-20, -36, -36, -22, -36, 2);
  g.closePath();
};

const torso = (g: G) => {
  g.moveTo(-10, -40);
  g.bezierCurveTo(-13, -30, -18, -22, -16, -11);
  g.quadraticCurveTo(0, -7, 16, -11);
  g.bezierCurveTo(18, -22, 13, -30, 11, -40);
  g.closePath();
};

const hips = (g: G) => {
  g.moveTo(-15, -16);
  g.lineTo(15, -16);
  g.quadraticCurveTo(17, -8, 13, -6);
  g.lineTo(-13, -6);
  g.quadraticCurveTo(-17, -8, -15, -16);
};

const shortsLeg = (g: G) => {
  g.moveTo(-6.5, -3);
  g.lineTo(-9, 8);
  g.quadraticCurveTo(0, 10.5, 9, 8);
  g.lineTo(6.5, -3);
  g.closePath();
};

const footPath = (g: G) => {
  g.moveTo(-6, -3);
  g.quadraticCurveTo(-8, 4.5, 0, 4.5);
  g.lineTo(9, 4.5);
  g.quadraticCurveTo(14.5, 3.5, 12, -1.5);
  g.quadraticCurveTo(8, -5, 2, -6);
  g.quadraticCurveTo(-4, -7, -6, -3);
};

// Slipper lying along +x with the hand at the origin.
const slipperPath = (g: G) => {
  g.moveTo(-9, 0);
  g.bezierCurveTo(-10, -9, -2, -9, 5, -9.5);
  g.bezierCurveTo(16, -14, 27, -11, 27, 0);
  g.bezierCurveTo(27, 11, 16, 14, 5, 9.5);
  g.bezierCurveTo(-2, 9, -10, 9, -9, 0);
};
const solePath = (g: G) => {
  g.translate(0.5, 5);
  slipperPath(g);
  g.translate(-0.5, -5);
};
const HOLES: readonly (readonly [number, number])[] = [
  [8.5, -5], [8.5, 0.6], [8.5, 6], [14, -7], [14, -1.8], [14, 3.6], [14, 8.6], [19.5, -4.6], [19.5, 0.8], [19.5, 6], [23.6, -1.4], [23.6, 3.2],
];

function slipperArt(g: G): void {
  dot(g, SKIN_LOW, -2.5, 0, 4, 5.5);
  curve(g, C.ink, 2.6, 3.5, -8, 0, 0, 3.5, 8);
  g.fillStyle = HOLE;
  g.beginPath();
  for (const [x, y] of HOLES) {
    g.moveTo(x + 1.9, y);
    g.arc(x, y, 1.9, 0, Math.PI * 2);
  }
  g.fill();
}

function slipper(p: Pen, x: number, y: number, ang: number, k: number): void {
  // Keep the thick sole on the lower side whichever way the slipper points.
  const flip = Math.cos(ang) < 0 ? -1 : 1;
  p.at(x, y, ang, () => {
    p.shape(SOLE, solePath, 3.6);
    p.shape(IVORY, slipperPath, 3.6);
    p.detail(slipperArt);
  }, k, k * flip);
}

function leg(p: Pen, hx: number, foot: readonly [number, number], kick: number): void {
  const [fx, fy] = foot;
  const hy = -15;
  const a = Math.atan2(fy - hy, fx - hx) - Math.PI / 2;
  p.tube(SKIN, 11.5, [[hx, hy], [fx, fy - 2]]);
  p.at(hx, hy, a, () => p.shape(SHORTS, shortsLeg));
  // A lifted foot trails its toes; a kicking foot shows the sole.
  const lift = clamp((-fy - 4) / 12, 0, 1);
  const rot = kick ? -1.15 * kick : lift * (fx < 0 ? 0.9 : -0.35);
  p.at(fx, fy, rot, () => {
    p.shape(SKIN, footPath);
    p.detail((g) => {
      curve(g, C.ink, 1.9, 9.6, 0, 8.6, 1.6, 8.9, 3.2);
      curve(g, C.ink, 1.9, 6, -0.6, 5, 1.2, 5.3, 3);
    });
  }, 1 + kick * 0.45);
}

function arm(p: Pen, side: number, hand: readonly [number, number], bare: boolean, grow: number): void {
  const sx = side * 11;
  const sy = -30;
  const [hx, hy] = hand;
  p.tube(SKIN, 10.5, [[sx, sy], elbow(sx, sy, hx, hy, side), [hx, hy]]);
  if (bare) p.shape(SKIN, (g) => g.arc(hx, hy, 6.5, 0, 7));
  else slipper(p, hx, hy, aim(sx, sy, hx, hy, side, side > 0 ? -0.38 : -0.12), grow);
}

function hairBack(p: Pen, r: Rig): void {
  // Tips lag behind the movement: blown back when running, up when falling, down when rising.
  const wob = Math.sin(r.t * 3.1);
  const tx = wob * 0.8 - r.run * 4;
  const ty = clamp(-r.vy * 0.55, -7, 5) + Math.sin(r.t * 3.1 + 1) * 0.7;
  // A crow's nest: big round puffs, with two straws from the sleeping mat still in it.
  p.tube(C.mung, 6, [[-34, -36], [-47 + tx, -57 + ty]], 3.4);
  p.tube(C.mung, 6, [[-30, -40], [-35 + tx, -64 + ty]], 3.4);
  p.shape(HAIR, (g) => {
    g.moveTo(-27, 15);
    g.bezierCurveTo(-46 + tx, 21 + ty, -56 + tx, -2 + ty, -40, -7);
    g.bezierCurveTo(-64 + tx, -10 + ty, -58 + tx, -38 + ty, -37, -28);
    g.bezierCurveTo(-52 + tx, -46 + ty, -31 + tx, -64 + ty, -17, -42);
    g.bezierCurveTo(-18 + tx, -67 + ty, 12 + tx, -66 + ty, 8, -40);
    g.bezierCurveTo(16 + tx * 0.6, -56 + ty, 40 + tx * 0.6, -46 + ty, 31, -28);
    g.bezierCurveTo(46, -30, 47, -9, 36, -6);
    g.lineTo(0, 0);
    g.closePath();
  });
}

function cowlick(p: Pen, r: Rig): void {
  const bounce = r.air ? clamp(r.vy * 0.035, -0.45, 0.45) : 0;
  const a = Math.sin(r.t * 4.2) * 0.07 + r.run * Math.sin(r.t * 17) * 0.16 - r.run * 0.25 - bounce;
  p.at(17, -30, a, () => p.shape(HAIR, (g) => {
    g.moveTo(-7, 2);
    g.bezierCurveTo(-8, -14, 0, -28, 14, -29);
    g.bezierCurveTo(24, -29, 26, -18, 18, -15);
    g.bezierCurveTo(19, -20, 15, -21, 12, -18);
    g.bezierCurveTo(7, -13, 6, -6, 7, 3);
    g.closePath();
  }), 1, 1 - bounce * 0.35);
}

function plaster(g: G, loose: number): void {
  g.save();
  g.translate(7, 8);
  g.rotate(-0.16);
  g.beginPath();
  g.roundRect(-9.5, -3.8, 19, 7.6, 3.6);
  inked(g, '#FFE9C9', 2.4);
  g.fillStyle = '#FFB59A';
  g.fillRect(-3.4, -2.6, 6.8, 5.2);
  if (loose) {
    // One end has popped off.
    g.beginPath();
    g.moveTo(5, -3.6);
    g.quadraticCurveTo(13, -6, 14, -12);
    g.lineTo(8.5, -11);
    g.quadraticCurveTo(7, -6, 4, -3.6);
    inked(g, '#FFE9C9', 2.2);
  }
  g.restore();
}

/** Open mouth with an upper row of teeth, one of them missing. */
function shout(g: G, x: number, y: number, w: number, h: number, tilt: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.beginPath();
  g.moveTo(-w, -h * 0.55);
  g.quadraticCurveTo(0, -h * 0.25, w, -h * 0.55);
  g.bezierCurveTo(w * 1.05, h * 0.8, w * 0.4, h, 0, h);
  g.bezierCurveTo(-w * 0.4, h, -w * 1.05, h * 0.8, -w, -h * 0.55);
  g.closePath();
  g.fillStyle = MOUTH;
  g.fill();
  g.save();
  g.clip();
  dot(g, TONGUE, 0, h * 0.95, w * 0.62, h * 0.55);
  g.fillStyle = '#fff';
  g.fillRect(-w, -h, w * 0.92, h * 1.05);
  g.fillRect(w * 0.42, -h, w, h * 1.05);
  g.restore();
  g.strokeStyle = C.ink;
  g.lineWidth = 2.8;
  g.stroke();
  g.restore();
}

function face(g: G, r: Rig): void {
  const m = r.mood;
  const t = r.t;
  g.globalAlpha = m === 'atk' || m === 'win' ? 0.95 : 0.75;
  dot(g, C.pink, -16, 13, 6.6, 4.4);
  dot(g, C.pink, 28, 12, 5.2, 4.2);
  g.globalAlpha = 1;
  const L = -7;
  const R = 20.5;

  if (m === 'idle') {
    shinyEye(g, L, 2.5, 6.6, 8.4, '#B4603F');
    shinyEye(g, R, 2.5, 6.2, 8.4, '#B4603F');
    curve(g, HAIR, 4, -15, -8, -8, -11, -1.5, -7.5);
    curve(g, HAIR, 4, 14, -6.5, 20, -10.5, 28, -11.5);
    // Lopsided grin with a gap.
    g.beginPath();
    g.moveTo(-1, 15.6);
    g.quadraticCurveTo(10, 18, 19.5, 13);
    g.quadraticCurveTo(19, 22.4, 9.5, 22.6);
    g.quadraticCurveTo(1.5, 22.4, -1, 15.6);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.fillStyle = MOUTH;
    g.fillRect(7.4, 16.4, 5, 5.6);
    g.strokeStyle = C.ink;
    g.lineWidth = 2.6;
    g.stroke();
  } else if (m === 'blink') {
    curve(g, C.ink, 3.4, L - 6.5, 2, L, 8, L + 6, 2);
    curve(g, C.ink, 3.4, R - 6, 2, R, 8, R + 6, 2);
    curve(g, HAIR, 4, -15, -7, -8, -9, -1.5, -6);
    curve(g, HAIR, 4, 14, -6, 20, -9, 28, -9);
    curve(g, C.ink, 2.9, 0, 17, 10, 23, 19, 15.5);
  } else if (m === 'atk') {
    shinyEye(g, L, 4, 6.6, 7.4, '#E2603F');
    shinyEye(g, R, 4, 6.2, 7.4, '#E2603F');
    // Heavy slanted brows cut into the eyes.
    curve(g, HAIR, 6, -17, -8, -9, -5, 0, 0.5);
    curve(g, HAIR, 6, 13.5, 0.5, 21, -5, 29, -9);
    shout(g, 9, 17.4, 10.5, 7.6, -0.06);
  } else if (m === 'hurt') {
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(-14, -4); g.lineTo(-2, 2); g.lineTo(-14, 8);
    g.moveTo(27, -4); g.lineTo(15.5, 2); g.lineTo(27, 8);
    g.stroke();
    curve(g, HAIR, 4, -16, -9, -9, -13, -3, -11);
    curve(g, HAIR, 4, 16, -11, 22, -13, 29, -9);
    // Clenched zigzag teeth.
    g.beginPath();
    g.roundRect(-2, 14.6, 22, 8.6, 4);
    inked(g, '#fff', 2.6);
    g.beginPath();
    g.moveTo(-1, 19.4);
    for (let i = 1; i <= 5; i++) g.lineTo(-1 + i * 4, i % 2 ? 17 : 21);
    g.lineWidth = 2;
    g.stroke();
    dot(g, TEAR, -20, 0, 2.6, 3.6, 0.5);
    dot(g, TEAR, 33, -1, 2.4, 3.4, -0.5);
  } else if (m === 'dizzy') {
    swirlEye(g, L, 2, 8.4, t * 7);
    swirlEye(g, R + 0.5, 2, 7.8, -t * 7);
    curve(g, HAIR, 4, -16, -9, -10, -13, -2, -9);
    curve(g, HAIR, 4, 14, -10, 21, -8, 28, -12);
    const w = Math.sin(t * 9) * 1.4;
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-2, 18 + w);
    g.quadraticCurveTo(2, 13.5 - w, 6, 18);
    g.quadraticCurveTo(10, 22.5 + w, 14, 18);
    g.quadraticCurveTo(17, 14.5 - w, 20, 18 - w);
    g.stroke();
    // Tongue lolling out.
    g.beginPath();
    g.moveTo(8, 20);
    g.quadraticCurveTo(7, 27, 11.5, 27);
    g.quadraticCurveTo(15.5, 26, 14, 18.6);
    inked(g, TONGUE, 2.2);
  } else if (m === 'win') {
    curve(g, C.ink, 3.8, L - 7, 5, L, -8, L + 7, 5);
    curve(g, C.ink, 3.8, R - 6.5, 5, R, -8, R + 6.5, 5);
    curve(g, HAIR, 4, -16, -9, -9, -14, -2, -10);
    curve(g, HAIR, 4, 15, -10, 21, -14, 29, -10);
    shout(g, 8, 17, 12.5, 8.8, -0.04);
  } else {
    const q = Math.sin(t * 11) * 0.7;
    shinyEye(g, L, 3.5, 7.2, 8.6, '#C98056');
    shinyEye(g, R, 3.5, 6.8, 8.6, '#C98056');
    dot(g, '#fff', L + 2.6, 6.6, 1.8 + q * 0.4);
    dot(g, '#fff', R + 2.6, 6.6, 1.8 + q * 0.4);
    g.fillStyle = TEAR;
    dot(g, TEAR, L, 11.5, 6.4, 2.6);
    dot(g, TEAR, R, 11.5, 6, 2.6);
    curve(g, HAIR, 4, -17, -4, -11, -7, -3, -11);
    curve(g, HAIR, 4, 16, -11, 23, -7, 29, -4);
    curve(g, C.ink, 3, 3, 21 + q, 9.5, 14 - q, 16, 21 + q);
  }
  plaster(g, m === 'hurt' || m === 'dizzy' ? 1 : 0);
  if (m === 'sad') {
    // Snot bubble breathing in and out.
    const b = 4.4 + Math.sin(t * 3) * 1.3;
    g.beginPath();
    g.arc(15 + b * 0.5, 13 + b * 0.3, b, 0, 7);
    inked(g, '#D9F4FF', 1.9);
    dot(g, '#fff', 14 + b * 0.4, 11.6, b * 0.3);
  }
}

function headArt(p: Pen, r: Rig): void {
  cowlick(p, r);
  hairBack(p, r);
  p.shape(SKIN, headPath);
  p.shape(SKIN, (g) => g.ellipse(-27, 7, 6.5, 7.5, -0.2, 0, 7), 3.6);
  p.shape(HAIR, fringe, 0);
  p.detail((g) => {
    dot(g, SKIN_LOW, -26.5, 7.5, 2.6, 3.8, -0.2);
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.beginPath();
    fringeEdge(g);
    g.stroke();
    curve(g, HAIR_HI, 4.4, -26, -21, -20, -30, -10, -31);
    curve(g, HAIR_HI, 4, -17, -46, -18, -42, -15, -39);
    curve(g, HAIR_HI, 4, -40, -38, -36, -34, -33, -31);
    face(g, r);
    if (r.charge > 0) {
      const f = (r.t * 3) % 1;
      dot(g, TEAR, -37 - f * 6, 0 - f * 6, 2.8, 4, 0.8);
      dot(g, TEAR, 39 + f * 6, -4 - f * 6, 2.8, 4, -0.8);
    }
  });
}

const HEX = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)] as const);

function hexagon(g: G, fill: string, x: number, y: number, r: number): void {
  g.beginPath();
  for (const [cx, cy] of HEX) g.lineTo(x + cx * r, y + cy * r);
  g.closePath();
  inked(g, fill, 2.4);
}

/** Hexagon crumbs flying out over an arc. */
function crumbs(g: G, x: number, y: number, d: number, a0: number, a1: number, n: number, size: number): void {
  for (let i = 0; i < n; i++) {
    const a = mix(a0, a1, (i + 0.5) / n);
    const o = d * (i % 2 ? 0.82 : 1);
    hexagon(g, i % 2 ? C.cream : C.mung, x + Math.cos(a) * o, y + Math.sin(a) * o, size * (i % 2 ? 0.75 : 1));
  }
}

/** The mark a slap leaves behind: a see-through sole with its honeycomb. */
function slapPrint(g: G, x: number, y: number, rot: number, k: number, fade: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(k, k);
  g.translate(-9, 0);
  g.beginPath();
  slipperPath(g);
  g.globalAlpha *= 0.55 * fade;
  g.fillStyle = C.mung;
  g.fill();
  g.globalAlpha /= 0.55;
  g.strokeStyle = C.ink;
  g.lineWidth = 2.6;
  g.stroke();
  g.fillStyle = C.red;
  g.beginPath();
  for (const [hx, hy] of HOLES) {
    g.moveTo(hx + 2, hy);
    g.arc(hx, hy, 2, 0, 7);
  }
  g.moveTo(1, 0);
  g.arc(-1, 0, 2.4, 0, 7);
  g.fill();
  g.restore();
}

function strike(g: G, r: Rig, h: Hit): void {
  const k = r.hit || 1;
  const fade = clamp((1.15 - k) * 3, 0.25, 1);
  const { x, y } = h;
  const R = h.r;
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * fade;

  switch (r.move) {
    case 0: { // Vả trái: downwards
      const a = mix(-0.5, 0.9, k);
      swoosh(g, C.red, x - R * 0.5, y, R * 1.35, R * 1.05, a - 1.7, a, 13);
      slapPrint(g, x + R * 0.3, y - 2, -0.5, 0.95 + k * 0.25, fade);
      crumbs(g, x, y, R * (0.7 + k * 0.4), -1, 1, 3, 5);
      break;
    }
    case 19: { // Vả phải: the other slipper answers, upwards
      const a = mix(0.5, -0.9, k);
      swoosh(g, C.mung, x - R * 0.6, y, R * 1.55, R * 1.2, a + 1.8, a, 15);
      slapPrint(g, x + R * 0.35, y, 0.5, 1.02 + k * 0.25, fade);
      for (const b of [-0.7, 0, 0.7]) streak(g, C.red, x + Math.cos(b) * R * 1.25, y + Math.sin(b) * R * 1.2, b, 13, 4);
      break;
    }
    case 20: { // Úp cả đôi: both at once, with somebody's head in between
      const near = R * mix(0.72, 0.3, clamp(k * 2.2, 0, 1));
      for (const s of [-1, 1]) swoosh(g, s < 0 ? C.red : C.mung, x + 2, y, R * 1.2, R * 1.12, s * 2.3, s * 0.75, 12);
      g.beginPath();
      starPath(g, x + 4, y, R * (0.72 + k * 0.3), R * 0.42, k * 0.4, 9);
      inked(g, C.cream, 3.6);
      slapPrint(g, x + 4, y - near, 0.12, 1.12, fade);
      slapPrint(g, x + 4, y + near, -0.12, 1.12, fade);
      crumbs(g, x, y, R * (0.95 + k * 0.45), -1.5, 1.5, 6, 6);
      break;
    }
    case 1: // Dép lướt
      swoosh(g, C.red, x - R * 0.7, y, R * 1.6, R * 0.95, -1.25, 0.55 + k * 0.4, 14);
      slapPrint(g, x + R * 0.35, y, -0.15, 1.1 + k * 0.2, fade);
      crumbs(g, x, y, R * (0.75 + k * 0.4), -1.2, 1.2, 4, 5.5);
      for (let i = 0; i < 3; i++) streak(g, C.cream, -34 - i * 4, -58 + i * 19, Math.PI, 24 + (i % 2) * 10, 3.4, 3);
      break;
    case 2: { // Hất dép
      const a = mix(-1.5, -2.3, k);
      swoosh(g, C.red, x - 6, y + R * 0.45, R * 1.05, R * 1.25, a + 2.1, a, 15);
      slapPrint(g, x, y - R * 0.35, -1.45, 1 + k * 0.25, fade);
      crumbs(g, x, y, R * (0.75 + k * 0.35), -2.7, -0.4, 4, 5.5);
      break;
    }
    case 3: { // Gạt chân: low, along the ground
      const a = mix(1.7, 0, k);
      swoosh(g, C.red, x - 26, -7, R * 1.75, 15, a + 1.9, a, 12);
      for (let i = 0; i < 3; i++) puff(g, C.cream, '#fff', x - 6 + i * 15 + k * 12, -5 - i * 2 - k * 6, (12 - i * 2) * (0.5 + 0.5 * fade), i + k * 2);
      for (const b of [-1.9, -1.45, -1]) streak(g, C.mung, x + 8 + Math.cos(b) * 24, y - 6 + Math.sin(b) * 20, b, 14 + k * 6, 4);
      break;
    }
    case 5: // Đá bay
      swoosh(g, C.red, x - R * 0.75, y - R * 0.1, R * 1.6, R * 0.95, -1.1, 0.75, 14);
      g.beginPath();
      starPath(g, x + R * 0.45, y - 1, R * (0.5 + k * 0.18), R * 0.28, k * 0.5, 7);
      inked(g, C.mung, 3.2);
      crumbs(g, x, y, R * (0.85 + k * 0.35), -1.3, 0.9, 4, 5.5);
      for (let i = 0; i < 3; i++) streak(g, i === 1 ? C.mung : C.cream, -30 - i * 4, -60 + i * 20, Math.PI - 0.12, 34 - i * 5, 4, 3);
      break;
    case 6: { // Dép lốc xoáy
      const a = k * 7;
      for (let i = 0; i < 3; i++) {
        const w = R * (1.05 - i * 0.16);
        swoosh(g, i === 1 ? C.mung : C.red, x, y + 26 - i * 26, w, w * 0.34, a + i * 2.1, a + i * 2.1 + 2.5, 12, 3.6);
      }
      crumbs(g, x, y, R * 1.02, a, a + 6.28, 5, 5.5);
      break;
    }
    case 11: { // Xoay hai dép: a slipper at each end of a wheel
      const a = k * 6.5;
      for (const [i, color] of [C.red, C.mung].entries()) {
        const b = a + i * Math.PI;
        swoosh(g, color, x, y, R * 1.02, R * 0.72, b - 2.3, b, 15);
        slapPrint(g, x + Math.cos(b) * R, y + Math.sin(b) * R * 0.72, b + 1.57, 0.95, fade);
      }
      break;
    }
    case 14: // Đạp đầu: a bare footprint, and up again
      for (const s of [-1, 1]) streak(g, C.cream, x + s * 30, -34, -Math.PI / 2, 30, 4.4);
      swoosh(g, C.mung, x, y + 12, R * (0.95 + k * 0.35), R * 0.42, 0.15, 3, 11);
      g.beginPath();
      starPath(g, x, y + 10, R * (0.78 + k * 0.2), R * 0.46, 0.2, 9);
      inked(g, C.red, 3.4);
      dot(g, C.cream, x, y + 14, 7.4, 8.4);
      for (let i = -2; i <= 2; i++) dot(g, C.cream, x + i * 5, y + 1.6 + Math.abs(i) * 1.6, 2.5);
      break;
    default:
      if (h.g === 0) {
        // Giậm gót, on the way down: streaks beside the heels.
        for (let i = -1; i <= 1; i++) streak(g, i ? C.red : C.mung, x + i * 24, y - 26 + Math.abs(i) * 6, -Math.PI / 2, 42 - Math.abs(i) * 6, 5.5, 3.4);
      } else {
        const e = clamp((k - 0.4) / 0.6, 0.15, 1);
        const w = R * (0.55 + e * 0.45);
        swoosh(g, C.red, x, 0, w, w * 0.26, 0.5, 3.4, 13);
        swoosh(g, C.mung, x, 0, w * 0.96, w * 0.24, 2.7, -0.1, 11);
        crumbs(g, x, -4, w * 0.92, -2.85, -0.3, 6, 6.5);
      }
  }
  g.globalAlpha = alpha;
}

export const li: CharArt = {
  main: C.red,
  accent: C.mung,
  draw(p, r) {
    const [bx, by] = r.body;
    readPhase(r);
    const trip = r.move === 3 ? phase.s : 0; // the shared kick goes for the stomach, this one for the ankles
    const kick = r.pose === 'kick' ? clamp((r.ff[0] - 14) / 26, 0, 1) : 0;
    const ff: XY = [mix(r.ff[0], 32, trip), mix(r.ff[1], 8, trip)];
    const slaps = r.pose !== 'kick' && r.pose !== 'stomp' && r.pose !== 'slam';
    const grow = r.charge > 0 ? 1 + 0.35 * r.charge : r.hit > 0 && slaps ? 1.18 : 1;
    // Slaps that belong to the back hand, or to both.
    const other = r.hit > 0 && (r.move === 19 || r.move === 20 || r.move === 11) ? 1.18 : 1;
    // Cheering hands go beside the head rather than over the eyes.
    const out = r.mood === 'win' ? 13 : 0;
    const pf: [number, number] = r.armed ? r.pf : [r.pf[0] + out, r.pf[1]];
    const thrown = r.pose === 'throw' && r.wind >= 1;
    const behind = pf[0] < 2 && pf[1] < -45;
    const front = () => arm(p, 1, pf, r.armed || thrown, grow);

    const lead = r.move === 19 && phase.s > 0.3; // reaching across, in front of him
    if (!lead) arm(p, -1, [r.pb[0] - out, r.pb[1]], false, other);
    if (behind) front();
    leg(p, -7, r.fb, 0);
    p.at(bx, by + 24, 0, () => {
      p.shape(SHORTS, hips);
      p.shape(SHIRT, torso);
      p.detail((g) => {
        // Bare shoulders at the arm holes, a shaded hem, and yesterday's fish sauce.
        curve(g, SHIRT_LOW, 3.4, -13, -14.5, 0, -10.5, 13, -14.5);
        curve(g, SKIN, 6, -12, -34, -10, -29, -12, -26);
        curve(g, C.ink, 2.2, -8, -36, -5.5, -28, -13.5, -24);
        dot(g, SOLE, 5, -21, 3.6, 2.8, 0.3);
        dot(g, SOLE, 9.4, -17.6, 1.6, 1.4);
      });
    });
    leg(p, 7, ff, kick);
    p.detail((g) => {
      g.strokeStyle = '#fff';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(1, -10.5); g.lineTo(-2 - r.run * 2, -5);
      g.moveTo(1, -10.5); g.lineTo(4 - r.run * 2, -4.5);
      g.stroke();
      curve(g, SHORTS_LOW, 2, -12, -8, -9, -7, -6, -7.5);
    });
    p.at(r.head[0], r.head[1], r.headRot, () => headArt(p, r));
    if (lead) arm(p, -1, r.pb, false, other);
    if (!behind) front();
  },
  strike,
};
