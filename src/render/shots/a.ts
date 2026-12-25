// water, cracker, lantern, hat, dropegg, quake, crust, tear, butter, gust, mud, raincloud, fireball, smoke, pearl, bubble, puppethead, thunder, dragon
//
// Same rules as skill-shots.ts: every character is baked once and stamped; only things that
// change shape (smoke, rain, lightning, fire, the dragon's body) are live paths.

import { SHOTS } from '../../game/data.ts';
import { isUp } from '../../game/sim.ts';
import { ATTACK, type Shot, type ShotKind, type State } from '../../game/types.ts';
import { C, type FxLayer, type Pen } from '../contracts.ts';
import { dots, line, oval, put, sprite } from '../props.ts';
import { NOISE, bit, clamp01, cloud, dust, fill, filled, outBack, outCubic, path, stamp, star, type Art } from '../skill-shots.ts';
import type { ShotArt } from './index.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const frac = (v: number): number => v - Math.floor(v);
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
/** Which way it flies: 1 right, -1 left. */
const heading = (o: Shot): number => (o.vx < 0 ? -1 : o.vx > 0 ? 1 : o.dir);
/** Grows in over `a` ticks and shrinks away over the last `b`. */
const inOut = (o: Shot, a: number, b: number): number =>
  Math.min(outBack(clamp01((o.age + 1) / a)), clamp01((SHOTS[o.kind].life + 1 - o.age) / b));

// ---------------------------------------------------------------- faces

const eyes = (g: G, x: number, y: number, gap: number, r: number, tall = 1.2): void => {
  for (const s of [-1, 1]) {
    fill(g, C.ink, oval(x + s * gap, y, r, r * tall));
    fill(g, '#fff', oval(x + s * gap + r * 0.3, y - r * 0.45, r * 0.4));
    fill(g, '#fff', oval(x + s * gap - r * 0.35, y + r * 0.5, r * 0.19));
  }
};
const blush = (g: G, x: number, y: number, gap: number, r: number, color: string = '#FF8FA6'): void => {
  for (const s of [-1, 1]) fill(g, color, oval(x + s * gap, y, r, r * 0.6));
};
/** Slanted strokes over the eyes: k > 0 angry, k < 0 worried. */
const brows = (g: G, x: number, y: number, gap: number, w: number, k: number, thick: number): void =>
  line(g, C.ink, thick, (h) => {
    for (const s of [-1, 1]) {
      h.moveTo(x + s * (gap + w), y - k);
      h.lineTo(x + s * (gap - w), y + k);
    }
  });
/** Eyes squeezed shut: > < */
const squint = (g: G, x: number, y: number, gap: number, r: number, w: number): void =>
  line(g, C.ink, w, (h) => {
    for (const s of [-1, 1]) {
      h.moveTo(x + s * (gap + r), y - r * 0.9);
      h.lineTo(x + s * (gap - r * 0.7), y);
      h.lineTo(x + s * (gap + r), y + r * 0.9);
    }
  });
const smile = (g: G, x: number, y: number, r: number, w: number): void =>
  line(g, C.ink, w, (h) => h.arc(x, y, r, 0.3, Math.PI - 0.3));
/** Open laughing mouth, w wide, with a tongue. */
const laugh = (g: G, x: number, y: number, w: number): void => {
  const h = w * 0.5;
  fill(g, C.ink, path(`M${x - h} ${y}Q${x} ${y + h * 0.35} ${x + h} ${y}C${x + h} ${y + w * 0.95} ${x - h} ${y + w * 0.95} ${x - h} ${y}Z`));
  fill(g, '#FF6F8E', oval(x, y + w * 0.47, w * 0.24, w * 0.17));
};

/** Keeps shading inside a cloud made of circles. */
const within = (g: G, list: readonly (readonly [number, number, number])[]): void => {
  g.beginPath();
  for (const [x, y, r] of list) {
    g.moveTo(x + r - 2, y);
    g.arc(x, y, r - 2, 0, TAU);
  }
  g.clip();
};

/** Where something will land: a flat dashed ring. */
const ring = (rx: number, ry: number, color: string, w = 4.5): Art => sprite(-rx - 12, -ry - 12, rx + 12, ry + 12, (p) => p.detail((g) => {
  const n = Math.round(rx / 7);
  for (const [paint, wide] of [[C.cream, w + 7], [C.ink, w + 3.5], [color, w]] as const) {
    line(g, paint, wide, (h) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        h.moveTo(Math.cos(a) * rx, Math.sin(a) * ry);
        h.ellipse(0, 0, rx, ry, 0, a, a + (TAU / n) * 0.55);
      }
    });
  }
}), { border: 0, res: 1.3 });

/** Top of the nearest ground under (x, y), or null over a pit. */
const floorUnder = (s: State, x: number, y: number): number | null => {
  let top = Infinity;
  for (const p of s.plats) if (x > p.x0 && x < p.x1 && p.y >= y - 4 && p.y < top) top = p.y;
  return top === Infinity ? null : top;
};

// ---------------------------------------------------------------- bits, also used by the trails

const FIRE = ['#FF5A3C', '#FF9F3D', '#FFE680'] as const;
const FLAME = path('M-13 3C-15 -9 -5 -15 -6 -31C6 -25 9 -17 10 -11C12 -13 13 -16 13 -19C17 -11 16 9 7 13C2 16 -4 16 -8 13C-11 10 -13 7 -13 3Z');
const flameBit = bit(38, (p) => {
  p.shape(FIRE[0], FLAME);
  p.at(0, 4, 0, () => p.detail((g) => fill(g, FIRE[1], FLAME)), 0.7);
  p.at(0, 7, 0, () => p.detail((g) => fill(g, FIRE[2], FLAME)), 0.42);
}, 3.4, 8, 1.6);

const DROP = path('M0 -17C2 -9 10 -4 10 3C10 9 5 13 0 13C-5 13 -10 9 -10 3C-10 -4 -2 -9 0 -17Z');
const drop = (color: string, light: string): Art => bit(20, (p) => {
  p.shape(color, DROP);
  p.detail((g) => fill(g, light, oval(-4, 1, 2.4, 4, 0.3)));
}, 3.2, 6);
const blueDrop = drop('#6CC7F2', '#E2F8FF');
const tearDrops = [drop('#9DDEFA', '#F0FCFF'), drop('#FFB9DA', '#FFEFF7')];
const mudDrop = drop('#A87650', '#D9AE86');

const spark = bit(22, (p) => {
  p.shape('#FFD84A', star(6, 15, 6.5, 2), 3);
  p.detail((g) => fill(g, '#FFFDEB', oval(0, 0, 5.5)));
}, 3, 6);
const twinkle = (color: string): Art => bit(20, (p) => p.shape(color, (g) => {
  g.moveTo(0, -14);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * TAU - Math.PI / 2;
    g.quadraticCurveTo(Math.cos(a - TAU / 8) * 3, Math.sin(a - TAU / 8) * 3, Math.cos(a) * 14, Math.sin(a) * 14);
  }
  g.closePath();
}), 2.8, 6);
const twinkles = [twinkle('#FFF1A6'), twinkle('#FFC2D8'), twinkle('#C7F5E6')];
const petal = bit(20, (p) => filled(p, '#FF9DBE', path('M-13 2C-8 -9 7 -10 14 -2C8 9 -7 10 -13 2Z'), (g) => fill(g, '#FFD3E1', oval(-3, -2, 6, 2.6, -0.1))), 3, 7);
const palmLeaf = bit(22, (p) => filled(p, '#7BD05B', path('M-16 3C-9 -9 7 -11 17 -5C10 8 -7 11 -16 3Z'), (g) =>
  line(g, '#3C9A50', 2.4, path('M-14 3L14 -4M-4 0L-1 -7M4 -1L8 5'))), 3, 7);
const papers = ['#F0384F', '#FF7DA8', '#FFD34D'].map((color) => bit(16, (p) => p.shape(color, path('M-9 -5L6 -8L10 4L-5 8Z')), 2.8, 6));
const shells = [path('M-12 4L-9 -7C-3 -12 8 -11 12 -4L6 0L10 6L1 4L-4 9Z'), path('M-10 5L-12 -5L-3 -9L9 -6L11 5L4 1L0 8L-5 3Z')].map((shape) =>
  bit(20, (p) => filled(p, '#FFF6E4', shape, (g) => fill(g, '#EBCFA9', oval(4, 8, 13, 5))), 3, 7));
const plume = bit(24, (p) => filled(p, '#FFE27A', path('M-17 4C-11 -10 4 -13 17 -6C13 0 14 4 8 7C2 11 -8 10 -17 4Z'), (g) =>
  line(g, '#E8AE34', 2.6, path('M-15 4C-5 0 4 -3 13 -5M-2 -1L-4 6M5 -3L5 5'))), 3, 7);
const crumb = bit(14, (p) => {
  p.shape('#F5B73F', path('M-7 2L-4 -7L5 -6L8 2L1 7Z'));
  p.detail((g) => fill(g, '#FFE9A8', oval(0, -1, 3, 1.8, -0.4)));
}, 2.8, 6);
const pebbles = [path('M-9 4L-7 -6L3 -9L10 -1L6 7L-4 8Z'), path('M-7 5L-9 -3L0 -8L8 -4L7 5Z')].map((shape) =>
  bit(16, (p) => filled(p, '#D59A66', shape, (g) => fill(g, '#F6D29B', oval(-1, -7, 9, 4.5, -0.2))), 3, 6));
const pop = bit(26, (p) => p.detail((g) => {
  for (const [color, w] of [[C.ink, 7], ['#C9F1FF', 3.4]] as const) line(g, color, w, (h) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      h.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
      h.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
    }
  });
}), 0, 0);
const scorch = sprite(-66, -14, 66, 14, (p) => p.detail((g) => {
  fill(g, C.ink, path('M-62 0L-40 -5L-28 -3L-16 -10L0 -5L14 -11L26 -3L44 -6L62 1L38 4L22 10L4 5L-14 11L-30 4Z'));
  fill(g, '#8B5AA0', path('M-34 0L-14 -4L4 -2L18 -5L32 0L12 4L-10 4Z'));
}), { border: 0, res: 1.4 });

// ---------------------------------------------------------------- small shots

/** A squirt with its cheeks full. Points along +x; the two differ in the tail only. */
const squirts = [
  'M17 0C17 11 9 15 -1 14C-14 13 -20 7 -30 8C-39 9 -46 6 -54 -1C-45 2 -38 0 -32 -4C-24 -10 -13 -14 -1 -14C9 -15 17 -11 17 0Z',
  'M17 0C17 11 9 15 -1 14C-13 14 -24 10 -32 4C-38 0 -45 -2 -54 1C-46 -6 -39 -9 -30 -8C-20 -7 -14 -13 -1 -14C9 -15 17 -11 17 0Z',
].map((d) => sprite(-60, -26, 28, 26, (p) => {
  filled(p, '#6CC7F2', path(d), (g) => {
    fill(g, '#3FA3DD', path('M-60 10C-30 2 -14 16 20 5L20 22L-60 22Z'));
    line(g, '#D9F6FF', 4, path('M-30 -2.500C-20 -4 -14 -9 -4 -9.5'));
  });
  p.detail((g) => {
    eyes(g, 4, -2.5, 5, 2.7);
    blush(g, 4, 3.4, 9.4, 2.6, '#FFA3C4');
    fill(g, C.ink, oval(5.6, 4.6, 2, 2.4));
  });
}, { ink: 3.4, border: 9 }));

const crackerBody = sprite(-20, -30, 20, 20, (p) => {
  filled(p, '#F0384F', path('M-11 -17C-11 -20 11 -20 11 -17L11 9C11 13 -11 13 -11 9Z'), (g) => {
    g.fillStyle = '#FFD34D';
    g.fillRect(-14, -21, 28, 6.4);
    g.fillRect(-14, 6.4, 28, 8);
    fill(g, '#C2213C', path('M7 -15L14 -15L14 6.4L7 6.4Z'));
  });
  // It has just noticed what is burning on its head.
  p.detail((g) => {
    for (const s of [-1, 1]) {
      fill(g, '#fff', oval(s * 4.6 - 0.6, -7.5, 4.1, 5));
      fill(g, C.ink, oval(s * 4.6 - 0.2, -9.9, 2, 2.3));
    }
    fill(g, C.ink, oval(-0.6, 1.4, 2.6, 3));
  });
}, { ink: 3.2, border: 9 });
const crackerRing = ring(SHOTS.cracker.blast!, SHOTS.cracker.blast!, C.red, 3);

const lanternBack = sprite(-44, -46, 44, 30, (p) => {
  const leafy = path('M0 2C-13 -8 -14 -27 0 -42C14 -27 13 -8 0 2Z');
  for (const [a, k, color] of [[-1.05, 0.86, '#F2608F'], [1.05, 0.86, '#F2608F'], [-0.55, 0.98, '#FF86AE'], [0.55, 0.98, '#FF86AE'], [0, 1, '#FFA5C3']] as const) {
    p.at(0, 15, a, () => p.shape(color, leafy), k);
  }
}, { ink: 3.6, border: 11 });
const lanternFront = sprite(-44, -30, 44, 32, (p) => {
  p.shape(C.leaf, path('M-31 13C-22 9 22 9 31 13C26 25 -26 25 -31 13Z'));
  const leafy = path('M0 2C-12 -5 -13 -20 0 -30C13 -20 12 -5 0 2Z');
  for (const s of [-1, 1]) p.at(s * 6, 16, s * 0.82, () => p.shape(C.pink, leafy), 0.95);
  filled(p, '#FFD0DF', path('M0 19C-18 14 -19 -3 0 -14C19 -3 18 14 0 19Z'), (g) => fill(g, '#FFB2CB', path('M-20 10C-8 18 8 18 20 10L20 24L-20 24Z')));
  // Fast asleep, drifting downstream.
  p.detail((g) => {
    line(g, C.ink, 2.7, (h) => {
      for (const s of [-1, 1]) {
        h.moveTo(s * 5.6 - 3, 3);
        h.arc(s * 5.6, 3, 3, Math.PI, 0, true);
      }
    });
    blush(g, 0, 8, 9.4, 2.6);
    smile(g, 0, 7.4, 2.6, 2.2);
  });
}, { ink: 3.6, border: 11 });

const HATS = Array.from({ length: 6 }, (_, f) => sprite(-52, -36, 52, 30, (p) => {
  const a = (f / 6) * TAU;
  const ribbon = (from: number) => {
    const [c, s] = [Math.cos(a + from), Math.sin(a + from)];
    if (s < 0) p.tube(C.pink, 6, [[c * 28, 6 + s * 9], [c * 40 - s * 5, 9 + s * 9], [c * 45 - s * 14, 4 + s * 12]], 3);
  };
  ribbon(0);
  ribbon(Math.PI);
  filled(p, '#F8E3AE', path('M0 -27C6 -22 24 -5 33 5C34 12 17 18 0 18C-17 18 -34 12 -33 5C-24 -5 -6 -22 0 -27Z'), (g) => {
    fill(g, '#E9C987', path('M2 -30L40 4L28 20L12 18C16 2 10 -16 2 -30Z'));
    line(g, '#CDA05A', 2.2, (h) => {
      for (let i = 0; i < 10; i++) {
        const b = a + (i / 10) * TAU;
        if (Math.sin(b) < 0) continue;
        h.moveTo(0, -27);
        h.lineTo(Math.cos(b) * 33, 6 + Math.sin(b) * 12);
      }
      for (const [w, y] of [[13, -13], [23, -3]] as const) {
        h.moveTo(w, y);
        h.ellipse(0, y, w, w * 0.33, 0, 0, Math.PI);
      }
    });
    // One painted panel, so the turning is easy to see.
    if (Math.sin(a) > -0.3) fill(g, '#FF86AE', (h) => {
      h.moveTo(0, -24);
      h.lineTo(Math.cos(a - 0.26) * 30, 5 + Math.sin(a - 0.26) * 11);
      h.lineTo(Math.cos(a + 0.26) * 30, 5 + Math.sin(a + 0.26) * 11);
    });
  });
}, { ink: 3.8, border: 11, res: 1.8 }));

/** An egg that has trained for this: goggles on, fins out. */
const eggBomb = sprite(-30, -48, 30, 32, (p) => {
  filled(p, C.blue, path('M-5 -14L-18 -26L-18 -41L-7 -35L7 -35L18 -41L18 -26L5 -14Z'), (g) => {
    fill(g, '#3C93CC', path('M4 -44L22 -44L22 -20L4 -10Z'));
    line(g, C.ink, 3.4, path('M0 -36L0 -14'));
  });
  filled(p, '#FFF3DC', path('M0 22C-11 21 -20 8 -20 -4C-20 -15 -11 -20 0 -20C11 -20 20 -15 20 -4C20 8 11 21 0 22Z'), (g) => {
    fill(g, '#EFD3A6', path('M22 -10C18 8 8 16 -8 20L10 28L26 12Z'));
    fill(g, '#F2506B', path('M-24 12C-10 16 10 16 24 12L24 30L-24 30Z'));
    dots(g, '#E3BE8E', [[-13, -11, 1.8], [12, -13, 1.5], [-15, 5, 1.4], [-6, -16, 1.4]]);
    line(g, '#8A5A44', 6, path('M-22 -5C-10 -3 10 -3 22 -5'));
  });
  for (const s of [-1, 1]) p.shape('#C9F1FF', oval(s * 7.2, -4, 7, 7.2), 3.4);
  p.detail((g) => {
    for (const s of [-1, 1]) {
      fill(g, C.ink, oval(s * 6.4, -2.6, 3.2, 3.8));
      fill(g, '#fff', oval(s * 6.4 + 1.2, -4.4, 1.5));
    }
    line(g, C.ink, 2.6, path('M-4 7.600C0 10.5 5 10 8 6.4'));
  });
}, { ink: 3.6, border: 11 });
const whoosh = sprite(-26, -70, 26, 6, (p) => p.detail((g) => {
  for (const [x, h, w] of [[-15, 40, 5], [0, 62, 7], [15, 46, 5]] as const) {
    const streak = path(`M${x} ${-h}L${x + w / 2} 0Q${x} 4 ${x - w / 2} 0Z`);
    line(g, C.cream, 5, streak);
    fill(g, '#B79AD6', streak);
  }
}), { border: 0, res: 1.4 });
const eggRing = ring(SHOTS.dropegg.blast!, 13, C.red);

const slabs = [
  'M-13 0L-17 -20C-12 -28 -4 -31 3 -29L15 -4L14 0Z',
  'M-15 0L-15 -30C-8 -42 2 -46 10 -42L17 -6L16 0Z',
  'M-13 0L-9 -34C0 -48 12 -54 22 -51L20 -12L16 0Z',
].map((d) => sprite(-28, -64, 32, 10, (p) => filled(p, '#D59A66', path(d), (g) => {
  fill(g, '#F6D29B', path('M-24 -18C-14 -34 4 -46 26 -46L26 -70L-24 -70Z'));
  fill(g, '#AF7449', path('M8 -40L26 -40L26 4L12 4Z'));
  line(g, '#AF7449', 2.8, path('M-8 -12L-2 -8L0 -2M4 -26L0 -20'));
}), { ink: 3.8, border: 11, res: 1.6 }));
/** Nobody asked the worm. */
const worm = sprite(-16, -44, 20, 8, (p) => {
  p.tube('#FF9DB4', 12, [[0, 2], [-4, -14], [2, -28]], 3.4);
  p.detail((g) => {
    line(g, '#E8708F', 2.2, path('M-7 -8L3 -9.500M-7.5 -14L2.5 -15.5'));
    for (const s of [-1, 1]) {
      fill(g, '#fff', oval(2 + s * 3.4, -29, 3.2, 3.9));
      fill(g, C.ink, oval(2.6 + s * 3.4, -29, 1.6, 2));
    }
    fill(g, C.ink, oval(2, -22.4, 1.8, 2.2));
  });
}, { ink: 3.4, border: 9 });

const grains = (g: G, list: readonly (readonly [number, number, number])[]): void => {
  for (const [x, y, a] of list) {
    fill(g, '#D98A2B', oval(x + 0.7, y + 1, 4.4, 2.7, a));
    fill(g, '#FFEDB4', oval(x, y, 4.2, 2.4, a));
  }
};
const crustDisc = bit(36, (p) => {
  filled(p, '#F5B73F', path('M25 -2C26 5 21 8 22 14C17 16 15 23 8 22C2 26 -4 22 -10 23C-14 18 -21 17 -21 10C-26 5 -24 -2 -24 -7C-19 -11 -19 -19 -11 -20C-6 -25 0 -22 6 -24C11 -20 19 -20 20 -13C25 -10 23 -6 25 -2Z'), (g) => {
    fill(g, '#DE9430', path('M-28 8C-10 22 14 20 26 -2L30 26L-28 30Z'));
    grains(g, [[-12, -8, 0.4], [-2, -14, -0.6], [9, -11, 0.9], [-15, 3, -0.8], [-4, -2, 0.2], [7, 1, -0.4], [15, -2, 1.2], [-8, 12, 0.6], [4, 13, -0.2], [14, 9, 0.5]]);
    dots(g, '#F2506B', [[2, -7, 2.4], [-10, 5, 2.2], [11, 6, 2.2]]);
    dots(g, '#5DB94E', [[-6, -12, 2.2], [15, -8, 2], [-1, 7, 2.3]]);
  });
}, 3.6, 10);
/** At rest: a crown of crispy points with a sly face. Sits on y = 0. */
const crustTrap = sprite(-42, -46, 42, 14, (p) => {
  const shape = path('M-31 -6L-30 -19C-24 -20 -21 -16 -19 -13L-15 -30C-9 -29 -6 -22 -5 -17L3 -36C9 -32 11 -24 11 -18L19 -28C24 -24 24 -18 23 -13L31 -17C34 -13 33 -7 31 -4C28 4 -27 5 -31 -6Z');
  filled(p, '#F5B73F', shape, (g) => {
    fill(g, '#DE9430', path('M-36 -8C-16 2 18 2 36 -9L36 10L-36 10Z'));
    grains(g, [[-26, -13, 1], [-13, -22, 1.2], [4, -28, 1.4], [18, -20, 1], [28, -11, 0.4], [-21, -5, 0.3], [22, -4, -0.3]]);
    dots(g, '#F2506B', [[-20, -9.5, 2.2], [10, -22, 2.2]]);
    dots(g, '#5DB94E', [[-10, -15.5, 2.2], [23, -14, 2]]);
  });
  p.detail((g) => {
    for (const s of [-1, 1]) {
      fill(g, '#fff', path(`M${s * 3} -8.500L${s * 14} -12.500C${s * 15} -6 ${s * 12} -3 ${s * 8.5} -3C${s * 5} -3 ${s * 3} -5 ${s * 3} -8.500Z`));
      fill(g, C.ink, oval(s * 7.4 + 0.8, -6.4, 2.5, 3));
    }
    brows(g, 0, -11, 8.6, 6, 2, 2.8);
    line(g, C.ink, 2.4, path('M-5 -0.4C-1 2 5 1.6 8 -1.6'));
  });
}, { ink: 3.6, border: 11, res: 1.8 });

const TEARS = [['#A8E2FB', '#79C6EC', '#F0FCFF'], ['#FFC3DF', '#F795C2', '#FFF1F8']].map(([body, deep, light]) => sprite(-28, -44, 28, 28, (p) => {
  filled(p, body!, path('M0 -35C3 -20 19 -11 19 3C19 14 11 20 0 20C-11 20 -19 14 -19 3C-19 -11 -3 -20 0 -35Z'), (g) => {
    fill(g, deep!, path('M-22 8C-10 18 12 16 21 -4L24 24L-24 24Z'));
    fill(g, light!, oval(-10, -7, 3, 5.4, 0.5));
  });
  p.detail((g) => {
    squint(g, 0, 0, 7.6, 3.6, 2.6);
    fill(g, C.ink, path('M-6 8C-5 4.5 5 4.5 6 8C7 15 -7 15 -6 8Z'));
    fill(g, '#FF6F8E', oval(0, 11.8, 3.2, 1.7));
  });
}, { ink: 3.6, border: 10 }));

/** Three knife strokes of butter; the first still has the pat on it. Sit on y = 0. */
const BUTTER = [0, 1, 2].map((n) => sprite(-46, -30, 46, 16, (p) => {
  filled(p, '#FFE066', path([
    'M-35 -5C-37 -13 -25 -15 -16 -13C-6 -17 8 -16 16 -13C25 -16 38 -12 35 -4C33 3 19 1 10 3C-2 5 -12 1 -20 3C-29 4 -34 2 -35 -5Z',
    'M-36 -4C-36 -12 -22 -11 -14 -14C-3 -17 12 -14 20 -15C29 -15 38 -9 35 -3C31 3 22 3 13 2C2 2 -7 5 -17 3C-26 2 -35 4 -36 -4Z',
    'M-35 -6C-33 -14 -20 -12 -10 -15C2 -17 10 -13 21 -14C32 -14 38 -7 33 -1C26 4 15 1 5 3C-7 5 -16 2 -23 3C-31 3 -36 0 -35 -6Z',
  ][n]!), (g) => {
    fill(g, '#F0B93A', path('M-40 -2C-20 4 14 -1 40 -5L40 10L-40 10Z'));
    line(g, '#FFF8CC', 3.6, path('M-26 -9C-14 -12 -4 -11 6 -12M14 -10C20 -11 25 -10 29 -8'));
    line(g, '#F0B93A', 2.6, path('M-22 -4.500C-10 -7 2 -5 12 -7'));
  });
  if (n === 0) {
    filled(p, '#FFF0A0', path('M-13 -7L-9 -23C-4 -25 8 -25 12 -23L16 -7C12 -3 -9 -3 -13 -7Z'), (g) => fill(g, '#F7CF55', path('M-16 -9C-4 -5 8 -5 20 -10L20 0L-16 0Z')));
    p.detail((g) => {
      eyes(g, 1.6, -16, 5.4, 2.2);
      smile(g, 1.6, -13.6, 2.6, 2);
      blush(g, 1.6, -11.8, 9, 2);
    });
  }
}, { ink: 3.4, border: 9 }));

/** Wind with its cheeks full, straight off grandma's palm-leaf fan. Points along +x. */
const WIND = '#F1FFFA';
const gale = [0, 1].map((f) => sprite(-78, -62, 66, 62, (p) => {
  const curl = (x: number, y: number, r: number, turn: number, tail: number) => {
    // A ribbon that ends in a snail.
    const pts: [number, number][] = [[tail, y - turn * r]];
    for (let i = 0; i <= 11; i++) {
      const a = -Math.PI / 2 + i * 0.47;
      const d = r * (1 - i * 0.055);
      pts.push([x - Math.cos(a) * d, y + turn * Math.sin(a) * d]);
    }
    p.tube(WIND, 11, pts, 3.8);
  };
  curl(-34, -26 + f * 3, 15, 1, 12);
  curl(-48 + f * 4, 8, 14, 1, 10);
  curl(-26 - f * 4, 34, 13, -1, 14);
  const body = path('M46 2C48 20 36 34 18 35C2 37 -14 30 -17 16C-26 10 -25 -8 -14 -14C-10 -30 6 -38 20 -34C36 -32 47 -18 46 2Z');
  filled(p, WIND, body, (g) => {
    fill(g, '#BDEBDD', path('M-30 12C-6 34 30 34 50 4L52 42L-30 42Z'));
    line(g, '#8FD9C4', 3.4, path('M-8 -8C-4 -18 4 -24 12 -25'));
  });
  p.detail((g) => {
    line(g, C.ink, 4, (h) => {
      for (const x of [8, 32]) {
        h.moveTo(x - 5.5, -5);
        h.arc(x, -5, 5.5, Math.PI, 0);
      }
    });
    blush(g, 20, 7, 19, 7.5, '#FFA3B8');
    fill(g, C.ink, oval(25, 12, 6, 6.6));
    fill(g, '#9C4A6B', oval(25, 13.5, 3.4, 3.4));
  });
}, { ink: 4.2, border: 11, res: 1.5 }));

const mudBall = sprite(-50, -34, 34, 34, (p) => {
  filled(p, '#A87650', path('M20 0C21 13 10 20 -3 20C-10 20 -14 16 -20 18C-28 20 -32 12 -26 8C-31 5 -39 5 -38 -1C-36 -6 -28 -4 -24 -8C-30 -11 -33 -17 -28 -19C-22 -22 -18 -15 -12 -17C-7 -20 -5 -20 0 -20C12 -20 20 -12 20 0Z'), (g) => {
    fill(g, '#7E5439', path('M-44 6C-28 4 -18 14 0 13C12 12 18 4 24 -4L24 26L-44 26Z'));
    line(g, '#D9AE86', 4.4, path('M1 -14C8 -13 13 -9 15 -4'));
    dots(g, '#C6946B', [[-17, -4, 2.6], [-26, 0, 1.8], [-11, 11, 2]]);
  });
  p.detail((g) => {
    for (const s of [-1, 1]) {
      fill(g, '#fff', oval(3 + s * 6.6, -4, 5, 5.6));
      fill(g, C.ink, oval(3 + s * 6.6 + (s < 0 ? 1.8 : -1.8), -3.4, 2.5, 3));
    }
    line(g, C.ink, 2.6, path('M-4 5C0 7 7 7 11 4.6'));
    fill(g, '#FF7FA0', path('M1 6.500C5 7 8 6.5 9 5.600C11 12 8 15 5 14.500C2 14 0 11 1 6.500Z'));
  });
  p.shape('#6CC55A', path('M-10 -17C-16 -24 -10 -32 -2 -30C6 -29 7 -21 2 -17L-4 -21Z'), 3);
}, { ink: 3.8, border: 11 });

const fireBody = sprite(-80, -46, 44, 46, (p) => {
  const shape = path('M30 0C30 18 17 30 -1 30C-13 31 -19 27 -29 30C-38 33 -47 31 -54 35C-52 28 -46 25 -43 19C-51 19 -60 15 -68 16C-61 9 -53 7 -49 0C-55 -4 -61 -10 -62 -18C-54 -13 -45 -13 -38 -17C-39 -23 -44 -29 -50 -33C-39 -34 -27 -32 -19 -28C-13 -30 -7 -30 -1 -30C17 -30 30 -18 30 0Z');
  filled(p, FIRE[0], shape, (g) => {
    g.save();
    g.translate(3, 0);
    g.scale(0.78, 0.78);
    fill(g, FIRE[1], shape);
    g.restore();
  });
  p.detail((g) => fill(g, FIRE[2], path('M25 0C25 13 16 21 3 21C-8 21 -13 16 -24 17C-19 12 -18 8 -17 3C-22 1 -26 -4 -28 -9C-20 -7 -15 -11 -9 -16C-5 -20 0 -21 4 -21C17 -21 25 -13 25 0Z')));
}, { ink: 4, border: 12 });
/** Small, medium and large tempers. */
const fireFaces = [0, 1, 2].map((n) => sprite(-22, -20, 28, 22, (p) => p.detail((g) => {
  blush(g, 6, 5, 13, 3.6, '#FF8A6B');
  if (n < 2) eyes(g, 6, -3, 7.4, n ? 4.2 : 3.9);
  if (n === 0) {
    smile(g, 6, 3.4, 3.6, 2.6);
  } else if (n === 1) {
    brows(g, 6, -10.5, 7.5, 4.5, 1.8, 3.2);
    laugh(g, 6, 3.4, 10);
  } else {
    for (const s of [-1, 1]) {
      fill(g, '#fff', path(`M${6 + s * 1.5} -6L${6 + s * 14} -12C${6 + s * 15} -3 ${6 + s * 12} 2 ${6 + s * 7.5} 2C${6 + s * 3} 2 ${6 + s * 1.5} -2 ${6 + s * 1.5} -6Z`));
      fill(g, C.ink, oval(6 + s * 6.6, -3.6, 2.9, 3.8));
    }
    brows(g, 6, -10, 8, 6.5, 3.2, 4);
    fill(g, C.ink, path('M-3 5C2 7 10 7 15 5C16 16 -4 16 -3 5Z'));
    fill(g, '#fff', path('M-1 5.800L4 6.700L1.5 10.500ZM8 6.700L13 5.800L10.5 10.500Z'));
    fill(g, '#FF6F8E', oval(6, 12, 4.4, 2));
  }
}), { ink: 3, border: 0 }));

const smokeFace = sprite(-40, -30, 40, 30, (p) => p.detail((g) => {
  squint(g, 0, -4, 13, 5.5, 4);
  blush(g, 0, 7, 24, 6, '#F5A8C6');
  fill(g, C.ink, oval(0, 9, 5.5, 7));
  fill(g, '#FF7FA0', oval(0, 13, 3.4, 2.4));
}), { border: 0, res: 1.6 });

const pearlFire = sprite(-58, -40, 38, 40, (p) => {
  const shape = path('M24 0C24 15 14 26 -1 27C-9 32 -20 31 -29 36C-28 29 -26 25 -25 21C-34 23 -44 18 -51 17C-44 11 -38 6 -36 -1C-42 -4 -47 -11 -48 -18C-41 -14 -33 -13 -27 -16C-29 -23 -28 -29 -25 -35C-19 -29 -10 -28 -2 -27C14 -26 24 -15 24 0Z');
  filled(p, '#F4518F', shape, (g) => {
    g.save();
    g.scale(0.78, 0.78);
    fill(g, '#FFB84D', shape);
    g.restore();
  });
}, { ink: 3.6, border: 11 });
const pearlOrb = bit(26, (p) => {
  filled(p, '#F7FBFF', oval(0, 0, 19), (g) => {
    fill(g, '#BFEDE6', (h) => {
      h.arc(0, 0, 22, 0, TAU);
      h.arc(-4, -5, 20, 0, TAU, true);
    });
    fill(g, '#FFD5E8', path('M-19 5C-12 14 -2 17 8 16C0 20 -14 20 -19 5Z'));
    line(g, '#FFE9A3', 3, (h) => h.arc(1, -6, 12.5, 3.7, 5.6));
  });
  p.detail((g) => {
    eyes(g, 3, -1, 6.6, 4);
    blush(g, 3, 5.4, 11, 2.8);
    line(g, C.ink, 2.3, path('M-0.5 5.500C0.5 8 3 8 3 5.800C3 8 5.5 8 6.5 5.5'));
  });
}, 3.6, 0, 2);
const pearlHalo = sprite(-52, -52, 52, 52, (p) => p.detail((g) => {
  g.globalAlpha = 0.55;
  fill(g, '#FFE9F1', star(9, 48, 35, 6));
}), { border: 0, res: 1.2 });

/** Soap bubbles: see-through, so the middle is cut out again. The first has a passenger. */
const BUBBLES = [0, 1, 2].map((n) => bit(32, (p) => {
  p.shape('#C9F1FF', oval(0, 0, 21));
  p.detail((g) => {
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = 0.62;
    fill(g, '#000', oval(0, 0, 18.6));
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    line(g, '#FFB3D4', 3.4, (h) => h.arc(0, 0, 16.4, 0.3, 1.7));
    line(g, '#C9A6F0', 3.4, (h) => h.arc(0, 0, 16.4, 1.9, 2.6));
    line(g, '#fff', 4.4, (h) => h.arc(0, 0, 14.5, 3.5, 4.6));
    fill(g, '#fff', oval(-1.5, -14.5, 2.4, 2));
  });
  if (n === 0) {
    // A baby crab, delighted.
    for (const s of [-1, 1]) {
      p.tube('#FF7A5C', 3.4, [[s * 6, 5], [s * 11, 9]], 2.6);
      p.shape('#FF7A5C', oval(s * 10.5, -1.5, 3.6, 3), 2.6);
    }
    p.shape('#FF7A5C', oval(0, 4, 8.6, 6.6), 2.8);
    p.detail((g) => {
      eyes(g, 0, 2.4, 3.4, 1.8);
      smile(g, 0, 4.4, 2.2, 1.7);
    });
  } else p.detail((g) => {
    if (n === 1) {
      eyes(g, 0, 0, 6.4, 3);
      fill(g, C.ink, oval(0, 6.8, 2, 2.4));
    } else {
      line(g, C.ink, 2.7, (h) => {
        for (const s of [-1, 1]) {
          h.moveTo(s * 6.4 - 3, 1);
          h.arc(s * 6.4, 1, 3, Math.PI, 0);
        }
      });
      laugh(g, 0, 4, 7);
    }
    blush(g, 0, 5.4, 11, 2.8);
  });
}, 3.2, 8, 2));

/** The puppet's own head (see chars/roi.ts), with a laugh that carries across the pond. */
const teu = sprite(-52, -68, 52, 46, (p) => {
  const tuft = (x: number, y: number, rot: number, k: number) => p.at(x, y, rot, () => {
    p.shape('#5F3F7C', path('M-5 2C-17 -6 -13 -22 2 -27Q0 -20 5 -18C15 -13 13 -3 5 2Z'));
    p.detail((g) => line(g, '#9A78BC', 3, path('M-7 -9Q-7 -15 -2 -19')));
    p.shape('#FFCB3F', path('M-7 -1C-7 -3 7 -3 7 -1L7 3C7 5 -7 5 -7 3Z'), 3.2);
  }, k);
  tuft(-25, -20, -0.9, 0.78);
  tuft(25, -20, 0.9, 0.78);
  for (const s of [-1, 1]) p.shape('#FFC3AA', oval(s * 30, 2, 6.5, 9));
  filled(p, '#FFC3AA', path('M0 -31C19 -31 30 -19 30 -2C30 17 18 30 0 30C-18 30 -30 17 -30 -2C-30 -19 -19 -31 0 -31Z'), (g) => {
    fill(g, '#EF937F', path('M-34 10C-18 30 20 28 31 0L38 38L-34 38Z'));
    line(g, '#fff', 4.4, path('M-22 -13Q-18 -22 -9 -25'));
  });
  p.detail((g) => {
    line(g, C.ink, 4.2, (h) => {
      for (const s of [-1, 1]) {
        h.moveTo(s * 13 - 7, -2);
        h.quadraticCurveTo(s * 13, -13, s * 13 + 7, -2);
      }
    });
    line(g, '#5F3F7C', 3.6, path('M-20 -14Q-14 -19 -7 -15M20 -14Q14 -19 7 -15'));
    fill(g, '#EE3C55', oval(0, -17, 3, 3.8));
    blush(g, 0, 6, 21, 6.2, '#FF6480');
    // Painted lips.
    for (const [color, w] of [[C.ink, 8], ['#EE3C55', 4]] as const) line(g, color, w, path('M-13 7.5C-5 10.5 5 10.5 13 7.5C14 27 -14 27 -13 7.5Z'));
    fill(g, C.ink, path('M-13 7.5C-5 10.5 5 10.5 13 7.5C14 27 -14 27 -13 7.5Z'));
    fill(g, '#fff', path('M-11 9.4C-4 11 4 11 11 9.4L10 14.4C4 15.6 -4 15.6 -10 14.4Z'));
    fill(g, '#FF8FA6', oval(0, 20.5, 7, 3.4));
    fill(g, '#EF937F', oval(0, 3, 4.6, 3.4));
    fill(g, '#FFE3D6', oval(-1, 1.8, 1.7, 1.2));
  });
  tuft(0, -31, 0.1, 1);
}, { ink: 4, border: 12 });

// ---------------------------------------------------------------- rain and thunder

const rainCloud = sprite(-92, -54, 92, 56, (p) => {
  const lumps = [[-50, 8, 27], [-22, -12, 33], [16, -16, 32], [50, 6, 28], [18, 16, 26], [-18, 18, 26]] as const;
  cloud('#98A6D6', lumps, (g) => {
    within(g, lumps);
    fill(g, '#7382BA', path('M-82 16C-50 32 50 34 82 12L82 60L-82 60Z'));
    line(g, '#D5DDF6', 6, (h) => {
      h.arc(-22, -12, 24, 3.6, 4.7);
      h.moveTo(16 + 23 * Math.cos(4.3), -16 + 23 * Math.sin(4.3));
      h.arc(16, -16, 23, 4.3, 5);
    });
  })(p);
  p.detail((g) => {
    // Sulking, and looking straight down at the reason.
    for (const s of [-1, 1]) {
      fill(g, '#fff', path(`M${s * 5} -3L${s * 27} -10C${s * 30} 6 ${s * 24} 14 ${s * 16} 14C${s * 8} 14 ${s * 4} 7 ${s * 5} -3Z`));
      fill(g, C.ink, oval(s * 15, 6.5, 5.5, 6.5));
      fill(g, '#fff', oval(s * 15 + 1.8, 3.6, 2));
    }
    brows(g, 0, -7, 16, 13, 4.5, 6);
    blush(g, 0, 18, 33, 7, '#F5A8C6');
    line(g, C.ink, 4.4, path('M-9 25C-6 20 -3 20 0 23C3 20 6 20 9 25'));
  });
}, { ink: 4.6, border: 13, res: 1.5 });

const STORM = '#9384CF';
const SKIN = '#FF8468';
/** The thunder god on his cloud, whose lower edge is y = 0. The drumsticks are stamped separately. */
const thunderGod = sprite(-126, -186, 126, 34, (p) => {
  // Silk band floating behind him.
  p.tube(C.pandan, 13, [[-40, -86], [-78, -168], [-106, -96]], 4);
  p.tube(C.pandan, 13, [[40, -86], [78, -168], [106, -96]], 4);
  // Hair like a struck match.
  p.shape('#6B3FA0', path('M-42 -96C-56 -106 -56 -122 -46 -132C-44 -124 -40 -122 -36 -122C-42 -138 -34 -152 -22 -156C-24 -146 -18 -142 -14 -142C-14 -158 -2 -168 12 -170C6 -160 10 -150 16 -144C20 -148 24 -152 24 -158C38 -150 42 -136 36 -122C42 -122 46 -126 48 -132C58 -120 54 -104 42 -96Z'));
  p.shape(SKIN, path('M-40 -92C-56 -84 -58 -62 -54 -50L54 -50C58 -62 56 -84 40 -92Z'));
  for (const s of [-1, 1]) p.shape(SKIN, path(`M${s * 38} -114C${s * 50} -124 ${s * 58} -122 ${s * 60} -116C${s * 58} -106 ${s * 48} -98 ${s * 38} -100Z`));
  filled(p, SKIN, path('M0 -140C26 -140 42 -126 42 -106C42 -84 26 -72 0 -72C-26 -72 -42 -84 -42 -106C-42 -126 -26 -140 0 -140Z'), (g) => {
    fill(g, '#E35E50', path('M-46 -92C-24 -74 24 -74 46 -92L46 -60L-46 -60Z'));
    fill(g, C.mung, path('M-46 -128C-20 -120 20 -120 46 -128L46 -146L-46 -146Z'));
    line(g, C.ink, 4, path('M-46 -128C-20 -120 20 -120 46 -128'));
  });
  p.shape('#fff', path('M4 -146L-9 -131L-1 -131L-5 -120L9 -135L1 -135Z'), 3);
  p.detail((g) => {
    for (const s of [-1, 1]) {
      fill(g, '#fff', oval(s * 16, -106, 9.5, 10.5));
      fill(g, C.ink, oval(s * 14.5, -104.5, 5, 6));
      fill(g, '#fff', oval(s * 14.5 + 1.8, -107, 2));
    }
    brows(g, 0, -117, 16, 11, 4, 6.5);
    blush(g, 0, -95, 31, 6, '#FFB3A0');
    fill(g, C.ink, path('M-15 -93C-6 -90 6 -90 15 -93C17 -72 -17 -72 -15 -93Z'));
    fill(g, '#fff', path('M-12 -92L-5 -90.800L-8.5 -84ZM5 -90.800L12 -92L8.5 -84Z'));
    fill(g, '#FF6F8E', oval(0, -80.5, 6.5, 3));
  });
  // The drum.
  filled(p, '#E23A55', path('M-46 -46C-54 -26 -48 -4 -40 4L40 4C48 -4 54 -26 46 -46Z'), (g) => {
    fill(g, '#B5243F', path('M20 -50L60 -50L60 8L30 8C38 -12 34 -34 20 -50Z'));
    dots(g, C.mung, [-36, -18, 0, 18, 36].map((x) => [x, -27 + 4 * (1 - (x / 40) ** 2), 4] as const));
  });
  p.shape('#FFF3DC', oval(0, -46, 46, 14));
  p.detail((g) => fill(g, '#F0D3A2', oval(0, -46, 20, 5.5)));
  // Arms out to both sides, fists ready for the sticks.
  for (const s of [-1, 1]) p.tube(SKIN, 17, [[s * 45, -78], [s * 72, -70], [s * 70, -88]], 4);
  const seat = [[-84, -2, 23], [-54, 2, 26], [-20, 6, 24], [18, 6, 25], [54, 2, 26], [86, -2, 22]] as const;
  cloud(STORM, seat, (g) => {
    within(g, seat);
    fill(g, '#7466B4', path('M-110 6C-60 20 60 20 110 6L110 40L-110 40Z'));
    line(g, '#CFC6F0', 5.5, (h) => {
      for (const [x, y, r] of [[-54, 2, 18], [18, 6, 17], [86, -2, 14]] as const) {
        h.moveTo(x + r * Math.cos(3.7), y + r * Math.sin(3.7));
        h.arc(x, y, r, 3.7, 4.8);
      }
    });
  })(p);
}, { ink: 4.6, border: 13, res: 1.4 });
/** Held at the origin, pointing up. */
const drumstick = sprite(-18, -62, 18, 18, (p) => {
  p.tube('#FFD98F', 7, [[0, 6], [0, -44]], 3.6);
  p.shape(C.mung, oval(0, -46, 8, 8.5));
  p.shape(SKIN, oval(0, 0, 11, 10));
  p.detail((g) => line(g, '#C94B45', 2.6, path('M-6 -3L-6 4M0 -4L0 5M6 -3L6 4')));
}, { ink: 4, border: 11, res: 1.4 });
const boltMark = sprite(-24, -34, 24, 12, (p) => p.shape('#FFD84A', path('M6 -27L-13 -9L-2 -9L-7 6L13 -14L2 -14Z')), { ink: 3.6, border: 10 });
const boltRing = ring(52, 11, C.orange, 5);

// ---------------------------------------------------------------- the dragon

const GOLD = '#FFC93C';
const GOLD_DEEP = '#F0932B';
const BELLY = '#FFF3CB';
const MANE = '#F2456B';

const mane = (p: Pen): void => {
  const tuft = path('M0 -17C24 -22 50 -18 78 -34C74 -8 48 18 0 18Z');
  for (const [x, y, a, k, color] of [
    [-20, 34, 2.3, 0.9, '#FF7A3C'], [-34, 16, 2.75, 1.05, MANE], [-40, -8, 3.2, 1.15, '#FF7A3C'], [-34, -30, 3.7, 1.05, MANE], [-14, -46, 4.2, 0.8, '#FF7A3C'],
  ] as const) p.at(x, y, a, () => p.shape(color, tuft), k, -k);
};
const horn = (p: Pen, k: number): void => p.at(0, 0, 0, () => {
  p.shape('#FFF0D2', path('M-14 2C-20 -24 -36 -40 -64 -48C-68 -56 -60 -62 -52 -58C-44 -56 -38 -53 -32 -49C-34 -60 -38 -68 -46 -76C-46 -84 -38 -86 -32 -80C-18 -68 -12 -52 -8 -36C2 -24 8 -12 10 0Z'));
  p.detail((g) => line(g, '#E5BE8B', 4, path('M-6 -8L4 -13M-12 -22L-2 -28')));
}, k);

/** Lower jaw with the beard; the fire comes out between it and the head. */
const dragonJaw = sprite(-70, -20, 112, 110, (p) => {
  for (const [x, y, a, k, color] of [[-24, 46, 1.95, 0.62, MANE], [4, 54, 1.65, 0.66, '#FF7A3C'], [30, 52, 1.35, 0.52, MANE]] as const) {
    p.at(x, y, a, () => p.shape(color, path('M0 -17C24 -20 50 -14 78 -26C72 0 48 18 0 18Z')), k);
  }
  p.shape('#A32648', path('M-40 -6L70 6L74 40L-30 44Z'));
  p.detail((g) => fill(g, '#FF7FA0', path('M-10 34C4 18 40 16 60 26C66 34 60 42 40 42L-4 44Z')));
  filled(p, GOLD, path('M-44 14C-24 40 24 40 62 28C76 24 88 34 82 46C66 66 14 72 -20 62C-48 54 -58 32 -44 14Z'), (g) =>
    fill(g, BELLY, path('M-60 44C-20 56 40 56 90 36L90 80L-60 80Z')));
  p.shape('#fff', path('M52 31L59 17L66 28Z'), 3.6);
}, { ink: 5, border: 14, res: 1.5 });

const dragonHead = sprite(-134, -156, 124, 84, (p) => {
  mane(p);
  p.at(22, -56, 0.32, () => horn(p, 0.86));
  p.at(-14, -48, 0, () => horn(p, 1));
  // Ear.
  p.shape(GOLD, path('M-44 -28C-66 -48 -88 -46 -96 -38C-90 -20 -66 -8 -46 -8Z'));
  p.detail((g) => fill(g, '#FF9DB4', path('M-52 -26C-66 -36 -78 -38 -86 -34C-78 -24 -64 -16 -52 -16Z')));
  const skull = path('M-52 20C-66 -8 -58 -50 -20 -62C2 -68 24 -62 36 -50C44 -46 54 -48 62 -52C80 -58 102 -44 104 -24C106 -4 96 8 80 10C58 14 44 8 24 18C8 28 -14 42 -34 38C-44 36 -50 28 -52 20Z');
  filled(p, GOLD, skull, (g) => {
    fill(g, GOLD_DEEP, path('M-70 8C-40 34 -8 30 14 10C40 -2 70 10 110 -14L110 50L-70 50Z'));
    fill(g, GOLD, path('M-70 0C-40 24 -8 22 14 4C40 -8 70 2 110 -22L110 -80L-70 -80Z'));
    line(g, GOLD_DEEP, 4, path('M-46 -28C-42 -34 -36 -36 -32 -34M-40 -14C-36 -20 -30 -22 -26 -20'));
    fill(g, '#FFE68F', oval(84, -42, 13, 6, 0.3));
  });
  // Upper fangs, then the muzzle rolls over them.
  p.shape('#fff', path('M66 8L72 26L81 8Z'), 3.6);
  p.shape('#fff', path('M30 11L34 24L42 9Z'), 3.6);
  p.detail((g) => {
    fill(g, C.ink, oval(92, -28, 4.5, 6.5, 0.5));
    fill(g, C.ink, oval(74, -32, 3.6, 5.5, 0.4));
    fill(g, '#FF8FA6', oval(-14, 12, 14, 8.5, -0.2));
  });
  for (const [x, y, k] of [[44, -26, 0.8], [6, -20, 1]] as const) p.at(x, y, 0, () => {
    p.shape('#fff', oval(0, 0, 18, 21), 4);
    p.detail((g) => {
      fill(g, C.ink, oval(4, 2, 12.5, 15.5));
      fill(g, '#C2407A', oval(4, 8, 8, 7));
      fill(g, C.ink, oval(4, 3, 7, 9));
      fill(g, '#fff', oval(8, -5, 4.6, 5.4));
      fill(g, '#fff', oval(-1, 9, 2.4));
    });
  }, k);
  // Brows like licks of fire.
  p.shape(MANE, path('M-20 -40C-8 -52 12 -52 26 -40C16 -40 8 -38 2 -34C-6 -36 -14 -38 -20 -40Z'), 4);
  p.shape(MANE, path('M34 -47C42 -56 56 -56 66 -46C58 -46 52 -45 48 -42C44 -44 40 -46 34 -47Z'), 4);
}, { ink: 5, border: 14, res: 1.5 });

const dragonLeg = sprite(-34, -20, 52, 66, (p) => {
  p.shape(GOLD, path('M-18 -8C-22 -20 22 -20 20 -4C18 10 8 16 6 26L-10 26C-14 12 -16 2 -18 -8Z'));
  for (const [x, y, a] of [[22, 36, 0.5], [6, 42, 0.1], [-10, 38, -0.4]] as const) {
    p.at(x, y, a, () => p.shape('#fff', path('M-5 0C-4 10 2 16 8 18C8 10 8 4 6 -2Z'), 3.4));
    p.shape(GOLD, oval(x, y - 6, 10, 9));
  }
  p.detail((g) => {
    fill(g, GOLD, oval(4, 24, 13, 10));
    line(g, GOLD_DEEP, 4, path('M-8 0C-4 4 2 4 6 0M-4 12C-1 15 3 15 6 12'));
  });
}, { ink: 4.6, border: 13, res: 1.4 });
const dragonTail = sprite(-34, -50, 96, 50, (p) => {
  for (const [a, k, color] of [[0.62, 0.9, MANE], [-0.62, 0.9, MANE], [0, 1.1, '#FF7A3C']] as const) {
    p.at(0, 0, a, () => p.shape(color, path('M-8 -12C14 -22 44 -18 74 -4C48 -2 40 8 22 14C10 18 -4 16 -8 12Z')), k);
  }
}, { ink: 4.6, border: 13, res: 1.4 });
/** Scroll clouds, the kind carved on temple gates. */
const scroll = sprite(-62, -34, 62, 30, (p) => {
  p.shape('#FFF8EA', path('M-52 16C-62 4 -50 -8 -38 -4C-36 -20 -14 -26 -4 -14C8 -28 34 -22 34 -6C48 -10 60 4 50 16C46 22 -46 22 -52 16Z'));
  p.detail((g) => line(g, '#FFB57A', 4.4, (h) => {
    for (const [x, y, r] of [[-16, -4, 9], [20, -2, 9]] as const) {
      h.moveTo(x + r, y);
      h.arc(x, y, r, 0, 4.3, true);
    }
    h.moveTo(-36, 12);
    h.lineTo(36, 12);
  }));
}, { ink: 4, border: 12, res: 1.4 });

const HEAD = 1.2; // size of the head
const SPINE = 54; // points along the body
const LENGTH = 1060;
const spineX = new Float32Array(SPINE);
const spineY = new Float32Array(SPINE);
const normX = new Float32Array(SPINE);
const normY = new Float32Array(SPINE);
const thick = Float32Array.from({ length: SPINE }, (_, i) => {
  const v = i / (SPINE - 1);
  return 40 * (0.72 + 0.28 * Math.sin(Math.min(1, v * 5) * 1.57)) * (1 - v ** 1.7 * 0.8);
});

/** Lays the body out behind the neck at (x, y): coils travel down it like a ribbon on a stick. */
function layBody(x: number, y: number, dir: number, a: number): void {
  for (let i = 0; i < SPINE; i++) {
    const d = (i / (SPINE - 1)) * LENGTH;
    const amp = 88 * Math.min(1, d / 170) * (1 - 0.35 * (d / LENGTH));
    spineX[i] = x - dir * d * 0.9;
    spineY[i] = y + d * 0.03 + amp * (Math.sin(d * 0.0129 - a * 0.085 - 0.4) + 0.4);
  }
  for (let i = 0; i < SPINE; i++) {
    const p = Math.max(0, i - 1);
    const n = Math.min(SPINE - 1, i + 1);
    const dx = spineX[n]! - spineX[p]!;
    const dy = spineY[n]! - spineY[p]!;
    const m = Math.hypot(dx, dy) || 1;
    // Always the side of the back.
    normX[i] = (-dir * dy) / m;
    normY[i] = (dir * dx) / m;
  }
}

/** Closed strip along the body between two heights across it (1 = back, -1 = belly). */
function strip(g: G, top: number, bottom: number, from = 0, to = SPINE - 1): void {
  g.beginPath();
  for (let i = from; i <= to; i++) {
    const w = thick[i]! * top;
    if (i > from) g.lineTo(spineX[i]! + normX[i]! * w, spineY[i]! + normY[i]! * w);
    else g.moveTo(spineX[i]! + normX[i]! * w, spineY[i]! + normY[i]! * w);
  }
  for (let i = to; i >= from; i--) {
    const w = thick[i]! * bottom;
    g.lineTo(spineX[i]! + normX[i]! * w, spineY[i]! + normY[i]! * w);
  }
  g.closePath();
}

/** One lick of flame standing on (x, y). */
function tongue(g: G, x: number, y: number, r: number, h: number, lean: number): void {
  g.moveTo(x - r, y);
  g.bezierCurveTo(x - r, y - h * 0.42, x + lean * 0.3 - r * 0.3, y - h * 0.5, x + lean, y - h);
  g.bezierCurveTo(x + lean * 0.5 + r * 0.7, y - h * 0.6, x + r, y - h * 0.42, x + r, y);
  g.arc(x, y, r, 0, Math.PI);
}

/** Everything the dragon breathes out, as one path; `k` shrinks it for the inner colours. */
function breath(g: G, o: Shot, mx: number, my: number, dir: number, k: number): void {
  const a = o.age;
  const floor = o.y + SHOTS.dragon.box![1];
  // Out over the lower jaw, then bending down to the floor.
  const bx = o.x + dir * (150 + Math.sin(a * 0.13) * 10);
  const tx = o.x + dir * (104 + Math.sin(a * 0.13) * 16);
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const v = frac(i / 16 + a * 0.045);
    const u = 1 - v;
    const r = (21 + 25 * v) * k;
    const x = u * u * mx + 2 * u * v * bx + v * v * tx + (NOISE[i + 3]! - 0.5) * 44 * v;
    const y = u * u * my + 2 * u * v * (my + 26) + v * v * (floor - 40);
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  for (let i = 0; i < 14; i++) {
    // It rolls away along the floor to both ends of the area that hurts.
    const v = frac(i / 14 + a * 0.024);
    const s = i % 2 ? -1 : 1;
    const r = 35 * (1 - v * 0.55) * k;
    tongue(g, o.x + dir * (28 + s * v * 122), floor - r / k, r, (92 - 46 * v + 16 * Math.sin(a * 0.7 + i * 2)) * k, -dir * s * 14 * k);
  }
}

function drawDragon(g: G, o: Shot): void {
  const dir = o.vx < 0 ? -1 : 1;
  const a = o.age;
  const nod = Math.sin(a * 0.11);
  const hx = o.x - dir * 8;
  const hy = o.y - 88 + nod * 12;
  const tilt = dir * (0.16 + nod * 0.05);
  layBody(hx - dir * 34, hy + 22, dir, a);
  g.lineJoin = g.lineCap = 'round';
  const end = SPINE - 1;

  for (let i = 0; i < 3; i++) {
    const at = 9 + i * 13;
    put(g, scroll(), spineX[at]! - dir * 20, spineY[at]! + (i % 2 ? 74 : -66) + Math.sin(a * 0.07 + i * 2) * 8, 0, (i % 2 ? -1 : 1) * (1.15 - i * 0.12), 1.15 - i * 0.12);
  }
  put(g, dragonTail(), spineX[end]!, spineY[end]!, Math.atan2(spineY[end]! - spineY[end - 2]!, spineX[end]! - spineX[end - 2]!) + Math.sin(a * 0.2) * 0.2, 1);
  // Far legs.
  for (const at of [8, 25]) {
    put(g, dragonLeg(), spineX[at]! + dir * 24, spineY[at]! + thick[at]! * 0.5, dir * (Math.sin(a * 0.16 + at + 2) * 0.4 - 0.2), dir * 0.86, 0.86);
  }
  // Flames down the back.
  g.beginPath();
  for (let i = 1; i < end - 1; i++) {
    const w = thick[i]! * 0.8;
    const x = spineX[i]! + normX[i]! * w;
    const y = spineY[i]! + normY[i]! * w;
    const h = 15 + thick[i]! * 0.62;
    const ux = normY[i]! * dir; // towards the tail
    const uy = -normX[i]! * dir;
    const b = 11 + thick[i]! * 0.12;
    g.moveTo(x - ux * b, y - uy * b);
    g.quadraticCurveTo(x + normX[i]! * h * 0.8 - ux * b * 0.4, y + normY[i]! * h * 0.8 - uy * b * 0.4, x + normX[i]! * h + ux * h * 0.8, y + normY[i]! * h + uy * h * 0.8);
    g.quadraticCurveTo(x + normX[i]! * h * 0.3 + ux * b, y + normY[i]! * h * 0.3 + uy * b, x + ux * b, y + uy * b);
    g.closePath();
  }
  stamp(g, MANE, 4.6, 7);
  strip(g, 1, -1);
  stamp(g, GOLD, 5, 8);
  strip(g, -0.38, -1);
  g.fillStyle = BELLY;
  g.fill();
  strip(g, -0.12, -0.38);
  g.fillStyle = GOLD_DEEP;
  g.fill();
  // Belly plates and scales.
  g.strokeStyle = '#F2C375';
  g.lineWidth = 4;
  g.beginPath();
  for (let i = 1; i < end; i++) {
    const w = thick[i]!;
    g.moveTo(spineX[i]! - normX[i]! * w * 0.5, spineY[i]! - normY[i]! * w * 0.5);
    g.lineTo(spineX[i]! - normX[i]! * w * 0.94, spineY[i]! - normY[i]! * w * 0.94);
  }
  g.stroke();
  g.strokeStyle = GOLD_DEEP;
  g.lineWidth = 4.4;
  g.beginPath();
  for (let i = 1; i < end - 3; i++) {
    const w = thick[i]!;
    for (let j = 0; j < 2; j++) {
      const q = w * (j ? 0.26 : 0.68) * (i % 2 ? 1 : 0.86);
      const x = spineX[i]! + normX[i]! * q;
      const y = spineY[i]! + normY[i]! * q;
      const turn = Math.atan2(normY[i]!, normX[i]!) - dir * 1.57;
      const r = w * 0.2;
      g.moveTo(x + Math.cos(turn - 1.2) * r, y + Math.sin(turn - 1.2) * r);
      g.arc(x, y, r, turn - 1.2, turn + 1.2);
    }
  }
  g.stroke();
  for (const at of [11, 28]) {
    put(g, dragonLeg(), spineX[at]! + dir * 14, spineY[at]! + thick[at]! * 0.55, dir * Math.sin(a * 0.16 + at) * 0.4, dir, 1);
  }

  // Head: jaw, fire, then the rest over the fire's root.
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const chew = 0.34 + 0.06 * Math.sin(a * 0.9);
  put(g, dragonJaw(), hx - s * 6, hy + c * 6, tilt + dir * chew, dir * HEAD, HEAD);
  const mx = hx + c * dir * 62 - s * 26;
  const my = hy + s * dir * 62 + c * 26;
  breath(g, o, mx, my, dir, 1);
  stamp(g, FIRE[0], 5, 7);
  breath(g, o, mx, my, dir, 0.72);
  g.fillStyle = FIRE[1];
  g.fill();
  breath(g, o, mx, my, dir, 0.42);
  g.fillStyle = FIRE[2];
  g.fill();
  put(g, dragonHead(), hx, hy, tilt, dir * HEAD, HEAD);
  // Whiskers playing in front of the muzzle.
  g.beginPath();
  for (let i = 0; i < 2; i++) {
    const bx = hx + c * dir * (118 - i * 14) + s * 14;
    const by = hy + s * dir * (118 - i * 14) - c * 14;
    const flow = Math.sin(a * 0.17 + i * 1.4) * 12;
    g.moveTo(bx, by);
    // One curls up, the other reaches ahead.
    if (i) g.bezierCurveTo(bx + dir * 26, by - 4 + flow, bx + dir * 30, by - 60, bx + dir * (8 + flow * 0.5), by - 108);
    else g.bezierCurveTo(bx + dir * 26, by + 22, bx + dir * 52, by - 6 + flow, bx + dir * 56, by - 50 + flow);
  }
  g.strokeStyle = C.cream;
  g.lineWidth = 17;
  g.stroke();
  g.strokeStyle = C.ink;
  g.lineWidth = 10.5;
  g.stroke();
  g.strokeStyle = '#FF7A3C';
  g.lineWidth = 5;
  g.stroke();
}

// ---------------------------------------------------------------- the drawings

function drawCracker(g: G, o: Shot): void {
  const k = clamp01(o.age / SHOTS.cracker.life);
  g.globalAlpha = 0.35 + 0.5 * k;
  put(g, crackerRing(), o.x, o.y, o.age * 0.04, 0.9 + 0.1 * outBack(Math.min(1, k * 2)));
  g.globalAlpha = 1;
  const swell = 1 + 0.3 * k ** 4;
  const rock = Math.sin(o.age * 1.3 + o.id) * 0.05 * (1 + 3 * k);
  const top = o.y + 12 - 30 * swell;
  // The fuse, cut off where the spark has eaten it.
  const q = 1 - k * 0.94;
  const lean = o.dir;
  const x0 = o.x - rock * 30;
  g.beginPath();
  g.moveTo(x0, top + 3);
  g.quadraticCurveTo(x0 - lean * 3 * q, top - 14 * q, x0 + lean * (-6 * q * (1 - q) + 12 * q * q), top - 28 * q * (1 - q) - 15 * q * q);
  g.lineCap = 'round';
  for (const [color, w] of [[C.cream, 13], [C.ink, 8], ['#D9A96C', 3.2]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  }
  put(g, crackerBody(), o.x, o.y + 12 - 12 * swell, rock, lean * swell * (1 + 0.05 * Math.sin(o.age * 1.7)), swell);
  put(g, spark(), x0 + lean * (-6 * q * (1 - q) + 12 * q * q), top - 28 * q * (1 - q) - 15 * q * q, o.age * 0.7, 0.72 + 0.25 * Math.sin(o.age * 2.1));
}

function drawQuake(g: G, o: Shot): void {
  const floor = o.y + SHOTS.quake.r;
  const d = o.dir;
  const out = Math.min(1, (o.age + 2) / 5, (SHOTS.quake.life + 2 - o.age) / 9);
  // The crack left behind, a jagged sliver lying on the floor.
  const long = Math.min(o.age * 7.5, 150);
  if (long > 12) {
    const n = 9;
    g.beginPath();
    g.moveTo(o.x + d * 16, floor + 1);
    for (let i = 1; i < n; i++) g.lineTo(o.x - d * long * (i / n), floor + 1 - (i % 2 ? 5 : 1.5) * out);
    g.lineTo(o.x - d * long, floor + 1);
    for (let i = n - 1; i > 0; i--) g.lineTo(o.x - d * long * (i / n), floor + 2 + (i % 2 ? 1.5 : 7) * out);
    g.closePath();
    g.fillStyle = C.ink;
    g.fill();
  }
  for (let i = 0; i < 3; i++) {
    const v = frac(o.age * 0.06 + i / 3);
    put(g, dust[i & 1]!(), o.x - d * (24 + v * 58), floor - 8 - v * 20, 0, Math.sin(v * Math.PI) * 0.8 * out + 0.01);
  }
  const jump = (i: number) => out * (0.8 + 0.24 * Math.abs(Math.sin(o.age * 0.42 + i * 1.1)));
  put(g, slabs[0]!(), o.x - d * 24, floor + 3, -d * 0.1, d * 0.95, jump(0) * 0.95);
  put(g, worm(), o.x - d * 9, floor - 20 - 14 * Math.abs(Math.sin(o.age * 0.42 + 0.6)), d * Math.sin(o.age * 0.8) * 0.25, d * out, out);
  put(g, slabs[2]!(), o.x + d * 14, floor + 3, d * 0.12, d, jump(2));
  put(g, slabs[1]!(), o.x - d * 5, floor + 4, 0, d * 0.95, jump(1) * 0.72);
}

function drawCrust(g: G, o: Shot): void {
  const { arm, life, r } = SHOTS.crust;
  if (o.vy !== 0 || o.age < 3) return put(g, crustDisc(), o.x, o.y, o.age * 0.3 * (o.n - 1 || 0.6), Math.min(1, (o.age + 3) / 8));
  const a = o.age - arm!;
  const left = life + 1 - o.age;
  // Half asleep until it is armed, blinking before it crumbles.
  const k = (a < 0 ? 0.78 : a < 10 ? 0.78 + 0.22 * outBack(a / 10) : 1) * clamp01(left / 8);
  if (left < 50 && left % 10 < 3) g.globalAlpha = 0.45;
  const breathe = 1 + 0.03 * Math.sin(o.age * 0.12 + o.n * 2);
  put(g, crustTrap(), o.x, o.y + Math.min(16, r) + 2, 0, k * (2 - breathe) * (o.n % 2 ? -1 : 1), k * breathe);
  g.globalAlpha = 1;
}

function drawRainCloud(g: G, o: Shot): void {
  const { arm, box } = SHOTS.raincloud;
  const [hw, hh] = box!;
  const top = o.y - hh;
  const bottom = o.y + hh;
  const k = inOut(o, 16, 14);
  const from = top + 56;
  g.lineCap = 'round';
  if (o.age < arm!) {
    // Where the shower will be.
    g.setLineDash([16, 18]);
    g.lineDashOffset = o.age * -1.8;
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(o.x + s * hw, from);
      g.lineTo(o.x + s * hw, bottom);
    }
    for (const [color, w] of [[C.cream, 11], ['#5B8FE0', 4.5]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
    }
    g.setLineDash([]);
  }
  const pour = clamp01((o.age - arm! + 8) / 12) * k;
  if (pour > 0) {
    g.fillStyle = 'rgba(108, 178, 240, 0.2)';
    g.fillRect(o.x - hw, from, hw * 2, (bottom - from) * pour);
    g.beginPath();
    for (let i = 0; i < 15; i++) {
      const v = frac(NOISE[i]! + o.age * (0.036 + 0.01 * NOISE[i + 20]!));
      if (v > pour) continue;
      const x = o.x + ((i * 7) % 15 / 14 - 0.5) * 2 * (hw - 5);
      const y = from + v * (bottom - from - 34);
      g.moveTo(x, y);
      g.lineTo(x - 2, y + 25);
    }
    g.strokeStyle = C.ink;
    g.lineWidth = 7.5;
    g.stroke();
    g.strokeStyle = '#8AD4FA';
    g.lineWidth = 4;
    g.stroke();
    // Crowns where it hits.
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const v = frac(o.age * 0.055 + i / 3);
      const x = o.x + (NOISE[(i * 5 + ((o.age * 0.055 + i / 3) | 0)) & 127]! - 0.5) * 1.7 * hw;
      const h = 5 + 12 * v;
      const w = 5 + 11 * v;
      if (v > 0.75) continue;
      g.moveTo(x - w, bottom - h);
      g.lineTo(x - w * 0.45, bottom - 2);
      g.moveTo(x + w, bottom - h);
      g.lineTo(x + w * 0.45, bottom - 2);
      g.moveTo(x, bottom - h * 1.3);
      g.lineTo(x, bottom - 4);
    }
    g.strokeStyle = C.ink;
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = '#DDF6FF';
    g.lineWidth = 3.4;
    g.stroke();
  }
  const sulk = Math.sin(o.age * 0.14);
  put(g, rainCloud(), o.x, top + 18 + sulk * 3, sulk * 0.03, k * (1 + sulk * 0.02), k * (1 - sulk * 0.03));
}

function drawSmoke(g: G, o: Shot): void {
  const R = SHOTS.smoke.r;
  const grow = outBack(clamp01((o.age + 2) / 14));
  const fade = clamp01((SHOTS.smoke.life + 1 - o.age) / 26);
  const k = grow * (0.35 + 0.65 * fade);
  if (fade < 0.35) g.globalAlpha = fade / 0.35;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * TAU + o.age * 0.012 + o.id;
    const d = i === 8 ? 0 : R * (0.6 + 0.05 * Math.sin(o.age * 0.09 + i * 2.2)) * k;
    const r = (i === 8 ? R * 0.62 : R * (0.33 + 0.1 * NOISE[(i + o.id * 3) & 127]! + 0.03 * Math.sin(o.age * 0.13 + i * 1.7))) * k;
    const [x, y] = [o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.94];
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  stamp(g, '#DDD2EA', 4, 5.5);
  g.beginPath();
  for (let i = 0; i < 8; i += 2) {
    const a = (i / 8) * TAU + o.age * 0.012 + o.id;
    const d = R * 0.58 * k;
    const r = R * 0.24 * k;
    const [x, y] = [o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.94];
    g.moveTo(x + r * Math.cos(0.3), y + r * Math.sin(0.3));
    g.arc(x, y, r, 0.3, 2.1);
  }
  g.strokeStyle = '#B5A2CE';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.stroke();
  const cough = o.age % 40 < 8 ? Math.sin((o.age % 40) * 0.8) * 0.16 : 0;
  put(g, smokeFace(), o.x, o.y + Math.sin(o.age * 0.08) * 2, cough * 0.6, k * (1 + cough), k * (1 - cough));
  g.globalAlpha = 1;
}

/** Zigzag from the clouds to the floor: `w` half width, `flip` mirrors it. */
function boltPath(g: G, x: number, top: number, floor: number, w: number, flip: number): void {
  const n = 9;
  const step = (floor - top) / n;
  g.beginPath();
  g.moveTo(x - w, top);
  for (let i = 1; i < n; i++) {
    const s = flip * (i % 2 ? 1 : -1);
    g.lineTo(x + s * 19 - w * (1 - i * 0.05), top + step * (i + s * 0.16));
  }
  g.lineTo(x, floor);
  for (let i = n - 1; i > 0; i--) {
    const s = flip * (i % 2 ? 1 : -1);
    g.lineTo(x + s * 19 + w * (1 - i * 0.05), top + step * (i - s * 0.16));
  }
  g.lineTo(x + w, top);
  g.closePath();
}

const SEAT = 392; // height of the thunder god's cloud over the floor

function drawThunder(g: G, o: Shot, t: number, s: State): void {
  const { arm, life, box } = SHOTS.thunder;
  const [hw, hh] = box!;
  const top = o.y - hh;
  const floor = o.y + hh;
  const a = o.age - arm!;
  const side = o.n % 2 ? -1 : 1;
  if (a < 0) {
    const k = clamp01(o.age / arm!);
    g.globalAlpha = 0.14 + 0.24 * k;
    g.fillStyle = '#FFE680';
    g.fillRect(o.x - hw * k, top, hw * 2 * k, hh * 2);
    g.globalAlpha = 1;
    g.setLineDash([18, 20]);
    g.lineDashOffset = o.age * -3;
    g.lineCap = 'round';
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(o.x + s * hw, floor - SEAT);
      g.lineTo(o.x + s * hw, floor - 12);
    }
    for (const [color, w] of [[C.cream, 12], [C.orange, 5]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
    }
    g.setLineDash([]);
    put(g, boltRing(), o.x, floor + 1, 0, 0.7 + 0.3 * outBack(Math.min(1, k * 2)) + 0.05 * Math.sin(o.age * 0.9));
    put(g, boltMark(), o.x, floor - 14 - 5 * Math.abs(Math.sin(o.age * 0.35)), 0, 0.7 + 0.5 * k);
  } else {
    const left = clamp01((life + 1 - o.age) / 6);
    const w = hw * 0.78 * (a < 2 ? 1.2 : 0.35 + 0.65 * left);
    const flip = ((a / 3) | 0) % 2 ? side : -side;
    boltPath(g, o.x, top, floor + 4, w, flip);
    stamp(g, '#FFD02E', 5.5, 8);
    boltPath(g, o.x, top, floor - 16, w * 0.46, flip);
    g.fillStyle = '#FFFDE8';
    g.fill();
    // Splash on the floor.
    const r = 34 + 40 * outCubic(clamp01(a / 9));
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const b = Math.PI + (i / 12) * Math.PI;
      const d = r * (i % 2 ? 1 : 0.5) * (0.35 + 0.65 * left);
      g.lineTo(o.x + Math.cos(b) * d * 1.25, floor + 3 + Math.sin(b) * d * 0.8);
    }
    g.closePath();
    stamp(g, '#FFF2A0', 4, 5);
  }
  // Bolts close together share one god. The newest has him, as it is drawn on top, and he
  // slides over from where he sat before.
  let x = o.x;
  let struck = a >= 0 && a < 5;
  let moved = false;
  for (const p of s.shots) {
    if (p === o || p.kind !== 'thunder' || p.age < 0 || p.owner !== o.owner || Math.abs(p.x - o.x) > 170) continue;
    if (p.n > o.n) return;
    if (p.n === o.n - 1) {
      x = p.x + (o.x - p.x) * outCubic(clamp01(o.age / 10));
      moved = true;
    }
    if (p.age >= arm! && p.age < arm! + 5) struck = true;
  }
  const come = moved ? clamp01((life + 1 - o.age) / 5) : inOut(o, 9, 5);
  // He drums in turns and strikes with both sticks at once.
  const beat = Math.sin(t * 40);
  const y = floor - SEAT + (struck ? 6 : 0) + Math.sin(t * 9) * 2;
  put(g, thunderGod(), x, y, 0, come * (struck ? 1.06 : 1), come);
  for (const s of [-1, 1]) {
    const down = struck ? 1 : clamp01(0.5 + 0.9 * beat * s);
    put(g, drumstick(), x + s * 70 * come, y - 90 * come, s * (0.25 - 2.25 * down), come);
  }
}

export const SHOTS_A: ShotArt = {
  water(g, o) {
    const a = Math.atan2(o.vy, o.vx);
    const d = heading(o);
    const k = Math.min(1, (o.age + 4) / 7);
    put(g, squirts[(o.age >> 2) & 1]!(), o.x, o.y, a, k * (1 + 0.06 * Math.sin(o.age * 0.9)), d * k * (1 - 0.06 * Math.sin(o.age * 0.9)));
  },
  cracker: drawCracker,
  lantern(g, o) {
    const k = inOut(o, 10, 12);
    const bob = Math.sin(o.age * 0.09 + o.id) * 3;
    const turn = Math.sin(o.age * 0.06 + o.id) * 0.09;
    const y = o.y + bob;
    put(g, lanternBack(), o.x, y, turn, k);
    put(g, flameBit(), o.x + turn * 14, y - 13 * k, turn * 2 + Math.sin(o.age * 0.5) * 0.12, k * 0.66, k * (0.7 + 0.08 * Math.sin(o.age * 0.7)));
    put(g, lanternFront(), o.x, y, turn, k);
  },
  hat(g, o) {
    const k = Math.min(1, (o.age + 4) / 7, (SHOTS.hat.life + 1 - o.age) / 6);
    const rise = Math.max(-1, Math.min(1, o.vy / 14));
    // Two gusts winding up below it.
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 2; i++) {
      const a = o.age * 0.7 + i * Math.PI;
      const w = (26 - i * 7) * k;
      g.moveTo(o.x + Math.cos(a) * w, o.y + 24 + i * 11 + Math.sin(a) * w * 0.3);
      g.ellipse(o.x, o.y + 24 + i * 11, w, w * 0.3, 0, a, a + 2.3);
    }
    for (const [color, w] of [[C.ink, 7.5], ['#FFFFFF', 4]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w * k;
      g.stroke();
    }
    put(g, HATS[(o.age >> 1) % HATS.length]!(), o.x, o.y + 3, Math.sin(o.age * 0.35) * 0.13, k * (1 + rise * 0.05), k * (1 - rise * 0.12));
  },
  dropegg(g, o, _t, s) {
    const floor = floorUnder(s, o.x, o.y);
    if (floor !== null && floor - o.y < 700) {
      const near = clamp01(1 - (floor - o.y) / 700);
      put(g, eggRing(), o.x, floor, 0, 0.72 + 0.28 * near, 0.8 + 0.2 * near);
    }
    const k = Math.min(1, (o.age + 4) / 8);
    const fall = clamp01((o.vy - 5) / 8);
    if (fall > 0) put(g, whoosh(), o.x, o.y - 38, 0, 0.6 + 0.4 * fall, fall * (0.95 + 0.1 * Math.sin(o.age * 1.5)));
    put(g, eggBomb(), o.x, o.y, Math.sin(o.age * 0.42) * 0.14, k * (1 - fall * 0.05), k * (1 + fall * 0.07));
  },
  quake: drawQuake,
  crust: drawCrust,
  tear(g, o) {
    const a = Math.atan2(o.vy, o.vx) - Math.PI / 2;
    const k = Math.min(1, (o.age + 2) / 6);
    const wob = Math.sin(o.age * 0.6 + o.n) * 0.07;
    put(g, TEARS[o.n & 1]!(), o.x, o.y, a, k * (1 + wob), k * (1.04 - wob));
  },
  butter(g, o) {
    const left = SHOTS.butter.life + 1 - o.age;
    const k = outBack(clamp01((o.age + 1) / 9)) * clamp01(left / 12);
    if (left < 44 && left % 10 < 3) g.globalAlpha = 0.5;
    put(g, BUTTER[o.id % 3]!(), o.x, o.y + 12, 0, k * o.dir, 0.4 + 0.6 * k);
    g.globalAlpha = 1;
  },
  gust(g, o) {
    const d = heading(o);
    const k = Math.min(1, (o.age + 3) / 6, (SHOTS.gust.life + 2 - o.age) / 7) * (1 + (o.pw - 1) * 0.3);
    const puff = Math.sin(o.age * 0.8) * 0.05;
    // Leaves it has picked up on the way.
    for (let i = 0; i < 3; i++) {
      const a = o.age * 0.26 + i * 2.1;
      put(g, palmLeaf(), o.x - d * (16 - Math.cos(a) * 50) * k, o.y + Math.sin(a) * 42 * k, a * 1.6, 0.72 * k);
    }
    put(g, gale[(o.age >> 2) & 1]!(), o.x, o.y, 0, d * k * (1 + puff), k * (1 - puff));
  },
  mud(g, o) {
    const d = heading(o);
    const k = Math.min(1, (o.age + 3) / 6);
    const wob = Math.sin(o.age * 0.6) * 0.07;
    put(g, mudBall(), o.x, o.y, Math.atan2(o.vy, o.vx), k * (1 + wob), d * k * (1 - wob));
  },
  raincloud: drawRainCloud,
  fireball(g, o) {
    const d = heading(o);
    const k = Math.min(1, (o.age + 3) / 6, (SHOTS.fireball.life + 2 - o.age) / 8) * (1 + (o.pw - 1) * 0.45);
    const pulse = Math.sin(o.age * 0.7) * 0.04;
    const a = Math.atan2(o.vy, o.vx);
    put(g, fireBody(), o.x, o.y, a, k * (1 + pulse), k * (1 - pulse) * ((o.age >> 2) & 1 ? -1 : 1));
    put(g, fireFaces[o.pw < 1.25 ? 0 : o.pw < 1.65 ? 1 : 2]!(), o.x, o.y + Math.sin(o.age * 0.7) * 1.5, 0, d * k, k);
  },
  smoke: drawSmoke,
  pearl(g, o) {
    const k = inOut(o, 12, 14);
    const d = heading(o);
    put(g, pearlHalo(), o.x, o.y, o.age * 0.03, k * (1 + 0.07 * Math.sin(o.age * 0.2)));
    const flick = 1 + 0.06 * Math.sin(o.age * 0.9);
    put(g, pearlFire(), o.x, o.y, Math.atan2(o.vy, o.vx), k * flick, k * (2 - flick) * ((o.age >> 2) & 1 ? -1 : 1));
    put(g, pearlOrb(), o.x, o.y, Math.max(-0.5, Math.min(0.5, o.vy * 0.06)) * d, k * d, k);
  },
  bubble(g, o) {
    const k = inOut(o, 9, 4) * (0.92 + 0.12 * NOISE[o.n & 127]!);
    const wob = Math.sin(o.age * 0.22 + o.n * 1.7) * 0.07;
    put(g, BUBBLES[o.n % BUBBLES.length]!(), o.x, o.y, Math.sin(o.age * 0.07 + o.n) * 0.16, k * (1 + wob), k * (1 - wob));
  },
  puppethead(g, o, _t, s) {
    const f = s.fighters[o.owner];
    if (f && isUp(f) && f.char === 'roi' && f.act === ATTACK) {
      // Still on its spring; once he moves again a new head has grown.
      const x0 = f.x;
      const y0 = f.y - 50;
      const dx = o.x - x0;
      const dy = o.y + 14 - y0;
      const long = Math.hypot(dx, dy);
      if (long > 20 && long < 620) {
        const n = 26;
        const amp = Math.max(4, 12 - long * 0.018);
        g.beginPath();
        g.moveTo(x0, y0);
        for (let i = 1; i <= n; i++) {
          const v = (i - 0.5) / n;
          const w = (i % 2 ? amp : -amp) * 1.7;
          g.quadraticCurveTo(x0 + dx * v - (dy / long) * w, y0 + dy * v + (dx / long) * w, x0 + (dx * i) / n, y0 + (dy * i) / n);
        }
        g.lineJoin = g.lineCap = 'round';
        for (const [color, w] of [[C.cream, 11], [C.ink, 7], ['#C9D3E6', 3]] as const) {
          g.strokeStyle = color;
          g.lineWidth = w;
          g.stroke();
        }
      }
    }
    const back = o.vx * o.dir < 0;
    const turn = back ? -o.dir * (o.age - 30) * 0.2 : Math.sin(o.age * 0.5) * 0.24;
    const k = Math.min(1, (o.age + 4) / 6);
    put(g, teu(), o.x, o.y, turn, o.dir * k, k);
  },
  thunder: drawThunder,
  dragon: drawDragon,
};

// ---------------------------------------------------------------- bursts, splashes and trails

interface Bit { art: Art; x: number; y: number; vx: number; vy: number; g: number; drag: number; rot: number; vr: number; k: number; age: number; life: number; under: boolean; aim: boolean }
/** What was in the air a tick ago, to notice when it ends. */
interface Seen { id: number; kind: ShotKind; x: number; y: number; vx: number; vy: number; pw: number; n: number; dir: number; age: number; mark: number }
interface Blast { egg: boolean; x: number; y: number; r: number; age: number; life: number }

const BITS = 150;
const SEEN = 72;
const BLASTS = 8;
const MINE = new Set(Object.keys(SHOTS_A) as ShotKind[]);

const yolk = sprite(-44, -40, 44, 40, (p) => {
  filled(p, '#FFB22E', oval(0, 0, 32, 28), (g) => {
    fill(g, '#F28A1E', path('M-40 8C-16 28 20 26 40 2L40 40L-40 40Z'));
    fill(g, '#FFE08A', oval(-13, -15, 9, 4.5, -0.4));
  });
  p.detail((g) => {
    // Dizzy.
    line(g, C.ink, 3.2, (h) => {
      for (const s of [-1, 1]) {
        for (let i = 0; i <= 14; i++) {
          const a = i * 0.72;
          const d = 0.8 + i * 0.44;
          if (i) h.lineTo(s * 12 + Math.cos(a) * d, -3 + Math.sin(a) * d);
          else h.moveTo(s * 12 + d, -3);
        }
      }
      h.moveTo(-6, 12);
      h.quadraticCurveTo(-3, 8, 0, 12);
      h.quadraticCurveTo(3, 16, 6, 12);
    });
  });
}, { ink: 4, border: 0, res: 1.6 });

/** Runny egg white: a circle that cannot sit still. */
function runny(g: G, x: number, y: number, r: number, reverse = false): void {
  const n = 9;
  const at = (i: number): [number, number] => {
    const a = (i / n) * TAU + 0.3;
    const d = r * (0.8 + 0.34 * NOISE[((i % n) + n) % n + 7]!);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  };
  for (let j = 0; j <= n; j++) {
    const i = reverse ? n - j : j;
    const e = reverse ? -1 : 1;
    const [x1, y1] = at(i);
    const [x2, y2] = at(i + e);
    if (j) g.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
    else g.moveTo((x1 + x2) / 2, (y1 + y2) / 2);
  }
  g.closePath();
}

function burstStar(g: G, x: number, y: number, n: number, r: number, inner: number, turn: number, reverse = false): void {
  for (let j = 0; j < n * 2; j++) {
    const i = reverse ? n * 2 - 1 - j : j;
    const a = (i / n) * Math.PI + turn;
    const d = i % 2 ? inner : r;
    if (j) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

function drawBlast(g: G, b: Blast): void {
  const { x, y, r, age: a } = b;
  if (b.egg) {
    // Sunny side up.
    const k = outBack(clamp01((a + 1.5) / 8));
    const hole = clamp01((a - 8) / 12) ** 1.3;
    if (hole < 1) {
      g.beginPath();
      runny(g, x, y, r * 1.06 * k);
      if (hole > 0) runny(g, x, y, r * 1.06 * hole, true);
      stamp(g, '#F2A24A', 4.5, 6);
      g.beginPath();
      runny(g, x, y, r * 0.95 * k);
      if (hole > 0) runny(g, x, y, Math.min(r * 0.95 * k, r * 1.09 * hole + 2), true);
      g.fillStyle = '#FFFDF6';
      g.fill();
    }
    const last = 1 - clamp01((a - 11) / 11) ** 2;
    if (last > 0.02) put(g, yolk(), x, y - Math.max(0, a - 9) * 2.2, Math.sin(a * 0.5) * 0.2, k * last * (r / 84) * 1.05);
    return;
  }
  const k = outCubic(clamp01((a + 1.5) / 6));
  const hole = clamp01((a - 4) / 8) ** 1.3;
  if (hole >= 1) return;
  g.beginPath();
  burstStar(g, x, y, 9, r * 1.04 * k, r * 0.62 * k, 0.2);
  if (hole > 0) burstStar(g, x, y, 9, r * 1.04 * hole, r * 0.62 * hole, 0.2, true);
  stamp(g, '#F0384F', 4, 5.5);
  if (hole > 0.4) return;
  g.beginPath();
  burstStar(g, x, y, 9, r * 0.76 * k, r * 0.44 * k, 0.38);
  if (hole > 0) burstStar(g, x, y, 9, r * 1.1 * hole, r * 0.6 * hole, 0.38, true);
  g.fillStyle = '#FFD34D';
  g.fill();
  if (hole > 0) return;
  g.beginPath();
  burstStar(g, x, y, 7, r * 0.44 * k, r * 0.25 * k, 0);
  g.fillStyle = '#FFFBE6';
  g.fill();
}

/** Bursts, splashes and trails of these shots. */
export function createShotFxA(): FxLayer {
  const bits: Bit[] = Array.from({ length: BITS }, () => ({ art: spark, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 1, age: 0, life: 0, under: false, aim: false }));
  const seen: Seen[] = Array.from({ length: SEEN }, () => ({ id: -1, kind: 'water' as ShotKind, x: 0, y: 0, vx: 0, vy: 0, pw: 1, n: 0, dir: 1, age: 0, mark: 0 }));
  const blasts: Blast[] = Array.from({ length: BLASTS }, () => ({ egg: false, x: 0, y: 0, r: 0, age: 0, life: 0 }));
  let nextBit = 0;
  let nextBlast = 0;
  let mark = 0;
  let live = 0; // ticks until every bit is gone
  // The ultimates colour the whole screen a little.
  let gloom = 0;
  let heat = 0;
  let flash = 0;
  let rush = 0;
  let rushDir = 1;

  const toss = (art: Art, x: number, y: number, vx: number, vy: number, k: number, life: number, g: number, drag = 0.97): Bit => {
    const b = bits[nextBit]!;
    nextBit = (nextBit + 1) % BITS;
    b.art = art;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.g = g;
    b.drag = drag;
    b.rot = rnd(0, TAU);
    b.vr = rnd(-0.22, 0.22);
    b.k = k;
    b.age = 0;
    b.life = life;
    b.under = b.aim = false;
    live = Math.max(live, life);
    return b;
  };
  const spray = (arts: readonly Art[], n: number, x: number, y: number, v0: number, v1: number, k: number, life: number, g: number, a0 = 0, a1 = TAU): void => {
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + Math.random()) / n) * (a1 - a0);
      const v = rnd(v0, v1);
      toss(arts[i % arts.length]!, x + Math.cos(a) * 8, y + Math.sin(a) * 8, Math.cos(a) * v, Math.sin(a) * v, k * rnd(0.75, 1.15), life * rnd(0.75, 1.1), g);
    }
  };
  const drops = (art: Art, n: number, x: number, y: number, k: number): void => {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.08 + (0.84 * (i + Math.random() * 0.6)) / n);
      const b = toss(art, x, y, Math.cos(a) * rnd(2.5, 5.5), Math.sin(a) * rnd(3, 7), k * rnd(0.6, 1.1), rnd(18, 28), 0.42, 0.985);
      b.aim = true;
    }
  };
  /** A flame that stands still and burns down. */
  const lick = (x: number, y: number, k: number, life: number, up = 0.8): Bit => {
    const b = toss(flameBit, x, y, rnd(-0.4, 0.4), -rnd(0.3, 1) * up, k, life, 0, 0.96);
    b.rot = rnd(-0.25, 0.25);
    b.vr = rnd(-0.02, 0.02);
    return b;
  };

  const trail = (o: Shot, s: State): void => {
    const a = o.age;
    switch (o.kind) {
      case 'water':
        if (a % 4 === 1) toss(blueDrop, o.x - o.vx, o.y + 4, o.vx * 0.25, rnd(-1, 1), rnd(0.4, 0.62), 16, 0.3).aim = true;
        break;
      case 'tear':
        if (a % 7 === 3) toss(tearDrops[o.n & 1]!, o.x + rnd(-6, 6), o.y - 26, 0, 0, 0.45, 14, 0.12).aim = true;
        break;
      case 'mud':
        if (a % 5 === 2) toss(mudDrop, o.x - o.vx * 1.5, o.y + 6, o.vx * 0.2, 0, rnd(0.45, 0.7), 20, 0.35).aim = true;
        break;
      case 'lantern':
        if (a % 16 === 5) toss(twinkles[(a >> 4) % 3]!, o.x + rnd(-22, 22), o.y - 18, 0, -0.9, 0.6, 34, 0).under = true;
        break;
      case 'hat':
        if (a % 6 === 2 && o.vy < 0) toss(twinkles[0]!, o.x + rnd(-16, 16), o.y + 26, 0, 1, 0.55, 18, 0).under = true;
        break;
      case 'fireball':
        if (a % (o.pw > 1.5 ? 2 : 3) === 0) {
          const k = 1 + (o.pw - 1) * 0.45;
          lick(o.x - Math.sign(o.vx) * rnd(26, 40) * k, o.y + rnd(-16, 16) * k, rnd(0.4, 0.62) * k, 20).under = true;
        }
        break;
      case 'pearl':
        if (a % 5 === 0) {
          const b = a % 10 ? lick(o.x - o.vx * 4, o.y - o.vy * 4, 0.42, 20) : toss(twinkles[1]!, o.x + rnd(-14, 14), o.y + rnd(-14, 14), 0, -0.4, 0.62, 24, 0);
          b.under = true;
        }
        break;
      case 'quake':
        if (a % 7 === 3) toss(pebbles[a & 1]!, o.x + o.dir * 6, o.y - 14, -o.dir * rnd(0, 2), -rnd(4, 7), rnd(0.55, 0.9), 26, 0.45);
        break;
      case 'gust':
        if (a % 6 === 1) toss(palmLeaf, o.x - o.vx * 4, o.y + rnd(-34, 34), o.vx * 0.3, rnd(-1, 0.4), 0.6, 26, 0.05);
        break;
      case 'thunder':
        if (a === SHOTS.thunder.arm) {
          const floor = o.y + SHOTS.thunder.box![1];
          const b = toss(scorch, o.x, floor + 2, 0, 0, 1.15, 60, 0, 1);
          b.rot = b.vr = 0;
          b.under = true;
          spray([spark, twinkles[0]!, pebbles[0]!], 9, o.x, floor - 14, 5, 12, 1, 32, 0.42, -Math.PI + 0.15, -0.15);
          if (!calm.matches) flash = 1;
        }
        break;
      case 'dragon': {
        if (a < 2) {
          rush = 1;
          rushDir = o.vx < 0 ? -1 : 1;
        }
        const [hw, hh] = SHOTS.dragon.box!;
        const dir = o.vx < 0 ? -1 : 1;
        const floor = floorUnder(s, o.x, o.y + hh - 30);
        // A line of small fires where it has passed.
        if (a % 5 === 0 && floor !== null && floor < o.y + hh + 40) lick(o.x - dir * rnd(10, 60), floor - 12, rnd(0.8, 1.25), 58, 0).under = true;
        if (a % 3 === 0) toss(a % 2 ? spark : twinkles[0]!, o.x + dir * rnd(-hw, hw), o.y + rnd(-60, hh), dir * rnd(1, 5), -rnd(1, 4), rnd(0.5, 0.9), 34, -0.03);
        break;
      }
    }
  };

  const ended = (o: Seen): void => {
    const done = o.age >= SHOTS[o.kind].life - 1;
    switch (o.kind) {
      case 'water': return drops(blueDrop, done ? 3 : 7, o.x, o.y, 0.85);
      case 'tear': return drops(tearDrops[o.n & 1]!, 7, o.x, o.y + 6, 0.85);
      case 'mud': return drops(mudDrop, 9, o.x, o.y, 1.1);
      case 'bubble': {
        const b = toss(pop, o.x, o.y, 0, 0, 1.3, 11, 0);
        b.vr = 0;
        return drops(blueDrop, 4, o.x, o.y, 0.55);
      }
      case 'lantern': return spray([petal], 7, o.x, o.y, 2, 5, 1, 34, 0.1);
      case 'crust': return spray([crumb], done ? 5 : 9, o.x, o.y, 3, 7, 1.1, 28, 0.42, -Math.PI, 0);
      case 'fireball': {
        const k = 1 + (o.pw - 1) * 0.45;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          const b = lick(o.x + Math.cos(a) * 10, o.y + Math.sin(a) * 10, rnd(0.55, 0.8) * k, rnd(16, 26), 0);
          b.vx = Math.cos(a) * rnd(2.5, 5) * k;
          b.vy = Math.sin(a) * rnd(2.5, 5) * k;
          b.rot = a + Math.PI / 2;
        }
        return;
      }
      case 'pearl': return spray(twinkles, 9, o.x, o.y, 2, 6, 1, 30, 0);
      case 'hat': return spray([twinkles[0]!, dust[0]!], 6, o.x, o.y, 1, 3.5, 0.7, 20, 0);
      case 'puppethead': return spray([twinkles[0]!, twinkles[1]!], 5, o.x, o.y, 2, 4, 0.8, 20, 0);
      case 'quake': return spray(pebbles, 5, o.x, o.y + 14, 2, 6, 0.85, 26, 0.42, -Math.PI, 0);
      case 'raincloud': return drops(blueDrop, 6, o.x, o.y - SHOTS.raincloud.box![1] + 20, 0.8);
    }
  };

  return {
    add(ev) {
      for (const e of ev) {
        if (e.t !== 'burst' || (e.kind !== 'cracker' && e.kind !== 'dropegg')) continue;
        const b = blasts[nextBlast]!;
        nextBlast = (nextBlast + 1) % BLASTS;
        b.egg = e.kind === 'dropegg';
        b.x = e.x;
        b.y = e.y;
        b.r = e.r;
        b.age = 0;
        b.life = b.egg ? 23 : 13;
        if (b.egg) {
          spray(shells, 7, e.x, e.y, 6, 12, 1.15, 40, 0.45, -Math.PI + 0.1, -0.1);
          spray([plume], 4, e.x, e.y - 20, 3, 7, 0.9, 52, 0.06, -Math.PI + 0.4, -0.4);
        } else {
          spray(papers, 10, e.x, e.y, 4, 10, 1, 36, 0.24);
          spray(dust, 3, e.x, e.y, 1.5, 3, 1, 26, -0.03);
        }
      }
    },
    update(dt, s) {
      mark++;
      let storm = 0;
      let fire = 0;
      for (const o of s.shots) {
        if (o.age < 0 || !MINE.has(o.kind)) continue;
        if (o.kind === 'thunder') storm = 1;
        else if (o.kind === 'dragon') fire = 1;
        let at: Seen | null = null;
        let free: Seen | null = null;
        for (const e of seen) {
          if (e.id === o.id) {
            at = e;
            break;
          }
          if (e.id < 0) free ??= e;
        }
        at ??= free;
        if (!at) continue;
        const fresh = at.id !== o.id;
        if (fresh || at.age !== o.age) trail(o, s);
        at.id = o.id;
        at.kind = o.kind;
        at.x = o.x;
        at.y = o.y;
        at.vx = o.vx;
        at.vy = o.vy;
        at.pw = o.pw;
        at.n = o.n;
        at.dir = o.dir;
        at.age = o.age;
        at.mark = mark;
      }
      for (const e of seen) {
        if (e.id < 0 || e.mark === mark) continue;
        e.id = -1;
        // Out of the arena: nobody sees it go.
        if (Math.abs(e.x) < 1300 && e.y < 560) ended(e);
      }
      gloom += (storm - gloom) * Math.min(1, 0.1 * dt);
      heat += (fire - heat) * Math.min(1, 0.06 * dt);
      flash = Math.max(0, flash - 0.17 * dt);
      rush = Math.max(0, rush - dt / 55);
      for (const b of blasts) if (b.age < b.life) b.age += dt;
      if (live <= 0) return;
      live -= dt;
      for (const b of bits) {
        if (b.age >= b.life) continue;
        b.age += dt;
        const drag = dt === 1 ? b.drag : b.drag ** dt;
        b.vx *= drag;
        b.vy = b.vy * drag + b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
      }
    },
    under(g) {
      if (live > 0) stampBits(g, bits, true);
    },
    over(g) {
      for (const b of blasts) if (b.age < b.life) drawBlast(g, b);
      if (live > 0) stampBits(g, bits, false);
    },
    screen(g, w, h) {
      const tint = (color: string, a: number) => {
        if (a < 0.01) return;
        g.globalAlpha = a;
        g.fillStyle = color;
        g.fillRect(0, 0, w, h);
      };
      tint('#2E2358', gloom * 0.2);
      tint('#FF7A2E', heat * 0.06);
      tint('#FFFBE0', flash * flash * 0.24);
      if (rush > 0 && !calm.matches) {
        // Speed lines along both edges as the dragon comes in.
        g.globalAlpha = Math.min(1, rush * 1.6) * 0.85;
        g.beginPath();
        for (let i = 0; i < 14; i++) {
          const v = frac(NOISE[i]! + (1 - rush) * (2.2 + NOISE[i + 30]!));
          const long = w * (0.25 + 0.3 * NOISE[i + 50]!);
          const x = rushDir > 0 ? v * (w + long) : w - v * (w + long);
          const y = h * (i % 2 ? 0.86 + 0.13 * NOISE[i + 70]! : 0.14 - 0.13 * NOISE[i + 70]!);
          const t = h * 0.007 * (0.6 + NOISE[i + 90]!);
          g.moveTo(x, y - t);
          g.lineTo(x, y + t);
          g.lineTo(x - rushDir * long, y);
          g.closePath();
        }
        g.fillStyle = C.mung;
        g.fill();
      }
      g.globalAlpha = 1;
    },
    clear() {
      for (const b of bits) b.age = b.life = 0;
      for (const b of blasts) b.age = b.life = 0;
      for (const e of seen) e.id = -1;
      live = gloom = heat = flash = rush = 0;
    },
  };
}

function stampBits(g: G, bits: readonly Bit[], under: boolean): void {
  for (const b of bits) {
    if (b.age >= b.life || b.under !== under) continue;
    const v = b.age / b.life;
    const k = b.k * Math.min(1, 0.4 + b.age * 0.2) * (v > 0.6 ? 1 - ((v - 0.6) / 0.4) ** 2 : 1);
    if (k > 0.03) put(g, b.art(), b.x, b.y, b.aim ? Math.atan2(b.vy, b.vx) + Math.PI / 2 + Math.PI : b.rot, k);
  }
}
