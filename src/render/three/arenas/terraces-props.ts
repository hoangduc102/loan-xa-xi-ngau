// Life in the valley: a stilt village, a waterfall and the wheel it turns, buffaloes, bamboo,
// a brocade banner and white egrets.

import * as THREE from 'three';
import { mix, rng } from '../../stage/kit.ts';
import { canvasTexture, merge, paint } from '../kit.ts';
import { Batch, wind, type V3 } from '../scenery-batch.ts';
import { bamboo, buffalo, haystack } from '../scenery-props.ts';
import type { Slow } from '../slices.ts';
import { Flat } from './terraces-flat.ts';
import { FALL_Z, FLOOR, landY, levelY, river } from './terraces-land.ts';

const HAZE = '#EAF6E4';
const INK = '#A395BE';
const FLAT = { ink: 0 } as const;
const THIN = { ink: 0.6 } as const;
const RIVER = levelY(-1);

const HERD: readonly (readonly [number, number, number, number])[] = [[-830, -2080, -0.3, 2.7], [-1750, -1250, 0.4, 2.6], [1920, -1980, 2.7, 2.5]];
/** Hand of the boy on the first buffalo: he flies the kite that drifts over the fight. */
export const BOY: V3 = [HERD[0]![0] - 10, landY(HERD[0]![0], HERD[0]![1]) + 118, HERD[0]![1] + 30];

/** Box whose lid is smaller than its base: roofs. */
function hip(w0: number, d0: number, w1: number, d1: number, h: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) > 0;
    p.setXYZ(i, p.getX(i) * (up ? w1 : w0), up ? h : 0, p.getZ(i) * (up ? d1 : d0));
  }
  g.computeVertexNormals();
  return g;
}

/** Stilt house, about 110 wide and 115 high. */
function stilt(b: Batch, tone: number): void {
  const [roof, dark] = ([['#E3BE82', '#CDA468'], ['#D8B07C', '#C1945F'], ['#EBCB8E', '#D3AC6B']] as const)[tone % 3]!;
  for (const x of [-42, -14, 14, 42]) for (const z of [-24, 24]) b.box([x, 12, z], [5, 44, 5], z > 0 ? '#C9996C' : '#B58860', z > 0 ? THIN : FLAT);
  b.box([0, 35, 2], [104, 6, 66], '#D9AE7C');
  b.box([0, 54, 0], [90, 36, 50], '#F2D9A8');
  for (let k = -3; k <= 3; k += 2) b.box([k * 13, 54, 25.4], [1.6, 34, 1], '#DDBB85', FLAT);
  b.box([-14, 52, 25.6], [18, 30, 1.6], '#9C6E5A', THIN);
  for (const x of [18, 36]) b.box([x, 57, 25.8], [12, 13, 1.6], '#8FC7D8', THIN);
  b.at([0, 68, 0], [0, 0, 0], 1, () => {
    b.add(hip(126, 86, 82, 12, 46), roof);
    b.add(hip(128, 88, 122, 80, 5), dark, THIN);
    b.box([0, 48, 0], [86, 7, 14], dark, THIN);
    for (const d of [-1, 1]) b.bar([d * 36, 46, 0], [d * 48, 60, 0], 2, dark, 5, THIN);
  });
  // Ladder, a rail with washing, corn under the eave.
  b.box([-30, 16, 45], [16, 46, 3], '#C9996C', THIN, [0.5, 0, 0]);
  b.box([20, 45, 34], [54, 2.4, 2.4], '#C9996C', FLAT);
  for (const [x, c] of [[4, '#E8708C'], [18, '#6E96CC'], [32, '#FFD77A']] as const) b.box([x, 38, 35], [11, 15, 1.4], c, THIN);
  for (let k = 0; k < 3; k++) b.ball([-46 + k * 7, 63, 33], [2.4, 5, 2.4], '#FFCF5E', 0, FLAT);
}

function tree(b: Batch, h: number, color: string, light: string): void {
  b.cyl([0, -4, 0], h * 0.05, h * 0.035, h * 0.5, '#C39A74', 6, THIN);
  b.ball([0, h * 0.62, 0], [h * 0.3, h * 0.32, h * 0.28], color, 1, { sway: h * 0.012 });
  b.ball([-h * 0.2, h * 0.5, h * 0.06], h * 0.18, light, 0, { sway: h * 0.012 });
  b.ball([h * 0.18, h * 0.74, h * 0.08], h * 0.17, light, 0, { sway: h * 0.012 });
}

function scarecrow(b: Batch): void {
  b.bar([0, -10, 0], [0, 130, 0], 4, '#C39A74', 6);
  b.bar([-62, 92, 0], [62, 98, 0], 3.4, '#C39A74', 6);
  b.at([0, 40, 0], [0, 0, 0], 1, () => b.add(hip(72, 26, 38, 18, 62), '#7FA7DA', { sway: (_x, y) => (0.6 - y) * 4 }));
  for (const d of [-1, 1]) b.box([d * 38, 92, 0], [40, 18, 14], '#7FA7DA', { sway: 2 });
  b.box([0, 52, 14], [44, 9, 2], '#FFD77A', FLAT);
  b.ball([0, 126, 0], [19, 20, 18], '#FFEBC4', 1);
  b.at([0, 136, 0], [0, 0, 0.14], 1, () => b.add(new THREE.ConeGeometry(42, 32, 16).translate(0, 10, 0), '#F7DFA2'));
}

function rocks(b: Batch): void {
  const at = (x: number, y: number, z: number, r: number, moss: boolean): void => {
    b.ball([x, y, z], [r * 1.12, r, r * 0.8], moss ? '#C3C6D6' : '#D3D3E0', 1);
    if (moss) b.dome([x, y + r * 0.44, z + r * 0.06], [r * 0.92, r * 0.62, r * 0.68], '#A6D68E', 1, THIN);
  };
  for (const d of [-1, 1]) {
    for (const [x, y, z, r, m] of [[210, -700, 40, 120, 1], [190, -540, 0, 110, 0], [150, -400, -30, 104, 1], [270, -450, -40, 110, 1], [120, -270, -70, 92, 0], [210, -240, -80, 96, 1], [330, -640, 20, 104, 1], [120, -760, 90, 56, 0], [330, -300, -90, 90, 1]] as const) {
      at(river(FALL_Z) + d * (x + (d > 0 ? 14 : 0)), y + (d > 0 ? 20 : -14), FALL_Z + 60 + z, r, !!m);
    }
  }
}

/** Sheet of falling water in two leaps. */
function fall(tex: THREE.Texture): THREE.Mesh {
  const x0 = river(FALL_Z);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rows: readonly (readonly [number, number, number])[] = [
    [-168, -40, 62], [-180, -8, 66], [-200, 4, 68], [-300, 8, 74], [-408, 12, 80], [-418, 56, 104], [-434, 72, 112], [-560, 78, 118], [-700, 84, 126], [RIVER, 92, 140],
  ];
  let v = 0;
  rows.forEach(([y, z, w], i) => {
    if (i) v += Math.hypot(y - rows[i - 1]![0], z - rows[i - 1]![1]) / 300;
    for (let k = 0; k <= 4; k++) {
      pos.push(x0 + (k / 2 - 1) * w, y, FALL_Z + z + 60 - Math.abs(k - 2) * 8);
      uv.push(k / 4, -v);
      if (i && k) idx.push((i - 1) * 5 + k - 1, i * 5 + k - 1, (i - 1) * 5 + k, (i - 1) * 5 + k, i * 5 + k - 1, i * 5 + k);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex }));
  m.frustumCulled = false;
  return m;
}

/** Bamboo water wheel around the origin, 200 in radius. */
function wheel(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, color: string): void => void parts.push(paint(g, mix(color, HAZE, 0.22)));
  for (const z of [-26, 26]) {
    add(new THREE.TorusGeometry(190, 5.5, 5, 40).translate(0, 0, z), '#D9AE74');
    add(new THREE.TorusGeometry(112, 3.4, 4, 26).translate(0, 0, z), '#C79A66');
  }
  const N = 18;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    for (const z of [-20, 20]) add(new THREE.CylinderGeometry(2.6, 2.6, 190, 4).translate(0, 95, 0).rotateX(z * 0.0006).rotateZ(a).translate(0, 0, z), '#D3A86E');
    // Paddle and the tube that scoops the water up.
    add(new THREE.BoxGeometry(6, 40, 58).translate(0, 176, 0).rotateZ(a), '#E6C389');
    add(new THREE.CylinderGeometry(8, 8, 52, 7).rotateX(Math.PI / 2 - 0.35).rotateZ(0.5).translate(0, 198, 6).rotateZ(a), '#A9CC7E');
  }
  add(new THREE.CylinderGeometry(15, 15, 90, 10).rotateX(Math.PI / 2), '#B98A5C');
  return merge(parts); // no outline: so thin a frame turns into a scribble with one
}

const MOTIFS = ['#D9536F', '#FFF4DC', '#4C6FAE', '#FFD15E', '#3FA08E'];

/** Woven stripes, zigzags and diamonds. */
const brocade = (): THREE.CanvasTexture => canvasTexture(128, 384, (g) => {
  g.fillStyle = '#C9405F';
  g.fillRect(0, 0, 128, 384);
  let y = 0;
  const band = (h: number, back: string, draw?: () => void): void => {
    g.fillStyle = back;
    g.fillRect(0, y, 128, h);
    g.save();
    g.translate(0, y);
    draw?.();
    g.restore();
    y += h;
  };
  const zig = (color: string, h: number, w: number) => (): void => {
    g.strokeStyle = color;
    g.lineWidth = 6;
    g.beginPath();
    for (let x = 0; x <= 128; x += w) g.lineTo(x, (x / w) % 2 ? h - 7 : 7);
    g.stroke();
  };
  const gems = (color: string, core: string, h: number) => (): void => {
    for (let x = 16; x < 128; x += 32) {
      for (const [r, c] of [[h * 0.44, color], [h * 0.2, core]] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x, h / 2 - r);
        g.lineTo(x + r, h / 2);
        g.lineTo(x, h / 2 + r);
        g.lineTo(x - r, h / 2);
        g.fill();
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    band(8, MOTIFS[3]!);
    band(34, k % 2 ? '#C9405F' : '#3D5C9C', gems('#FFF4DC', k % 2 ? '#3D5C9C' : '#D9536F', 34));
    band(8, MOTIFS[1]!);
    band(28, k % 2 ? '#3FA08E' : '#C9405F', zig('#FFD15E', 28, 16));
    band(8, MOTIFS[3]!);
    band(42, k % 2 ? '#3D5C9C' : '#C9405F', gems('#FFD15E', '#3FA08E', 42));
  }
});

/** Banner on a tall bamboo pole, the cloth waving from its upper edge down. */
function banner(x: number, y: number, z: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(118, 330, 3, 14).translate(70, -170, 0);
  const mat = new THREE.MeshBasicMaterial({ map: brocade(), side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      float low = -position.y / 330.0;
      transformed.x += sin(uWind * 2.2 + low * 4.2) * 22.0 * low + 26.0 * low * low;
      transformed.z += cos(uWind * 2.2 + low * 4.2) * 26.0 * low;`);
  };
  mat.customProgramCacheKey = () => 'terraces-banner';
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.frustumCulled = false;
  return m;
}

// x, y, z, size, phase
const BIRDS: readonly (readonly [number, number, number, number, number])[] = [[0, 0, 0, 1, 0], [-110, 34, -60, 0.9, 1.1], [-215, 6, -40, 0.95, 2.3], [-120, -58, 40, 0.92, 3.2], [-250, -92, 60, 0.86, 4.4]];

/** Egrets in a loose line; their wings beat in the vertex shader. */
function egrets(): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const flap: number[] = [];
  const idx: number[] = [];
  const white = new THREE.Color('#FFFFFF');
  const shade = new THREE.Color('#D9DEEE');
  const beak = new THREE.Color('#F2B45E');
  for (const [bx, by, bz, s, ph] of BIRDS) {
    const put = (x: number, y: number, z: number, lift: number, c: THREE.Color): number => {
      pos.push(bx + x * s, by + y * s, bz + z * s);
      col.push(c.r, c.g, c.b);
      flap.push(lift * s, ph);
      return pos.length / 3 - 1;
    };
    const fan = (pts: readonly V3[], lift: readonly number[], c: THREE.Color): void => {
      const first = pts.map(([x, y, z], k) => put(x, y, z, lift[k]!, c))[0]!;
      for (let k = 2; k < pts.length; k++) idx.push(first, first + k - 1, first + k);
    };
    fan([[-46, 2, 0], [-20, 9, 0], [12, 9, 0], [30, 14, 0], [30, 5, 0], [6, -8, 0], [-24, -6, 0]], [0, 0, 0, 0, 0, 0, 0], shade);
    fan([[30, 16, 1], [38, 19, 1], [42, 14, 1], [36, 8, 1], [28, 6, 1]], [0, 0, 0, 0, 0], white);
    fan([[40, 17, 1], [58, 13, 1], [40, 12, 1]], [0, 0, 0], beak);
    for (const d of [-1, 1]) fan([[-14, 6, d], [14, 7, d], [6, 18, d * 40], [-14, 22, d * 66], [-30, 14, d * 44]], [0, 0, 26, 46, 26], d > 0 ? white : shade);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('flap', new THREE.Float32BufferAttribute(flap, 2));
  g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'attribute vec2 flap;\nuniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position;\n  transformed.y += flap.x * sin(uWind * 5.0 + flap.y) + 9.0 * sin(uWind + flap.y);');
  };
  mat.customProgramCacheKey = () => 'terraces-egret';
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

export function* createLife(): Slow<{ still: THREE.Object3D[]; moving: THREE.Object3D[]; update(t: number): void }> {
  const rnd = rng(31);
  const b = new Batch();
  b.haze = HAZE;
  b.pale = 0.2;
  const set = (x: number, z: number, turn: number, s: number, f: () => void): void => b.at([x, landY(x, z), z], [0, turn, 0], s, f);

  // The village, stepping down its knoll, and two farms further off.
  for (const [i, [x, z, turn, s]] of [[-1360, -2700, 0.1, 2.1], [-1085, -2560, -0.12, 2.05], [-1660, -2570, 0.2, 2], [-1250, -2360, 0.05, 2.1], [-1530, -2300, 0.16, 1.95], [-900, -2380, -0.1, 1.9], [2330, -2400, -0.2, 2.2], [2090, -2240, -0.1, 2.1], [-3250, -1880, 0.3, 2.3], [-2960, -1760, 0.25, 2.2]].entries()) {
    set(x!, z!, turn!, s!, () => stilt(b, i));
    yield;
  }
  for (const [x, z, turn, s] of HERD) {
    set(x, z, turn, s, () => buffalo(b));
    yield;
  }
  for (const [x, z, s] of [[-620, -2360, 92], [-500, -2300, 70], [1560, -2150, 96], [-1950, -1500, 104], [2150, -1350, 110], [-2050, -1360, 80]] as const) set(x, z, 0, 1, () => haystack(b, s));
  yield;
  for (const [x, z, k] of [[-2520, -1250, 1.05], [1800, -1230, 0.92], [2680, -1800, 1.1], [3500, -2300, 1.2]] as const) {
    set(x, z, 0, k * 0.8, () => bamboo(b, [[-46, 0, 500, -90], [40, 10, 590, 80]], Math.round(x)));
    yield;
  }
  for (const [x, z, h] of [[-1780, -2760, 190], [-1130, -2900, 200], [-700, -2620, 170], [-1900, -2420, 210], [1330, -2700, 190], [1700, -2560, 200], [2620, -2600, 200], [420, -2820, 170], [-300, -2750, 180], [1240, -3080, 190], [-2350, -1980, 210], [2900, -1450, 210], [-3500, -1500, 230], [-120, -3080, 170], [1980, -3050, 200]] as const) {
    set(x, z, 0, 1, () => tree(b, h * 1.15, h % 20 ? '#9BD38C' : '#8CCB9A', h % 20 ? '#BFE59E' : '#B2E0A6'));
    yield;
  }
  set(-1480, -800, 0.2, 1.25, () => scarecrow(b));
  set(1980, -1560, -0.2, 1.2, () => scarecrow(b));
  yield;
  rocks(b);
  yield;
  // Boulders and reeds along the river.
  for (let z = -3000; z < -300; z += 300) {
    for (const d of [-1, 1]) {
      const x = river(z) + d * rnd(120, 190);
      b.dome([x, RIVER - 6, z + rnd(-40, 40)], [rnd(26, 52), rnd(22, 38), rnd(24, 40)], d > 0 ? '#D3D3E0' : '#C3C6D6', 1);
    }
  }
  // Shrubs around the foot of the hill everybody fights on.
  for (let k = 0; k < 11; k++) {
    const x = -960 + k * 192;
    b.dome([x, FLOOR - 4, (k % 2 ? -150 : -120) + (Math.abs(x) > 850 ? 110 : 0)], [rnd(70, 100), rnd(56, 84), 60], k % 2 ? '#9BD38C' : '#B4DF9A', 1);
  }
  yield;
  // Frame of the water wheel.
  const [wx, wz] = [river(-2350) - 196, -2350];
  const wy = FLOOR + 176;
  for (const d of [-1, 1]) for (const z of [-46, 46]) b.bar([wx + d * 70, FLOOR - 40, wz + z], [wx, wy, wz + z], 7, '#C79A66', 6);
  b.bar([wx, wy, wz - 54], [wx, wy, wz + 54], 9, '#A97C54', 8);
  b.tube([[wx - 40, wy + 170, wz + 60], [wx - 240, wy + 150, wz + 40], [wx - 430, wy + 110, wz]], 9, '#A9CC7E', 6, 7);
  for (const x of [-190, -360]) b.bar([wx + x, FLOOR, wz + 40], [wx + x, wy + 146, wz + 40], 5, '#C79A66', 5);
  // Spray under the waterfall.
  for (const [dx, r, z] of [[-130, 46, 130], [-70, 60, 160], [0, 70, 170], [74, 58, 160], [136, 44, 130], [-30, 40, 215], [44, 38, 215]] as const) b.ball([river(FALL_Z) + dx, RIVER + r * 0.2, FALL_Z + z], [r, r * 0.72, r * 0.7], '#FFFFFF', 1, FLAT);
  const [fx, fz] = [-985, -2760];
  const fy = landY(fx, fz);
  b.tube([[fx, fy - 10, fz], [fx + 4, fy + 260, fz], [fx + 16, fy + 520, fz], [fx + 66, fy + 575, fz]], 7, '#B5D07E', 10, 6);
  b.bar([fx + 8, fy + 520, fz + 4], [fx + 140, fy + 520, fz + 4], 4.5, '#C79A66', 5);
  yield;
  const land = b.build(1.5, INK);
  yield;

  // Ripples on the river.
  const water = new Flat();
  for (let k = 0; k < 74; k++) {
    const z = -3080 + k * 38;
    const x = river(z) + rnd(-105, 105);
    const w = rnd(24, 60);
    const y = RIVER + 2;
    water.fan([x, y, z], [[x - w, y, z], [x - w * 0.4, y, z + 4.5], [x + w * 0.4, y, z + 4.5], [x + w, y, z], [x + w * 0.4, y, z - 4.5], [x - w * 0.4, y, z - 4.5]], k % 3 ? '#D9F3F6' : '#FFFFFF');
  }

  const stream = canvasTexture(128, 256, (g) => {
    const r = rng(5);
    g.fillStyle = '#BFE8F2';
    g.fillRect(0, 0, 128, 256);
    g.lineCap = 'round';
    for (let k = 0; k < 24; k++) {
      const x = r(4, 124);
      const y = r(0, 256);
      const h = r(40, 120);
      g.strokeStyle = k % 3 ? '#FFFFFF' : '#A3D8E8';
      g.lineWidth = r(4, 9);
      for (const dy of [-256, 0, 256]) { g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x, y + dy + h); g.stroke(); }
    }
  });
  stream.wrapT = THREE.RepeatWrapping;

  yield;
  const mill = wheel();
  mill.position.set(wx, wy, wz);
  const cloth = banner(fx + 8, fy + 516, fz + 6);
  const birds = egrets();
  return {
    still: [land, water.build(true), fall(stream)],
    moving: [mill, cloth, birds],
    update(t) {
      stream.offset.y = (t * 0.55) % 1;
      mill.rotation.z = -t * 0.32;
      const u = ((t * 58) % 6400) - 3200;
      birds.position.set(u, 250 + Math.sin(t * 0.3) * 60, -2400);
    },
  };
}
