// Projectiles of the skills, the ultimates and the surprises. Same rules as props.ts: every
// character is baked once and stamped; only steam, trails and target marks are live paths.

import { SHOTS } from '../game/data.ts';
import type { Shot, State } from '../game/types.ts';
import { C, INK_W, STICKER_W, type Pen } from './contracts.ts';
import { dots, line, oval, put, sprite, type Paint, type Sprite } from './props.ts';

type G = CanvasRenderingContext2D;
type Path = (g: G) => void;
export type Art = () => Sprite;

const TAU = Math.PI * 2;
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const outCubic = (k: number): number => 1 - (1 - k) ** 3;
/** Overshoots a little before it settles at 1. */
export const outBack = (k: number): number => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const frac = (v: number): number => v - Math.floor(v);

/** Fixed random numbers, so that stateless drawings can look irregular. */
export const NOISE = Float32Array.from({ length: 128 }, (_, i) => frac(Math.sin(i * 12.9898 + 4.1) * 43758.5453));

// ---------------------------------------------------------------- drawing helpers

/** Path builder from absolute SVG commands M, L, Q, C and Z. */
export function path(d: string): Path {
  const parts = d.match(/[MLQCZ][^MLQCZ]*/g)!.map((c) => [c[0]!, ...(c.match(/-?\d*\.?\d+/g) ?? []).map(Number)] as [string, ...number[]]);
  return (g) => {
    for (const [cmd, a, b, c, e, f, h] of parts) {
      if (cmd === 'M') g.moveTo(a!, b!);
      else if (cmd === 'L') g.lineTo(a!, b!);
      else if (cmd === 'Q') g.quadraticCurveTo(a!, b!, c!, e!);
      else if (cmd === 'C') g.bezierCurveTo(a!, b!, c!, e!, f!, h!);
      else g.closePath();
    }
  };
}

export function fill(g: G, color: string, shape: Path): void {
  g.fillStyle = color;
  g.beginPath();
  shape(g);
  g.fill();
}

/** A shape whose inside is painted by `inside`, clipped, with the ink line on top. */
export function filled(p: Pen, color: string, shape: Path, inside: Path, ink?: number): void {
  p.shape(color, shape, 0);
  p.detail((g) => {
    g.beginPath();
    shape(g);
    g.clip();
    inside(g);
  });
  p.shape('transparent', shape, ink);
}

/** Star with n rounded points. */
export const star = (n: number, R: number, r: number, round: number, rot = -Math.PI / 2) => (g: G): void => {
  const at = (i: number, d: number) => rot + ((i + d) * Math.PI) / n;
  const x = (i: number) => Math.cos(at(i, 0)) * (i % 2 ? r : R);
  const y = (i: number) => Math.sin(at(i, 0)) * (i % 2 ? r : R);
  g.moveTo((x(0) + x(2 * n - 1)) / 2, (y(0) + y(2 * n - 1)) / 2);
  for (let i = 0; i < 2 * n; i++) g.arcTo(x(i), y(i), x((i + 1) % (2 * n)), y((i + 1) % (2 * n)), i % 2 ? round * 0.4 : round);
  g.closePath();
};

const shinyEyes = (g: G, x: number, y: number, gap: number, r: number, tall = 1.15): void => {
  for (const s of [-1, 1]) {
    fill(g, C.ink, oval(x + s * gap, y, r, r * tall));
    fill(g, '#fff', oval(x + s * gap + r * 0.3, y - r * 0.42, r * 0.38));
    fill(g, '#fff', oval(x + s * gap - r * 0.35, y + r * 0.45, r * 0.18));
  }
};

const cheeks = (g: G, x: number, y: number, gap: number, r: number, color = '#FF9DB5'): void => {
  for (const s of [-1, 1]) fill(g, color, oval(x + s * gap, y, r, r * 0.62));
};

const smile = (g: G, x: number, y: number, r: number, w: number): void =>
  line(g, C.ink, w, (h) => h.arc(x, y, r, 0.25, Math.PI - 0.25));

/** The honeycomb of the slippers. */
export function hexes(g: G, color: string, x0: number, y0: number, x1: number, y1: number, r: number): void {
  g.fillStyle = color;
  g.beginPath();
  for (let x = x0, i = 0; x <= x1; x += r * 2.45, i++) {
    for (let y = y0 + (i % 2) * r * 1.35; y <= y1; y += r * 2.7) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        if (k) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else g.moveTo(x + r, y);
      }
      g.closePath();
    }
  }
  g.fill();
}

const bubbles = (list: readonly (readonly [number, number, number])[]): Path => (g) => {
  for (const [x, y, r] of list) {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
};

/** Outlined as one shape although it is built from circles. */
export const cloud = (color: string, list: readonly (readonly [number, number, number])[], inside?: Path): Paint => (p) => {
  p.shape(color, bubbles(list));
  p.detail((g) => {
    dots(g, color, list.map(([x, y, r]) => [x, y, r - 1.6] as const));
    inside?.(g);
  });
};

export const bit = (r: number, paint: Paint, ink = 3.2, border = 9, res = 1.6): Art => sprite(-r, -r, r, r, paint, { ink, border, res });

// ---------------------------------------------------------------- small shared art

const IVORY = '#FFF0C4';
const SOLE = '#F3B94E';
const HOLE = '#B9702F';
const RED = '#F2407A';
const DEEP = '#CB2A64';
const LIME = '#B9E24B';
const STRAW = '#F8E3AE';
const WEAVE = '#CDA05A';
const BILL = '#FF8E3C';
const MINT = '#74DDB9';
const CORAL = '#FF6F61';

export const dust = [
  cloud('#FFF4E0', [[-8, 4, 11], [8, 5, 10], [1, -6, 11]], (g) => line(g, '#E5CDB9', 2.6, (h) => h.arc(8, 5, 5.4, 0.2, 1.9))),
  cloud('#FFF4E0', [[-7, -2, 9], [6, 4, 11], [6, -8, 7]], (g) => line(g, '#E5CDB9', 2.6, (h) => h.arc(6, 4, 6, 0.4, 2.1))),
].map((paint) => bit(27, paint, 3.4, 0, 1.5));

export const steamPuff = [
  cloud('#FFFFFF', [[-12, 5, 15], [12, 6, 14], [0, -8, 16]], (g) => line(g, '#BFEBDD', 4, (h) => h.arc(12, 6, 8, 0.2, 1.9))),
  cloud('#FFFFFF', [[-10, -3, 13], [9, 6, 16], [8, -11, 10]], (g) => line(g, '#BFEBDD', 4, (h) => h.arc(9, 6, 9, 0.5, 2.3))),
].map((paint) => bit(40, paint, 4, 11, 1.5));

const slipperTop: Paint = (p) => {
  const sole = path('M-28 0C-28 -11 -14 -12 -4 -10C6 -8 10 -14 18 -13C33 -11 33 11 18 13C10 14 6 8 -4 10C-14 12 -28 11 -28 0Z');
  const strap = path('M1 -12C6 -17 15 -18 21 -14C25 -6 25 6 21 14C15 18 6 17 1 12C5 6 5 -6 1 -12Z');
  p.at(0, 4.5, 0, () => p.shape('#D9962F', sole));
  filled(p, IVORY, sole, (g) => hexes(g, '#E9BC63', -23, -11, 34, 14, 2.1));
  filled(p, '#FFC65C', strap, (g) => {
    hexes(g, HOLE, 6, -14, 24, 16, 2.1);
    line(g, '#FFF3CF', 2.4, (h) => {
      h.moveTo(19, -12);
      h.quadraticCurveTo(22, -7, 22, -3);
    });
  });
};
export const slipper = sprite(-40, -30, 40, 30, slipperTop, { ink: 3.8, border: 11 });

const hairPath = path('M-6 -13C14 -13 30 -8 44 3C48 7 44 12 39 10C26 5 10 10 -6 13Z');
const hairTip = path('M22 -8.4C32 -4 38 -1 44 3C48 7 44 12 39 10C33 7.4 27 6.4 20 6.8C24 2 25 -4 22 -8.4Z');
const spike = (p: Pen, k: number, ink?: number): void => p.at(0, 0, 0, () => {
  p.shape(RED, hairPath, ink);
  p.shape(LIME, hairTip, ink);
  p.detail((g) => line(g, '#FF9DBD', 3, (h) => {
    h.moveTo(2, -7);
    h.quadraticCurveTo(10, -7, 15, -5);
  }));
}, k);

export const hair = sprite(-34, -22, 36, 22, (p) => p.at(-19, 0, 0, () => spike(p, 1)), { ink: 3.8, border: 11 });

/** Rambutan of radius R centred at (0, 0), hairs out to about 1.45 R. */
const rambutan = (R: number, n: number, face: Path, ink?: number): Paint => (p) => {
  const k = R / 80;
  const ring = (count: number, d: number, turn: number, size: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + turn;
      p.at(Math.cos(a) * d, Math.sin(a) * d, a, () => spike(p, k * size, ink));
    }
  };
  ring(n, R * 0.84, 0.1, 1);
  filled(p, RED, oval(0, 0, R), (g) => {
    fill(g, DEEP, (h) => {
      h.arc(0, 0, R * 1.1, 0, TAU);
      h.arc(-R * 0.16, -R * 0.2, R * 0.98, 0, TAU, true);
    });
    // Little scales, the skin between the hairs.
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const d = R * (0.5 + 0.44 * NOISE[i]!);
      line(g, '#FF8CAE', 5 * k, (h) => h.arc(Math.cos(a) * d, Math.sin(a) * d, 7 * k, 3.5, 5.4));
    }
  }, ink);
  p.detail(face);
};

export const rambutanMark = bit(40, rambutan(17, 9, (g) => {
  shinyEyes(g, 0, -1, 6.4, 2.6);
  smile(g, 0, 3, 3.4, 2.2);
}, 3), 3, 9, 1.8);

const breadLoaf = path('M-228 6C-220 -30 -170 -56 -90 -60C-30 -63 40 -63 100 -60C176 -55 222 -30 229 4C222 34 176 54 100 57C30 60 -40 60 -100 57C-176 53 -224 34 -228 6Z');
export const breadMark = sprite(-46, -22, 46, 22, (p) => p.at(0, 0, 0, () => {
  p.shape('#FFB347', breadLoaf);
  p.detail((g) => {
    for (const x of [-96, -18, 60]) line(g, '#FFF0C4', 24, (h) => {
      h.moveTo(x, 26);
      h.lineTo(x + 46, -26);
    });
  });
}, 0.155), { ink: 3, border: 9 });

export const coriander = bit(30, (p) => {
  p.tube('#3FA757', 4.6, [[-3, 4], [-10, 12], [-17, 20]], 2.8);
  const leaf = path('M-4 6C-14 8 -21 2 -19 -5C-17 -9 -13 -9 -11 -7C-15 -14 -12 -20 -6 -20C-2 -20 0 -17 0 -14C3 -21 11 -22 14 -17C16 -13 14 -9 11 -7C18 -8 23 -3 20 3C17 8 11 8 8 5C8 11 2 14 -1 11C-3 10 -4 8 -4 6Z');
  filled(p, '#7BD05B', leaf, (g) => {
    fill(g, '#5DB94E', path('M-4 6C4 2 12 -4 24 -6L24 16L-4 16Z'));
    line(g, '#2F8F4B', 2.4, path('M-3 5L6 -8M1 0L-9 -4M2 -1L13 0M4 -5L-2 -13'));
  });
}, 3.4, 10, 2);

export const cucumber = bit(30, (p) => {
  filled(p, '#4FA65B', oval(0, 0, 18.5), (g) => {
    fill(g, '#D9F5AE', oval(0, 0, 15));
    fill(g, '#F2FCD8', oval(0, 0, 10));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      fill(g, '#A9D86E', oval(Math.cos(a) * 7, Math.sin(a) * 7, 2.8, 1.5, a));
    }
    line(g, '#A7E07A', 2.6, (h) => h.arc(0, 0, 16.6, 3.5, 4.8));
  });
}, 3.6, 10, 2);

export const carrot = bit(30, (p) => {
  const stick = path('M-20 -3C-21 -8 -15 -10 -11 -8C-2 -5 8 -6 17 -9C22 -10 25 -5 22 -1C20 3 14 4 9 5C0 7 -8 6 -14 5C-18 4 -19 1 -20 -3Z');
  filled(p, '#FF7F2E', stick, (g) => {
    line(g, '#FFB470', 3.2, path('M-13 -4C-4 -2 6 -2 16 -5'));
    line(g, '#DE5F1B', 2.2, path('M-4 7L-3 3M8 6L9 2'));
  });
}, 3.6, 10, 2);

export const rice = sprite(-15, -10, 15, 10, (p) => {
  p.shape('#FFFFFF', path('M-10 0C-10 -6 -2 -7 5 -5C11 -3 11 4 5 5C-3 7 -10 6 -10 0Z'));
  p.detail((g) => line(g, '#D3EFE4', 2.2, path('M-4 2.4C0 3.4 4 2.8 6 1.6')));
}, { ink: 2.8, border: 0, res: 1.6 });

const riceBall = bit(30, (p) => {
  const ball = path('M0 -19C8 -19 12 -10 17 -1C22 8 18 16 8 16L-8 16C-18 16 -22 8 -17 -1C-12 -10 -8 -19 0 -19Z');
  filled(p, '#FFFFFF', ball, (g) => {
    fill(g, C.ink, path('M-7 6L7 6L7 20L-7 20Z'));
    line(g, '#D3EFE4', 2.4, path('M-9 -8L-7 -10M6 -11L8 -9M13 5L14 8'));
    shinyEyes(g, 0, -2, 6, 2.4);
    cheeks(g, 0, 3, 10.5, 2.6);
  });
}, 3.4, 9);

const lid = sprite(-46, -42, 46, 24, (p) => {
  p.shape(CORAL, oval(0, -26, 9, 8));
  p.detail((g) => fill(g, '#FFB3A8', oval(-3, -29, 2.6, 2)));
  filled(p, MINT, path('M-34 2C-32 -18 -16 -24 0 -24C16 -24 32 -18 34 2Z'), (g) => {
    fill(g, '#43B793', path('M14 -26C26 -16 26 -4 24 4L40 4L40 -26Z'));
    line(g, '#D3FBEC', 4, path('M-26 -5C-23 -13 -17 -17 -11 -18.5'));
    shinyEyes(g, 0, -9, 8, 3.2);
    fill(g, C.ink, oval(0, -2.6, 2.8, 2.6));
  });
  p.shape('#FFF3DC', path('M-38 0C-38 -4 38 -4 38 0C40 7 34 9 28 9L-28 9C-34 9 -40 7 -38 0Z'));
}, { ink: 4, border: 12 });

// ---------------------------------------------------------------- skills

const lanternShut = sprite(-44, -28, 50, 28, (p) => {
  // A paper star folded like an umbrella: points together, tied with a ribbon.
  for (const [a, k, color] of [[-0.42, 0.95, '#C92C50'], [0.44, 0.92, '#C92C50'], [0.02, 1, '#F2506B']] as const) {
    p.at(-6, 0, a, () => p.shape(color, path('M0 -11C14 -13 28 -7 42 0C28 7 14 13 0 11Z')), k);
  }
  for (const a of [2.72, 3.6]) p.at(-6, 0, a, () => p.shape('#F2506B', path('M0 -7C8 -8 16 -5 26 0C16 5 8 8 0 7Z')));
  p.shape(C.mung, path('M-10 -13C-6 -16 0 -16 2 -13C5 -5 5 5 2 13C0 16 -6 16 -10 13C-12 5 -12 -5 -10 -13Z'));
  p.detail((g) => {
    line(g, '#FF97A5', 3, path('M12 -6.5C18 -6 23 -4.4 28 -2.4'));
    line(g, C.ink, 2.6, (h) => {
      h.arc(12, -0.5, 2.8, 0.2, 2.9);
      h.moveTo(24.6, 0.5);
      h.arc(22, 0, 2.6, 0.2, 2.9);
    });
    line(g, '#E9AE3A', 2.4, path('M-7 -8L-7 8M-2 -9L-2 9'));
  });
}, { ink: 3.8, border: 11 });

const sleepZ = bit(12, (p) => p.tube(C.lilac, 4.6, [[-5, -5], [5, -5], [-5, 5], [5, 5]], 4.4), 3, 0);

const lanternOpen = sprite(-52, -64, 52, 34, (p) => p.at(0, -14, 0, () => {
  for (const s of [-1, 1]) {
    p.at(s * 21, 26, s * -0.3, () => {
      p.shape(C.pandan, path('M-4 -4L4 -4L8 13L2.6 10L0 15L-2.6 10L-8 13Z'), 3);
    });
  }
  const body = star(5, 41, 20, 7);
  filled(p, '#F2506B', body, (g) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      fill(g, '#FF8A98', (h) => {
        h.moveTo(0, 0);
        h.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
        h.lineTo(Math.cos(a - TAU / 10) * 20, Math.sin(a - TAU / 10) * 20);
      });
      line(g, C.mung, 3.4, (h) => {
        h.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
        h.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
      });
    }
  });
  p.shape(C.mung, oval(0, 0, 18));
  p.detail((g) => {
    fill(g, '#FFF6C2', oval(0, 0, 13.6));
    // Looks sideways and whistles, as if nothing were wrong.
    for (const s of [-6, 6]) {
      fill(g, C.ink, oval(s, -2, 3.4, 4));
      fill(g, '#fff', oval(s + 1.3, -3.6, 1.5));
    }
    fill(g, C.ink, oval(1.6, 6, 2, 2.3));
    cheeks(g, 0, 4.4, 10, 2.8);
  });
}), { ink: 4, border: 12 });

const halo = sprite(-72, -72, 72, 72, (p) => p.detail((g) => {
  g.globalAlpha = 0.6;
  fill(g, '#FFE991', star(10, 70, 52, 8));
  g.globalAlpha = 0.9;
  fill(g, '#FFF7CF', oval(0, 0, 47));
}), { border: 0, res: 1.4 });

const DOWN = '#FFD84A';
const nonLa = (p: Pen, x: number, y: number, rot: number, k: number): void => p.at(x, y, rot, () => {
  filled(p, STRAW, path('M-26 4C-20 -2 -8 -16 0 -26C8 -16 20 -2 26 4C16 12 -16 12 -26 4Z'), (g) => {
    fill(g, '#E9C987', path('M0 -28L30 4L22 14L8 12C10 0 6 -14 0 -28Z'));
    line(g, WEAVE, 2.2, path('M-15 -7C-6 -4 6 -4 15 -7M-21 -1C-9 4 9 4 21 -1'));
  });
}, k);

const ducklingBody = sprite(-38, -48, 38, 30, (p) => {
  filled(p, DOWN, path('M-21 4C-27 -3 -28 -10 -23 -11C-18 -8 -13 -5 -6 -4C-9 -16 -2 -24 9 -24C21 -24 26 -12 20 -4C17 0 17 4 15 9C12 16 4 18 -4 18C-14 18 -20 13 -21 4Z'), (g) => {
    fill(g, '#F0B52E', path('M-30 10C-14 22 8 20 20 4L24 24L-30 24Z'));
    fill(g, '#FFF0AE', oval(3, -17, 6, 3.6, -0.5));
  });
  p.shape('#FFC93A', path('M-15 2C-10 -3 -2 -2 1 3C-1 10 -9 12 -14 9C-13 7 -18 6 -15 2Z'), 3);
  p.shape(BILL, path('M19 -13C26 -15 31 -12 31 -9C31 -6 26 -4 19 -6Z'));
  p.detail((g) => {
    fill(g, C.ink, oval(12, -12, 2.9, 3.6));
    fill(g, '#fff', oval(13, -13.6, 1.3));
    fill(g, '#FF9D6B', oval(8, -5.6, 3.2, 2));
  });
  p.shape(C.pink, path('M-2 -4C4 -1 12 0 18 -3C19 0 18 3 16 4C9 5 2 4 -3 0Z'), 2.8);
  nonLa(p, 8, -25, 0.1, 0.72);
}, { ink: 3.8, border: 11 });

const webFoot = sprite(-22, -12, 26, 14, (p) => {
  p.shape(BILL, path('M-7 -6C-10 -2 -10 5 -5 6L14 6C19 6 19 2 15 1L12 1C10 -2 4 -5 1 -8C-2 -10 -5 -9 -7 -6Z'));
  p.detail((g) => line(g, '#FFC184', 2.6, path('M-3 -4C1 -2 5 0 8 3')));
}, { ink: 3.6, border: 10 });

const goo = sprite(-46, -36, 44, 38, (p) => {
  // Points along +x; the left end is pulled into sticky strings.
  const blob = path('M22 0C24 14 12 23 -1 22C-8 22 -11 18 -15 18C-22 18 -30 24 -34 20C-36 16 -28 12 -25 7C-29 4 -38 6 -39 0C-39 -6 -29 -4 -24 -7C-27 -12 -35 -16 -31 -20C-27 -23 -20 -16 -14 -18C-9 -20 -7 -23 0 -23C13 -23 23 -13 22 0Z');
  filled(p, '#FF9CCB', blob, (g) => {
    fill(g, '#7FE3CF', path('M-42 10C-30 2 -22 8 -12 10C0 12 10 6 26 10L26 30L-42 30Z'));
    line(g, '#EE5F9C', 4, path('M-30 -14C-18 -10 -10 -14 -2 -10'));
    line(g, '#fff', 4, path('M2 -17C9 -16 14 -12 16 -7'));
    line(g, '#C9FFF0', 3.4, path('M-10 17C-4 19 3 19 9 16'));
  });
  p.detail((g) => {
    shinyEyes(g, 5, -2, 7.4, 3.4);
    fill(g, C.ink, path('M-1 5C3 7 8 7 12 5C12 12 9 15 5.500 15C2 15 -1 12 -1 5Z'));
    fill(g, '#FF6F9F', oval(5.5, 12, 3.4, 2.4));
    cheeks(g, 5, 4.4, 13, 3, '#FF6FA5');
  });
}, { ink: 4, border: 12 });

const puddle = sprite(-74, -26, 74, 22, (p) => {
  filled(p, '#8ADCF7', path('M-60 0C-58 -10 -34 -8 -24 -12C-8 -16 14 -14 26 -10C40 -8 62 -8 60 2C58 12 34 10 20 12C2 15 -20 13 -32 10C-44 9 -62 10 -60 0Z'), (g) => {
    fill(g, '#D8F6FF', oval(-14, -3, 24, 5));
    fill(g, '#5BB8E8', oval(28, 5, 14, 3));
  });
}, { ink: 4, border: 12, res: 1.5 });

const bubble = bit(15, (p) => {
  p.shape('#D8F6FF', oval(0, 0, 9));
  p.detail((g) => line(g, '#fff', 3, (h) => h.arc(0, 0, 5, 3.4, 4.8)));
}, 3, 0);

// ---------------------------------------------------------------- ultimates

const bigSlipper = sprite(-88, -60, 92, 48, (p) => p.at(0, 0, 0, () => {
  // Seen from the side: the thick honeycomb sole goes first, the bare toe end sticks out in front.
  const slab = path('M-82 2C-82 -8 -54 -9 -28 -8C0 -7 26 -12 54 -11C80 -10 90 -1 88 11C86 28 68 34 48 34C14 35 -24 37 -56 35C-76 34 -84 17 -82 2Z');
  filled(p, SOLE, slab, (g) => {
    hexes(g, HOLE, -76, 16, 90, 42, 5);
    line(g, '#FFE3A0', 4, path('M-74 8C-40 13 40 13 80 6'));
  });
  filled(p, IVORY, path('M-82 0C-78 -13 -50 -14 -26 -13C0 -12 26 -18 54 -17C80 -16 94 -4 78 4C58 11 28 8 2 9C-26 10 -82 13 -82 0Z'), (g) => {
    hexes(g, '#E0AC50', -72, -9, -30, 10, 3.1);
    hexes(g, '#E0AC50', 55, -12, 84, 8, 3.1);
  });
  p.shape(C.ink, path('M-28 7C-34 -20 -20 -42 4 -44L18 8Z'));
  filled(p, '#FFE3A0', path('M-12 13C-20 -18 -8 -49 17 -50C43 -50 58 -24 53 9C35 19 6 20 -12 13Z'), (g) => {
    hexes(g, HOLE, -12, -46, 56, 20, 3.5);
    fill(g, '#FFE3A0', oval(21, -13, 25, 21));
    line(g, '#FFFBEA', 5, path('M34 -43C42 -37 47 -29 49 -21'));
    // Coming down in a temper.
    shinyEyes(g, 21, -15, 11, 5.4);
    line(g, C.ink, 4.6, path('M2 -28L15 -22M40 -28L27 -22'));
    fill(g, C.ink, path('M12 -4C17 -8 25 -8 30 -4C30 3 26 6 21 6C16 6 12 3 12 -4Z'));
    fill(g, '#FF6F8E', oval(21, 2, 4.6, 2.6));
    cheeks(g, 21, -5, 19, 4.2, '#FF9A6B');
  });
}, 0.87), { ink: INK_W, border: STICKER_W, res: 1.7 });

const fallLines = sprite(-60, -120, 60, 8, (p) => p.detail((g) => {
  for (const [x, y, h, w] of [[-44, -8, 62, 7], [-16, 0, 104, 9], [16, 0, 80, 8], [44, -10, 98, 7]] as const) {
    const streak = path(`M${x} ${y - h}L${x + w / 2} ${y}Q${x} ${y + 6} ${x - w / 2} ${y}Z`);
    line(g, C.cream, 6, streak);
    fill(g, '#B79AD6', streak);
  }
}), { border: 0, res: 1.25 });

const floorShade = sprite(-64, -14, 64, 14, (p) => p.detail((g) => {
  g.globalAlpha = 0.5;
  fill(g, C.cream, oval(0, 0, 62, 12.5));
  fill(g, C.ink, oval(0, 0, 57, 9.5));
}), { border: 0, res: 1.2 });

const aimRing = sprite(-112, -112, 112, 112, (p) => p.detail((g) => {
  for (const [color, w] of [[C.cream, 15], [C.ink, 11], [C.pink, 5.5]] as const) {
    line(g, color, w, (h) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        h.moveTo(Math.cos(a) * 96, Math.sin(a) * 96);
        h.arc(0, 0, 96, a, a + 0.5);
      }
    });
    line(g, color, w, (h) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.26;
        h.moveTo(Math.cos(a) * 80, Math.sin(a) * 80);
        h.lineTo(Math.cos(a) * 60, Math.sin(a) * 60);
      }
    });
  }
}), { border: 0, res: 1.4 });

const sparkStar = bit(30, (p) => {
  p.shape(C.mung, star(5, 19, 9.4, 4));
  p.detail((g) => {
    fill(g, '#FFF6C2', oval(-1, 0, 7));
    shinyEyes(g, 0, 0, 3.8, 1.9);
    smile(g, 0, 2.6, 2, 1.8);
  });
}, 3.6, 10, 2);

const gourd = sprite(-152, -152, 152, 152, (p) => {
  const G1 = '#8FD35C';
  const G2 = '#4C9A4B';
  // Vine and leaves first, the ears over them.
  p.tube('#63B84E', 13, [[-70, -84], [-104, -104], [-100, -134]]);
  p.tube('#63B84E', 9, [[-100, -132], [-74, -146], [-78, -122]]);
  for (const [x, y, a] of [[-108, -66, -2.5], [104, 74, 0.7]] as const) {
    p.at(x, y, a, () => {
      filled(p, '#63B84E', path('M-26 0C-22 -20 -10 -18 -4 -26C4 -18 10 -22 18 -18C16 -10 26 -8 36 0C26 8 16 10 18 18C10 22 4 18 -4 26C-10 18 -22 20 -26 0Z'), (g) => {
        line(g, '#2F8F4B', 3.4, path('M-24 0L28 0M-6 0L2 -14M-6 0L2 14'));
      });
    });
  }
  for (const s of [-1, 1]) {
    p.at(s * 62, -76, s * 0.5, () => {
      p.shape(G1, path('M-32 24C-30 -8 -14 -38 0 -46C14 -38 30 -8 32 24Z'));
      p.detail((g) => fill(g, '#FFC4D3', path('M-17 14C-14 -8 -8 -24 0 -30C8 -24 14 -8 17 14Z')));
    });
  }
  const body = oval(0, 0, 112, 101);
  filled(p, G1, body, (g) => {
    // The ridges of the gourd double as tabby stripes.
    for (const x of [-1, 1]) {
      line(g, G2, 11, (h) => {
        h.moveTo(x * 26, -110);
        h.quadraticCurveTo(x * 36, -76, x * 24, -58);
        h.moveTo(x * 122, -44);
        h.quadraticCurveTo(x * 96, -40, x * 82, -26);
        h.moveTo(x * 122, 4);
        h.quadraticCurveTo(x * 98, 2, x * 88, 8);
        h.moveTo(x * 112, 48);
        h.quadraticCurveTo(x * 90, 38, x * 78, 40);
        h.moveTo(x * 30, 108);
        h.quadraticCurveTo(x * 36, 92, x * 28, 80);
      });
    }
    line(g, G2, 11, path('M0 -110L0 -62M0 108L0 88'));
    line(g, '#CDF39B', 9, path('M-88 -42C-76 -66 -60 -80 -44 -86'));
    fill(g, '#F4FFDF', bubbles([[-20, 32, 25], [20, 32, 25]]));
    fill(g, '#F4FFDF', oval(0, 44, 24, 18));
  });
  p.detail((g) => {
    shinyEyes(g, 0, -10, 43, 15.5, 1.2);
    line(g, C.ink, 6, path('M-64 -38C-54 -44 -44 -42 -36 -36M64 -38C54 -44 44 -42 36 -36'));
    fill(g, '#FF7DA8', path('M-10 12C-4 9 4 9 10 12C10 19 4 23 0 24C-4 23 -10 19 -10 12Z'));
    line(g, C.ink, 5, path('M0 23L0 30M-34 29C-28 40 -6 42 0 30C6 42 28 40 34 29'));
    fill(g, C.ink, path('M-20 37C-8 42 8 42 20 37C20 58 10 66 0 66C-10 66 -20 58 -20 37Z'));
    fill(g, '#FF6F8E', oval(0, 58, 11, 7));
    fill(g, '#fff', path('M-15 38L-7 40L-12 49ZM15 38L7 40L12 49Z'));
    line(g, C.ink, 4.4, path('M-62 26L-92 20M-62 36L-90 42M62 26L92 20M62 36L90 42'));
    cheeks(g, 0, 16, 66, 11, '#FFB05E');
  });
  p.at(70, -86, 0.3, () => {
    p.shape(C.mung, (g) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        g.moveTo(Math.cos(a) * 15 + 13, Math.sin(a) * 15);
        g.arc(Math.cos(a) * 15, Math.sin(a) * 15, 13, 0, TAU);
      }
    });
    p.detail((g) => {
      for (let i = 0; i < 5; i++) fill(g, C.mung, oval(Math.cos((i / 5) * TAU) * 15, Math.sin((i / 5) * TAU) * 15, 11));
      fill(g, C.orange, oval(0, 0, 9));
      dots(g, '#FFD98A', [[-3, -2, 2.4], [3, 1, 2]]);
    });
  });
}, { ink: 6, border: 17, res: 1.4 });

interface DuckLook {
  body: string;
  low: string;
  head?: string;
  mouth: 'open' | 'shut' | 'grim';
  eye: 'wide' | 'happy' | 'cool' | 'cross' | 'tear';
  extra?: 'ring' | 'scarf' | 'egg' | 'spots' | 'bag';
}

const duckArt = (d: DuckLook): Art => sprite(-72, -100, 80, 42, (p) => {
  const shape = path('M-40 2C-53 -9 -54 -25 -46 -27C-39 -18 -28 -12 -12 -13C2 -14 10 -19 13 -28C11 -43 21 -51 33 -50C47 -49 52 -37 46 -27C42 -20 36 -15 35 -5C36 15 22 27 2 28C-20 29 -36 20 -40 2Z');
  if (d.extra === 'scarf') p.shape('#FF7DA8', path('M12 -12C-4 -18 -16 -12 -34 -20C-32 -12 -36 -10 -32 -4C-16 0 0 -2 14 -4Z'));
  if (d.mouth === 'open') p.shape('#E0662A', path('M42 -27C50 -24 58 -20 60 -14C54 -11 44 -14 39 -20Z'));
  filled(p, d.body, shape, (g) => {
    if (d.head) {
      fill(g, d.head, path('M0 -60L60 -60L60 -20L8 -22Z'));
      line(g, '#fff', 6, path('M8 -19C20 -13 30 -13 44 -17'));
    }
    fill(g, d.low, path('M-60 4C-30 22 14 24 40 -4L44 34L-60 34Z'));
    if (d.extra === 'spots') dots(g, d.low, [[-24, -4, 3], [-8, -8, 2.6], [22, -14, 2.4], [26, -4, 2.6], [-36, -10, 2.4]]);
  });
  p.shape(d.body, path('M-30 -4C-18 -14 2 -12 7 -1C4 12 -10 18 -22 14C-20 11 -26 10 -29 7C-26 6 -34 0 -30 -4Z'));
  p.detail((g) => line(g, d.low, 3.4, path('M-18 6C-12 8 -5 7 0 3M-14 -1C-9 1 -4 0 0 -3')));
  if (d.extra === 'ring') {
    p.tube('#fff', 17, [[-30, 14], [2, 26], [35, 3]]);
    p.detail((g) => line(g, C.red, 11.5, path('M-22 17L-14 19M-2 21L8 20.4M20 14L26 10')));
  }
  if (d.extra === 'bag') {
    p.tube(C.brown, 4, [[8, -12], [-4, 2], [-10, 6]], 3);
    p.shape(C.sky, path('M-24 2L2 2C6 8 4 18 0 20L-22 20C-26 16 -26 8 -24 2Z'));
    p.detail((g) => line(g, C.ink, 2.6, path('M-24 8L3 8M-12 6L-12 11')));
  }
  if (d.extra === 'egg') {
    p.shape('#CFEDE8', oval(-20, -26, 13, 15));
    p.detail((g) => {
      shinyEyes(g, -19, -26, 4.4, 2.2);
      smile(g, -19, -22, 2, 2);
    });
  }
  if (d.extra === 'scarf') p.shape('#FF7DA8', path('M10 -18C20 -12 32 -12 42 -18C42 -12 40 -7 36 -5C28 -3 16 -4 10 -9Z'));
  p.shape(BILL, d.mouth === 'open' ? path('M43 -39C54 -44 67 -38 66 -32C60 -29 50 -25 41 -27Z') : path('M45 -39C54 -42 67 -36 66 -30C64 -24 50 -23 43 -27Z'));
  p.detail((g) => {
    if (d.mouth !== 'open') line(g, '#C95A1E', 2.6, d.mouth === 'grim' ? path('M48 -29C54 -33 60 -32 64 -29') : path('M47 -33C53 -29 60 -29 65 -32'));
    dots(g, '#C95A1E', [[55, -36.6, 1.3]]);
    if (d.eye === 'wide' || d.eye === 'cross' || d.eye === 'tear') {
      fill(g, '#fff', oval(37, -36, 7.4, 8));
      line(g, C.ink, 3, oval(37, -36, 7.4, 8));
      fill(g, C.ink, oval(39.6, -35.6, 3.2, 3.8));
      if (d.eye === 'cross') line(g, C.ink, 4.2, path('M27 -46L45 -40'));
      if (d.eye === 'tear') fill(g, '#8FD8FF', path('M30 -30C22 -27 14 -28 6 -34C8 -24 20 -18 32 -24Z'));
    } else if (d.eye === 'happy') line(g, C.ink, 3.8, path('M31 -34C33 -41 40 -41 42 -34'));
    else {
      fill(g, C.ink, path('M24 -43L48 -42C49 -34 46 -31 41 -31C36 -31 34 -35 34 -37C32 -32 24 -32 24 -43Z'));
      line(g, '#fff', 2.6, path('M29 -39L31 -36M41 -39L43 -36'));
    }
    fill(g, '#FF9D6B', oval(28, -26, 4.4, 2.8));
  });
  nonLa(p, 29, -58, d.eye === 'cross' ? -0.2 : 0.08, 1.02);
}, { ink: INK_W, border: STICKER_W, res: 1.6 });

const DUCKS = [
  duckArt({ body: '#FFFFFF', low: '#D6E2F4', mouth: 'open', eye: 'wide', extra: 'ring' }),
  duckArt({ body: '#D9A066', low: '#B9764A', mouth: 'grim', eye: 'cross', extra: 'spots' }),
  duckArt({ body: '#E3DCEB', low: '#C3B5D3', head: '#3FA36B', mouth: 'shut', eye: 'cool', extra: 'bag' }),
  duckArt({ body: '#FFD84A', low: '#F0B52E', mouth: 'open', eye: 'happy', extra: 'egg' }),
  duckArt({ body: '#FFF3DC', low: '#EBCFA6', mouth: 'open', eye: 'tear', extra: 'scarf' }),
];

const bigFoot = sprite(-28, -26, 34, 16, (p) => {
  p.tube(BILL, 9, [[-6, -20], [-5, 0]]);
  p.shape(BILL, path('M-12 -5C-15 0 -14 7 -8 8L20 8C26 8 26 3 21 1C22 -3 16 -4 14 -2C12 -6 4 -8 0 -9C-5 -11 -10 -9 -12 -5Z'));
  p.detail((g) => line(g, '#FFC184', 3, path('M-7 -3C0 -2 6 0 10 3')));
}, { ink: 4, border: 11, res: 1.6 });

const meteorite = sprite(-128, -128, 128, 128, rambutan(80, 17, (g) => {
  shinyEyes(g, 0, -14, 30, 12.5);
  line(g, C.ink, 8, path('M-50 -44L-20 -32M50 -44L20 -32'));
  fill(g, '#8A1F4B', path('M-34 12C-16 18 16 18 34 12C36 40 18 54 0 54C-18 54 -36 40 -34 12Z'));
  line(g, C.ink, 5, path('M-34 12C-16 18 16 18 34 12C36 40 18 54 0 54C-18 54 -36 40 -34 12Z'));
  fill(g, '#FF86A6', oval(0, 44, 16, 9));
  fill(g, '#fff', path('M-26 16L-12 18.500L-20 31ZM26 16L12 18.500L20 31Z'));
  cheeks(g, 0, 6, 50, 9.5, '#FFA3BF');
}), { ink: 5.5, border: 16, res: 1.4 });

/** Fire above something that falls; two drawings make it flicker. */
const blaze = [1, -1].map((m) => sprite(-132, -330, 132, 96, (p) => p.at(0, 0, 0, () => {
  p.shape(C.orange, path('M-104 0C-120 -60 -98 -94 -104 -160C-84 -140 -76 -122 -72 -100C-66 -160 -44 -200 -50 -262C-22 -236 -14 -196 -8 -162C0 -214 26 -250 20 -316C52 -276 54 -218 48 -168C60 -186 72 -198 74 -224C96 -180 90 -140 84 -112C94 -118 100 -128 104 -142C122 -90 118 -50 104 0C96 50 50 84 0 84C-50 84 -96 50 -104 0Z'));
  p.detail((g) => {
    fill(g, C.mung, path('M-86 0C-98 -44 -84 -70 -86 -104C-70 -88 -62 -70 -58 -54C-50 -100 -36 -140 -36 -186C-16 -160 -8 -130 -2 -100C8 -150 24 -180 24 -226C42 -190 42 -150 36 -110C48 -122 56 -134 62 -150C74 -110 70 -84 68 -64C76 -68 82 -74 88 -84C98 -50 96 -26 86 0C74 40 40 70 0 70C-40 70 -76 40 -86 0Z'));
    fill(g, '#FFF7CF', path('M-66 0C-72 -30 -62 -46 -62 -66C-50 -54 -44 -40 -40 -28C-32 -60 -22 -88 -20 -116C-6 -94 0 -74 4 -54C14 -80 22 -104 24 -130C36 -100 32 -70 28 -48C40 -56 46 -62 52 -74C62 -44 66 -22 64 0C56 32 30 56 0 56C-30 56 -58 32 -66 0Z'));
  });
}, m, 1), { ink: 6, border: 17, res: 0.9 }));

const loaf = sprite(-256, -108, 256, 84, (p) => {
  // The cut along the loaf is its mouth, and the filling is what it has been eating.
  for (const [x, y, a, k] of [[-150, -4, -0.2, 1.5], [148, 0, 0.4, 1.4], [176, -12, 0.9, 1.1]] as const) {
    p.at(x, y - 46, a, () => p.shape('#7BD05B', path('M-4 6C-14 8 -21 2 -19 -5C-17 -9 -13 -9 -11 -7C-15 -14 -12 -20 -6 -20C-2 -20 0 -17 0 -14C3 -21 11 -22 14 -17C16 -13 14 -9 11 -7C18 -8 23 -3 20 3C17 8 11 8 8 5C8 11 2 14 -1 11C-3 10 -4 8 -4 6Z')), k);
  }
  filled(p, '#FFAE47', breadLoaf, (g) => {
    fill(g, '#E8832F', path('M-240 8C-170 48 150 50 240 6L240 70L-240 70Z'));
    line(g, '#FFD591', 9, path('M-186 -28C-160 -42 -130 -48 -104 -49M150 -42C166 -39 180 -34 192 -27'));
    for (const x of [-128, -44, 40, 124]) {
      const slash = path(`M${x - 30} -24C${x - 14} -44 ${x + 14} -58 ${x + 40} -57C${x + 30} -40 ${x + 4} -22 ${x - 30} -24Z`);
      fill(g, '#FFEDBE', slash);
      line(g, '#C2622A', 4.4, slash);
    }
    dots(g, '#FFE9B0', [[-196, -10, 2.4], [-176, -4, 2], [186, -8, 2.4], [168, -2, 2], [-82, -30, 2], [84, -32, 2]]);
  });
  const grin = path('M-178 12C-120 22 -60 25 0 25C60 25 120 22 178 12C170 40 100 47 0 47C-100 47 -170 40 -178 12Z');
  filled(p, '#8A2540', grin, (g) => {
    for (let i = 0; i < 11; i++) {
      const x = -150 + i * 30;
      if (i % 3 === 0) {
        fill(g, '#4FA65B', oval(x, 36, 17, 13));
        fill(g, '#E4F8BF', oval(x, 36, 13, 9.4));
      } else if (i % 3 === 1) fill(g, '#FF8FA8', oval(x, 42, 20, 13));
      else {
        line(g, '#FF7F2E', 7, path(`M${x - 12} 44L${x + 6} 28M${x} 46L${x + 14} 30`));
        line(g, '#FFFBEA', 5, path(`M${x - 6} 46L${x + 10} 29`));
      }
    }
  });
  p.detail((g) => {
    shinyEyes(g, 0, -9, 42, 13, 1.2);
    line(g, C.ink, 7.5, path('M-66 -32L-32 -23M66 -32L32 -23'));
    cheeks(g, 0, 9, 74, 11, '#FF7F5C');
  });
  // Newspaper round one end, held by a rubber band.
  filled(p, '#FFF6E2', path('M-238 -8C-228 -44 -196 -58 -168 -62L-160 -50L-170 -36L-158 -20L-170 -4L-158 14L-170 30L-160 44L-166 58C-196 54 -230 40 -238 8Z'), (g) => {
    line(g, '#C9BBD3', 4, path('M-222 -16L-188 -20M-226 -4L-184 -7M-226 10L-184 9M-220 24L-188 25M-206 -32L-184 -36M-208 38L-186 41'));
  });
  p.tube(C.red, 6, [[-200, -56], [-190, 0], [-202, 51]], 4);
}, { ink: 6, border: 17, res: 1.35 });

const MOODS = 5;
const GHOST_COLORS = [['#FF9CCB', '#FFD3E6'], ['#7FE3CF', '#D2FBF1'], ['#C9A6F0', '#EBDCFF'], ['#FFDD6B', '#FFF4C4'], ['#8FD8FF', '#DDF4FF']] as const;
const GHOSTS = GHOST_COLORS.map(([color, light], i) => sprite(-40, -42, 40, 44, (p) => {
  const body = path('M0 -28C6 -34 14 -30 15 -24C23 -23 27 -14 22 -8C28 -2 25 7 20 9C22 16 19 24 13 25C9 26 8 20 5 20C2 20 2 28 -2 32C-6 30 -5 21 -9 20C-13 20 -14 26 -18 22C-22 18 -20 12 -20 9C-27 6 -28 -3 -22 -8C-27 -14 -23 -23 -15 -24C-14 -31 -6 -34 0 -28Z');
  filled(p, color, body, (g) => {
    fill(g, light, bubbles([[-8, -15, 9], [6, -18, 7]]));
    fill(g, light, oval(0, 0, 17, 13));
  });
  p.detail((g) => {
    cheeks(g, 0, 4, 13.5, 3.6, '#FF7BA8');
    if (i === 0) { // Boo, with the tongue out.
      shinyEyes(g, 0, -4, 7.5, 3.8);
      fill(g, C.ink, path('M-8 4C-3 6 3 6 8 4C8 10 5 13 0 13C-5 13 -8 10 -8 4Z'));
      fill(g, '#F9557F', path('M-1 7C3 5 7 6 7 10C7 18 3 20 1 18C-1 16 -1 12 -1 7Z'));
    } else if (i === 1) { // Scared of itself.
      for (const s of [-7.5, 7.5]) {
        fill(g, '#fff', oval(s, -4, 6, 7));
        line(g, C.ink, 2.8, oval(s, -4, 6, 7));
        fill(g, C.ink, oval(s, -3, 1.9));
      }
      line(g, C.ink, 3, path('M-7 9C-5 6 -3 6 -1 9C1 12 3 12 5 9C6 7 7 7 8 8'));
    } else if (i === 2) { // Vampire practice.
      line(g, C.ink, 3.4, path('M-12 -8L-4 -4M12 -8L4 -4'));
      shinyEyes(g, 0, -1, 7.5, 2.9);
      line(g, C.ink, 3, path('M-7 6C-3 10 3 10 7 6'));
      fill(g, '#fff', path('M-5 7.500L-1 9L-3.500 13ZM5 7.500L1 9L3.500 13Z'));
    } else if (i === 3) { // One wink, one gap in the teeth.
      line(g, C.ink, 3.4, path('M-12 -3C-9 -7 -6 -7 -3 -3'));
      fill(g, C.ink, oval(7.5, -4, 3.6, 4.4));
      fill(g, '#fff', oval(8.6, -6, 1.5));
      fill(g, C.ink, path('M-9 3C-3 5 3 5 9 3C9 11 5 14 0 14C-5 14 -9 11 -9 3Z'));
      fill(g, '#fff', path('M-5 4L-1 4.400L-1 8L-5 8Z'));
    } else { // Sleepwalker with a bubble.
      line(g, C.ink, 3.2, path('M-12 -4C-9 -1 -6 -1 -3 -4M3 -4C6 -1 9 -1 12 -4'));
      fill(g, C.ink, oval(0, 7, 2.6, 3));
      fill(g, '#EAFBFF', oval(9, 6, 5.6));
      line(g, C.ink, 2.4, oval(9, 6, 5.6));
    }
  });
}, { ink: 4, border: 12 }));
export const ghosts: readonly Art[] = GHOSTS;
const crumbs = GHOST_COLORS.map(([color]) => bit(13, (p) => p.shape(color, oval(0, 0, 8)), 3, 7));

/** Where something heavy is about to land: a dashed oval of the blast's width. */
const landing = (rx: number, ry: number): Art => sprite(-rx - 14, -ry - 14, rx + 14, ry + 14, (p) => p.detail((g) => {
  for (const [color, w] of [[C.cream, 14], [C.ink, 10], [C.red, 5]] as const) {
    line(g, color, w, (h) => {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        h.moveTo(Math.cos(a) * rx, Math.sin(a) * ry);
        h.ellipse(0, 0, rx, ry, 0, a, a + TAU / n - 0.17);
      }
    });
  }
}), { border: 0, res: 1 });
const meteorSpot = landing(SHOTS.meteor.blast!, 36);
const breadSpot = landing(SHOTS.bigbread.blast!, 34);

// ---------------------------------------------------------------- items and events

const GLASS = [['#5BB8E8', '#FFDD6B', '#C4ECFB'], ['#FF7DA8', '#FFFFFF', '#FFD0E0'], ['#8FD06A', '#F2506B', '#D8F5C2'], ['#C9A6F0', '#5BB8E8', '#ECDDFF'], ['#FF9A4D', '#FFF0AE', '#FFDDBB']] as const;
const MARBLES = GLASS.map(([a, b, light]) => bit(26, (p) => filled(p, light, oval(0, 0, 15.5), (g) => {
  // The cat's eye inside: two twisted leaves of colour.
  fill(g, a, path('M-15 -5C-6 -14 6 -6 15 -11C12 -1 5 0 0 0C-6 0 -12 5 -15 -5Z'));
  fill(g, b, path('M15 5C6 14 -6 6 -15 11C-12 1 -5 0 0 0C6 0 12 -5 15 5Z'));
}), 3.6, 10, 2));
const marbleShine = bit(18, (p) => p.detail((g) => {
  fill(g, '#fff', oval(-5.5, -6.5, 4.6, 2.8, -0.7));
  dots(g, '#fff', [[6, 7, 1.8]]);
}), 0, 0, 2);

const HIDE = '#9A84B8';
const HIDE_LOW = '#7E68A0';
const buffaloBody = sprite(-122, -128, 142, 76, (p) => {
  p.tube(HIDE_LOW, 9, [[-76, -20], [-102, -30], [-104, -4]]);
  p.shape('#5E4070', path('M-112 -8C-108 -14 -100 -14 -96 -8C-94 4 -100 14 -106 16C-112 10 -116 0 -112 -8Z'));
  // The egret that never gets off.
  p.tube('#F2A93B', 4, [[-38, -44], [-38, -62]], 3);
  p.tube('#F2A93B', 4, [[-26, -44], [-28, -62]], 3);
  p.shape('#FFFFFF', path('M-58 -72C-52 -84 -38 -86 -28 -82C-24 -90 -26 -98 -24 -104C-22 -112 -10 -112 -8 -104C-6 -96 -12 -92 -14 -84C-14 -68 -24 -60 -38 -60C-48 -60 -56 -64 -66 -62C-66 -66 -62 -68 -58 -72Z'));
  p.shape('#F2A93B', path('M-9 -107L10 -101L-8 -99Z'), 3.4);
  p.detail((g) => {
    fill(g, C.ink, oval(-15, -104, 2.8, 3.4));
    line(g, '#CFC4E4', 3.4, path('M-50 -71C-44 -66 -34 -66 -28 -72'));
  });
  filled(p, HIDE, path('M-80 -4C-86 -40 -52 -56 -14 -52C20 -56 54 -50 62 -24C68 8 54 38 20 42C-14 46 -52 46 -70 30C-80 22 -79 8 -80 -4Z'), (g) => {
    fill(g, HIDE_LOW, path('M-90 16C-50 36 30 34 70 2L70 60L-90 60Z'));
    line(g, '#C1AEDB', 7, path('M-62 -30C-50 -41 -34 -43 -20 -42'));
    line(g, HIDE_LOW, 5, path('M-50 -8C-44 -4 -38 -4 -34 -8M-30 6C-24 10 -18 10 -14 6'));
  });
  // Horns as one wide crescent behind the head.
  filled(p, '#FFF0D2', path('M72 -34C46 -36 22 -52 18 -88C30 -66 50 -56 76 -56C102 -56 118 -68 126 -92C132 -56 106 -34 72 -34Z'), (g) => {
    fill(g, '#6B4B80', path('M10 -96L34 -96C28 -84 28 -76 30 -68L14 -64ZM136 -98L112 -90C114 -80 114 -74 110 -66L132 -62Z'));
    line(g, '#E0C9A8', 4, path('M50 -50C54 -46 56 -42 56 -38M96 -52C94 -47 92 -42 92 -38'));
  });
  for (const s of [-1, 1]) p.at(74 + s * 32, -24, s * 0.35, () => {
    p.shape(HIDE, oval(s * 8, 0, 16, 9));
    p.detail((g) => fill(g, '#FFB5C9', oval(s * 9, 1, 9, 4.4)));
  });
  filled(p, HIDE, path('M46 -28C48 -46 98 -46 102 -28C104 -14 108 0 104 12C98 26 54 26 46 12C40 0 44 -14 46 -28Z'), (g) => {
    fill(g, '#5E4070', path('M58 -48C64 -34 70 -40 74 -30C78 -40 86 -34 92 -48Z'));
  });
  p.shape('#F3D3E3', path('M50 4C54 -6 96 -6 100 4C110 14 102 32 88 34L62 34C48 32 42 14 50 4Z'));
  p.detail((g) => {
    fill(g, C.ink, oval(65, 9, 4.4, 5.6, 0.3));
    fill(g, C.ink, oval(86, 9, 4.4, 5.6, -0.3));
    line(g, C.ink, 4, path('M62 22C68 28 84 28 89 22'));
    shinyEyes(g, 75, -14, 15, 6.2);
    line(g, C.ink, 5, path('M50 -28L64 -23M100 -28L86 -23'));
    cheeks(g, 75, -3, 23, 4.6, '#FF9DB5');
  });
  p.at(48, -52, -0.2, () => {
    p.shape('#FF7DA8', (g) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.moveTo(Math.cos(a) * 11 + 8.5, Math.sin(a) * 11);
        g.arc(Math.cos(a) * 11, Math.sin(a) * 11, 8.5, 0, TAU);
      }
    });
    p.detail((g) => {
      for (let i = 0; i < 6; i++) fill(g, '#FF7DA8', oval(Math.cos((i / 6) * TAU) * 11, Math.sin((i / 6) * TAU) * 11, 6.8));
      fill(g, C.mung, oval(0, 0, 7));
    });
  });
}, { ink: 5, border: 15, res: 1.4 });

const buffaloLeg = [HIDE, HIDE_LOW].map((color) => sprite(-24, -40, 28, 14, (p) => {
  p.shape(color, path('M-12 -34C-4 -38 8 -38 13 -34L12 -4L-10 -4Z'));
  p.shape('#5E4070', path('M-12 -8L13 -8C17 -2 17 4 14 5L-12 5C-15 3 -14 -4 -12 -8Z'));
}, { ink: 5, border: 14, res: 1.4 }));

// ---------------------------------------------------------------- live shapes

/** Fills and outlines the current path like a sticker: cream, ink, colour. */
export function stamp(g: G, color: string, ink = 4.5, border = 6): void {
  g.lineJoin = g.lineCap = 'round';
  if (border > 0) {
    g.strokeStyle = C.cream;
    g.lineWidth = (ink + border) * 2;
    g.stroke();
  }
  g.strokeStyle = C.ink;
  g.lineWidth = ink * 2;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

/** Clouds kicked up behind something running at (x, floor). */
function kickUp(g: G, x: number, floor: number, dir: number, age: number, seed: number, n: number, k: number): void {
  for (let i = 0; i < n; i++) {
    const v = frac(age * 0.05 + i / n + seed * 0.37);
    const lift = NOISE[(i * 7 + seed) & 127]!;
    put(g, dust[i & 1]!(), x - dir * v * 105 * k, floor - (6 + v * (14 + lift * 26)) * k, 0, Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)) * (0.55 + lift * 0.5) * k + 0.01);
  }
}

/** Tapering tail along the orbit of a circling shot. */
function orbitTail(g: G, cx: number, cy: number, rx: number, ry: number, a1: number, span: number, w: number): void {
  const n = 9;
  g.beginPath();
  g.moveTo(cx + Math.cos(a1 - span) * rx, cy + Math.sin(a1 - span) * ry);
  for (let i = 1; i <= n; i++) {
    const a = a1 - span + (span * i) / n;
    const d = 1 + (w * i) / n / rx;
    g.lineTo(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d);
  }
  for (let i = n; i > 0; i--) {
    const a = a1 - span + (span * i) / n;
    const d = 1 - (w * i) / n / rx;
    g.lineTo(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d);
  }
  g.closePath();
}

function drawMine(g: G, o: Shot, t: number): void {
  const arm = SHOTS.mine.arm!;
  if (o.age < arm) {
    const flying = o.vx !== 0 || o.vy !== 0;
    put(g, lanternShut(), o.x, o.y + (flying ? 0 : 3), flying ? o.age * 0.28 * o.dir : 0, o.dir, 1);
    if (!flying) {
      const v = frac(o.age * 0.04);
      put(g, sleepZ(), o.x + 22 + v * 16, o.y - 16 - v * 24, 0.2, 0.4 + Math.sin(v * Math.PI) * 0.7);
    }
    return;
  }
  const a = o.age - arm;
  const pop = a < 10 ? outBack(a / 10) : 1;
  const beat = 1 + Math.sin(a * 0.13) * 0.055;
  put(g, halo(), o.x, o.y - 14, a * 0.012, pop * beat * (1 + (a < 10 ? 0.3 * (1 - a / 10) : 0)));
  put(g, lanternOpen(), o.x, o.y + 16 - 16 * pop, Math.sin(t * 2 + o.id) * 0.05, pop * (2 - beat), pop * beat);
}

function drawGeyser(g: G, o: Shot): void {
  const spec = SHOTS.geyser;
  const [hw, hh] = spec.box!;
  const floor = o.y + hh;
  const x = o.x;
  const tall = hh * 2;
  if (o.age < spec.arm!) {
    const k = o.age / spec.arm!;
    g.lineCap = 'round';
    g.setLineDash([17, 19]);
    g.lineDashOffset = o.age * -1.8;
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? CORAL : C.cream;
      g.lineWidth = pass ? 5 : 12;
      g.beginPath();
      g.moveTo(x - hw, floor - 14);
      g.lineTo(x - hw, floor - tall);
      g.moveTo(x + hw, floor - 14);
      g.lineTo(x + hw, floor - tall);
      g.stroke();
    }
    g.setLineDash([]);
    put(g, puddle(), x, floor + 1, 0, 0.45 + 0.55 * outBack(Math.min(1, k * 1.6)), 0.8);
    const shake = 0.3 + k;
    for (let i = 0; i < 5; i++) {
      const v = frac(o.age * (0.035 + k * 0.03) + i * 0.29);
      put(g, bubble(), x + (NOISE[i]! - 0.5) * 78, floor - 4 - v * (16 + 40 * k), 0, Math.sin(v * Math.PI) * (0.5 + NOISE[i + 9]! * 0.7) + 0.01);
    }
    put(g, lid(), x + Math.sin(o.age * 1.9) * 2 * shake, floor - 11 - Math.abs(Math.sin(o.age * 0.55)) * 13 * k, Math.sin(o.age * 0.9) * 0.16 * shake, 0.86);
    return;
  }
  const a = o.age - spec.arm!;
  const up = outBack(Math.min(1, (a + 1) / 8));
  const out = clamp01((spec.life + 1 - o.age) / 9);
  const w = hw * (0.25 + 0.75 * out);
  const h = tall * up;
  const n = 9;
  g.beginPath();
  g.moveTo(x - w * 1.25, floor + 3);
  for (let i = 1; i <= n; i++) {
    const v = i / n;
    g.quadraticCurveTo(x - w * (1.02 + 0.24 * Math.sin(i * 2.3 - a * 0.8)), floor - h * (v - 0.5 / n), x - w * (0.84 + 0.2 * v * v), floor - h * v);
  }
  for (let i = n; i > 0; i--) {
    const v = (i - 1) / n;
    g.quadraticCurveTo(x + w * (1.02 + 0.24 * Math.sin(i * 2.3 - a * 0.8 + 2)), floor - h * (v + 0.5 / n), x + w * (i === 1 ? 1.25 : 0.84 + 0.2 * v * v), i === 1 ? floor + 3 : floor - h * v);
  }
  g.closePath();
  stamp(g, '#C8F7EA');
  // Water rushing up inside.
  g.strokeStyle = '#FFFFFF';
  g.lineWidth = w * 0.46;
  g.setLineDash([h * 0.3, 46]);
  g.lineDashOffset = -a * 15;
  g.beginPath();
  g.moveTo(x - w * 0.36, floor - 12);
  g.lineTo(x - w * 0.36, floor - h * 0.94);
  g.stroke();
  g.strokeStyle = '#8FE6CB';
  g.lineWidth = w * 0.18;
  g.lineDashOffset = -a * 21 - 30;
  g.beginPath();
  g.moveTo(x + w * 0.5, floor - 12);
  g.lineTo(x + w * 0.5, floor - h * 0.94);
  g.stroke();
  g.setLineDash([]);
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1;
    const k = (0.72 + 0.12 * Math.sin(a * 0.5 + i * 2)) * (0.3 + 0.7 * out);
    put(g, steamPuff[i & 1]!(), x + s * (w * (i > 1 ? 1.5 : 0.95) + 4), floor - (i > 1 ? 9 : 20), 0, k * (i > 1 ? 0.7 : 1));
    put(g, steamPuff[i & 1]!(), x + s * w * (i > 1 ? 1.05 : 0.5), floor - h - (i > 1 ? -6 : 12) + Math.sin(a * 0.6 + i) * 4, 0, k * 1.12);
  }
  for (let i = 0; i < 6; i++) {
    // Puffs climbing the sides, and three closing the top.
    const v = frac(a * 0.03 + i / 6);
    const s = i % 2 ? 1 : -1;
    put(g, steamPuff[i & 1]!(), x + s * w * 1.06, floor - h * v, 0, Math.sin(v * Math.PI) * 0.62 * out + 0.01);
    if (i < 3) put(g, steamPuff[i & 1]!(), x + (i - 1) * w * 0.8, floor - h - 10 - (i === 1 ? 12 : 0) + Math.sin(a * 0.7 + i * 2) * 3, 0, (0.3 + 0.7 * out) * 1.05);
  }
  for (let i = 0; i < 7; i++) {
    const v = frac(a * 0.045 + NOISE[i + 20]!);
    const s = i % 2 ? 1 : -1;
    put(g, rice(), x + s * (w * 0.6 + v * 68), floor - h * (0.5 + 0.5 * NOISE[i + 40]!) - Math.sin(v * 3) * 50, a * 0.3 + i, 1.15 * out + 0.01);
  }
  put(g, lid(), x + Math.sin(a * 0.5) * 7, floor - h - 50 - Math.abs(Math.sin(a * 0.34)) * 13 - (1 - out) * 26, Math.sin(a * 0.45) * 0.2, 1.24);
}

function drawFirework(g: G, o: Shot): void {
  const k = clamp01(o.age / SHOTS.firework.life);
  const near = outCubic(k);
  const ring = (SHOTS.firework.blast! / 96) * (1 - 0.7 * near);
  put(g, aimRing(), o.x, o.y, o.age * 0.05 * (o.n % 2 ? 1 : -1), ring);
  // The spark climbs from below on a curve and slows down as it arrives.
  const side = o.n % 2 ? 1 : -1;
  const n = 9;
  g.beginPath();
  for (let j = 0; j < n * 2; j++) {
    const i = j < n ? n - 1 - j : j - n;
    const q = 1 - Math.max(0, k - i * 0.028);
    const lift = q * q;
    const w = (j < n ? -1 : 1) * 9 * (1 - i / (n - 1));
    const px = o.x + side * (lift * 190 + Math.sin(q * 9) * 16 * q) + w;
    const py = o.y + lift * 560;
    if (j) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.closePath();
  stamp(g, [C.orange, C.pink, C.sky, C.pandan][o.n & 3]!, 3.6, 4.5);
  const q = 1 - k;
  put(g, sparkStar(), o.x + side * (q * q * 190 + Math.sin(q * 9) * 16 * q), o.y + q * q * 560, o.age * 0.3 * side, 0.85 + 0.12 * Math.sin(o.age * 1.3));
}

function drawGourd(g: G, o: Shot): void {
  const r = SHOTS.bigluffa.r;
  const floor = o.y + r;
  const dir = o.vx < 0 ? -1 : 1;
  const a = (o.age * o.vx) / r;
  // Slightly oval, so it lollops along the floor instead of gliding.
  const ext = Math.sqrt((112 * Math.sin(a)) ** 2 + (101 * Math.cos(a)) ** 2);
  kickUp(g, o.x - dir * 62, floor, dir, o.age, o.id, 7, 1.5);
  put(g, gourd(), o.x, floor - ext, a, dir, 1);
}

function drawDuck(g: G, o: Shot): void {
  const dir = o.vx < 0 ? -1 : 1;
  const floor = o.y + SHOTS.duck.r;
  const a = o.age * 0.55 + o.n * 1.7;
  const c = Math.cos(a);
  const s = Math.sin(a);
  kickUp(g, o.x - dir * 26, floor, dir, o.age, o.n, 2, 0.78);
  // Both feet behind the body: they paddle in a circle, half a turn apart.
  put(g, bigFoot(), o.x + dir * (2 - c * 23), floor - 8 - Math.max(0, -s) * 15, dir * Math.max(0, -s) * 0.6, dir, 1);
  put(g, bigFoot(), o.x + dir * (6 + c * 23), floor - 7 - Math.max(0, s) * 15, dir * Math.max(0, s) * 0.6, dir, 1);
  put(g, DUCKS[(o.n * 2 + ((o.n / 5) | 0)) % DUCKS.length]!(), o.x, o.y - 12 - Math.abs(s) * 7, dir * (0.09 + c * 0.05), dir, 1);
}

/** The mark on the floor under a falling giant; `k` grows from 0 to 1. */
function drawLanding(g: G, spot: Art, mark: Art, x: number, rx: number, k: number, age: number): void {
  const grow = 0.12 + 0.88 * k;
  g.globalAlpha = 0.34 + 0.3 * k;
  g.fillStyle = '#A8325E';
  g.beginPath();
  g.ellipse(x, 2, rx * 0.92 * grow, 31 * grow, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  put(g, spot(), x, 2, 0, 0.94 + 0.06 * Math.sin(age * 0.5));
  const m = 0.9 + 1.5 * k;
  put(g, mark(), x, -4 - 5 * k, Math.sin(age * 0.4) * 0.1, m, m * 0.66);
}

function drawMeteor(g: G, o: Shot): void {
  const arm = SHOTS.meteor.arm!;
  drawLanding(g, meteorSpot, rambutanMark, o.x, SHOTS.meteor.blast!, clamp01(o.age / arm), o.age);
  if (o.age < arm) return;
  const a = o.age - arm;
  put(g, blaze[(o.age >> 2) & 1]!(), o.x, o.y - 6, 0, 1.06, 1 + 0.06 * Math.sin(a * 1.4));
  put(g, meteorite(), o.x, o.y, Math.sin(a * 0.35) * 0.22, 1);
}

function drawBread(g: G, o: Shot): void {
  const arm = SHOTS.bigbread.arm!;
  drawLanding(g, breadSpot, breadMark, o.x, SHOTS.bigbread.blast!, clamp01(o.age / arm), o.age);
  if (o.age < arm) return;
  const a = o.age - arm;
  for (let i = -1; i <= 1; i++) put(g, fallLines(), o.x + i * 142, o.y - 58 - (i ? 0 : 12), 0, 1.15, 1.5 + 0.25 * Math.sin(a * 1.7 + i * 2));
  put(g, loaf(), o.x, o.y, Math.sin(a * 0.4) * 0.045, 1);
}

function beamPath(g: G, x: number, y: number, d: number, len: number, half: number, wave: number, a: number): void {
  const n = 20;
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 1; i <= n; i++) {
    const v = i / n;
    const open = Math.min(1, 0.42 + i * 0.2);
    g.quadraticCurveTo(x + d * len * (v - 0.5 / n), y - half * open - wave * (1 + Math.sin(i * 1.9 - a * 0.95)), x + d * len * v, y - half * open);
  }
  g.quadraticCurveTo(x + d * (len + half * 1.1), y, x + d * len, y + half);
  for (let i = n - 1; i >= 0; i--) {
    const v = i / n;
    const open = i ? Math.min(1, 0.42 + i * 0.2) : 0;
    g.quadraticCurveTo(x + d * len * (v + 0.5 / n), y + half * Math.min(1, 0.6 + i * 0.2) + wave * (1 + Math.sin(i * 1.9 - a * 0.95 + 2.4)), x + d * len * v, y + half * open);
  }
  g.closePath();
}

function drawBeam(g: G, o: Shot): void {
  const spec = SHOTS.beam;
  const [hl, hh] = spec.box!;
  const a = o.age;
  const d = o.dir;
  const left = spec.life + 1 - a;
  const last = left <= 13;
  const k = a < 6 ? 0.25 + 0.75 * (a / 6) : last ? Math.min(1.22, 0.06 + outCubic(left / 13) * 1.35) : 1;
  const x = o.x - d * hl;
  const y = o.y;
  const len = 2 * hl * outCubic(Math.min(1, (a + 1.5) / 7));
  const h = hh * k;
  beamPath(g, x, y, d, len, h, 6 * k, a);
  stamp(g, last ? '#FFD447' : '#7FE0C2', 5, 7);
  beamPath(g, x, y, d, len - 12, h * 0.74, 5 * k, a * 1.3 + 1);
  g.fillStyle = last ? '#FFF0A6' : '#D5FAEC';
  g.fill();
  beamPath(g, x, y, d, len - 26, h * 0.4, 4 * k, a * 1.7 + 3);
  g.fillStyle = '#FFFFFF';
  g.fill();
  // Speed lines, then the rice.
  g.strokeStyle = last ? '#FFB13B' : '#43B793';
  g.lineWidth = 4.5 * k;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const v = frac(NOISE[i + 60]! + a * (0.035 + 0.012 * (i % 3)));
    const px = x + d * (30 + v * (len - 170));
    const py = y + ((i % 9) / 4 - 1) * h * 0.78;
    g.moveTo(px, py);
    g.lineTo(px + d * 80, py);
  }
  g.stroke();
  for (let i = 0; i < 26; i++) {
    const v = frac(NOISE[i]! + a * (0.03 + 0.022 * NOISE[i + 30]!));
    const px = x + d * (26 + v * (len - 30));
    const py = y + (NOISE[i + 64]! * 2 - 1) * h * 0.82 + Math.sin(a * 0.4 + i) * 4;
    if (i % 9 === 4) put(g, riceBall(), px, py * 0.6 + y * 0.4, a * 0.22 * d + i, 0.92 * k);
    else put(g, rice(), px, py, (NOISE[i + 90]! - 0.5) * 0.9 + Math.sin(a * 0.3 + i) * 0.2, (0.95 + NOISE[i + 12]! * 0.5) * k);
  }
  // Boiling edges and the ring of steam at the mouth.
  for (let i = 0; i < 12; i++) {
    const v = frac(i / 12 + a * 0.021);
    const s = i % 2 ? 1 : -1;
    put(g, steamPuff[i & 1]!(), x + d * (50 + v * (len - 50)), y + s * (h + 5), 0, (0.4 + 0.3 * NOISE[i + 50]!) * k * Math.min(1, v * 7, (1 - v) * 7 + 0.2) + 0.01);
  }
  for (let i = 0; i < 5; i++) {
    const b = -1.7 + i * 0.85;
    put(g, steamPuff[i & 1]!(), x + d * (18 + Math.cos(b) * 12), y + Math.sin(b) * h * 0.92, 0, (0.5 + 0.09 * Math.sin(a * 0.9 + i * 2)) * k);
  }
}

function drawBuffalo(g: G, o: Shot): void {
  const dir = o.vx < 0 ? -1 : 1;
  const floor = o.y + SHOTS.buffalo.r;
  const a = o.age * 0.36;
  const hop = Math.abs(Math.sin(a)) * 9;
  kickUp(g, o.x - dir * 60, floor, dir, o.age, o.id, 7, 1.3);
  for (let i = 0; i < 4; i++) {
    const near = i > 1;
    const b = a + (i % 2 ? 0.7 : 0) + (near ? Math.PI : 0);
    const x = (i % 2 ? 42 : -50) + (near ? 0 : 14) + Math.cos(b) * 22;
    put(g, buffaloLeg[near ? 0 : 1]!(), o.x + dir * x, floor - 5 - Math.max(0, Math.sin(b)) * 15, dir * Math.cos(b) * -0.32, dir, 1);
  }
  put(g, buffaloBody(), o.x, o.y - 6 - hop, dir * Math.sin(a * 2) * 0.045, dir, 1);
  for (let i = 0; i < 2; i++) {
    const v = frac(o.age * 0.06 + i * 0.5);
    put(g, dust[i]!(), o.x + dir * (108 + v * 26 * (i ? 1 : 0.6)), o.y + 14 - hop - v * 16, 0, Math.sin(v * Math.PI) * 0.62 + 0.01);
  }
}

const overFloor = (s: State, x: number): boolean => {
  for (const p of s.plats) if (p.h > 0 && x > p.x0 && x < p.x1) return true;
  return false;
};

/** Draws one shot of a skill, an ultimate or a surprise in world space. Other kinds draw nothing. */
export function drawSkillShot(g: G, o: Shot, t: number, s: State): void {
  if (o.age < 0) return;
  const dir = o.vx < 0 ? -1 : o.vx > 0 ? 1 : o.dir;
  switch (o.kind) {
    case 'orbit': {
      const k = Math.min(1, (o.age + 1) / 7, (SHOTS.orbit.life + 1 - o.age) / 9);
      const a = Math.atan2(o.vy, o.vx);
      orbitTail(g, o.x - o.vx * 82, o.y - o.vy * 62, 82, 62, a - 0.12, 1.15 * k, 10 * k);
      stamp(g, '#FFE08A', 3.2, 4);
      return put(g, slipper(), o.x, o.y, o.age * 0.42, k);
    }
    case 'mine': return drawMine(g, o, t);
    case 'duckling': {
      const a = o.age * 0.42 + o.n;
      const c = Math.cos(a);
      const lift = o.vy < -1 ? 5 : 0;
      put(g, webFoot(), o.x - o.dir * (2 + c * 10), o.y + 13 - Math.max(0, Math.sin(a)) * 6 + lift, 0, o.dir * 0.8, 0.9);
      put(g, webFoot(), o.x + o.dir * (2 + c * 10), o.y + 13 - Math.max(0, -Math.sin(a)) * 6 + lift, 0, o.dir * 0.8, 0.9);
      return put(g, ducklingBody(), o.x, o.y - 7 - Math.abs(c) * 2.5, Math.sin(a) * 0.13, o.dir, 1);
    }
    case 'hair': {
      const a = Math.atan2(o.vy, o.vx);
      const k = Math.min(1, (o.age + 2) / 5, (SHOTS.hair.life + 2 - o.age) / 8);
      const c = Math.cos(a);
      const n = Math.sin(a);
      g.beginPath();
      g.moveTo(o.x - c * 62 * k, o.y - n * 62 * k);
      g.lineTo(o.x - c * 14 - n * 8 * k, o.y - n * 14 + c * 8 * k);
      g.lineTo(o.x - c * 14 + n * 8 * k, o.y - n * 14 - c * 8 * k);
      g.closePath();
      stamp(g, '#FFB9CC', 2.8, 0);
      return put(g, hair(), o.x, o.y, a, k, k * (c < 0 ? -1 : 1));
    }
    case 'geyser': return drawGeyser(g, o);
    case 'goo': {
      const fast = Math.min(0.34, Math.hypot(o.vx, o.vy) * 0.022);
      const wob = Math.sin(o.age * 0.55) * 0.07;
      const a = Math.atan2(o.vy, o.vx);
      return put(g, goo(), o.x, o.y, a, 0.92 + fast + wob, (1.06 - fast * 0.7 - wob) * dir);
    }
    case 'leaf': return put(g, [coriander, cucumber, carrot][o.n % 3]!(), o.x, o.y, o.age * 0.2 * (o.n % 2 ? 1 : -1) + o.n, 0.95);

    case 'bigslip': {
      if (o.y < -90 && overFloor(s, o.x)) {
        const k = clamp01(1 + o.y / 900);
        put(g, floorShade(), o.x, 2, 0, 0.35 + 0.6 * k);
      }
      const turn = o.n % 2 ? 1 : -1;
      put(g, fallLines(), o.x, o.y - 34, 0, 0.92, 0.85 + 0.15 * Math.sin(o.age * 1.3));
      return put(g, bigSlipper(), o.x, o.y, turn * (0.62 - o.age * 0.017), turn, 1);
    }
    case 'firework': return drawFirework(g, o);
    case 'bigluffa': return drawGourd(g, o);
    case 'duck': return drawDuck(g, o);
    case 'meteor': return drawMeteor(g, o);
    case 'beam': return drawBeam(g, o);
    case 'spirit': {
      const pop = Math.min(1, (o.age + 1) / 8, (SHOTS.spirit.life + 1 - o.age) / 10);
      const wob = Math.sin(o.age * 0.33 + o.n * 2);
      for (let i = 3; i > 0; i--) {
        put(g, crumbs[o.n % MOODS]!(), o.x - o.vx * i * 4.2, o.y + 10 - o.vy * i * 4.2 + Math.sin(o.age * 0.3 + i) * 5, 0, (1.1 - i * 0.24) * pop + 0.01);
      }
      return put(g, GHOSTS[o.n % MOODS]!(), o.x, o.y + wob * 3, Math.max(-0.45, Math.min(0.45, o.vx * 0.06)) + wob * 0.06, pop * dir * (1 - wob * 0.05), pop * (1 + wob * 0.06));
    }
    case 'bigbread': return drawBread(g, o);

    case 'marble': {
      const k = SHOTS.marble.r / 15.5;
      put(g, MARBLES[(o.id + o.n) % MARBLES.length]!(), o.x, o.y, o.x * 0.06 + o.age * 0.1 + o.n, k);
      return put(g, marbleShine(), o.x, o.y, 0, k);
    }
    case 'buffalo': return drawBuffalo(g, o);
  }
}
