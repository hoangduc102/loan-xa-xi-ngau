// What the fighters stand on at the market: three boats with painted eyes, their awnings, the
// fruit poles ("cây bẹo") and a basket gliding along a rope. Decks are flat at y = 0 of each
// model. Boats rock about the line their deck is walked on, so nobody floats or sinks.

import * as THREE from 'three';
import { C } from '../../contracts.ts';
import type { State } from '../../../game/types.ts';
import { rng } from '../../stage/kit.ts';
import { boxRim, curveRim, stack, type Rim } from '../platforms-geo.ts';
import {
  bananas, basket, cabbage, dragonfruit, jar, melon, pineapple, pumpkin, ripples, sack,
} from './market-goods.ts';
import { Pile, letters, type Look, type Signs, type V3 } from './market-kit.ts';
import type { Slow } from '../slices.ts';
import { WATER } from './market-river.ts';

const FLAT: Look = { ink: 0 };
const THIN: Look = { ink: 0.6 };
const PEN = 3.3;
const Z = 70; // half the width of a boat
const BAMBOO = '#D9C27A';

const xs = (half: number, step: number): number[] => Array.from({ length: Math.floor((half * 2) / step) + 1 }, (_, i) => -half + i * step);

/** Bamboo with its knots. */
function bamboo(p: Pile, a: V3, b: V3, r: number, color = BAMBOO): void {
  p.rod(a, b, r, r * 0.9, color, 7);
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 46));
  const at = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  for (let i = 1; i < n; i++) p.rod(at(i / n), at(i / n + 0.03 / n + 0.004), r * 1.16, r * 1.16, '#B99F5C', 7, FLAT);
}

// ---------------------------------------------------------------- hulls

interface Paint { planks: readonly [string, string]; stripe: string; bow: string; rail: string; deck: string; seam: string }

/** Point on the near side of a hull: x along the boat, y below the deck. */
type Side = (x: number, y: number, off?: number) => { at: V3; turn: number };

/** A trading boat, `half` its length, with the bow at +x. `sink` is where the water stands. */
function hull(p: Pile, half: number, sink: number, paint: Paint): Side {
  const L = half - 1;
  const ring = curveRim(([
    [-1, 0.06], [-0.975, 0.66], [-0.84, 0.92], [-0.4, 1], [0.2, 1], [0.6, 0.93], [0.85, 0.68], [0.97, 0.32], [1, 0],
    [0.97, -0.32], [0.85, -0.68], [0.6, -0.93], [0.2, -1], [-0.4, -1], [-0.84, -0.92], [-0.975, -0.66],
  ] as const).map(([x, z]) => [x * L, z * Z] as const), 64);
  const lean = (y: number) => 1 - 0.13 * Math.min(1.3, Math.max(0, (-y - 14) / (sink - 14)));
  const gap = (sink - 24) / 3;
  const rows: { y: number; k?: number; out?: number }[] = [{ y: -sink - 16, k: lean(-sink - 16) }, { y: -sink + 5, k: lean(-sink + 5) }];
  for (let i = 0; i < 3; i++) for (const y of [-sink + 8 + i * gap, -sink + 8 + (i + 1) * gap - 1.6]) rows.push({ y, k: lean(y) });
  rows.push({ y: -15 }, { y: -14, out: 5 }, { y: -4, out: 5 }, { y: -0.8, out: 2 }, { y: 0, out: -3 });
  const tones = ['#7A4B63', C.cream, paint.planks[0], C.ink, paint.planks[1], C.ink, paint.planks[0], C.ink, paint.rail, paint.rail, paint.deck, paint.deck, paint.deck];
  const red = (j: number) => (ring[j]!.x + ring[(j + 1) % ring.length]!.x) / 2 > L * 0.6;
  p.add(stack(ring, rows, (i, j) => (i >= 2 && i <= 7 && red(j) ? paint.bow : tones[Math.max(0, i)] ?? paint.deck)), null);

  const near = ring.filter((q) => q.nz > 0.02).sort((a, b) => a.x - b.x);
  const side: Side = (x, y, off = 0) => {
    const i = Math.max(1, near.findIndex((q) => q.x >= x));
    const [a, b] = [near[i - 1]!, near[i]!];
    const u = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x || 1)));
    const m = (k: keyof Rim) => a[k] + (b[k] - a[k]) * u;
    const k = lean(y);
    return { at: [m('x') * k + m('nx') * off, y, m('z') * k + m('nz') * off], turn: Math.atan2(m('nx'), m('nz')) };
  };

  // Planks of the deck.
  for (let z = -48; z <= 50; z += 16) {
    const w = L * (0.97 - 0.36 * (Math.abs(z) / 60) ** 3);
    p.box([0, 0.3, z], [w * 2 - 14, 0.3, 1.5], paint.seam, FLAT);
    for (let x = -w + 50 + ((z + 48) % 32) * 2.4; x < w - 20; x += 96) p.box([x, 0.35, z + 8], [1.5, 0.3, 15], paint.seam, FLAT);
  }
  // A smile under the eye, and a blush.
  const grin = [0, 0.25, 0.5, 0.75, 1].map((u): V3 => side(L * (0.66 + 0.13 * u), -sink + 24 - Math.sin(u * Math.PI) * 9, 1.4).at);
  p.tube(grin, 2, C.ink, 8, 5, FLAT);
  const cheek = side(L * 0.63, -sink + 30, 0.5);
  p.at(cheek.at, [0.1, cheek.turn, 0], [9, 5.5, 2.4], () => p.ball([0, 0, 0], 1, '#FFB3B8', 0, FLAT));
  ripples(p, [0, -sink, 0], half, Z * 0.94);
  return side;
}

/** Eyeball on the bow; the pupil is laid on it every frame. */
function eye(p: Pile, side: Side, x: number, y: number, r: number): THREE.Matrix4 {
  const { at, turn } = side(x, y, 1);
  p.at(at, [-0.12, turn, 0], 1, () => {
    p.ball([0, 0, 0], [r, r, 5], '#FFFFFF', 2, { ink: 0.9 });
    p.at([0, r * 0.55, 1], [0, 0, 0], 1, () => p.tube([[-r * 1.02, r * 0.1, 3], [0, r * 0.72, 5], [r * 1.02, r * 0.1, 3]], 2.4, C.ink, 7, 5, FLAT));
  });
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, turn, 0, 'YXZ')), new THREE.Vector3(r / 18, r / 18, 1))
    .multiply(new THREE.Matrix4().makeTranslation(0, -1.5, 5));
}

/** Old tyre hung over the side. */
function tyre(p: Pile, side: Side, x: number): void {
  const { at, turn } = side(x, -40, 4);
  p.at(at, [-0.12, turn, 0], 1, () => {
    p.add(new THREE.TorusGeometry(14, 5.6, 7, 16), '#7C6A8E');
    p.box([0, 25, 0], [2.4, 24, 2.4], '#F6E3B4', THIN);
  });
}

// ---------------------------------------------------------------- the soft platforms

/** Striped cloth, 240 wide. */
function awning(p: Pile): void {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 24;
    const c = i % 2 ? '#FFF6E4' : '#F2607A';
    p.box([x, -5, -7], [24, 10, 132], c);
    p.ball([x, -14, 58], [11.8, 13, 2.6], c, 1);
  }
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) p.ball([d * 119, -13, 46 - i * 22], [2.4, 11, 11], i % 2 ? '#F2607A' : '#FFF6E4', 0);
  p.box([0, 0.2, 48], [236, 0.4, 2.4], '#FFDD6B', FLAT);
}

/** Thatch of water-palm leaves, 160 wide. */
function thatch(p: Pile): void {
  const ring = boxRim(80, -66, 58, 14, xs(62, 7), 12, 3);
  const jag = (q: Rim) => 5 * Math.sin(q.x * 1.9 + q.z * 1.3) - 3 * Math.sin(q.x * 0.6);
  const straw = ['#F3CF82', '#E8BC66', '#F9DD9A'];
  p.add(stack(ring, [
    { y: (q) => jag(q) - 27, out: 5 }, { y: (q) => jag(q) - 25, out: 9 }, { y: -12, out: 5 }, { y: -10, out: 6.5 }, { y: -2, out: 1.5 }, { y: 0, out: -4 },
  ], (i, j) => (i >= 4 ? '#F9DD9A' : i === 2 ? '#C99A4C' : straw[(j * 2 + i) % 3]!)), null);
  for (const z of [-40, -4, 34]) p.box([0, 0.3, z], [150, 0.5, 4], '#D9A851', FLAT);
  for (const x of [-52, 0, 52]) p.box([x, 0.5, -4], [3.4, 0.5, 112], '#D9A851', FLAT);
}

/** Market umbrella with a flat crown, 160 wide. */
function umbrella(p: Pile): void {
  const n = 40;
  const ring = curveRim(Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2) * 79, Math.sin((i / 16) * Math.PI * 2) * 62 - 3] as const), n);
  const tones = ['#5CC7BE', '#FFF6E4', '#FF9A5A', '#FFF6E4', '#C9A6F0', '#FFF6E4', '#5CC7BE', '#FFF6E4'];
  const scallop = (q: Rim) => -17 - 9 * Math.abs(Math.sin(q.s * Math.PI * 8));
  p.add(stack(ring, [{ y: scallop, out: 0 }, { y: scallop, out: 3 }, { y: -8, out: 3 }, { y: -1.5, out: 1.5 }, { y: 0, out: -4 }], (_i, j) => tones[Math.floor((j / n) * 8)]!), null);
  p.disc([0, 0.3, -3], 13, 10, '#FFDD6B', 14);
}

/** Round woven tray, `rx` by `rz`, its rim just below the weave. */
function tray(p: Pile, rx: number, rz: number, cz: number): void {
  const ring = curveRim(Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2) * rx, Math.sin((i / 16) * Math.PI * 2) * rz + cz] as const), 36);
  p.add(stack(ring, [
    { y: -11, k: 0.8 }, { y: -12, out: -2 }, { y: -9, out: 2 }, { y: -2, out: 2 }, { y: 0, out: -2 }, { y: 0, k: 0.86 }, { y: 0, k: 0.68 }, { y: 0, k: 0.5 }, { y: 0, k: 0.32 }, { y: 0, k: 0.15 },
  ], (i, j) => (i < 1 ? '#C48F4E' : i < 5 ? '#E3AE62' : (i + (j >> 1)) % 2 ? '#FBE3AE' : '#F0C983')), null);
}

const string = (p: Pile, x: number, z: number, y: number): void => p.rod([x, -9, z], [x, y, z], 0.9, 0.9, '#8A6A78', 4, FLAT);

// ---------------------------------------------------------------- models

function bigBoat(p: Pile, signs: Signs, name: number): THREE.Matrix4 {
  const side = hull(p, 270, 80, { planks: ['#C98552', '#B9744A'], stripe: '#FFF0D0', bow: '#EE5C70', rail: '#E9B06A', deck: '#F6D9A4', seam: '#DDB273' });
  for (const x of [-205, -160]) tyre(p, side, x);
  // The board with the name, screwed to the planks.
  const b = side(-30, -47, 5);
  p.box([b.at[0], b.at[1], b.at[2]], [176, 40, 5], '#8FD0C6', {}, [-0.13, 0, 0]);
  signs.hang(name, [b.at[0], b.at[1] + 0.4, b.at[2] + 3.2], 168, 33, [-0.13, 0, 0]);

  // Cabin at the back, under the awning.
  p.box([0, 52, -58], [204, 104, 34], '#D99C66');
  for (let x = -86; x <= 86; x += 21.5) p.box([x, 52, -40.6], [1.6, 100, 0.6], '#BE8050', FLAT);
  p.box([-46, 60, -40], [62, 46, 4], '#8C5F78', THIN);
  for (const d of [-1, 1]) p.box([-46 + d * 21, 64, -37], [21, 40, 3], '#FFDD8E', THIN, [0, 0, d * 0.06]);
  p.box([-46, 36, -35], [70, 6, 10], '#F2C07C', THIN);
  p.box([44, 43, -40], [48, 84, 4], '#6FB9B2', THIN);
  p.box([44, 58, -37.5], [30, 30, 1.6], '#A9DED6', FLAT);
  p.ball([60, 40, -36], 3, '#FFDD6B', 0, THIN);
  for (const x of [-112, 112]) for (const z of [-60, -14]) bamboo(p, [x, 0, z], [x, 154, z], 5);
  p.at([0, 162, 0], [0, 0, 0], 1, () => awning(p));
  bananas(p, [-92, 146, -10], 34);
  bananas(p, [94, 146, -10], 29, '#C9DE6B');
  p.rod([20, 150, -14], [20, 134, -14], 1, 1, '#8A6A78', 4, FLAT);
  p.cyl([20, 112, -14], 8, 10, 20, '#FFE7A0', 10, { glow: 1 });
  p.cyl([20, 131, -14], 13, 5, 8, '#EE5C70', 10, THIN);

  // Wares along the far side of the deck.
  jar(p, [-226, 0, -34], 58, '#C9825A', '#E9B06A');
  jar(p, [-190, 0, -46], 44, '#8C6FB0', '#C9A6F0');
  basket(p, [-146, 0, -42], 25, 28);
  for (const [x, y, z, r] of [[-157, 22, -36, 12], [-137, 22, -34, 12.5], [-147, 36, -40, 11.5]] as const) cabbage(p, [x, y, z], r);
  sack(p, [150, 0, -44], 42);
  sack(p, [190, 0, -40], 36, '#FFDFA6');
  pumpkin(p, [221, 0, -26], 16);
  return eye(p, side, 222, -40, 21);
}

function melonBoat(p: Pile): THREE.Matrix4 {
  const side = hull(p, 180, 60, { planks: ['#58BDB4', '#46A9A6'], stripe: '#FFF0D0', bow: '#FF8A6B', rail: '#FFD27A', deck: '#F8E0B0', seam: '#DFBB7E' });
  tyre(p, side, -120);
  const rnd = rng(2);
  for (const [x, n] of [[-124, 4], [84, 3]] as const) {
    for (let l = 0; l < 2; l++) for (let i = 0; i < n - l; i++) melon(p, [x + (i + l / 2) * 33 - 20, l * 26, -44 + l * 3], 18.5, rnd(-0.5, 0.5) + i);
  }
  melon(p, [-150, 0, -14], 15, 0.6);
  for (const x of [-68, 68]) for (const z of [-56, -14]) bamboo(p, [x, 0, z], [x, 136, z], 4.4);
  p.at([0, 148, 0], [0, 0, 0], 1, () => thatch(p));
  // Half a melon hung up as the shop sign.
  p.rod([0, 128, -8], [0, 100, -8], 1, 1, '#8A6A78', 4, FLAT);
  p.at([0, 100, -8], [0, 0, 0], 1, () => {
    const half = (r: number, z: number, c: string, look?: Look) => p.sheet([0, 0, z], (s) => { s.moveTo(-r, 0); s.absarc(0, 0, r, Math.PI, Math.PI * 2, false); s.lineTo(-r, 0); }, c, look ?? FLAT, 10);
    p.at([0, 0, 0], [0, 0, 0], 1, () => { const g = new THREE.CylinderGeometry(25, 25, 8, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2); p.add(g, '#4FA65B'); p.box([0, -1, 0], [50, 2, 8], '#4FA65B'); });
    half(22.5, 4.4, '#F4FBE0');
    half(20, 4.8, '#F2607A');
    for (const [x, y] of [[-10, -6], [0, -11], [10, -6], [-4, -4], [5, -3]] as const) p.ball([x, y, 5], [1.6, 2.4, 0.8], C.ink, 0, FLAT);
  });
  return eye(p, side, 142, -31, 17);
}

function pineBoat(p: Pile): THREE.Matrix4 {
  let where = new THREE.Matrix4();
  // Bow to the left: this one looks back at the others.
  p.at([0, 0, 0], [0, 0, 0], [-1, 1, 1], () => {
    const side = hull(p, 180, 60, { planks: ['#F7BE55', '#EBA544'], stripe: '#FFF0D0', bow: '#7E8FE0', rail: '#FFE3A0', deck: '#F6D9A4', seam: '#DDB273' });
    tyre(p, side, -118);
    where = eye(p, side, 142, -31, 17);
  });
  for (const [x, y, z, h] of [[-104, 0, -48, 34], [-80, 0, -46, 36], [-92, 0, -24, 32], [-128, 0, -34, 31]] as const) pineapple(p, [x, y, z], h, (x + 104) * -0.004);
  jar(p, [92, 0, -46], 54, '#C9825A', '#F2C07C');
  jar(p, [126, 0, -36], 42, '#5E9DB8', '#A6E3F4');
  basket(p, [58, 0, -46], 20, 22);
  for (const [x, y, z] of [[50, 18, -42], [64, 18, -40], [57, 28, -46]] as const) dragonfruit(p, [x, y, z], 9);
  p.cyl([0, 0, -22], 26, 22, 9, '#A6B4CC', 14);
  p.rod([0, 0, -22], [0, 140, -14], 5, 4.4, '#FFF6E4', 8);
  for (const d of [-1, 1]) p.rod([0, 112, -14], [d * 52, 134, -10], 1.8, 1.8, '#C3B2D6', 5, THIN);
  p.at([0, 148, 0], [0, 0, 0], 1, () => umbrella(p));
  return new THREE.Matrix4().makeScale(-1, 1, 1).multiply(where).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
}

const TRAY = 285;
const ROPE = 482; // height of the rope the basket hangs on
const ROPE_Z = -48;

/** Everything that never moves: the fruit poles and the rope. */
function poles(p: Pile): void {
  for (const d of [-1, 1]) {
    p.at([d * 310, TRAY, 0], [0, 0, 0], 1, () => {
      bamboo(p, [d * -4, WATER - TRAY - 20, -26], [0, -8, -20], 7.5);
      for (const q of [-1, 1]) bamboo(p, [0, -66, -21], [q * 46, -10, -12], 3.6);
      ripples(p, [d * -4, WATER - TRAY, -26], 16, 9);
      tray(p, 79, 62, -4);
      if (d < 0) {
        for (const [x, z, y] of [[-52, 26, -24], [-16, 38, -40], [22, 34, -22], [54, 22, -30]] as const) string(p, x, z, y);
        pineapple(p, [-52, -22, 26], 36, 0, true);
        dragonfruit(p, [-16, -70, 38], 13);
        bananas(p, [22, -20, 34], 30);
        melon(p, [54, -64, 22], 17, 0.4);
      } else {
        for (const [x, z, y] of [[-54, 24, -26], [-20, 36, -22], [16, 38, -44], [52, 24, -22]] as const) string(p, x, z, y);
        cabbage(p, [-54, -52, 24], 16);
        // Onions on a string, a pumpkin, chillies.
        for (let i = 0; i < 4; i++) p.ball([-20 + (i % 2 ? 5 : -5), -26 - i * 11, 36], [8.4, 7.6, 8.4], i % 2 ? '#C77FC0' : '#E2A2DA', 1);
        pumpkin(p, [16, -72, 38], 16);
        for (let i = 0; i < 5; i++) p.rod([52 + (i - 2) * 5, -22, 24], [52 + (i - 2) * 9, -46 + Math.abs(i - 2) * 3, 26], 3.6, 0.6, i % 2 ? '#F2506B' : '#FF7A5C', 5);
        p.ball([52, -21, 24], [11, 4.5, 6], '#6CBF66', 0);
      }
    });
    const x = d * 478;
    bamboo(p, [x + d * 26, WATER - 20, -118], [x, ROPE + 20, ROPE_Z - 6], 8, '#C9CF8A');
    ripples(p, [x + d * 26, WATER, -118], 18, 9);
    p.rod([x, ROPE, ROPE_Z], [x + d * 330, WATER - 6, -330], 1.4, 1.4, '#CDB391', 4, FLAT);
    p.add(new THREE.TorusGeometry(10.5, 3, 5, 10).rotateX(Math.PI / 2).translate(x, ROPE, ROPE_Z - 5), '#F6E3B4', THIN);
    p.sheet([x, ROPE + 18, ROPE_Z - 4], (s) => { s.moveTo(0, 0); s.quadraticCurveTo(22, 14, 50, 2); s.quadraticCurveTo(28, -6, 0, -26); }, d < 0 ? '#F2607A' : '#5CC7BE', { ink: 0, sway: (u) => u * 0.09 });
  }
  p.rod([-478, ROPE, ROPE_Z], [478, ROPE, ROPE_Z], 2.3, 2.3, '#B98F66', 5, THIN);
}

function glider(p: Pile): void {
  tray(p, 79, 54, -2);
  p.at([0, 0, -2], [0, 0, 0], [1, 1, 0.68], () => {
    p.lathe([[0, -62], [38, -61], [50, -52], [64, -30], [68, -10]], '#DFA658', 22);
    p.lathe([[55.5, -45], [61.5, -36], [65, -30], [59, -39]], '#B97F3E', 22, FLAT);
    p.lathe([[66.4, -22], [69, -14], [68, -12], [66, -20]], '#B97F3E', 22, FLAT);
  });
  // A stowaway looks out from under the lid.
  p.at([-14, -22, 45], [0.05, -0.1, 0], 1, () => {
    p.ball([0, 0, 0], [15, 13.5, 10], '#FFE07A', 1);
    for (const d of [-1, 1]) {
      p.ball([d * 5.6, 1.6, 9.2], [1.9, 2.5, 1], C.ink, 0, FLAT);
      p.ball([d * 9.6, -2.6, 7.4], [2.6, 1.7, 1], '#FFA3A8', 0, FLAT);
    }
    p.rod([0, -1.6, 9], [0, -2.6, 14.5], 3, 0.5, '#FF9A4D', 5, THIN);
  });
  const top = ROPE - 390;
  for (const d of [-1, 1]) for (const z of [-34, 14]) p.rod([d * 66, -2, z], [d * 4, top - 12, ROPE_Z], 1.6, 1.6, '#B98F66', 4, THIN);
  p.box([0, top - 4, ROPE_Z + 5], [9, 30, 2.6], '#8FA3C9', THIN);
  p.add(new THREE.CylinderGeometry(13, 13, 5, 14).rotateX(Math.PI / 2).translate(0, top + 13, ROPE_Z), '#FFDD6B');
  p.add(new THREE.CylinderGeometry(5, 5, 8, 10).rotateX(Math.PI / 2).translate(0, top + 13, ROPE_Z), '#EE5C70', FLAT);
}

// ---------------------------------------------------------------- moving them

interface Boat { group: THREE.Group; plat: number; eye: THREE.Matrix4; beat: number }

export function* createBoats(signs: Signs): Slow<{ root: THREE.Group; still: THREE.Object3D; update(t: number, s: State): void }> {
  const root = new THREE.Group();
  const model = (draw: (p: Pile) => void): THREE.Mesh => {
    const p = new Pile();
    draw(p);
    return p.build(PEN, C.ink, true, true);
  };
  const name = signs.cell(320, 66, (g) => {
    g.fillStyle = '#FFF6E0';
    g.fillRect(0, 0, 320, 66);
    letters(g, 'GHE DÌ BẢY', 160, 37, 50, 290, '#D2475F');
  });
  const boats: Boat[] = [];
  for (const [i, draw] of [bigBoat, melonBoat, pineBoat].entries()) {
    let at = new THREE.Matrix4();
    const group = new THREE.Group();
    group.add(model((p) => { at = i ? (draw as typeof melonBoat)(p) : bigBoat(p, signs, name); }));
    if (!i) group.add(signs.build());
    root.add(group);
    boats.push({ group, plat: i, eye: at, beat: 0.9 + i * 0.17 });
    yield;
  }
  const still = model(poles);
  yield;
  const lift = model(glider);
  yield;
  root.add(still, lift);

  // The pupils follow whoever fights nearby.
  const dot = new Pile();
  dot.round = true;
  dot.ball([0, 0, 0], [10.5, 11, 2.4], C.ink, 1, FLAT);
  dot.ball([-3.4, 4, 2], [3.4, 3.6, 1.2], '#FFFFFF', 0, FLAT);
  const pupils = new THREE.InstancedMesh(dot.build(0).geometry, still.material, boats.length);
  pupils.frustumCulled = false;
  root.add(pupils);
  const look = boats.map(() => new THREE.Vector2());
  const m = new THREE.Matrix4();
  const slide = new THREE.Matrix4();

  return {
    root,
    still,
    update(t, s) {
      boats.forEach((b, i) => {
        const q = s.plats[b.plat]!;
        const x = (q.x0 + q.x1) / 2;
        b.group.position.set(x, -q.y, 0);
        b.group.rotation.x = Math.sin(t * b.beat + i * 2.1) * 0.022;
        let best = 1e9;
        let [dx, dy] = [0, 0];
        for (const f of s.fighters) {
          const [u, v] = [f.x - x - b.eye.elements[12]!, q.y - f.y + 80];
          const far = Math.hypot(u, v);
          if (far >= best) continue;
          best = far;
          [dx, dy] = [u / (far + 60), v / (far + 60)];
        }
        const l = look[i]!;
        l.x += (dx * 6.4 - l.x) * 0.08;
        l.y += (dy * 6 - l.y) * 0.08;
        b.group.updateMatrix();
        pupils.setMatrixAt(i, m.multiplyMatrices(b.group.matrix, b.eye).multiply(slide.makeTranslation(l.x, l.y, 0)));
      });
      pupils.instanceMatrix.needsUpdate = true;
      const q = s.plats[8]!;
      lift.position.set((q.x0 + q.x1) / 2, -q.y, 0);
    },
  };
}
