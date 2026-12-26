// What the fighters stand on in the old town: five houses that go down to the street, a water
// tank, a drying rack, a tea stall's awning and a pallet on a crane. Every top is flat.

import * as THREE from 'three';
import { MAPS } from '../../../game/maps.ts';
import type { State } from '../../../game/types.ts';
import { C } from '../../contracts.ts';
import { rng } from '../../stage/kit.ts';
import { Pile, letters, type Look, type Signs, type V3 } from './market-kit.ts';
import type { Slow } from '../slices.ts';

const GROUND = MAPS[4]!.ground!;
export const STREET = -900;
const F = 72; // z of the house fronts
const PEN = 3.3;
const FLAT: Look = { ink: 0 };
const THIN: Look = { ink: 0.6 };
const LIT = '#FFE59C';

/** The street lights up everything that is far down. */
const WARM = new THREE.Color('#FFA766');
export const glowBelow = (c: THREE.Color, y: number, from: number, to: number, most: number): void => {
  const u = Math.min(1, Math.max(0, (from - y) / (from - to)));
  c.lerp(WARM, u * most);
};

/** Thin board cut out of a 2D shape. */
export function cut(p: Pile, at: V3, draw: (s: THREE.Shape) => void, color: string, depth = 3, look?: Look): void {
  const s = new THREE.Shape();
  draw(s);
  p.at(at, [0, 0, 0], 1, () => p.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 5 }), color, look));
}

const poly = (s: THREE.Shape, pts: readonly (readonly [number, number])[]): void => {
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
};

// ---------------------------------------------------------------- the boards

export interface Boards { coffee: number; bread: number; karaoke: number; pho: number; inn: number; barber: number; tea: number; jump: number; cold: number; far: readonly number[] }

export function paintBoards(signs: Signs): Boards {
  const board = (w: number, h: number, back: string, edge: string, ink: string, text: string, size: number, more?: (g: CanvasRenderingContext2D) => void, x = w / 2) =>
    signs.cell(w, h, (g) => {
      g.fillStyle = back;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = edge;
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
      more?.(g);
      letters(g, text, x, h * 0.55, size, (w - Math.abs(x - w / 2) * 2) - 34, ink);
    });
  const owl = (g: CanvasRenderingContext2D) => {
    const e = (x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    e(44, 40, 19, '#FFDD6B');
    for (const d of [-1, 1]) { e(44 + d * 8, 36, 8.4, '#FFFFFF'); e(44 + d * 7, 36, 4, C.ink); }
    g.fillStyle = '#FF9A4D';
    g.beginPath();
    g.moveTo(40, 45);
    g.lineTo(48, 45);
    g.lineTo(44, 52);
    g.fill();
  };
  // In this order they fill the texture row by row.
  return {
    coffee: board(370, 76, '#5A3A78', '#FFB86B', '#FFE59C', 'CÀ PHÊ CÚ ĐÊM', 44, owl, 212),
    bread: board(320, 76, '#FFF3D2', '#F2607A', '#D9405C', 'BÁNH MÌ CHÚ TÍ', 46),
    cold: board(200, 56, '#EAF7FF', '#7CC4EA', '#3E8FC8', 'MÁT LẠNH', 36),
    karaoke: board(400, 76, '#6A2F78', '#7CF0E4', '#FF9DD0', 'KARAOKE KHÀN GIỌNG', 42),
    inn: board(330, 76, '#2F5E8E', '#FFE59C', '#C9F6F2', 'NHÀ NGHỈ NGỦ NGON', 40),
    jump: board(240, 76, '#FFDD6B', '#4A2A57', '#D9405C', 'CẤM NHẢY!', 46),
    barber: board(320, 76, '#FFFFFF', '#5BB8E8', '#3E6FC0', 'HỚT TÓC ĐẸP TRAI', 44),
    tea: board(370, 56, '#FFF6DC', '#4FB6AE', '#26867F', 'TRÀ ĐÁ SÂN THƯỢNG', 38),
    // Further away: the same idea in softer colours.
    far: ([['PHỞ', '#E59AAE', '#FFF3DC'], ['BIA HƠI', '#F6D9A0', '#B9748C'], ['NET 24H', '#8E8FCB', '#D6F3F0'], ['HOA TƯƠI', '#F4D3E4', '#B06C9C'], ['CHÈ', '#A5D3BE', '#FFF6E4']] as const)
      .map(([t, back, ink]) => board(150, 60, back, ink, ink, t, 34)),
    // An upright board, lying on its side in the texture.
    pho: signs.cell(330, 84, (g) => {
      g.translate(330, 0);
      g.rotate(Math.PI / 2);
      g.fillStyle = '#D9405C';
      g.fillRect(0, 0, 84, 330);
      g.strokeStyle = '#FFE59C';
      g.lineWidth = 6;
      g.strokeRect(7, 7, 70, 316);
      ['PHỞ', 'CÔ', 'MẬP'].forEach((w, i) => letters(g, w, 42, 66 + i * 76, 42, 62, '#FFF3C4'));
      g.fillStyle = '#FFF6E4';
      g.beginPath();
      g.arc(42, 272, 24, 0, Math.PI);
      g.fill();
      g.strokeStyle = '#FFF6E4';
      g.lineWidth = 4;
      for (const x of [32, 42, 52]) { g.beginPath(); g.moveTo(x, 264); g.quadraticCurveTo(x - 5, 256, x, 250); g.stroke(); }
    }),
  };
}

// ---------------------------------------------------------------- house fronts

type Window = 'shutter' | 'arch' | 'round' | 'wide' | 'door';

interface Front { wall: string; trim: string; wood: string; win: readonly Window[]; bays: number; rail: string }

function windowAt(p: Pile, x: number, y: number, kind: Window, f: Front, lit: boolean): void {
  const pane = lit ? LIT : '#A9B4E6';
  const look: Look = { ink: 0, glow: lit ? 0.95 : 0.15 };
  if (kind === 'round') {
    p.at([x, y, F], [Math.PI / 2, 0, 0], 1, () => p.add(new THREE.CylinderGeometry(35, 35, 5, 20), f.trim, THIN));
    p.at([x, y, F + 3], [Math.PI / 2, 0, 0], 1, () => p.add(new THREE.CylinderGeometry(28, 28, 2, 20), pane, look));
    p.box([x, y, F + 4.4], [56, 4, 1.6], f.trim, FLAT);
    p.box([x, y, F + 4.4], [4, 56, 1.6], f.trim, FLAT);
    return;
  }
  const w = kind === 'wide' ? 92 : 44;
  const h = kind === 'door' ? 98 : 74;
  const low = y - 37;
  p.box([x, low + h / 2, F + 1], [w + 12, h + 12, 5], f.trim, THIN);
  p.box([x, low + h / 2, F + 3.6], [w, h, 1.6], pane, look);
  if (kind === 'arch' || kind === 'door') {
    p.at([x, low + h + 5, F + 1], [Math.PI / 2, 0, 0], [1, 1, 0.8], () => p.add(new THREE.CylinderGeometry(w / 2 + 6, w / 2 + 6, 5, 14, 1, false, Math.PI / 2, Math.PI), f.trim, THIN));
    p.at([x, low + h + 5, F + 3.6], [Math.PI / 2, 0, 0], [1, 1, 0.8], () => p.add(new THREE.CylinderGeometry(w / 2 - 1, w / 2 - 1, 1.6, 14, 1, false, Math.PI / 2, Math.PI), pane, look));
  }
  for (const u of kind === 'wide' ? [-0.25, 0, 0.25] : [0]) p.box([x + u * w, low + h / 2, F + 5], [3, h, 1.4], f.trim, FLAT);
  p.box([x, low + h * 0.62, F + 5], [w, 3, 1.4], f.trim, FLAT);
  if (kind === 'wide') return;
  for (const d of [-1, 1]) p.at([x + d * (w / 2 + 14), low + h / 2, F + 6], [0, d * -0.3, 0], 1, () => {
    p.box([0, 0, 0], [24, h + 4, 4], f.wood, THIN);
    for (let i = 0; i < 5; i++) p.box([0, (i - 2) * (h / 5.4), 2.4], [17, 3, 1], '#FFFFFF', { ink: 0, glow: 0 });
  });
}

/** Balcony hugging the wall, with a rail and flower pots. */
function balcony(p: Pile, x: number, y: number, w: number, f: Front, seed: number): void {
  const rnd = rng(seed);
  p.box([x, y, F + 10], [w, 9, 24], f.trim, THIN);
  p.box([x, y + 36, F + 20], [w, 4, 4], f.rail, THIN);
  const n = Math.round(w / 15);
  for (let i = 0; i <= n; i++) p.box([x - w / 2 + (i / n) * w, y + 19, F + 20], [2.6, 32, 2.6], f.rail, FLAT);
  for (let q = -w / 2 + 18; q < w / 2 - 10; q += rnd(30, 52)) {
    p.cyl([x + q, y + 5, F + 12], 6, 8.5, 12, '#D98B62', 8, THIN);
    p.ball([x + q, y + 27, F + 12], [13, 12, 9], rnd(0, 1) > 0.5 ? '#7CC47F' : '#5FB08A', 0, THIN);
    for (let i = 0; i < 3; i++) p.ball([x + q + rnd(-9, 9), y + 27 + rnd(-5, 9), F + 20], 3.4, ['#FF8FB3', '#FFDD6B', '#FFFFFF'][seed % 3]!, 0, FLAT);
  }
}

/** Air conditioner. */
function cooler(p: Pile, x: number, y: number): void {
  p.box([x, y, F + 8], [42, 28, 16], '#EDEFF8', THIN);
  p.at([x + 7, y, F + 16.4], [Math.PI / 2, 0, 0], 1, () => p.add(new THREE.CylinderGeometry(10, 10, 1, 12), '#A9B1CF', FLAT));
  p.box([x - 13, y, F + 16.4], [7, 18, 1], '#C9CFE4', FLAT);
}

/** One narrow house `w` wide with its top at `top`. */
function house(p: Pile, cx: number, w: number, top: number, f: Front, seed: number): void {
  const h = top - STREET;
  p.box([cx, top - 6 - h / 2, 0], [w, h, F * 2], f.wall);
  const bays = Array.from({ length: f.bays }, (_, i) => cx + (i - (f.bays - 1) / 2) * (w / (f.bays + 0.25)));
  f.win.forEach((kind, i) => {
    const y = top - 92 - i * 168;
    bays.forEach((x, k) => windowAt(p, x, y, kind, f, (i * 2 + k + seed) % 3 !== 0));
    if (kind === 'door') balcony(p, cx, y - 44, w * 0.9, f, seed + i);
    else if (kind !== 'wide' && (seed + i) % 2) bays.forEach((x) => p.box([x, y - 46, F + 8], [66, 7, 14], f.trim, THIN));
    p.box([cx, y - 76, F + 1], [w + 2, 8, 6], f.trim, THIN); // floor line
  });
  // Down pipe, and stains of light on the side walls.
  p.rod([cx - w / 2 + 9, top - 18, F + 5], [cx - w / 2 + 9, STREET, F + 5], 3.6, 3.6, f.trim, 6, THIN);
  for (const d of [-1, 1]) for (let i = 0; i < 3; i++) p.box([cx + (d * w) / 2, top - 100 - i * 168, 6], [3, 58, 34], (i + seed) % 2 ? LIT : '#A9B4E6', { ink: 0.6, glow: (i + seed) % 2 ? 0.9 : 0.1 });
}

/** Flat roof slab from x0 to x1 with its top exactly at `y`. */
function slab(p: Pile, x0: number, x1: number, y: number, color: string, edge: string): void {
  const [cx, w] = [(x0 + x1) / 2, x1 - x0];
  p.box([cx, y - 5, 0], [w, 10, F * 2 + 8], color);
  p.box([cx, y - 17, 0], [w - 6, 14, F * 2 + 3], edge);
}

const line = (p: Pile, x: number, y: number, z: number, w: number, d: number, color: string): void => p.box([x, y + 0.25, z], [w, 0.4, d], color, FLAT);

// ---------------------------------------------------------------- roofs, one by one

function pot(p: Pile, at: V3, s: number, tree: string, dots: string, seed: number): void {
  const rnd = rng(seed);
  p.at(at, [0, 0, 0], s, () => {
    p.lathe([[8, 0], [13, 18], [15, 20], [15, 25], [0, 25]], '#D98B62', 12);
    p.rod([0, 24, 0], [0, 40, 0], 2.4, 2, '#A9745A', 5, THIN);
    p.ball([0, 54, 0], [19, 21, 17], tree, 1);
    for (let i = 0; i < 9; i++) p.ball([rnd(-15, 15), 52 + rnd(-13, 15), 13 + rnd(-2, 3)], 3.8, dots, 0, FLAT);
  });
}

function aerial(p: Pile, x: number, y: number, z: number, h: number): void {
  p.rod([x, y, z], [x, y + h, z], 2, 1.6, '#8A7BA6', 5, THIN);
  for (let i = 0; i < 5; i++) p.rod([x - 26 + i * 4, y + h - 6 - i * 9, z], [x + 26 - i * 4, y + h - 6 - i * 9, z], 1.3, 1.3, '#8A7BA6', 4, THIN);
}

/** Cat asleep like a loaf of bread. */
function loaf(p: Pile, at: V3, s: number, coat: string, patch: string): void {
  p.at(at, [0, 0, 0], s, () => {
    p.ball([0, 13, 0], [25, 14, 14], coat, 1);
    p.ball([8, 19, 3], [12, 8, 11], patch, 1, FLAT);
    p.ball([-19, 21, 4], [13.5, 12, 11.5], coat, 1);
    for (const d of [-1, 1]) {
      p.at([-19 + d * 7.5, 30, 3], [0, 0, d * -0.2], 1, () => p.add(new THREE.ConeGeometry(5, 9, 4), d > 0 ? patch : coat));
      p.tube([[-19 + d * 5.4 - 3, 21, 15], [-19 + d * 5.4, 19.4, 15.6], [-19 + d * 5.4 + 3, 21, 15]], 0.9, C.ink, 4, 4, FLAT);
    }
    p.ball([-19, 17.6, 15.4], [1.7, 1.2, 1], '#FF8FB3', 0, FLAT);
    p.tube([[22, 9, 6], [34, 7, 12], [24, 5, 20], [8, 5, 21]], 4.4, patch, 8, 6);
  });
}

function* houses(p: Pile, signs: Signs, b: Boards): Slow<void> {
  const [g0, g1, g2, g3, g4] = GROUND as [typeof GROUND[0], typeof GROUND[0], typeof GROUND[0], typeof GROUND[0], typeof GROUND[0]];

  // 0: two shops under one terrace of terracotta tiles.
  let y = -g0.y;
  house(p, g0.x0 + 86, 170, y, { wall: '#9ADCC6', trim: '#FFF6E4', wood: '#4FA08E', win: ['wide', 'door', 'arch', 'arch', 'arch'], bays: 1, rail: '#5A6FA8' }, 1);
  yield;
  house(p, g0.x1 - 85, 168, y, { wall: '#FFC396', trim: '#FFF6E4', wood: '#C96F5E', win: ['arch', 'shutter', 'door', 'arch', 'arch'], bays: 2, rail: '#8A5A78' }, 2);
  yield;
  slab(p, g0.x0, g0.x1, y, '#F2A07C', '#D9785F');
  yield;
  for (let x = g0.x0 + 34; x < g0.x1 - 4; x += 34) line(p, x, y, 0, 1.6, F * 2, '#D9826A');
  for (let z = -51; z < F; z += 25.6) line(p, (g0.x0 + g0.x1) / 2, y, z, 336, 1.6, '#D9826A');
  signs.hang(b.bread, [g0.x1 - 85, y - 184, F + 9], 150, 36);
  signs.hang(b.coffee, [g0.x0 + 86, y - 40, F + 8], 158, 32);
  p.box([g0.x0 + 86, y - 40, F + 4], [164, 38, 6], '#FFB86B');
  p.box([g0.x1 - 85, y - 184, F + 5], [156, 42, 6], '#F2607A');
  pot(p, [-556, y, -48], 1, '#6FBF76', '#FFA53F', 3);
  pot(p, [-600, y, -52], 0.8, '#8ACB7E', '#FF8FB3', 4);
  cooler(p, g0.x1 - 85, y - 316);
  yield;

  // 1: old yellow villa with green shutters under round roof tiles.
  y = -g1.y;
  house(p, (g1.x0 + g1.x1) / 2, 306, y, { wall: '#FFD67E', trim: '#FFF6E4', wood: '#5FA97C', win: ['shutter', 'door', 'arch', 'arch', 'arch'], bays: 3, rail: '#5A7F78' }, 4);
  yield;
  slab(p, g1.x0, g1.x1, y, '#EE8A70', '#C9604F');
  yield;
  for (let x = g1.x0 + 15.5; x < g1.x1; x += 15.5) line(p, x, y, -2, 2, F * 2, '#CF6B58');
  for (let x = g1.x0 + 7.75; x < g1.x1; x += 15.5) p.at([x, y - 8.4, F + 3], [Math.PI / 2, 0, 0], 1, () => p.add(new THREE.CylinderGeometry(7.6, 7.6, 7, 9), '#F6A183', THIN));
  signs.hang(b.pho, [g1.x0 + 26, y - 216, F + 32], 165, 42, [0, 0, Math.PI / 2]);
  p.box([g1.x0 + 26, y - 216, F + 27], [48, 171, 8], '#FFE59C');
  loaf(p, [-384, y, -44], 1, '#FFF3E0', '#FFB56B');
  aerial(p, -140, y, -56, 104);
  yield;

  // 2: karaoke bar and barber, decked with planks.
  y = -g2.y;
  house(p, g2.x0 + 78, 154, y, { wall: '#C6B0F0', trim: '#FFF6E4', wood: '#7D6BC0', win: ['wide', 'wide', 'arch', 'arch', 'arch'], bays: 1, rail: '#7D6BC0' }, 7);
  yield;
  house(p, g2.x1 - 78, 154, y, { wall: '#9FCFF0', trim: '#FFF6E4', wood: '#4F8FC0', win: ['door', 'shutter', 'arch', 'arch', 'arch'], bays: 1, rail: '#4F6FA8' }, 5);
  yield;
  slab(p, g2.x0, g2.x1, y, '#F6D9A4', '#C98F5E');
  yield;
  for (let z = -57; z < F; z += 16) line(p, (g2.x0 + g2.x1) / 2, y, z, 304, 1.6, '#DDB27A');
  signs.hang(b.karaoke, [g2.x0 + 78, y - 170, F + 9], 148, 34);
  p.box([g2.x0 + 78, y - 170, F + 5], [154, 40, 6], '#7CF0E4', { glow: 0.8 });
  signs.hang(b.barber, [g2.x1 - 78, y - 182, F + 9], 142, 34);
  p.box([g2.x1 - 78, y - 182, F + 5], [148, 40, 6], '#5BB8E8');
  // Somebody is singing in there.
  p.ball([g2.x0 + 66, y - 88, F + 5], [11, 12, 1.4], '#8A5A98', 1, FLAT);
  p.ball([g2.x0 + 66, y - 116, F + 5], [17, 20, 1.4], '#8A5A98', 1, FLAT);
  p.rod([g2.x0 + 80, y - 104, F + 6], [g2.x0 + 92, y - 86, F + 6], 2.6, 4, '#8A5A98', 5, FLAT);
  pot(p, [18, y, -50], 0.95, '#6FBF76', '#FFDD6B', 8);

  // 3: tall and narrow with portholes, tin on top.
  y = -g3.y;
  house(p, (g3.x0 + g3.x1) / 2, 216, y, { wall: '#FFB4C4', trim: '#FFF6E4', wood: '#C9608A', win: ['round', 'round', 'door', 'arch', 'arch'], bays: 2, rail: '#C9608A' }, 3);
  yield;
  slab(p, g3.x0, g3.x1, y, '#86D3CB', '#4FA59F');
  yield;
  for (let x = g3.x0 + 11; x < g3.x1; x += 22) line(p, x, y, 0, 6, F * 2 + 6, '#6DBEB6');
  signs.hang(b.inn, [(g3.x0 + g3.x1) / 2, y - 176, F + 9], 190, 44);
  p.box([(g3.x0 + g3.x1) / 2, y - 176, F + 5], [196, 50, 6], '#FFE59C', { glow: 0.6 });
  cooler(p, g3.x0 + 50, y - 330);
  yield;
  aerial(p, 588, y, -56, 86);
  yield;
  // Herbs growing in foam boxes.
  for (const x of [432, 484]) {
    p.box([x, y + 9, -54], [44, 18, 24], '#FFFFFF', THIN);
    for (let i = 0; i < 4; i++) p.ball([x - 15 + i * 10, y + 24, -52], [7, 10, 7], i % 2 ? '#8ACB7E' : '#6FBF76', 0, THIN);
  }

  // 4: a roof somebody has turned into a vegetable patch.
  y = -g4.y;
  house(p, (g4.x0 + g4.x1) / 2, 176, y, { wall: '#FFE0A8', trim: '#FFF6E4', wood: '#E08A6A', win: ['door', 'shutter', 'arch', 'arch', 'arch'], bays: 1, rail: '#B0728A' }, 6);
  yield;
  slab(p, g4.x0, g4.x1, y, '#A9DB8C', '#B98A62');
  yield;
  const rnd = rng(6);
  for (let i = 0; i < 16; i++) line(p, g4.x0 + 14 + rnd(0, 150), y, rnd(-60, 60), rnd(8, 20), 2.4, i % 2 ? '#8CC873' : '#C6EBA6');
  for (let i = 0; i < 4; i++) {
    p.ball([748 + i * 26, y + 8, -48], [12, 10, 11], i % 2 ? '#C9ECA0' : '#8ACB7E', 1);
    p.ball([748 + i * 26, y + 13, -42], [6, 6, 6], '#E3F6C2', 0, FLAT);
  }
  // Rooster, sure that it is morning.
  p.at([872, y, -44], [0, -0.3, 0], 1.05, () => {
    for (const d of [-1, 1]) p.rod([d * 4, 0, 0], [d * 4, 13, 0], 1.5, 1.5, '#FFB057', 4, THIN);
    p.ball([0, 24, 0], [17, 14, 11], '#FFF6E4', 1);
    p.ball([-13, 41, 0], [8, 11, 8], '#FFF6E4', 1);
    for (const [dx, dy, r] of [[-17, 52, 4], [-12, 54, 4.6], [-7, 52, 4]] as const) p.ball([dx, dy, 0], r, '#F2506B', 0, THIN);
    p.ball([-20, 33, 2], [3, 5, 3], '#F2506B', 0, FLAT);
    p.rod([-20, 42, 0], [-29, 40, 0], 3.4, 0.6, '#FFB057', 5, THIN);
    p.ball([-17, 44, 6.6], [1.6, 2, 1], C.ink, 0, FLAT);
    for (const [dx, dy, c] of [[24, 44, '#5CC7BE'], [30, 35, '#7E8FE0'], [29, 25, '#F2607A']] as const) p.tube([[10, 26, 0], [dx * 0.8, dy, 0], [dx * 1.1, dy - 8, 0]], 4.6, c, 6, 5);
  });
  yield;
  yield* fixtures(p, signs, b);
}

/** Tank, drying rack and tea stall: soft platforms that never move. */
function* fixtures(p: Pile, signs: Signs, b: Boards): Slow<void> {
  const mid = (i: number, dy = 0, z = 0): V3 => [(GROUND[i]!.x0 + GROUND[i]!.x1) / 2, dy - GROUND[i]!.y, z];

  p.at(mid(5), [0, 0, 0], 1, () => {
    for (const [x, z] of [[-48, -44], [48, -44], [-48, -14], [48, -14]] as const) p.rod([x, -155, z], [x, -44, z], 4, 4, '#8E9CC4', 6);
    for (const d of [-1, 1]) p.rod([d * -48, -146, -44], [d * 48, -60, -44], 2.4, 2.4, '#8E9CC4', 5, THIN);
    p.box([0, -52, -8], [128, 8, 104], '#8E9CC4');
    p.at([0, 0, -4], [0, 0, 0], [1, 1, 0.88], () => {
      p.lathe([[62, -48], [69, -44], [69, -10], [70, -4], [68, 0], [0, 0]], '#CFE3F6', 30);
      for (const y of [-40, -13]) p.cyl([0, y, 0], 70.4, 70.4, 5, '#A3C3E4', 30, THIN, true);
      p.disc([0, 0.3, 0], 50, 50, '#E4F1FC', 26);
      p.disc([0, 0.5, 0], 17, 17, '#A3C3E4', 18);
    });
    signs.hang(b.cold, mid(5, -26, 62), 74, 20);
    p.box([0, -26, 58], [80, 25, 5], '#7CC4EA', THIN);
    for (const d of [-1, 1]) {
      p.ball([d * 49, -23, 40], [3.4, 4.6, 2], C.ink, 0, FLAT);
      p.ball([d * 58, -31, 30], [4.4, 3, 3], '#FF9DBB', 0, FLAT);
    }
  });

  yield;
  p.at(mid(6), [0, 0, 0], 1, () => {
    const wood = '#DDBE7C';
    p.box([0, -3.5, -2], [140, 7, 124], '#F3DA9C');
    for (let i = 1; i < 9; i++) line(p, 0, 0, -64 + i * 13.8, 136, 2.6, '#CFA968');
    for (const x of [-52, 52]) line(p, x, 0.1, -2, 4, 120, '#E0BF7C');
    for (const x of [-52, 52]) {
      p.box([x, -10, -2], [7, 6, 118], '#C79F5C', THIN);
      p.rod([x - 16, -150, -50], [x + 7, -8, -36], 4, 3.6, wood, 6);
      p.rod([x + 16, -150, -50], [x - 7, -8, -36], 4, 3.6, wood, 6);
    }
    p.rod([-66, -13, 44], [66, -13, 44], 2, 2, '#C79F5C', 5, THIN);
    const sway: Look = { sway: (_x, y) => Math.min(0, y) * -0.05 };
    // Shirt, lucky shorts, two socks that do not match.
    cut(p, [-40, -13, 43], (s) => poly(s, [[-10, 0], [-26, -10], [-20, -22], [-14, -18], [-14, -50], [14, -50], [14, -18], [20, -22], [26, -10], [10, 0], [0, -6]]), '#F2506B', 3, sway);
    cut(p, [-40, -36, 46.6], (s) => { for (let i = 0; i < 10; i++) { const [a, r] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 4.2 : 10]; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }, '#FFDD6B', 0.5, { ink: 0, sway: 1.2 });
    cut(p, [12, -13, 43], (s) => poly(s, [[-19, 0], [19, 0], [23, -36], [4, -36], [0, -18], [-4, -36], [-23, -36]]), '#FFFFFF', 3, sway);
    for (const [x, y] of [[-12, -10], [2, -9], [14, -14], [-13, -26], [13, -28]] as const) {
      for (const d of [-1, 1]) p.ball([12 + x + d * 1.7, -13 + y, 46.6], [2.5, 2.7, 0.7], '#FF7DA8', 0, { ink: 0, sway: 0.6 });
      p.at([12 + x, -15.6 + y, 46.6], [0, 0, Math.PI / 4], [4.4, 4.4, 0.9], () => p.box([0, 0, 0], [1, 1, 1], '#FF7DA8', { ink: 0, sway: 0.6 }));
    }
    for (const [x, c, d] of [[46, '#8FD06A', '#FFF6E4'], [59, '#C9A6F0', '#FFDD6B']] as const) {
      cut(p, [x, -13, 43], (s) => poly(s, [[-4.6, 0], [4.6, 0], [4.6, -22], [13, -25], [12, -32], [-4.6, -32]]), c, 3, sway);
      p.box([x, -19, 46.4], [9, 4, 0.8], d, FLAT);
    }
  });

  yield;
  p.at(mid(7), [0, 0, 0], 1, () => {
    for (let i = 0; i < 8; i++) p.box([(i - 3.5) * 20, -5, -6], [20, 10, 128], i % 2 ? '#FFF6E4' : '#58BDB4');
    p.box([0, -17, 57], [160, 22, 4], '#58BDB4');
    signs.hang(b.tea, mid(7, -17, 59.6), 146, 20);
    for (const x of [-72, 72]) for (const z of [-56, -14]) p.rod([x, -158, z], [x, -8, z], 3.4, 3.4, '#F6E3B4', 6);
    // Counter, ice bucket, glasses of tea, stools that are far too small.
    p.box([0, -132, -44], [104, 52, 26], '#E98A5E');
    p.box([0, -104, -42], [116, 7, 34], '#FFDFA6');
    for (const [x, c] of [[-36, '#F2B04E'], [-20, '#F2B04E'], [-4, '#F2B04E']] as const) p.cyl([x, -100, -34], 4.6, 6, 15, c, 8, THIN);
    p.cyl([32, -100, -42], 13, 17, 20, '#5BB8E8', 12);
    for (const [x, z] of [[25, -36], [36, -34], [32, -44]] as const) p.box([x, -79, z], [10, 9, 10], '#EAF7FF', THIN, [0.3, 0.5, 0.2]);
    for (const x of [-60, 62]) { p.cyl([x, -158, -20], 12, 9, 16, '#F2506B', 8); p.cyl([x, -143, -20], 12, 12, 4, '#FF7D92', 10, THIN); }
    // Lanterns of silk.
    for (const [x, c] of [[-44, '#FF8A5C'], [0, '#FFD35C'], [44, '#FF7DA8']] as const) {
      p.rod([x, -10, -10], [x, -32, -10], 1, 1, '#8A6A78', 4, FLAT);
      p.ball([x, -45, -10], [13, 12, 13], c, 1, { glow: 0.9 });
      for (const q of [-33, -57]) p.cyl([x, q - 2, -10], 5, 5, 4, '#FFE9B5', 8, THIN);
    }
  });
}

/** Pallet on a crane; it goes up and down. */
function pallet(p: Pile, signs: Signs, b: Boards): void {
  p.box([0, -4, -1], [260, 8, 124], '#F8D796');
  for (let i = 1; i < 7; i++) line(p, 0, 0, -63 + i * 17.7, 256, 3, '#C98F52');
  for (const x of [-108, 0, 108]) for (let i = 0; i < 7; i++) p.disc([x, 0.5, -54 + i * 17.7], 2.6, 2.6, '#A9745A', 6);
  for (const x of [-108, 0, 108]) p.box([x, -14, 0], [22, 13, 116], '#C98F52', THIN);
  // Hazard stripes along the edge.
  p.box([0, -14, 57], [258, 15, 5], '#FFDD6B');
  for (let x = -117; x <= 117; x += 26) cut(p, [x, -14, 59.6], (s) => poly(s, [[-10, -7], [0, -7], [10, 7], [0, 7]]), '#5A3A6B', 0.4, FLAT);
  p.box([0, -42, 57], [104, 34, 5], '#5A3A6B');
  signs.hang(b.jump, [0, -42, 60], 98, 30);
  for (const x of [-34, 34]) p.rod([x, -26, 56], [x, -20, 56], 2, 2, '#8E9CC4', 4, THIN);
  for (const x of [-116, 116]) for (const z of [-46, 36]) p.rod([x, 0, z], [x * 0.03, 118, -34], 1.7, 1.7, '#8A7BA6', 4, THIN);
  p.rod([0, 138, -34], [0, 440, -34], 2.4, 2.4, '#8A7BA6', 5, THIN);
  p.box([0, 134, -34], [24, 26, 16], '#FFB84D');
  p.tube([[0, 122, -34], [9, 112, -34], [0, 102, -34], [-8, 110, -34]], 3.6, '#8E9CC4', 8, 6);
}

export const CRANE = { x: 190, y: 650, z: -34 } as const; // where the cable leaves the jib

export function* createHouses(signs: Signs, b: Boards): Slow<{ root: THREE.Group; still: THREE.Object3D[]; update(s: State): void }> {
  const root = new THREE.Group();
  const p = new Pile();
  p.wash = (c, _x, y) => glowBelow(c, y, -260, STREET, 0.72);
  yield* houses(p, signs, b);
  const block = p.build(PEN, C.ink, true, true);
  const boards = signs.build();
  yield;
  const q = new Pile();
  pallet(q, signs, b);
  const lift = new THREE.Group();
  lift.add(q.build(PEN, C.ink, true, true), signs.build());
  root.add(block, boards, lift);
  return {
    root,
    still: [block, boards],
    update(s) {
      const g = s.plats[8]!;
      lift.position.set((g.x0 + g.x1) / 2, -g.y, 0);
    },
  };
}
