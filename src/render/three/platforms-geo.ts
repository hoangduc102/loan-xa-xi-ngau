// Modelling kit for the platforms and the crate. Everything is "clay": closed shapes with
// smooth normals and a flat colour per cell. A whole model, however detailed, is drawn in two
// calls: the clay itself and its ink hull.
//
// Bins say how a part is outlined: `body` thick, `trim` thin, `soft` faint, `flat` not at all.
// Slots say which moving thing a part belongs to: the vertex shader adds `moves[slot]`, so the
// platforms can wander about independently inside one merged mesh.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { C } from '../contracts.ts';
import { paint } from './kit.ts';
import { finish, Floats, type Slow } from './slices.ts';

export type V3 = readonly [number, number, number];
export type P2 = readonly [number, number];
export type Bin = 'body' | 'trim' | 'soft' | 'flat';
type Geo = THREE.BufferGeometry;

const PEN: Record<Bin, number> = { body: 3.6, trim: 2.2, soft: 1.6, flat: 0 };

const SLOTS = 13;
export const moves = Array.from({ length: SLOTS }, () => new THREE.Vector3());

// Like the kit's toon ramp, but with more contrast: the cakes have to pop from the pale world.
const steps = new Uint8Array(16).map((_, i) => (i < 8 ? 122 : i < 11 ? 196 : 255));
const ramp = new THREE.DataTexture(steps, 16, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

function material(hull: boolean, slots: boolean): THREE.Material {
  const m = hull
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, color: '#f4f4f4' });
  m.onBeforeCompile = (shader) => {
    if (slots) shader.uniforms.moves = { value: moves };
    const head = (hull ? 'attribute float pen;\n' : '') + (slots ? `attribute float slot;\nuniform vec3 moves[${SLOTS}];\n` : '');
    const at = `position${hull ? ' + normalize(normal) * pen' : ''}${slots ? ' + moves[int(slot + 0.5)]' : ''}`;
    shader.vertexShader = head + shader.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = ${at};`);
  };
  m.customProgramCacheKey = () => `clay ${hull} ${slots}`;
  return m;
}

const clay = material(false, false);
const clayInk = material(true, false);
const clayMoving = material(false, true);
const clayMovingInk = material(true, true);

// ---------------------------------------------------------------- surfaces

const palette = new Map<string, THREE.Color>();
const rgb = (hex: string): THREE.Color => {
  let c = palette.get(hex);
  if (!c) palette.set(hex, (c = new THREE.Color(hex)));
  return c;
};

/** Colour of a cell (i, j) at its corner (vi, vj). Caps use i = -1 and i = rows - 1. */
export type Tint = string | ((i: number, j: number, vi: number, vj: number) => string);

/** Skin over `rows` closed loops of `cols` points. Always turned the right way out. */
export function skin(
  rows: number, cols: number, at: (i: number, j: number, out: THREE.Vector3) => void, tint: Tint, capA = true, capB = true,
): Geo {
  const n = rows * cols;
  const pos = new Float32Array((n + 2) * 3);
  const v = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let i = 0; i < rows; i++) {
    box.makeEmpty();
    for (let j = 0; j < cols; j++) {
      at(i, j, v);
      v.toArray(pos, (i * cols + j) * 3);
      box.expandByPoint(v);
    }
    box.getCenter(v);
    mid.addScaledVector(v, 1 / rows);
    if (i === 0) v.toArray(pos, n * 3);
    if (i === rows - 1) v.toArray(pos, (n + 1) * 3);
  }
  const idx: number[] = [];
  const cell: number[] = [];
  const tri = (a: number, b: number, c: number, i: number, j: number) => {
    idx.push(a, b, c);
    cell.push(i, j);
  };
  for (let j = 0; j < cols; j++) {
    const k = (j + 1) % cols;
    if (capA) tri(n, k, j, -1, j);
    for (let i = 0; i < rows - 1; i++) {
      const a = i * cols;
      const c = a + cols;
      tri(a + j, a + k, c + j, i, j);
      tri(a + k, c + k, c + j, i, j);
    }
    if (capB) tri(n + 1, n - cols + j, n - cols + k, rows - 1, j);
  }
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let volume = 0;
  for (let t = 0; t < idx.length; t += 3) {
    a.fromArray(pos, idx[t]! * 3).sub(mid);
    b.fromArray(pos, idx[t + 1]! * 3).sub(mid);
    c.fromArray(pos, idx[t + 2]! * 3).sub(mid);
    volume += a.dot(b.cross(c));
  }
  if (volume < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2]!, idx[t + 1]!];

  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  smooth.setIndex(idx);
  smooth.computeVertexNormals();
  const geo = smooth.toNonIndexed();
  if (typeof tint === 'string') return paint(geo, tint);
  const col = new Float32Array(idx.length * 3);
  idx.forEach((p, q) => {
    const t = Math.floor(q / 3) * 2;
    const i = cell[t]!;
    const j = cell[t + 1]!;
    rgb(tint(i, j, p >= n ? i : Math.floor(p / cols), p >= n ? j : p % cols)).toArray(col, q * 3);
  });
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** A point of a footprint seen from above, with its outward direction. s runs 0..1 around. */
export interface Rim {
  x: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
}

const close = (pts: Omit<Rim, 's'>[]): Rim[] => {
  const at = [0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    at.push(at[i]! + Math.hypot(q.x - p.x, q.z - p.z));
  });
  return pts.map((p, i) => ({ ...p, s: at[i]! / at[pts.length]! }));
};

/** Rounded rectangle, x -hx..hx, z z0..z1, corner radius r. `front` lists the x of the front points. */
export function boxRim(hx: number, z0: number, z1: number, r: number, front: readonly number[], back = 6, arc = 5): Rim[] {
  const pts: Omit<Rim, 's'>[] = front.filter((x) => Math.abs(x) < hx - r - 3).map((x) => ({ x, z: z1, nx: 0, nz: 1 }));
  const corner = (cx: number, cz: number, from: number) => {
    for (let k = 0; k <= arc; k++) {
      const a = from + (k / arc) * (Math.PI / 2);
      const nx = Math.sin(a);
      const nz = Math.cos(a);
      pts.push({ x: cx + nx * r, z: cz + nz * r, nx, nz });
    }
  };
  corner(hx - r, z1 - r, 0);
  corner(hx - r, z0 + r, Math.PI / 2);
  for (let k = 1; k < back; k++) pts.push({ x: (hx - r) * (1 - (2 * k) / back), z: z0, nx: 0, nz: -1 });
  corner(-hx + r, z0 + r, Math.PI);
  corner(-hx + r, z1 - r, Math.PI * 1.5);
  return close(pts);
}

/** Footprint from a closed smooth curve through (x, z) points. */
export function curveRim(pts: readonly P2[], n: number): Rim[] {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
  const list = Array.from({ length: n }, (_, i) => curve.getPointAt(i / n));
  const cx = list.reduce((s, p) => s + p.x, 0) / n;
  const cz = list.reduce((s, p) => s + p.z, 0) / n;
  return close(list.map((p, i) => {
    const t = curve.getTangentAt(i / n);
    const side = t.z * (p.x - cx) - t.x * (p.z - cz) > 0 ? 1 : -1;
    return { x: p.x, z: p.z, nx: t.z * side, nz: -t.x * side };
  }));
}

type OnRim = number | ((p: Rim) => number);

export interface Row {
  y: OnRim;
  out?: OnRim; // offset outwards
  k?: number; // scale towards the middle
}

const val = (v: OnRim, p: Rim): number => (typeof v === 'number' ? v : v(p));

/** Footprint swept up through rows, like a cake in a mould. */
export function stack(rim: readonly Rim[], rows: readonly Row[], tint: Tint, capA = true, capB = true): Geo {
  const cz = rim.reduce((s, p) => s + p.z, 0) / rim.length;
  return skin(rows.length, rim.length, (i, j, v) => {
    const p = rim[j]!;
    const { y, out = 0, k = 1 } = rows[i]!;
    const o = val(out, p);
    v.set((p.x + p.nx * o) * k, val(y, p), cz + (p.z + p.nz * o - cz) * k);
  }, tint, capA, capB);
}

/** Glaze, sauce or chocolate poured over a cake: flat top at y = 0, running down to y = -low. */
export const sauce = (rim: readonly Rim[], low: (p: Rim) => number, thick: number, tint: Tint): Geo =>
  stack(rim, [
    { out: thick * 0.1, y: (p) => 2 - low(p) },
    { out: thick * 0.7, y: (p) => -low(p) },
    { out: thick, y: (p) => 3 - low(p) },
    { out: thick, y: (p) => Math.max(-7, 5 - low(p)) },
    { out: thick * 0.55, y: -2.4 },
    { out: thick * 0.55 - 5, y: -0.5 },
    { out: thick * 0.55 - 11, y: 0 },
  ], tint, false, true);

interface CordLook {
  n?: number; // rows along the cord
  sides?: number;
  loop?: boolean;
  flat?: number; // thickness across `face`, 1 = round
  face?: V3; // direction the flat side looks at
  side?: V3; // fixed direction of the wide side, for straps that bend around a cake
}

/**
 * Round string through points, for lines, leaves, ribbons and drops. A radius given as a
 * function of 0..1 should shrink to about zero at both ends.
 */
export function cord(pts: readonly V3[], r: number | ((u: number) => number), color: Tint, look: CordLook = {}): Geo {
  const { sides = 5, loop = false, flat = 1, face = [0, 0, 1], side: wide, n = pts.length * 2 } = look;
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), loop, 'centripetal');
  const ends = !loop && typeof r === 'number';
  const list: [number, number, number][] = []; // place on the curve, radius, overhang
  if (ends) list.push([0, 0.55 * r, -0.75 * r]);
  for (let i = 0; i <= n; i++) list.push([i / n, typeof r === 'number' ? r : Math.max(0.05, r(i / n)), 0]);
  if (ends) list.push([1, 0.55 * r, 0.75 * r]);
  const front = new THREE.Vector3(...face);
  const rows = list.map(([u, rad, over]) => {
    const t = curve.getTangentAt(u);
    const c = curve.getPointAt(u).addScaledVector(t, over);
    const side = wide ? new THREE.Vector3(...wide) : new THREE.Vector3().crossVectors(t, front);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    return { c, rad, side, up: new THREE.Vector3().crossVectors(side, t).normalize() };
  });
  return skin(rows.length, sides, (i, j, v) => {
    const q = rows[i]!;
    const a = (j / sides) * Math.PI * 2;
    v.copy(q.c).addScaledVector(q.side, Math.cos(a) * q.rad).addScaledVector(q.up, Math.sin(a) * q.rad * flat);
  }, color, !loop, !loop);
}

/** Leaf-shaped radius: pointed at both ends. */
export const leafy = (r: number) => (u: number): number => r * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.03)) ** 0.8;

export const ball = (w = 8, h = 5): Geo => new THREE.SphereGeometry(1, w, h);

/** Cushion cut from a 2D shape (y up), z from 0 to `depth`. */
export function puffy(draw: (s: THREE.Shape) => void, depth: number, bevel = 2, curve = 5): Geo {
  const s = new THREE.Shape();
  draw(s);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, depth - bevel * 2), bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: curve,
  });
  g.translate(0, 0, bevel);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const w = mergeVertices(g, 0.01);
  w.computeVertexNormals();
  return w;
}

// ---------------------------------------------------------------- drawing on a model

/** Front surface of a model: the largest z above (x, y), or null next to it. */
export type Relief = (x: number, y: number) => number | null;

export function relief(...geos: Geo[]): Relief {
  const W = 16;
  const bins = new Map<number, number[][]>();
  for (const geo of geos) {
    const p = geo.getAttribute('position');
    const index = geo.index;
    const n = index ? index.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k)) as [number, number, number];
      const t = [p.getX(a), p.getY(a), p.getZ(a), p.getX(b), p.getY(b), p.getZ(b), p.getX(c), p.getY(c), p.getZ(c)];
      if ((t[3]! - t[0]!) * (t[7]! - t[1]!) - (t[4]! - t[1]!) * (t[6]! - t[0]!) <= 1e-6) continue; // looks away
      const hi = Math.floor(Math.max(t[0]!, t[3]!, t[6]!) / W);
      for (let k = Math.floor(Math.min(t[0]!, t[3]!, t[6]!) / W); k <= hi; k++) {
        const list = bins.get(k);
        if (list) list.push(t);
        else bins.set(k, [t]);
      }
    }
  }
  return (x, y) => {
    let best: number | null = null;
    for (const t of bins.get(Math.floor(x / W)) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t as [number, number, number, number, number, number, number, number, number];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area;
      const v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
      if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
      const z = az + (bz - az) * u + (cz - az) * v;
      if (best === null || z > best) best = z;
    }
    return best;
  };
}

/** Oval painted on a surface: it follows every bump. */
export function spot(on: Relief, x: number, y: number, rx: number, ry = rx, rot = 0, lift = 0.8, rings = rx > 6 ? 3 : 1): Geo {
  const seg = rx > 6 ? 16 : rx > 3 ? 12 : 7;
  let z = on(x, y) ?? 0;
  const pos = [x, y, z + lift];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const u = (Math.cos(a) * rx * r) / rings;
      const v = (Math.sin(a) * ry * r) / rings;
      const px = x + u * Math.cos(rot) - v * Math.sin(rot);
      const py = y + u * Math.sin(rot) + v * Math.cos(rot);
      z = on(px, py) ?? z;
      pos.push(px, py, z + lift);
      const a1 = 1 + (r - 1) * seg + k;
      const b1 = 1 + (r - 1) * seg + ((k + 1) % seg);
      if (r === 1) idx.push(0, a1, b1);
      else idx.push(a1 - seg, a1, b1, a1 - seg, b1, b1 - seg);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Highest point of a surface around (x, y), for things that lie on top of its bumps. */
export function crest(on: Relief, x: number, y: number, r: number): number {
  let best = -1e3;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) best = Math.max(best, on(x + (i * r) / 2, y + (j * r) / 2) ?? -1e3);
  return best;
}

/** Points of a quadratic curve. */
export const quad = (a: P2, c: P2, b: P2, n = 6): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const w = 1 - u;
    return [a[0] * w * w + 2 * c[0] * u * w + b[0] * u * u, a[1] * w * w + 2 * c[1] * u * w + b[1] * u * u];
  });

/** String of clay pressed onto a surface. */
export function trace(on: Relief, pts: readonly P2[], r: number, color: string, lift = 0, sides = 4): Geo {
  let z = 0;
  return cord(pts.map(([x, y]): V3 => [x, y, (z = on(x, y) ?? z) + lift]), r, color, { n: pts.length - 1 || 1, sides });
}

// ---------------------------------------------------------------- collecting

interface Part {
  geo: Geo;
  bin: Bin;
  slot: number;
}

// Where the eye can be, seen from anything that is on screen (see the camera in world.ts).
const EYES = [[-1300, -260], [1300, -260], [-1300, 930], [1300, 930]] as const;
const EYE_Z = 1500;

/**
 * Joins parts into two geometries, the clay and its ink hull. The clay never needs triangles that
 * always look away from the eye and the hull never those that always face it, which saves
 * about half when `still` says that the model does not turn.
 */
function* join(parts: readonly Part[], still: boolean): Slow<[clay: Geo, hull: Geo]> {
  const sheets = [false, true].map(() => ({ position: new Floats(), normal: new Floats(), color: new Floats(), slot: new Floats(), pen: new Floats() }));
  const [clay, hull] = sheets as [typeof sheets[0], typeof sheets[0]];
  let since = 0;
  for (const { geo, bin, slot } of parts) {
    const p = geo.getAttribute('position').array;
    const n = geo.getAttribute('normal').array;
    const c = geo.getAttribute('color').array;
    const pen = PEN[bin];
    const ink = rgb(bin === 'soft' ? '#8A6A78' : C.ink);
    for (const o of sheets) for (const [k, list] of Object.entries(o)) list.room(k === 'slot' || k === 'pen' ? p.length / 3 : p.length);
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i]!, ay = p[i + 1]!, az = p[i + 2]!;
      const ux = p[i + 3]! - ax, uy = p[i + 4]! - ay, uz = p[i + 5]! - az;
      const vx = p[i + 6]! - ax, vy = p[i + 7]! - ay, vz = p[i + 8]! - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const size = nx * nx + ny * ny + nz * nz;
      if (size < 1e-8) continue;
      let lo = 1;
      let hi = -1;
      if (still) {
        const deep = EYE_Z - az;
        const l = Math.sqrt(size);
        for (let e = 0; e < 4; e++) {
          const x = EYES[e]![0], y = EYES[e]![1];
          const d = (nx * x + ny * y + nz * deep) / (l * Math.sqrt(x * x + y * y + deep * deep));
          if (d < lo) lo = d;
          if (d > hi) hi = d;
        }
      }
      if (!still || hi >= -0.02) {
        for (let q = i; q < i + 9; q += 3) {
          clay.position.add3(p[q]!, p[q + 1]!, p[q + 2]!);
          clay.normal.add3(n[q]!, n[q + 1]!, n[q + 2]!);
          clay.color.add3(c[q]!, c[q + 1]!, c[q + 2]!);
        }
        clay.slot.add3(slot, slot, slot);
      }
      if (pen && (!still || lo <= 0.06)) {
        for (let q = i; q < i + 9; q += 3) {
          hull.position.add3(p[q]!, p[q + 1]!, p[q + 2]!);
          hull.normal.add3(n[q]!, n[q + 1]!, n[q + 2]!);
          hull.color.add3(ink.r, ink.g, ink.b);
        }
        hull.slot.add3(slot, slot, slot);
        hull.pen.add3(pen, pen, pen);
      }
    }
    since += p.length;
    if (since > 20_000) {
      since = 0;
      yield;
    }
  }
  return sheets.map((o, k) => {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color'] as const) g.setAttribute(name, new THREE.BufferAttribute(o[name].done(), 3));
    g.setAttribute('slot', new THREE.BufferAttribute(o.slot.done(), 1));
    if (k) g.setAttribute('pen', new THREE.BufferAttribute(o.pen.done(), 1));
    return g;
  }) as [Geo, Geo];
}

/** Up to `n` moving copies of a model, drawn in one go. */
export interface Pool {
  root: THREE.Group;
  set(i: number, m: THREE.Matrix4): void;
  /** Uploads the first `count` copies and hides the rest. */
  show(count: number): void;
}

export class Clay {
  /** Slot given to the parts added from now on. */
  slot = 0;
  private readonly parts: Part[] = [];
  private frame = new THREE.Matrix4();

  add(bin: Bin, geo: Geo, color: string | null = null, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], size: V3 | number = 1): void {
    if (color) paint(geo, color);
    geo.applyMatrix4(place(at, rot, size).premultiply(this.frame));
    this.parts.push({ geo: geo.index ? geo.toNonIndexed() : geo, bin, slot: this.slot });
  }

  /** Runs `draw` inside a moved, turned and scaled frame. */
  at(at: V3, rot: V3, size: V3 | number, draw: () => void): void {
    const was = this.frame;
    this.frame = was.clone().multiply(place(at, rot, size));
    draw();
    this.frame = was;
  }

  /** Like `at`, for a big model that is made in slices. Nothing else may be added meanwhile. */
  *slowly(at: V3, work: Slow<void>): Slow<void> {
    const was = this.frame;
    this.frame = was.clone().multiply(place(at, [0, 0, 0], 1));
    yield* work;
    this.frame = was;
  }

  /** One model whose slots follow `moves`. */
  *build(): Slow<THREE.Group> {
    const root = new THREE.Group();
    const [body, hull] = yield* join(this.parts, true);
    root.add(new THREE.Mesh(body, clayMoving), new THREE.Mesh(hull, clayMovingInk));
    for (const m of root.children) m.frustumCulled = false;
    root.children[1]!.renderOrder = -1;
    return root;
  }

  /** One model on its own that is moved as a whole: for ground that comes and goes. */
  one(): THREE.Group {
    const root = new THREE.Group();
    finish(join(this.parts, true)).forEach((geo, k) => {
      geo.deleteAttribute('slot');
      root.add(new THREE.Mesh(geo, k ? clayInk : clay));
    });
    return root;
  }

  pool(n: number): Pool {
    const root = new THREE.Group();
    const mats = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16);
    mats.setUsage(THREE.DynamicDrawUsage);
    const list = finish(join(this.parts, false)).map((geo, hull) => {
      const mesh = new THREE.InstancedMesh(geo, hull ? clayInk : clay, n);
      mesh.instanceMatrix = mats;
      mesh.frustumCulled = false;
      if (hull) mesh.renderOrder = -1;
      root.add(mesh);
      return mesh;
    });
    return {
      root,
      set: (i, m) => void m.toArray(mats.array, i * 16),
      show(count) {
        for (const m of list) {
          m.count = count;
          m.visible = count > 0;
        }
        if (count) mats.needsUpdate = true;
      },
    };
  }
}

function place(at: V3, rot: V3, size: V3 | number): THREE.Matrix4 {
  const s = typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s);
}

// ---------------------------------------------------------------- shared little models

/** Ribbon bow in the x-y plane, about 60 wide at size 1. Tails hang down by `tail`. */
export function bow(c: Clay, at: V3, rot: V3, size: number, color: string, dark: string, tail = 34): void {
  c.at(at, rot, size, () => {
    if (tail) {
      const strip = (u: number) => 1.5 + 4 * Math.min(1, u * 4, (1 - u) * 9 + 0.3);
      c.add('trim', cord([[0, 0, -2], [-9, -tail * 0.4, -1], [-13, -tail, 1]], strip, color, { flat: 0.4, n: 4 }));
      c.add('trim', cord([[0, 0, -2], [10, -tail * 0.36, -1], [16, -tail * 0.86, 1]], strip, color, { flat: 0.4, n: 4 }));
    }
    for (const d of [-1, 1]) {
      const puff = (u: number) => 2.5 + 9 * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.8)) ** 1.1 * (u > 0.96 ? 0.55 : 1);
      c.add('trim', cord([[0, 0, 0], [d * 14, 4, 2], [d * 31, 3, 0]], puff, color, { flat: 0.62, sides: 8, n: 6 }));
      c.add('flat', ball(8, 4), dark, [d * 19, 3.4, 7.2], [0, d * 0.12, d * 0.15], [6.4, 3.6, 2.4]);
    }
    c.add('trim', ball(8, 4), color, [0, 0.5, 2.5], [0, 0, 0], [6.4, 7, 6]);
  });
}

/** Little clay face pressed onto a surface. `s` is half the eye distance. */
export function face(c: Clay, on: Relief, x: number, y: number, s: number, kind: 'zz' | 'hi' | 'joy', plum: string, blush = '#FF9DBB'): void {
  const w = Math.max(1.5, s * 0.075);
  for (const d of [-1, 1]) {
    c.add('flat', spot(on, x + d * s * 1.46, y - s * 0.42, s * 0.36, s * 0.22), blush);
    if (kind === 'hi') {
      const z = on(x + d * s, y) ?? 0;
      c.add('flat', ball(10, 6), plum, [x + d * s, y, z], [0, 0, 0], [s * 0.21, s * 0.28, s * 0.13]);
      c.add('flat', ball(8, 4), '#FFFFFF', [x + d * s - s * 0.06, y + s * 0.1, z + s * 0.1], [0, 0, 0], [s * 0.08, s * 0.08, s * 0.06]);
    } else {
      const v = kind === 'zz' ? -1 : 1;
      c.add('flat', trace(on, quad([x + (d - 0.3) * s, y - v * s * 0.05], [x + d * s, y + v * s * 0.36], [x + (d + 0.3) * s, y - v * s * 0.05]), w, plum, w * 0.2));
    }
  }
  const m = kind === 'zz' ? 0.13 : 0.2;
  c.add('flat', trace(on, quad([x - m * s, y - s * 0.3], [x, y - s * (0.3 + m * 1.8)], [x + m * s, y - s * 0.3]), w, plum, w * 0.2));
}
