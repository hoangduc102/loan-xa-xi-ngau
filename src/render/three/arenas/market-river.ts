// The river around the market at sunrise: water cut open in front like a slice of jelly, so
// that whoever drops between the boats sinks past the fish, and behind it the traffic, the
// houses on stilts, the palms and a sleepy sun in the mist.

import * as THREE from 'three';
import { rng } from '../../stage/kit.ts';
import { canvasTexture } from '../kit.ts';
import { coconut } from '../scenery-props.ts';
import {
  basket, heap, hut, nipa, person, ripples, sampan, shelter, type Hut,
} from './market-goods.ts';
import { Flat, Pile, letters, wind, type Signs } from './market-kit.ts';
import type { Slow } from '../slices.ts';

export const WATER = -70;
const FRONT = 150; // z of the cut
const BANK = -2700;
const HAZE = '#FFF1DA';

/** The river falls away gently, which keeps the far bank low in the picture. */
export const level = (z: number): number => WATER + Math.min(0, z + 150) * 0.15;
const LAND = level(BANK) + 14;

// ---------------------------------------------------------------- sky

const BANDS = [
  [9500, '#BFE1E8'], [2150, '#CBE8E8'], [1500, '#DBEEE2'], [1000, '#ECF2DA'], [600, '#FAEDCB'], [250, '#FFE3BC'], [-50, '#FFD9B4'], [-2600, '#FFD9B4'],
] as const;
const SUN = [-1250, 330] as const;

/** Flat layers from the sky down to the trees on the far bank, one mesh without any light. */
function backdrop(): THREE.Mesh {
  const f = new Flat();
  const n = 60;
  const W = 9800;
  const edge = (i: number, x: number): number => BANDS[i]![0] + (i && i < BANDS.length - 1 ? 40 * Math.sin(x / (560 + i * 70) + i * 2.1) + 14 * Math.sin(x / 240 + i) : 0);
  for (let b = 0; b < BANDS.length - 1; b++) f.grid(n + 1, 2, (i, j) => { const x = -W + (2 * W * i) / n; return [[x, edge(b + j, x), -6600], BANDS[b]![1]]; });

  // The sun has put on a conical hat too.
  const [x, y] = SUN;
  f.oval([x, y, -6590], 1150, 1150, '#FFF0C6', 1);
  f.oval([x, y, -6580], 860, 860, '#FFE7AC', 1);
  f.oval([x, y, -6570], 590, 590, '#FFF6DC', 1);
  f.oval([x, y, -6565], 550, 550, '#FFCF87', 1);
  f.oval([x - 40, y + 50, -6562], 470, 460, '#FFDB9C', 1);
  for (const d of [-1, 1]) {
    f.oval([x + d * 330, y - 20, -6558], 92, 58, '#FFB38E', 1);
    f.oval([x + d * 190, y + 80, -6556], 78, 78, '#B77A68', 1, 1, 20, 0.78); // closed eyes
    f.oval([x + d * 190, y + 116, -6554], 92, 62, '#FFDB9C', 1);
  }
  f.oval([x, y - 6, -6556], 52, 52, '#B77A68', 1, 1, 20, 0.7);
  f.oval([x, y + 26, -6554], 66, 38, '#FFDB9C', 1);
  const cone = new THREE.Shape();
  cone.moveTo(-660, 0);
  cone.quadraticCurveTo(-280, 250, 0, 520);
  cone.quadraticCurveTo(280, 250, 660, 0);
  cone.quadraticCurveTo(0, -130, -660, 0);
  f.shape(cone, [x, y + 270, -6550], 1.06, '#FFF8E6');
  f.shape(cone, [x, y + 280, -6545], 1, '#F6D9A2');
  for (const k of [0.36, 0.62]) f.grid(13, 2, (i, j) => { const u = i / 6 - 1; return [[x + u * 640 * k * 1.02, y + 278 + 520 * (1 - k) - 118 * k * (1 - u * u) - j * 20, -6540], '#E6BE82']; });

  // Long flat clouds.
  for (const [cx, cy, s] of [[1700, 1050, 1.5], [-3900, 1250, 1.7], [4300, 760, 1.4], [350, 1720, 1.2], [-2300, 2050, 1.3], [3000, 1980, 1.6], [-6300, 700, 1.6], [6500, 1450, 1.7], [-900, 3150, 1.4], [1500, 3900, 1.5]] as const) {
    for (const [dx, dy, rx, ry, c] of [
      [0, -20, 620, 70, '#FFE3C9'], [-180, 40, 270, 130, '#FFF6E6'], [140, 70, 250, 160, '#FFF6E6'], [400, 20, 220, 90, '#FFF6E6'], [-450, 10, 200, 76, '#FFF6E6'], [0, 0, 600, 56, '#FFF6E6'],
    ] as const) f.oval([cx + dx * s, cy + dy * s, -6500 + dx * 0.02], rx * s, ry * s, c, 1);
  }

  // Tree lines, paler with every step back.
  const rnd = rng(12);
  for (const [z, base, high, c] of [[-5600, -640, 420, '#F3E4C6'], [-4700, -560, 380, '#E3E4C4'], [-3900, -500, 300, '#D2E0C2']] as const) {
    f.grid(2, 2, (i, j) => [[(i * 2 - 1) * 9000, j ? -2400 : base + high * 0.52, z], c]);
    for (let q = -8800; q < 8800; q += 330) {
      const r = rnd(190, 300);
      f.oval([q + rnd(-60, 60), base + high * 0.5, z + 2], r, high * rnd(0.32, 0.6), c, 1, 1, 14);
    }
  }
  // A pagoda in the mist and, further along, a church.
  const roofs = (px: number, py: number, k: number, c: string, dark: string) => {
    const s = new THREE.Shape();
    const [w, h] = [230, 118];
    s.moveTo(-w, 26);
    s.quadraticCurveTo(-w * 0.5, 30, -w * 0.34, h);
    s.lineTo(w * 0.34, h);
    s.quadraticCurveTo(w * 0.5, 30, w, 26);
    s.quadraticCurveTo(w * 0.7, -8, w * 0.5, 0);
    s.lineTo(-w * 0.5, 0);
    s.quadraticCurveTo(-w * 0.7, -8, -w, 26);
    for (let i = 0; i < 5; i++) {
      const q = 1 - i * 0.17;
      f.grid(2, 2, (a, b) => [[px + (a * 2 - 1) * 100 * q * k, py + (i * 128 - 60 + b * 190) * k, -4100 + i * 2], c]);
      f.shape(s, [px, py + (i * 128 + 60) * k, -4099 + i * 2], q * k, dark);
    }
    f.grid(2, 2, (a, b) => [[px + (a * 2 - 1) * 9 * k, py + (700 + b * 190) * k, -4100], dark]);
    for (const [q, r] of [[850, 26], [800, 34]] as const) f.oval([px, py + q * k, -4085], r * k, r * k * 0.7, dark, 1, 1, 12);
  };
  roofs(1850, -330, 1.15, '#F6E3C3', '#EBCFA9');
  const church = new THREE.Shape();
  for (const [i, q] of ([[-190, 0], [-190, 330], [-120, 330], [-120, 470], [0, 720], [120, 470], [120, 330], [190, 330], [190, 0]] as const).entries()) church[i ? 'lineTo' : 'moveTo'](q[0], q[1]);
  f.shape(church, [-3050, -330, -4100], 1.05, '#F6E3C3');
  f.grid(2, 2, (a, b) => [[-3050 + (a * 2 - 1) * 6, 420 + b * 100, -4101], '#EBCFA9']);
  f.grid(2, 2, (a, b) => [[-3050 + (a * 2 - 1) * 30, 480 + b * 12, -4100], '#EBCFA9']);
  f.oval([-3050, 90, -4095], 56, 56, '#EBCFA9', 1, 1, 20);
  return f.build(true);
}

// ---------------------------------------------------------------- water

const WAVE = 'transformed.y += lift * (sin(position.x * 0.012 + uWind * 1.3) * 5.0 + sin(position.x * 0.031 - uWind * 1.9) * 2.4);';

function wavy(m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'attribute float lift;\nuniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  ${WAVE}`);
  };
  m.customProgramCacheKey = () => 'river';
  return m;
}

function surface(): { mesh: THREE.Mesh; tex: THREE.Texture } {
  const tex = canvasTexture(512, 512, (g) => {
    const rnd = rng(5);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const [x, y, w] = [rnd(0, 512), rnd(0, 512), rnd(30, 96)];
      g.strokeStyle = i % 3 ? '#E9F4EA' : '#DCEBDF';
      g.lineWidth = i % 3 ? 9 : 7;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        g.beginPath();
        g.moveTo(x + dx, y + dy);
        g.quadraticCurveTo(x + dx + w / 2, y + dy + 12, x + dx + w, y + dy);
        g.stroke();
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const rows = [[FRONT, 1, '#A8DACB'], [96, 0.7, '#A8DACB'], [-120, 0, '#ACDCCC'], [-560, 0, '#BCE1CF'], [-1150, 0, '#D2E7D0'], [-1900, 0, '#EBEACF'], [BANK - 160, 0, '#FBE8C8']] as const;
  const cols = 190;
  const W = 6300;
  const [pos, uv, col, lift, idx]: number[][] = [[], [], [], [], []];
  const c = new THREE.Color();
  rows.forEach(([z, l, tone], j) => {
    c.set(tone);
    for (let i = 0; i <= cols; i++) {
      const x = -W + (2 * W * i) / cols;
      pos!.push(x, level(z), z);
      uv!.push(x / 760, -z / 700);
      col!.push(c.r, c.g, c.b);
      lift!.push(l);
      const k = j * (cols + 1) + i;
      if (i < cols && j < rows.length - 1) idx!.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['lift', lift, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list!, size));
  g.setIndex(idx!);
  const mesh = new THREE.Mesh(g, wavy(new THREE.MeshBasicMaterial({ map: tex, vertexColors: true })));
  mesh.frustumCulled = false;
  return { mesh, tex };
}

const DEPTHS = [[2, '#F6FBEF'], [-9, '#93CFC2'], [-66, '#84C5BC'], [-170, '#76BAB6'], [-310, '#6BB0B1'], [-480, '#62A6AC'], [-2700, '#62A6AC']] as const;

/** The front of the slice: a foam line, then layers that grow deeper. */
function cut(): THREE.Mesh {
  const [pos, col, lift, idx]: number[][] = [[], [], [], []];
  const c = new THREE.Color();
  const cols = 150;
  const W = 3000;
  for (let b = 0; b < DEPTHS.length - 1; b++) {
    c.set(DEPTHS[b]![1]);
    for (const j of [0, 1]) {
      const d = DEPTHS[b + j]![0];
      for (let i = 0; i <= cols; i++) {
        const x = -W + (2 * W * i) / cols;
        pos!.push(x, WATER + d + (d < -20 ? 9 * Math.sin(x / (170 - d * 0.2) + d) : 0), FRONT);
        col!.push(c.r, c.g, c.b);
        lift!.push(Math.max(0, 1 + d / 300));
        const k = (b * 2 + j) * (cols + 1) + i;
        if (!j && i < cols) idx!.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', pos, 3], ['color', col, 3], ['lift', lift, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list!, size));
  g.setIndex(idx!);
  const mesh = new THREE.Mesh(g, wavy(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  mesh.frustumCulled = false;
  return mesh;
}

/** Everything see-through: light falling into the water, the sun's path on it, banks of mist. */
function veils(): { near: THREE.Mesh; mist: THREE.Mesh } {
  const near = new Flat();
  const rnd = rng(31);
  for (let i = 0; i < 9; i++) {
    const x = -1500 + i * 370 + rnd(-90, 90);
    const w = rnd(46, 110);
    near.grid(2, 2, (a, b) => [[x + a * w * (1 + b * 0.9) - b * 170, WATER - 14 - b * rnd(330, 420), FRONT + 1], '#E9FBEA', b ? 0 : 0.2]);
  }
  const f = new Flat();
  // Glitter from the sun towards the eye.
  for (let i = 0; i < 34; i++) {
    const z = -700 - i * 56;
    const x = (SUN[0] * (1500 - z)) / 8100 + rnd(-1, 1) * (60 + i * 5);
    f.oval([x, level(z) + 3, z], rnd(26, 90), 5, '#FFF6D2', 0.75, 0.75, 8);
  }
  for (const [x, y, z, w, h, a] of [
    [-2600, LAND + 60, -3700, 5200, 420, 0.85], [2400, LAND + 40, -3700, 5600, 400, 0.85], [0, LAND + 20, -3750, 4200, 330, 0.7], [-5600, LAND + 60, -3700, 3600, 420, 0.8], [5900, LAND + 60, -3700, 3600, 420, 0.8],
    [-1500, level(-2500) + 30, -2380, 3000, 170, 0.62], [1700, level(-2500) + 40, -2380, 3400, 180, 0.62], [-4300, level(-2500) + 40, -2380, 3000, 190, 0.6], [4600, level(-2500) + 40, -2380, 2800, 190, 0.6],
    [-900, level(-1500) + 26, -1480, 2000, 96, 0.5], [1300, level(-1500) + 30, -1500, 2200, 104, 0.5],
  ] as const) f.mist([x, y, z], w, h, '#FFF6E4', a);
  const out = { near: near.build(false), mist: f.build(false) };
  out.near.renderOrder = 4;
  out.mist.renderOrder = 5;
  return out;
}

// ---------------------------------------------------------------- the far bank

const TILE = '#F2A98C';
const HUTS: readonly (readonly [number, number, number, Hut])[] = [
  // x, z, turn
  [-2620, -2180, 0.12, { w: 330, wall: '#BFE3DC', trim: '#6FB7B0', roof: TILE, kind: 'gable' }],
  [-2180, -2320, 0.1, { w: 280, wall: '#FFE2A6', trim: '#E29A62', roof: '#A9C7D8', kind: 'tin' }],
  [-1500, -2300, 0.08, { w: 300, wall: '#FFCDC4', trim: '#E07F8D', roof: '#C39AC6', kind: 'tall' }],
  [-420, -2380, 0, { w: 290, wall: '#FFF0CB', trim: '#6FB7B0', roof: TILE, kind: 'gable' }],
  [720, -2250, -0.08, { w: 340, wall: '#BBDDF0', trim: '#6A9CC9', roof: '#E6C07C', kind: 'gable' }],
  [1430, -2120, -0.1, { w: 310, wall: '#D9EBB4', trim: '#83B566', roof: '#C39AC6', kind: 'tin' }],
  [2350, -2280, -0.12, { w: 320, wall: '#FFE2A6', trim: '#E29A62', roof: '#8FC7C2', kind: 'tall' }],
  [3300, -2320, -0.12, { w: 320, wall: '#FFCDC4', trim: '#E07F8D', roof: TILE, kind: 'gable' }],
  [-3500, -2320, 0.12, { w: 320, wall: '#FFF0CB', trim: '#6A9CC9', roof: '#8FC7C2', kind: 'tall' }],
  [4350, -2380, -0.12, { w: 320, wall: '#BFE3DC', trim: '#6FB7B0', roof: TILE, kind: 'gable' }],
  [-4550, -2380, 0.12, { w: 320, wall: '#D9EBB4', trim: '#83B566', roof: TILE, kind: 'gable' }],
];

function* bank(): Slow<THREE.Mesh> {
  const p = new Pile();
  p.haze = HAZE;
  p.pale = 0.3;
  const rnd = rng(8);
  // Land behind the reeds, its edge hidden by them.
  p.at([0, LAND, 0], [0, 0, 0], 1, () => {
    const g = new THREE.PlaneGeometry(17000, 1500).rotateX(-Math.PI / 2).translate(0, 0, BANK - 750);
    p.add(g, '#D8E6B4', { ink: 0 });
  });
  for (let i = 0; i < 46; i++) {
    const x = -5700 + i * 252 + rnd(-60, 60);
    const r = rnd(80, 130);
    p.dome([x, LAND - 14, BANK + rnd(-10, 40)], [r * 1.35, r, r * 0.7], ['#B9DCA6', '#CBE3A8', '#A9D5AE'][i % 3]!, 1);
    if (i % 12 === 11) yield;
  }
  for (const [x, z, turn, h] of HUTS) {
    p.at([x, level(z), z], [0, turn, 0], 1, () => hut(p, h));
    yield;
  }
  for (const [x, z, h, n] of [
    [-3050, -2400, 330, 7], [-1880, -2420, 330, 8], [-1120, -2200, 300, 7], [-900, -2480, 340, 7], [-60, -2520, 310, 7], [260, -2380, 330, 8], [1080, -2460, 330, 7], [1860, -2340, 330, 8],
    [2820, -2380, 340, 7], [3800, -2420, 350, 7], [-4050, -2420, 350, 7], [5000, -2420, 360, 7], [-5100, -2420, 360, 7],
  ] as const) {
    nipa(p, [x, level(z) - 8, z], h, x, n);
    yield;
  }
  for (const [x, z, h, lean] of [
    [-2900, -2900, 620, -120], [-2380, -2860, 540, 90], [-1700, -2950, 600, -70], [-640, -2900, 560, 90], [480, -2950, 590, -90], [1190, -2860, 520, 80], [1700, -3000, 620, -70], [2650, -2900, 590, 110], [3600, -2900, 600, -80], [-3900, -2900, 620, 90], [4700, -2900, 620, -80], [-5000, -2900, 620, 80],
  ] as const) {
    p.at([x, LAND, z], [0, 0, 0], 1, () => coconut(p, h, lean, x));
    yield;
  }
  monkeyBridge(p);
  yield;
  return p.build(1.6, '#A08BA4');
}

/** One bamboo to walk on, one to hold: a boy crosses it with his catch. */
function monkeyBridge(p: Pile): void {
  const z = -1560;
  const y = level(z);
  const at = (u: number, up: number): readonly [number, number, number] => [1560 + u * 620, y + up + 150 * Math.sin(Math.PI * u), z - u * 60];
  const pole = '#D9BE7E';
  for (const up of [70, 142]) p.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => at(u, up)), up > 100 ? 5 : 8, up > 100 ? '#C9D28C' : pole, 12, 5);
  for (const u of [0.02, 0.2, 0.4, 0.6, 0.8, 0.98]) {
    const [x, h] = at(u, 142);
    p.rod([x - 34, y - 20, z - 40], [x + 9, h + 16, z], 6, 5, '#C7B06F', 5);
    p.rod([x + 34, y - 20, z + 34], [x - 9, h + 16, z], 6, 5, '#C7B06F', 5);
  }
  const [x, h] = at(0.47, 78);
  p.at([x, h, z + 4], [0, -0.2, 0], 1.5, () => {
    for (const d of [-1, 1]) p.rod([d * 6, 0, 0], [d * 4, 24, 0], 4, 4, '#7C93C4', 5, { ink: 0.6 });
    p.at([0, 18, 0], [0, 0, 0], 1, () => person(p, [0, 0, 0], 0.95, '#FF9D86', [16, 26, 8]));
    p.rod([16, 40, 10], [74, 78, 10], 1.8, 1, '#C7A06A', 4, { ink: 0.5 });
    p.rod([74, 78, 10], [76, 30, 10], 0.6, 0.6, '#C7A06A', 3, { ink: 0 });
    p.ball([76, 24, 10], [6, 10, 4], '#8CC7DD', 0);
    p.ball([76, 11, 10], [6, 4, 3], '#8CC7DD', 0);
  });
}

// ---------------------------------------------------------------- traffic

/** Other sellers on the water. Two groups drift against each other. */
export function* traffic(signs: Signs, soup: number): Slow<THREE.Group[]> {
  const make = function* (draw: (p: Pile) => Slow<void>): Slow<THREE.Group> {
    const p = new Pile();
    p.haze = HAZE;
    yield* draw(p);
    const g = new THREE.Group();
    g.add(p.build(2, '#8C6C8C'));
    return g;
  };
  const set = (p: Pile, x: number, z: number, turn: number, s: number, pale: number, draw: () => void) => {
    p.pale = pale;
    p.at([x, level(z), z], [0, turn, 0], s, draw);
  };
  const near = yield* make(function* (p) {
    // Noodle soup, still steaming.
    set(p, SOUP[0], SOUP[1], 0.1, 1.5, 0.16, () => {
      ripples(p, [0, 0, 0], 106, 42);
      sampan(p, 210, 58, ['#D9705F', '#FFF0D0', '#8FCBC0']);
      person(p, [-52, 14, -2], 0.95, '#C9A6F0', [-18, 28, 12], -0.06);
      p.cyl([8, 16, 2], 17, 18, 24, '#C3CCD9', 14);
      p.cyl([8, 40, 2], 19.5, 19.5, 3, '#E7ECF3', 14);
      p.disc([8, 43.4, 2], 16, 16, '#F6C98A', 14);
      p.box([44, 24, -2], [34, 18, 26], '#E9B870');
      for (const [x, z] of [[36, 4], [50, -4], [44, 8]] as const) p.cyl([x, 33, z], 4, 7, 6, '#FFFFFF', 8, { ink: 0.6 });
      for (const x of [22, 66]) p.rod([x, 20, -16], [x, 78, -16], 1.6, 1.6, '#B98A62', 5, { ink: 0.6 });
      for (let i = 0; i < 4; i++) p.box([26 + i * 12, 78, -8], [12.2, 3, 26], i % 2 ? '#FFF6E4' : '#F28C8C', {}, [0.3, 0, 0]);
    });
    yield;
    set(p, 395, -560, -0.16, 1.45, 0.24, () => flowerBoat(p));
    yield;
    set(p, -1010, -760, 0.24, 1.6, 0.3, () => marketBoat(p, ['#79B7C6', '#FFF0D0', '#F2B36B'], ['#8CCB7E', '#B4DC8A', '#6FB56A'], '#8FBF7C'));
    yield;
    set(p, 1080, -900, -0.2, 1.7, 0.32, () => marketBoat(p, ['#D98B6A', '#FFF0D0', '#8FCBC0'], ['#FFB057', '#FFC66E', '#FF9A5A'], '#F29BA8'));
    yield;
  });
  signs.hang(soup, [SOUP[0] + 70, level(SOUP[1]) + 78, SOUP[1] - 4], 88, 30, [0, 0.1, 0]);
  near.add(signs.build());
  const far = yield* make(function* (p) {
    set(p, -130, -1240, 0.1, 1.6, 0.38, () => marketBoat(p, ['#C78BB4', '#FFF0D0', '#FFD27A'], ['#F27F98', '#FF9DBB', '#E86F8E'], '#7FB0DA'));
    yield;
    set(p, -1500, -1500, 0.2, 1.7, 0.42, () => flowerBoat(p));
    yield;
    set(p, 690, -1560, -0.1, 1.6, 0.42, () => marketBoat(p, ['#6FA8C9', '#FFF0D0', '#F28C8C'], ['#FFD977', '#F6C64F'], '#F2B36B'));
    yield;
    set(p, 2100, -1300, -0.2, 1.7, 0.4, () => marketBoat(p, ['#D9705F', '#FFF0D0', '#8FCBC0'], ['#8CCB7E', '#B4DC8A'], '#C9A6F0'));
    yield;
    set(p, -2300, -1250, 0.2, 1.7, 0.4, () => marketBoat(p, ['#8DB86F', '#FFF0D0', '#F2B36B'], ['#FFB057', '#FFC66E'], '#F28C8C'));
    yield;
    set(p, -780, -1950, 0.1, 1.5, 0.48, () => flowerBoat(p));
    yield;
  });
  return [near, far];
}

/** Where the soup pot stands, for its steam. */
const SOUP = [-425, -520] as const;
export const POT = [SOUP[0] + 12, level(SOUP[1]) + 70, SOUP[1]] as const;

function flowerBoat(p: Pile): void {
  ripples(p, [0, 0, 0], 104, 40);
  sampan(p, 206, 54, ['#7FA9D6', '#FFF0D0', '#FFD27A']);
  person(p, [68, 14, -2], 0.92, '#FF9DBB', [88, 26, 10], 0.05);
  p.rod([96, 58, 14], [72, -8, 26], 1.8, 1.8, '#B98A62', 5, { ink: 0.6 });
  p.ball([69, -10, 27], [4, 11, 2], '#C99A6A', 0);
  const rnd = rng(77);
  for (const [x, c, l] of [[-70, '#FFD65C', '#8CC47C'], [-44, '#FF9DBB', '#7DBB82'], [-16, '#FFD65C', '#8CC47C'], [12, '#F28C7A', '#7DBB82'], [36, '#FFF3C4', '#8CC47C']] as const) {
    p.cyl([x, 8, 0], 9, 11, 13, '#C98B66', 8, { ink: 0.7 });
    p.ball([x, 31, 0], [15, 13, 14], l, 1);
    for (let i = 0; i < 7; i++) p.ball([x + rnd(-11, 11), 34 + rnd(-6, 9), 9 + rnd(-2, 4)], rnd(3.4, 5), c, 0, { ink: 0 });
  }
}

function marketBoat(p: Pile, paint: readonly [string, string, string], wares: readonly string[], shirt: string): void {
  ripples(p, [0, 0, 0], 114, 44);
  sampan(p, 226, 60, paint);
  shelter(p, [-26, 16, -4], 74, 27);
  heap(p, [54, 14, 2], 26, 12, 8.6, wares, 3, 5);
  person(p, [-82, 14, 2], 0.92, shirt, [-98, 24, 14], -0.05);
  p.rod([-104, 60, 16], [-86, -8, 30], 1.8, 1.8, '#B98A62', 5, { ink: 0.6 });
  // What the boat sells is tied to its pole.
  p.rod([92, 14, -6], [96, 122, -6], 2, 1.4, '#C7B06F', 5, { ink: 0.7 });
  for (const [y, k] of [[112, 0], [97, 1], [82, 0]] as const) p.ball([96 + (k ? 7 : -7), y, -3], 7, wares[k % wares.length]!, 0, { ink: 0.8, sway: 1.5 });
  basket(p, [20, 14, 8], 11, 12);
}

// ---------------------------------------------------------------- under water, in the air

/** Fish that swim one way for ever; two copies of the shoal take turns. */
function* shoal(way: 1 | -1, seed: number): Slow<THREE.Mesh> {
  const p = new Pile();
  p.haze = '#79BDB8';
  p.pale = 0.42;
  const rnd = rng(seed);
  for (let i = 0; i < 9; i++) {
    const x = -LAP / 2 + (i + rnd(0.1, 0.9)) * (LAP / 9);
    const y = WATER - rnd(150, 470);
    const s = rnd(0.75, 1.25);
    const [c, belly] = ([['#F2A98C', '#FFE0C4'], ['#B7A2D9', '#E4DAF4'], ['#FFD27A', '#FFF0CB'], ['#8FB9DA', '#DCEBF6']] as const)[i % 4]!;
    for (const lap of [0, -LAP * way]) p.at([x + lap, y, FRONT + 16], [0, 0, 0], [s * way, s, s], () => {
      p.ball([0, 0, 0], [36, 17, 9], c, 1);
      p.ball([5, -6, 1.5], [27, 9, 8], belly, 0, { ink: 0 });
      p.sheet([-30, 0, 0], (q) => { q.moveTo(0, 0); q.quadraticCurveTo(-14, 18, -28, 17); q.quadraticCurveTo(-18, 0, -28, -17); q.quadraticCurveTo(-14, -18, 0, 0); }, c, { ink: 0, sway: (u) => u * 0.12 }, 3);
      p.sheet([0, 13, 0], (q) => { q.moveTo(-14, 0); q.quadraticCurveTo(-8, 13, 6, 12); q.lineTo(12, 0); }, c, { ink: 0 }, 3);
      p.ball([22, 4, 8], [3, 3.6, 1.4], '#5B6B88', 0, { ink: 0 });
      if (i % 4 === 1) for (const d of [-1, 1]) p.tube([[32, -5, 6], [42, -8 + d * 4, 6], [50, -14 + d * 7, 6]], 0.9, '#8F86BE', 4, 3, { ink: 0 }); // catfish
    });
    yield;
  }
  return p.build(1.7, '#4E8E97', false);
}
const LAP = 5000;

function* weeds(): Slow<THREE.Mesh> {
  const p = new Pile();
  p.haze = '#62A6AC';
  p.pale = 0.45;
  const rnd = rng(4);
  for (let i = 0; i < 26; i++) {
    const x = -2500 + i * 200 + rnd(-70, 70);
    for (let k = 0; k < 3; k++) {
      const h = rnd(130, 260);
      p.at([x + k * 34, -770, FRONT + 6], [0, 0, rnd(-0.12, 0.12)], [1, 1, 0.2], () => p.tube([[0, 0, 0], [16, h * 0.35, 0], [-14, h * 0.7, 0], [6, h, 0]], 13 - k * 2, k % 2 ? '#7CC48E' : '#5FAE8E', 7, 5, { ink: 0, sway: (_x, y) => y * 0.05 }));
    }
    if (i % 4 === 3) yield;
  }
  return p.build(1, undefined, false);
}

function egrets(): THREE.Mesh {
  const p = new Pile();
  p.round = true;
  for (const [x, y, z, s] of [[0, 0, 0, 1], [-130, -34, -40, 0.9], [-250, -74, -80, 0.9], [110, -46, -60, 0.85], [-60, -110, 60, 0.95]] as const) p.at([x, y, z], [0, 0, 0], s, () => {
    p.ball([0, 0, 0], [30, 9, 9], '#FFFFFF', 1);
    p.tube([[26, 2, 0], [38, 10, 0], [46, 6, 0]], 4, '#FFFFFF', 4, 5);
    p.rod([48, 5, 0], [66, 2, 0], 2.4, 0.6, '#FFB057', 4, { ink: 0.5 });
    p.rod([-26, 0, 0], [-62, -3, 0], 1.6, 1.2, '#B99A8C', 4, { ink: 0 });
    for (const d of [-1, 1]) p.at([0, 3, 0], [0, 0, 0], [1, 1, d], () => p.tube([[2, 0, 4], [-4, 26, 30], [-22, 40, 74]], 7, '#FFFFFF', 5, 4, { ink: 0.8 }));
  });
  return p.build(1.6, '#B7A7B4');
}

// ---------------------------------------------------------------- all of it

export function* createRiver(signs: Signs): Slow<{ root: THREE.Group; still: THREE.Object3D[]; update(t: number): void }> {
  const root = new THREE.Group();
  const { mesh: water, tex } = surface();
  yield;
  const { near: rays, mist } = veils();
  yield;
  const soup = signs.cell(176, 60, (g) => {
    g.fillStyle = '#FFF3CF';
    g.fillRect(0, 0, 176, 60);
    g.strokeStyle = '#D9705F';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 168, 52);
    letters(g, 'HỦ TIẾU', 88, 33, 40, 146, '#C2495C');
  });
  const [near, far] = (yield* traffic(signs, soup)) as [THREE.Group, THREE.Group];
  const shoals = [yield* shoal(1, 3), yield* shoal(-1, 9)] as const;
  const birds = egrets();
  yield;
  const still: THREE.Object3D[] = [];
  for (const make of [backdrop, cut]) {
    still.push(make());
    yield;
  }
  still.push(yield* bank(), yield* weeds(), rays);
  root.add(...still, water, mist, near, far, ...shoals, birds);

  // Steam: white puffs that rise from the pot, swell and are gone.
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#FFFBF0', transparent: true, opacity: 0.8, depthWrite: false }), 7);
  puffs.frustumCulled = false;
  puffs.renderOrder = 6;
  near.add(puffs);
  const m = new THREE.Matrix4();

  return {
    root,
    still,
    update(t) {
      tex.offset.set(t * 0.008, Math.sin(t * 0.3) * 0.02);
      mist.position.x = Math.sin(t * 0.05) * 160;
      near.position.x = Math.sin(t * 0.07) * 46;
      near.position.y = Math.sin(t * 1.1) * 1.6;
      far.position.x = Math.sin(t * 0.045 + 2) * -130;
      far.position.y = Math.sin(t * 0.9 + 1) * 1.6;
      shoals[0].position.x = (t * 26) % LAP;
      shoals[1].position.x = -((t * 19 + 900) % LAP);
      for (let i = 0; i < 7; i++) {
        const u = (t * 0.22 + i / 7) % 1;
        const r = 17 * Math.sin(Math.PI * u ** 0.7);
        m.makeScale(r, r * 0.9, r).setPosition(POT[0] + Math.sin(u * 7 + i) * 9 + u * 20, POT[1] + u * 120, POT[2]);
        puffs.setMatrixAt(i, m);
      }
      puffs.instanceMatrix.needsUpdate = true;
      const lap = (t * 46) % 7600;
      birds.position.set(-3800 + lap, 520 + Math.sin(t * 0.4) * 40, -2300);
      birds.scale.set(1.25, 0.35 + Math.sin(t * 5.2) * 0.95, 1.25);
    },
  };
}
