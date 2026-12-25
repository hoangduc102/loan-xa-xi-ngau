// Mãng Cầu: custard-apple hair buns, pink áo bà ba, wooden clogs and a star lantern.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';
import { aim, clamp, curve, dot, elbow, inked, mix, shinyEye, starPath, swirlEye, swoosh } from './li.ts';

type G = CanvasRenderingContext2D;

const SKIN = '#FFE2CB';
const HAIR = '#754089';
const HAIR_HI = '#A56BB8';
const SCALE = '#B7E07A'; // custard-apple bumps
const SCALE_HI = '#DDF5AC';
const GAP = '#5C9E4C';
const BLOUSE = '#FF86AF';
const BLOUSE_LOW = '#E95C8E';
const TROUSERS = '#5B5596';
const WOOD = '#D9925A';
const STAR = '#F2405F';
const STAR_HI = '#FF8794';
const MOUTH = '#962B55';
const TONGUE = '#FF8FA6';
const TEAR = '#8FD8FF';
const GLOW = '#C65BB0';

// ---------------------------------------------------------------- lantern

const LANTERN_R = 20;
const STICK = 22;

function tassel(p: Pen, x: number, y: number, a: number, color: string): void {
  p.at(x, y, a, () => p.shape(color, (g) => {
    g.moveTo(-1.6, 0);
    g.lineTo(-3.8, 14);
    g.lineTo(-1.2, 12);
    g.lineTo(0.4, 15);
    g.lineTo(1.8, 12);
    g.lineTo(4, 13.4);
    g.lineTo(1.6, 0);
    g.closePath();
  }, 2.6));
}

function lantern(p: Pen, r: Rig, hx: number, hy: number, dir: number): void {
  const x = hx + Math.cos(dir) * STICK;
  const y = hy + Math.sin(dir) * STICK;
  const swing = Math.sin(r.t * 2.7) * 0.09 - r.run * 0.25 + (r.hit > 0 ? r.hit * 1.6 : 0);
  const drag = Math.sin(r.t * 3.3) * 0.16 + r.run * 0.7 + clamp(r.vy * 0.04, -0.3, 0.5);
  p.tube(WOOD, 5.5, [[hx - Math.cos(dir) * 6, hy - Math.sin(dir) * 6], [x, y]], 3.4);
  tassel(p, x - 7, y + 12, drag + 0.12, C.mung);
  tassel(p, x + 7, y + 12, drag - 0.12, C.pandan);
  p.at(x, y, swing, () => {
    p.shape(C.mung, (g) => g.arc(0, 0, 15, 0, 7), 3.6);
    p.shape(STAR, (g) => starPath(g, 0, 0, LANTERN_R, 9.2, 0), 3.6);
    p.detail((g) => {
      // Cellophane folds: one lit facet per point, and a warm candle heart.
      g.fillStyle = STAR_HI;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
        g.lineTo(Math.cos(a - 0.63) * 7.6, Math.sin(a - 0.63) * 7.6);
      }
      g.fill();
      dot(g, '#FFF3B0', 0, 0, 4.4 + Math.sin(r.t * 6) * 0.5);
    });
  });
}

// ---------------------------------------------------------------- body

const blouse = (g: G, flare: number) => {
  g.moveTo(-9, -40);
  g.bezierCurveTo(-12, -30, -16, -20, -18 - flare, -10);
  g.quadraticCurveTo(-9, -6.5, 0, -6.5);
  g.quadraticCurveTo(10, -6.5, 18 + flare * 0.5, -10);
  g.bezierCurveTo(16, -20, 12, -30, 10, -40);
  g.closePath();
};

function leg(p: Pen, hx: number, foot: readonly [number, number]): void {
  const [fx, fy] = foot;
  const hy = -15;
  const len = Math.hypot(fx - hx, fy - hy);
  const a = Math.atan2(fy - hy, fx - hx) - Math.PI / 2;
  const lift = clamp((-fy - 4) / 12, 0, 1);
  p.at(fx, fy, lift * (fx < 0 ? 0.8 : -0.35), () => {
    p.shape(SKIN, (g) => g.ellipse(3, -1.5, 8, 4.6, 0, 0, 7), 3.4);
    p.shape(WOOD, (g) => {
      g.moveTo(-6.5, 0.4);
      g.lineTo(12, 0.4);
      g.quadraticCurveTo(13, 3.4, 9.5, 5);
      g.lineTo(-5.5, 5);
      g.quadraticCurveTo(-8, 3, -6.5, 0.4);
    }, 3.4);
    p.detail((g) => curve(g, C.red, 3.6, 3, -0.4, 5.5, -6.4, 9, -0.4));
  });
  p.at(hx, hy, a, () => p.shape(TROUSERS, (g) => {
    g.moveTo(-6.5, -3);
    g.lineTo(-9, len - 2);
    g.quadraticCurveTo(0, len + 1, 9, len - 2);
    g.lineTo(6.5, -3);
    g.closePath();
  }));
}

function arm(p: Pen, side: number, hx: number, hy: number): void {
  const sx = side * 10;
  const sy = -30;
  const [cx, cy] = elbow(sx, sy, hx, hy, side);
  // Wide sleeve over the first three quarters of the arm, on the same curve.
  const k = 0.72;
  const ax = mix(sx, cx, k);
  const ay = mix(sy, cy, k);
  p.tube(SKIN, 9.5, [[sx, sy], [cx, cy], [hx, hy]]);
  p.tube(BLOUSE, 13.5, [[sx, sy], [ax, ay], [mix(ax, mix(cx, hx, k), k), mix(ay, mix(cy, hy, k), k)]]);
  p.shape(SKIN, (g) => g.arc(hx, hy, 5.8, 0, 7), 3.8);
}

// ---------------------------------------------------------------- head

const BUN_BUMPS = 8;
const bunPath = (g: G) => {
  for (let i = 0; i < BUN_BUMPS; i++) {
    const a = (i / BUN_BUMPS) * Math.PI * 2;
    g.arc(Math.cos(a) * 11.6, Math.sin(a) * 11.6, 5.6, a - 1.15, a + 1.15);
  }
  g.closePath();
};

function bun(p: Pen, x: number, y: number, a: number, fruit: boolean, r: Rig): void {
  p.at(x, y, a, () => {
    if (fruit) {
      p.tube(C.leaf, 4.5, [[1, -12], [2, -22]], 3.4);
      p.at(2, -20, Math.sin(r.t * 2.9) * 0.12 + clamp(-r.vy * 0.03, -0.4, 0.4), () =>
        p.shape(C.pandan, (g) => {
          g.moveTo(0, 0);
          g.quadraticCurveTo(6, -11, 19, -7);
          g.quadraticCurveTo(13, 4, 0, 0);
        }, 3.4));
    }
    p.shape(GAP, bunPath);
    p.detail((g) => {
      for (let i = 0; i < BUN_BUMPS; i++) {
        const b = (i / BUN_BUMPS) * Math.PI * 2;
        dot(g, SCALE, Math.cos(b) * 11, Math.sin(b) * 11, 4.2);
      }
      for (let i = 0; i < 4; i++) {
        const b = (i / 4) * Math.PI * 2 + 0.4;
        dot(g, SCALE, Math.cos(b) * 4.4, Math.sin(b) * 4.4, 3.5);
      }
      dot(g, SCALE_HI, -8.4, -8.4, 2.4);
      dot(g, SCALE_HI, -1.2, -11.8, 2);
      dot(g, SCALE_HI, -11.8, -0.8, 1.9);
      dot(g, SCALE_HI, -3, -3.4, 1.8);
    });
  });
}

const headPath = (g: G) => {
  g.moveTo(-31, 0);
  g.bezierCurveTo(-31, -22, -16, -32, 2, -32);
  g.bezierCurveTo(21, -32, 33, -22, 33, -1);
  g.bezierCurveTo(36, 15, 21, 26, 6, 26);
  g.bezierCurveTo(-13, 26, -34, 17, -31, 0);
};

// Thick blunt fringe with a cheek lock on each side.
const fringeEdge = (g: G) => {
  g.moveTo(-34, 17);
  g.quadraticCurveTo(-25, 13, -23, -3);
  g.quadraticCurveTo(-16, -3.5, -11, -9.5);
  g.quadraticCurveTo(-3, -4, 6, -10);
  g.quadraticCurveTo(14, -4, 21, -10);
  g.quadraticCurveTo(26, -5, 28.6, -4);
  g.quadraticCurveTo(29, 6, 36, 11);
};
const fringe = (g: G) => {
  fringeEdge(g);
  g.bezierCurveTo(38, -24, 20, -36, 2, -36);
  g.bezierCurveTo(-20, -36, -38, -22, -34, 17);
  g.closePath();
};

function lashes(g: G, x: number, y: number, rx: number, ry: number, side: number): void {
  g.strokeStyle = C.ink;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(x + side * rx * 0.75, y - ry * 0.6);
  g.lineTo(x + side * (rx + 3.8), y - ry * 0.95);
  g.moveTo(x + side * rx * 0.95, y - ry * 0.2);
  g.lineTo(x + side * (rx + 4.4), y - ry * 0.32);
  g.stroke();
}

function laugh(g: G, x: number, y: number, w: number, h: number): void {
  g.beginPath();
  g.moveTo(x - w, y - h * 0.5);
  g.quadraticCurveTo(x, y - h * 0.2, x + w, y - h * 0.6);
  g.bezierCurveTo(x + w, y + h * 0.8, x + w * 0.4, y + h, x, y + h);
  g.bezierCurveTo(x - w * 0.5, y + h, x - w, y + h * 0.7, x - w, y - h * 0.5);
  g.closePath();
  g.fillStyle = MOUTH;
  g.fill();
  g.save();
  g.clip();
  dot(g, TONGUE, x, y + h, w * 0.66, h * 0.62);
  g.fillStyle = '#fff';
  g.fillRect(x - w * 0.62, y - h, w * 1.3, h * 0.98);
  g.restore();
  g.strokeStyle = C.ink;
  g.lineWidth = 2.7;
  g.stroke();
}

function face(g: G, r: Rig): void {
  const m = r.mood;
  const t = r.t;
  g.globalAlpha = 0.72;
  dot(g, C.pink, -15, 14, 6.6, 4.4);
  dot(g, C.pink, 27.5, 13, 5, 4.2);
  g.globalAlpha = 1;
  const L = -7;
  const R = 20;

  if (m === 'idle' || m === 'blink') {
    shinyEye(g, L, 4, 6.8, 8.8, GLOW);
    lashes(g, L, 4, 6.8, 8.8, -1);
    if (m === 'idle') {
      shinyEye(g, R, 4, 6.2, 8.8, GLOW);
      lashes(g, R, 4, 5.6, 8.8, 1);
    } else {
      // Her blink is a wink.
      curve(g, C.ink, 3.4, R - 6, 6, R, 0, R + 6.5, 6);
      curve(g, C.ink, 2.4, R + 4, 3, R + 7, 2, R + 9, 0);
    }
    // Tongue poking out of a cat-like smile.
    g.beginPath();
    g.moveTo(8, 17);
    g.lineTo(8, 20.4);
    g.quadraticCurveTo(11.5, 25.4, 15, 20);
    g.lineTo(15, 16.4);
    inked(g, TONGUE, 2.2);
    curve(g, C.ink, 2.8, 0, 14, 4, 19.6, 8.4, 16.4);
    curve(g, C.ink, 2.8, 8.4, 16.4, 14, 19, 17, 13);
  } else if (m === 'atk') {
    shinyEye(g, L, 5, 6.8, 7.8, '#F0567F');
    shinyEye(g, R, 5, 6.2, 7.8, '#F0567F');
    lashes(g, L, 3, 6.8, 7.8, -1);
    lashes(g, R, 3, 5.6, 7.8, 1);
    curve(g, HAIR, 5, -16, -5, -8, -3.4, -0.5, 1);
    curve(g, HAIR, 5, 13, 1, 20, -3.4, 27, -5.5);
    // Tiny roar with one fang.
    g.beginPath();
    g.moveTo(1, 14.6);
    g.quadraticCurveTo(10, 11, 17, 14);
    g.quadraticCurveTo(19, 23.4, 9, 23.4);
    g.quadraticCurveTo(-0.5, 23.4, 1, 14.6);
    g.closePath();
    inked(g, MOUTH, 2.7);
    dot(g, TONGUE, 9, 20.8, 4.4, 1.8);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(10.6, 13.2);
    g.lineTo(15.6, 14);
    g.lineTo(12.8, 18.6);
    g.fill();
  } else if (m === 'hurt') {
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(-14, -2); g.lineTo(-2, 4); g.lineTo(-14, 10);
    g.moveTo(26.5, -2); g.lineTo(15, 4); g.lineTo(26.5, 10);
    g.stroke();
    // Wailing "o" and tears popping off.
    g.beginPath();
    g.ellipse(7, 18, 5.4, 5.6, 0, 0, 7);
    inked(g, MOUTH, 2.7);
    dot(g, TONGUE, 7, 21, 3.2, 1.8);
    dot(g, TEAR, -20, 1, 2.6, 3.8, 0.6);
    dot(g, TEAR, -23, 8, 2, 3, 0.9);
    dot(g, TEAR, 31.5, 1, 2.4, 3.6, -0.6);
  } else if (m === 'dizzy') {
    swirlEye(g, L, 4, 8.6, t * 7);
    swirlEye(g, R, 4, 7.8, -t * 7 + 2);
    const w = Math.sin(t * 9) * 1.3;
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-1, 18 - w);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(1.5 + i * 5, i % 2 ? 23 - w : 13.6 + w, 4 + i * 5, 18.4);
    g.stroke();
  } else if (m === 'win') {
    curve(g, C.ink, 3.8, L - 7, 7, L, -6, L + 7, 7);
    curve(g, C.ink, 3.8, R - 6.5, 7, R, -6, R + 6.5, 7);
    curve(g, C.ink, 2.4, L - 6, 4, L - 9, 3, L - 11, 0.6);
    curve(g, C.ink, 2.4, R + 5.6, 4, R + 8.4, 3, R + 10, 0.6);
    laugh(g, 7, 17, 11, 8.4);
  } else {
    const q = Math.sin(t * 11) * 0.7;
    shinyEye(g, L, 5, 7.4, 9, '#D98CCB');
    shinyEye(g, R, 5, 6.8, 9, '#D98CCB');
    dot(g, '#fff', L + 2.8, 8, 1.9 + q * 0.4);
    dot(g, '#fff', R + 2.8, 8, 1.9 + q * 0.4);
    curve(g, HAIR, 3.6, -16, -3, -11, -6.4, -4, -8.4);
    curve(g, HAIR, 3.6, 16, -8.4, 22, -6.4, 27, -3);
    // Two fat tears rolling down, and a trembling pout.
    const f = (t * 0.7) % 1;
    dot(g, TEAR, L - 4, 13 + f * 6, 2.8, 3.8);
    dot(g, TEAR, R + 4, 13 + ((f + 0.5) % 1) * 6, 2.6, 3.6);
    curve(g, C.ink, 3, 1, 20.6 + q, 7, 13.6 - q, 13, 20.6 + q);
    curve(g, C.ink, 2.2, 4.4, 23, 7, 21.8, 9.6, 23);
  }
}

function headArt(p: Pen, r: Rig): void {
  // Buns lag a little behind the head.
  const drop = clamp(r.vy * -0.22, -3, 3) + Math.sin(r.t * 3.1 + 0.8) * 0.5 + r.run * Math.abs(Math.sin(r.t * 17)) * 2;
  const back = r.run * 2;
  bun(p, -24 - back, -34 + drop, -0.35 - r.run * 0.12, false, r);
  bun(p, 26 - back, -35 + drop, 0.25 - r.run * 0.12, true, r);
  const flick = Math.sin(r.t * 2.6) * 0.8 - r.run * 5;
  const rise = clamp(-r.vy * 0.5, -7, 3);
  p.shape(HAIR, (g) => {
    g.moveTo(-20, 24);
    g.quadraticCurveTo(-32, 28, -40 + flick, 22 + rise);
    g.quadraticCurveTo(-34, 17, -35, 8);
    g.bezierCurveTo(-41, -24, -22, -37, 2, -37);
    g.bezierCurveTo(24, -37, 40, -24, 37, 2);
    g.quadraticCurveTo(38, 10, 40 + flick * 0.4, 15 + rise * 0.6);
    g.quadraticCurveTo(32, 18, 26, 14);
    g.closePath();
  });
  p.shape(SKIN, headPath);
  p.shape(HAIR, fringe, 0);
  p.detail((g) => {
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.beginPath();
    fringeEdge(g);
    g.stroke();
    curve(g, HAIR_HI, 4.6, -25, -17, -21, -26, -11, -29);
    curve(g, HAIR_HI, 4.6, -5, -30.5, -2, -31, 0, -31);
    face(g, r);
  });
}

// ---------------------------------------------------------------- strike effects

function sparkle(g: G, fill: string, x: number, y: number, s: number, ink = 2.6): void {
  g.beginPath();
  starPath(g, x, y, s, s * 0.36, 0, 4);
  inked(g, fill, ink);
}

function star(g: G, x: number, y: number, s: number, rot: number): void {
  g.beginPath();
  starPath(g, x, y, s, s * 0.5, rot);
  inked(g, C.mung, 3.2);
}

/** Wavy paper ribbon trailing from (x, y) in direction a. */
function ribbon(g: G, color: string, x: number, y: number, a: number, len: number): void {
  const c = Math.cos(a);
  const s = Math.sin(a);
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(
    x + c * len * 0.35 - s * 11, y + s * len * 0.35 + c * 11,
    x + c * len * 0.65 + s * 11, y + s * len * 0.65 - c * 11,
    x + c * len, y + s * len,
  );
  g.strokeStyle = C.ink;
  g.lineWidth = 8;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 3.4;
  g.stroke();
}

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  const k = r.hit || 1;
  const fade = clamp((1.15 - k) * 3, 0.25, 1);
  const { x, y } = h;
  const R = h.r;
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * fade;

  if (m.pose === 'jab') {
    const a = mix(0.1, 1.05, k);
    ribbon(g, C.pandan, x - R * 0.3, y - R * 0.75, Math.PI + 0.2, 26);
    swoosh(g, C.mung, x - R * 0.35, y, R * 1.3, R * 1.02, a - 2.1, a, 12);
    star(g, x + R * 0.72, y + Math.sin(a) * R * 0.5, 10 + k * 3, k * 2);
    sparkle(g, C.cream, x + R * 0.35, y - R * 0.95, 8);
  } else if (m.pose === 'upper') {
    const a = mix(-0.9, -0.2, k);
    ribbon(g, C.pandan, x - R * 0.85, y + R * 0.2, 1.9, 28);
    ribbon(g, C.pink, x + R * 0.85, y + R * 0.2, 1.25, 28);
    swoosh(g, C.mung, x, y, R * 1.05, R * 1.02, a - 2.9, a, 12);
    star(g, x + Math.cos(a) * R, y + Math.sin(a) * R, 11, k * 2);
    sparkle(g, C.cream, x - R * 0.55, y - R * 0.85, 8);
  } else if (m.pose === 'sweep') {
    const a = mix(-0.4, 1.4, k);
    swoosh(g, C.mung, x, y, R, R * 0.34, a - 3.9, a, 14);
    swoosh(g, C.pink, x, y - 2, R * 0.72, R * 0.22, a - 0.6, a + 2.2, 9, 3.4);
    star(g, x + Math.cos(a) * R * 0.98, y + Math.sin(a) * R * 0.34, 11, k * 3);
    sparkle(g, C.cream, x - R * 0.7, y - R * 0.34, 8);
    sparkle(g, C.cream, x + R * 0.5, y - R * 0.42, 7);
  } else if (m.pose === 'spin') {
    // Lantern circling the body: a tilted ring with the star at its head.
    const a = k * (m.total > 40 ? 12 : 6) - 0.6;
    const tall = m.rise ? 0.42 : 0.5;
    swoosh(g, C.mung, x, y, R, R * tall, a - 2.6, a, 14);
    swoosh(g, C.pink, x, y + (m.rise ? 24 : 4), R * 0.86, R * tall * 0.8, a + 0.5, a + 2.9, 11, 3.6);
    star(g, x + Math.cos(a) * R, y + Math.sin(a) * R * tall, 11.5, a);
    sparkle(g, C.cream, x + Math.cos(a + 2) * R * 0.95, y + Math.sin(a + 2) * R * 0.8, 9);
    sparkle(g, C.cream, x + Math.cos(a + 4) * R * 0.95, y + Math.sin(a + 4) * R * 0.8, 7);
  } else {
    // Fireworks: small bursts opening in a ring, each a beat after the last.
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const o = clamp(k * 1.6 - (i % 3) * 0.18, 0.12, 1);
      const cx = x + Math.cos(a) * R * 0.78;
      const cy = y + Math.sin(a) * R * 0.78;
      const col = [C.mung, C.pink, C.pandan][i % 3]!;
      g.beginPath();
      for (let j = 0; j < 8; j++) {
        const b = (j / 8) * Math.PI * 2 + i;
        g.moveTo(cx + Math.cos(b) * 7 * o, cy + Math.sin(b) * 7 * o);
        g.lineTo(cx + Math.cos(b) * 20 * o, cy + Math.sin(b) * 20 * o);
      }
      g.strokeStyle = C.ink;
      g.lineWidth = 7.5;
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = 3.8;
      g.stroke();
      if (i % 2 === 0) star(g, cx, cy, 8 * o + 1, k * 2);
    }
  }
  g.globalAlpha = alpha;
}

export const na: CharArt = {
  main: '#7CC95F',
  accent: C.pink,
  draw(p, r) {
    const [bx, by] = r.body;
    const out = r.mood === 'win' ? 13 : 0;
    const hx = r.pf[0] + (r.armed ? 0 : out);
    const hy = r.pf[1];
    const behind = hx < 2 && hy < -45;
    const front = () => {
      if (!r.armed) lantern(p, r, hx, hy, aim(10, -30, hx, hy, 1, -0.3));
      arm(p, 1, hx, hy);
    };
    const flare = r.run * 3 + clamp(r.vy * 0.4, 0, 5) + (r.pose === 'spin' ? 5 : 0) + Math.sin(r.t * 3.1) * 0.4;

    arm(p, -1, r.pb[0] - out, r.pb[1]);
    if (behind) front();
    leg(p, -6.5, r.fb);
    leg(p, 6.5, r.ff);
    p.at(bx, by + 24, 0, () => {
      p.shape(BLOUSE, (g) => blouse(g, flare));
      p.detail((g) => {
        curve(g, BLOUSE_LOW, 3.2, -14 - flare, -11.6, 0, -8.4, 14 + flare * 0.5, -11.6);
        curve(g, BLOUSE_LOW, 2.4, 3.4, -33, 5.4, -20, 5, -10);
        dot(g, '#fff', 4.6, -26.5, 1.9);
        dot(g, '#fff', 5.4, -19.5, 1.9);
        // Pocket.
        g.strokeStyle = BLOUSE_LOW;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(-10.5, -20); g.lineTo(-10.5, -14.6); g.lineTo(-3.4, -14.2); g.lineTo(-3.4, -20);
        g.closePath();
        g.stroke();
      });
    });
    p.at(r.head[0], r.head[1], r.headRot, () => headArt(p, r));
    if (!behind) front();
  },
  strike,
};
