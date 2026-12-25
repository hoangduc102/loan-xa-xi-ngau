// Home-made ground at the floating market: rafts of bamboo on sleepy barrels, trading boats with
// painted eyes, piers on posts, and striped awnings for the soft ones.

import * as THREE from 'three';
import { C } from '../../contracts.ts';
import { ball, cord, face, relief, skin, stack, type Clay, type Rim, type Row } from '../platforms-geo.ts';
import { BACK, FRONT, Paper, hash, pieces, rim, type Plan } from './yard-kit.ts';

export function floating(c: Clay, q: Plan): void {
  if (!q.h) awning(c, q);
  else if (q.h < 100) raft(c, q);
  else if (q.h < 300) boat(c, q);
  else pier(c, q);
}

// ---- raft: bamboo laid across barrels ----

const BARRELS: readonly (readonly [string, string])[] = [['#A9D3EC', '#86B9DA'], ['#F9C79C', '#E8A878'], ['#BFE0B4', '#97C58B'], ['#F5B7C2', '#E2919F']];

function barrel(c: Clay, x: number, half: number, tone: readonly [string, string], asleep: boolean): void {
  const [R, y, z] = [16.4, -43, FRONT - 19];
  const shape = [[-1, 0.8], [-0.97, 0.95], [-0.42, 1], [-0.4, 1.09], [-0.32, 1.09], [-0.3, 1], [0.3, 1], [0.32, 1.09], [0.4, 1.09], [0.42, 1], [0.97, 0.95], [1, 0.8]] as const;
  const body = skin(shape.length, 10, (i, j, v) => {
    const a = (j / 10) * Math.PI * 2;
    const [u, k] = shape[i]!;
    v.set(x + u * half, y + Math.sin(a) * R * k, z + Math.cos(a) * R * k);
  }, (i) => (i < 0 || i > 10 || i === 3 || i === 7 ? tone[1] : tone[0]));
  c.add('trim', body);
  if (asleep) face(c, relief(body), x, y + 1, 8, 'zz', C.ink, '#FF9DB4');
}

function raft(c: Clay, q: Plan): void {
  const { xs, w } = pieces(q.hw, q.hw > 450 ? 34 : 29);
  const R = w / 2 - 0.4;
  const p = new Paper();
  for (const x of xs) {
    const light = hash(x, q.v) > 0.5;
    c.add('trim', cord([[x, -R, BACK + 6], [x, -R, FRONT - 6]], R, (i) => (i < 0 || i > 1 ? '#FFF6D8' : light ? '#F6EAB8' : '#EDDDA4'), { n: 1, sides: 9 }));
    p.oval(x, -R, R * 0.5, R * 0.5, FRONT - 6 + R * 0.76, '#DCC68A', 10);
    p.oval(x, -R, R * 0.36, R * 0.36, FRONT - 5.4 + R * 0.76, '#FBF0CB', 10);
  }
  // Rope over the poles, one round in front, one at the back.
  for (const z of [28, -62]) for (const [dz, tone] of [[0, '#B98A5E'], [2.4, '#DDB382']] as const) p.floor(-q.hw + 6, q.hw - 6, z + dz, z + dz + 2.4, 0.5, tone);
  p.put(c);
  c.add('trim', cord([[-q.hw + 5, -R * 2 - 3, FRONT - 12], [q.hw - 5, -R * 2 - 3, FRONT - 12]], 5, '#D5C07C', { n: 1, sides: 7 }));
  const tone = BARRELS[q.v]!;
  const under = pieces(q.hw, 96, 4);
  under.xs.forEach((x, i) => barrel(c, x, under.w / 2 - 6, i % 2 ? BARRELS[(q.v + 1) % 4]! : tone, i % 3 === (under.xs.length > 2 ? 1 : 0)));
}

// ---- boat ----

interface Paint { planks: readonly [string, string]; bow: string; rail: string; deck: string; seam: string }
const PAINTS: readonly Paint[] = [
  { planks: ['#E8B78C', '#DDA87C'], bow: '#F59AA2', rail: '#F9D7A6', deck: '#FAE4BB', seam: '#E6C590' },
  { planks: ['#8ED0C8', '#7DC1BB'], bow: '#FFB08E', rail: '#FFE0A0', deck: '#FBE8C2', seam: '#E6C998' },
  { planks: ['#FFE3AC', '#F8D494'], bow: '#B9C2F4', rail: '#FFF3D2', deck: '#FAE4BB', seam: '#E6C590' },
  { planks: ['#F0B0BC', '#E59DAC'], bow: '#8FCBE0', rail: '#FFE3D0', deck: '#FBE8C2', seam: '#E6C998' },
];
const SEAM = '#7A5268';

function boat(c: Clay, q: Plan): void {
  const paint = PAINTS[q.v]!;
  const hw = q.hw - 5;
  const way = q.v % 2 ? -1 : 1; // the end with the eye
  const lean = (y: number): number => -13 * Math.max(0, (-y - 20) / 120) ** 1.6;
  const rows: Row[] = [{ y: -140, out: lean(-140) }, { y: -121, out: lean(-121) }];
  const tones: string[] = ['#A27C96', C.cream];
  for (let i = 0; i < 4; i++) {
    const y = -118 + i * 25.4;
    rows.push({ y, out: lean(y) }, { y: y + 23.8, out: lean(y + 23.8) });
    tones.push(paint.planks[i % 2]!, SEAM);
  }
  tones[1] = C.cream;
  rows.push({ y: -15, out: 0 }, { y: -14, out: 5 }, { y: -4, out: 5 }, { y: -0.8, out: 2 }, { y: 0, out: -3 });
  tones.push(paint.rail, paint.rail, paint.rail, paint.deck, paint.deck);
  const ring = rim(hw, 40, 26, FRONT, BACK, 5);
  const mid = (j: number): number => (ring[j]!.x + ring[(j + 1) % ring.length]!.x) / 2;
  const body = stack(ring, rows, (i, j) => (i >= 2 && i < 10 && i % 2 === 0 && mid(j) * way > hw - 74 ? paint.bow : tones[Math.max(0, i)] ?? paint.deck));
  c.add('body', body);
  const on = relief(body);
  const p = new Paper();
  for (let z = -72; z < 40; z += 18) p.floor(-hw + 16, hw - 16, z, z + 1.7, 0.3, paint.seam);
  for (const [k, x] of pieces(hw, 48, 20).xs.entries()) p.floor(x, x + 1.7, -72 + (k % 6) * 18, -54 + (k % 6) * 18, 0.3, paint.seam);
  p.put(c);

  // Eye, blush and grin at the bow.
  const [x, y] = [way * (hw - 40), -52];
  const z = (on(x, y) ?? FRONT) - 1;
  c.at([x, y, z], [0, way * 0.3, 0], 1, () => {
    c.add('trim', ball(14, 8), '#FFFFFF', [0, 0, 0], [0, 0, 0], [19, 19, 6]);
    c.add('flat', ball(12, 6), C.ink, [-way * 5, -2, 4.4], [0, 0, 0], [10, 10.6, 3]);
    c.add('flat', ball(7, 4), '#FFFFFF', [-way * 5 - 3, 2.4, 6.8], [0, 0, 0], [3.4, 3.4, 1.4]);
    c.add('flat', cord([[-21, 11, 1.6], [0, 23.4, 3.6], [21, 11, 1.6]], 2.3, C.ink, { n: 6, sides: 4 }));
  });
  const lip = (u: number): number => way * (hw - 112 + u * 26);
  c.add('flat', cord([0, 0.25, 0.5, 0.75, 1].map((u) => [lip(u), -88 - Math.sin(u * Math.PI) * 8, (on(lip(u), -90) ?? FRONT) + 1] as const), 2, C.ink, { n: 8, sides: 4 }));
  c.add('flat', ball(10, 4), '#FFB3B8', [way * (hw - 72), -80, (on(way * (hw - 72), -80) ?? FRONT) + 0.6], [0, way * 0.1, 0], [10, 6, 1.6]);

  // Old tyres so that nothing gets scratched.
  for (const at of pieces(hw, 190, 20).xs) {
    if (at * way > hw - 150) continue;
    const face = (on(at, -58) ?? FRONT) + 4;
    c.add('trim', new THREE.TorusGeometry(15, 6, 6, 14), '#9A8AAC', [at, -60, face]);
    c.add('trim', cord([[at, -14, face], [at, -44, face]], 1.6, '#F6E3B4', { n: 1, sides: 4 }));
  }
}

// ---- pier: a wall of posts, all the way down into the river ----

function pier(c: Clay, q: Plan): void {
  const p = new Paper();
  const { xs, w } = pieces(q.hw - 2, 40);
  const R = w / 2 - 0.6;
  c.add('flat', stack(rim(q.hw - 10, 8, 400, FRONT - 24), [{ y: -q.h }, { y: -10 }], '#9C7659', false, false));
  for (const x of xs) {
    const tone = hash(x, q.v) > 0.5 ? ['#DDAF82', '#CE9D70'] : ['#D3A376', '#C49266'];
    const cut = 90 + 130 * hash(x, q.v + 3);
    const ys = [-8, -cut, -cut - 5, -cut - 240, -cut - 245, -q.h];
    const post = skin(ys.length, 9, (i, j, v) => {
      const a = (j / 9) * Math.PI * 2;
      const r = R * (i === 2 || i === 4 ? 1.02 : 1);
      v.set(x + Math.sin(a) * r, ys[i]!, FRONT - R + 4 + Math.cos(a) * r);
    }, (i) => (i === 1 || i === 3 ? '#A9805C' : tone[i > 2 ? 1 : 0]!), false, false);
    c.add('trim', post);
  }
  // Rope wound around all of them.
  for (const [y, k] of [[-52, 0], [-58, 1], [-64, 2]] as const) {
    c.add('trim', stack(rim(q.hw + 1, 14, w / 4, FRONT + 5), [-3, 0, 3].map((dy) => ({ y: y + dy, out: (r: Rim) => (dy ? -3 : 1.4) - 2.4 * Math.abs(Math.cos((Math.PI * (r.x + q.hw)) / w)) })), k % 2 ? '#F3DCAE' : '#E8CB95', false, false));
  }
  // Planks to walk on.
  c.add('body', stack(rim(q.hw - 4, 6, 60, FRONT + 4), [{ y: -18, out: -3 }, { y: -17, out: 0 }, { y: -2, out: 0 }, { y: 0, out: -2.4 }], (i) => (i < 1 ? '#C99A66' : i < 2 ? '#EFC992' : '#FAE4BB')));
  for (const x of pieces(q.hw - 6, 26).xs.slice(1)) {
    p.floor(x - 14, x - 12.4, BACK + 4, FRONT, 0.3, '#E2C08C');
    p.rect(x - 13, -9, 1.6, 15, FRONT + 4.6, '#C99A66');
  }
  p.put(c);
  for (const x of pieces(q.hw, 230, 40).xs) {
    c.add('trim', new THREE.TorusGeometry(17, 6.6, 6, 14), '#9A8AAC', [x, -96, FRONT + 9]);
    c.add('trim', cord([[x, -18, FRONT + 7], [x, -78, FRONT + 9]], 1.8, '#F6E3B4', { n: 1, sides: 4 }));
  }
}

// ---- soft: an awning ----

const CLOTH: readonly (readonly [string, string])[] = [['#F9A9B6', '#F08C9D'], ['#8FD3CA', '#72BDB4'], ['#FFD48A', '#F0BC66'], ['#C3B4EE', '#A897DC']];

function awning(c: Clay, q: Plan): void {
  const [tone, dark] = CLOTH[q.v]!;
  const white = '#FFF8EA';
  let { xs, w } = pieces(q.hw - 1, 25);
  if (xs.length % 2 === 0) ({ xs, w } = pieces(q.hw - 1, ((q.hw - 1) * 2) / (xs.length + 1))); // the same colour at both ends
  const hw = q.hw - 1;
  const [back, front] = [-60, 44];
  const p = new Paper();
  xs.forEach((x, i) => p.floor(x - w / 2, x + w / 2, back + 3, front - 1, 0, i % 2 ? white : tone));
  p.floor(-hw + 4, hw - 4, front - 8, front - 5.6, 0.4, dark);
  p.put(c);
  const strip = (x: number): number => Math.min(xs.length - 1, Math.max(0, Math.floor((x + hw) / w)));
  const ring = rim(hw, 5, w / 6, front, back, 1);
  const hem = (r: Rim): number => -12 - 11 * Math.sqrt(Math.max(0, 1 - (r.nz > 0.5 ? ((((r.x + hw) / w) % 1) * 2 - 1) ** 2 : 0.4)));
  c.add('body', stack(ring, [{ y: hem, out: -1.4 }, { y: hem, out: 1 }, { y: -9, out: 1.4 }, { y: -1.4, out: 0.6 }, { y: 0, out: -1.6 }], (i, j) => {
    const a = strip((ring[j]!.x + ring[(j + 1) % ring.length]!.x) / 2) % 2;
    return i < 2 && a === 0 ? dark : a ? white : tone;
  }, false, false));
  c.add('flat', stack(rim(hw - 2, 5, 400, front - 1, back + 1, 1), [{ y: -10 }, { y: -9.6 }], dark, true, false)); // seen from below
  // The bamboo it is sewn to.
  for (const z of [front - 6, back + 8]) c.add('trim', cord([[-hw + 4, -13, z], [hw - 4, -13, z]], 4, '#E3CE8B', { n: 1, sides: 6 }));
}

