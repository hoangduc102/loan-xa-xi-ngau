// Home-made ground in the old town: houses under round tiles that nod off at dusk, and the
// neighbours' laundry on bamboo for the soft ones.

import { C } from '../../contracts.ts';
import { ball, cord, face, puffy, relief, stack, type Clay, type P2, type Rim, type Row } from '../platforms-geo.ts';
import { BACK, FRONT, Paper, SLIM, hash, pieces, rim, type Plan } from './yard-kit.ts';

export function house(c: Clay, q: Plan): void {
  if (!q.h) laundry(c, q);
  else walls(c, q);
}

interface Look { wall: string; low: string; wood: string; roof: string; ridge: string; tile: string }
const LOOKS: readonly Look[] = [
  { wall: '#FFE3A0', low: '#F6CF82', wood: '#8DC4A2', roof: '#F3A78F', ridge: '#E08F78', tile: '#F9BCA5' },
  { wall: '#FFD9BE', low: '#F4C2A2', wood: '#E0998C', roof: '#9FD3CB', ridge: '#83BDB5', tile: '#B9E3DC' },
  { wall: '#FFEBB8', low: '#F4D696', wood: '#8FB4DC', roof: '#EBA79C', ridge: '#D68F86', tile: '#F6BFB4' },
  { wall: '#D3EBD2', low: '#B7D9B8', wood: '#C99AB4', roof: '#F0AE86', ridge: '#DB966F', tile: '#F9C6A4' },
];
const TRIM = '#FFF6E4';
const LIT = '#FFE79C';
const DARK = '#C3C6EE';
const Z = FRONT + 1; // cut-outs lie on the front wall

/** Round tiles in rows: the lid of every house. */
function tiles(c: Clay, hw: number, l: Look, p: Paper): void {
  const { xs, w } = pieces(hw, 19);
  const round = (r: Rim): number => (r.nz > 0.5 ? Math.abs(Math.sin((Math.PI * (r.x + hw)) / w)) ** 0.7 : 0.6);
  const ring = rim(hw, 9, w / 6, FRONT, BACK, 2);
  c.add('body', stack(ring, [
    { y: (r) => -9 - 8 * round(r), out: -2 }, { y: (r) => -8 - 8 * round(r), out: 6 }, { y: -8, out: (r) => 4 + 4 * round(r) }, { y: -1.6, out: (r) => 1.5 + 3 * round(r) }, { y: 0, out: -3 },
  ], (i) => (i < 1 ? l.ridge : i < 2 ? l.tile : i < 3 ? l.tile : l.roof), false, true));
  for (const x of xs.slice(1)) p.floor(x - w / 2 - 2.2, x - w / 2 + 2.2, BACK + 3, FRONT - 2, 0.3, l.ridge);
}

/** Window with its frame; `kind` 0 shutters, 1 round, 2 a wide one with a flower box. */
function pane(c: Clay, p: Paper, x: number, y: number, kind: number, l: Look, lit: boolean, box: boolean): void {
  const glass = lit ? LIT : DARK;
  if (kind === 1) {
    for (const [r, tone, k] of [[25.6, C.ink, 0], [23.4, TRIM, 1], [18.6, C.ink, 2], [17.4, glass, 3]] as const) p.oval(x, y, r, r, Z + k * 0.6, tone, 18);
    p.rect(x, y, 35, 3, Z + 2.4, TRIM);
    p.rect(x, y, 3, 35, Z + 2.4, TRIM);
    return;
  }
  const [w, h] = kind ? [62, 40] : [32, 46];
  const at = kind ? y + 4 : y - 2;
  const draw = (grow: number, z: number, tone: string) => (kind ? p.rect(x, at, w + grow * 2, h + grow * 2, z, tone) : p.arch(x, at - 2, w + grow * 2, h + grow * 2 - 6, z, tone));
  draw(6.4, Z, C.ink);
  draw(4.4, Z + 0.6, TRIM);
  draw(0, Z + 1.2, glass);
  p.rect(x, at + 4, w, 2.6, Z + 1.8, TRIM);
  for (const u of kind ? [-0.25, 0.25] : [0]) p.rect(x + u * w, at + (kind ? 0 : 3), 2.6, h + (kind ? 0 : 6), Z + 1.8, TRIM);
  if (kind) {
    if (!box) return;
    c.add('trim', stack(rim(33, 3, 70, 12, 0, 1), [{ y: -11, out: -2 }, { y: -10, out: 0 }, { y: 0, out: 0 }, { y: 0, out: -3 }], l.wood), null, [x, y - 20, FRONT]);
    const bush = (k: number, r: number, z: number, tone: string) => p.oval(x - 24 + k * 12, y - 16 + (k % 2) * 3, r, r * 0.9, FRONT + z, tone, 12);
    for (let k = 0; k < 5; k++) bush(k, 10.6, 9, '#6F5A78');
    for (let k = 0; k < 5; k++) {
      bush(k, 9, 9.6 + (k % 2) * 0.4, k % 2 ? '#A9D89A' : '#93C98C');
      p.oval(x - 25 + k * 12, y - 13 + (k % 2) * 4, 2.8, 2.8, FRONT + 10.6, ['#FFB3CB', '#FFF3C4', '#FFFFFF'][k % 3]!, 8);
    }
    return;
  }
  for (const d of [-1, 1]) {
    p.rect(x + d * 28.6, at, 17.4, h + 10, Z + 1.2, C.ink);
    p.rect(x + d * 28.6, at, 13.4, h + 6, Z + 1.8, l.wood);
    for (let k = 0; k < 4; k++) p.rect(x + d * 28.6, at - 15 + k * 10, 9, 2.4, Z + 2.4, TRIM);
  }
}

const FLOOR = 140;

function walls(c: Clay, q: Plan): void {
  const l = LOOKS[q.v]!;
  const hw = q.hw - SLIM;
  const p = new Paper();
  tiles(c, hw, l, p);
  // Bare wall, a band of plaster under the roof, on every floor and at the foot.
  const ring = rim(hw, 7, 80, FRONT, BACK, 2);
  const rows: Row[] = [{ y: -10, out: -1 }, { y: -22, out: -1 }, { y: -22.5, out: 2 }];
  const tones = [TRIM, TRIM, TRIM];
  for (let y = 27; y < q.h; y += FLOOR) {
    const low = Math.min(q.h, y + FLOOR);
    const foot = low - (low === q.h ? 8 : 6);
    rows.push({ y: -y, out: 2 }, { y: -y - 0.5, out: 0 }, { y: -y - (foot - y) * 0.72, out: 0 }, { y: -foot, out: 0 }, { y: -foot - 0.5, out: 2.4 });
    tones.push(l.wall, l.wall, l.low, TRIM, TRIM);
  }
  rows.push({ y: -q.h, out: 1.4 }, { y: -q.h, out: -12 });
  const body = stack(ring, rows, (i) => tones[Math.max(0, i)] ?? TRIM, false, true);
  c.add('body', body);

  if (q.h < 100) {
    for (const [i, x] of pieces(hw, 74, 8).xs.entries()) {
      const lit = hash(i, q.v) > 0.35;
      for (const [k, tone] of [[1.22, C.ink], [1.08, TRIM], [0.8, lit ? LIT : DARK]] as const) p.oval(x, -39, 17 * k + (k > 1 ? 1 : 0), 9 * k, Z + (1.3 - k) * 3, tone, 16);
      p.rect(x, -39, 2.4, 14, Z + 2, TRIM);
    }
    p.put(c);
    return;
  }
  const bays = pieces(hw, 112, 6).xs;
  const n = bays.length;
  for (let f = 0; f * FLOOR + 60 < q.h; f++) {
    const y = -78 - f * FLOOR;
    bays.forEach((x, i) => {
      // One house in two is asleep: its face takes the place of the middle window.
      if (f === 0 && q.v % 2 === 0 && n > 1 && (n % 2 ? i === (n - 1) / 2 : i === n / 2 || i === n / 2 - 1)) return;
      pane(c, p, x, y, (i + f + q.v) % 3, l, hash(i + f * 9, q.v) > 0.4, f < 2);
    });
    if (f === 0 && q.v % 2 === 0) face(c, relief(body), 0, y + 4, 27, 'zz', C.ink, '#FF9F9A');
  }
  p.put(c);
  // Lamps under the eaves between the windows.
  bays.slice(1).forEach((x, i) => {
    const at = (x + bays[i]!) / 2;
    if (i % 2 || n < 3) return;
    c.add('trim', ball(9, 6), ['#FFB59A', '#FFE08F', '#FFB3CB'][(i >> 1) % 3]!, [at, -44, FRONT + 9], [0, 0, 0], [9, 8.4, 8]);
    for (const dy of [9, -9]) c.add('flat', ball(6, 3), '#FFF0C4', [at, -44 + dy, FRONT + 9], [0, 0, 0], [4, 1.8, 4]);
    c.add('flat', cord([[at, -24, FRONT + 6], [at, -34, FRONT + 9]], 1, '#8A6A78', { n: 1, sides: 3 }));
  });
}

// ---- soft: laundry ----

const SHIRT: readonly P2[] = [[-8, 0], [-17, -6], [-13, -14], [-9.6, -12], [-9.6, -26], [9.6, -26], [9.6, -12], [13, -14], [17, -6], [8, 0], [0, -4]];
const SHORTS: readonly P2[] = [[-11, 0], [11, 0], [14, -20], [2.4, -20], [0, -10], [-2.4, -20], [-14, -20]];
const TOWEL: readonly P2[] = [[-13, 0], [13, 0], [13, -23], [-13, -23]];
const SOCK: readonly P2[] = [[-3.6, 0], [3.6, 0], [3.6, -13], [9, -15.6], [8.4, -21], [-3.6, -21]];
const WASH: readonly (readonly [readonly P2[], string, string])[] = [
  [SHIRT, '#F9A9AE', '#FFE9A8'], [SHORTS, '#FFFFFF', '#FFA9C6'], [SOCK, '#B9E0A0', '#FFFFFF'], [TOWEL, '#A9D3EE', '#FFFFFF'], [SHIRT, '#FFE2A0', '#F2A27C'], [SHORTS, '#C3B4EE', '#FFFFFF'], [SOCK, '#FFC3D4', '#FFFFFF'],
];

function laundry(c: Clay, q: Plan): void {
  const hw = q.hw - 1;
  const p = new Paper();
  // Slats on two bamboo poles.
  c.add('body', stack(rim(hw, 5, 90, 42, -64, 2), [{ y: -9, out: -2 }, { y: -8, out: 0 }, { y: -1.6, out: 0 }, { y: 0, out: -2 }], (i) => (i < 1 ? '#C9A566' : i < 2 ? '#EBD08F' : '#FBEBBE')));
  for (let k = 1; k < 7; k++) p.floor(-hw + 3, hw - 3, -64 + k * 15, -62 + k * 15, 0.3, '#DDC184');
  for (const x of pieces(hw, 120, 4).xs) p.floor(x - 2, x + 2, -60, 38, 0.5, '#E6CC92');
  for (const z of [34, -54]) c.add('trim', cord([[-hw + 3, -12.4, z], [hw - 3, -12.4, z]], 4.2, z > 0 ? '#D3DE94' : '#B9CC7C', { n: 1, sides: 7 }));
  for (const x of pieces(hw, 90, 6).xs) c.add('flat', cord([[x - 2, -12.4, 34], [x + 2, -12.4, 34]], 5.2, '#A9BE6C', { n: 1, sides: 7 }));
  // Everything the street wears.
  pieces(hw, 40, 5).xs.forEach((x, i) => {
    const [cut, tone, dot] = WASH[(i * 3 + q.v * 2) % WASH.length]!;
    if (hash(i, q.v + 5) < 0.18 && i) return;
    const k = 0.86;
    const at = [x, -12.6, 38] as const;
    for (const s of cut === SOCK ? [-8, 6] : [0]) {
      c.add('trim', puffy((shape) => cut.forEach(([a, b], j) => (j ? shape.lineTo(a, b) : shape.moveTo(a, b))), 4, 1.2, 2), tone, [at[0] + s, at[1], at[2]], [0, 0, 0], k);
      if (cut === SOCK) p.rect(at[0] + s, at[1] - 3, 4.6, 2.6, at[2] + 4, dot);
    }
    if (cut === TOWEL) for (const dy of [4, 12.6]) p.rect(at[0], at[1] - dy, 17, 2.6, at[2] + 4, dot);
    else if (cut !== SOCK) for (const [dx, dy] of cut === SHIRT ? [[0, -10]] as const : [[-5, -4], [5, -6], [0, -4]] as const) p.oval(at[0] + dx, at[1] + dy, cut === SHIRT ? 3.4 : 1.8, cut === SHIRT ? 3.4 : 1.8, at[2] + 4, dot, 8);
  });
  p.put(c);
}
