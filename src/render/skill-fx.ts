// The show around skills and ultimates: flourishes with the skill's name, the ultimate's banner,
// and the four big blasts. Fixed pools, baked sprites, and a few live paths per blast.

import { isOurs } from './cast.ts';
import { CHARS, ULT_FREEZE } from '../game/data.ts';
import type { CharId, ShotKind } from '../game/types.ts';
import { CHARS as ART } from './chars/index.ts';
import { C, type FxLayer } from './contracts.ts';
import { drawPortrait } from './fighter.ts';
import { bakeAll, dots, inTurns, line, oval, put, type Sprite } from './props.ts';
import {
  NOISE, bit, carrot, clamp01, cloud, coriander, cucumber, dust, fill, filled, ghosts, hair, outBack, outCubic, path, rice,
  slipper, stamp, star, steamPuff, type Art,
} from './skill-shots.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]): T => list[(Math.random() * list.length) | 0]!;

/** Mixes two #rrggbb colours. */
const mix = (a: string, b: string, k: number): string => '#' + [1, 3, 5].map((i) => {
  const u = parseInt(a.slice(i, i + 2), 16);
  return Math.round(u + (parseInt(b.slice(i, i + 2), 16) - u) * k).toString(16).padStart(2, '0');
}).join('');

// ---------------------------------------------------------------- confetti of each character

const starBit = (color: string, light: string): Art => bit(26, (p) => {
  p.shape(color, star(5, 16, 8, 3.5));
  p.detail((g) => fill(g, light, oval(-2, -2, 3.6, 2.6, -0.5)));
});
const stars = [starBit(C.mung, '#FFF9DA'), starBit(C.red, '#FFB9C2'), starBit(C.pink, '#FFE1EA')];

const plaster = bit(28, (p) => {
  p.at(0, 0, -0.4, () => {
    p.shape('#FFD0A6', path('M-14 -6.5C-20 -6.5 -20 6.5 -14 6.5L14 6.5C20 6.5 20 -6.5 14 -6.5Z'));
    p.detail((g) => {
      fill(g, '#FFF3E4', path('M-5 -5L5 -5L5 5L-5 5Z'));
      dots(g, '#E39C6B', [[-12, -2, 1.2], [-12, 2.4, 1.2], [12, -2, 1.2], [12, 2.4, 1.2]]);
    });
  });
});

const ribbon = [C.pandan, C.pink].map((color) => bit(22, (p) => p.tube(color, 6.5, [[-13, 5], [-7, -5], [0, 4], [7, -5], [13, 4]], 3.6), 3, 0));

const paw = bit(28, (p) => {
  p.shape('#FF9DB4', path('M0 -1C8 -1 14 8 11 13C8 17 4 14 0 14C-4 14 -8 17 -11 13C-14 8 -8 -1 0 -1Z'));
  for (const [x, y] of [[-13, -1], [-5, -10], [5, -10], [13, -1]] as const) p.shape('#FF9DB4', oval(x, y, 4.4, 5.6));
});

const flower = bit(28, (p) => {
  const petals = Array.from({ length: 5 }, (_, i) => [Math.cos((i / 5) * TAU) * 10, Math.sin((i / 5) * TAU) * 10] as const);
  p.shape('#FFD433', (g) => {
    for (const [x, y] of petals) {
      g.moveTo(x + 8, y);
      g.arc(x, y, 8, 0, TAU);
    }
  });
  p.detail((g) => {
    dots(g, '#FFD433', petals.map(([x, y]) => [x, y, 6.4] as const));
    dots(g, C.orange, [[0, 0, 6]]);
  });
});

const feather = bit(28, (p) => {
  p.at(0, 0, 0.5, () => {
    filled(p, '#FFFFFF', path('M-18 4C-12 -10 4 -13 18 -6C14 0 15 4 9 7C2 11 -8 10 -18 4Z'), (g) => {
      line(g, '#C9D8EE', 2.8, path('M-16 4C-6 0 4 -3 14 -5M-2 -1L-4 7M5 -3L5 6'));
    });
  });
});

const puffs = ['#FF9CCB', '#7FE3CF'].map((color) => bit(26, cloud(color, [[-7, 3, 9], [7, 3, 9], [0, -6, 10]], (g) =>
  line(g, '#fff', 3, (h) => h.arc(0, -6, 5.4, 3.4, 4.9)))));

const twinkle = (color: string): Art => bit(26, (p) => p.shape(color, (g) => {
  g.moveTo(0, -18);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * TAU - Math.PI / 2;
    g.quadraticCurveTo(Math.cos(a - TAU / 8) * 3.6, Math.sin(a - TAU / 8) * 3.6, Math.cos(a) * 18, Math.sin(a) * 18);
  }
  g.closePath();
}), 3, 8);
const twinkles = [twinkle('#FFF1A6'), twinkle('#FFFFFF'), twinkle('#FFC2D8'), twinkle('#C7F5E6')];

// What is left of the two giants.
const flesh = [
  path('M-15 4C-18 -8 -6 -16 4 -14C15 -12 19 0 13 9C8 16 -12 16 -15 4Z'),
  path('M-14 -4C-10 -14 8 -15 14 -6C18 2 10 14 0 13C-10 12 -18 6 -14 -4Z'),
].map((shape, i) => bit(30, (p) => filled(p, '#F3E9FF', shape, (g) => {
  fill(g, '#D9C6F2', oval(i ? 6 : 5, 8, 14, 5, -0.3));
  fill(g, '#fff', oval(-5, -6, 5.4, 3.2, -0.5));
  if (i) fill(g, '#B9764A', oval(3, 2, 4.6, 6.4, 0.4));
}), 3.6, 10));
const peel = bit(32, (p) => {
  for (const a of [-2.3, -1.6, -0.9]) p.at(Math.cos(a) * 12, Math.sin(a) * 12 + 4, a, () => {
    p.shape('#F2407A', path('M-3 -5C5 -4 10 -2 14 1C10 5 4 5 -3 5Z'), 3);
    p.shape('#B9E24B', path('M8 -3L14 1L8 4.500Z'), 2.4);
  });
  filled(p, '#F2407A', path('M-18 6C-16 -10 16 -10 18 6C12 12 -12 12 -18 6Z'), (g) => fill(g, '#FBF5FF', oval(0, 10, 15, 6)));
});
const shards = [
  path('M-20 2C-16 -10 0 -14 14 -10L20 -2L11 2L15 9L2 6L-6 12L-9 5Z'),
  path('M-14 8L-17 -4C-10 -13 6 -13 15 -7L10 0L17 6L4 10L-3 6Z'),
  path('M-16 -2L-6 -10L12 -9L17 1L7 4L4 11L-5 6L-13 8Z'),
].map((shape, i) => bit(32, (p) => filled(p, ['#FFAE47', '#E8832F', '#FFC06A'][i]!, shape, (g) => {
  fill(g, '#FFEDBE', oval(2, 11, 20, 6));
  line(g, '#FFE2AE', 3, path('M-11 -4C-6 -8 0 -9 6 -9'));
}), 3.8, 10));

// Souvenirs of the later fighters.
const roosterFeather = bit(28, (p) => filled(p, '#E0662F', path('M-20 7C-15 -9 3 -14 20 -9C16 -2 16 2 9 5C2 11 -10 13 -20 7Z'), (g) => {
  fill(g, '#7A3B5E', path('M8 -16L26 -16L26 10L12 8C14 0 12 -8 8 -16Z'));
  line(g, '#FFC27A', 2.8, path('M-18 7C-6 3 4 -2 14 -6M-4 2L-6 9M4 -2L4 7'));
}));
const riceBowl = bit(34, (p) => {
  for (const x of [6, 12]) p.tube('#B9764A', 3.4, [[x, -8], [x + 13, -26]], 2.8);
  p.shape('#FFFFFF', path('M-18 -3C-20 -12 -11 -13 -9 -16C-5 -21 4 -21 8 -15C14 -15 19 -10 18 -3Z'));
  filled(p, '#F4FAFF', path('M-22 -4L22 -4C22 10 14 16 9 17L-9 17C-14 16 -22 10 -22 -4Z'), (g) => {
    line(g, C.blue, 4, path('M-24 1L24 1'));
    dots(g, C.blue, [[-8, 8.5, 2.6], [0, 9.5, 2.6], [8, 8.5, 2.6]]);
  });
});
const lightning = bit(28, (p) => p.shape('#FFD84A', path('M7 -19L-13 3L-3 3L-8 20L13 -4L3 -4L12 -19Z')));
const rainDrop = bit(24, (p) => {
  p.shape('#7CCBF5', path('M0 -17C2 -9 11 -4 11 4C11 11 6 15 0 15C-6 15 -11 11 -11 4C-11 -4 -2 -9 0 -17Z'));
  p.detail((g) => fill(g, '#E6F8FF', oval(-4.5, 2, 2.6, 4.4, 0.3)));
});
const lick = bit(28, (p) => {
  const shape = path('M-13 5C-15 -7 -5 -13 -6 -25C6 -19 9 -13 10 -8C12 -10 13 -12 13 -15C17 -7 16 11 7 15C2 18 -4 18 -8 15C-11 12 -13 9 -13 5Z');
  filled(p, '#FF6B3D', shape, (g) => {
    g.translate(0, 6);
    g.scale(0.6, 0.6);
    fill(g, '#FFDD6B', shape);
  });
});
const pearl = bit(24, (p) => {
  p.shape('#F7FBFF', oval(0, 0, 12.5));
  p.detail((g) => {
    line(g, '#F9B4D2', 3, (h) => h.arc(0, 0, 8, 0.4, 2.2));
    fill(g, '#A9E6DC', oval(-3, -4, 4.4, 3, -0.6));
  });
});
const claw = bit(30, (p) => filled(p, '#F2684A', path('M-20 9C-21 0 -12 -3 -7 -6C-4 -17 9 -21 19 -14C12 -12 7 -9 7 -5C13 -5 18 -7 22 -4C19 8 8 14 -4 12C-10 17 -18 17 -20 9Z'), (g) => {
  line(g, '#FFB197', 4, path('M-3 -7C0 -13 6 -15 11 -15'));
  dots(g, '#C6402F', [[-8, 4, 2], [-1, 7, 1.6], [-13, 8, 1.6]]);
}));
const soap = bit(22, (p) => {
  p.shape('#CFF3FF', oval(0, 0, 12));
  p.detail((g) => {
    line(g, '#fff', 3.4, (h) => h.arc(0, 0, 7.4, 3.4, 4.7));
    line(g, '#FFB3D4', 2.6, (h) => h.arc(0, 0, 8, 0.4, 1.7));
  });
});
const lotus = bit(30, (p) => {
  for (const [a, color] of [[-1.1, C.pink], [1.1, C.pink], [-0.56, '#FF9DBE'], [0.56, '#FF9DBE'], [0, '#FFC6D9']] as const) {
    p.at(0, 13, a, () => p.shape(color, path('M0 1C-10 -7 -10 -20 0 -29C10 -20 10 -7 0 1Z')));
  }
});
const koi = bit(30, (p) => {
  p.shape('#FF7A3C', path('M-9 0L-22 -10C-19 -3 -19 3 -22 10Z'));
  filled(p, '#FFFFFF', path('M-12 0C-6 -12 10 -13 20 0C10 13 -6 12 -12 0Z'), (g) => {
    fill(g, '#F2506B', oval(-3, -5, 8, 6, 0.3));
    fill(g, '#F2506B', oval(10, 6, 6, 4.4));
    fill(g, C.ink, oval(11.5, -2.4, 2, 2.4));
  });
});
const box = bit(30, (p) => {
  filled(p, '#DDA261', path('M-17 -14L17 -14C19 -14 20 -13 20 -11L20 13C20 15 19 16 17 16L-17 16C-19 16 -20 15 -20 13L-20 -11C-20 -13 -19 -14 -17 -14Z'), (g) => {
    fill(g, '#BE8147', path('M-22 6L22 2L22 20L-22 20Z'));
    fill(g, '#FFF0D2', path('M-5 -16L5 -16L5 -2L-5 -2Z'));
  });
  p.detail((g) => fill(g, C.red, path('M11 11C5 7 6 2 9 2C10.5 2 11 3 11 4C11 3 11.5 2 13 2C16 2 17 7 11 11Z')));
});
const cone = bit(30, (p) => {
  filled(p, C.orange, path('M-4 -19C-3 -22 3 -22 4 -19L14 12L-14 12Z'), (g) => {
    fill(g, C.cream, path('M-20 -8L20 -8L20 0L-20 0Z'));
  });
  p.shape(C.orange, path('M-19 11C-20 10 20 10 19 11L20 17C20 18 -20 18 -20 17Z'));
});
const bean = bit(26, (p) => p.at(0, 0, -0.5, () => filled(p, '#8A5236', oval(0, 0, 16, 11.5), (g) => {
  line(g, C.ink, 3, path('M-16 2C-8 -5 6 6 16 -2'));
  fill(g, '#C08A63', oval(-4, -6, 6, 2.4, -0.2));
})));
const ice = bit(26, (p) => p.at(0, 0, 0.2, () => filled(p, '#CDF2FF', path('M-10 -14L10 -14C13 -14 14 -13 14 -10L14 10C14 13 13 14 10 14L-10 14C-13 14 -14 13 -14 10L-14 -10C-14 -13 -13 -14 -10 -14Z'), (g) => {
  fill(g, '#8FD6F2', path('M-16 8C0 12 9 8 10 -16L20 -16L20 20L-16 20Z'));
  line(g, '#fff', 3.6, path('M-8 -2L-8 -8L-2 -8'));
})));
const bamboo = bit(28, (p) => filled(p, '#8FD06A', path('M-22 6C-12 -10 8 -13 23 -7C13 8 -8 13 -22 6Z'), (g) =>
  line(g, '#3F9A50', 2.6, path('M-19 5C-6 2 8 -3 19 -6M-6 2L-3 -5M4 -1L8 5'))));
const dragonfly = bit(30, (p) => {
  for (const [a, k] of [[-0.5, 1], [0.35, 0.86]] as const) for (const s of [-1, 1]) {
    p.at(0, -5, s > 0 ? a : Math.PI - a, () => p.shape('#D8F6FF', path('M0 0C8 -8 22 -7 23 -1C22 5 8 5 0 0Z'), 3), k);
  }
  p.tube('#E8B04A', 6, [[0, -5], [0, 18]], 3);
  p.shape(C.red, oval(0, -11, 6.5, 5.5), 3);
  p.detail((g) => dots(g, C.ink, [[-2.8, -12, 1.6], [2.8, -12, 1.6]]));
});
const pong = bit(30, (p) => {
  cloud('#B8D94F', [[-10, 5, 11], [9, 6, 12], [-1, -7, 12]], (g) => line(g, '#E6F59B', 3.4, (h) => h.arc(-1, -7, 7.5, 3.5, 4.9)))(p);
  p.detail((g) => {
    line(g, C.ink, 2.6, path('M-9 -4L-5 -1L-9 2M8 -4L4 -1L8 2'));
    fill(g, C.ink, oval(-0.5, 6, 2.6, 3));
  });
});
const print = bit(28, (p) => {
  for (const [x, y] of [[-14, -5], [-6, -14], [6, -14], [14, -5]] as const) {
    p.tube('#7CBF4A', 5.5, [[0, 5], [x, y]], 3);
    p.shape('#7CBF4A', oval(x, y, 4.6), 3);
  }
  p.shape('#7CBF4A', oval(0, 7, 8.5, 7.5), 3);
});

export interface Theme {
  bits: readonly Art[];
  band: string;
  lite: string;
  deep: string;
  accent: string;
  edge: number; // outline of the banner, see edge()
}
const theme = (char: CharId, edge: number, bits: readonly Art[], accent = ART[char].accent): Theme => {
  const band = ART[char].main;
  return { bits, band, accent, edge, lite: mix(band, '#FFFFFF', 0.36), deep: mix(band, C.ink, 0.24) };
};
export const THEMES: Record<CharId, Theme> = {
  li: theme('li', 0, [slipper, plaster]),
  na: theme('na', 1, [stars[1]!, ribbon[1]!, stars[0]!]),
  meo: theme('meo', 2, [paw, flower]),
  vit: theme('vit', 3, [feather, feather, stars[0]!]),
  mon: theme('mon', 4, [hair, twinkles[3]!]),
  bot: theme('bot', 5, [rice, steamPuff[0]!, twinkles[3]!]),
  ma: theme('ma', 6, [puffs[0]!, puffs[1]!, ghosts[2]!]),
  mi: theme('mi', 7, [coriander, carrot, cucumber]),
  ngo: theme('ngo', 0, [roosterFeather, riceBowl, roosterFeather]),
  coc: theme('coc', 1, [lightning, rainDrop]),
  rong: theme('rong', 2, [lick, pearl]),
  cua: theme('cua', 3, [claw, soap]),
  roi: theme('roi', 3, [koi, lotus]),
  ship: theme('ship', 5, [box, cone]),
  phin: theme('phin', 6, [bean, ice]),
  chuon: theme('chuon', 7, [dragonfly, bamboo]),
  hoang: theme('hoang', 2, [pong, print]),
};

// ---------------------------------------------------------------- lettering

const FONT = '"Coiny", "Arial Rounded MT Bold", sans-serif';
/** Bursts drawn here; the newer shots bring their own. */
const EXPLODES = new Set<ShotKind>(['firework', 'mine', 'meteor', 'bigbread']);
const SHOUTS = { meteor: ['ĐÙNG!', C.orange], bigbread: ['RỘP RỘP!', C.mung] } as const;
const nameOf = (char: CharId) => CHARS[char].skill.name;

/** The ultimate's name in two lines of similar length. */
function titleOf(char: CharId): string[] {
  const words = CHARS[char].ult.name.toLocaleUpperCase('vi').split(' ');
  if (words.length < 2) return words;
  const halves = (i: number): [string, string] => [words.slice(0, i).join(' '), words.slice(i).join(' ')];
  const longest = (i: number) => Math.max(...halves(i).map((half) => half.length));
  const cuts = words.slice(1).map((_, i) => i + 1);
  const least = Math.min(...cuts.map(longest));
  return halves(cuts.find((i) => longest(i) <= least + 1)!); // an early cut keeps the words' sense
}

interface Letter { ch: string; x: number; y: number; size: number; turn: number }

/** Coiny has no capital V, so it is drawn as two fat strokes. */
function glyph(g: G, l: Letter, dy: number, edge: number): void {
  g.save();
  g.translate(l.x, l.y + dy);
  g.rotate(l.turn);
  g.font = `${l.size}px ${FONT}`;
  if (l.ch === 'V') {
    g.lineWidth = l.size * 0.2 + edge;
    g.beginPath();
    g.moveTo(-l.size * 0.235, -l.size * 0.55);
    g.lineTo(0, -l.size * 0.11);
    g.lineTo(l.size * 0.235, -l.size * 0.55);
    g.stroke();
  } else {
    if (edge > 0) {
      g.lineWidth = edge;
      g.strokeText(l.ch, 0, 0);
    }
    g.fillText(l.ch, 0, 0);
  }
  g.restore();
}

export function lettering(lines: readonly string[], colors: readonly string[], width: number, max: number, res: number, deep: number, roof = 0.12): Sprite {
  const probe = document.createElement('canvas').getContext('2d')!;
  const letters: (Letter & { row: number })[] = [];
  let y = 0;
  let wide = 0;
  let first = 0;
  const rows = lines.map((text, row) => {
    probe.font = `100px ${FONT}`;
    const chars = Array.from(text.normalize('NFC'));
    const widths = chars.map((ch) => (ch === 'V' ? 64 : ch === ' ' ? 30 : probe.measureText(ch).width) + 4);
    const total = widths.reduce((a, b) => a + b, 0);
    const size = Math.min(max, (width / total) * 100);
    y += row ? size * 1.04 : size;
    if (!row) first = size;
    let x = (-total / 200) * size;
    chars.forEach((ch, i) => {
      const w = (widths[i]! / 100) * size;
      const s = i % 2 ? 1 : -1;
      if (ch !== ' ') letters.push({ ch, x: x + w / 2, y: y + s * size * 0.025, size, turn: s * 0.05, row });
      x += w;
    });
    wide = Math.max(wide, (total / 100) * size);
    return { size, y };
  });
  const last = rows[rows.length - 1]!;
  const pad = last.size * 0.2 + 8;
  const top = first * roof - pad; // room for stacked accents
  const x0 = -wide / 2 - pad;
  const h = last.y + last.size * 0.3 + pad - top;
  const canvas = () => {
    const c = document.createElement('canvas');
    c.width = Math.ceil((wide + pad * 2) * res);
    c.height = Math.ceil(h * res);
    const g = c.getContext('2d')!;
    g.scale(res, res);
    g.translate(-x0, -top);
    g.textAlign = 'center';
    g.lineJoin = g.lineCap = 'round';
    return g;
  };
  const g = canvas();
  const layer = (color: string, edge: number, dy: number) => {
    g.fillStyle = g.strokeStyle = color;
    for (const l of letters) glyph(g, l, l.size * dy, l.size * edge);
  };
  layer(C.cream, 0.36, 0);
  layer(C.cream, 0.36, deep);
  layer(C.ink, 0.17, deep);
  layer(C.ink, 0.17, deep / 2);
  layer(C.ink, 0.17, 0);
  // Faces on their own canvas, so that the glazed upper half stays inside the letters.
  const f = canvas();
  for (const l of letters) {
    f.fillStyle = f.strokeStyle = colors[l.row] ?? colors[0]!;
    glyph(f, l, 0, 0);
  }
  f.globalCompositeOperation = 'source-atop';
  f.fillStyle = 'rgba(255,255,255,0.42)';
  for (const r of rows) f.fillRect(x0, r.y - r.size * 1.1, wide + pad * 2, r.size * 0.8);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(f.canvas, 0, 0);
  const c = g.canvas;
  return { c, sx: 0, sy: 0, sw: c.width, sh: c.height, x: x0, y: -h / 2, w: c.width / res, h: c.height / res };
}

const words = new Map<string, { s: Sprite; final: boolean }>();
let fontReady = false;
let warm = false;

/** Baked on first use; baked again if that was before the font had arrived. */
function word(key: string, make: () => Sprite): Sprite {
  let w = words.get(key);
  if (!w || (!w.final && fontReady)) words.set(key, (w = { s: make(), final: fontReady }));
  return w.s;
}
const TITLE_W = 760;
const titleArt = (char: CharId): Sprite => {
  const t = THEMES[char];
  return word('u' + char, () => lettering(titleOf(char), [C.cream, t.accent], TITLE_W, 210, 1.15, 0.075));
};
const skillArt = (char: CharId): Sprite => word('s' + char, () =>
  lettering([nameOf(char)], [char === 'vit' ? C.mung : THEMES[char].accent], 1e4, 54, 2, 0.05));
const shoutArt = (kind: 'meteor' | 'bigbread'): Sprite => word(kind, () => lettering([SHOUTS[kind][0]], [SHOUTS[kind][1]], 1e4, 104, 1.5, 0.07));

let present: readonly CharId[] = [];

/**
 * The big titles of the ultimates are large pictures, so only those of the fighters in the match
 * are kept. Called when a match starts, and again when a mask or mirror brings somebody new.
 */
export function warmTitles(chars: readonly CharId[]): void {
  for (const char of present) if (!chars.includes(char)) words.delete('u' + char);
  present = [...new Set(chars)];
  if (warm) void inTurns(present.map((char) => () => titleArt(char)));
}

function bakeWords(): void {
  void inTurns([
    ...(Object.keys(THEMES) as CharId[]).map((char) => () => skillArt(char)), () => shoutArt('meteor'), () => shoutArt('bigbread'),
    ...present.map((char) => () => titleArt(char)),
  ]);
}

function loadFont(): void {
  if (fontReady) return;
  let text = SHOUTS.meteor[0] + SHOUTS.bigbread[0];
  for (const char of Object.keys(THEMES) as CharId[]) text += nameOf(char) + titleOf(char).join('');
  document.fonts.load('40px "Coiny"', text).then((faces) => {
    if (!faces.length) return;
    fontReady = true;
    if (warm) bakeWords();
  }, () => {});
}

/** Bakes every sprite and word up front, so that nothing has to be drawn mid-match. */
export function warmSkills(): void {
  void bakeAll();
  warm = true;
  if (fontReady) bakeWords();
  else loadFont();
}

// ---------------------------------------------------------------- fireworks

/** Outline of each firework as unit points, used as the ends of its streaks. */
const POINTS = 40;
const outline = (f: (v: number) => readonly [number, number]): Float32Array => {
  const list = Float32Array.from({ length: POINTS * 2 }, (_, i) => f((i >> 1) / POINTS)[i & 1]!);
  const top = list.reduce((m, _, i) => (i % 2 ? m : Math.max(m, Math.hypot(list[i]!, list[i + 1]!))), 0);
  return list.map((v) => v / top);
};
const polar = (r: (v: number) => number) => (v: number): [number, number] => {
  const a = v * TAU - Math.PI / 2;
  return [Math.cos(a) * r(v), Math.sin(a) * r(v)];
};
const saw = (v: number) => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2; // 1 at whole numbers, 0 between
const OUTLINES = [
  outline(polar((v) => 0.5 + 0.5 * saw(v * 5))),
  outline(polar((v) => 0.62 + 0.38 * saw(v * 8) ** 0.7)),
  outline((v) => [16 * Math.sin(v * TAU) ** 3, -(13 * Math.cos(v * TAU) - 5 * Math.cos(2 * v * TAU) - 2 * Math.cos(3 * v * TAU) - Math.cos(4 * v * TAU)) - 2]),
  outline((v) => {
    const a = v * TAU + 0.2;
    const d = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    return [Math.cos(a - 0.2 + 0.2) * d, Math.sin(a) * d];
  }),
];
const SPARKS = [[C.mung, C.orange, C.pink], [C.pink, C.lilac, C.sky], [C.red, C.pink, C.mung], [C.sky, C.pandan, C.mung]] as const;

const petals = (n: number, r: number, w: number, turn = 0) => (g: G): void => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn;
    const c = Math.cos(a);
    const s = Math.sin(a);
    g.moveTo(0, 0);
    g.bezierCurveTo(c * r * 0.35 - s * w, s * r * 0.35 + c * w, c * r * 0.85 - s * w, s * r * 0.85 + c * w, c * r, s * r);
    g.bezierCurveTo(c * r * 0.85 + s * w, s * r * 0.85 - c * w, c * r * 0.35 + s * w, s * r * 0.35 - c * w, 0, 0);
  }
};
const face = (g: G, y: number, k: number): void => {
  for (const s of [-1, 1]) {
    line(g, C.ink, 4 * k, (h) => h.arc(s * 14 * k, y, 6 * k, Math.PI + 0.3, TAU - 0.3));
    fill(g, '#FF8FA6', oval(s * 23 * k, y + 8 * k, 5 * k, 3.2 * k));
  }
  fill(g, C.ink, path(`M${-8 * k} ${y + 5 * k}C${-3 * k} ${y + 7 * k} ${3 * k} ${y + 7 * k} ${8 * k} ${y + 5 * k}C${8 * k} ${y + 17 * k} ${-8 * k} ${y + 17 * k} ${-8 * k} ${y + 5 * k}Z`));
};
/** The flower that opens first: a star, a lotus, a heart, a die. */
const BLOOMS: readonly Art[] = [
  bit(122, (p) => {
    p.shape(C.orange, petals(10, 104, 25));
    p.shape(C.mung, petals(10, 78, 18, 0.314));
    filled(p, C.red, star(5, 58, 32, 9), (g) => fill(g, '#FF8A98', star(5, 40, 22, 6)));
    p.detail((g) => face(g, -1, 0.95));
  }, 5, 14, 1.35),
  bit(122, (p) => {
    p.shape(C.lilac, petals(12, 104, 21));
    p.shape('#FFB3CC', petals(12, 82, 19, 0.26));
    for (const [a, h] of [[-1.15, 54], [1.15, 54], [-0.62, 62], [0.62, 62], [0, 66]] as const) {
      p.at(0, 28, a, () => p.shape(a ? C.pink : '#FF9DBE', path(`M0 0C-24 -14 -20 ${-h + 12} 0 ${-h}C20 ${-h + 12} 24 -14 0 0Z`)));
    }
    p.detail((g) => face(g, 2, 0.72));
  }, 5, 14, 1.35),
  bit(122, (p) => {
    p.shape(C.pink, petals(9, 104, 27));
    p.shape(C.mung, petals(9, 76, 18, 0.35));
    filled(p, C.red, path('M0 52C-64 14 -54 -40 -24 -42C-10 -42 -3 -34 0 -26C3 -34 10 -42 24 -42C54 -40 64 14 0 52Z'), (g) => {
      line(g, '#FFB9C2', 7, path('M-38 -10C-38 -22 -32 -28 -26 -29'));
    });
    p.detail((g) => face(g, -4, 0.95));
  }, 5, 14, 1.35),
  bit(122, (p) => {
    p.shape(C.sky, petals(8, 104, 30));
    p.shape(C.pandan, petals(8, 78, 20, 0.39));
    p.at(0, 0, 0.2, () => {
      const die = path('M-30 -42L30 -42C38 -42 42 -38 42 -30L42 30C42 38 38 42 30 42L-30 42C-38 42 -42 38 -42 30L-42 -30C-42 -38 -38 -42 -30 -42Z');
      filled(p, C.cream, die, (g) => fill(g, '#E8D9EC', path('M-42 32C-10 40 34 36 34 -42L50 -42L50 50L-42 50Z')));
      p.detail((g) => {
        dots(g, C.red, [[-24, -25, 7.5], [24, -25, 7.5]]);
        dots(g, C.ink, [[-24, 26, 7.5], [24, 26, 7.5]]);
        face(g, -4, 0.8);
      });
    });
  }, 5, 14, 1.35),
];

const beads = new Map<string, Art>([...new Set<string>(SPARKS.flat())].map((color) => [color, bit(17, (p) => {
  p.shape(color, oval(0, 0, 9));
  p.detail((g) => dots(g, '#fff', [[-2.6, -2.8, 2.6]]));
}, 3.4, 8)]));

/** Comets flying out to the shape's outline, with a second ring of beads inside. */
function streaks(g: G, b: Blast): void {
  const list = OUTLINES[b.n % 4]!;
  const colors = SPARKS[b.n % 4]!;
  const a = b.age - 3;
  if (a < 0) return;
  const k = clamp01(a / 40);
  const head = b.r * (0.55 + 0.74 * outCubic(k));
  const tail = b.r * (0.3 + 0.92 * outCubic(clamp01((a - 9) / 36)));
  const fall = 0.03 * a * a;
  const turn = 0.12 * Math.sin(b.n * 2.4);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const thin = 1 - clamp01((k - 0.45) / 0.55) ** 1.6;
  if (thin <= 0.03) return;
  // The colour runs through the palette while the sparks fly.
  const hue = (a / 9) | 0;
  const w = 8.5 * thin;
  g.beginPath();
  for (let i = 0; i < POINTS * 2; i += 4) {
    const ux = list[i]! * c - list[i + 1]! * s;
    const uy = list[i]! * s + list[i + 1]! * c;
    const m = w / Math.hypot(ux, uy);
    const x = b.x + ux * head;
    const y = b.y + uy * head + fall;
    g.moveTo(b.x + ux * tail, b.y + uy * tail + fall * 0.6);
    g.lineTo(x + uy * m, y - ux * m);
    g.lineTo(x - uy * m, y + ux * m);
    g.closePath();
  }
  stamp(g, colors[hue % 3]!, 1 + 2.4 * thin, 1 + 3 * thin);
  const outer = beads.get(colors[hue % 3]!)!();
  const inner = beads.get(colors[(hue + 1) % 3]!)!();
  for (let i = 0; i < POINTS * 2; i += 2) {
    const ux = list[i]! * c - list[i + 1]! * s;
    const uy = list[i]! * s + list[i + 1]! * c;
    const k2 = (i % 4 ? 0.68 : 1.08) * thin;
    put(g, outer, b.x + ux * head, b.y + uy * head + fall, 0, k2);
    if (i % 4 === 0) put(g, inner, b.x + ux * head * 0.64, b.y + uy * head * 0.64 + fall, 0, 0.82 * thin);
  }
}

// ---------------------------------------------------------------- pools

interface Bit { art: Art; x: number; y: number; vx: number; vy: number; g: number; drag: number; rot: number; vr: number; k: number; age: number; life: number }
interface Blast { kind: ShotKind; x: number; y: number; r: number; age: number; life: number; n: number }
interface Cheer { char: CharId; who: number; x: number; y: number; age: number }

const BITS = 170;
const BLASTS = 10;
const CHEERS = 4;
const CHEER_LIFE = 66;
const RAYS_FROM = ULT_FREEZE - 9;
const RAYS_LIFE = 40;
const DONE = 1e9;

const spikes = Float32Array.from({ length: 40 }, (_, i) => (i % 2 ? 0.6 + 0.08 * NOISE[i]! : 0.82 + 0.18 * NOISE[i + 40]!));

const low = (v: number): number => (v > 0 ? v * 0.42 : v);

/** Spiky dome over (x, y): it hardly reaches into the ground. `sy` flattens it. */
function spiky(g: G, x: number, y: number, r: number, sy: number, turn: number, reverse = false): void {
  const n = spikes.length;
  for (let j = 0; j < n; j++) {
    const i = reverse ? n - 1 - j : j;
    const a = (i / n) * TAU + turn;
    const d = r * spikes[i]!;
    if (j) g.lineTo(x + Math.cos(a) * d, y + low(Math.sin(a)) * d * sy);
    else g.moveTo(x + Math.cos(a) * d, y + low(Math.sin(a)) * d * sy);
  }
  g.closePath();
}

/** Broken ground around a crater. */
function cracks(g: G, x: number, y: number, r: number): void {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const d = r * (i % 2 ? 0.55 : 0.8 + 0.2 * NOISE[i]!);
    if (i) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.13);
    else g.moveTo(x + d, y);
  }
  g.closePath();
}

/** Plain n-pointed star without helpers, for shapes that grow every frame. */
function points(g: G, x: number, y: number, n: number, r: number, inner: number, turn: number, reverse = false): void {
  for (let j = 0; j < n * 2; j++) {
    const i = reverse ? n * 2 - 1 - j : j;
    const a = (i / n) * Math.PI - Math.PI / 2 + turn;
    const d = i % 2 ? inner : r;
    if (j) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

/** Flat spears of light around a point, long and short in turn. `down` = how far they may point below it. */
export function rays(g: G, x: number, y: number, n: number, r0: number, r1: number, half: number, turn: number, down = 1): void {
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn;
    if (Math.sin(a) > down) continue;
    const w = half * (i % 2 ? 0.7 : 1);
    const tip = r0 + (r1 - r0) * (i % 2 ? 0.72 : 1);
    const wide = r0 + (tip - r0) * 0.76;
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a - w) * wide, y + Math.sin(a - w) * wide);
    g.lineTo(x + Math.cos(a) * tip, y + Math.sin(a) * tip);
    g.lineTo(x + Math.cos(a + w) * wide, y + Math.sin(a + w) * wide);
    g.closePath();
  }
}

/** Shock wave lying on the floor. */
function floorRing(g: G, x: number, y: number, rx: number, ry: number, w: number, color: string): void {
  if (w < 0.6) return;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.strokeStyle = C.cream;
  g.lineWidth = w + 14;
  g.stroke();
  g.strokeStyle = C.ink;
  g.lineWidth = w + 7;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

/** A ribbon of light curling around the fighter. */
function curl(g: G, x: number, y: number, r: number, a1: number, span: number, w: number): void {
  const n = 12;
  g.beginPath();
  for (let j = 0; j <= n * 2; j++) {
    const i = j <= n ? j : n * 2 - j;
    const v = i / n;
    const a = a1 - span * (1 - v);
    const d = r * (0.72 + 0.28 * v) + (j <= n ? 1 : -1) * w * Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.03)) * (0.35 + 0.65 * v);
    if (j) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8);
    else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8);
  }
  g.closePath();
}

// ---------------------------------------------------------------- banner

const portrait = document.createElement('canvas');
const PORTRAIT_W = 720;
const PORTRAIT_H = 660;

/** One repeat of a banner's edge, from x to x + p; `o` points outwards. Every fighter has their own. */
function edge(g: G, kind: number, x: number, y: number, p: number, o: number): void {
  switch (kind) {
    case 0: // slipper grip
      g.lineTo(x + p * 0.16, y + o * 0.55);
      g.lineTo(x + p * 0.62, y + o * 0.55);
      g.lineTo(x + p * 0.78, y);
      break;
    case 1: // star points
      g.lineTo(x + p * 0.5, y + o);
      break;
    case 2: // claws
      g.quadraticCurveTo(x + p * 0.5, y + o * 0.3, x + p * 0.95, y + o * 1.15);
      g.quadraticCurveTo(x + p * 0.8, y + o * 0.4, x + p, y);
      break;
    case 3: // pond waves
      g.bezierCurveTo(x + p * 0.3, y, x + p * 0.35, y + o * 0.95, x + p * 0.66, y + o * 0.85);
      g.quadraticCurveTo(x + p * 0.5, y + o * 0.3, x + p, y);
      break;
    case 4: // rambutan hairs
      g.quadraticCurveTo(x + p * 0.1, y + o * 0.8, x + p * 0.42, y + o * 1.5);
      g.quadraticCurveTo(x + p * 0.42, y + o * 0.6, x + p * 0.62, y);
      break;
    case 5: // cooker vents
      g.quadraticCurveTo(x + p * 0.04, y + o * 0.7, x + p * 0.2, y + o * 0.7);
      g.lineTo(x + p * 0.42, y + o * 0.7);
      g.quadraticCurveTo(x + p * 0.58, y + o * 0.7, x + p * 0.62, y);
      break;
    case 6: // candy floss
      g.bezierCurveTo(x - p * 0.12, y + o * 1.15, x + p * 1.12, y + o * 1.15, x + p, y);
      break;
    default: // crust
      g.quadraticCurveTo(x + p * 0.5, y + o * 0.95, x + p, y);
  }
  g.lineTo(x + p, y);
}

export function strip(g: G, kind: number, half: number, y: number, thick: number, out: number, shift: number): void {
  const p = thick * (kind === 6 || kind === 7 ? 3.4 : kind === 4 ? 1.5 : 2.3);
  const from = -half - p + (((shift % p) + p) % p);
  g.beginPath();
  g.moveTo(from, y);
  for (let x = from; x < half + p; x += p) edge(g, kind, x, y, p, out * thick * 1.25);
  g.lineTo(half + p * 2, y - out * thick);
  g.lineTo(from, y - out * thick);
  g.closePath();
}

function banner(g: G, w: number, h: number, char: CharId, side: number, age: number): void {
  const th = THEMES[char];
  const still = calm.matches;
  const enter = clamp01((age + 1) / 8);
  const leave = clamp01((age - (ULT_FREEZE - 10)) / 8);
  if (leave >= 1) return;
  g.globalAlpha = 0.66 * Math.min(1, (age + 1) / 5) * (1 - leave);
  g.fillStyle = '#3A1F47';
  g.fillRect(0, 0, w, h);
  g.globalAlpha = still ? Math.min(enter, 1 - leave) : 1;

  const tilt = -0.105 * side;
  const band = Math.min(h * 0.43, w * 0.36);
  const u = band / 100;
  const half = w * 0.62 + band;
  const slide = still ? 0 : side * half * 2 * (leave * leave - (1 - outCubic(enter)));
  const creep = still ? 0 : side * (age - ULT_FREEZE / 2) * u * 0.16;
  const rush = still ? 0 : age * u * 9 * side;

  g.save();
  g.translate(w / 2 + slide, h / 2);
  g.rotate(tilt);
  g.lineJoin = g.lineCap = 'round';
  const top = -band / 2;

  // Ragged strips behind, then the band itself.
  for (const s of [-1, 1]) {
    strip(g, th.edge, half, s * (band / 2 + u * 6), u * 9, s, rush * 0.35 * s);
    g.strokeStyle = C.cream;
    g.lineWidth = u * 6;
    g.stroke();
    g.strokeStyle = C.ink;
    g.lineWidth = u * 2.6;
    g.stroke();
    g.fillStyle = th.accent;
    g.fill();
  }
  g.fillStyle = th.band;
  g.fillRect(-half, top, half * 2, band);

  const px = -side * Math.min(w * 0.27, half * 0.5) + creep * 2.2;
  g.save();
  g.beginPath();
  g.rect(-half, top, half * 2, band);
  g.clip();
  rays(g, px, 0, 16, u * 10, half * 3, 0.1, still ? 0 : age * 0.012 * side);
  g.fillStyle = th.lite;
  g.fill();
  // Speed lines: tapered, pale ones over dark ones.
  for (let layer = 0; layer < 2; layer++) {
    g.beginPath();
    for (let i = 0; i < 11; i++) {
      const v = NOISE[i + layer * 20]! + (still ? 0 : age * (0.045 + 0.03 * NOISE[i + 70]!));
      const long = half * (0.28 + 0.4 * NOISE[i + 33]!);
      const x = side * ((v - Math.floor(v)) * (half * 2 + long) - half);
      const y = top + band * ((i + 0.5 + (NOISE[i + 50]! - 0.5) * 0.8) / 11);
      const t = u * (layer ? 0.9 : 1.7) * (0.6 + NOISE[i + 90]!);
      g.moveTo(x, y - t);
      g.lineTo(x, y + t);
      g.lineTo(x - side * long, y);
      g.closePath();
    }
    g.fillStyle = layer ? C.cream : th.deep;
    g.fill();
  }
  g.restore();
  for (const s of [-1, 1]) {
    g.fillStyle = C.ink;
    g.fillRect(-half, s * (band / 2) - u * 1.5, half * 2, u * 3);
  }

  // Souvenirs of the fighter blowing past behind the letters.
  for (let i = 0; i < 7; i++) {
    const v = NOISE[i + 100]! + i / 7 + (still ? 0 : age * 0.017);
    const x = side * ((v - Math.floor(v)) * half * 2 - half);
    put(g, th.bits[i % th.bits.length]!(), x, (NOISE[i + 57]! - 0.5) * band * 0.86, i * 1.3 + (still ? 0 : age * 0.09 * side), u * (0.42 + 0.22 * NOISE[i + 14]!));
  }

  // The fighter bursts out over the upper edge, cut off by the lower one.
  const tall = band * 1.42;
  const cut = PORTRAIT_H * 0.93;
  const k = tall / cut;
  const pop = still ? 1 : 0.86 + 0.14 * outBack(clamp01((age - 2) / 9));
  g.save();
  g.translate(px, band / 2 - u * 0.5);
  g.scale(side * k * pop, k * pop);
  g.drawImage(portrait, 0, 0, PORTRAIT_W, cut, -PORTRAIT_W / 2, -cut, PORTRAIT_W, cut);
  g.restore();
  g.fillStyle = C.ink;
  g.fillRect(-half, band / 2 - u * 1.5, half * 2, u * 3);

  const title = titleArt(char);
  const fit = Math.min((w * 0.55) / title.w, (band * 1.3) / title.h);
  const slam = still ? 1 : 1 + 0.7 * (1 - clamp01((age - 3) / 6)) ** 2;
  put(g, title, side * w * 0.205 - creep, 0, 0, fit * slam);
  g.restore();
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- the layer

export function createSkillFx(): FxLayer {
  loadFont();
  const bits: Bit[] = Array.from({ length: BITS }, () => ({ art: twinkles[0]!, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 1, age: 0, life: 0 }));
  const blasts: Blast[] = Array.from({ length: BLASTS }, () => ({ kind: 'mine' as ShotKind, x: 0, y: 0, r: 0, age: DONE, life: 0, n: 0 }));
  const cheers: Cheer[] = Array.from({ length: CHEERS }, () => ({ char: 'li' as CharId, who: 0, x: 0, y: 0, age: DONE }));
  const ult = { char: 'li' as CharId, x: 0, y: 0, side: 1, age: DONE, thrown: false, ours: false };
  let nextBit = 0;
  let nextBlast = 0;
  let nextCheer = 0;
  let shown = 0; // fireworks so far, so that neighbours differ
  let live = 0; // ticks until every bit is gone

  const toss = (art: Art, x: number, y: number, a: number, v: number, k: number, life: number, g: number, drag = 0.965) => {
    const b = bits[nextBit]!;
    nextBit = (nextBit + 1) % BITS;
    b.art = art;
    b.x = x;
    b.y = y;
    b.vx = Math.cos(a) * v;
    b.vy = Math.sin(a) * v;
    b.g = g;
    b.drag = drag;
    b.rot = rnd(0, TAU);
    b.vr = rnd(-0.24, 0.24);
    b.k = k;
    b.age = 0;
    b.life = life;
    live = Math.max(live, life);
  };
  /** n bits thrown between the angles a0 and a1, starting r0 away from the middle. */
  const spray = (art: readonly Art[], n: number, x: number, y: number, a0: number, a1: number, v0: number, v1: number, k: number, life: number, g: number, r0 = 0) => {
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + Math.random()) / n) * (a1 - a0);
      toss(pick(art), x + Math.cos(a) * r0, y + Math.sin(a) * r0, a, rnd(v0, v1), k * rnd(0.78, 1.15), life * rnd(0.75, 1.1), g);
    }
  };

  const explode = (e: { x: number; y: number; r: number; kind: ShotKind }) => {
    const b = blasts[nextBlast]!;
    nextBlast = (nextBlast + 1) % BLASTS;
    b.kind = e.kind;
    b.x = e.x;
    b.y = e.y;
    b.r = e.r;
    b.age = 0;
    b.n = 0;
    b.life = 46;
    const { x, y } = e;
    switch (e.kind) {
      case 'firework':
        b.n = shown++;
        spray(twinkles, 9, x, y, 0, TAU, 3, 7, 0.85, 46, 0.1, e.r * 0.72);
        break;
      case 'meteor':
        b.life = 76;
        spray([hair], 15, x, y - 10, -Math.PI - 0.1, 0.1, 9, 21, 1.15, 58, 0.5, 70);
        spray(flesh, 9, x, y - 10, -Math.PI + 0.2, -0.2, 7, 17, 1.3, 60, 0.5, 60);
        spray([peel], 6, x, y - 10, -Math.PI + 0.3, -0.3, 8, 15, 1.3, 58, 0.5, 80);
        spray(dust, 10, x, y + 24, -Math.PI, 0, 5, 12, 1.5, 40, 0.02, 90);
        break;
      case 'bigbread':
        b.life = 66;
        spray(shards, 14, x, y, -Math.PI + 0.1, -0.1, 9, 20, 1.35, 62, 0.52, 100);
        spray([coriander], 8, x, y - 10, -Math.PI + 0.3, -0.3, 7, 15, 1.1, 66, 0.3, 80);
        spray([carrot], 9, x, y - 10, -Math.PI + 0.25, -0.25, 8, 18, 1.15, 60, 0.48, 80);
        spray([cucumber], 6, x, y - 10, -Math.PI + 0.4, -0.4, 8, 16, 1.1, 60, 0.45, 70);
        break;
      default:
        b.life = 30;
        spray([stars[0]!, stars[2]!, ribbon[0]!, ribbon[1]!], 12, x, y, 0, TAU, 5, 12, 1, 38, 0.3, 30);
    }
  };

  const drawBlast = (g: G, b: Blast) => {
    const a = b.age;
    const { x, y, r } = b;
    g.lineJoin = g.lineCap = 'round';
    if (b.kind === 'firework') {
      streaks(g, b);
      const open = a < 9 ? outBack((a + 1) / 10) : 1 - clamp01((a - 17) / 8) ** 2;
      if (open > 0.02) put(g, BLOOMS[b.n % 4]!(), x, y, 0.3 * (1 - outCubic(clamp01(a / 12))) * (b.n % 2 ? 1 : -1), open * (r / 130));
      return;
    }
    if (b.kind === 'mine') {
      const k = outCubic(clamp01((a + 1.5) / 9));
      const hole = clamp01((a - 5) / 10) ** 1.4;
      if (hole >= 1) return;
      g.beginPath();
      points(g, x, y, 5, r * 1.12 * k, r * 0.6 * k, a * 0.02);
      if (hole > 0) points(g, x, y, 5, r * 1.12 * k * hole, r * 0.6 * k * hole, a * 0.02, true);
      stamp(g, C.red, 4.5, 6);
      if (hole > 0.3) return;
      g.beginPath();
      points(g, x, y, 5, r * 0.78 * k, r * 0.42 * k, a * 0.02);
      points(g, x, y, 5, r * 1.2 * k * hole + 0.1, r * 0.64 * k * hole + 0.1, a * 0.02, true);
      g.fillStyle = C.mung;
      g.fill();
      if (hole > 0) return;
      g.beginPath();
      points(g, x, y, 5, r * 0.44 * k, r * 0.24 * k, a * 0.02);
      g.fillStyle = '#FFFBE6';
      g.fill();
      return;
    }
    // The two heavy landings share the flash; the bread's is wider and floury.
    const bread = b.kind === 'bigbread';
    const floor = y + 30;
    const sy = bread ? 0.62 : 0.86;
    const k = outCubic(clamp01((a + 1.2) / 8));
    const hole = clamp01((a - 6) / 11) ** 1.3;
    const still = calm.matches;
    if (a < 20 && !still) {
      const v = a / 20;
      rays(g, x, floor - 20, 18, r * (0.4 + 1.15 * v), r * (0.95 + 1.05 * outCubic(v)), 0.075 * (1 - v), 0.18, 0.1);
      stamp(g, bread ? '#FFEDBE' : C.mung, 3.5, 4);
    }
    if (hole < 1) {
      g.beginPath();
      spiky(g, x, y, r * 1.08 * k, sy, 0.1);
      if (hole > 0) spiky(g, x, y, r * 1.06 * k * hole, sy, 0.1, true);
      stamp(g, bread ? C.orange : C.red, 5.5, 8);
      if (hole < 0.36) {
        g.beginPath();
        spiky(g, x, y, r * 0.8 * k, sy, 0.25);
        if (hole > 0) spiky(g, x, y, r * 1.12 * k * hole, sy, 0.25, true);
        g.fillStyle = bread ? '#FFD98F' : C.orange;
        g.fill();
      }
      if (hole === 0) {
        g.beginPath();
        spiky(g, x, y, r * 0.56 * k, sy, 0);
        g.fillStyle = bread ? '#FFFBE6' : '#FFE88F';
        g.fill();
      }
    }
    const wide = outCubic(clamp01(a / 24));
    if (bread) {
      // Flour rolling out along the floor.
      const fade = 1 - clamp01((a - 16) / 32);
      if (fade > 0) {
        for (let i = 0; i < 18; i++) {
          const q = (i / 18) * TAU + 0.17;
          const size = (1 + 0.55 * NOISE[i + 5]!) * (0.7 + 0.8 * wide) * Math.sqrt(fade);
          put(g, steamPuff[i & 1]!(), x + Math.cos(q) * r * 1.12 * wide, floor - 10 + Math.sin(q) * 26 * wide - NOISE[i + 25]! * 30 * wide, 0, size + 0.01);
        }
      }
    } else floorRing(g, x, floor, r * 1.25 * wide, 42 * wide, 22 * (1 - clamp01(a / 24)), C.pink);
    const kind = bread ? 'bigbread' : 'meteor';
    const say = a < 9 ? outBack((a + 1) / 10) : 1 - clamp01((a - 34) / 12) ** 2;
    if (say > 0.02) put(g, shoutArt(kind), x, y - r * 0.82 - Math.min(26, a * 0.7), -0.07 + (still ? 0 : Math.sin(a * 0.9) * 0.05 * (1 - clamp01(a / 24))), say * 1.25);
  };

  const step = (list: readonly { age: number }[], dt: number) => {
    for (const e of list) if (e.age < DONE) e.age += dt;
  };

  return {
    add(ev, s) {
      for (const e of ev) {
        if (e.t === 'burst' && EXPLODES.has(e.kind)) explode(e);
        else if (e.t === 'skill') {
          if (!isOurs(e.who)) {
            spray(THEMES[e.char].bits, 5, e.x, e.y - 46, 0, TAU, 5, 9, 0.7, 28, 0.1, 58);
            continue; // the name of the move only matters to whoever pressed the button
          }
          const c = cheers[nextCheer]!;
          nextCheer = (nextCheer + 1) % CHEERS;
          c.char = e.char;
          c.who = e.who;
          c.x = e.x;
          c.y = e.y;
          c.age = 0;
          spray(THEMES[e.char].bits, 10, e.x, e.y - 46, 0, TAU, 5, 9, 0.78, 34, 0.1, 58);
        } else if (e.t === 'ult') {
          ult.char = e.char;
          ult.x = e.x;
          ult.y = e.y;
          ult.side = s.fighters[e.who]?.face === -1 ? -1 : 1;
          ult.age = 0;
          ult.thrown = false;
          ult.ours = isOurs(e.who);
          portrait.width = PORTRAIT_W;
          portrait.height = PORTRAIT_H;
          drawPortrait(portrait, e.char, 'atk', 0.5);
        }
      }
    },
    update(dt, s) {
      step(blasts, dt);
      step(cheers, dt);
      if (ult.age < DONE) {
        ult.age += dt;
        // The banner follows the freeze itself, whatever the frame rate.
        const at = ULT_FREEZE - s.ultT;
        if (s.ultT > 0) ult.age = Math.min(at + 1, Math.max(at - 1, ult.age));
        else if (ult.age < ULT_FREEZE - 1) ult.age = ULT_FREEZE - 1;
        if (!ult.thrown && ult.age >= RAYS_FROM + 2) {
          ult.thrown = true;
          spray(THEMES[ult.char].bits, 18, ult.x, ult.y - 46, 0, TAU, 9, 17, 1.15, 48, 0.14, 66);
        }
        if (ult.age > RAYS_FROM + RAYS_LIFE) ult.age = DONE;
      }
      if (live <= 0) return;
      live -= dt;
      const slow = dt === 1 ? 1 : dt;
      for (const b of bits) {
        if (b.age >= b.life) continue;
        b.age += dt;
        const drag = slow === 1 ? b.drag : b.drag ** dt;
        b.vx *= drag;
        b.vy = b.vy * drag + b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
      }
    },
    under(g, s) {
      for (const b of blasts) {
        // Scorched hollow (or a dusting of flour) that closes after the blast.
        if (b.age >= b.life || (b.kind !== 'meteor' && b.kind !== 'bigbread')) continue;
        const k = outCubic(clamp01(b.age / 8)) * (1 - clamp01((b.age - b.life + 16) / 16));
        if (b.kind === 'bigbread') {
          g.fillStyle = '#FFF4DA';
          g.beginPath();
          g.ellipse(b.x, b.y + 32, b.r * 0.7 * k, 15 * k, 0, 0, TAU);
          g.fill();
        } else if (k > 0.02) {
          g.beginPath();
          cracks(g, b.x, b.y + 32, b.r * 0.86 * k);
          g.fillStyle = '#A8567C';
          g.fill();
          g.fillStyle = C.ink;
          g.beginPath();
          g.ellipse(b.x, b.y + 32, b.r * 0.4 * k, 9 * k, 0, 0, TAU);
          g.fill();
        }
      }
      for (const c of cheers) {
        if (c.age >= 26) continue;
        const f = s.fighters[c.who];
        const x = f ? f.x : c.x;
        const y = (f ? f.y : c.y) - 46;
        const v = c.age / 26;
        const t = THEMES[c.char];
        const r = 50 + 62 * outCubic(v);
        const thin = 17 * (1 - v * v);
        for (let i = 0; i < 4; i++) {
          curl(g, x, y, r * (i % 2 ? 0.8 : 1), (i / 4) * TAU + c.age * 0.23, 1.25 * (1 - v * 0.5), thin * (i % 2 ? 0.7 : 1));
          stamp(g, i % 2 ? t.accent : t.band, 3.6 * (1 - v * v) + 0.3, 5 * (1 - v) + 0.5);
        }
      }
      const a = ult.age - RAYS_FROM;
      if (a >= 0 && a < RAYS_LIFE) {
        const v = a / RAYS_LIFE;
        const t = THEMES[ult.char];
        const y = ult.y - 46;
        const turn = calm.matches ? 0 : a * 0.022;
        // Everybody else has to be seen through it: half as wide as it could be, and less for others.
        const out = 120 + (ult.ours ? 170 : 110) * outCubic(clamp01((a + 1) / 16));
        const hole = 290 * clamp01((a - 12) / (RAYS_LIFE - 12)) ** 1.4;
        const wide = 0.15 * (1 - v ** 3);
        rays(g, ult.x, y, 16, 20 + hole, out + hole * 0.35, wide, turn);
        stamp(g, t.accent, 4 * (1 - v) + 0.8, 6 * (1 - v) + 1);
        rays(g, ult.x, y, 16, 20 + hole, (out + hole * 0.35) * 0.74, wide * 0.8, turn + TAU / 32);
        stamp(g, t.band, 4 * (1 - v) + 0.8, 6 * (1 - v) + 1);
        floorRing(g, ult.x, y, 60 + 240 * outCubic(v), 60 + 240 * outCubic(v), 20 * (1 - v) ** 2, t.lite);
      }
    },
    over(g) {
      for (const b of blasts) if (b.age < b.life) drawBlast(g, b);
      if (live > 0) {
        for (const b of bits) {
          if (b.age >= b.life) continue;
          const v = b.age / b.life;
          const k = b.k * Math.min(1, 0.4 + b.age * 0.2) * (v > 0.62 ? 1 - ((v - 0.62) / 0.38) ** 2 : 1);
          if (k > 0.03) put(g, b.art(), b.x, b.y, b.rot, k);
        }
      }
      for (const c of cheers) {
        if (c.age >= CHEER_LIFE) continue;
        const k = c.age < 10 ? outBack((c.age + 1) / 11) : 1 - clamp01((c.age - CHEER_LIFE + 10) / 10) ** 2;
        if (k > 0.02) put(g, skillArt(c.char), c.x, c.y - 150 - 34 * outCubic(clamp01(c.age / 40)), -0.045, k);
      }
    },
    screen(g, w, h, s) {
      // Two at once get a banner of their own, see duo-fx.ts.
      if (ult.age <= ULT_FREEZE && s.duo < 0) banner(g, w, h, ult.char, ult.side, ult.age);
    },
    clear() {
      for (const b of bits) b.age = b.life = 0;
      for (const b of blasts) b.age = DONE;
      for (const c of cheers) c.age = DONE;
      ult.age = DONE;
      live = 0;
    },
  };
}
