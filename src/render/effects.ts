// Bursts, comic words, dust, confetti and screen shake. Everything lives in fixed pools and
// is stamped from pre-baked sprites; things leave by shrinking or breaking up, never by blur.

import { isOurs } from './cast.ts';
import { BOMB_RADIUS, DURIAN_RADIUS, ITEM_NAMES } from '../game/data.ts';
import { scaleOf } from '../game/sim.ts';
import { DURIAN, ATTACK, FREE, OUT, OVER, STUN, type Ev, type State } from '../game/types.ts';
import { C, INK_W, STICKER_W, type DrawBuffs, type Effects } from './contracts.ts';
import { bakeAll, dots, fine, inTurns, line, oval, put, sprite, type Paint, type Sprite } from './props.ts';

type G = CanvasRenderingContext2D;
type Art = () => Sprite;

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]): T => list[(Math.random() * list.length) | 0]!;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- particle art

// Particles are tiny and quick: 1.5x is sharp enough and shrinks more cleanly than 2x.
const small = (r: number, paint: Paint, ink = 3, border = 8): Art => sprite(-r, -r, r, r, paint, { ink, border, res: 1.5 });

/** A lumpy cloud: outlined as one shape although it is built from circles `[x, y, r]`. */
const cloud = (fill: string, list: readonly (readonly [number, number, number])[]): Paint => (p) => {
  p.shape(fill, (g) => {
    for (const [x, y, r] of list) {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
  });
  p.detail((g) => dots(g, fill, list.map(([x, y, r]) => [x, y, r - 1.2] as const)));
};

const puffs = ([
  [[-6, 3, 9], [6, 4, 8], [1, -5, 9]],
  [[-7, -1, 7.5], [4, 4, 9.5], [4, -6, 7]],
] as const).map((list) => small(22, (p) => {
  cloud('#FFFDF6', list)(p);
  p.detail((g) => line(g, '#D9CBE2', 2.2, (h) => h.arc(list[1]![0], list[1]![1], 4.6, 0.3, 1.9)));
}, 3, 0));

const CANDY = [C.pink, C.mung, C.sky, C.pandan, C.lilac, C.orange];

// Trail blobs have no ink on purpose: they must stay behind the fighter visually.
const trails = CANDY.map((color) => small(22, (p) => p.detail((g) => {
  dots(g, C.cream, [[-5, 3, 13], [6, 3, 12], [0, -5, 13]]);
  dots(g, color, [[-5, 3, 10], [6, 3, 9], [0, -5, 10]]);
  g.globalAlpha = 0.6;
  dots(g, '#fff', [[-4, -7, 3]]);
}), 0, 0));

const starShape = (r: number, inner: number, n = 5) => (g: G): void => {
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU - Math.PI / 2;
    g.lineTo(Math.cos(a) * (i % 2 ? inner : r), Math.sin(a) * (i % 2 ? inner : r));
  }
  g.closePath();
};

const starBit = (color: string, light: string) => small(19, (p) => {
  p.shape(color, starShape(12, 6.6));
  p.detail((g) => dots(g, light, [[-2.4, -2.6, 2]]));
});

const heart = small(19, (p) => {
  p.shape(C.pink, (g) => {
    g.moveTo(0, 11);
    g.bezierCurveTo(-18, 0, -11, -13, 0, -5);
    g.bezierCurveTo(11, -13, 18, 0, 0, 11);
    g.closePath();
  });
  p.detail((g) => dots(g, '#fff', [[-5, -3.4, 2]]));
});

const sweet = (color: string, dark: string) => small(23, (p) => {
  for (const s of [-1, 1]) {
    p.shape(dark, (g) => {
      g.moveTo(s * 7, 0);
      g.lineTo(s * 16, -7);
      g.lineTo(s * 13.5, 0);
      g.lineTo(s * 16, 7);
      g.closePath();
    });
  }
  p.shape(color, oval(0, 0, 9.5));
  p.detail((g) => {
    line(g, C.cream, 2.6, (h) => {
      h.moveTo(-3, -6);
      h.quadraticCurveTo(1, 0, -3, 6);
      h.moveTo(3.4, -6);
      h.quadraticCurveTo(7, 0, 3.4, 6);
    });
  });
});

const flower = small(19, (p) => {
  p.shape(C.cream, (g) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      g.moveTo(Math.cos(a) * 6.5 + 5, Math.sin(a) * 6.5);
      g.arc(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 5, 0, TAU);
    }
  });
  p.detail((g) => {
    dots(g, C.cream, Array.from({ length: 5 }, (_, i) =>
      [Math.cos((i / 5) * TAU) * 6.5, Math.sin((i / 5) * TAU) * 6.5, 4] as const));
    dots(g, C.orange, [[0, 0, 4]]);
  });
});

const pip = small(14, (p) => p.shape(C.cream, oval(0, 0, 6.5)));

const twinkle = (color: string) => small(19, (p) => p.shape(color, (g) => {
  g.moveTo(0, -14);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * TAU - Math.PI / 2;
    g.quadraticCurveTo(Math.cos(a - TAU / 8) * 2.6, Math.sin(a - TAU / 8) * 2.6, Math.cos(a) * 14, Math.sin(a) * 14);
  }
  g.closePath();
}), 2.6, 7);

const papers = CANDY.map((color, i) => small(12, (p) => p.shape(color, (g) => {
  if (i % 3 === 2) g.arc(0, 0, 5.4, 0, TAU);
  else if (i % 3 === 1) g.fill(new Path2D()), g.moveTo(-7, 5), g.lineTo(0, -7), g.lineTo(7, 5), g.closePath();
  else g.roundRect(-7, -4.5, 14, 9, 2);
}), 2.2, 0));

const curls = [C.red, C.blue, C.leaf].map((color) => small(18, (p) => p.tube(color, 5, [
  [-12, 4], [-9, -4], [-5, -3], [-2, 4], [2, 4], [5, -3], [9, -4], [12, 3],
], 2.4), 2.4, 0));

const streaks = [C.mung, C.pink, C.sky, C.orange].map((color) => sprite(-46, -13, 26, 13, (p) => {
  p.shape(color, (g) => {
    g.moveTo(-40, 0);
    g.quadraticCurveTo(-4, -8.5, 10, -7);
    g.arc(10, 0, 7, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(-4, 8.5, -40, 0);
    g.closePath();
  });
  p.detail((g) => line(g, '#fff', 2.6, (h) => {
    h.moveTo(-8, -1.6);
    h.lineTo(9, -2.6);
  }));
}, { ink: 3, border: 8, res: 1.5 }));

const drops = [C.mung, C.cream, C.orange].map((color) => small(15, (p) => p.shape(color, (g) => {
  g.moveTo(-10, 0);
  g.quadraticCurveTo(-2, -6, 4, -6);
  g.arc(4, 0, 6, -Math.PI / 2, Math.PI / 2);
  g.quadraticCurveTo(-2, 6, -10, 0);
  g.closePath();
}), 2.6, 0));

const thorn = small(19, (p) => {
  p.shape('#A9C243', (g) => {
    g.moveTo(0, -13);
    g.quadraticCurveTo(3, 1, 9, 8);
    g.quadraticCurveTo(0, 12, -9, 8);
    g.quadraticCurveTo(-3, 1, 0, -13);
    g.closePath();
  });
  p.detail((g) => line(g, '#E4EE9A', 2.2, (h) => {
    h.moveTo(-1, -4);
    h.lineTo(-3.4, 5);
  }));
});

const pong = ['#CFE06A', '#A9CF6B'].map((color) => small(28, cloud(color, [[-8, 4, 11], [8, 5, 10], [0, -7, 12]]), 3.4, 0));

const whiff = small(24, (p) => p.tube('#93B83F', 6.5, [
  [-3, 17], [-7, 11], [-6, 5], [1, 1], [5, -4], [4, -10], [-2, -13], [-6, -11],
], 3), 3, 0);

const gift = small(26, (p) => {
  for (const s of [-1, 1]) {
    p.shape(C.mung, (g) => {
      g.moveTo(0, 0);
      g.bezierCurveTo(s * 5, -15, s * 21, -14, s * 20, -2);
      g.bezierCurveTo(s * 19, 9, s * 7, 6, 0, 0);
      g.closePath();
    });
  }
  p.shape(C.orange, oval(0, -1, 5));
});

const shield = sprite(-34, -36, 34, 36, (p) => {
  p.shape(C.blue, (g) => {
    g.moveTo(0, -25);
    g.quadraticCurveTo(12, -17, 22, -18);
    g.bezierCurveTo(24, 4, 14, 18, 0, 25);
    g.bezierCurveTo(-14, 18, -24, 4, -22, -18);
    g.quadraticCurveTo(-12, -17, 0, -25);
    g.closePath();
  });
  p.detail((g) => {
    g.fillStyle = C.sky;
    g.beginPath();
    g.moveTo(0, -20);
    g.quadraticCurveTo(-9, -13, -18, -13.4);
    g.bezierCurveTo(-18.6, 3, -11, 14, 0, 20);
    g.closePath();
    g.fill();
    line(g, C.ink, 3, (h) => {
      h.moveTo(-9, -4);
      h.lineTo(-4, -1.4);
      h.lineTo(-9, 1.4);
      h.moveTo(9, -4);
      h.lineTo(4, -1.4);
      h.lineTo(9, 1.4);
      h.moveTo(-3, 7);
      h.lineTo(3, 7);
    });
  });
}, { ink: INK_W, border: 11 });

const flames = [1, -1].map((side) => sprite(-20, -40, 20, 10, (p) => {
  p.shape(C.orange, (g) => {
    g.moveTo(0, 3);
    g.bezierCurveTo(-15, 3, -16, -12, -9, -18);
    g.quadraticCurveTo(-8, -13, -5, -13);
    g.bezierCurveTo(-6, -22, 0, -29, side * 5, -33);
    g.bezierCurveTo(side * 3, -24, 9, -21, 11, -11);
    g.bezierCurveTo(14, -2, 9, 3, 0, 3);
    g.closePath();
  });
  p.detail((g) => {
    g.fillStyle = C.mung;
    g.beginPath();
    g.moveTo(0, 0.4);
    g.bezierCurveTo(-8, 0.4, -8, -8, -3, -11);
    g.quadraticCurveTo(-1, -15, side * 2, -18);
    g.bezierCurveTo(side * 1, -12, 7, -10, 6.4, -5);
    g.quadraticCurveTo(6, 0.4, 0, 0.4);
    g.fill();
  });
}, { ink: 3.2, border: 9 }));

const vapour = small(20, (p) => p.detail((g) => {
  dots(g, '#CDBFDB', [[-5, 3, 10], [6, 3, 9], [0, -5, 10]]);
  dots(g, '#fff', [[-5, 3, 8], [6, 3, 7], [0, -5, 8]]);
}), 0, 0);

const STARS = [starBit(C.mung, '#fff'), starBit(C.sky, '#fff')];
const TWINKLES = [twinkle('#FFF1A6'), twinkle(C.cream), twinkle('#FFC2D8')];
const SWEETS = [sweet(C.red, C.pink), sweet(C.blue, C.sky)];
const BITS = [STARS[0]!, heart, SWEETS[0]!, STARS[1]!, flower, SWEETS[1]!];
const PARTY = [...papers, ...papers, ...curls];

// ---------------------------------------------------------------- bursts

/** Three drawings played like a flip book: full, hollow, broken to pieces. */
interface Book {
  frames: readonly Art[];
}

const jitter = (i: number, seed: number) => {
  const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function burstBook(n: number, r: number, outer: string, mid: string, core: string, seed: number, res = 2): Book {
  const reach = (i: number) => 0.76 + 0.24 * jitter(i, seed);
  // Long thorns alternate with short round petals, so it reads as candy, not as a plain star.
  const flare = (k: number, reverse = false) => (g: G) => {
    const steps = n * 2;
    for (let j = 0; j <= steps; j++) {
      const i = reverse ? steps - j : j;
      const a = (i / steps) * TAU;
      const tip = i % 2 === 0;
      const d = r * k * (tip ? reach(i % steps) : 0.5);
      if (j === 0) g.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      else if (tip === reverse) g.quadraticCurveTo(Math.cos(a + (reverse ? 0.1 : -0.1)) * d * 0.94, Math.sin(a + (reverse ? 0.1 : -0.1)) * d * 0.94, Math.cos(a) * d, Math.sin(a) * d);
      else g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    g.closePath();
  };
  const pad = r + 12;
  const tiny = r < 50;
  const look = { ink: tiny ? 3.2 : INK_W, border: tiny ? 10 : STICKER_W, res };
  const art = (paint: Paint) => sprite(-pad, -pad, pad, pad, paint, look);
  return {
    frames: [
      art((p) => {
        p.shape(outer, flare(1));
        p.shape(mid, flare(0.68), 0);
        p.shape(core, flare(0.4), 0);
      }),
      art((p) => {
        p.shape(outer, (g) => {
          flare(1)(g);
          flare(tiny ? 0.46 : 0.6, true)(g);
        });
      }),
      art((p) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          p.at(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, a, () => {
            if (i % 2) p.shape(mid, oval(0, 0, r * 0.05 + 2.4));
            else {
              p.shape(outer, (g) => {
                g.moveTo(r * 0.16, 0);
                g.lineTo(0, r * 0.06 + 1.6);
                g.lineTo(-r * 0.2, 0);
                g.lineTo(0, -r * 0.06 - 1.6);
                g.closePath();
              });
            }
          });
        }
      }),
    ],
  };
}

const BURSTS: readonly (readonly Book[])[] = [
  [burstBook(7, 36, C.mung, C.cream, '#fff', 1), burstBook(7, 36, C.sky, C.cream, '#fff', 2)],
  [burstBook(9, 64, C.orange, C.mung, C.cream, 3), burstBook(9, 64, C.pink, '#FFC9DA', C.cream, 4)],
  [burstBook(12, 106, C.red, C.orange, C.mung, 5, 1.5), burstBook(12, 106, C.lilac, C.pink, C.cream, 6, 1.5)],
];

// The durian blast. Drawn at its real reach so players learn the radius.
const stink = (paint: Paint) => sprite(-200, -190, 200, 190, paint, { ink: 5.5, border: 15, res: 1.25 });
const ringOf = (n: number, d: number, r: number, seed: number) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU + seed;
  const m = 0.88 + jitter(i, seed) * 0.2;
  return [Math.cos(a) * d * m, Math.sin(a) * d * m * 0.94, r * (0.82 + jitter(i, seed + 3) * 0.32)] as const;
});
const STINK: Book = {
  frames: [
    stink((p) => {
      cloud('#C3DB5E', [...ringOf(11, 112, 46, 1), [0, 0, 110]])(p);
      p.detail((g) => {
        dots(g, '#E3EE8C', [...ringOf(8, 62, 30, 2), [0, 0, 66]]);
        // The cloud itself is disgusted.
        for (const s of [-1, 1]) {
          line(g, C.ink, 7, (h) => {
            h.moveTo(s * 42, -30);
            h.lineTo(s * 20, -16);
            h.lineTo(s * 42, -4);
          });
          g.fillStyle = '#A8C93F';
          g.beginPath();
          g.ellipse(s * 54, 14, 13, 8, 0, 0, TAU);
          g.fill();
        }
        line(g, C.ink, 6, (h) => {
          h.moveTo(-24, 22);
          h.quadraticCurveTo(-15, 12, -7, 21);
          h.quadraticCurveTo(1, 30, 9, 21);
          h.quadraticCurveTo(16, 13, 25, 22);
        });
        g.fillStyle = C.pink;
        g.strokeStyle = C.ink;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(1, 26);
        g.quadraticCurveTo(0, 47, 10, 47);
        g.quadraticCurveTo(20, 46, 19, 20);
        g.quadraticCurveTo(12, 15, 1, 26);
        g.fill();
        g.stroke();
      });
    }),
    stink((p) => {
      for (const [x, y, r] of ringOf(10, 132, 40, 4)) cloud('#C3DB5E', [[x, y, r], [x + r * 0.7, y + 6, r * 0.6], [x - r * 0.5, y - r * 0.5, r * 0.6]])(p);
    }),
    stink((p) => {
      for (const [x, y, r] of ringOf(11, 150, 20, 5)) cloud('#DDE98A', [[x, y, r], [x + r * 0.8, y + 4, r * 0.55]])(p);
    }),
  ],
};

// ---------------------------------------------------------------- comic words

const TEXTS: readonly (readonly [string, string, number])[] = [
  ['BỐP!', C.mung, 62], ['CHÁT!', C.pink, 62], ['ÚI!', C.sky, 62], ['HỰ!', C.lilac, 62], // medium
  ['BINH!', C.orange, 74], ['ĐAU!', C.red, 74], ['BỐP!', C.mung, 74], // big
  ['CỤP', C.sky, 40], ['THÚI!', '#D3E36B', 76], ['BAY MÀU!', C.pink, 92],
  ...ITEM_NAMES.map((name, i) => [name, [C.pink, '#FFD9A8', C.red, C.cream, '#D3E36B', C.lilac, C.mung, C.sky][i % 8]!, 44] as const),
  ['BÙM!', C.pandan, 100],
];
const KABOOM = TEXTS.length - 1;
const CLANG = 7;
const STINKY = 8;
const GONE = 9;
const NAMES = 10;
const FONT = '"Coiny", "Arial Rounded MT Bold", sans-serif';
const wordArt: (Sprite | null)[] = TEXTS.map(() => null);

/** Bouncy lettering: every letter gets its own tilt and height. */
function bakeWord(i: number): Sprite {
  const [text, color, size] = TEXTS[i]!;
  const font = `${size}px ${FONT}`;
  const loud = i < NAMES;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const letters = Array.from(text.normalize('NFC'));
  const widths = letters.map((ch) => probe.measureText(ch).width + (loud ? size * 0.03 : 0));
  const total = widths.reduce((a, b) => a + b, 0);
  const hw = total / 2 + 22;
  const hh = size * 0.95 + 14;
  const res = fine(2);
  const c = document.createElement('canvas');
  c.width = Math.ceil(hw * 2 * res);
  c.height = Math.ceil(hh * 2 * res);
  const g = c.getContext('2d')!;
  g.scale(res, res);
  g.translate(hw, hh);
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = g.lineCap = 'round';
  const edge = size * 0.115;
  const each = (draw: (ch: string) => void) => {
    let x = -total / 2;
    letters.forEach((ch, n) => {
      const w = widths[n]!;
      g.save();
      g.translate(x + w / 2, size * 0.36 + (loud ? (n % 2 ? 1 : -1) * size * 0.045 : 0));
      if (loud) g.rotate((n % 2 ? 1 : -1) * 0.085);
      draw(ch);
      g.restore();
      x += w;
    });
  };
  const outline = (color2: string, width: number, dy: number) => each((ch) => {
    g.strokeStyle = g.fillStyle = color2;
    g.lineWidth = width;
    g.strokeText(ch, 0, dy);
    g.fillText(ch, 0, dy);
  });
  const deep = loud ? size * 0.07 : 0; // thickness under the letters
  outline(C.cream, edge * 2 + 11, 0);
  if (deep) outline(C.cream, edge * 2 + 11, deep);
  if (deep) outline(C.ink, edge * 2, deep);
  outline(C.ink, edge * 2, 0);
  each((ch) => {
    g.fillStyle = color;
    g.fillText(ch, 0, 0);
  });
  // A paler band across the top half, like glazed sugar.
  g.globalCompositeOperation = 'source-atop';
  const gloss = document.createElement('canvas');
  gloss.width = c.width;
  gloss.height = c.height;
  const m = gloss.getContext('2d')!;
  m.setTransform(g.getTransform());
  m.font = font;
  m.textAlign = 'center';
  m.fillStyle = '#fff';
  let x = -total / 2;
  letters.forEach((ch, n) => {
    const w = widths[n]!;
    m.save();
    m.translate(x + w / 2, size * 0.36 + (loud ? (n % 2 ? 1 : -1) * size * 0.045 : 0));
    if (loud) m.rotate((n % 2 ? 1 : -1) * 0.085);
    m.fillText(ch, 0, 0);
    m.restore();
    x += w;
  });
  m.globalCompositeOperation = 'destination-in';
  m.fillRect(-hw, -hh, hw * 2, hh + size * 0.02);
  g.globalAlpha = 0.38;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(gloss, 0, 0);
  return { c, sx: 0, sy: 0, sw: c.width, sh: c.height, x: -hw, y: -hh, w: c.width / res, h: c.height / res };
}

const ALL_TEXT = TEXTS.map((w) => w[0]).join('');
let fontReady = false;

function loadFont(): void {
  if (fontReady) return;
  document.fonts.load(`40px "Coiny"`, ALL_TEXT).then((faces) => {
    if (!faces.length || fontReady) return;
    fontReady = true;
    void inTurns(TEXTS.map((_, i) => () => (wordArt[i] = bakeWord(i))));
  }, () => {});
}

function drawWord(g: G, i: number, x: number, y: number, rot: number, k: number): void {
  const s = wordArt[i];
  if (s) return put(g, s, x, y, rot, k);
  const [text, color, size] = TEXTS[i]!;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(k, k);
  g.font = `${size}px ${FONT}`;
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.strokeStyle = C.ink;
  g.lineWidth = size * 0.2;
  g.strokeText(text, 0, size * 0.36);
  g.fillStyle = color;
  g.fillText(text, 0, size * 0.36);
  g.restore();
}

// ---------------------------------------------------------------- pools

const CAP = 260;

interface Bit {
  art: Art | null; // null = free slot
  under: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  rot: number;
  vr: number;
  k: number;
  flip: number; // > 0: flutters like paper, at this rate
  aim: boolean; // keeps pointing along its velocity
  age: number; // negative while waiting to appear
  life: number;
}

interface Pop {
  book: Book | null;
  x: number;
  y: number;
  rot: number;
  k: number;
  age: number;
  life: number;
}

interface Word {
  i: number; // -1 = free
  x: number;
  y: number;
  vy: number;
  tilt: number;
  k: number;
  age: number;
  life: number;
}

interface Ring {
  color: string;
  x: number;
  y: number;
  r: number;
  w: number;
  flat: number; // vertical squash
  age: number;
  life: number; // 0 = free
}

interface Beam {
  x: number;
  y: number;
  a: number;
  age: number; // -1 = free
}

const BEAM_LIFE = 54;
const MAX_FIGHTERS = 8;

class Fx implements Effects {
  shakeX = 0;
  shakeY = 0;
  private shake = 0;
  private wave = 0;
  private slot = 0;
  private lastWord = -1;
  private hue = 0;
  private flash = 0; // ticks left
  private flashX = 0;
  private flashY = 0;
  private bits: Bit[] = Array.from({ length: CAP }, () => ({
    art: null, under: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, k: 1, flip: 0, aim: false, age: 0, life: 1,
  }));
  private pops: Pop[] = Array.from({ length: 12 }, () => ({ book: null, x: 0, y: 0, rot: 0, k: 1, age: 0, life: 1 }));
  private words: Word[] = Array.from({ length: 8 }, () => ({ i: -1, x: 0, y: 0, vy: 0, tilt: 0, k: 1, age: 0, life: 1 }));
  private rings: Ring[] = Array.from({ length: 10 }, () => ({ color: '', x: 0, y: 0, r: 0, w: 0, flat: 1, age: 0, life: 0 }));
  private beams: Beam[] = Array.from({ length: 3 }, () => ({ x: 0, y: 0, a: 0, age: -1 }));
  // Per fighter: where the last trail puff was left, and the time until the next foot dust.
  private tx = new Float64Array(MAX_FIGHTERS);
  private ty = new Float64Array(MAX_FIGHTERS);
  private step = new Float64Array(MAX_FIGHTERS);

  // ---- spawning

  private bit(art: Art, x: number, y: number, vx: number, vy: number, k: number, life: number): Bit {
    let b = this.bits[this.slot]!;
    for (let n = 0; b.art && n < CAP; n++) {
      this.slot = (this.slot + 1) % CAP;
      b = this.bits[this.slot]!;
    }
    this.slot = (this.slot + 1) % CAP;
    b.art = art;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.k = k;
    b.life = life;
    b.under = false;
    b.g = 0;
    b.drag = 0.06;
    b.rot = 0;
    b.vr = 0;
    b.flip = 0;
    b.aim = false;
    b.age = 0;
    return b;
  }

  private pop(book: Book, x: number, y: number, rot: number, k: number, life: number): void {
    let p = this.pops[0]!;
    for (const q of this.pops) {
      if (!q.book) {
        p = q;
        break;
      }
      if (q.life - q.age < p.life - p.age) p = q;
    }
    p.book = book;
    p.x = x;
    p.y = y;
    p.rot = rot;
    p.k = k;
    p.age = 0;
    p.life = life;
  }

  private hush = 0; // ticks until another hit may shout

  private word(i: number, x: number, y: number, k: number, life: number, vy = -0.7, tilt = rnd(-0.22, 0.22)): void {
    let w = this.words[0]!;
    for (const q of this.words) {
      if (q.i < 0) {
        w = q;
        break;
      }
      if (q.life - q.age < w.life - w.age) w = q;
    }
    w.i = i;
    w.x = x;
    w.y = y;
    w.vy = vy;
    w.tilt = tilt;
    w.k = k;
    w.age = 0;
    w.life = life;
  }

  private ring(color: string, x: number, y: number, r: number, w: number, life: number, flat = 1, delay = 0): void {
    let o = this.rings[0]!;
    for (const q of this.rings) {
      if (q.life === 0) {
        o = q;
        break;
      }
      if (q.life - q.age < o.life - o.age) o = q;
    }
    o.color = color;
    o.x = x;
    o.y = y;
    o.r = r;
    o.w = w;
    o.flat = flat;
    o.age = -delay;
    o.life = life;
  }

  private dust(x: number, y: number, vx: number, vy: number, k: number, life: number): Bit {
    const b = this.bit(pick(puffs), x, y, vx, vy, k, life);
    b.under = true;
    b.drag = 0.1;
    b.vr = rnd(-0.05, 0.05);
    return b;
  }

  /** Dust rolling out to both sides of (x, y). */
  private skirt(x: number, y: number, pairs: number, speed: number, k: number): void {
    for (let i = 0; i < pairs; i++) {
      for (const s of [-1, 1]) {
        const u = (i + 1) / pairs;
        this.dust(x + s * (8 + i * 5), y - 4, s * speed * (0.4 + u * 0.6), -rnd(0.3, 1.5) * (1.3 - u), k * rnd(0.75, 1.1), rnd(16, 26));
      }
    }
  }

  private confetti(x: number, y: number, n: number, a: number, spread: number, v0: number, v1: number, size = 1): void {
    for (let i = 0; i < n; i++) {
      const d = a + rnd(-spread, spread);
      const v = rnd(v0, v1);
      const b = this.bit(PARTY[i % PARTY.length]!, x, y, Math.cos(d) * v, Math.sin(d) * v, size * rnd(0.95, 1.4), rnd(44, 84));
      b.g = 0.2;
      b.drag = 0.05;
      b.vr = rnd(-0.2, 0.2);
      b.rot = rnd(0, TAU);
      b.flip = rnd(0.18, 0.36);
    }
  }

  private rumble(k: number): void {
    if (!calm.matches) this.shake = Math.min(10, Math.max(this.shake, k));
  }

  // ---- events

  add(ev: readonly Ev[], s: State): void {
    for (const e of ev) this.one(e, s);
  }

  private one(e: Ev, s: State): void {
    switch (e.t) {
      case 'hit':
        this.hit(e.x, e.y, e.k, e.dx, e.dy, isOurs(e.by) || isOurs(e.to));
        break;
      case 'ko':
        this.ko(e.x, e.y);
        break;
      case 'boom':
        if (e.cake) this.cake(e.x, e.y);
        else this.boom(e.x, e.y);
        break;
      case 'crate':
        this.open(e.x, e.y);
        break;
      case 'pick':
        this.ring([C.pink, C.orange, C.red, C.mung, C.pandan, C.lilac, C.blue][e.kind % 7]!, e.x, e.y, 62, 13, 18);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + rnd(-0.2, 0.2);
          const b = this.bit(TWINKLES[i % 3]!, e.x, e.y, Math.cos(a) * 5.5, Math.sin(a) * 5.5 - 1, rnd(0.6, 1.05), rnd(22, 36));
          b.vr = 0.08;
          b.drag = 0.09;
        }
        // The later items announce themselves with a hint banner (item-fx.ts).
        if (e.kind <= DURIAN && isOurs(e.who)) this.word(NAMES + e.kind, e.x, e.y - 74, 1, 62, -0.8, rnd(-0.06, 0.06));
        break;
      case 'splat':
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * (0.08 + (0.84 * i) / 8) + rnd(-0.12, 0.12);
          const b = this.bit(drops[i % 3]!, e.x, e.y - 3, Math.cos(a) * rnd(3, 6), Math.sin(a) * rnd(3.5, 7), rnd(0.65, 1.15), rnd(16, 26));
          b.g = 0.42;
          b.aim = true;
          b.drag = 0.02;
        }
        this.pop(BURSTS[0]![0]!, e.x, e.y - 6, rnd(0, 1), 0.72, 9);
        break;
      case 'poof':
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          this.dust(e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10, Math.cos(a) * 2.6, Math.sin(a) * 2.6 - 0.5, rnd(0.9, 1.3), rnd(18, 28)).under = false;
        }
        break;
      case 'crateland':
        this.skirt(e.x, e.y, 4, 5, 1);
        for (let i = 0; i < 5; i++) {
          const b = this.bit(TWINKLES[i % 3]!, e.x + (i - 2) * 17, e.y - rnd(26, 74), (i - 2) * rnd(0.9, 1.8), -rnd(1, 3.4), rnd(0.6, 0.9), rnd(22, 34));
          b.vr = 0.06;
        }
        break;
      case 'jump':
        this.skirt(e.x, e.y, isOurs(e.who) ? 2 : 1, 3.2, 0.78);
        break;
      case 'airjump':
        this.ring(C.cream, e.x, e.y + 2, 34, 9, 13, 0.32);
        for (let i = -1; i <= 1; i++) this.dust(e.x + i * 13, e.y + 2, i * 1.5, 1.6 - Math.abs(i) * 0.6, 0.72, rnd(13, 19));
        break;
      case 'land':
        this.skirt(e.x, e.y, isOurs(e.who) ? 2 : 1, 3.8, 0.8);
        break;
      case 'bounce':
        this.skirt(e.x, e.y, 3, 5.6, 1);
        this.ring(C.mung, e.x, e.y, 52, 9, 13, 0.3);
        for (let i = 0; i < 3; i++) this.toss(BITS[(i * 2) % BITS.length]!, e.x, e.y - 8, rnd(-2.7, -0.4), rnd(5, 8), 0.85);
        this.rumble(3);
        break;
      case 'slam':
        this.skirt(e.x, e.y, 6, 10.5, 1.35);
        this.ring(C.cream, e.x, e.y, 122, 14, 17, 0.26);
        this.ring(C.orange, e.x, e.y, 84, 10, 15, 0.26, 2);
        for (let i = 0; i < 6; i++) this.toss(BITS[i]!, e.x + (i - 2.5) * 14, e.y - 6, -Math.PI / 2 + (i - 2.5) * 0.26, rnd(6, 11), 0.95);
        this.rumble(isOurs(e.who) ? 7 : 3);
        break;
      case 'dodge': {
        const f = s.fighters[e.who];
        const vx = f?.vx ?? 0;
        const vy = f?.vy ?? 0;
        for (let i = 0; i < 5; i++) {
          this.dust(e.x + rnd(-10, 10), e.y - 10 - i * 15, -vx * rnd(0.08, 0.3), -vy * rnd(0.08, 0.3), rnd(0.65, 1), rnd(13, 21));
        }
        break;
      }
      case 'swing': {
        const f = s.fighters[e.who];
        if (!f || f.on < 0) break;
        for (let i = e.heavy ? 3 : 1; i > 0; i--) this.dust(e.x - f.face * 14, e.y - 3, -f.face * i * 1.4, -0.6, e.heavy ? 0.7 : 0.5, 15);
        break;
      }
      case 'shoot': {
        const face = s.fighters[e.who]?.face ?? 1;
        this.ring(C.mung, e.x, e.y, 26, 8, 10);
        for (let i = -1; i <= 1; i++) {
          const b = this.bit(TWINKLES[i + 1]!, e.x, e.y, face * rnd(3, 7), i * 2.6 + rnd(-0.8, 0.8), rnd(0.5, 0.85), 16);
          b.vr = 0.12;
        }
        break;
      }
      case 'respawn':
        this.ring(C.mung, e.x, e.y - 40, 92, 12, 24);
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          const b = this.bit(i % 4 ? TWINKLES[i % 3]! : BITS[i % 6]!, e.x + Math.cos(a) * 40, e.y - 44 + Math.sin(a) * 52, Math.cos(a) * 1.4, rnd(-1.6, 0.4), rnd(0.6, 1.1), rnd(34, 64));
          b.g = 0.05;
          b.vr = rnd(-0.08, 0.08);
          b.age = -(i % 6) * 2;
        }
        break;
      case 'go':
        for (const f of s.fighters) this.confetti(f.x, f.y - 100, 9, -Math.PI / 2, 1, 4, 9);
        break;
      case 'over':
        for (const f of s.fighters) {
          if (f.team === s.winner && f.act !== OUT) this.confetti(f.x, f.y - 90, 44, -Math.PI / 2, 1.1, 7, 17);
        }
        break;
    }
  }

  /** A star, heart or candy thrown at angle `a`. */
  private toss(art: Art, x: number, y: number, a: number, v: number, k: number): void {
    const b = this.bit(art, x, y, Math.cos(a) * v, Math.sin(a) * v, k, rnd(26, 42));
    b.g = 0.34;
    b.drag = 0.03;
    b.vr = rnd(-0.28, 0.28);
    b.rot = rnd(-0.5, 0.5);
  }

  /** `ours`: we dealt it or took it. Blows between others are drawn small and without a word. */
  private hit(x: number, y: number, k: number, dx: number, dy: number, ours: boolean): void {
    const a = Math.atan2(dy, dx);
    if (k === 0) {
      const b = this.bit(shield, x, y, 0, -0.4, 1, 20);
      b.drag = 0.1;
      if (!ours) return;
      for (let i = -1; i <= 1; i++) this.streak(x, y, a + Math.PI + i * 0.6, 7, 0.55, 10, 2);
      if (this.hush <= 0) {
        this.word(CLANG, x, y - 52, 1, 26);
        this.hush = 24;
      }
      return;
    }
    const lv = k < 8 ? 0 : k < 15 ? 1 : 2;
    const size = lv === 0 ? 0.72 + k * 0.045 : lv === 1 ? 0.78 + (k - 8) * 0.045 : 0.86 + Math.min(0.55, (k - 15) * 0.03);
    this.hue++;
    this.pop(BURSTS[lv]![this.hue % 2]!, x, y, rnd(0, TAU), ours ? size : size * 0.78, 11 + lv * 4);

    const speed = Math.min(24, 9 + k * 0.55);
    for (let i = 0; i < (ours ? 2 + lv * 2 : 1 + lv); i++) {
      this.streak(x, y, a + rnd(-0.32, 0.32), speed * rnd(0.6, 1.1), 0.6 + lv * 0.24, 10 + lv * 4, 14 + lv * 14);
    }
    for (let i = 0; i < (ours ? 1 + lv * 2 : lv); i++) {
      this.toss(BITS[(this.hue + i) % BITS.length]!, x, y, a + rnd(-1.15, 1.15), rnd(5, 8 + k * 0.35), 0.75 + lv * 0.14);
    }
    // Volleys land many hits in a row: one shout covers them, unless a bigger hit arrives.
    if (ours && lv > 0 && (this.hush <= 0 || (lv === 2 && this.hush < 20))) {
      this.hush = 45;
      const from = lv === 1 ? 0 : 4;
      const count = lv === 1 ? 4 : 3;
      let i = from + ((Math.random() * count) | 0);
      if (i === this.lastWord) i = from + ((i - from + 1) % count);
      this.lastWord = i;
      const side = dx >= 0 ? -1 : 1; // on the side the victim is leaving
      this.word(i, x + side * (26 + lv * 14), y - 58 - lv * 22, 0.72 + lv * 0.14, 26 + lv * 8);
    }
    if (k > 20) {
      this.ring(C.mung, x, y, 190 + Math.min(80, k * 2), 20, 18);
      this.ring(C.pink, x, y, 130, 13, 16, 1, 3);
      for (let i = 0; i < 8; i++) this.streak(x, y, (i / 8) * TAU + 0.2, 17, 0.9, 13, 50);
      if (ours && !calm.matches) {
        this.flash = 5;
        this.flashX = x;
        this.flashY = y;
      }
    }
    if (k > 9) this.rumble(ours ? (k - 6) * 0.5 : (k - 9) * 0.22);
  }

  private streak(x: number, y: number, a: number, v: number, k: number, life: number, off: number): void {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const b = this.bit(pick(streaks), x + c * off, y + s * off, c * v, s * v, k, life);
    b.rot = a;
    b.drag = 0.07;
  }

  private open(x: number, y: number): void {
    this.pop(BURSTS[1]![1]!, x, y, 0.2, 1.05, 15);
    this.ring(C.mung, x, y, 96, 13, 17);
    this.confetti(x, y - 6, 10, -Math.PI / 2, 1.5, 5, 12);
    for (let i = 0; i < 5; i++) this.toss(pip, x, y, rnd(-3, -0.14), rnd(5, 11), rnd(0.8, 1.15));
    this.toss(gift, x, y - 24, -Math.PI / 2 + rnd(-0.3, 0.3), 12, 1);
    for (let i = 0; i < 4; i++) this.dust(x, y + 24, (i - 1.5) * 2.4, -rnd(0, 1.2), 1, rnd(18, 26));
  }

  /** The rice cake goes off: leaf green, sticky white, sweets everywhere. */
  private cake(x: number, y: number): void {
    this.pop(BURSTS[2]![0]!, x, y, 0.2, 2.1, 24);
    this.pop(BURSTS[1]![1]!, x, y, 1.1, 1.5, 18);
    this.ring(C.leaf, x, y, BOMB_RADIUS + 40, 26, 24);
    this.ring(C.cream, x, y, BOMB_RADIUS - 30, 20, 20, 1, 3);
    this.ring(C.pandan, x, y, BOMB_RADIUS + 90, 12, 28, 1, 6);
    for (let i = 0; i < 12; i++) this.streak(x, y, (i / 12) * TAU + 0.13, 21, 1.1, 18, 60);
    for (let i = 0; i < 26; i++) this.toss(BITS[i % BITS.length]!, x, y, (i / 26) * TAU + rnd(-0.1, 0.1), rnd(8, 19), rnd(0.8, 1.4));
    this.word(KABOOM, x, y - 132, 1, 56, -0.5, -0.08);
    this.rumble(14);
  }

  private boom(x: number, y: number): void {
    this.pop(STINK, x, y, 0, 1, 44);
    this.ring('#E3EE8C', x, y, DURIAN_RADIUS + 50, 20, 20);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + rnd(-0.1, 0.1);
      const v = rnd(11, 19);
      const b = this.bit(thorn, x + Math.cos(a) * 40, y + Math.sin(a) * 40, Math.cos(a) * v, Math.sin(a) * v, rnd(0.8, 1.35), rnd(30, 46));
      b.g = 0.3;
      b.vr = rnd(-0.35, 0.35);
      b.rot = a + Math.PI / 2;
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd(0, TAU);
      const d = rnd(50, 150);
      const b = this.bit(i % 3 ? pong[i % 2]! : whiff, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, Math.cos(a) * 1.6, -rnd(0.6, 1.8), rnd(0.8, 1.3), rnd(46, 80));
      b.g = -0.02;
      b.age = -rnd(8, 26);
      b.vr = i % 3 ? rnd(-0.03, 0.03) : 0;
    }
    this.word(STINKY, x, y - 128, 1, 52, -0.5, -0.1);
    this.rumble(13);
  }

  private ko(x: number, y: number): void {
    const a = Math.atan2(-170 - y, -x);
    const c = Math.cos(a);
    const n = Math.sin(a);
    let beam = this.beams[0]!;
    for (const q of this.beams) if (q.age < 0 || q.age > beam.age) beam = q;
    beam.x = x;
    beam.y = y;
    beam.a = a;
    beam.age = 0;
    this.pop(BURSTS[2]![0]!, x + c * 70, y + n * 70, a, 1.9, 26);
    this.ring(C.mung, x + c * 40, y + n * 40, 300, 26, 26);
    this.ring(C.sky, x + c * 40, y + n * 40, 210, 18, 24, 1, 4);
    this.confetti(x + c * 60, y + n * 60, 30, a, 0.6, 12, 42, 1.45);
    for (let i = 0; i < 9; i++) {
      const v = rnd(12, 36);
      const d = a + rnd(-0.3, 0.3);
      const b = this.bit(BITS[i % 6]!, x + c * 60, y + n * 60, Math.cos(d) * v, Math.sin(d) * v, rnd(1.3, 1.9), rnd(44, 72));
      b.drag = 0.055;
      b.g = 0.16;
      b.vr = rnd(-0.2, 0.2);
    }
    this.word(GONE, x + c * 330, y + n * 330, 1, 64, -0.3, rnd(-0.14, 0.14));
    this.rumble(14);
  }

  // ---- time

  update(dt: number, s: State): void {
    this.hush -= dt;
    for (const b of this.bits) {
      if (!b.art) continue;
      b.age += dt;
      if (b.age < 0) continue;
      if (b.age >= b.life) {
        b.art = null;
        continue;
      }
      const drag = Math.max(0, 1 - b.drag * dt);
      b.vx *= drag;
      b.vy = b.vy * drag + b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot = b.aim ? Math.atan2(b.vy, b.vx) : b.rot + b.vr * dt;
    }
    for (const p of this.pops) if (p.book && (p.age += dt) >= p.life) p.book = null;
    for (const r of this.rings) if (r.life > 0 && (r.age += dt) >= r.life) r.life = 0;
    for (const b of this.beams) if (b.age >= 0 && (b.age += dt) >= BEAM_LIFE) b.age = -1;
    for (const w of this.words) {
      if (w.i < 0) continue;
      w.age += dt;
      w.y += w.vy * dt;
      if (w.age >= w.life) w.i = -1;
    }
    this.flash = Math.max(0, this.flash - dt);

    this.wave += dt;
    this.shake *= Math.pow(0.87, dt);
    if (this.shake < 0.25) this.shake = 0;
    this.shakeX = this.shake * Math.sin(this.wave * 2.1);
    this.shakeY = this.shake * 0.8 * Math.sin(this.wave * 2.9 + 1);

    this.follow(dt, s);
  }

  /** Trails and foot dust that depend on what the fighters are doing. */
  private follow(dt: number, s: State): void {
    const n = Math.min(MAX_FIGHTERS, s.fighters.length);
    for (let i = 0; i < n; i++) {
      const f = s.fighters[i]!;
      const x = f.x;
      const y = f.y - 42;
      if (f.act === STUN && f.vx * f.vx + f.vy * f.vy > 169) {
        const gx = x - this.tx[i]!;
        const gy = y - this.ty[i]!;
        const gap = Math.sqrt(gx * gx + gy * gy);
        const count = gap > 260 ? 0 : Math.floor(gap / 21);
        for (let j = 1; j <= count; j++) {
          const u = (j * 21) / gap;
          const art = trails[this.hue++ % trails.length]!;
          const b = this.bit(art, this.tx[i]! + gx * u + rnd(-5, 5), this.ty[i]! + gy * u + rnd(-5, 5), 0, -0.25, rnd(1.05, 1.45), rnd(26, 36));
          b.under = true;
          b.vr = rnd(-0.03, 0.03);
        }
        if (count > 0) {
          const u = (count * 21) / gap;
          this.tx[i]! += gx * u;
          this.ty[i]! += gy * u;
        } else if (gap > 260) {
          this.tx[i] = x;
          this.ty[i] = y;
        }
      } else {
        this.tx[i] = x;
        this.ty[i] = y;
      }
      if (f.on >= 0 && (f.act === FREE || f.act === ATTACK) && Math.abs(f.vx) > 4.5 && f.stop === 0) {
        this.step[i]! -= dt;
        if (this.step[i]! <= 0) {
          this.step[i] = f.chiliT > 0 ? 5 : rnd(9, 15);
          const back = f.vx > 0 ? -1 : 1;
          this.dust(f.x + back * 14, f.y - 3, back * 0.8, -rnd(0.3, 0.9), rnd(0.42, 0.62), rnd(14, 20));
        }
      } else this.step[i] = 3;
    }
    // Paper keeps raining on the winner.
    if (s.phase === OVER && s.phaseT < 420 && Math.random() < 0.3 * dt) {
      const b = this.bit(pick(PARTY), rnd(-620, 620), rnd(-640, -520), rnd(-1, 1), 2, rnd(1, 1.4), 170);
      b.g = 0.05;
      b.drag = 0.02;
      b.vr = rnd(-0.1, 0.1);
      b.flip = rnd(0.12, 0.25);
    }
  }

  // ---- drawing

  under(g: G): void {
    this.drawBits(g, true);
  }

  over(g: G): void {
    if (this.flash > 0) {
      g.fillStyle = this.flash > 2.5 ? 'rgba(255,249,239,0.65)' : 'rgba(255,221,107,0.4)';
      g.beginPath();
      g.arc(this.flashX, this.flashY, 330 - this.flash * 22, 0, TAU);
      g.fill();
    }
    for (const b of this.beams) if (b.age >= 0) this.drawBeam(g, b);
    for (const r of this.rings) if (r.life > 0 && r.age >= 0) drawRing(g, r);
    for (const p of this.pops) {
      if (!p.book) continue;
      const u = p.age / p.life;
      const frame = u < 0.42 ? 0 : u < 0.7 ? 1 : 2;
      const grow = p.age < 3 ? 0.55 + 0.18 * p.age : 1.09 + u * 0.16;
      put(g, p.book.frames[frame]!(), p.x, p.y, p.rot, p.k * grow);
    }
    this.drawBits(g, false);
    for (const w of this.words) {
      if (w.i < 0) continue;
      // Overshoot, settle with a wobble, then get sucked away.
      const a = w.age;
      const left = w.life - a;
      const grow = a < 4 ? 0.3 + a * 0.24 : 1 + 0.26 * Math.exp(-(a - 4) / 4) * Math.cos((a - 4) * 0.75);
      const k = w.k * grow * (left < 6 ? Math.max(0.02, left / 6) : 1);
      drawWord(g, w.i, w.x, w.y, w.tilt * (1 + 0.5 * Math.exp(-a / 7) * Math.cos(a * 0.9)), k);
    }
  }

  private drawBits(g: G, under: boolean): void {
    // One setTransform per particle instead of a save/restore pair with three calls between.
    const m = g.getTransform();
    const { a, b: b1, c, d, e, f: f1 } = m;
    for (const b of this.bits) {
      if (!b.art || b.under !== under || b.age < 0) continue;
      const u = b.age / b.life;
      const k = b.k * Math.min(1, 0.45 + b.age * 0.14) * (u > 0.55 ? (1 - u) / 0.45 : 1);
      if (k < 0.04) continue;
      const s = b.art();
      const flap = b.flip > 0 ? Math.cos(b.age * b.flip) : 1;
      const ky = k * (Math.abs(flap) < 0.15 ? 0.15 : flap);
      const cos = Math.cos(b.rot);
      const sin = Math.sin(b.rot);
      g.setTransform(
        (a * cos + c * sin) * k, (b1 * cos + d * sin) * k, (c * cos - a * sin) * ky, (d * cos - b1 * sin) * ky,
        a * b.x + c * b.y + e, b1 * b.x + d * b.y + f1,
      );
      g.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
    }
    g.setTransform(m);
  }

  private drawBeam(g: G, b: Beam): void {
    const u = b.age / BEAM_LIFE;
    const out = 1 - Math.pow(1 - Math.min(1, b.age / 11), 3);
    const len = 300 + 760 * out;
    const wide = (b.age < 5 ? 0.4 + b.age * 0.15 : 1.12 - 0.12 * Math.min(1, (b.age - 5) / 5)) * (u > 0.5 ? Math.pow((1 - u) / 0.5, 0.8) : 1);
    if (wide < 0.03) return;
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.a);
    g.lineJoin = 'round';
    for (let i = 0; i < BANDS.length; i++) {
      const [color, half, cut] = BANDS[i]!;
      jet(g, len - cut, half * wide, b.age * 0.42);
      if (i === 0) {
        g.strokeStyle = C.cream;
        g.lineWidth = 34;
        g.stroke();
        g.strokeStyle = C.ink;
        g.lineWidth = 14;
        g.stroke();
      }
      g.fillStyle = color;
      g.fill();
    }
    g.restore();
  }

  clear(): void {
    for (const b of this.bits) b.art = null;
    for (const p of this.pops) p.book = null;
    for (const w of this.words) w.i = -1;
    for (const r of this.rings) r.life = 0;
    for (const b of this.beams) b.age = -1;
    this.shake = this.shakeX = this.shakeY = this.flash = 0;
  }
}

// Stripes of the KO jet, outside in: colour, half width, distance cut from the tip.
const BANDS: readonly (readonly [string, number, number])[] = [
  [C.pink, 105, 24], [C.mung, 80, 110], [C.sky, 55, 210], [C.cream, 28, 330],
];

/** Wavy flame-like jet along +x, starting behind the origin. */
function jet(g: G, len: number, half: number, phase: number): void {
  const N = 16;
  const at = (i: number) => {
    const u = i / N;
    return half * Math.pow(1 - u, 0.6) * (0.72 + 0.28 * Math.min(1, u * 5)) * (1 + 0.13 * Math.sin(u * 17 - phase));
  };
  g.beginPath();
  g.moveTo(-90, -half * 0.7);
  for (let i = 0; i <= N; i++) g.lineTo((i / N) * len, -at(i));
  for (let i = N; i >= 0; i--) g.lineTo((i / N) * len, at(i));
  g.lineTo(-90, half * 0.7);
  g.closePath();
}

function drawRing(g: G, r: Ring): void {
  const u = r.age / r.life;
  const e = 1 - (1 - u) * (1 - u) * (1 - u);
  const w = r.w * (1 - u);
  if (w < 0.6) return;
  g.beginPath();
  g.ellipse(r.x, r.y, r.r * (0.2 + 0.8 * e), r.r * (0.2 + 0.8 * e) * r.flat, 0, 0, TAU);
  g.strokeStyle = C.ink;
  g.lineWidth = w + 7 * (1 - u * 0.5);
  g.stroke();
  g.strokeStyle = r.color;
  g.lineWidth = w;
  g.stroke();
}

export function createEffects(): Effects {
  void bakeAll();
  loadFont();
  return new Fx();
}

// ---------------------------------------------------------------- power-up auras

const fading = (ticks: number): boolean => ticks < 90 && Math.floor(ticks / 7) % 2 === 0;

export const drawBuffs: DrawBuffs = (g, f, t, front) => {
  if (f.inv <= 0 && f.chiliT <= 0 && f.bunT <= 0) return;
  const k = scaleOf(f);
  const was = g.globalAlpha;

  if (f.chiliT > 0) {
    if (fading(f.chiliT)) g.globalAlpha = was * 0.3;
    // Three flames behind the feet, two smaller ones in front.
    const n = front ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const x = (front ? (i ? 25 : -25) : (i - 1) * 30) * k;
      const lick = Math.sin(t * 13 + i * 2.1 + (front ? 1 : 0));
      const art = flames[Math.floor(t * 9 + i) % 2]!();
      const size = (front ? 0.6 : 1.3) * k;
      put(g, art, x, (front ? 4 : 2) * k, Math.sign(x) * 0.2 - f.vx * 0.035, size, size * (1 + lick * 0.13));
    }
    if (front) {
      for (let i = 0; i < 2; i++) {
        const u = (t * 1.5 + i * 0.5) % 1;
        put(g, STARS[0]!(), (i ? 34 : -34) * k + Math.sin(u * 7 + i) * 4, (-20 - u * 46) * k, u * 3, 0.42 * Math.sin(u * Math.PI) + 0.01);
      }
    }
    g.globalAlpha = was;
  }

  if (f.bunT > 0) {
    if (fading(f.bunT)) g.globalAlpha = was * 0.3;
    const n = front ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const u = (t * 0.62 + i / n + (front ? 0.13 : 0)) % 1;
      const x = (front ? (i ? 30 : -30) : (i - 1.5) * 21) * k;
      put(g, vapour(), x + Math.sin(u * 6 + i * 2) * 6, (front ? -14 : -66) * k - u * 44 * k, 0, (front ? 0.55 : 0.85) * k * Math.sin(u * Math.PI) + 0.01);
    }
    g.globalAlpha = was;
  }

  if (f.inv > 0) {
    if (fading(f.inv)) g.globalAlpha = was * 0.3;
    for (let i = 0; i < 7; i++) {
      const a = t * 1.7 + (i / 7) * TAU;
      const depth = Math.sin(a);
      if (depth > 0 !== front) continue;
      const art = i % 2 ? TWINKLES[0]!() : STARS[(i >> 1) % 2]!();
      put(g, art, Math.cos(a) * 54 * k, (-44 + depth * 15) * k, Math.sin(t * 3 + i) * 0.3, 0.78 + depth * 0.17);
    }
    g.globalAlpha = was;
  }
};
