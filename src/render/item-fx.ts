// What the new items do to the fight, made visible: statuses read straight from the state every
// frame, one-off events from small fixed pools. Sprites come from the props.ts baker.

import { cast, castNo } from './cast.ts';
import { usingTouch } from '../touch.ts';
import {
  BAND_LENGTH, BOMB_RADIUS, BOMB_TICKS, EVENT_WARNING, MAP_NAMES, OIL_TICKS, SWAP_TICKS, TINY_TICKS, WIND_TICKS,
} from '../game/data.ts';
import { isUp, scaleOf } from '../game/sim.ts';
import {
  BAND, BOMB, KNIFE, LEMON, LIXI, MAGNET, MARBLES, MASK, MIRROR, MIX, OIL, ROOSTER, SPEAKER, TAPE, TICKET, VINYL,
  type Ev, type Fighter, type State,
} from '../game/types.ts';
import { C, type FxLayer, type Pen } from './contracts.ts';
import { gleam, itemArt, newItemIcon, ricecake } from './items-new.ts';
import { bake, dots, line, oval, put, sprite, type Paint, type Sprite } from './props.ts';

type G = CanvasRenderingContext2D;
type Art = () => Sprite;

const TAU = Math.PI * 2;
const PLUM = '#5B3A73';
const AMBER = '#FFCB3D';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (u: number) => u * u * (3 - 2 * u);
const out3 = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u);
/** Overshoot, then settle: the pop used by everything that appears. */
const popIn = (age: number) => (age < 4 ? 0.3 + age * 0.23 : 1 + 0.22 * Math.exp(-(age - 4) / 4) * Math.cos((age - 4) * 0.75));
/** Blinks during the last 90 ticks. */
const fading = (ticks: number) => ticks < 90 && Math.floor(ticks / 7) % 2 === 0;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

function fill(g: G, color: string, path: (g: G) => void): void {
  g.fillStyle = color;
  g.beginPath();
  path(g);
  g.fill();
}

// ---------------------------------------------------------------- small art

const bit = (r: number, paint: Paint, ink = 3, border = 8): Art => sprite(-r, -r, r, r, paint, { ink, border, res: 1.5 });

const keycap = (glyph: string): Art => sprite(-20, -20, 20, 20, (p) => {
  p.shape('#C9B4E2', (g) => g.roundRect(-13, -12, 26, 26, 7));
  p.detail((g) => {
    fill(g, C.cream, (h) => h.roundRect(-11, -10.4, 22, 18.4, 5));
    g.lineWidth = 3.6;
    g.strokeStyle = C.ink;
    g.stroke(new Path2D(glyph));
  });
}, { ink: 3.2, border: 7 });
const arrow = (color: string): Art => sprite(-20, -20, 20, 20, (p) => p.shape(color, (g) => {
  g.moveTo(-12, -5);
  g.lineTo(0, -5);
  g.lineTo(0, -12.5);
  g.lineTo(13, 0);
  g.lineTo(0, 12.5);
  g.lineTo(0, 5);
  g.lineTo(-12, 5);
  g.closePath();
}), { ink: 3.4, border: 7 });
// J, K and L are the attack, special and dodge keys.
const SCRAMBLE: readonly Art[] = [
  arrow(C.pink), keycap('M3-7L3 1Q3 5-1 5Q-4.6 5-5 1.6'), arrow(C.sky), keycap('M-4-7L-4 5M5-7L-4 0M0-2.4L5.4 5'),
  arrow(C.mung), keycap('M-4-7L-4 4.6L5 4.6'),
];

const flag = (g: G) => {
  g.moveTo(3, -16);
  g.quadraticCurveTo(6, -8, 15, -7);
  g.quadraticCurveTo(15, -1, 11, 3);
  g.quadraticCurveTo(10, -3, 3, -4);
  g.closePath();
};
const note = (color: string): Art => sprite(-22, -26, 24, 22, (p) => {
  p.shape(color, flag, 2.8);
  p.tube(color, 6, [[4, 8], [4, -14]], 2.8);
  p.shape(color, oval(-2, 9, 8, 6.4, -0.3), 2.8);
  p.detail((g) => {
    dots(g, C.ink, [[-4.6, 8.8, 1.3], [0.8, 7.6, 1.3]]);
    line(g, C.ink, 1.4, (h) => h.arc(-1.6, 9.4, 1.9, 0.1, Math.PI - 0.4));
  });
}, { ink: 2.8, border: 7 });
const twin = (color: string): Art => sprite(-26, -26, 28, 22, (p) => {
  p.tube(color, 5.4, [[-7, 10], [-7, -13]], 2.8);
  p.tube(color, 5.4, [[14, 6], [14, -17]], 2.8);
  p.shape(color, (g) => {
    g.moveTo(-9, -16);
    g.lineTo(16, -20);
    g.lineTo(16, -12);
    g.lineTo(-9, -8);
    g.closePath();
  }, 2.8);
  for (const [x, y] of [[-12, 11], [9, 7]] as const) p.shape(color, oval(x, y, 7, 5.6, -0.3), 2.8);
}, { ink: 2.8, border: 7 });
const droop = (color: string, tear: string): Art => sprite(-26, -30, 28, 24, (p) => {
  // Wilted: wobbly stem, limp flag, a head that has given up.
  p.shape(color, (g) => {
    g.moveTo(5, -20);
    g.bezierCurveTo(16, -22, 19, -10, 16, 3);
    g.quadraticCurveTo(12, 5, 11, 0);
    g.bezierCurveTo(12, -8, 9, -12, 4, -11);
    g.closePath();
  }, 2.8);
  p.tube(color, 6, Array.from({ length: 12 }, (_, i) => [5 + Math.sin(i * 0.62) * 3.4, 9 - i * 2.5] as const), 2.8);
  p.shape(color, oval(-3, 10, 11, 8.4, -0.15), 2.8);
  p.detail((g) => {
    line(g, C.ink, 2, (h) => {
      h.moveTo(-10, 7);
      h.lineTo(-5.4, 8.6);
      h.moveTo(-0.6, 8.4);
      h.lineTo(4, 6.2);
      h.moveTo(0.2, 14.8);
      h.arc(-2.4, 15.4, 2.6, -0.3, Math.PI + 0.3, true);
    });
    dots(g, tear, [[-9.4, 12, 2]]);
  });
}, { ink: 2.8, border: 7 });
const NOTES = [note(C.pink), twin(C.mung), note(C.sky), twin(C.pandan), note(C.orange)];
const SAD_NOTES = [droop(C.lilac, '#fff'), droop('#9FC3DA', '#fff'), droop('#E3B9CB', C.sky)];

const headCake = sprite(-46, -72, 46, 10, (p) => ricecake(p, true, false));
const hotCake = sprite(-46, -72, 46, 10, (p) => ricecake(p, true, true));

const discoBall = sprite(-26, -44, 26, 26, (p) => {
  p.tube(C.cream, 4, [[0, -40], [0, -14]], 2.4);
  p.shape(C.lilac, oval(0, 0, 17));
  p.detail((g) => {
    g.beginPath();
    g.arc(0, 0, 15.4, 0, TAU);
    g.clip();
    const tiles = [C.sky, C.pink, C.cream, C.mung, '#E6D3FA'];
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) fill(g, tiles[(r * 2 + c + 12) % 5]!, (h) => h.rect(c * 7.4 * Math.cos(r * 0.4) - 3, r * 7 - 3, 6 * Math.cos(r * 0.4), 5.8));
    dots(g, '#fff', [[-6, -7, 2.4]]);
  });
});

const spark = (color: string): Art => bit(17, (p) => p.shape(color, gleam(0, 0, 13)), 2.6, 7);
const SPARKS = [spark('#FFF1A6'), spark(C.cream), spark('#C9F0FB')];

const goo = sprite(-52, -26, 52, 16, (p) => {
  p.shape(C.pink, (g) => {
    g.moveTo(-42, 4);
    g.bezierCurveTo(-40, -7, -28, -5, -24, -4);
    g.quadraticCurveTo(-18, -16, -15, -3);
    g.quadraticCurveTo(0, -8, 12, -4);
    g.quadraticCurveTo(16, -20, 21, -4);
    g.bezierCurveTo(32, -7, 42, -4, 42, 4);
    g.bezierCurveTo(36, 11, 20, 8, 8, 10);
    g.bezierCurveTo(-8, 8, -34, 12, -42, 4);
    g.closePath();
  });
  p.detail((g) => {
    line(g, '#FFC9DA', 3, (h) => {
      h.moveTo(-32, 0.6);
      h.quadraticCurveTo(-24, -1.4, -14, 1);
      h.moveTo(16, 0.6);
      h.lineTo(26, 0);
    });
    dots(g, '#E0568B', [[2, 3.6, 2.4], [33, 3, 1.8], [-22, 5.4, 1.6]]);
  });
}, { ink: 3.6, border: 8 });

const snail = sprite(-36, -48, 40, 12, (p) => {
  p.tube('#FFE0A8', 5, [[20, -18], [21, -34]], 3);
  p.tube('#FFE0A8', 5, [[26, -18], [32, -32]], 3);
  p.shape('#FFE0A8', (g) => {
    g.moveTo(-28, 0);
    g.quadraticCurveTo(-24, -9, -10, -9);
    g.lineTo(10, -10);
    g.bezierCurveTo(12, -26, 34, -25, 33, -10);
    g.bezierCurveTo(33, 0, 24, 1, 12, 1);
    g.lineTo(-24, 1);
    g.closePath();
  });
  for (const [x, y] of [[21, -36], [32, -34]] as const) p.shape('#fff', oval(x, y, 4.6), 2.8);
  p.shape(C.lilac, oval(-6, -19, 17));
  p.detail((g) => {
    line(g, '#8E5FD0', 3.4, (h) => {
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        h.lineTo(-6 + Math.cos(u * 13.5) * 13 * u, -19 + Math.sin(u * 13.5) * 13 * u);
      }
    });
    // Eyes nearly shut, mouth wide open.
    line(g, C.ink, 2, (h) => {
      h.moveTo(18.4, -35.6);
      h.lineTo(23.6, -35.6);
      h.moveTo(29.4, -33.6);
      h.lineTo(34.6, -33.6);
    });
    fill(g, C.ink, oval(26, -10, 4.4, 5.6));
    dots(g, C.red, [[26, -7.4, 2.8]]);
    dots(g, '#FFB0B8', [[17, -9, 2.6]]);
  });
}, { ink: 3.4, border: 9 });
const zed = bit(14, (p) => p.tube('#E2CEFA', 7.4, [[-6, -6], [6, -6], [-6, 6], [6, 6]], 4), 3, 6);

const wave = (color: string): Art => sprite(20, -46, 78, 46, (p) => {
  const arc: [number, number][] = [];
  for (let i = -6; i <= 6; i++) arc.push([Math.cos(i * 0.095) * 64, Math.sin(i * 0.095) * 64]);
  p.tube(color, 9, arc, 3.6);
}, { ink: 3.6, border: 7, res: 1.5 });
const WAVES = [wave(C.red), wave(C.sky)];

const bubble = sprite(-76, -76, 76, 76, (p) => p.detail((g) => {
  g.globalAlpha = 0.2;
  dots(g, C.sky, [[0, 0, 66]]);
  g.globalAlpha = 0.4;
  fill(g, '#fff', (h) => {
    h.arc(0, 0, 63, 2.4, 5.2);
    h.quadraticCurveTo(-59, -51, -46.5, 42.5);
  });
  g.globalAlpha = 1;
  const rim = (color: string, w: number) => line(g, color, w, (h) => h.arc(0, 0, 66, 0, TAU));
  rim(C.cream, 13);
  rim(C.ink, 8.6);
  rim(C.red, 4.6);
  line(g, '#fff', 6, (h) => {
    h.arc(0, 0, 53, 3.5, 4.3);
    h.moveTo(Math.cos(4.6) * 53, Math.sin(4.6) * 53);
    h.arc(0, 0, 53, 4.6, 4.72);
  });
  line(g, '#fff', 4, (h) => h.arc(0, 0, 54, 0.4, 1));
}), { border: 0, res: 1.5 });
const star = sprite(-24, -24, 24, 24, (p) => p.shape('#FFFBE6', gleam(0, 0, 19)), { ink: 3, border: 8 });

// Seamless strip of scallion oil, laid over the edge of a platform.
const TILE = 240;
const oilTile = sprite(0, -8, TILE, 14, (p) => p.detail((g) => {
  const edge = (h: G) => {
    for (let x = 0; x <= TILE; x += 4) h.lineTo(x, 5 + Math.sin((x / TILE) * TAU * 5) * 1.6 + Math.sin((x / TILE) * TAU * 3 + 1) * 2.4);
  };
  fill(g, AMBER, (h) => {
    h.moveTo(0, -3);
    edge(h);
    h.lineTo(TILE, -3);
  });
  g.lineCap = 'butt';
  line(g, '#D98A2B', 2.4, edge);
  line(g, '#FFF3B8', 2.6, (h) => {
    h.moveTo(0, -2.4);
    h.lineTo(TILE, -2.4);
  });
  for (let i = 0; i < 17; i++) {
    const x = 8 + i * 13.8 + Math.sin(i * 5.1) * 4;
    const y = 0.4 + Math.sin(i * 2.3) * 2;
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(i * 7.7) * 0.7);
    if (i % 3 === 2) fill(g, C.pandan, (h) => h.roundRect(-5, -1.5, 10, 3, 1.5));
    else {
      fill(g, C.leaf, oval(0, 0, 4.2, 2.7));
      fill(g, '#E2F6B4', oval(0, 0, 2, 1.1));
    }
    g.restore();
  }
}), { border: 0 });
const shine = sprite(-24, -4, 24, 4, (p) => p.detail((g) => {
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(-21, -2, 30, 4, 2);
  g.roundRect(13, -2, 7, 4, 2);
  g.fill();
}), { border: 0 });
const drip = bit(12, (p) => p.shape(AMBER, (g) => {
  g.moveTo(0, -8);
  g.bezierCurveTo(8, 1, 6, 7, 0, 7);
  g.bezierCurveTo(-6, 7, -8, 1, 0, -8);
  g.closePath();
}), 2.6, 0);

const gust = sprite(-104, -32, 60, 14, (p) => p.detail((g) => {
  const curl = (h: G) => {
    h.moveTo(-96, 4);
    h.quadraticCurveTo(-30, -5, 26, 1);
    h.bezierCurveTo(56, 3, 56, -26, 34, -24);
    h.bezierCurveTo(20, -22, 24, -8, 35, -11);
  };
  line(g, '#6FBFDD', 7.6, curl);
  line(g, C.cream, 4, curl);
}), { border: 0, res: 1.5 });
const leaf = (color: string, vein: string): Art => bit(21, (p) => {
  p.shape(color, (g) => {
    g.moveTo(-15, 5);
    g.quadraticCurveTo(-8, -13, 14, -7);
    g.quadraticCurveTo(8, 12, -15, 5);
    g.closePath();
  });
  p.detail((g) => line(g, vein, 2, (h) => {
    h.moveTo(-11, 3.4);
    h.quadraticCurveTo(0, 0, 9, -5);
  }));
}, 3, 7);
const LEAVES = [leaf(C.pandan, C.leaf), leaf(C.mung, C.orange), leaf(C.leaf, C.pandan)];
const palmHat = sprite(-46, -36, 46, 34, (p) => {
  p.tube(C.pink, 4, [[-18, 8], [0, 34], [18, 8]], 2.8);
  p.shape('#F6D9A0', (g) => {
    g.moveTo(-36, 10);
    g.quadraticCurveTo(-12, -8, 0, -26);
    g.quadraticCurveTo(12, -8, 36, 10);
    g.quadraticCurveTo(0, 20, -36, 10);
    g.closePath();
  });
  p.detail((g) => {
    line(g, '#D7AC63', 2, (h) => {
      h.moveTo(-9, -12);
      h.quadraticCurveTo(0, -8, 9, -12);
      h.moveTo(-18, -3);
      h.quadraticCurveTo(0, 4, 18, -3);
      h.moveTo(-27, 4.6);
      h.quadraticCurveTo(0, 13, 27, 4.6);
    });
  });
}, { ink: 3.6, border: 10 });

const swirl = sprite(-62, -62, 62, 62, (p) => {
  for (const [turn, color] of [[0, C.lilac], [Math.PI, C.pink]] as const) {
    p.at(0, 0, turn, () => p.shape(color, (g) => {
      const N = 22;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        g.lineTo(Math.cos(u * 4.6) * 50 * u, Math.sin(u * 4.6) * 50 * u);
      }
      for (let i = N; i >= 0; i--) {
        const u = i / N;
        g.lineTo(Math.cos(u * 4.6 - 1.3 * (1 - u * 0.5)) * 46 * u, Math.sin(u * 4.6 - 1.3 * (1 - u * 0.5)) * 46 * u);
      }
      g.closePath();
    }));
  }
  p.shape(C.mung, oval(0, 0, 7));
}, { ink: 3.6, border: 7, res: 1.5 });

const hoop = sprite(-56, -56, 56, 56, (p) => {
  p.tube(C.sky, 9, Array.from({ length: 41 }, (_, i) => [Math.cos((i / 40) * TAU) * 44, Math.sin((i / 40) * TAU) * 44] as const), 4);
}, { ink: 4, border: 0, res: 1.5 });

const crumb = (color: string, top: string): Art => bit(16, (p) => {
  p.shape(color, (g) => {
    g.moveTo(-9, -5);
    g.lineTo(3, -9);
    g.lineTo(10, -2);
    g.lineTo(7, 7);
    g.lineTo(-5, 9);
    g.closePath();
  });
  p.detail((g) => fill(g, top, (h) => h.fill(new Path2D('M-7-4.4L2.6-7.4L8-2.2L-6 1Z'))));
}, 3, 6);
const CRUMBS = [crumb(C.pandan, '#C4EBA2'), crumb(C.mung, '#FFF0B0'), crumb('#FFF3DC', '#fff')];
const shard = bit(13, (p) => p.shape(C.sky, (g) => {
  g.moveTo(-7, 6);
  g.lineTo(1, -9);
  g.lineTo(8, 5);
  g.closePath();
}), 2.6, 5);
const plume = (color: string): Art => bit(20, (p) => {
  p.shape(color, (g) => {
    g.moveTo(-14, 3);
    g.quadraticCurveTo(0, -12, 14, -3);
    g.quadraticCurveTo(2, 8, -14, 3);
    g.closePath();
  });
  p.detail((g) => line(g, C.cream, 2, (h) => {
    h.moveTo(-9, 2);
    h.lineTo(7, -2);
  }));
}, 3, 6);
const PLUMES = [plume(C.red), plume(C.orange), plume(C.mung)];
const puff = bit(22, (p) => {
  p.shape(C.cream, (g) => {
    for (const [x, y, r] of [[-6, 3, 9], [6, 4, 8], [1, -5, 9]] as const) {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
  });
  p.detail((g) => dots(g, C.cream, [[-6, 3, 7.8], [6, 4, 6.8], [1, -5, 7.8]]));
}, 3, 0);

// ---------------------------------------------------------------- large art

// Blade down with an upright face on the handle; the tip is at (0, 0).
const bigKnife = sprite(-66, -410, 66, 16, (p) => {
  p.shape('#E4F4FA', (g) => {
    g.moveTo(-42, -236);
    g.lineTo(-42, -4);
    g.quadraticCurveTo(-40, 4, -32, 0);
    g.bezierCurveTo(20, -30, 46, -120, 42, -236);
    g.closePath();
  });
  p.detail((g) => {
    fill(g, '#BFE0EE', (h) => {
      h.moveTo(20, -232);
      h.lineTo(20, -112);
      h.quadraticCurveTo(36, -160, 34, -232);
    });
    line(g, '#fff', 11, (h) => {
      h.moveTo(-26, -204);
      h.lineTo(-26, -70);
      h.moveTo(-26, -46);
      h.lineTo(-26, -40);
    });
  });
  p.shape(C.pink, (g) => {
    g.moveTo(-42, -246);
    g.lineTo(42, -246);
    g.quadraticCurveTo(54, -310, 46, -352);
    g.quadraticCurveTo(38, -394, 0, -394);
    g.quadraticCurveTo(-38, -394, -46, -352);
    g.quadraticCurveTo(-54, -310, -42, -246);
    g.closePath();
  });
  p.shape(C.mung, (g) => g.roundRect(-54, -262, 108, 36, 15));
  p.detail((g) => {
    dots(g, '#FFC9DA', [[0, -376, 7], [-32, -302, 10], [32, -302, 10]]);
    // Very determined.
    dots(g, C.ink, [[-19, -326, 12], [19, -326, 12]]);
    dots(g, '#fff', [[-15, -331, 4.6], [23, -331, 4.6]]);
    line(g, C.ink, 7, (h) => {
      h.moveTo(-34, -352);
      h.lineTo(-10, -343);
      h.moveTo(34, -352);
      h.lineTo(10, -343);
    });
    fill(g, C.ink, (h) => {
      h.moveTo(-15, -309);
      h.lineTo(15, -309);
      h.quadraticCurveTo(12, -280, 0, -280);
      h.quadraticCurveTo(-12, -280, -15, -309);
    });
    dots(g, C.red, [[0, -289, 6.4]]);
  });
}, { ink: 7, border: 20, res: 1.25 });

const crower = sprite(-150, -270, 170, 20, (p) => {
  // A round sun behind, like the picture on a school notebook.
  p.shape(C.mung, (g) => {
    for (let i = 0; i <= 32; i++) {
      const r = i % 2 ? 104 : 124;
      g.lineTo(-4 + Math.cos((i / 32) * TAU) * r, -124 + Math.sin((i / 32) * TAU) * r);
    }
    g.closePath();
  });
  p.detail((g) => dots(g, '#FFEFA8', [[-4, -124, 84]]));
  p.shape(C.red, (g) => {
    g.moveTo(22, -214);
    g.bezierCurveTo(10, -236, 28, -250, 38, -234);
    g.bezierCurveTo(42, -258, 66, -254, 62, -234);
    g.bezierCurveTo(80, -244, 86, -226, 70, -208);
    g.closePath();
  }, 5);
  p.shape(C.orange, (g) => {
    g.moveTo(70, -214);
    g.lineTo(112, -240);
    g.lineTo(90, -204);
    g.lineTo(112, -186);
    g.lineTo(68, -190);
    g.closePath();
  }, 5);
  p.shape(PLUM, (g) => {
    g.moveTo(20, -206);
    g.bezierCurveTo(26, -234, 78, -234, 78, -200);
    g.bezierCurveTo(78, -168, 98, -128, 66, -84);
    g.bezierCurveTo(52, -62, 32, -52, 24, -48);
    g.lineTo(26, -14);
    g.lineTo(46, -4);
    g.lineTo(8, -4);
    g.lineTo(10, -46);
    g.lineTo(-10, -48);
    g.lineTo(-10, -14);
    g.lineTo(10, -4);
    g.lineTo(-28, -4);
    g.lineTo(-26, -52);
    g.bezierCurveTo(-52, -62, -62, -78, -66, -96);
    // Tail plumes.
    g.bezierCurveTo(-88, -80, -118, -70, -130, -56);
    g.bezierCurveTo(-134, -92, -112, -112, -96, -120);
    g.bezierCurveTo(-122, -124, -138, -118, -146, -106);
    g.bezierCurveTo(-146, -148, -112, -162, -84, -154);
    g.bezierCurveTo(-102, -170, -120, -172, -132, -166);
    g.bezierCurveTo(-116, -206, -58, -194, -46, -146);
    g.bezierCurveTo(-20, -124, 18, -150, 20, -206);
    g.closePath();
  }, 5);
  p.shape(C.red, oval(66, -176, 9, 13), 4);
  p.detail((g) => {
    // Eyes squeezed shut with the effort.
    line(g, C.cream, 6, (h) => {
      h.moveTo(46, -212);
      h.lineTo(59, -205);
      h.lineTo(46, -198);
    });
    line(g, '#8E5FB0', 6, (h) => {
      h.moveTo(-30, -104);
      h.quadraticCurveTo(0, -66, 38, -112);
      h.moveTo(-16, -110);
      h.quadraticCurveTo(4, -88, 24, -116);
    });
  });
}, { ink: 5, border: 16, res: 1.25 });

const buffaloSign = sprite(-84, -84, 84, 84, (p) => {
  const plate = (r: number) => (g: G) => {
    const pts = [[0, -r], [r * 1.02, r * 0.76], [-r * 1.02, r * 0.76]] as const;
    g.moveTo(-r * 0.5, -r * 0.12);
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % 3]!;
      g.arcTo(x, y, nx, ny, r * 0.2);
    });
    g.closePath();
  };
  p.shape(C.red, plate(78));
  p.shape(C.mung, plate(56), 3.6);
  // Horns stick out of the sign.
  p.shape(C.cream, (g) => {
    g.moveTo(-16, -8);
    g.bezierCurveTo(-46, -4, -58, -22, -52, -44);
    g.bezierCurveTo(-40, -26, -26, -22, -8, -22);
    g.lineTo(8, -22);
    g.bezierCurveTo(26, -22, 40, -26, 52, -44);
    g.bezierCurveTo(58, -22, 46, -4, 16, -8);
    g.closePath();
  });
  for (const s of [-1, 1]) p.shape('#7E6A97', oval(s * 31, 6, 11, 6.4, s * 0.35));
  p.shape('#7E6A97', (g) => {
    g.moveTo(-22, -12);
    g.quadraticCurveTo(0, -26, 22, -12);
    g.bezierCurveTo(26, 6, 18, 20, 20, 30);
    g.bezierCurveTo(20, 46, -20, 46, -20, 30);
    g.bezierCurveTo(-18, 20, -26, 6, -22, -12);
    g.closePath();
  });
  p.shape('#F1B9C6', oval(0, 31, 21, 12.5));
  p.detail((g) => {
    dots(g, C.ink, [[-8, 28.6, 2.8], [8, 28.6, 2.8]]);
    line(g, C.ink, 2.8, (h) => {
      h.moveTo(-6, 37);
      h.quadraticCurveTo(0, 33.6, 6, 37);
    });
    dots(g, C.ink, [[-10, 4, 6.6], [10, 4, 6.6]]);
    dots(g, '#fff', [[-10, 4, 5], [10, 4, 5]]);
    dots(g, C.ink, [[-8.4, 5, 2.8], [8.4, 5, 2.8]]);
    line(g, C.ink, 4, (h) => {
      h.moveTo(-18, -5);
      h.lineTo(-5, 0);
      h.moveTo(18, -5);
      h.lineTo(5, 0);
    });
    fill(g, PLUM, (h) => h.fill(new Path2D('M-9-17Q-8-8-3-10Q0-3 4-10Q9-8 9-17Q0-21-9-17Z')));
  });
});

const windSock = sprite(-74, -72, 96, 84, (p) => {
  p.tube(C.brown, 9, [[-54, -52], [-54, 74]]);
  p.shape(C.mung, oval(-54, -56, 7));
  const sock = (g: G) => {
    g.moveTo(-46, -46);
    g.bezierCurveTo(-12, -60, 34, -40, 82, -34);
    g.quadraticCurveTo(76, -22, 82, -10);
    g.bezierCurveTo(40, 0, -8, 24, -46, 12);
    g.closePath();
  };
  p.shape(C.cream, sock, 0);
  p.detail((g) => {
    g.beginPath();
    sock(g);
    g.clip();
    fill(g, C.red, (h) => h.fill(new Path2D('M-52-60L-18-60L-20 30L-52 30Z M10-60L38-60L34 30L8 30Z M60-60L70-60L64 30L56 30Z')));
    // Frightened face on the white band.
    dots(g, C.ink, [[-10, -21, 3.2], [2, -21, 3.2]]);
    fill(g, C.ink, oval(-4, -10, 3.4, 4.4));
    dots(g, C.red, [[-4, -8, 2]]);
  });
  p.shape('transparent', sock);
  p.shape(PLUM, oval(-46, -17, 7, 29));
});

const chevron = bit(22, (p) => p.shape(C.red, (g) => {
  g.moveTo(-10, -14);
  g.lineTo(1, -14);
  g.lineTo(12, 0);
  g.lineTo(1, 14);
  g.lineTo(-10, 14);
  g.lineTo(0, 0);
  g.closePath();
}), 3.6, 8);

/** The village train; the front is at x = 0, wheels on y = 0. */
const train = sprite(-250, -104, 24, 16, (p) => {
  const wheels = (xs: readonly number[]) => {
    for (const x of xs) p.shape(PLUM, oval(x, -4, 9));
    p.detail((g) => dots(g, C.cream, xs.map((x) => [x, -4, 3] as const)));
  };
  for (const [x, color, roof] of [[-240, C.pandan, C.leaf], [-164, C.mung, C.orange]] as const) {
    p.tube(PLUM, 6, [[x + 60, -14], [x + 84, -14]], 3);
    p.shape(color, (g) => g.roundRect(x, -58, 64, 50, 8));
    p.shape(roof, (g) => g.roundRect(x - 5, -65, 74, 13, 6));
    p.shape('#fff', (g) => {
      g.roundRect(x + 9, -46, 19, 17, 5);
      g.roundRect(x + 36, -46, 19, 17, 5);
    }, 3);
    p.detail((g) => {
      dots(g, C.ink, [[x + 15, -37, 2], [x + 22, -37, 2], [x + 42, -37, 2], [x + 49, -37, 2]]);
      line(g, C.ink, 1.8, (h) => {
        h.arc(x + 18.5, -35.4, 2, 0.2, Math.PI - 0.2);
        h.moveTo(x + 47.5, -34);
        h.arc(x + 45.5, -34, 2, 0, TAU);
      });
    });
    wheels([x + 15, x + 49]);
  }
  p.shape(C.red, (g) => {
    g.moveTo(-88, -10);
    g.lineTo(-88, -72);
    g.lineTo(-48, -72);
    g.lineTo(-48, -52);
    g.lineTo(-12, -52);
    g.quadraticCurveTo(8, -48, 8, -30);
    g.lineTo(8, -10);
    g.closePath();
  });
  p.shape(C.blue, (g) => g.roundRect(-94, -81, 52, 13, 6));
  p.shape(C.sky, (g) => g.roundRect(-79, -61, 22, 19, 5), 3.4);
  p.shape(PLUM, (g) => {
    g.moveTo(-33, -50);
    g.lineTo(-36, -74);
    g.lineTo(-14, -74);
    g.lineTo(-17, -50);
    g.closePath();
  });
  p.shape(C.mung, (g) => g.roundRect(-39, -80, 28, 9, 4));
  p.shape(C.mung, (g) => g.roundRect(-91, -20, 103, 10, 5), 3.4);
  p.detail((g) => {
    dots(g, C.ink, [[-20, -36, 3.2], [-4, -36, 3.2]]);
    dots(g, '#fff', [[-19, -37, 1.2], [-3, -37, 1.2]]);
    line(g, C.ink, 2.6, (h) => h.arc(-12, -33.4, 4.4, 0.2, Math.PI - 0.2));
    dots(g, '#FF9DB5', [[-28, -30.6, 3.2], [3, -30.6, 3.2]]);
  });
  wheels([-76, -48, -14]);
});

const PLACES: readonly Art[] = [
  bit(40, (p) => {
    p.shape(C.orange, (g) => {
      for (let i = 0; i <= 24; i++) g.lineTo(Math.cos((i / 24) * TAU) * (i % 2 ? 22 : 32), Math.sin((i / 24) * TAU) * (i % 2 ? 22 : 32));
      g.closePath();
    });
    p.shape(C.mung, oval(0, 0, 19), 0);
    p.detail((g) => {
      dots(g, C.ink, [[-6.4, -2, 2.6], [6.4, -2, 2.6]]);
      line(g, C.ink, 2.6, (h) => h.arc(0, 1, 5, 0.2, Math.PI - 0.2));
    });
  }, 4, 11),
  bit(40, (p) => {
    // Half a sun going down behind the water.
    p.shape(C.mung, (g) => {
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI + (i / 12) * Math.PI;
        const r = i % 2 ? 32 : 23;
        g.lineTo(Math.cos(a) * r, 10 + Math.sin(a) * r);
      }
      g.closePath();
    });
    p.shape(C.red, (g) => {
      g.arc(0, 10, 18, Math.PI, 0);
      g.closePath();
    }, 3);
    p.detail((g) => {
      line(g, C.ink, 2.4, (h) => {
        h.moveTo(-9, 2.4);
        h.lineTo(-4, 2.4);
        h.moveTo(4, 2.4);
        h.lineTo(9, 2.4);
      });
      dots(g, '#FF9DB5', [[-10.6, 6, 2], [10.6, 6, 2]]);
    });
    p.shape(C.blue, (g) => {
      g.moveTo(-32, 10);
      for (let x = -32; x < 32; x += 16) g.quadraticCurveTo(x + 8, 4, x + 16, 10);
      g.quadraticCurveTo(30, 26, 16, 28);
      g.lineTo(-16, 28);
      g.quadraticCurveTo(-30, 26, -32, 10);
      g.closePath();
    }, 3.4);
    p.detail((g) => line(g, C.sky, 3, (h) => {
      h.moveTo(-15, 17);
      h.lineTo(4, 17);
      h.moveTo(-2, 23);
      h.lineTo(12, 23);
    }));
  }, 4, 11),
  bit(40, (p) => {
    p.shape('#FFF3B8', (g) => {
      g.arc(-2, 0, 26, 0.9, 5.3);
      g.bezierCurveTo(-8, -14, -8, 14, -2 + Math.cos(0.9) * 26, Math.sin(0.9) * 26);
      g.closePath();
    });
    p.detail((g) => {
      line(g, C.ink, 2.6, (h) => h.arc(-17, -2, 3.4, 0.1, Math.PI - 0.1));
      dots(g, '#FFB0B8', [[-14, 6.6, 3]]);
    });
    p.shape(C.mung, gleam(17, -8, 13, 0.4), 3);
  }, 4, 11),
];
const THEMES: readonly (readonly [string, string, string])[] = [
  [C.sky, C.mung, C.pandan], [C.orange, C.pink, C.mung], ['#6B4FA3', '#8F78D8', C.lilac],
];

// ---------------------------------------------------------------- lettering

// Text waits for the webfont, so it lives outside the shared sprite list.
const TEXTS: readonly (readonly [string, string, number])[] = [
  ['XẮT!', C.red, 104], ['BỤP!', C.pandan, 88], ['TRÁO!', C.lilac, 88], ['Ò Ó O!', C.mung, 92], ['Trả nè!', C.orange, 46],
  ['tí hon!', C.sky, 32], ['Trâu tới!', C.mung, 50], ['Gió lốc!', C.sky, 50],
  [MAP_NAMES[0], C.mung, 74], [MAP_NAMES[1], '#FFE3B0', 74], [MAP_NAMES[2], '#FFF3B8', 74],
  ...Array.from({ length: 10 }, (_, i) => [String(i), C.red, 36] as const),
];
const [CUT, JOIN, SWAP, CROW, PASS, TINY, BUFFALO, WIND, PLACE, DIGIT] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 11];
const FONT = '"Coiny", "Arial Rounded MT Bold", sans-serif';
const HINT_FONT = '700 27px "Mali", sans-serif';
const letters: (Sprite | null)[] = TEXTS.map(() => null);
const NAME_FONT = '700 16px "Mali", sans-serif'; // full Vietnamese, whatever people call themselves
let souls: (Sprite | null)[] = [];
let soulsOf = -1;

/** Bouncy sticker letters with a paler top half, matching the hit words in effects.ts. */
function bakeWord(i: number): Sprite {
  const [text, color, size] = TEXTS[i]!;
  const res = size > 60 ? 1.5 : 2;
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const chars = Array.from(text.normalize('NFC'));
  g.font = `${size}px ${FONT}`;
  const widths = chars.map((ch) => g.measureText(ch).width + size * 0.03);
  const total = widths.reduce((a, b) => a + b, 0);
  const hw = total / 2 + 20;
  const hh = size * 0.95 + 12;
  c.width = Math.ceil(hw * 2 * res);
  c.height = Math.ceil(hh * 2 * res);
  g.scale(res, res);
  g.translate(hw, hh);
  g.font = `${size}px ${FONT}`;
  g.textAlign = 'center';
  g.lineJoin = 'round';
  const pass = (style: string, width: number, dy = 0) => {
    let x = -total / 2;
    chars.forEach((ch, n) => {
      const side = chars.length > 1 ? (n % 2 ? 1 : -1) : 0;
      g.save();
      g.translate(x + widths[n]! / 2, size * (0.36 + side * 0.045) + dy);
      g.rotate(side * 0.085);
      g.fillStyle = g.strokeStyle = style;
      g.lineWidth = width;
      if (width) g.strokeText(ch, 0, 0);
      g.fillText(ch, 0, 0);
      g.restore();
      x += widths[n]!;
    });
  };
  const ink = size * 0.23;
  const deep = size * 0.07;
  pass(C.cream, ink + 10);
  pass(C.cream, ink + 10, deep);
  pass(C.ink, ink, deep);
  pass(C.ink, ink);
  pass(color, 0);
  g.beginPath();
  g.rect(-hw, -hh, hw * 2, hh + size * 0.02);
  g.clip();
  pass('rgba(255,255,255,0.4)', 0);
  return { c, sx: 0, sy: 0, sw: c.width, sh: c.height, x: -hw, y: -hh, w: c.width / res, h: c.height / res };
}

/** Little ghost carrying the player's name. */
const bakeSoul = (who: number): Sprite => bake(-62, -40, 62, 36, (p: Pen) => {
  p.shape(cast.tints[who]!, (g) => {
    g.moveTo(-26, 14);
    g.bezierCurveTo(-30, -40, 30, -40, 26, 14);
    g.quadraticCurveTo(24, 24, 17, 16);
    g.quadraticCurveTo(10, 28, 2, 17);
    g.quadraticCurveTo(-6, 28, -12, 16);
    g.quadraticCurveTo(-24, 26, -26, 14);
    g.closePath();
  });
  p.detail((g) => {
    dots(g, C.ink, [[-7, -15, 3], [7, -15, 3]]);
    dots(g, '#fff', [[-6, -16, 1.2], [8, -16, 1.2]]);
    dots(g, '#FFFFFF88', [[-14, -10, 3], [14, -10, 3]]);
  });
  const half = Math.max(29, Math.min(54, [...cast.names[who]!].length * 5.2 + 8));
  p.shape(C.cream, (g) => g.roundRect(-half, -6, half * 2, 22, 8), 3.4);
  p.detail((g) => {
    g.font = NAME_FONT;
    g.textAlign = 'center';
    g.fillStyle = C.ink;
    g.fillText(cast.names[who]!, 0, 10.5, half * 2 - 8);
  });
});

const word = (g: G, i: number, x: number, y: number, rot: number, k: number): void =>
  put(g, (letters[i] ??= bakeWord(i)), x, y, rot, k);
const soul = (g: G, who: number, x: number, y: number, k: number): void => {
  if (soulsOf !== castNo) {
    soulsOf = castNo;
    souls = [];
  }
  put(g, (souls[who] ??= bakeSoul(who)), x, y, 0, k);
};

/** One line per item: [you or a teammate took it, an opponent took it]. */
const HINTS: Record<number, readonly [string, string]> = {
  [MIX]: ['Nút bấm lộn hết rồi!', 'Đối thủ bị loạn nút rồi!'],
  [MASK]: ['Đang điều khiển đối thủ!', 'Bị tráo! Đang điều khiển đối thủ!'],
  [BOMB]: ['Đánh trúng đối thủ để chuyền bom!', 'Đối thủ ôm bom, né xa ra!'],
  [KNIFE]: ['Sàn đứt đôi, coi chừng lọt hố!', 'Sàn đứt đôi, coi chừng lọt hố!'],
  [TICKET]: ['Đổi cảnh, các sàn chạy chỗ khác!', 'Đổi cảnh, các sàn chạy chỗ khác!'],
  [LIXI]: ['Lì xì! Mưa hòm xí ngầu!', 'Lì xì! Mưa hòm xí ngầu!'],
  [BAND]: ['Hai đứa dính chùm dây thun!', 'Hai đứa dính chùm dây thun!'],
  [LEMON]: ['Đối thủ teo nhỏ xíu rồi!', 'Bạn bị teo nhỏ xíu rồi!'],
  [SPEAKER]: ['Đối thủ mắc nhảy, đập liền!', 'Bạn mắc nhảy, chờ chút nha!'],
  [OIL]: ['Sàn trơn mỡ, coi chừng té!', 'Sàn trơn mỡ, coi chừng té!'],
  [MAGNET]: ['Hút đối thủ lại gần!', 'Đối thủ đang hút bạn lại gần!'],
  [TAPE]: ['Nhạc nhanh, ai cũng chạy lẹ!', 'Nhạc nhanh, ai cũng chạy lẹ!'],
  [VINYL]: ['Nhạc rè, đối thủ chậm rì!', 'Nhạc rè, bạn bị chậm rì!'],
  [ROOSTER]: ['Gà gáy, đối thủ giật bắn mình!', 'Gà gáy, bạn giật bắn mình!'],
  [MIRROR]: ['Đạn trúng vào là dội lại!', 'Đừng bắn, đối thủ dội đạn lại!'],
  [MARBLES]: ['Mưa bi ve trút lên đối thủ!', 'Mưa bi ve, né lẹ lên!'],
};
const OTHERS_SWAPPED = 'Hai người vừa tráo hồn cho nhau!';
const MOON_HINT = 'Lên trăng rồi, nhảy cao hơn!';

let fonts = false;
function loadFonts(): void {
  if (fonts) return;
  fonts = true;
  const hints = Object.values(HINTS).flat().join('') + MOON_HINT + OTHERS_SWAPPED;
  void Promise.all([
    document.fonts.load('40px "Coiny"', TEXTS.map((w) => w[0]).join('')),
    document.fonts.load(HINT_FONT, hints),
  ]).then(() => {
    TEXTS.forEach((_, i) => { letters[i] = bakeWord(i); });
    soulsOf = -1; // bake the name tags again with the right font
  }, () => { fonts = false; });
}

// ---------------------------------------------------------------- pools

interface Bit {
  art: Art | null; // null = free
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  rot: number;
  vr: number;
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

/** A sprite that grows and goes at a fixed spot: swirls, glass pings, squish rings. */
interface Flash {
  art: Art | null;
  x: number;
  y: number;
  k: number;
  spin: number;
  flat: number;
  age: number;
  life: number;
}

const BITS = 90;
const FIGHTERS = 8;
const CUT_LIFE = 46;
const CROW_LIFE = 62;
const MAP_LIFE = 84;
const HINT_LIFE = 125;
const HOP = 20;
const DASH = [16, 13];
const BEAMS = [C.pink, C.mung, C.sky, C.lilac] as const;

class ItemFx implements FxLayer {
  private bits: Bit[] = Array.from({ length: BITS }, () => ({ art: null, x: 0, y: 0, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, k: 1, age: 0, life: 1 }));
  private slot = 0;
  private words: Word[] = Array.from({ length: 5 }, () => ({ i: -1, x: 0, y: 0, vy: 0, tilt: 0, k: 1, age: 0, life: 1 }));
  private flashes: Flash[] = Array.from({ length: 8 }, () => ({ art: null, x: 0, y: 0, k: 1, spin: 0, flat: 1, age: 0, life: 1 }));
  private busy = 0; // ticks until every pool above is surely empty

  // Per fighter: ticks since the bomb last ticked, and since it jumped here from (hopX, hopY).
  private tickAge = new Float64Array(FIGHTERS).fill(999);
  private hopAge = new Float64Array(FIGHTERS).fill(999);
  private hopX = new Float64Array(FIGHTERS);
  private hopY = new Float64Array(FIGHTERS);

  // One of each at a time; an age past the end means nothing to draw.
  private cutAge = 999;
  private backAge = 999; // souls going home
  private crowAge = 999;
  private crowBy = 0;
  private crowX = 0;
  private crowY = 0;
  private mapAge = 999;
  private mapTo = 0;
  private warnAge = 999;
  private warnDir = 1;
  private warnBull = true;
  private hintAge = 999;
  private hintKind: number = MIX;
  private hintWho = 0;
  private hintText = '';
  private hintDirty = false;
  private hintArt: HTMLCanvasElement | null = null;
  private hintU = 1; // pixels per unit the banner was painted with

  // ---- events

  add(ev: readonly Ev[], s: State): void {
    for (const e of ev) this.one(e, s);
  }

  private one(e: Ev, s: State): void {
    switch (e.t) {
      case 'cut':
        this.cutAge = 0;
        break;
      case 'join':
        this.say(JOIN, 0, -112, 0.86, 40, -0.6, -0.06);
        this.flash(hoop, 0, 4, 1.7, 0, 0.3, 18);
        for (let i = 0; i < 10; i++) {
          const side = i % 2 ? 1 : -1;
          this.toss(i < 6 ? puff : CRUMBS[i % 3]!, side * 8, -4, side * rnd(1.5, 6), -rnd(1, 7), i < 6 ? 0.04 : 0.4, rnd(0.9, 1.3), rnd(22, 34));
        }
        break;
      case 'map':
        this.mapAge = 0;
        this.mapTo = e.to;
        break;
      case 'swap':
      case 'unswap':
        if (e.t === 'unswap') this.backAge = 0;
        for (const f of [s.fighters[s.swapA]!, s.fighters[s.swapB]!]) if (isUp(f)) this.flash(swirl, f.x, f.y - 44 * scaleOf(f), 1.15, e.t === 'swap' ? 0.24 : -0.24, 1, 26);
        {
          const [a, b] = [s.fighters[s.swapA]!, s.fighters[s.swapB]!];
          this.say(SWAP, (a.x + b.x) / 2, Math.min(a.y, b.y) - 262, e.t === 'swap' ? 0.86 : 0.66, 46, -0.5, 0.05);
        }
        break;
      case 'warn':
        this.warnAge = 0;
        this.warnDir = e.dir;
        this.warnBull = e.what === 'buffalo';
        break;
      case 'crow':
        this.crowAge = 0;
        this.crowBy = e.who;
        this.crowX = e.x;
        this.crowY = e.y;
        this.say(CROW, e.x, e.y - 278, 0.84, CROW_LIFE, -0.25, -0.05);
        for (let i = 0; i < 9; i++) this.toss(PLUMES[i % 3]!, e.x + rnd(-60, 60), e.y - rnd(90, 190), rnd(-3.4, 3.4), -rnd(1, 4), 0.09, rnd(0.8, 1.2), rnd(44, 66), rnd(-0.1, 0.1));
        break;
      case 'reflect':
        this.flash(star, e.x, e.y, 1.7, 0.05, 1, 16);
        this.flash(hoop, e.x, e.y, 1.1, 0, 1, 14);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + rnd(-0.3, 0.3);
          this.toss(shard, e.x, e.y, Math.cos(a) * 5.4, Math.sin(a) * 5.4 - 1.4, 0.2, rnd(0.7, 1.1), rnd(18, 28), rnd(-0.3, 0.3));
        }
        break;
      case 'tick':
        this.tickAge[e.who] = 0;
        break;
      case 'pass': {
        const f = s.fighters[e.who];
        if (!f) break;
        const from = s.fighters[f.last >= 0 && f.last !== e.who ? f.last : (e.who + 1) % s.fighters.length] ?? f;
        this.hopAge[e.who] = 0;
        this.hopX[e.who] = from.x;
        this.hopY[e.who] = from.y - 100 * scaleOf(from);
        this.say(PASS, (from.x + f.x) / 2, Math.min(from.y, f.y) - 220, 1.1, 52, -0.5, 0.08);
        break;
      }
      case 'pick':
        if (!HINTS[e.kind]) break; // the first items explain themselves
        this.hintAge = 0;
        this.hintKind = e.kind;
        this.hintWho = e.who;
        this.hintText = e.kind === TICKET && s.map === 2 ? MOON_HINT
          : e.kind === MASK && cast.me !== s.swapA && cast.me !== s.swapB ? OTHERS_SWAPPED
          : HINTS[e.kind]![cast.teams[e.who] === cast.teams[cast.me] ? 0 : 1];
        this.hintDirty = true;
        break;
      case 'ko':
        this.tickAge[e.who] = this.hopAge[e.who] = 999;
        break;
    }
  }

  private toss(art: Art, x: number, y: number, vx: number, vy: number, g: number, k: number, life: number, vr = rnd(-0.2, 0.2)): void {
    const b = this.bits[this.slot]!;
    this.slot = (this.slot + 1) % BITS;
    b.art = art;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.g = g;
    b.k = k;
    b.life = life;
    b.vr = vr;
    b.rot = rnd(0, TAU);
    b.age = 0;
    this.busy = Math.max(this.busy, life + 1);
  }

  private say(i: number, x: number, y: number, k: number, life: number, vy: number, tilt: number): void {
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
    w.k = k;
    w.life = life;
    w.vy = vy;
    w.tilt = tilt;
    w.age = 0;
    this.busy = Math.max(this.busy, life + 1);
  }

  private flash(art: Art, x: number, y: number, k: number, spin: number, flat: number, life: number): void {
    let o = this.flashes[0]!;
    for (const q of this.flashes) {
      if (!q.art) {
        o = q;
        break;
      }
      if (q.life - q.age < o.life - o.age) o = q;
    }
    o.art = art;
    o.x = x;
    o.y = y;
    o.k = k;
    o.spin = spin;
    o.flat = flat;
    o.life = life;
    o.age = 0;
    this.busy = Math.max(this.busy, life + 1);
  }

  // ---- time

  update(dt: number, _s: State): void {
    for (let i = 0; i < FIGHTERS; i++) {
      this.tickAge[i]! += dt;
      this.hopAge[i]! += dt;
    }
    const cut = this.cutAge;
    this.cutAge += dt;
    if (cut < CHOP && this.cutAge >= CHOP) this.chop();
    this.backAge += dt;
    this.crowAge += dt;
    this.mapAge += dt;
    this.warnAge += dt;
    this.hintAge += dt;
    if (this.busy <= 0) return;
    this.busy -= dt;
    for (const b of this.bits) {
      if (!b.art) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.art = null;
        continue;
      }
      const drag = 1 - 0.035 * dt;
      b.vx *= drag;
      b.vy = b.vy * drag + b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
    }
    for (const w of this.words) {
      if (w.i < 0) continue;
      w.age += dt;
      w.y += w.vy * dt;
      if (w.age >= w.life) w.i = -1;
    }
    for (const o of this.flashes) if (o.art && (o.age += dt) >= o.life) o.art = null;
  }

  /** The blade reaches the slab. */
  private chop(): void {
    this.say(CUT, 0, -318, 1, 52, -0.4, -0.07);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      this.toss(CRUMBS[i % 3]!, side * rnd(4, 26), rnd(-10, 30), side * rnd(1.5, 9), -rnd(4, 14), 0.5, rnd(0.8, 1.5), rnd(30, 52));
    }
    for (let i = 0; i < 6; i++) this.toss(puff, (i - 2.5) * 16, -4, (i - 2.5) * 1.6, -rnd(0.4, 1.6), 0, rnd(0.9, 1.3), rnd(20, 30), 0.03);
  }

  clear(): void {
    for (const b of this.bits) b.art = null;
    for (const w of this.words) w.i = -1;
    for (const o of this.flashes) o.art = null;
    this.tickAge.fill(999);
    this.hopAge.fill(999);
    this.cutAge = this.backAge = this.crowAge = this.mapAge = this.warnAge = this.hintAge = 999;
    this.busy = 0;
  }

  // ---- behind the fighters

  under(g: G, s: State, t: number): void {
    if (s.oilT > 0) drawOil(g, s, t);
    if (s.partyT > 0 || s.dragT > 0) drawMusic(g, s, t);
    if (this.crowAge < CROW_LIFE) this.drawCrow(g);
    if (s.swapT > 0) drawRibbon(g, s, t);
    for (const f of s.fighters) {
      if (!isUp(f)) continue;
      const k = scaleOf(f);
      if (f.danceT > 0) drawDisco(g, f, k, t);
      if (f.mixT > 0) drawScramble(g, f, k, t, false);
      if (f.magnetT > 0) drawPull(g, f, k, t);
    }
    if (s.bandT > 0) drawBand(g, s, t, false);
  }

  private drawCrow(g: G): void {
    const a = this.crowAge;
    const left = CROW_LIFE - a;
    const k = popIn(a) * (left < 8 ? Math.max(0.02, left / 8) : 1);
    // Leans back, then throws its whole body into the crow.
    const lean = a < 8 ? -0.12 : 0.05 + (calm.matches ? 0 : Math.sin(a * 1.4) * 0.018);
    put(g, crower(), this.crowX - 10, this.crowY + 4, lean, k * 0.86, k * 0.86 * (a < 8 ? 0.9 : 1.04));
  }

  // ---- over the fighters

  over(g: G, s: State, t: number): void {
    if (s.bandT > 0) drawBand(g, s, t, true);
    for (let i = 0; i < s.fighters.length; i++) {
      const f = s.fighters[i]!;
      if (!isUp(f)) continue;
      const k = scaleOf(f);
      if (f.slowT > 0) drawSlow(g, f, k, t);
      if (f.mirrorT > 0) drawGlass(g, f, k, t);
      if (f.mixT > 0) drawScramble(g, f, k, t, true);
      if (f.danceT > 0) drawTunes(g, f, k, t);
      if (f.tinyT > TINY_TICKS - 56) drawShrink(g, f, k);
      if (f.bombT > 0) this.drawBomb(g, f, i, k, t);
    }
    if (this.crowAge < CROW_LIFE) this.drawRings(g, s);
    if (s.swapT > 0 || this.backAge < 26) this.drawSouls(g, s, t);
    if (this.cutAge < CUT_LIFE) this.drawCut(g);
    if (this.busy > 0) this.drawPools(g);
  }

  private drawPools(g: G): void {
    for (const o of this.flashes) {
      if (!o.art) continue;
      const u = o.age / o.life;
      const k = o.k * (0.25 + 0.75 * out3(u)) * (u > 0.6 ? (1 - u) / 0.4 : 1);
      if (k > 0.03) put(g, o.art(), o.x, o.y, calm.matches ? 0 : o.age * o.spin, k, k * o.flat);
    }
    for (const b of this.bits) {
      if (!b.art) continue;
      const u = b.age / b.life;
      const k = b.k * (u > 0.55 ? (1 - u) / 0.45 : 1);
      if (k > 0.05) put(g, b.art(), b.x, b.y, b.rot, k);
    }
    for (const w of this.words) {
      if (w.i < 0) continue;
      const left = w.life - w.age;
      word(g, w.i, w.x, w.y, w.tilt * (1 + Math.exp(-w.age / 7) * Math.cos(w.age * 0.9)), w.k * popIn(w.age) * (left < 6 ? Math.max(0.02, left / 6) : 1));
    }
  }

  private drawBomb(g: G, f: Fighter, i: number, k: number, t: number): void {
    const p = 1 - f.bombT / BOMB_TICKS;
    const late = f.bombT < 90;
    if (late) {
      // Dashed ring on the real blast radius, drawn from the blast centre.
      const on = Math.floor(f.bombT / 6) % 2 === 0;
      const was = g.globalAlpha;
      g.globalAlpha = was * (on ? 0.16 : 0.08);
      g.fillStyle = C.red;
      g.beginPath();
      g.arc(f.x, f.y - 40, BOMB_RADIUS, 0, TAU);
      g.fill();
      g.globalAlpha = was * 0.95;
      g.lineCap = 'round';
      g.setLineDash(DASH);
      g.lineDashOffset = -f.bombT;
      g.strokeStyle = C.cream;
      g.lineWidth = 11;
      g.stroke();
      g.strokeStyle = on ? C.red : C.orange;
      g.lineWidth = 6;
      g.stroke();
      g.setLineDash(NONE);
      g.globalAlpha = was;
    }

    let x = f.x;
    let y = f.y - 97 * k;
    let rot = f.vx * 0.012;
    const hop = this.hopAge[i]!;
    const riding = hop >= HOP;
    if (!riding) {
      const u = hop / HOP;
      x = this.hopX[i]! + (x - this.hopX[i]!) * u;
      y = this.hopY[i]! + (y - this.hopY[i]!) * u - Math.sin(u * Math.PI) * 90;
      rot = u * TAU * (f.x > this.hopX[i]! ? 1 : -1);
    } else {
      strap(g, f.x, f.y, k);
    }
    const beat = this.tickAge[i]!;
    const kick = beat < 10 ? (1 - beat / 10) * 0.16 : 0;
    const throb = late && !calm.matches ? Math.sin(t * 26) * 0.04 : 0;
    const size = (1 + p * p * 0.42 + kick + throb) * (riding && hop < HOP + 8 ? 1 + (HOP + 8 - hop) * 0.02 : 1);
    if (late && riding && !calm.matches) x += Math.floor(f.bombT / 2) % 2 ? 1.6 : -1.6;
    put(g, headCake(), x, y, rot, size);
    // Reddening: the hot cake fades in over the green one.
    const heat = late ? (Math.floor(f.bombT / 6) % 2 ? 1 : 0.55) : p * 0.75;
    const was = g.globalAlpha;
    g.globalAlpha = was * heat;
    put(g, hotCake(), x, y, rot, size);
    g.globalAlpha = was;
    const sec = Math.min(9, Math.ceil(f.bombT / 60));
    const c = Math.cos(rot);
    const n = Math.sin(rot);
    word(g, DIGIT + sec, x + n * 27 * size, y - c * 27 * size, rot, size * (1 + kick));
    if (beat < 12) {
      // Red tick marks around the bells.
      const u = beat / 12;
      g.lineCap = 'round';
      g.beginPath();
      for (let j = 0; j < 7; j++) {
        const a = Math.PI + (j + 0.5) * (Math.PI / 7);
        const r0 = (40 + u * 12) * size;
        const r1 = r0 + 13 * (1 - u) * size;
        g.moveTo(x + Math.cos(a) * r0, y - 27 * size + Math.sin(a) * r0);
        g.lineTo(x + Math.cos(a) * r1, y - 27 * size + Math.sin(a) * r1);
      }
      g.strokeStyle = C.cream;
      g.lineWidth = 9 * (1 - u * 0.5);
      g.stroke();
      g.strokeStyle = C.red;
      g.lineWidth = 5 * (1 - u * 0.5);
      g.stroke();
    }
  }

  private drawRings(g: G, s: State): void {
    const face = s.fighters[this.crowBy]?.face ?? 1;
    const a = this.crowAge - 8;
    if (a < 0) return;
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const u = (a - i * 8) / 26;
      if (u < 0 || u > 1) continue;
      const r = 60 + u * 230;
      const w = 13 * (1 - u);
      g.beginPath();
      // The crow is drawn facing right; the sound goes both ways.
      g.arc(this.crowX, this.crowY - 160, r, -0.5, 0.35);
      g.moveTo(this.crowX - Math.cos(0.35) * r, this.crowY - 160 + Math.sin(0.35) * r);
      g.arc(this.crowX, this.crowY - 160, r, Math.PI - 0.35, Math.PI + 0.5);
      g.strokeStyle = C.ink;
      g.lineWidth = w + 6;
      g.stroke();
      g.strokeStyle = (i + (face > 0 ? 0 : 1)) % 2 ? C.pink : C.cream;
      g.lineWidth = w;
      g.stroke();
    }
  }

  private drawSouls(g: G, s: State, t: number): void {
    const a = s.fighters[s.swapA];
    const b = s.fighters[s.swapB];
    if (!a || !b || a === b) return;
    const going = s.swapT > 0;
    // 0 = above their own body, 1 = above the other one, where they steer from.
    const u = smooth(clamp01(going ? (SWAP_TICKS - s.swapT) / 34 : 1 - this.backAge / 24));
    for (let who = 0; who < 2; who++) {
      const own = who ? b : a;
      const host = who ? a : b;
      if (!isUp(own) || !isUp(host)) continue;
      const y0 = own.y - (142 + (own.bombT > 0 ? 62 : 0)) * scaleOf(own);
      const y1 = host.y - (142 + (host.bombT > 0 ? 62 : 0)) * scaleOf(host);
      const arc = Math.sin(u * Math.PI) * (who ? -46 : 74);
      const x = own.x + (host.x - own.x) * u;
      const y = y0 + (y1 - y0) * u - arc + Math.sin(t * 4 + who * 2) * 3.5;
      const k = going ? (s.swapT < 60 && Math.floor(s.swapT / 6) % 2 ? 0.92 : 1.04) : Math.max(0.05, 1 - this.backAge / 26);
      soul(g, who ? s.swapB : s.swapA, x, y, k);
    }
    if (going && isUp(a) && isUp(b)) drawTimer(g, (a.x + b.x) / 2, ribbonY(a, b, 0.5, t), s.swapT / SWAP_TICKS);
  }

  private drawCut(g: G): void {
    const a = this.cutAge;
    // Down in 7 ticks, stuck through the slab for a while, then pulled out again.
    const y = a < CHOP ? -640 + (a / CHOP) * (a / CHOP) * 800 : a < 26 ? 160 : 160 - ((a - 26) / 20) * ((a - 26) / 20) * 1000;
    if (a >= CHOP && a < CHOP + 12) {
      const u = (a - CHOP) / 12;
      const w = 26 * (1 - u);
      fill(g, '#fff', (h) => {
        h.moveTo(0, -300);
        h.lineTo(w, 20);
        h.lineTo(0, 210);
        h.lineTo(-w, 20);
      });
    }
    const shake = a > CHOP && a < 20 && !calm.matches ? Math.sin(a * 2.6) * 0.05 * (1 - (a - CHOP) / 13) : 0;
    put(g, bigKnife(), 0, y, shake, 1);
  }

  // ---- screen

  screen(g: G, w: number, h: number, s: State, t: number): void {
    const u = Math.min(h / 720, w / 900);
    if (s.windT > 0) drawWind(g, w, h, u, s, t);
    if (this.mapAge < MAP_LIFE) this.drawMap(g, w, h, u);
    if (this.warnAge < EVENT_WARNING) this.drawWarning(g, w, h, u, t);
    // Small screens get a banner that is relatively larger, so it stays readable.
    if (this.hintAge < HINT_LIFE) this.drawHint(g, w, h, Math.max(u * 1.1, 0.58 * Math.min(devicePixelRatio || 1, 2)));
  }

  private drawMap(g: G, w: number, h: number, u: number): void {
    const a = this.mapAge;
    const theme = THEMES[this.mapTo]!;
    const still = calm.matches;
    const lead = still ? w * 2 : -40 * u + (w + 420 * u) * (1 - Math.pow(1 - clamp01(a / 44), 1.6));
    const y = h * 0.335;
    if (!still && a < 44) {
      // Three slanted stripes wipe the whole screen behind the engine.
      const lean = h * 0.18;
      for (let i = 0; i < 3; i++) {
        const x = lead - (150 + i * 78) * u;
        fill(g, theme[i]!, (p) => {
          p.moveTo(x + lean, 0);
          p.lineTo(x + lean - 79 * u, 0);
          p.lineTo(x - lean - 79 * u, h);
          p.lineTo(x - lean, h);
        });
      }
    }
    // The track it leaves: a ribbon with the name of the place.
    const open = (still ? smooth(clamp01(a / 8)) : 1) * smooth(clamp01((MAP_LIFE - a) / 12));
    const end = Math.min(w, lead - 110 * u);
    if (end > 0 && open > 0.01) {
      const bandAt = (color: string, y0: number, y1: number) => {
        g.fillStyle = color;
        g.fillRect(0, y + y0 * u * open, end, (y1 - y0) * u * open);
      };
      bandAt(C.cream, -63, 63);
      bandAt(C.ink, -57, 57);
      bandAt(theme[0], -53, -14);
      bandAt(theme[1], -14, 22);
      bandAt(theme[2], 22, 53);
    }
    const since = still ? a : a - 19;
    if (since > 0 && open > 0.05) {
      const k = u * popIn(since) * open;
      const name = letters[PLACE + this.mapTo] ??= bakeWord(PLACE + this.mapTo);
      put(g, PLACES[this.mapTo]!(), w / 2 - (name.w / 2 + 26) * u, y, still ? 0 : Math.sin(a * 0.12) * 0.12, k * 1.25);
      put(g, name, w / 2 + 26 * u, y, 0, k);
    }
    if (!still && lead < w + 300 * u) put(g, train(), lead, y + 40 * u + Math.abs(Math.sin(a * 0.7)) * -4 * u, 0, u * 1.15);
  }

  private drawWarning(g: G, w: number, h: number, u: number, t: number): void {
    const a = this.warnAge;
    const dir = this.warnDir;
    const slide = popIn(a * 0.6) * smooth(clamp01((EVENT_WARNING - a) / 10)) * clamp01(a / 5);
    const edge = dir > 0 ? 0 : w;
    const x = edge + dir * (-160 + 304 * slide) * u;
    const y = h * 0.5;
    const still = calm.matches;
    const beat = still ? 0 : Math.sin(a * 0.42);
    // Glow on the edge the trouble comes from.
    const was = g.globalAlpha;
    g.globalAlpha = was * (0.34 + beat * 0.16) * Math.min(1, slide);
    fill(g, this.warnBull ? C.red : C.blue, (p) => p.ellipse(edge, y, (64 + beat * 10) * u, h * 0.4, 0, 0, TAU));
    g.globalAlpha = was;
    const wag = this.warnBull ? beat * 0.07 : Math.sin(t * 9) * (still ? 0 : 0.06);
    put(g, (this.warnBull ? buffaloSign : windSock)(), x, y, wag, dir * u * (1.32 + beat * 0.05), u * (1.32 + beat * 0.05));
    word(g, this.warnBull ? BUFFALO : WIND, x + dir * 8 * u, y + 138 * u, -0.05 * dir, u * 1.02);
    for (let i = 0; i < 3; i++) {
      const on = still ? 1 : 0.62 + 0.5 * clamp01(Math.sin(a * 0.3 - i * 0.9));
      put(g, chevron(), x + dir * (142 + i * 44) * u, y, 0, dir * u * on * 1.5, u * on * 1.5);
    }
  }

  private drawHint(g: G, w: number, h: number, u: number): void {
    if (this.hintDirty) this.paintHint(u, w);
    const c = this.hintArt!;
    const a = this.hintAge;
    const left = HINT_LIFE - a;
    const k = (u / this.hintU) * popIn(a) * (left < 7 ? Math.max(0.02, left / 7) : 1);
    const cw = c.width * k;
    const ch = c.height * k;
    // On a phone held sideways the cards already sit up there.
    const y = usingTouch() && innerWidth > innerHeight ? 0.27 : 0.125;
    g.drawImage(c, (w - cw) / 2, h * y - ch / 2, cw, ch);
  }

  /** Paints the banner once per hint: item, who took it, what it does. */
  private paintHint(u: number, w: number): void {
    this.hintDirty = false;
    const c = (this.hintArt ??= document.createElement('canvas'));
    let g = c.getContext('2d')!;
    g.font = HINT_FONT;
    const text = g.measureText(this.hintText).width;
    const full = text + 140;
    const fit = Math.min(1, (w / u - 24) / full);
    this.hintU = u;
    c.width = Math.ceil(full * u * fit);
    c.height = Math.ceil(112 * u * fit);
    g = c.getContext('2d')!;
    g.scale(u * fit, u * fit);
    g.lineJoin = 'round';
    const pill = (x: number, y: number, pw: number, ph: number, r: number, color: string) => {
      for (const [style, lw] of [[C.cream, 13], [C.ink, 6]] as const) {
        g.beginPath();
        g.roundRect(x, y, pw, ph, r);
        g.strokeStyle = style;
        g.lineWidth = lw;
        g.stroke();
      }
      g.fillStyle = color;
      g.fill();
    };
    const [top, tall] = [36, 58];
    pill(10, top, full - 20, tall, 22, C.cream);
    const tint = cast.tints[this.hintWho] ?? C.pink;
    const name = this.hintWho === cast.me ? 'Bạn' : cast.names[this.hintWho] ?? '';
    g.fillStyle = tint;
    g.globalAlpha = 0.24;
    g.beginPath();
    g.roundRect(14, top + 4, 72, tall - 8, 18);
    g.fill();
    g.globalAlpha = 1;
    g.font = NAME_FONT;
    const wide = Math.max(62, g.measureText(name).width + 24);
    pill(96, 12, wide, 28, 14, tint);
    g.font = NAME_FONT;
    g.textAlign = 'center';
    g.fillStyle = C.ink;
    g.fillText(name, 96 + wide / 2, 31.5);
    g.save();
    g.translate(50, top + 24);
    g.lineCap = 'round';
    newItemIcon(g, this.hintKind, 74);
    g.restore();
    g.font = HINT_FONT;
    g.textAlign = 'left';
    g.fillStyle = C.ink;
    g.fillText(this.hintText, 102, top + 41);
  }
}

const CHOP = 7; // ticks until the big knife lands
const NONE: number[] = [];

// ---------------------------------------------------------------- statuses

/** Runs `path` three times: sticker border, ink, colour. */
function strand(g: G, color: string, width: number): void {
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = C.cream;
  g.lineWidth = width + 12;
  g.stroke();
  g.strokeStyle = C.ink;
  g.lineWidth = width + 6;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

function drawScramble(g: G, f: Fighter, k: number, t: number, front: boolean): void {
  const was = g.globalAlpha;
  if (fading(f.mixT)) g.globalAlpha = was * 0.3;
  const speed = calm.matches ? 0.6 : 2.3;
  for (let i = 0; i < 6; i++) {
    const a = t * speed + (i / 6) * TAU;
    const depth = Math.sin(a);
    if (depth > 0 !== front) continue;
    // Arrows spin freely, keys rock, so the ring reads as thoroughly mixed up.
    const rot = i % 2 ? Math.sin(t * 5 + i) * 0.5 : t * (i % 4 ? -3.4 : 4.2) * (calm.matches ? 0.2 : 1);
    put(g, SCRAMBLE[i]!(), f.x + Math.cos(a) * 55 * k, f.y - (102 - depth * 14 + Math.sin(t * 6 + i * 2) * 4) * k, rot, (0.86 + depth * 0.2) * Math.max(0.8, k));
  }
  g.globalAlpha = was;
}

function drawDisco(g: G, f: Fighter, k: number, t: number): void {
  const step = calm.matches ? 0 : Math.floor(t * 3.2);
  const x = f.x;
  const top = f.y - 236 * k;
  const was = g.globalAlpha;
  // Two crossing beams, then the pool of light at the feet.
  for (let i = 0; i < 2; i++) {
    const swing = Math.sin(t * 3 + i * Math.PI) * 26 * k * (calm.matches ? 0 : 1);
    g.globalAlpha = was * 0.36;
    g.fillStyle = BEAMS[(step + i * 2) % 4]!;
    g.beginPath();
    g.moveTo(x - 7, top);
    g.lineTo(x + 7, top);
    g.lineTo(x + swing + 58 * k, f.y + 2);
    g.lineTo(x + swing - 58 * k, f.y + 2);
    g.closePath();
    g.fill();
  }
  g.globalAlpha = was * 0.8;
  g.fillStyle = BEAMS[(step + 1) % 4]!;
  g.beginPath();
  g.ellipse(x, f.y + 2, 74 * k, 13 * k, 0, 0, TAU);
  g.fill();
  g.globalAlpha = was;
  put(g, discoBall(), x, top - 4, Math.sin(t * 3) * 0.12, 1);
  const thump = Math.sin(t * 13);
  put(g, itemArt(SPEAKER), x - f.face * 74 * k, f.y, Math.sin(t * 6.5) * 0.08, 0.78 * (1 + thump * 0.06), 0.78 * (1 - thump * 0.06));
}

function drawTunes(g: G, f: Fighter, k: number, t: number): void {
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.85 + i * 0.25) % 1;
    const side = i % 2 ? 1 : -1;
    put(g, NOTES[i]!(), f.x + side * (46 + Math.sin(u * 7 + i) * 9) * k, f.y - (34 + u * 92) * k, Math.sin(t * 8 + i) * 0.25, 0.92 * Math.sin(u * Math.PI) + 0.01);
  }
}

function drawShrink(g: G, f: Fighter, k: number): void {
  const a = TINY_TICKS - f.tinyT;
  const u = a / 56;
  // Sparkles rush inwards, as if the size were being sucked out.
  for (let i = 0; i < 8; i++) {
    const v = (u * 2.2 + i / 8) % 1;
    const an = (i / 8) * TAU + 0.4;
    const r = 78 * (1 - v) + 14;
    put(g, SPARKS[i % 3]!(), f.x + Math.cos(an) * r, f.y - 44 * k + Math.sin(an) * r * 0.85, a * 0.08, Math.sin(v * Math.PI) * (u > 0.8 ? (1 - u) * 5 : 1) * 0.95 + 0.01);
  }
  const left = 56 - a;
  word(g, TINY, f.x, f.y - 116 * k - 12 - a * 0.3, -0.06, popIn(a) * (left < 6 ? Math.max(0.02, left / 6) : 1));
}

function drawSlow(g: G, f: Fighter, k: number, t: number): void {
  const was = g.globalAlpha;
  if (fading(f.slowT)) g.globalAlpha = was * 0.35;
  const sway = Math.sin(t * 2.2);
  put(g, goo(), f.x, f.y + 1, 0, k * (0.98 + sway * 0.03), k * (0.98 - sway * 0.05));
  // The snail keeps its distance and still arrives first.
  const x = f.x - f.face * 74 * k;
  const inch = Math.sin(t * 1.7);
  put(g, snail(), x + inch * 3, f.y + 1, 0, f.face * (0.92 + inch * 0.05), 0.92 - inch * 0.04);
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.45 + i * 0.5) % 1;
    put(g, zed(), x - f.face * (4 + u * 18), f.y - 46 - u * 36, Math.sin(u * 6) * 0.25, 0.45 + u * 0.5 - (u > 0.8 ? (u - 0.8) * 4.5 : 0));
  }
  g.globalAlpha = was;
}

function drawPull(g: G, f: Fighter, k: number, t: number): void {
  const was = g.globalAlpha;
  const dim = fading(f.magnetT) ? 0.3 : 1;
  for (let i = 0; i < 3; i++) {
    const u = (t * (calm.matches ? 0.5 : 1.25) + i / 3) % 1;
    const size = (2.5 - u * 1.75) * k;
    g.globalAlpha = was * dim * Math.min(1, Math.sin(u * Math.PI) * 1.6);
    put(g, WAVES[0]!(), f.x, f.y - 42 * k, 0, size, size);
    put(g, WAVES[1]!(), f.x, f.y - 42 * k, 0, -size, size);
  }
  g.globalAlpha = was * dim;
  if (f.bombT <= 0) put(g, itemArt(MAGNET), f.x, f.y - 104 * k + Math.sin(t * 5) * 3, Math.sin(t * 7) * 0.12, 0.66);
  g.globalAlpha = was;
}

function drawGlass(g: G, f: Fighter, k: number, t: number): void {
  const was = g.globalAlpha;
  if (fading(f.mirrorT)) g.globalAlpha = was * 0.35;
  const y = f.y - 46 * k;
  const size = k * (1 + Math.sin(t * 3.4) * 0.018);
  put(g, bubble(), f.x, y, Math.sin(t * 1.3) * 0.22, size);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.6 + i / 3) % 1;
    const a = -2.2 + i * 2.3;
    put(g, star(), f.x + Math.cos(a) * 66 * size, y + Math.sin(a) * 66 * size, u * 0.8, Math.sin(u * Math.PI) * 0.72 + 0.01);
  }
  g.globalAlpha = was;
}

/** Bamboo string under the chin that holds the cake on. */
function strap(g: G, x: number, y: number, k: number): void {
  g.beginPath();
  g.moveTo(x - 19 * k, y - 99 * k);
  g.bezierCurveTo(x - 42 * k, y - 78 * k, x - 30 * k, y - 34 * k, x, y - 32 * k);
  g.bezierCurveTo(x + 30 * k, y - 34 * k, x + 42 * k, y - 78 * k, x + 19 * k, y - 99 * k);
  g.strokeStyle = C.ink;
  g.lineWidth = 6.4;
  g.stroke();
  g.strokeStyle = '#FFEFC4';
  g.lineWidth = 3;
  g.stroke();
}

function drawBand(g: G, s: State, t: number, front: boolean): void {
  const a = s.fighters[s.bandA];
  const b = s.fighters[s.bandB];
  if (!a || !b || !isUp(a) || !isUp(b)) return;
  const was = g.globalAlpha;
  if (fading(s.bandT)) g.globalAlpha = was * 0.3;
  const ka = scaleOf(a);
  const kb = scaleOf(b);
  const side = b.x >= a.x ? 1 : -1;
  const ay = a.y - 27 * ka;
  const by = b.y - 27 * kb;
  const len = Math.hypot(b.x - a.x, by - ay);
  const tight = clamp01((len - BAND_LENGTH) / 260);
  const loose = clamp01(1 - len / BAND_LENGTH);
  const color = tight > 0.55 ? C.red : C.pink;
  const width = 9.5 - tight * 5;
  // One big loop stretched round both waists: this draws its front or its back strand.
  const dy = front ? 7 : -9;
  const hum = tight > 0.05 && !calm.matches ? Math.sin(t * 74 + (front ? 0 : 2)) * (1.5 + tight * 8) : 0;
  const cx = (a.x + b.x) / 2 - (len ? ((by - ay) / len) * hum : 0);
  const cy = (ay + by) / 2 + dy + hum + loose * (front ? 90 : 62) + (loose > 0 ? Math.sin(t * 3 + dy) * 6 * loose : 0);
  const trace = (lift: number): void => {
    g.beginPath();
    g.moveTo(a.x - side * 27 * ka, ay - lift);
    g.quadraticCurveTo(a.x - side * 25 * ka, ay + dy - lift, a.x, ay + dy - lift);
    g.quadraticCurveTo(cx, cy - lift, b.x, by + dy - lift);
    g.quadraticCurveTo(b.x + side * 25 * kb, by + dy - lift, b.x + side * 27 * kb, by - lift);
  };
  trace(0);
  strand(g, color, width);
  trace(width * 0.2);
  g.strokeStyle = '#FFD3E1';
  g.lineWidth = Math.max(1.3, width * 0.24);
  g.stroke();
  g.globalAlpha = was;
}

const ribbonY = (a: Fighter, b: Fighter, u: number, t: number): number => {
  const y0 = a.y - 50 * scaleOf(a);
  const y1 = b.y - 50 * scaleOf(b);
  return y0 + (y1 - y0) * u + Math.sin(u * 11 - t * 6) * 15 * Math.sin(u * Math.PI);
};

function drawRibbon(g: G, s: State, t: number): void {
  const a = s.fighters[s.swapA];
  const b = s.fighters[s.swapB];
  if (!a || !b || !isUp(a) || !isUp(b)) return;
  const was = g.globalAlpha;
  if (fading(s.swapT)) g.globalAlpha = was * 0.3;
  g.beginPath();
  for (let i = 0; i <= 26; i++) {
    const u = i / 26;
    g.lineTo(a.x + (b.x - a.x) * u, ribbonY(a, b, u, t));
  }
  strand(g, C.lilac, 9);
  g.strokeStyle = C.cream;
  g.lineWidth = 3;
  g.setLineDash(DASH);
  g.lineDashOffset = -t * 90;
  g.stroke();
  g.setLineDash(NONE);
  g.globalAlpha = was;
}

function drawTimer(g: G, x: number, y: number, left: number): void {
  g.beginPath();
  g.arc(x, y, 19, 0, TAU);
  g.fillStyle = C.cream;
  g.strokeStyle = C.cream;
  g.lineWidth = 13;
  g.stroke();
  g.strokeStyle = C.ink;
  g.lineWidth = 5;
  g.stroke();
  g.fill();
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, 15.5, -Math.PI / 2, -Math.PI / 2 + TAU * left);
  g.closePath();
  g.fillStyle = left < 0.28 ? C.red : '#A874E8';
  g.fill();
}

function drawOil(g: G, s: State, t: number): void {
  const tile = oilTile();
  const res = tile.sw / tile.w;
  // Spreads from the middle, dries up from the edges.
  const spread = out3(clamp01((OIL_TICKS - s.oilT) / 30));
  const dry = clamp01(s.oilT / 45);
  const reach = spread * (0.15 + 0.85 * dry);
  const flow = calm.matches ? 0 : t;
  for (let n = 0; n < s.plats.length; n++) {
    const p = s.plats[n]!;
    const mid = (p.x0 + p.x1) / 2;
    const half = ((p.x1 - p.x0) / 2) * reach;
    const x0 = mid - half;
    const x1 = mid + half;
    // Source rectangles are cut to length, so nothing hangs over the edge and no clip is needed.
    for (let x = x0, from = (n * 67) % TILE; x < x1; from = 0) {
      const w = Math.min(TILE - from, x1 - x);
      g.drawImage(tile.c, tile.sx + from * res, tile.sy, w * res, tile.sh, x, p.y + tile.y, w, tile.h);
      x += w;
    }
    const run = x1 - x0;
    if (run < 80) continue;
    const count = Math.max(1, Math.round(run / 230));
    for (let i = 0; i < count; i++) {
      const u = (flow * 0.32 + i / count + n * 0.37) % 1;
      put(g, shine(), x0 + 26 + (run - 52) * u, p.y + 0.6, 0, Math.min(1, Math.sin(u * Math.PI) * 4), 1);
    }
    const u = (flow * 0.55 + n * 0.29) % 1;
    put(g, drip(), (n + Math.floor(flow * 0.55 + n * 0.29)) % 2 ? x0 + 12 : x1 - 12, p.y + 7 + u * u * 54, 0, u < 0.25 ? u * 3 : 0.75 * (1 - Math.max(0, u - 0.7) * 3.2));
  }
}

function drawMusic(g: G, s: State, t: number): void {
  const party = s.partyT > 0;
  const left = party ? s.partyT : s.dragT;
  const amp = clamp01(left / 40);
  const n = party ? 10 : 7;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 1240;
    if (party) {
      const u = (t * 0.42 + i * 0.37) % 1;
      const y = -30 - u * 400 - Math.abs(Math.sin(t * 7.5 + i)) * 34;
      put(g, NOTES[i % 5]!(), x + Math.sin(u * 9 + i) * 26, y, Math.sin(t * 9 + i * 2) * 0.3, Math.min(1.5, Math.sin(u * Math.PI) * 2.6) * amp + 0.01);
    } else {
      const u = (t * 0.11 + i * 0.37) % 1;
      put(g, SAD_NOTES[i % 3]!(), x + Math.sin(u * 4 + i) * 34, -330 + u * 300, Math.sin(t * 0.9 + i) * 0.22, Math.min(1.5, Math.sin(u * Math.PI) * 2.6) * amp + 0.01);
    }
  }
}

function drawWind(g: G, w: number, h: number, u: number, s: State, t: number): void {
  // Light breeze during the warning, full gust afterwards.
  const force = s.windT < WIND_TICKS ? 1 : 0.35 + 0.15 * clamp01((WIND_TICKS + EVENT_WARNING - s.windT) / EVENT_WARNING);
  const amp = Math.min(1, s.windT / 30) * Math.min(1, (WIND_TICKS + EVENT_WARNING - s.windT) / 20);
  const dir = s.windX;
  const span = w + 320 * u;
  const slow = calm.matches ? 0.35 : 1;
  const at = (v: number) => (dir > 0 ? v * span - 160 * u : w + 160 * u - v * span);
  const gusts = force === 1 ? 11 : 5;
  const was = g.globalAlpha;
  g.globalAlpha = was * 0.9;
  for (let i = 0; i < gusts; i++) {
    const v = (t * (0.62 + (i % 4) * 0.13) * slow * (0.55 + force * 0.45) + i * 0.381) % 1;
    const y = h * (0.07 + ((i * 0.618) % 1) * 0.72) + Math.sin(v * 5 + i) * 12 * u;
    const k = u * (0.8 + (i % 3) * 0.28) * amp;
    put(g, gust(), at(v), y, 0, dir * k * (0.8 + force * 0.4), k);
  }
  g.globalAlpha = was;
  const leaves = force === 1 ? 12 : 4;
  for (let i = 0; i < leaves; i++) {
    const v = (t * (0.4 + (i % 5) * 0.075) * slow * (0.5 + force * 0.5) + i * 0.237) % 1;
    const y = h * (0.1 + ((i * 0.447) % 1) * 0.74) + Math.sin(v * 15 + i * 2) * 30 * u;
    put(g, LEAVES[i % 3]!(), at(v), y, dir * (t * (3 + (i % 3)) + i), u * amp * (0.95 + (i % 3) * 0.2));
  }
  if (force < 1) return;
  for (let i = 0; i < 2; i++) {
    const v = (t * (0.36 + i * 0.09) * slow + i * 0.52) % 1;
    put(g, palmHat(), at(v), h * (0.24 + i * 0.3) + Math.sin(v * 11 + i) * 46 * u, dir * (Math.sin(t * 4 + i) * 0.5 + v * 5), u * amp * 1.05);
  }
}

export function createItemFx(): FxLayer {
  loadFonts();
  return new ItemFx();
}
