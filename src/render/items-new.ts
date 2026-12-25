// Items 5-30. Same recipe as props.ts: each drawing is baked once and only stamped afterwards.

import { CHAR_IDS } from '../game/data.ts';
import {
  BALLOON, BAND, BOMB, CHARM, CRACKER, ENERGY, GUN, ICECREAM, KNIFE, LEMON, LIXI, MAGNET, MARBLES, MASK, MIRROR, MIX, MORPH, OIL, PAN,
  ROD, ROOSTER, SPEAKER, SWITCH, TAPE, TICKET, VINYL, type Item,
} from '../game/types.ts';
import { CHARS } from './chars/index.ts';
import { C, type Pen, type Rig } from './contracts.ts';
import { dots, line, oval, put, sprite, type Paint, type Sprite } from './props.ts';
import { bait, bamboo, pan, pistol } from './weapons.ts';

type G = CanvasRenderingContext2D;
type Pt = readonly [number, number];

const TAU = Math.PI * 2;
const NIGHT = '#6B4FA3';
const PLUM = '#5B3A73'; // dark fill that still shows the ink outline

// ---------------------------------------------------------------- helpers

function fill(g: G, color: string, path: (g: G) => void): void {
  g.fillStyle = color;
  g.beginPath();
  path(g);
  g.fill();
}

function clip(g: G, path: (g: G) => void): void {
  g.beginPath();
  path(g);
  g.clip();
}

const eyes = (g: G, x: number, y: number, gap: number, r: number): void => {
  dots(g, C.ink, [[x - gap, y, r], [x + gap, y, r]]);
  dots(g, '#fff', [[x - gap + r * 0.3, y - r * 0.35, r * 0.4], [x + gap + r * 0.3, y - r * 0.35, r * 0.4]]);
};

/** White eyes glancing sideways: up to something. */
const shifty = (g: G, x: number, y: number, gap: number, r: number, look = 0.45): void => {
  dots(g, C.ink, [[x - gap, y, r + 1.4], [x + gap, y, r + 1.4]]);
  dots(g, '#fff', [[x - gap, y, r], [x + gap, y, r]]);
  dots(g, C.ink, [[x - gap + r * look, y + r * 0.1, r * 0.55], [x + gap + r * look, y + r * 0.1, r * 0.55]]);
};

const blush = (g: G, x: number, y: number, gap: number, color = '#FF9DB5', r = 3): void =>
  fill(g, color, (h) => {
    h.ellipse(x - gap, y, r, r * 0.65, 0, 0, TAU);
    h.ellipse(x + gap, y, r, r * 0.65, 0, 0, TAU);
  });

const smile = (g: G, x: number, y: number, r: number, width = 2.2): void =>
  line(g, C.ink, width, (h) => h.arc(x, y, r, 0.25, Math.PI - 0.25));

const spiral = (g: G, x: number, y: number, r: number, turns: number, width: number, side = 1): void =>
  line(g, C.ink, width, (h) => {
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      h.lineTo(x + Math.cos(u * turns * TAU) * r * u * side, y + Math.sin(u * turns * TAU) * r * u);
    }
  });

const petals = (x: number, y: number, r: number, n = 5): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU - 1.57) * r, y + Math.sin((i / n) * TAU - 1.57) * r, r * 0.78]);

/** Four-pointed gleam. */
export const gleam = (x: number, y: number, r: number, waist = 0.2) => (g: G): void => {
  g.moveTo(x, y - r);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * TAU - Math.PI / 2;
    const m = a - TAU / 8;
    g.quadraticCurveTo(x + Math.cos(m) * r * waist, y + Math.sin(m) * r * waist, x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
};

const loop = (x: number, y: number, rx: number, ry: number, rot: number): Pt[] => Array.from({ length: 29 }, (_, i) => {
  const c = Math.cos((i / 28) * TAU) * rx;
  const s = Math.sin((i / 28) * TAU) * ry;
  return [x + c * Math.cos(rot) - s * Math.sin(rot), y + c * Math.sin(rot) + s * Math.cos(rot)];
});

const icon = (paint: Paint) => sprite(-44, -76, 44, 16, paint);

// ---------------------------------------------------------------- traps

const mix = icon((p) => p.at(0, -26, -0.2, () => {
  for (const s of [-1, 1]) {
    p.shape(s < 0 ? C.pandan : C.pink, (g) => {
      g.moveTo(s * 15, 0);
      g.lineTo(s * 30, -14);
      g.quadraticCurveTo(s * 29, -8, s * 34, -5);
      g.quadraticCurveTo(s * 30, 0, s * 34, 5);
      g.quadraticCurveTo(s * 29, 8, s * 30, 14);
      g.closePath();
    });
    p.detail((g) => line(g, s < 0 ? C.leaf : '#D63E6B', 2.2, (h) => {
      for (const y of [-6, 6]) {
        h.moveTo(s * 22, y * 0.45);
        h.lineTo(s * 28.5, y);
      }
    }));
  }
  const ball = oval(0, 0, 22.5);
  p.shape(C.lilac, ball, 0);
  p.detail((g) => {
    clip(g, ball);
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i / 6) * TAU);
      fill(g, i % 2 ? C.mung : C.cream, (h) => {
        h.moveTo(0, 0);
        h.bezierCurveTo(9, -8, 20, -5, 19, 15);
        h.lineTo(9, 23);
        h.bezierCurveTo(14, 8, 9, 0, 0, 0);
      });
      g.restore();
    }
  });
  p.shape('transparent', ball);
  p.detail((g) => {
    g.rotate(0.2);
    dots(g, C.ink, [[-8.6, -4, 9], [8.6, -4, 8]]);
    dots(g, '#fff', [[-8.6, -4, 7], [8.6, -4, 6]]);
    spiral(g, -8.6, -4, 6.2, 2.1, 1.9);
    spiral(g, 8.6, -4, 5.2, 1.9, 1.9, -1);
    line(g, C.ink, 2.6, (h) => {
      h.moveTo(-9, 10);
      h.quadraticCurveTo(-6, 6, -3, 9.5);
      h.quadraticCurveTo(0, 13, 3, 9.5);
      h.quadraticCurveTo(6, 6, 9, 10);
    });
    fill(g, C.red, (h) => {
      h.moveTo(1, 11.5);
      h.quadraticCurveTo(1, 18, 4.4, 17.6);
      h.quadraticCurveTo(7.6, 17, 6, 8.5);
    });
  });
}));

/** Papier-mache clown: two hair buns, one honest half and one naughty half. */
const mask = icon((p) => {
  for (const s of [-1, 1]) {
    p.tube(C.red, 6.5, [[s * 21, -26], [s * 33, -24], [s * 30, -9]], 3);
    p.shape(PLUM, oval(s * 14, -51, 8.5, 7.5, s * 0.4));
    p.shape(C.mung, (g) => g.roundRect(s * 13 - 6, -47.5, 12, 5, 2.4), 2.6);
  }
  const face = (g: G) => {
    g.moveTo(0, -48);
    g.bezierCurveTo(17, -48, 25, -38, 25, -25);
    g.bezierCurveTo(25, -9, 13, -1, 0, -1);
    g.bezierCurveTo(-13, -1, -25, -9, -25, -25);
    g.bezierCurveTo(-25, -38, -17, -48, 0, -48);
    g.closePath();
  };
  const seam = (h: G) => {
    h.moveTo(1, -50);
    h.bezierCurveTo(9, -36, -8, -22, 1, 1);
  };
  p.shape('#FFE6C9', face, 0);
  p.detail((g) => {
    clip(g, face);
    fill(g, '#B98BEA', (h) => {
      seam(h);
      h.lineTo(30, 1);
      h.lineTo(30, -50);
    });
    line(g, C.ink, 2.6, seam);
    // Kind half.
    dots(g, '#FF7D7D', [[-15.5, -18.5, 5]]);
    line(g, C.ink, 3, (h) => h.arc(-12, -25.5, 5, Math.PI + 0.15, -0.15));
    line(g, C.ink, 2.6, (h) => h.arc(-12, -33, 5.5, Math.PI + 0.5, -0.7));
    fill(g, C.red, (h) => {
      h.moveTo(-15, -13);
      h.quadraticCurveTo(-7, -10, -1.6, -12);
      h.lineTo(-0.6, -5);
      h.quadraticCurveTo(-11, -4, -15, -13);
    });
    fill(g, '#fff', (h) => {
      h.moveTo(-12.4, -11.6);
      h.quadraticCurveTo(-6, -9.8, -1.6, -11);
      h.lineTo(-1.4, -8.4);
      h.quadraticCurveTo(-8, -7.6, -12.4, -11.6);
    });
    // Cheeky half.
    dots(g, C.ink, [[11.5, -26, 6.6]]);
    dots(g, '#fff', [[11.5, -26, 5]]);
    dots(g, C.ink, [[9, -25, 2.8]]);
    fill(g, '#9A67D6', (h) => h.fill(new Path2D('M3-33L20-33L20-27.6L3-29.6Z')));
    line(g, C.ink, 2.6, (h) => {
      h.moveTo(5.4, -30);
      h.lineTo(18.4, -28);
      h.moveTo(5, -35);
      h.quadraticCurveTo(12, -41, 18, -36);
      h.moveTo(0.4, -10);
      h.quadraticCurveTo(9, -8, 15, -15);
      h.moveTo(13, -17);
      h.lineTo(17, -13.4);
    });
    fill(g, C.pink, (h) => h.roundRect(4, -9.6, 7.4, 8, 3.6));
    line(g, C.ink, 2, (h) => {
      h.moveTo(4, -9.2);
      h.lineTo(4, -5);
      h.quadraticCurveTo(4.4, -1.8, 7.7, -1.8);
      h.quadraticCurveTo(11, -1.8, 11.4, -5);
      h.lineTo(11.4, -10.4);
    });
    dots(g, C.red, [[-1.4, -40, 2.4]]);
    dots(g, C.mung, petals(8.6, -42.4, 1.6));
  });
  p.shape('transparent', face);
});

/** Sticky rice cake with an alarm clock. `blank` leaves the dial empty for the countdown. */
export function ricecake(p: Pen, blank: boolean, hot: boolean): void {
  const leaf = hot ? '#FF7A4D' : '#5DB058';
  const body = (g: G) => g.roundRect(-26, -39, 52, 39, 7);
  const [dy, r] = blank ? [-27, 21] : [-29, 17.5];
  for (const s of [-1, 1]) p.shape(C.red, oval(s * r * 0.68, dy - r * 0.92, 7, 6, s * 0.6), 3.4);
  p.tube(PLUM, 4.6, [[0, dy - r], [0, dy - r - 5]], 2.6);
  p.shape(leaf, body, 0);
  p.detail((g) => {
    clip(g, body);
    fill(g, hot ? '#FF9A5E' : '#7CC76C', (h) => h.fill(new Path2D('M-26-39L-8-39L-20 0L-26 0Z M10-39L26-39L26-28L16 0L2 0Z')));
    line(g, hot ? '#D94A3A' : '#3F8A4A', 1.8, (h) => {
      for (const x of [-22, -4, 18]) {
        h.moveTo(x + 5, -39);
        h.lineTo(x - 5, 0);
      }
    });
    fill(g, hot ? '#D94A3A' : '#478F4C', (h) => h.rect(-26, -4, 52, 5));
  });
  p.shape('transparent', body);
  // Bamboo strings.
  p.detail((g) => {
    const ties = (h: G) => {
      for (const s of [-1, 1]) {
        h.moveTo(s * 13, -38);
        h.lineTo(s * 13, -1.4);
        h.moveTo(-25, -20 + s * 11);
        h.lineTo(25, -20 + s * 11);
      }
    };
    g.lineCap = 'butt';
    line(g, C.ink, 5.6, ties);
    line(g, '#FFEFC4', 2.6, ties);
  });
  p.shape(hot ? C.red : C.mung, oval(0, dy, r));
  p.shape(hot ? '#FFE1D6' : C.cream, oval(0, dy, r - 4.4), 2.4);
  if (blank) return;
  p.detail((g) => {
    dots(g, C.lilac, Array.from({ length: 12 }, (_, i) =>
      [Math.cos((i / 12) * TAU) * 10.4, dy + Math.sin((i / 12) * TAU) * 10.4, i % 3 ? 0.8 : 1.4] as const));
    shifty(g, 0, dy - 3, 4.8, 2.9);
    // The two hands make a sly moustache.
    line(g, C.ink, 2.8, (h) => {
      h.moveTo(-6, dy + 2.6);
      h.lineTo(0, dy + 5.4);
      h.lineTo(9, dy + 1.2);
    });
    dots(g, C.red, [[0, dy + 5.2, 2]]);
  });
}

const bomb = icon((p) => ricecake(p, false, false));

/** Grip at (0, 0), blade up. */
function cakeKnife(p: Pen): void {
  p.shape('#E4F4FA', (g) => {
    g.moveTo(-9, -24);
    g.lineTo(-9, -66);
    g.bezierCurveTo(4, -65, 11, -50, 10, -24);
    g.closePath();
  });
  p.detail((g) => {
    fill(g, '#BFE0EE', (h) => {
      h.moveTo(4, -26);
      h.lineTo(4, -52);
      h.quadraticCurveTo(8, -44, 7.8, -26);
    });
    line(g, '#fff', 2.6, (h) => {
      h.moveTo(-5.4, -58);
      h.lineTo(-5.4, -34);
    });
  });
  // A bit of layer cake stuck to the edge.
  p.shape('#FFF3DC', (g) => {
    g.moveTo(5, -47);
    g.bezierCurveTo(13, -52, 18, -44, 13, -41);
    g.bezierCurveTo(19, -38, 15, -31, 9, -34);
    g.bezierCurveTo(3, -34, 1, -43, 5, -47);
    g.closePath();
  }, 2.8);
  p.detail((g) => {
    dots(g, C.pink, [[8, -42, 1.4], [11, -37, 1.3]]);
    dots(g, C.pandan, [[12, -45, 1.4], [6, -38, 1.2]]);
  });
  p.shape(C.mung, (g) => g.roundRect(-12, -29, 24, 8, 3.4));
  p.shape(C.pink, (g) => {
    g.moveTo(-9, -22);
    g.lineTo(9, -22);
    g.quadraticCurveTo(12, -10, 10, -2);
    g.quadraticCurveTo(8, 6, 0, 6);
    g.quadraticCurveTo(-8, 6, -10, -2);
    g.quadraticCurveTo(-12, -10, -9, -22);
    g.closePath();
  });
  p.detail((g) => {
    eyes(g, 0, -12.5, 4.4, 2.5);
    blush(g, 0, -8.2, 6.6, '#FFC9DA', 2.2);
    fill(g, C.ink, (h) => {
      h.moveTo(-3.4, -9);
      h.lineTo(3.4, -9);
      h.quadraticCurveTo(2.6, -3.6, 0, -3.6);
      h.quadraticCurveTo(-2.6, -3.6, -3.4, -9);
    });
    dots(g, '#FFC9DA', [[0, 1.4, 1.8]]);
  });
}

const knife = icon((p) => p.at(-17, -6, 0.62, () => cakeKnife(p), 0.95));

const ticket = icon((p) => {
  p.at(3, -30, 0.2, () => p.shape(C.pink, (g) => g.roundRect(-28, -17, 56, 34, 5)));
  p.at(0, -25, -0.13, () => {
    const card = (g: G) => {
      g.moveTo(-26, -20);
      g.lineTo(-6, -20);
      g.arc(0, -20, 5.5, Math.PI, 0, true);
      g.lineTo(26, -20);
      g.quadraticCurveTo(32, -20, 32, -14);
      g.lineTo(32, 14);
      g.quadraticCurveTo(32, 20, 26, 20);
      g.lineTo(6, 20);
      g.arc(0, 20, 5.5, 0, Math.PI, true);
      g.lineTo(-26, 20);
      g.quadraticCurveTo(-32, 20, -32, 14);
      g.lineTo(-32, -14);
      g.quadraticCurveTo(-32, -20, -26, -20);
      g.closePath();
    };
    p.shape(C.cream, card, 0);
    p.detail((g) => {
      clip(g, card);
      fill(g, C.sky, (h) => h.rect(-34, -15, 34, 30));
      fill(g, NIGHT, (h) => h.rect(0, -15, 34, 30));
      fill(g, C.pandan, oval(-22, 19, 16, 8));
      fill(g, C.leaf, oval(-4, 20, 12, 8));
      fill(g, '#4F3A82', oval(14, 21, 22, 9));
      fill(g, C.orange, (h) => {
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          h.moveTo(-15.5 + Math.cos(a - 0.26) * 9, -1 + Math.sin(a - 0.26) * 9);
          h.lineTo(-15.5 + Math.cos(a) * 14, -1 + Math.sin(a) * 14);
          h.lineTo(-15.5 + Math.cos(a + 0.26) * 9, -1 + Math.sin(a + 0.26) * 9);
        }
      });
      dots(g, C.mung, [[-15.5, -1, 9]]);
      dots(g, C.ink, [[-18.6, -2, 1.7], [-12.4, -2, 1.7]]);
      smile(g, -15.5, -0.6, 3.2, 2);
      dots(g, '#FFF3B8', [[17, -1, 10]]);
      dots(g, NIGHT, [[22, -5, 8]]);
      line(g, C.ink, 1.9, (h) => {
        h.arc(11.4, 0.4, 2.2, 0.2, Math.PI - 0.2);
        h.moveTo(16, 6);
        h.arc(14.6, 5.4, 1.4, 0.3, Math.PI);
      });
      dots(g, C.cream, [[24, -7, 1.6], [27, 3, 1.2], [6, -10, 1.2]]);
      g.setLineDash([3, 3.6]);
      line(g, C.ink, 2, (h) => {
        h.moveTo(0, -13);
        h.lineTo(0, 14);
      });
    });
    p.shape('transparent', card);
  });
});

const lixi = icon((p) => p.at(0, -28, 0.1, () => {
  const paper = (g: G) => g.roundRect(-21, -28, 42, 56, 5);
  p.shape(C.red, paper, 0);
  p.detail((g) => {
    clip(g, paper);
    line(g, '#D42F50', 4, (h) => {
      h.moveTo(-19, 30);
      h.lineTo(-19, -24);
    });
    fill(g, '#C92C4C', (h) => {
      h.moveTo(-22, -13);
      h.quadraticCurveTo(-8, 1, 0, 1);
      h.quadraticCurveTo(8, 1, 22, -13);
      h.lineTo(22, -30);
      h.lineTo(-22, -30);
    });
    line(g, C.mung, 2.6, (h) => {
      h.moveTo(-22, -13);
      h.quadraticCurveTo(-8, 1, 0, 1);
      h.quadraticCurveTo(8, 1, 22, -13);
    });
    // Apricot blossom, the flower of Tết in the south.
    for (const [x, y, r] of [[-12.5, 19, 3.4], [13.4, 21.5, 2.6], [-13.4, -20.5, 2.4], [13, -20, 3]] as const) {
      dots(g, C.mung, petals(x, y, r));
      dots(g, C.orange, [[x, y, r * 0.55]]);
    }
  });
  p.shape('transparent', paper);
  p.at(0, 1, -0.22, () => {
    p.shape(C.cream, (g) => g.roundRect(-13, -13, 26, 26, 7), 3.6);
    p.detail((g) => {
      dots(g, C.red, [[-6.6, -7, 2.4], [6.6, -7, 2.4]]);
      eyes(g, 0, 0, 5.4, 2.6);
      smile(g, 0, 2.8, 3.2);
      blush(g, 0, 5.4, 9, '#FFB0B8', 2.2);
    });
  });
}));

/** Loops of every colour, knotted together like a pompom. */
const band = icon((p) => {
  p.shape(C.cream, oval(0, -28, 22), 0);
  const loops = [C.red, C.blue, C.pandan, C.orange, C.lilac];
  loops.forEach((color, i) => p.tube(color, 6.6, loop(0, -28, 27, 10.5, -Math.PI / 2 + i * (Math.PI / 5)), 3.2));
  p.shape(C.mung, oval(0, -28, 13.6), 3.6);
  p.detail((g) => {
    line(g, '#FFF3B8', 2.4, (h) => h.arc(0, -28, 10.4, 3.5, 4.5));
    eyes(g, 0, -29.4, 5.4, 2.7);
    smile(g, 0, -27, 3);
    blush(g, 0, -25, 8.8, '#FF9E6B', 2.2);
  });
});

const lemon = icon((p) => {
  const jar = (g: G) => g.roundRect(-23, -41, 46, 41, 11);
  p.shape('#DDF3E4', jar, 0);
  p.detail((g) => {
    clip(g, jar);
    fill(g, '#FFE79A', (h) => h.rect(-25, -33, 50, 35));
    for (const [x, y, r, c] of [[-17, -28, 9, '#F0BE45'], [16, -29, 9.5, '#E3A93A'], [-19, -6, 9, '#E3A93A'], [20, -7, 9, '#F0BE45'], [0, -33, 8, '#F7CC5C']] as const) {
      dots(g, C.ink, [[x, y, r + 1.6]]);
      dots(g, c, [[x, y, r]]);
      dots(g, '#FFE9A8', [[x - 3, y - 3, 2]]);
    }
  });
  p.shape('transparent', jar);
  p.shape(C.mung, (g) => {
    g.moveTo(-19, -17);
    g.quadraticCurveTo(-14, -19, -12, -23);
    g.bezierCurveTo(-6, -31, 6, -31, 12, -23);
    g.quadraticCurveTo(14, -19, 19, -17);
    g.quadraticCurveTo(14, -14, 12, -10);
    g.bezierCurveTo(6, -2.6, -6, -2.6, -12, -10);
    g.quadraticCurveTo(-14, -14, -19, -17);
    g.closePath();
  }, 3);
  p.detail((g) => {
    for (const s of [-1, 1]) {
      line(g, C.ink, 2.6, (h) => {
        h.moveTo(s * 9.4, -23);
        h.lineTo(s * 4.4, -19.8);
        h.lineTo(s * 9.4, -17);
      });
    }
    // Lips pulled together by the salt.
    line(g, C.ink, 1.8, (h) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        h.moveTo(Math.cos(a) * 2.6, -11 + Math.sin(a) * 2.2);
        h.lineTo(Math.cos(a) * 5, -11 + Math.sin(a) * 4);
      }
    });
    dots(g, C.red, [[0, -11, 2.2]]);
    blush(g, 0, -14, 10.6, '#A9D46A', 2.4);
    dots(g, '#fff', [[-15, -2.6, 1.5], [-10, -3.4, 1.2], [15, -3, 1.5], [9.6, -2.6, 1.1], [18, -6, 1.1]]);
    line(g, '#fff', 3, (h) => {
      h.moveTo(-18.4, -30);
      h.lineTo(-18.4, -15);
    });
  });
  // Checked cloth over the lid.
  const cloth = (g: G) => {
    g.moveTo(-15, -54);
    g.quadraticCurveTo(0, -58, 15, -54);
    g.quadraticCurveTo(18, -48, 26, -39);
    for (let x = 26; x > -26; x -= 13) g.quadraticCurveTo(x - 6.5, -32, x - 13, -39);
    g.quadraticCurveTo(-18, -48, -15, -54);
    g.closePath();
  };
  p.shape(C.cream, cloth, 0);
  p.detail((g) => {
    clip(g, cloth);
    g.globalAlpha = 0.55;
    fill(g, C.red, (h) => {
      for (let i = -3; i < 4; i++) h.rect(i * 9 - 2.4, -60, 4.8, 30);
    });
    fill(g, C.red, (h) => {
      for (let i = 0; i < 3; i++) h.rect(-28, -54 + i * 8, 56, 4);
    });
  });
  p.shape('transparent', cloth);
  p.tube(C.leaf, 5, [[-19, -45], [0, -41.5], [19, -45]], 2.8);
});

// ---------------------------------------------------------------- loud things

const speaker = icon((p) => p.at(-6, 0, 0, () => {
  p.tube(C.sky, 6, [[-11, -44], [-11, -62], [11, -62], [11, -44]], 3.4);
  for (const s of [-1, 1]) p.shape(PLUM, oval(s * 12, -4, 5.6));
  const box = (g: G) => g.roundRect(-20, -50, 40, 45, 8);
  p.shape('#9A6BE0', box, 0);
  p.detail((g) => {
    clip(g, box);
    fill(g, '#7E4FC4', (h) => h.rect(-22, -11, 44, 8));
    line(g, C.pink, 3, (h) => {
      h.moveTo(-16.4, -42);
      h.lineTo(-16.4, -14);
    });
    line(g, C.sky, 3, (h) => {
      h.moveTo(16.4, -42);
      h.lineTo(16.4, -14);
    });
  });
  p.shape('transparent', box);
  // Tweeters for eyes, woofer for a mouth in full song.
  p.detail((g) => {
    dots(g, C.ink, [[-7, -39, 6.6], [7, -39, 6.6]]);
    dots(g, '#fff', [[-7, -39, 4.9], [7, -39, 4.9]]);
    dots(g, C.ink, [[-5.8, -39, 2.7], [5.8, -39, 2.7]]);
    dots(g, '#fff', [[-5, -40, 1], [6.6, -40, 1]]);
  });
  p.shape(C.mung, oval(0, -20, 12.5));
  p.shape(PLUM, oval(0, -20, 8.6), 2.4);
  p.detail((g) => {
    clip(g, oval(0, -20, 8));
    dots(g, C.red, [[0, -12.6, 5.4]]);
    dots(g, '#FF93A2', [[0, -12, 3]]);
  });
  p.at(28, -3, 0.2, () => {
    p.shape(C.red, (g) => {
      g.moveTo(-4.8, -20);
      g.lineTo(4.8, -20);
      g.lineTo(3.2, 1);
      g.lineTo(-3.2, 1);
      g.closePath();
    }, 3.4);
    p.shape('#EDE4F6', oval(0, -25, 8), 3.4);
    p.detail((g) => {
      line(g, '#B7A3CB', 1.5, (h) => {
        for (const d of [-3.6, 0, 3.6]) {
          h.moveTo(d - 4, -25 - 5);
          h.lineTo(d + 4, -25 + 5);
          h.moveTo(d + 4, -25 - 5);
          h.lineTo(d - 4, -25 + 5);
        }
      });
      dots(g, C.mung, [[0, -14, 1.7]]);
    });
  });
}));

const tape = icon((p) => {
  // Dancing legs and arms first, the shell covers their roots.
  p.tube(C.sky, 6, [[-10, -19], [-16, -11], [-11, -5]], 3.2);
  p.tube(C.sky, 6, [[10, -19], [17, -9], [24, -14]], 3.2);
  p.shape(C.mung, oval(-13.5, -3, 7.5, 4.4), 3.2);
  p.shape(C.mung, oval(27, -16, 4.6, 7.4, 0.35), 3.2);
  p.tube(C.sky, 5.6, [[-28, -38], [-36, -42], [-34, -54]], 3.2);
  p.tube(C.sky, 5.6, [[28, -36], [37, -36], [36, -26]], 3.2);
  const shell = (g: G) => g.roundRect(-30, -56, 60, 39, 7);
  p.shape(C.pink, shell);
  p.detail((g) => {
    fill(g, C.cream, (h) => h.roundRect(-25, -51.5, 50, 25, 4));
    fill(g, C.orange, (h) => h.rect(-25, -48.6, 50, 3));
    fill(g, C.mung, (h) => h.rect(-25, -45.6, 50, 3));
    fill(g, C.pandan, (h) => h.rect(-25, -30.4, 50, 3));
    fill(g, C.ink, (h) => h.roundRect(-19, -45.4, 38, 16, 8));
    dots(g, '#fff', [[-10, -37.4, 6.2], [10, -37.4, 6.2]]);
    dots(g, C.ink, [[-9, -37, 3.3], [11, -37, 3.3]]);
    dots(g, '#fff', [[-8, -38.4, 1.2], [12, -38.4, 1.2]]);
    line(g, C.ink, 1.7, (h) => {
      for (const x of [-10, 10]) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + 0.3;
          h.moveTo(x + Math.cos(a) * 4.6, -37.4 + Math.sin(a) * 4.6);
          h.lineTo(x + Math.cos(a) * 6.4, -37.4 + Math.sin(a) * 6.4);
        }
      }
    });
    fill(g, C.ink, (h) => {
      h.moveTo(-7, -25.4);
      h.lineTo(7, -25.4);
      h.quadraticCurveTo(6, -18.4, 0, -18.4);
      h.quadraticCurveTo(-6, -18.4, -7, -25.4);
    });
    dots(g, C.red, [[0, -20.4, 2.5]]);
    blush(g, 0, -22.6, 13, '#FFC1D4', 3);
    dots(g, '#C23F77', [[-26, -21, 1.3], [26, -21, 1.3]]);
  });
});

const vinyl = icon((p) => {
  p.shape(PLUM, oval(0, -25, 25));
  p.detail((g) => {
    for (const r of [21, 17.6, 14.4]) line(g, '#7D55A0', 1.4, (h) => h.arc(0, -25, r, 0, TAU));
    g.globalAlpha = 0.5;
    fill(g, '#A47CC6', (h) => {
      for (const a of [-0.95, 2.2]) {
        h.moveTo(0, -25);
        h.arc(0, -25, 21.6, a - 0.2, a + 0.2);
      }
    });
    g.globalAlpha = 1;
    // The scratch.
    const crack = (h: G) => {
      h.moveTo(-21, -36);
      h.lineTo(-15, -30);
      h.lineTo(-17, -24);
      h.lineTo(-10, -20);
      h.lineTo(-13, -12);
      h.lineTo(-6, -5);
    };
    line(g, C.ink, 4.6, crack);
    line(g, C.cream, 2.4, crack);
  });
  p.shape(C.pink, oval(0, -25, 12.4), 3);
  p.detail((g) => {
    for (const s of [-1, 1]) line(g, C.ink, 2.3, (h) => h.arc(s * 5.4, -27.6, 2.8, 0.2, Math.PI - 0.2));
    blush(g, 0, -22.4, 8.4, '#FFC1D4', 2.2);
    fill(g, C.ink, oval(0.4, -20.4, 2, 2.4));
  });
  // Sleep bubble and a plaster on the sore spot.
  p.shape('#D8F3FB', oval(9.6, -15.6, 6.2), 2.6);
  p.detail((g) => dots(g, '#fff', [[7.8, -17.6, 1.7]]));
  p.at(17, -9, -0.75, () => {
    p.shape('#FFD0A6', (g) => g.roundRect(-10, -4.4, 20, 8.8, 4.4), 2.8);
    p.detail((g) => {
      fill(g, C.cream, (h) => h.rect(-3.6, -2.8, 7.2, 5.6));
      dots(g, '#D9925A', [[-6.6, 0, 1], [6.6, 0, 1]]);
    });
  });
  // Nightcap.
  p.shape(C.blue, (g) => {
    g.moveTo(-15, -47);
    g.quadraticCurveTo(-4, -70, 18, -62);
    g.quadraticCurveTo(28, -58, 26, -48);
    g.quadraticCurveTo(18, -55, 12, -46);
    g.closePath();
  });
  p.detail((g) => line(g, C.sky, 3, (h) => {
    h.moveTo(-5, -54);
    h.quadraticCurveTo(-1, -60, 6, -61);
  }));
  p.shape(C.cream, oval(26, -46, 5), 3);
  p.shape(C.cream, (g) => {
    g.moveTo(-18, -43);
    g.quadraticCurveTo(0, -56, 16, -43);
    g.quadraticCurveTo(17, -40, 13, -39);
    g.quadraticCurveTo(0, -48, -15, -38.6);
    g.quadraticCurveTo(-19, -39.6, -18, -43);
    g.closePath();
  }, 3);
});

/** Painted clay whistle in the shape of a rooster. */
const rooster = icon((p) => {
  p.tube(C.leaf, 8.6, [[-12, -18], [-34, -22], [-31, -42]], 3.6);
  p.tube(C.blue, 8.6, [[-11, -22], [-25, -31], [-21, -50]], 3.6);
  p.tube(C.pink, 8.6, [[-7, -26], [-13, -36], [-9, -51]], 3.6);
  // Whistle mouthpiece.
  p.tube(C.orange, 9.5, [[-12, -9], [-31, -7]], 3.6);
  p.detail((g) => fill(g, C.ink, oval(-31.6, -7, 1.9, 2.8)));
  p.shape(C.red, (g) => {
    g.moveTo(6, -48);
    g.bezierCurveTo(1, -56, 8, -61, 11, -55);
    g.bezierCurveTo(11, -64, 20, -63, 19, -55);
    g.bezierCurveTo(25, -59, 28, -52, 22, -46);
    g.closePath();
  });
  p.shape(C.orange, (g) => {
    g.moveTo(24, -43);
    g.lineTo(37, -47);
    g.lineTo(29, -38.6);
    g.lineTo(35, -33);
    g.lineTo(23, -34);
    g.closePath();
  }, 3.4);
  p.shape(C.pandan, (g) => g.roundRect(-14, -7, 28, 7, 3.4));
  const body = (g: G) => {
    g.moveTo(-17, -20);
    g.bezierCurveTo(-13, -30, 1, -24, 2, -36);
    g.bezierCurveTo(3, -54, 27, -52, 26, -36);
    g.bezierCurveTo(26, -26, 27, -5, 6, -4);
    g.bezierCurveTo(-12, -3, -21, -10, -17, -20);
    g.closePath();
  };
  p.shape(C.mung, body, 0);
  p.detail((g) => {
    clip(g, body);
    fill(g, '#F5B93F', (h) => {
      h.moveTo(-20, -8);
      h.quadraticCurveTo(6, -4, 27, -20);
      h.lineTo(27, 0);
      h.lineTo(-20, 0);
    });
    // Brush strokes round the neck.
    for (const [y, c] of [[-30, C.red], [-26, C.leaf]] as const) {
      line(g, c, 2.6, (h) => {
        h.moveTo(0, y);
        h.quadraticCurveTo(14, y + 7, 28, y - 1);
      });
    }
  });
  p.shape('transparent', body);
  p.shape(C.red, oval(22.6, -29.4, 3.6, 4.6), 2.8);
  p.shape(C.pink, (g) => {
    g.moveTo(9, -17);
    g.bezierCurveTo(6, -24, -10, -22, -12, -14);
    g.bezierCurveTo(-8, -15, -8, -11, -5, -11);
    g.bezierCurveTo(-3, -7, 8, -8, 9, -17);
    g.closePath();
  }, 3);
  p.detail((g) => {
    dots(g, C.cream, [[-3, -17, 1.6], [1.6, -14.4, 1.6], [3.4, -18.6, 1.4], [14, -13, 1.7], [18.6, -17, 1.5], [11.6, -8.6, 1.5]]);
    eyes(g, 16, -42, 0, 3.4);
    fill(g, '#FF9DB5', oval(11, -36.6, 2.8, 2));
    line(g, '#fff', 2.4, (h) => {
      h.moveTo(6.4, -41);
      h.quadraticCurveTo(7.4, -45, 10, -46.6);
    });
  });
});

// ---------------------------------------------------------------- tools

const oil = icon((p) => {
  // Whole stalks standing in the bowl, under the surface line.
  p.tube(C.leaf, 6, [[-9, -28], [-14, -44], [-10, -56]], 3.2);
  p.tube(C.pandan, 6, [[-4, -28], [-3, -44], [3, -52]], 3.2);
  p.tube(C.sky, 6, [[8, -27], [20, -51]], 3.2);
  p.shape(C.sky, oval(21, -53, 5, 6, 0.4), 3.2);
  p.shape(C.blue, (g) => g.roundRect(-12, -6, 24, 6, 2.4));
  const bowl = (g: G) => {
    g.moveTo(-28, -29);
    g.bezierCurveTo(-27, -10, -16, -4, -9, -4);
    g.lineTo(9, -4);
    g.bezierCurveTo(16, -4, 27, -10, 28, -29);
    g.closePath();
  };
  p.shape('#FFFDF6', bowl, 0);
  p.detail((g) => {
    clip(g, bowl);
    line(g, C.blue, 2.4, (h) => {
      h.moveTo(-26, -9);
      h.quadraticCurveTo(0, 1, 26, -9);
    });
    // The painted rooster every noodle shop bowl has.
    fill(g, C.red, (h) => h.fill(new Path2D('M-17-13Q-19-19-14-18Q-11-19-10-14Q-7-16-6-20Q-2-15-6-10Q-10-6-14-8Z')));
    fill(g, C.leaf, oval(-3, -9, 4, 1.8, -0.4));
    dots(g, C.pink, petals(-20, -20, 1.7));
  });
  p.shape('transparent', bowl);
  p.shape('#FFCB3D', oval(0, -30, 28, 8.6));
  p.detail((g) => {
    fill(g, '#FFE27D', oval(-3, -31.6, 21, 4.6));
    for (const [x, y, r] of [[-17, -30, 3.4], [-8, -26.6, 3.2], [2, -31, 3.6], [11, -28, 3.2], [-6, -34, 2.8], [18, -32, 3]] as const) {
      fill(g, C.leaf, oval(x, y, r, r * 0.62));
      fill(g, '#D9F2A8', oval(x, y, r * 0.5, r * 0.3));
    }
  });
  // One drop lets go of the rim.
  p.shape('#FFCB3D', (g) => {
    g.moveTo(11, -26);
    g.quadraticCurveTo(15, -18, 7, -12);
    g.bezierCurveTo(2, -2, 24, -1, 23, -11);
    g.bezierCurveTo(23, -16, 19, -19, 20, -27);
    g.quadraticCurveTo(16, -24, 11, -26);
    g.closePath();
  }, 3.2);
  p.detail((g) => {
    dots(g, C.ink, [[11.4, -11.4, 1.8], [18.2, -11.4, 1.8]]);
    fill(g, C.ink, oval(14.8, -7, 2, 2.4));
    line(g, '#FFF6C2', 2, (h) => {
      h.moveTo(16, -22);
      h.lineTo(16, -17);
    });
  });
});

const magnet = icon((p) => p.at(0, 0, 0, () => {
  p.shape(C.red, (g) => {
    g.moveTo(-26, -47);
    g.lineTo(-26, -25);
    g.arc(0, -25, 26, Math.PI, 0, true);
    g.lineTo(26, -47);
    g.lineTo(9, -47);
    g.lineTo(9, -25);
    g.arc(0, -25, 9, 0, Math.PI, false);
    g.lineTo(-9, -47);
    g.closePath();
  });
  for (const s of [-1, 1]) p.shape('#E4F0F8', (g) => g.roundRect(s * 17.5 - 9.5, -55, 19, 14, 3.4));
  p.detail((g) => {
    line(g, '#FF93A2', 3.4, (h) => {
      h.moveTo(-20.6, -36);
      h.lineTo(-20.6, -25);
      h.arc(0, -25, 20.6, Math.PI, Math.PI * 0.8, true);
    });
    line(g, '#B5C7D8', 2.4, (h) => {
      for (const s of [-1, 1]) {
        h.moveTo(s * 17.5 + 5, -51);
        h.lineTo(s * 17.5 + 5, -45);
      }
    });
    // Pull between the poles.
    const zap = (h: G) => {
      h.moveTo(-5.4, -49);
      h.lineTo(-1.4, -52);
      h.lineTo(1.4, -46);
      h.lineTo(5.4, -49);
    };
    line(g, C.ink, 5.4, zap);
    line(g, C.mung, 2.6, zap);
    eyes(g, 0, -9.4, 7, 3);
    smile(g, 0, -6.8, 3.4);
    blush(g, 0, -5, 13, '#FFA9B5', 2.8);
  });
}));

const mirror = icon((p) => {
  p.shape(C.red, (g) => {
    g.moveTo(-6, -16);
    g.lineTo(6, -16);
    g.quadraticCurveTo(5, -8, 8, -4);
    g.quadraticCurveTo(8, 1, 0, 1);
    g.quadraticCurveTo(-8, 1, -8, -4);
    g.quadraticCurveTo(-5, -8, -6, -16);
    g.closePath();
  });
  p.detail((g) => dots(g, C.cream, [[0, -4, 1.9]]));
  p.shape(C.red, oval(0, -34, 24));
  p.detail((g) => {
    line(g, '#FF8C9C', 2.8, (h) => h.arc(0, -34, 20.6, -2.9, -1.7));
    // Moulded beads, as on the market-stall mirrors.
    dots(g, '#C92C4C', Array.from({ length: 9 }, (_, i) =>
      [Math.cos(i * 0.29 + 0.2) * 20.6, -34 + Math.sin(i * 0.29 + 0.2) * 20.6, 1.4] as const));
  });
  const glass = oval(0, -34, 17);
  p.shape('#A9E4F5', glass, 0);
  p.detail((g) => {
    clip(g, glass);
    fill(g, '#D9F5FC', (h) => h.fill(new Path2D('M-20-22L8-54L18-54L-16-14Z M-8-14L24-50L28-46L-3-12Z')));
    // Too cool for projectiles.
    fill(g, C.ink, (h) => {
      h.roundRect(-13, -40, 11.6, 8.4, 3.4);
      h.roundRect(1.4, -40, 11.6, 8.4, 3.4);
      h.rect(-3, -38.6, 6, 2.4);
    });
    line(g, '#fff', 1.8, (h) => {
      h.moveTo(-10, -35);
      h.lineTo(-7.4, -38);
      h.moveTo(4.6, -35);
      h.lineTo(7.2, -38);
    });
    line(g, C.ink, 2.4, (h) => {
      h.moveTo(-5, -27);
      h.quadraticCurveTo(1, -23, 6.4, -28.6);
    });
    blush(g, 0, -28.4, 10.6, '#FF9DB5', 2.4);
  });
  p.shape('transparent', glass, 3);
  p.shape('#FFFBE6', gleam(19, -54, 13), 3);
});

const GLASS: readonly (readonly [string, string])[] = [
  [C.sky, C.blue], [C.pandan, C.leaf], ['#FFB3CB', C.red], ['#FFEFA8', C.orange], ['#E2CEFA', '#8E5FD0'],
];

/** Cat's-eye marble. */
function marble(p: Pen, x: number, y: number, r: number, n: number, rot: number, ink = 2.6): void {
  const [light, dark] = GLASS[n % GLASS.length]!;
  p.shape(light, oval(x, y, r), ink);
  p.detail((g) => {
    g.translate(x, y);
    g.rotate(rot);
    fill(g, dark, (h) => {
      h.moveTo(-r * 0.75, 0);
      h.bezierCurveTo(-r * 0.2, -r * 0.8, r * 0.1, r * 0.1, r * 0.75, 0);
      h.bezierCurveTo(r * 0.2, r * 0.8, -r * 0.1, -r * 0.1, -r * 0.75, 0);
    });
    g.rotate(-rot);
    dots(g, '#fff', [[-r * 0.35, -r * 0.45, r * 0.22]]);
  });
}

const marbles = icon((p) => {
  p.shape(C.red, (g) => {
    g.moveTo(-4, -44);
    g.quadraticCurveTo(-9, -54, -14, -57);
    g.quadraticCurveTo(-6, -60, -4, -56);
    g.quadraticCurveTo(0, -62, 4, -56);
    g.quadraticCurveTo(7, -60, 14, -57);
    g.quadraticCurveTo(9, -54, 4, -44);
    g.closePath();
  });
  const bag = (g: G) => {
    g.moveTo(-5, -46);
    g.bezierCurveTo(-9, -38, -27, -32, -27, -15);
    g.bezierCurveTo(-27, -2, -16, 0, 0, 0);
    g.bezierCurveTo(16, 0, 27, -2, 27, -15);
    g.bezierCurveTo(27, -32, 9, -38, 5, -46);
    g.closePath();
  };
  p.shape('#FFE3EA', bag, 0);
  const inside: readonly Pt[] = [[0, -35], [-13, -27], [12, -27], [-15, -12], [3, -15], [17, -13]];
  inside.forEach(([x, y], i) => marble(p, x, y, 10.6, i, i * 1.3, 2.6));
  p.detail((g) => {
    clip(g, bag);
    line(g, C.red, 1.7, (h) => {
      for (let i = -4; i <= 4; i++) {
        h.moveTo(i * 2, -48);
        h.quadraticCurveTo(i * 9 - 12, -22, i * 13 + 14, 4);
        h.moveTo(i * 2, -48);
        h.quadraticCurveTo(i * 9 + 12, -22, i * 13 - 14, 4);
      }
    });
  });
  p.shape('transparent', bag);
  p.tube(C.mung, 5, [[-7, -45], [0, -43], [7, -45]], 2.8);
  // One got away.
  p.shape(C.sky, oval(20, -9, 11), 3.2);
  p.detail((g) => {
    fill(g, C.blue, (h) => {
      h.moveTo(11, -7);
      h.quadraticCurveTo(20, 3, 29, -7);
      h.quadraticCurveTo(26, 0.4, 20, 0.4);
      h.quadraticCurveTo(14, 0.4, 11, -7);
    });
    eyes(g, 20, -10.6, 4.2, 2.3);
    smile(g, 20, -8.6, 2.4, 2);
    dots(g, '#fff', [[14.6, -15.6, 1.7]]);
  });
});

// ---------------------------------------------------------------- weapons, as they lie around

const panItem = icon((p) => p.at(27, -63, -2.4, () => pan(p, 2.3, 2.8, -4), 0.94));

const rod = icon((p) => {
  p.at(-25, -9, 0.56, () => bamboo(p, 2.6), 0.78);
  p.tube(C.ink, 2.6, [[20.5, -61], [31, -58], [30, -40]], 0);
  p.at(30, -41, 0.06, () => bait(p, 2.8), 1.08);
});

const gun = icon((p) => p.at(-11, -14, -0.2, () => pistol(p, 2.8), 0.86));

const drop = sprite(-9, -9, 9, 9, (p) => {
  p.shape('#7FD0F2', (g) => {
    g.moveTo(-7, 0);
    g.quadraticCurveTo(0, -5, 3, -4);
    g.arc(2, 0, 4, -1.3, 1.3);
    g.quadraticCurveTo(-1, 5, -7, 0);
    g.closePath();
  }, 2.4);
}, { border: 5 });

// ---------------------------------------------------------------- treats and tricks

/** Three market balloons trying to lift a brick, who did not ask for this. */
const balloons = icon((p) => {
  const strings: readonly Pt[] = [[-19, -29], [19, -28], [0, -31]];
  for (const [x, y] of strings) p.tube(C.ink, 2.4, [[x, y], [x * 0.35, -20], [0, -13]], 0);
  const one = (x: number, y: number, r: number, rot: number, color: string, light: string, ears = false) => p.at(x, y, rot, () => {
    if (ears) {
      for (const s of [-1, 1]) {
        p.shape(color, (g) => {
          g.moveTo(s * 3, -r + 1);
          g.quadraticCurveTo(s * 10, -r - 9, s * 15, -r - 7);
          g.quadraticCurveTo(s * 18, -r + 1, s * 15, -r * 0.4);
          g.closePath();
        });
      }
    }
    p.shape(color, (g) => {
      g.moveTo(-4, r + 6);
      g.lineTo(0, r - 1);
      g.lineTo(4, r + 6);
      g.closePath();
    }, 2.8);
    p.shape(color, oval(0, 0, r * 0.95, r * 1.06));
    p.detail((g) => {
      line(g, light, 3.2, (h) => h.arc(0, 0, r * 0.62, Math.PI + 0.35, Math.PI + 1.15));
      dots(g, light, [[-r * 0.1, -r * 0.68, 1.6]]);
    });
  });
  one(-19, -45, 14.5, -0.24, C.red, '#FFB0BD');
  one(19, -44, 14.5, 0.24, C.lilac, '#EFE2FF');
  one(0, -49, 17, 0, C.mung, '#FFF3B8', true);
  p.detail((g) => {
    eyes(g, 0, -47, 6, 2.9);
    blush(g, 0, -41.6, 10, '#FF9E6B', 2.6);
    line(g, C.ink, 2, (h) => {
      h.arc(-2.4, -43.4, 2.4, 0.1, Math.PI - 0.1);
      h.moveTo(4.8, -43.2);
      h.arc(2.4, -43.4, 2.4, 0.1, Math.PI - 0.1);
    });
  });
  p.at(0, -5, -0.1, () => {
    p.shape('#F08A5A', (g) => g.roundRect(-15, -8, 30, 16, 4));
    p.detail((g) => {
      line(g, '#FFBE98', 2.2, (h) => {
        h.moveTo(-11, -4.6);
        h.lineTo(3, -4.6);
      });
      dots(g, C.ink, [[-5, -0.2, 3.4], [5, -0.2, 3.4]]);
      dots(g, '#fff', [[-5, -0.2, 2.3], [5, -0.2, 2.3]]);
      dots(g, C.ink, [[-5, 0.8, 1.2], [5, 0.8, 1.2]]);
      line(g, C.ink, 1.7, (h) => h.arc(0, 6, 2, Math.PI + 0.3, -0.3));
    });
  });
});

/** An ice lolly that is cold. */
const lolly = icon((p) => {
  p.shape('#F0C78F', (g) => g.roundRect(-5.5, -18, 11, 19, 5));
  const ice = (g: G) => {
    g.moveTo(-19, -18);
    g.lineTo(-19, -47);
    g.bezierCurveTo(-19, -72, 4, -70, 11, -63);
    // Somebody had a bite.
    g.quadraticCurveTo(8, -57, 13, -55);
    g.quadraticCurveTo(12, -48, 19, -48);
    g.lineTo(19, -18);
    g.quadraticCurveTo(19, -11, 12, -11);
    g.quadraticCurveTo(11, -3, 8, -11);
    g.lineTo(-8, -11);
    g.quadraticCurveTo(-11, 2, -13.4, -11);
    g.quadraticCurveTo(-19, -12, -19, -18);
    g.closePath();
  };
  p.shape('#8FD9F5', ice, 0);
  p.detail((g) => {
    clip(g, ice);
    fill(g, C.cream, (h) => {
      h.moveTo(-22, -76);
      h.lineTo(22, -76);
      h.lineTo(22, -48);
      h.quadraticCurveTo(15, -44, 12, -49);
      h.quadraticCurveTo(8, -54, 4, -50);
      h.quadraticCurveTo(-1, -44, -5, -50);
      h.quadraticCurveTo(-9, -55, -12, -48);
      h.quadraticCurveTo(-15, -42, -22, -48);
    });
    line(g, '#D9F5FC', 3, (h) => {
      h.moveTo(-14, -39);
      h.lineTo(-14, -32);
    });
    dots(g, C.pink, [[-10, -58, 1.7], [-1, -62, 1.7], [4, -56, 1.6]]);
    dots(g, C.pandan, [[-4, -56, 1.6], [6, -64, 1.6]]);
  });
  p.shape('transparent', ice);
  p.detail((g) => {
    dots(g, C.ink, [[-7, -38, 5], [7, -38, 5]]);
    dots(g, '#fff', [[-7, -38, 3.6], [7, -38, 3.6]]);
    dots(g, C.ink, [[-6, -37.4, 1.8], [6, -37.4, 1.8]]);
    // Chattering teeth.
    fill(g, C.ink, (h) => h.roundRect(-7, -32.4, 14, 6.6, 2.6));
    fill(g, '#fff', (h) => h.fill(new Path2D('M-5.400-30.600L-3.600-29L-1.800-31L0-29L1.800-31L3.600-29L5.400-30.600L5.400-27.600L-5.400-27.600Z')));
    blush(g, 0, -31.6, 13, '#FF8FB4', 3);
  });
  // Scarf.
  p.tube(C.red, 9, [[14, -21], [25, -19], [27, -5]], 3.6);
  p.shape(C.red, (g) => g.roundRect(-23, -25.4, 46, 10.6, 5));
  p.detail((g) => line(g, '#FFD0D8', 2.8, (h) => {
    for (const x of [-14, -4, 6]) {
      h.moveTo(x + 1.6, -23);
      h.lineTo(x - 1.6, -17.4);
    }
    h.moveTo(23, -9.4);
    h.lineTo(30, -10.4);
  }));
});

/** Brocade pouch with a spare life in it. */
const charm = (up: number) => icon((p) => {
  for (const s of [-1, 1]) {
    p.at(s * 15, -25, s * (0.2 - up * 0.55), () => p.shape('#FFFDF6', (g) => {
      g.moveTo(0, -5);
      g.bezierCurveTo(s * 6, -18, s * 20, -18, s * 26, -13);
      g.quadraticCurveTo(s * 25, -6, s * 21, -5);
      g.quadraticCurveTo(s * 21, 1, s * 16, 2);
      g.quadraticCurveTo(s * 15, 7, s * 9, 7);
      g.quadraticCurveTo(s * 3, 8, 0, 6);
      g.closePath();
    }));
    p.at(s * 15, -25, s * (0.2 - up * 0.55), () => p.detail((g) => line(g, C.sky, 2.4, (h) => {
      h.moveTo(s * 12, -6);
      h.lineTo(s * 18, -6.6);
      h.moveTo(s * 9, 0);
      h.lineTo(s * 14, -0.4);
    })));
  }
  // Halo: this one is on your side.
  p.shape('transparent', oval(0, -61, 13, 4.6), 9.4);
  p.detail((g) => line(g, C.mung, 4.4, oval(0, -61, 13, 4.6)));
  p.shape(C.red, (g) => {
    g.moveTo(-7, -39);
    g.quadraticCurveTo(-12, -46, -15, -48);
    g.quadraticCurveTo(-9, -54, -5, -50);
    g.quadraticCurveTo(0, -55, 5, -50);
    g.quadraticCurveTo(9, -54, 15, -48);
    g.quadraticCurveTo(12, -46, 7, -39);
    g.closePath();
  });
  const bag = (g: G) => {
    g.moveTo(-8, -41);
    g.bezierCurveTo(-12, -35, -22, -31, -22, -16);
    g.bezierCurveTo(-22, -3, -13, 0, 0, 0);
    g.bezierCurveTo(13, 0, 22, -3, 22, -16);
    g.bezierCurveTo(22, -31, 12, -35, 8, -41);
    g.closePath();
  };
  p.shape(C.red, bag, 0);
  p.detail((g) => {
    clip(g, bag);
    fill(g, '#D42F50', (h) => h.ellipse(0, 6, 30, 13, 0, 0, TAU));
    line(g, C.mung, 2.4, (h) => {
      for (const s of [-1, 0, 1]) {
        h.moveTo(s * 13 + 8, 0);
        h.arc(s * 13, 0, 8, 0, Math.PI, true);
        h.moveTo(s * 13 + 3, 0);
        h.arc(s * 13, 0, 3, 0, Math.PI, true);
      }
    });
    line(g, '#FF93A2', 2.8, (h) => {
      h.moveTo(-16.6, -18);
      h.quadraticCurveTo(-16, -26, -10.6, -31);
    });
  });
  p.shape('transparent', bag);
  p.detail((g) => {
    for (const s of [-1, 1]) line(g, C.ink, 2.5, (h) => h.arc(s * 6.6, -22.4, 3.3, 0.15, Math.PI - 0.15));
    smile(g, 0, -17.4, 3);
    blush(g, 0, -15.8, 11.4, '#FF9AA9', 2.8);
    dots(g, C.mung, [[0, -28.6, 2.2]]);
  });
  // Gold cord with two tassels.
  p.tube(C.mung, 5.2, [[-10, -41], [0, -38.6], [10, -41]], 3);
  for (const s of [-1, 1]) {
    p.tube(C.mung, 4.4, [[0, -39], [s * 11, -40], [s * 14, -30]], 2.8);
    p.shape(C.mung, (g) => {
      g.moveTo(s * 14 - 2, -31);
      g.lineTo(s * 14 + 2, -31);
      g.lineTo(s * 14 + 4, -22);
      g.lineTo(s * 14 - 4, -22);
      g.closePath();
    }, 2.6);
  }
  p.shape(C.mung, oval(0, -39.4, 4.2), 2.8);
});
const charmUp = charm(1);
const charmDown = charm(0);

/** One big mouth and a tail of little ones. */
const crackers = icon((p) => {
  const stick = (color: string, w: number, h: number) => {
    p.shape(color, (g) => g.roundRect(-w / 2, 0, w, h, 3), 3.4);
    p.detail((g) => {
      fill(g, C.mung, (q) => {
        q.rect(-w / 2 + 1.6, 2.6, w - 3.2, 3);
        q.rect(-w / 2 + 1.6, h - 5.6, w - 3.2, 3);
      });
    });
  };
  p.tube(C.brown, 5, [[0, -30], [0, -3]], 2.8);
  ([[-12, 0.98, 15], [-23, 1.08, 18], [-34, 1.2, 21]] as const).forEach(([y, a, h], i) => {
    p.at(-2, y, a, () => stick(i % 2 ? C.pink : C.red, 11, h));
    p.at(2, y, -a, () => stick(i % 2 ? C.red : C.pink, 11, h));
  });
  p.shape(C.mung, oval(0, -2, 4.4), 3);
  p.tube(C.brown, 5, [[3, -58], [6, -68], [15, -66]], 2.8);
  const head = (g: G) => g.roundRect(-14, -60, 28, 33, 6);
  p.shape(C.red, head, 0);
  p.detail((g) => {
    clip(g, head);
    fill(g, C.mung, (h) => {
      h.rect(-16, -57, 32, 4.6);
      h.rect(-16, -33.6, 32, 4);
    });
    line(g, '#FF93A2', 2.6, (h) => {
      h.moveTo(-9.6, -49);
      h.lineTo(-9.6, -45);
    });
  });
  p.shape('transparent', head);
  p.detail((g) => {
    shifty(g, 0, -46.4, 5, 3.5, 0.3);
    line(g, C.ink, 2.6, (h) => {
      h.moveTo(-10, -52);
      h.lineTo(-2.4, -49.4);
      h.moveTo(10, -52);
      h.lineTo(2.4, -49.4);
    });
    fill(g, C.ink, (h) => {
      h.moveTo(-7, -41.4);
      h.quadraticCurveTo(0, -39, 7, -41.4);
      h.quadraticCurveTo(5.6, -34.4, 0, -34.4);
      h.quadraticCurveTo(-5.6, -34.4, -7, -41.4);
    });
    fill(g, '#fff', (h) => {
      h.moveTo(-4.8, -39.6);
      h.quadraticCurveTo(0, -38.2, 4.8, -39.6);
      h.lineTo(4.2, -37.6);
      h.lineTo(-4.2, -37.6);
    });
  });
});

const burst = (r: number, n: number, inner: number) => (g: G) => {
  for (let i = 0; i < n * 2; i++) {
    const a = (i / n) * Math.PI;
    g.lineTo(Math.cos(a) * r * (i % 2 ? inner : 1), Math.sin(a) * r * (i % 2 ? inner : 1));
  }
  g.closePath();
};
const fizz = sprite(-17, -17, 17, 17, (p) => {
  p.shape(C.orange, burst(12, 7, 0.52), 2.8);
  p.shape('#FFF6C2', burst(6.4, 7, 0.6), 0);
}, { border: 7 });

/** Works out more than it is drunk. */
const can = (flex: number) => icon((p) => {
  const blue = '#4AA9EA';
  for (const s of [-1, 1]) {
    p.tube(blue, 11, [[s * 12, -30], [s * 25, -24 - flex * 2], [s * 31, -29 - flex * 3]]);
    p.tube(blue, 10, [[s * 31, -28 - flex * 3], [s * (30 - flex * 5), -48 - flex * 3]]);
    // Biceps.
    p.shape(blue, oval(s * 21, -31 - flex * 3, 6.4, 4.6 + flex * 2.6, s * 0.1));
    p.detail((g) => fill(g, blue, oval(s * 21, -26.6 - flex * 2, 7, 5.4)));
    p.shape(blue, oval(s * (30 - flex * 5), -49 - flex * 3, 6.6, 6));
    p.detail((g) => line(g, '#A8DBFA', 2.2, (h) => h.arc(s * 21, -31 - flex * 3, 3.4, 3.7, 5)));
  }
  p.shape('#C7D6E6', (g) => g.roundRect(-12, -7, 24, 8, 3));
  p.shape('#E8F1F8', (g) => {
    g.moveTo(-17, -51);
    g.lineTo(-12, -58);
    g.lineTo(12, -58);
    g.lineTo(17, -51);
    g.closePath();
  });
  p.shape(C.red, (g) => g.roundRect(-5, -62, 12, 5, 2.4), 3);
  const body = (g: G) => g.roundRect(-17.5, -53, 35, 50, 6);
  p.shape(blue, body, 0);
  p.detail((g) => {
    clip(g, body);
    fill(g, '#2F83CC', (h) => h.rect(11, -56, 9, 56));
    fill(g, '#E8F1F8', (h) => h.rect(-20, -56, 40, 5.4));
    line(g, '#A8DBFA', 3, (h) => {
      h.moveTo(-12.8, -44);
      h.lineTo(-12.8, -14);
    });
    const bolt = new Path2D('M4-49L-9-31L-1.600-31L-5-20L10-37L2.400-37L8-49Z');
    g.strokeStyle = C.ink;
    g.lineWidth = 4.4;
    g.stroke(bolt);
    g.fillStyle = C.mung;
    g.fill(bolt);
  });
  p.shape('transparent', body);
  p.detail((g) => {
    dots(g, C.ink, [[-6.4, -15.4, 2.7], [6.4, -15.4, 2.7]]);
    dots(g, '#fff', [[-5.6, -16.2, 1], [7.2, -16.2, 1]]);
    line(g, C.ink, 2.8, (h) => {
      h.moveTo(-10.6, -21.4);
      h.lineTo(-3.4, -18.8);
      h.moveTo(10.6, -21.4);
      h.lineTo(3.4, -18.8);
    });
    fill(g, C.ink, (h) => h.roundRect(-4.6, -11.8, 9.2, 5, 2.2));
    fill(g, '#fff', (h) => h.rect(-3, -10.6, 6, 2.4));
  });
});
const canUp = can(1);
const canDown = can(0);

/** Flip-flops on the wrong feet: the big toes point away from each other. */
const slippers = icon((p) => {
  const one = (s: number, tone: string, dark: string, light: string) => p.at(s * 15.5, -29, s * 0.24, () => {
    const sole = (g: G) => {
      g.moveTo(-s * 3, 24);
      g.bezierCurveTo(-s * 14, 24, -s * 12, 9, -s * 8.4, 2);
      g.bezierCurveTo(-s * 5.6, -5, -s * 15, -12, -s * 9.6, -19);
      g.bezierCurveTo(-s * 4, -26, s * 5, -28, s * 10.4, -25);
      g.bezierCurveTo(s * 18, -20, s * 13.4, -5, s * 10, 3);
      g.bezierCurveTo(s * 7, 11, s * 9, 24, -s * 3, 24);
      g.closePath();
    };
    p.at(0, 2.6, 0, () => p.shape(dark, sole));
    p.shape(light, sole, 3.4);
    // Strap.
    const strap = (h: G) => {
      h.moveTo(-s * 9.6, -1);
      h.quadraticCurveTo(-s * 6, -13, s * 5.6, -17);
      h.quadraticCurveTo(s * 10.6, -10, s * 9, 2);
    };
    p.detail((g) => {
      line(g, C.ink, 8.8, strap);
      line(g, tone, 4.8, strap);
      dots(g, C.ink, [[s * 5.6, -17.4, 4]]);
      dots(g, tone, [[s * 5.6, -17.4, 2.2]]);
      // Cross-eyed about it.
      dots(g, C.ink, [[-s * 1 - 4.2, 9, 4], [-s * 1 + 4.2, 9, 4]]);
      dots(g, '#fff', [[-s * 1 - 4.2, 9, 2.8], [-s * 1 + 4.2, 9, 2.8]]);
      dots(g, C.ink, [[-s * 1 - 3.2, 9.6, 1.5], [-s * 1 + 3.2, 9.6, 1.5]]);
      line(g, C.ink, 1.9, (h) => {
        h.moveTo(-s * 1 - 3.6, 16.6);
        h.quadraticCurveTo(-s * 1 - 1.4, 14, -s * 1 + 0.2, 16.4);
        h.quadraticCurveTo(-s * 1 + 1.8, 18.4, -s * 1 + 3.8, 16);
      });
    });
  });
  one(-1, C.blue, '#3B86C4', C.cream);
  one(1, C.blue, '#3B86C4', C.cream);
  // Two arrows: you there, me here.
  for (const s of [-1, 1]) {
    p.at(0, s < 0 ? -63 : -1, 0, () => {
      p.shape(C.red, (g) => {
        g.moveTo(-s * 13, -s * 1 - 2.8);
        g.quadraticCurveTo(-s * 4, s * 3.4 - 2.8, s * 4, s * 2 - 2.8);
        g.lineTo(s * 3.4, s * 2 - 7.6);
        g.lineTo(s * 14, -s * 0.4);
        g.lineTo(s * 4.6, s * 2 + 7);
        g.lineTo(s * 4.2, s * 2 + 2.8);
        g.quadraticCurveTo(-s * 5, s * 3.4 + 2.8, -s * 14, -s * 1 + 2.4);
        g.closePath();
      }, 3);
    });
  }
});

// ---------------------------------------------------------------- the changing mirror

const GLASS_Y = -37;
const glassPath = oval(0, GLASS_Y, 17.5);

/** Fills everything a character draws with one colour. */
const shadowPen = (g: G, color: string): Pen => ({
  shape(_fill, path) {
    g.beginPath();
    path(g);
    g.fillStyle = g.strokeStyle = color;
    g.lineWidth = 4;
    g.fill();
    g.stroke();
  },
  tube(_color, width, pts) {
    line(g, color, width + 3, (h) => {
      h.moveTo(pts[0]![0], pts[0]![1]);
      if (pts.length === 3) h.quadraticCurveTo(pts[1]![0], pts[1]![1], pts[2]![0], pts[2]![1]);
      else for (let i = 1; i < pts.length; i++) h.lineTo(pts[i]![0], pts[i]![1]);
    });
  },
  detail() {},
  at(x, y, rot, draw, sx = 1, sy = sx) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(sx, sy);
    draw();
    g.restore();
  },
});

const STAND: Rig = {
  head: [2, -58], headRot: 0, body: [0, -24], pf: [20, -25], pb: [-18, -25], ff: [10, -3], fb: [-10, -3],
  mood: 'idle', t: 0.4, run: 0, air: false, vy: 0, pose: null, move: -1, wind: 0, hit: 0, charge: 0, armed: true,
};

/** Who will it be? The real cast, in shadow. */
const guest = (p: Pen, n: number): void => p.detail((g) => {
  clip(g, oval(0, GLASS_Y, 16));
  g.save();
  g.translate(-0.8, GLASS_Y + 27);
  g.scale(0.42, 0.42);
  CHARS[CHAR_IDS[n]!].draw(shadowPen(g, NIGHT), STAND);
  g.restore();
  const mark = (h: G) => {
    h.moveTo(-4.4, GLASS_Y - 1);
    h.bezierCurveTo(-4.4, GLASS_Y - 8, 5, GLASS_Y - 7.6, 4.8, GLASS_Y - 1.6);
    h.bezierCurveTo(4.6, GLASS_Y + 2, 0.4, GLASS_Y + 2, 0.4, GLASS_Y + 6);
  };
  line(g, C.mung, 3.8, mark);
  dots(g, C.mung, [[0.4, GLASS_Y + 11, 2.3]]);
  line(g, '#fff', 3, (h) => h.arc(0, GLASS_Y, 13, Math.PI + 0.3, Math.PI + 1.05));
});
const guests = CHAR_IDS.map((_, n) => sprite(-18, GLASS_Y - 18, 18, GLASS_Y + 18, (p) => guest(p, n), { border: 0 }));

const morph = (whole: boolean) => icon((p) => {
  // Handle with a ribbon.
  p.shape('#8E5FD0', (g) => {
    g.moveTo(-5, -16);
    g.lineTo(5, -16);
    g.quadraticCurveTo(4, -8, 7, -4);
    g.quadraticCurveTo(7, 2, 0, 2);
    g.quadraticCurveTo(-7, 2, -7, -4);
    g.quadraticCurveTo(-4, -8, -5, -16);
    g.closePath();
  });
  p.detail((g) => dots(g, C.mung, [[0, -3.4, 2.2]]));
  // Crown.
  p.shape(C.mung, (g) => {
    g.moveTo(-12, -57);
    g.lineTo(-15, -70);
    g.lineTo(-7, -65);
    g.lineTo(0, -74);
    g.lineTo(7, -65);
    g.lineTo(15, -70);
    g.lineTo(12, -57);
    g.closePath();
  });
  // Scalloped gold frame.
  p.shape(C.mung, (g) => {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.PI / 2 - Math.PI / n;
      const b = a + TAU / n;
      if (!i) g.moveTo(Math.cos(a) * 23, GLASS_Y + Math.sin(a) * 23);
      g.quadraticCurveTo(Math.cos((a + b) / 2) * 32, GLASS_Y + Math.sin((a + b) / 2) * 32, Math.cos(b) * 23, GLASS_Y + Math.sin(b) * 23);
    }
    g.closePath();
  });
  p.detail((g) => {
    line(g, '#EFA83A', 2.4, (h) => h.arc(0, GLASS_Y, 23, 0.1, 1.5));
    line(g, '#FFF6C2', 2.8, (h) => h.arc(0, GLASS_Y, 23.4, Math.PI + 0.1, Math.PI + 1));
  });
  p.shape('#FFD6F0', glassPath, 0);
  p.detail((g) => {
    clip(g, glassPath);
    // Colours swirling under the glass.
    for (let i = 0; i < 6; i++) {
      g.save();
      g.translate(0, GLASS_Y);
      g.rotate((i / 6) * TAU);
      fill(g, i % 3 === 0 ? '#BDEBFA' : i % 3 === 1 ? '#FFB6DC' : '#FFF0B0', (h) => {
        h.moveTo(0, 0);
        h.bezierCurveTo(8, -6, 17, -4, 16, 12);
        h.lineTo(8, 20);
        h.bezierCurveTo(11, 7, 8, 0, 0, 0);
      });
      g.restore();
    }
  });
  if (whole) guest(p, 2);
  p.shape('transparent', glassPath, 3.4);
  p.shape(C.pink, (g) => {
    g.moveTo(0, -53);
    g.bezierCurveTo(-13, -60, -5, -69, 0, -63);
    g.bezierCurveTo(5, -69, 13, -60, 0, -53);
    g.closePath();
  }, 3);
  p.detail((g) => dots(g, '#fff', [[-3, -61.6, 1.4]]));
  for (const s of [-1, 1]) {
    p.shape(C.pink, (g) => {
      g.moveTo(0, -12);
      g.bezierCurveTo(s * 4, -20, s * 15, -20, s * 14, -12);
      g.bezierCurveTo(s * 14, -5, s * 4, -6, 0, -12);
      g.closePath();
    }, 2.8);
  }
  p.shape(C.mung, oval(0, -12.4, 3.6), 2.6);
});
const morphArt = morph(true);
const morphFrame = morph(false);

const twinkle = sprite(-16, -16, 16, 16, (p) => p.shape('#FFFBE6', gleam(0, 0, 13, 0.16), 2.8), { border: 0 });

/** Sunburst behind the rarest one. */
const rays = sprite(-52, -52, 52, 52, (p) => p.detail((g) => {
  const N = 16;
  const colors = [C.mung, '#FFB6DC', C.sky, C.lilac];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const r = i % 2 ? 43 : 50;
    fill(g, colors[i % 4]!, (h) => {
      h.moveTo(Math.cos(a - 0.17) * 24, Math.sin(a - 0.17) * 24);
      h.lineTo(Math.cos(a - 0.11) * r, Math.sin(a - 0.11) * r);
      h.lineTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
      h.lineTo(Math.cos(a + 0.11) * r, Math.sin(a + 0.11) * r);
      h.lineTo(Math.cos(a + 0.17) * 24, Math.sin(a + 0.17) * 24);
    });
  }
  dots(g, '#FFF3B8', [[0, 0, 36]]);
  dots(g, '#FFFDF2', [[0, 0, 31]]);
}), { border: 0 });

// ---------------------------------------------------------------- drawing

const FIRST = MIX;
const ART: Record<number, () => Sprite> = {
  [MIX]: mix, [MASK]: mask, [BOMB]: bomb, [KNIFE]: knife, [TICKET]: ticket, [LIXI]: lixi, [BAND]: band, [LEMON]: lemon,
  [SPEAKER]: speaker, [OIL]: oil, [MAGNET]: magnet, [TAPE]: tape, [VINYL]: vinyl, [ROOSTER]: rooster, [MIRROR]: mirror, [MARBLES]: marbles,
  [PAN]: panItem, [ROD]: rod, [GUN]: gun, [BALLOON]: balloons, [ICECREAM]: lolly, [CHARM]: charmUp, [CRACKER]: crackers, [ENERGY]: canUp,
  [SWITCH]: slippers, [MORPH]: morphArt,
};
/** The other pose of the ones that cannot stand still, and how often they change (per second). */
const OTHER: Record<number, readonly [() => Sprite, number]> = { [CHARM]: [charmDown, 3.4], [ENERGY]: [canDown, 2.6], [MORPH]: [morphFrame, 0] };

/** Baked sprite of an item, base at (0, 0). */
export const itemArt = (kind: number): Sprite => ART[kind]!();

// Scalloped halo, as in props.ts. Traps get a sickly lilac one with a wobbly rim.
const ring = (n: number, outer: string, inner: string, wobble: number) => sprite(-46, -46, 46, 46, (p) => p.detail((g) => {
  for (const [r, color] of [[38, outer], [31, inner]] as const) {
    dots(g, color, [...Array.from({ length: n }, (_, i) => {
      const d = r * (0.86 + (i % 2 ? wobble : 0));
      return [Math.cos((i / n) * TAU) * d, Math.sin((i / n) * TAU) * d, r * (0.23 + wobble * 0.3)] as const;
    }), [0, 0, r * 0.88]]);
  }
}), { border: 0 });
const halo = ring(12, '#FFF3B8', '#FFFBE6', 0);
const badHalo = ring(10, '#DDB8F5', '#F3E4FC', 0.09);

const isTrap = (kind: number): boolean => kind === MIX || kind === BOMB || kind === OIL;

export function drawNewItem(g: G, it: Item, t: number): void {
  if (it.age > 600 && Math.floor(it.age / (it.age > 670 ? 4 : 8)) % 2) return;
  const trap = isTrap(it.kind);
  const u = t * 3 + it.id;
  const air = it.on < 0;
  const floats = it.kind === BALLOON && !air;
  const y = it.y - (air ? 0 : 5 + Math.sin(u) * 4) - (floats ? 8 + Math.sin(u * 0.6) * 5 : 0);
  const pop = Math.min(1, 0.35 + it.age / 14);
  const rare = it.kind === MORPH;
  const was = g.globalAlpha;
  g.globalAlpha = was * (rare ? 0.95 : 0.85);
  put(g, (rare ? rays : trap ? badHalo : halo)(), it.x, y - (rare ? 34 : 26), t * (trap ? -0.7 : 0.5), pop * (1 + Math.sin(u * 1.3) * 0.05));
  g.globalAlpha = was;

  let tilt = air ? it.vx * 0.05 + Math.sin(it.age * 0.35) * 0.25 : Math.sin(u * 0.8) * 0.07;
  let sx = pop;
  let sy = pop;
  if (!air) {
    // A trap cannot keep still for long.
    const beat = (t * 0.55 + it.id * 0.31) % 1;
    if (trap && beat < 0.2) tilt += Math.sin((beat / 0.2) * TAU * 3) * 0.12;
    if (it.kind === TAPE || it.kind === SPEAKER) {
      const hop = Math.sin(t * 11);
      sx *= 1 + hop * 0.05;
      sy *= 1 - hop * 0.05;
      tilt = Math.sin(t * 5.5) * 0.12;
    } else if (it.kind === VINYL) tilt = Math.sin(t * 1.1) * 0.16;
    else if (floats) tilt = Math.sin(u * 0.7) * 0.16;
    else if (it.kind === ICECREAM && beat < 0.45) tilt += Math.sin(t * 62) * 0.035; // brrr
    else if (it.kind === GUN) squirt(g, it.x, y, beat, tilt);
  }
  const other = OTHER[it.kind];
  put(g, other && (t * other[1] + it.id * 0.3) % 1 < 0.5 ? other[0]() : itemArt(it.kind), it.x, y, tilt, sx, sy);
  if (rare) reflections(g, it, y, t, tilt, pop);
  else if (it.kind === CRACKER) {
    // The fuse is burning, and has been for a while.
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    put(g, fizz(), it.x + (17 * c + 66 * s) * pop, y + (17 * s - 66 * c) * pop, t * 9, pop * (0.8 + Math.sin(t * 31) * 0.18));
  }
}

/** Three drops from the muzzle now and then. */
function squirt(g: G, x: number, y: number, beat: number, tilt: number): void {
  for (let i = 0; i < 3; i++) {
    const v = (beat - i * 0.05) / 0.3;
    if (v <= 0 || v >= 1) continue;
    const a = -0.2 + tilt;
    put(g, drop(), x + 34 + v * 30, y - 42 + (v * 30 * Math.sin(a)) + v * v * 26, a + v * 1.1, 1 - v * v * 0.7);
  }
}

/** The mirror keeps changing its mind about who it shows. */
function reflections(g: G, it: Item, y: number, t: number, tilt: number, pop: number): void {
  const v = t * 1.15 + it.id * 0.37;
  const n = Math.floor(v);
  const w = v - n;
  const turn = Math.min(1, Math.min(w, 1 - w) * 7); // flips over like a card
  put(g, guests[(n * 7) % guests.length]!(), it.x, y, tilt, pop * Math.max(0.06, turn), pop);
  for (let i = 0; i < 3; i++) {
    const a = t * 0.9 + (i / 3) * TAU;
    const s = Math.sin(t * 4.2 + i * 2.1);
    if (s > -0.5) put(g, twinkle(), it.x + Math.cos(a) * 41, y - 36 + Math.sin(a) * 36, 0, pop * (0.42 + s * 0.42));
  }
}

/** Item centred at (0, 0), for the HUD. */
export function newItemIcon(g: G, kind: number, size: number): void {
  const k = size / 68;
  put(g, itemArt(kind), 0, 28 * k, 0, k);
}

/** Bakes everything here, so that nothing has to be drawn mid-match. */
export function warmItems(): void {
  for (let kind = FIRST; kind <= MORPH; kind++) {
    itemArt(kind);
    OTHER[kind]?.[0]();
  }
  for (const bake of [halo, badHalo, rays, twinkle, fizz, drop, ...guests]) bake();
}
