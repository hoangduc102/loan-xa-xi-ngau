// Collects many small painted shapes into one mesh plus one outline mesh, so the whole
// landscape costs two draw calls. Vertices can sway in the wind, done on the GPU.

import * as THREE from 'three';
import { mix } from '../stage/kit.ts';
import { EYE_Z } from './world.ts';
import { toonVertex } from './kit.ts';
import { Corners, Floats } from './slices.ts';

export type V3 = readonly [number, number, number];

/** Shared by every swaying material; the scenery writes the time into it each frame. */
export const wind = { value: 0 };
/** How brightly windows and lanterns are lit, 0..1. */
export const lamps = { value: 0 };

const SWAY = `
  float gust = sin(uWind * 1.4 + position.x * 0.004 + position.z * 0.003);
  transformed.x += sway * gust;
  transformed.y += sway * 0.4 * sin(uWind * 1.9 + position.x * 0.006);`;

function windy(m: THREE.Material, key: string, begin: string, glows = false): void {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'attribute float sway;\nuniform float uWind;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', begin + SWAY);
    if (!glows) return;
    shader.uniforms.uLamps = lamps;
    shader.vertexShader = 'attribute float glow;\nvarying float vGlow;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = glow;');
    shader.fragmentShader = 'varying float vGlow;\nuniform float uLamps;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      '  outgoingLight = mix(outgoingLight, mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.2), 0.62), vGlow * uLamps);\n#include <opaque_fragment>',
    ).replace(
      '#include <fog_fragment>', // lamps shine through some of the haze
      '#include <fog_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.84, 0.5), vGlow * uLamps * 0.42);',
    );
  };
  m.customProgramCacheKey = () => key;
}

interface Look {
  ink?: number; // outline width factor, 0 = none
  glow?: number; // lit from inside after dark, 0..1
  sway?: number | ((x: number, y: number, z: number) => number); // world units, from local coordinates
}

// Everywhere the eye can go, with room for drifting clouds and swaying leaves.
const EYE_X = [-1700, 1600] as const;
const EYE_Y = [200, 900] as const;
const IDENTITY = new THREE.Matrix4();

const [atPlace, atTurn, atSize, atLean, atFrame] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Euler(), new THREE.Matrix4()];
/** A frame inside another one. */
export function frameAt(old: THREE.Matrix4, p: V3, r: V3, s: number | V3): THREE.Matrix4 {
  if (typeof s === 'number') atSize.setScalar(s);
  else atSize.set(s[0], s[1], s[2]);
  atFrame.compose(atPlace.set(p[0], p[1], p[2]), atTurn.setFromEuler(atLean.set(r[0], r[1], r[2], 'YXZ')), atSize);
  return new THREE.Matrix4().multiplyMatrices(old, atFrame);
}

const TAU = Math.PI * 2;

// Unit shapes, reused through the transform stack.
const SPHERES = [new THREE.SphereGeometry(1, 6, 4), new THREE.SphereGeometry(1, 10, 6), new THREE.SphereGeometry(1, 15, 9)];
const DOMES = [new THREE.SphereGeometry(1, 7, 3, 0, TAU, 0, 1.85), new THREE.SphereGeometry(1, 11, 4, 0, TAU, 0, 1.85), new THREE.SphereGeometry(1, 20, 7, 0, TAU, 0, 1.85)];
const BOX = new THREE.BoxGeometry(1, 1, 1);

/** For every vertex the number of its place, so that corners can share one outline direction. */
export interface Weld { of: Uint32Array; n: number }
const welds = new WeakMap<THREE.BufferGeometry, Weld>();

export function weld(geo: THREE.BufferGeometry): Weld {
  let w = welds.get(geo);
  if (w) return w;
  const p = geo.getAttribute('position').array;
  let far = 1e-6;
  for (let i = 0; i < p.length; i++) far = Math.max(far, Math.abs(p[i]!));
  const q = 60000 / far;
  const seen = new Map<number, number>();
  const of = new Uint32Array(p.length / 3);
  for (let i = 0; i < of.length; i++) {
    const key = ((Math.round(p[i * 3]! * q) + 65536) * 131072 + Math.round(p[i * 3 + 1]! * q) + 65536) * 131072 + Math.round(p[i * 3 + 2]! * q) + 65536;
    let id = seen.get(key);
    if (id === undefined) seen.set(key, (id = seen.size));
    of[i] = id;
  }
  w = { of, n: seen.size };
  welds.set(geo, w);
  return w;
}

let sums = new Float32Array(3000);
/** A clean sheet to add up the directions at `n` places. */
export function blank(n: number): Float32Array {
  if (sums.length < n * 3) sums = new Float32Array(n * 3 + 3000);
  return sums.fill(0, 0, n * 3);
}

/**
 * 1 if the triangle faces every place the eye can be, -1 if it faces none, else 0. Backs of
 * things (and fronts of outlines) are never seen, so they are left out.
 */
export function facing(q: Float32Array, i: number, j: number, k: number, eyeX: readonly [number, number], eyeY: readonly [number, number]): number {
  const ax = q[i * 3]!, ay = q[i * 3 + 1]!, az = q[i * 3 + 2]!;
  const ux = q[j * 3]! - ax, uy = q[j * 3 + 1]! - ay, uz = q[j * 3 + 2]! - az;
  const vx = q[k * 3]! - ax, vy = q[k * 3 + 1]! - ay, vz = q[k * 3 + 2]! - az;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const deep = nz * (EYE_Z - az);
  const x0 = nx * (eyeX[0] - ax), x1 = nx * (eyeX[1] - ax), y0 = ny * (eyeY[0] - ay), y1 = ny * (eyeY[1] - ay);
  const seen = +(x0 + y0 + deep > 0) + +(x0 + y1 + deep > 0) + +(x1 + y0 + deep > 0) + +(x1 + y1 + deep > 0);
  return seen === 4 ? 1 : seen === 0 ? -1 : 0;
}

const spot = new THREE.Vector3();
const shade = new THREE.Color();
const normals = new THREE.Matrix3();

export class Batch {
  private readonly pos = new Floats();
  private readonly nor = new Floats();
  private readonly col = new Floats();
  private readonly swy = new Floats();
  private readonly glw = new Floats();
  private readonly out = new Floats(); // smooth outline direction
  private readonly idx = new Corners();
  private readonly inkIdx = new Corners();
  private m = IDENTITY;
  /** Everything added is washed out towards this colour. */
  haze = '#EEF6FA';
  pale = 0.25;

  /** Runs `draw` inside a moved, rotated (z, then x, then y) and scaled frame. */
  at(p: V3, r: V3, s: number | V3, draw: () => void): void {
    const old = this.m;
    this.m = frameAt(old, p, r, s);
    draw();
    this.m = old;
  }

  add(geo: THREE.BufferGeometry, color: string, look: Look = {}): void {
    const { ink = 1, sway = 0, glow = 0 } = look;
    const p = geo.getAttribute('position').array;
    const n = geo.getAttribute('normal').array;
    const count = p.length / 3;
    const base = this.pos.n / 3;
    const c = shade.set(mix(color, this.haze, this.pale));
    normals.getNormalMatrix(this.m);
    const { of, n: places } = weld(geo);
    const sum = blank(places);
    for (const list of [this.pos, this.nor, this.col, this.out]) list.room(count * 3);
    for (const list of [this.swy, this.glw]) list.room(count);
    for (let i = 0; i < count; i++) {
      const x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!;
      this.swy.a[this.swy.n++] = typeof sway === 'number' ? sway : sway(x, y, z);
      this.glw.a[this.glw.n++] = glow;
      spot.set(x, y, z).applyMatrix4(this.m);
      this.pos.add3(spot.x, spot.y, spot.z);
      spot.set(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!).applyMatrix3(normals).normalize();
      this.nor.add3(spot.x, spot.y, spot.z);
      this.col.add3(c.r, c.g, c.b);
      // Corners share one averaged direction, so the outline never tears.
      const o = of[i]! * 3;
      sum[o]! += spot.x;
      sum[o + 1]! += spot.y;
      sum[o + 2]! += spot.z;
    }
    for (let i = 0; i < count; i++) {
      const o = of[i]! * 3;
      const k = ink / (Math.hypot(sum[o]!, sum[o + 1]!, sum[o + 2]!) || 1);
      this.out.add3(sum[o]! * k, sum[o + 1]! * k, sum[o + 2]! * k);
    }
    const index = geo.index?.array;
    const total = index ? index.length : count;
    const [second, third] = this.m.determinant() < 0 ? [2, 1] : [1, 2];
    this.idx.room(total);
    this.inkIdx.room(total);
    for (let i = 0; i < total; i += 3) {
      const a = base + (index ? index[i]! : i);
      const b = base + (index ? index[i + second]! : i + second);
      const d = base + (index ? index[i + third]! : i + third);
      const side = facing(this.pos.a, a, b, d, EYE_X, EYE_Y);
      if (side >= 0) this.idx.add(a, b, d);
      if (ink && side <= 0) this.inkIdx.add(a, b, d);
    }
  }

  // ---- shortcuts, all centred on the given point ----

  ball(p: V3, r: number | V3, color: string, level: 0 | 1 | 2 = 1, look?: Look): void {
    this.at(p, [0, 0, 0], r, () => this.add(SPHERES[level]!, color, look));
  }

  /** Upper part of a ball, for things sunk into the ground. */
  dome(p: V3, r: number | V3, color: string, level: 0 | 1 | 2 = 1, look?: Look): void {
    this.at(p, [0, 0, 0], r, () => this.add(DOMES[level]!, color, look));
  }

  box(p: V3, size: V3, color: string, look?: Look, r: V3 = [0, 0, 0]): void {
    this.at(p, r, size, () => this.add(BOX, color, look));
  }

  /** Upright cylinder or cone standing on p. */
  cyl(p: V3, r0: number, r1: number, h: number, color: string, seg = 16, look?: Look, open = false): void {
    this.at([p[0], p[1] + h / 2, p[2]], [0, 0, 0], 1, () => this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), color, look));
  }

  /** Round bar from a to b. */
  bar(a: V3, b: V3, r: number, color: string, seg = 7, look?: Look): void {
    const from = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(from);
    const h = d.length();
    const old = this.m;
    this.m = old.clone().multiply(new THREE.Matrix4().compose(
      from.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1),
    ));
    this.add(new THREE.CylinderGeometry(r, r, h, seg, 1), color, look);
    this.m = old;
  }

  /** Bent tube through points. */
  tube(pts: readonly V3[], r: number, color: string, steps = 8, seg = 6, look?: Look): void {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(curve, steps, r, seg), color, look);
  }

  /** Turned shape from [radius, height] pairs. */
  lathe(pts: readonly (readonly [number, number])[], color: string, seg = 22, look?: Look): void {
    this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), color, look);
  }

  /** Builds the mesh. `width` is the outline width as it appears on the fighting plane. */
  build(width: number, inkColor: string, fog = true): THREE.Mesh {
    const body = new THREE.BufferGeometry();
    const attr = (list: Floats, size: number) => new THREE.BufferAttribute(list.done(), size);
    const [position, sway] = [attr(this.pos, 3), attr(this.swy, 1)];
    body.setAttribute('position', position);
    body.setAttribute('normal', attr(this.nor, 3));
    body.setAttribute('color', attr(this.col, 3));
    body.setAttribute('sway', sway);
    body.setAttribute('glow', attr(this.glw, 1));
    body.setIndex(new THREE.BufferAttribute(this.idx.done(), 1));
    const mat = toonVertex.clone();
    mat.fog = fog;
    windy(mat, 'scenery', '#include <begin_vertex>', true);
    const mesh = new THREE.Mesh(body, mat);

    const hull = new THREE.BufferGeometry();
    hull.setAttribute('position', position);
    hull.setAttribute('normal', attr(this.out, 3));
    hull.setAttribute('sway', sway);
    hull.setIndex(new THREE.BufferAttribute(this.inkIdx.done(), 1));
    const line = new THREE.MeshBasicMaterial({ color: inkColor, side: THREE.BackSide, fog });
    // The width grows with distance, so lines look equally thin everywhere.
    windy(line, `scenery-ink ${width}`, `vec3 transformed = position + normal * ${width.toFixed(2)} * (${EYE_Z.toFixed(1)} - position.z) / ${EYE_Z.toFixed(1)};`);
    const outline = new THREE.Mesh(hull, line);
    mesh.add(outline);
    mesh.frustumCulled = outline.frustumCulled = false;
    return mesh;
  }
}
