// The seven small platforms in 3D. Each one is centred on x = 0 with its walking surface at
// y = 0, and is the solid version of the drawing of the same name in stage/sweets.ts.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C } from '../contracts.ts';
import { mix, rng } from '../stage/kit.ts';
import {
  Clay, ball, bow, boxRim, cord, curveRim, face, leafy, puffy, quad, relief, sauce, skin, spot, stack, trace,
  type P2, type Relief, type Rim, type Row, type V3,
} from './platforms-geo.ts';

const xs = (half: number, step: number): number[] => Array.from({ length: Math.floor((half * 2) / step) + 1 }, (_, i) => -half + i * step);

/** Low edge of a sauce: a wavy line plus drips [x, length, half width]. */
const pour = (level: number, drips: readonly V3[]) => (p: Rim): number => {
  let y = level + Math.sin(p.x * 0.11 + p.z * 0.09) * 1.6;
  if (p.nz > 0.3) {
    for (const [x, len, w] of drips) {
      const d = Math.min(1, Math.abs(p.x - x) / w);
      y += len * (1 - d * d * (3 - 2 * d));
    }
  }
  return y;
};

// ---- 1, 2: whipped-cream clouds, 210 wide ----

function cream(c: Clay, lobes: readonly (readonly [number, number, number, number])[], top: number): Relief {
  const shade = (y: number) => (y > -20 ? '#FFFFFF' : mix('#FFFFFF', '#BFD3F4', Math.min(1, (-20 - y) / 34)));
  const geos: THREE.BufferGeometry[] = [];
  const base = stack(boxRim(99, -57, 36, 34, xs(60, 30), 4, 4), [
    { y: -30, out: -20 }, { y: -26, out: -6 }, { y: -16, out: 1 }, { y: -7, out: 1 }, { y: top - 1.6, out: -2 }, { y: top, out: -9 },
  ], '#FFFFFF');
  geos.push(base);
  for (const [x, y, z, r] of lobes) {
    // Squeezed flat on top, so nothing rises over the walking surface.
    geos.push(skin(7, 10, (i, j, v) => {
      const a = (i / 6) * Math.PI;
      const b = (j / 10) * Math.PI * 2;
      const s = Math.max(0.02, Math.sin(a));
      v.set(x + Math.cos(b) * s * r * 1.06, Math.min(top - 1.5, y - Math.cos(a) * r), z + Math.sin(b) * s * r);
    }, (_i, _j, vi) => shade(y - Math.cos((Math.max(0, vi) / 6) * Math.PI) * r)));
  }
  const on = relief(...geos);
  for (const g of geos) c.add('body', g);
  return on;
}

/** Piping swirls on the lobes. */
function swirls(c: Clay, on: Relief, list: readonly V3[]): void {
  for (const [x, y, r] of list) {
    const pts = Array.from({ length: 10 }, (_, i): P2 => {
      const u = i / 9;
      const a = 3.5 + u * 6.6;
      const q = r * (1 - u * 0.72);
      return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.9];
    });
    c.add('flat', trace(on, pts, 1.7, '#A9C0E8', 0.3, 4));
  }
}

function leaf(c: Clay, at: V3, turn: number, len: number, w: number, color: string): void {
  c.at(at, [0, 0, turn], 1, () => {
    c.add('trim', cord([[0, 0, 0], [len * 0.5, w * 0.18, 3], [len, 0, 0]], leafy(w), color, { flat: 0.34, sides: 6, n: 6 }));
    c.add('flat', cord([[3, 0, w * 0.2], [len * 0.5, w * 0.18, w * 0.34 + 3], [len * 0.82, 0.6, w * 0.24 + 1]], 0.8, '#3F9553', { sides: 4 }));
  });
}

export function cloudLeft(c: Clay): void {
  const on = cream(c, [
    [-85, -23, 8, 20], [-55, -31, 14, 23], [0, -29, 17, 29], [54, -31, 15, 23], [85, -22, 9, 20], [-29, -41, 6, 18], [30, -42, 6, 18],
    [-92, -20, -26, 18], [92, -20, -26, 18],
  ], 0);
  swirls(c, on, [[-86, -26, 9], [-52, -40, 9], [52, -40, 9], [86, -25, 9]]);
  face(c, on, 0, -28, 20, 'zz', C.ink);
  const r = rng(5);
  const tones = [C.pink, C.mung, C.pandan, C.blue, C.lilac, C.orange];
  for (let i = 0; i < 22; i++) {
    const a = r(0, 3.1);
    const at: V3 = [-88 + i * 8.3 + r(-3, 3), 1.8, i % 2 ? r(18, 34) : r(-48, 12)];
    c.add(i % 2 ? 'trim' : 'flat', cord([[-3.6, 0, 0], [3.6, 0, 0]], 2.5, tones[i % 6]!, { n: 1 }), null, at, [0, a, 0]);
  }
  // Pandan sprig tucked in at the side.
  leaf(c, [-92, -34, 16], Math.PI * 1.02, 34, 8, '#6CBF66');
  leaf(c, [-92, -36, 18], Math.PI * 1.26, 30, 8, '#8FD06A');
}

export function cloudRight(c: Clay): void {
  const on = cream(c, [
    [-86, -21, 9, 19], [-62, -33, 13, 22], [-2, -31, 17, 29], [54, -29, 14, 25], [86, -21, 8, 19], [-32, -42, 7, 17], [28, -43, 7, 17],
    [-92, -20, -26, 18], [92, -20, -26, 18],
  ], -2.5);
  swirls(c, on, [[-88, -27, 8], [-63, -42, 8], [55, -39, 9]]);
  // Strawberry sauce running over the lip.
  const step = xs(62, 6.2);
  c.add('body', sauce(
    boxRim(98, -55, 38, 32, step, 5, 5),
    pour(9, [[-74, 9, 10], [-43, 17, 9], [-20, 4, 9], [33, 6, 9], [66, 19, 10]]), 5,
    (i, _j, vi) => (i >= 5 ? '#FF8FAF' : vi >= 5 ? '#FFA9C1' : '#FF7DA0'),
  ));
  for (const [x, z, w] of [[-52, 28, 26], [-18, 28, 6], [46, 28, 20]] as const) c.add('flat', ball(12, 2), '#FFD9E4', [x, 0.2, z], [0, 0, 0], [w, 0.3, 3]);
  face(c, on, -2, -33, 19, 'hi', C.ink);
  // A strawberry leaning on the cream.
  c.at([98, -34, 26], [0.1, 0, -0.42], 1.12, () => {
    c.add('body', cord([[0, 14, 0], [0, 2, 0], [0, -17, 0]], (u) => 15.5 * Math.min(1, u * 4 + 0.25) ** 0.6 * (1 - u ** 2.4) ** 0.62, C.red, { n: 8, sides: 12 }));
    for (const [x, y, z] of [[-6, 6, 13.2], [5, 7, 13.4], [0, -1, 13.6], [-7, -5, 9.6], [7, -5, 9.6], [0, -10, 8.6], [11, 2, 9]] as const) {
      c.add('flat', ball(5, 4), '#FFE9A8', [x, y, z - 0.8], [0, 0, 0], [1.2, 1.9, 1]);
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      c.add('trim', cord([[0, 14, 0], [Math.cos(a) * 8, 14, Math.sin(a) * 8], [Math.cos(a) * 15, 9.5, Math.sin(a) * 15]], leafy(4.4), '#7CCB74', { flat: 0.4, face: [0, 1, 0], n: 4 }));
    }
    c.add('trim', cord([[0, 14, 0], [1, 21, 0]], 1.8, '#4FA65B', { n: 1 }));
  });
}

// ---- 3: "bánh quế" wafer rolls tied with a pandan leaf, 230 wide ----

/** A roll along x from 0 to `len`, its section a soft square so that it can be walked on. */
function roll(c: Clay, len: number, ry: number, rz: number, base: string, dark: string, fill: string, ends: readonly number[], cols = 16, bin: 'body' | 'trim' = 'body', square = 2.9, twist = 13): void {
  const PITCH = 30;
  const cuts = [0, 0.24, 0.33]; // dark stripe, pale line, dough
  const tones = [dark, '#FFF1C6', base];
  const list: number[] = [];
  for (let x = -PITCH * 2; x < len + PITCH * 2; x += PITCH) for (const q of cuts) list.push(x + q * PITCH);
  const round = (a: number): P2 => {
    const e = 2 / square;
    return [Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * ry, Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * rz];
  };
  c.add(bin, skin(list.length, cols, (i, j, v) => {
    const a = (j / cols) * Math.PI * 2;
    const [y, z] = round(a);
    v.set(Math.min(len, Math.max(0, list[i]! - Math.sin(a) * twist)), y, z); // the stripes wind around
  }, (i) => tones[((i % 3) + 3) % 3]!));
  for (const end of ends) {
    c.at([end * len, 0, 0], [0, end ? 0 : Math.PI, 0], 1, () => {
      const ring = Array.from({ length: 12 }, (_, k): V3 => {
        const [y, z] = round((k / 12) * Math.PI * 2);
        return [0, y * 0.86, z * 0.86];
      });
      c.add('trim', cord(ring, Math.min(ry, rz) * 0.2, '#FFDD9B', { loop: true, n: 14, face: [1, 0, 0] }));
      c.add('flat', ball(10, 4), fill, [0, 0, 0], [0, 0, 0], [3, ry * 0.8, rz * 0.8]);
      const curl = Array.from({ length: 13 }, (_, k): V3 => {
        const a = k * 0.68;
        const q = 0.66 * (1 - k / 14);
        return [3.1 * (1 - q * 0.6), Math.sin(a) * ry * q, Math.cos(a) * rz * q];
      });
      c.add('flat', cord(curl, 1.5, dark, { face: [1, 0, 0], sides: 4, n: 13 }));
    });
  }
}

export function wafers(c: Clay): void {
  for (const [z, x0, x1, base] of [[-43, -111, 112, '#EDB565'], [-7.5, -115, 111, '#F2C57A'], [28, -113, 115, '#F7C873']] as const) {
    c.at([x0, -12.5, z], [0, 0, 0], 1, () => roll(c, x1 - x0, 12.5, 17.5, base, '#C98542', '#FFF6E4', z > 0 ? [0, 1] : [1], z > 0 ? 16 : 12, z > 0 ? 'body' : 'trim', 4.5));
  }
  // Two short rolls across, showing their fillings.
  for (const [x, r, base, fill] of [[17, 11.5, '#F2C57A', '#FF9DBB'], [76, 11, '#EDB565', '#A9DD86']] as const) {
    c.at([x, -25 - r * 0.86, -6], [0, -Math.PI / 2, 0], 1, () => roll(c, 56, r, r * 1.12, base, '#C27E3E', fill, [1], 14, 'body', 2.6, 0));
  }
  // Pandan leaf tie.
  for (const [x, w, color] of [[-62, 8, '#6CBF66'], [-46, 9, '#8FD06A']] as const) {
    const path: V3[] = [[x, -14, -64], [x, 0.6, -58], [x, 0.8, -8], [x, 0.8, 38], [x, -4, 47], [x, -14, 48.5], [x, -24, 45], [x, -27, 30], [x, -27, -50]];
    c.add('trim', cord(path, () => w, color, { flat: 1.8 / w, sides: 6, n: 18, side: [1, 0, 0] }));
  }
  bow(c, [-53, -17, 51], [0, 0, 0.04], 1.02, '#8FD06A', '#4FA65B', 38);
}

// ---- 4: three-flavour ice bar on two sticks, 230 wide ----

export function iceBar(c: Clay): void {
  const ring = boxRim(114, -56, 40, 26, [...xs(84, 14), -41, -36, 35, 40].sort((a, b) => a - b), 14);
  const lean = (x: number, y: number) => x + (y + 20) * 0.42 * Math.max(0, 1 - (x / 100) ** 2); // slanted joints between the flavours
  const rows: Row[] = [
    { y: -39, out: -13 }, { y: -38, out: -6 }, { y: -34, out: -1 }, { y: -28, out: 0.6 }, { y: -18, out: 0.6 }, { y: -8, out: 0 }, { y: -3, out: -2 },
  ];
  const cz = ring.reduce((s, p) => s + p.z, 0) / ring.length;
  const body = skin(rows.length, ring.length, (i, j, v) => {
    const p = ring[j]!;
    const o = rows[i]!.out as number;
    const y = rows[i]!.y as number;
    v.set(lean(p.x + p.nx * o, y), y, cz + (p.z - cz) + p.nz * o);
  }, (_i, j) => {
    const x = (ring[j]!.x + ring[(j + 1) % ring.length]!.x) / 2;
    return x < -41 ? '#B8E59A' : x < -36 ? '#FFFFFF' : x < 35 ? '#FFF0D2' : x < 40 ? '#FFFFFF' : '#C9A6F0';
  });
  const on = relief(body);
  c.add('body', body);
  // Moulded grooves, strawberry bits, frost.
  for (const [x0, x1, dark] of [[-100, -56, '#7FC45B'], [-30, 24, '#EFC384'], [54, 100, '#A07AD4']] as const) {
    c.add('flat', trace(on, [[x0, -23], [(x0 + x1) / 2, -23], [x1 - 3, -23]], 1.7, dark, -0.3));
    c.add('flat', trace(on, [[x0 + 3, -31], [(x0 + x1) / 2, -31], [x1 - 7, -31]], 1.7, dark, -0.3));
  }
  for (const [x, y, a] of [[-17, -28, 0.4], [3, -20, -0.5], [17, -32, 0.2], [-24, -18, 0.9], [27, -25, -0.3]] as const) {
    c.add('flat', ball(8, 5), '#E9657F', [x, y, on(x, y) ?? 40], [0, 0, a], [5.2, 3.8, 1.8]);
    c.add('flat', ball(6, 4), '#FFC1CC', [x - 1.2, y + 1.2, (on(x, y) ?? 40) + 1.4], [0, 0, a], [1.8, 1.1, 0.7]);
  }
  for (const [x, h] of [[-106, 7], [104, 5]] as const) c.add('flat', spot(on, x, -24, 2, h, 0, 0.6), '#FFFFFF');
  // Chocolate dip with peanuts.
  c.add('body', sauce(
    boxRim(114, -56, 40, 26, xs(86, 5), 6, 4),
    pour(11, [[-78, 9, 9], [-36, 4, 10], [2, 7, 9], [44, 3, 9], [74, 13, 9]]), 4.5,
    (i, _j, vi) => (i >= 5 ? '#A5654F' : vi >= 4 ? '#BE7F64' : '#8E5243'),
  ));
  for (const [x, z, w] of [[-60, 30, 28], [-22, 30, 6], [66, 30, 22]] as const) c.add('flat', ball(12, 2), '#D9A488', [x, 0.2, z], [0, 0, 0], [w, 0.3, 2.6]);
  const r = rng(9);
  for (let i = 0; i < 20; i++) c.add(i % 2 ? 'soft' : 'flat', ball(6, 3), i % 3 ? '#FFE0A0' : '#F6C878', [-98 + i * 10.3, 1, i % 2 ? r(20, 40) : r(-46, 10)], [0, r(0, 3), 0], [4.8, 2.8, 3.4]);
  // Sticks with a melted drop between them.
  for (const [x, a] of [[-58, 0.05], [58, -0.05]] as const) {
    c.at([x, -38, 4], [0, 0, a], 1, () => {
      c.add('trim', new RoundedBoxGeometry(18, 40, 7, 1, 3.4), '#F9D9A0', [0, -9, 0]);
      c.add('flat', cord([[4, -4, 3.6], [4, -23, 3.6]], 1, '#DDA763', { n: 1, sides: 4 }));
      c.add('flat', cord([[-3.4, -14, 3.6], [-3.4, -20, 3.6]], 0.8, '#DDA763', { n: 1, sides: 4 }));
    });
  }
  for (const [x, h, color] of [[-30, 15, '#FFF0D2'], [75, 18, '#C9A6F0']] as const) {
    c.add('trim', cord([[x, -32, 30], [x, -38 - h * 0.5, 30], [x, -38 - h, 30]], (u) => 5.4 * Math.sin(Math.PI * (0.25 + u * 0.72)) ** 0.7, color, { n: 7, sides: 8 }));
  }
}

// ---- 5: "bánh pía" cut open, taro filling and three salted yolks, 300 wide ----

export function pia(c: Clay): void {
  const sheets = ['#E9AE5C', '#F6C877', '#FFE2A8', '#F3C272', '#FFDF9F', '#F6C877', '#FFE9BC', '#F9D28A'];
  const rows: Row[] = [{ y: -44, out: -34 }, { y: -45, out: -24 }];
  // Flaky crust: each sheet sticks out a little over the next.
  for (let i = 0; i <= 6; i++) {
    const y = -42 + i * 6.1;
    const belly = -((Math.abs(y + 20) / 23) ** 2.6) * 14;
    rows.push({ y: y + 0.4, out: belly + 1.3 }, { y: y + 4.6, out: belly + 0.9 });
  }
  rows.push({ y: -1, out: -15 }, { y: 0, out: -22 });
  const body = stack(boxRim(153, -60, 37, 46, xs(90, 45), 5, 7), rows, (i) => (i < 2 ? '#E0A04E' : i >= 15 ? '#FFE3A8' : sheets[((i - 2) >> 1) % 8]!));
  c.add('body', body);

  // The cut: taro paste, melon seeds and yolks.
  const fill = new RoundedBoxGeometry(230, 27, 18, 2, 8);
  fill.translate(0, -23.5, 37.5);
  const on = relief(fill);
  c.add('trim', fill, '#BE97E6');
  c.add('flat', trace(on, [[-104, -15], [-50, -14], [0, -13.6], [50, -14], [104, -15]], 2, '#DCC2F8', -0.6));
  const r = rng(21);
  for (let i = 0; i < 26; i++) c.add('flat', spot(on, r(-108, 108), -r(19, 33), r(1.5, 2.8), 1.5, r(-1, 1), 0.4), '#9B6FCD');
  for (const [x, y, a] of [[-94, -27, -0.5], [-38, -31, 0.6], [37, -18, -0.4], [97, -25, 0.5]] as const) {
    c.add('flat', ball(8, 5), '#FFF6E4', [x, y, 46.4], [0, 0, a], [6.6, 3.5, 2]);
  }
  for (const [x, s] of [[-68, 12.5], [0, 17], [68, 12.5]] as const) {
    const yolk = new THREE.SphereGeometry(1, 14, 8);
    yolk.scale(s * 1.14, s, s * 0.5);
    yolk.translate(x, -24, 47.5);
    const top = relief(yolk);
    c.add('trim', yolk, '#FFA53F');
    c.add('flat', spot(top, x - s * 0.24, -24 + s * 0.34, s * 0.62, s * 0.4, 0.2, 0.4), '#FFC76B');
    c.add('flat', spot(top, x - s * 0.5, -24 + s * 0.5, s * 0.2, s * 0.13, 0.5, 0.9), '#FFF3CF');
    if (!x) face(c, top, 0, -23, 9, 'joy', C.ink, '#FF7F6B');
  }
  // The red stamp and sesame of the real thing, baked into the lid.
  for (const x of [-92, 88]) {
    c.add('flat', new THREE.TorusGeometry(13, 1.6, 4, 18).rotateX(Math.PI / 2).scale(1, 0.25, 1), '#E8505F', [x, 0.2, 4]);
    c.add('flat', ball(12, 3), '#E8505F', [x, 0.1, 4], [0, 0, 0], [6, 0.5, 6]);
  }
  for (let i = 0; i < 14; i++) c.add('flat', ball(6, 3), i % 4 ? '#FFF6DC' : '#6B4675', [r(-52, 52), 0.8, r(-46, 26)], [0, r(0, 3), 0], [4.6, 2.2, 3]);
}

// ---- 6: layered coconut and butterfly-pea jelly, 170 wide ----

export function jelly(c: Clay): void {
  const FLUTES = 18;
  const ring = boxRim(82, -56, 38, 38, xs(43, 5.4), 14, 9);
  const flute = (k: number) => (p: Rim): number => Math.abs(Math.sin(Math.PI * FLUTES * p.s)) ** 0.7 * k;
  const rows: Row[] = [
    { y: -44, out: -22 }, { y: -45, out: (p) => flute(4)(p) - 9 }, { y: -41, out: (p) => flute(8)(p) - 3 }, { y: -34, out: (p) => flute(8)(p) - 2 },
    { y: -29, out: (p) => flute(3)(p) - 1.5 }, { y: -27, out: -2.4 }, { y: -17.4, out: -1 }, { y: -12, out: 0.6 },
    { y: -5, out: 0.6 }, { y: -0.6, out: -4 }, { y: 0, out: -9 },
  ];
  const tones = ['#7288DE', '#7E98EA', '#8EA8F2', '#9DB6F8', '#86A0EE', '#FFFDF6', '#FF9DBB', '#FFA9C4', '#FFC9DA', '#FFE1EA'];
  const bump = flute(1);
  const body = stack(ring, rows, (i, _j, _vi, vj) => {
    const tone = tones[Math.max(0, Math.min(9, i))]!;
    return i < 4 ? mix('#6F86DC', mix(tone, '#C2D4FF', 0.45), bump(ring[vj]!)) : tone;
  });
  const on = relief(body);
  c.add('body', body);
  // Jelly flowers set in the middle.
  for (const [x, s, core] of [[-50, 1, '#FFDD6B'], [49, 1.08, '#FF9A4D']] as const) {
    c.at([x, -23, on(x, -22) ?? 38], [0, x * 0.006, x * 0.01], s, () => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
        c.add('trim', ball(8, 4), '#FFFFFF', [Math.cos(a) * 7, Math.sin(a) * 7, 0], [0, 0, a], [6, 5, 3.4]);
      }
      c.add('flat', ball(8, 5), core, [0, 0, 2.6], [0, 0, 0], [4.4, 4.4, 2.6]);
    });
  }
  face(c, on, 0, -20, 11, 'joy', C.ink);
  for (const [x, y, h] of [[-73, -14, 8], [71, -13, 5]] as const) c.add('flat', spot(on, x, y, 2.2, h, 0, 0.6), '#FFFFFF');
  for (const [x, z, w] of [[-30, 27, 26], [6, 27, 5], [44, 27, 12]] as const) c.add('flat', ball(12, 2), '#FFFFFF', [x, 0.2, z], [0, 0, 0], [w, 0.3, 2.6]);
}

// ---- 7: tin toy boat with painted eyes, 170 wide ----

export function boat(c: Clay): void {
  const ring = curveRim([[-83, 6], [-79, 30], [-50, 40], [0, 43], [44, 34], [74, 14], [89, -8], [74, -30], [44, -48], [0, -55], [-50, -53], [-79, -44], [-83, -20]], 40);
  const rows: Row[] = [
    { y: -46, k: 0.66 }, { y: -41, k: 0.79 }, { y: -32, k: 0.875 }, { y: -29, k: 0.895 }, { y: -20, k: 0.94 },
    { y: -13.5, k: 0.955 }, { y: -11.4, k: 0.96 }, { y: -11, out: 1.6 }, { y: -9, out: 3 }, { y: -4, out: 3 }, { y: -1.2, out: 1.4 }, { y: 0, out: -4 },
  ];
  const tones = ['#DE4560', '#F2506B', '#FFF6E4', '#4FBBB2', '#5CC7BE', '#8CE0D6', C.ink, '#F0B84F', '#FFE08A', '#FFE9A6', '#FFF3C4', '#F6D797'];
  const body = stack(ring, rows, (i) => tones[Math.max(0, Math.min(11, i))]!);
  const on = relief(body);
  c.add('body', body);
  for (let x = -60; x <= 66; x += 18) c.add('flat', cord([[x, 0.1, -46 + Math.max(0, x) * 0.42], [x, 0.1, 34 - Math.max(0, x) * 0.42]], 0.7, '#D49B4E', { n: 1, sides: 3 }));
  for (let x = -66; x < 70; x += 12) c.add('flat', spot(on, x, -28.4, 1.2, 1.2, 0, 0.3), '#2F9C95');
  for (const x of [-52, -27, -2]) {
    const z = on(x, -21) ?? 38;
    c.at([x, -21.5, z], [-0.18, 0, 0], 1, () => {
      c.add('flat', spot(() => 0.6, 0, 0, 6.4), '#BFEBFA');
      c.add('trim', new THREE.TorusGeometry(6.6, 2.1, 6, 14), '#FFDD6B');
      c.add('flat', ball(8, 5), '#FFFFFF', [-2, 2, 1.4], [0, 0, 0.6], [2.2, 1.3, 0.8]);
    });
  }
  // Vietnamese fishing boats have eyes painted on the bow.
  c.at([26, -21.5, (on(26, -21.5) ?? 34) - 1], [-0.1, 0.24, 0], 1, () => c.add('trim', puffy((s) => {
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const q = i % 2 ? 4.8 : 9.4;
      if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
    }
  }, 5, 1.4), '#FFDD6B'));
  c.at([54, -20, (on(54, -20) ?? 24) - 0.6], [-0.1, 0.52, 0], 1.12, () => {
    c.add('trim', puffy((s) => {
      s.moveTo(-13, -4);
      s.quadraticCurveTo(-3, 11, 14, 4);
      s.quadraticCurveTo(6, -10, -13, -4);
    }, 4, 1.2, 7), '#FFFFFF');
    c.add('flat', ball(12, 6), C.ink, [1.5, 0.4, 3.8], [0, 0, 0], [4.2, 4.2, 1.4]);
    c.add('flat', ball(6, 4), '#FFFFFF', [0.2, 2, 5], [0, 0, 0], [1.5, 1.5, 0.7]);
  });
  // Whipped cream it is sailing on.
  const foam: readonly (readonly [number, number, number, number])[] = [
    [-72, -49, 8, 13], [-50, -50, 20, 14], [-25, -51, 26, 14], [1, -51, 27, 15], [27, -51, 23, 14], [50, -49, 14, 13], [70, -47, 2, 11], 
  ];
  const geos = foam.map(([x, y, z, r]) => skin(6, 10, (i, j, v) => {
    const a = (i / 5) * Math.PI;
    const b = (j / 10) * Math.PI * 2;
    const s = Math.max(0.02, Math.sin(a));
    v.set(x + Math.cos(b) * s * r * 1.14, y - Math.cos(a) * r * 0.78, z + Math.sin(b) * s * r);
  }, (i, _j, vi) => (i < 0 || vi < 2 ? '#C9DAF5' : '#FFFFFF')));
  const wave = relief(...geos);
  for (const g of geos) c.add('body', g);
  swirls(c, wave, [[-50, -51, 6], [1, -52, 6.5], [50, -50, 5.5]]);
}

/** Wind-up propeller at the stern, spinning around the x axis. */
export function propeller(c: Clay): void {
  c.add('body', cord([[14, 0, 0], [-6, 0, 0]], 4, '#C9D3E6', { n: 1, sides: 8 }));
  for (const d of [-1, 1]) {
    c.add('body', cord([[-3, 0, 0], [-4, d * 10, d * 1.5], [-3, d * 19, 0]], (u) => 2.6 + 5.6 * Math.sin(Math.PI * (0.1 + u * 0.82)), '#FFDD6B', { flat: 0.4, face: [1, 0, 0], n: 7, sides: 8 }));
  }
  c.add('trim', ball(10, 8), C.red, [-8, 0, 0], [0, 0, 0], 5);
}

/** Snore bubble, 1 unit in radius times the scale it is given. Origin where it touches the mouth. */
export function snore(c: Clay): void {
  c.add('body', ball(16, 10), '#CFF0FB', [15, 15, 0], [0, 0, 0], 18);
  c.add('flat', ball(8, 5), '#FFFFFF', [8.6, 22, 14], [0, 0, 0.7], [5, 3, 2]);
  c.add('flat', ball(8, 5), '#FFFFFF', [22, 7, 15], [0, 0, 0.7], [2.4, 1.6, 1.2]);
  c.add('flat', cord([...quad([20, 2], [30, 6], [30, 17])].map(([x, y]): V3 => [x, y, 6]), 1.4, '#A2D8EE'));
}
