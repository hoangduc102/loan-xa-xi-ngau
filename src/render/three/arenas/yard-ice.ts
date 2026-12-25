// Home-made ground in the ice cream cave: slabs of clear ice, bars of ice cream on wafer, towers
// of them, and sandwich wafers for the soft ones.

import { C } from '../../contracts.ts';
import { rng } from '../../stage/kit.ts';
import { ball, cord, crest, face, relief, sauce, spot, stack, type Clay, type Rim, type V3 } from '../platforms-geo.ts';
import { FRONT, Paper, SLIM, hash, pieces, rim, type Plan } from './yard-kit.ts';

export function frozen(c: Clay, q: Plan): void {
  if (!q.h) wafer(c, q);
  else if (q.h < 100) floe(c, q);
  else bars(c, q);
}

/** Edge of a crust of ice: icicles, broad at the root and sharp at the tip. */
const melt = (seed: number, wide: number, low: number, long: number) => (p: Rim): number => {
  const y = low + 1.6 * Math.sin(p.x * 0.07 + p.z * 0.09);
  if (p.nz < 0.3) return y;
  const n = Math.floor(p.x / wide);
  const d = Math.min(1, Math.abs(p.x / wide - n - 0.4 - 0.2 * hash(n, seed + 7)) / 0.38);
  return y + long * (0.2 + 0.8 * hash(n, seed)) * (1 - d) ** 1.3;
};

function icicle(c: Clay, x: number, y: number, z: number, len: number, w: number): void {
  c.add('trim', cord([[x, y + 5, z], [x, y - len * 0.4, z], [x, y - len, z]], (u) => w * (1 - u) ** 0.8, '#DDF3FC', { n: 4, sides: 6 }));
}

/** Gloss and cracks on a frozen lid. */
function shine(p: Paper, hw: number, seed: number): void {
  for (const [i, x] of pieces(hw, 150, 14).xs.entries()) {
    const l = 20 + 26 * hash(i, seed);
    const z = i % 2 ? 26 : -36;
    p.floor(x - l, x + l * 0.5, z, z + 3.6, 0.4, '#FFFFFF');
    p.floor(x + l * 0.5 + 8, x + l * 0.5 + 16, z, z + 3.6, 0.4, '#FFFFFF');
  }
}

// ---- slab: clear ice with something frozen in it ----

const FLOES: readonly (readonly [string, string, string])[] = [['#CDEBFA', '#B4DEF4', '#9CCFEC'], ['#D9E4FC', '#C3D3F7', '#ACC0F0'], ['#CFF1EC', '#B6E4DD', '#9CD5CD'], ['#E9DDFB', '#D6C6F4', '#C2AEEA']];

function floe(c: Clay, q: Plan): void {
  const hw = q.hw - SLIM;
  const [a, b, d] = FLOES[q.v]!;
  const r = rng(q.v + 5);
  const chip = (p: Rim, k: number): number => 2.4 * Math.sin(p.x * 0.05 + k * 2 + q.v) + 1.6 * Math.sin(p.x * 0.13 + k);
  const body = stack(rim(hw, 20, 24), [
    { y: (p) => -58 + chip(p, 1), out: -16 }, { y: (p) => -50 + chip(p, 2), out: -3 }, { y: (p) => -34 + chip(p, 3), out: 0.6 }, { y: -4, out: -1 },
  ], (i) => [d, b, a][Math.max(0, Math.min(2, i))]!);
  c.add('body', body);
  const p = new Paper();
  // Light caught inside, and a star or a berry that has been in there for ever.
  for (const [i, x] of pieces(hw, 118, 12).xs.entries()) {
    const at = x + r(-14, 14);
    p.fan([[at - 12, -46, FRONT + 1], [at - 4, -46, FRONT + 1], [at + 12, -24, FRONT + 1], [at + 4, -24, FRONT + 1]], [0, 0, 1], '#F4FCFF');
    p.fan([[at + 2, -46, FRONT + 1], [at + 5, -46, FRONT + 1], [at + 21, -24, FRONT + 1], [at + 18, -24, FRONT + 1]], [0, 0, 1], '#F4FCFF');
    const [bx, by] = [at + 44, -37];
    if (bx > hw - 22) continue;
    if (i % 2) for (const [k, tone] of [[1.25, d], [1, '#FFB3C8']] as const) p.oval(bx, by, 8 * k, 7 * k, FRONT + 1 + k * -0.3 + 0.6, tone, 12);
    else for (const [k, tone] of [[1.3, d], [1, '#FFE59C']] as const) p.fan(Array.from({ length: 11 }, (_, j): V3 => {
      if (!j) return [bx, by, FRONT + 1.6 - k * 0.3];
      const g = ((j - 1) / 9) * Math.PI * 2 + 0.3;
      const s = (j % 2 ? 9 : 4.6) * k;
      return [bx + Math.cos(g) * s, by + Math.sin(g) * s, FRONT + 1.6 - k * 0.3];
    }), [0, 0, 1], tone);
  }
  // Snow on top.
  c.add('body', sauce(rim(hw, 20, 6), melt(q.v + 2, 40, 8, 9), 6.4, (i, _j, vi) => (i >= 5 ? '#F4FBFF' : vi >= 3 ? '#FFFFFF' : '#DCF1FB')));
  shine(p, hw, q.v);
  p.put(c);
  for (const x of pieces(hw, 58, 16).xs) {
    const at = x + r(-14, 14);
    icicle(c, at, -52, r(10, 30), r(10, 22), r(4, 6));
  }
}

// ---- bars of ice cream ----

interface Taste { tones: readonly [string, string, string]; chip: string; light: string }
const TASTES: readonly Taste[] = [
  { tones: ['#FFEFBC', '#FFE29A', '#F6CE78'], chip: '#FFFBE8', light: '#F4C35C' }, // durian
  { tones: ['#E6D9FB', '#D3C0F5', '#BDA6EA'], chip: '#A58CDA', light: '#F6F0FF' }, // taro
  { tones: ['#FFDDE6', '#FFC6D5', '#F7ABC1'], chip: '#EE8AA6', light: '#FFF3F6' }, // strawberry
  { tones: ['#DDF5E2', '#C3EBCD', '#A6DBB5'], chip: '#A9805E', light: '#F6FFF8' }, // mint and chocolate
];
const TIER = 140; // of the topmost bar; the ones below are taller and plainer
const LOWER = 187;

function bars(c: Clay, q: Plan): void {
  const hw = q.hw - SLIM;
  const p = new Paper();
  const r = rng(q.v * 3 + 5);
  const lump = (x: number, k: number): number => 3 * Math.sin(x * 0.03 + k * 1.7 + q.v) + 1.6 * Math.sin(x * 0.083 + k * 2.6);
  for (let t = 0, top = 0; top > -q.h; top -= t++ ? LOWER : TIER) {
    const f = TASTES[(q.v + t) % 4]!;
    const foot = top - (t ? LOWER : TIER);
    // Scooped, so it bulges unevenly, on a wafer.
    const body = stack(rim(hw, 26, t ? 40 : 22), [
      { y: foot + 28, out: -2 }, { y: (s) => top - 86 + lump(s.x, t + 1), out: (s) => 2 + lump(s.x, t + 2) * 0.4 }, { y: (s) => top - 54 + lump(s.x, t + 3), out: (s) => 1 + lump(s.x, t + 4) * 0.4 }, { y: top - 24, out: 0 }, { y: top - 4, out: -5 },
    ], (i) => [f.tones[2], f.tones[1], f.tones[0], f.tones[0]][Math.max(0, Math.min(3, i))]!);
    const on = relief(body);
    c.add('body', body);
    c.add('trim', stack(rim(hw, 14, 90), [
      { y: foot, out: -6 }, { y: foot + 1, out: 0 }, { y: foot + 8, out: 4 }, { y: foot + 15, out: 2.4 }, { y: foot + 22, out: 4 }, { y: foot + 29, out: 1 }, { y: foot + 31, out: -6 },
    ], (i) => (i < 2 ? '#DDAF77' : i % 2 ? '#F3CC94' : '#FBE0B4')));
    for (const x of pieces(hw, 30, 6).xs.slice(1)) p.rect(x - 15, foot + 15, 2.2, 25, FRONT + 4.6, '#DDAF77');
    if (t) {
      // Cream squeezed out from under the wafer above.
      c.add('trim', stack(rim(hw, 24, 12), [
        { y: (s) => top - melt(t, 44, 12, 20)(s), out: 2 }, { y: (s) => top - melt(t, 44, 12, 20)(s) * 0.6, out: 6 }, { y: top - 3, out: 5.6 }, { y: top + 2, out: 0 }, { y: top + 2, out: -8 },
      ], (i) => (i < 1 ? '#D5EEFA' : '#F6FCFF'), false, false));
    } else face(c, on, 0, -70, 27, q.v % 2 ? 'zz' : 'joy', C.ink, '#FF9DB4');
    for (let k = t < 3 ? Math.round(hw / 26) : 0; k > 0; k--) {
      const x = r(-hw + 20, hw - 20);
      const y = top - r(42, 100);
      if (!t && Math.abs(x) < 62) continue;
      c.add(k % 3 ? 'flat' : 'soft', ball(6, 4), k % 2 ? f.chip : f.light, [x, y, (on(x, y) ?? FRONT) - 0.4], [0, 0, r(-0.8, 0.8)], [r(4, 7), r(2.6, 4), 2]);
    }
    if (!t && q.v % 2) {
      const z = crest(on, 13, -78, 8);
      c.add('trim', cord([[9, -78, z], [11, -90, z + 2], [11, -104, z + 1]], (u) => 4.6 * (1 - u) ** 0.7, '#DDF3FC', { n: 5, sides: 6 }));
    }
    if (!t && q.v === 1) for (const [i, x] of pieces(hw, 46, 22).xs.entries()) {
      // Whoever crossed the taro while it was soft.
      if (Math.abs(x) < 80 || i % 5 > 2) continue;
      const y = i % 2 ? -88 : -66;
      c.add('flat', spot(on, x, y, 5.6, 4.4, 0, 0.6), f.chip);
      for (const d of [-1, 0, 1]) c.add('flat', spot(on, x + d * 4.8, y + 7 - Math.abs(d) * 1.4, 2, 2.2, 0, 0.6), f.chip);
    }
  }
  c.add('body', sauce(rim(hw, 26, 6), melt(q.v + 3, 42, 12, 24), 6.6, (i, _j, vi) => (i >= 5 ? '#ECF9FF' : vi >= 4 ? '#FFFFFF' : vi >= 3 ? '#DAF1FC' : '#C3E8F9')));
  shine(p, hw, q.v);
  p.put(c);
  if (q.h < 300) for (const x of pieces(hw, 92, 20).xs) icicle(c, x + r(-20, 20), -138, r(10, 34), r(10, 22), r(4, 6));
}

// ---- soft: cream between two wafers ----

const CREAMS: readonly (readonly [string, string])[] = [['#FFD0DE', '#F7ACC2'], ['#D2EFB6', '#ADD98A'], ['#DCCDF8', '#BBA5EC'], ['#FFEBB0', '#F2CF7C']];

function wafer(c: Clay, q: Plan): void {
  const [cream, dark] = CREAMS[q.v]!;
  const hw = q.hw - 1;
  const [back, front] = [-58, 40];
  const sheet = (y0: number, y1: number, half: number, tone: string, low: string) => c.add('body', stack(rim(half, 7, 90, front, back, 2), [{ y: y0, out: -3 }, { y: y0 + 1.2, out: 0 }, { y: y1 - 1.4, out: 0 }, { y: y1, out: -2 }], (i) => (i < 1 ? low : i > 2 ? '#FFEBC4' : tone)));
  sheet(-26, -18, hw - 2, '#EFC48C', '#D9A56C');
  c.add('trim', stack(rim(hw - 5, 12, 8, front, back), [
    { y: -19, out: -5 }, { y: -17, out: 1 }, { y: -13.6, out: (p) => 4 + 1.8 * Math.sin(p.x * 0.31 + 1) }, { y: -10.4, out: (p) => 2.6 + 1.4 * Math.sin(p.x * 0.31 + 1) }, { y: -8, out: -5 },
  ], (i) => (i < 1 ? dark : cream), false, false));
  sheet(-9.4, 0, hw, '#F8D5A0', '#E0AF76');
  const p = new Paper();
  for (const x of pieces(hw, 17).xs.slice(1)) {
    p.floor(x - 9.4, x - 7.6, back + 3, front - 2, 0.3, '#EBC08C');
    p.rect(x - 8.5, -4.8, 1.8, 6.4, front + 0.6, '#DBAA72');
    p.rect(x - 8.5, -22, 1.8, 5.4, front + 0.6, '#CB9760');
  }
  for (let z = back + 17; z < front - 6; z += 17) p.floor(-hw + 3, hw - 3, z, z + 1.8, 0.35, '#EBC08C');
  p.put(c);
  for (const [i, x] of pieces(hw, 48, 10).xs.entries()) icicle(c, x + 12 * hash(i, q.v), -24, 24, 8 + 9 * hash(i, 3), 3.8);
}

