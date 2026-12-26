// What has happened to a fighter (frozen, burning, rooted ...), emote bubbles, the power cut,
// and the wipe between two arenas.

import { cast } from './cast.ts';
import { BALLOON_TICKS, CRACK_TICKS, DARK_TICKS, SHOTS } from '../game/data.ts';
import { sceneOf } from '../game/maps.ts';
import { isUp, moveOf, nearestFoe, scaleOf } from '../game/sim.ts';
import { ATTACK, type Ev, type Fighter, type State } from '../game/types.ts';
import { C, type FxLayer } from './contracts.ts';
import {
  FONT, PLACES, placeName, Pools, SPARKS, THEMES, bit, bulbs, calm, clamp01, fading, fill, out3, popIn, print, puff, rnd, slides,
  smooth, star, word, type Art,
} from './item-fx.ts';
import { gleam } from './items-new.ts';
import { bake, dots, line, oval, put, sprite, type Paint } from './props.ts';
import { cloud, filled, path, slipper, steamPuff } from './skill-shots.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const PLUM = '#5B3A73';
const ICE = '#A9E4F5';

/** Runs the current path as a sticker line: white border, ink, colour. */
function strand(g: G, color: string, width: number, border = 10): void {
  g.lineCap = g.lineJoin = 'round';
  if (border) {
    g.strokeStyle = C.cream;
    g.lineWidth = width + border;
    g.stroke();
  }
  g.strokeStyle = C.ink;
  g.lineWidth = width + 5;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

// ---------------------------------------------------------------- ice

// Whoever is frozen turns into an ice lolly, stick up.
const iceBlock = sprite(-84, -166, 84, 22, (p) => {
  const block = path('M-46 -114C-58 -112 -57 -98 -56 -88L-60 -10C-61 4 -54 8 -42 7L44 8C58 8 61 2 60 -10L55 -92C54 -108 54 -113 42 -114Z');
  p.tube('#E9B877', 15, [[20, -112], [33, -148]]);
  p.detail((g) => {
    line(g, '#C98F4E', 2.4, path('M24 -128L30 -145'));
    g.globalAlpha = 0.42;
    fill(g, '#9BE2F9', block);
    g.save();
    g.beginPath();
    block(g);
    g.clip();
    g.globalAlpha = 0.42;
    fill(g, '#fff', path('M-60 -116L-22 -116L-34 10L-62 10ZM-8 -116L6 -116L-6 10L-20 10Z'));
    g.globalAlpha = 0.26;
    fill(g, '#3F9FD6', path('M34 -116L62 -116L64 12L-62 12L-62 -8L30 -10Z'));
    g.restore();
    g.globalAlpha = 1;
    g.lineJoin = 'round';
    line(g, '#EFFBFF', 14, block);
    line(g, C.ink, 5, block);
    line(g, '#fff', 6, path('M-45 -84L-47 -52M-48 -38L-48.5 -32M46 -30L47 -12'));
  });
  const snow = path('M-58 -100C-68 -108 -62 -122 -48 -120C-44 -134 -22 -136 -14 -126C-4 -136 16 -134 20 -124C32 -132 52 -126 52 -116C64 -114 66 -100 56 -96C54 -82 42 -84 41 -96C36 -104 28 -102 25 -94C22 -76 8 -78 7 -92C2 -102 -8 -102 -13 -96C-16 -86 -28 -86 -30 -96C-36 -102 -40 -98 -43 -90C-48 -84 -57 -88 -58 -100Z');
  filled(p, '#FFFFFF', snow, (g) => {
    line(g, '#C5E9F6', 7, path('M-56 -90C-50 -100 -40 -100 -34 -92C-28 -84 -20 -92 -12 -100C-4 -104 6 -98 10 -84C18 -76 22 -100 32 -100C42 -98 44 -84 56 -92'));
  });
  p.shape('#FFFFFF', path('M-66 10C-72 -4 -54 -12 -48 -2C-40 -10 -28 -2 -30 10Z'), 3.6);
  p.shape('#FFFFFF', path('M34 10C32 0 44 -6 49 0C56 -10 72 -2 67 10Z'), 3.6);
}, { ink: 4.4, border: 11 });
const cracks = [
  path('M-20 -98L-8 -74L-22 -58L-4 -40L-14 -22M-8 -74L12 -66M-4 -40L16 -34L22 -16'),
  path('M44 -90L28 -72L40 -52L24 -40L34 -12M28 -72L14 -84M-54 -60L-38 -50L-46 -30L-30 -12L-36 4'),
].map((shape) => sprite(-70, -120, 70, 14, (p) => p.detail((g) => {
  line(g, C.ink, 8, shape);
  line(g, '#fff', 4, shape);
}), { border: 0 }));
const shards = [
  path('M-12 8L-4 -14L11 -6L8 10Z'), path('M-9 -8L9 -11L12 6L-2 12Z'),
].map((shape, i) => bit(20, (p) => {
  p.shape(i ? '#D6F4FC' : ICE, shape);
  p.detail((g) => line(g, '#fff', 3, path(i ? 'M-4 -5L5 -7' : 'M-3 -6L-6 3')));
}, 3.2, 7));
const flake = bit(18, (p) => {
  for (let i = 0; i < 3; i++) {
    const [x, y] = [Math.cos((i / 3) * Math.PI) * 11, Math.sin((i / 3) * Math.PI) * 11];
    p.tube('#fff', 6.6, [[-x, -y], [x, y]], 3.4);
  }
  p.detail((g) => {
    for (let i = 0; i < 3; i++) line(g, '#fff', 3.2, (h) => {
      h.moveTo(-Math.cos((i / 3) * Math.PI) * 11, -Math.sin((i / 3) * Math.PI) * 11);
      h.lineTo(Math.cos((i / 3) * Math.PI) * 11, Math.sin((i / 3) * Math.PI) * 11);
    });
  });
}, 3.4, 7);

// ---------------------------------------------------------------- fire, roots, shell

const flame = sprite(-26, -52, 26, 12, (p) => {
  p.shape(C.orange, path('M-15 -6C-24 -20 -10 -26 -11 -44C0 -38 2 -30 4 -26C8 -28 9 -32 9 -35C20 -24 22 -8 13 0C6 6 -8 6 -15 -6Z'));
  p.detail((g) => {
    fill(g, C.mung, path('M-9 -5C-13 -13 -4 -17 -4 -26C4 -20 3 -14 6 -14C11 -10 10 -2 5 1C0 3 -6 2 -9 -5Z'));
    // It enjoys itself.
    dots(g, C.ink, [[-5, -9, 2.1], [4, -9, 2.1]]);
    line(g, C.ink, 2, (h) => h.arc(-0.4, -5.6, 3, 0.2, Math.PI - 0.2));
  });
}, { ink: 3.6, border: 8 });
const soot = bit(20, cloud('#8B7A9C', [[-6, 3, 8], [6, 4, 7], [0, -5, 8]], (g) => line(g, '#B5A6C4', 2.6, (h) => h.arc(0, -5, 4.6, 3.3, 5))), 3, 0);

// A clingy little sprout that hugs the ankles.
const clinger = sprite(-60, -46, 60, 20, (p) => {
  p.tube(C.leaf, 9, [[-48, 8], [-26, -30], [-6, 6]], 4);
  p.tube(C.leaf, 9, [[6, 6], [26, -34], [48, 8]], 4);
  p.tube(C.pandan, 7, [[-34, 10], [0, -14], [34, 10]], 4);
  p.shape(C.pandan, path('M37 -13C40 -26 53 -26 54 -20C52 -10 44 -8 37 -13Z'), 3.2);
  p.shape(C.pandan, path('M-37 -13C-52 -14 -54 -26 -48 -28C-38 -28 -35 -20 -37 -13Z'), 3.2);
  p.shape('#C08457', path('M-15 4C-18 -12 18 -12 15 4C12 16 -12 16 -15 4Z'));
  p.shape(C.pandan, path('M0 -8C-14 -10 -16 -22 -9 -24C-2 -24 0 -16 0 -12C0 -18 6 -28 13 -24C18 -18 10 -9 0 -8Z'), 3.2);
  p.detail((g) => {
    line(g, C.ink, 2.4, (h) => {
      h.arc(-6, 2, 2.8, Math.PI, 0);
      h.moveTo(8.8, 2);
      h.arc(6, 2, 2.8, Math.PI, 0);
      h.moveTo(3, 6);
      h.arc(0, 6, 3, 0.1, Math.PI - 0.1);
    });
    dots(g, '#FFB08E', [[-11, 6, 2.4], [11, 6, 2.4]]);
  });
}, { ink: 4, border: 9 });
const tendrils = sprite(-60, -40, 60, 16, (p) => {
  p.tube(C.leaf, 8, [[-52, 4], [-20, -38], [0, 0]], 4);
  p.tube(C.leaf, 8, [[0, 0], [20, -40], [52, 4]], 4);
}, { ink: 4, border: 9 });

/** Half a crab: the shell and the two eyes that look where the next blow comes from. */
const plate = bit(38, (p) => {
  for (const x of [-8, 8]) {
    p.tube('#FF7A52', 5, [[x, -14], [x * 1.2, -25]], 3.2);
    p.shape('#fff', oval(x * 1.2, -26, 5), 3);
  }
  filled(p, '#FF7A52', path('M0 -19C14 -20 22 -16 24 -12L31 -11L27 -4L32 1L25 5C21 15 10 18 0 18C-10 18 -21 15 -25 5L-32 1L-27 -4L-31 -11L-24 -12C-22 -16 -14 -20 0 -19Z'), (g) => {
    fill(g, '#FFB08E', oval(-9, -12, 10, 4, -0.2));
    fill(g, '#D9533F', path('M-34 9C-14 16 14 16 34 9L34 22L-34 22Z'));
    line(g, '#D9533F', 3.4, path('M-13 2C-9 -3 -4 -3 0 2C4 -3 9 -3 13 2'));
  });
  p.detail((g) => dots(g, C.ink, [[-8.6, -26, 2.2], [10.6, -26, 2.2]]));
}, 3.6, 9);

// ---------------------------------------------------------------- things hanging on a fighter

const balloon = (color: string, shade: string, face: number): Art => sprite(-26, -64, 26, 8, (p) => {
  p.shape(shade, path('M-5 0L0 -8L5 0Z'), 3.2);
  filled(p, color, path('M0 -6C-15 -12 -21 -24 -21 -35C-21 -50 -11 -57 0 -57C11 -57 21 -50 21 -35C21 -24 15 -12 0 -6Z'), (g) => {
    line(g, shade, 7, path('M20 -40C21 -24 13 -10 -2 -6'));
    fill(g, '#fff', oval(-10, -45, 3.6, 6, 0.5));
    line(g, C.ink, 2.4, (h) => {
      if (face) {
        h.arc(-6, -31, 2.8, Math.PI, 0);
        h.moveTo(8.8, -31);
        h.arc(6, -31, 2.8, Math.PI, 0);
      }
      h.moveTo(3.4, -27);
      h.arc(0, -27, 3.4, 0.1, Math.PI - 0.1);
    });
    if (!face) dots(g, C.ink, [[-6, -32, 2.6], [6, -32, 2.6]]);
  });
}, { ink: 3.8, border: 9 });
const BALLOONS = [balloon(C.pink, '#E0568B', 0), balloon(C.mung, '#EFB53C', 1), balloon(C.sky, C.blue, 0), balloon(C.pandan, C.leaf, 1)];
// Where each one floats above the knot; they burst in this order, last first.
const BUNCH = [[-4, -92], [-36, -74], [30, -80], [2, -56]] as const;

const cracker = bit(15, (p) => {
  p.shape(C.red, (g) => g.roundRect(-5.4, -10, 10.8, 20, 3.4));
  p.detail((g) => {
    fill(g, C.mung, (h) => {
      h.rect(-3.9, -6.4, 7.8, 3);
      h.rect(-3.9, 3.8, 7.8, 3);
    });
  });
}, 2.8, 6);

const amulet = sprite(-22, -34, 22, 34, (p) => {
  p.tube(C.mung, 4, [[-7, -16], [0, -34], [7, -16]], 2.8);
  p.tube(C.mung, 5, [[0, 14], [0, 26]], 2.8);
  p.shape(C.red, path('M-12 -14L12 -14L15 -4L13 15C6 18 -6 18 -13 15L-15 -4Z'));
  p.detail((g) => {
    line(g, C.mung, 3, path('M-11 -10L11 -10'));
    fill(g, C.mung, path('M0 11C-10 4 -9 -4 -4 -4C-1 -4 0 -2 0 -1C0 -2 1 -4 4 -4C9 -4 10 4 0 11Z'));
  });
}, { ink: 3.4, border: 8 });

const crown = sprite(-34, -40, 34, 14, (p) => {
  filled(p, C.mung, path('M-22 6L-27 -20C-20 -20 -15 -13 -12 -10L0 -31L12 -10C15 -13 20 -20 27 -20L22 6C10 10 -10 10 -22 6Z'), (g) => {
    fill(g, C.orange, path('M-30 -1C-10 5 10 5 30 -1L30 14L-30 14Z'));
    line(g, '#FFF6C9', 3.4, path('M-3 -20L-8 -8'));
  });
  p.shape(C.red, oval(0, -33, 4.6), 3);
  p.shape(C.pink, oval(-27, -22, 4), 3);
  p.shape(C.pink, oval(27, -22, 4), 3);
  p.shape(C.red, oval(0, -4, 4.4, 5), 2.8);
}, { ink: 4, border: 10 });
/** Lies on the ground, so it is stamped flattened. */
const spikes = sprite(-96, -96, 96, 96, (p) => {
  const burst = (n: number, r0: number, r1: number) => (g: G) => {
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / n) * Math.PI;
      g.lineTo(Math.cos(a) * (i % 2 ? r0 : r1), Math.sin(a) * (i % 2 ? r0 : r1));
    }
    g.closePath();
  };
  p.detail((g) => {
    fill(g, C.ink, burst(14, 72, 92));
    fill(g, C.red, burst(14, 62, 78));
    fill(g, PLUM, oval(0, 0, 56));
  });
}, { border: 0, res: 1.5 });

/** Statuses of a fighter. World units, feet at (0, 0), not mirrored; called once behind and once in front. */
export function drawStatus(g: G, f: Fighter, t: number, front: boolean): void {
  const k = scaleOf(f);
  const calmly = calm.matches ? 0.3 : 1;
  if (f.boss) drawBoss(g, f, k, t, front);
  if (f.act === ATTACK && f.charge > 0) drawCharge(g, f, k, t, front);
  if (f.balloonT > 0 && !front) drawBalloons(g, f, k, t);
  if (f.guardT > 0) {
    const was = g.globalAlpha;
    if (fading(f.guardT)) g.globalAlpha = was * 0.35;
    for (let i = 0; i < 4; i++) {
      const a = t * 2.4 * calmly + (i / 4) * TAU;
      const depth = Math.sin(a);
      if (depth > 0 !== front) continue;
      // Turned edge-on at the sides, as if it slid round a barrel.
      const wide = 0.35 + 0.65 * Math.abs(depth);
      put(g, plate(), Math.cos(a) * 60 * k, (-30 + depth * 12) * k, 0, (0.8 + depth * 0.12) * k * wide, (0.8 + depth * 0.12) * k);
    }
    g.globalAlpha = was;
  }
  if (f.rootT > 0) {
    const grip = Math.min(1, f.rootT / 10) * k;
    const pull = Math.sin(t * 9) * 0.05 * calmly;
    put(g, (front ? clinger : tendrils)(), 0, 3, 0, grip * (1 - pull), grip * (1 + pull * 1.6));
  }
  if (f.burnT > 0) drawBurn(g, f, k, t, front);
  if (f.crackT > 0 && front) drawCrackers(g, f, k, t);
  if (f.charm && front) {
    const bob = Math.sin(t * 2.6) * 4 * calmly;
    const [x, y] = [-f.face * 47 * k, -70 * k + bob];
    put(g, amulet(), x, y, Math.sin(t * 2.1) * 0.16 * calmly - f.vx * 0.02, Math.max(0.85, k * 0.9));
    const u = (t * 0.6) % 1;
    put(g, SPARKS[0]!(), x + 12, y - 16, u * 2, 0.62 * Math.sin(u * Math.PI) + 0.01);
  }
  if (f.iceT > 0 && front) {
    const late = f.iceT < 25;
    const x = late ? (Math.floor(f.iceT / 2) % 2 ? 2 : -2) * calmly : 0;
    put(g, iceBlock(), x, 2, 0, k);
    if (late) put(g, cracks[0]!(), x, 2, 0, k);
    if (f.iceT < 13) put(g, cracks[1]!(), x, 2, 0, k);
  }
}

// Place on the body, size, phase.
const FIRES = [[2, -88, 0.94, 0], [-27, -34, 0.74, 2], [26, -14, 0.66, 4]] as const;
const FIRES_BACK = [[-18, -62, 1, 1], [22, -52, 0.9, 3]] as const;
function drawBurn(g: G, f: Fighter, k: number, t: number, front: boolean): void {
  const low = Math.min(1, 0.4 + f.burnT / 45); // burns down
  if (!front) for (let i = 0; i < 2; i++) {
    const u = (t * 0.8 + i * 0.5) % 1;
    put(g, soot(), (i ? 16 : -14) * k + Math.sin(u * 7 + i * 2) * 8 - f.vx * u * 3, (-88 - u * 66) * k, u * 2, (0.5 + u * 0.6) * k * (u > 0.7 ? (1 - u) / 0.3 : 1) + 0.01);
  }
  for (const [x, y, size, at] of front ? FIRES : FIRES_BACK) {
    const lick = Math.sin(t * 15 + at * 1.9) * (calm.matches ? 0.05 : 0.16);
    const s = size * k * low;
    put(g, flame(), x * f.face * k, y * k, -f.vx * 0.04 + Math.sin(t * 6 + at) * 0.08, s * (1 - lick * 0.6), s * (1 + lick));
  }
}

function drawBalloons(g: G, f: Fighter, k: number, t: number): void {
  // One bursts every couple of seconds, which also tells how long the rest will carry.
  const each = BALLOON_TICKS / BUNCH.length;
  const n = Math.min(BUNCH.length, Math.ceil(f.balloonT / each));
  const [x0, y0] = [-f.face * 19 * k, -46 * k];
  const at = (i: number): [number, number] => [
    x0 + BUNCH[i]![0] - f.vx * 2.6 + Math.sin(t * 1.9 + i * 1.7) * 4, y0 + BUNCH[i]![1] - 26 * k + Math.sin(t * 2.4 + i) * 3,
  ];
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + (x - x0) * 0.2, y + (y0 - y) * 0.4, x, y);
  }
  strand(g, C.cream, 2, 0);
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    put(g, BALLOONS[i]!(), x, y, (x - x0) * 0.006 + Math.sin(t * 1.9 + i) * 0.05, 1);
  }
  const gone = n * each - f.balloonT;
  if (n < BUNCH.length && gone < 12) {
    const [x, y] = at(n);
    put(g, star(), x, y - 32, gone * 0.06, 0.8 + gone * 0.09);
  }
}

function drawCrackers(g: G, f: Fighter, k: number, t: number): void {
  const n = Math.ceil((f.crackT / CRACK_TICKS) * 6);
  // A tail from the waist that drags behind.
  const at = (i: number): [number, number] => [
    -f.face * (15 + i * 10.5) * k - f.vx * i * 0.9 + Math.sin(t * 8 - i * 0.9) * i * 0.9, Math.min(-7, (-30 + i * 4.6) * k + Math.sin(t * 9 - i) * i * 0.7),
  ];
  const [tx, ty] = at(n);
  g.beginPath();
  g.moveTo(-f.face * 6 * k, -29 * k);
  for (let i = 0; i <= n; i++) g.lineTo(...at(i));
  strand(g, C.brown, 2, 0);
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    put(g, cracker(), x, y + 4 * k, (i % 2 ? 0.5 : -0.5) + f.face * 0.2, 1.12 * k);
  }
  const fizz = calm.matches ? 0.5 : (t * 11) % 1;
  put(g, SPARKS[0]!(), tx, ty, t * 9, 1.15 + fizz * 0.4);
  for (let i = 0; i < 3; i++) {
    const u = (t * 3.1 + i / 3) % 1;
    const a = i * 2.2 + Math.floor(t * 3.1 + i / 3) * 1.3;
    put(g, SPARKS[i % 2]!(), tx + Math.cos(a) * u * 26, ty + Math.sin(a) * u * 20 + u * u * 12, 0, 0.5 * (1 - u) + 0.01);
  }
}

function drawBoss(g: G, f: Fighter, k: number, t: number, front: boolean): void {
  if (!front) {
    if (f.on < 0) return;
    const beat = 1 + Math.sin(t * 5) * 0.025;
    g.save();
    g.translate(0, 3);
    g.scale(k * beat, k * beat * 0.25);
    put(g, spikes(), 0, 0, calm.matches ? 0 : t * 0.35);
    g.restore();
    return;
  }
  // Snorts from both ears, then takes a breath.
  const breath = (t * 0.55) % 1;
  for (let i = 0; i < 4; i++) {
    const u = breath * 2.4 - (i >> 1) * 0.25;
    if (u <= 0 || u >= 1) continue;
    const side = i % 2 ? 1 : -1;
    put(g, steamPuff[i >> 1]!(), side * (40 + out3(u) * 40) * k, (-70 - u * 22) * k, side * u, (0.28 + u * 0.34) * k * (u > 0.6 ? (1 - u) / 0.4 : 1) + 0.01);
  }
  put(g, crown(), f.face * 5 * k, (-93 + Math.sin(t * 2.6) * 1.6) * k, f.face * 0.13 - f.vx * 0.012, k * 0.82);
}

function drawCharge(g: G, f: Fighter, k: number, t: number, front: boolean): void {
  const c = moveOf(f).charge;
  if (!c || f.af !== c.f) return; // let go already
  const u = clamp01(f.charge / c.max);
  const full = u >= 1;
  const y = -42 * k;
  const color = full ? (Math.floor(t * 9) % 2 && !calm.matches ? '#fff' : C.red) : u > 0.55 ? C.orange : C.mung;
  if (!front) {
    const r = (66 + (full ? Math.sin(t * 20) * 2 * (calm.matches ? 0 : 1) : 0)) * k;
    g.beginPath();
    g.arc(0, y, r, 0, TAU);
    strand(g, PLUM, 5.6, 8);
    g.beginPath();
    g.arc(0, y, r, -TAU / 4, -TAU / 4 + TAU * u);
    g.strokeStyle = color;
    g.lineWidth = 6.4;
    g.stroke();
    return;
  }
  // Streaks that rush in, faster and closer together as it fills.
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const v = (t * (1.7 + u * 1.5) + i * 0.381) % 1;
    const a = i * 2.4;
    const r0 = (104 - v * 62) * k;
    const r1 = r0 + 20 * Math.sin(v * Math.PI) * k;
    g.moveTo(Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  strand(g, color, 4, 0);
  if (full) for (let i = 0; i < 3; i++) {
    const v = (t * 1.6 + i / 3) % 1;
    const a = i * 2.1 - 1.2 + Math.floor(t * 1.6 + i / 3);
    put(g, SPARKS[0]!(), Math.cos(a) * 66 * k, y + Math.sin(a) * 66 * k, v * 2, Math.sin(v * Math.PI) * 1.1 + 0.01);
  }
}

// ---------------------------------------------------------------- emotes

const closed = (g: G, x: number, y: number, r: number, width = 3): void => line(g, C.ink, width, (h) => h.arc(x, y, r, Math.PI + 0.15, -0.15));

/** Six little actors, each about 60 units across around (0, 0). */
const FACES: readonly Paint[] = [
  // A die that cannot stop laughing.
  (p) => p.at(0, 1, -0.12, () => {
    p.shape('#FFFDF6', (g) => g.roundRect(-25, -25, 50, 50, 13));
    p.detail((g) => {
      line(g, C.ink, 3.6, path('M-17 -14L-8 -9L-17 -4M17 -14L8 -9L17 -4'));
      fill(g, C.ink, path('M-14 0L14 0C14 13 8 19 0 19C-8 19 -14 13 -14 0Z'));
      fill(g, C.red, oval(0, 13, 7, 4.4));
      fill(g, '#fff', (h) => h.rect(-9.6, 0, 19.2, 3.6));
      dots(g, C.pink, [[-19, 6, 3.6], [19, 6, 3.6]]);
    });
    for (const x of [-1, 1]) p.shape(C.sky, path(`M${x * 27} -17C${x * 38} -14 ${x * 36} -3 ${x * 29} -4C${x * 24} -5 ${x * 23} -11 ${x * 27} -17Z`), 3);
  }),
  // A raindrop in tears.
  (p) => {
    p.shape(C.blue, path('M2 -31C8 -14 26 -6 26 9C26 33 -26 33 -26 9C-26 -6 -4 -12 2 -31Z'));
    p.detail((g) => {
      line(g, '#BFE8F8', 4, path('M-16 -3C-13 -7 -9 -10 -6 -13'));
      g.lineCap = 'butt';
      line(g, '#fff', 7, path('M-11 5L-13 25M11 5L13 25'));
      g.lineCap = 'round';
      line(g, C.ink, 3.4, path('M-18 6C-15 0 -8 0 -5 5M18 6C15 0 8 0 5 5'));
      fill(g, C.ink, path('M-7 20C-6 9 6 9 7 20C3 16 -3 16 -7 20Z'));
      line(g, C.ink, 3, path('M-17 -4L-7 -7M17 -4L7 -7'));
    });
  },
  // The hen everybody gets compared to.
  (p) => {
    p.shape(C.red, path('M-12 -17C-20 -28 -8 -33 -5 -25C-4 -36 10 -36 8 -25C15 -31 23 -22 14 -15Z'), 3.6);
    p.shape(C.red, path('M19 9C26 11 25 25 18 24C12 23 13 13 19 9Z'), 3.2);
    p.shape('#FFFDF6', path('M-24 28C-28 6 -24 -20 0 -20C22 -20 26 -2 22 12C20 22 19 26 20 28Z'));
    p.shape(C.orange, path('M18 -6L35 1L18 10C14 6 14 -2 18 -6Z'), 3.6);
    p.detail((g) => {
      line(g, C.ink, 2.4, path('M18 2L31 1.500'));
      dots(g, C.ink, [[4, -5, 6.2]]);
      dots(g, '#fff', [[4, -4.4, 4.4]]);
      dots(g, C.ink, [[6, -3.4, 2.5]]);
      line(g, C.ink, 3.4, path('M-3 -9L11 -8')); // unimpressed
      dots(g, '#FF9DB5', [[-4, 7, 4]]);
      line(g, '#D9C9E8', 3, path('M-18 16C-15 21 -10 21 -8 16M-7 21C-4 26 2 26 4 21'));
    });
  },
  // Puppy eyes, paws together.
  (p) => {
    p.shape(C.brown, path('M-16 -18C-31 -24 -36 0 -28 9C-20 10 -17 -4 -16 -18Z'));
    p.shape(C.brown, path('M16 -18C31 -24 36 0 28 9C20 10 17 -4 16 -18Z'));
    p.shape('#F6C489', path('M-22 -4C-22 -30 22 -30 22 -4C24 20 -24 20 -22 -4Z'));
    p.shape('#FFF3E0', oval(0, 6, 10.4, 7.6), 0);
    p.detail((g) => {
      dots(g, C.ink, [[-11, -5, 7], [11, -5, 7]]);
      dots(g, '#fff', [[-8.6, -8, 2.9], [13.4, -8, 2.9], [-13.4, -2, 1.7], [8.6, -2, 1.7]]);
      fill(g, C.ink, oval(0, 2.6, 3.6, 2.6));
      line(g, C.ink, 2.4, path('M-5 11C-3 8 3 8 5 11'));
      line(g, C.ink, 3, path('M-17 -15L-9 -18M17 -15L9 -18'));
    });
    p.shape('#F6C489', path('M0 14C-6 12 -10 18 -9 29L0 29Z'), 3.4);
    p.shape('#F6C489', path('M0 14C6 12 10 18 9 29L0 29Z'), 3.4);
  },
  // A tomato about to boil over.
  (p) => {
    for (const x of [-1, 1]) p.shape('#fff', path(`M${x * 20} -14C${x * 24} -30 ${x * 38} -26 ${x * 34} -16C${x * 42} -10 ${x * 32} 0 ${x * 24} -5Z`), 3.2);
    p.shape(C.red, path('M-26 4C-26 -26 26 -26 26 4C26 32 -26 32 -26 4Z'));
    p.shape(C.leaf, path('M0 -16C-4 -12 -14 -12 -16 -17C-10 -18 -8 -20 -6 -22L-2 -30L3 -29L4 -22C8 -20 12 -18 16 -17C13 -11 4 -12 0 -16Z'), 3.2);
    p.detail((g) => {
      dots(g, '#fff', [[-10, 1, 6.4], [10, 1, 6.4]]);
      dots(g, C.ink, [[-7.6, 2, 3], [7.6, 2, 3]]);
      line(g, C.ink, 4.4, path('M-19 -9L-4 -2M19 -9L4 -2'));
      fill(g, C.ink, (h) => h.roundRect(-11, 12, 22, 10, 4));
      fill(g, '#fff', path('M-8.600 14L-3.600 14L-3.600 20L-8.600 20ZM-2 14L3 14L3 20L-2 20ZM4.600 14L8.800 14L8.800 20L4.600 20Z'));
    });
  },
  // A heart that has it bad.
  (p) => {
    p.shape(C.red, path('M0 30C-16 18 -31 6 -31 -10C-31 -30 -6 -32 0 -16C6 -32 31 -30 31 -10C31 6 16 18 0 30Z'));
    p.detail((g) => {
      line(g, '#FFB0BC', 5, path('M-23 -11C-23 -18 -18 -21 -13 -20'));
      closed(g, -11, -1, 5, 3.4);
      closed(g, 11, -1, 5, 3.4);
      dots(g, '#FFA3B4', [[-18, 6, 4], [18, 6, 4]]);
      fill(g, C.ink, path('M-5 6L5 6C5 12 3 14 0 14C-3 14 -5 12 -5 6Z'));
      dots(g, '#FF9DB5', [[0, 11.4, 2.4]]);
    });
  },
];
const FACE_ART = FACES.map((paint) => sprite(-42, -42, 42, 42, paint, { ink: 3.8, border: 9 }));

const TEXTS = ['Hahaha!', 'Huhu…', 'Gà quá!', 'Tha đi mà', 'Tức á!', 'Thương ghê'] as const;

/** The emotes in the order of Fighter.emote (which starts at 1), for menus; fills the square from (0, 0) to (size, size). */
export const EMOTES: readonly { text: string; paint(g: G, size: number): void }[] = TEXTS.map((text, i) => ({
  text, paint: (g, size) => put(g, FACE_ART[i]!(), size / 2, size / 2, 0, size / 80),
}));

/** A closed outline that wobbles around an ellipse: bumps outwards, or spikes. */
const blob = (x: number, y: number, rx: number, ry: number, n: number, deep: number, spiky: boolean) => (g: G): void => {
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const m = ((i - 0.5) / n) * TAU;
    // Superellipse: roomier in the corners than a plain one.
    const at = (v: number, k: number): [number, number] => [
      x + Math.sign(Math.cos(v)) * Math.abs(Math.cos(v)) ** 0.7 * rx * k, y + Math.sign(Math.sin(v)) * Math.abs(Math.sin(v)) ** 0.7 * ry * k,
    ];
    if (!i) g.moveTo(...at(a, 1));
    else if (spiky) {
      g.lineTo(...at(m, 1 + deep));
      g.lineTo(...at(a, 1));
    } else g.quadraticCurveTo(...at(m, 1 + deep), ...at(a, 1));
  }
  g.closePath();
};

interface Bubble {
  color: string;
  face: readonly [number, number];
  text: readonly [x: number, y: number, size: number];
  body: (g: G) => void;
  tail: string;
  x: number; // half width of the picture
  top: number;
}
// The speaker's head is at (0, 0).
const BUBBLES: readonly Bubble[] = [
  { color: C.mung, x: 134, top: -130, face: [-84, -82], text: [22, -49, 34], tail: 'M-22 -40L0 0L10 -40Z', body: blob(12, -60, 94, 32, 14, 0.36, false) },
  {
    color: '#D9F3FC', x: 116, top: -130, face: [-68, -80], text: [22, -52, 36], tail: 'M-14 -44L0 0L14 -44Z',
    // Melting along the lower edge.
    body: path('M-80 -66C-82 -98 -60 -98 8 -98C78 -98 100 -98 98 -66C98 -48 100 -22 88 -22C78 -22 82 -38 70 -38C58 -38 62 -16 50 -16C38 -16 42 -36 26 -36L-20 -36C-32 -36 -26 -12 -38 -12C-50 -12 -46 -36 -58 -36C-68 -36 -62 -20 -70 -20C-80 -20 -78 -48 -80 -66Z'),
  },
  {
    color: '#C9EDA8', x: 124, top: -130, face: [-76, -76], text: [26, -49, 35], tail: 'M-24 -40L0 0L8 -40Z',
    // An egg lying on its side.
    body: path('M-86 -60C-86 -90 -44 -102 6 -102C66 -102 108 -88 108 -60C108 -32 66 -20 6 -20C-44 -20 -86 -30 -86 -60Z'),
  },
  { color: '#E6D3FA', x: 140, top: -130, face: [-86, -80], text: [26, -48, 32], tail: 'M-14 -40L0 0L12 -40Z', body: blob(14, -59, 108, 33, 30, 0.13, false) },
  { color: '#FFA98A', x: 134, top: -134, face: [-78, -84], text: [24, -51, 37], tail: 'M-20 -44L0 0L14 -44Z', body: blob(14, -63, 88, 36, 17, 0.32, true) },
  {
    color: '#FFC4D8', x: 116, top: -186, face: [0, -138], text: [0, -80, 26.5], tail: '',
    // One big heart; its tip is the tail.
    body: path('M0 0C-34 -26 -102 -56 -102 -106C-102 -160 -26 -170 0 -132C26 -170 102 -160 102 -106C102 -56 34 -26 0 0Z'),
  },
];
const BUBBLE_ART = BUBBLES.map((b, i) => print(TEXTS[i]!, () => bake(-b.x, b.top, b.x, 14, (p) => {
  if (b.tail) p.shape(b.color, path(b.tail));
  p.shape(b.color, b.body);
  p.detail((g) => {
    // Opens the outline between body and tail.
    if (b.tail) fill(g, b.color, path(b.tail.replace('0 0', '0 -9')));
    g.font = `${b.text[2]}px ${FONT}`;
    g.textAlign = 'center';
    g.fillStyle = C.ink;
    g.fillText(TEXTS[i]!, b.text[0], b.text[1]);
  });
  p.at(...b.face, 0, () => FACES[i]!(p), 0.98);
}, { ink: 4.4, border: 12 })));

const TALK = 110; // ticks an emote lasts
const tear = bit(16, (p) => {
  p.shape(C.sky, path('M0 -11C8 0 9 9 0 9C-9 9 -8 0 0 -11Z'));
  p.detail((g) => dots(g, '#fff', [[-2.6, 3, 2]]));
}, 3, 6);
const heart = bit(20, (p) => {
  p.shape(C.pink, path('M0 13C-10 5 -14 0 -14 -5C-14 -13 -3 -14 0 -6C3 -14 14 -13 14 -5C14 0 10 5 0 13Z'));
  p.detail((g) => dots(g, '#FFE1EA', [[-7, -5, 2.6]]));
}, 3.2, 8);

function drawEmotes(g: G, s: State, t: number): void {
  let size = 0;
  let sky = 0; // upper edge of the screen
  s.fighters.forEach((f, i) => {
    if (f.emoteT <= 0 || f.emote < 1 || f.emote > TEXTS.length || !isUp(f)) return;
    // Small screens show a wide piece of the arena: bubbles grow a little there.
    if (!size) {
      const at = g.getTransform();
      size = Math.min(1.45, Math.max(1, (0.7 * Math.min(devicePixelRatio || 1, 2)) / at.a));
      sky = -at.f / at.a;
    }
    // Two chatting at close quarters lean apart.
    let lean = 0;
    s.fighters.forEach((o, n) => {
      const gap = 230 * size - Math.abs(o.x - f.x);
      if (n !== i && o.emoteT > 0 && isUp(o) && gap > 0 && Math.abs(o.y - f.y) < 170) lean += (Math.sign(f.x - o.x) || (i < n ? -1 : 1)) * gap * 0.5;
    });
    const age = TALK - f.emoteT;
    const kind = f.emote - 1;
    const y = Math.max(f.y - 88 * scaleOf(f) - 58 - (f.bombT > 0 ? 66 : 0), sky + (14 - BUBBLES[kind]!.top) * size);
    const beat = calm.matches ? 0 : age;
    let k = size * popIn(age) * (f.emoteT < 8 ? Math.max(0.05, f.emoteT / 8) : 1);
    let [x, rot, sx, sy] = [f.x + lean, 0, 1, 1];
    if (kind === 0) { // belly laugh
      sy = 1 + Math.sin(beat * 0.75) * 0.055;
      sx = 2 - sy;
      rot = Math.sin(beat * 0.375) * 0.05;
    } else if (kind === 1) rot = Math.sin(beat * 0.12) * 0.06;
    else if (kind === 2) rot = Math.max(0, Math.sin(beat * 0.28)) ** 4 * 0.16; // pecks
    else if (kind === 3) x += Math.sin(beat * 1.5) * 1.8;
    else if (kind === 4) {
      x += Math.sin(beat * 2.1) * 2.6;
      k *= 1 + Math.min(age, 90) * 0.0012;
    } else k *= 0.88 + Math.max(0, Math.sin(beat * 0.26)) ** 3 * 0.07; // heartbeat
    put(g, BUBBLE_ART[kind]!(), x, y, rot, k * sx, k * sy);
    if (kind === 0 || kind === 2 || kind === 3 || age < 8) return;
    for (let n = 0; n < 3; n++) {
      const u = (t * (kind === 1 ? 1.1 : 0.8) + n / 3) % 1;
      const shrink = (u > 0.7 ? (1 - u) / 0.3 : Math.min(1, u * 6)) * k + 0.01;
      if (kind === 1) put(g, tear(), x + [-62, -40, 44][n]! * k, y + (-18 + u * u * 74) * k, 0, shrink);
      else if (kind === 4) put(g, steamPuff[n % 2]!(), x + ([-76, 4, 80][n]! + Math.sin(u * 5 + n) * 8) * k, y + (-122 - u * 44) * k, u, 0.55 * shrink);
      else put(g, heart(), x + ([-86, 70, 92][n]! + Math.sin(u * 6 + n) * 10) * k, y + ([-150, -170, -110][n]! - u * 56) * k, Math.sin(u * 5) * 0.3, shrink);
    }
  });
}

// ---------------------------------------------------------------- power cut

const NIGHT = '#24164A';
const candle = sprite(-20, -48, 20, 18, (p) => {
  p.shape(C.mung, path('M0 -42C9 -30 10 -24 0 -22C-10 -24 -9 -30 0 -42Z'), 3.4);
  p.shape('#FFF6E4', path('M-10 -18C-6 -22 6 -22 10 -18L10 11L-10 11Z'), 3.6);
  p.shape('#FFF6E4', path('M-10 -16C-15 -14 -15 -4 -11 -4C-8 -4 -9 -10 -6 -12Z'), 2.8);
  p.shape(C.blue, (g) => g.roundRect(-16, 9, 32, 7, 3.4), 3.4);
  p.detail((g) => {
    dots(g, C.orange, [[0, -26.400, 2.6]]);
    dots(g, C.ink, [[-3.6, -4, 1.8], [4.4, -4, 1.8]]);
    line(g, C.ink, 1.8, (h) => h.arc(0.4, -1.4, 2.4, 0.1, Math.PI - 0.1));
    dots(g, '#FF9DB5', [[-6.600, 0, 1.8], [7, 0, 1.8]]);
  });
}, { ink: 3.6, border: 7 });
/** How dark it is, 0..1: the light stutters before it goes and before it comes back. */
function gloom(darkT: number): number {
  if (darkT <= 0) return 0;
  const age = DARK_TICKS - darkT;
  if (calm.matches) return clamp01(Math.min(age, darkT) / 40);
  if (age < 34) return age < 5 ? 0.75 : age < 13 ? 0.1 : age < 21 ? 0.85 : age < 29 ? 0.3 : 0.8;
  if (darkT < 52) return darkT > 44 ? 0.35 : darkT > 34 ? 0.95 : darkT > 26 ? 0.2 : darkT > 16 ? 0.7 : darkT > 9 ? 0.15 : 0;
  return 1;
}

const LOW = 2; // the darkness is painted at half the resolution
let murk: G | null = null;

/** Lays the night over everything drawn so far, with pools of light around whoever is alive. */
function drawNight(g: G, s: State, t: number): void {
  const dark = gloom(s.darkT);
  if (dark <= 0 || cast.me < 0) return;
  murk ??= document.createElement('canvas').getContext('2d')!;
  const m = murk;
  const w = Math.ceil(g.canvas.width / LOW);
  const h = Math.ceil(g.canvas.height / LOW);
  if (m.canvas.width !== w || m.canvas.height !== h) {
    m.canvas.width = w;
    m.canvas.height = h;
  }
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = 'copy';
  m.fillStyle = NIGHT;
  m.fillRect(0, 0, w, h);
  const at = g.getTransform();
  m.setTransform(at.a / LOW, 0, 0, at.d / LOW, at.e / LOW, at.f / LOW);
  m.globalCompositeOperation = 'destination-out';
  // Each step takes away more of what is left, over all the lights at once.
  for (const [size, clear] of [[1, 0.42], [0.8, 0.66], [0.62, 1]] as const) {
    m.beginPath();
    s.fighters.forEach((f, i) => {
      if (!isUp(f)) return;
      const r = 205 * Math.max(0.85, scaleOf(f)) * size + (calm.matches ? 0 : Math.sin(t * 9 + i * 2) * 3 + Math.sin(t * 23 + i) * 2);
      const y = f.y - 46 * scaleOf(f);
      m.moveTo(f.x + r, y);
      m.arc(f.x, y, r, 0, TAU);
    });
    for (const o of s.shots) {
      if (o.age < 0) continue;
      const spec = SHOTS[o.kind];
      if (clear === 1 && !spec.ult) continue;
      if (spec.box) {
        const [bw, bh] = [spec.box[0] * (0.5 + size / 2) + 20 * size, spec.box[1] * (0.5 + size / 2) + 20 * size];
        m.roundRect(o.x - bw, o.y - bh, bw * 2, bh * 2, 40);
        continue;
      }
      const r = Math.max(74, spec.r * 1.7) * size;
      m.moveTo(o.x + r, o.y);
      m.arc(o.x, o.y, r, 0, TAU);
    }
    if (clear < 1) for (const list of [s.items, s.crates]) for (const o of list) {
      m.moveTo(o.x + 62 * size, o.y - 26);
      m.arc(o.x, o.y - 26, 62 * size, 0, TAU);
    }
    m.fillStyle = `rgba(0, 0, 0, ${clear})`;
    m.fill();
  }
  // Candle light is warm. The last path is still the innermost one.
  m.globalCompositeOperation = 'source-over';
  m.fillStyle = 'rgba(255, 205, 96, 0.17)';
  m.fill();

  const was = g.globalAlpha;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = was * 0.85 * dark;
  g.drawImage(m.canvas, 0, 0, w * LOW, h * LOW);
  g.restore();

  // Edges to land on: a thin line of moonlight.
  g.globalAlpha = was * 0.5 * dark;
  g.beginPath();
  for (const p of s.plats) {
    g.moveTo(p.x0 + 6, p.y);
    g.lineTo(p.x1 - 6, p.y);
  }
  g.lineCap = 'round';
  g.strokeStyle = '#B9A4F0';
  g.lineWidth = 4;
  g.stroke();
  g.globalAlpha = was;
  // Fireflies do not mind.
  for (let i = 0; i < 9; i++) {
    const glow = Math.sin(t * 1.7 + i * 2.3) * dark;
    if (glow < 0.15) continue;
    const x = Math.sin(t * 0.21 + i * 1.9) * 760 + Math.sin(t * 0.9 + i) * 40;
    const y = -190 + Math.sin(t * 0.33 + i * 2.7) * 200 + Math.cos(t * 1.1 + i * 3) * 30;
    g.globalAlpha = was * 0.28 * glow;
    dots(g, C.mung, [[x, y, 15]]);
    g.globalAlpha = was * glow;
    dots(g, '#FFF3A6', [[x, y, 4.6]]);
  }
  g.globalAlpha = was;
  if (dark < 0.6) return;
  for (let i = 0; i < s.fighters.length; i++) {
    const f = s.fighters[i]!;
    if (!isUp(f)) continue;
    const k = scaleOf(f);
    put(g, candle(), f.x - f.face * 52 * k, f.y - 34 * k + Math.sin(t * 2.3 + i) * 4, Math.sin(t * 1.9 + i) * 0.08 - f.vx * 0.02, 0.96);
  }
}

// ---------------------------------------------------------------- the ticket that wipes from one arena to the next

const PLACE_BIG = PLACES.map((paint) => sprite(-46, -46, 46, 46, paint, { ink: 4, border: 11, res: 4.6 }));
const BODY = '"Baloo 2", sans-serif';
const fare = print('', () => bake(-250, -30, 250, 30, (p) => {
  p.shape(C.cream, (g) => g.roundRect(-226, -20, 452, 40, 20));
  p.detail((g) => {
    g.font = `700 23px ${BODY}`;
    g.fillStyle = C.ink;
    g.textAlign = 'right';
    g.fillText('VÉ ĐỔI CHỖ', -47, 8);
    g.textAlign = 'left';
    g.fillText('Giá: 1 viên xí ngầu', -19, 8);
    dots(g, C.red, [[-33, 0, 5]]);
  });
}, { ink: 5, border: 13 }));
const stamp = print('', () => bake(-90, -90, 90, 90, (p) => {
  p.shape('#FFF3E4', oval(0, 0, 76), 0);
  p.detail((g) => {
    line(g, C.red, 7, oval(0, 0, 73));
    line(g, C.red, 3, oval(0, 0, 62));
    g.fillStyle = C.red;
    g.textAlign = 'center';
    g.font = `700 25px ${BODY}`;
    g.fillText('ĐÃ SOÁT', 0, -8);
    g.font = `700 36px ${BODY}`;
    g.fillText('VÉ', 0, 27);
    for (const x of [-36, 36]) fill(g, C.red, gleam(x, 17, 10, 0.3));
  });
}, { border: 11, res: 2.4 }));

const TEETH = 13;
/** Zigzag down the middle, where the ticket gets torn. */
const tearX = (i: number, u: number): number => (i % 2 ? 1 : -1) * (15 + ((i * 7) % 5) * 3) * u;

function drawTicket(g: G, w: number, h: number, u: number, s: State, t: number): void {
  const k = s.mapK;
  const still = calm.matches;
  const m = 70 * u; // reaches this far over the edges
  const all = (p: G): void => p.rect(-m, -m, w + 2 * m, h + 2 * m);
  const scene = sceneOf(s.map, s.yard);
  const theme = THEMES[scene]!;
  const [cx, cy] = [w / 2, h * 0.47];

  const face = (): void => {
    fill(g, theme[0], all);
    // Rays turning slowly behind the picture.
    const reach = Math.hypot(w, h);
    fill(g, theme[1], (p) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + (still ? 0 : t * 0.25);
        p.moveTo(cx, cy);
        p.lineTo(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach);
        p.lineTo(cx + Math.cos(a + TAU / 24) * reach, cy + Math.sin(a + TAU / 24) * reach);
      }
    });
    // Printed border with a row of bites, top and bottom.
    const n = Math.ceil((w + 2 * m) / (52 * u));
    const step = (w + 2 * m) / n;
    for (const side of [-1, 1]) {
      const edge = side < 0 ? 0 : h;
      const inner = edge - side * 58 * u;
      const scallops = (p: G) => {
        for (let i = 0; i < n; i++) p.arc(-m + (i + 0.5) * step, inner, step / 2, Math.PI, 0, side < 0);
      };
      fill(g, theme[2], (p) => {
        scallops(p);
        p.lineTo(w + m, edge + side * m);
        p.lineTo(-m, edge + side * m);
      });
      line(g, C.ink, 5 * u, scallops);
    }
    const since = (k - 0.14) * 70;
    const pop = still ? 1 : since > 0 ? popIn(since * 0.8) : 0;
    if (pop > 0) {
      put(g, PLACE_BIG[scene]!(), cx, cy - 92 * u, still ? 0 : Math.sin(t * 5) * 0.07, u * 2.7 * pop);
      const name = placeName(s);
      put(g, name, cx, cy + 86 * u, 0, Math.min(u * 1.22, (w - 24 * u) / name.w) * pop);
      put(g, fare(), cx, cy + 180 * u, 0, u * 1.05 * pop);
    }
    const slam = (k - 0.4) * 70;
    if (slam > 0) put(g, stamp(), cx + 262 * u, cy - 86 * u, 0.24, u * (still || slam > 4 ? 1.25 : 3 - slam * 0.44));
  };

  g.save();
  g.lineJoin = g.lineCap = 'round';
  if (still) {
    g.globalAlpha = clamp01(Math.min(k / 0.3, (1 - k) / 0.3));
    face();
  } else if (k < 0.66) {
    const x = -(w + 2 * m + 30 * u) * (1 - out3(clamp01(k / 0.32)));
    const slam = (k - 0.4) * 70 - 4;
    g.translate(x, slam > 0 && slam < 7 ? Math.sin(slam * 2.4) * (7 - slam) * 1.6 * u : 0);
    // Perforated leading edge.
    const bites = Math.ceil((h + 2 * m) / (46 * u));
    const front = (p: G) => {
      for (let i = 0; i < bites; i++) p.arc(w + m, -m + (i + 0.5) * 46 * u, 23 * u, -Math.PI / 2, Math.PI / 2, i % 2 > 0);
    };
    g.save();
    if (x < 0) {
      g.beginPath();
      front(g);
      g.lineTo(-m, h + m);
      g.lineTo(-m, -m);
      g.clip();
    }
    face();
    g.restore();
    if (x < 0) for (const [color, width] of [[C.cream, 22], [C.ink, 7]] as const) line(g, color, width * u, front);
  } else {
    // Torn in two.
    const v = clamp01((k - 0.66) / 0.34);
    const away = v * v * (w / 2 + 2 * m);
    const step = (h + 2 * m) / TEETH;
    for (const side of [-1, 1]) {
      const edge = (p: G) => {
        for (let i = 0; i <= TEETH; i++) p.lineTo(cx + tearX(i, u), -m + i * step);
      };
      g.save();
      g.translate(cx + side * away, h);
      g.rotate(side * v * 0.07);
      g.translate(-cx, -h);
      g.save();
      g.beginPath();
      edge(g);
      g.lineTo(cx + side * (w / 2 + m), h + m);
      g.lineTo(cx + side * (w / 2 + m), -m);
      g.closePath();
      g.clip();
      face();
      g.restore();
      line(g, C.cream, 18 * u, edge);
      line(g, C.ink, 6 * u, edge);
      g.restore();
    }
  }
  g.restore();
}

// ---------------------------------------------------------------- things that happen once

const plus = bit(20, (p) => {
  p.shape(C.pandan, path('M-5 -13L5 -13L5 -5L13 -5L13 5L5 5L5 13L-5 13L-5 5L-13 5L-13 -5L-5 -5Z'));
  p.detail((g) => line(g, '#DDF6C4', 2.6, path('M-9 -1L-2 -1')));
}, 3.4, 8);
const smokeBall = bit(96, cloud('#EADCF8', [[-34, 16, 36], [32, 20, 38], [0, -24, 42], [-40, -20, 26], [42, -18, 26], [0, 30, 34]], (g) =>
  line(g, '#BFA6DE', 6, (h) => {
    h.arc(32, 20, 22, 0.2, 1.9);
    h.moveTo(-34 - 12, 16 + 18);
    h.arc(-34, 16, 22, 2, 3.2, false);
    h.moveTo(-10, -44);
    h.arc(0, -24, 22, 4, 5.2);
  })), 5, 14);
const clash = sprite(-70, -70, 70, 70, (p) => {
  p.shape(C.mung, gleam(0, 0, 60, 0.14));
  p.at(0, 0, Math.PI / 4, () => p.shape(C.mung, gleam(0, 0, 34, 0.18)));
  p.shape('#fff', gleam(0, 0, 40, 0.16), 0);
}, { ink: 3, border: 9, res: 3 });
const [BLOCKED, WHAT, WHO] = [word('Phản đòn!', C.mung, 48), word('?', C.mung, 52), word('?', C.pink, 42)];

const SWITCH_LIFE = 24;
const PULL_LIFE = 52;

class StatusFx implements FxLayer {
  private pool = new Pools(110);
  // Slippers crossing between two places.
  private swapAge = 999;
  private ends: [number, number, number, number] = [0, 0, 0, 0];
  // The red thread that pulls somebody back into the arena.
  private pullAge = 999;
  private pulled = 0;
  private litAge = 999; // since the power came back

  add(ev: readonly Ev[], s: State): void {
    for (const e of ev) this.one(e, s);
  }

  private one(e: Ev, s: State): void {
    const { pool } = this;
    switch (e.t) {
      case 'freeze':
        pool.flash(star, e.x, e.y - 50, 2.5, 0.03, 1, 12);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          pool.toss(flake, e.x + Math.cos(a) * 34, e.y - 52 + Math.sin(a) * 40, Math.cos(a) * rnd(2, 5), Math.sin(a) * rnd(2, 5), 0.05, rnd(0.7, 1.3), rnd(26, 46), rnd(-0.08, 0.08));
        }
        break;
      case 'thaw':
        for (let i = 0; i < 16; i++) {
          const a = rnd(-Math.PI, 0);
          pool.toss(i % 4 === 3 ? tear : shards[i % 2]!, e.x + rnd(-38, 38), e.y - rnd(10, 100), Math.cos(a) * rnd(2, 8), Math.sin(a) * rnd(3, 9), 0.42, rnd(0.8, 1.5), rnd(30, 48), rnd(-0.3, 0.3));
        }
        for (let i = 0; i < 4; i++) pool.toss(puff, e.x + (i - 1.5) * 24, e.y - 14, (i - 1.5) * 1.6, -rnd(0.4, 1.4), 0, rnd(1, 1.5), rnd(18, 28), 0.03);
        break;
      case 'counter': {
        const f = s.fighters[e.who];
        const y = e.y - 50 * (f ? scaleOf(f) : 1);
        pool.flash(clash, e.x, y, 2.1, 0.02, 1, 14);
        pool.say(BLOCKED, e.x, y - 118, 1, 48, -0.45, -0.06);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + rnd(-0.2, 0.2);
          pool.toss(SPARKS[i % 3]!, e.x + Math.cos(a) * 26, y + Math.sin(a) * 26, Math.cos(a) * rnd(6, 11), Math.sin(a) * rnd(6, 11), 0, rnd(0.8, 1.3), rnd(14, 24));
        }
        break;
      }
      case 'heal': {
        const f = s.fighters[e.who];
        const heals = !!f && !!moveOf(f).gain?.heal; // the other moves that give something use the same event
        for (let i = 0; i < 9; i++) {
          const art = heals ? (i % 3 === 2 ? heart : plus) : SPARKS[i % 3]!;
          pool.toss(art, e.x + (i - 4) * 12 + rnd(-6, 6), e.y - rnd(8, 74), rnd(-0.5, 0.5), -rnd(1.6, 3.4), -0.02, rnd(0.75, 1.2), rnd(32, 54), 0, rnd(-0.2, 0.2));
        }
        break;
      }
      case 'morph': {
        const y = e.y - 46;
        pool.flash(smokeBall, e.x, y, 1.45, 0.012, 1, 26);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          pool.toss(steamPuff[i % 2]!, e.x + Math.cos(a) * 40, y + Math.sin(a) * 36, Math.cos(a) * rnd(2, 5), Math.sin(a) * rnd(1.6, 4), -0.03, rnd(0.6, 1), rnd(26, 42), rnd(-0.06, 0.06));
        }
        for (let i = 0; i < 6; i++) pool.toss(SPARKS[i % 3]!, e.x, y, rnd(-7, 7), rnd(-9, -1), 0.2, rnd(1, 1.5), rnd(32, 50));
        for (let i = 0; i < 5; i++) {
          const side = i - 2;
          pool.toss(i % 2 ? WHO : WHAT, e.x + side * 26, y - 30, side * 1.8, -rnd(3.4, 5.6), 0.07, rnd(0.8, 1.1), rnd(44, 58), side * 0.012, side * 0.14);
        }
        break;
      }
      case 'switch': {
        // They have changed places already, so the nearest opponent is still the other one.
        const other = s.fighters[nearestFoe(s, e.who)];
        if (!other) break;
        this.swapAge = 0;
        this.ends = [e.x, e.y - 40, other.x, other.y - 40];
        for (const [x, y] of [[e.x, e.y], [other.x, other.y]] as const) for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          pool.toss(puff, x + Math.cos(a) * 20, y - 40 + Math.sin(a) * 26, Math.cos(a) * rnd(2, 4), Math.sin(a) * rnd(1.4, 3.4), 0, rnd(1, 1.7), rnd(18, 30), 0.03);
        }
        break;
      }
      case 'charm':
        this.pullAge = 0;
        this.pulled = e.who;
        break;
      case 'arrive':
        pool.clear();
        this.swapAge = this.pullAge = 999;
        break;
    }
  }

  update(dt: number, s: State): void {
    this.pool.update(dt);
    this.swapAge += dt;
    const was = this.pullAge;
    this.pullAge += dt;
    if (this.pullAge < PULL_LIFE && Math.floor(was / 3) !== Math.floor(this.pullAge / 3)) {
      const f = s.fighters[this.pulled];
      if (f) this.pool.toss(this.pullAge % 2 < 1 ? heart : SPARKS[0]!, f.x + rnd(-34, 34), f.y - rnd(10, 90), rnd(-1, 1), -rnd(1, 3), 0.03, rnd(0.7, 1.1), rnd(22, 36), 0.02, rnd(-0.3, 0.3));
    }
    this.litAge = s.darkT > 0 ? 0 : this.litAge + dt;
  }

  clear(): void {
    this.pool.clear();
    this.swapAge = this.pullAge = this.litAge = 999;
  }

  under(): void {}

  over(g: G, s: State, t: number): void {
    // Here and not in `screen`, so that blows, words and banners stay bright.
    drawNight(g, s, t);
    if (this.pullAge < PULL_LIFE) this.drawPull(g, s, t);
    this.pool.draw(g);
    if (this.swapAge < SWITCH_LIFE) this.drawSwitch(g);
    drawEmotes(g, s, t);
  }

  private drawSwitch(g: G): void {
    const [ax, ay, bx, by] = this.ends;
    const u = smooth(clamp01(this.swapAge / (SWITCH_LIFE - 4)));
    const k = 1.5 * Math.min(1, (SWITCH_LIFE - this.swapAge) / 5);
    for (const side of [1, -1]) {
      // One hops over, the other one shuffles straight across.
      const [x0, y0, x1, y1] = side > 0 ? [ax, ay, bx, by] : [bx, by, ax, ay];
      const lift = side > 0 ? Math.min(130, 50 + Math.abs(bx - ax) * 0.25) : -14;
      const at = (v: number): [number, number] => [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v - Math.sin(v * Math.PI) * lift];
      g.beginPath();
      const from = Math.max(0, u - 0.3);
      for (let i = 0; i <= 8; i++) g.lineTo(...at(from + (u - from) * (i / 8)));
      strand(g, side > 0 ? C.mung : C.sky, 7);
      put(g, slipper(), ...at(u), u * 9 * side, k);
    }
  }

  private drawPull(g: G, s: State, t: number): void {
    const f = s.fighters[this.pulled];
    if (!f || !isUp(f)) return;
    const k = scaleOf(f);
    const left = PULL_LIFE - this.pullAge;
    const y = f.y - 40 * k;
    // Comes from far above; in the end it is reeled in upwards.
    const end = y - 34 * k - (left < 14 ? (1 - left / 14) * 900 : 0);
    g.beginPath();
    g.moveTo(f.x + 60, y - 1100);
    for (let i = 1; i <= 10; i++) {
      const v = i / 10;
      g.lineTo(f.x + 60 * (1 - v) + Math.sin(v * 9 + t * 14) * 9 * (1 - v), y - 1100 + (end - y + 1100) * v);
    }
    if (left >= 14) {
      g.moveTo(f.x + 33 * k, y);
      g.ellipse(f.x, y, 33 * k, 12 * k, 0, 0, TAU);
    }
    strand(g, C.red, 5);
    if (left >= 14) put(g, amulet(), f.x, end - 6, Math.sin(t * 12) * 0.2, 1.05 * k);
  }

  screen(g: G, w: number, h: number, s: State, t: number): void {
    const u = Math.min(h / 720, w / 900);
    if (s.darkT < 84 && this.litAge < 46) this.drawBulb(g, w, h, u, s, t);
    if (s.mapK < 1 && !slides(s)) drawTicket(g, w, h, u, s, t);
  }

  /** Somebody screws in a new bulb: it comes down, stutters, and stays on. */
  private drawBulb(g: G, w: number, h: number, u: number, s: State, t: number): void {
    const down = s.darkT > 0 ? popIn((84 - s.darkT) * 0.5) * clamp01((84 - s.darkT) / 6) : 1 - smooth(clamp01((this.litAge - 26) / 20));
    const x = w / 2;
    const y = -90 * u + down * (h * 0.2 + 90 * u);
    const sway = calm.matches ? 0 : Math.sin(t * 5) * 0.09;
    const lit = gloom(s.darkT) < 0.4;
    line(g, C.cream, 15 * u, (p) => {
      p.moveTo(x, -20);
      p.lineTo(x, y - 60 * u);
    });
    line(g, C.ink, 7 * u, (p) => {
      p.moveTo(x, -20);
      p.lineTo(x, y - 60 * u);
    });
    put(g, bulbs[lit ? 1 : 0](), x, y, sway, u * 1.05);
  }
}

export const createStatusFx = (): FxLayer => new StatusFx();
