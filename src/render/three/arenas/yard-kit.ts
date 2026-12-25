// Tools for the ground of home-made arenas. Every platform is modelled around the middle of its
// walking surface, for whatever width the builder chose: repeated pieces fill the width, so
// nothing is ever stretched.

import * as THREE from 'three';
import { boxRim, stack, type Clay, type Rim, type Row, type V3 } from '../platforms-geo.ts';

export const BACK = -88;
export const FRONT = 46;
/** Rims and drips stick out a little; the model starts this much further in to make up for it. */
export const SLIM = 4;

export interface Plan {
  hw: number; // half the width
  h: number; // 0 soft, 60 slab, 140 block, 700 all the way down
  v: number; // 0..3, so that platforms of one size differ
}

/** Equal pieces about `wide` wide that fill the width from edge to edge: their middles. */
export function pieces(hw: number, wide: number, gap = 0): { xs: number[]; w: number } {
  const n = Math.max(1, Math.round(((hw - gap) * 2) / wide));
  const w = ((hw - gap) * 2) / n;
  return { w, xs: Array.from({ length: n }, (_, i) => gap - hw + (i + 0.5) * w) };
}

/** Points along the front, `step` apart. */
export const along = (hw: number, step: number): number[] => {
  const n = Math.ceil((hw * 2) / step);
  return Array.from({ length: n + 1 }, (_, i) => -hw + (i * hw * 2) / n);
};

export const rim = (hw: number, r: number, step: number, front = FRONT, back = BACK, arc = 3): Rim[] => boxRim(hw, back, front, r, along(hw, step), 2, arc);

export const hash = (n: number, seed: number): number => {
  const r = Math.sin(n * 12.9898 + seed * 4.1) * 43758.5453;
  return r - Math.floor(r);
};

/** Low edge of something poured over the front: a soft wave with a drip every `wide`. */
export const drips = (seed: number, wide: number, low: number, long: number) => (p: Rim): number => {
  const y = low + 1.5 * Math.sin(p.x * 0.07 + p.z * 0.09);
  if (p.nz < 0.3) return y;
  const n = Math.floor(p.x / wide);
  const d = Math.min(1, Math.abs(p.x / wide - n - 0.4 - 0.2 * hash(n, seed + 7)) / 0.38);
  return y + long * (0.15 + 0.85 * hash(n, seed)) * (1 - d ** 2.6) ** 1.5;
};

/** Pointed tufts of uneven length: grass, straw. */
export const tufts = (seed: number, low: number, long: number, wide: number) => (p: Rim): number => {
  const u = p.x / wide + p.z / wide;
  const n = Math.floor(u);
  return low + long * (0.35 + 0.65 * hash(n, seed)) * (1 - Math.abs((u - n) * 2 - 1)) ** 0.8;
};

export interface Band { h: number; out: number; tones: readonly [upper: string, main: string, lower: string] }

/** Layers on top of each other, from y = -top down. Their seams run in gentle waves. */
export function bands(ring: readonly Rim[], top: number, list: readonly Band[], seed: number, wave = 2.4): THREE.BufferGeometry {
  const rows: Row[] = [];
  const tones: string[] = [];
  let y = top;
  list.forEach(({ h, out, tones: [a, b, c] }, k) => {
    const last = k === list.length - 1;
    const at = (u: number) => (p: Rim): number => {
      const seam = (n: number) => (n === 0 || (last && n > k) ? 0 : wave * Math.sin(p.x * 0.021 + n * 2.3 + seed) + wave * 0.4 * Math.sin(p.x * 0.06 + n));
      return -(y0 + h * u + seam(k) * (1 - u) + seam(k + 1) * u);
    };
    const y0 = y;
    for (const [u, o] of [[0.02, out - 2], [0.2, out], [0.8, out], [0.98, out - 2]] as const) rows.push({ y: at(u), out: o });
    tones.push(a, b, c, c);
    y += h;
  });
  rows.push({ y: -y, out: -10 });
  return stack(ring, rows, (i) => tones[Math.max(0, i)] ?? tones[tones.length - 1]!, false, true);
}

/** Icing piped along the front: a string of round dabs, `wide` apart. */
export function piping(hw: number, y: number, wide: number, r: number, light: string, dark: string): THREE.BufferGeometry {
  const w = pieces(hw, wide).w;
  const bulge = (p: Rim): number => Math.abs(Math.sin((Math.PI * (p.x + hw)) / w)) ** 0.6;
  return stack(rim(hw, 12, w / 6), [
    { y: (p) => y - r * (0.3 + 0.7 * bulge(p)), out: -3 }, { y: (p) => y - r * 0.6 * bulge(p), out: (p) => 1 + r * 0.6 * bulge(p) }, { y, out: (p) => 1 + r * 0.8 * bulge(p) },
    { y: (p) => y + r * 0.6 * bulge(p), out: (p) => 1 + r * 0.55 * bulge(p) }, { y: (p) => y + r * (0.3 + 0.7 * bulge(p)), out: -3 },
  ], (i) => (i < 1 ? dark : light), false, false);
}

/**
 * Paper cut-outs without thickness: windows, planks, stripes. Hundreds of them make one cheap
 * part, and their outline is simply a bigger one underneath.
 */
export class Paper {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly c: number[] = [];
  private readonly color = new THREE.Color();

  /** Flat shape with its corners in counterclockwise order. */
  fan(pts: readonly V3[], normal: V3, color: string): void {
    this.color.set(color);
    for (let i = 1; i < pts.length - 1; i++) for (const q of [pts[0]!, pts[i]!, pts[i + 1]!]) {
      this.p.push(...q);
      this.n.push(...normal);
      this.c.push(this.color.r, this.color.g, this.color.b);
    }
  }

  /** Facing the viewer, centred on x, y. */
  rect(x: number, y: number, w: number, h: number, z: number, color: string): void {
    this.fan([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], [0, 0, 1], color);
  }

  /** The same with ends: round at the top (`arch`), or all corners cut (`cut`). */
  arch(x: number, y: number, w: number, h: number, z: number, color: string, rise = w * 0.42): void {
    const top = Array.from({ length: 9 }, (_, i): V3 => [x + Math.cos((i / 8) * Math.PI) * (w / 2), y + h / 2 + Math.sin((i / 8) * Math.PI) * rise, z]);
    this.fan([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], ...top], [0, 0, 1], color);
  }

  oval(x: number, y: number, rx: number, ry: number, z: number, color: string, seg = 14): void {
    this.fan(Array.from({ length: seg }, (_, i): V3 => [x + Math.cos((i / seg) * Math.PI * 2) * rx, y + Math.sin((i / seg) * Math.PI * 2) * ry, z]), [0, 0, 1], color);
  }

  /** Lying on the ground. */
  floor(x0: number, x1: number, z0: number, z1: number, y: number, color: string): void {
    this.fan([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], color);
  }

  put(c: Clay): void {
    if (!this.p.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    c.add('flat', g);
  }
}
