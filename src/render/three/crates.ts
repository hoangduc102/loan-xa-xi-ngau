// Reward crates: a gift-wrapped dice with a face, sailing down on a paper parasol. A golden one
// glitters, another has grown legs. Everything is instanced: six crates cost the same draw calls
// as one, and a kind that is not there costs nothing.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Crate, State } from '../../game/types.ts';
import { C } from '../contracts.ts';
import type { Piece } from './kit.ts';
import { Clay, ball, bow, cord, puffy, skin, spot, type P2, type V3 } from './platforms-geo.ts';
import type { Slow } from './slices.ts';

const MAX = 6;
const H = 31; // half the size of the dice
const TAU = Math.PI * 2;
const SIDES = [-1, 1] as const;
const REST_YAW = -0.56; // face to the left, ribbon side to the right, corner to the viewer

interface Box {
  side: string;
  lid: string;
  base: string;
  front: string;
  shine: string;
  ribbon: string;
  fold: string;
  face: (c: Clay) => void;
}

function* dice(c: Clay, o: Box): Slow<void> {
  const cube = new RoundedBoxGeometry(H * 2, H * 2, H * 2, 3, 13);
  // One tone per side: +x, -x, +y, -y, +z, -z.
  const tones = [o.side, o.side, o.lid, o.base, o.front, o.front].map((t) => new THREE.Color(t));
  const n = cube.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tones[Math.floor((i / n) * 6)]!.toArray(col, i * 3);
  cube.setAttribute('color', new THREE.BufferAttribute(col, 3));
  c.add('body', cube, null, [0, H, 0]);

  // Pips are painted on: a cream dot over a larger ink dot.
  const flat = () => H;
  const pip = (x: number, y: number, r = 5.2) => {
    c.add('flat', spot(flat, x, y, r + 1.9, r + 1.9, 0, 0.25, 1), C.ink);
    c.add('flat', spot(flat, x, y, r, r, 0, 0.6), C.cream);
  };
  const side = (yaw: number, list: readonly P2[]) => c.at([0, 0, 0], [0, yaw, 0], 1, () => list.forEach(([x, y]) => pip(x, y)));
  side(0, [[-19.5, 50], [19.5, 50], [-19.5, 12], [19.5, 12]]);
  side(Math.PI / 2, [[-18, 49], [18, 49], [-18, 31], [18, 31], [-18, 13], [18, 13]]);
  side(-Math.PI / 2, [[-18, 46], [18, 46], [-18, 16], [18, 16]]);
  side(Math.PI, [[-17, 48], [17, 48], [-17, 14], [17, 14], [0, 31]]);

  yield;
  o.face(c);
  c.add('flat', cord([[-17, 57.6, H - 3], [-4, 58.2, H - 3.2], [6, 58.2, H - 3.2]], 1.5, o.shine, { n: 4 }));

  yield;
  // Ribbon around the middle, tied on the lid.
  const [a, b, t] = [H + 0.8, H - 9, H * 2 + 0.8];
  const loop: V3[] = [[-b, -0.2, 0], [-a, 9, 0], [-a, H, 0], [-a, t - 10, 0], [-a + 3, t - 3, 0], [-b, t, 0], [0, t, 0], [b, t, 0], [a - 3, t - 3, 0], [a, t - 10, 0], [a, H, 0], [a, 9, 0], [b, -0.2, 0]];
  c.add('trim', cord(loop, () => 6.4, o.ribbon, { flat: 0.22, sides: 6, n: 20, side: [0, 0, 1] }));
  bow(c, [0, H * 2 + 10, 1], [-0.2, -REST_YAW, 0], 1, o.ribbon, o.fold, 0);
}

const BOXES: readonly Box[] = [
  {
    side: '#EE6496', lid: '#FFB6CE', base: '#D94F86', front: C.pink, shine: '#FFE3EC', ribbon: C.mung, fold: '#EFAE3A',
    face(c) {
      for (const d of [-1, 1]) {
        c.add('flat', ball(12, 6), C.ink, [d * 10, 34.5, H], [0, 0, 0], [4.8, 5.8, 1.8]);
        c.add('flat', ball(8, 5), '#FFFFFF', [d * 10 + 1.5, 37, H + 1.5], [0, 0, 0], [2, 2.1, 0.9]);
        c.add('flat', ball(6, 4), '#FFFFFF', [d * 10 - 1.7, 32.2, H + 1.5], [0, 0, 0], [0.9, 0.9, 0.6]);
        c.add('flat', ball(10, 4), '#FFB9A8', [d * 18.4, 27.6, H], [0, 0, 0], [4.6, 3, 0.9]);
      }
      c.add('flat', puffy((s) => {
        s.moveTo(-5.6, 29);
        s.quadraticCurveTo(0, 27.4, 5.6, 29);
        s.quadraticCurveTo(5, 19.6, 0, 19.6);
        s.quadraticCurveTo(-5, 19.6, -5.6, 29);
      }, 2.6, 0.9), C.ink, [0, 0, H - 1]);
      c.add('flat', ball(8, 5), C.red, [0, 22.4, H + 1.2], [0, 0, 0], [3, 2, 1]);
    },
  },
  {
    side: '#F0A32E', lid: '#FFEFA8', base: '#C97A22', front: '#FFC93C', shine: '#FFFBE0', ribbon: C.red, fold: '#B92F4C',
    face(c) {
      // Two bands of light across the front, and a very satisfied face.
      for (const [x, w] of [[-20, 6], [-4, 12]] as const) {
        c.add('flat', puffy((s) => {
          s.moveTo(x + 14, 57);
          s.lineTo(x + 14 + w, 57);
          s.lineTo(x - 8 + w, 6);
          s.lineTo(x - 8, 6);
        }, 1, 0.3), '#FFE58A', [0, 0, H - 0.6]);
      }
      for (const d of [-1, 1]) {
        c.add('flat', cord([[d * 10 - 5, 34, H + 0.8], [d * 10, 39.6, H + 0.8], [d * 10 + 5, 34, H + 0.8]], 1.6, C.ink, { n: 6 }));
        c.add('flat', ball(10, 4), C.orange, [d * 19, 29, H], [0, 0, 0], [4.6, 3, 1.2]);
      }
      c.add('flat', puffy((s) => {
        s.moveTo(-8, 30);
        s.quadraticCurveTo(0, 28, 8, 30);
        s.quadraticCurveTo(7, 17, 0, 17);
        s.quadraticCurveTo(-7, 17, -8, 30);
      }, 2.6, 0.9), C.ink, [0, 0, H - 0.8]);
      c.add('flat', ball(8, 5), C.red, [0, 21, H + 1.4], [0, 0, 0], [4, 2.6, 1]);
    },
  },
  {
    side: '#3DB3A5', lid: '#BDF3E6', base: '#2F9C92', front: '#55CDBB', shine: '#E4FFF8', ribbon: C.orange, fold: '#D8702A',
    face(c) {
      for (const d of [-1, 1]) {
        c.add('flat', ball(14, 6), C.ink, [d * 10, 36, H], [0, 0, 0], [9.4, 9.8, 1.4]);
        c.add('flat', ball(14, 6), '#FFFFFF', [d * 10, 36, H + 0.8], [0, 0, 0], [7.4, 7.8, 1.6]);
        c.add('flat', ball(8, 5), C.ink, [d * 10 + 0.6, 35.6, H + 2.2], [0, 0, 0], [2.7, 3, 0.9]);
        c.add('flat', cord([[d * 13, 47.6, H + 0.6], [d * 5, 51.4, H + 0.6]], 1.6, C.ink, { n: 1 }));
      }
      c.add('flat', puffy((s) => {
        s.moveTo(-9, 12);
        s.quadraticCurveTo(-10, 24, 0, 24);
        s.quadraticCurveTo(10, 24, 9, 12);
        s.quadraticCurveTo(6, 16, 3, 13);
        s.quadraticCurveTo(0, 10.4, -3, 13);
        s.quadraticCurveTo(-6, 16, -9, 12);
      }, 2.6, 0.9), C.ink, [0, 0, H - 0.8]);
      c.add('flat', ball(8, 5), C.red, [0, 16.6, H + 1.4], [0, 0, 0], [3.6, 2.2, 1]);
      c.add('trim', cord([[-33, 68, H - 2], [-33, 61, H], [-32, 52, H]], (u) => 5.6 * Math.sin(Math.PI * u ** 1.5), '#8FDDF7', { n: 6, sides: 6 }));
    },
  },
];

const LEG = 19;
/** Hip at the origin, toes towards +x. */
function leg(c: Clay): void {
  c.add('trim', cord([[0, 2, 0], [0, 4 - LEG, 0]], 4.2, '#2F9C92', { n: 1, sides: 7 }));
  c.add('trim', ball(10, 6), C.red, [3.6, 5.6 - LEG, 0], [0, 0, 0], [10.4, 5.6, 7]);
  c.add('flat', ball(6, 4), C.cream, [6.4, 8 - LEG, 5.4], [0, 0, 0], [3, 1.8, 1.4]);
}

function glint(c: Clay): void {
  c.add('trim', puffy((s) => {
    s.moveTo(0, 11);
    for (let i = 1; i <= 4; i++) {
      const a = Math.PI / 2 + (i / 4) * TAU;
      s.quadraticCurveTo(Math.cos(a - TAU / 8) * 2.6, Math.sin(a - TAU / 8) * 2.6, Math.cos(a) * 11, Math.sin(a) * 11);
    }
  }, 3, 0.8, 3), '#FFFBE6');
}
const GLINTS = [[-40, 58], [36, 82], [42, 24]] as const;

function parasol(c: Clay): void {
  const RIBS = 10;
  const PER = 3;
  const cols = RIBS * PER;
  const dome = (u: number): P2 => [48 * Math.sin(u * 1.42) / Math.sin(1.42), 93 - 40 * (1 - Math.cos(u * 1.42)) / (1 - Math.cos(1.42))];
  const us = [0.02, 0.25, 0.5, 0.75, 0.94, 1, 0.94, 0.6, 0.06];
  const sag = (j: number) => 1 - Math.abs(((j % PER) / PER) * 2 - 1); // 0 on a rib, 1 between two
  c.add('body', skin(us.length, cols, (i, j, v) => {
    const u = us[i]!;
    const [r, y] = dome(u);
    const s = sag(j) * u * u;
    const a = (j / cols) * TAU;
    const under = i > 5 ? 2.6 : 0;
    v.set(Math.cos(a) * (r - s * 2.4 - under * 0.4), y + s * 5 - under, Math.sin(a) * (r - s * 2.4 - under * 0.4));
  }, (i, j) => {
    const blue = Math.floor(j / PER) % 2 === 0;
    return i >= 5 ? (blue ? '#5FB4D8' : '#EFDDC2') : i === 4 ? C.pink : blue ? '#7CCBEA' : C.cream;
  }));
  for (let k = 0; k < RIBS; k++) {
    const a = (k / RIBS) * TAU;
    const on = (u: number, lift: number): V3 => {
      const [r, y] = dome(u);
      return [Math.cos(a) * (r + lift * u), y + lift, Math.sin(a) * (r + lift * u)];
    };
    c.add('flat', cord([on(0.06, 1), on(0.35, 1), on(0.7, 1), on(1, 0.4)], 1.2, C.ink, { n: 5, sides: 3 }));
    // Painted flowers on the cream panels, the way paper parasols are decorated.
    if (k % 2) {
      const b = a + TAU / RIBS / 2;
      const [r, y] = dome(0.66);
      c.at([Math.cos(b) * (r - 1), y + 1.8, Math.sin(b) * (r - 1)], [0, Math.PI / 2 - b, 0], 1, () => c.at([0, 0, 0], [-0.75, 0, 0], 1, () => {
        for (let p = 0; p < 5; p++) c.add('flat', spot(() => 0.5, Math.cos((p / 5) * TAU) * 3.6, Math.sin((p / 5) * TAU) * 3.6, 2.8), C.pink);
        c.add('flat', spot(() => 1, 0, 0, 2.1), C.mung);
      }));
    }
    if (k % 2 === 0) c.add('flat', cord([[0, 44, 0], [Math.cos(a) * 27, 70, Math.sin(a) * 27]], 1.1, '#8E5A38', { n: 1, sides: 3 }));
  }
  c.add('trim', cord([[0, -4, 0], [0, 88, 0]], 3, C.brown, { n: 1, sides: 6 }));
  c.add('trim', ball(8, 4), C.red, [0, 96, 0], [0, 0, 0], 5.4);
}

export function* createCrates(): Slow<Piece> {
  const root = new THREE.Group();
  const pool = (draw: (c: Clay) => void, max = MAX, c = new Clay()) => {
    draw(c);
    const p = c.pool(max);
    p.show(0);
    root.add(p.root);
    return p;
  };
  const boxes: ReturnType<typeof pool>[] = [];
  for (const o of BOXES) {
    const c = new Clay();
    yield* dice(c, o);
    yield;
    boxes.push(pool(() => {}, MAX, c));
    yield;
  }
  const legs = pool(leg, MAX * 2);
  const glints = pool(glint, MAX * GLINTS.length);
  const used = BOXES.map(() => 0);
  yield;
  const shades = pool(parasol);
  yield;

  // What is remembered about each crate between frames.
  const slots = Array.from({ length: MAX }, () => ({ id: -1, landed: -1, yaw: 0, seen: false, x: 0, at: -9, dir: -1, run: 0, look: 0 }));

  const crate = new THREE.Matrix4();
  const part = new THREE.Matrix4();
  const limb = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3(1, 1, 1);
  const turn = new THREE.Euler(0, 0, 0, 'ZXY');
  const spin = new THREE.Quaternion();
  const move = (m: THREE.Matrix4, x: number, y: number, rx: number, ry: number, rz: number, sx = 1, sy = 1, z = 0): THREE.Matrix4 =>
    m.compose(at.set(x, y, z), spin.setFromEuler(turn.set(rx, ry, rz)), size.set(sx, sy, sx));

  function slotOf(c: Crate): (typeof slots)[number] {
    for (const s of slots) if (s.id === c.id) return s;
    let free = slots[0]!;
    for (const s of slots) if (!s.seen) free = s;
    free.id = c.id;
    free.landed = c.on < 0 ? -1 : -999; // already lying there: no landing to show
    free.yaw = 0;
    free.x = c.x;
    free.at = -9;
    free.run = 0;
    free.dir = -1;
    free.look = REST_YAW;
    return free;
  }

  return {
    root,
    update(t, state: State) {
      for (const s of slots) {
        s.seen = false;
        for (const c of state.crates) if (c.id === s.id) s.seen = true;
        if (!s.seen) s.id = -1;
      }
      let n = 0;
      let open = 0;
      let feet = 0;
      let shining = 0;
      used.fill(0);
      for (const c of state.crates) {
        if (c.age < 0 || n >= MAX) continue;
        const s = slotOf(c);
        s.seen = true;
        n++;
        if (c.age > 960 && Math.floor(c.age / (c.age > 1040 ? 4 : 8)) % 2) continue;
        const beat = t * 2.3 + c.id;
        const box = boxes[c.kind]!;
        const runner = c.kind === 2;
        const up = runner ? LEG : 0;
        if (c.kind === 1) {
          for (let i = 0; i < GLINTS.length; i++) {
            const k = Math.sin(t * 3.6 + i * 2.1 + c.id);
            if (k > 0) glints.set(shining++, move(part, c.x + GLINTS[i]![0], GLINTS[i]![1] - c.y, 0, 0, 0, 0.35 + k * 0.75, 0.35 + k * 0.75, 34));
          }
        }

        if (c.on < 0) {
          s.landed = -1;
          s.yaw = REST_YAW + ((c.age * 0.035) % TAU);
          // Swings from a point high above, like a pendulum.
          move(crate, c.x, 150 - c.y, 0, 0, Math.sin(beat) * 0.13);
          crate.multiply(move(part, 0, -150, 0, 0, 0));
          const grow = Math.min(1, c.age / 14);
          shades.set(open++, move(part, 0, H * 2 + 10 + up, Math.sin(beat * 0.8) * 0.06, -s.yaw * 0.5, Math.sin(beat - 0.9) * 0.07, 0.3 + 0.7 * grow).premultiply(crate));
          if (runner) {
            for (const d of SIDES) legs.set(feet++, move(limb, d * 13, LEG, 0, d < 0 ? Math.PI : 0, Math.sin(t * 5 + d) * 0.3, 1, 1, 6).premultiply(crate));
          }
          crate.multiply(move(part, 0, H + up, Math.sin(beat * 0.9) * 0.2, s.yaw, Math.sin(beat - 0.6) * 0.16));
          box.set(used[c.kind]!++, crate.multiply(move(part, 0, -H, 0, 0, 0)));
          continue;
        }

        if (s.landed === -1) s.landed = c.age;
        const since = c.age - s.landed;
        if (since < 26) {
          // The parasol lets go and drifts off.
          const u = since / 26;
          shades.set(open++, move(part, c.x + u * 46, H * 2 + 10 + up + u * 90 - c.y, 0, -s.yaw * 0.5 + u, -u * 0.9, 1 - u, 1 - u));
        }
        const squash = since < 40 ? Math.exp(-since / 7) * Math.cos(since * 0.55) * 0.28 : 0;
        // Every few seconds it hops to say "open me". The one on legs says nothing of the kind.
        const p = runner ? 1 : (t * 0.42 + c.id * 0.37) % 1;
        const hop = p < 0.16 ? Math.sin((p / 0.16) * Math.PI) : 0;
        const wag = p < 0.16 ? Math.sin((p / 0.16) * TAU * 1.5) * 0.08 : 0;
        const breath = Math.sin(t * 3.4 + c.id) * 0.012;
        // Unwinds the shorter way round from the angle it landed with.
        const rest = runner ? s.look : REST_YAW;
        let left = s.yaw - rest;
        if (left > Math.PI) left -= TAU;
        const yaw = rest + Math.sin(t * 1.3 + c.id) * 0.09 + left * Math.exp(-Math.max(0, since) / 7);
        let bob = hop * 9;
        let lean = wag;
        let shiver = 0;
        if (runner) {
          if (c.x !== s.x) {
            s.dir = c.x > s.x ? 1 : -1;
            s.at = t;
            s.x = c.x;
          }
          s.run += ((t - s.at < 0.08 ? 1 : 0) - s.run) * 0.3;
          s.look += (s.dir * (0.42 + s.run * 0.16) - s.look) * 0.2;
          // Steps follow the distance covered, so the legs stand still whenever the crate does.
          const step = c.x * 0.115;
          for (const d of SIDES) {
            const lift = Math.max(0, Math.cos(step) * d * s.dir) * 7 * s.run;
            legs.set(feet++, move(limb, c.x + d * 13, LEG + lift - c.y, 0, s.dir < 0 ? Math.PI : 0, Math.sin(step) * d * s.run * 0.95, 1, 1, 6));
          }
          bob = up + Math.abs(Math.sin(step)) * 5 * s.run;
          lean = -s.dir * 0.13 * s.run;
          shiver = Math.sin(t * 44) * 0.9 * (1 - s.run);
        }
        move(crate, c.x + shiver, bob - c.y, 0, 0, lean, 1 + squash - breath - hop * 0.03, 1 - squash + breath + hop * 0.05);
        box.set(used[c.kind]!++, crate.multiply(move(part, 0, 0, 0, yaw, 0)));
      }
      for (let k = 0; k < boxes.length; k++) boxes[k]!.show(used[k]!);
      shades.show(open);
      legs.show(feet);
      glints.show(shining);
    },
  };
}
