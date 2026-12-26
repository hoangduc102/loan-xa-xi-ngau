// Tools shared by the floating market and the old town roofs. A Pile is a scenery Batch with
// more to offer: it welds outlines without building strings (these arenas hold far more parts),
// takes a line width and colour per part, colours that change with the place, and lamps that
// shine by themselves.

import * as THREE from 'three';
import { C } from '../../contracts.ts';
import { mix } from '../../stage/kit.ts';
import { canvasTexture } from '../kit.ts';
import { Batch, lamps, wind, type V3 } from '../scenery-batch.ts';
import { EYE_Z } from '../world.ts';

export { lamps, wind, type V3 };
type Geo = THREE.BufferGeometry;

export interface Look {
  ink?: number; // outline width factor, 0 = none
  line?: string; // outline colour, else the one given to `build`
  glow?: number; // lit from inside by `lamps`, 0..1
  sway?: number | ((x: number, y: number, z: number) => number);
}

// Where the eye can be, seen from the middle of an arena.
const EYE_X = [-1750, 1750] as const;
const EYE_Y = [170, 1250] as const;

const stepped = (steps: readonly number[]): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array(steps), steps.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
};
// Platforms get the contrast of the cakes, everything behind them the soft ramp of the scenery.
const CRISP = stepped(Array.from({ length: 16 }, (_, i) => (i < 8 ? 128 : i < 11 ? 200 : 255)));
const SOFT = stepped([150, 215, 255]);

const SWAY = `
  float gust = sin(uWind * 1.4 + position.x * 0.004 + position.z * 0.003);
  transformed.x += fx.x * gust;
  transformed.y += fx.x * 0.4 * sin(uWind * 1.9 + position.x * 0.006);`;

function material(hull: boolean, crisp: boolean, fog: boolean): THREE.Material {
  const m = hull
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: crisp ? CRISP : SOFT, fog });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.uniforms.uLamps = lamps;
    shader.vertexShader = `attribute vec2 fx;\nuniform float uWind;\n${hull ? 'attribute vec3 pen;' : 'varying float vGlow;'}\n`
      + shader.vertexShader.replace('#include <begin_vertex>', hull
        // The width grows with distance, so lines look equally thin everywhere.
        ? `vec3 transformed = position + pen * (${EYE_Z.toFixed(1)} - position.z) / ${EYE_Z.toFixed(1)};${SWAY}`
        : `#include <begin_vertex>${SWAY}\n  vGlow = fx.y;`);
    if (hull) return;
    shader.fragmentShader = 'varying float vGlow;\nuniform float uLamps;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      '  outgoingLight = mix(outgoingLight, diffuseColor.rgb, vGlow * uLamps);\n#include <opaque_fragment>',
    ).replace(
      '#include <fog_fragment>', // lamps shine through some of the haze
      '  vec3 lamp = gl_FragColor.rgb;\n#include <fog_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, lamp, vGlow * uLamps * 0.5);',
    );
  };
  m.customProgramCacheKey = () => `pile ${hull}`;
  return m;
}

const materials = new Map<string, THREE.Material>();
const shared = (hull: boolean, crisp: boolean, fog: boolean): THREE.Material => {
  const key = `${hull} ${crisp} ${fog}`;
  let m = materials.get(key);
  if (!m) materials.set(key, (m = material(hull, crisp, fog)));
  return m;
};

/** For every vertex the number of its place, so that corners can share one outline direction. */
interface Weld { of: Uint32Array; n: number }
const welds = new WeakMap<Geo, Weld>();

function weld(geo: Geo): Weld {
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

const inks = new Map<string, THREE.Color>();
const inkColor = (hex: string): THREE.Color => {
  let c = inks.get(hex);
  if (!c) inks.set(hex, (c = new THREE.Color(hex)));
  return c;
};

const PLAIN = {};
let sums = new Float32Array(3000);
const v = new THREE.Vector3();
const tone = new THREE.Color();
const normals = new THREE.Matrix3();

export class Pile extends Batch {
  /** Last word on every vertex colour, by its place in the model. */
  wash: ((c: THREE.Color, x: number, y: number, z: number) => void) | null = null;
  /** For models that turn around: keeps their backs. */
  round = false;
  private readonly p: number[] = [];
  private readonly nr: number[] = [];
  private readonly rgb: number[] = [];
  private readonly fx: number[] = [];
  private readonly pen: number[] = [];
  private readonly line: (string | undefined)[] = [];
  private readonly face: number[] = [];
  private readonly hull: number[] = [];
  private frame = new THREE.Matrix4();
  private readonly shades = new Map<string, THREE.Color>();

  override haze = '#EEF6FA';
  override pale = 0;

  override at(p: V3, r: V3, s: number | V3, draw: () => void): void {
    const was = this.frame;
    const k = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    this.frame = was.clone().multiply(new THREE.Matrix4().compose(
      new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), k,
    ));
    draw();
    this.frame = was;
  }

  override bar(a: V3, b: V3, r: number, color: string, seg = 7, look?: Look): void {
    this.rod(a, b, r, r, color, seg, look);
  }

  /** Bar from a to b that changes its thickness. */
  rod(a: V3, b: V3, r0: number, r1: number, color: string, seg = 7, look?: Look): void {
    const from = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(from);
    const h = d.length();
    const was = this.frame;
    this.frame = was.clone().multiply(new THREE.Matrix4().compose(
      from.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1),
    ));
    this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1), color, look);
    this.frame = was;
  }

  /** `color` null keeps the colours the geometry brings along. */
  override add(geo: Geo, color: string | null, look: Look = PLAIN): void {
    const { ink = 1, sway = 0, glow = 0, line } = look;
    const p = geo.getAttribute('position').array;
    const n = geo.getAttribute('normal').array;
    const own = color === null ? geo.getAttribute('color').array : null;
    const count = p.length / 3;
    const base = this.p.length / 3;
    const c = this.shade(color ?? '#ffffff');
    normals.getNormalMatrix(this.frame);
    const w = ink ? weld(geo) : null;
    if (w) {
      if (sums.length < w.n * 3) sums = new Float32Array(w.n * 3 + 3000);
      sums.fill(0, 0, w.n * 3);
    }
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
      this.fx.push(typeof sway === 'number' ? sway : sway(x, y, z), glow);
      v.set(x, y, z).applyMatrix4(this.frame);
      this.p.push(v.x, v.y, v.z);
      if (own) tone.setRGB(own[i * 3]!, own[i * 3 + 1]!, own[i * 3 + 2]!).lerp(inkColor(this.haze), this.pale);
      else tone.copy(c);
      this.wash?.(tone, v.x, v.y, v.z);
      this.rgb.push(tone.r, tone.g, tone.b);
      v.set(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!).applyMatrix3(normals).normalize();
      this.nr.push(v.x, v.y, v.z);
      if (w) {
        const o = w.of[i]! * 3;
        sums[o]! += v.x;
        sums[o + 1]! += v.y;
        sums[o + 2]! += v.z;
      }
      this.line.push(line);
    }
    for (let i = 0; i < count; i++) {
      if (!w) {
        this.pen.push(0, 0, 0);
        continue;
      }
      const o = w.of[i]! * 3;
      const l = (Math.hypot(sums[o]!, sums[o + 1]!, sums[o + 2]!) || 1) / ink;
      this.pen.push(sums[o]! / l, sums[o + 1]! / l, sums[o + 2]! / l);
    }
    const index = geo.index?.array;
    const total = index ? index.length : count;
    const flip = this.frame.determinant() < 0;
    for (let i = 0; i < total; i += 3) {
      const a = base + (index ? index[i]! : i);
      const b = base + (index ? index[i + (flip ? 2 : 1)]! : i + (flip ? 2 : 1));
      const d = base + (index ? index[i + (flip ? 1 : 2)]! : i + (flip ? 1 : 2));
      const side = this.round ? 0 : this.seen(a, b, d);
      if (side >= 0) this.face.push(a, b, d);
      if (ink && side <= 0) this.hull.push(a, b, d);
    }
  }

  private shade(color: string): THREE.Color {
    const key = `${color} ${this.haze} ${this.pale}`;
    let c = this.shades.get(key);
    if (!c) this.shades.set(key, (c = new THREE.Color(this.pale ? mix(color, this.haze, this.pale) : color)));
    return c;
  }

  /** 1 if the triangle faces every place the eye can be, -1 if it faces none, else 0. */
  private seen(i: number, j: number, k: number): number {
    const q = this.p;
    const [ax, ay, az] = [q[i * 3]!, q[i * 3 + 1]!, q[i * 3 + 2]!];
    const [ux, uy, uz] = [q[j * 3]! - ax, q[j * 3 + 1]! - ay, q[j * 3 + 2]! - az];
    const [vx, vy, vz] = [q[k * 3]! - ax, q[k * 3 + 1]! - ay, q[k * 3 + 2]! - az];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    let n = 0;
    for (const x of EYE_X) for (const y of EYE_Y) if (nx * (x - ax) + ny * (y - ay) + nz * (EYE_Z - az) > 0) n++;
    return n === 4 ? 1 : n === 0 ? -1 : 0;
  }

  // ---- more shapes ----

  /** Disc lying flat, or an oval one. */
  disc(p: V3, rx: number, rz: number, color: string, seg = 16, look: Look = { ink: 0 }): void {
    this.at(p, [-Math.PI / 2, 0, 0], [rx, rz, 1], () => this.add(circle(seg), color, look));
  }

  /** Picture on a flat sheet looking towards the viewer. */
  sheet(p: V3, draw: (s: THREE.Shape) => void, color: string, look: Look = { ink: 0 }, curve = 6): void {
    const s = new THREE.Shape();
    draw(s);
    this.at(p, [0, 0, 0], 1, () => this.add(new THREE.ShapeGeometry(s, curve), color, look));
  }

  /**
   * One mesh with its outline. `width` is the outline width as it appears on the fighting
   * plane; `crisp` gives it the contrast of a platform.
   */
  override build(width: number, inkHex: string = C.ink, fog = true, crisp = false): THREE.Mesh {
    const attr = (list: number[], size: number) => new THREE.Float32BufferAttribute(list, size);
    const [position, fx] = [attr(this.p, 3), attr(this.fx, 2)];
    const body = new THREE.BufferGeometry();
    body.setAttribute('position', position);
    body.setAttribute('normal', attr(this.nr, 3));
    body.setAttribute('color', attr(this.rgb, 3));
    body.setAttribute('fx', fx);
    body.setIndex(this.face);
    const mesh = new THREE.Mesh(body, shared(false, crisp, fog));
    mesh.frustumCulled = false;
    if (!this.hull.length) return mesh;
    const pen = new Float32Array(this.pen);
    const col = new Float32Array(this.pen.length);
    for (let i = 0; i < pen.length; i++) pen[i]! *= width;
    this.line.forEach((l, i) => inkColor(l ?? inkHex).toArray(col, i * 3));
    const hull = new THREE.BufferGeometry();
    hull.setAttribute('position', position);
    hull.setAttribute('pen', new THREE.BufferAttribute(pen, 3));
    hull.setAttribute('color', new THREE.BufferAttribute(col, 3));
    hull.setAttribute('fx', fx);
    hull.setIndex(this.hull);
    const outline = new THREE.Mesh(hull, shared(true, false, fog));
    outline.frustumCulled = false;
    mesh.add(outline);
    return mesh;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const circles = new Map<number, Geo>();
const circle = (seg: number): Geo => {
  let g = circles.get(seg);
  if (!g) circles.set(seg, (g = new THREE.CircleGeometry(1, seg)));
  return g;
};

// ---------------------------------------------------------------- flat, unlit things

/** Unlit shapes with a colour (and opacity) per corner: skies, mist, light. */
export class Flat {
  private readonly p: number[] = [];
  private readonly rgba: number[] = [];
  private readonly idx: number[] = [];

  /** Grid of points, row by row. */
  grid(cols: number, rows: number, at: (i: number, j: number) => readonly [V3, string, number?]): void {
    const o = this.p.length / 3;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const [p, color, a = 1] = at(i, j);
        this.p.push(...p);
        const c = inkColor(color);
        this.rgba.push(c.r, c.g, c.b, a);
        if (i === cols - 1 || j === rows - 1) continue;
        const k = o + j * cols + i;
        this.idx.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols);
      }
    }
  }

  /** Oval, or a ring when `hole` is above 0. `rim` is the opacity at the edge. */
  oval([x, y, z]: V3, rx: number, ry: number, color: string, a = 1, rim = a, seg = 40, hole = 0): void {
    this.grid(seg + 1, 2, (i, j) => {
      const t = (i / seg) * Math.PI * 2;
      const k = j ? 1 : hole;
      return [[x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k, z], color, j ? rim : a];
    });
  }

  /** Bank of mist that fades out on every side. */
  mist([x, y, z]: V3, w: number, h: number, color: string, a: number): void {
    this.grid(6, 5, (i, j) => {
      const u = [-1, -0.62, -0.2, 0.2, 0.62, 1][i]!;
      const k = [-1, -0.5, 0, 0.5, 1][j]!;
      const fade = (1 - u * u) * (1 - k * k) ** 1.4;
      return [[x + (u * w) / 2, y + (k * h) / 2, z], color, a * fade];
    });
  }

  shape(s: THREE.Shape, [x, y, z]: V3, k: number, color: string, a = 1): void {
    const g = new THREE.ShapeGeometry(s, 8);
    const q = g.getAttribute('position').array;
    const o = this.p.length / 3;
    const c = inkColor(color);
    for (let i = 0; i < q.length; i += 3) {
      this.p.push(x + q[i]! * k, y + q[i + 1]! * k, z);
      this.rgba.push(c.r, c.g, c.b, a);
    }
    for (const i of g.index!.array) this.idx.push(o + i);
  }

  build(solid: boolean, fog = false): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgba, 4));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: !solid, depthWrite: solid, fog, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    return m;
  }
}

// ---------------------------------------------------------------- painted boards

type G = CanvasRenderingContext2D;
interface Cell { x: number; y: number; w: number; h: number; draw(g: G): void }

/** Boards with writing. All of an arena share one texture; `build` makes a mesh of those hung since. */
export class Signs {
  private readonly cells: Cell[] = [];
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly tex: THREE.CanvasTexture;
  private readonly size: HTMLCanvasElement;
  private p: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  private x = 2;
  private y = 2;
  private row = 0;

  constructor(w: number, h: number, tint = '#ffffff') {
    this.tex = canvasTexture(w, h, () => {});
    this.size = this.tex.image as HTMLCanvasElement;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, color: tint });
  }

  /** Keeps a w x h board of the texture. `draw` works in its pixels from 0, 0. */
  cell(w: number, h: number, draw: (g: G) => void): number {
    if (this.x + w + 2 > this.size.width) {
      this.x = 2;
      this.y += this.row + 4;
      this.row = 0;
    }
    if (this.y + h + 2 > this.size.height) throw new Error('signs: texture is full');
    this.cells.push({ x: this.x, y: this.y, w, h, draw });
    this.x += w + 4;
    this.row = Math.max(this.row, h);
    return this.cells.length - 1;
  }

  /** Hangs a board, centred on `at`. */
  hang(cell: number, at: V3, w: number, h: number, rot: V3 = [0, 0, 0]): void {
    const c = this.cells[cell]!;
    const e = new THREE.Euler(...rot, 'YXZ');
    const o = this.p.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      v.set((i * w) / 2, (j * h) / 2, 0).applyEuler(e);
      this.p.push(at[0] + v.x, at[1] + v.y, at[2] + v.z);
      this.uv.push((c.x + (i > 0 ? c.w : 0)) / this.size.width, 1 - (c.y + (j > 0 ? 0 : c.h)) / this.size.height);
    }
    this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  build(): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    this.p = [];
    this.uv = [];
    this.idx = [];
    const m = new THREE.Mesh(g, this.mat);
    m.frustumCulled = false;
    return m;
  }

  /** Paints the texture, and once more if the letters were still loading. */
  paint(): void {
    const g = this.size.getContext('2d')!;
    const all = () => {
      for (const c of this.cells) {
        g.save();
        g.beginPath();
        g.rect(c.x, c.y, c.w, c.h);
        g.clip();
        g.translate(c.x, c.y);
        g.lineJoin = g.lineCap = 'round';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        c.draw(g);
        g.restore();
      }
      this.tex.needsUpdate = true;
    };
    all();
    if (FONTS.every((f) => document.fonts.check(f, LETTERS))) return;
    Promise.all(FONTS.map((f) => document.fonts.load(f, LETTERS))).then(all, () => {});
  }
}

const FONTS = ['40px "Coiny"', '800 40px "Baloo 2"'];
const LETTERS = 'Phở Bánh Mì ế ữ ợ';

/** Shop lettering, fitted into `w`. The font has no proper capital V, so those words are set in Baloo 2. */
export function letters(g: G, text: string, x: number, y: number, size: number, w: number, color: string, edge = ''): void {
  const font = (s: number) => (text.includes('V') ? `800 ${s * 0.96}px "Baloo 2", sans-serif` : `${s}px "Coiny", "Arial Rounded MT Bold", sans-serif`);
  g.font = font(size);
  const wide = g.measureText(text).width;
  if (wide > w) g.font = font((size * w) / wide);
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = size * 0.24;
    g.strokeText(text, x, y);
  }
  g.fillStyle = color;
  g.fillText(text, x, y);
}
