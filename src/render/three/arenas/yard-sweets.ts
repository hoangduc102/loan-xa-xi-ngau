// Home-made ground in the cake countryside: sandwich cakes under icing, towers of them, and
// rolled wafers tied together for the soft ones.

import { C } from '../../contracts.ts';
import { ball, bow, cord, face, relief, sauce, skin, stack, type Clay, type P2, type V3 } from '../platforms-geo.ts';
import { FRONT, Paper, SLIM, along, bands, drips, hash, pieces, piping, rim, type Band, type Plan } from './yard-kit.ts';

interface Flavour { sponge: Band['tones']; cream: Band['tones']; lid: string; lip: string; side: string; low: string; slice: readonly [string, string, string] }
const FLAVOURS: readonly Flavour[] = [
  { sponge: ['#FBE3B4', '#F6D49A', '#EBC080'], cream: ['#FFFDF6', '#FFF6E8', '#F6E2D2'], lid: '#FFDCE6', lip: '#FFE9EF', side: '#FFC3D4', low: '#F9A6BE', slice: ['#EE7C92', '#FBA9B6', '#FFE7E4'] }, // strawberry
  { sponge: ['#DDF0B6', '#C8E69C', '#AED67F'], cream: ['#FFFDF0', '#FFF8DC', '#F0E6BC'], lid: '#FFF0BE', lip: '#FFF8DC', side: '#FFE59A', low: '#F3CD76', slice: ['#F0A94A', '#FFCF73', '#FFEDBE'] }, // pandan and mango
  { sponge: ['#EADDFB', '#D9C7F4', '#C2AAE8'], cream: ['#FFFDFF', '#FBF4FF', '#E6D9F2'], lid: '#F4ECFF', lip: '#FFFFFF', side: '#E2D2FA', low: '#CDB6F0', slice: ['#8C79C9', '#B3A3E3', '#E4DCFA'] }, // taro and blueberries
  { sponge: ['#EBCBA8', '#DFB68E', '#CDA078'], cream: ['#FFFDF6', '#FFF3E0', '#F2DDC2'], lid: '#CFF0E2', lip: '#E6FAF1', side: '#B4E4D1', low: '#93D0B9', slice: ['#8CC873', '#BDE59C', '#F3FBDD'] }, // coffee and mint, with kiwi
];

export function sweet(c: Clay, q: Plan): void {
  if (!q.h) sticks(c, q);
  else if (q.h < 100) thin(c, q);
  else tower(c, q);
}

const icing = (c: Clay, hw: number, f: Flavour, seed: number, long: number): void => c.add('body', sauce(rim(hw, 24, 6), drips(seed, 54, 11, long), 7,
  (i, _j, vi) => (i >= 5 ? f.lid : vi >= 4 ? f.lip : vi >= 2 ? f.side : f.low)));

/** Highlights on the icing and crumbs at the back, out of everybody's way. */
function garnish(c: Clay, hw: number, f: Flavour, seed: number): void {
  const p = new Paper();
  const { xs, w } = pieces(hw, 190, 10);
  xs.forEach((x, i) => {
    const l = w * (0.2 + 0.2 * hash(i, seed));
    p.floor(x - l, x + l * 0.4, 25, 28.4, 0.4, '#FFFFFF');
    p.floor(x + l * 0.4 + 9, x + l * 0.4 + 17, 25, 28.4, 0.4, '#FFFFFF');
  });
  p.put(c);
  for (const x of pieces(hw, 150, 20).xs) for (const k of [0, 1, 2]) {
    c.add('flat', cord([[-5, 0, 0], [5, 0, 0]], 2.3, [f.slice[0], '#FFFFFF', '#FFD97A'][k]!, { n: 1, sides: 4 }), null, [x + (k - 1) * 26 + 14 * hash(k + x, seed), 1, -66 + 22 * hash(x, k)], [0, 3 * hash(x + k, 2), 0]);
  }
}

/** Fruit laid into the cream, cut through with the cake. */
function slices(p: Paper, hw: number, y: number, r: number, wide: number, f: Flavour, skip = 0): void {
  for (const x of pieces(hw, wide, 26).xs) {
    if (Math.abs(x) < skip) continue;
    [1.18, 1, 0.8, 0.42].forEach((k, i) => p.oval(x, y, r * k * 1.1, r * k, FRONT + 5 + i * 0.6, i ? f.slice[i - 1]! : C.ink));
  }
}

function thin(c: Clay, q: Plan): void {
  const f = FLAVOURS[q.v]!;
  const hw = q.hw - SLIM;
  c.add('body', bands(rim(hw, 22, 34), 4, [{ h: 24, out: 2, tones: f.sponge }, { h: 10, out: 4.5, tones: f.cream }, { h: 22, out: 2, tones: f.sponge }], q.v, 1.2));
  icing(c, hw, f, q.v + 3, 13);
  garnish(c, hw, f, q.v);
}

const TIER = 140; // of the topmost cake; the ones below are taller and plainer, few ever see them
const LOWER = 187;

function tower(c: Clay, q: Plan): void {
  const hw = q.hw - SLIM;
  const cream = (t: number) => FLAVOURS[(q.v + t * 2) % 4]!;
  const p = new Paper();
  for (let t = 0, top = 0; top < q.h; top += t++ ? LOWER : TIER) {
    const f = cream(t);
    const rest = (t ? LOWER : TIER) - 77;
    const body = bands(rim(hw, 24, t ? 62 : 40), top + 4, [{ h: 46, out: 2, tones: f.sponge }, { h: 27, out: 4, tones: f.cream }, { h: rest, out: 2, tones: f.sponge }], q.v + t);
    c.add('body', body);
    if (t < 3) slices(p, hw, -top - 64, 10.5, 58, f);
    if (t) {
      // The next cake down, with its own icing running over the edge.
      const low = drips(q.v + t, 58, 13, 18);
      c.add('trim', stack(rim(hw, 24, 12), [
        { y: (r) => -top - low(r), out: 3 }, { y: (r) => 3 - top - low(r), out: 6.6 }, { y: -top + 1, out: 6.6 }, { y: -top + 5, out: 3 }, { y: -top + 6, out: -4 },
      ], (i) => [f.low, f.side, f.lip, f.lip][Math.max(0, i)]!, false, false));
    } else face(c, relief(body), 0, -103, 25, q.v % 2 ? 'joy' : 'zz', C.ink, '#FF9DB4');
  }
  p.put(c);
  icing(c, hw, cream(0), q.v, 17);
  garnish(c, hw, cream(0), q.v);
  if (q.h < 300) c.add('trim', piping(hw + 1, -q.h + 7, 30, 9, '#FFFDF6', '#F0DDD0'));
}

// ---- soft ----

const TIES: readonly (readonly [string, string])[] = [['#FFB9CA', '#F79DB4'], ['#C6E8AA', '#A9D58C'], ['#D6C6F5', '#BDA9E8'], ['#C3E6F4', '#9FD0E6']];

/** Once around all three wafers, y and z. */
const LOOP: readonly P2[] = [[1, -27], [1, 0], [1, 27], [-4, 38], [-13, 41], [-21, 38], [-26, 27], [-26, 0], [-26, -27], [-13, -41]];

/** Rolled wafers, dipped at both ends and tied up like a present. */
function sticks(c: Clay, q: Plan): void {
  const [ribbon, dark] = TIES[q.v]!;
  const R = 12.2;
  const xs = along(q.hw, 10);
  const n = xs.length;
  for (const z of [27, 0, -27]) {
    c.add(z > 0 ? 'body' : 'soft', skin(n, 8, (i, j, v) => {
      const end = Math.min(i, n - 1 - i);
      const r = (end ? R : R * 0.72) + (end > 0 && end < 3 ? 0.8 : 0);
      const a = (j / 8 + 0.5) * Math.PI * 2;
      // The stripes wind around: every row is slanted, but for the ends.
      v.set(xs[i]! + (j - 4) * 4.6 * [0, 0.25, 0.6, 1][Math.min(3, end)]!, -R - 0.4 + Math.sin(a) * r, z + Math.cos(a) * r);
    }, (i) => (i < 0 || i >= n - 1 ? '#FFF2D6' : i < 3 || i > n - 5 ? '#D9AC90' : i % 4 < 2 ? '#FFEBC2' : '#F6CF95')));
  }
  const spots = pieces(q.hw, 180).xs;
  spots.forEach((x, i) => {
    const at = spots.length === 1 ? q.hw * 0.4 : x;
    const loop = LOOP.map(([y, z]): V3 => [at, y, z]);
    c.add('trim', cord(loop, 5.4, ribbon, { loop: true, n: 20, sides: 5, flat: 0.3, side: [1, 0, 0] }));
    if (i === 0 || i === spots.length - 1) bow(c, [at, -R + 1, 44], [0, 0, 0], 0.5, ribbon, dark, 20);
  });
  for (const d of [-1, 1]) for (let k = 0; k < 3; k++) c.add('flat', ball(5, 3), ['#FFFFFF', ribbon, '#FFE08A'][k]!, [d * (q.hw - 9 - k * 7), -9 - (k % 2) * 7, 27 + R - 0.6], [0, 0, 0], [2.4, 1.6, 1.4]);
}

