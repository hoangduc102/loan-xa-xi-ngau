// What is for sale on the river: fruit, jars and baskets, the boats of the neighbours and the
// people in them. Everything stands on y = 0 of its own place unless it says that it hangs.

import * as THREE from 'three';
import { rng } from '../../stage/kit.ts';
import { cord, leafy, skin, type P2 } from '../platforms-geo.ts';
import type { Look, Pile, V3 } from './market-kit.ts';

const FLAT: Look = { ink: 0 };
const THIN: Look = { ink: 0.6 };
const TAU = Math.PI * 2;

type Geo = THREE.BufferGeometry;
const made = new Map<string, Geo>();
/** Shapes that come up again and again are modelled once. */
const once = (name: string, make: () => Geo): Geo => {
  let g = made.get(name);
  if (!g) made.set(name, (g = make()));
  return g;
};

/** Ball-like fruit from its profile [radius, height], with ribs and a colour per cell. */
function fruit(profile: readonly P2[], cols: number, tint: (i: number, j: number) => string, rib = 0): Geo {
  return skin(profile.length, cols, (i, j, v) => {
    const [r, y] = profile[i]!;
    const a = (j / cols) * TAU;
    const k = r * (1 - (j % 2 ? rib : 0));
    v.set(Math.cos(a) * k, y, Math.sin(a) * k);
  }, (i, j) => tint(i, j));
}

const round = (n: number, squash = 1): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = ((i + 0.35) / (n - 0.3)) * Math.PI;
    return [Math.sin(a), -Math.cos(a) * squash];
  });

const MELON = () => once('melon', () => fruit(round(6, 0.92), 14, (_i, j) => (j % 2 ? '#3E9A58' : '#7CCB74')));
const PUMPKIN = () => once('pumpkin', () => fruit(round(5, 0.72), 16, (i, j) => (i < 1 ? '#E98435' : (j >> 1) % 2 ? '#FFAE55' : '#FF9A4D'), 0.12));
const PINE = () => once('pine', () => fruit([[0.5, -1], [0.82, -0.8], [0.98, -0.35], [1, 0.1], [0.92, 0.55], [0.62, 0.92]], 12, (i, j) => ((i + j) % 2 ? '#FFC24D' : '#F09A3E')));
const CABBAGE = () => once('cabbage', () => fruit(round(6, 0.86), 10, (i, j) => (i < 2 ? '#8FD06A' : (i + j) % 3 ? '#C4E99A' : '#DDF4B8'), 0.09));
const DRAGON = () => once('dragon', () => fruit(round(6, 1.2), 10, () => '#FF6FA0'));
const BLADE = () => once('blade', () => cord([[0, 0, 0], [0.14, 0.55, 0], [0.42, 1, 0]], leafy(0.17), '#6CBF66', { flat: 0.4, sides: 4, n: 4 }));

export function melon(p: Pile, at: V3, r: number, turn = 0, look?: Look): void {
  p.at([at[0], at[1] + r * 0.9, at[2]], [Math.PI / 2 - 0.25, turn, turn * 0.7], r, () => p.add(MELON(), null, look));
}

export const pumpkin = (p: Pile, at: V3, r: number, look?: Look): void => {
  p.at([at[0], at[1] + r * 0.7, at[2]], [0.16, 0.4, 0], r, () => p.add(PUMPKIN(), null, look));
  p.rod([at[0], at[1] + r * 1.3, at[2]], [at[0] + r * 0.16, at[1] + r * 1.75, at[2]], r * 0.16, r * 0.1, '#6CA35A', 5, THIN);
};

export const cabbage = (p: Pile, at: V3, r: number, look?: Look): void =>
  p.at([at[0], at[1] + r * 0.8, at[2]], [0.3, r + at[0], 0], r, () => p.add(CABBAGE(), null, look));

/** Leaves fanning up from a point. */
function tuft(p: Pile, at: V3, len: number, n: number, color: string, open = 0.5, look: Look = THIN): void {
  for (let i = 0; i < n; i++) p.at(at, [0, (i / n) * TAU + 0.4, -open], len, () => p.add(BLADE(), color, look));
  p.at(at, [0, 0, 0.36], len * 1.1, () => p.add(BLADE(), color, look));
}

/** Pineapple `h` high without its leaves; upside down when it hangs. */
export function pineapple(p: Pile, at: V3, h: number, lean = 0, hangs = false): void {
  p.at(at, [0, 0, lean + (hangs ? Math.PI : 0)], 1, () => {
    p.at([0, h / 2, 0], [0, 0.3, 0], [h * 0.36, h / 2, h * 0.36], () => p.add(PINE(), null));
    tuft(p, [0, h * 0.93, 0], h * 0.56, 5, '#5FB56A', 0.35);
  });
}

export function dragonfruit(p: Pile, at: V3, r: number): void {
  p.at([at[0], at[1] + r * 1.1, at[2]], [0, 0, 0], r, () => {
    p.add(DRAGON(), null);
    for (let k = 0; k < 6; k++) p.at([0, -0.5 + (k % 3) * 0.55, 0], [0.9, k * 2.2 - 1.2, 0], 1, () => p.at([0, 0.5, 0.75], [0.5, 0, 0], 0.62, () => p.add(BLADE(), '#A9DD86', FLAT)));
  });
}

/** Hand of bananas hanging from (x, y). */
export function bananas(p: Pile, at: V3, s: number, color = '#FFDD6B'): void {
  p.bar([at[0], at[1] + s * 0.1, at[2]], [at[0], at[1] - s * 0.3, at[2]], s * 0.09, '#7FAE5C', 5, THIN);
  const curved = once('banana', () => cord([[0, 0, 0], [0.42, -0.3, 0.1], [0.46, -0.85, 0.12]], (u) => 0.05 + 0.16 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), '#ffffff', { sides: 5, n: 4 }));
  for (let i = 0; i < 6; i++) p.at([at[0], at[1] - s * 0.2, at[2]], [0, -0.3 - (i / 5) * 2.5, 0], s, () => p.add(curved, i % 2 ? color : '#F6C64F', { ink: 0.8 }));
}

/** Glazed jar for water or fish sauce. */
export function jar(p: Pile, at: V3, h: number, color: string, band: string): void {
  p.at(at, [0, 0, 0], h, () => {
    p.lathe([[0.24, 0], [0.4, 0.22], [0.44, 0.48], [0.34, 0.78], [0.25, 0.86], [0.3, 0.92], [0.3, 1], [0, 1]], color, 14);
    p.lathe([[0.442, 0.44], [0.452, 0.52], [0.412, 0.62]], band, 14, FLAT);
  });
}

/** Woven basket, `r` wide at the brim. */
export function basket(p: Pile, at: V3, r: number, h: number, color = '#E9B870'): void {
  p.at(at, [0, 0, 0], 1, () => {
    p.cyl([0, 0, 0], r * 0.76, r, h, color, 14);
    for (const y of [0.3, 0.6]) p.cyl([0, h * y, 0], r * (0.77 + y * 0.24), r * (0.79 + y * 0.24), h * 0.13, '#CF9550', 14, FLAT, true);
    p.cyl([0, h * 0.88, 0], r * 1.06, r * 1.06, h * 0.16, '#F6D195', 14, THIN);
  });
}

/** Knotted sack of rice. */
export function sack(p: Pile, at: V3, w: number, color = '#F4E3C2'): void {
  p.at(at, [0, 0, 0], w, () => p.lathe([[0.42, 0], [0.5, 0.18], [0.5, 0.6], [0.34, 0.86], [0.12, 0.94], [0.24, 1.14], [0, 1.1]], color, 10));
  p.at([at[0], at[1] + w * 0.93, at[2]], [Math.PI / 2, 0, 0], w * 0.13, () => p.add(new THREE.TorusGeometry(1, 0.3, 4, 10), '#E8505F', FLAT));
}

// ---------------------------------------------------------------- people

/** Conical hat, its brim `r` wide. */
export function hat(p: Pile, at: V3, r: number, lean = 0): void {
  p.at(at, [0.06, 0, lean], r, () => {
    p.add(once('hat', () => new THREE.ConeGeometry(1, 0.72, 16).translate(0, 0.3, 0)), '#FBE6B4');
    p.add(once('hatband', () => new THREE.CylinderGeometry(0.62, 0.72, 0.07, 16, 1, true).translate(0, 0.17, 0)), '#EFC27A', FLAT);
  });
}

/** Someone sitting, about 60 high at size 1. `arm` is where the hands are. */
export function person(p: Pile, at: V3, s: number, shirt: string, arm: V3 = [0, 20, 16], lean = 0): void {
  p.at(at, [0, 0, lean], s, () => {
    p.lathe([[0, 0], [15, 0], [16, 8], [11, 24], [6, 31], [0, 32]], shirt, 12);
    for (const d of [-1, 1]) p.rod([d * 9, 25, 2], [arm[0] + d * 4, arm[1], arm[2]], 4, 3.2, shirt, 6, THIN);
    p.ball([arm[0], arm[1], arm[2]], [6.5, 3.6, 3.6], '#FFDDBF', 0, THIN);
    p.ball([0, 41, 1], [11.5, 11, 11], '#FFE3CF', 1);
    for (const d of [-1, 1]) {
      p.ball([d * 4.4, 40.6, 11.6], [1.2, 1.7, 0.8], '#4A2A57', 0, FLAT);
      p.ball([d * 7.4, 37.4, 9.4], [2, 1.3, 1], '#FF9DBB', 0, FLAT);
    }
    hat(p, [0, 47, 1], 21, lean * 0.6);
  });
}

// ---------------------------------------------------------------- boats of the neighbours

/** Slim boat with both ends turned up, `len` long; y = 0 is the water. */
export function sampan(p: Pile, len: number, wide: number, paint: readonly [string, string, string], rise = 0.16): void {
  const n = 22;
  const rows = [[-0.05, 0.5], [0.4, 0.86], [0.52, 0.9], [0.86, 1], [1, 1.02], [1, 0.9], [0.62, 0.84]] as const;
  const high = wide * 0.62;
  p.add(skin(rows.length, n, (i, j, v) => {
    const a = (j / n) * TAU;
    const [y, k] = rows[i]!;
    const c = Math.cos(a);
    const x = Math.sign(c) * Math.abs(c) ** 0.8 * (len / 2) * (0.78 + 0.22 * Math.min(1, Math.max(0, y)));
    const end = Math.abs(c) ** 5;
    v.set(x, y * high + end * len * rise * (0.25 + Math.max(0, y) * 0.75) * (i === 6 ? 0.5 : 1), Math.sin(a) * (wide / 2) * k);
  }, (i) => [paint[0], paint[1], paint[0], paint[2], paint[2], '#C98F5A', '#B57A48'][Math.max(0, i)] ?? '#B57A48'), null);
}

/** White rings where something stands in the water. */
export function ripples(p: Pile, at: V3, rx: number, rz: number): void {
  for (const [k, w] of [[1.03, 0.05], [1.2, 0.025]] as const) {
    p.at([at[0], at[1] + 1.5, at[2]], [-Math.PI / 2, 0, 0], [rx, rz, 1], () => p.add(once(`ring ${k}`, () => new THREE.RingGeometry(k, k + w, 28)), '#FFFFFF', FLAT));
  }
}

/** Palm-leaf shelter in the middle of a boat. */
export function shelter(p: Pile, at: V3, len: number, r: number, color = '#EFCB86'): void {
  p.at(at, [0, 0, 0], 1, () => {
    const half = once('shelter', () => new THREE.CylinderGeometry(1, 1, 1, 14, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI));
    const n = 4;
    for (let i = 0; i < n; i++) p.at([(i - (n - 1) / 2) * (len / n), 0, 0], [0, 0, 0], [(len / n) * 1.04, r * (i % 2 ? 1 : 1.04), r * (i % 2 ? 1 : 1.04)], () => p.add(half, i % 2 ? color : '#E2B566'));
  });
}

/** Heap of round things on an oval of rx, rz; the wares of a small boat. */
export function heap(p: Pile, at: V3, rx: number, rz: number, r: number, tones: readonly string[], layers = 3, seed = 1): void {
  const rnd = rng(seed);
  for (let l = 0; l < layers; l++) {
    const k = 1 - l / layers;
    const n = Math.max(1, Math.round((rx * k * 2) / (r * 1.7)));
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      p.ball([at[0] + u * rx * k, at[1] + r * (0.7 + l * 1.35), at[2] + rnd(-0.3, 1) * rz * k], r * rnd(0.9, 1.08), tones[Math.floor(rnd(0, tones.length))]!, 0);
    }
  }
}

// ---------------------------------------------------------------- by the bank

const FROND = () => once('frond', () => {
  // Nipa palm leaf: a feather standing up from the water, bent over at its end.
  const g = new THREE.SphereGeometry(1, 4, 9);
  g.rotateZ(-Math.PI / 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getX(i) + 1) / 2;
    const k = Math.round(t * 9 + 0.3) % 2 ? 0.55 : 1;
    p.setXYZ(i, t * 0.62 * t + t * 0.1, t - 0.34 * t * t * t + p.getY(i) * 0.02, p.getZ(i) * 0.17 * k);
  }
  g.computeVertexNormals();
  return g;
});

export function nipa(p: Pile, at: V3, h: number, seed: number, n = 7): void {
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.25, 0.25);
    p.at(at, [0, a, 0], [h * rnd(0.8, 1.15), h * rnd(0.75, 1.1), h], () => p.add(FROND(), i % 3 ? '#93CFA0' : '#B6DFA2', { ink: 0.8, sway: (x) => x * x * h * 0.05 }));
  }
}

export interface Hut { w: number; wall: string; trim: string; roof: string; kind: 'gable' | 'tin' | 'tall' }

/** House on stilts, front towards the river; y = 0 is the water. */
export function hut(p: Pile, h: Hut): void {
  const { w, wall, trim, roof } = h;
  const lift = w * 0.34;
  const high = w * (h.kind === 'tall' ? 0.66 : 0.46);
  const d = w * 0.6;
  for (const x of [-0.44, -0.15, 0.15, 0.44]) for (const z of [-0.3, 0.62]) p.rod([x * w, -20, z * d], [x * w, lift, z * d], w * 0.02, w * 0.017, '#B08C78', 5, THIN);
  p.box([0, lift, d * 0.16], [w * 1.06, w * 0.05, d * 1.34], '#D9B083');
  p.box([0, lift + high / 2, -d * 0.06], [w * 0.92, high, d * 0.8], wall);
  const f = d * 0.35;
  for (const x of [-0.3, 0, 0.3]) p.box([x * w - w * 0.15, lift + high / 2, f], [w * 0.012, high * 0.94, 1], trim, FLAT);
  p.box([-w * 0.02, lift + high * 0.42, f + 1], [w * 0.2, high * 0.8, 3], '#8C6A72', THIN);
  for (const [x, c] of [[-0.3, '#FFE9A8'], [0.28, '#FFE9A8']] as const) {
    p.box([x * w, lift + high * 0.56, f + 1], [w * 0.18, high * 0.4, 3], c, { ink: 0.6, glow: 0.7 });
    for (const s of [-1, 1]) p.box([x * w + s * w * 0.125, lift + high * 0.56, f + 4], [w * 0.07, high * 0.46, 3], trim, THIN, [0, s * -0.5, 0]);
  }
  if (h.kind === 'tin') p.box([0, lift + high * 1.1, d * 0.1], [w * 1.12, w * 0.05, d * 1.2], roof, {}, [0.2, 0, 0]);
  else {
    const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 + Math.PI).toNonIndexed();
    g.computeVertexNormals();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    p.at([0, lift + high - b.min.y * w * 0.26, -d * 0.02], [0, 0, 0], [w * 1.1, w * 0.26, d * 0.66], () => p.add(g, roof));
  }
  // Porch: a rail, a jar and something green.
  for (const x of [-0.5, -0.2, 0.22, 0.5]) p.rod([x * w, lift, d * 0.8], [x * w, lift + w * 0.13, d * 0.8], w * 0.011, w * 0.011, trim, 4, THIN);
  p.box([0, lift + w * 0.13, d * 0.8], [w * 1.04, w * 0.018, w * 0.018], trim, THIN);
  p.ball([w * 0.4, lift + w * 0.08, d * 0.6], [w * 0.075, w * 0.09, w * 0.075], '#C98B66', 0, THIN);
  p.ball([-w * 0.4, lift + w * 0.1, d * 0.6], w * 0.085, '#8FD39A', 0, THIN);
}
