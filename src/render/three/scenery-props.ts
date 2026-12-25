// The things standing in the landscape. Each one stands on (0, 0, 0), y up, front towards +z.

import * as THREE from 'three';
import { rng } from '../stage/kit.ts';
import type { House } from '../stage/village.ts';
import type { Batch, V3 } from './scenery-batch.ts';

const FLAT = { ink: 0 } as const;
const THIN = { ink: 0.6 } as const;
const TAU = Math.PI * 2;

// ---- village ----

/** Tube house, about 34 wide and 25 per floor. */
export function house(b: Batch, h: House): void {
  const { w, floors } = h;
  const fh = w * 0.74;
  const top = floors * fh;
  const d = w * 1.5;
  const f = d / 2; // front face
  b.box([0, top / 2, 0], [w, top, d], h.wall);
  if (h.roof === 'tank') {
    b.box([0, top + 1.4, 0], [w * 1.1, w * 0.12, d * 1.06], h.trim, THIN);
    b.cyl([w * 0.18, top + w * 0.2, f * 0.3], w * 0.2, w * 0.2, w * 0.34, '#D6E2F0', 10);
    b.ball([w * 0.18, top + w * 0.54, f * 0.3], [w * 0.2, w * 0.08, w * 0.2], '#EAF1F9', 0, FLAT);
    b.bar([-w * 0.3, top, 0], [-w * 0.3, top + w * 0.6, 0], 0.8, '#B8B0D4', 4, FLAT);
    b.box([-w * 0.3, top + w * 0.5, 0], [w * 0.3, 1.2, 1.2], '#B8B0D4', FLAT);
  } else if (h.roof === 'gable') {
    b.at([0, top, 0], [0, 0, 0], [1, 1, 1], () => {
      const g = new THREE.CylinderGeometry(w * 0.66, w * 0.66, d * 1.12, 3, 1);
      g.rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, w * 0.3, 0).scale(1, 0.72, 1);
      b.add(g.toNonIndexed(), h.trim);
    });
    b.ball([0, top + w * 0.24, f * 1.12], [w * 0.09, w * 0.09, 1], '#FFFDF6', 0, FLAT);
  } else if (h.roof === 'garden') {
    b.box([0, top + 1.4, 0], [w * 1.1, w * 0.12, d * 1.06], h.trim, THIN);
    for (const [x, z, r] of [[-0.28, 0.32, 0.24], [0.08, 0.36, 0.3], [0.34, 0.24, 0.2], [0, -0.2, 0.32]] as const) b.ball([x * w, top + w * 0.2, z * d], w * r, x > 0.2 ? '#A4DFAE' : '#8CD3A0', 0);
    for (const x of [-0.2, 0.14, 0.36]) b.ball([x * w, top + w * 0.4, d * 0.44], w * 0.07, '#FF9DBB', 0, FLAT);
  } else if (h.roof === 'arch') {
    const g = new THREE.CylinderGeometry(w * 0.5, w * 0.5, d, 12, 1);
    g.rotateX(Math.PI / 2);
    b.at([0, top, 0], [0, 0, 0], [1, 0.8, 1], () => b.add(g, h.wall));
    b.ball([0, top + w * 0.12, f], [w * 0.13, w * 0.13, 1.5], '#FFFDF6', 0, THIN);
  } else {
    b.box([0, top + w * 0.12, 0], [w * 1.22, w * 0.1, d * 1.16], h.trim, THIN, [0.16, 0, 0]);
  }
  // Ground floor: door under a striped awning.
  b.box([0, fh * 0.35, f], [w * 0.6, fh * 0.7, 1.6], h.door, THIN);
  for (let i = 0; i < 3; i++) b.box([(i - 1) * w * 0.35, fh * 0.82, f + w * 0.12], [w * 0.35, w * 0.06, w * 0.34], i % 2 ? '#FFFDF6' : h.trim, i % 2 ? FLAT : THIN, [0.5, 0, 0]);
  for (let i = 1; i < floors; i++) {
    const y = i * fh;
    const pane = i % 2 ? '#BFE6F6' : '#FFF0B8';
    const lit = { ink: 0, glow: (i * 3 + floors) % 5 === 1 ? 0.12 : 1 }; // somebody is already asleep
    if (h.win === 'round') b.ball([0, y + fh * 0.5, f], [fh * 0.28, fh * 0.28, 1.6], pane, 0, lit);
    else b.box([0, y + fh * 0.48, f], [h.win === 'wide' ? w * 0.68 : w * 0.4, fh * 0.58, 1.6], pane, lit);
    if (h.win === 'shutter') for (const s of [-1, 1]) b.box([s * w * 0.3, y + fh * 0.48, f + 0.6], [w * 0.17, fh * 0.6, 1.8], h.door, FLAT);
    for (const s of [-1, 1]) b.box([(s * w) / 2, y + fh * 0.5, f * 0.2], [1.4, fh * 0.5, d * 0.24], pane, lit);
    // Balcony with a rail, every other one with plants.
    b.box([0, y + fh * 0.04, f + w * 0.12], [w * 1.12, fh * 0.1, w * 0.3], '#FFFDF6', THIN);
    b.box([0, y + fh * 0.26, f + w * 0.26], [w * 1.1, fh * 0.05, 1.2], h.trim, FLAT);
    if ((i + floors) % 2 === 0) for (const x of [-0.36, -0.1, 0.18, 0.4]) b.ball([x * w, y + fh * 0.2, f + w * 0.2], w * 0.11, x > 0 ? '#8FD39A' : '#FFB3C6', 0, FLAT);
  }
}

/** Leaf shape along +x: a squashed ball, bent down and notched like a palm frond. */
function leaf(len: number, w: number, bend: number, notch: number): THREE.BufferGeometry {
  const g = notch ? new THREE.SphereGeometry(1, 4, 9) : new THREE.SphereGeometry(1, 4, 4);
  g.rotateZ(-Math.PI / 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getX(i) + 1) / 2;
    const k = notch && Math.round(t * 9 + 0.3) % 2 ? 1 - notch : 1;
    p.setXYZ(i, t * len, p.getY(i) * w * 0.16 - bend * t * t * len + 0.18 * t * len, p.getZ(i) * w * k);
  }
  g.computeVertexNormals();
  return g;
}

const FROND = leaf(1, 0.17, 0.72, 0.42);
const BLADE = leaf(1, 0.13, 0.3, 0);

export function coconut(b: Batch, h: number, lean: number, seed: number): void {
  const rnd = rng(seed);
  const r = h * 0.035;
  const pts: V3[] = [0, 0.33, 0.66, 1].map((t): V3 => [lean * t * t, h * t - (t ? 0 : 6), lean * 0.2 * t]);
  b.tube(pts, r, '#E3C4A4', 6, 6);
  for (let i = 1; i < 6; i++) { const t = i / 6; b.cyl([lean * t * t, h * t, lean * 0.2 * t], r * 1.2, r * 1.2, r * 0.5, '#CFA988', 6, FLAT); }
  b.at([lean, h, lean * 0.2], [0, 0, 0], 1, () => {
    const L = h * 0.52;
    const sway = (x: number): number => x * x * h * 0.045;
    for (let i = 0; i < 7; i++) b.at([0, 0, 0], [0, (i / 7) * TAU + rnd(-0.15, 0.15), rnd(-0.1, 0.3)], L * rnd(0.88, 1.06), () => b.add(FROND, i % 2 ? '#8CD3A0' : '#A8E2B0', { sway }));
    for (const a of [0.2, 1.6, 3]) b.ball([Math.cos(a) * r * 1.5, -r * 0.9, Math.sin(a) * r * 1.5], r * 1.25, '#F2C78E', 0);
  });
}

/** Candy-floss cone planted like a tree. */
export function flossTree(b: Batch, h: number, color: string, light: string): void {
  b.cyl([0, -4, 0], h * 0.025, h * 0.12, h * 0.52, '#FFF3DA', 10);
  const y = h * 0.66;
  b.ball([0, y, 0], [h * 0.27, h * 0.25, h * 0.25], color, 1, { sway: h * 0.01 });
  b.ball([-h * 0.15, y - h * 0.05, h * 0.08], h * 0.17, light, 1, { sway: h * 0.01 });
  b.ball([h * 0.14, y + h * 0.08, h * 0.06], h * 0.18, light, 1, { sway: h * 0.01 });
  b.ball([0, y + h * 0.2, 0], h * 0.17, color, 1, { sway: h * 0.01 });
}

/** Candy-floss hill: one big mound with puffs along its skyline and at its foot. */
export function floss(b: Batch, w: number, h: number, color: string, light: string, seed: number): void {
  const rnd = rng(seed);
  b.dome([0, 0, 0], [w * 0.42, h, w * 0.3], color, 2);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.05 + 0.15 * i);
    const r = w * rnd(0.1, 0.145);
    b.ball([Math.cos(a) * w * 0.38, Math.sin(a) * h * 0.92, w * 0.03], [r, r * 0.92, r], i % 3 ? color : light, 1);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 3 - 0.5) * 2;
    b.dome([a * w * 0.32, 0, w * 0.26], [w * rnd(0.14, 0.19), h * rnd(0.34, 0.52), w * 0.12], light, 1);
  }
}

/** Rice terraces: wobbly discs stacked like a cake, each step flooded with sky. */
export function terrace(b: Batch, r: number, h: number, colors: readonly string[], seed: number): void {
  const n = colors.length;
  colors.forEach((c, i) => {
    const k = r * (1 - (i / n) * 0.82);
    const y = (h * i) / n;
    const step = h / n;
    const wobble = (scale: number): THREE.BufferGeometry => {
      const g = new THREE.CylinderGeometry(k * 0.97 * scale, k * scale, step, 26, 1);
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j);
        const z = p.getZ(j);
        const a = Math.atan2(z, x);
        const q = 1 + 0.1 * Math.sin(a * 3 + seed + i * 0.5) + 0.05 * Math.sin(a * 7 + seed * 2 + i);
        p.setXYZ(j, x * q + i * r * 0.03 * Math.sin(seed), p.getY(j), z * q * 0.62);
      }
      return g;
    };
    b.at([0, y + step / 2, 0], [0, 0, 0], 1, () => b.add(wobble(1), c));
    if (i < n - 1) b.at([0, y + step / 2 + 1.5, 0], [0, 0, 0], 1, () => b.add(wobble(0.94), i % 2 ? '#D9F1F2' : '#EAF7DC', FLAT));
  });
  // Rows of seedlings on the lower steps.
  const rnd = rng(seed * 31 + 7);
  for (let i = 0; i < 10; i++) {
    const s = i % 2;
    const a = rnd(0.25, 2.9);
    const k = r * (1 - ((s + 0.5) / n) * 0.82) * 0.88;
    b.at([Math.cos(a) * k, (h * (s + 1)) / n, Math.sin(a) * k * 0.62], [0, 0, 0], r * 0.035, () => b.add(new THREE.ConeGeometry(0.5, 1.6, 4).translate(0, 0.8, 0), '#8CD3A0', FLAT));
  }
}

/** Outlines for `lathe` run from the bottom up. */
export function haystack(b: Batch, s: number): void {
  b.lathe([[0.58, 0], [0.64, 0.24], [0.56, 0.62], [0.36, 0.94], [0.1, 1.06], [0.07, 1.16], [0, 1.22]].map(([x, y]) => [x! * s, y! * s] as const), '#FFE2A0', 14);
  b.lathe([[0.5, 0.6], [0.58, 0.66], [0.4, 0.95], [0.12, 1.08], [0.07, 1.14]].map(([x, y]) => [x! * s * 1.03, y! * s] as const), '#F6BE7C', 14, FLAT);
}

/** Water buffalo with a boy in a conical hat, about 60 long. */
export function buffalo(b: Batch): void {
  const skin = '#A79CCB';
  for (const [x, z] of [[-15, -7], [-15, 7], [13, -7], [13, 7]] as const) b.cyl([x, 0, z], 4, 4.6, 16, skin, 7);
  b.ball([-1, 24, 0], [25, 14, 13], '#B4A9D6', 1);
  b.ball([28, 28, 0], [11, 10, 9], '#B4A9D6', 1);
  b.ball([36, 24, 0], [7, 6, 7.4], '#F3D3DD', 1);
  for (const z of [-1, 1]) {
    b.tube([[26, 35, z * 5], [24, 41, z * 15], [30, 49, z * 15]], 2.4, '#EDE4F7', 5, 5);
    b.ball([24, 32, z * 11], [3, 3, 6], skin, 0);
    b.ball([34, 32, z * 6.5], 1.5, '#6E6596', 0, FLAT);
  }
  b.tube([[-25, 28, 0], [-33, 24, 0], [-32, 12, 0]], 1.6, skin, 5, 5);
  b.ball([-4, 42, 0], [8, 10, 8], '#FF9DBB', 1);
  b.ball([-3, 56, 0], 7, '#FFE3CF', 1);
  b.at([-3, 59, 0], [0, 0, 0.12], 1, () => b.add(new THREE.ConeGeometry(15, 12, 14).translate(0, 5, 0), '#FFEFB5'));
}

// ---- lake ----

function ripple(b: Batch, r: number): void {
  for (const [k, w] of [[1.12, 0.05], [1.36, 0.03]] as const) b.at([0, 1.5, 0], [-Math.PI / 2, 0, 0], 1, () => b.add(new THREE.RingGeometry(r * k, r * (k + w), 30), '#FFFFFF', FLAT));
}

function shine(b: Batch, r0: number, r1: number, y0: number, y1: number, a: number, span: number): void {
  b.at([0, (y0 + y1) / 2, 0], [0, 0, 0], 1, () => b.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 3, 1, true, a, span), '#FFFFFF', FLAT));
}

/** Glass of "chè ba màu": beans, mung paste, pandan jelly, coconut milk, crushed ice. */
export function cheBaMau(b: Batch): void {
  const rnd = rng(3);
  const rad = (y: number): number => 56 + (y / 262) * 20;
  ripple(b, 62);
  b.cyl([0, -20, 0], 60, 58, 34, '#DCEFF9', 26);
  for (const [y0, y1, c] of [[14, 74, '#E98C96'], [74, 140, '#FFDD80'], [140, 208, '#A4DC8E'], [208, 262, '#FFFDF6']] as const) b.cyl([0, y0, 0], rad(y0), rad(y1), y1 - y0, c, 26, {});
  for (let i = 0; i < 17; i++) {
    const a = (i % 9) * 0.42 - 1.7 + (i > 8 ? 0.2 : 0);
    const y = i > 8 ? 56 : 30;
    b.at([Math.sin(a) * rad(y), y + rnd(-3, 3), Math.cos(a) * rad(y)], [0, a, rnd(-0.5, 0.5)], [11, 7, 4], () => b.ball([0, 0, 0], 1, '#C9606F', 0, FLAT));
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 0.32 - 1.76;
    const y = 160 + (i % 3) * 14;
    if (Math.abs(a) < 0.55) continue; // room for the face
    b.at([Math.sin(a) * rad(y), y, Math.cos(a) * rad(y)], [0, a, rnd(-0.9, 0.9)], [12, 4.4, 4], () => b.ball([0, 0, 0], 1, '#7CC47A', 0, FLAT));
  }
  b.at([0, 262, 0], [Math.PI / 2, 0, 0], 1, () => b.add(new THREE.TorusGeometry(77, 4.5, 7, 30), '#EAF6FD'));
  for (const [x, y, z, r] of [[0, 276, 0, 58], [-42, 272, 18, 34], [40, 274, 20, 36], [8, 270, 40, 34], [-20, 300, 8, 34], [26, 304, 4, 32]] as const) b.ball([x, y, z], [r, r * 0.8, r], x > 20 ? '#EAF4FC' : '#FFFFFF', 1);
  b.ball([2, 318, 8], [38, 14, 34], '#FFF1C9', 1);
  b.ball([22, 306, 34], [12, 20, 10], '#FFF1C9', 0);
  b.ball([-6, 342, 8], 17, '#F58AA2', 1);
  b.tube([[-6, 356, 8], [-2, 374, 8], [12, 384, 6]], 1.8, '#A9C98A', 4, 5);
  for (let i = 0; i < 8; i++) { const t = i / 8; b.bar([34 + t * 40, 280 + t * 150, -20], [34 + (t + 0.125) * 40, 280 + (t + 0.125) * 150, -20], 9, i % 2 ? '#FFFFFF' : '#FF9DBB', 9); }
  b.bar([-40, 270, -14], [-74, 390, -20], 4.6, '#D8DDEE', 7);
  b.ball([-79, 410, -21], [15, 25, 6], '#E6EAF6', 1);
  shine(b, 58, 76, 30, 248, -0.95, 0.17);
  shine(b, 70, 76.5, 176, 246, 0.95, 0.09);
}

/** Footed glass of "sương sa hạt lựu". */
export function suongSa(b: Batch): void {
  const rnd = rng(8);
  ripple(b, 52);
  b.lathe([[0, 14], [10, 15], [10, 88], [16, 98], [0, 98]], '#E4F2FA', 12);
  b.lathe([[50, -4], [48, 6], [18, 14], [0, 16]], '#EAF6FD', 22);
  b.lathe([[0, 94], [34, 102], [62, 128], [80, 170], [87, 214]], '#FFD9E2', 26);
  b.lathe([[87, 214], [90, 264], [0, 264]], '#FFFDF6', 26);
  const rad = (y: number): number => 87 * Math.sqrt(Math.max(0, 1 - ((214 - y) / 122) ** 2));
  for (let i = 0; i < 26; i++) {
    const a = rnd(-1.5, 1.5);
    const y = rnd(116, 204);
    const r = rad(y) - 2;
    b.ball([Math.sin(a) * r, y, Math.cos(a) * r], 9.5, i % 4 ? '#EE7A90' : '#A4DC8E', 0, FLAT);
  }
  b.at([0, 264, 0], [Math.PI / 2, 0, 0], 1, () => b.add(new THREE.TorusGeometry(90, 4.5, 7, 30), '#EAF6FD'));
  for (const [x, y, z, r] of [[0, 274, 0, 62], [-46, 272, 14, 34], [44, 274, 16, 36], [4, 296, 4, 38]] as const) b.ball([x, y, z], [r, r * 0.76, r], '#FFFFFF', 1);
  for (const [x, y, z, r, c] of [[-44, 306, 24, 0.4, '#A4DC8E'], [34, 316, 30, -0.5, '#FFA3B8'], [-6, 330, 20, 0.8, '#A9DCF2'], [58, 290, 34, 0.3, '#CDB2F4'], [-16, 296, 52, -0.3, '#FFD98A']] as const) b.box([x, y, z], [25, 25, 25], c, {}, [r, r * 2, r * 0.7]);
  b.tube([[-22, 260, -10], [-40, 350, -16], [-46, 366, -16], [-82, 382, -16]], 7.5, '#A8DCF0', 12, 8);
  // Star-fruit slice on the rim.
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU + Math.PI / 2; const q = i % 2 ? 17 : 36; s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); }
  b.at([80, 280, 22], [0, 0.4, -0.3], 1, () => { b.add(new THREE.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false }), '#FFDF76'); b.ball([0, 0, 9], [12, 12, 1.5], '#FFF3BF', 0, FLAT); });
  shine(b, 82, 88.5, 176, 214, -0.95, 0.2);
  shine(b, 88.5, 91, 216, 256, -0.95, 0.2);
}

/** Bowl of "chè trôi nước". */
export function troiNuoc(b: Batch): void {
  ripple(b, 90);
  b.lathe([[0, -8], [50, -8], [52, 6], [96, 34], [118, 66], [124, 92], [116, 92], [108, 76]], '#CFE3FA', 28);
  b.lathe([[97.5, 34], [119, 65], [121, 72], [98.5, 40]], '#8FB4E8', 28, FLAT);
  for (let i = 0; i < 7; i++) { const a = i * 0.46 - 1.38; b.ball([Math.sin(a) * 74, 20, Math.cos(a) * 74], [8, 8, 4], '#8FB4E8', 0, FLAT); }
  b.cyl([0, 76, 0], 112, 114, 6, '#F6C77F', 28, FLAT);
  for (const [x, z, r] of [[-54, -8, 38], [56, -12, 37], [2, 26, 42]] as const) b.ball([x, 92, z], [r, r * 0.86, r], '#FFFFFF', 2);
  for (const [x, y, z] of [[-6, 127, 30], [8, 128, 24], [-58, 124, -4], [60, 123, -10], [50, 122, -4]] as const) b.ball([x, y, z], [4.4, 2, 3], '#FFE3A0', 0, FLAT);
}

/** Bamboo steamers with buns. */
export function steamer(b: Batch): void {
  ripple(b, 104);
  for (const y of [-14, 58]) {
    b.cyl([0, y, 0], 104, 104, 58, '#F5D49B', 22);
    b.cyl([0, y + 56, 0], 111, 111, 14, '#FBE6BE', 22);
    b.cyl([0, y + 22, 0], 106, 106, 7, '#E6B871', 22, FLAT);
    for (let i = 0; i < 15; i++) { const a = i * 0.21 - 1.47; b.box([Math.sin(a) * 105, y + 28, Math.cos(a) * 105], [3, 52, 2], '#E6B871', FLAT, [0, a, 0]); }
  }
  for (const [x, z, r] of [[-54, -10, 42], [56, -14, 43], [0, 34, 48], [4, -56, 40]] as const) {
    b.ball([x, 132, z], [r, r * 0.88, r], '#FFFFFF', z > 0 ? 2 : 1);
    b.ball([x, 132 + r * 0.86, z], [r * 0.26, r * 0.18, r * 0.26], '#FFF6E4', 0, THIN);
    for (let i = 0; i < 5; i++) { const a = i * 0.5 - 1; b.at([x, 132, z], [0, a, 0], 1, () => b.tube([[0, r * 0.86, r * 0.22], [0, r * 0.8, r * 0.46], [0, r * 0.62, r * 0.7]], 1.8, '#E8DDEE', 3, 4, FLAT)); }
  }
}

/** Young coconut with a straw. */
export function coconutCup(b: Batch): void {
  ripple(b, 70);
  b.lathe([[0, -8], [44, -6], [76, 34], [88, 78], [80, 116], [66, 136]], '#A9DE98', 26);
  b.lathe([[66, 136], [58, 138], [50, 126], [0, 126]], '#FFFFFF', 26);
  b.cyl([0, 124, 0], 50, 50, 4, '#DFF3F1', 22, FLAT);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ball([-14 + Math.cos(a) * 13, 136, 16 + Math.sin(a) * 13], [9, 4, 9], '#FFE07A', 0, THIN); }
  b.ball([-14, 139, 16], 6, '#FF9A4D', 0, FLAT);
  b.bar([18, 126, -6], [44, 226, -10], 6.5, '#C9A6F0', 8);
  b.bar([44, 226, -10], [78, 238, -8], 6.5, '#C9A6F0', 8);
}

export function pad(b: Batch, r: number, turn: number, color = '#A3DBAE'): void {
  const g = new THREE.CylinderGeometry(r, r * 0.94, 5, 20, 1, false, 0, TAU - 0.55);
  b.at([0, 3, 0], [0, turn, 0], 1, () => {
    b.add(g, color);
    for (let i = 0; i < 4; i++) { const a = 0.5 + i * 1.25; b.at([Math.sin(a) * r * 0.5, 3, Math.cos(a) * r * 0.5], [0, a, 0], [r * 0.03, 1, r * 0.72], () => b.box([0, 0, 0], [1, 1, 1], '#D6F1D6', FLAT)); }
  });
}

const PETAL = ((): THREE.BufferGeometry => {
  const g = new THREE.SphereGeometry(1, 4, 5);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2;
    const w = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) ** 0.8;
    const n = Math.hypot(p.getX(i), p.getZ(i)) || 1;
    p.setXYZ(i, (p.getX(i) / n) * w * 0.34 * Math.min(1, n * 9), t, (p.getZ(i) / n) * w * 0.1 * Math.min(1, n * 9) + t * t * 0.18);
  }
  g.computeVertexNormals();
  return g;
})();

/** Lotus on a stalk `h` high; `open` 0 is a bud. */
export function lotus(b: Batch, h: number, s: number, open: number, turn = 0): void {
  const sway = { sway: 5 };
  if (h > 20) b.tube([[0, -6, 0], [h * 0.05, h * 0.5, 0], [0, h, 0]], 3.6, '#95CF9C', 5, 6, { sway: (_x, y) => (y / h) * 5 });
  b.at([0, h, 0], [0, turn, 0], 1, () => {
    const rows = open ? [[8, 1.05, 1.16, '#FF9FC2'], [6, 0.66, 1.1, '#FFB4CF'], [4, 0.3, 0.92, '#FFD3E1']] as const : [[5, 0.16, 1.1, '#FFA9C8'], [3, 0.08, 1.2, '#FFC4D8']] as const;
    rows.forEach(([n, tilt, len, c], k) => {
      for (let i = 0; i < n; i++) b.at([0, 0, 0], [tilt, ((i + k * 0.5) / n) * TAU, 0], s * len, () => b.add(PETAL, c, sway));
    });
    if (open) b.cyl([0, s * 0.1, 0], s * 0.12, s * 0.2, s * 0.34, '#FFE07A', 10, sway);
  });
}

/** Lotus leaf held up like a parasol. */
export function parasol(b: Batch, h: number, r: number, tilt: number, color = '#94D4A4'): void {
  b.tube([[0, -6, 0], [h * 0.06, h * 0.5, 0], [0, h, 0]], 4, '#95CF9C', 5, 6);
  const g = new THREE.CylinderGeometry(r, r * 0.12, r * 0.26, 16, 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const q = Math.hypot(p.getX(i), p.getZ(i)) / r;
    p.setY(i, p.getY(i) + Math.sin(a * 5) * r * 0.06 * q * q);
    if (p.getY(i) > r * 0.06 && q < 0.3) p.setY(i, -r * 0.02);
  }
  g.computeVertexNormals();
  b.at([0, h, 0], [tilt, 0, tilt * 0.6], 1, () => b.add(g, color));
}

export function bamboo(b: Batch, stalks: readonly (readonly [x: number, z: number, h: number, lean: number])[], seed: number): void {
  const rnd = rng(seed);
  stalks.forEach(([x, z, h, lean], i) => {
    const at = (t: number): V3 => [x + lean * t * t, h * t, z];
    b.tube([at(0), at(0.35), at(0.7), at(1)], 9, i % 2 ? '#A6DCA4' : '#BCE5A6', 7, 6);
    const n = Math.round(h / 62);
    for (let k = 1; k <= n; k++) {
      const p = at((k - 0.35) / n);
      b.cyl(p, 11.5, 11.5, 5, '#E3F1BE', 6, FLAT);
      if (k < n * 0.42) continue;
      for (let j = 0; j < 3; j++) b.at(p, [0, rnd(0, TAU), rnd(-0.2, 0.7)], rnd(52, 78), () => b.add(BLADE, j % 2 ? '#8FD1A0' : '#A8DFAE', { ink: 0.7, sway: (q) => q * 6 }));
    }
    for (let j = 0; j < 6; j++) b.at(at(1), [0, (j / 6) * TAU, rnd(0.2, 1)], rnd(56, 80), () => b.add(BLADE, j % 2 ? '#8FD1A0' : '#A8DFAE', { ink: 0.7, sway: (q) => q * 6 }));
  });
}

const PARTY = ['#FFA9C0', '#FFDB7C', '#A4DC8E', '#9AD6EE', '#CDB2F4'];

/** Rope from p to q hung with cracker flags or silk lanterns. */
export function garland(b: Batch, p: V3, q: V3, drop: number, kind: 'flag' | 'lantern', gap: number): void {
  const at = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - drop * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
  b.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 1.6, '#C9B9DE', 14, 4, FLAT);
  const n = Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / gap);
  const turn = Math.atan2(p[2] - q[2], q[0] - p[0]);
  for (let i = 1; i < n; i++) {
    const c = PARTY[i % 5]!;
    b.at(at(i / n), [0, turn, 0], 1, () => {
      if (kind === 'flag') {
        const g = new THREE.CylinderGeometry(gap * 0.4, gap * 0.4, 3, 3, 1);
        g.rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 1.25, 1).translate(0, -gap * 0.24, 0);
        b.add(g.toNonIndexed(), c, { ink: 0.8, sway: (_x, y) => -y * 0.1 });
        return;
      }
      const s = { sway: 4 };
      const tall = i % 2 ? 1 : 1.35;
      b.bar([0, 0, 0], [0, -18, 0], 1.2, '#C9B9DE', 4, { ink: 0, ...s });
      b.ball([0, -18 - 22 * tall, 0], [i % 2 ? 27 : 21, 22 * tall, i % 2 ? 27 : 21], c, 1, { sway: 4, glow: 0.85 });
      b.cyl([0, -22, 0], 9, 9, 6, '#FFE9B5', 8, s);
      b.cyl([0, -24 - 44 * tall, 0], 9, 9, 6, '#FFE9B5', 8, s);
      b.cyl([0, -48 - 44 * tall, 0], 1.5, 4, 24, '#FFA9C0', 5, { ink: 0, ...s });
    });
  }
}
