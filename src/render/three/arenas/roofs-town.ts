// The old town behind the roofs at dusk: a lively street far down, rows of roofs running off
// into the haze, silk lanterns, kites, a crane, a mess of wires, and a cat in front of the moon.

import * as THREE from 'three';
import { rng } from '../../stage/kit.ts';
import type { House } from '../../stage/village.ts';
import { garland, house } from '../scenery-props.ts';
import { Flat, Pile, type Look, type Signs, type V3 } from './market-kit.ts';
import type { Slow } from '../slices.ts';
import { CRANE, STREET, cut, glowBelow, type Boards } from './roofs-houses.ts';

const FLAT: Look = { ink: 0 };
const THIN: Look = { ink: 0.6 };
const HAZE = '#DDBFE6';
const ROW = -960; // z of the houses across the street

// ---------------------------------------------------------------- sky

const BANDS = [
  [9500, '#8F92D8'], [2700, '#9D9BDF'], [2000, '#B2A5E4'], [1450, '#CBB0E4'], [980, '#E4BBDD'], [600, '#F6C5CD'], [270, '#FFD3B8'], [-60, '#FFDFB0'], [-2600, '#FFDFB0'],
] as const;
const MOON = [-930, 640] as const;

function backdrop(): THREE.Mesh {
  const f = new Flat();
  const n = 60;
  const W = 9800;
  const edge = (i: number, x: number): number => BANDS[i]![0] + (i && i < BANDS.length - 1 ? 38 * Math.sin(x / (540 + i * 80) + i * 1.7) + 14 * Math.sin(x / 250 + i) : 0);
  for (let b = 0; b < BANDS.length - 1; b++) f.grid(n + 1, 2, (i, j) => { const x = -W + (2 * W * i) / n; return [[x, edge(b + j, x), -6600], BANDS[b]![1]]; });
  const rnd = rng(41);
  for (let i = 0; i < 60; i++) {
    const [x, y, r] = [rnd(-7600, 7600), rnd(1250, 4600), rnd(9, 20)];
    f.grid(2, 2, (a, b) => [[x + (a === b ? 0 : a ? r : -r), y + (a === b ? (a ? r : -r) : 0), -6590], '#FFF4DA']); // little diamonds
  }

  const [x, y] = MOON;
  f.oval([x, y, -6580], 980, 980, '#F9D3D6', 1);
  f.oval([x, y, -6575], 760, 760, '#FFDDCB', 1);
  f.oval([x, y, -6570], 560, 560, '#FFF8E2', 1);
  f.oval([x, y, -6565], 530, 530, '#FFECBC', 1);
  f.oval([x - 40, y + 46, -6562], 456, 450, '#FFF3CF', 1);
  for (const [dx, dy, r] of [[-210, 190, 84], [130, 260, 52], [250, 20, 70], [-300, -90, 48], [60, -40, 40]] as const) f.oval([x + dx, y + dy, -6558], r, r * 0.86, '#FBE0AE', 1, 1, 20);

  for (const [cx, cy, s, c, u] of [
    [1500, 900, 1.5, '#FBE1E6', '#EBC3DC'], [-3700, 1150, 1.7, '#F3D6EA', '#DDB9E0'], [4000, 1250, 1.5, '#F3D6EA', '#DDB9E0'], [2700, 420, 1.3, '#FFEBDC', '#F9CFC4'], [-2500, 380, 1.2, '#FFEBDC', '#F9CFC4'],
    [-6200, 620, 1.6, '#FFEBDC', '#F9CFC4'], [6300, 700, 1.6, '#FBE1E6', '#EBC3DC'], [500, 2300, 1.4, '#C9BDEC', '#B0A4E0'], [-1700, 3100, 1.5, '#B7B3EA', '#A3A0E0'], [1300, 3900, 1.5, '#B7B3EA', '#A3A0E0'],
  ] as const) for (const [dx, dy, rx, ry, low] of [
    [0, -24, 600, 66, 1], [-190, 30, 250, 100, 0], [120, 56, 240, 130, 0], [380, 14, 210, 78, 0], [-440, 6, 190, 62, 0], [0, 0, 580, 50, 0],
  ] as const) f.oval([cx + dx * s, cy + dy * s, -6500 + dx * 0.02], rx * s, ry * s, low ? u : c, 1);

  // Roofs upon roofs, cut out of paper.
  for (const [z, base, c, lamp] of [[-5700, -330, '#F3C6CF', '#FFE9C4'], [-4800, -350, '#E3B6D6', '#FFE3B0'], [-3950, -400, '#CDA6DA', '#FFDDA0']] as const) {
    f.grid(2, 2, (i, j) => [[(i * 2 - 1) * 9400, j ? -2600 : base, z], c]);
    for (let q = -9000; q < 9000;) {
      const w = rnd(190, 420);
      const h = rnd(60, 380);
      const up = base + h;
      f.grid(2, 2, (i, j) => [[q + i * w, j ? base - 20 : up, z + 1], c]);
      const kind = Math.floor(rnd(0, 4));
      const s = new THREE.Shape();
      if (kind < 2) [[-0.6, 0], [0, 0.42], [0.6, 0]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a!, b!));
      else [[-0.3, 0], [-0.3, 0.3], [0.1, 0.3], [0.1, 0]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a!, b!));
      f.shape(s, [q + w / 2, up, z + 1], w, c);
      if (kind === 3) f.grid(2, 2, (i, j) => [[q + w * 0.8 + i * 8, up + j * 130, z + 1], c]);
      for (let k = 0; k < 3; k++) if (rnd(0, 1) > 0.45) {
        const [lx, ly] = [q + rnd(0.15, 0.75) * w, up - rnd(50, 200)];
        f.grid(2, 2, (i, j) => [[lx + i * 30, ly + j * 42, z + 6], lamp]);
      }
      q += w * rnd(0.86, 1.05);
    }
  }
  return f.build(true);
}

/** Dust in the evening light between the rows. */
function mist(): THREE.Mesh {
  const f = new Flat();
  for (const [x, y, z, w, h, a, c] of [
    [-2600, -420, -3600, 6000, 620, 0.7, '#FFE0D0'], [2600, -420, -3600, 6000, 620, 0.7, '#FFE0D0'], [0, -440, -3650, 5200, 560, 0.55, '#FFE0D0'],
    [-1700, -460, -2250, 4600, 460, 0.55, '#F7D0DC'], [1900, -460, -2250, 4600, 460, 0.55, '#F7D0DC'], [-4600, -460, -2250, 3600, 460, 0.5, '#F7D0DC'], [4800, -460, -2250, 3600, 460, 0.5, '#F7D0DC'],
    [-1500, STREET + 130, ROW + 140, 3600, 420, 0.42, '#FFC98C'], [1500, STREET + 130, ROW + 140, 3600, 420, 0.42, '#FFC98C'],
  ] as const) f.mist([x, y, z], w, h, c, a);
  const m = f.build(false);
  m.renderOrder = 5;
  return m;
}

// ---------------------------------------------------------------- roofs in the distance

const TILES = ['#E08A78', '#D97C72', '#C9789A', '#A884C9', '#7FA6CE', '#78B8B4'];
const WALLS = ['#FFD9A0', '#FFC3B8', '#C9E3D8', '#D9C6F2', '#BFD9F2', '#FFF0CF'];
const GABLE = ((): THREE.BufferGeometry => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
})();

function* rows(p: Pile): Slow<void> {
  const rnd = rng(19);
  for (const [z, top, w0, half, pale] of [[-3150, -120, 430, 5900, 0.62], [-2500, -240, 350, 5000, 0.54], [-1900, -330, 280, 4300, 0.46], [-1450, -390, 235, 3700, 0.38]] as const) {
    p.pale = pale;
    for (let x = -half; x < half;) {
      const w = w0 * rnd(0.78, 1.2);
      const up = top + rnd(-90, 90) * (w0 / 260);
      const d = w0 * 0.9;
      const [wall, tile] = [WALLS[Math.floor(rnd(0, 6))]!, TILES[Math.floor(rnd(0, 6))]!];
      const cx = x + w / 2;
      const zz = z + rnd(-50, 50);
      p.box([cx, up - 350, zz], [w * 0.96, 700, d], wall);
      const kind = rnd(0, 1);
      if (kind < 0.42) p.at([cx, up, zz], [0, Math.PI / 2, 0], [d * 1.1, w * 0.62, w * 1.05], () => p.add(GABLE, tile));
      else if (kind < 0.62) p.at([cx, up, zz], [0, 0, 0], [w * 1.1, w * 0.62, d * 1.1], () => p.add(GABLE, tile));
      else {
        p.box([cx, up + 5, zz], [w * 1.03, 16, d * 1.05], tile);
        if (kind < 0.8) {
          p.cyl([cx - w * 0.18, up + 40, zz], w * 0.15, w * 0.15, w * 0.24, '#D6E2F6', 10);
          for (const q of [-0.28, -0.08]) p.bar([cx + w * q, up + 8, zz + 10], [cx + w * q, up + 42, zz + 10], 3, '#A99BC9', 4, THIN);
        } else for (const q of [-0.3, 0, 0.26]) p.ball([cx + q * w, up + 30, zz + d * 0.3], w * 0.12, q ? '#9CCFA0' : '#B6DFA2', 0);
      }
      const n = w > w0 ? 3 : 2;
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
        const on = rnd(0, 1) > 0.4;
        p.box([cx + ((i + 0.5) / n - 0.5) * w * 0.84, up - w0 * (0.3 + r * 0.42), zz + d / 2], [w * 0.16, w0 * 0.22, 3], on ? '#FFE3A0' : '#B9B4E6', { ink: 0, glow: on ? 0.8 : 0 });
      }
      x += w;
      yield;
    }
  }
}

/** A tower that is a little too high, for the cat to look at the moon from. */
function lookout(p: Pile): void {
  p.pale = 0.42;
  p.at([-448, 0, -2050], [0, 0, 0], 1, () => {
    p.box([0, -220, 0], [190, 900, 190], '#C9A6D9');
    p.box([0, 226, 0], [216, 24, 214], '#A884C9');
    for (let i = 0; i < 4; i++) for (const d of [-1, 1]) p.box([d * 42, 140 - i * 110, 96], [40, 62, 3], (i + d) % 3 ? '#FFE3A0' : '#B9B4E6', { ink: 0, glow: 0.8 });
    p.pale = 0.12;
    const coat = '#8A6AA8';
    p.at([6, 238, 40], [0, 0, 0], 1.45, () => {
      p.lathe([[0, 0], [34, 0], [38, 14], [30, 48], [19, 74], [0, 80]], coat, 14);
      p.ball([0, 92, 0], [27, 23, 22], coat, 1);
      for (const d of [-1, 1]) p.at([d * 16, 110, 0], [0, 0, d * -0.22], 1, () => p.add(new THREE.ConeGeometry(10, 22, 4), coat));
      p.tube([[26, 8, 4], [60, 8, 10], [74, 34, 10], [62, 58, 10], [72, 78, 10]], 7, coat, 12, 6, { sway: (_x, y) => Math.max(0, y - 10) * 0.12 });
    });
  });
}

// ---------------------------------------------------------------- the street

const H = (w: number, floors: number, wall: string, trim: string, roof: House['roof'], win: House['win'], door: string): House => ({ w, floors, wall, trim, roof, win, door });
const ACROSS: readonly House[] = [
  H(34, 4, '#FFE0A0', '#E9906A', 'gable', 'shutter', '#6FB7A8'), H(31, 5, '#FFC0B4', '#E0788C', 'tank', 'arch', '#8CCB9E'), H(36, 4, '#BFE0EA', '#6FA6CE', 'garden', 'wide', '#FFB27A'),
  H(32, 5, '#D8C5F6', '#A884D9', 'tin', 'round', '#FFE08A'), H(35, 4, '#C6E8CC', '#78B890', 'arch', 'arch', '#FF9DBB'), H(33, 4, '#FFD5B0', '#E98F62', 'gable', 'wide', '#8CC9E8'),
  H(30, 5, '#FFF0CF', '#E9A95B', 'tank', 'shutter', '#C9A6F0'), H(34, 4, '#FFC4D6', '#D97AA0', 'garden', 'round', '#79BFE6'),
];

function* street(p: Pile, signs: Signs, b: Boards): Slow<void> {
  p.pale = 0.12;
  p.add(new THREE.PlaneGeometry(9000, 1500).rotateX(-Math.PI / 2).translate(0, STREET, -640), '#B98FC0', FLAT);
  for (const z of [-820, -330]) p.box([0, STREET + 4, z], [8600, 12, 44], '#D9A8C4', FLAT);
  for (let i = -20; i <= 20; i++) p.box([i * 170, STREET + 1.5, -600], [84, 2, 9], '#F6D6D0', FLAT);
  // Pools of light under the lamps.
  for (let i = -8; i <= 8; i++) {
    p.disc([i * 260 + 60, STREET + 3, -720], 130, 74, '#FFCB8E', 14, { ink: 0, glow: 0.8 });
    p.disc([i * 260 + 60, STREET + 5, -720], 84, 44, '#FFE0A8', 14, { ink: 0, glow: 0.9 });
  }
  p.pale = 0.3;
  let x = -3500;
  for (let i = 0; x < 3500; i++) {
    const h = ACROSS[(i * 3 + 1) % 8]!;
    const k = 5.3;
    p.at([x + (h.w * k) / 2, STREET, ROW + (i % 2) * 26 - 90], [0, 0, 0], k, () => house(p, h));
    if (i % 2) signs.hang(b.far[(i >> 1) % 5]!, [x + (h.w * k) / 2, STREET + 235 + (i % 3) * 140, ROW + 104], 130, 52);
    x += h.w * k + 8;
    yield;
  }
  // Stalls with their umbrellas.
  p.pale = 0.18;
  const tones = ['#FF8A7A', '#FFD35C', '#6FC7BE', '#FF9DBB', '#9FB4F0'];
  for (let i = -7; i <= 7; i++) {
    const sx = i * 300 + (i % 2) * 60;
    const c = tones[(i + 10) % 5]!;
    p.at([sx, STREET, -760 + (i % 3) * 16], [0, 0, 0], 1, () => {
      p.rod([0, 0, 0], [0, 110, 0], 4, 4, '#F6E3B4', 5, THIN);
      p.at([0, 116, 0], [0, 0, 0], 1, () => p.add(new THREE.ConeGeometry(74, 38, 9), c));
      p.at([0, 122, 0], [0, 0.35, 0], [0.62, 1, 0.62], () => p.add(new THREE.ConeGeometry(74, 38, 9), '#FFF3DC', THIN));
      p.box([4, 32, 18], [76, 42, 34], '#FFF0D0');
      p.box([4, 56, 18], [84, 8, 42], c, THIN);
      p.ball([-14, 74, 20], 9, '#FFF0B8', 0, { ink: 0.6, glow: 1 });
      p.ball([52, 26, 8], [17, 27, 15], tones[(i + 12) % 5]!, 0);
      p.ball([52, 62, 8], 14, '#FFE3CF', 0);
      p.at([52, 72, 8], [0, 0, 0], 1, () => p.add(new THREE.ConeGeometry(25, 17, 9), '#FBE6B4'));
    });
    yield;
  }
}

function* lanterns(p: Pile): Slow<void> {
  p.pale = 0.1;
  for (const [a, b, drop] of [
    [[-1330, -160, -360], [-1010, -210, -900], 60], [[-1010, -210, -900], [-560, -190, -900], 70], [[-2250, -170, -820], [-1330, -160, -360], 90],
    [[1020, -200, -900], [1390, -150, -380], 60], [[1390, -150, -380], [2300, -180, -860], 90], [[620, -190, -900], [1020, -200, -900], 60],
  ] as const) {
    garland(p, a, b, drop, 'lantern', 100);
    yield;
  }
}

/** Wires from pole to pole; nobody knows any more which of them still works. */
function wires(p: Pile, z: number): void {
  p.pale = z > -200 ? 0 : 0.14;
  const SIDE = -844; // where the wires run off to
  const dark = '#7A6296';
  const pole = (x: number, top: number, at = z) => {
    p.rod([x, STREET, at], [x, top, at], 11, 7.5, '#D3C4DE', 8);
    for (const dy of [14, 38]) p.box([x, top - dy, at], [92, 7, 8], '#B79FCB', THIN);
    for (const d of [-1, 1]) for (const dy of [14, 38]) p.ball([x + d * 36, top - dy + 8, at], [5, 6, 5], '#FFF6E4', 0, THIN);
    p.box([x + 5, top - 92, at + 13], [38, 50, 24], '#A9B4DC', THIN);
    // The famous knot.
    const rnd = rng(x);
    for (let i = 0; i < 5; i++) p.at([x + rnd(-6, 6), top - 52 - i * 3, at + 12], [rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(-0.6, 0.6)], [1, 0.62, 1], () => p.add(new THREE.TorusGeometry(rnd(17, 31), 1.7, 4, 14), dark, FLAT));
  };
  pole(-470, 108);
  pole(350, 86);
  pole(-1900, 150, SIDE);
  pole(1900, 130, SIDE);
  const hang = (a: V3, b: V3, sag: number, r = 1.5) => p.tube([0, 0.25, 0.5, 0.75, 1].map((t): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]), r, dark, 12, 3, FLAT);
  for (const [d, dy, sag] of [[-36, 6, 26], [36, 6, 38], [-36, 30, 34], [36, 30, 20]] as const) {
    hang([-470 + d, 108 - dy, z], [350 + d, 86 - dy, z], sag);
    hang([-470 + d, 108 - dy, z], [-1900 + d, 150 - dy, SIDE], sag * 2);
    hang([350 + d, 86 - dy, z], [1900 + d, 130 - dy, SIDE], sag * 2);
  }
  // Sparrows, fat as dumplings.
  for (const [x, y, c] of [[-60, 72, '#C98F72'], [-34, 71, '#B87F6A'], [268, 80, '#C98F72']] as const) {
    p.ball([x, y + 9, z], [12, 11, 10], c, 1, { ink: 0.8 });
    p.ball([x, y + 6, z + 5], [8, 7, 6], '#FFF0DC', 0, FLAT);
    for (const d of [-1, 1]) p.ball([x + d * 4, y + 12, z + 9], [1.4, 1.8, 0.8], '#4A2A57', 0, FLAT);
    p.rod([x, y + 9, z + 9], [x, y + 8, z + 14], 2, 0.4, '#FFB057', 4, FLAT);
  }
}

/** Its hook hangs from `tip`. */
function crane(p: Pile, tip: { x: number; y: number; z: number }): void {
  p.pale = 0.2;
  const [x, z, top] = [760, -640, 760];
  const c = '#FFC85E';
  const lattice = (a: V3, b: V3, wide: number, n: number, up: V3) => {
    const at = (t: number, d: number): V3 => [a[0] + (b[0] - a[0]) * t + up[0] * d, a[1] + (b[1] - a[1]) * t + up[1] * d, a[2] + (b[2] - a[2]) * t + up[2] * d];
    for (const d of [-wide, wide]) p.rod(at(0, d), at(1, d), 5, 5, c, 5);
    for (let i = 0; i < n; i++) p.rod(at(i / n, i % 2 ? -wide : wide), at((i + 1) / n, i % 2 ? wide : -wide), 3, 3, '#F0AE48', 4, THIN);
  };
  lattice([x, STREET, z], [x, top, z], 24, 26, [1, 0, 0]);
  const end: V3 = [tip.x, tip.y + 60, tip.z];
  const back: V3 = [x + (x - end[0]) * 0.36, top, z + (z - end[2]) * 0.36];
  lattice(back, end, 13, 18, [0, 1, 0]);
  p.rod([x, top + 110, z], end, 1.8, 1.8, '#B79FCB', 4, FLAT);
  p.rod([x, top + 110, z], back, 1.8, 1.8, '#B79FCB', 4, FLAT);
  p.rod([x, top, z], [x, top + 112, z], 9, 4, c, 6);
  p.box([x - 40, top - 30, z + 20], [58, 54, 48], '#FFF3DC');
  p.box([x - 44, top - 24, z + 45], [40, 30, 3], '#A9D3F0', THIN);
  p.box([back[0], top - 34, back[2]], [70, 58, 40], '#B79FCB');
  p.box([tip.x, tip.y + 30, tip.z], [30, 84, 26], '#FFB84D');
  if (tip === CRANE) return; // the pallet of the arena hangs there
  p.rod([tip.x, tip.y - 90, tip.z], [tip.x, tip.y, tip.z], 2.4, 2.4, '#8A7BA6', 5, THIN);
  p.tube([[tip.x, tip.y - 90, tip.z], [tip.x + 13, tip.y - 106, tip.z], [tip.x, tip.y - 122, tip.z], [tip.x - 13, tip.y - 112, tip.z]], 4.6, '#B79FCB', 8, 6);
}

function kites(p: Pile): void {
  p.pale = 0.12;
  for (const [x, y, z, s, a, b] of [[-1180, 420, -1700, 1, '#FF8A9C', '#FFE59C'], [1900, 520, -1900, 1.15, '#6FC7D6', '#FFF0D0']] as const) {
    const sway: Look = { sway: 16 };
    p.at([x, y, z], [0, 0, 0.24], s, () => {
      cut(p, [0, 0, 0], (q) => { q.moveTo(0, 96); q.lineTo(68, 12); q.lineTo(0, -96); q.lineTo(-68, 12); }, a, 4, sway);
      cut(p, [0, 0, 4], (q) => { q.moveTo(0, 96); q.lineTo(68, 12); q.lineTo(0, 12); }, b, 1, { ink: 0, sway: 16 });
      cut(p, [0, 0, 4], (q) => { q.moveTo(0, -96); q.lineTo(-68, 12); q.lineTo(0, 12); }, b, 1, { ink: 0, sway: 16 });
      for (const d of [-1, 1]) {
        p.ball([d * 19, 22, 6], [5, 7, 2], '#6A4A80', 0, { ink: 0, sway: 16 });
        p.ball([d * 33, 8, 6], [7, 4, 2], '#FFB3C6', 0, { ink: 0, sway: 16 });
      }
      p.tube([[0, -96, 0], [18, -150, 0], [-14, -200, 0], [10, -256, 0]], 3.4, a, 10, 4, { ink: 0.6, sway: (_x, v) => 16 + (v + 96) * -0.12 });
    });
  }
}

/** A scooter with someone in a helmet, front towards +x. */
function scooter(): THREE.Mesh {
  const p = new Pile();
  p.round = true;
  for (const d of [-1, 1]) p.at([d * 22, 11, 0], [Math.PI / 2, 0, 0], 1, () => p.add(new THREE.CylinderGeometry(11, 11, 7, 10), '#6A5486', FLAT));
  p.ball([-4, 21, 0], [27, 10, 9], '#FF8A7A', 0, FLAT);
  p.rod([18, 18, 0], [25, 44, 0], 4, 3, '#FF8A7A', 5, FLAT);
  p.ball([-6, 44, 0], [11, 18, 10], '#8FB4F0', 0, FLAT);
  p.ball([-3, 68, 0], 12, '#FFE59C', 0, FLAT);
  p.ball([29, 36, 0], 7, '#FFFBE0', 0, { ink: 0, glow: 1 });
  p.disc([64, 2, 0], 40, 15, '#FFF0B8', 10, { ink: 0, glow: 1 });
  p.ball([-32, 26, 0], 4, '#FF5C6E', 0, { ink: 0, glow: 1 });
  return p.build(0);
}

/** `manned`: the houses of the arena stand in front, so wires and crane may come close to them. */
export function* createTown(signs: Signs, b: Boards, manned: boolean): Slow<{ root: THREE.Group; still: THREE.Object3D[]; update(t: number): void }> {
  const root = new THREE.Group();
  const far = new Pile();
  far.haze = HAZE;
  yield* rows(far);
  lookout(far);
  kites(far);
  yield;
  const near = new Pile();
  near.haze = HAZE;
  near.wash = (c, _x, y) => glowBelow(c, y, -330, STREET, 0.6);
  yield* street(near, signs, b);
  near.wash = null;
  yield* lanterns(near);
  crane(near, manned ? CRANE : { x: 330, y: 560, z: -520 });
  yield;
  wires(near, manned ? -124 : -470);
  yield;
  const haze = mist();
  const still: THREE.Object3D[] = [backdrop(), far.build(1.5, '#9F7DB4')];
  yield;
  still.push(near.build(1.9, '#7F5F9C'), signs.build());
  yield;
  root.add(...still, haze);

  const N = 12;
  const ride = scooter();
  const bikes = new THREE.InstancedMesh(ride.geometry, ride.material, N);
  bikes.frustumCulled = false;
  root.add(bikes);
  const m = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const SPAN = 5200;
  return {
    root,
    still,
    update(t) {
      haze.position.x = Math.sin(t * 0.05) * 140;
      for (let i = 0; i < N; i++) {
        const way = i % 2 ? 1 : -1;
        const x = ((((i * 0.618) % 1) * SPAN + t * (120 + (i % 5) * 22)) % SPAN) - SPAN / 2;
        m.makeScale(1.25, 1.25, 1.25).setPosition(x * way, STREET + 6 + Math.abs(Math.sin(t * 9 + i)) * 1.5, i % 2 ? -560 : -650);
        if (way < 0) m.multiply(turn.makeRotationY(Math.PI));
        bikes.setMatrixAt(i, m);
      }
      bikes.instanceMatrix.needsUpdate = true;
    },
  };
}
