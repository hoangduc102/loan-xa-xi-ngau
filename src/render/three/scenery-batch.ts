// Collects many small painted shapes into one mesh plus one outline mesh, so the whole
// landscape costs two draw calls. Vertices can sway in the wind, done on the GPU.

import * as THREE from 'three';
import { mix } from '../stage/kit.ts';
import { EYE_Z } from './world.ts';
import { toonVertex } from './kit.ts';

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

const TAU = Math.PI * 2;

// Unit shapes, reused through the transform stack.
const SPHERES = [new THREE.SphereGeometry(1, 6, 4), new THREE.SphereGeometry(1, 10, 6), new THREE.SphereGeometry(1, 15, 9)];
const DOMES = [new THREE.SphereGeometry(1, 7, 3, 0, TAU, 0, 1.85), new THREE.SphereGeometry(1, 11, 4, 0, TAU, 0, 1.85), new THREE.SphereGeometry(1, 20, 7, 0, TAU, 0, 1.85)];
const BOX = new THREE.BoxGeometry(1, 1, 1);

export class Batch {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly swy: number[] = [];
  private readonly glw: number[] = [];
  private readonly out: number[] = []; // smooth outline direction
  private readonly idx: number[] = [];
  private readonly inkIdx: number[] = [];
  private m = IDENTITY;
  /** Everything added is washed out towards this colour. */
  haze = '#EEF6FA';
  pale = 0.25;

  /** Runs `draw` inside a moved, rotated (z, then x, then y) and scaled frame. */
  at(p: V3, r: V3, s: number | V3, draw: () => void): void {
    const old = this.m;
    const k = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    this.m = old.clone().multiply(new THREE.Matrix4().compose(
      new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), k,
    ));
    draw();
    this.m = old;
  }

  add(geo: THREE.BufferGeometry, color: string, look: Look = {}): void {
    const { ink = 1, sway = 0, glow = 0 } = look;
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    const base = this.pos.length / 3;
    const c = new THREE.Color(mix(color, this.haze, this.pale));
    const nm = new THREE.Matrix3().getNormalMatrix(this.m);
    const v = new THREE.Vector3();
    const sum = new Map<string, THREE.Vector3>();
    const keys: string[] = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      this.swy.push(typeof sway === 'number' ? sway : sway(v.x, v.y, v.z));
      this.glw.push(glow);
      const key = `${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`;
      v.applyMatrix4(this.m);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      this.nor.push(v.x, v.y, v.z);
      this.col.push(c.r, c.g, c.b);
      // Corners share one averaged direction, so the outline never tears.
      const a = sum.get(key);
      if (a) a.add(v);
      else sum.set(key, v.clone());
      keys.push(key);
    }
    for (const key of keys) {
      const a = sum.get(key)!;
      const l = (a.length() || 1) / ink;
      this.out.push(a.x / l, a.y / l, a.z / l);
    }
    const index = geo.index;
    const count = index ? index.count : p.count;
    const flip = this.m.determinant() < 0;
    for (let i = 0; i < count; i += 3) {
      const t = [0, flip ? 2 : 1, flip ? 1 : 2].map((k) => base + (index ? index.getX(i + k) : i + k));
      const side = this.facing(t[0]!, t[1]!, t[2]!);
      if (side >= 0) this.idx.push(...t);
      if (ink && side <= 0) this.inkIdx.push(...t);
    }
  }

  /**
   * 1 if the triangle faces every place the eye can be, -1 if it faces none, else 0.
   * Backs of things (and fronts of outlines) are never seen, so they are left out.
   */
  private facing(i: number, j: number, k: number): number {
    const q = this.pos;
    const [ax, ay, az] = [q[i * 3]!, q[i * 3 + 1]!, q[i * 3 + 2]!];
    const [ux, uy, uz] = [q[j * 3]! - ax, q[j * 3 + 1]! - ay, q[j * 3 + 2]! - az];
    const [vx, vy, vz] = [q[k * 3]! - ax, q[k * 3 + 1]! - ay, q[k * 3 + 2]! - az];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    let seen = 0;
    for (const x of EYE_X) for (const y of EYE_Y) if (nx * (x - ax) + ny * (y - ay) + nz * (EYE_Z - az) > 0) seen++;
    return seen === 4 ? 1 : seen === 0 ? -1 : 0;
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
    const position = new THREE.Float32BufferAttribute(this.pos, 3);
    const sway = new THREE.Float32BufferAttribute(this.swy, 1);
    body.setAttribute('position', position);
    body.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    body.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    body.setAttribute('sway', sway);
    body.setAttribute('glow', new THREE.Float32BufferAttribute(this.glw, 1));
    body.setIndex(this.idx);
    const mat = toonVertex.clone();
    mat.fog = fog;
    windy(mat, 'scenery', '#include <begin_vertex>', true);
    const mesh = new THREE.Mesh(body, mat);

    const hull = new THREE.BufferGeometry();
    hull.setAttribute('position', position);
    hull.setAttribute('normal', new THREE.Float32BufferAttribute(this.out, 3));
    hull.setAttribute('sway', sway);
    hull.setIndex(this.inkIdx);
    const line = new THREE.MeshBasicMaterial({ color: inkColor, side: THREE.BackSide, fog });
    // The width grows with distance, so lines look equally thin everywhere.
    windy(line, `scenery-ink ${width}`, `vec3 transformed = position + normal * ${width.toFixed(2)} * (${EYE_Z.toFixed(1)} - position.z) / ${EYE_Z.toFixed(1)};`);
    const outline = new THREE.Mesh(hull, line);
    mesh.add(outline);
    mesh.frustumCulled = outline.frustumCulled = false;
    return mesh;
  }
}
