// The cave itself: one arch of layered ice cream behind the other, like paper cut-outs, each a
// little paler than the one in front, and a floor of frozen milk with a chocolate stream.

import * as THREE from 'three';
import { rng } from '../../stage/kit.ts';
import { canvasTexture } from '../kit.ts';
import { wind } from '../scenery-batch.ts';
import type { Slow } from '../slices.ts';
import { Flat } from './terraces-flat.ts';

export const FLOOR = -720;

interface Arch {
  z: number;
  x: number; // middle of the opening
  half: number; // half its width at the floor
  top: number;
  tones: readonly string[]; // layers from the opening outwards
  line: string;
}

export const ARCHES: readonly Arch[] = [
  { z: -3700, x: 260, half: 900, top: 210, tones: ['#FFFDFE', '#F8E3F1', '#ECDFFA', '#FBE9F0', '#E6DAF8', '#F6E0F0', '#E3D6F6'], line: '#D9C8EE' },
  { z: -2900, x: -60, half: 1520, top: 520, tones: ['#FFFFFF', '#E9DCF9', '#F7DCEB', '#DDCEF5', '#F2D6E8', '#DACBF3', '#EFD3E7'], line: '#C9B6E6' },
  { z: -2100, x: 40, half: 1800, top: 690, tones: ['#FFFFFF', '#F3CFE2', '#D3C1F0', '#EBC6DF', '#CDBAEC', '#E6C0DC', '#C9B5EA'], line: '#B7A2DC' },
  { z: -1250, x: -30, half: 1980, top: 860, tones: ['#FFFFFF', '#CBB7EC', '#E3B9D8', '#C2ADE7', '#DCB1D4', '#BCA6E3', '#D6AAD0'], line: '#A48ED0' },
];

const N = 132;

/** Edge of an opening at angle a (0 on the right, PI on the left), `grow` times its size. */
function rim(q: Arch, a: number, grow: number, wave: number): readonly [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = grow + wave * (Math.sin(a * 9 + grow * 7) * 0.6 + Math.sin(a * 17 + q.z) * 0.4);
  return [q.x + Math.sign(c) * Math.abs(c) ** 0.62 * q.half * k, FLOOR - 60 + Math.max(0, s) ** 0.74 * (q.top - FLOOR + 60) * k];
}

/** Height of the ceiling of an arch above x. */
export function ceiling(q: Arch, x: number): number {
  const u = Math.min(0.98, Math.abs((x - q.x) / q.half)) ** (1 / 0.62);
  return FLOOR + Math.sqrt(1 - u * u) ** 0.74 * (q.top - FLOOR);
}

export function* createWalls(): Slow<{ still: THREE.Object3D[]; beams: THREE.Mesh }> {
  const f = new Flat();
  // A bright chamber at the very end, with ice cream mountains in it.
  f.strip(-2200, 2600, 1, -4250, () => 1600, () => -900, '#FFF6FB', '#FFEFF6');
  for (const [x, h, w, c] of [[-420, 520, 420, '#F4E4FA'], [300, 700, 480, '#FCE4EE'], [980, 480, 420, '#EDE3FB'], [-60, 330, 380, '#FFF0F5'], [700, 360, 360, '#F9EBFA']] as const) {
    f.strip(x - w, x + w, 28, -4200 + h * 0.1, (q) => { const u = Math.abs((q - x) / w); return FLOOR + h * (1 - u ** 1.7) + 9 * Math.sin(q / 22); }, () => FLOOR - 40, c);
  }

  yield;
  for (const q of ARCHES) {
    // Whipped cream piped along the edge, then layer upon layer of ice cream.
    const edge = (grow: number, wave: number, puff = 0) => Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI;
      const [x, y] = rim(q, a, grow - puff * Math.abs(Math.sin(a * 26)) ** 0.55, wave);
      return [x, y] as const;
    });
    const steps = [1, 1.075, 1.17, 1.24, 1.36, 1.44, 1.6, 9];
    const pen = 0.0034;
    f.sheet(edge(1, 0.006, 0.05), edge(1.0, 0.006, 0.05 - pen), q.z + 6, q.line);
    f.sheet(edge(1, 0.006, 0.05 - pen), edge(steps[1]!, 0.02), q.z + 5, q.tones[0]!, q.tones[0]);
    for (let i = 1; i < q.tones.length; i++) {
      f.sheet(edge(steps[i]!, 0.02), edge(steps[i]! + pen, 0.02), q.z + 3, q.line);
      f.sheet(edge(steps[i]!, 0.02), edge(steps[i + 1]!, i + 1 < q.tones.length ? 0.02 : 0), q.z, q.tones[i]!);
      yield;
    }
  }
  // Holes in the ceiling where the light comes in.
  const HOLES = [[-560, 930, -2060, 210, 76], [620, 1010, -2060, 170, 62], [80, 780, -2860, 220, 60]] as const;
  for (const [x, y, z, w, h] of HOLES) {
    for (const [k, c] of [[1.22, '#FFFFFF'], [1, '#FFF3FA']] as const) f.fan([x, y, z], Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; const r = 1 + 0.08 * Math.sin(a * 3 + x); return [x + Math.cos(a) * w * k * r, y + Math.sin(a) * h * k * r, z + (k > 1 ? 9 : 11)] as const; }), c);
  }

  yield;
  // The stream of chocolate with its banks of cream.
  const bed: (readonly [number, number, number])[] = [[-905, -3300, 120], [-840, -2980, 110], [-560, -2820, 104], [-120, -2560, 104], [360, -2300, 104], [560, -2000, 100], [420, -1680, 98], [120, -1400, 96], [-90, -1100, 96], [-120, -760, 98], [10, -380, 104], [130, 60, 112], [60, 620, 120]];
  const curve = new THREE.CatmullRomCurve3(bed.map(([x, z, w]) => new THREE.Vector3(x, w, z)));
  const path = curve.getPoints(90).map((p) => [p.x, p.z, p.y] as const);
  const wide = (k: number, plus: number) => path.map(([x, z, w], i) => [x, z, w * k + plus + 9 * Math.sin(i * 0.9)] as const);
  f.ribbon(wide(1, 44), FLOOR + 2, '#C4B2E2');
  f.ribbon(wide(1, 38), FLOOR + 3, '#FFFFFF');
  f.ribbon(wide(1, 6), FLOOR + 4, '#8F5B4E');
  f.ribbon(wide(1, -4), FLOOR + 5, '#B67F6B');
  yield;
  // Swirls of cream in the chocolate, one long gloss along the left side, puffs on the banks.
  const r = rng(4);
  for (let i = 12; i < path.length - 4; i += 9) {
    const [x, z, w] = path[i]!;
    const turn = r(0, 6);
    f.ribbon(Array.from({ length: 22 }, (_, k) => { const a = turn + k * 0.46; const q = w * 0.62 * (1 - k / 24); return [x + Math.cos(a) * q, z + Math.sin(a) * q, 1 + 7 * Math.sin((Math.PI * (k + 1)) / 24)] as const; }), FLOOR + 6, '#D9AF9C');
  }
  for (let i = 6; i < path.length - 9; i += 12) f.ribbon(path.slice(i, i + 9).map(([x, z, w], k) => [x - w * 0.74, z, 0.6 + 5 * Math.sin((Math.PI * k) / 8)] as const), FLOOR + 7, '#F3D9CC');
  for (let i = 3; i < path.length; i++) {
    const [x, z, w] = path[i]!;
    const [x1, z1] = path[i - 1]!;
    const l = Math.hypot(x - x1, z - z1) || 1;
    for (const d of [-1, 1]) {
      const [cx, cz, q] = [x + (d * (z1 - z) * (w + 26)) / l, z + (d * (x - x1) * (w + 26)) / l, r(22, 38)];
      f.fan([cx, FLOOR + 7.5, cz], Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return [cx + Math.cos(a) * q, FLOOR + 7.5, cz + Math.sin(a) * q * 0.8] as const; }), '#FFFFFF');
    }
  }
  yield;
  // Light lying on the floor.
  for (const [x, z, w, d] of [[-700, -1750, 330, 120], [820, -1800, 280, 100], [120, -2450, 330, 110]] as const) f.fan([x, FLOOR + 1.5, z], Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [x + Math.cos(a) * w, FLOOR + 1.5, z + Math.sin(a) * d] as const; }), '#FFFDFF');

  const rays = new Flat();
  for (const [x0, y0, z0, w0, x1, z1, w1] of [[-560, 930, -2040, 190, -700, -1750, 330], [620, 1010, -2040, 150, 820, -1800, 280], [80, 780, -2840, 200, 120, -2450, 330]] as const) {
    rays.fan([(x0 + x1) / 2, (y0 + FLOOR) / 2, (z0 + z1) / 2], [[x0 - w0, y0, z0], [x0 + w0, y0, z0], [x1 + w1, FLOOR + 8, z1], [x1 - w1, FLOOR + 8, z1]], '#FFFFFF');
  }
  const beams = rays.build(false, 0.2);
  beams.renderOrder = 4;
  yield;
  const still = [f.build()];
  yield;
  still.push(ground());
  yield;
  return { still, beams };
}

/** Frozen milk, combed into swirls. */
function ground(): THREE.Mesh {
  const tex = canvasTexture(512, 512, (g) => {
    const rnd = rng(23);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { // one per field of a loose grid, so that they never overlap
      const x = (i % 4) * 128 + (Math.floor(i / 4) % 2) * 64 + rnd(44, 84);
      const y = Math.floor(i / 4) * 171 + rnd(60, 110);
      const r = rnd(18, 40);
      const turn = rnd(0, 6);
      g.strokeStyle = i % 3 ? '#E9ECFB' : '#DCE4F8';
      g.lineWidth = i % 3 ? 8 : 6;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        g.beginPath();
        for (let k = 0; k <= 26; k++) {
          const a = turn + k * 0.3;
          const q = r * (1 - k / 30);
          g.lineTo(x + dx + Math.cos(a) * q, y + dy + Math.sin(a) * q * 0.9);
        }
        g.stroke();
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 7);
  const geo = new THREE.PlaneGeometry(20000, 5000, 1, 8).rotateX(-Math.PI / 2);
  const p = geo.getAttribute('position');
  const near = new THREE.Color('#C6D3F2');
  const far = new THREE.Color('#F6E9FB');
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) near.clone().lerp(far, Math.min(1, (2500 - p.getZ(i)) / 3600)).toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: false }));
  mesh.position.set(0, FLOOR, 700 - 2500);
  mesh.frustumCulled = false;
  return mesh;
}

/** Four-pointed stars that twinkle; the ones with `roam` drift about like frost in the air. */
export function twinkles(spots: readonly (readonly [x: number, y: number, z: number, r: number, roam: number])[]): THREE.Mesh {
  const pos: number[] = [];
  const corner: number[] = [];
  const seed: number[] = [];
  const idx: number[] = [];
  spots.forEach(([x, y, z, r, roam], s) => {
    const o = seed.length / 2;
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI * 2;
      const k = i === 8 ? 0 : i % 2 ? r * 0.24 : r;
      pos.push(x, y, z);
      corner.push(Math.cos(a) * k, Math.sin(a) * k);
      seed.push(s * 2.4, roam);
      if (i < 8) idx.push(o + 8, o + i, o + ((i + 1) % 8));
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uWind: wind },
    vertexShader: `attribute vec2 corner; attribute vec2 seed; uniform float uWind;
      void main() {
        float beat = max(0.0, sin(uWind * 1.5 + seed.x));
        vec3 p = position + seed.y * vec3(sin(uWind * 0.4 + seed.x), sin(uWind * 0.6 + seed.x * 1.7), 0.0);
        p.xy += corner * (0.12 + beat * beat);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    side: THREE.DoubleSide,
  }));
  m.frustumCulled = false;
  return m;
}
