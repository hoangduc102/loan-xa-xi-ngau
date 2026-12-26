// What the fighters stand on in the rice terraces: five steps of a sleeping hill, two stacks of
// straw, the roof of a watch hut and a paper stingray in the wind. Everything is modelled around
// the middle of its walking surface and follows its slot of `moves`.

import * as THREE from 'three';
import { MAPS } from '../../../game/maps.ts';
import { C } from '../../contracts.ts';
import { rng } from '../../stage/kit.ts';
import {
  Clay, ball, bow, boxRim, cord, crest, curveRim, face, leafy, puffy, relief, sauce, skin, spot, stack, trace,
  type P2, type Relief, type Rim, type Row, type V3,
} from '../platforms-geo.ts';
import type { Slow } from '../slices.ts';

export const PLATS = MAPS[5]!.ground!;
/** Moving details that are not platforms. */
export const DROPS = 9;
export const CRAB = 10;
export const DROP_GAP = 60; // the falling streaks repeat after this distance

const BACK = -98;
const FRONTS = [40, 45, 52, 46, 41]; // the middle of the hill bulges towards the viewer
const xs = (half: number, step: number): number[] => Array.from({ length: Math.floor((half * 2) / step) + 1 }, (_, i) => -half + i * step);

/** Length of the grass hanging over an edge: pointed tufts of uneven length. */
const tufts = (seed: number, low: number, long: number, wide: number) => (p: Rim): number => {
  const u = p.x / wide + p.z / wide;
  const n = Math.floor(u);
  const f = u - n;
  const r = Math.sin(n * 12.9898 + seed * 4.1) * 43758.5453;
  return low + (long * (0.35 + 0.65 * (r - Math.floor(r)))) * (1 - Math.abs(f * 2 - 1)) ** 0.8;
};

const EARTH = ['#E2B27A', '#D79F66', '#CB8F58', '#BF824F', '#B3774A'];
const BLADE = new THREE.ConeGeometry(1, 1, 3, 1, true).translate(0, 0.5, 0);

/** A clump of rice: a few blades leaning apart. */
function clump(c: Clay, x: number, z: number, h: number, color: string, tip: string, turn: number): void {
  for (const [k, lean, q] of [[0, -0.34, 0.86], [1, 0.05, 1], [2, 0.4, 0.8]] as const) {
    c.add('flat', BLADE.clone(), k === 1 ? tip : color, [x + (k - 1) * 2.4, 0, z], [0.1 * (k - 1), turn, -lean], [2.3, h * q, 1.6]);
  }
}

interface StepLook { field: string; deep: string; rice: readonly [string, string]; tall: number; seed: number }
const RIPE: readonly [string, string] = ['#F0BE4E', '#FFDD6B'];
const YOUNG: readonly [string, string] = ['#78C75C', '#A2DE6E'];
const LOOKS: readonly StepLook[] = [
  { field: '#F7E2A0', deep: '#EBCB7C', rice: RIPE, tall: 15, seed: 3 },
  { field: '#BDE8F2', deep: '#9AD6E8', rice: YOUNG, tall: 23, seed: 8 },
  { field: '#C6E98C', deep: '#A5D673', rice: ['#86CC62', '#B0E07A'], tall: 13, seed: 14 },
  { field: '#BDE8F2', deep: '#9AD6E8', rice: YOUNG, tall: 23, seed: 21 },
  { field: '#F7E2A0', deep: '#EBCB7C', rice: RIPE, tall: 15, seed: 27 },
];

/** One step of the hill. Returns its front surface for things pressed into it. */
function* step(c: Clay, i: number): Slow<Relief> {
  const p = PLATS[i]!;
  const hw = (p.x1 - p.x0) / 2;
  const front = FRONTS[i]!;
  const { field, deep, rice, tall, seed } = LOOKS[i]!;
  const r = rng(seed);
  const wave = (q: Rim, k: number) => 5 * Math.sin(q.x * 0.021 + k * 2.3 + seed) + 2.4 * Math.sin(q.x * 0.06 + k);

  // The wall: tiers of earth, each one packed a little further out than the one above.
  const tiers = [0, 112, 226, 350, 484, 628].filter((y) => y < p.h - 40);
  const ring = boxRim(hw, BACK, front, 20, xs(hw, 24), 2, 2);
  const rows: Row[] = [{ y: -p.h, out: -3 }];
  const tones: string[] = [];
  for (let t = tiers.length - 1; t >= 0; t--) {
    const top = tiers[t]!;
    const low = tiers[t + 1] ?? p.h;
    const h = low - top;
    const tone = (k: number) => EARTH[Math.min(EARTH.length - 1, k + (t > 2 ? 1 : 0))]!;
    for (const [u, out, color] of [[0.97, 0, 3], [0.66, 2.6, 2], [0.4, 3, 1], [0.1, 0.4, 0]] as const) {
      rows.push({ y: (q) => -(top + h * u) + (u < 0.9 ? wave(q, t + u * 3) : 0), out: (q) => out * (0.35 + 0.65 * Math.max(0, q.nz)) + (q.nz > 0.5 ? 2 * Math.sin(q.x * 0.045 + t * 2 + u * 4) : 0) });
      tones.push(tone(color));
    }
  }
  rows.push({ y: -4, out: -3 });
  const wall = stack(ring, rows, (k) => tones[Math.max(0, Math.min(tones.length - 1, k))]!, false, true);
  yield;
  const on = relief(wall);
  c.add('body', wall);
  yield;
  // Turf hanging over every tier.
  for (const [t, top] of tiers.entries()) {
    if (!t) continue;
    const coarse = t > 2;
    const rim = boxRim(hw, BACK, front, 20, xs(hw, coarse ? 15 : 9.5), 1, 2);
    const low = tufts(seed + t, 7, coarse ? 22 : 17, coarse ? 30 : 19);
    c.add('trim', stack(rim, [
      { y: (q) => -top - low(q), out: 3.4 }, { y: (q) => -top - low(q) * 0.5, out: 6.4 }, { y: -top + 2, out: 6 }, { y: -top + 6, out: 2.6 }, { y: -top + 7, out: -4 },
    ], (k) => (k < 1 ? '#6DB75A' : k < 2 ? '#7EC75F' : '#A5DC76'), false, false));
    yield;
  }

  // Walking surface: a grassy bank in front, the field behind it.
  c.add('body', sauce(boxRim(hw, BACK, front, 20, xs(hw, 7), 2, 3), tufts(seed, 8, 17, 21), 7, (k, _j, vk) => (k >= 5 ? '#B4E07C' : vk >= 4 ? '#CDEE92' : vk >= 2 ? '#8ED267' : '#74BE59')));
  yield;
  const pool = boxRim(hw - 9, BACK + 8, -24, 15, xs(hw, 34), 3, 4);
  c.add('trim', stack(pool, [{ y: -2 }, { y: 0.5 }, { y: 0.7, out: -3 }], field, false, true));
  c.add('flat', stack(boxRim(hw - 13, BACK + 11, BACK + 26, 7, [], 2, 3), [{ y: 0 }, { y: 1 }], deep, false, true)); // shade of the far bank
  const wet = i === 1 || i === 3;
  if (wet) for (const [k, z, w] of [[-0.6, -34, 24], [-0.34, -30, 7], [0.2, -52, 30], [0.62, -33, 18]] as const) c.add('flat', ball(12, 2), '#FFFFFF', [k * hw, 0.9, z], [0, 0, 0], [w, 0.2, 1.6]);
  const gap = wet ? 25 : 21;
  for (let row = 0; row < 3; row++) {
    const z = -84 + row * 20;
    for (let x = -hw + 26 + (row % 2) * gap * 0.5; x < hw - 20; x += gap * 1.15) clump(c, x + r(-3, 3), z + r(-3, 3), tall * r(0.85, 1.15), rice[0], rice[1], r(-0.6, 0.6));
    yield;
  }
  // Worn spots where everybody walks.
  for (let x = -hw + 50; x < hw - 40; x += r(70, 110)) c.add('flat', ball(12, 2), '#E3E79A', [x, 0.2, r(6, 26)], [0, 0, 0], [r(14, 24), 0.25, r(3, 4.6)]);

  // Stones and roots in the earth.
  for (let k = 0; k < 9; k++) {
    const t = k % 4;
    const x = r(-hw + 26, hw - 26);
    const y = -(tiers[t]! + r(52, 92));
    if ((i === 2 && t === 0 && Math.abs(x) < 110) || (i !== 2 && t === 0 && Math.abs(x) < 60)) continue;
    const s = r(7, 13);
    c.add('trim', ball(8, 5), k % 3 ? '#CFC3D8' : '#E4DAE6', [x, y, (on(x, y) ?? front) - s * 0.2], [0, 0, r(-0.4, 0.4)], [s * 1.35, s, s * 0.6]);
    if (k % 2) c.add('trim', ball(7, 4), '#DCD0E2', [x + s * 1.7, y - s * 0.5, (on(x, y) ?? front) - 2], [0, 0, 0], [s * 0.7, s * 0.55, s * 0.4]);
  }
  yield;
  for (let k = 0; k < 10; k++) {
    const x = r(-hw + 20, hw - 20);
    const y = -(tiers[k % 5]! + r(34, 96));
    c.add('flat', spot(on, x, y, r(2, 3.6), r(1.6, 2.6), r(-1, 1), 0.7), k % 2 ? '#A66C44' : '#F1CB97');
  }
  yield;
  // Wild flowers in the turf.
  for (let k = 0; k < 4; k++) flower(c, [r(-hw + 24, hw - 24), -(tiers[1 + (k % 3)]! + r(-1, 5)), front + 9], r(0.8, 1.1), ['#FFFFFF', '#FF9DBB', '#FFDD6B', '#C9A6F0'][k % 4]!);
  return on;
}

function flower(c: Clay, at: V3, s: number, color: string): void {
  c.at(at, [0, 0, s * 3], s, () => {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      c.add('soft', ball(5, 3), color, [Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0], [0, 0, a], [4, 3.2, 2]);
    }
    c.add('flat', ball(5, 3), color === '#FFDD6B' ? '#FF9A4D' : '#FFDD6B', [0, 0, 1.6], [0, 0, 0], [2.8, 2.8, 1.8]);
  });
}

/** Bamboo pipe in the wall with a thread of water that falls out of sight. */
function spout(c: Clay, slot: number, x: number, y: number, z: number, low: number): void {
  c.slot = slot;
  c.add('trim', cord([[x, y + 5, z - 26], [x, y, z + 15]], 9, '#A9D66E', { n: 2, sides: 9 }));
  c.add('trim', cord([[x, y + 1.6, z + 3], [x, y + 1, z + 7]], 10.4, '#8DC257', { n: 1, sides: 9 }));
  c.add('trim', cord([[x, y - 1, z + 14], [x, y - 14, z + 19], [x, y - 40, z + 20], [x, low * 0.5, z + 20], [x, low, z + 20]], () => 7, '#C4ECF6', { flat: 0.5, sides: 6, n: 10, side: [1, 0, 0] }));
  c.add('trim', ball(8, 5), '#FFFFFF', [x, y - 4, z + 18], [0, 0, 0], [8.6, 6.4, 5]);
  c.slot = DROPS;
  for (let k = 0; y - DROP_GAP * k - 80 > low; k++) {
    for (const [dx, dy, l] of [[-3, 0, 20], [2.6, 26, 12]] as const) {
      const top = y - 26 - k * DROP_GAP - dy;
      c.add('flat', cord([[x + dx, top, z + 23.6], [x + dx, top - l, z + 23.6]], 1.5, '#FFFFFF', { n: 1, sides: 4 }));
    }
  }
}

/** Frog looking out of its hole. */
function frog(c: Clay, on: Relief, x: number, y: number): void {
  const z = crest(on, x, y, 14) - 1;
  c.at([x, y, z], [0, 0, 0], 1.15, () => {
    c.add('trim', puffy((s) => {
      s.moveTo(-23, -15);
      s.bezierCurveTo(-26, 24, 26, 24, 23, -15);
      s.closePath();
    }, 5, 1.8, 8), '#7C4F5E');
    c.add('trim', ball(12, 8), '#8FD06A', [0, -6, 6], [0, 0, 0], [17, 11, 8]);
    for (const d of [-1, 1]) {
      c.add('trim', ball(9, 6), '#A6E07C', [d * 9, 4, 6], [0, 0, 0], [6.4, 6.4, 5]);
      c.add('flat', ball(9, 6), '#FFFFFF', [d * 9, 4.6, 9], [0, 0, 0], [4.4, 4.4, 3]);
      c.add('flat', ball(8, 5), C.ink, [d * 8.4, 4.4, 11.2], [0, 0, 0], [2.4, 2.8, 1.4]);
      c.add('flat', ball(8, 4), '#FF9DBB', [d * 11.6, -5, 11], [0, 0, 0], [3, 2, 1.6]);
      c.add('trim', ball(8, 5), '#A6E07C', [d * 12, -15, 11], [0, 0, 0], [6, 3.6, 4]);
    }
    c.add('flat', cord([[-6, -5, 13.4], [0, -8, 14], [6, -5, 13.4]], 1.1, C.ink, { n: 4, sides: 4 }));
  });
}

/** Palm-leaf hat and sickle left on a peg. */
function hat(c: Clay, on: Relief, x: number, y: number): void {
  const z = crest(on, x, y, 20);
  c.at([x, y, z], [0, 0, -0.12], 1, () => {
    c.add('trim', cord([[30, 16, 3], [44, 2, 6], [42, -18, 6], [24, -28, 5]], (u) => 1 + 4.4 * Math.sin(Math.PI * (0.1 + u * 0.86)), '#D5DCEA', { flat: 0.4, n: 9, sides: 5 }));
    c.add('trim', cord([[30, 16, 3], [22, 30, 3]], 3.6, C.brown, { n: 1, sides: 6 }));
    const cone = new THREE.ConeGeometry(31, 22, 20, 3, true).rotateX(Math.PI / 2 - 0.12);
    c.add('trim', cone, '#FFF0C4', [0, 0, 10]);
    for (const [q, zz] of [[25, 4.4], [17, 10], [9, 15.6]] as const) c.add('flat', new THREE.TorusGeometry(q, 0.9, 3, 20), '#E2BC7C', [0, (zz - 10) * 0.12, zz]);
    c.add('flat', cord([[-28, -8, 4], [-20, -34, 4], [-6, -40, 4]], 1.6, C.pink, { n: 5, sides: 4 }));
  });
}

/** Field crab, walking along the wall. */
function crab(c: Clay, z: number): void {
  c.slot = CRAB;
  c.at([0, -60, z], [0, 0, 0], 1.05, () => {
    c.add('trim', ball(12, 7), '#F0815C', [0, 0, 5], [0, 0, 0], [15, 10.5, 7]);
    c.add('flat', ball(8, 5), '#FFC2A2', [-5, 4.4, 10.6], [0, 0, 0.4], [4.6, 2.2, 1.2]);
    for (const d of [-1, 1]) {
      for (const k of [0, 1, 2]) c.add('flat', cord([[d * 11, -3 + k * 1.5, 4], [d * (19 + k * 1.6), -1 + k * 3, 5], [d * (22 + k * 2), -11 + k * 2.4, 4]], 1.7, '#D9603F', { n: 4, sides: 4 }));
      c.add('trim', cord([[d * 9, 6, 6], [d * 17, 14, 8]], 2.6, '#F0815C', { n: 2, sides: 6 }));
      c.add('trim', ball(9, 6), '#FF9A73', [d * 19, 18, 8], [0, 0, d * -0.5], [6.6, 7.4, 4.6]);
      c.add('flat', cord([[d * 4.6, 8, 8], [d * 5.4, 14, 9]], 1.3, '#D9603F', { n: 1, sides: 4 }));
      c.add('trim', ball(8, 6), '#FFFFFF', [d * 5.6, 16, 9], [0, 0, 0], [4, 4.2, 3.4]);
      c.add('flat', ball(7, 5), C.ink, [d * 5.2, 16, 11.8], [0, 0, 0], [2, 2.3, 1.2]);
    }
    c.add('flat', cord([[-3.4, -1, 12], [0, -3.4, 12.2], [3.4, -1, 12]], 1, C.ink, { n: 4, sides: 4 }));
  });
}

// ---- straw, 160 wide ----

/** Straw piled on a bamboo rack `legs` high, with somebody asleep in it. */
function hay(c: Clay, legs: number, guest: 'hen' | 'cat'): void {
  const flip = guest === 'hen' ? 1 : -1;
  for (const x of [-54, 54]) {
    for (const z of [-66, -30]) c.add('trim', cord([[x, -34, z], [x * 1.06, -legs, z]], 4.6, z < -40 ? '#B7CF74' : '#CFE08A', { n: 3, sides: 7 }));
    c.add('flat', cord([[x * 1.02, -80, -26], [x * 1.02, -84, -26]], 5.6, '#A3BC5E', { n: 1, sides: 7 }));
  }
  c.add('trim', cord([[-55, -legs + 26, -31], [55, -66, -31]], 2.8, '#CFE08A', { n: 1, sides: 5 }));
  c.add('trim', cord([[55, -legs + 26, -34], [-55, -66, -34]], 2.8, '#B7CF74', { n: 1, sides: 5 }));
  const n = 44;
  const ring = curveRim(Array.from({ length: 14 }, (_, k): P2 => {
    const a = (k / 14) * Math.PI * 2;
    return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * 79, -8 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8 * 52];
  }), n);
  const lump = (q: Rim, k: number) => 1.6 * Math.sin(q.s * 60 + k * 2) + 1.2 * Math.sin(q.s * 97 + k * 5);
  const body = stack(ring, [
    { y: -50, out: -34 }, { y: -51, out: -16 }, { y: (q) => -46 + lump(q, 0), out: -3 }, { y: (q) => -36 + lump(q, 1), out: 1.6 }, { y: (q) => -22 + lump(q, 2), out: 2.4 }, { y: -10, out: 1 }, { y: -4, out: -1 },
  ], (k) => ['#D9A648', '#E3B252', '#EDC262', '#F7D27A', '#FBDC8C', '#FBDC8C'][Math.max(0, Math.min(5, k))]!);
  const on = relief(body);
  c.add('body', body);
  c.add('body', sauce(curveRim(ring.filter((_, k) => k % 3 === 0).map((q): P2 => [q.x, q.z]), 80), tufts(guest === 'hen' ? 5 : 9, 7, 17, 11), 4, (k, _j, vk) => (k >= 5 ? '#FFEBA6' : vk >= 4 ? '#FFF3C2' : vk >= 2 ? '#FFDF86' : '#F2C35E')));
  const r = rng(guest === 'hen' ? 4 : 12);
  for (let k = 0; k < 26; k++) {
    const x = r(-68, 68);
    const y = r(-46, -24);
    const a = r(-0.5, 0.5) + (k % 2 ? 0.2 : -0.2);
    if (Math.abs(x - flip * 22) < 26) continue;
    c.add('flat', trace(on, [[x - Math.cos(a) * 9, y - Math.sin(a) * 9], [x + Math.cos(a) * 9, y + Math.sin(a) * 9]], 1.1, k % 3 ? '#C98F38' : '#FFF1B8', 0.2, 3));
  }
  // Loose straws: flat on top, bristling at the sides.
  for (let k = 0; k < 12; k++) {
    const a = r(0, 3.1);
    const [x, z] = [r(-58, 58), r(-44, 24)];
    c.add('flat', cord([[x - Math.cos(a) * 12, 0.6, z - Math.sin(a) * 9], [x + Math.cos(a) * 12, 0.6, z + Math.sin(a) * 9]], 1.1, k % 2 ? '#E7B850' : '#FFF8D8', { n: 1, sides: 3 }));
  }
  for (const [x, y, dx, dy] of [[-76, -30, -15, -5], [-74, -40, -13, -12], [75, -34, 15, -7], [73, -22, 14, 1], [-30, -50, -5, -15], [52, -50, 6, -14]] as const) c.add('soft', cord([[x, y, 14], [x + dx, y + dy, 18]], (u) => 2.2 * (1 - u * 0.8), '#F2C35E', { n: 2, sides: 4 }));
  // Rope around the middle.
  c.add('trim', cord(ring.filter((_, k) => k % 4 === 0).map((q): V3 => [q.x + q.nx * 3, -32 + 1.4 * Math.sin(q.s * 20), q.z + q.nz * 3]), 2.4, '#B9764A', { loop: true, n: 34, sides: 5 }));

  const x0 = flip * 22;
  const z0 = crest(on, x0, -30, 12) - 3;
  c.at([x0, -31, z0], [0, 0, 0], 1.06, () => {
    c.add('trim', ball(16, 6), '#A86A3E', [0, 0, 0], [0, 0, 0], [21, 16.5, 4]);
    if (guest === 'hen') {
      c.add('trim', ball(12, 8), '#FFF6E4', [-1, -3, 5], [0, 0, 0], [14, 11, 8]);
      c.add('trim', ball(10, 7), '#FFF6E4', [7, 6, 8], [0, 0, 0], [8.4, 9, 7]);
      for (const [x, y] of [[3, 15.4], [8, 16.4], [12.4, 14]] as const) c.add('trim', ball(7, 5), C.red, [x, y, 9], [0, 0, 0], [3, 3.4, 2.6]);
      c.add('trim', new THREE.ConeGeometry(3, 7, 6).rotateX(Math.PI / 2), C.orange, [10, 4.6, 16]);
      c.add('flat', ball(7, 5), C.red, [9, 0, 14.4], [0, 0, 0], [2.2, 3.2, 2]);
      for (const x of [3.6, 12.4]) c.add('flat', cord([[x - 2, 7.6, 14.6], [x, 6.2, 15.2], [x + 2, 7.6, 14.6]], 0.9, C.ink, { n: 4, sides: 4 }));
      c.add('flat', cord([[-13, -1, 12], [-7, -6, 13], [0, -2, 13]], 1.1, '#E9C9A6', { n: 6, sides: 4 }));
    } else {
      c.add('trim', ball(14, 9), '#FFB673', [0, -2, 6], [0, 0, 0], [15, 12, 9]);
      for (const d of [-1, 1]) {
        c.add('trim', new THREE.ConeGeometry(5, 9, 5), '#FFB673', [d * 9.4, 9, 6], [0, 0, -d * 0.36]);
        c.add('flat', cord([[d * 6 - 2.6, 0.4, 14.4], [d * 6, -1.6, 15], [d * 6 + 2.6, 0.4, 14.4]], 1, C.ink, { n: 4, sides: 4 }));
        c.add('trim', ball(8, 6), '#FFF6E4', [d * 7.6, -14, 11], [0, 0, 0], [5, 4, 4.4]);
        c.add('flat', ball(7, 4), '#FF9DBB', [d * 10, -4.6, 13], [0, 0, 0], [2.8, 1.8, 1.4]);
      }
      c.add('flat', ball(8, 5), '#FFF6E4', [0, -5, 12.6], [0, 0, 0], [5.4, 3.8, 2.8]);
      c.add('flat', ball(6, 4), '#F2708A', [0, -2.8, 15.4], [0, 0, 0], [1.7, 1.2, 1]);
      for (const x of [-3, 0, 3]) c.add('flat', cord([[x, 8.6, 11], [x * 0.9, 4.8, 13.4]], 1, '#E88A45', { n: 1, sides: 4 }));
    }
  });
}

// ---- roof of the watch hut, 180 wide ----

function hut(c: Clay, legs: number): void {
  const HALF = 90;
  // Section of the thatch, y and z. The ridge is wide and level, the slopes hang down to both sides.
  const section: readonly P2[] = [[0, -46], [0, -28], [0, -10], [0, 14], [-3, 24], [-15, 39], [-28, 54], [-36, 60], [-41, 54], [-38, 36], [-38, -60], [-36, -78], [-28, -80], [-14, -64]];
  const cols = section.length;
  const rowsX: number[] = [];
  for (let x = -HALF; x <= HALF + 0.1; x += 6) rowsX.push(x);
  const hang = tufts(6, 0, 13, 15);
  const thatch = skin(rowsX.length, cols, (i, j, v) => {
    const x = rowsX[i]!;
    const [y, z] = section[j]!;
    const rim = { x, z: 0, nx: 0, nz: 1, s: 0 };
    const drop = j === 7 || j === 8 ? hang(rim) : j === 6 ? hang(rim) * 0.4 : 0;
    const end = i === 0 || i === rowsX.length - 1;
    v.set(end ? x * 0.985 : x, y - drop - (end && j < 4 ? 1.4 : 0) + (j > 3 && j < 7 ? 1.3 * Math.sin(x * 0.4 + j) : 0), z);
  }, (_i, j, _vi, vj) => (j < 0 ? '#D9A75A' : j < 3 ? '#FFE9AC' : j < 4 ? '#FFDF94' : j < 5 ? '#F8CF7C' : j < 6 ? '#EFC069' : vj === 7 || vj === 8 ? '#D9A04A' : '#E6B45C'));
  const on = relief(thatch);
  c.add('body', thatch);
  const r = rng(9);
  for (let k = 0; k < 34; k++) {
    const x = -84 + k * 5.1;
    const y = -r(6, 20);
    c.add('flat', trace(on, [[x, y], [x + r(-2, 2), y - r(9, 18)]], 1, k % 3 ? '#C99040' : '#FFF0BC', 0.3, 3));
  }
  // Bamboo laths that hold the thatch down.
  for (const [y, z] of [[-5.6, 27.8], [-24, 50]] as const) c.add('trim', cord([[-HALF + 1, y, z + 2.4], [0, y, z + 2.4], [HALF - 1, y, z + 2.4]], 2.6, '#BFD678', { n: 2, sides: 6 }));
  c.add('flat', cord([[-HALF + 3, 0.2, -30], [HALF - 3, 0.2, -30]], 1.2, '#E2B45E', { n: 1, sides: 4 }));
  for (let k = 0; k < 9; k++) c.add('flat', cord([[-76 + k * 19, 0.3, r(-20, -8)], [-70 + k * 19, 0.3, r(-2, 10)]], 1, '#EBC476', { n: 1, sides: 3 }));

  // Posts stand at the back, out of the way of whoever fights below.
  for (const x of [-68, 68]) {
    for (const z of [-68, -24]) {
      c.add('trim', cord([[x, -34, z], [x, -legs, z]], 5.2, z < -40 ? '#B7CF74' : '#D3E392', { n: 3, sides: 8 }));
      if (z > -40) for (const y of [-64, -104]) c.add('flat', cord([[x, y, z], [x, y - 3, z]], 6.2, '#A3BC5E', { n: 1, sides: 8 }));
    }
  }
  c.add('trim', cord([[-68, -98, -68], [68, -98, -68]], 3.4, '#C9DB84', { n: 1, sides: 6 }));
  // A brocade cloth hung out to air.
  c.at([-24, -98, -64], [0, 0, 0], 1, () => {
    const bands = ['#D9476A', '#FFF3DA', '#3F6FA8', '#FFD15E', '#3F6FA8', '#FFF3DA', '#D9476A'];
    const x0 = -30;
    bands.forEach((color, k) => c.add('trim', puffy((s) => { s.moveTo(x0, 3 - k * 6); s.lineTo(-x0, 3 - k * 6); s.lineTo(-x0, -3.6 - k * 6); s.lineTo(x0, -3.6 - k * 6); s.closePath(); }, 5, 0.8, 2), color));
    for (let k = 0; k < 7; k++) for (const [y, color] of [[-12, '#FFF3DA'], [-24, '#FFF3DA'], [0, '#FFD15E'], [-36, '#FFD15E']] as const) c.add('flat', ball(4, 2), color, [-25 + k * 8.3, y, 5], [0, 0, 0], [2.6, 2.2, 0.8]);
    for (let k = 0; k < 9; k++) c.add('flat', cord([[-27 + k * 6.75, -40, 2], [-27 + k * 6.75, -47, 2]], 1, k % 2 ? '#D9476A' : '#FFD15E', { n: 1, sides: 3 }));
  });
  // Corn drying under the eave and a bamboo bell to scare the birds.
  for (const [x, y, k] of [[-80, -50, 0], [-72, -56, 1], [-86, -58, 2], [-78, -66, 3]] as const) {
    c.at([x, y, 40], [0, 0, (k - 1.5) * 0.16], 0.9, () => {
      c.add('trim', ball(9, 7), '#FFCF4F', [0, -6, 0], [0, 0, 0], [6, 11, 6]);
      c.add('trim', cord([[0, 4, 0], [-4, 10, 2]], leafy(3.4), '#C9E08A', { n: 3, sides: 5 }));
      c.add('trim', cord([[0, 4, 0], [4, 9, 2]], leafy(3.4), '#A9CF72', { n: 3, sides: 5 }));
    });
  }
  c.add('flat', cord([[74, -36, 44], [74, -50, 44]], 1.2, C.brown, { n: 1, sides: 4 }));
  c.add('trim', cord([[74, -50, 44], [74, -78, 44]], 8.4, '#D9A05E', { n: 3, sides: 9 }));
  c.add('flat', cord([[74, -60, 52.6], [74, -74, 52.6]], 2, '#8E5A46', { n: 1, sides: 5 }));
  c.add('trim', cord([[74, -76, 44], [74, -92, 45]], 1.8, C.red, { n: 2, sides: 5 }));
}

// ---- paper stingray, 150 wide ----

const RAY: readonly P2[] = [[0, 48], [22, 44], [44, 27], [62, 10], [75, -2], [63, -16], [44, -36], [20, -54], [0, -59]];

function ray(c: Clay): void {
  const outline = [...RAY, ...RAY.slice(1, -1).reverse().map(([x, z]): P2 => [-x, z])];
  const ring = curveRim(outline, 60);
  const fat = (q: Rim) => 6 + 27 * Math.max(0, 1 - (q.x / 72) ** 2) ** 1.3;
  const body = stack(ring, [
    { y: (q) => -fat(q) * 1.16, k: 0.42 }, { y: (q) => -fat(q) * 1.04, k: 0.72 }, { y: (q) => -fat(q) * 0.72, k: 0.92 }, { y: (q) => -fat(q) * 0.4 }, { y: -2.6 }, { y: 0, out: -3.4 },
  ], (k, _j, vk) => (k < 2 ? '#FFF6DF' : k < 3 ? (vk > 2 ? '#FFE3BE' : '#FFF6DF') : k < 4 ? '#FF8D72' : k < 5 ? '#FFB79A' : '#FF9C80'));
  const on = relief(body);
  c.add('body', body);
  face(c, on, 0, -13, 11.5, 'joy', C.ink, '#FF8FA6');
  for (const d of [-1, 1]) {
    // Bamboo ribs and paper patches on the back, a scalloped edge in front.
    c.add('flat', cord([[0, 0.4, 34], [d * 34, 0.4, 16], [d * 68, 0.4, -3]], 1.3, '#FFE3C2', { n: 6, sides: 4 }));
    c.add('flat', cord([[0, 0.4, -46], [d * 30, 0.4, -30], [d * 66, 0.4, -5]], 1.3, '#FFE3C2', { n: 6, sides: 4 }));
    for (const [x, z, q, color] of [[22, 4, 9, '#FFDD6B'], [41, -3, 7, '#FFF6DF'], [55, -4, 4.6, '#FFDD6B'], [20, -24, 6, '#7FD0C6']] as const) c.add('flat', ball(12, 2), color, [d * x, 0.3, z], [0, 0, 0], [q, 0.3, q * 0.8]);
    for (const [x, q] of [[34, 4.4], [47, 3.4], [58, 2.6]] as const) {
      const y = -(6 + 27 * (1 - (x / 72) ** 2) ** 1.3) * 0.62;
      c.add('flat', spot(on, d * x, y, q, q * 0.8, 0, 0.6), '#FFDD6B');
    }
  }
  c.add('flat', cord([[0, 0.4, 36], [0, 0.4, -50]], 1.3, '#FFE3C2', { n: 2, sides: 4 }));
}

/** Its tail, hanging from the origin; swings on its own. */
export function rayTail(c: Clay): void {
  const strip = (u: number) => 6.4 - 3.4 * u;
  const path: V3[] = [[0, 0, 0], [6, -26, -12], [-7, -58, -16], [6, -92, -12], [-4, -122, -8]];
  c.add('trim', cord(path, strip, '#FFB79A', { flat: 0.3, sides: 6, n: 18, side: [1, 0, 0] }));
  for (const [k, color, dark] of [[1, '#FFDD6B', '#EFAE3A'], [2, '#7FD0C6', '#4FA99F'], [3, '#C9A6F0', '#A07AD4'], [4, '#FF7DA8', '#D94F86']] as const) bow(c, [path[k]![0], path[k]![1], path[k]![2] + 3], [0, 0, k % 2 ? 0.14 : -0.14], 0.62 - k * 0.05, color, dark, 0);
  for (const d of [-1, 1]) c.add('trim', cord([[d * 26, 2, 4], [d * 32, -20, 0], [d * 24, -42, -2]], (u) => 4 - 2.6 * u, d > 0 ? '#FFDD6B' : '#7FD0C6', { flat: 0.3, sides: 5, n: 8, side: [1, 0, 0] }));
}

/** All platforms in one model; `moves[i]` is how far platform i is from its place in PLATS. */
export function* buildPlats(): Slow<THREE.Group> {
  const c = new Clay();
  const spots: V3[] = PLATS.map((p) => [(p.x0 + p.x1) / 2, -p.y, 0]);
  const at = (i: number, draw: () => void) => {
    c.slot = i;
    c.at(spots[i]!, [0, 0, 0], 1, draw);
  };
  /** The hill first, then whatever lives in it. */
  const on = function* (i: number, draw: (on: Relief) => void): Slow<void> {
    c.slot = i;
    yield* c.slowly(spots[i]!, (function* () {
      const front = yield* step(c, i);
      yield;
      draw(front);
    })());
  };
  const legs = (i: number, on: number) => PLATS[on]!.y - PLATS[i]!.y;
  yield* on(0, (front) => hat(c, front, 20, -62));
  yield;
  yield* on(1, (front) => {
    frog(c, front, 34, -66);
    spout(c, 1, -78, -38, FRONTS[1]!, -690);
  });
  yield;
  yield* on(2, (front) => {
    face(c, front, 0, -58, 30, 'zz', C.ink, '#FF9A86');
    // Eyebrows of moss, and a sprout that rises and falls with nobody noticing.
    for (const d of [-1, 1]) for (const [x, y, q] of [[22, -34, 6], [31, -31, 7], [40, -34, 5.6]] as const) c.add('trim', ball(8, 5), '#8FD06A', [d * x, y, (front(d * x, y) ?? 50) + 1], [0, 0, 0], [q, q * 0.62, 3.6]);
  });
  yield;
  yield* on(3, () => {
    spout(c, 3, 84, -40, FRONTS[3]!, -700);
  });
  yield;
  yield* on(4, () => {
    crab(c, FRONTS[4]! + 5);
  });
  yield;
  at(5, () => hay(c, legs(5, 0), 'hen'));
  yield;
  at(6, () => hay(c, legs(6, 4), 'cat'));
  yield;
  at(7, () => hut(c, legs(7, 2)));
  yield;
  at(8, () => ray(c));
  yield;
  return yield* c.build();
}
