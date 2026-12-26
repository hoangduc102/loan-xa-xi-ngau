// What the fighters stand on in the ice cream cave: two thick bars of ice cream under a crust of
// ice, a cone that rides up and down in the gap, wafers, ice pops and flan. Everything is modelled
// around the middle of its walking surface and follows its slot of `moves`.

import * as THREE from 'three';
import { MAPS } from '../../../game/maps.ts';
import { C } from '../../contracts.ts';
import { mix, rng } from '../../stage/kit.ts';
import {
  Clay, ball, bow, boxRim, cord, crest, curveRim, face, puffy, quad, relief, sauce, spot, stack, trace,
  type P2, type Relief, type Rim, type V3,
} from '../platforms-geo.ts';
import type { Slow } from '../slices.ts';

export const PLATS = MAPS[6]!.ground!;

const xs = (half: number, step: number): number[] => Array.from({ length: Math.floor((half * 2) / step) + 1 }, (_, i) => -half + i * step);

/** Low edge of a glaze: a gentle wave with drips [x, length, half width]. */
const pour = (level: number, drips: readonly V3[]) => (p: Rim): number => {
  let y = level + Math.sin(p.x * 0.07 + p.z * 0.09) * 1.8;
  if (p.nz > 0.3) {
    for (const [x, len, w] of drips) {
      const d = Math.min(1, Math.abs(p.x - x) / w);
      y += len * (1 - d) ** 1.4; // icicles: broad at the root, sharp at the tip
    }
  }
  return y;
};

function icicle(c: Clay, x: number, y: number, z: number, len: number, w: number): void {
  c.add('trim', cord([[x, y + 5, z], [x, y - len * 0.4, z], [x, y - len, z]], (u) => w * (1 - u) ** 0.8, '#CDEDFB', { n: 5, sides: 6 }));
}

/** Rounded rectangle from its lower left corner, for `puffy`. */
const tile = (x: number, y: number, w: number, h: number, r: number) => (s: THREE.Shape): void => {
  s.moveTo(x + r, y);
  for (const [cx, cy, a] of [[x + w - r, y + r, -0.5], [x + w - r, y + h - r, 0], [x + r, y + h - r, 0.5], [x + r, y + r, 1]] as const) s.absarc(cx, cy, r, a * Math.PI, (a + 0.5) * Math.PI);
};

const oval = (rx: number, z0: number, z1: number, square: number, n: number): Rim[] => curveRim(Array.from({ length: 16 }, (_, k): P2 => {
  const a = (k / 16) * Math.PI * 2;
  const q = (v: number) => Math.sign(v) * Math.abs(v) ** square;
  return [q(Math.cos(a)) * rx, (z0 + z1) / 2 + q(Math.sin(a)) * ((z1 - z0) / 2)];
}), n);

// ---- 0, 1: ice cream bars, 530 wide and 128 thick ----

interface Flavour { tones: readonly string[]; chip: string; chipLight: string; seed: number }
const DURIAN: Flavour = { tones: ['#EDB94A', '#F9CF62', '#FFE08A', '#FFE9A6', '#FFF2C4'], chip: '#FFF8DC', chipLight: '#F2B73E', seed: 5 };
const TARO: Flavour = { tones: ['#9775CF', '#AC8ADF', '#C0A2EC', '#CFB6F4', '#E1D0FA'], chip: '#8662C0', chipLight: '#F0E6FF', seed: 17 };

function* bar(c: Clay, f: Flavour): Slow<Relief> {
  const HW = 265;
  const [BACK, FRONT] = [-96, 46];
  const r = rng(f.seed);
  // Wafer underneath.
  const base = stack(boxRim(HW, BACK, FRONT, 16, xs(HW, 40), 3, 3), [
    { y: -128, out: -8 }, { y: -128, out: 0 }, { y: -121, out: 5 }, { y: -114, out: 3 }, { y: -107, out: 5 }, { y: -100, out: 2 }, { y: -98, out: -6 },
  ], (i) => (i < 2 ? '#C98947' : i % 2 ? '#E9B36C' : '#F6CD8E'), true, false);
  const under = relief(base);
  c.add('body', base);
  for (let x = -HW + 22; x < HW - 10; x += 26) c.add('flat', trace(under, [[x, -103], [x, -112], [x, -125]], 1.5, '#C98947', 0.2, 3));
  yield;
  // The ice cream itself: scooped, so it bulges unevenly.
  const lump = (p: Rim, k: number) => 3.4 * Math.sin(p.x * 0.03 + k * 1.7 + f.seed) + 1.8 * Math.sin(p.x * 0.083 + k * 2.6) + Math.sin(p.z * 0.07);
  const body = stack(boxRim(HW, BACK, FRONT, 26, xs(HW, 15), 4, 4), [
    { y: -101, out: -4 }, { y: -92, out: (p) => 1 + lump(p, 0) * 0.5 }, { y: (p) => -72 + lump(p, 1), out: (p) => 2 + lump(p, 2) * 0.6 }, { y: (p) => -50 + lump(p, 3), out: (p) => 1 + lump(p, 4) * 0.6 },
    { y: -26, out: 0 }, { y: -8, out: -4 },
  ], (i, _j, vi) => f.tones[Math.max(0, Math.min(4, i < 0 ? 0 : vi))]!);
  yield;
  const on = relief(body);
  c.add('body', body);
  yield;
  // Hard crust of ice, running down in icicles.
  const drips: V3[] = [];
  for (let x = -HW + 24; x < HW - 20; x += r(26, 46)) drips.push([x, r(8, 30), r(9, 14)]);
  c.add('body', sauce(boxRim(HW, BACK, FRONT, 26, xs(HW, 6), 4, 4), pour(12, drips), 7.5, (i, _j, vi) => (i >= 5 ? '#E2F6FF' : vi >= 4 ? '#FFFFFF' : vi >= 3 ? '#C9ECFC' : '#A6DDF7')));
  yield;
  // Gloss: long streaks on the lid, short ones on the lip.
  for (const [x, z, w, d] of [[-190, 26, 52, 3.4], [-122, 26, 9, 3.4], [-40, -34, 84, 4.4], [66, -34, 10, 4.4], [120, 22, 66, 3.6], [206, 22, 9, 3.4], [-170, -66, 60, 4], [150, -72, 74, 4]] as const) c.add('flat', ball(12, 2), '#FFFFFF', [x, 0.3, z], [0, 0, 0], [w, 0.3, d]);
  // Cracks in the ice.
  for (const [x, z, s] of [[-86, 8, 1], [206, -20, -1]] as const) for (const pts of [[[0, 0], [16, 7], [22, 18], [40, 22]], [[16, 7], [30, 0], [44, 3]], [[0, 0], [-14, -8], [-30, -6]]] as const) c.add('flat', cord(pts.map(([dx, dz]): V3 => [x + dx * s, 0.4, z + dz]), 0.9, '#A5DBF5', { n: pts.length - 1, sides: 3 }));
  for (const [x, , w] of drips) if (w > 11) c.add('flat', ball(7, 4), '#FFFFFF', [x - 3, -10, FRONT + 6], [0, 0, 0], [2, 4.6, 1.6]);
  yield;
  // Bits of fruit.
  for (let k = 0; k < 20; k++) {
    const x = r(-HW + 20, HW - 20);
    const y = r(-92, -46);
    if (Math.abs(x) < 78 || (x > 110 && x < 215 && f === TARO)) continue;
    c.add(k % 3 ? 'flat' : 'soft', ball(7, 4), k % 2 ? f.chip : f.chipLight, [x, y, (on(x, y) ?? FRONT) - 0.4], [0, 0, r(-0.8, 0.8)], [r(4, 7), r(2.6, 4), 2]);
  }
  yield;
  for (let x = -HW + 34; x < HW; x += r(60, 110)) icicle(c, x, -128, r(10, 34), r(14, 30), r(4, 6.4));
  return on;
}

/** The durian bar is freezing: chattering teeth and a scarf that is far too short. */
function* durian(c: Clay): Slow<void> {
  const on = yield* bar(c, DURIAN);
  yield;
  const z = crest(on, 0, -68, 22);
  for (const d of [-1, 1]) {
    c.add('flat', spot(on, d * 50, -78, 11, 7), '#FF9A86');
    // Eyes squeezed shut.
    c.add('flat', trace(on, [[d * 40, -54], [d * 26, -62], [d * 40, -70]], 2.6, C.ink, 1));
  }
  c.add('trim', puffy(tile(-15, -7, 30, 14, 6), 5, 1.6, 4), '#FFFFFF', [0, -80, z - 1]);
  const teeth: P2[] = Array.from({ length: 9 }, (_, k): P2 => [-12 + k * 3, k % 2 ? 1.8 : -1.8]);
  c.add('flat', cord(teeth.map(([x, y]): V3 => [x, -80 + y, z + 4.4]), 0.9, C.ink, { n: 16, sides: 3 }));
  c.add('trim', cord([[16, -62, z + 1], [19, -70, z + 2], [18, -78, z + 1]], (u) => 3.6 * Math.sin(Math.PI * (0.05 + u * 0.93) ** 1.7), '#BDE8FA', { n: 5, sides: 6 }));
  scarf(c, -168, '#F2607A', '#FFF3DE');
}

/** Knitted scarf around the bar, one end hanging down in front. */
function scarf(c: Clay, x: number, color: string, stripe: string): void {
  const front = 55;
  const path: V3[] = [[x, -40, -104], [x, -4, -103], [x, 1.6, -92], [x, 1.8, -30], [x, 1.8, 30], [x, 0.4, 46], [x, -9, front + 1], [x, -40, front + 2], [x, -90, front + 1], [x, -122, front]];
  const strap = (pts: readonly V3[], w: number, tone: string, bin: 'body' | 'flat', n: number) => c.add(bin, cord(pts, () => w, tone, { flat: 2.6 / w, sides: 6, n, side: [1, 0, 0] }));
  strap(path, 21, color, 'body', 22);
  for (const y of [-26, -52, -78, -104]) c.add('flat', cord([[x - 19, y, front + 4.6], [x, y - 2, front + 5.4], [x + 19, y, front + 4.6]], 4, stripe, { n: 4, sides: 4, flat: 0.5 }));
  for (const z of [-72, -30, 12]) c.add('flat', cord([[x - 19, 3.4, z], [x + 19, 3.4, z]], 3.6, stripe, { n: 1, sides: 4, flat: 0.4, face: [0, 1, 0] }));
  // The loose end, blown aside.
  strap([[x + 6, -30, front + 7], [x + 26, -62, front + 10], [x + 30, -100, front + 10], [x + 42, -134, front + 8]], 15, mix(color, '#FFFFFF', 0.16), 'body', 9);
  for (let k = 0; k < 4; k++) c.add('trim', cord([[x + 32 + k * 7, -132, front + 8], [x + 35 + k * 7.6, -148, front + 8]], 2.4, stripe, { n: 1, sides: 5 }));
  c.add('trim', ball(10, 7), color, [x + 6, -28, front + 7], [0, 0, 0], [15, 12, 8]);
}

/** The taro bar sleeps through it all, with a shrimp it froze long ago. */
function* taro(c: Clay): Slow<void> {
  const on = yield* bar(c, TARO);
  yield;
  face(c, on, 0, -58, 28, 'zz', C.ink, '#FF9DCB');
  const z = crest(on, 14, -66, 8);
  c.add('trim', cord([[9, -64, z], [11, -78, z + 2], [11, -96, z + 1]], (u) => 5 * (1 - u) ** 0.7, '#CDEDFB', { n: 5, sides: 7 }));
  // Window of clear ice.
  const wx = 162;
  const wz = crest(on, wx, -68, 34) - 1;
  c.at([wx, -68, wz], [0, 0, -0.06], 1, () => {
    c.add('trim', puffy(tile(-44, -27, 88, 54, 14), 7, 2.6, 4), '#CFEFFC');
    c.add('flat', puffy(tile(-37, -20, 74, 40, 10), 2, 0.8, 4), '#E6F8FF', [0, 0, 6]);
    const back: V3[] = [[-20, -8, 9], [-16, 7, 10], [0, 12, 10], [15, 4, 10], [14, -9, 9]];
    c.add('trim', cord(back, (u) => 3 + 5.4 * Math.sin(Math.PI * (0.2 + u * 0.72)), '#FF9A73', { n: 9, sides: 7 }));
    for (const [x, y, a] of [[-8, 11, 0.4], [3, 11, 0], [12, 5, -0.8]] as const) c.add('flat', cord([[x - 5 * Math.sin(a), y + 5, 14], [x + 5 * Math.sin(a), y - 5, 15]], 1.1, '#E8643F', { n: 1, sides: 3 }));
    for (const d of [-1, 1]) c.add('trim', ball(7, 4), '#FF9A73', [15 + d * 5, -13, 9], [0, 0, d * 0.7], [3.4, 6, 2.6]);
    c.add('flat', ball(6, 5), C.ink, [-19, -2, 15], [0, 0, 0], [2, 2.4, 1.4]);
    for (const k of [0, 1]) c.add('flat', cord([[-21, -8, 11], [-28 - k * 3, 4 - k * 8, 11], [-24 - k * 5, 15 - k * 8, 10]], 0.9, '#E8643F', { n: 5, sides: 3 }));
    for (const [x, y, l] of [[-30, 14, 8], [29, -12, 9], [33, -3, 4]] as const) c.add('flat', cord([[x - l * 0.6, y - l, 10], [x + l * 0.6, y + l, 10]], 1.5, '#FFFFFF', { n: 1, sides: 3 }));
  });
  paws(c, on);
}

/** Paw prints of whoever crossed the taro bar while it was soft. */
function paws(c: Clay, on: Relief): void {
  for (const [x, y] of [[-214, -84], [-186, -66], [-158, -84], [-130, -64]] as const) {
    c.add('flat', spot(on, x, y, 6.4, 5, 0, 0.6), '#8662C0');
    for (const d of [-1, 0, 1]) c.add('flat', spot(on, x + d * 5.4, y + 7.6 - Math.abs(d) * 1.6, 2.2, 2.4, 0, 0.6), '#8662C0');
  }
}

// ---- 2: ice cream cone, 184 wide, going up and down ----

function cone(c: Clay): void {
  const ring = oval(92, -68, 44, 0.86, 44);
  const cup = stack(ring, [
    { y: -176, k: 0.1 }, { y: -174, k: 0.2 }, { y: -140, k: 0.4 }, { y: -100, k: 0.62 }, { y: -58, k: 0.84 }, { y: -50, k: 0.87 }, { y: -48, k: 0.93 }, { y: -30, k: 0.95 }, { y: -22, k: 0.92 },
  ], (i) => (i < 5 ? (i % 2 ? '#EDB468' : '#F2BE77') : '#FFD699'), true, false);
  const on = relief(cup);
  c.add('body', cup);
  // Waffle lines wind around the cone both ways.
  for (const d of [-1, 1]) {
    for (let k = -3; k <= 3; k++) {
      const pts: P2[] = [];
      for (let q = 0; q <= 8; q++) {
        const y = -53 - q * 14.6;
        const w = 78 * (1 - (q / 8) * 0.83);
        const a = k * 0.42 + d * (q - 4) * 0.1;
        if (Math.abs(a) < 1.35) pts.push([Math.sin(a) * w, y]);
      }
      if (pts.length > 2) c.add('flat', trace(on, pts, 1.3, '#C9843F', 0.1, 3));
    }
  }
  face(c, on, 0, -76, 17, 'joy', C.ink, '#FF8FA6');
  // Strawberry ice cream, licked flat, melting over the rim.
  const drips: V3[] = [[-72, 15, 11], [-44, 25, 12], [-14, 11, 11], [20, 19, 12], [50, 29, 11], [76, 12, 10]];
  const wavy = (p: Rim) => 27 + 2.4 * Math.sin(p.s * 40);
  c.add('body', stack(ring, [
    { y: (p) => -wavy(p) - drop(p, drips), out: -3 }, { y: (p) => -wavy(p) - drop(p, drips) * 0.8, out: 3 }, { y: -20, out: 5 }, { y: -9, out: 4 }, { y: -2.4, out: 0 }, { y: 0, out: -8 },
  ], (i, _j, vi) => (i >= 4 ? '#FFC9DA' : vi >= 3 ? '#FFB1CA' : vi >= 2 ? '#FF9DBB' : '#F97FA8'), false, true));
  const r = rng(8);
  const tones = ['#FFDD6B', '#7FD0F0', '#8FD06A', '#C9A6F0', '#FFFFFF'];
  for (let k = 0; k < 16; k++) {
    const x = -76 + k * 10.2;
    c.add(k % 2 ? 'soft' : 'flat', cord([[-4, 0, 0], [4, 0, 0]], 2.3, tones[k % 5]!, { n: 1 }), null, [x, 1.2, k % 2 ? r(14, 32) : r(-54, 4)], [0, r(0, 3), 0]);
  }
  for (const [x, w] of [[-52, 16], [-26, 4]] as const) c.add('flat', ball(10, 4), '#FFE6EE', [x, -11, 47 - Math.abs(x) * 0.12], [0, 0, 0], [w, 2.6, 2]);
}

const drop = (p: Rim, drips: readonly V3[]): number => {
  let y = 0;
  if (p.nz > 0.1) for (const [x, len, w] of drips) {
    const d = Math.min(1, Math.abs(p.x - x) / w);
    y += len * (1 - d * d * (3 - 2 * d));
  }
  return y;
};

// ---- 3, 4: cream wafers, 180 wide ----

function wafer(c: Clay, cream: string, creamDark: string, guest: boolean): void {
  const sheet = (y0: number, y1: number, tone: string, dark: string, hw: number) => {
    const g = stack(boxRim(hw, -58, 40, 8, xs(hw, 45), 2, 2), [{ y: y0, out: -4 }, { y: y0 + 1.4, out: 0 }, { y: y1 - 1.6, out: 0 }, { y: y1, out: -3 }], (i) => (i < 1 ? dark : i > 2 ? '#FFE2AC' : tone));
    c.add('body', g);
    return relief(g);
  };
  const low = sheet(-37, -25, '#E8B26A', '#C98947', 87);
  // Cream oozing out between the sheets.
  c.add('trim', stack(boxRim(84, -56, 38, 14, xs(84, 9), 3, 3), [
    { y: -26, out: -6 }, { y: (p) => -24 - 2 * Math.sin(p.x * 0.4), out: 1 }, { y: -19, out: (p) => 5 + 2 * Math.sin(p.x * 0.31 + 1) }, { y: -14, out: (p) => 3 + 1.6 * Math.sin(p.x * 0.31 + 1) }, { y: -11, out: -6 },
  ], (i) => (i < 2 ? creamDark : cream), false, false));
  const top = sheet(-13, 0, '#F3C482', '#D79A55', 90);
  for (let x = -75; x <= 75; x += 15) {
    c.add('flat', cord([[x, 0.2, -52], [x, 0.2, 34]], 0.9, '#DDA25A', { n: 1, sides: 3 }));
    c.add('flat', trace(top, [[x, -2.4], [x, -11]], 1, '#C98947', 0.1, 3));
    c.add('flat', trace(low, [[x, -27.4], [x, -35]], 1, '#B87A3C', 0.1, 3));
  }
  for (const z of [-40, -24, -8, 8, 24]) c.add('flat', cord([[-86, 0.2, z], [86, 0.2, z]], 0.9, '#DDA25A', { n: 1, sides: 3 }));
  for (const [x, len, w] of [[-66, 20, 5], [-40, 12, 4], [8, 24, 5.4], [36, 13, 4], [70, 18, 5]] as const) icicle(c, x, -37, 24, len, w);
  c.at([guest ? 48 : -50, -21, 43], [0, 0, 0], 1.1, () => {
    if (guest) {
      // A chick with a slice of wafer on its head, stuck in the cream.
      c.add('trim', ball(12, 8), '#6F7FC0', [0, 0, 0], [0, 0, 0], [13, 12, 9]);
      c.add('trim', ball(12, 7), '#FFFFFF', [0, -2, 4], [0, 0, 0], [9.6, 8.6, 6.6]);
      c.add('trim', new THREE.ConeGeometry(3, 6, 6).rotateX(Math.PI / 2), C.orange, [0, -2, 12]);
      for (const d of [-1, 1]) {
        c.add('flat', ball(7, 5), C.ink, [d * 4.6, 1.6, 9.6], [0, 0, 0], [1.6, 2, 1]);
        c.add('flat', ball(7, 4), '#FF9DBB', [d * 7, -3, 8.6], [0, 0, 0], [2.2, 1.4, 1]);
      }
    } else {
      // Bow of sugar string, as on a gift.
      bow(c, [0, 1, 1], [0, 0, 0.05], 0.8, '#BFE9FA', '#8CCBE8', 22);
    }
  });
}

// ---- 5: frozen banana with coconut and peanuts, 120 wide ----

function banana(c: Clay): void {
  c.add('trim', cord([[0, -30, -4], [1, -62, -4], [0, -88, -4]], 6.4, '#F6D7A0', { n: 3, sides: 6, flat: 0.6 }));
  const ring = oval(60, -52, 38, 0.7, 40);
  const body = stack(ring, [
    { y: -40, out: -22 }, { y: -40, out: -10 }, { y: -33, out: -1 }, { y: -20, out: 2.4 }, { y: -8, out: 1.4 }, { y: -2, out: -2 }, { y: 0, out: -9 },
  ], (i) => ['#EACB7E', '#F3D88E', '#FBE5A4', '#FFF0BE', '#FFF8DA', '#FFFBEA'][Math.max(0, Math.min(5, i))]!);
  const on = relief(body);
  c.add('body', body);
  const r = rng(3);
  for (let k = 0; k < 12; k++) c.add(k % 2 ? 'soft' : 'flat', ball(6, 4), k % 3 ? '#C98A4C' : '#E3AE68', [-46 + k * 8.2, 0.7, k % 2 ? r(12, 28) : r(-42, 4)], [0, r(0, 3), 0], [4.4, 2.4, 3]);
  for (const [x, y] of [[-46, -26], [-38, -14], [40, -28], [47, -15], [30, -12]] as const) c.add('trim', ball(6, 4), '#D79A55', [x, y, (on(x, y) ?? 30) - 0.5], [0, 0, x], [4.6, 3, 2.4]);
  for (let k = 0; k < 9; k++) {
    const [x, z, a] = [r(-44, 44), r(-38, 24), r(0, 3)];
    c.add('flat', cord([[x - Math.cos(a) * 6, 0.8, z - Math.sin(a) * 6], [x + 1, 1.4, z], [x + Math.cos(a) * 6, 0.8, z + Math.sin(a) * 6]], 1.2, '#FFFFFF', { n: 2, sides: 3 }));
  }
  face(c, on, 0, -19, 11, 'hi', C.ink, '#FF9A86');
  icicle(c, -30, -39, 14, 16, 4.4);
  icicle(c, 33, -39, 12, 12, 4);
}

// ---- 6: slice of watermelon on a stick, 120 wide ----

function melon(c: Clay): void {
  c.add('trim', cord([[0, -66, -6], [0, -92, -6], [0, -108, -6]], 6.4, '#F6D7A0', { n: 3, sides: 6, flat: 0.6 }));
  const ring = oval(60, -50, 36, 0.62, 40);
  const body = stack(ring, [
    { y: -80, k: 0.16 }, { y: -78, k: 0.3 }, { y: -62, k: 0.56 }, { y: -42, k: 0.8 }, { y: -26, k: 0.92 }, { y: -21, k: 0.95 }, { y: -14, k: 0.98 }, { y: -12, out: 0.4 }, { y: -3, out: 0.6 }, { y: 0, out: -4 },
  ], (i) => (i < 2 ? '#F2607A' : i < 4 ? '#FF7389' : i < 5 ? '#FF9AA6' : i < 6 ? '#FFF3E4' : i < 7 ? '#D4F2B0' : i < 9 ? '#5DB866' : '#7FCF77'));
  const on = relief(body);
  c.add('body', body);
  for (const x of [-44, -22, 0, 22, 44]) {
    c.add('flat', cord([[x - 3, 0.3, -42], [x + 4, 0.3, -20], [x - 3, 0.3, 4], [x + 2, 0.3, 27]], 2.4, '#3F9A56', { n: 6, sides: 4, flat: 0.4, face: [0, 1, 0] }));
    c.add('flat', trace(on, [[x + 1, -2], [x - 1, -11]], 2, '#3F9A56', 0, 3));
  }
  for (const [x, y] of [[-34, -34], [33, -33], [-17, -62], [18, -61], [-40, -46], [2, -71]] as const) if (on(x, y) !== null) c.add('flat', spot(on, x, y, 2, 3.4, x * 0.01, 0.8), C.ink);
  face(c, on, 0, -40, 12, 'joy', C.ink, '#FFC2C2');
  icicle(c, -40, -36, 20, 14, 4);
}

// ---- 7, 8: flan on a lump of ice, 180 wide ----

function flan(c: Clay, awake: boolean): void {
  const rock = stack(oval(84, -62, 40, 0.8, 26), [
    { y: -112, k: 0.12 }, { y: -104, k: 0.36 }, { y: (p) => -88 + 5 * Math.sin(p.s * 38), k: 0.66 }, { y: (p) => -72 + 4 * Math.sin(p.s * 44), k: 0.92 }, { y: -60, k: 1 }, { y: -57, k: 0.96 },
  ], (i, j) => (i < 2 ? '#8FCBEA' : i < 3 ? (j % 3 ? '#A9DBF3' : '#BFE7F8') : '#D6F1FC'));
  c.add('body', rock);
  c.add('trim', stack(oval(92, -68, 46, 0.86, 34), [{ y: -58, out: -12 }, { y: -57, out: -2 }, { y: -53, out: 1.6 }, { y: -50, out: 0 }, { y: -50, out: -10 }], (i) => (i < 2 ? '#C9B6EA' : '#F2EAFF')));
  const ring = oval(90, -66, 44, 0.86, 44);
  const body = stack(ring, [
    { y: -51, out: -6 }, { y: -47, out: -1 }, { y: -32, out: -1 }, { y: -14, out: -1.6 }, { y: -4, out: -3 },
  ], (i) => ['#F2B94A', '#FACB62', '#FFDA7E', '#FFE59C'][Math.max(0, Math.min(3, i))]!);
  const on = relief(body);
  c.add('body', body);
  // Caramel.
  const drips: V3[] = awake ? [[-62, 20, 11], [-30, 9, 11], [40, 12, 11], [68, 23, 10]] : [[-68, 12, 10], [-40, 21, 11], [34, 24, 11], [64, 10, 10]];
  c.add('body', stack(ring, [
    { y: (p) => -13 - drop(p, drips), out: -1 }, { y: (p) => -12 - drop(p, drips) * 0.8, out: 3 }, { y: -8, out: 3.6 }, { y: -2.2, out: 0.6 }, { y: 0, out: -7 },
  ], (i, _j, vi) => (i >= 3 ? '#D07B3C' : vi >= 2 ? '#E39A55' : vi >= 1 ? '#C46A30' : '#A9552A'), false, true));
  for (const [x, z, w] of [[-34, 20, 34], [14, 20, 6], [30, -36, 30]] as const) c.add('flat', ball(12, 2), '#FFDDAE', [x, 0.3, z], [0, 0, 0], [w, 0.3, 3]);
  for (const [x, y] of [[-24, -42], [30, -44], [58, -38], [-56, -44], [74, -42]] as const) c.add('flat', spot(on, x, y, 2.2, 1.8, 0, 0.5), '#EBA93A');
  face(c, on, 0, -26, 15, awake ? 'hi' : 'zz', C.ink, '#FF8F78');
  icicle(c, -44, -78, 22, 24, 5);
  icicle(c, 40, -80, 20, 18, 4.6);
  // A dab of cream with a cherry at the foot, out of everybody's way.
  c.at([awake ? 78 : -78, -46, 40], [0, 0, 0], 1, () => {
    for (const [x, y, q] of [[-8, 0, 9], [8, 0, 9], [0, 7, 9]] as const) c.add('trim', ball(8, 6), '#FFFFFF', [x, y, 0], [0, 0, 0], q);
    c.add('trim', ball(9, 6), C.red, [0, 17, 2], [0, 0, 0], 6.4);
    c.add('flat', ball(6, 4), '#FFC1CC', [-2, 19.4, 7], [0, 0, 0.5], [2, 1.2, 1]);
    c.add('flat', cord([...quad([0, 22], [2, 30], [8, 33])].map(([x, y]): V3 => [x, y, 2]), 1.1, '#6B8F4E', { n: 4, sides: 4 }));
  });
}

/** All platforms in one model; `moves[i]` is how far platform i is from its place in PLATS. */
export function* buildPlats(): Slow<THREE.Group> {
  const c = new Clay();
  const draw = [
    () => cone(c), () => wafer(c, '#FFB7CC', '#F58FB0', true), () => wafer(c, '#BFE59A', '#93C96E', false),
    () => banana(c), () => melon(c), () => flan(c, true), () => flan(c, false),
  ];
  for (const [i, p] of PLATS.entries()) {
    c.slot = i;
    const place: V3 = [(p.x0 + p.x1) / 2, -p.y, 0];
    if (i < 2) yield* c.slowly(place, (i ? taro : durian)(c));
    else c.at(place, [0, 0, 0], 1, draw[i - 2]!);
    yield;
  }
  return yield* c.build();
}

