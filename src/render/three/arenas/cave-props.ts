// What lives and grows in the ice cream cave: soft-serve stalagmites, icicles of cream, rock
// sugar, a waterfall of chocolate, penguins in waffle hats and a bear made of shaved ice.

import * as THREE from 'three';
import { rng } from '../../stage/kit.ts';
import { canvasTexture, ink, toon } from '../kit.ts';
import { Batch, type V3 } from '../scenery-batch.ts';
import { ARCHES, FLOOR, ceiling, twinkles } from './cave-walls.ts';

const HAZE = '#EFE6FB';
const INK = '#A895CE';
const DARK = '#6F5F9E';
const FLAT = { ink: 0 } as const;
const THIN = { ink: 0.6 } as const;

/** Soft-serve twist standing on the ground, 1 high per unit of h. */
function serve(b: Batch, h: number, w: number, color: string, seg = 12, turns = 5): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < turns; i++) {
    const r = w * (1 - i / (turns + 0.4)) ** 0.9;
    const y = (h * 0.86 * i) / turns;
    const d = (h * 0.86) / turns;
    pts.push([r * 0.86, y], [r, y + d * 0.42], [r * 0.9, y + d * 0.86]);
  }
  pts.push([w * 0.1, h * 0.93], [0.001, h]);
  b.lathe(pts, color, seg);
}

/** Smooth icicle of cream, hanging from the origin. */
function hang(b: Batch, h: number, w: number, color: string, tip: string): void {
  b.at([0, 0, 0], [0, 0, 0], [1, -1, 1], () => {
    b.lathe([[w, -30], [w * 0.92, h * 0.12], [w * 0.52, h * 0.45], [w * 0.3, h * 0.72], [w * 0.2, h * 0.92], [0.001, h]], color, 9);
    b.lathe([[w * 0.335, h * 0.7], [w * 0.24, h * 0.92], [0.001, h * 1.01]], tip, 9, FLAT);
  });
}

function eye(b: Batch, x: number, y: number, z: number, s: number, shut: boolean): void {
  if (shut) b.tube([[x - s, y + s * 0.2, z - 1], [x, y - s * 0.55, z + 1], [x + s, y + s * 0.2, z - 1]], s * 0.24, DARK, 5, 4, FLAT);
  else {
    b.ball([x, y, z], [s * 0.5, s * 0.66, s * 0.3], DARK, 0, FLAT);
    b.ball([x - s * 0.14, y + s * 0.24, z + s * 0.26], s * 0.17, '#FFFFFF', 0, FLAT);
  }
}

/** Penguin of two scoops with a waffle cone for a hat, 170 high with it. */
function penguin(b: Batch, coat: string, scarf: string, shut: boolean, small = false): void {
  for (const d of [-1, 1]) b.ball([d * 18, 4, 14], [15, 6, 20], '#FFC08A', 0, THIN);
  b.ball([0, 50, 0], [44, 50, 40], coat, 1);
  b.ball([0, 46, 15], [33, 40, 30], '#FFFFFF', 1, FLAT);
  for (const d of [-1, 1]) b.at([d * 42, 54, 4], [0, 0, d * 0.5], 1, () => b.ball([0, -8, 0], [9, 28, 16], coat, 0));
  b.ball([0, 104, 2], [36, 33, 33], coat, 1);
  for (const d of [-1, 1]) b.ball([d * 11, 102, 17], [17, 19, 19], '#FFFFFF', 0, FLAT);
  b.at([0, 96, 36], [Math.PI / 2, 0, 0], 1, () => b.add(new THREE.ConeGeometry(8, 15, 7), '#FFB26E', THIN));
  for (const d of [-1, 1]) {
    eye(b, d * 14, 107, 34, small ? 9 : 8, shut);
    b.ball([d * 23, 97, 29], [6, 4, 3], '#FFB4CC', 0, FLAT);
  }
  b.at([0, 78, 0], [Math.PI / 2, 0, 0], 1, () => b.add(new THREE.TorusGeometry(31, 8, 6, 16), scarf));
  b.box([20, 60, 34], [13, 32, 6], scarf, THIN, [0, 0, 0.2]);
  b.at([4, 130, 0], [0, 0, -0.16], 1, () => {
    b.add(new THREE.ConeGeometry(25, 54, 12).translate(0, 20, 0), '#F3CC94');
    for (const y of [4, 18, 31]) b.at([0, y, 0], [Math.PI / 2, 0, 0], 1, () => b.add(new THREE.TorusGeometry(23 - y * 0.46, 1.5, 3, 12), '#D9A568', FLAT));
  });
}

/** Bear asleep under a heap of shaved ice, strawberry syrup and beans; about 420 wide. */
function bear(b: Batch): void {
  const fur = '#FFFDFB';
  b.dome([40, 0, 0], [190, 150, 120], fur, 2);
  b.dome([54, 74, 4], [150, 92, 104], '#FFC3D6', 2);
  for (const [x, y, z, r] of [[-40, 78, 72, 30], [12, 60, 96, 27], [66, 74, 98, 31], [118, 60, 78, 27], [160, 78, 40, 26]] as const) b.ball([x, y, z], [r, r * 1.05, r * 0.7], '#FFC3D6', 1, FLAT);
  for (let i = 0; i < 9; i++) b.ball([-10 + i * 17, 128 + 24 * Math.sin(i * 0.8 + 0.4), 74 - i * 2], [8, 6, 6], i % 2 ? '#C98BA0' : '#FFE9B0', 0, THIN);
  b.ball([64, 182, 4], 27, '#F58AA2', 1);
  b.tube([[64, 206, 4], [70, 228, 4], [88, 240, 2]], 3, '#A9C98A', 4, 5);
  b.bar([140, 110, -10], [206, 236, -30], 6, '#D9DDF0', 6);
  b.ball([214, 254, -32], [17, 27, 7], '#E6E9F8', 1);
  // Head on its paws.
  for (const x of [-176, -92]) b.ball([x, 20, 104], [36, 22, 34], fur, 1);
  b.ball([-128, 70, 74], [82, 68, 66], fur, 2);
  for (const d of [-1, 1]) {
    b.ball([-128 + d * 58, 128, 60], [25, 25, 16], fur, 1);
    b.ball([-128 + d * 58, 128, 72], [14, 14, 8], '#FFC3D6', 0, FLAT);
    eye(b, -128 + d * 34, 74, 134, 15, true);
    b.ball([-128 + d * 54, 54, 122], [12, 8, 5], '#FFB4CC', 0, FLAT);
  }
  b.ball([-128, 52, 132], [30, 22, 16], '#FFF1E6', 1, THIN);
  b.ball([-128, 62, 147], [9, 7, 5], DARK, 0, FLAT);
}

/** Walrus of taro ice cream; its tusks are rolled wafers. */
function walrus(b: Batch): void {
  const skin = '#CDB8EE';
  b.dome([60, 0, -20], [170, 128, 100], skin, 2);
  b.ball([-60, 116, 20], [86, 92, 74], skin, 2);
  for (const d of [-1, 1]) {
    b.ball([-60 + d * 72, 10, 78], [44, 13, 30], '#BCA3E3', 0);
    b.ball([-60 + d * 27, 96, 82], [33, 27, 25], '#EFE2FF', 1);
    b.bar([-60 + d * 24, 82, 92], [-60 + d * 30, 14, 100], 9, '#F0C78C', 8);
    for (const k of [0.3, 0.6]) b.bar([-60 + d * (24 + 6 * k), 82 - 68 * k, 92 + 8 * k], [-60 + d * (24 + 6 * k + 0.5), 76 - 68 * k, 92.6 + 8 * k], 9.8, '#C98F56', 8, FLAT);
    eye(b, -60 + d * 34, 146, 82, 14, true);
    for (const k of [-1, 0, 1]) b.ball([-60 + d * 30 + k * 10, 98 - Math.abs(k) * 7, 107], 2.6, '#A58CCB', 0, FLAT);
    b.ball([-60 + d * 58, 124, 74], [13, 9, 6], '#FFB4CC', 0, FLAT);
  }
  b.ball([-60, 120, 98], [12, 9, 8], DARK, 0, FLAT);
  b.at([-50, 200, 10], [0, 0, 0.1], 1, () => serve(b, 74, 42, '#FFF3D6', 11, 3));
}

const SUGAR = new THREE.CylinderGeometry(0.62, 1, 1, 6, 1).toNonIndexed();
SUGAR.computeVertexNormals();
const SPIKE = new THREE.ConeGeometry(0.62, 0.5, 6, 1).translate(0, 0.75, 0).toNonIndexed();
SPIKE.computeVertexNormals();

/** Cluster of rock sugar; writes the tips down for the twinkling. */
function sugar(b: Batch, at: V3, s: number, seed: number, tips: [number, number, number, number, number][]): void {
  const r = rng(seed);
  const tones = ['#DDF0FF', '#FFFFFF', '#FBDDF0', '#E3D9FB'];
  for (let i = 0; i < 5; i++) {
    const lean = (i - 2) * 0.32 + r(-0.08, 0.08);
    const h = s * (1 - Math.abs(i - 2) * 0.2) * r(0.85, 1.1);
    const w = s * r(0.15, 0.22);
    const x = (i - 2) * s * 0.2;
    b.at([at[0] + x, at[1] - s * 0.1, at[2] + r(-0.2, 0.2) * s], [0.12, r(0, 1), -lean], [w, h, w], () => {
      b.at([0, 0.5, 0], [0, 0, 0], 1, () => {
        b.add(SUGAR, tones[i % 4]!);
        b.add(SPIKE, tones[(i + 1) % 4]!);
      });
    });
    tips.push([at[0] + x + Math.sin(lean) * h * 1.1, at[1] + h * Math.cos(lean), at[2] + s * 0.4, s * 0.3, 0]);
  }
}

/** Chocolate pouring from a hole high in the wall. */
function chocolate(tex: THREE.Texture): THREE.Mesh {
  const rows: readonly (readonly [number, number, number])[] = [[60, 0, 86], [52, 30, 92], [20, 46, 92], [-120, 52, 98], [-420, 60, 108], [-640, 70, 122], [FLOOR + 2, 96, 150]];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let v = 0;
  rows.forEach(([y, z, w], i) => {
    if (i) v += Math.hypot(y - rows[i - 1]![0], z - rows[i - 1]![1]) / 420;
    for (let k = 0; k <= 6; k++) {
      const u = k / 3 - 1;
      pos.push(-905 + u * w, y, -3480 + z - u * u * 22);
      uv.push(k / 6, -v);
      if (i && k) idx.push((i - 1) * 7 + k - 1, i * 7 + k - 1, (i - 1) * 7 + k, (i - 1) * 7 + k, i * 7 + k - 1, i * 7 + k);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  m.frustumCulled = false;
  return m;
}

export function createProps(): { still: THREE.Object3D[]; moving: THREE.Object3D[]; update(t: number): void } {
  const b = new Batch();
  b.haze = HAZE;
  b.pale = 0.12;
  const rnd = rng(12);
  const tips: [number, number, number, number, number][] = [];
  const stand = (x: number, z: number, turn: number, s: number, f: () => void): void => b.at([x, FLOOR, z], [0, turn, 0], s, f);

  // Icicles from every arch.
  const CREAMS = [['#FFFFFF', '#FFD0E0'], ['#F7E4F4', '#FFFFFF'], ['#E9DDFB', '#C9F0E6'], ['#FFF3DC', '#F6C9A4']] as const;
  ARCHES.forEach((q, k) => {
    if (!k) return;
    const n = [0, 9, 9, 8][k]!;
    for (let i = 0; i < n; i++) {
      const x = q.x + ((i + 0.5) / n - 0.5) * 2 * q.half * 0.9 + rnd(-60, 60);
      const long = (i % 3 === 1 ? 330 : i % 3 ? 210 : 140) * (0.72 + k * 0.12);
      const [c, tip] = CREAMS[(i + k) % 4]!;
      b.at([x, ceiling(q, x) + 70, q.z + 40 + rnd(0, 60)], [0, 0, 0], 1, () => hang(b, long, long * 0.24 + 16, c, tip));
    }
  });

  // Soft-serve growing from the floor, taller towards the sides.
  for (const [x, z, h, c] of [
    [-1500, -2700, 520, '#FFFFFF'], [-1240, -2820, 340, '#FFD9E6'], [1420, -2760, 560, '#EADFFC'], [1690, -2620, 380, '#FFFFFF'], [-1760, -1950, 480, '#EADFFC'], [1780, -1940, 460, '#FFD9E6'],
    [-1980, -1150, 420, '#FFFFFF'], [2020, -1180, 470, '#FFF0D2'], [740, -3380, 300, '#FFFFFF'], [1010, -3300, 210, '#FFD9E6'], [-1500, -1500, 210, '#FFF0D2'], [1560, -1500, 230, '#D9F3E8'], [-260, -3420, 240, '#EADFFC'],
  ] as const) stand(x, z, 0, 1, () => serve(b, h, h * 0.27, c));
  // Mounds of cream along the walls.
  for (const [x, z, w, h, c] of [[-1420, -2560, 300, 130, '#FFFFFF'], [1500, -2520, 330, 140, '#FFF5FA'], [-1880, -1780, 340, 150, '#F4ECFF'], [1900, -1760, 330, 150, '#FFFFFF'], [-640, -3300, 260, 90, '#FFFFFF'], [480, -3400, 300, 96, '#F4ECFF'], [-1180, -3300, 260, 110, '#FFF5FA']] as const) {
    b.dome([x, FLOOR - 4, z], [w, h, w * 0.5], c, 1);
    b.dome([x + w * 0.6, FLOOR - 4, z + 50], [w * 0.5, h * 0.62, w * 0.34], c, 1);
  }

  stand(1090, -2380, -0.22, 1.32, () => bear(b));
  stand(-1560, -1330, 0.3, 1.25, () => walrus(b));
  for (const [x, z, turn, s, coat, scarf, shut] of [
    [-820, -2160, 0.3, 1.2, '#9FA9DF', '#FF9DBB', 0], [-650, -2230, 0.1, 0.92, '#B2BBEA', '#FFE08A', 1], [-520, -2150, -0.1, 0.8, '#9FA9DF', '#A8E0C4', 0], [-412, -2190, -0.3, 0.66, '#C0C8F0', '#FF9DBB', 1],
    [1660, -1330, -0.4, 1.15, '#9FA9DF', '#A8E0C4', 1], [820, -1560, -0.2, 1, '#B2BBEA', '#FF9DBB', 0],
  ] as const) stand(x, z, turn, s, () => penguin(b, coat, scarf, !!shut, s < 0.9));

  for (const [x, z, s] of [[-1080, -2480, 150], [330, -2900, 130], [-1720, -900, 190], [1420, -1080, 180], [780, -2760, 120], [-300, -1700, 96], [1860, -2250, 170], [-2100, -1500, 200], [-560, -1000, 84], [620, -900, 90]] as const) sugar(b, [x, FLOOR, z], s, Math.round(x), tips);
  // Lip of the chocolate spring, cream splashing at its foot.
  for (const [x, y, r] of [[-1010, 80, 46], [-960, 112, 50], [-900, 124, 52], [-840, 110, 50], [-796, 76, 46], [-1020, 30, 36], [-788, 26, 36]] as const) b.ball([x, y, -3440], [r, r * 0.8, r * 0.7], '#FFFFFF', 1);
  for (const [dx, r] of [[-150, 44], [-84, 54], [-10, 60], [66, 54], [140, 44]] as const) b.ball([-905 + dx, FLOOR + r * 0.2, -3352], [r, r * 0.62, r * 0.6], '#FFF8F2', 1, FLAT);
  // Marshmallows afloat on the stream.
  for (const [x, z, a] of [[-60, -1040, 0.4], [-150, -820, 1.2], [420, -1720, 0.2], [520, -2060, 1], [40, -2440, 0.6], [-20, -420, 0.8]] as const) b.at([x, FLOOR + 14, z], [0, a, 0.1], 1, () => b.cyl([0, -14, 0], 24, 24, 30, z % 40 ? '#FFFFFF' : '#FFD3E1', 12));
  const land = b.build(1.6, INK);

  // One penguin that never gets tired of sliding.
  const p = new Batch();
  p.haze = HAZE;
  p.pale = 0.1;
  p.at([0, 40, 0], [0, -0.35, -1.36], 1, () => penguin(p, '#9FA9DF', '#FFE08A', false));
  const slider = p.build(1.6, INK);

  const tex = canvasTexture(128, 256, (g) => {
    const r = rng(9);
    g.fillStyle = '#CB9C8A';
    g.fillRect(0, 0, 128, 256);
    g.lineCap = 'round';
    for (let k = 0; k < 14; k++) {
      const [x, y, h] = [r(6, 122), r(0, 256), r(50, 130)];
      g.strokeStyle = k % 3 ? '#DDB6A5' : '#B98776';
      g.lineWidth = r(6, 13);
      for (const dy of [-256, 0, 256]) { g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x, y + dy + h); g.stroke(); }
    }
  });
  tex.wrapT = THREE.RepeatWrapping;

  // Frost in the air.
  for (let i = 0; i < 46; i++) tips.push([rnd(-2300, 2300), rnd(-500, 700), rnd(-2600, -420), rnd(9, 20), rnd(20, 60)]);
  const stars = twinkles(tips);

  const bubble = ink(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10).translate(0.8, 0.8, 0), toon('#DDF1FF')), 0.05, INK);
  bubble.position.set(1090 - 150, FLOOR + 82, -2380 + 215);

  return {
    still: [land, chocolate(tex)],
    moving: [slider, stars, bubble],
    update(t) {
      tex.offset.y = (t * 0.22) % 1;
      const u = (t * 0.045) % 1;
      slider.position.set(-3400 + u * 6800, FLOOR + 2, -1640 + 120 * Math.sin(u * 9));
      slider.rotation.z = 0.05 * Math.sin(t * 5);
      const k = 0.5 + 0.5 * Math.sin(t * 1.3);
      bubble.scale.setScalar(16 + 30 * k * k);
    },
  };
}
