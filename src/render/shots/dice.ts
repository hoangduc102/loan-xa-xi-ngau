// The xí ngầu itself, and the giant one of a double ultimate.
//
// A die is a real rounded cube, turned in space and projected live: a few paths, no pictures. So
// it can tumble any way it likes and still come to rest on exactly the face the rules have thrown.

import { DUO_FREEZE, SHOTS } from '../../game/data.ts';
import type { Shot, State } from '../../game/types.ts';
import { C } from '../contracts.ts';
import { dots, line, oval, put, type Sprite } from '../props.ts';
import { bit, clamp01, fill, outBack, outCubic, path, type Art } from '../skill-shots.ts';
import type { ShotArt } from './index.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
export const PIP_RED = '#E0362C';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- the cube

type V3 = readonly [number, number, number];
/** Normal, right and down of the faces one to six; x right, y down, z towards us. Opposite faces add up to seven. */
const FACES: readonly (readonly [V3, V3, V3])[] = [
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** All six faces as seen when face n looks at us: 9 numbers each. */
const TURNED = FACES.map(([n, u, v]) => Float32Array.from(FACES.flatMap((f) => f.flatMap((w) => [dot(u, w), dot(v, w), dot(n, w)]))));

/** Where the pips of one to six sit, in halves of the face. */
const PIPS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [[1, -1], [-1, 1]],
  [[1, -1], [0, 0], [-1, 1]],
  [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]],
];
/** Porcelain from lit to shaded, then the rounded edge; and the same about to burst. */
const IVORY = ['#FFFFFF', '#FFF9EC', '#F3E4CA', '#DFCAA9', '#EDDDC0'] as const;
const HOT = ['#FFEDE6', '#FFD3C6', '#F7A996', '#E98876', '#F4B9A8'] as const;

/** A die lying still shows a little of its top and its right side. */
export const REST_YAW = -0.32;
export const REST_PITCH = -0.29;

const seen = new Float32Array(27); // up to three visible faces
const visible = new Uint8Array(3);
const face = new Float32Array(9);

/**
 * Draws a die of half width `half` whose face `n` (0 to 5) looks at us once all three angles are 0.
 * `front` is a picture 100 units wide for that face: with its pips, or instead of them if `bare`.
 */
export function drawDie(
  g: G, x: number, y: number, half: number, n: number, yaw: number, pitch: number, roll: number,
  front: Sprite | null = null, ink = half * 0.1, border = half * 0.15, hot = false, bare = false,
): void {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const from = TURNED[n]!;
  const tone = hot ? HOT : IVORY;
  const round = half * 0.36;
  const core = half - round;
  g.save();
  g.translate(x, y);
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  let count = 0;
  for (let m = 0; m < 6 && count < 3; m++) {
    for (let i = 0; i < 9; i += 3) {
      const a = from[m * 9 + i]!;
      const b = from[m * 9 + i + 1]!;
      const c = from[m * 9 + i + 2]!;
      const x1 = a * cy + c * sy;
      const z1 = c * cy - a * sy;
      const y2 = b * cp - z1 * sp;
      face[i] = x1 * cr - y2 * sr;
      face[i + 1] = x1 * sr + y2 * cr;
      face[i + 2] = b * sp + z1 * cp;
    }
    if (face[2]! < 0.03) continue;
    seen.set(face, count * 9);
    visible[count++] = m;
    const nx = face[0]! * core;
    const ny = face[1]! * core;
    const ax = (face[3]! + face[6]!) * core; // the two diagonals
    const ay = (face[4]! + face[7]!) * core;
    const bx = (face[3]! - face[6]!) * core;
    const by = (face[4]! - face[7]!) * core;
    g.moveTo(nx - ax, ny - ay);
    g.lineTo(nx + bx, ny + by);
    g.lineTo(nx + ax, ny + ay);
    g.lineTo(nx - bx, ny - by);
    g.closePath();
  }
  // A cube with a round pen is a rounded cube.
  if (border > 0) {
    g.strokeStyle = C.cream;
    g.lineWidth = (round + ink + border) * 2;
    g.stroke();
  }
  g.strokeStyle = C.ink;
  g.lineWidth = (round + ink) * 2;
  g.stroke();
  g.strokeStyle = g.fillStyle = tone[4];
  g.lineWidth = round * 2;
  g.stroke();
  g.fill();

  const plate = half * 0.84;
  for (let i = 0; i < count; i++) {
    const k = i * 9;
    const m = visible[i]!;
    const light = seen[k]! * -0.3 + seen[k + 1]! * -0.55 + seen[k + 2]! * 0.78;
    g.save();
    g.transform(seen[k + 3]!, seen[k + 4]!, seen[k + 6]!, seen[k + 7]!, seen[k]! * half * 0.99, seen[k + 1]! * half * 0.99);
    g.fillStyle = tone[light > 0.72 ? 0 : light > 0.42 ? 1 : light > 0.08 ? 2 : 3]!;
    g.beginPath();
    g.roundRect(-plate, -plate, plate * 2, plate * 2, half * 0.3);
    g.fill();
    if (m !== n || !bare) {
      const r = half * (m === 0 ? 0.35 : 0.2);
      g.fillStyle = m === 0 || m === 3 ? PIP_RED : C.ink;
      g.beginPath();
      for (const [px, py] of PIPS[m]!) {
        g.moveTo(px * half * 0.52 + r, py * half * 0.52);
        g.arc(px * half * 0.52, py * half * 0.52, r, 0, TAU);
      }
      g.fill();
      if (m === 0) {
        g.fillStyle = '#FF9A8C';
        g.beginPath();
        g.ellipse(-r * 0.36, -r * 0.42, r * 0.3, r * 0.2, -0.6, 0, TAU);
        g.fill();
      }
    }
    if (m === n && front) put(g, front, 0, 0, 0, half / 50);
    g.restore();
  }
  g.restore();
}

// ---------------------------------------------------------------- their faces

const goggle = (g: G, x: number, y: number, r: number, px = 0, py = 0, pupil = 0.52): void => {
  fill(g, '#fff', oval(x, y, r, r * 1.08));
  fill(g, C.ink, oval(x + px, y + py, r * pupil));
  fill(g, '#fff', oval(x + px + r * 0.16, y + py - r * 0.2, r * 0.17));
  line(g, C.ink, 2.6, oval(x, y, r, r * 1.08));
};
const cheeks = (g: G, x: number, y: number, r: number): void => {
  for (const s of [-1, 1]) fill(g, '#FF9DB5', oval(s * x, y, r, r * 0.66));
};
const mug = (draw: (g: G) => void): Art => bit(50, (p) => p.detail((g) => {
  g.lineCap = g.lineJoin = 'round';
  draw(g);
}), 3, 0, 1.7);

/**
 * How a die feels about its own throw, painted around the pips: the one in the middle is the nose.
 * Eyes are white, so that nobody counts them.
 */
export const MUGS: readonly Art[] = [
  // One. It cannot stop looking at that nose.
  mug((g) => {
    goggle(g, -21, -19, 10.5, 4.6, 4.6, 0.42);
    goggle(g, 21, -19, 10.5, -4.6, 4.6, 0.42);
    line(g, C.ink, 3.4, path('M-33 -33C-28 -36 -22 -38 -15 -37M33 -33C28 -36 22 -38 15 -37'));
    line(g, C.ink, 3.4, path('M-13 29C-9 24 -5 24 -2 28C1 32 6 32 13 26'));
  }),
  // Two. Not impressed.
  mug((g) => {
    for (const s of [-1, 1]) {
      goggle(g, s * 13, -3, 9.5, 1.5, 3);
      fill(g, '#F3E4CA', (h) => {
        h.ellipse(s * 13, -3, 9.5, 10.3, 0, Math.PI, TAU);
        h.closePath();
      });
      line(g, C.ink, 2.8, (h) => h.ellipse(s * 13, -3, 9.5, 10.3, 0, Math.PI, TAU));
      line(g, C.ink, 3.2, path(`M${s * 13 - 10.5} -3L${s * 13 + 10.5} -3`));
    }
    line(g, C.ink, 3.4, path('M-4 19L14 16'));
  }),
  // Three. Knows something.
  mug((g) => {
    goggle(g, -22, -3, 9.5, 2.6, 1);
    goggle(g, 22, -3, 9.5, 2.6, 1);
    line(g, C.ink, 3.4, path('M-32 -17L-14 -15M12 -14L31 -14'));
    line(g, C.ink, 3.4, path('M-6 20C2 25 10 23 15 15'));
  }),
  // Four. Happy with that.
  mug((g) => {
    cheeks(g, 32, 5, 6);
    goggle(g, -14, -4, 9.5, 1, 0.6, 0.6);
    goggle(g, 14, -4, 9.5, 1, 0.6, 0.6);
    line(g, C.ink, 3.4, path('M-9 11C-5 19 5 19 9 11'));
  }),
  // Five.
  mug((g) => {
    cheeks(g, 36, 11, 5.4);
    goggle(g, -23, -2, 9.5, 0.6, -0.8, 0.62);
    goggle(g, 23, -2, 9.5, 0.6, -0.8, 0.62);
    fill(g, C.ink, path('M-13 14C-5 17 5 17 13 14C13 30 -13 30 -13 14Z'));
    fill(g, C.red, oval(0, 23.5, 6, 3));
  }),
  // Six. Could not be happier.
  mug((g) => {
    cheeks(g, 32, 6, 6.4);
    line(g, C.ink, 4.6, path('M-26 0C-24 -11 -13 -11 -11 0M11 0C13 -11 24 -11 26 0'));
    fill(g, C.ink, path('M-11 2C-4 5 4 5 11 2C11 19 -11 19 -11 2Z'));
    fill(g, C.red, oval(0, 11.5, 5.4, 2.8));
  }),
];
/** Holding its breath, just before it goes off. */
const PUFFED: readonly Art[] = [[23, -20, 27], [16, -3, 15], [25, -3, 20], [16, -3, 15], [25, -3, 20], [17, -3, 11]].map(([x, y, m]) => mug((g) => {
  cheeks(g, x! + 9, y! + 15, 9.5);
  line(g, C.ink, 4, path(`M${-x! - 7} ${y! - 7}L${-x! + 6} ${y}L${-x! - 7} ${y! + 7}M${x! + 7} ${y! - 7}L${x! - 6} ${y}L${x! + 7} ${y! + 7}`));
  fill(g, C.ink, oval(0, m!, 4.4, 3.6));
}));

// ---------------------------------------------------------------- the shot

const HALF = 43; // with its rounded corners it fills the circle that hurts
const LIFE = SHOTS.bigdice.life;
const FUSE = 26; // ticks it holds its breath

/** Two who stand close would have one die inside the other: apart until they fly. */
function aside(s: State, o: Shot): number {
  const [a, b] = [s.fighters[s.ultBy], s.fighters[s.duo]];
  if (!a || !b || o.age > 12) return 0;
  const mine = o.owner === s.ultBy ? a : b;
  const gap = mine.x - (mine === a ? b : a).x;
  const side = gap || (mine === a ? 1 : -1);
  return Math.sign(side) * Math.max(0, 118 - Math.abs(gap)) * 0.5 * (1 - o.age / 12);
}

/** Distance to the floor below; Infinity over a pit. */
function height(s: State, o: Shot): number {
  let d = Infinity;
  for (const p of s.plats) if (o.x >= p.x0 && o.x <= p.x1 && p.y >= o.y) d = Math.min(d, p.y - o.y);
  return d - SHOTS.bigdice.r;
}

export const SHOTS_DICE: ShotArt = {
  bigdice(g, o, t, s) {
    const size = HALF * (0.6 + 0.4 * o.pw);
    const still = calm.matches;
    const x = o.x + aside(s, o);
    if (s.ultT > 0 && o.age === 0) {
      // Spins over the head until the world moves again; by the time the banner lifts it has its throw.
      const a = DUO_FREEZE - s.ultT;
      const spin = still ? 0 : 1 - outCubic(clamp01(a / 72));
      const bob = still ? 0 : Math.sin(t * 6 + o.owner) * 5 * clamp01(s.ultT / 12);
      drawDie(g, x, o.y + bob, size * outBack(clamp01((a + 2) / 12)), o.n, REST_YAW * o.dir + spin * 15 * o.dir, REST_PITCH - spin * 9, 0, a > 66 ? MUGS[o.n]!() : null, 4.5, 7);
      return;
    }
    const k = clamp01(o.age / (LIFE - FUSE + 6));
    const fuse = clamp01((o.age - LIFE + FUSE) / FUSE);
    // Rolls along the way it flies, and is upright again when it goes off.
    const roll = still ? 0 : o.dir * TAU * 2 * (1 - (1 - k) ** 1.5);
    const sway = still ? 0 : Math.sin(o.age * 0.16) * (1 - k);
    // Flat right after a bounce, long while it falls.
    const near = o.vy <= 0 ? 1 - clamp01(height(s, o) / 26) : 0;
    const flat = still ? 0 : near * Math.min(0.3, 0.08 + Math.abs(o.vy) * 0.022) * (1 - fuse);
    const long = still ? 0 : clamp01((Math.abs(o.vy) - 5) / 14) * 0.13 * (1 - near);
    const big = 1 + fuse * 0.2 + (fuse && !still ? Math.sin(o.age * 1.9) * 0.035 * fuse : 0);
    g.save();
    g.translate(x, o.y + size * flat);
    g.scale(big * (1 + flat - long), big * (1 - flat + long));
    const hot = fuse > 0 && (still || Math.floor(o.age / 4) % 2 === 0);
    drawDie(g, 0, 0, size, o.n, REST_YAW * o.dir + sway * 0.3, REST_PITCH + sway * 0.2, roll, (fuse ? PUFFED : MUGS)[o.n]!(), 4.5, 7, hot);
    g.restore();
  },
};

// ---------------------------------------------------------------- loose pips

/** What flies off when one goes to pieces. */
export const looseDots: readonly Art[] = [
  bit(20, (p) => {
    p.shape(PIP_RED, oval(0, 0, 11));
    p.detail((g) => dots(g, '#FF9A8C', [[-3.6, -4, 3]]));
  }, 3.4, 7),
  bit(18, (p) => {
    p.shape('#6B4480', oval(0, 0, 8.6));
    p.detail((g) => dots(g, '#A98ABD', [[-2.8, -3, 2.3]]));
  }, 3.4, 7),
];
/** Corners of its shell. */
export const shell: readonly Art[] = [
  path('M-13 9C-15 -4 -6 -14 9 -13C14 -12 13 -7 9 -5L2 -4L3 3L-4 5L-6 12C-9 14 -12 13 -13 9Z'),
  path('M-14 3C-13 -8 -2 -13 11 -9L13 -1L6 1L7 8L-2 6L-8 11Z'),
].map((shape, i) => bit(23, (p) => {
  p.shape('#FFF9EC', shape);
  p.detail((g) => line(g, i ? '#DFCAA9' : '#F3E4CA', 3.4, path('M-8 6C-9 -3 -3 -9 6 -9')));
}, 3.4, 7));
