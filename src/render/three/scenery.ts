// The landscape behind the fight: a lake of coconut milk with giant desserts, a village of
// tube houses, rice terraces, candy-floss hills, whipped-cream clouds and a mooncake sun.
// Static things are merged into a few big meshes; see scenery-batch.ts.

import { sceneOf } from '../../game/maps.ts';
import * as THREE from 'three';
import { rng, type Sprite } from '../stage/kit.ts';
import { bakeMoon, bakeRays, bakeSun } from '../stage/sky.ts';
import type { House } from '../stage/village.ts';
import { canvasTexture, freeze, type Piece } from './kit.ts';
import { Batch, lamps, wind } from './scenery-batch.ts';
import { createFlock, type Face } from './scenery-flock.ts';
import type { Slow } from './slices.ts';
import {
  bamboo, buffalo, cheBaMau, coconut, coconutCup, floss, flossTree, garland, haystack, house, lotus, pad, parasol,
  steamer, suongSa, terrace, troiNuoc,
} from './scenery-props.ts';

const G = -700; // water level; a lost fighter disappears before reaching it
const LAND = G + 16;
const SHORE = -2250; // z where the lake ends
const SKY_Z = -6600;

const shore = (x: number): number => SHORE + 130 * Math.sin(x / 520) + 60 * Math.sin(x / 190 + 1);

// ---- sky ----

// top edge, then the colour by day, at sunset and at night
const BANDS: readonly (readonly [number, string, string, string])[] = [
  [9500, '#AEDDF0', '#A9B2E6', '#2E3373'], [1330, '#BCE4F3', '#C3B5EA', '#353B80'], [1010, '#CBEBF5', '#E2B9DF', '#3E458D'], [700, '#DAF1F5', '#F8BFCC', '#484F9A'],
  [400, '#EAF6EE', '#FFCBB2', '#555BA6'], [100, '#FAF3DF', '#FFDBA6', '#6666B2'], [-190, '#FFE9DD', '#FFE9BC', '#7B74BD'], [-1900, '#FFE9DD', '#FFE9BC', '#7B74BD'],
];

/** Weight of each mood: day, sunset, night. Always adds up to 1. */
const mood = { value: new THREE.Vector3(1, 0, 0) };

interface Tint { target: THREE.Color; by: readonly [THREE.Color, THREE.Color, THREE.Color] }
const tints: Tint[] = [];

/** Gives an unlit colour one value per mood; lit materials follow the lights instead. */
function tint(target: THREE.Color, day: string | number[], sunset: string | number[], night: string | number[]): void {
  // Arrays are plain multipliers and may go above 1.
  const c = (v: string | number[]): THREE.Color => (typeof v === 'string' ? new THREE.Color(v) : new THREE.Color().setRGB(v[0]!, v[1]!, v[2]!));
  tints.push({ target, by: [c(day), c(sunset), c(night)] });
}

function applyTints(): void {
  const { x, y, z } = mood.value;
  for (const { target, by: [a, b, c] } of tints) target.setRGB(a.r * x + b.r * y + c.r * z, a.g * x + b.g * y + c.g * z, a.b * x + b.b * y + c.b * z);
}

const inkOf = (m: THREE.Mesh): THREE.Color => ((m.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).color;

function sky(): THREE.Mesh {
  const pos: number[] = [];
  const col: readonly number[][] = [[], [], []];
  const idx: number[] = [];
  const c = new THREE.Color();
  const n = 90;
  const W = 9500;
  const edge = (i: number, x: number): number => BANDS[i]![0] + (i && i < BANDS.length - 1 ? 46 * Math.sin(x / (520 + i * 90) + i * 1.9) + 16 * Math.sin(x / 230 + i) : 0);
  for (let i = 0; i < BANDS.length - 1; i++) {
    for (let m = 0; m < 3; m++) {
      c.set(BANDS[i]![m + 1] as string);
      for (let j = 0; j <= n * 2 + 1; j++) col[m]!.push(c.r, c.g, c.b);
    }
    for (let j = 0; j <= n; j++) {
      const x = -W + (2 * W * j) / n;
      const o = pos.length / 3;
      pos.push(x, edge(i, x), 0, x, edge(i + 1, x), 0);
      if (j < n) idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ['sky0', 'sky1', 'sky2'].forEach((name, i) => g.setAttribute(name, new THREE.Float32BufferAttribute(col[i]!, 3)));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uMood: mood },
    vertexShader: `attribute vec3 sky0, sky1, sky2; uniform vec3 uMood; varying vec3 vC;
      void main() { vC = sky0 * uMood.x + sky1 * uMood.y + sky2 * uMood.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0);\n#include <colorspace_fragment>\n}',
  }));
  m.position.z = SKY_Z;
  m.frustumCulled = false;
  return m;
}

function sticker(tex: THREE.Texture, size: number, order: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  m.renderOrder = order;
  return m;
}

/** Twinkling dots in one mesh: stars, or fireflies when `roam` is above 0. */
function sparks(spots: readonly (readonly [number, number, number, number, number])[], color: string, roam: number): { mesh: THREE.Mesh; fade: { value: number } } {
  const pos: number[] = [];
  const corner: number[] = [];
  const seed: number[] = [];
  const idx: number[] = [];
  for (const [x, y, z, r, spikes] of spots) {
    // A fan around the middle: a four-pointed star, or a dot with a faint rim.
    const o = seed.length;
    const n = spikes ? 8 : 6;
    pos.push(x, y, z);
    corner.push(0, 0, 1);
    seed.push(x * 0.37 + y);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = spikes && i % 2 ? r * 0.3 : r;
      pos.push(x, y, z);
      corner.push(Math.cos(a) * k, Math.sin(a) * k, spikes ? 0.9 : roam ? 0 : 0.9);
      seed.push(x * 0.37 + y);
      idx.push(o, o + 1 + i, o + 1 + ((i + 1) % n));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  g.setIndex(idx);
  const fade = { value: 0 };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uWind: wind, uFade: fade, uColor: { value: new THREE.Color(color) } },
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 corner; attribute float seed; uniform float uWind, uFade; varying float vA;
      void main() {
        float beat = 0.5 + 0.5 * sin(uWind * 1.7 + seed);
        vec3 p = position + ${roam.toFixed(1)} * vec3(sin(uWind * 0.5 + seed), sin(uWind * 0.8 + seed * 1.7), cos(uWind * 0.4 + seed * 0.6));
        p.xy += corner.xy * (0.6 + 0.4 * beat);
        vA = corner.z * uFade * (0.45 + 0.55 * beat);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uColor; varying float vA; void main() { gl_FragColor = vec4(uColor, vA);\n#include <colorspace_fragment>\n}',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = roam ? 6 : 1;
  return { mesh, fade };
}

// ---- water ----

function water(): { mesh: THREE.Mesh; tex: THREE.Texture } {
  const tex = canvasTexture(512, 512, (g) => {
    const rnd = rng(17);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = rnd(0, 512);
      const y = rnd(0, 512);
      const w = rnd(26, 70);
      g.strokeStyle = i % 3 ? '#E3F3F4' : '#D3E9F0';
      g.lineWidth = i % 3 ? 7 : 5;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + w / 2, y + dy + 11, x + dx + w, y + dy); g.stroke(); }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(17, 6);
  // Deeper and greener close by, milky further out.
  const geo = new THREE.PlaneGeometry(20000, 3700, 1, 5).rotateX(-Math.PI / 2);
  const p = geo.getAttribute('position');
  const near = new THREE.Color('#BDE6E6');
  const far = new THREE.Color('#E4F6F2');
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) near.clone().lerp(far, Math.min(1, (1850 - p.getZ(i)) / 2600)).toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }));
  mesh.position.set(0, G, 600 - 1850);
  mesh.frustumCulled = false;
  return { mesh, tex };
}

/** Flat land from the shore back to the hills, with a cream beach. */
function ground(b: Batch): void {
  const strip = (dz: number, y0: number, y1: number, color: string): void => {
    const pos: number[] = [];
    const idx: number[] = [];
    const n = 150;
    for (let j = 0; j <= n; j++) {
      const x = -9000 + (18000 * j) / n;
      const z = shore(x) + dz;
      const o = pos.length / 3;
      pos.push(x, y0, z + 14, x, y1, z, x, y1, -4900);
      if (j < n) idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    b.add(g, color, { ink: 0 });
  };
  strip(70, G - 4, G + 7, '#FFEFD2');
  strip(0, G, LAND, '#CDEDCB');
}

// ---- the plan of the landscape ----

const H = (w: number, floors: number, wall: string, trim: string, roof: House['roof'], win: House['win'], door: string): House =>
  ({ w, floors, wall, trim, roof, win, door });

const HOUSES: readonly House[] = [
  H(34, 3, '#FFE8AE', '#F6B96B', 'garden', 'shutter', '#8CC9E8'), H(31, 5, '#FFC4D6', '#FF92B4', 'tank', 'arch', '#A9DE94'),
  H(35, 4, '#BFE9F4', '#79BFE6', 'gable', 'wide', '#FFB27A'), H(33, 3, '#D8C5F6', '#AE8CE6', 'tin', 'round', '#FFE08A'),
  H(33, 4, '#C6EDC4', '#84CB90', 'arch', 'arch', '#FF9DBB'), H(35, 3, '#FFD5B0', '#FFA66B', 'garden', 'wide', '#8CC9E8'),
  H(30, 5, '#FFF4D6', '#F6B96B', 'tank', 'shutter', '#C9A6F0'), H(34, 4, '#FFC4D6', '#FF92B4', 'arch', 'round', '#79BFE6'),
  H(32, 3, '#BFE9F4', '#79BFE6', 'gable', 'shutter', '#F6B96B'),
];
// first x, z, houses from the list above
const STREETS: readonly (readonly [number, number, readonly number[]])[] = [
  [-2330, -2620, [0, 1, 2, 3, 4]], [1290, -2660, [4, 5, 6, 7]], [2060, -2800, [2, 1, 8, 0]],
  [-3500, -2900, [6, 8, 7]], [-1280, -3180, [5, 7, 8]], [3500, -2900, [3, 4, 1]], [-5000, -3100, [1, 0]], [5000, -3100, [7, 2]],
];

const MINT = ['#BFE8BE', '#D3EFB9', '#F8EFB2', '#CDEFC9', '#FFE3EC'];
const LEMON = ['#CBEBB4', '#F8EFB2', '#D3EFB9', '#FFF3CF'];

/** Candy-floss range closing the horizon. Drawn without fog, so it keeps its own pale tints. */
function* range(b: Batch): Slow<void> {
  const rnd = rng(23);
  b.pale = 0;
  const tones: readonly (readonly [string, string])[] = [['#E3DDF5', '#ECE7F9'], ['#F8DFE8', '#FBE9EF'], ['#D8EAF7', '#E3F1FA'], ['#DDEEE3', '#E8F5EA']];
  for (let i = -5; i <= 5; i++) {
    const [c, l] = tones[(i + 12) % 4]!;
    b.at([i * 1080 + rnd(-120, 120), G - 40, -4300 - (i & 1) * 260], [0, 0, 0], 1, () => floss(b, rnd(1450, 1750), rnd(640, 980), c, l, i + 50));
    yield;
  }
}

function* country(b: Batch): Slow<void> {
  const rnd = rng(23);
  b.pale = 0;
  ground(b);
  yield;
  for (const [x, z, r, h, c, seed] of [
    [-820, -3380, 760, 520, MINT, 4], [420, -3560, 640, 400, LEMON, 3], [1750, -3500, 820, 560, MINT, 9],
    [-2450, -3520, 780, 480, LEMON, 7], [3500, -3600, 860, 500, LEMON, 5], [-4300, -3600, 860, 540, MINT, 6],
  ] as const) {
    b.at([x, LAND - 8, z], [0, 0, 0], 1, () => {
      terrace(b, r, h, c, seed);
      // Something sweet on every summit.
      b.at([4 * r * 0.03 * Math.sin(seed), h, 0], [0, 0, 0], 1, () => (seed % 2 ? flossTree(b, 250, '#FFB7CF', '#FFD9E5') : coconut(b, 260, 50, seed)));
    });
    yield;
  }

  for (const [x0, z, list] of STREETS) {
    let x = x0;
    for (const [i, n] of list.entries()) {
      const h = HOUSES[n]!;
      b.at([x, LAND, z + (i % 2) * 36], [0, x > 0 ? -0.1 : 0.1, 0], 3.5, () => house(b, h));
      x += h.w * 3.5 + 26;
      yield;
    }
  }
  for (const [x, z, h, lean] of [
    [-2560, -2480, 520, -90], [-1560, -2420, 460, 80], [-1010, -2640, 430, -70], [1080, -2460, 500, 90], [1960, -2520, 540, -80], [2820, -2560, 480, 80],
    [-3700, -2560, 520, 90], [3900, -2560, 520, -90], [620, -2900, 400, 60], [-5400, -2700, 520, 90], [5400, -2700, 520, -90],
  ] as const) {
    b.at([x, LAND, z], [0, 0, 0], 1, () => coconut(b, h, lean, x));
    yield;
  }
  for (const [x, z, h, c, l] of [
    [-300, -2900, 230, '#FFB7CF', '#FFD9E5'], [140, -2760, 190, '#CDB9F5', '#E5DAFB'], [820, -2700, 220, '#FFB7CF', '#FFD9E5'], [-700, -2760, 200, '#BFE3FA', '#DDF1FD'],
    [-1760, -2360, 210, '#CDB9F5', '#E5DAFB'], [2500, -2420, 230, '#BFE3FA', '#DDF1FD'], [3200, -2480, 220, '#FFB7CF', '#FFD9E5'], [-3000, -2480, 230, '#FFB7CF', '#FFD9E5'], [-4500, -2600, 240, '#CDB9F5', '#E5DAFB'], [4600, -2600, 240, '#FFB7CF', '#FFD9E5'],
  ] as const) {
    b.at([x, LAND, z], [0, 0, 0], 1, () => flossTree(b, h, c, l));
    yield;
  }
  b.at([330, LAND, -2560], [0, 0, 0], 1, () => haystack(b, 105));
  b.at([500, LAND, -2620], [0, 0, 0], 1, () => haystack(b, 74));
  b.at([-1240, LAND, -2470], [0, 0, 0], 1, () => haystack(b, 84));
  yield;
  b.at([-520, LAND, -2470], [0, -0.35, 0], 2.7, () => buffalo(b));
  yield;
  // Bushes along the beach.
  for (let i = 0; i < 38; i++) {
    const x = -5600 + i * 300 + rnd(-70, 70);
    if (Math.abs(x + 520) < 220) continue;
    const r = rnd(50, 92);
    const c = ['#BFE8BE', '#D3EFB9', '#B4E3C6'][i % 3]!;
    b.dome([x, LAND - 6, shore(x) - 70], [r * 1.2, r, r], c, 1);
    b.dome([x + r, LAND - 6, shore(x) - 50], [r * 0.8, r * 0.62, r * 0.7], '#DDF4D4', 0, { ink: 0 });
  }
}

function* lake(b: Batch): Slow<void> {
  b.pale = 0.2;
  const set = (x: number, z: number, turn: number, s: number, f: () => void): void => b.at([x, G, z], [0, turn, 0], s, f);
  set(-1130, -820, 0.16, 1.62, () => cheBaMau(b));
  yield;
  set(1230, -960, -0.2, 1.75, () => suongSa(b));
  yield;
  set(-2280, -1560, 0.2, 1.75, () => steamer(b));
  yield;
  set(-430, -1330, 0, 1.45, () => troiNuoc(b));
  yield;
  set(560, -1700, 0, 1.7, () => coconutCup(b));
  yield;
  set(2350, -1480, -0.2, 1.8, () => troiNuoc(b));
  yield;
  set(3600, -1700, -0.2, 2.2, () => coconutCup(b));
  yield;
  set(-3700, -1750, 0.2, 2.2, () => coconutCup(b));
  yield;

  set(-1760, -1240, 0, 1, () => bamboo(b, [[-50, 0, 800, -90], [46, -30, 720, 80], [0, 30, 910, 10]], 12));
  yield;
  set(1900, -1420, 0, 1, () => bamboo(b, [[-46, 0, 900, -20], [50, -24, 800, 90], [-96, 26, 640, -110]], 15));
  yield;
  garland(b, [-1750, 180, -1210], [-2560, 30, -1650], 90, 'flag', 62);
  yield;
  garland(b, [-1750, 180, -1210], [-1010, -30, -2300], 110, 'lantern', 150);
  yield;
  garland(b, [1880, 170, -1400], [2660, 20, -1700], 100, 'lantern', 150);
  yield;
  garland(b, [1880, 170, -1400], [1180, -20, -2380], 100, 'flag', 62);
  yield;

  // Lotus: [x, z, stalk, size, open, turn].
  for (const [x, z, h, s, open, turn] of [
    [-700, -620, 110, 78, 1, 0.3], [-250, -930, 60, 84, 1, 1.1], [330, -720, 96, 76, 1, 0], [840, -560, 70, 72, 1, 0.6], [-1500, -700, 150, 80, 1, 0.9],
    [1640, -800, 130, 82, 1, 0.2], [60, -1250, 130, 86, 1, 0.5], [940, -1350, 120, 84, 1, 0], [-930, -1420, 150, 86, 1, 0.4], [2700, -1000, 130, 90, 1, 0.8], [-2700, -950, 130, 90, 1, 0],
    [-610, -700, 170, 58, 0, 0], [420, -640, 160, 54, 0, 0], [-1590, -640, 230, 60, 0, 0], [1740, -860, 210, 60, 0, 0], [150, -1300, 210, 62, 0, 0], [-160, -860, 130, 50, 0, 0],
  ] as const) {
    set(x, z, 0, 1, () => lotus(b, h, s, open, turn));
    yield;
  }
  for (const [x, z, h, r, tilt] of [
    [-820, -680, 150, 92, 0.3], [230, -800, 130, 88, 0.35], [940, -640, 150, 90, 0.3], [-1400, -780, 210, 104, 0.3], [1540, -900, 200, 100, 0.3], [-20, -1180, 170, 96, 0.35], [1050, -1440, 200, 104, 0.3], [-1050, -1500, 220, 108, 0.3],
  ] as const) {
    set(x, z, 0, 1, () => parasol(b, h, r, tilt));
    yield;
  }
  for (const [x, z, r] of [
    [-920, -470, 88], [-520, -540, 104], [-330, -780, 92], [-80, -520, 78], [140, -900, 104], [420, -520, 92], [700, -740, 104], [1030, -430, 88], [1420, -640, 100], [-1280, -480, 96], [-1700, -860, 110],
    [-560, -1050, 100], [240, -1420, 110], [740, -1120, 104], [-80, -1560, 110], [-760, -1750, 120], [900, -1900, 124], [1950, -1050, 118], [-2150, -1050, 118], [2300, -760, 110], [-2400, -700, 110], [-1500, -1850, 124], [1500, -1950, 124], [0, -330, 74], [560, -300, 70], [-640, -290, 74],
    [3000, -1300, 124], [-3100, -1300, 124],
  ] as const) {
    set(x, z, 0, 1, () => pad(b, r, x * 0.013, z % 20 ? '#A3DBAE' : '#B9E5AE'));
    yield;
  }
}

/** Whipped-cream clouds; two groups drift separately. */
const CLOUDS: readonly (readonly (readonly [number, number, number, number, number])[])[] = [
  // x, y, z, size, design
  [[1560, 210, -5200, 1.25, 0], [-4300, 700, -5300, 1.5, 1], [4600, 760, -5300, 1.5, 2], [-420, 800, -5400, 1.1, 2]],
  [[-2750, 330, -4300, 1.15, 2], [3150, 480, -4300, 1.2, 1], [-6200, 500, -4600, 1.4, 0], [6400, 560, -4600, 1.4, 2]],
];

function cloud(b: Batch, kind: number): void {
  const white = '#FFFFFF';
  const under = kind === 1 ? '#FBE3ED' : '#DFEAFA';
  const puffs: readonly (readonly (readonly [number, number, number, number])[])[] = [
    [[0, 0, 60, 250], [-250, -40, 20, 180], [260, -40, 10, 190], [-420, -80, 0, 120], [440, -80, 0, 125], [-110, 110, -10, 180], [130, 120, -20, 180]],
    [[0, 0, 40, 190], [-260, -10, 20, 180], [270, -10, 20, 185], [-480, -50, 0, 130], [500, -50, 0, 135]],
    [[0, 20, 30, 210], [-210, -30, 10, 150], [220, -30, 10, 160], [90, 90, -20, 140]],
  ];
  for (const [x, y, z, r] of puffs[kind]!) {
    b.ball([x, y, z], [r, r * 0.8, r * 0.7], white, r > 175 ? 2 : 1);
    b.ball([x * 1.02, y - r * 0.36, z + r * 0.1], [r * 0.94, r * 0.56, r * 0.64], under, 1, { ink: 0.9 });
  }
  if (kind === 0) for (const [y, r, x] of [[290, 170, 0], [400, 128, 8], [494, 88, 16], [566, 52, 24]] as const) b.ball([x, y, -10], [r, r * 0.5, r * 0.8], white, 1); // soft-serve peak
  if (kind === 1) for (const x of [-250, 20, 280]) for (const [y, r] of [[170, 100], [232, 66], [280, 34]] as const) b.ball([x + y * 0.06, y, -10], [r, r * 0.56, r * 0.8], white, 1); // piped rosettes
}

export function* createScenery(): Slow<Piece> {
  const root = new THREE.Group();
  const still = new THREE.Group();
  root.add(still);

  still.add(sky());
  const hills = new Batch();
  yield* range(hills);
  const hillMesh = hills.build(1.3, '#BCC3E4', false);
  tint(inkOf(hillMesh), '#BCC3E4', '#D9A6BE', '#6A6BB4');
  still.add(hillMesh);
  yield;
  const land = new Batch();
  yield* country(land);
  const landMesh = land.build(1.5, '#A99BCB');
  tint(inkOf(landMesh), '#A99BCB', '#C08CAF', '#4A4A92');
  still.add(landMesh);
  yield;
  const milk = new Batch();
  yield* lake(milk);
  const milkMesh = milk.build(1.7, '#A596C8');
  tint(inkOf(milkMesh), '#A596C8', '#B984AE', '#43438A');
  still.add(milkMesh);
  yield;
  const { mesh: pond, tex } = water();
  tint((pond.material as THREE.MeshBasicMaterial).color, [1, 1, 1], [1.3, 0.66, 0.66], [0.16, 0.16, 0.45]);
  still.add(pond);
  yield;

  // Sun and moon are painted; the sun's rays turn behind the cake.
  const sun = new THREE.Group();
  const paint = (size: number, art: Sprite): THREE.Texture => canvasTexture(size, size, (g) => g.drawImage(art.c, 0, 0, size, size));
  const halo = sticker(canvasTexture(256, 256, (g) => {
    g.fillStyle = '#FFFBE6';
    for (const [r, k] of [[126, 0.3], [94, 0.4], [66, 0.6]] as const) { g.globalAlpha = k; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }
  }), 2350, 1);
  yield;
  const rays = sticker(paint(512, bakeRays(512 / 208)), 1060, 2);
  yield;
  const cake = sticker(paint(512, bakeSun(512 / 152)), 775, 3);
  yield;
  for (const m of [halo, rays, cake]) tint((m.material as THREE.MeshBasicMaterial).color, [1, 1, 1], [1, 0.72, 0.5], [1, 0.6, 0.5]);
  sun.add(halo, rays, cake);
  const moon = sticker(paint(1024, bakeMoon(1024 / 240)), 2050, 3);
  yield;
  root.add(sun, moon);

  // Stars and fireflies, only drawn after dark.
  const rnd = rng(99);
  const stars = sparks(Array.from({ length: 100 }, (_, i) => {
    const big = i % 4 === 0;
    return [rnd(-6800, 6800), rnd(180, 2300), SKY_Z + 60, big ? rnd(30, 48) : rnd(9, 15), big ? 1 : 0] as const;
  }), '#FFF4C8', 0);
  const flies = sparks(Array.from({ length: 34 }, () => [rnd(-2300, 2300), G + rnd(90, 460), rnd(-1700, -380), rnd(13, 21), 0] as const), '#FFE98A', 46);
  root.add(stars.mesh, flies.mesh);
  yield;

  const faces: Face[] = [];
  const groups: THREE.Mesh[] = [];
  for (const [i, list] of CLOUDS.entries()) {
    const b = new Batch();
    b.pale = 0;
    for (const [x, y, z, s, kind] of list) {
      b.at([x, y, z], [0, 0, 0], s, () => cloud(b, kind));
      if (kind !== 1) faces.push({ kind: kind ? 2 : 0, x, y: y + 10 * s, z: z + 330 * s, s: 6.2 * s, follow: i });
      yield;
    }
    const m = b.build(1.6, '#B9D3EA', false);
    tint(inkOf(m), '#B9D3EA', '#E0A9BC', '#6E71BC');
    root.add(m);
    groups.push(m);
  }
  faces.push(
    { kind: 2, x: -1122, y: G + 172 * 1.62, z: -820 + 74 * 1.62, s: 1.62 },
    { kind: 0, x: -430 + 3, y: G + 104 * 1.45, z: -1330 + 70 * 1.45, s: 1.2 },
    { kind: 1, x: 566, y: G + 66 * 1.7, z: -1700 + 92 * 1.7, s: 1.9 },
    { kind: 2, x: -2272, y: G + 150 * 1.75, z: -1560 + 84 * 1.75, s: 1.6 },
  );
  yield;
  const flock = createFlock(faces);
  yield;
  tint(flock.tint, [1, 1, 1], [1, 0.84, 0.76], [0.42, 0.42, 0.78]);
  tint(flock.string, '#B3A6D2', '#C492B4', '#8484C8');
  root.add(flock.root);
  freeze(still);

  const drift = [0, 0];
  return {
    root,
    update(t, s) {
      wind.value = t;
      const k = s.mapK * s.mapK * (3 - 2 * s.mapK);
      const m = mood.value;
      m.set(0, 0, 0);
      // Only the three cakes have this landscape; for anything else it stands in by day.
      const [from, to] = [s.mapFrom, s.map].map((m) => sceneOf(m, s.yard)).map((m) => (m < 3 ? m : 0)) as [number, number];
      m.setComponent(from, 1 - k);
      m.setComponent(to, m.getComponent(to) + k);
      applyTints();
      lamps.value = m.z + m.y * 0.4;
      stars.fade.value = m.z;
      flies.fade.value = m.z;
      stars.mesh.visible = flies.mesh.visible = moon.visible = m.z > 0.01;
      sun.visible = m.z < 0.99;
      // The sun hangs low and large at sunset, and sinks behind the hills while the moon comes up.
      sun.position.set(-1750, 330 * m.x + 300 * m.y - 1900 * m.z, SKY_Z + 120);
      sun.scale.setScalar(1 + 0.5 * m.y);
      moon.position.set(-1650, 470 - 2000 * (1 - m.z), SKY_Z + 120);

      rays.rotation.z = -t * 0.05;
      tex.offset.set(t * 0.006, Math.sin(t * 0.3) * 0.02);
      drift[0] = Math.sin(t * 0.021) * 420;
      drift[1] = Math.sin(t * 0.03 + 2) * 340;
      groups[0]!.position.x = drift[0]!;
      groups[1]!.position.x = drift[1]!;
      flock.update(t, drift);
    },
  };
}
