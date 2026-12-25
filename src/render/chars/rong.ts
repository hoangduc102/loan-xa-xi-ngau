// Rồng Bé: a hiccuping baby dragon after the ones carved in the Lý dynasty: no wings, a long
// wavy tail, a mane that curls like fire, and whiskers far too long for its age.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Mood, type Pen, type Rig, type XY } from '../contracts.ts';
import { TAU, blob, clamp, crescent, frame, line, shutEyes, tear } from './meo.ts';

type G = CanvasRenderingContext2D;

const JADE = '#35C9A5';
const DEEP = '#1F9E89';
const MINT = '#B4F3D9';
const BELLY = '#FFF0CC';
const BAND = '#EBCB92';
const MANE = '#FF6A55';
const TIP = '#FFB072';
const HORN = '#FFDC94';
const SMOKE = '#EFE6F8';
const FIRE = '#FF7B36';
const GOLD = '#FFC93E';
const HOT = '#FFF7CF';

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const out = (k: number): number => 1 - (1 - k) * (1 - k);

// What each move index means here (see src/game/chars/rong.ts).
const BREATH = 0, BUTT = 1, FLIP = 2, LASH = 3, FIREBALL = 4, WEAVE = 5, FLY = 6, FUMES = 7, PEARL = 9, ULT = 10, COIL = 11, DOWNFIRE = 14;

// ---- ribbons: the tail, in the body and in the strikes ----------------------------------------

const N = 16;
const TX = new Float64Array(N + 1);
const TY = new Float64Array(N + 1);

/** Outline of the ribbon through TX, TY, from `lo` to `hi` times its half width on both sides. */
function ribbon(g: G, root: number, tip: number, lo = -1, hi = 1): void {
  let px = 0;
  let py = 0;
  for (let j = 0; j <= N * 2 + 1; j++) {
    const back = j > N;
    const i = back ? N * 2 + 1 - j : j;
    const a = Math.max(0, i - 1);
    const b = Math.min(N, i + 1);
    const dx = TX[b]! - TX[a]!;
    const dy = TY[b]! - TY[a]!;
    const d = Math.hypot(dx, dy) || 1;
    const w = mix(root, tip, i / N) * (back ? hi : lo);
    // (-dy, dx) is the side of the back, (dy, -dx) the belly.
    const x = TX[i]! - (dy / d) * -w;
    const y = TY[i]! + (dx / d) * -w;
    if (j === 0) g.moveTo(x, y);
    else g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
    px = x;
    py = y;
  }
  g.lineTo(px, py);
  g.closePath();
}

/** A flame of three curls growing out of (0, 0) towards +x. */
function flamePath(g: G, s: number, flick = 0): void {
  g.moveTo(-3 * s, -5 * s);
  g.quadraticCurveTo(4 * s, -13 * s, 14 * s, (-13 + flick) * s);
  g.quadraticCurveTo(10 * s, -9 * s, 12 * s, -5 * s);
  g.quadraticCurveTo(18 * s, -5 * s, 26 * s, (-3 - flick) * s);
  g.quadraticCurveTo(19 * s, 1 * s, 14 * s, 4 * s);
  g.quadraticCurveTo(15 * s, 8 * s, 18 * s, (11 + flick) * s);
  g.quadraticCurveTo(5 * s, 13 * s, -3 * s, 5 * s);
  g.closePath();
}

/** Where the tail ends and which way it points there. */
const tipAngle = (): number => Math.atan2(TY[N]! - TY[N - 1]!, TX[N]! - TX[N - 1]!);

/** Lays the tail out from (x, y): `dir` its overall direction, `wave` how strongly it snakes. */
function swim(r: Rig, x: number, y: number, dir: number, len: number, wave: number, humps: number, pace: number): void {
  const step = len / N;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    TX[i] = x;
    TY[i] = y;
    const a = dir + wave * Math.sin(s * humps - 1.1 - r.t * pace) + 0.2 * s * Math.sin(r.t * 2.6 - s * 5);
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
  }
}

/** Rolled up into a wheel around the middle of the body. */
function coil(): void {
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const a = Math.PI * (1.02 - s * 1.62);
    const q = 22 + 25 * Math.min(1, s * 4);
    TX[i] = Math.cos(a) * q;
    TY[i] = -40 + Math.sin(a) * q;
  }
}

function tail(p: Pen, root: number, tip: number): void {
  for (let i = 2; i < N - 1; i += 3) {
    const dx = TX[i + 1]! - TX[i - 1]!;
    const dy = TY[i + 1]! - TY[i - 1]!;
    const w = mix(root, tip, i / N);
    const d = Math.hypot(dx, dy) || 1;
    p.at(TX[i]! - (dy / d) * w, TY[i]! + (dx / d) * w, Math.atan2(dy, dx), () => p.shape(MANE, (g) => {
      g.moveTo(-6, -4);
      g.quadraticCurveTo(-3, 9, 9, 10);
      g.quadraticCurveTo(4, 4, 6, -4);
      g.closePath();
    }, 3.2));
  }
  p.at(TX[N]!, TY[N]!, tipAngle(), () => {
    p.shape(MANE, (g) => flamePath(g, 0.86), 4);
    p.detail((g) => {
      g.beginPath();
      g.translate(1, 0);
      flamePath(g, 0.48);
      g.fillStyle = TIP;
      g.fill();
    });
  });
  p.shape(JADE, (g) => ribbon(g, root, tip));
  p.detail((g) => {
    g.beginPath();
    ribbon(g, root - 2.2, tip - 2, -1, -0.2);
    g.fillStyle = BELLY;
    g.fill();
    line(g, DEEP, 2.4, () => {
      for (let i = 3; i < N - 1; i += 2) {
        const x = TX[i]!;
        const y = TY[i]!;
        const a = Math.atan2(TY[i + 1]! - TY[i - 1]!, TX[i + 1]! - TX[i - 1]!);
        const q = mix(root, tip, i / N) * 0.4;
        const cx = x - Math.sin(a) * q;
        const cy = y + Math.cos(a) * q;
        g.moveTo(cx + Math.cos(a - 1.7) * 3, cy + Math.sin(a - 1.7) * 3);
        g.arc(cx, cy, 3, a - 1.7, a + 1.7);
      }
    });
  });
}

// ---- smoke and fire ---------------------------------------------------------------------------

function cloudPath(g: G, x: number, y: number, s: number, turn: number): void {
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TAU;
    g.arc(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.55, s * 0.48, a - 1.45, a + 1.45);
  }
  g.closePath();
}

/** Outline of a jet of flame along +x: narrow at the mouth, three rounded tongues at the end. */
function jetPath(g: G, len: number, w: number, a: number, b: number, c: number): void {
  g.moveTo(0, -w * 0.16);
  g.quadraticCurveTo(len * 0.3, -w * 0.34, len * 0.44, -w * 0.8);
  g.quadraticCurveTo(len * 0.56, -w * 1.18, len * 0.82 + a, -w * 1.06);
  g.quadraticCurveTo(len * 0.7, -w * 0.72, len * 0.8, -w * 0.5);
  g.quadraticCurveTo(len * 0.94, -w * 0.5, len * 1.08 + b, -w * 0.12);
  g.quadraticCurveTo(len * 0.92, w * 0.02, len * 0.84, w * 0.3);
  g.quadraticCurveTo(len * 0.86, w * 0.62, len * 0.94 + c, w * 0.78);
  g.quadraticCurveTo(len * 0.62, w * 1.16, len * 0.44, w * 0.72);
  g.quadraticCurveTo(len * 0.28, w * 0.34, 0, w * 0.16);
  g.closePath();
}

function jet(g: G, x: number, y: number, rot: number, len: number, w: number, t: number): void {
  if (len < 6) return;
  // Three drawings a second would flicker like a candle; ten feels like a burner.
  const n = Math.floor(t * 20);
  const flick = (i: number): number => Math.sin(n * 2.4 + i * 2.1) * len * 0.07;
  frame(g, x, y, rot, () => {
    g.beginPath();
    jetPath(g, len, w, flick(0), flick(1), flick(2));
    g.strokeStyle = C.ink;
    g.lineWidth = 7.4;
    g.stroke();
    g.fillStyle = FIRE;
    g.fill();
    g.beginPath();
    jetPath(g, len * 0.8, w * 0.68, flick(1), flick(2), flick(0));
    g.fillStyle = GOLD;
    g.fill();
    g.beginPath();
    jetPath(g, len * 0.54, w * 0.38, flick(2), flick(0), flick(1));
    g.fillStyle = HOT;
    g.fill();
  });
}

/** A loose lick of flame. */
function lick(g: G, x: number, y: number, rot: number, s: number, fill: string = FIRE, core: string = GOLD): void {
  if (s < 0.15) return;
  frame(g, x, y, rot, () => {
    g.beginPath();
    flamePath(g, s);
    g.strokeStyle = C.ink;
    g.lineWidth = 6.4;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
    g.beginPath();
    flamePath(g, s * 0.55);
    g.fillStyle = core;
    g.fill();
  });
}

// ---- head ---------------------------------------------------------------------------------------

// The mane, from the forehead round the back to the chin: valley, tip, valley, tip ...
const LOCKS = [
  [16, -20], [-1, -50], [-13, -24], [-37, -46], [-27, -12], [-56, -21], [-31, 5], [-53, 10], [-24, 20], [-36, 35], [-4, 23],
] as const;

function manePath(g: G, r: Rig, size: number, bristle: number, droop: number): void {
  const lag = clamp(-r.vy * 0.7, -8, 8);
  g.moveTo(LOCKS[0]![0] * size, LOCKS[0]![1] * size);
  for (let i = 0; i + 2 < LOCKS.length; i += 2) {
    const [ax, ay] = LOCKS[i]!;
    const [bx, by] = LOCKS[i + 2]!;
    const sway = Math.sin(r.t * 3 + i * 0.8);
    const tx = LOCKS[i + 1]![0] * (1 + bristle * 0.24) - r.run * 8 + sway * 1.5;
    const ty = LOCKS[i + 1]![1] * (1 + bristle * 0.2) + lag + droop * 9 + sway * 2;
    // Fire curls upwards: hollow above with a hooked tip, round and full below.
    const vx = bx - ax;
    const vy = by - ay;
    g.bezierCurveTo((mix(ax, tx, 0.35) + vx * 0.2) * size, (mix(ay, ty, 0.35) + vy * 0.2) * size,
      (mix(ax, tx, 0.8) + vx * 0.3) * size, (mix(ay, ty, 0.8) + vy * 0.3) * size, tx * size, ty * size);
    g.bezierCurveTo((mix(tx, bx, 0.12) + vx * 0.62) * size, (mix(ty, by, 0.12) + vy * 0.62) * size,
      (mix(tx, bx, 0.62) + vx * 0.4) * size, (mix(ty, by, 0.62) + vy * 0.4) * size, bx * size, by * size);
  }
  g.closePath();
}

const antlerPath = (g: G): void => {
  g.moveTo(-4.5, 7);
  g.lineTo(-5, -5);
  g.bezierCurveTo(-6, -11, -13, -12, -12, -19);
  g.bezierCurveTo(-11, -24.5, -4.5, -23.5, -3.6, -18);
  g.bezierCurveTo(-3, -14, -1, -12.5, 0.6, -11);
  g.bezierCurveTo(4, -12, 4.6, -14, 5.4, -17);
  g.bezierCurveTo(7, -21.5, 13, -20, 12.4, -14.5);
  g.bezierCurveTo(11.4, -8, 6, -4, 4.6, 1);
  g.lineTo(4.6, 7);
  g.closePath();
};

const skullPath = (g: G): void => {
  g.moveTo(-1, -27);
  g.bezierCurveTo(17, -27, 31, -17, 32, 0);
  g.bezierCurveTo(33, 16, 18, 25, 0, 25);
  g.bezierCurveTo(-19, 25, -32, 15, -32, 0);
  g.bezierCurveTo(-32, -16, -19, -27, -1, -27);
};

const WHISK: XY[] = Array.from({ length: 9 }, (): XY => [0, 0]);

/** One long whisker that rolls up at the end. `side` 1 is in front of the snout, -1 behind it. */
function whisker(p: Pen, r: Rig, x: number, y: number, side: number, droop: number): void {
  const lift = clamp(-r.vy / 12, -1, 1);
  const drag = side > 0 ? r.run * 1.1 : r.run * 0.2;
  // Out from the lip, up, and round into a curl.
  let a = side > 0 ? 0.55 + droop * 0.5 - drag * 0.3 : Math.PI - 0.6 - droop * 0.5;
  for (let i = 0; i < WHISK.length; i++) {
    WHISK[i]![0] = x;
    WHISK[i]![1] = y;
    const s = i / (WHISK.length - 1);
    a -= side * (0.16 + s * 0.62 * (1 - droop * 0.6)) + side * Math.sin(r.t * 2.7 - s * 3 + side) * 0.1 + side * lift * -0.08;
    const step = (6.6 - s * 2.4) * (side > 0 ? 0.86 : 1.02);
    x += Math.cos(a) * step - drag * 1.6 * s;
    y += Math.sin(a) * step;
  }
  p.tube(HORN, 5.6, WHISK, 2.6);
}

function eye(g: G, x: number, y: number, w: number, mood: Mood, t: number): void {
  const inner = x < 5 ? 1 : -1;
  blob(g, C.ink, x, y, 8 * w, 9.8);
  blob(g, '#E8743C', x + 0.4, y + 3.6, 5.8 * w, 5.2);
  blob(g, GOLD, x + 0.4, y + 5.8, 4.4 * w, 2.7);
  blob(g, C.ink, x + 0.8, y + 1.4, 3.6 * w, 4.8);
  blob(g, '#fff', x - 2.6 * w, y - 3.8, 3.4);
  blob(g, '#fff', x + 3 * w, y + 2.2, 1.6);
  if (mood === 'atk') {
    g.fillStyle = JADE;
    g.beginPath();
    g.moveTo(x - 10.5 * inner, y - 13);
    g.lineTo(x - 10.5 * inner, y - 7);
    g.lineTo(x + 9.5 * inner, y - 1.4);
    g.lineTo(x + 9.5 * inner, y - 13);
    g.fill();
    line(g, C.ink, 4.2, () => {
      g.moveTo(x - 8.6 * inner, y - 7);
      g.lineTo(x + 8 * inner, y - 1.8);
    });
  } else if (mood === 'sad') {
    blob(g, '#BFEBFA', x, y + 6.4, 5.2 * w, 2.9 + Math.sin(t * 9) * 0.4);
  }
}

/** Bushy eyebrows like two more little fires. */
function brow(g: G, x: number, side: number, y: number, tilt: number): void {
  frame(g, x, y, tilt * side, () => {
    g.scale(side, 1);
    g.beginPath();
    g.moveTo(8, 3);
    g.quadraticCurveTo(-1, 0, -8, 3.5);
    g.quadraticCurveTo(-13, 3, -15, -3.5);
    g.quadraticCurveTo(-10, -1.6, -8, -4);
    g.quadraticCurveTo(-1, -7, 8, -3.6);
    g.quadraticCurveTo(11, -0.4, 8, 3);
    g.closePath();
    g.strokeStyle = C.ink;
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = MANE;
    g.fill();
  });
}

interface Face {
  open: number; // jaw, 0 shut .. 1 wide
  puff: number; // cheeks full of fire, 0..1
  hic: number; // hiccup, 0..1
}

function head(p: Pen, r: Rig, f: Face): void {
  const { mood, t } = r;
  const droop = mood === 'sad' ? 1 : mood === 'dizzy' ? 0.6 : mood === 'hurt' ? 0.3 : 0;
  const bristle = mood === 'atk' ? 0.35 + (r.move === ULT ? 0.8 : 0.45) * (r.hit > 0 ? 1 : 0) + f.puff * 0.5 : mood === 'win' ? 0.3 : 0;

  p.shape(MANE, (g) => manePath(g, r, 1, bristle, droop));
  p.detail((g) => {
    g.beginPath();
    manePath(g, r, 0.78, bristle, droop);
    g.fillStyle = TIP;
    g.fill();
  });
  const nod = Math.sin(t * 2.2) * 0.03;
  p.at(-14, -22, -0.34 + nod - droop * 0.3, () => p.shape(HORN, antlerPath));
  p.at(16, -22, 0.3 - nod + droop * 0.3, () => p.shape(HORN, antlerPath), -1, 1);
  p.detail((g) => line(g, '#E9A95C', 2.2, () => {
    for (const x of [-17, 18]) {
      g.moveTo(x - 3.4, -29);
      g.quadraticCurveTo(x, -27.4, x + 3.4, -29);
    }
  }));

  const y = 1 - f.open * 4 + (r.move === FIREBALL ? r.charge * -1 : 0);
  p.shape(JADE, skullPath);
  if (f.open > 0) {
    const d = 9 + f.open * 14;
    p.shape(MINT, (g) => {
      g.moveTo(-5, 13);
      g.bezierCurveTo(-6, 13 + d, 2, 17 + d, 14, 17 + d);
      g.bezierCurveTo(27, 17 + d, 34, 13 + d, 32, 13);
      g.closePath();
    }, 4);
    p.detail((g) => {
      g.beginPath();
      g.moveTo(-1, 13);
      g.bezierCurveTo(-1, 10 + d, 5, 13 + d, 14, 13 + d);
      g.bezierCurveTo(24, 13 + d, 29, 10 + d, 28, 13);
      g.closePath();
      g.fillStyle = f.puff > 0 || r.move === BREATH || r.move === DOWNFIRE || r.move === FIREBALL ? '#E2502F' : '#A5304F';
      g.fill();
      g.clip();
      blob(g, C.pink, 14, 13 + d, 9, 6);
    });
  }

  p.detail((g) => {
    // Scales on the brow, blush, eyes.
    line(g, DEEP, 2.4, () => {
      for (const [x, yy] of [[-25, -8], [-20, -14], [-26, -1]] as const) {
        g.moveTo(x, yy - 3);
        g.arc(x, yy, 3, -Math.PI / 2, Math.PI / 2, true);
      }
    });
    blob(g, '#7DE8C8', -13, -21, 7, 2.8, -0.4);
    blob(g, mood === 'win' || mood === 'atk' ? '#FF8E8A' : '#FFA793', -21, 9, 6, 4.2);
    if (!shutEyes(g, mood, t, -9, 20, -5.5, 7.6)) {
      eye(g, -9, -5.5, 1.08, mood, t);
      eye(g, 20, -5.5, 1, mood, t);
    }
    const lift = mood === 'atk' ? 3 : mood === 'win' ? -3 : mood === 'sad' ? -1 : 0;
    const tilt = mood === 'atk' ? 0.42 : mood === 'sad' ? -0.5 : mood === 'hurt' ? 0.2 : 0;
    brow(g, -10, 1, -20.5 + lift - f.hic * 3, tilt);
    brow(g, 21, -1, -20 + lift - f.hic * 3, tilt);
  });

  if (f.puff > 0.05) {
    // Cheeks like two paper lanterns.
    const q = f.puff * (1 + Math.sin(t * 40) * 0.03);
    const glow = f.puff > 0.8 ? '#FFB02E' : f.puff > 0.45 ? '#FF9A45' : '#FFA680';
    for (const [x, s] of [[-13, 1], [36, 0.8]] as const) {
      p.shape(glow, (g) => g.ellipse(x, 11, (7 + 9 * q) * s, 6.5 + 8 * q, 0, 0, TAU), 3.8);
      p.detail((g) => blob(g, f.puff > 0.45 ? HOT : '#FFD3B8', x - 3 * s, 8 - q * 3, (2 + 3.6 * q) * s, 1.6 + 2.8 * q, -0.4));
    }
  }

  // Snub snout with two nostril bumps.
  const pinch = 1 - f.puff * 0.2;
  p.at(13, 14 + y, 0, () => {
    p.shape(MINT, (g) => {
      g.moveTo(-22, 1);
      g.bezierCurveTo(-23, -9, -15, -14, -8.5, -12.6);
      g.quadraticCurveTo(0, -9, 8.5, -12.6);
      g.bezierCurveTo(16, -14, 24, -9, 23, 1);
      g.bezierCurveTo(22, 10, 12, 12, 0, 12);
      g.bezierCurveTo(-12, 12, -21, 10, -22, 1);
    }, 4);
    p.detail((g) => {
      blob(g, '#E4FFF3', -10, -7.6, 5, 2, -0.2);
      blob(g, C.ink, -8.6, -5, 2.7, 2, -0.2);
      blob(g, C.ink, 9.4, -5, 2.7, 2, 0.2);
      if (f.open > 0) return;
      if (f.puff > 0.05) {
        line(g, C.ink, 3, () => { g.moveTo(-3, 5); g.quadraticCurveTo(0.5, 2, 4, 5); g.quadraticCurveTo(0.5, 7.5, -3, 5); });
        return;
      }
      if (mood === 'idle' || mood === 'blink') {
        g.beginPath();
        g.moveTo(5.4, 4.6);
        g.lineTo(8, 9.6);
        g.lineTo(10.6, 3.4);
        g.fillStyle = '#fff';
        g.fill();
        g.strokeStyle = C.ink;
        g.lineWidth = 2;
        g.stroke();
        line(g, C.ink, 3, () => { g.moveTo(-10.5, 2.4); g.quadraticCurveTo(0, 9, 11.5, 2.2); });
      } else {
        const sad = mood === 'sad';
        line(g, C.ink, 3, () => {
          for (let i = 0; i <= 10; i++) {
            const u = i / 10;
            g.lineTo(-9 + u * 19, 5 - (sad ? Math.sin(u * Math.PI) * 4 : 0) + Math.sin(u * 11 + t * 12) * 1.2);
          }
        });
      }
    });
  }, pinch * 0.92, 0.9);
  whisker(p, r, -4, 17 + y, -1, droop);
  whisker(p, r, 30, 16 + y, 1, droop);
  if (mood === 'sad') {
    p.detail((g) => {
      tear(g, -14, 9 + ((t * 0.7) % 1) * 6, 3.3);
      tear(g, 33, 4 + ((t * 0.7 + 0.5) % 1) * 6, 3);
    });
  }
}

// ---- body ---------------------------------------------------------------------------------------

function foot(p: Pen, hx: number, hy: number, f: XY, far: boolean): void {
  p.tube(far ? DEEP : JADE, 15, [[hx, hy], [f[0], f[1] - 5]]);
  p.at(f[0], f[1], 0, () => {
    p.shape(far ? DEEP : JADE, (g) => {
      g.moveTo(-9, -3);
      g.quadraticCurveTo(-8, -10, 2, -10);
      g.quadraticCurveTo(13, -9, 13, -1.5);
      g.quadraticCurveTo(13, 3, 8, 3);
      g.lineTo(-5, 3);
      g.quadraticCurveTo(-9, 3, -9, -3);
    }, 4);
    p.detail((g) => {
      g.strokeStyle = C.ink;
      g.lineWidth = 2;
      for (const x of [2.5, 7, 11.4]) {
        g.beginPath();
        g.ellipse(x, 0.6 - (x > 11 ? 0.8 : 0), 2.4, 3, 0.1, 0, TAU);
        g.fillStyle = BELLY;
        g.fill();
        g.stroke();
      }
    });
  });
}

function arm(p: Pen, sx: number, sy: number, hx: number, hy: number, side: number, far: boolean, long = false): void {
  // Baby arms: they stop well short of where a grown fighter's hands would be.
  const d = Math.hypot(hx - sx, hy - sy);
  if (!long && d > 30) {
    const q = (30 + (d - 30) * 0.25) / d;
    hx = sx + (hx - sx) * q;
    hy = sy + (hy - sy) * q;
  }
  const up = clamp((-46 - hy) / 30);
  const mx = (sx + hx) / 2 + side * (3 + up * 14);
  const my = (sy + hy) / 2 + 4;
  p.tube(far ? DEEP : JADE, 12.5, [[sx, sy], [mx, my], [hx, hy]]);
  p.at(hx, hy, Math.atan2(hy - my, hx - mx), () => {
    p.shape(BELLY, (g) => {
      for (const c of [-4.6, 0, 4.6]) {
        g.moveTo(4, c - 2.6);
        g.quadraticCurveTo(10, c * 1.2 - 2, 12.4 - Math.abs(c) * 0.4, c * 1.35);
        g.quadraticCurveTo(9, c * 1.2 + 2, 4, c + 2.6);
      }
    }, 2.6);
    p.shape(far ? DEEP : JADE, (g) => g.arc(0, 0, 7.4, 0, TAU), 4);
  });
}

function pearl(p: Pen, x: number, y: number, s: number, t: number): void {
  if (s < 0.1) return;
  p.at(x, y, 0, () => {
    for (let i = 0; i < 3; i++) {
      p.at(0, 0, -Math.PI / 2 + (i - 1) * 0.75 + Math.sin(t * 9 + i) * 0.1, () => p.shape(i === 1 ? GOLD : MANE, (g) => {
        g.moveTo(4, -8);
        g.quadraticCurveTo(16, -7, 24, 1);
        g.quadraticCurveTo(14, 8, 4, 8);
        g.closePath();
      }, 3.4));
    }
    p.shape('#FFF3D6', (g) => g.arc(0, 0, 12, 0, TAU), 4);
    p.detail((g) => {
      blob(g, '#FFD3E0', 2, 3.4, 7.6, 6.4);
      blob(g, '#BFF3E3', -3.4, 1, 5, 6, 0.5);
      blob(g, '#fff', -3.6, -4.6, 4, 3, -0.6);
    });
  }, s);
}

function draw(p: Pen, r: Rig): void {
  const { t, move, wind, hit } = r;
  const [bx, by] = r.body;
  const spat = wind >= 1 && hit > 0; // the moment the thing in the mouth comes out

  // Hiccups, when nothing else is going on.
  const beat = t % 3.6;
  const quiet = r.mood === 'idle' && move < 0;
  const hic = quiet && beat < 0.22 ? Math.sin((beat / 0.22) * Math.PI) : 0;

  const face: Face = { open: 0, puff: 0, hic };
  switch (r.mood) {
    case 'win': face.open = 0.85; break;
    case 'hurt': face.open = 0.6; break;
    case 'dizzy': face.open = 0.25; break;
    case 'atk': face.open = 0.45; break;
    default: face.open = hic * 0.5;
  }
  const pf: XY = [r.pf[0], r.pf[1]];
  const pb: XY = [r.pb[0], r.pb[1]];
  let look = 0; // extra tilt of the head
  let hx = r.head[0];
  let hy = r.head[1] - hic * 4;
  if (move === BREATH || move === DOWNFIRE || move === FIREBALL || move === FUMES) {
    // Everything out of the mouth: hold it in, then let go. The paws only clench.
    const held = move === FIREBALL ? Math.max(0.4 * wind, 0.3 + 0.7 * r.charge) : 0.55 * wind;
    face.puff = wind < 1 ? held : 0;
    face.open = wind < 1 ? 0 : spat ? 1 : 0.35;
    if (move !== FUMES && !r.armed) {
      pf[0] = 21; pf[1] = -27; pb[0] = -20; pb[1] = -27;
    }
    const rear = wind < 1 ? wind : 0;
    look = move === DOWNFIRE ? (wind < 1 ? -0.1 * wind : spat ? 0.62 : 0.25) : -0.16 * rear * (1 + r.charge) + (spat ? 0.06 : 0);
    hx -= rear * (2 + r.charge * 5);
    if (move === FIREBALL && spat) hx += 6;
  }
  if (move === BUTT) look = 0.62 * clamp((wind - 0.6) * 2.5) * (hit > 0 || wind < 1 ? 1 : 0.4);
  if (move === ULT) face.open = wind < 1 ? 0.2 : 1;
  if (move === PEARL) face.open = 0;
  if (move === COIL && hit > 0) {
    pf[0] = 16; pf[1] = -30; pb[0] = -8; pb[1] = -30;
  }

  // How far the shared "glide" pose is stretched out; the tail follows the flight.
  const fly = r.pose === 'glide' ? clamp((-34 - r.pf[1]) / 42) : 0;
  const whole = (): void => {
    const swish = move === FLIP || move === LASH; // the strike draws the tail then
    if (!(swish && hit > 0)) {
      if (move === COIL && hit > 0) coil();
      else if (fly > 0) swim(r, bx - 5, by + 8, Math.PI - (move === FLY ? 1.25 : 0.95) * fly, 72 + 34 * fly, 0.75, 8.4, 9 * fly);
      else {
        const fall = clamp(r.vy / 12, -1, 1);
        const cock = swish ? wind * 0.5 : 0;
        swim(r, bx - 7, by + 10, Math.PI + 0.42 + fall * 0.5 + cock - r.run * 0.2, 74, 0.95 - r.run * 0.35, 6.4, r.run * 8);
      }
      if (move !== COIL || hit <= 0) tail(p, 11, 4.6);
    }
    arm(p, bx - 11, by - 11, pb[0], pb[1], -1, true);
    foot(p, bx - 8, by + 10, r.fb, true);

    // Two curls of the mane run on down the back.
    for (const [x, y, a] of [[-15, -12, 3.5], [-18.5, 1, 3.2]] as const) {
      p.at(bx + x, by + y, a, () => p.shape(MANE, (g) => {
        g.moveTo(-5, -6);
        g.quadraticCurveTo(6, -7, 12, 3);
        g.quadraticCurveTo(4, 2, -5, 6);
        g.closePath();
      }, 3.4));
    }
    p.shape(JADE, (g) => {
      g.moveTo(bx, by - 19);
      g.bezierCurveTo(bx + 14, by - 19, bx + 22, by - 3, bx + 21, by + 7);
      g.bezierCurveTo(bx + 19, by + 18, bx + 9, by + 20, bx, by + 20);
      g.bezierCurveTo(bx - 9, by + 20, bx - 19, by + 18, bx - 21, by + 7);
      g.bezierCurveTo(bx - 22, by - 3, bx - 14, by - 19, bx, by - 19);
    });
    p.detail((g) => {
      g.beginPath();
      g.ellipse(bx + 5, by + 4, 13.4, 14, 0, 0, TAU);
      g.fillStyle = BELLY;
      g.fill();
      g.clip();
      line(g, BAND, 2.6, () => {
        for (const y of [-3, 4, 11]) {
          g.moveTo(bx - 9, by + y);
          g.quadraticCurveTo(bx + 5, by + y + 4.5, bx + 19, by + y);
        }
      });
    });
    foot(p, bx + 9, by + 10, r.ff, false);

    // A raised paw goes up behind the big head and shows beside it, never across the face.
    const free = !r.armed && pf[0] >= 0;
    const raised = free ? clamp((-40 - pf[1]) / 18) : 0;
    const holds = move === PEARL && wind < 1;
    const fx = free ? mix(pf[0] + 4, 45, raised) : pf[0];
    const fy = free ? mix(pf[1] + 4, pf[1] * 0.6 - 18, raised) : pf[1];
    const front = (): void => arm(p, bx + 12, by - 11, fx, fy, 1, false, r.armed || raised > 0);
    const behind = pf[0] < 0 || raised > 0.5;
    if (behind) front();
    p.at(hx, hy, r.headRot + look, () => head(p, r, face));
    if (move === COIL && hit > 0) tail(p, 10, 5);
    if (holds) pearl(p, fx + 4, fy - 17, out(wind), t);
    if (!behind) front();
  };
  // The climb goes up like a rocket, steeper than the shared flying pose.
  if (move === FLY && fly > 0) p.at(0, -36, -0.62 * fly, () => p.at(0, 36, 0, whole));
  else whole();

  // Smoke: a ring after each hiccup, wisps from the nostrils in a fight, a mouthful for "Thở khói".
  if (quiet && beat > 0.1 && beat < 1.5) {
    const q = (beat - 0.1) / 1.4;
    const s = (4 + 7 * out(q)) * Math.min(1, (1 - q) * 3);
    if (s > 1.5) p.shape(SMOKE, (g) => cloudPath(g, 34 + q * 12, -46 - q * 34, s, q * 2), 3);
  }
  if (move === FUMES && wind >= 1) {
    const q = hit > 0 ? hit : 1;
    const s = hit > 0 ? 1 : 0.45;
    for (let i = 0; i < 3; i++) {
      p.shape(i === 1 ? SMOKE : '#D3C4E8', (g) => cloudPath(g, 38 + i * 15 * out(q), -42 - (i % 2) * 8, (8 + i * 4 * q) * s, i + q), 3.4);
    }
  }
}

// ---- strikes ------------------------------------------------------------------------------------

/** The tail as a whip: root at (hx, hy), tip at angle `a`, the rest lagging behind by `lag`. */
function whip(g: G, hx: number, hy: number, len: number, a: number, lag: number, flat: number, w: number): void {
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const b = a - lag * s * s;
    const q = len * s * (1 + Math.sin(s * 7) * 0.03);
    TX[i] = hx + Math.cos(b) * q;
    TY[i] = hy + Math.sin(b) * q * flat;
  }
  lick(g, TX[N]!, TY[N]!, tipAngle(), 1.15 * (w / 11), MANE, TIP);
  g.beginPath();
  ribbon(g, w, w * 0.5);
  g.strokeStyle = C.ink;
  g.lineWidth = 8.4;
  g.stroke();
  g.fillStyle = JADE;
  g.fill();
  g.beginPath();
  ribbon(g, w, w * 0.5, lag > 0 ? 0.2 : -0.9, lag > 0 ? 0.9 : -0.2);
  g.fillStyle = BELLY;
  g.fill();
}

/** Tapered arc centred on (x, y). */
function swoosh(g: G, x: number, y: number, rad: number, a0: number, a1: number, thick: number, fill: string): void {
  if (thick < 0.8) return;
  const am = (a0 + a1) / 2;
  const x0 = x + Math.cos(a0) * rad;
  const y0 = y + Math.sin(a0) * rad;
  const q = 2 * (rad - thick) - rad * Math.cos((a1 - a0) / 2);
  g.beginPath();
  g.arc(x, y, rad, a0, a1);
  g.quadraticCurveTo(x + Math.cos(am) * q, y + Math.sin(am) * q, x0, y0);
  g.closePath();
  g.strokeStyle = C.ink;
  g.lineWidth = 6.6;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}

/** A curl of cloud as carved around the old stone dragons: two rolled-up lobes and a trailing tail. */
function curlCloud(g: G, x: number, y: number, s: number, side: number): void {
  if (s < 0.15) return;
  frame(g, x, y, 0, () => {
    g.scale(s * side, s);
    g.beginPath();
    g.moveTo(-26, 8);
    g.quadraticCurveTo(-12, 4, -10, -2);
    g.bezierCurveTo(-10, -14, 6, -17, 10, -7);
    g.bezierCurveTo(22, -10, 26, 6, 14, 9);
    g.quadraticCurveTo(-8, 12, -26, 8);
    g.closePath();
    g.strokeStyle = C.ink;
    g.lineWidth = 7 / s;
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
    line(g, '#8FD8E6', 2.6, () => {
      g.moveTo(-6, 0);
      g.bezierCurveTo(-5, -9, 5, -9, 5, -3);
      g.bezierCurveTo(5, 1, 0, 1, 0, -2);
      g.moveTo(9, -1);
      g.bezierCurveTo(16, -4, 19, 4, 13, 4.4);
    });
  });
}

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  // Progress through this hit alone; r.hit runs over all hits of the move and is 0 after the last.
  const first = m.hits[0]!.a;
  const last = m.hits[m.hits.length - 1]!.b;
  const k = r.hit > 0 ? clamp((first + r.hit * (last - first + 1) - h.a) / (h.b - h.a + 1)) : 1;
  const e = out(k);
  const f = 0.35 + 0.65 * Math.min(1, (1 - k) * 2.4);

  switch (r.move) {
    case BREATH: {
      const len = (h.x + h.r - 30) * (0.72 + 0.28 * e);
      jet(g, 30, -40, -0.04, len, h.r * 0.74 * (0.8 + 0.2 * e), r.t);
      for (let i = 0; i < 2; i++) {
        const q = (k + i * 0.5) % 1;
        lick(g, 62 + q * 34, -46 + (i ? 22 : -26) * (0.6 + q * 0.5), i ? 0.5 : -0.6, 0.42 * (1 - q * 0.5));
      }
      return;
    }
    case DOWNFIRE: {
      const len = (h.y + h.r + 36) * (0.72 + 0.28 * e);
      jet(g, 19, -30, 1.5, len, h.r * 0.68, r.t);
      for (const side of [-1, 1]) lick(g, h.x + side * h.r * 0.75, h.y + 10 - e * 14, -Math.PI / 2 + side * 0.4, 0.5 * f);
      return;
    }
    case BUTT: {
      // The bump: a thick wave in front of the horns, two dents in it, and lines of speed behind.
      const x = h.x + h.r * (0.35 + 0.5 * e);
      swoosh(g, x - h.r * 0.72, h.y, h.r * 1.1, -1.05, 1.05, 9 * f, '#fff');
      swoosh(g, x - h.r * 1.0, h.y, h.r * 1, -0.95, 0.95, 7 * f, HORN);
      for (const [a, s] of [[-0.62, 0.62], [0, 0.8], [0.62, 0.62]] as const) {
        lick(g, x - h.r * 0.5 + Math.cos(a) * h.r * 1.1, h.y + Math.sin(a) * h.r * 1.2, a, s * 0.85 * f, MANE, TIP);
      }
      return;
    }
    case FLIP: {
      // Heels over head, the tail comes down like a carrying pole.
      const a = -Math.PI * 1.12 + e * Math.PI * 1.2;
      swoosh(g, 0, -40, h.r * 1.72, a - 1.5, a - 0.12, 15 * f, '#D6FBEC');
      whip(g, 0, -40, h.r * 1.55, a, 0.75, 1, 11);
      return;
    }
    case LASH: {
      const a = 0.25 + e * Math.PI * 0.98;
      whip(g, -4, -20, h.r * 1.32, a, 0.9, 0.28, 11);
      for (let i = 0; i < 3; i++) {
        const s = (8 + i * 3) * f;
        g.beginPath();
        cloudPath(g, -34 - i * 19 * e, -6 - i * 3 * e, s, i + k);
        g.strokeStyle = C.ink;
        g.lineWidth = 6;
        g.stroke();
        g.fillStyle = C.cream;
        g.fill();
      }
      return;
    }
    case WEAVE: {
      const big = h.g === 3;
      // The way it came: a wave of scales and curls of cloud on alternating sides.
      const flip = (h.g ?? 0) % 2 ? 1 : -1;
      const x = h.x - 12;
      for (const [y, c, w] of [[-h.r * 1.02, MINT, 7], [h.r * 0.9, TIP, 6]] as const) {
        frame(g, x, h.y + y * flip, 0.12 * flip, () => {
          g.beginPath();
          const l = h.r * (big ? 1.2 : 1);
          g.moveTo(-l, 0);
          g.bezierCurveTo(-l * 0.4, -20 - w * f, l * 0.2, 16 - w * f, l * 0.9, -4);
          g.bezierCurveTo(l * 0.2, 16 + w * f, -l * 0.4, -20 + w * f, -l, 0);
          g.closePath();
          g.strokeStyle = C.ink;
          g.lineWidth = 6.6;
          g.stroke();
          g.fillStyle = c;
          g.fill();
        });
      }
      curlCloud(g, h.x - h.r * (0.6 + e * 0.5), h.y + flip * h.r * 0.75, 0.6 * f, 1);
      if (big) {
        for (let i = 0; i < 5; i++) {
          const a = -0.5 + (i - 2) * 0.55;
          const d = h.r * (0.72 + 0.4 * e);
          lick(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, a, 0.72 * f, MANE, TIP);
        }
      } else lick(g, h.x + h.r * 0.9, h.y - flip * 12, -0.3 * flip, 0.6 * f, MANE, TIP);
      return;
    }
    case FLY: {
      // Climbing a staircase of clouds. The move is long, so everything here loops.
      for (let i = 0; i < 3; i++) {
        const q = (r.t * 2.6 + i / 3) % 1;
        const side = i % 2 ? 1 : -1;
        curlCloud(g, side * (20 + q * 12), 4 + q * 40 - i * 4, 0.85 * Math.sin(q * Math.PI), side);
      }
      for (let i = 0; i < 2; i++) {
        const q = (r.t * 3 + i / 2) % 1;
        const w = Math.sin(q * Math.PI);
        g.save();
        g.translate(h.x - 4, h.y - 34 + q * 70);
        g.scale(1, 0.34);
        swoosh(g, 0, 0, h.r * 1.12, 0.15, Math.PI - 0.15, 16 * w, i ? GOLD : MINT);
        g.restore();
      }
      for (const side of [-1, 1]) lick(g, h.x + side * 14, h.y - h.r * 0.98, -Math.PI / 2 + side * 0.35, 0.55, MANE, TIP);
      return;
    }
    case COIL: {
      const a = k * TAU * 1.4;
      for (let i = 0; i < 3; i++) {
        const b = a + (i * TAU) / 3;
        swoosh(g, h.x, h.y, h.r * 1.08, b, b + 1.1, 11 * f, i === 0 ? '#fff' : i === 1 ? MINT : TIP);
        lick(g, h.x + Math.cos(b + 1.25) * h.r, h.y + Math.sin(b + 1.25) * h.r, b + 1.25 + Math.PI / 2, 0.55 * f, MANE, TIP);
      }
      return;
    }
    default:
      frame(g, h.x + h.r * 0.3, h.y, Math.PI / 2, () => crescent(g, MINT, h.r * 0.8, h.r * 0.24, 8 * f));
  }
}

export const rong: CharArt = { main: JADE, accent: MANE, draw, strike };
