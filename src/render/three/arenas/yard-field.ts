// Home-made ground among the rice terraces: turf over earth that sleeps like a hill, and mats of
// straw on bamboo for the soft ones.

import * as THREE from 'three';
import { C } from '../../contracts.ts';
import { rng } from '../../stage/kit.ts';
import { ball, cord, face, relief, sauce, spot, stack, trace, type Clay, type Relief, type Rim, type Row } from '../platforms-geo.ts';
import { BACK, FRONT, Paper, SLIM, hash, pieces, rim, tufts, type Plan } from './yard-kit.ts';

export function field(c: Clay, q: Plan): void {
  if (!q.h) mat(c, q);
  else hill(c, q);
}

const EARTH = ['#EFC795', '#E5B782', '#DAA771', '#CF9864'];
const BLADE = new THREE.ConeGeometry(1, 1, 3, 1, true).translate(0, 0.5, 0);
const CROPS: readonly { field: string; deep: string; rice: readonly [string, string]; tall: number }[] = [
  { field: '#CDEB9C', deep: '#AFDB82', rice: ['#93D274', '#B9E48A'], tall: 13 },
  { field: '#C9ECF4', deep: '#A9DCEA', rice: ['#8CCE72', '#AEE282'], tall: 19 }, // under water
  { field: '#F9E8B2', deep: '#EED492', rice: ['#F2C866', '#FFE28C'], tall: 14 }, // ripe
  { field: '#CDEB9C', deep: '#AFDB82', rice: ['#93D274', '#B9E48A'], tall: 13 },
];

function hill(c: Clay, q: Plan): void {
  const hw = q.hw - SLIM;
  const seed = q.v * 7 + 3;
  const r = rng(seed);
  const { field, deep, rice, tall } = CROPS[q.v]!;
  const thin = q.h < 100;
  const tiers = q.h > 300 ? [0, 124, 256, 392, 540] : [0];
  const wave = (p: Rim, k: number): number => 4.4 * Math.sin(p.x * 0.021 + k * 2.3 + seed) + 2 * Math.sin(p.x * 0.06 + k);

  // Tiers of earth, each packed a little further out than the one above.
  const rows: Row[] = [];
  const tones: string[] = [];
  if (thin) {
    // A clod, with its underside worn round.
    rows.push({ y: (p) => -52 - 8 * hash(Math.round(p.x / 40), seed), out: -26 }, { y: (p) => -46 + wave(p, 1) * 0.6, out: -7 }, { y: (p) => -30 + wave(p, 2) * 0.5, out: 0.6 }, { y: -4, out: -1.6 });
    tones.push(EARTH[3]!, EARTH[2]!, EARTH[1]!);
  } else {
    if (q.h < 300) {
      rows.push({ y: (p) => -q.h + 1 + 2 * Math.sin(p.x * 0.05), out: -12 });
      tones.push(EARTH[3]!);
    }
    for (let t = tiers.length - 1; t >= 0; t--) {
      const top = tiers[t]!;
      const h = (tiers[t + 1] ?? q.h) - top;
      for (const [u, out, k] of [[q.h < 300 ? 0.95 : 0.98, 0, 3], [0.68, 2.4, 2], [0.42, 2.8, 1], [0.1, 0.4, 0]] as const) {
        rows.push({ y: (p) => -(top + h * u) + (u < 0.9 ? wave(p, t + u * 3) : 0), out });
        tones.push(EARTH[k]!);
      }
    }
    rows.push({ y: -4, out: -2 });
  }
  const wall = stack(rim(hw, 20, 26), rows, (k) => tones[Math.max(0, Math.min(tones.length - 1, k))]!, q.h < 300, true);
  const on = relief(wall);
  c.add('body', wall);
  for (const top of tiers.slice(1)) {
    const low = tufts(seed + top, 7, 20, 27);
    c.add('trim', stack(rim(hw, 20, 13.5), [
      { y: (p) => -top - low(p), out: 3.4 }, { y: (p) => -top - low(p) * 0.5, out: 6.2 }, { y: -top + 2, out: 5.6 }, { y: -top + 6, out: 2.6 }, { y: -top + 7, out: -4 },
    ], (k) => (k < 1 ? '#93CC7C' : k < 2 ? '#A5DA84' : '#C2E898'), false, false));
  }

  // Turf in front, the field behind it.
  c.add('body', sauce(rim(hw, 20, 7), tufts(seed, 8, 16, 21), 6.4, (k, _j, vk) => (k >= 5 ? '#C9EC98' : vk >= 4 ? '#DBF3AE' : vk >= 2 ? '#AEDF88' : '#96CF7A')));
  const p = new Paper();
  p.floor(-hw + 12, hw - 12, BACK + 9, -26, 0.5, field);
  p.floor(-hw + 15, hw - 15, BACK + 11, BACK + 22, 0.9, deep);
  for (const [i, x] of pieces(hw, 90, 24).xs.entries()) {
    const w = 10 + 14 * hash(i, seed);
    p.fan(Array.from({ length: 10 }, (_, k) => [x + Math.cos((k / 10) * Math.PI * 2) * w, 0.4, 14 + 18 * hash(i, seed + 1) - Math.sin((k / 10) * Math.PI * 2) * 3.4] as const), [0, 1, 0], '#E6EFB4'); // worn by many feet
    if (q.v === 1) p.floor(x - w, x + w * 0.4, -44 - 20 * hash(i, 4), -42 - 20 * hash(i, 4), 0.9, '#FFFFFF');
  }
  const gap = 27;
  for (let row = 0; row < 2; row++) {
    const z = -78 + row * 24;
    for (const x of pieces(hw, gap, 20 + row * 8).xs) {
      const turn = r(-0.6, 0.6);
      for (const [k, lean, h] of [[-1, -0.34, 0.86], [0, 0.05, 1], [1, 0.4, 0.8]] as const) c.add('flat', BLADE.clone(), k ? rice[0] : rice[1], [x + k * 2.6, 0, z + r(-2, 2)], [0.1 * k, turn, -lean], [2.5, tall * h, 1.6]);
    }
  }

  // Stones, roots, a flower here and there.
  const deepest = Math.min(q.h, 620);
  const n = Math.round((hw * deepest) / 15000) + 1;
  const asleep = !thin && hw > 70;
  const free = (x: number, y: number): boolean => !asleep || Math.abs(x) > 66 || y < -112;
  for (let k = 0; k < n; k++) {
    const x = r(-hw + 26, hw - 26);
    const y = -r(38, thin ? 42 : deepest - 14);
    if (!free(x, y)) continue;
    const s = r(5.6, 10.4) * (thin ? 0.7 : 1);
    c.add('trim', ball(7, 4), k % 3 ? '#DCD3E3' : '#ECE5EE', [x, y, (on(x, y) ?? FRONT) - s * 0.2], [0, 0, r(-0.4, 0.4)], [s * 1.35, s, s * 0.6]);
  }
  for (let k = 0; k < n * 2; k++) {
    const x = r(-hw + 20, hw - 20);
    const y = -r(34, thin ? 44 : deepest - 14);
    if (free(x, y)) c.add('flat', spot(on, x, y, r(2, 3.6), r(1.6, 2.6), r(-1, 1), 0.7), k % 2 ? '#C48C60' : '#F8DDB2');
  }
  for (const top of tiers.slice(1)) for (const x of pieces(hw, 260, 30).xs) blossom(c, x + r(-60, 60) * (hw > 90 ? 1 : 0.3), -top - 1, ['#FFFFFF', '#FFC1D3', '#D9C6F6'][Math.floor(r(0, 3))]!);
  if (thin) for (const x of pieces(hw, 74, 18).xs) {
    const at = x + r(-16, 16);
    const l = r(9, 20);
    c.add('flat', cord([[at, -44, 18], [at + r(-4, 4), -52 - l * 0.4, 20], [at + r(-6, 6), -54 - l, 18]], (u) => 2.6 * (1 - u * 0.75), '#C79A70', { n: 4, sides: 4 }));
  }
  p.put(c);
  if (asleep) hillFace(c, on, q.v % 2 ? 'joy' : 'zz');
}

function hillFace(c: Clay, on: Relief, mood: 'joy' | 'zz'): void {
  face(c, on, 0, -70, 27, mood, C.ink, '#FF9A86');
  for (const d of [-1, 1]) for (const [x, y, s] of [[20, -48, 5.4], [28, -45.6, 6.2], [36, -48, 5]] as const) c.add('trim', ball(7, 4), '#A9DC8A', [d * x, y, (on(d * x, y) ?? FRONT) + 1], [0, 0, 0], [s, s * 0.62, 3.4]);
}

function blossom(c: Clay, x: number, y: number, color: string): void {
  c.at([x, y, FRONT + 9], [0, 0, x], 1, () => {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      c.add('soft', ball(5, 3), color, [Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0], [0, 0, a], [4, 3.2, 2]);
    }
    c.add('flat', ball(5, 3), '#FFDD8A', [0, 0, 1.6], [0, 0, 0], [2.8, 2.8, 1.8]);
  });
}

// ---- soft: a straw mat on bamboo ----

const STRAW: readonly (readonly [lid: string, lip: string, side: string, low: string])[] = [
  ['#FFF0BC', '#FFF6D6', '#FCE098', '#F0C877'], ['#EAF3B8', '#F4F9D4', '#D6E694', '#BCD276'], ['#FFE6BC', '#FFF1D8', '#F8CF98', '#E8B478'], ['#FFF0BC', '#FFF6D6', '#FCE098', '#F0C877'],
];

function mat(c: Clay, q: Plan): void {
  const [lid, lip, side, low] = STRAW[q.v]!;
  const hw = q.hw - 2;
  const ring = rim(hw, 12, 6, 42, -62);
  const edge = tufts(q.v + 5, 6, 12, 13);
  const body = stack(ring, [{ y: (p) => -edge(p), out: 1 }, { y: (p) => -edge(p) * 0.7, out: 3 }, { y: -2.6, out: 2.2 }, { y: 0, out: -3.4 }], (i) => [low, side, lip][Math.max(0, i)] ?? lid, false, true);
  c.add('body', body);
  // Bamboo underneath, tied with bast.
  for (const [z, y] of [[36, -15.6], [-50, -14]] as const) c.add('trim', cord([[-hw + 5, y, z], [hw - 5, y, z]], 7, z > 0 ? '#C6DE8C' : '#A9C870', { n: 1, sides: 8 }));
  const p = new Paper();
  for (const x of pieces(hw, 66, 8).xs) c.add('flat', cord([[x - 1.6, -15.6, 36], [x + 1.6, -15.6, 36]], 8.2, '#9DBB66', { n: 1, sides: 8 }));
  for (const x of pieces(hw, 132, 8).xs) c.add('soft', cord([[x - 3.4, -14.6, 37], [x + 3.4, -14.6, 37]], 9.4, '#D9A777', { n: 1, sides: 8 }));
  // Rows of stitches and loose straws.
  for (const z of [-40, -14, 14]) p.floor(-hw + 10, hw - 10, z, z + 2.2, 0.4, side);
  p.put(c);
  const r = rng(q.v + 9);
  for (const x of pieces(hw, 34, 12).xs) {
    const [a, z] = [r(-0.5, 0.5), r(-34, 26)];
    c.add('flat', cord([[x - 11, 0.6, z - a * 9], [x + 11, 0.6, z + a * 9]], 1, r(0, 1) > 0.5 ? low : '#FFFBE6', { n: 1, sides: 3 }));
  }
  const on = relief(body);
  for (const x of pieces(hw, 15, 6).xs) c.add('flat', trace(on, [[x, -3.4], [x + r(-2, 2), -7 - r(0, 3)]], 0.9, low, 0.3, 3));
}
