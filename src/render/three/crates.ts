// Reward crate: a gift-wrapped dice with a face, sailing down on a paper parasol.
// Two instanced models, so six crates cost the same draw calls as one.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Crate, State } from '../../game/types.ts';
import { C } from '../contracts.ts';
import type { Piece } from './kit.ts';
import { Clay, ball, bow, cord, puffy, skin, spot, type P2, type V3 } from './platforms-geo.ts';

const MAX = 6;
const H = 31; // half the size of the dice
const TAU = Math.PI * 2;
const REST_YAW = -0.56; // face to the left, ribbon side to the right, corner to the viewer

function dice(c: Clay): void {
  const cube = new RoundedBoxGeometry(H * 2, H * 2, H * 2, 3, 13);
  // One tone per side: +x, -x, +y, -y, +z, -z.
  const tones = ['#EE6496', '#EE6496', '#FFB6CE', '#D94F86', C.pink, C.pink].map((t) => new THREE.Color(t));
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

  // The face.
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
  c.add('flat', cord([[-17, 57.6, H - 3], [-4, 58.2, H - 3.2], [6, 58.2, H - 3.2]], 1.5, '#FFE3EC', { n: 4 }));

  // Ribbon around the middle, tied on the lid.
  const [a, b, t] = [H + 0.8, H - 9, H * 2 + 0.8];
  const loop: V3[] = [[-b, -0.2, 0], [-a, 9, 0], [-a, H, 0], [-a, t - 10, 0], [-a + 3, t - 3, 0], [-b, t, 0], [0, t, 0], [b, t, 0], [a - 3, t - 3, 0], [a, t - 10, 0], [a, H, 0], [a, 9, 0], [b, -0.2, 0]];
  c.add('trim', cord(loop, () => 6.4, C.mung, { flat: 0.22, sides: 6, n: 20, side: [0, 0, 1] }));
  bow(c, [0, H * 2 + 10, 1], [-0.2, -REST_YAW, 0], 1, C.mung, '#EFAE3A', 0);
}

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

export function createCrates(): Piece {
  const root = new THREE.Group();
  const pool = (draw: (c: Clay) => void) => {
    const c = new Clay();
    draw(c);
    const p = c.pool(MAX);
    p.show(0);
    root.add(p.root);
    return p;
  };
  const boxes = pool(dice);
  const shades = pool(parasol);

  // What is remembered about each crate between frames.
  const slots = Array.from({ length: MAX }, () => ({ id: -1, landed: -1, yaw: 0, seen: false }));

  const crate = new THREE.Matrix4();
  const part = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3(1, 1, 1);
  const turn = new THREE.Euler(0, 0, 0, 'ZXY');
  const spin = new THREE.Quaternion();
  const move = (m: THREE.Matrix4, x: number, y: number, rx: number, ry: number, rz: number, sx = 1, sy = 1): THREE.Matrix4 =>
    m.compose(at.set(x, y, 0), spin.setFromEuler(turn.set(rx, ry, rz)), size.set(sx, sy, sx));

  function slotOf(c: Crate): (typeof slots)[number] {
    for (const s of slots) if (s.id === c.id) return s;
    let free = slots[0]!;
    for (const s of slots) if (!s.seen) free = s;
    free.id = c.id;
    free.landed = c.on < 0 ? -1 : -999; // already lying there: no landing to show
    free.yaw = 0;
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
      for (const c of state.crates) {
        if (c.age < 0 || n >= MAX) continue;
        const s = slotOf(c);
        s.seen = true;
        if (c.age > 960 && Math.floor(c.age / (c.age > 1040 ? 4 : 8)) % 2) continue;
        const beat = t * 2.3 + c.id;

        if (c.on < 0) {
          s.landed = -1;
          s.yaw = REST_YAW + ((c.age * 0.035) % TAU);
          // Swings from a point high above, like a pendulum.
          move(crate, c.x, 150 - c.y, 0, 0, Math.sin(beat) * 0.13);
          crate.multiply(move(part, 0, -150, 0, 0, 0));
          const grow = Math.min(1, c.age / 14);
          shades.set(open++, move(part, 0, H * 2 + 10, Math.sin(beat * 0.8) * 0.06, -s.yaw * 0.5, Math.sin(beat - 0.9) * 0.07, 0.3 + 0.7 * grow).premultiply(crate));
          crate.multiply(move(part, 0, H, Math.sin(beat * 0.9) * 0.2, s.yaw, Math.sin(beat - 0.6) * 0.16));
          boxes.set(n++, crate.multiply(move(part, 0, -H, 0, 0, 0)));
          continue;
        }

        if (s.landed === -1) s.landed = c.age;
        const since = c.age - s.landed;
        if (since < 26) {
          // The parasol lets go and drifts off.
          const u = since / 26;
          shades.set(open++, move(part, c.x + u * 46, H * 2 + 10 + u * 90 - c.y, 0, -s.yaw * 0.5 + u, -u * 0.9, 1 - u, 1 - u));
        }
        const squash = since < 40 ? Math.exp(-since / 7) * Math.cos(since * 0.55) * 0.28 : 0;
        // Every few seconds it hops to say "open me".
        const p = (t * 0.42 + c.id * 0.37) % 1;
        const hop = p < 0.16 ? Math.sin((p / 0.16) * Math.PI) : 0;
        const wag = p < 0.16 ? Math.sin((p / 0.16) * TAU * 1.5) * 0.08 : 0;
        const breath = Math.sin(t * 3.4 + c.id) * 0.012;
        // Unwinds the shorter way round from the angle it landed with.
        let left = s.yaw - REST_YAW;
        if (left > Math.PI) left -= TAU;
        const yaw = REST_YAW + Math.sin(t * 1.3 + c.id) * 0.09 + left * Math.exp(-Math.max(0, since) / 7);
        move(crate, c.x, hop * 9 - c.y, 0, 0, wag, 1 + squash - breath - hop * 0.03, 1 - squash + breath + hop * 0.05);
        boxes.set(n++, crate.multiply(move(part, 0, 0, 0, yaw, 0)));
      }
      boxes.show(n);
      shades.show(open);
    },
  };
}
