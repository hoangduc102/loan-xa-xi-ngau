// The valley: one height map cut into steps along its contour lines, the way real terraces
// follow a mountain. Each step gets a flat top and an upright wall with a grass lip.

import * as THREE from 'three';
import { rng } from '../../stage/kit.ts';
import { canvasTexture, toonVertex } from '../kit.ts';
import { Floats, type Slow } from '../slices.ts';

export const FLOOR = -760; // valley floor; a lost fighter disappears before reaching it
const NEAR_D = 880; // distance from the eye to the first and the last row
const FAR_D = 6000;
const ROWS = 54;
const COLS = 116;
const EYE_Z = 1500;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (a: number, b: number, v: number): number => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Middle of the river. It springs from the waterfall and leaves on the right. */
export const river = (z: number): number => 880 + 330 * Math.sin((z + 3250) / 760) * ease(-3300, -2300, z) + 420 * ease(-2100, -700, z);

export const FALL_Z = -3330;

// Hills on top of the valley: x, z, width, depth, steps high.
const KNOLLS: readonly (readonly [number, number, number, number, number])[] = [
  [-1350, -2750, 640, 520, 4.2], // the village stands here
  [2350, -2450, 760, 560, 3.6], [-3300, -1900, 900, 700, 3.4], [-560, -3950, 760, 560, 3.8], [-2700, -3900, 900, 620, 4.4],
  [1950, -3950, 700, 560, 4.6], [3900, -3500, 1000, 800, 3.8], [-4700, -3300, 900, 900, 3.6], [4300, -1700, 900, 700, 3],
];

/** Height in steps. Steps -1 and below are river. */
function steps(x: number, z: number): number {
  const w = Math.abs(x - river(z));
  const back = ease(-1500, -4300, z);
  const bank = ease(90, 700, w);
  let h = -1.4 + 2.1 * ease(60, 330, w);
  h += (2.9 + 4.2 * back) * (1 - Math.exp(-((Math.max(0, w - 380) / (1700 - 250 * back)) ** 1.5)));
  h += 5.6 * ease(FALL_Z + 60, FALL_Z - 330, z) * (1 - 0.5 * ease(500, 2600, w)); // the head of the valley
  for (const [kx, kz, rx, rz, up] of KNOLLS) {
    const q = ((x - kx) / rx) ** 2 + ((z - kz) / rz) ** 2;
    if (q < 6) h += up * bank * Math.exp(-q);
  }
  h += bank * (0.6 * Math.sin(x / 330 + 1.4 * Math.sin(z / 430)) + 0.5 * Math.sin(z / 270 + x / 640) + 0.32 * Math.sin((x + z) / 170 + 2));
  return h;
}

/** Height of the top of a step. The steps in the valley are low, those up the slopes high. */
export const levelY = (k: number): number =>
  k < 0 ? FLOOR - 26 : k < 3 ? FLOOR + k * 34 : k < 6 ? FLOOR + 68 + (k - 2) * 62 : FLOOR + 316 + (k - 6) * 84;

/** Where something standing at (x, z) has its feet. */
export const landY = (x: number, z: number): number => levelY(Math.max(-1, Math.floor(steps(x, z))));

// Tops: young rice, ripe rice, water that mirrors the sky. Two tones each; a field drifts from one to the other.
const TOPS: readonly (readonly [string, string])[] = [
  ['#A9DC86', '#C4E58A'], ['#BFE9EC', '#CDEFE4'], ['#B9E27F', '#E8E38A'], ['#8FD08A', '#B4DF86'], ['#F2DF86', '#D3E388'], ['#C9EEF0', '#BFE8D8'],
  ['#A4DA8A', '#D6E58C'], ['#F6D980', '#F1E596'], ['#9AD592', '#BDE38C'],
];
const WATER = new THREE.Color('#A9DFEA');
// Bare earth in the valley, more and more grass further up.
const WALLS: readonly string[] = ['#E9CFA0', '#DDB588', '#D8AE80', '#D6B07E', '#C9B873', '#B5C26A', '#A2C766', '#95C763'];
const LIP = ['#7CC470', '#8CCB6C'];

export function* createLand(): Slow<THREE.Group> {
  const root = new THREE.Group();
  const top = new Floats();
  const topCol = new Floats();
  const topUv = new Floats();
  const wall = new Floats();
  const wallCol = new Floats();
  const wallNor = new Floats();

  // Height at every corner of a grid that widens with the distance.
  const N = COLS + 1;
  const px = new Float32Array(N * (ROWS + 1));
  const pz = new Float32Array(N * (ROWS + 1));
  const ph = new Float32Array(N * (ROWS + 1));
  for (let j = 0; j <= ROWS; j++) {
    const d = NEAR_D * (FAR_D / NEAR_D) ** (j / ROWS);
    for (let i = 0; i < N; i++) {
      const o = j * N + i;
      px[o] = ((i / COLS) * 2 - 1) * (1750 + 0.85 * d);
      pz[o] = EYE_Z - d;
      ph[o] = steps(px[o]!, pz[o]!);
    }
    if (j % 9 === 8) yield;
  }
  // Which way is downhill at every corner, so that the light on the walls runs smoothly.
  const gx = new Float32Array(ph.length);
  const gz = new Float32Array(ph.length);
  for (let j = 0; j <= ROWS; j++) {
    const [j0, j1] = [Math.max(0, j - 1), Math.min(ROWS, j + 1)];
    for (let i = 0; i < N; i++) {
      const o = j * N + i;
      const [a, b] = [j * N + Math.max(0, i - 1), j * N + Math.min(COLS, i + 1)];
      const [near, far] = [j0 * N + i, j1 * N + i];
      const sx = (ph[b]! - ph[a]!) / (px[b]! - px[a]!);
      gx[o] = -sx;
      gz[o] = -(ph[far]! - ph[near]! - sx * (px[far]! - px[near]!)) / (pz[far]! - pz[near]!);
    }
  }

  const tones = TOPS.map(([a, b]) => [new THREE.Color(a), new THREE.Color(b)] as const);
  const earth = WALLS.map((c) => new THREE.Color(c));
  const lips = LIP.map((c) => new THREE.Color(c));
  const line = new THREE.Color('#9A8FB4');
  const c = new THREE.Color();
  const topPoint = (x: number, z: number, k: number) => {
    top.room(3);
    topCol.room(3);
    topUv.room(2);
    top.add3(x, levelY(k), z);
    if (k < 0) c.copy(WATER);
    else {
      const [a, b] = tones[(k * 4 + 2) % tones.length]!;
      c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(x / 520 + k * 2.1 + z / 900));
    }
    topCol.add3(c.r, c.g, c.b);
    if (k < 0) topUv.add2(0, 0); // no rice in the river
    else topUv.add2(x / 420, z / 420);
  };
  /** One upright piece of wall between two heights. */
  const band = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, nx: number, nz: number, tone: THREE.Color) => {
    for (const list of [wall, wallCol, wallNor]) list.room(18);
    wall.add3(ax, y0, az);
    wall.add3(bx, y0, bz);
    wall.add3(ax, y1, az);
    wall.add3(ax, y1, az);
    wall.add3(bx, y0, bz);
    wall.add3(bx, y1, bz);
    for (let q = 0; q < 6; q++) {
      wallCol.add3(tone.r, tone.g, tone.b);
      wallNor.add3(nx, 0.12, nz);
    }
  };

  // Marching triangles: cut every triangle along the contour lines that cross it.
  const poly = new Float32Array(24);
  const next = new Float32Array(24);
  /** Keeps the part of `poly` on one side of height `h`; returns the new number of corners. */
  const cut = (n: number, h: number, above: boolean): number => {
    let m = 0;
    for (let q = 0; q < n; q++) {
      const a = q * 3;
      const b = ((q + 1) % n) * 3;
      const da = above ? poly[a + 2]! - h : h - poly[a + 2]!;
      const db = above ? poly[b + 2]! - h : h - poly[b + 2]!;
      if (da >= 0) {
        next[m * 3] = poly[a]!;
        next[m * 3 + 1] = poly[a + 1]!;
        next[m++ * 3 + 2] = poly[a + 2]!;
      }
      if (da >= 0 !== db >= 0) {
        const u = da / (da - db);
        next[m * 3] = poly[a]! + (poly[b]! - poly[a]!) * u;
        next[m * 3 + 1] = poly[a + 1]! + (poly[b + 1]! - poly[a + 1]!) * u;
        next[m++ * 3 + 2] = h;
      }
    }
    poly.set(next);
    return m;
  };
  const ends = new Float32Array(4);
  const triangle = (o0: number, o1: number, o2: number) => {
    const at = [o0, o1, o2] as const;
    const [h0, h1, h2] = [ph[o0]!, ph[o1]!, ph[o2]!];
    const lo = Math.max(-1, Math.floor(Math.min(h0, h1, h2)));
    const hi = Math.max(-1, Math.floor(Math.max(h0, h1, h2)));
    for (let k = lo; k <= hi; k++) {
      at.forEach((o, q) => poly.set([px[o]!, pz[o]!, ph[o]!], q * 3));
      let n = 3;
      if (k > lo) n = cut(n, k, true);
      if (k < hi) n = cut(n, k + 1, false);
      for (let q = 1; q < n - 1; q++) for (const e of [0, q, q + 1]) topPoint(poly[e * 3]!, poly[e * 3 + 1]!, k);
      if (k === lo) continue;
      // The wall between step k - 1 and step k runs where the height passes k.
      let m = 0;
      for (let q = 0; q < 3 && m < 4; q++) {
        const [a, b] = [at[q]!, at[(q + 1) % 3]!];
        const [ha, hb] = [ph[a]! - k, ph[b]! - k];
        if (ha >= 0 === hb >= 0) continue;
        const u = ha / (ha - hb);
        ends[m++] = px[a]! + (px[b]! - px[a]!) * u;
        ends[m++] = pz[a]! + (pz[b]! - pz[a]!) * u;
      }
      if (m < 4) continue;
      const [ax, az, bx, bz] = ends as unknown as [number, number, number, number];
      const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
      let nx = gx[o0]! + gx[o1]! + gx[o2]!;
      let nz = gz[o0]! + gz[o1]! + gz[o2]!;
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      if (Math.abs(nx) * 1800 - nx * mx + nz * (EYE_Z - mz) < 0) continue; // turned away from wherever the eye can be
      const flip = (az - bz) * nx + (bx - ax) * nz < 0;
      const y0 = levelY(k - 1);
      const y1 = levelY(k);
      const pen = (1.7 * (EYE_Z - mz)) / EYE_Z;
      const lip = y1 - Math.min(20, (y1 - y0) * 0.36);
      const [px0, pz0, px1, pz1] = flip ? [bx, bz, ax, az] : [ax, az, bx, bz];
      band(px0, pz0, px1, pz1, y0, lip, nx, nz, earth[Math.min(k, earth.length - 1)]!);
      band(px0, pz0, px1, pz1, lip, y1 - pen, nx, nz, lips[k % 2]!);
      band(px0, pz0, px1, pz1, y1 - pen, y1, nx, nz, line);
    }
  };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const a = j * N + i;
      const [b, d, e] = [a + 1, a + N, a + N + 1];
      if ((i + j) % 2) { triangle(a, b, e); triangle(a, e, d); } else { triangle(a, b, d); triangle(b, e, d); }
    }
    if (j % 4 === 3) yield;
  }

  // Rows of seedlings, printed on every field.
  const map = canvasTexture(512, 512, (g) => {
    const rnd = rng(6);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 512);
    g.lineCap = g.lineJoin = 'round';
    for (let r = 0; r < 8; r++) {
      for (let q = 0; q < 11; q++) {
        const x = (q + (r % 2) * 0.5) * (512 / 11) + rnd(-4, 4);
        const y = r * 64 + 34 + rnd(-4, 4);
        const h = rnd(20, 30);
        g.strokeStyle = (q + r) % 3 ? '#CFE3B8' : '#DDECC0';
        g.lineWidth = 6;
        for (const dx of [0, 512, -512]) {
          g.beginPath();
          g.moveTo(x + dx - 8, y - h * 0.8);
          g.quadraticCurveTo(x + dx - 3, y - h * 0.3, x + dx, y);
          g.quadraticCurveTo(x + dx + 2, y - h * 0.5, x + dx + 9, y - h);
          g.stroke();
        }
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  yield;
  const mesh = (pos: Floats, col: Floats, nor: Floats | null, uv: Floats | null) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.done(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.done(), 3));
    if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor.done(), 3));
    else {
      const up = new Float32Array(pos.n);
      for (let i = 1; i < up.length; i += 3) up[i] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    }
    const mat = toonVertex.clone();
    if (uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(uv.done(), 2));
      mat.map = map;
    }
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    return m;
  };
  root.add(mesh(top, topCol, null, topUv), mesh(wall, wallCol, wallNor, null));
  return root;
}
