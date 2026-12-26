// Behind the valley: noon sky, mountains standing in mist, clouds, and the sun in a palm-leaf hat.

import * as THREE from 'three';
import { Art, bake, circle, ell, mix } from '../../stage/kit.ts';
import { canvasTexture } from '../kit.ts';
import { Batch } from '../scenery-batch.ts';
import type { Slow } from '../slices.ts';
import { Flat } from './terraces-flat.ts';

const WIDE = 9500;

// Upper edge and colour of every band of sky, from the top down.
const SKY: readonly (readonly [number, string])[] = [
  [9000, '#A9DDF3'], [2500, '#B4E2F4'], [1850, '#C2E9F5'], [1300, '#D2F0F4'], [850, '#E3F6EF'], [450, '#F2F9E4'], [60, '#FBF8DC'],
];

/** Skyline of a range: the highest of its rounded peaks. */
const ridge = (peaks: readonly (readonly [number, number, number])[], base: number) => (x: number): number => {
  let y = base;
  for (const [px, h, w] of peaks) y = Math.max(y, base + h * Math.exp(-(Math.abs((x - px) / w) ** 1.55)));
  return y + 16 * Math.sin(x / 160) + 9 * Math.sin(x / 67 + 1);
};

const RANGES: readonly { z: number; color: string; foot: string; line: string; base: number; peaks: readonly (readonly [number, number, number])[] }[] = [
  {
    z: -6300, color: '#C4E3EC', foot: '#E9F6EF', line: '#A9CDE0', base: -60,
    peaks: [[-3300, 1180, 820], [-2250, 820, 600], [-4700, 900, 700], [-6300, 1050, 800], [-1100, 520, 560], [2700, 760, 600], [3600, 1080, 760], [5100, 860, 700], [6700, 1000, 800], [350, 300, 700], [1900, 460, 520]],
  },
  {
    z: -5800, color: '#B4DDD3', foot: '#E4F5E6', line: '#96C5C4', base: -160,
    peaks: [[-2700, 680, 640], [-1700, 560, 480], [-3900, 860, 700], [-5500, 760, 700], [-700, 330, 460], [2300, 640, 520], [3100, 520, 500], [4400, 860, 700], [5900, 700, 700], [1500, 380, 420]],
  },
  {
    z: -5350, color: '#A6D7B4', foot: '#DDF2D6', line: '#86BFA0', base: -300,
    peaks: [[-3200, 620, 620], [-2100, 470, 480], [-4600, 760, 700], [-1150, 330, 420], [2600, 520, 520], [3700, 700, 640], [5200, 600, 700], [-6200, 700, 700], [6500, 700, 700]],
  },
];

/** Mist lies in flat rounded streaks, as on a lacquer painting: x, y, z, length, thickness. */
const MIST: readonly (readonly [number, number, number, number, number])[] = [
  [-3600, 470, -6100, 1700, 120], [-2900, 390, -6090, 1500, 110], [3900, 500, -6100, 1500, 120], [3200, 420, -6090, 1300, 110], [-1500, 260, -6080, 1500, 120], [2500, 200, -6080, 1300, 110],
  [-4400, 170, -5600, 1900, 130], [-3500, 90, -5590, 1500, 120], [-1300, 40, -5580, 1700, 130], [900, 20, -5580, 2100, 130], [3400, 120, -5600, 1900, 130], [4500, 40, -5590, 1400, 120],
  [-2500, -40, -5200, 1500, 120], [-3400, -120, -5190, 1500, 110], [-300, -170, -5180, 1900, 130], [1000, -240, -5170, 1500, 110], [2700, -30, -5200, 1500, 120], [3700, -110, -5190, 1300, 110],
];

export function* createFar(): Slow<{ still: THREE.Object3D[]; clouds: THREE.Mesh[]; sun: THREE.Mesh }> {
  const back = new Flat();
  SKY.forEach(([y, c], i) => {
    const edge = (at: number, n: number) => (x: number) => at + (n ? 60 * Math.sin(x / (560 + n * 80) + n * 1.9) + 18 * Math.sin(x / 240 + n) : 0);
    back.strip(-WIDE, WIDE, 70, -6600, edge(y, i), i < SKY.length - 1 ? edge(SKY[i + 1]![0], i + 1) : () => -2600, c);
  });

  yield;

  const hills = new Flat();
  for (const { z, color, foot, line, base, peaks } of RANGES) {
    const top = ridge(peaks, base);
    const pen = 6.5;
    hills.strip(-WIDE, WIDE, 200, z, top, (x) => top(x) - pen, line);
    hills.strip(-WIDE, WIDE, 200, z, (x) => top(x) - pen, (x) => Math.min(top(x) - pen, base + 90), color, mix(color, foot, 0.55));
    hills.strip(-WIDE, WIDE, 2, z, () => base + 90, () => -1500, foot);
    // A paler shoulder on the sunny side of every peak.
    for (const [px, h, w] of peaks) {
      if (h < 400) continue;
      const y = base + h;
      hills.fan([px + w * 0.1, y - h * 0.3, z + 3], [
        [px - w * 0.02, y - 26, z + 3], [px + w * 0.16, y - h * 0.16, z + 3], [px + w * 0.36, y - h * 0.44, z + 3], [px + w * 0.26, y - h * 0.5, z + 3],
        [px + w * 0.16, y - h * 0.42, z + 3], [px + w * 0.04, y - h * 0.56, z + 3], [px + w * 0.02, y - h * 0.24, z + 3],
      ], mix(color, '#F4FBE8', 0.34));
    }
    yield;
  }
  for (const [x, y, z, w, h] of MIST) {
    hills.capsule(x, y, z, w, h, '#F3FBF2');
    hills.capsule(x + w * 0.3, y - h * 0.72, z + 2, w * 0.7, h * 0.8, '#F3FBF2');
    hills.capsule(x - w * 0.24, y + h * 0.62, z + 2, w * 0.5, h * 0.66, '#F3FBF2');
  }

  yield;

  // Clouds with a curl, two groups that drift against each other.
  const clouds = [
    [[-1900, 1250, -5000, 1.05], [3000, 1420, -5100, 1.2], [-5200, 1500, -5200, 1.4]],
    [[900, 960, -4800, 0.72], [-2900, 960, -4900, 0.95], [4700, 940, -4900, 1.1]],
  ].map((list) => {
    const b = new Batch();
    b.pale = 0;
    for (const [x, y, z, s] of list) b.at([x!, y!, z!], [0, 0, 0], s!, () => cloud(b));
    const m = b.build(1.6, '#B5D8E6', false);
    m.traverse((o) => { o.renderOrder = -900; });
    return m;
  });

  yield;

  const art = bake(-100, -120, 200, 200, 512 / 200, (g) => {
    const a = new Art(g, '#DDA05E', 3);
    // Rays like the petals of a sunflower.
    for (let i = 0; i < 16; i++) {
      a.at(0, 0, (i / 16) * Math.PI * 2, () => a.shape(i % 2 ? '#FFE7A6' : '#FFD98A', () => { g.moveTo(-10, -52); g.quadraticCurveTo(-9, -72, 0, i % 2 ? -72 : -80); g.quadraticCurveTo(9, -72, 10, -52); g.closePath(); }, 2.2));
    }
    a.shape('#FFE59A', () => circle(g, 0, 0, 54));
    a.fill('#FFF1BE', () => circle(g, -4, -4, 45));
    new Art(g, '#B9784A', 4.4).face(0, 12, 20, 'joy', '#FFAE92');
    // The hat, tied under the chin.
    a.line('#F58AA2', 3.4, () => { g.moveTo(-42, -20); g.quadraticCurveTo(-52, 30, -14, 50); g.moveTo(42, -20); g.quadraticCurveTo(52, 30, 14, 50); });
    a.shape('#FFF4D2', () => { g.moveTo(-74, -16); g.quadraticCurveTo(-24, -46, 0, -88); g.quadraticCurveTo(24, -46, 74, -16); g.quadraticCurveTo(0, 2, -74, -16); }, 3.4);
    a.clip(() => { g.moveTo(-74, -16); g.quadraticCurveTo(-24, -46, 0, -88); g.quadraticCurveTo(24, -46, 74, -16); g.quadraticCurveTo(0, 2, -74, -16); }, () => {
      a.line('#EFCF96', 2, () => { for (let i = 1; i < 5; i++) { const k = i / 5; g.moveTo(-74 * k, -88 + 72 * k); g.quadraticCurveTo(0, -88 + 92 * k, 74 * k, -88 + 72 * k); } });
      a.fill('#FFFFFF', () => ell(g, -18, -44, 5, 17, 0.55), 0.8);
    });
  });
  yield;
  const tex = canvasTexture(512, 512, (g) => {
    g.fillStyle = 'rgba(255,229,154,0.012)'; // keeps filtered edges from turning black
    g.fillRect(0, 0, 512, 512);
    g.drawImage(art.c, 0, 0, 512, 512);
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(1050, 1050), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, depthWrite: true, fog: false }));
  sun.position.set(1120, 520, -6450);
  return { still: [back.build(), hills.build()], clouds, sun };
}

function cloud(b: Batch): void {
  for (const [x, y, w, h] of [[0, 0, 420, 78], [-60, 74, 250, 74], [90, 62, 220, 66], [-30, -52, 300, 46]] as const) b.ball([x, y, 0], [w * 0.74, h, 70], y < 0 ? '#D3E7F6' : '#F3F7FF', 1);
  for (const [x, y, r] of [[-20, 120, 92], [96, 112, 72], [-128, 74, 70]] as const) b.ball([x, y, 10], [r, r * 0.92, r * 0.7], '#F3F7FF', 1);
}
