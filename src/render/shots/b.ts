// dummy, string, parcel, puddle, icecube, dart, twister, minifly, spit, stink, tail, booger, shout, megaclaw, carp, scooter, flood, storm, stinkbomb
//
// Same rules as skill-shots.ts: characters are baked once and stamped, only things that bend
// (strings, wind, water, gas) are live paths. Random looks come from NOISE and the shot's age,
// so a shot looks the same however often a frame is drawn.

import { SHOTS } from '../../game/data.ts';
import type { Shot, ShotKind, State } from '../../game/types.ts';
import { C, type FxLayer, type Pen } from '../contracts.ts';
import { dots, line, oval, put, sprite, type Paint, type Sprite } from '../props.ts';
import {
  NOISE, bit, clamp01, cloud, dust, fill, filled, outBack, outCubic, path, rice, slipper, stamp, star, steamPuff, type Art,
} from '../skill-shots.ts';
import type { ShotArt } from './index.ts';

type G = CanvasRenderingContext2D;
type Path = (g: G) => void;

const TAU = Math.PI * 2;
const frac = (v: number): number => v - Math.floor(v);
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const noise = (i: number): number => NOISE[i & 127]!;
/** 0 at both ends, 1 in the middle: for things that swell up and vanish again. */
const swell = (v: number): number => Math.sin(clamp01(v) * Math.PI);

// ---------------------------------------------------------------- faces

const eyes = (g: G, x: number, y: number, gap: number, r: number, tall = 1.15): void => {
  for (const s of [-1, 1]) {
    fill(g, C.ink, oval(x + s * gap, y, r, r * tall));
    fill(g, '#fff', oval(x + s * gap + r * 0.3, y - r * 0.42, r * 0.38));
    fill(g, '#fff', oval(x + s * gap - r * 0.35, y + r * 0.45, r * 0.18));
  }
};
/** Wide open: a small pupil in a lot of white. `px`, `py` move the pupils. */
const stare = (g: G, x: number, y: number, gap: number, r: number, pupil = 0.42, px = 0, py = 0): void => {
  for (const s of [-1, 1]) {
    fill(g, '#fff', oval(x + s * gap, y, r, r * 1.1));
    line(g, C.ink, r * 0.36, oval(x + s * gap, y, r, r * 1.1));
    fill(g, C.ink, oval(x + s * gap + px, y + py, r * pupil));
  }
};
/** Dizzy spirals. */
const spirals = (g: G, x: number, y: number, gap: number, r: number, w: number, color: string = C.ink): void => {
  for (const s of [-1, 1]) {
    line(g, color, w, (h) => {
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU * 1.7 * s;
        const d = r * (0.12 + 0.88 * (i / 16));
        if (i) h.lineTo(x + s * gap + Math.cos(a) * d, y + Math.sin(a) * d);
        else h.moveTo(x + s * gap, y);
      }
    });
  }
};
const cheeks = (g: G, x: number, y: number, gap: number, r: number, color = '#FF9DB5'): void => {
  for (const s of [-1, 1]) fill(g, color, oval(x + s * gap, y, r, r * 0.62));
};
const smile = (g: G, x: number, y: number, r: number, w: number): void =>
  line(g, C.ink, w, (h) => h.arc(x, y, r, 0.25, Math.PI - 0.25));

// ---------------------------------------------------------------- lettering

const COINY = '"Coiny", "Arial Rounded MT Bold", sans-serif';

/** A word as a sticker. Baked again once the fonts have arrived. */
function word(text: string, color: string, size: number, res = 1.4): Art {
  let s: Sprite | null = null;
  let final = false;
  // In Coiny a capital V looks like a U.
  const font = (ch: string) => (ch === 'V' ? `800 ${size * 1.15}px "Baloo 2", sans-serif` : `${size}px ${COINY}`);
  const chars = Array.from(text.normalize('NFC'));
  return () => {
    if (final) return s!;
    const ready = document.fonts.check(font('A'), text) && document.fonts.check(font('V'), 'V');
    if (s && !ready) return s;
    if (!ready) for (const ch of ['A', 'V']) void document.fonts.load(font(ch), text).catch(() => []);
    final = ready;
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d')!;
    const widths = chars.map((ch) => {
      g.font = font(ch);
      return ch === ' ' ? size * 0.3 : g.measureText(ch).width + size * 0.03;
    });
    const pad = size * 0.24;
    const w = widths.reduce((a, b) => a + b, 0) + pad * 2;
    const h = size * 1.62 + pad;
    canvas.width = Math.ceil(w * res);
    canvas.height = Math.ceil(h * res);
    const base = size * 1.18 + pad * 0.4;
    const pass = (c: string, edge: number, dy: number) => {
      g.setTransform(res, 0, 0, res, 0, 0);
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.fillStyle = g.strokeStyle = c;
      let x = pad;
      chars.forEach((ch, i) => {
        g.save();
        g.translate(x + widths[i]! / 2, base + dy + (i % 2 ? 1 : -1) * size * 0.025);
        g.rotate((i % 2 ? 1 : -1) * 0.05);
        g.font = font(ch);
        g.lineWidth = edge;
        if (edge > 0) g.strokeText(ch, 0, 0);
        g.fillText(ch, 0, 0);
        g.restore();
        x += widths[i]!;
      });
    };
    pass(C.cream, size * 0.36, 0);
    pass(C.cream, size * 0.36, size * 0.06);
    pass(C.ink, size * 0.18, size * 0.06);
    pass(C.ink, size * 0.18, 0);
    pass(color, 0, 0);
    s = { c: canvas, sx: 0, sy: 0, sw: canvas.width, sh: canvas.height, x: -w / 2, y: -h / 2, w: canvas.width / res, h: canvas.height / res };
    return s;
  };
}

// ---------------------------------------------------------------- small shared art

const twinkle = (color: string, r = 13): Art => bit(r + 8, (p) => p.shape(color, (g) => {
  g.moveTo(0, -r);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * TAU - Math.PI / 2;
    g.quadraticCurveTo(Math.cos(a - TAU / 8) * r * 0.2, Math.sin(a - TAU / 8) * r * 0.2, Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
}), 2.8, 6);
const frost = twinkle('#E9FAFF');
const spark = twinkle('#FFE46B');

const drop = (color: string, light: string): Art => bit(16, (p) => {
  p.shape(color, path('M0 -11C4 -5 8 -1 8 4C8 9 4 11 0 11C-4 11 -8 9 -8 4C-8 -1 -4 -5 0 -11Z'));
  p.detail((g) => fill(g, light, oval(-2.6, 3, 2, 3)));
}, 3, 6);

const GAS = '#BCDD52';
const GAS_LOW = '#8DB83A';
const GAS_LITE = '#E3F59A';
const COFFEE = '#A9683F';
const COFFEE_LOW = '#7F4A33';
const MILK = '#FBE7C2';

const waterDrop = drop('#8ADCF7', '#fff');
const slimeDrop = drop('#A7DB5A', '#F0FFC4');
const coffeeDrop = drop(COFFEE, '#E9BE92');

// ---------------------------------------------------------------- dummy

const HAIR = '#5F3F7C';

const dummyArt = (wood: string, low: string): Art => sprite(-52, -104, 52, 14, (p) => {
  p.shape(low, path('M-22 -6C-22 -9 22 -9 22 -6L27 1C28 5 -28 5 -27 1Z'));
  p.tube(low, 10, [[0, -7], [0, -18]]);
  // Two sticks for arms, one of them waving goodbye.
  p.tube(wood, 10, [[-12, -36], [-27, -34], [-33, -20]]);
  p.tube(wood, 10, [[12, -36], [29, -38], [35, -54]]);
  p.shape(wood, oval(-34, -16, 7));
  p.shape(wood, oval(36, -59, 7.5));
  filled(p, wood, path('M-15 -44C-6 -47 6 -47 15 -44C21 -33 21 -22 16 -14C6 -10 -6 -10 -16 -14C-21 -22 -21 -33 -15 -44Z'), (g) => {
    line(g, low, 2.4, path('M-13 -36C-9 -34 -9 -30 -13 -28M9 -40C13 -37 13 -33 9 -30'));
    fill(g, C.ink, oval(0, -31, 1.8));
    fill(g, C.red, path('M-30 -25C-10 -20 10 -20 30 -25L30 -4L-30 -4Z'));
    line(g, C.mung, 3.4, path('M-24 -24C-8 -19.500 8 -19.500 24 -24'));
  });
  p.shape(C.red, path('M-6 -20L6 -20L9 -6C4 -2 -4 -2 -9 -6Z'), 3.2);
  for (const [x, y] of [[-20, -75], [20, -75], [0, -85]] as const) p.shape(HAIR, oval(x, y, 8, 7.4));
  filled(p, wood, oval(0, -61, 26, 21.5), (g) => {
    fill(g, low, path('M-30 -52C-14 -38 14 -38 30 -56L30 -34L-30 -34Z'));
    line(g, low, 2.2, path('M-24 -66C-18 -72 -12 -74 -6 -75M14 -76C19 -73 22 -69 24 -65M-21 -62C-18 -66 -15 -68 -13 -69'));
    line(g, '#FFE6C2', 4, path('M-13 -77C-8 -79 -3 -80 1 -80'));
  });
  p.detail((g) => {
    // A face painted by somebody in a hurry: one eye came out bigger.
    fill(g, '#fff', oval(-9.5, -63, 6.4, 7));
    line(g, C.ink, 2.4, oval(-9.5, -63, 6.4, 7));
    fill(g, C.ink, oval(-8.5, -62.5, 2.4));
    fill(g, '#fff', oval(10, -63, 8, 8.6));
    line(g, C.ink, 2.4, oval(10, -63, 8, 8.6));
    fill(g, C.ink, oval(8.4, -62, 2.4));
    fill(g, C.red, oval(-18, -53, 4.4));
    fill(g, C.red, oval(18.5, -53, 4.4));
    fill(g, C.ink, path('M-11 -53C-4 -50 4 -50 11 -53C10 -45 5 -42 0 -42C-5 -42 -10 -45 -11 -53Z'));
    fill(g, '#fff', path('M-8 -51.500C-3 -50 3 -50 8 -51.500L7 -48.500C2 -47 -2 -47 -7 -48.500Z'));
    line(g, C.ink, 2, path('M0 -51L0 -47.500'));
  });
}, { ink: 3.8, border: 11 });
const dummy = dummyArt('#F3BE86', '#D08A4E');
const dummyHot = dummyArt('#FF9F7A', '#E8604F');

const fuseSpark = [star(8, 13, 6, 1.5), star(8, 13, 6, 1.5, -1.2)].map((shape, i) => bit(22, (p) => {
  p.shape(C.orange, shape, 3);
  p.detail((g) => {
    fill(g, C.mung, star(8, 8.500, 4.500, 1, i ? -1.2 : -Math.PI / 2));
    fill(g, '#fff', oval(0, 0, 3));
  });
}, 3, 7));

/** Dashed circle of the coming blast, tightening as the fuse burns down. */
function blastRing(g: G, x: number, y: number, r: number, k: number, age: number): void {
  g.setLineDash([16, 13]);
  g.lineDashOffset = age * 0.8;
  g.lineCap = 'round';
  for (const [color, w] of [[C.cream, 8], [age & 4 ? C.red : C.orange, 4]] as const) {
    g.globalAlpha = 0.85 * clamp01(k * 3);
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
  }
  g.setLineDash([]);
  g.globalAlpha = 1;
}

function drawDummy(g: G, o: Shot): void {
  const spec = SHOTS.dummy;
  const floor = o.y + 16;
  const k = clamp01(o.age / spec.life);
  if (k > 0.55) blastRing(g, o.x, o.y, spec.blast!, (k - 0.55) / 0.45, o.age);
  const pop = o.age < 9 ? outBack((o.age + 1) / 10) : 1;
  // Shivers a little, then a lot, and blinks faster and faster.
  const fear = k * k * 5 + 0.3;
  const dx = Math.sin(o.age * 2.3) * fear;
  const turn = Math.sin(o.age * 1.7) * 0.02 * fear;
  const hot = k > 0.3 && Math.sin(k * k * 58) > 0.25;
  const puff = 1 + (hot ? 0.05 : 0) + k * k * 0.08;
  const x = o.x + dx;
  put(g, hot ? dummyHot() : dummy(), x, floor, turn, o.dir * pop * puff, pop * puff);
  // What is left of the fuse.
  const len = 27 * (1 - k) + 3;
  const top = floor - 90 * pop * puff;
  const tipX = x + o.dir * len * 0.7;
  const tipY = top - len * 0.75;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, top + 4);
  g.quadraticCurveTo(x - o.dir * 2, top - len * 0.8, tipX, tipY);
  for (const [color, w] of [[C.cream, 13], [C.ink, 7.5], ['#F6E3BE', 3]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  }
  put(g, fuseSpark[(o.age >> 1) & 1]!(), tipX, tipY, o.age * 0.4, 0.8 + 0.25 * Math.sin(o.age * 1.1) + k * 0.4);
}

// ---------------------------------------------------------------- string

const lasso = sprite(-34, -34, 40, 38, (p) => {
  const loop: Path = (g) => {
    g.ellipse(0, 0, 25, 23, 0, 0, TAU);
    g.closePath();
    g.moveTo(15, 0);
    g.ellipse(0, 0, 15, 13, 0, 0, TAU, true);
    g.closePath();
  };
  // Glue hanging off the rope.
  for (const [x, y, h] of [[-13, 17, 10], [4, 20, 13], [17, 14, 8]] as const) {
    p.shape('#FFF0B8', path(`M${x - 4} ${y - 4}L${x + 4} ${y - 4}C${x + 2} ${y} ${x + 5} ${y + h - 6} ${x + 4} ${y + h - 3}C${x + 3} ${y + h + 1} ${x - 3} ${y + h + 1} ${x - 4} ${y + h - 3}C${x - 5} ${y + h - 6} ${x - 2} ${y} ${x - 4} ${y - 4}Z`), 3);
  }
  p.shape(C.red, loop);
  p.detail((g) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      line(g, C.mung, 3.2, (h) => {
        h.moveTo(Math.cos(a) * 16.8, Math.sin(a) * 14.8);
        h.lineTo(Math.cos(a + 0.2) * 23, Math.sin(a + 0.2) * 21);
      });
    }
  });
  // The knot, tied as a bow.
  p.at(-22, -8, -0.9, () => {
    p.shape(C.red, path('M0 0C-6 -10 -15 -10 -14 -3C-14 3 -7 4 0 0C6 -10 15 -10 14 -3C14 3 7 4 0 0Z'), 3);
    p.shape(C.mung, oval(0, -1, 4), 3);
  });
}, { ink: 3.6, border: 10 });

function drawString(g: G, o: Shot, s: State): void {
  const f = s.fighters[o.owner];
  const dir = o.vx < 0 ? -1 : 1;
  let hx = f ? f.x + f.face * 34 : o.x - dir * 200;
  let hy = f ? f.y - 46 : o.y;
  // After a parry or a swap the owner may be anywhere: then only a loose end is drawn.
  if (Math.abs(hx - o.x) > 640 || Math.abs(hy - o.y) > 420 || (hx - o.x) * dir > 0) {
    hx = o.x - dir * 120;
    hy = o.y;
  }
  const ex = o.x - dir * 22;
  const ey = o.y - 6;
  const wave = 15 * (1 - clamp01(o.age / 40)) + 3;
  const n = 24;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const v = i / n;
    const x = lerp(hx, ex, v);
    const y = lerp(hy, ey, v) + Math.sin(v * 13 - o.age * 0.9) * wave * swell(v);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  for (const [color, w] of [[C.cream, 15], [C.ink, 9.5], [C.red, 5]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  }
  g.setLineDash([5, 8]);
  g.strokeStyle = C.mung;
  g.lineWidth = 4;
  g.stroke();
  g.setLineDash([]);
  const spin = 0.82 + 0.18 * Math.sin(o.age * 0.7);
  put(g, lasso(), o.x, o.y, Math.sin(o.age * 0.45) * 0.16, dir * (0.94 + 0.06 * Math.sin(o.age * 0.7)), spin);
}

// ---------------------------------------------------------------- parcel

const KRAFT = '#E8B177';
const parcelArt = (panic: boolean): Art => sprite(-44, -58, 44, 38, (p) => {
  // The alarm clock nobody ordered, taped on top.
  p.tube(C.red, 5, [[-9, -28], [-13, -20]], 3);
  p.tube(C.red, 5, [[9, -28], [13, -20]], 3);
  p.shape(C.mung, path('M-14 -38C-17 -46 -8 -50 -3 -45Z'), 3.2);
  p.shape(C.mung, path('M14 -38C17 -46 8 -50 3 -45Z'), 3.2);
  p.shape(C.red, oval(0, -33, 13));
  p.detail((g) => {
    fill(g, C.cream, oval(0, -33, 8.4));
    line(g, C.ink, 2.8, panic ? path('M0 -33L0 -39M0 -33L-1.500 -38.500') : path('M0 -33L0 -39M0 -33L4 -31'));
  });
  filled(p, panic ? '#FFA27E' : KRAFT, path('M-22 -22L22 -22C25 -22 27 -20 27 -17L26 18C26 21 24 23 21 23L-21 23C-24 23 -26 21 -26 18L-27 -17C-27 -20 -25 -22 -22 -22Z'), (g) => {
    fill(g, panic ? '#E8654F' : '#CB8D55', path('M-30 12C-10 18 14 18 30 8L30 30L-30 30Z'));
    line(g, panic ? '#FFD3BC' : '#FFDDB0', 3.4, path('M-22 -17L-10 -18M12 -18L20 -17'));
    fill(g, C.pink, path('M-7 -26L7 -26L7 -9L3.500 -11.500L0 -9L-3.500 -11.500L-7 -9Z'));
    line(g, '#FFD0E0', 2.4, path('M-2.500 -24L-2.500 -13'));
    // Fragile: a little glass.
    line(g, panic ? '#A83A3A' : '#A8683A', 2.4, path('M16 9L22 9L21 14L17 14ZM19 14L19 18M16.500 18.500L21.500 18.500'));
  });
  p.detail((g) => {
    if (panic) {
      stare(g, 0, -1, 10, 7, 0.34);
      fill(g, C.ink, oval(0, 13, 5, 6));
      fill(g, '#FF6F8E', oval(0, 16, 3, 2.4));
      line(g, C.ink, 2.8, path('M-19 -11L-10 -13.500M19 -11L10 -13.500'));
    } else {
      eyes(g, 0, 1, 10, 4.4);
      line(g, C.ink, 2.8, path('M-17 -5L-9 -8.500M17 -5L9 -8.500M-7 12C-5 9 -3 9 -1 12C1 15 3 15 5 12C6 10 7 10 8 11'));
      cheeks(g, -0.5, 9, 16, 3.6, '#FF9D7A');
    }
    fill(g, '#A6E3F4', path('M-24 -8C-21 -4 -19 -2 -19.500 1C-20 4 -26 4 -26 0C-26 -3 -25 -5 -24 -8Z'));
  });
}, { ink: 3.8, border: 11 });
const parcel = parcelArt(false);
const parcelHot = parcelArt(true);

/** Three little strokes on each side: "tick!" */
const tickMarks = sprite(-46, -30, 46, 18, (p) => p.detail((g) => {
  for (const [color, w] of [[C.cream, 9], [C.ink, 6], [C.mung, 2.6]] as const) {
    line(g, color, w, path('M-24 -6L-34 -10M-23 4L-33 5M-19 -15L-26 -22M24 -6L34 -10M23 4L33 5M19 -15L26 -22'));
  }
}), { border: 0, res: 1.6 });

function drawParcel(g: G, o: Shot): void {
  const spec = SHOTS.parcel;
  const k = clamp01(o.age / spec.life);
  if (k > 0.6) blastRing(g, o.x, o.y, spec.blast! * (0.6 + 0.4 * o.pw), (k - 0.6) / 0.4, o.age);
  const beat = frac(o.age * o.age * 0.0016 + o.age * 0.05);
  const hot = k > 0.68 || (k > 0.3 && beat < 0.3);
  const thump = beat < 0.35 ? Math.sin((beat / 0.35) * Math.PI) : 0;
  // Squashes on the bounce, stretches in flight.
  const flat = o.vy < 0 && o.vy > -1.2 ? 0 : Math.min(0.12, Math.abs(o.vy) * 0.012);
  const turn = Math.sin(o.age * 0.42) * 0.22 * (1 - k * 0.6) + (k > 0.68 ? Math.sin(o.age * 2.6) * 0.06 : 0);
  const big = 1 + thump * 0.08 + (k > 0.68 ? (k - 0.68) * 0.5 : 0);
  put(g, hot ? parcelHot() : parcel(), o.x, o.y, turn, big * (1 - flat), big * (1 + flat));
  if (thump > 0.3) put(g, tickMarks(), o.x, o.y - 32, turn, 0.8 + thump * 0.4);
}

// ---------------------------------------------------------------- puddle

const coffeePuddle = sprite(-72, -26, 72, 26, (p) => {
  filled(p, COFFEE_LOW, path('M-56 1C-58 -8 -42 -10 -32 -11C-20 -15 -4 -14 6 -13C18 -16 32 -12 40 -9C54 -8 62 -3 58 4C56 11 38 12 26 13C12 17 -12 16 -26 14C-42 14 -54 11 -56 1Z'), (g) => {
    fill(g, COFFEE, oval(-1, -1, 47, 9.500));
    line(g, MILK, 3.4, (h) => {
      h.ellipse(-26, 0, 12, 3.6, 0, 0.6, 5.4);
      h.moveTo(-28, 0.5);
      h.ellipse(-26, 0, 5, 1.6, 0, 3, 5.8);
    });
    line(g, '#E3B07E', 3, path('M10 -9C22 -10 32 -7 40 -4'));
  });
  p.detail((g) => {
    // Too hot even for itself.
    line(g, C.ink, 2.8, path('M12 -4L17 -1L12 2M32 -4L27 -1L32 2'));
    fill(g, C.ink, oval(22, 4, 3.4, 2.4));
    fill(g, '#FF8A6B', oval(9.500, 4, 3.4, 2));
    fill(g, '#FF8A6B', oval(35, 4, 3.4, 2));
  });
  p.shape(COFFEE, oval(-62, 6, 5, 3.4), 3);
  p.shape(COFFEE, oval(65, -4, 4, 3), 3);
}, { ink: 3.8, border: 11 });

/** A wavy line climbing from (0, 0), for steam and stench. */
const wavy = (tall: number, wide: number): [number, number][] =>
  Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * TAU * 0.9) * wide * (0.6 + i / 30), (-tall * i) / 12]);
const wisp = sprite(-18, -40, 18, 8, (p) => {
  p.tube('#FFFFFF', 9.5, wavy(31, -7), 4);
}, { border: 9, res: 1.6 });

function drawPuddle(g: G, o: Shot): void {
  const spec = SHOTS.puddle;
  const floor = o.y + 12;
  const k = Math.min(outBack(clamp01((o.age + 2) / 10)), clamp01((spec.life + 1 - o.age) / 14));
  if (k <= 0) return;
  put(g, coffeePuddle(), o.x, floor - 5, 0, k * (1 + 0.02 * Math.sin(o.age * 0.2)), k);
  for (let i = 0; i < 4; i++) {
    const v = frac(o.age * 0.017 + i * 0.27);
    put(g, wisp(), o.x + [-34, 26, -6, 44][i]! * k, floor - 10 - v * 30, Math.sin(o.age * 0.08 + i) * 0.14, (i & 1 ? -1 : 1) * swell(v) * 0.85 * k + 0.001, swell(v) * k + 0.01);
  }
}

// ---------------------------------------------------------------- icecube

const cubeShape = path('M-16 -20L16 -20C20 -20 22 -18 22 -14L21 16C21 20 19 22 15 22L-15 22C-19 22 -21 20 -21 16L-22 -14C-22 -18 -20 -20 -16 -20Z');
const iceBlock = (p: Pen, face: Path): void => {
  filled(p, '#BDEAF8', cubeShape, (g) => {
    fill(g, '#83CDEB', path('M-26 14C-8 18 8 16 13 10C16 2 15 -10 14 -26L30 -26L30 30L-26 30Z'));
    fill(g, '#E9FAFF', path('M-17 -15L6 -16C2 -10 -10 -8 -14 2Z'));
    line(g, '#fff', 3, path('M-13 -13.500L-3 -14.500M-16.500 -9L-16.500 -5'));
    dots(g, '#E9FAFF', [[-13, 14, 2.4], [10, -11, 1.8], [-7, 17, 1.4]]);
  });
  p.detail(face);
};
const iceCube = bit(38, (p) => iceBlock(p, (g) => {
  eyes(g, -2, 0, 7.5, 3.3);
  smile(g, -2, 4.4, 4, 2.6);
  cheeks(g, -2, 6, 12.5, 3.2);
}), 3.6, 11, 2);

const chill = sprite(-44, -14, 10, 14, (p) => p.detail((g) => {
  for (const [x0, x1, y, w] of [[-40, 0, -8, 5], [-32, 0, 1, 6.5], [-42, 0, 9, 4]] as const) {
    fill(g, C.cream, path(`M${x0 - 3} ${y}L${x1} ${y - w}L${x1} ${y + w}Z`));
    fill(g, '#8FD8F2', path(`M${x0 + 4} ${y}L${x1} ${y - w * 0.55}L${x1} ${y + w * 0.55}Z`));
  }
}), { border: 0, res: 1.6 });

function drawIcecube(g: G, o: Shot): void {
  const a = Math.atan2(o.vy, o.vx);
  put(g, chill(), o.x - Math.cos(a) * 20, o.y - Math.sin(a) * 20, a, 1 + 0.15 * Math.sin(o.age * 1.1), 1);
  put(g, iceCube(), o.x, o.y, o.age * 0.13 * o.dir, 0.94);
}

// ---------------------------------------------------------------- dart

const toothpick = sprite(-46, -18, 44, 18, (p) => {
  // Dragonfly wings for feathers.
  p.shape('#BFEFFB', path('M-19 -2C-22 -13 -34 -16 -38 -11C-38 -6 -30 -2 -21 0Z'), 3);
  p.shape('#BFEFFB', path('M-19 2C-22 13 -34 16 -38 11C-38 6 -30 2 -21 0Z'), 3);
  filled(p, '#F6DC92', path('M-32 -3C-26 -5 14 -5 20 -4L37 0L20 4C14 5 -26 5 -32 3C-34 2 -34 -2 -32 -3Z'), (g) => {
    line(g, '#FFF6D2', 2.2, path('M-28 -2L16 -2'));
    fill(g, C.pandan, path('M-15 -7L-6 -7L-6 7L-15 7Z'));
    fill(g, C.leaf, path('M-12 -7L-9.500 -7L-9.500 7L-12 7Z'));
    fill(g, '#FFF6D2', path('M24 -7L40 -7L40 7L24 7Z'));
  }, 3.4);
}, { ink: 3.4, border: 9, res: 2 });

const streak = sprite(-64, -10, 4, 10, (p) => p.detail((g) => {
  fill(g, C.cream, path('M-62 0L0 -8L0 8Z'));
  fill(g, '#A8E3C8', path('M-52 0L0 -4.500L0 4.500Z'));
}), { border: 0, res: 1.4 });

function drawDart(g: G, o: Shot): void {
  const a = Math.atan2(o.vy, o.vx);
  const c = Math.cos(a);
  const s = Math.sin(a);
  put(g, streak(), o.x - c * 24, o.y - s * 24, a, Math.min(1, o.age / 4 + 0.2), 1);
  put(g, toothpick(), o.x, o.y, a + Math.sin(o.age * 1.3) * 0.04, 1, 1 - 0.35 * Math.abs(Math.sin(o.age * 0.8)));
}

// ---------------------------------------------------------------- wind

/** A stack of spinning rings from the floor up. Writes nothing but paths, so the caller chooses colours. */
function funnel(
  g: G, x: number, floor: number, h: number, wide: number, foot: number, n: number, spin: number, sway: number, flare: number,
  colors: readonly string[], lite: string, ink: number, border: number,
): void {
  g.lineJoin = g.lineCap = 'round';
  const at = (i: number) => {
    const v = i / (n - 1);
    const thick = (h / n) * (0.85 + 0.35 * v);
    return {
      x: x + Math.sin(spin * 0.35 + v * 4.2) * sway * (1.1 - 0.6 * v),
      y: floor + 3 - thick - v * (h - thick * 2),
      w: lerp(foot, wide, v ** flare) * (1 + 0.06 * Math.sin(spin * 0.8 + i * 1.9)),
      h: thick,
    };
  };
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const b = at(i);
    g.moveTo(b.x + b.w, b.y);
    g.ellipse(b.x, b.y, b.w, b.h, 0, 0, TAU);
  }
  for (const [color, w] of [[C.cream, ink + border], [C.ink, ink]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w * 2;
    g.stroke();
  }
  // One silhouette: closed rings would make a caterpillar of it.
  for (let i = 0; i < n; i++) {
    const b = at(i);
    g.fillStyle = colors[i % colors.length]!;
    g.beginPath();
    g.ellipse(b.x, b.y, b.w, b.h, 0, 0, TAU);
    g.fill();
  }
  for (const pass of [0, 1]) {
    // Dark and light arcs racing across the front, some of them whipping out past the edge.
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const b = at(i);
      const a = frac(spin * 0.13 + i * 0.41 + pass * 0.45) * 3.4 - 0.5;
      const w = b.w * (pass ? 0.84 : i % 3 ? 0.98 : 1.22);
      const y = b.y + b.h * (pass ? -0.1 : 0.35);
      g.moveTo(b.x + Math.cos(a) * w, y + Math.sin(a) * b.h * 0.55);
      g.ellipse(b.x, y, w, b.h * 0.55, 0, a, a + (pass ? 0.8 : 1.5));
    }
    g.strokeStyle = pass ? lite : C.ink;
    g.lineWidth = pass ? ink * 1.7 : ink * 1.15;
    g.stroke();
  }
  // Looking into the open top.
  const b = at(n - 1);
  g.fillStyle = lite;
  g.beginPath();
  g.ellipse(b.x, b.y - b.h * 0.22, b.w * 0.8, b.h * 0.5, 0, 0, TAU);
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = ink * 0.8;
  g.stroke();
  g.beginPath();
  g.ellipse(b.x, b.y - b.h * 0.18, b.w * 0.42, b.h * 0.24, 0, spin % TAU, (spin % TAU) + 4.4);
  g.stroke();
}

const leafBit = [['#8FD06A', '#4FA65B'], ['#FFC65C', '#E08A2E']].map(([a, b]) => bit(20, (p) => {
  filled(p, a!, path('M-14 3C-10 -8 4 -11 14 -5C10 7 -4 11 -14 3Z'), (g) => line(g, b!, 2.4, path('M-16 4C-6 1 4 -2 12 -4')));
}, 3, 8));

const windFace = sprite(-34, -24, 34, 26, (p) => p.detail((g) => {
  eyes(g, 0, -5, 14, 5.4, 1.2);
  cheeks(g, 0, 5, 22, 5.4);
  fill(g, C.ink, path('M-8 4C-3 6 3 6 8 4C8 13 4 17 0 17C-4 17 -8 13 -8 4Z'));
  fill(g, '#FF7DA8', oval(0, 13, 4, 3));
}), { border: 0, res: 2 });

function drawTwister(g: G, o: Shot): void {
  const spec = SHOTS.twister;
  const [hw, hh] = spec.box!;
  const floor = o.y + hh;
  const k = Math.min(outBack(clamp01((o.age + 2) / 12)), clamp01((spec.life + 1 - o.age) / 10));
  if (k <= 0.02) return;
  // Air being dragged in along the floor.
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const v = frac(o.age * 0.045 + i * 0.25);
    const s = i & 1 ? 1 : -1;
    const far = lerp(125, 26, v);
    const y = floor - 8 - (i > 1 ? 34 : 8);
    g.beginPath();
    g.moveTo(o.x + s * (far + 34 * swell(v)), y + 3);
    g.quadraticCurveTo(o.x + s * (far + 14), y - 5, o.x + s * far, y);
    g.strokeStyle = C.cream;
    g.lineWidth = 9 * swell(v);
    g.stroke();
    g.strokeStyle = '#6CCFC9';
    g.lineWidth = 5 * swell(v);
    g.stroke();
  }
  for (let i = 0; i < 2; i++) {
    const a = o.age * 0.23 + i * Math.PI;
    if (Math.sin(a) < 0) put(g, leafBit[i]!(), o.x + Math.cos(a) * 46, floor - (50 + i * 56) * k, a * 2, k * 0.8);
  }
  funnel(g, o.x, floor, hh * 2 * k, hw * 1.12 * k, 9 * k, 9, o.age * 0.6, 9, 1.5, ['#8FE3DC', '#B5F0E6'], '#F4FFFB', 3, 5);
  const v = 0.66;
  put(g, windFace(), o.x + Math.sin(o.age * 0.21 + v * 4.2) * 6, floor - hh * 2 * v * k, Math.sin(o.age * 0.3) * 0.12, k * o.dir, k);
  for (let i = 0; i < 2; i++) {
    const a = o.age * 0.23 + i * Math.PI;
    if (Math.sin(a) >= 0) put(g, leafBit[i]!(), o.x + Math.cos(a) * 46, floor - (44 + i * 56) * k, a * 2, k);
  }
}

// ---------------------------------------------------------------- minifly

const FLY_PAINT = [[C.red, C.mung], [C.blue, '#fff'], [C.mung, C.red], [C.pink, '#fff']] as const;
const flyBody = FLY_PAINT.map(([color, dot]) => sprite(-34, -18, 32, 18, (p) => {
  p.tube('#A8D872', 7.5, [[-27, 1], [-10, 0], [2, 0]], 3.2);
  p.detail((g) => {
    line(g, '#5DA84E', 2.4, path('M-21 -2.500L-21 3.500M-13 -2.500L-13 3'));
    line(g, '#E0F5B8', 1.8, path('M-26 -0.800L-3 -1.600'));
  });
  // It balances on this beak when it is not chasing people.
  p.shape('#A8D872', path('M14 3L27 9C22 11 14 10 9 7Z'), 3);
  p.shape(color, oval(9, 0, 9.5, 9), 3.4);
  p.detail((g) => {
    stare(g, 11, -1, 4.6, 4.2, 0.55, 1);
    dots(g, dot, [[3, -4, 1.4], [3, 4, 1.4]]);
    line(g, C.ink, 2, path('M8 5C10 7 13 7 15 5'));
  });
}, { ink: 3.2, border: 9, res: 2 }));
const flyWing = FLY_PAINT.map(([color, dot]) => sprite(-22, -34, 26, 8, (p) => {
  p.shape(color, path('M-1 0C-14 -8 -17 -24 -9 -27C-1 -29 3 -14 1 0Z'), 3);
  p.shape(color, path('M0 0C2 -12 12 -27 19 -24C25 -20 13 -5 2 1Z'), 3);
  p.detail((g) => {
    dots(g, dot, [[-8, -20, 2.4], [-5, -11, 1.8], [15, -18, 2.4], [9, -9, 1.8]]);
  });
}, { ink: 3, border: 8, res: 2 }));

function drawMinifly(g: G, o: Shot): void {
  const a = Math.atan2(o.vy, o.vx);
  const d = Math.cos(a) < 0 ? -1 : 1;
  const k = Math.min(1, (o.age + 2) / 7, (SHOTS.minifly.life + 1 - o.age) / 8) * 1.02;
  const flap = Math.sin(o.age * 1.9 + o.n * 2);
  const y = o.y + Math.sin(o.age * 0.2 + o.n) * 2;
  const wing = flyWing[o.n & 3]!();
  put(g, wing, o.x + Math.sin(a) * 2, y - 1, a - 0.35 * d, k * 0.86, k * d * (0.35 + 0.65 * Math.abs(flap)) * 0.9);
  put(g, flyBody[o.n & 3]!(), o.x, y, a, k, k * d);
  put(g, wing, o.x + Math.sin(a) * 2, y - 2, a + 0.1 * d, k, k * d * (0.3 + 0.7 * Math.abs(Math.sin(o.age * 1.9 + o.n * 2 + 0.7))));
}

// ---------------------------------------------------------------- spit

const SLIME = '#A7DB5A';
const SLIME_LOW = '#74B23C';
const spitBlob = sprite(-50, -34, 38, 36, (p) => {
  const blob = path('M27 1C27 15 15 24 1 24C-8 24 -12 19 -18 19C-24 19 -29 25 -35 22C-40 18 -30 13 -29 8C-33 6 -44 8 -44 2C-44 -4 -32 -2 -28 -7C-31 -12 -38 -15 -34 -19C-29 -22 -22 -15 -16 -17C-10 -20 -8 -25 2 -25C17 -24 27 -13 27 1Z');
  filled(p, SLIME, blob, (g) => {
    fill(g, SLIME_LOW, path('M-46 12C-30 6 -18 14 -6 16C10 18 20 12 30 2L30 34L-46 34Z'));
    line(g, '#EFFFC6', 4.4, path('M4 -19C11 -18 17 -14 20 -8'));
    fill(g, '#EFFFC6', oval(-10, -10, 4, 2.6, -0.4));
    line(g, '#EFFFC6', 2.6, oval(-19, 5, 4.4));
    line(g, '#EFFFC6', 2, oval(-10, 12, 2.6));
  });
  p.detail((g) => {
    // Rather pleased with itself.
    stare(g, 8, -4, 7.6, 6.2, 0.45, 1.6, 0.6);
    line(g, C.ink, 3, path('M-7 -9C-3 -11 3 -10 7 -6M9 -6C13 -10 19 -10 22 -8'));
    line(g, C.ink, 2.8, path('M0 8C5 13 13 12 17 7'));
    fill(g, '#FF7DA8', path('M6 11C10 11.500 13 10.500 14.500 9.500C16 14 14 18 11 18C8 18 6 15 6 11Z'));
    line(g, C.ink, 2.4, path('M6 11C6 15 8 18 11 18C14 18 16 14 14.500 9.500'));
  });
}, { ink: 3.8, border: 11 });

function drawSpit(g: G, o: Shot): void {
  const k = 1 + (o.pw - 1) * 0.5;
  const a = Math.atan2(o.vy, o.vx);
  const d = Math.cos(a) < 0 ? -1 : 1;
  const wob = Math.sin(o.age * 0.6) * 0.1;
  // Two smaller drops keep up behind it.
  for (let i = 1; i <= 2; i++) {
    const back = 13 + i * 15 * k;
    put(g, slimeDrop(), o.x - Math.cos(a) * back * 1.3, o.y - Math.sin(a) * back * 1.3 + Math.sin(o.age * 0.7 + i * 2) * 5, a - Math.PI / 2, (0.95 - i * 0.22) * k);
  }
  put(g, spitBlob(), o.x, o.y, a, k * (0.95 + wob), k * d * (0.95 - wob));
}

// ---------------------------------------------------------------- stink

const housefly = [1, 0.45].map((up) => bit(17, (p) => {
  for (const s of [-1, 1]) p.shape('#EAFBFF', oval(-1 + s * 4.5, -6 * up, 3.6, 6.4 * up + 1, s * 0.5), 2.4);
  p.shape('#6B5A86', oval(-1, 1, 7, 5.4), 2.8);
  p.shape(C.red, oval(5.5, -0.5, 3.4), 2.4);
  p.detail((g) => {
    fill(g, '#fff', oval(6.4, -1.4, 1.2));
    line(g, '#A595C4', 1.8, path('M-3 -2L-3 4.500M0 -2.500L0 5'));
  });
}, 2.8, 5, 2));

const stinkLine = sprite(-14, -40, 14, 8, (p) => {
  p.tube(GAS, 9, wavy(30, -5), 3.6);
}, { border: 7, res: 1.6 });

const stinkCloud = sprite(-74, -68, 74, 66, cloud(GAS, [
  [0, -26, 27], [-30, -12, 24], [30, -14, 23], [-38, 14, 17], [37, 13, 19], [-15, 23, 25], [17, 24, 24], [0, 2, 34],
], (g) => {
  dots(g, GAS_LOW, [[-38, 14, 15], [37, 13, 17], [-15, 23, 23], [17, 24, 22]]);
  dots(g, GAS, [[-35, 6, 15], [34, 5, 17], [-15, 14, 23], [17, 15, 22], [0, 0, 30]]);
  line(g, GAS_LITE, 5, (h) => {
    h.arc(0, -26, 19, 3.7, 5.2);
    h.moveTo(-46, -18);
    h.arc(-30, -12, 17, 3.5, 4.7);
  });
  // Green about the gills, tongue out.
  line(g, C.ink, 4, path('M-25 -9C-20 -13 -14 -13 -9 -9M9 -9C14 -13 20 -13 25 -9'));
  fill(g, C.ink, path('M-25 -8L-9 -8C-10 0 -14 2 -17 2C-20 2 -24 0 -25 -8ZM25 -8L9 -8C10 0 14 2 17 2C20 2 24 0 25 -8Z'));
  fill(g, '#fff', oval(-15, -5.500, 2));
  fill(g, '#fff', oval(19, -5.500, 2));
  line(g, C.ink, 3.8, path('M-15 13C-10 8 -6 8 -2 12C2 16 7 16 14 10'));
  fill(g, '#FF7DA8', path('M1 14C5 16 9 15 12 12C16 22 13 29 8 28C3 28 0 22 1 14Z'));
  line(g, C.ink, 3, path('M1 14C0 22 3 28 8 28C13 29 16 22 12 12'));
  cheeks(g, 0, 7, 29, 6, '#8FC04A');
}), { ink: 4, border: 11, res: 1.6 });

function drawStink(g: G, o: Shot): void {
  const spec = SHOTS.stink;
  const k = Math.min(outBack(clamp01((o.age + 2) / 10)), clamp01((spec.life + 1 - o.age) / 16));
  if (k <= 0.02) return;
  const breath = Math.sin(o.age * 0.13);
  for (let i = 0; i < 3; i++) {
    const v = frac(o.age * 0.02 + i / 3);
    put(g, stinkLine(), o.x + (i - 1) * 32, o.y - 40 * k - v * 26, 0, swell(v) * k + 0.001);
  }
  g.globalAlpha = 0.88;
  put(g, stinkCloud(), o.x, o.y, breath * 0.03, k * (0.96 + breath * 0.04), k * (0.96 - breath * 0.04));
  g.globalAlpha = 1;
  for (let i = 0; i < 3; i++) {
    const a = o.age * (0.11 + 0.02 * i) + i * 2.3;
    const back = Math.sin(a) < 0;
    const x = o.x + Math.cos(a) * (60 - i * 7) * k;
    const y = o.y - 22 + i * 20 + Math.sin(a * 2.3) * 13;
    put(g, housefly[(o.age >> 1) & 1]!(), x, y, Math.sin(a * 3) * 0.3, (back ? 0.85 : 1.05) * (Math.sin(a) > 0 ? -1 : 1) * k, (back ? 0.85 : 1.05) * k);
  }
}

// ---------------------------------------------------------------- tail

const SKIN = '#7ADB3C';
const SKIN_LOW = '#4DB235';

/** The end that used to be attached, with first aid and a will of its own. */
const stump = sprite(-26, -26, 28, 26, (p) => {
  p.shape(SKIN, oval(-3, 0, 14, 13.5));
  p.shape('#FFF6EC', path('M-1 -14C8 -14 14 -7 14 0C14 7 8 14 -1 14C3 6 3 -6 -1 -14Z'), 3);
  p.detail((g) => line(g, '#FF7DA8', 4, path('M4.5 1L12 1M8.2 -3L8.2 5')));
  p.at(-3, -12, 0, () => {
    for (const s of [-1, 1]) {
      p.shape('#fff', oval(s * 6.4 + 2, -2, 6.2, 6.8), 3);
      p.detail((g) => fill(g, C.ink, oval(s * 6.4 + 3.6, -1.4, 2.8, 3.4)));
    }
  });
}, { ink: 3.6, border: 10, res: 2 });

const TAIL_N = 11;
const tailX = new Float32Array(TAIL_N + 1);
const tailY = new Float32Array(TAIL_N + 1);

function drawTail(g: G, o: Shot): void {
  const life = SHOTS.tail.life;
  const d = o.vx < 0 ? -1 : 1;
  const k = Math.min(1, (o.age + 3) / 8, (life + 1 - o.age) / 9);
  const hop = Math.max(-1, Math.min(1, o.vy * 0.16));
  const beat = o.age * 0.62;
  for (let i = 0; i <= TAIL_N; i++) {
    const v = i / TAIL_N;
    // Thick end in front; the tip curls up and whips from side to side.
    tailX[i] = o.x + d * k * (17 - 66 * v + 8 * v * v + Math.sin(beat * 0.5 - v * 3) * 5 * v);
    tailY[i] = o.y + k * (9 - 42 * v * v * (0.75 + 0.25 * Math.sin(beat)) + Math.sin(beat - v * 5.2) * 9 * (0.15 + v) - hop * 12 * v);
  }
  const edge = (i: number, s: number): void => {
    const a = Math.max(0, i - 1);
    const b = Math.min(TAIL_N, i + 1);
    const dx = tailX[b]! - tailX[a]!;
    const dy = tailY[b]! - tailY[a]!;
    const m = ((13 * (1 - i / TAIL_N) ** 0.8 + 1) * k * s) / (Math.hypot(dx, dy) || 1);
    g.lineTo(tailX[i]! - dy * m, tailY[i]! + dx * m);
  };
  g.beginPath();
  for (let i = 0; i <= TAIL_N; i++) edge(i, 1);
  for (let i = TAIL_N; i >= 0; i--) edge(i, -1);
  g.closePath();
  stamp(g, SKIN, 3.4, 5);
  g.fillStyle = SKIN_LOW;
  for (let i = 2; i < TAIL_N - 1; i += 2) {
    g.beginPath();
    edge(i, d);
    edge(i + 1, d);
    edge(i + 1, d * 0.05);
    edge(i, d * -0.25);
    g.closePath();
    g.fill();
  }
  put(g, stump(), tailX[0]!, tailY[0]!, d * (Math.sin(beat) * 0.12 + hop * 0.2), d * k, k);
}

// ---------------------------------------------------------------- booger

const SNOT = '#D5E35C';
const SNOT_LOW = '#A9BD3B';
const boogerAir = sprite(-38, -26, 30, 26, (p) => {
  filled(p, SNOT, path('M20 -2C21 10 11 18 0 17C-8 17 -10 12 -16 13C-22 14 -28 10 -33 5C-26 5 -22 3 -19 0C-23 -4 -28 -7 -31 -13C-24 -12 -18 -10 -13 -13C-8 -17 -4 -19 3 -18C13 -17 20 -11 20 -2Z'), (g) => {
    fill(g, SNOT_LOW, path('M-30 8C-14 4 -6 12 4 11C12 10 18 4 24 -4L24 24L-30 24Z'));
    line(g, '#FBFFCB', 3.4, path('M4 -13C9 -12 13 -9 15 -5'));
  });
  p.detail((g) => {
    eyes(g, 4, -2, 6, 3);
    line(g, C.ink, 2.4, path('M0 6C3 9 6 9 9 6'));
  });
}, { ink: 3.5, border: 10, res: 2 });

const boogerFlat = sprite(-40, -36, 40, 12, (p) => {
  filled(p, SNOT, path('M-16 -9C-15 -22 -7 -27 1 -26C10 -26 16 -20 17 -10C20 -5 28 -7 32 -2C35 3 28 6 20 5C12 7 6 4 0 5C-8 7 -14 4 -20 6C-28 6 -34 4 -32 -1C-29 -6 -20 -4 -16 -9Z'), (g) => {
    fill(g, SNOT_LOW, path('M-36 -2C-20 -4 -14 0 0 -1C14 -1 22 -2 36 -4L36 12L-36 12Z'));
    line(g, '#FBFFCB', 3.4, path('M-10 -15C-8 -20 -5 -22 -1 -22'));
  });
  p.detail((g) => {
    // Waiting for a foot.
    line(g, C.ink, 2.6, path('M-9 -13L-3 -11M11 -13L5 -11'));
    eyes(g, 1, -9.5, 6, 2.7);
    line(g, C.ink, 2.4, path('M-4 -4C-1 -1 4 -1 7 -4'));
  });
}, { ink: 3.5, border: 10, res: 2 });

function drawBooger(g: G, o: Shot): void {
  const k = Math.min(1, (o.age + 2) / 6, (SHOTS.booger.life + 1 - o.age) / 10) * 1.02;
  if (o.vy !== 0) {
    const a = Math.atan2(o.vy, o.vx);
    const d = Math.cos(a) < 0 ? -1 : 1;
    const wob = Math.sin(o.age * 0.7 + o.n) * 0.09;
    put(g, boogerAir(), o.x, o.y, a, k * (1 + wob), k * d * (1 - wob));
    return;
  }
  const floor = o.y + 16;
  const v = Math.sin(o.age * 0.14 + o.n * 1.7);
  // Threads that never quite let go of the air above.
  g.lineCap = 'round';
  g.beginPath();
  for (let i = -1; i <= 1; i += 2) {
    const x = o.x + i * 20 * k;
    g.moveTo(x, floor - 2);
    g.quadraticCurveTo(x + i * 2, floor - 12, x + i * (5 + v * 3), floor - (18 + v * 4 * i) * k);
  }
  g.strokeStyle = C.ink;
  g.lineWidth = 7;
  g.stroke();
  g.strokeStyle = SNOT;
  g.lineWidth = 3;
  g.stroke();
  put(g, boogerFlat(), o.x, floor, 0, k * (1 + v * 0.05), k * (1 - v * 0.07));
}

// ---------------------------------------------------------------- shout

const SHOUT = [word('VỀ', '#FFE46B', 74), word('ĂN', '#FFFFFF', 82), word('CƠM!', '#FFE46B', 66)];

const riceBowl = sprite(-50, -66, 54, 40, (p) => {
  p.tube(C.red, 5, [[14, -14], [30, -36], [44, -58]], 3);
  p.tube(C.red, 5, [[6, -16], [18, -40], [30, -62]], 3);
  filled(p, '#FFFFFF', path('M-30 -4C-32 -16 -22 -22 -16 -22C-12 -31 4 -33 10 -25C20 -26 30 -16 29 -4Z'), (g) => {
    line(g, '#D7E9F2', 3, path('M-18 -12L-13 -14M-4 -20L1 -19M12 -14L17 -12M0 -9L5 -10'));
  });
  filled(p, C.cream, path('M-36 -6C-36 -9 36 -9 36 -6C36 12 24 26 12 27L12 32L-12 32L-12 27C-24 26 -36 12 -36 -6Z'), (g) => {
    line(g, C.blue, 4.4, path('M-40 -1C-20 2 20 2 40 -1'));
    fill(g, '#E6D9EC', path('M10 40C26 28 32 10 34 -8L44 -8L44 40Z'));
  });
  p.detail((g) => {
    eyes(g, 0, 10, 10, 4);
    fill(g, C.ink, oval(0, 18, 3.4, 4));
    cheeks(g, 0, 16, 17, 4);
  });
}, { ink: 4, border: 11, res: 1.6 });

const friedFish = sprite(-44, -26, 44, 26, (p) => {
  filled(p, '#F0A04B', path('M36 0C30 -14 10 -18 -8 -13C-14 -10 -18 -6 -22 -4C-28 -10 -34 -14 -38 -12C-36 -4 -36 4 -38 12C-34 14 -28 10 -22 4C-18 6 -14 10 -8 13C10 18 30 14 36 0Z'), (g) => {
    fill(g, '#C96F2C', path('M-40 6C-10 14 20 14 40 -2L40 30L-40 30Z'));
    line(g, '#A5522A', 3, path('M-4 -8L4 6M6 -9L14 5'));
  });
  p.detail((g) => line(g, C.ink, 2.8, path('M23 -6L29 -1M29 -6L23 -1')));
}, { ink: 3.6, border: 10, res: 1.6 });

/** A fat crescent whose front reaches x and whose tips trail 96 behind it. */
function crescent(g: G, x: number, y: number, d: number, h: number, thick: number): void {
  const c = x - d * 96;
  g.beginPath();
  g.ellipse(c, y, 96, h, 0, d > 0 ? -Math.PI / 2 : Math.PI * 1.5, d > 0 ? Math.PI / 2 : Math.PI / 2, d < 0);
  g.quadraticCurveTo(c + d * 6, y + h * 0.98, c + d * 4, y + h * 0.9);
  g.ellipse(c, y, 96 - thick, h * 0.86, 0, Math.PI / 2, d > 0 ? -Math.PI / 2 : Math.PI * 1.5, d > 0);
  g.quadraticCurveTo(c + d * 6, y - h * 0.98, c, y - h);
  g.closePath();
}

const VOICE = ['#F2506B', '#FF8A4D', '#FFC24D', '#FFE79A'] as const;

function drawShout(g: G, o: Shot): void {
  const spec = SHOTS.shout;
  const [hw, hh] = spec.box!;
  const d = o.vx < 0 ? -1 : 1;
  const k = Math.min(outBack(clamp01((o.age + 2) / 11)), 0.3 + clamp01((spec.life + 1 - o.age) / 8) * 0.7);
  const pulse = o.age * 0.55;
  // The echo first, the loudest wave last.
  for (let j = 3; j >= 0; j--) {
    const h = hh * k * (1 - j * 0.11) + Math.sin(pulse - j * 1.3) * 7;
    crescent(g, o.x + d * (hw - j * 33 + Math.sin(pulse - j * 1.1) * 4), o.y, d, h, 42 - j * 5);
    stamp(g, VOICE[j]!, 4.6 - j * 0.4, 7 - j);
  }
  // A bright line along the front.
  g.beginPath();
  g.ellipse(o.x + d * (hw - 96), o.y, 84, hh * k * 0.9, 0, d > 0 ? -0.95 : Math.PI + 0.95, d > 0 ? 0.1 : Math.PI - 0.1, d < 0);
  g.strokeStyle = '#FFB3C0';
  g.lineWidth = 7;
  g.stroke();
  const throb = 1 + 0.07 * Math.sin(o.age * 0.9);
  put(g, SHOUT[0]!(), o.x - d * 5, o.y - 116 * k, -0.08 + Math.sin(pulse) * 0.06, k * throb);
  put(g, SHOUT[1]!(), o.x + d * 4, o.y - 28 * k, 0.05 + Math.sin(pulse + 2) * 0.06, k * throb * 1.05);
  put(g, SHOUT[2]!(), o.x, o.y + 60 * k, -0.04 + Math.sin(pulse + 4) * 0.06, k * throb);
  // Dinner comes along.
  put(g, riceBowl(), o.x - d * (18 - Math.sin(pulse) * 6), o.y - (hh + 8) * k - Math.abs(Math.sin(o.age * 0.28)) * 16, d * 0.2 + Math.sin(o.age * 0.28) * 0.18, d * 0.95 * k, 0.95 * k);
  put(g, friedFish(), o.x - d * (66 + Math.sin(pulse * 0.7) * 10), o.y - 76 * k - Math.abs(Math.sin(o.age * 0.24 + 1)) * 26, o.age * 0.17 * d, 0.95 * k);
}

// ---------------------------------------------------------------- megaclaw

const SHELL = '#F56F3D';
const SHELL_LOW = '#D2502F';
const SHELL_LITE = '#FFB083';

/** Right half of the pincer; its hinge is at (0, 0) and it points up. */
const pincer = sprite(-58, -190, 78, 50, (p) => {
  const shape = path('M34 14C58 -20 60 -80 42 -114C27 -146 -4 -166 -40 -172C-18 -150 -2 -122 -3 -94Q-16 -86 -5 -75Q-18 -65 -7 -53Q-20 -43 -11 -30C-9 -14 -20 -4 -28 4C-24 28 16 36 34 14Z');
  filled(p, SHELL, shape, (g) => {
    fill(g, SHELL_LOW, path('M60 30C72 -30 66 -90 44 -122C26 -150 0 -166 -30 -172L60 -190L90 -60Z'));
    fill(g, SHELL, path('M28 24C48 -20 50 -78 33 -110C18 -138 0 -152 -22 -160L-40 -120L-40 20Z'));
    line(g, SHELL_LITE, 8, path('M24 -18C32 -52 30 -84 19 -106'));
    dots(g, SHELL_LOW, [[10, -20, 5], [18, -40, 3.6], [6, -52, 3], [12, -84, 3.6]]);
    fill(g, '#5E2E56', path('M-60 -190L40 -190L16 -132C4 -142 -14 -138 -26 -146Z'));
    line(g, '#9A5E8E', 5, path('M-14 -158C-4 -153 4 -147 9 -141'));
  });
}, { ink: 6, border: 16, res: 1.3 });

const clawPalm = sprite(-98, -54, 98, 72, (p) => {
  filled(p, SHELL, path('M-74 -14C-80 -40 -42 -44 0 -42C42 -44 80 -40 74 -14C78 20 52 48 0 50C-52 48 -78 20 -74 -14Z'), (g) => {
    fill(g, SHELL_LOW, path('M-90 10C-50 40 50 40 90 0L90 70L-90 70Z'));
    line(g, SHELL_LITE, 7, path('M-60 -22C-52 -32 -38 -34 -24 -34'));
    dots(g, SHELL_LOW, [[-58, 0, 4], [-48, 12, 3], [58, -2, 4], [50, 14, 3]]);
  });
  p.detail((g) => {
    // It has been looking forward to this.
    stare(g, 0, -8, 19, 13, 0.5, 0, -3);
    line(g, C.ink, 7, path('M-40 -28L-11 -17M40 -28L11 -17'));
    fill(g, C.ink, path('M-22 14C-8 19 8 19 22 14C20 31 10 36 0 36C-10 36 -20 31 -22 14Z'));
    fill(g, '#fff', path('M-16 16L-6 18L-12 26ZM16 16L6 18L12 26Z'));
    fill(g, '#FF7DA8', oval(0, 31, 7, 4));
    cheeks(g, 0, 10, 40, 8, '#FF9A8A');
  });
}, { ink: 6, border: 16, res: 1.3 });

const clawArm = sprite(-52, -14, 52, 104, (p) => {
  filled(p, SHELL, path('M-26 -4C-10 -10 10 -10 26 -4C38 26 38 58 28 88C10 96 -10 96 -28 88C-38 58 -38 26 -26 -4Z'), (g) => {
    fill(g, SHELL_LOW, path('M10 -16C28 20 26 66 4 104L60 104L60 -16Z'));
    line(g, SHELL_LITE, 6, path('M-22 14C-27 32 -27 50 -23 66'));
  });
}, { ink: 6, border: 16, res: 1.1 });

const rubble = [
  path('M-15 6C-18 -5 -7 -14 4 -11C15 -9 18 2 12 8C4 13 -10 12 -15 6Z'),
  path('M-11 7C-13 -3 -4 -10 5 -7C13 -4 14 5 8 9C1 12 -7 11 -11 7Z'),
].map((shape) => bit(28, (p) => filled(p, '#C99A7B', shape, (g) => {
  fill(g, '#A87562', path('M-20 4C-6 8 8 6 20 -2L20 20L-20 20Z'));
  line(g, '#EACBAE', 3, path('M-8 -4C-4 -7 0 -8 4 -7'));
}), 3.4, 9));

/** Top of the solid ground under a point, or null over a gap. */
const floorBelow = (s: State, x: number, y: number): number | null => {
  let top = Infinity;
  for (const p of s.plats) if (p.h > 0 && x >= p.x0 && x <= p.x1 && p.y >= y - 30 && p.y < top) top = p.y;
  return top === Infinity ? null : top;
};

function drawMegaclaw(g: G, o: Shot, s: State): void {
  const spec = SHOTS.megaclaw;
  const [hw, hh] = spec.box!;
  const arm = spec.arm!;
  const ground = floorBelow(s, o.x, o.y);
  const k = clamp01(o.age / arm);
  const rise = outCubic(clamp01((o.age - 12) / 19));
  const down = clamp01((o.age - spec.life + 8) / 9) ** 2;
  // It comes up in front of the island, out of the water, so its face stays in view.
  const y = o.y + 620 * (1 - rise + down);
  const shut = clamp01((o.age - arm + 2) / 4);
  const crunch = o.age >= arm && o.age < arm + 9 ? Math.sin((o.age - arm) * 2.4) * 3 * (1 - (o.age - arm) / 9) : 0;

  if (ground !== null) {
    // The ground breaks open.
    const wide = 118 * outBack(clamp01(k * 1.7)) * (1 - down * 0.8);
    g.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const q = i & 1 ? 0.7 : 0.95 + 0.15 * noise(i + 3);
      const [px, py] = [o.x + Math.cos(a) * wide * q, ground + 5 + Math.sin(a) * 19 * q * clamp01(k * 2)];
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
    stamp(g, '#5E3A66', 4, 5);
  }
  if (o.age < arm) {
    // Dashed jaws close in on the place they will bite.
    const gape = (1 - k) * 34 + 4;
    g.lineCap = 'round';
    g.setLineDash([20, 17]);
    g.lineDashOffset = -o.age * 1.4;
    g.beginPath();
    for (const d of [-1, 1]) {
      const x = o.x + d * (hw - 4 + gape);
      g.moveTo(o.x + d * (12 + gape), o.y - hh);
      g.bezierCurveTo(x - d * 24, o.y - hh, x, o.y - hh * 0.5, x, o.y);
      g.bezierCurveTo(x, o.y + hh * 0.5, x - d * 20, o.y + hh, o.x + d * (24 + gape), o.y + hh);
    }
    for (const [color, w] of [[C.cream, 17], [C.ink, 12], [k > 0.6 && o.age & 4 ? C.mung : C.red, 6]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
    }
    g.setLineDash([]);
  }
  if (rise > 0) {
    const x = o.x + crunch;
    for (let v = y + 132; v < 720; v += 82) put(g, clawArm(), x + Math.sin(v * 0.01 + o.age * 0.1) * 5, v, 0, 1);
    const gape = o.age < arm ? 0.62 + 0.08 * Math.sin(o.age * 0.5) : 0;
    const open = lerp(gape + 0.06, 0, outBack(shut));
    put(g, pincer(), x + 44, y + 70, open, 1);
    put(g, pincer(), x - 44, y + 70, -open, -1, 1);
    put(g, clawPalm(), x, y + 104, 0, 1 + (shut === 1 && o.age < arm + 6 ? 0.06 : 0), 1);
  }
  if (ground !== null) {
    for (let i = 0; i < 6; i++) {
      const v = frac(o.age * 0.06 + noise(i + 11));
      const side = i & 1 ? 1 : -1;
      put(g, rubble[i & 1]!(), o.x + side * (78 + noise(i) * 44) * clamp01(k * 2), ground - 2 - Math.sin(v * Math.PI) * 22 * k * (1 - down), v * 3 + i, (0.6 + 0.5 * noise(i + 30)) * clamp01(k * 3) * (1 - down) + 0.01);
    }
  }
}

// ---------------------------------------------------------------- carp

interface Koi { skin: string; low: string; belly: string; fin: string; scale: string; dragon?: boolean; spots?: string }
const KOI: readonly Koi[] = [
  { skin: '#F2503F', low: '#C9332F', belly: '#FFE9C9', fin: '#FFC94A', scale: '#FFC94A' },
  { skin: '#FFFFFF', low: '#E4D8EC', belly: '#FFFFFF', fin: '#FF8A4D', scale: '#F0DDE6', spots: '#FF6A3D' },
  { skin: '#5BB8E8', low: '#3B8AC4', belly: '#E8F8FF', fin: '#FF7DA8', scale: '#BFEAFB' },
  { skin: '#FFC93A', low: '#EE9A2A', belly: '#FFF3C9', fin: '#F2503F', scale: '#FFF3B0', dragon: true },
];
const scales = (g: G, color: string, x0: number, x1: number): void => line(g, color, 2.8, (h) => {
  for (let x = x0, i = 0; x <= x1; x += 9, i++) {
    for (let y = -17 + (i & 1) * 5; y < 10; y += 10) {
      h.moveTo(x - 3.5, y - 4);
      h.quadraticCurveTo(x + 4, y, x - 3.5, y + 4);
    }
  }
});
const koiHead = KOI.map((c) => sprite(-28, -48, 74, 40, (p) => {
  if (c.dragon) {
    p.tube(C.cream, 6, [[4, -20], [-8, -32], [-4, -42]], 3.2);
    p.tube(C.cream, 6, [[14, -18], [6, -32], [12, -40]], 3.2);
  }
  p.tube(c.fin, 4.4, [[36, 10], [48, 18], [46, 28]], 2.8);
  p.tube(c.fin, 4.4, [[40, 6], [56, 8], [62, 18]], 2.8);
  filled(p, c.skin, path('M-10 -24C10 -28 34 -20 44 -7C50 -5 51 2 46 4C49 8 45 13 40 12C28 23 8 27 -10 24C-2 10 -2 -10 -10 -24Z'), (g) => {
    fill(g, c.belly, path('M-14 14C8 16 26 12 50 4L50 40L-14 40Z'));
    if (c.spots) fill(g, c.spots, path('M-14 -30L26 -30C24 -16 6 -12 -4 -16Z'));
    line(g, c.low, 3.4, path('M8 -17C15 -8 15 6 8 16'));
    line(g, '#fff', 3.6, path('M18 -18C25 -15 31 -11 35 -7'));
  });
  p.detail((g) => {
    stare(g, 25, -5, 0, 7.4, 0.5, 1.6, -0.6);
    fill(g, C.ink, oval(43, 5, 3.4, 4));
    fill(g, '#FF9DB4', oval(23, 8, 4.6, 3));
  });
}, { ink: 4, border: 12, res: 1.6 }));
const koiBody = KOI.map((c) => sprite(-58, -54, 34, 48, (p) => {
  p.shape(c.fin, path('M6 -22C-2 -44 -22 -46 -34 -38C-32 -30 -34 -24 -38 -16Z'));
  p.shape(c.fin, path('M-2 20C-6 32 -16 40 -26 38C-24 30 -22 24 -20 18Z'));
  filled(p, c.skin, path('M4 -26C-12 -32 -32 -24 -46 -13C-42 -4 -42 5 -46 13C-32 23 -12 30 4 25C14 10 14 -10 4 -26Z'), (g) => {
    fill(g, c.belly, path('M-50 14C-30 14 -10 18 20 12L20 40L-50 40Z'));
    if (c.spots) fill(g, c.spots, path('M-34 -30C-10 -34 -6 -14 -18 -6C-30 0 -40 -10 -34 -30Z'));
    scales(g, c.scale, -34, 0);
  });
}, { ink: 4, border: 12, res: 1.6 }));
/** Hinge at (0, 0). */
const koiTail = KOI.map((c) => sprite(-66, -46, 18, 46, (p) => {
  filled(p, c.fin, path('M2 -10C-12 -11 -18 -12 -26 -22C-34 -34 -50 -38 -56 -30C-48 -14 -48 14 -56 30C-50 38 -34 34 -26 22C-18 12 -12 11 2 10C-1 4 -1 -4 2 -10Z'), (g) => {
    line(g, c.low, 3, path('M-24 -8L-46 -24M-22 0L-48 0M-24 8L-46 24'));
    fill(g, c.skin, path('M8 -14L-14 -14C-20 -6 -20 6 -14 14L8 14Z'));
  });
  // The wooden pin of the hinge.
  p.shape('#E9B27A', oval(-4, 0, 4), 3);
}, { ink: 4, border: 12, res: 1.6 }));

const jetX = new Float32Array(10);
const jetY = new Float32Array(10);

function drawCarp(g: G, o: Shot): void {
  const spec = SHOTS.carp;
  const d = o.vx < 0 ? -1 : 1;
  const which = o.n % 8 === 7 ? 3 : o.n % 3;
  const size = which === 3 ? 1.1 : 0.94;
  // A rope of water along the way it came. The path is a parabola, so it can be worked out backwards.
  const n = jetX.length - 1;
  const long = Math.min(o.age, 17);
  if (long > 2) {
    for (let i = 0; i <= n; i++) {
      const b = (i / n) * long;
      jetX[i] = o.x - o.vx * b + Math.sin(o.age * 0.5 - i * 1.2) * i * 0.9;
      jetY[i] = o.y - o.vy * b + 0.5 * spec.g * b * b;
    }
    const side = (i: number, s: number) => {
      const a = Math.max(0, i - 1);
      const b = Math.min(n, i + 1);
      const dx = jetX[b]! - jetX[a]!;
      const dy = jetY[b]! - jetY[a]!;
      const w = (s * 21 * size * (1 - (i / n) ** 1.6)) / (Math.hypot(dx, dy) || 1);
      return [jetX[i]! - dy * w, jetY[i]! + dx * w] as const;
    };
    g.beginPath();
    for (let i = 0; i <= n; i++) g.lineTo(...side(i, 1));
    for (let i = n; i >= 0; i--) g.lineTo(...side(i, -1));
    g.closePath();
    stamp(g, '#8ADCF7', 3.6, 5);
    g.beginPath();
    for (let i = 1; i < n; i++) g.lineTo(...side(i, 0.35));
    g.strokeStyle = '#F2FCFF';
    g.lineWidth = 6;
    g.stroke();
  }
  const a = Math.atan2(o.vy, o.vx);
  const flap = Math.sin(o.age * 0.75 + o.n);
  g.save();
  g.translate(o.x, o.y);
  g.rotate(a);
  g.scale(size, size * d);
  // Three pieces of lacquered wood that never quite move together.
  put(g, koiTail[which]!(), -44, flap * 3, flap * 0.5, 1);
  put(g, koiBody[which]!(), 0, 0, flap * 0.1, 1);
  put(g, koiHead[which]!(), 4, 0, -flap * 0.13, 1);
  g.restore();
}

// ---------------------------------------------------------------- scooter

const TIRE = '#5E4A6E';
const wheel = bit(26, (p) => {
  p.shape(TIRE, oval(0, 0, 14.5));
  p.shape('#EDE4F2', oval(0, 0, 8), 2.6);
  p.detail((g) => line(g, C.ink, 2.4, path('M-7 0L7 0M0 -7L0 7')));
}, 3.6, 9, 1.8);

/** Ground at y = 40, facing right. Without wheels, which turn on their own. */
const moped = (p: Pen, color: string, low: string): void => {
  p.tube('#CFC3DC', 6, [[-24, 24], [-44, 26], [-56, 24]], 3.4);
  p.tube('#CFC3DC', 6, [[30, -14], [37, 8], [40, 26]], 3.4);
  filled(p, color, path('M-54 2C-50 -10 -34 -12 -14 -8C-6 -6 -4 8 2 12L16 12C20 4 20 -12 24 -24C28 -28 36 -26 37 -20C38 -6 36 8 30 18C26 26 14 26 4 25L-20 26C-34 26 -40 18 -52 14C-58 11 -57 6 -54 2Z'), (g) => {
    fill(g, low, path('M-60 10C-40 18 -20 14 0 18C16 22 28 14 40 4L40 40L-60 40Z'));
    line(g, '#fff', 3.6, path('M-46 -2C-38 -6 -28 -6 -20 -4M29 -20C31 -14 31 -8 29 -2'));
  });
  p.shape(TIRE, path('M-52 -6C-50 -14 -30 -15 -12 -11C-6 -9 -8 -3 -14 -3L-46 -1C-51 -1 -53 -3 -52 -6Z'), 3.4);
  p.shape('#FFF3B0', oval(38, -20, 5.5, 6.5), 3.2);
  p.shape(C.red, oval(-55, 2, 3.6, 4.4), 3);
  p.tube(TIRE, 5, [[28, -26], [25, -34], [16, -36]], 3);
};

interface Rider { skin: string; shirt: string; legs: string; helmet: string; face: Path; extra?: Paint }
const rider = (p: Pen, r: Rider): void => {
  p.tube(r.legs, 12, [[-14, -12], [6, -16], [8, 10]], 3.4);
  p.shape(TIRE, path('M2 8C2 4 12 4 16 9C19 14 14 16 9 16C4 16 2 14 2 8Z'), 3.2);
  p.shape(r.shirt, path('M-24 -10C-26 -26 -20 -42 -8 -43C6 -44 8 -30 4 -10C-4 -5 -18 -5 -24 -10Z'));
  p.tube(r.shirt, 10, [[-6, -36], [6, -26], [18, -34]], 3.4);
  p.shape(r.skin, oval(19, -35, 5), 3);
  p.shape(r.skin, oval(-1, -58, 16, 15));
  p.detail(r.face);
  p.shape(r.helmet, path('M-19 -60C-21 -78 -8 -84 0 -83C11 -83 19 -74 17 -64C22 -63 23 -59 18 -59C6 -62 -4 -62 -14 -57C-18 -56 -19 -58 -19 -60Z'));
  p.detail((g) => line(g, '#fff', 3.2, path('M-11 -73C-8 -77 -4 -79 0 -79')));
  r.extra?.(p);
};
const plainEyes: Path = (g) => {
  eyes(g, 6, -56, 5.6, 2.8);
  fill(g, '#FF9D8A', oval(-2, -50, 3.2, 2));
};

const goldfishBag = (p: Pen, x: number, y: number, k: number): void => p.at(x, y, 0, () => {
  filled(p, '#CDF1FB', path('M-4 -12C-2 -9 2 -9 4 -12C6 -7 12 -2 12 5C12 12 6 15 0 15C-6 15 -12 12 -12 5C-12 -2 -6 -7 -4 -12Z'), (g) => {
    fill(g, '#fff', oval(-6, 0, 2.4, 4));
    fill(g, '#FF7A3D', oval(2, 6, 5, 3.4));
    fill(g, '#FF7A3D', path('M-2 6L-8 2L-7 10Z'));
    fill(g, C.ink, oval(4.6, 5.4, 1.2));
  }, 2.8);
  p.shape(C.red, path('M-4 -12L4 -12L3 -9L-3 -9Z'), 2.4);
}, k);

const chicken = (p: Pen, x: number, y: number, k: number, up: boolean): void => p.at(x, y, 0, () => {
  p.shape('#fff', path('M-14 -2C-22 -6 -20 -14 -16 -14C-12 -8 -4 -8 2 -10C2 -20 14 -22 16 -12C18 2 10 12 0 12C-8 12 -13 6 -14 -2Z'), 3);
  p.shape('#F2E4F5', up ? path('M-6 2C-16 -10 -14 -24 -8 -26C2 -20 6 -8 4 2Z') : path('M-6 -2C-16 4 -16 16 -10 18C0 14 6 6 4 -2Z'), 3);
  p.shape(C.red, path('M6 -20C6 -26 10 -26 10 -22C12 -26 16 -24 14 -18Z'), 2.6);
  p.shape(C.orange, path('M15 -14L23 -11L15 -8Z'), 2.6);
  p.detail((g) => fill(g, C.ink, oval(11, -13, 1.9)));
}, k);

/** Six deliveries. The last two hang in the air, so something has to hold them up. */
const TRAFFIC: readonly Art[] = [
  // Moving house: a wardrobe, one door open.
  (p: Pen) => {
    p.at(-34, -18, -0.12, () => {
      filled(p, '#C98A54', path('M-30 -118L28 -118C31 -118 32 -116 32 -113L32 0C32 3 30 4 28 4L-28 4C-31 4 -33 3 -33 0L-33 -113C-33 -116 -32 -118 -30 -118Z'), (g) => {
        fill(g, '#A3643C', path('M-40 -10L40 -18L40 10L-40 10Z'));
        fill(g, '#5E3A66', path('M0 -110L25 -110L25 -14L0 -14Z'));
        fill(g, C.pink, path('M4 -104L12 -104L14 -70L3 -70ZM15 -104L22 -104L23 -78L14 -78Z'));
        line(g, C.ink, 3, path('M-26 -110L-1 -110L-1 -14L-26 -14Z'));
        line(g, '#E9B27A', 4, path('M-21 -104L-21 -72'));
        dots(g, C.mung, [[-6, -60, 3]]);
      });
      p.shape('#D9A066', path('M25 -110L42 -104L42 -8L25 -14Z'));
      p.shape('#fff', path('M8 -20C14 -22 18 -18 18 -12L20 0C26 2 26 8 20 8L12 8C8 8 8 2 9 -4Z'), 3);
      p.tube(C.red, 5, [[-33, -52], [0, -46], [33, -54]], 3);
    });
    moped(p, C.blue, '#3B8AC4');
    rider(p, { skin: '#FFD0A6', shirt: C.pandan, legs: '#6B7FC4', helmet: C.red, face: (g) => {
      stare(g, 6, -56, 5.6, 4.2, 0.4, 1);
      fill(g, C.ink, path('M0 -48C4 -52 12 -52 15 -48C11 -46 4 -46 0 -48Z'));
      fill(g, '#A6E3F4', path('M-12 -62C-9 -58 -8 -56 -9 -54C-10 -52 -14 -52 -14 -55C-14 -58 -13 -60 -12 -62Z'));
    } });
  },
  // Goldfish seller, wrapped up against the sun from head to toe.
  (p: Pen) => {
    p.tube('#B9764A', 6, [[-44, -8], [-44, -104]], 3.4);
    p.tube('#B9764A', 6, [[-74, -98], [-16, -98]], 3.4);
    p.tube('#B9764A', 6, [[-74, -56], [-26, -56]], 3.4);
    for (const [x, y] of [[-68, -78], [-46, -76], [-24, -78], [-70, -36], [-50, -32], [-31, -36]] as const) goldfishBag(p, x, y, 1);
    moped(p, C.pink, '#DD5585');
    rider(p, { skin: '#FFB3CC', shirt: '#FF9DBE', legs: '#FF9DBE', helmet: '#FFFFFF', face: (g) => {
      fill(g, C.ink, path('M-4 -61L18 -61C18 -54 14 -52 11 -52C8 -52 7 -54 6.500 -57C6 -54 4 -52 1 -52C-3 -52 -4 -56 -4 -61Z'));
      line(g, '#fff', 2.2, path('M0 -58L2 -55M11 -58L13 -55'));
      fill(g, '#fff', path('M-6 -49C2 -52 12 -51 16 -48C14 -41 4 -40 -4 -43Z'));
      dots(g, C.red, [[2, -47, 1.6], [8, -46, 1.6], [12, -48, 1.4]]);
    } });
  },
  // A tower of plastic basins.
  (p: Pen) => {
    p.at(-38, -14, -0.1, () => {
      const tints = [C.red, C.mung, C.blue, C.pandan, C.pink, C.orange];
      tints.forEach((color, i) => {
        const y = -i * 17;
        const w = 36 - i * 2.4;
        const x = Math.sin(i * 1.3) * 5;
        filled(p, color, path(`M${x - w} ${y - 14}L${x + w} ${y - 14}C${x + w + 4} ${y - 14} ${x + w + 3} ${y - 9} ${x + w - 1} ${y - 9}L${x + w - 7} ${y + 5}L${x - w + 7} ${y + 5}L${x - w + 1} ${y - 9}C${x - w - 3} ${y - 9} ${x - w - 4} ${y - 14} ${x - w} ${y - 14}Z`), (g) => {
          line(g, '#ffffffaa', 3, path(`M${x - w + 12} ${y - 4}L${x - w + 14} ${y + 1}M${x - w + 21} ${y - 4}L${x - w + 22} ${y + 1}`));
        }, 3.4);
      });
    });
    moped(p, C.pandan, C.leaf);
    rider(p, { skin: '#FFD9B8', shirt: C.lilac, legs: '#8E6BC4', helmet: 'transparent', face: (g) => {
      line(g, C.ink, 2.8, path('M-3 -56C-1 -59 3 -59 5 -56M9 -56C11 -59 14 -58 15 -56'));
      line(g, C.ink, 2.6, path('M3 -50C6 -47 10 -47 12 -50'));
      fill(g, '#FF9D8A', oval(-4, -50, 3.4, 2.2));
    }, extra: (q) => {
      filled(q, '#F8E3AE', path('M-28 -62C-18 -70 -8 -82 0 -92C8 -82 18 -70 28 -62C14 -56 -14 -56 -28 -62Z'), (g) => {
        line(g, '#CDA05A', 2.4, path('M-15 -73C-5 -70 5 -70 15 -73M-22 -66C-8 -61 8 -61 22 -66'));
      });
    } });
  },
  // The pig wears a helmet as well: safety first.
  (p: Pen) => {
    p.at(-42, -22, 0, () => {
      p.shape('#FFB3C6', path('M-24 8C-32 -10 -22 -28 0 -30C20 -30 26 -12 20 8C12 14 -16 14 -24 8Z'));
      p.tube('#FF8FAB', 4, [[-26, -4], [-36, -8], [-32, -16]], 2.8);
      p.shape('#FFB3C6', oval(4, -44, 21, 18));
      p.shape('#FF8FAB', oval(17, -40, 8, 6.5), 3);
      p.detail((g) => {
        dots(g, C.ink, [[14.5, -40, 1.7], [19.5, -40, 1.7]]);
        eyes(g, 7, -50, 7, 2.6);
        line(g, C.ink, 2.6, path('M6 -32C10 -29 14 -30 16 -32'));
        fill(g, '#FF8FAB', oval(-6, -40, 4, 2.6));
      });
      p.shape(C.mung, path('M-18 -48C-20 -66 -6 -72 4 -71C16 -71 25 -62 24 -53C14 -58 -4 -58 -18 -48Z'));
      p.detail((g) => line(g, '#fff', 3, path('M-8 -62C-4 -66 0 -67 4 -67')));
      p.tube('#FFB3C6', 9, [[10, -20], [24, -18], [32, -12]], 3.2);
    });
    moped(p, C.orange, '#DD7027');
    rider(p, { skin: '#F2B98A', shirt: '#fff', legs: '#5B6BA8', helmet: '#6B4B80', face: (g) => {
      fill(g, C.ink, path('M-4 -61L18 -61C18 -53 14 -51 11 -51C8 -51 7 -54 6.500 -57C6 -54 4 -51 1 -51C-3 -51 -4 -56 -4 -61Z'));
      line(g, '#fff', 2.2, path('M0 -58L2 -55M11 -58L13 -55'));
      line(g, C.ink, 2.6, path('M2 -46C6 -44 10 -45 13 -48'));
    } });
  },
  // Balloons: took off by accident.
  (p: Pen) => {
    const list = [[-52, -106, C.red], [-22, -126, C.mung], [10, -112, C.sky], [-34, -88, C.pandan], [-6, -92, C.pink]] as const;
    for (const [x, y] of list) p.detail((g) => line(g, C.ink, 2.6, path(`M${x} ${y + 18}Q${x * 0.5 - 20} -50 -38 -12`)));
    for (const [x, y, color] of list) {
      p.shape(color, path(`M${x} ${y + 20}C${x - 24} ${y + 8} ${x - 20} ${y - 20} ${x} ${y - 20}C${x + 20} ${y - 20} ${x + 24} ${y + 8} ${x} ${y + 20}Z`));
      p.detail((g) => fill(g, '#ffffffcc', oval(x - 8, y - 8, 3.4, 5.4, 0.5)));
    }
    moped(p, C.mung, '#EDB23A');
    rider(p, { skin: '#FFD9B8', shirt: C.orange, legs: C.blue, helmet: C.pandan, face: (g) => {
      stare(g, 6, -57, 6, 5, 0.34);
      fill(g, C.ink, oval(7, -47, 4.4, 4.6));
    } });
  },
  // Chickens, doing all the work. He has not noticed.
  (p: Pen) => {
    for (const [x, y, up] of [[-62, -92, true], [-24, -112, false], [14, -104, true]] as const) {
      p.detail((g) => line(g, C.ink, 2.6, path(`M${x} ${y + 12}L-34 -14`)));
      chicken(p, x, y, 1.15, up);
    }
    p.shape('#D9A066', path('M-60 -14C-62 -34 -52 -40 -40 -40C-28 -40 -20 -34 -21 -14Z'));
    p.detail((g) => line(g, '#A3643C', 3, path('M-58 -24L-23 -24M-50 -38L-50 -15M-40 -39L-40 -15M-30 -38L-30 -15')));
    moped(p, C.red, '#C93455');
    rider(p, { skin: '#F2C09A', shirt: '#9FC9A8', legs: '#7A6A8E', helmet: C.blue, face: (g) => {
      plainEyes(g);
      fill(g, '#fff', path('M0 -50C4 -53 12 -53 16 -49C14 -44 2 -44 0 -50Z'));
      line(g, C.ink, 2.2, path('M0 -50C4 -53 12 -53 16 -49C14 -44 2 -44 0 -50Z'));
    } });
  },
].map((paint) => sprite(-100, -162, 62, 44, paint, { ink: 3.8, border: 11, res: 1.5 }));

const GROUND_TRAFFIC = [0, 3, 0, 1, 0, 2, 3, 0, 1, 0, 2, 0, 0, 0]; // by place in the volley; places 2, 4, 7, 9, 12 fly
const horn = word('BÍP BÍP!', C.mung, 25, 1.8);

function drawScooter(g: G, o: Shot): void {
  const d = o.vx < 0 ? -1 : 1;
  const lane = SHOTS.scooter.lanes![o.n % 5]!;
  const floor = o.y + SHOTS.scooter.r;
  const art = lane === 0 ? TRAFFIC[GROUND_TRAFFIC[o.n % 14]!]! : TRAFFIC[lane > 200 ? 5 : 4]!;
  const beat = o.age * 0.7 + o.n * 1.7;
  const bob = lane ? Math.sin(o.age * 0.17 + o.n) * 6 : -Math.abs(Math.sin(beat)) * 4;
  // Exhaust.
  for (let i = 0; i < 4; i++) {
    const v = frac(o.age * 0.055 + i / 4);
    put(g, dust[i & 1]!(), o.x - d * (58 + v * 70), floor - 14 - v * (16 + 14 * noise(i + o.n)) + bob, 0, (0.3 + v * 0.8) * (1 - v * v) + 0.01);
  }
  const spin = o.age * 0.55 * d;
  put(g, wheel(), o.x - d * 36, floor - 15 + bob * 0.4, spin, 1);
  put(g, wheel(), o.x + d * 40, floor - 15 + bob * 0.4, spin, 1);
  put(g, art(), o.x, o.y + bob, d * (lane ? Math.sin(o.age * 0.12 + o.n) * 0.08 - 0.08 : Math.sin(beat) * 0.035), d, 1);
  const call = (o.age + o.n * 23) % 70;
  if (call < 26 && !(o.n & 1)) put(g, horn(), o.x + d * 74, o.y - 62 + bob, d * -0.12 + Math.sin(call * 1.4) * 0.06, outBack(Math.min(1, (call + 1) / 6)) * clamp01((26 - call) / 5) + 0.01);
}

// ---------------------------------------------------------------- flood

const waveShape = path('M-200 66C-206 40 -186 30 -164 28C-136 24 -128 4 -100 2C-72 0 -62 -20 -36 -24C-6 -30 2 -54 34 -70C76 -90 134 -86 164 -54C184 -32 190 -4 178 12C174 -6 162 -18 146 -16C126 -12 120 8 132 24C144 40 176 44 200 66Z');
const coffeeWave = [0, 1].map((f) => sprite(-220, -106, 220, 84, (p) => {
  filled(p, COFFEE, waveShape, (g) => {
    fill(g, COFFEE_LOW, path('M-210 52C-150 40 -110 52 -60 40C0 26 40 46 90 36C130 30 160 50 210 56L210 90L-210 90Z'));
    fill(g, '#C98A58', path('M-176 34C-130 28 -120 10 -92 8C-64 6 -52 -12 -28 -16C0 -22 14 -46 40 -60C74 -78 128 -74 152 -48C120 -62 80 -58 56 -40C30 -20 20 -4 -14 2C-50 8 -60 26 -96 30C-130 34 -150 40 -176 34Z'));
    // Milk that has not been stirred in yet.
    const s = f ? 14 : 0;
    line(g, MILK, 8, path(`M${-170 + s} 50C${-140 + s} 38 ${-116 + s} 56 ${-86 + s} 42C${-66 + s} 34 ${-52 + s} 44 ${-40 + s} 36`));
    line(g, MILK, 7, path(`M${-20 + s} 50C${10 + s} 40 ${36 + s} 58 ${66 + s} 46C${86 + s} 40 ${100 + s} 50 ${112 + s} 46`));
    line(g, MILK, 6, path(`M${-70 - s} 22C${-50 - s} 12 ${-36 - s} 22 ${-18 - s} 12`));
    line(g, MILK, 7, path('M170 -30C160 -58 122 -70 92 -62'));
  });
  // Foam along the crest.
  const foam = [[-36, -25, 10], [-18, -32, 12], [2, -46, 13], [20, -60, 14], [42, -72, 15], [68, -80, 16], [96, -83, 16], [124, -78, 15], [150, -64, 14], [168, -44, 12], [178, -24, 10], [182, -6, 8]] as const;
  p.shape(MILK, (g) => {
    for (const [x, y, r] of foam) {
      g.moveTo(x + r, y);
      g.arc(x, y + (f ? 2 : -1) * Math.sin(x), r, 0, TAU);
    }
  });
  p.detail((g) => {
    dots(g, MILK, foam.map(([x, y, r]) => [x, y, r - 1] as const));
    line(g, '#E6BE92', 3.4, (h) => {
      for (const [x, y, r] of foam) if (r > 12) {
        h.moveTo(x + Math.cos(0.4) * r * 0.5, y + Math.sin(0.4) * r * 0.5);
        h.arc(x, y, r * 0.5, 0.4, 2);
      }
    });
    // Ten coffees in one wave: it will never blink again.
    stare(g, 74, -14, 22, 17, f ? 0.26 : 0.34, 3);
    line(g, '#F2506B', 2.2, path('M38 -18L45 -16M39 -8L45 -10M109 -20L102 -17M110 -8L103 -10M66 -24L62 -20M82 -24L86 -20'));
    line(g, C.ink, 6, path('M34 -42L62 -36M114 -42L88 -36'));
    fill(g, C.ink, path('M44 12C60 18 88 18 106 10C108 34 92 44 76 44C58 44 44 34 44 12Z'));
    fill(g, '#fff', path('M50 15C64 19 86 19 100 14L98 22C84 26 66 26 52 23Z'));
    line(g, C.ink, 2.4, path('M63 17L63 25M76 18L76 26M89 17L89 24'));
    fill(g, '#FF7DA8', oval(76, 37, 13, 6));
    cheeks(g, 74, 10, 44, 8, '#E8794F');
  });
}, { ink: 5.5, border: 15, res: 1.25 }));

/** Ice cubes on holiday: one on a board, one having second thoughts. */
const surfer = sprite(-50, -46, 50, 42, (p) => {
  p.at(0, 26, 0, () => {
    filled(p, C.pink, path('M-42 -4C-24 2 20 2 42 -8C40 6 22 9 0 9C-22 9 -38 6 -42 -4Z'), (g) => line(g, C.mung, 4, path('M-32 1C-10 6 16 5 34 -2')));
  });
  p.tube('#BDEAF8', 7, [[-18, 0], [-30, -6], [-38, -16]], 3.2);
  p.tube('#BDEAF8', 7, [[18, 0], [30, -2], [40, 4]], 3.2);
  iceBlock(p, (g) => {
    fill(g, C.ink, path('M-17 -7L14 -7C14 1 10 4 6 4C2 4 0 1 -1 -3C-2 1 -5 4 -9 4C-14 4 -17 0 -17 -7Z'));
    line(g, '#fff', 2.4, path('M-12 -4L-9 0M4 -4L7 0'));
    line(g, C.ink, 2.8, path('M-8 10C-3 14 5 13 9 8'));
  });
}, { ink: 3.8, border: 11, res: 1.7 });
const screamer = bit(40, (p) => iceBlock(p, (g) => {
  stare(g, -1, -4, 8, 6, 0.36);
  fill(g, C.ink, path('M-8 6C-4 4 3 4 7 6C8 14 4 18 -1 18C-6 18 -9 14 -8 6Z'));
  fill(g, '#FF7DA8', oval(-0.5, 14.5, 4, 2.4));
}), 3.6, 11, 1.7);

function drawFlood(g: G, o: Shot): void {
  const [hw, hh] = SHOTS.flood.box!;
  const d = o.vx < 0 ? -1 : 1;
  const floor = o.y + hh;
  const heave = Math.sin(o.age * 0.22);
  // Spray thrown back over the tail.
  for (let i = 0; i < 5; i++) {
    const v = frac(o.age * 0.04 + i / 5);
    put(g, coffeeDrop(), o.x + d * (hw - 34 + v * 60), o.y - 84 - Math.sin(v * Math.PI) * (26 + 20 * noise(i)) + v * 60, d * (v * 2.6 - 0.6), 0.6 + 0.7 * noise(i + 8));
  }
  put(g, screamer(), o.x - d * (128 + heave * 6), floor - 62 - Math.abs(Math.sin(o.age * 0.17)) * 26, o.age * 0.11 * d, 0.95);
  put(g, coffeeWave[(o.age >> 3) & 1]!(), o.x, floor - 64, d * heave * 0.012, d * (1 + heave * 0.012), 1 - heave * 0.03);
  put(g, surfer(), o.x - d * (26 - Math.sin(o.age * 0.13) * 16), o.y - 74 + heave * 6, d * (-0.34 + heave * 0.1), d * 1.08, 1.08);
  // Froth boiling along the floor.
  for (let i = 0; i < 8; i++) {
    const v = frac(i / 8 - o.age * 0.03);
    put(g, steamPuff[i & 1]!(), o.x + d * (v * 2 - 1) * hw, floor - 6, 0, (0.34 + 0.24 * noise(i + 40)) * Math.min(1, v * 6, (1 - v) * 6) + 0.01);
  }
}

// ---------------------------------------------------------------- storm

const cow = sprite(-66, -58, 76, 58, (p) => {
  // Legs in all directions.
  for (const [a, b, c, e] of [[-24, 12, -44, 32], [-10, 16, -14, 42], [16, 16, 24, 42], [24, 8, 48, 28]] as const) {
    p.tube('#fff', 11, [[a, b], [c, e]], 3.6);
    p.shape(HAIR, oval(c, e, 6.4), 3.2);
  }
  p.tube('#fff', 5, [[-34, -6], [-50, -16], [-54, -36]], 3.2);
  p.shape(HAIR, oval(-55, -40, 6, 7), 3);
  p.shape('#FF9DB4', path('M-10 16C-10 28 10 28 10 16Z'), 3.2);
  filled(p, '#fff', path('M-38 -2C-40 -20 -22 -24 0 -24C22 -26 36 -16 35 2C34 18 18 22 -4 21C-26 22 -37 14 -38 -2Z'), (g) => {
    fill(g, HAIR, path('M-34 -26C-14 -30 -8 -14 -16 -6C-26 2 -40 -6 -34 -26ZM4 6C18 0 24 12 16 24L0 26C-4 16 -2 8 4 6Z'));
  });
  p.tube('#FFE6B8', 6, [[26, -36], [18, -44], [20, -52]], 3.2);
  p.tube('#FFE6B8', 6, [[48, -38], [56, -44], [55, -52]], 3.2);
  p.shape('#fff', oval(16, -28, 9, 5.4, 0.5), 3.4);
  p.shape('#fff', oval(60, -28, 9, 5.4, -0.5), 3.4);
  filled(p, '#fff', path('M22 -30C24 -44 50 -44 53 -30C56 -16 58 -4 50 4C44 10 32 10 27 4C18 -4 20 -16 22 -30Z'), (g) => fill(g, HAIR, oval(48, -34, 11, 12)));
  p.shape('#FFB3C6', oval(39, 2, 16, 11.5));
  p.detail((g) => {
    stare(g, 38, -20, 9, 7.6, 0.36);
    dots(g, C.ink, [[32, -3, 2], [46, -3, 2]]);
    fill(g, C.ink, oval(39, 6, 4.6, 5));
  });
}, { ink: 4, border: 12, res: 1.6 });

const plasticStool = sprite(-34, -34, 34, 36, (p) => {
  filled(p, C.red, path('M-20 -22C-20 -26 20 -26 20 -22L22 -14C22 -11 19 -10 18 -10L25 22C26 26 14 27 13 23L10 4L-10 4L-13 23C-14 27 -26 26 -25 22L-18 -10C-19 -10 -22 -11 -22 -14Z'), (g) => {
    fill(g, '#C93455', path('M-30 -9L30 -9L30 -3L-30 -3Z'));
    line(g, '#FFB3C0', 3.4, path('M-14 -19L10 -19'));
  });
  p.detail((g) => fill(g, '#8A1F4B', oval(0, -17, 4, 2)));
}, { ink: 3.8, border: 11, res: 1.6 });

const strawHat = sprite(-40, -30, 40, 22, (p) => {
  filled(p, '#F8E3AE', path('M-32 8C-20 -2 -8 -14 0 -24C8 -14 20 -2 32 8C16 16 -16 16 -32 8Z'), (g) => {
    fill(g, '#E9C987', path('M0 -28L40 10L20 18C16 4 8 -10 0 -28Z'));
    line(g, '#CDA05A', 2.4, path('M-13 -9C-5 -6 5 -6 13 -9M-23 0C-8 5 8 5 23 0'));
  });
  p.tube(C.pink, 3.6, [[-18, 11], [-12, 18], [-16, 20]], 2.6);
}, { ink: 3.6, border: 10, res: 1.6 });

/** What goes round in the storm: height up the funnel, speed, start, size. */
const LUGGAGE: readonly { art: Art; at: number; speed: number; from: number; k: number; tumble: number }[] = [
  { art: cow, at: 0.63, speed: 0.105, from: 1.3, k: 1.05, tumble: 0.35 },
  { art: strawHat, at: 0.84, speed: 0.14, from: 3.9, k: 0.95, tumble: 0.5 },
  { art: plasticStool, at: 0.42, speed: 0.13, from: 4.4, k: 0.9, tumble: 1 },
  { art: slipper, at: 0.27, speed: 0.17, from: 0.5, k: 0.85, tumble: 1 },
  { art: strawHat, at: 0.2, speed: 0.16, from: 2.7, k: 0.72, tumble: 0.6 },
  { art: leafBit[0]!, at: 0.74, speed: 0.17, from: 5.5, k: 1.2, tumble: 1.6 },
  { art: leafBit[1]!, at: 0.52, speed: 0.19, from: 2.4, k: 1.2, tumble: 1.6 },
  { art: leafBit[0]!, at: 0.34, speed: 0.2, from: 3.1, k: 1.1, tumble: 1.6 },
  { art: leafBit[1]!, at: 0.92, speed: 0.18, from: 0.2, k: 1.2, tumble: 1.6 },
];

function rotor(g: G, x: number, y: number, r: number, spin: number): void {
  // Two bamboo blades seen from slightly below; the far one first.
  for (const turn of Math.sin(spin) < 0 ? [0, 1] : [1, 0]) {
    const a = spin + turn * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a) * 0.2;
    const wide = 9 + 9 * Math.abs(Math.sin(a));
    g.beginPath();
    g.moveTo(x, y - 4);
    g.quadraticCurveTo(x + c * r * 0.6, y + s * r * 0.6 - wide, x + c * r, y + s * r - wide * 0.3);
    g.quadraticCurveTo(x + c * r * 1.06, y + s * r + 5, x + c * r * 0.94, y + s * r + wide * 0.5);
    g.quadraticCurveTo(x + c * r * 0.5, y + s * r * 0.5 + wide * 0.4, x, y + 6);
    g.closePath();
    stamp(g, turn ? '#A8D872' : '#8FC95C', 4.5, 6);
  }
}
const rotorHub = bit(30, (p) => {
  p.shape(C.red, oval(0, 0, 14, 12));
  p.detail((g) => {
    fill(g, '#FFB3C0', oval(-4, -4, 4, 2.8));
    dots(g, C.mung, [[4, 3, 2.6], [-5, 5, 2]]);
  });
}, 4, 11, 1.6);

function drawStorm(g: G, o: Shot): void {
  const spec = SHOTS.storm;
  const [hw, hh] = spec.box!;
  const floor = o.y + hh;
  const k = Math.min(outBack(clamp01((o.age + 2) / 16)), outCubic(clamp01((spec.life + 1 - o.age) / 14)));
  if (k <= 0.02) return;
  const tall = hh * 2 * k * 0.94;
  // Dust rolling in along the floor.
  for (let i = 0; i < 10; i++) {
    const v = frac(o.age * 0.034 + i * 0.1);
    const s = i & 1 ? 1 : -1;
    put(g, dust[i & 1]!(), o.x + s * lerp(230, 34, v * v), floor - 10 - noise(i) * 22 * v, 0, swell(v) * (0.8 + noise(i + 20)) * k + 0.01);
  }
  const lug = (front: boolean) => {
    for (const it of LUGGAGE) {
      const a = o.age * it.speed * 1.25 + it.from;
      const depth = Math.sin(a);
      if (depth >= 0 !== front) continue;
      const w = lerp(40, hw + 30, it.at) * k;
      const size = it.k * (0.84 + 0.24 * depth) * k;
      put(g, it.art(), o.x + Math.cos(a) * w, floor - tall * it.at + depth * 12 + Math.sin(a * 2) * 6, Math.sin(o.age * 0.1 + it.from) * it.tumble * 0.6 + (it.tumble >= 1 ? a * it.tumble : 0), size);
    }
  };
  lug(false);
  funnel(g, o.x, floor, tall, hw * 1.04 * k, 30 * k, 14, o.age * 0.62, 15, 1.05, ['#B49BE6', '#CDB9F2', '#9FD6EE'], '#F3EDFF', 4.5, 7);
  // Loose strands of wind around the outside.
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const v = frac(i / 5 + o.age * 0.008);
    const w = lerp(40, hw + 22, v) * k;
    const a = o.age * 0.24 + i * 2.1;
    g.beginPath();
    g.ellipse(o.x, floor - tall * v, w, 15 + 10 * v, -0.06, a, a + 1.5);
    g.strokeStyle = C.ink;
    g.lineWidth = 8 * swell(v) + 0.5;
    g.stroke();
    g.strokeStyle = C.cream;
    g.lineWidth = 4 * swell(v) + 0.1;
    g.stroke();
  }
  const top = floor - tall - 6;
  rotor(g, o.x + Math.sin(o.age * 0.62 * 0.35 + 4.2) * 13, top, (hw + 46) * k, o.age * 0.33);
  put(g, rotorHub(), o.x + Math.sin(o.age * 0.62 * 0.35 + 4.2) * 13, top - 2, Math.sin(o.age * 0.4) * 0.2, k);
  lug(true);
}

// ---------------------------------------------------------------- stinkbomb

const sickBubble = [0, 1, 2].map((i) => bit(34, (p) => {
  filled(p, ['#D8F07C', '#C4E86A', '#E9F7A0'][i]!, oval(0, 0, 22), (g) => {
    fill(g, ['#A9CF4C', '#93C043', '#C6DE66'][i]!, (h) => {
      h.arc(0, 0, 26, 0, TAU);
      h.arc(-4, -5, 23, 0, TAU, true);
    });
    fill(g, '#fff', oval(-9, -12, 5, 3, -0.6));
  });
  p.detail((g) => {
    if (i === 0) {
      line(g, C.ink, 3, path('M-11 -5L-5 -1L-11 3M11 -5L5 -1L11 3'));
      line(g, C.ink, 3, path('M-8 10C-5 6 -3 6 0 9C3 12 5 12 8 8'));
    } else if (i === 1) {
      spirals(g, 0, -2, 8, 5, 2.2);
      line(g, C.ink, 2.8, path('M-7 9C-3 13 3 13 7 9'));
      fill(g, '#FF7DA8', path('M0 11.500C3 12 5 11 6.500 9.500C8 14 7 18 4 18C1 18 0 15 0 11.500Z'));
    } else {
      eyes(g, 0, -3, 7.5, 3);
      line(g, C.ink, 3, path('M-7 9C-4 5 4 5 7 9'));
      cheeks(g, 0, 4, 13, 3.6, '#9CC548');
    }
  });
}, 3.4, 9, 1.7));

/** The face in the gas: only darker gas, so nobody mistakes it for something solid. */
const gasFace = sprite(-150, -90, 150, 96, (p) => p.detail((g) => {
  const c = '#7FA834';
  spirals(g, 0, -26, 66, 34, 11, c);
  line(g, c, 11, path('M-112 -66L-46 -76M112 -66L46 -76'));
  fill(g, c, path('M-60 22C-20 34 20 34 60 22C62 58 34 74 0 74C-34 74 -62 58 -60 22Z'));
  fill(g, '#FFA9BF', path('M-10 50C10 42 34 44 42 52C44 82 34 92 20 92C4 92 -10 78 -10 50Z'));
  line(g, '#E27A9A', 5, path('M16 52L18 74'));
}), { border: 0, res: 0.9 });

/** Lumpy outline of the gas. `flat` cuts it off at the floor. */
function gasPath(g: G, x: number, y: number, rx: number, ry: number, floor: number | null, age: number, fat: number): void {
  const n = floor === null ? 20 : 14;
  const a0 = floor === null ? 0 : Math.PI;
  const span = floor === null ? TAU : Math.PI;
  const base = floor ?? y;
  const px = (a: number, q: number) => x + Math.cos(a) * rx * q;
  const py = (a: number, q: number) => base + Math.sin(a) * ry * q;
  g.beginPath();
  g.moveTo(px(a0, 0.95), py(a0, 0.95));
  for (let i = 0; i < n; i++) {
    const b = a0 + ((i + 1) / n) * span;
    const c = a0 + (i / n) * span;
    const q = 1 + fat * (0.1 + 0.045 * Math.sin(age * 0.15 + i * 2.1) + 0.05 * noise(i));
    const step = span / n;
    g.bezierCurveTo(px(c + step * 0.05, q), py(c + step * 0.05, q), px(b - step * 0.05, q), py(b - step * 0.05, q), px(b, 0.95), py(b, 0.95));
  }
  g.closePath();
}

function drawStinkbomb(g: G, o: Shot, s: State): void {
  const spec = SHOTS.stinkbomb;
  const [hw, hh] = spec.box!;
  const ground = floorBelow(s, o.x, o.y);
  const floor = ground !== null && ground - o.y < 120 ? ground : null;
  const late = clamp01((o.age - spec.life + 46) / 46);
  const grow = o.age < 20 ? outBack((o.age + 1) / 21) : 1;
  // Throbs faster and faster, then swallows once before it goes off.
  const throb = Math.sin(o.age * 0.16 + late * late * 26) * (0.012 + 0.03 * late);
  const gulp = o.age > spec.life - 7 ? 0.86 + 0.02 * (spec.life - o.age) : 1;
  const k = grow * (1 + throb + late * 0.05) * gulp;
  const rx = hw * 0.97 * k;
  const ry = (floor === null ? hh : hh + 46) * 0.97 * k;
  const y = floor ?? o.y;
  if (late > 0) blastRing(g, o.x, o.y, spec.blast! * (0.6 + 0.4 * o.pw), late, o.age);
  g.lineJoin = 'round';
  const flash = late > 0 && Math.sin(late * late * 34 + late * 8) > 0.35;
  gasPath(g, o.x, y, rx, ry, floor, o.age, 1);
  g.strokeStyle = C.cream;
  g.lineWidth = 20;
  g.stroke();
  g.strokeStyle = C.ink;
  g.lineWidth = 10;
  g.stroke();
  g.globalAlpha = 0.92;
  g.fillStyle = flash ? '#E8F27A' : GAS;
  g.fill();
  gasPath(g, o.x, y, rx * 0.86, ry * 0.84, floor, o.age * 1.3 + 9, 1.1);
  g.fillStyle = flash ? '#F8FBB4' : '#CFE96E';
  g.fill();
  gasPath(g, o.x, y, rx * 0.6, ry * 0.6, floor, o.age * 1.7 + 30, 1.3);
  g.fillStyle = flash ? '#FFFFE0' : '#DFF28E';
  g.fill();
  g.globalAlpha = 1;
  const up = floor === null ? 0 : ry * 0.51;
  put(g, gasFace(), o.x + Math.sin(o.age * 0.05) * 14, y - up, Math.sin(o.age * 0.07) * 0.06, k * (0.92 + late * 0.1), k * (0.92 + late * 0.1 + throb));
  // Bubbles rising through it, each with its own opinion.
  for (let i = 0; i < 13; i++) {
    const v = frac(o.age * (0.006 + 0.005 * noise(i + 50)) * (1 + late * 0.6) + noise(i));
    const u = ((i * 5) % 13) / 6 - 1;
    const reach = Math.sqrt(Math.max(0, 1 - u * u * 0.9));
    const by = floor === null ? y + ry * reach * (0.85 - 1.75 * v) : y - 14 - ry * reach * 0.98 * v;
    put(g, sickBubble[i % 3]!(), o.x + u * rx * 0.9 + Math.sin(o.age * 0.09 + i) * 9, by, Math.sin(o.age * 0.11 + i * 2) * 0.25, swell(v * 0.96 + 0.04) * (0.62 + 0.6 * noise(i + 70)) * grow * (1 + late * 0.25) + 0.01);
  }
  for (let i = 0; i < 5; i++) {
    const a = o.age * 0.07 + i * 1.7;
    put(g, housefly[(o.age >> 1) & 1]!(), o.x + Math.cos(a) * rx * (0.5 + 0.1 * i), y - ry * (0.75 + 0.3 * Math.sin(a * 1.7 + i)), 0, Math.sin(a) > 0 ? -1.2 : 1.2, 1.2);
  }
}

// ---------------------------------------------------------------- the list

export const SHOTS_B: ShotArt = {
  dummy: drawDummy,
  string: (g, o, _t, s) => drawString(g, o, s),
  parcel: drawParcel,
  puddle: drawPuddle,
  icecube: drawIcecube,
  dart: drawDart,
  twister: drawTwister,
  minifly: drawMinifly,
  spit: drawSpit,
  stink: drawStink,
  tail: drawTail,
  booger: drawBooger,
  shout: drawShout,
  megaclaw: (g, o, _t, s) => drawMegaclaw(g, o, s),
  carp: drawCarp,
  scooter: drawScooter,
  flood: drawFlood,
  storm: drawStorm,
  stinkbomb: (g, o, _t, s) => drawStinkbomb(g, o, s),
};

// ---------------------------------------------------------------- debris

const splinter = ['#F2C089', '#D3955E'].map((color) => bit(24, (p) => p.shape(color, path('M-16 -3L-4 -6L15 -4L10 0L17 3L-2 6L-12 4Z')), 3, 8));
const redRag = bit(24, (p) => {
  p.shape(C.red, path('M-13 -7C-5 -12 5 -4 13 -8L11 7C4 11 -5 4 -14 8Z'));
  p.detail((g) => line(g, C.mung, 3, path('M-11 -3C-4 -7 4 0 11 -4')));
}, 3, 8);
/** The dummy's head comes off, still smiling. */
const dummyHead = bit(42, (p) => {
  for (const [x, y] of [[-20, -14], [20, -14], [0, -24]] as const) p.shape(HAIR, oval(x, y, 8, 7.4));
  filled(p, '#F2C089', oval(0, 0, 26, 21.5), (g) => fill(g, '#D3955E', path('M-30 9C-14 23 14 23 30 5L30 27L-30 27Z')));
  p.detail((g) => {
    line(g, C.ink, 3, path('M-15 -4C-12 -9 -7 -9 -4 -4M4 -4C7 -9 12 -9 15 -4'));
    fill(g, C.red, oval(-18, 5, 4.4));
    fill(g, C.red, oval(18, 5, 4.4));
    fill(g, C.ink, path('M-11 5C-4 8 4 8 11 5C10 13 5 16 0 16C-5 16 -10 13 -11 5Z'));
  });
}, 3.6, 10);
const cardboard = [
  path('M-18 -9L12 -12L17 6L-4 12L-15 8Z'), path('M-13 -11L15 -6L10 10L-14 7Z'),
].map((shape) => bit(30, (p) => {
  filled(p, KRAFT, shape, (g) => {
    fill(g, '#CB8D55', path('M-22 4L22 -2L22 20L-22 20Z'));
    fill(g, C.pink, path('M-4 -16L4 -16L6 16L-2 16Z'));
  });
}, 3.4, 9));
const foamNut = bit(18, (p) => p.shape('#FFFFFF', path('M-8 -4C-6 -9 0 -8 1 -5C4 -8 10 -6 9 -1C8 5 0 8 -5 6C-10 4 -10 0 -8 -4Z')), 2.8, 6);
const iceShard = [path('M-9 5L-3 -9L9 -5L6 8Z'), path('M-8 -6L7 -8L8 5L-5 8Z')].map((shape) => bit(18, (p) => {
  p.shape('#BDEAF8', shape);
  p.detail((g) => line(g, '#fff', 2.6, path('M-4 0L1 -4')));
}, 2.8, 6));
const gasPuff = [
  cloud(GAS, [[-22, 8, 26], [22, 10, 25], [0, -16, 28]], (g) => line(g, GAS_LOW, 7, (h) => h.arc(22, 10, 14, 0.2, 1.9))),
  cloud('#CFE96E', [[-20, -6, 23], [18, 10, 28], [16, -18, 18]], (g) => line(g, GAS_LOW, 7, (h) => h.arc(18, 10, 16, 0.5, 2.2))),
].map((paint) => bit(66, paint, 4.5, 11, 1.2));
/** Water thrown up in a crown. Stands on (0, 0). */
const crown = sprite(-76, -66, 76, 22, (p) => {
  filled(p, '#8ADCF7', path('M-58 4C-62 -14 -66 -28 -60 -40C-50 -30 -44 -26 -38 -20C-38 -36 -36 -50 -26 -58C-20 -44 -18 -34 -12 -26C-8 -36 -4 -40 2 -44C6 -38 8 -32 12 -26C18 -36 24 -48 32 -54C38 -42 38 -32 38 -20C46 -26 52 -32 62 -36C66 -24 62 -12 58 4C44 14 -44 14 -58 4Z'), (g) => {
    fill(g, '#D8F6FF', path('M-46 2C-48 -8 -48 -14 -46 -20C-36 -12 -30 -10 -28 -2C-26 -16 -26 -24 -24 -32C-16 -20 -14 -10 -8 -4C-4 -14 0 -18 4 -22C8 -14 10 -8 14 -4C20 -14 26 -22 30 -30C32 -18 32 -10 34 -2C40 -8 46 -12 50 -14C50 -6 48 0 46 4Z'));
    fill(g, '#5BB8E8', oval(0, 8, 50, 5));
  });
}, { ink: 4, border: 12, res: 1.3 });

const NAMES = { dummy: word('BÙM!', C.orange, 74), parcel: word('HOÀN HÀNG!', C.mung, 50), stinkbomb: word('THÚI QUÁ!', '#D8F07C', 84), megaclaw: word('KẸP!', C.orange, 62) };

/** Slime on the screen itself. */
const lensSplat = [
  path('M-52 -8C-66 -26 -40 -34 -34 -44C-26 -62 -4 -50 6 -56C24 -66 40 -48 38 -34C48 -26 66 -20 58 -2C52 10 60 24 44 30C38 34 38 52 32 60C26 64 22 54 22 40C12 38 4 40 0 46C-2 66 -6 86 -12 86C-20 84 -18 60 -20 42C-34 40 -46 30 -44 18C-44 8 -46 2 -52 -8Z'),
  path('M-44 -20C-46 -44 -14 -40 -4 -48C14 -60 28 -44 32 -32C52 -34 58 -10 46 2C50 20 32 26 26 26C26 44 24 66 16 66C8 66 10 44 6 32C-6 36 -14 32 -18 28C-20 38 -22 48 -28 48C-36 46 -34 34 -34 24C-54 18 -54 -4 -44 -20Z'),
].map((shape) => sprite(-80, -76, 80, 100, (p) => filled(p, SLIME, shape, (g) => {
  fill(g, SLIME_LOW, path('M-70 10C-30 24 20 14 70 -6L70 100L-70 100Z'));
  fill(g, SLIME, path('M-40 6C-20 20 20 16 40 -4L20 -20L-30 -10Z'));
  line(g, '#EFFFC6', 7, path('M-28 -24C-22 -34 -12 -38 -2 -38'));
}), { ink: 5, border: 0, res: 1.4 }));

// ---------------------------------------------------------------- the layer

interface Bit { art: Art; x: number; y: number; vx: number; vy: number; g: number; drag: number; rot: number; vr: number; k: number; grow: number; age: number; life: number }
interface Blast { kind: 'dummy' | 'parcel' | 'stinkbomb' | 'megaclaw' | 'crown'; x: number; y: number; r: number; age: number; life: number; turn: number }
interface Track { id: number; kind: ShotKind; x: number; y: number; vx: number; age: number; seen: boolean }

const BITS = 150;
const BLASTS = 14;
const TRACKS = 48;
const LENS = 5;
const DONE = 1e9;
const SEA = 380; // where the carp jump out of the water
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const MINE = new Set<ShotKind>(Object.keys(SHOTS_B) as ShotKind[]);

/** Spiky star, rounder than a plain one: `reverse` cuts it out of the path so far. */
function boom(g: G, x: number, y: number, n: number, r: number, inner: number, turn: number, reverse = false): void {
  for (let j = 0; j < n * 2; j++) {
    const i = reverse ? n * 2 - 1 - j : j;
    const a = (i / n) * Math.PI + turn;
    const d = i & 1 ? inner : r * (0.84 + 0.16 * noise(i * 3));
    if (j) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

/** Bursts, splashes and trails of these shots. */
export function createShotFxB(): FxLayer {
  const bits: Bit[] = Array.from({ length: BITS }, () => ({ art: frost, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 1, grow: 0, age: 0, life: 0 }));
  const blasts: Blast[] = Array.from({ length: BLASTS }, () => ({ kind: 'dummy' as const, x: 0, y: 0, r: 0, age: DONE, life: 0, turn: 0 }));
  const tracks: Track[] = Array.from({ length: TRACKS }, () => ({ id: -1, kind: 'dart' as ShotKind, x: 0, y: 0, vx: 0, age: 0, seen: false }));
  const lens = Array.from({ length: LENS }, () => ({ x: 0, y: 0, k: 1, rot: 0, wait: 0 }));
  let lensAge = DONE;
  let nextBit = 0;
  let nextBlast = 0;
  let live = 0; // ticks until every bit is gone
  let tracked = 0;

  const toss = (art: Art, x: number, y: number, vx: number, vy: number, k: number, life: number, fall: number, drag = 0.97, grow = 0) => {
    const b = bits[nextBit]!;
    nextBit = (nextBit + 1) % BITS;
    b.art = art;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.g = fall;
    b.drag = drag;
    b.rot = rnd(0, TAU);
    b.vr = rnd(-0.22, 0.22);
    b.k = k;
    b.grow = grow;
    b.age = 0;
    b.life = life;
    live = Math.max(live, life);
  };
  /** n bits thrown between the angles a0 and a1. */
  const spray = (art: readonly Art[], n: number, x: number, y: number, a0: number, a1: number, v0: number, v1: number, k: number, life: number, fall: number, r0 = 0) => {
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + Math.random()) / n) * (a1 - a0);
      const v = rnd(v0, v1);
      toss(art[i % art.length]!, x + Math.cos(a) * r0, y + Math.sin(a) * r0, Math.cos(a) * v, Math.sin(a) * v, k * rnd(0.75, 1.15), life * rnd(0.75, 1.1), fall);
    }
  };
  const blast = (kind: Blast['kind'], x: number, y: number, r: number, life: number) => {
    const b = blasts[nextBlast]!;
    nextBlast = (nextBlast + 1) % BLASTS;
    b.kind = kind;
    b.x = x;
    b.y = y;
    b.r = r;
    b.age = 0;
    b.life = life;
    b.turn = rnd(0, TAU);
  };

  const explode = (kind: ShotKind, x: number, y: number, r: number) => {
    if (kind === 'dummy') {
      blast('dummy', x, y, r, 44);
      spray(splinter, 13, x, y, 0, TAU, 5, 14, 1.15, 46, 0.42, 24);
      spray([redRag], 4, x, y, -Math.PI, 0, 5, 11, 1.1, 48, 0.3, 20);
      toss(dummyHead, x, y - 40, rnd(-3, 3), -15, 1, 62, 0.62, 0.995);
    } else if (kind === 'parcel') {
      blast('parcel', x, y, r, 46);
      spray(cardboard, 9, x, y, 0, TAU, 5, 13, 1.1, 46, 0.4, 24);
      spray([foamNut], 14, x, y, -Math.PI - 0.4, 0.4, 5, 15, 1.1, 52, 0.26, 20);
      spray([spark], 5, x, y, 0, TAU, 4, 9, 0.9, 34, 0.1, 40);
    } else if (kind === 'stinkbomb') {
      blast('stinkbomb', x, y, r, 84);
      spray(sickBubble, 13, x, y - 20, -Math.PI - 0.1, 0.1, 9, 24, 1.05, 76, 0.24, 90);
      spray([slimeDrop], 26, x, y - 20, -Math.PI - 0.2, 0.2, 10, 27, 1.8, 62, 0.5, 80);
      spray(housefly, 6, x, y - 60, -Math.PI, 0, 4, 9, 1.3, 80, -0.02, 60);
      lensAge = 0;
      lens.forEach((l, i) => {
        l.x = [0.13, 0.86, 0.3, 0.7, 0.94][i]! + rnd(-0.05, 0.05);
        l.y = [0.24, 0.17, 0.66, 0.74, 0.55][i]! + rnd(-0.06, 0.06);
        l.k = [1.5, 1.25, 0.8, 1, 0.75][i]! * rnd(0.9, 1.1);
        l.rot = rnd(-0.35, 0.35);
        l.wait = 5 + i * 3;
      });
    }
  };

  const up0 = -Math.PI; // the upper half: from left over the top to right
  const up1 = 0;

  /** A shot hit something and is gone. */
  const splash = (t: Track) => {
    if (t.kind === 'icecube') {
      spray(iceShard, 7, t.x, t.y, 0, TAU, 3, 9, 1, 34, 0.4, 8);
      spray([frost], 4, t.x, t.y, 0, TAU, 1, 4, 0.9, 34, 0.02, 14);
    } else if (t.kind === 'dart') spray(splinter, 3, t.x, t.y, up0, up1, 3, 7, 0.6, 26, 0.4);
    else if (t.kind === 'spit') spray([slimeDrop], 11, t.x, t.y, up0 - 0.4, up1 + 0.4, 3, 10, 1, 34, 0.42, 8);
    else if (t.kind === 'booger') spray([slimeDrop], 5, t.x, t.y, up0, up1, 2, 7, 0.7, 28, 0.4);
    else if (t.kind === 'string') spray([redRag], 3, t.x, t.y, 0, TAU, 2, 5, 0.6, 26, 0.3);
    else if (t.kind === 'minifly') spray(splinter, 3, t.x, t.y, 0, TAU, 2, 6, 0.55, 26, 0.3);
  };

  /** Trails, and the moments worth a splash. `was` = age at the last look, -1 for a new shot. */
  const follow = (o: Shot, was: number, wasY: number, dt: number) => {
    const chance = (perTick: number) => Math.random() < perTick * dt;
    const d = o.vx < 0 ? -1 : 1;
    switch (o.kind) {
      case 'dummy':
        if (was < 0) spray(dust, 5, o.x, o.y, up0, up1, 2, 5, 0.8, 22, 0);
        if (chance(0.3)) toss(spark, o.x + d * 10, o.y - 94, rnd(-2, 2), rnd(-3, -1), 0.45, 18, 0.15);
        break;
      case 'icecube':
        if (chance(0.35)) toss(frost, o.x + rnd(-12, 12), o.y + rnd(-14, 14), o.vx * 0.12, rnd(-0.6, 0.6), rnd(0.4, 0.8), 26, 0.03);
        break;
      case 'spit':
        if (chance(0.35)) toss(slimeDrop, o.x - d * 16, o.y + rnd(-6, 10), o.vx * 0.3, rnd(-1, 1), rnd(0.4, 0.75) * o.pw, 24, 0.3);
        break;
      case 'tail':
        if (o.vy < -4 && wasY !== o.y && chance(0.6)) toss(dust[0]!, o.x - d * 14, o.y + 18, -d * rnd(0.5, 2), rnd(-1, 0), 0.5, 18, 0);
        break;
      case 'shout':
        if (chance(0.5)) toss(rice, o.x - d * 30, o.y + rnd(-170, 60), -d * rnd(0, 3), rnd(-4, 1), 1.2, 34, 0.25);
        break;
      case 'megaclaw':
        if (was < SHOTS.megaclaw.arm! && o.age >= SHOTS.megaclaw.arm!) {
          blast('megaclaw', o.x, o.y - 92, 90, 34);
          spray([spark], 8, o.x, o.y - 80, up0 - 0.5, up1 + 0.5, 5, 12, 1.2, 34, 0.25, 20);
        }
        break;
      case 'carp':
        if (was < 0 || (o.vy > 0 && wasY < SEA && o.y >= SEA)) {
          blast('crown', o.x, SEA + 4, 1, 26);
          spray([waterDrop], 6, o.x, SEA - 10, -2.4, -0.74, 6, 13, 1.1, 34, 0.45, 20);
        }
        if (chance(0.3)) toss(waterDrop, o.x + rnd(-20, 20), o.y + rnd(-20, 20), o.vx + rnd(-1.5, 1.5), o.vy * 0.4, rnd(0.5, 0.9), 26, 0.35);
        break;
      case 'flood':
        if (chance(0.5)) toss(coffeeDrop, o.x + d * rnd(60, 190), o.y - rnd(50, 90), d * rnd(3, 9), rnd(-7, -2), rnd(0.6, 1.1), 34, 0.45);
        break;
      case 'storm':
        if (chance(0.25)) toss(leafBit[Math.random() < 0.5 ? 0 : 1]!, o.x + rnd(-60, 60), o.y + rnd(-220, 160), rnd(-9, 9), rnd(-6, 1), rnd(0.7, 1.1), 40, 0.08);
        break;
      case 'stinkbomb':
        if (was < 0) spray(gasPuff, 9, o.x, o.y + 20, up0, up1, 6, 14, 0.8, 26, 0, 20);
        break;
      case 'puddle':
        if (was < 0) spray([coffeeDrop], 5, o.x, o.y, -2.6, -0.5, 3, 7, 0.8, 24, 0.4);
        break;
    }
  };

  const drawBlast = (g: G, b: Blast) => {
    const a = b.age;
    const { x, y, r } = b;
    g.lineJoin = g.lineCap = 'round';
    if (b.kind === 'crown') {
      const v = a / b.life;
      const h = Math.sin(Math.min(1, v * 1.15 + 0.12) * Math.PI);
      if (h > 0.14) put(g, crown(), x, y, 0, 0.7 + 0.6 * outCubic(v), h * 1.25);
      return;
    }
    const say = a < 9 ? outBack((a + 1) / 10) : 1 - clamp01((a - b.life + 11) / 10) ** 2;
    const shake = calm.matches ? 0 : Math.sin(a * 0.9) * 0.06 * (1 - clamp01(a / 22));
    if (b.kind === 'megaclaw') {
      const v = clamp01(a / 14);
      if (v < 1) {
        g.beginPath();
        boom(g, x, y, 9, r * (0.5 + 0.6 * outCubic(v)), r * 0.42 * (1 - v), b.turn);
        stamp(g, C.mung, 4 * (1 - v) + 1, 6 * (1 - v));
      }
      if (say > 0.02) put(g, NAMES.megaclaw(), x, y - 88 - Math.min(18, a), -0.1 + shake, say);
      return;
    }
    if (b.kind === 'stinkbomb') return drawToxic(g, b, say, shake);
    // The two small ones: a splintery star, and a puff of packing with a square flash.
    const k = outCubic(clamp01((a + 1.4) / 8));
    const hole = clamp01((a - 5) / 11) ** 1.4;
    const [outer, mid, core] = b.kind === 'dummy' ? [C.red, C.orange, '#FFF3B0'] : [C.pink, C.mung, '#FFFFFF'];
    if (hole < 1) {
      const n = b.kind === 'dummy' ? 11 : 8;
      g.beginPath();
      boom(g, x, y, n, r * 1.1 * k, r * 0.68 * k, b.turn);
      if (hole > 0) boom(g, x, y, n, r * 1.08 * k * hole, r * 0.7 * k * hole, b.turn, true);
      stamp(g, outer, 4.5, 7);
      if (hole < 0.4) {
        g.beginPath();
        boom(g, x, y, n, r * 0.82 * k, r * 0.5 * k, b.turn + 0.2);
        if (hole > 0) boom(g, x, y, n, r * 1.15 * k * hole, r * 0.76 * k * hole, b.turn, true);
        g.fillStyle = mid;
        g.fill();
      }
      if (hole === 0) {
        g.beginPath();
        boom(g, x, y, n, r * 0.52 * k, r * 0.3 * k, b.turn);
        g.fillStyle = core;
        g.fill();
      }
    }
    const roll = 1 - clamp01((a - 8) / 26);
    if (roll > 0) {
      const wide = outCubic(clamp01(a / 20));
      for (let i = 0; i < 9; i++) {
        const q = (i / 9) * TAU + b.turn;
        put(g, dust[i & 1]!(), x + Math.cos(q) * r * (0.5 + 0.6 * wide), y + Math.sin(q) * r * (0.45 + 0.5 * wide), q, (0.9 + 0.7 * noise(i)) * Math.sqrt(roll) + 0.01);
      }
    }
    if (say > 0.02) put(g, NAMES[b.kind](), x, y - r * 0.72 - Math.min(22, a * 0.8), -0.07 + shake, say);
  };

  const drawToxic = (g: G, b: Blast, say: number, shake: number) => {
    const a = b.age;
    const { x, y, r } = b;
    const k = outCubic(clamp01((a + 1.2) / 10));
    const hole = clamp01((a - 8) / 16) ** 1.3;
    if (hole < 1) {
      // Slime-coloured flash that opens from the middle.
      g.beginPath();
      boom(g, x, y, 18, r * 1.12 * k, r * 0.8 * k, b.turn);
      if (hole > 0) boom(g, x, y, 18, r * 1.1 * k * hole, r * 0.84 * k * hole, b.turn, true);
      stamp(g, SLIME, 6, 9);
      if (hole < 0.45) {
        g.beginPath();
        boom(g, x, y, 14, r * 0.84 * k, r * 0.56 * k, b.turn + 0.3);
        if (hole > 0) boom(g, x, y, 18, r * 1.16 * k * hole, r * 0.9 * k * hole, b.turn, true);
        g.fillStyle = '#E8F27A';
        g.fill();
      }
      if (hole === 0) {
        g.beginPath();
        boom(g, x, y, 12, r * 0.5 * k, r * 0.32 * k, b.turn);
        g.fillStyle = '#FFFFE8';
        g.fill();
      }
    }
    // A ring of dirty cloud, then the mushroom above it.
    const wide = outCubic(clamp01(a / 34));
    const fade = 1 - clamp01((a - 34) / 46);
    if (fade > 0) {
      const size = Math.sqrt(fade);
      for (let i = 0; i < 18; i++) {
        const q = (i / 18) * TAU + 0.1;
        put(g, gasPuff[i & 1]!(), x + Math.cos(q) * r * (0.35 + 0.78 * wide), y + Math.sin(q) * r * (0.3 + 0.62 * wide) * (Math.sin(q) > 0 ? 0.4 : 1), noise(i) * 0.6, (0.8 + 0.75 * noise(i + 9)) * size * (0.6 + 0.6 * wide) + 0.01);
      }
    }
    if (say > 0.02) put(g, NAMES.stinkbomb(), x, y - 120 - Math.min(46, a * 1.1), -0.06 + shake, say * 1.1);
  };

  return {
    add(ev) {
      for (const e of ev) if (e.t === 'burst' && (e.kind === 'dummy' || e.kind === 'parcel' || e.kind === 'stinkbomb')) explode(e.kind, e.x, e.y, e.r);
    },
    update(dt, s) {
      let mine = 0;
      for (const o of s.shots) {
        if (o.age < 0 || !MINE.has(o.kind)) continue;
        mine++;
        let at: Track | null = null;
        let free: Track | null = null;
        for (const t of tracks) {
          if (t.id === o.id) {
            at = t;
            break;
          }
          if (t.id < 0) free ??= t;
        }
        const was = at ? at.age : -1;
        at ??= free;
        if (!at) continue;
        // Paused or waiting for the next tick: nothing new to see.
        if (o.age !== was) follow(o, was, was < 0 ? o.y : at.y, dt);
        at.id = o.id;
        at.kind = o.kind;
        at.x = o.x;
        at.y = o.y;
        at.vx = o.vx;
        at.age = o.age;
        at.seen = true;
      }
      if (mine || tracked) {
        for (const t of tracks) {
          if (t.id >= 0 && !t.seen) {
            if (t.age < SHOTS[t.kind].life - 1) splash(t);
            t.id = -1;
          }
          t.seen = false;
        }
      }
      tracked = mine;
      for (const b of blasts) if (b.age < DONE) b.age += dt;
      if (lensAge < DONE) lensAge += dt;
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
      for (const b of blasts) if (b.kind === 'crown' && b.age < b.life) drawBlast(g, b);
    },
    over(g) {
      for (const b of blasts) if (b.kind !== 'crown' && b.age < b.life) drawBlast(g, b);
      if (live <= 0) return;
      for (const b of bits) {
        if (b.age >= b.life) continue;
        const v = b.age / b.life;
        const k = b.k * (1 + b.grow * v) * Math.min(1, 0.4 + b.age * 0.2) * (v > 0.62 ? 1 - ((v - 0.62) / 0.38) ** 2 : 1);
        if (k > 0.03) put(g, b.art(), b.x, b.y, b.rot, k);
      }
    },
    screen(g, w, h) {
      if (lensAge > 130) return;
      const u = h / 720;
      for (let i = 0; i < LENS; i++) {
        const l = lens[i]!;
        const a = lensAge - l.wait;
        if (a < 0) continue;
        // Slaps on, hangs, then slides down and thins out.
        const on = outBack(clamp01((a + 1) / 6));
        const off = clamp01((a - 26) / 84);
        const thin = 1 - clamp01((off - 0.55) / 0.45);
        if (thin <= 0) continue;
        g.globalAlpha = 0.94 * thin;
        put(g, lensSplat[i & 1]!(), l.x * w, l.y * h + off * off * 190 * u, l.rot, l.k * on * u * (i & 2 ? -1 : 1), l.k * on * u * (1 + off * 0.7));
      }
      g.globalAlpha = 1;
    },
    clear() {
      for (const b of bits) b.age = b.life = 0;
      for (const b of blasts) b.age = DONE;
      for (const t of tracks) t.id = -1;
      lensAge = DONE;
      live = tracked = 0;
    },
  };
}
