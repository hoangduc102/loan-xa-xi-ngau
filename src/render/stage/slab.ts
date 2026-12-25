// Main platform: a giant slice of "bánh da lợn", asleep.

import { C, INK_W } from '../contracts.ts';
import { Art, bakeSticker, box, circle, ell, lines, rng, smooth, type G, type P, type Sprite } from './kit.ts';

const HALF = 620;
const TOP = INK_W / 2; // the ink starts exactly at y = 0

const GREENS = ['#96D672', '#8ACD66', '#7FC45F', '#76BE5B'];
const YELLOWS = ['#FFE27C', '#FFDA66', '#FFD258'];
const EDGES = [22, 41, 60, 79, 98, 117]; // layer boundaries, before the sag

const DRIPS: readonly P[] = [[-548, 15], [-505, 27], [-338, 20], [-126, 13], [-84, 25], [152, 18], [318, 29], [362, 12], [540, 22]];

const sag = (x: number): number => 15 * (1 - (x / HALF) ** 2) + 3.4 * Math.sin(x * 0.019 + 1);

function bottom(x: number): number {
  let y = 128 + sag(x);
  for (const [dx, len] of DRIPS) {
    const d = Math.min(1, Math.max(0, (Math.abs(x - dx) / 19 - 0.18) / 0.82));
    y += len * (1 - d * d * (3 - 2 * d)); // round tip, soft shoulders
  }
  return y;
}

const edge = (i: number, x: number): number =>
  EDGES[i]! + sag(x) * ((i + 1) / 7) + 3.1 * Math.sin(x * (0.021 + i * 0.0023) + i * 2.1) + 1.4 * Math.sin(x * 0.057 + i);

function outline(g: G): void {
  g.moveTo(-HALF + 20, TOP);
  g.lineTo(HALF - 20, TOP);
  g.quadraticCurveTo(HALF - 1, TOP, HALF, 20);
  // The sides are pinched a little where two layers meet.
  for (let i = 0; i < 5; i++) g.quadraticCurveTo(HALF + 3, EDGES[i]! + 9, HALF - 3 - i * 0.6, EDGES[i + 1]!);
  g.quadraticCurveTo(HALF - 4, bottom(HALF - 26), HALF - 28, bottom(HALF - 28));
  for (let x = HALF - 30; x >= -HALF + 28; x -= 3) g.lineTo(x, bottom(x));
  g.quadraticCurveTo(-HALF + 4, bottom(-HALF + 26), -HALF + 6, EDGES[5]!);
  for (let i = 4; i >= 0; i--) g.quadraticCurveTo(-HALF - 3, EDGES[i]! + 9, -HALF + 3 + i * 0.6 - 3, i ? EDGES[i]! : 20);
  g.quadraticCurveTo(-HALF + 1, TOP, -HALF + 20, TOP);
  g.closePath();
}

function wave(i: number, dy = 0): P[] {
  const pts: P[] = [];
  for (let x = -HALF - 12; x <= HALF + 12; x += 14) pts.push([x, edge(i, x) + dy]);
  return pts;
}

function layers(a: Art): void {
  const g = a.g;
  const rnd = rng(11);
  // Painted from the bottom layer up, each one overlapping the next.
  for (let i = 6; i >= 0; i--) {
    const green = i % 2 === 0;
    const color = (green ? GREENS : YELLOWS)[i >> 1]!;
    const deep = green ? '#5FAE50' : '#F0B23E';
    const pale = green ? '#B9E894' : '#FFF0AE';
    if (i === 6) {
      a.fill(color, () => box(g, -700, 90, 1400, 120));
    } else {
      const lower = wave(i);
      const band = (dy: number) => () => {
        lines(g, wave(i, dy));
        g.lineTo(HALF + 20, -10);
        g.lineTo(-HALF - 20, -10);
        g.closePath();
      };
      a.fill(deep, band(1.6)); // thin dark seam under the layer
      a.fill(color, band(0));
      a.line(pale, 2.6, () => smooth(g, lower.map(([x, y]): P => [x, y - 4.6])), 0.55);
    }
    // Bubbles and mung specks trapped in the jelly.
    for (let n = 0; n < 26; n++) {
      const x = rnd(-600, 600);
      const y = (i ? edge(i - 1, x) : 6) + rnd(6, 13);
      if (Math.abs(x) < 98 && i > 1 && i < 6) continue; // keep the face clean
      if (green) a.fill('#D6F5BC', () => ell(g, x, y, rnd(1.4, 3), rnd(1.2, 2.2)), 0.8);
      else a.fill('#F5B93F', () => ell(g, x, y, rnd(1.5, 2.8), 1.3, rnd(-0.6, 0.6)), 0.7);
    }
  }
}

/** Coconut-milk glaze: the shiny strip right under the walking line. */
function glaze(a: Art): void {
  const g = a.g;
  const low: P[] = [];
  for (let x = -HALF - 10; x <= HALF + 10; x += 10) {
    const run = Math.max(0, Math.sin(x * 0.043 + Math.sin(x * 0.011) * 3)) ** 3 * 8;
    low.push([x, 12.5 + run + Math.sin(x * 0.09) * 0.8]);
  }
  a.fill('#5FAE50', () => { smooth(g, low.map(([x, y]): P => [x, y + 1.8])); g.lineTo(700, 0); g.lineTo(-700, 0); }, 0.55);
  a.fill('#EAFBD3', () => { smooth(g, low); g.lineTo(700, 0); g.lineTo(-700, 0); });
  a.fill('#FFFFFF', () => box(g, -HALF, TOP, HALF * 2, 5.4));
}

function leafBand(a: Art): void {
  const g = a.g;
  const x = -455;
  a.clip(outline, () => {
    a.shape('#57AE62', () => {
      smooth(g, [[x - 34, -20], [x - 37, 40], [x - 33, 90], [x - 38, 190]]);
      g.lineTo(x + 32, 190);
      smoothTo(g, [[x + 32, 190], [x + 36, 96], [x + 31, 44], [x + 35, -20]]);
      g.closePath();
    }, 3.6);
    a.fill('#7CCB74', () => box(g, x - 31, 0, 12, 190));
    a.line('#3F9553', 2, () => {
      for (let k = -2; k < 24; k++) {
        g.moveTo(x, k * 8 + 10);
        g.lineTo(x + 32, k * 8 - 2);
        g.moveTo(x, k * 8 + 10);
        g.lineTo(x - 32, k * 8 - 2);
      }
    }, 0.55);
    a.line('#A6E08C', 4, () => lines(g, [[x, 0], [x, 190]]));
  });
  // Bamboo string around the cake, tied in a bow.
  a.clip(() => box(g, x - 36, 50, 71, 60), () => {
    a.tube('#FFE9B5', 9, () => smooth(g, [[x - 60, 71], [x, 77], [x + 60, 72]]), 3);
  });
  a.at(x, 77, 0, () => {
    a.tube('#FFE9B5', 8, () => { g.moveTo(0, 0); g.quadraticCurveTo(-14, 16, -10, 34); }, 3);
    a.tube('#FFE9B5', 8, () => { g.moveTo(0, 0); g.quadraticCurveTo(16, 14, 16, 30); }, 3);
    for (const d of [-1, 1]) {
      a.shape('#FFE9B5', () => {
        g.moveTo(0, 0);
        g.bezierCurveTo(d * 14, -22, d * 38, -18, d * 32, 0);
        g.bezierCurveTo(d * 30, 14, d * 12, 10, 0, 0);
      }, 3);
      a.fill('#F2C987', () => ell(g, d * 20, -3, 7, 4, d * -0.2));
    }
    a.shape('#FFD98A', () => ell(g, 0, 0, 8, 7), 3);
  });
}

const smoothTo = (g: G, pts: readonly P[]): void => {
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1]!;
    const [x, y] = pts[i]!;
    g.bezierCurveTo(px, py + (y - py) / 3, x, py + ((y - py) * 2) / 3, x, y);
  }
};

function ant(a: Art, x: number, y: number, load: 'none' | 'seed' | 'shred'): void {
  const g = a.g;
  a.at(x, y, 0, () => {
    a.line(null, 1.7, () => {
      for (const d of [-7, -1, 5]) { g.moveTo(d, 2); g.lineTo(d - 2.4, 8); }
      g.moveTo(11, -6); g.quadraticCurveTo(13, -11, 16, -11);
    });
    a.shape('#B4567E', () => ell(g, -7, 0, 6, 4.8), 2.2);
    a.shape('#B4567E', () => ell(g, 1, 0, 4, 3.6), 2.2);
    a.shape('#D9739B', () => ell(g, 9, -2, 5.6, 5.2), 2.2);
    a.fill(C.ink, () => circle(g, 11, -2.6, 1.3));
    if (load === 'seed') a.shape('#FFF6DC', () => ell(g, 0, -10, 8.5, 5, -0.15), 2.2);
    if (load === 'shred') a.shape('#FFFFFF', () => box(g, -13, -11, 24, 5.5, 3), 2.2);
  });
}

/** A tiny ant home dug into the cake, with the family bringing sesame back. */
function antHome(a: Art): void {
  const g = a.g;
  a.at(512, 97, 0, () => {
    a.shape('#8E5878', () => { g.moveTo(-17, 14); g.lineTo(-17, -6); g.arc(0, -6, 17, Math.PI, 0); g.lineTo(17, 14); g.closePath(); }, 3.4);
    a.fill('#FFE9A8', () => { g.moveTo(-10, 13); g.lineTo(-10, -5); g.arc(0, -5, 10, Math.PI, 0); g.lineTo(10, 13); });
    a.shape('#FF9DBB', () => { g.moveTo(-17, -6); g.arc(0, -6, 17, Math.PI, 0); g.quadraticCurveTo(11, 3, 6, -6); g.quadraticCurveTo(0, 3, -6, -6); g.quadraticCurveTo(-11, 3, -17, -6); }, 2.4);
    a.shape('#FFF6DC', () => box(g, -24, 12, 48, 7, 3.5), 2.8);
  });
  a.at(560, 66, 0, () => {
    a.shape('#8E5878', () => circle(g, 0, 0, 11), 3);
    a.fill('#FFE9A8', () => circle(g, 0, 0, 7));
    a.line(null, 2, () => { g.moveTo(0, -8); g.lineTo(0, 8); g.moveTo(-8, 0); g.lineTo(8, 0); });
  });
  ant(a, 462, 104, 'seed');
  ant(a, 424, 106, 'none');
  ant(a, 386, 107, 'shred');
}

function sleepyFace(a: Art): void {
  const g = a.g;
  a.at(0, 74, 0, () => {
    for (const d of [-1, 1]) {
      a.fill('#FF9DAE', () => ell(g, d * 78, 17, 17, 10), 0.85);
      a.line('#FFFFFF', 2.6, () => { g.moveTo(d * 78 - 7, 14); g.lineTo(d * 78 - 10, 20); g.moveTo(d * 78 + 1, 13); g.lineTo(d * 78 - 2, 19); }, 0.8);
      a.line(null, 5.4, () => {
        g.moveTo(d * 48 - 17, -3);
        g.quadraticCurveTo(d * 48, 15, d * 48 + 17, -3);
      });
      a.line(null, 3.6, () => { // lashes on the outer side
        g.moveTo(d * 61, 3); g.lineTo(d * 68, 9);
        g.moveTo(d * 53, 7); g.lineTo(d * 57, 14);
      });
    }
    a.shape('#F2708F', () => { g.moveTo(-11, 10); g.quadraticCurveTo(0, 5, 11, 10); g.quadraticCurveTo(10, 25, 0, 25); g.quadraticCurveTo(-10, 25, -11, 10); g.closePath(); }, 4);
    a.fill('#FFB3C4', () => ell(g, 0, 20, 5, 3));
    a.shape('#CFF0FB', () => { g.moveTo(9, 14); g.quadraticCurveTo(20, 28, 13, 32); g.quadraticCurveTo(5, 32, 9, 14); }, 2.4);
  });
}

function patch(a: Art): void {
  const g = a.g;
  a.at(262, 62, -0.32, () => {
    a.shape('#FFC9A3', () => box(g, -27, -10, 54, 20, 10), 3.4);
    a.fill('#FFE3CB', () => box(g, -10, -8, 20, 16, 2));
    a.fill('#E79A74', () => { for (const x of [-20, -15, 15, 20]) for (const y of [-3, 3]) circle(g, x, y, 1.4); });
  });
  a.at(-238, 100, 0.12, () => { // a jam heart somebody pressed in
    a.shape(C.pink, () => { g.moveTo(0, 13); g.bezierCurveTo(-24, -2, -12, -19, 0, -8); g.bezierCurveTo(12, -19, 24, -2, 0, 13); }, 3.4);
    a.fill('#FFD0DE', () => ell(g, -7, -5, 3.6, 2.4, -0.6));
  });
}

/** Toasted coconut and sesame. Kept below the walking line, with a soft outline, so the line stays obvious. */
function toppings(a: Art): void {
  const g = a.g;
  const soft = new Art(g, '#8A6A78', 2);
  const rnd = rng(77);
  for (let x = -584; x < 590; x += rnd(24, 58)) {
    if (Math.abs(x + 455) < 48) continue;
    const kind = rnd();
    if (kind < 0.66) {
      const len = rnd(6, 10);
      const bend = rnd(-6, 6);
      const color = rnd() < 0.35 ? '#FFD08E' : '#FFFFFF';
      soft.at(x, rnd(11, 16), rnd(-0.6, 0.6), () => soft.tube(color, 7.4, () => { g.moveTo(-len, 0); g.quadraticCurveTo(0, bend, len, 0); }));
    } else {
      const dark = kind > 0.86;
      soft.at(x, rnd(11, 16), rnd(-1, 1), () => soft.shape(dark ? '#6B4675' : '#FFE9B5', () => ell(g, 0, 0, 5, 3.4)));
    }
  }
}

export function bakeSlab(scale: number): Sprite {
  return bakeSticker(-650, -20, 1300, 215, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    a.clip(outline, () => {
      layers(a);
      // Flat shade along the soft bottom, highlight on the left end.
      a.line('#3E9A58', 13, () => outline(g), 0.22);
      a.fill('#FFFFFF', () => box(g, -HALF + 7, 26, 6, 58, 3), 0.55);
      a.fill('#FFFFFF', () => box(g, -HALF + 7, 91, 6, 10, 3), 0.55);
      for (const [x, len] of DRIPS) a.fill('#D6F5BC', () => ell(g, x - 5, bottom(x) - 12, 2.8, 4 + len * 0.12), 0.9);
      glaze(a);
    });
    leafBand(a);
    sleepyFace(a);
    patch(a);
    antHome(a);
    toppings(a);
    a.line(null, INK_W, () => outline(g));
  });
}

/** Snore bubble next to the sleeping face, scaled every frame. */
export function bakeSnore(scale: number): Sprite {
  return bakeSticker(-4, -46, 52, 50, scale, 4, C.cream, (g) => {
    const a = new Art(g, C.ink, 3.4);
    a.shape('#CFF0FB', () => circle(g, 22, -21, 17));
    a.fill('#A9DDF0', () => { g.arc(22, -21, 15, 0.1, Math.PI * 0.75); g.arc(19, -24, 15, Math.PI * 0.75, 0.1, true); });
    a.fill('#FFFFFF', () => ell(g, 15, -28, 5, 3.4, -0.7));
  });
}
