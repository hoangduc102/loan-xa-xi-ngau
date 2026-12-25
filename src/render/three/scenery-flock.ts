// Every painted sprite in the air (kites, balloons, petals, little faces) lives in one
// texture and one mesh, rewritten each frame: a single draw call for all of them.

import * as THREE from 'three';
import { Art, bake, type Sprite } from '../stage/kit.ts';
import { bakeFloaters, bakeKites } from '../stage/sky.ts';
import { canvasTexture } from './kit.ts';

const SIZE = 2048;
const FACE_INK = '#8F80B8';

interface Cell { x: number; y: number; w: number; h: number; u0: number; v0: number; u1: number; v1: number }

// kite, x, y, z, size, string end x, y, z, sway phase; listed from far to near
const KITES: readonly (readonly [number, number, number, number, number, number, number, number, number])[] = [
  [2, -2900, 260, -2800, 2.5, -2500, -640, -2700, 5.2],
  [2, 1330, 330, -2600, 2.6, 900, -520, -2700, 3.1],
  [0, 470, 330, -2050, 2.35, -470, -470, -2480, 0],
  [3, 2150, 250, -1750, 2.1, 1650, -640, -2300, 4.4],
  [1, -1330, 300, -1550, 2, -1500, -640, -2300, 1.7],
];
// floater, x, y, z, size, speed x, speed y, spin
const FLOATS: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
  [2, 2100, 0, -1900, 2.1, 5, 17, 0], [0, -1750, -300, -1700, 2, 6, 19, 0], [1, 980, 100, -1300, 1.8, -5, 16, 0],
  [2, -760, -500, -1100, 1.6, 4, 17, 0], [0, 1500, 300, -1000, 1.7, -4, 20, 0],
  [3, -1200, 200, -1000, 1.7, 26, -30, 0.7], [4, -300, 500, -900, 1.7, 22, -34, -0.6], [5, 500, -100, -850, 1.7, 28, -28, 0.8],
  [3, 1200, 400, -750, 1.5, 24, -32, -0.7], [6, -700, 0, -700, 1.4, 12, -22, 0.5], [7, 200, 300, -650, 1.4, 10, -24, -0.4],
  [8, 900, -300, -600, 1.4, 14, -20, 0.6], [4, -1000, -200, -560, 1.4, 24, -30, 0.7], [5, 640, 100, -480, 1.3, 27, -31, -0.6],
];
const SPAN_X = 5200;
const SPAN_Y = 2200;
const STEPS = 10; // segments per kite string

/** Face stuck to a model. `follow` names the cloud group it drifts with, -1 for none. */
export interface Face { kind: 0 | 1 | 2; x: number; y: number; z: number; s: number; follow?: number }
const FACE_KINDS = ['zz', 'hi', 'joy'] as const;

export interface Flock {
  root: THREE.Object3D;
  /** Multiplies every sprite, and the colour of the kite strings. */
  tint: THREE.Color;
  string: THREE.Color;
  update(t: number, drift: readonly number[]): void;
}

export function createFlock(faces: readonly Face[]): Flock {
  const kites = bakeKites(2.4);
  const sprites: Sprite[] = [
    ...kites.flatMap((k) => [k.tail, k.body]),
    ...bakeFloaters(2.2),
    ...FACE_KINDS.map((k) => bake(-36, -20, 72, 46, 4, (g) => new Art(g, FACE_INK, 3.4).face(0, 0, 20, k))),
  ];
  const cells: Cell[] = [];
  let cx = 4;
  let cy = 4;
  let row = 0;
  const map = canvasTexture(SIZE, SIZE / 2, (g) => {
    // A trace of lilac in the empty parts keeps filtered edges from turning black.
    g.fillStyle = 'rgba(185,188,221,0.012)';
    g.fillRect(0, 0, SIZE, SIZE / 2);
    for (const s of sprites) {
      if (cx + s.c.width + 6 > SIZE) { cx = 4; cy += row + 6; row = 0; }
      g.drawImage(s.c, cx, cy);
      cells.push({
        x: s.x, y: s.y, w: s.w, h: s.h,
        u0: cx / SIZE, u1: (cx + s.c.width) / SIZE, v0: 1 - (cy / SIZE) * 2, v1: 1 - ((cy + s.c.height) / SIZE) * 2,
      });
      cx += s.c.width + 6;
      row = Math.max(row, s.c.height);
      s.c.width = 0;
    }
  });

  const n = faces.length + KITES.length * 2 + FLOATS.length;
  const pos = new Float32Array(n * 12);
  const uv = new Float32Array(n * 8);
  const idx: number[] = [];
  for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const paper = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, alphaTest: 0.03, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(geo, paper);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  const setCell = (i: number, c: Cell): void => { uv.set([c.u0, c.v0, c.u1, c.v0, c.u0, c.v1, c.u1, c.v1], i * 8); };
  /** Sprite units are y down; the world is y up. `yaw` turns the picture around its upright axis. */
  const quad = (i: number, c: Cell, x: number, y: number, z: number, rot: number, k: number, yaw: number): void => {
    const cr = Math.cos(rot) * k;
    const sr = Math.sin(rot) * k;
    const cw = Math.cos(yaw);
    const sw = Math.sin(yaw);
    for (let v = 0; v < 4; v++) {
      const lx = c.x + (v & 1 ? c.w : 0);
      const ly = c.y + (v & 2 ? c.h : 0);
      const px = lx * cr - ly * sr;
      const o = i * 12 + v * 3;
      pos[o] = x + px * cw;
      pos[o + 1] = y - (lx * sr + ly * cr);
      pos[o + 2] = z + px * sw;
    }
  };

  const FACE0 = kites.length * 2 + 9;
  faces.forEach((f, i) => setCell(i, cells[FACE0 + f.kind]!));
  KITES.forEach(([kind], i) => { setCell(faces.length + i * 2, cells[kind * 2]!); setCell(faces.length + i * 2 + 1, cells[kind * 2 + 1]!); });
  const AIR0 = faces.length + KITES.length * 2;
  FLOATS.forEach(([kind], i) => setCell(AIR0 + i, cells[kites.length * 2 + kind]!));

  const line = new Float32Array(KITES.length * STEPS * 6);
  const lineGeo = new THREE.BufferGeometry();
  const lineAttr = new THREE.BufferAttribute(line, 3).setUsage(THREE.DynamicDrawUsage);
  lineGeo.setAttribute('position', lineAttr);
  const thread = new THREE.LineBasicMaterial();
  const strings = new THREE.LineSegments(lineGeo, thread);
  strings.frustumCulled = false;

  const root = new THREE.Group();
  root.add(strings, mesh);
  const wrap = (v: number, span: number): number => v - Math.floor(v / span + 0.5) * span;

  return {
    root,
    tint: paper.color,
    string: thread.color,
    update(t, drift) {
      for (let i = 0; i < faces.length; i++) {
        const f = faces[i]!;
        const c = cells[FACE0 + f.kind]!;
        quad(i, c, f.x + (f.follow === undefined ? 0 : drift[f.follow]!), f.y, f.z, 0, f.s, 0);
      }
      for (let i = 0; i < KITES.length; i++) {
        const [kind, kx, ky, kz, k, ex, ey, ez, ph] = KITES[i]!;
        const sway = Math.sin(t * 0.7 + ph);
        const x = kx + sway * 34;
        const y = ky + Math.sin(t * 1.13 + ph * 2) * 20;
        const rot = sway * 0.13 + (kx < ex ? -0.12 : 0.12);
        const yaw = Math.cos(t * 0.55 + ph) * 0.5;
        const [tx, ty] = kites[kind]!.tailAt;
        const hx = (tx * Math.cos(rot) - ty * Math.sin(rot)) * k;
        const hy = (tx * Math.sin(rot) + ty * Math.cos(rot)) * k;
        quad(faces.length + i * 2, cells[kind * 2]!, x + hx * Math.cos(yaw), y - hy, kz + hx * Math.sin(yaw) - 1, rot * 0.4 + Math.sin(t * 1.9 + ph) * 0.2, k, yaw);
        quad(faces.length + i * 2 + 1, cells[kind * 2 + 1]!, x, y, kz, rot, k, yaw);
        // Slack string, drawn as a parabola.
        for (let j = 0; j < STEPS * 2; j++) {
          const q = ((j + 1) >> 1) / STEPS;
          const o = (i * STEPS * 2 + j) * 3;
          line[o] = x + (ex - x) * q;
          line[o + 1] = y + (ey - y) * q - 4 * q * (1 - q) * (90 + sway * 25);
          line[o + 2] = kz + (ez - kz) * q;
        }
      }
      for (let i = 0; i < FLOATS.length; i++) {
        const [kind, x, y, z, k, vx, vy, spin] = FLOATS[i]!;
        const rot = spin ? t * spin + x : Math.sin(t * 1.1 + x) * 0.1;
        quad(AIR0 + i, cells[kites.length * 2 + kind]!, wrap(x + vx * t + Math.sin(t * 0.9 + x) * 24, SPAN_X), wrap(y + vy * t - 150, SPAN_Y) + 150, z, rot, k, spin ? Math.sin(t * 1.3 + x) * 0.9 : 0);
      }
      posAttr.needsUpdate = true;
      lineAttr.needsUpdate = true;
    },
  };
}
