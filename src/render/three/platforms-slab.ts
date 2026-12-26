// Main platform in 3D: a giant slice of "bánh da lợn", asleep. Same waves, drips and
// residents as the flat drawing in stage/slab.ts. It is built whole and then sorted into two
// halves at x = 0, so it shows no seam until the rules pull it apart. That wakes it up.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C } from '../contracts.ts';
import { mix, rng } from '../stage/kit.ts';
import {
  Clay, ball, bow, boxRim, cord, crest, leafy, puffy, quad, relief, sauce, spot, stack, trace,
  type P2, type Relief, type Rim, type Row, type V3,
} from './platforms-geo.ts';
import type { Slow } from './slices.ts';

const HALF = 620;
const BACK = -186;
const FRONT = 70;

const GREENS = ['#96D672', '#8ACD66', '#7FC45F', '#76BE5B'];
const YELLOWS = ['#FFE27C', '#FFDA66', '#FFD258'];
const EDGES = [24, 43, 62, 81, 100, 118]; // layer boundaries, before the sag
const DRIPS: readonly P2[] = [[-548, 15], [-505, 27], [-338, 20], [-126, 13], [-84, 25], [152, 18], [318, 29], [362, 12], [540, 22]];
const LEAF_X = -455;

/** Slots of the two halves and of the faces they wear closed and torn apart. */
export const HALVES = { left: 0, right: 8, asleepL: 9, asleepR: 10, awakeL: 11, awakeR: 12 } as const;

const sag = (x: number): number => 15 * (1 - (x / HALF) ** 2) + 3.4 * Math.sin(x * 0.019 + 1);
const edge = (i: number, x: number): number =>
  EDGES[i]! + sag(x) * ((i + 1) / 7) + 3.4 * Math.sin(x * (0.021 + i * 0.0023) + i * 2.1) + 1.4 * Math.sin(x * 0.057 + i);
const base = (x: number): number => 131 + sag(x);

/** 0..1 inside a drip. */
const drop = (p: Rim): [number, number] => {
  for (const [dx, len] of DRIPS) {
    const d = Math.abs(p.x - dx) / 19;
    if (d < 1 && p.nz > 0.5) {
      const e = Math.max(0, (d - 0.12) / 0.88);
      return [1 - e * e * (3 - 2 * e), len];
    }
  }
  return [0, 0];
};

/** Footprint of the cake. With `fine`, there are enough points in front to shape the drips. */
function rim(fine: boolean): Rim[] {
  const xs = new Set<number>();
  for (let x = -HALF; x <= HALF; x += 20) if (!fine || !DRIPS.some(([d]) => Math.abs(x - d) < 24)) xs.add(x);
  if (fine) for (const [d] of DRIPS) for (const o of [-20, -13, -8, -3, 3, 8, 13, 20]) xs.add(d + o);
  return boxRim(HALF, BACK, FRONT, 44, [...xs].sort((a, b) => a - b), 10, 4);
}

// How far a layer swells out from its seams, sampled at these heights.
const SWELL: readonly P2[] = [[0, -1.5], [0.26, 4.4], [0.78, 4.6]];
const PER = SWELL.length;

// Deep at the seams, pale where the jelly is thin enough to let light through.
const TONES = Array.from({ length: 7 }, (_, i) => {
  const green = i % 2 === 0;
  const main = (green ? GREENS : YELLOWS)[i >> 1]!;
  const deep = green ? '#57A84B' : '#EDA93A';
  return [mix(main, deep, 0.75), main, mix(main, green ? '#D9F7B4' : '#FFF6BF', 0.7), mix(main, deep, 0.45)];
});

/** Layers `from`..`to` of the cake; layer 6 is the one that drips. */
function cake(ring: Rim[], from: number, to: number): THREE.BufferGeometry {
  const rows: Row[] = [];
  for (let i = from; i <= to; i++) {
    const top = (x: number) => (i ? edge(i - 1, x) : 5);
    const low = (x: number) => (i < 6 ? edge(i, x) : base(x));
    for (const [u, out] of SWELL) {
      rows.push({
        // Drips hang from the lowest layer and get fatter towards the tip.
        y: (p) => -(top(p.x) + (low(p.x) - top(p.x)) * u + (i === 6 ? drop(p)[0] * drop(p)[1] * u : 0)),
        out: (p) => out + (i === 6 ? drop(p)[0] * 4 * u : 0),
      });
    }
  }
  const tip = (p: Rim) => base(p.x) + drop(p)[0] * drop(p)[1];
  if (to === 6) rows.push(
    { y: (p) => -tip(p) - 1, out: -1 },
    { y: (p) => 3 - tip(p), out: -9 },
    { y: (p) => -base(p.x), out: -18 },
    { y: (p) => -base(p.x) - 1, out: -34 },
  );
  else rows.push({ y: (p) => -edge(to, p.x) - 2, out: -5 }); // tucks in behind the next layer
  return stack(ring, rows, (i, _j, vi) => {
    const layer = Math.min(to - from, Math.floor(Math.max(0, i) / PER));
    return i >= (to - from + 1) * PER - 1 && to === 6 ? GREENS[3]! : TONES[from + layer]![Math.min(PER, vi - layer * PER)]!;
  }, false, true);
}

/** Sorts the triangles of a part into the two halves. One column of points lies on x = 0. */
function halve(c: Clay, bin: 'body' | 'flat', geo: THREE.BufferGeometry): void {
  const p = geo.getAttribute('position');
  const sides: number[][] = [[], []];
  for (let i = 0; i < p.count; i += 3) sides[p.getX(i) + p.getX(i + 1) + p.getX(i + 2) < 0 ? 0 : 1]!.push(i);
  sides.forEach((list, k) => {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const src = geo.getAttribute(name).array as Float32Array;
      const dst = new Float32Array(list.length * 9);
      list.forEach((i, n) => dst.set(src.subarray(i * 3, i * 3 + 9), n * 9));
      g.setAttribute(name, new THREE.BufferAttribute(dst, 3));
    }
    c.slot = k ? HALVES.right : HALVES.left;
    c.add(bin, g);
  });
}

/** What the cake looks like inside: the same layers, running on in soft waves. */
function cutFaces(c: Clay): void {
  const DEEP = 6;
  const levels = [5, ...EDGES.map((_, i) => edge(i, 0)), base(0)];
  for (const d of [-1, 1]) {
    c.slot = d < 0 ? HALVES.left : HALVES.right;
    const sheet = (rows: readonly [number, number][], x: number, wave: number, tint: (i: number, vi: number) => string) => {
      const pos: number[] = [];
      const col: number[] = [];
      const point = (i: number, k: number, cell: number) => {
        const [y, out] = rows[i]!;
        const u = k / DEEP;
        const z = BACK - out + (FRONT - BACK + out * 2) * u;
        pos.push(x, y + Math.sin(u * Math.PI) * Math.sin(u * 9 + i * 1.3) * wave, z);
        new THREE.Color(tint(cell, i)).toArray(col, col.length);
      };
      for (let i = 0; i < rows.length - 1; i++) {
        for (let k = 0; k < DEEP; k++) {
          const quadOf: P2[] = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]];
          for (const [a, b] of d > 0 ? quadOf : quadOf.reverse()) point(a, b, i);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      c.add('flat', g);
    };
    const rows: [number, number][] = [];
    for (let i = 0; i < 7; i++) for (const [u, out] of [[0, -1.5], [0.5, 4.6]] as const) rows.push([-(levels[i]! + (levels[i + 1]! - levels[i]!) * u), out]);
    rows.push([-base(0), -2]);
    sheet(rows, 0, 4, (i, vi) => TONES[i >> 1]![vi % 2 ? 2 : i % 2 ? 3 : 0]!);
    sheet([[-0.4, 1], [-3, 6], [-12, 8]], d * -0.25, 0, () => '#FFFFFF');
  }
}

/** Shown only while the halves are apart: wide eyes, half a gasp each, ink along the cut, crumbs. */
function torn(c: Clay, on: Relief): void {
  const r = rng(41);
  for (const d of [-1, 1]) {
    c.slot = d < 0 ? HALVES.awakeL : HALVES.awakeR;
    const x = d * 55;
    const z = crest(on, x, -72, 17) + 1.6;
    c.add('trim', ball(14, 8), '#FFFFFF', [x, -72, z], [0, 0, 0], [16, 18, 4]);
    c.add('flat', ball(12, 6), C.ink, [x - d * 3, -72, z + 2.8], [0, 0, 0], [8.4, 10.4, 3]);
    c.add('flat', ball(8, 5), '#FFFFFF', [x - d * 3 - 2.6, -68, z + 5.2], [0, 0, 0], [3, 3.2, 1.2]);
    c.add('flat', trace(on, quad([x - 13, -47], [x + d * 2, -38], [x + 13, -47]), 2.6, C.ink, 1));
    c.add('trim', puffy((s) => {
      s.moveTo(0, 13);
      s.bezierCurveTo(d * 16, 13, d * 16, -13, 0, -13);
      s.closePath();
    }, 5, 1.4, 7), '#B23A62', [d * 0.8, -98, (on(d * 6, -98) ?? FRONT) - 1]);
    c.add('flat', ball(10, 5), '#FF9DB4', [d * 5, -105, (on(d * 6, -98) ?? FRONT) + 3.6], [0, 0, 0], [4.4, 3.6, 1.4]);
    c.add('trim', cord([[d * 88, -38, z + 3], [d * 91, -47, z + 4], [d * 92, -55, z + 3]], (u) => 5 * Math.sin(Math.PI * (0.05 + u * 0.93) ** 1.7), '#CFF0FB', { n: 6, sides: 7 }));
    // Ink where the knife went.
    const line: V3[] = [[0, 0.5, BACK + 8], [0, 0.5, FRONT - 6], [0, -5, FRONT + 7], [0, -14, FRONT + 6], [0, -70, FRONT + 4], [0, -base(0) + 4, FRONT + 3], [0, -base(0), FRONT - 8]];
    c.add('flat', cord(line, 1.7, C.ink, { n: 14, sides: 4, side: [1, 0, 0] }));
    for (let i = 0; i < 9; i++) {
      const s = r(2.2, 4.4);
      const top = i < 5;
      c.add('soft', ball(5, 3), i % 3 ? '#FFDA66' : '#96D672',
        top ? [d * r(5, 40), s * 0.4, r(-150, 50)] : [d * r(2, 7), -base(0) - r(-18, 16), r(20, FRONT)], [r(0, 3), r(0, 3), 0], [s * 1.3, s * 0.8, s]);
    }
  }
}

function sleepyFace(c: Clay, on: Relief): void {
  const y0 = -76;
  for (const d of [-1, 1]) {
    c.slot = d < 0 ? HALVES.left : HALVES.right;
    c.add('flat', spot(on, d * 90, y0 - 19, 20, 12), '#FF9DAE');
    for (const k of [-8, 1]) c.add('flat', trace(on, [[d * 90 + k, y0 - 15], [d * 90 + k - 3.5, y0 - 23]], 1.5, '#FFFFFF', 1));
    c.slot = d < 0 ? HALVES.asleepL : HALVES.asleepR;
    c.add('flat', trace(on, quad([d * 55 - 20, y0 + 4], [d * 55, y0 - 18], [d * 55 + 20, y0 + 4], 8), 3.3, C.ink, 1));
    c.add('flat', trace(on, [[d * 70, y0 - 3], [d * 78, y0 - 10]], 2.1, C.ink, 1));
    c.add('flat', trace(on, [[d * 61, y0 - 7], [d * 66, y0 - 15]], 2.1, C.ink, 1));
  }
  const z = crest(on, 0, y0 - 18, 9);
  c.add('trim', puffy((s) => {
    s.moveTo(-13, 9);
    s.quadraticCurveTo(0, 15, 13, 9);
    s.quadraticCurveTo(12, -10, 0, -10);
    s.quadraticCurveTo(-12, -10, -13, 9);
  }, 5, 2), '#E85B80', [0, y0 - 19, z - 1]);
  c.add('flat', ball(), '#FFB3C4', [0, y0 - 24, z + 3.4], [0, 0, 0], [7, 4, 2]);
  // A little drool.
  c.add('trim', cord([[11, y0 - 15, z + 4], [14, y0 - 24, z + 5], [14, y0 - 36, z + 4]], (u) => 5.6 * Math.sin(Math.PI * (0.05 + u * 0.93) ** 1.7), '#CFF0FB', { n: 7, sides: 7 }));
  c.add('flat', ball(6, 5), '#FFFFFF', [12.4, y0 - 27, z + 9.6], [0, 0, 0], [1.4, 2.4, 1]);
}

function leafBand(c: Clay): void {
  // Pandan leaf wrapped around the cake: over the lid, down the front and under the belly.
  const low = -base(LEAF_X) - 3;
  const path: V3[] = [
    [LEAF_X, -40, BACK - 9], [LEAF_X, -6, BACK - 9], [LEAF_X, 1.4, BACK + 6], [LEAF_X, 1.4, -60], [LEAF_X, 1.6, FRONT - 6],
    [LEAF_X, -1, FRONT + 7], [LEAF_X, -8, FRONT + 12.5], [LEAF_X, -34, FRONT + 11.5], [LEAF_X, -90, FRONT + 11], [LEAF_X, low + 10, FRONT + 10], [LEAF_X, low, FRONT - 6], [LEAF_X, low - 1, FRONT - 40],
  ];
  // A flat ribbon: wide along x, thin across.
  const strap = (dx: number, w: number, lift: number, color: string, bin: 'body' | 'flat') => {
    const pts = path.map(([x, y, z]): V3 => [x + dx, y > 0 ? y + lift : y, z > FRONT ? z + lift : z]);
    c.add(bin, cord(pts, () => w, color, { flat: 2.4 / w, sides: w > 20 ? 8 : 4, n: 24, side: [1, 0, 0] }));
  };
  strap(0, 34, 0, '#57AE62', 'body');
  strap(-24, 6.5, 1.7, '#7CCB74', 'flat');
  strap(0, 2, 2.2, '#A6E08C', 'flat');
  for (let k = 0; k < 9; k++) {
    for (const d of [-1, 1]) {
      const y = -20 - k * 13.6;
      c.add('flat', cord([[LEAF_X + d * 3, y - 6, FRONT + 13], [LEAF_X + d * 32, y + 6, FRONT + 13]], 0.9, '#3F9553', { n: 1, sides: 3 }));
    }
  }
  // Bamboo string, tied in a bow.
  c.add('trim', cord([[LEAF_X - 42, -72, FRONT + 4], [LEAF_X - 30, -73, FRONT + 15], [LEAF_X, -76, FRONT + 16], [LEAF_X + 30, -73, FRONT + 15], [LEAF_X + 42, -72, FRONT + 4]], 4, '#FFE9B5'));
  bow(c, [LEAF_X, -77, FRONT + 18], [0, 0, 0], 1.12, '#FFE9B5', '#EDBE78', 30);
}

function patch(c: Clay, on: Relief): void {
  const z = crest(on, 262, -63, 14) + 0.6;
  c.slot = HALVES.right;
  c.at([262, -63, z], [0, 0, 0.32], 1.1, () => {
    c.add('trim', new RoundedBoxGeometry(56, 21, 7, 2, 3.4), '#FFC9A3', [0, 0, 2]);
    c.add('flat', new RoundedBoxGeometry(20, 17, 3, 1, 1.4), '#FFE3CB', [0, 0, 5]);
    for (const x of [-21, -15.5, 15.5, 21]) for (const y of [-4, 4]) c.add('flat', ball(6, 4), '#E0926B', [x, y, 5.6], [0, 0, 0], [1.5, 1.5, 0.8]);
  });
  c.slot = HALVES.left;
  // A jam heart somebody pressed in.
  c.at([-238, -100, crest(on, -238, -100, 10) - 3], [0, 0, -0.12], 1.15, () => {
    c.add('trim', puffy((s) => {
      s.moveTo(0, -14);
      s.bezierCurveTo(-25, 2, -13, 20, 0, 8);
      s.bezierCurveTo(13, 20, 25, 2, 0, -14);
    }, 9, 3.6, 7), C.pink);
    c.add('flat', ball(8, 5), '#FFE0EA', [-7, 5.5, 8.6], [0, 0, 0.6], [4, 2.5, 1]);
  });
}

function antHome(c: Clay, on: Relief): void {
  const z = crest(on, 512, -98, 12) - 3;
  const arch = (r: number, h: number) => (s: THREE.Shape) => {
    s.moveTo(-r, -h);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    s.lineTo(r, -h);
    s.closePath();
  };
  c.at([512, -101, z], [0, 0, 0], 1.12, () => {
    c.add('trim', puffy(arch(18, 14), 9, 2.4, 8), '#8E5878');
    c.add('flat', puffy(arch(11, 13), 4, 1, 8), '#FFE9A8', [0, 0, 7]);
    c.add('flat', ball(8, 4), C.orange, [6, -4, 11], [0, 0, 0], 1.7);
    for (const a of [-1, 0, 1]) c.add('trim', ball(10, 8), a ? '#FF9DBB' : '#FFF6E4', [a * 11.5, 9 - Math.abs(a) * 3, 9], [0, 0, -a * 0.5], [6.6, 9, 5]);
    c.add('trim', new RoundedBoxGeometry(48, 7, 12, 1, 3), '#FFF6DC', [0, -15, 7]);
  });
  c.at([566, -66, crest(on, 566, -66, 8) - 1], [0, 0, 0], 1.1, () => {
    c.add('flat', spot(() => 1, 0, 0, 9), '#FFE9A8');
    c.add('trim', new THREE.TorusGeometry(9.5, 2.8, 6, 16), '#8E5878', [0, 0, 1.6]);
    c.add('flat', cord([[0, -9, 2], [0, 9, 2]], 1.2, '#8E5878', { n: 1 }));
    c.add('flat', cord([[-9, 0, 2], [9, 0, 2]], 1.2, '#8E5878', { n: 1 }));
  });
}

/** Toasted coconut and sesame scattered over the glaze: never higher than 6. */
function toppings(c: Clay): void {
  const r = rng(77);
  const clear = (x: number) => Math.abs(x - LEAF_X) > 50;
  for (let i = 0; i < 56; i++) {
    const x = -590 + i * 21.4 + r(-7, 7);
    const z = i % 3 ? r(-165, 40) : r(44, 64);
    if (!clear(x) || Math.abs(x) < 14) continue;
    c.slot = x < 0 ? HALVES.left : HALVES.right;
    const a = r(0, Math.PI);
    if (i % 4 < 3) {
      const len = r(7, 12);
      const b = r(-5, 5);
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      const color = r() < 0.4 ? '#FFC777' : '#FFFFFF';
      // Far ones go without ink: tidier, and the distance shows.
      c.add(z < -70 ? 'flat' : 'soft', cord([[x - cx * len, 2.4, z - cz * len], [x - cz * b, 3, z + cx * b], [x + cx * len, 2.4, z + cz * len]], 2.7, color, { n: 2, sides: 4, face: [0, 1, 0] }));
    } else {
      c.add(z < -70 ? 'flat' : 'soft', ball(6, 3), r() < 0.45 ? '#6B4675' : '#FFE9B5', [x, 1.6, z], [0, a, 0], [6, 2.8, 4]);
    }
  }
  // Wet shine on the glaze.
  for (const [x, z, w] of [[-330, 50, 74], [-222, 50, 14], [120, 52, 92], [246, 52, 16], [470, 48, 46], [-150, -128, 120], [330, -132, 80]] as const) {
    c.slot = x < 0 ? HALVES.left : HALVES.right;
    c.add('flat', ball(16, 2), '#FBFFF2', [x, 0.2, z], [0, 0, 0], [w, 0.3, 5]);
  }
}

/** Things too tall for the fighting lane live in the far corners. */
function corners(c: Clay): void {
  c.slot = HALVES.left;
  c.at([-560, 0, -140], [0, 0, 0], 1, () => {
    for (const [a, len, color] of [[-0.75, 62, '#6CBF66'], [0.5, 54, '#8FD06A'], [-0.1, 74, '#7CCB74']] as const) {
      const [sx, sy] = [Math.sin(a), Math.cos(a)];
      c.add('body', cord([[14, 0, -8], [14 + sx * len * 0.5, sy * len * 0.55, -8], [14 + sx * len * 1.15, sy * len * 0.94, -8]], leafy(9), color, { flat: 0.35, n: 7, sides: 6 }));
    }
    for (const [x, z, s] of [[-14, 8, 18], [22, 14, 16]] as const) {
      c.add('body', ball(10, 6), C.red, [x, s * 0.86, z], [0, 0, 0], s);
      c.add('flat', ball(8, 4), '#FFC1CC', [x - s * 0.36, s * 1.36, z + s * 0.72], [0, 0, 0.6], [s * 0.24, s * 0.14, s * 0.1]);
      c.add('trim', cord([[x, s * 1.8, z], [x + 3, s * 1.8 + 15, z - 4], [4, 56, 0]], 1.8, '#4FA65B', { n: 5, sides: 5 }));
    }
  });
  c.slot = HALVES.right;
  c.at([556, 0, -138], [0, -0.35, 0], 1, () => {
    c.add('body', new RoundedBoxGeometry(38, 34, 38, 2, 8), '#8FD06A', [0, 16, 0]);
    c.add('body', new RoundedBoxGeometry(26, 23, 26, 2, 6), '#FFDD6B', [-37, 11, 10], [0, 0.7, 0]);
    c.add('body', new RoundedBoxGeometry(24, 21, 24, 2, 6), '#FF9DBB', [2, 43, 0], [0, 0.5, 0]);
    c.add('flat', new RoundedBoxGeometry(5, 18, 3, 1, 1.4), '#D8F5BE', [-12, 18, 18.4]);
    c.add('flat', new RoundedBoxGeometry(4, 10, 3, 1, 1.4), '#FFF6CC', [-44, 13, 21], [0, 0.7, 0]);
  });
}

export function* slab(c: Clay): Slow<void> {
  const layers = [cake(rim(false), 0, 5)];
  yield;
  layers.push(cake(rim(true), 6, 6));
  yield;
  const on = relief(...layers);
  yield;
  for (const geo of layers) {
    halve(c, 'body', geo);
    yield;
  }

  // Coconut-milk glaze, running a little over the lip.
  const run = (x: number) => (0.5 + 0.5 * Math.sin(x * 0.036 + Math.sin(x * 0.013))) * 10;
  halve(c, 'body', sauce(rim(false), (p) => 12 + run(p.x) + Math.sin(p.x * 0.021) * 2, 8.5, (i, _j, vi) => (i >= 5 || vi >= 6 ? '#D6F3B4' : vi >= 3 ? '#FFFFFF' : '#E6F9CF')));

  yield;

  // Bubbles and mung specks trapped in the jelly.
  const r = rng(11);
  for (let i = 0; i < 7; i++) {
    for (let n = 0; n < 24; n++) {
      const x = r(-600, 600);
      const y = -((i ? edge(i - 1, x) : 20) + r(6, 13));
      const [w, h, a] = [r(1.6, 3.2), r(1.4, 2.4), r(-0.6, 0.6)];
      if ((Math.abs(x) < 118 && i > 1 && i < 6) || Math.abs(x - LEAF_X) < 40 || (x > 470 && i > 1) || Math.abs(x) < 6) continue;
      c.slot = x < 0 ? HALVES.left : HALVES.right;
      c.add('flat', spot(on, x, y, w, i % 2 ? 1.5 : h, a, 0.5), i % 2 ? '#F0AE38' : '#D6F5BC');
    }
    yield;
  }
  for (const [x, len] of DRIPS) {
    c.slot = x < 0 ? HALVES.left : HALVES.right;
    c.add('flat', spot(on, x - 6, -base(x) - len * 0.45, 2.8, 4 + len * 0.16, 0, 0.7), '#E2FACB');
  }
  c.slot = HALVES.left;
  for (const [y, h] of [[-52, 17], [-86, 7]] as const) c.add('flat', spot(on, -590, y, 3.4, h, 0, 1), '#FFFFFF');

  leafBand(c);
  yield;
  for (const more of [patch, antHome, sleepyFace, cutFaces, torn, toppings, corners]) {
    c.slot = HALVES.right;
    more(c, on);
    yield;
  }
}

/** One ant carrying a sesame seed, feet at y = 0, walking towards +x. */
export function ant(c: Clay): void {
  c.at([0, 9, 0], [0, 0, 0], 1.15, () => {
    c.add('trim', ball(8, 4), '#B4567E', [-8, 0, 0], [0, 0, 0], [6.4, 5.2, 5]);
    c.add('trim', ball(7, 5), '#B4567E', [0.5, 0, 0], [0, 0, 0], [4.4, 4, 4]);
    c.add('trim', ball(8, 5), '#E07BA3', [9, 2, 0], [0, 0, 0], [6, 5.6, 5.4]);
    c.add('trim', ball(8, 5), '#FFF6DC', [-1, 10, 0], [0, 0, 0.15], [9.5, 5.4, 5.4]);
    c.add('flat', ball(6, 4), C.ink, [11, 2.6, 5], [0, 0, 0], [1.5, 1.8, 1]);
    for (const d of [-7, -0.5, 5]) c.add('flat', cord([[d, -2, 3], [d - 1.4, -7, 4.6]], 1.1, C.ink, { n: 1, sides: 4 }));
    c.add('flat', cord([[11, 6, 2], [13, 11, 3], [16.5, 11.5, 3]], 0.9, C.ink, { n: 3, sides: 4 }));
  });
}

/** Path of the ants along a seam of the cake: x to (y, z). */
export const ANT_FROM = 330;
export const ANT_TO = 506;
export const antY = (x: number): number => -edge(4, x) - 7;
export const ANT_Z = FRONT + 5;
