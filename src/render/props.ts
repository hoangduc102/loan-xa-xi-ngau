// Crate, items, projectiles and the lollipop hammer. Every drawing is baked once into a
// sprite (2x) and then only stamped, so a prop costs a few drawImage calls per frame.

import { DURIAN_FUSE, DURIAN_RADIUS } from '../game/data.ts';
import { BUN, DURIAN, HAMMER, type Crate, type Item, type Shot, type ShotKind } from '../game/types.ts';
import { C, INK_W, STICKER_W, type Pen } from './contracts.ts';

type G = CanvasRenderingContext2D;
type Pt = readonly [number, number];
export type Paint = (p: Pen) => void;

// ---------------------------------------------------------------- sprites

export interface Sprite {
  c: HTMLCanvasElement;
  sx: number; // place in the sheet, pixels
  sy: number;
  sw: number;
  sh: number;
  x: number; // place around the origin, world units
  y: number;
  w: number;
  h: number;
}

interface Look {
  ink?: number;
  border?: number; // 0 = no white border
  res?: number; // pixels per world unit
}

/**
 * Pixels per unit a drawing gets. A phone shows a unit on about one pixel, so twice that would
 * only fill its memory, which is what a browser runs out of first there.
 */
const SMALL = matchMedia('(max-width: 950px), (max-height: 520px)').matches;
export const fine = (res: number): number => (SMALL ? Math.max(Math.min(res, 1.05), res * 0.6) : res);

const SHEET = 1024;
let sheet: G | null = null;
let penX = 0;
let penY = 0;
let rowH = 0;

function newCanvas(w: number, h: number): G {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

/** Small sprites share one sheet so the GPU can batch them; large ones get their own canvas. */
function reserve(w: number, h: number): { g: G; x: number; y: number } {
  if (w > 300 || h > 300) return { g: newCanvas(w, h), x: 0, y: 0 };
  if (penX + w > SHEET) {
    penX = 0;
    penY += rowH + 2;
    rowH = 0;
  }
  if (!sheet || penY + h > SHEET) {
    sheet = newCanvas(SHEET, SHEET);
    penX = penY = rowH = 0;
  }
  const spot = { g: sheet, x: penX, y: penY };
  penX += w + 2;
  rowH = Math.max(rowH, h);
  return spot;
}

/** Same rules as the fighters' pen, except that outlines keep their width inside `at`. */
function bakePen(g: G, sticker: boolean, ink: number, border: number): Pen {
  let k = 1;
  const stroke = (color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };
  return {
    shape(fill, path, w = ink) {
      g.beginPath();
      path(g);
      g.fillStyle = sticker ? C.cream : fill;
      g.fill();
      if (sticker) stroke(C.cream, border / k);
      else if (w > 0) stroke(C.ink, w / k);
    },
    tube(color, width, pts, w = ink) {
      g.beginPath();
      g.moveTo(pts[0]![0], pts[0]![1]);
      if (pts.length === 3) g.quadraticCurveTo(pts[1]![0], pts[1]![1], pts[2]![0], pts[2]![1]);
      else for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]![0], pts[i]![1]);
      if (sticker) return stroke(C.cream, width + border / k);
      stroke(C.ink, width + w / k);
      stroke(color, Math.max(0.5, width - w / k));
    },
    detail(draw) {
      if (sticker) return;
      g.save();
      draw(g);
      g.restore();
    },
    at(x, y, rot, draw, sx = 1, sy = sx) {
      const was = k;
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(sx, sy);
      k *= Math.sqrt(Math.abs(sx * sy));
      draw();
      k = was;
      g.restore();
    },
  };
}

export function bake(x0: number, y0: number, x1: number, y1: number, paint: Paint, look: Look = {}): Sprite {
  const { ink = 4, border = 12 } = look;
  const res = fine(look.res ?? 2);
  const w = x1 - x0;
  const h = y1 - y0;
  const sw = Math.ceil(w * res);
  const sh = Math.ceil(h * res);
  const { g, x: sx, y: sy } = reserve(sw, sh);
  g.save();
  g.beginPath();
  g.rect(sx, sy, sw, sh);
  g.clip();
  g.translate(sx - x0 * res, sy - y0 * res);
  g.scale(res, res);
  g.lineJoin = g.lineCap = 'round';
  if (border > 0) paint(bakePen(g, true, ink, border));
  paint(bakePen(g, false, ink, border));
  g.restore();
  return { c: g.canvas, sx, sy, sw, sh, x: x0, y: y0, w: sw / res, h: sh / res };
}

const waiting: (() => void)[] = [];

/** Declares a sprite that is baked on first use, or by `bakeAll`, whichever comes first. */
export function sprite(x0: number, y0: number, x1: number, y1: number, paint: Paint, look?: Look): () => Sprite {
  let s: Sprite | null = null;
  const get = () => (s ??= bake(x0, y0, x1, y1, paint, look));
  waiting.push(get);
  return get;
}

let baking: Promise<void> | null = null;

/** Does a pile of small jobs in short turns, so that the page stays smooth meanwhile. */
export async function inTurns(jobs: (() => unknown)[]): Promise<void> {
  while (jobs.length) {
    await new Promise((r) => setTimeout(r, 12)); // whoever asked has enough to do right now
    const until = performance.now() + 7;
    while (jobs.length && performance.now() < until) jobs.shift()!();
  }
}

/**
 * Bakes everything declared so far, so that nothing has to be drawn mid-match. There are hundreds
 * of sprites; whoever needs one earlier bakes it on the spot.
 */
export function bakeAll(): Promise<void> {
  return (baking ??= inTurns(waiting).then(() => { baking = null; }));
}

export function put(g: G, s: Sprite, x: number, y: number, rot = 0, sx = 1, sy = sx): void {
  if (rot === 0 && sx > 0 && sy > 0) {
    g.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, x + s.x * sx, y + s.y * sy, s.w * sx, s.h * sy);
    return;
  }
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(sx, sy);
  g.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
  g.restore();
}

// ---------------------------------------------------------------- drawing helpers

const TAU = Math.PI * 2;

export const oval = (x: number, y: number, rx: number, ry = rx, rot = 0) => (g: G): void => {
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
};

/** Fills several round dots `[x, y, r]` at once. */
export function dots(g: G, color: string, list: readonly (readonly [number, number, number])[]): void {
  g.fillStyle = color;
  g.beginPath();
  for (const [x, y, r] of list) {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  g.fill();
}

export function line(g: G, color: string, width: number, path: (g: G) => void): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  path(g);
  g.stroke();
}

function fill(g: G, color: string, path: (g: G) => void): void {
  g.fillStyle = color;
  g.beginPath();
  path(g);
  g.fill();
}

/** Polygon with rounded corners. */
function chubby(g: G, pts: readonly Pt[], r: number): void {
  const last = pts[pts.length - 1]!;
  g.moveTo((last[0] + pts[0]![0]) / 2, (last[1] + pts[0]![1]) / 2);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    g.arcTo(p[0], p[1], q[0], q[1], r);
  });
  g.closePath();
}

const blush = (g: G, x: number, y: number, gap: number, color = '#FF9DB5', r = 3): void => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x - gap, y, r, r * 0.65, 0, 0, TAU);
  g.ellipse(x + gap, y, r, r * 0.65, 0, 0, TAU);
  g.fill();
};

/** Round shiny eyes. */
const eyes = (g: G, x: number, y: number, gap: number, r: number): void => {
  dots(g, C.ink, [[x - gap, y, r], [x + gap, y, r]]);
  dots(g, '#fff', [[x - gap + r * 0.3, y - r * 0.35, r * 0.38], [x + gap + r * 0.3, y - r * 0.35, r * 0.38]]);
};

const smile = (g: G, x: number, y: number, r: number, width = 2.2): void =>
  line(g, C.ink, width, (h) => h.arc(x, y, r, 0.25, Math.PI - 0.25));

// ---------------------------------------------------------------- reward crate

const bow = (p: Pen, x: number, y: number, k: number, color: string, dark: string, ink?: number): void =>
  p.at(x, y, 0, () => {
    p.shape(dark, (g) => {
      g.moveTo(-2, 0);
      g.quadraticCurveTo(-9, 7, -18, 10);
      g.lineTo(-13, 12);
      g.lineTo(-11, 17);
      g.quadraticCurveTo(-3, 12, 0, 3);
      g.quadraticCurveTo(3, 12, 11, 17);
      g.lineTo(13, 12);
      g.lineTo(18, 10);
      g.quadraticCurveTo(9, 7, 2, 0);
      g.closePath();
    }, ink);
    for (const side of [-1, 1]) {
      p.shape(color, (g) => {
        g.moveTo(0, 0);
        g.bezierCurveTo(side * 5, -13, side * 21, -16, side * 21, -4);
        g.bezierCurveTo(side * 21, 7, side * 7, 6, 0, 0);
        g.closePath();
      }, ink);
      p.detail((g) => fill(g, dark, oval(side * 12, -4, 4, 2.4, side * -0.2)));
    }
    p.shape(color, oval(0, -1, 5, 5.5), ink);
  }, k);

const HULL: readonly Pt[] = [[-32, -2], [-32, -50], [-18, -65], [33, -65], [33, -15], [20, -2]];

interface Box {
  front: string;
  side: string;
  lid: string;
  shine: string;
  edge: string;
  ribbon: string;
  fold: string;
  face: (g: G) => void;
}

const dice = (o: Box) => sprite(-46, -98, 48, 12, (p) => {
  const hull = (g: G) => chubby(g, HULL, 11);
  p.shape(o.side, hull, 0);
  p.detail((g) => {
    g.beginPath();
    hull(g);
    g.clip();
    fill(g, o.lid, (h) => h.fill(new Path2D('M-40-48L-18-70L44-70L20-48Z')));
    // Ribbon: across the lid and down the side.
    fill(g, o.ribbon, (h) => h.fill(new Path2D('M-32-60.4L29.4-60.4L29.4-8L24.6-3L24.6-54.6L-32-54.6Z')));
    line(g, o.fold, 1.8, (h) => {
      h.moveTo(24.6, -3);
      h.lineTo(24.6, -54.6);
      h.lineTo(-30, -54.6);
    });
    fill(g, o.front, (h) => h.roundRect(-34, -49, 54, 50, 11));
    line(g, o.shine, 2.6, (h) => {
      h.moveTo(-27, -40);
      h.quadraticCurveTo(-27, -45.5, -21, -45.5);
      h.lineTo(8, -45.5);
    });
    line(g, o.edge, 2.4, (h) => {
      h.moveTo(19.5, -40);
      h.lineTo(19.5, -9);
    });
  });
  p.shape('transparent', hull);
  for (const x of [-22, 9]) for (const y of [-37, -11]) p.shape(C.cream, oval(x, y, 4.6), 2.4);
  p.detail(o.face);
  bow(p, 1, -67, 1.05, o.ribbon, o.fold, 3.6);
}, { ink: INK_W, border: STICKER_W });

const BOXES = [
  dice({
    front: C.pink, side: '#E0568B', lid: '#FFC3D7', shine: '#FFD3E1', edge: '#C23F77', ribbon: C.mung, fold: '#F0B13F',
    face(g) {
      eyes(g, -6.5, -26, 7.2, 3.7);
      blush(g, -6.5, -20.5, 11.5, '#FFB9A8', 3);
      fill(g, C.ink, (h) => {
        h.moveTo(-10, -21.5);
        h.quadraticCurveTo(-6.5, -22.5, -3, -21.5);
        h.quadraticCurveTo(-3.6, -15, -6.5, -15);
        h.quadraticCurveTo(-9.4, -15, -10, -21.5);
      });
      dots(g, C.red, [[-6.5, -17, 1.7]]);
    },
  }),
  // Golden: knows exactly what it is worth.
  dice({
    front: '#FFC93C', side: '#E8942B', lid: '#FFEFA8', shine: '#FFF8D6', edge: '#C97A22', ribbon: C.red, fold: '#B92F4C',
    face(g) {
      fill(g, '#FFE58A', (h) => h.fill(new Path2D('M-20-46L-13-46L-29-12L-29-26ZM3-46L15-46L-6-5L-18-5Z')));
      line(g, C.ink, 3.2, (h) => {
        for (const x of [-14, 1]) {
          h.moveTo(x - 4, -24.4);
          h.quadraticCurveTo(x, -31.6, x + 4, -24.4);
        }
      });
      blush(g, -6.5, -19.6, 12.6, C.orange, 3.2);
      fill(g, C.ink, (h) => {
        h.moveTo(-13, -21);
        h.quadraticCurveTo(-6.5, -19.6, 0, -21);
        h.quadraticCurveTo(-0.6, -12, -6.5, -12);
        h.quadraticCurveTo(-12.4, -12, -13, -21);
      });
      dots(g, C.red, [[-6.5, -14.8, 2.4]]);
    },
  }),
  // On legs: has seen what happens to crates.
  dice({
    front: '#55CDBB', side: '#2F9C92', lid: '#BDF3E6', shine: '#D9FBF3', edge: '#24807A', ribbon: C.orange, fold: '#D8702A',
    face(g) {
      dots(g, C.ink, [[-14.4, -27, 7.4], [1.4, -27, 7.4]]);
      dots(g, '#fff', [[-14.4, -27, 5.6], [1.4, -27, 5.6]]);
      dots(g, C.ink, [[-15.4, -27.4, 2.2], [0.4, -27.4, 2.2]]);
      line(g, C.ink, 2.6, (h) => {
        h.moveTo(-15.6, -37);
        h.lineTo(-9.6, -39.6);
        h.moveTo(2.6, -37);
        h.lineTo(-3.4, -39.6);
      });
      fill(g, C.ink, (h) => {
        h.moveTo(-14, -9);
        h.quadraticCurveTo(-15, -17.6, -6.5, -17.6);
        h.quadraticCurveTo(2, -17.6, 1, -9);
        h.quadraticCurveTo(-1, -11.6, -3.6, -9.4);
        h.quadraticCurveTo(-6.5, -7.4, -9.4, -9.4);
        h.quadraticCurveTo(-12, -11.6, -14, -9);
      });
      dots(g, C.red, [[-6.5, -11.4, 2.2]]);
    },
  }),
];

const LEG = 18;
/** Hip at (0, 0), toes to the left. */
const leg = sprite(-20, -12, 16, 30, (p) => {
  p.tube('#2F9C92', 8, [[0, 0], [0, LEG - 3]], 3.6);
  p.shape(C.red, (g) => {
    g.moveTo(5, LEG - 6);
    g.lineTo(-3, LEG - 6);
    g.quadraticCurveTo(-11, LEG - 4, -11, LEG + 1);
    g.lineTo(5, LEG + 1);
    g.closePath();
  }, 3.6);
}, { border: 9 });

const sweat = sprite(-9, -11, 9, 9, (p) => p.shape('#8FDDF7', (g) => {
  g.moveTo(0, -7);
  g.bezierCurveTo(3, -2, 5, 0, 5, 2);
  g.arc(0, 2, 5, 0, Math.PI);
  g.bezierCurveTo(-5, 0, -3, -2, 0, -7);
}, 2.6), { border: 5 });

const glint = sprite(-14, -14, 14, 14, (p) => p.shape('#FFFBE6', (g) => {
  g.moveTo(0, -11);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * TAU - Math.PI / 2;
    g.quadraticCurveTo(Math.cos(a - TAU / 8) * 2.4, Math.sin(a - TAU / 8) * 2.4, Math.cos(a) * 11, Math.sin(a) * 11);
  }
  g.closePath();
}, 2.8), { border: 0 });
const GLINTS = [[-36, -56], [35, -72], [38, -20]] as const;

// Paper parasol; origin at the foot of the pole.
const RIBS = [-48, -30, -10.5, 10.5, 30, 48];
const parasol = sprite(-60, -118, 60, 12, (p) => {
  const canopy = (g: G) => {
    g.moveTo(-48, -52);
    g.bezierCurveTo(-44, -84, -18, -98, 0, -98);
    g.bezierCurveTo(18, -98, 44, -84, 48, -52);
    for (let i = 5; i > 0; i--) g.quadraticCurveTo((RIBS[i]! + RIBS[i - 1]!) / 2, -64, RIBS[i - 1]!, -52);
    g.closePath();
  };
  p.tube(C.brown, 7, [[0, 2], [0, -92]]);
  p.shape(C.sky, canopy, 0);
  p.detail((g) => {
    g.beginPath();
    canopy(g);
    g.clip();
    const rib = (h: G, x: number) => h.quadraticCurveTo(x * 1.06, -90, x, -50);
    for (let i = 0; i < 5; i++) {
      fill(g, i % 2 ? C.cream : '#7CCBEA', (h) => {
        h.moveTo(0, -98);
        rib(h, RIBS[i]!);
        h.lineTo(RIBS[i + 1]!, -50);
        h.quadraticCurveTo(RIBS[i + 1]! * 1.06, -90, 0, -98);
      });
    }
    // Painted flowers, the way paper parasols are decorated.
    for (const [x, y, r] of [[-20, -72, 3], [21, -73, 3], [0, -72, 3.4]] as const) {
      const petals = Array.from({ length: 5 }, (_, i) =>
        [x + Math.cos((i / 5) * TAU - 1.57) * r, y + Math.sin((i / 5) * TAU - 1.57) * r, r * 0.8] as const);
      dots(g, x ? C.pink : C.cream, petals);
      dots(g, C.mung, [[x, y, r * 0.6]]);
    }
    for (let i = 1; i < 5; i++) {
      line(g, C.ink, 2, (h) => {
        h.moveTo(0, -98);
        rib(h, RIBS[i]!);
      });
    }
  });
  p.shape('transparent', canopy);
  p.shape(C.red, oval(0, -101, 5));
}, { ink: INK_W, border: STICKER_W });

// Age at which each crate was last seen in the air, for the squash after landing.
const flying = new Map<number, number>();
// Where the ones on legs were last, when they last moved and which way.
const running = new Map<number, { x: number; at: number; dir: number }>();

export function drawCrate(g: G, c: Crate, t: number): void {
  if (c.age > 960 && Math.floor(c.age / (c.age > 1040 ? 4 : 8)) % 2) return;
  const box = BOXES[c.kind]!();
  const legs = c.kind === 2;
  g.save();
  g.translate(c.x, c.y - (legs ? LEG : 0));
  if (c.on < 0) {
    if (flying.size > 40) flying.clear();
    flying.set(c.id, c.age);
    const open = Math.min(1, c.age / 14);
    g.translate(0, -150);
    g.rotate(Math.sin(t * 2.3 + c.id) * 0.13);
    g.translate(0, 150);
    put(g, parasol(), 1, -78, Math.sin(t * 2.3 + c.id - 0.9) * 0.07, 0.4 + 0.6 * open, 1);
    if (legs) for (const x of [-18, 8]) put(g, leg(), x, -3, Math.sin(t * 5 + x) * 0.22);
    put(g, box, 0, 0, Math.sin(t * 2.3 + c.id - 0.6) * 0.06);
    if (c.kind === 1) glints(g, t, c.id);
    g.restore();
    return;
  }
  const since = c.age - (flying.get(c.id) ?? -999);
  if (since < 26) {
    // The parasol lets go and drifts off.
    const u = since / 26;
    put(g, parasol(), 1 + u * 46, -78 - u * 90, u * 0.9, 1 - u);
  }
  const squash = since < 40 ? Math.exp(-since / 7) * Math.cos(since * 0.55) * 0.26 : 0;
  const breath = Math.sin(t * 3.4 + c.id) * 0.012;
  if (legs) {
    runner(g, c, t, box, squash - breath);
    g.restore();
    return;
  }
  // Every few seconds it hops to say "open me".
  const beat = (t * 0.42 + c.id * 0.37) % 1;
  const hop = beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0;
  const wag = beat < 0.16 ? Math.sin((beat / 0.16) * TAU * 1.5) * 0.07 : 0;
  put(g, box, 0, -hop * 9, wag, 1 + squash - breath - hop * 0.03, 1 - squash + breath + hop * 0.05);
  if (c.kind === 1) glints(g, t, c.id);
  g.restore();
}

function glints(g: G, t: number, id: number): void {
  GLINTS.forEach(([x, y], i) => {
    const s = Math.sin(t * 3.6 + i * 2.1 + id);
    if (s > 0) put(g, glint(), x, y, 0, 0.35 + s * 0.65);
  });
}

/** The steps follow the distance covered, so the legs stand still whenever the crate does. */
function runner(g: G, c: Crate, t: number, box: Sprite, squash: number): void {
  let r = running.get(c.id);
  if (!r) {
    if (running.size > 40) running.clear();
    running.set(c.id, (r = { x: c.x, at: -9, dir: -1 }));
  }
  if (c.x !== r.x) {
    r.dir = c.x > r.x ? 1 : -1;
    r.at = t;
    r.x = c.x;
  }
  const runs = t - r.at < 0.08;
  const step = c.x * 0.115;
  const shiver = runs ? 0 : Math.sin(t * 44) * 0.9;
  g.scale(-r.dir, 1); // drawn facing left
  for (const s of [-1, 1]) {
    const w = runs ? Math.sin(step) * s : 0;
    const lift = runs ? Math.max(0, Math.cos(step) * s) * 6 : 0;
    put(g, leg(), -5 + s * 13, -3 - lift, w * 0.95);
  }
  put(g, box, shiver, runs ? -Math.abs(Math.sin(step)) * 5 : 0, runs ? -0.12 : 0, 1 + squash, 1 - squash);
  const v = (t * 1.7) % 1;
  put(g, sweat(), 27 + v * 12, -56 - Math.sin(v * Math.PI) * 14, 0.6, 1 - v * 0.6);
}

// ---------------------------------------------------------------- lollipop hammer

/** Grip at (0, 0), candy head up. The head has a thick rim so it reads as a mallet. */
const lolly = (p: Pen, thin = 3.2): void => {
  p.tube(C.cream, 10.5, [[0, 9], [0, -34]]);
  p.detail((g) => {
    g.beginPath();
    g.rect(-3.4, -30, 6.8, 37);
    g.clip();
    for (let y = -34; y < 14; y += 11) {
      line(g, C.red, 3.6, (h) => {
        h.moveTo(-6, y + 5);
        h.lineTo(6, y - 2);
      });
    }
  });
  p.shape('#D63E6B', (g) => {
    g.moveTo(-7, -80);
    g.lineTo(3, -80);
    g.arc(3, -54, 26, -Math.PI / 2, Math.PI / 2);
    g.lineTo(-7, -28);
    g.arc(-7, -54, 26, Math.PI / 2, -Math.PI / 2);
    g.closePath();
  });
  p.shape(C.pink, oval(3.5, -54, 25.5));
  p.detail((g) => {
    g.beginPath();
    g.arc(3.5, -54, 23.3, 0, TAU);
    g.clip();
    g.translate(3.5, -54);
    const colors = [C.cream, C.mung, C.cream, C.sky, C.cream, C.mung];
    colors.forEach((color, i) => {
      g.save();
      g.rotate((i / colors.length) * TAU);
      fill(g, color, (h) => {
        h.moveTo(0, 0);
        h.bezierCurveTo(10, -8, 22, -4, 20, 16);
        h.lineTo(8, 24);
        h.bezierCurveTo(16, 8, 10, 0, 0, 0);
      });
      g.restore();
    });
    dots(g, C.red, [[0, 0, 3.4]]);
    line(g, '#fff', 3.2, (h) => h.arc(0, 0, 18.5, -2.7, -1.9));
    dots(g, '#fff', [[-4, -18.6, 1.6]]);
  });
  bow(p, 0, -26, 0.92, C.pandan, C.leaf, thin);
};

const hammer = sprite(-46, -94, 42, 24, (p) => lolly(p), { ink: INK_W, border: STICKER_W });

export function drawHammer(g: G, t: number): void {
  put(g, hammer(), 0, 0, Math.sin(t * 5) * 0.025);
}

// ---------------------------------------------------------------- items, base at (0, 0)

const icon = (paint: Paint) => sprite(-40, -72, 40, 14, paint);

const lollyItem = icon((p) => p.at(-12, -5, 0.4, () => lolly(p, 2.4), 0.62));

const tea = icon((p) => p.at(0, 0, 0, () => {
  p.tube(C.red, 9, [[4, -36], [11, -57]]);
  p.detail((g) => {
    for (const u of [0.55, 0.85]) {
      line(g, C.cream, 2.6, (h) => {
        h.moveTo(4 + 7 * u - 2, -36 - 21 * u - 2);
        h.lineTo(4 + 7 * u + 2, -36 - 21 * u + 2);
      });
    }
  });
  p.shape('#D3F0F8', (g) => {
    g.moveTo(-17, -37);
    g.bezierCurveTo(-16, -52, 16, -52, 17, -37);
    g.closePath();
  });
  p.detail((g) => line(g, '#fff', 2.6, (h) => h.arc(-1, -36, 10.5, 3.6, 4.3)));
  const cup = (g: G) => {
    g.moveTo(-18, -36);
    g.lineTo(-14, -5);
    g.quadraticCurveTo(-13.3, 0, -8.5, 0);
    g.lineTo(8.5, 0);
    g.quadraticCurveTo(13.3, 0, 14, -5);
    g.lineTo(18, -36);
    g.closePath();
  };
  p.shape('#EDBE8F', cup, 0);
  p.detail((g) => {
    g.beginPath();
    cup(g);
    g.clip();
    fill(g, '#FFF1DA', (h) => {
      h.rect(-20, -38, 40, 9);
      h.ellipse(-9, -29, 6, 4, 0, 0, TAU);
      h.ellipse(8, -29, 7, 3, 0, 0, TAU);
    });
    dots(g, '#6B3B4E', [[-8, -4, 3.3], [-1, -3, 3.3], [6.5, -4, 3.3], [-4.5, -9, 3], [3, -9, 3]]);
    dots(g, '#B98295', [[-9, -5, 1], [-2, -4, 1], [5.5, -5, 1], [-5.5, -10, 0.9], [2, -10, 0.9]]);
  });
  p.shape('transparent', cup);
  p.shape(C.pink, (g) => g.roundRect(-21, -40, 42, 7.5, 3.7));
  p.detail((g) => {
    for (const s of [-1, 1]) line(g, C.ink, 2.5, (h) => h.arc(s * 6.5, -20, 2.9, Math.PI + 0.2, -0.2));
    blush(g, 0, -16.5, 10.5);
    fill(g, C.ink, (h) => {
      h.moveTo(-2.8, -18.4);
      h.lineTo(2.8, -18.4);
      h.quadraticCurveTo(2.4, -13.8, 0, -13.8);
      h.quadraticCurveTo(-2.4, -13.8, -2.8, -18.4);
    });
  });
}, 0.96));

const chilli = icon((p) => {
  p.tube(C.leaf, 8, [[-1, -42], [-1, -52], [8, -55]]);
  p.shape(C.red, (g) => {
    g.moveTo(-15, -34);
    g.bezierCurveTo(-21, -12, -7, 1, 16, 0);
    g.bezierCurveTo(21, -0.5, 21, -6, 16, -7);
    g.bezierCurveTo(11, -9, 16, -20, 14, -34);
    g.bezierCurveTo(12, -44, -13, -44, -15, -34);
    g.closePath();
  });
  p.detail((g) => {
    line(g, '#FF93A2', 3.2, (h) => {
      h.moveTo(-11.5, -17);
      h.quadraticCurveTo(-9, -9, -2.5, -6);
    });
    // A bandit mask, because "hiểm" means dangerous.
    fill(g, C.ink, (h) => {
      h.moveTo(-17, -30);
      h.quadraticCurveTo(-1, -26, 14.4, -30);
      h.lineTo(14, -19.5);
      h.quadraticCurveTo(7, -17, -0.5, -21);
      h.quadraticCurveTo(-9, -16, -16.4, -20);
      h.closePath();
    });
    for (const s of [-1, 1]) {
      fill(g, '#fff', (h) => {
        h.moveTo(-0.5 + s * 11, -27.6);
        h.lineTo(-0.5 + s * 3, -24.6);
        h.quadraticCurveTo(-0.5 + s * 5, -19.8, -0.5 + s * 8, -20.2);
        h.quadraticCurveTo(-0.5 + s * 11.5, -21, -0.5 + s * 11, -27.6);
      });
    }
    dots(g, C.ink, [[-6, -23, 1.8], [7.4, -23, 1.8]]);
    line(g, C.ink, 2.3, (h) => {
      h.moveTo(-4, -14);
      h.quadraticCurveTo(1, -10.5, 6, -15);
    });
    fill(g, '#fff', (h) => h.fill(new Path2D('M1.5-12.6L4.6-13.8L3.8-9.6Z')));
  });
  p.shape(C.pandan, (g) => {
    g.moveTo(-18, -33);
    g.quadraticCurveTo(-17, -45, 0, -45);
    g.quadraticCurveTo(16, -45, 17.5, -33);
    g.quadraticCurveTo(12, -37.5, 8.5, -31);
    g.quadraticCurveTo(3.5, -38, -0.5, -31);
    g.quadraticCurveTo(-5, -38, -9, -31);
    g.quadraticCurveTo(-13, -37.5, -18, -33);
    g.closePath();
  });
});

const bun = icon((p) => {
  p.shape(C.pandan, (g) => {
    g.moveTo(-32, -8);
    g.quadraticCurveTo(0, -14, 32, -8);
    g.quadraticCurveTo(18, 5, 0, 3);
    g.quadraticCurveTo(-18, 5, -32, -8);
    g.closePath();
  });
  const body = (g: G) => {
    g.moveTo(-25, -12);
    g.bezierCurveTo(-26, -30, -12, -37, -4, -39);
    g.bezierCurveTo(-5, -45, 6, -46, 5, -39);
    g.bezierCurveTo(12, -37, 26, -30, 25, -12);
    g.quadraticCurveTo(24, -3.5, 14, -3.5);
    g.lineTo(-14, -3.5);
    g.quadraticCurveTo(-24, -3.5, -25, -12);
    g.closePath();
  };
  p.shape('#FFF4DF', body, 0);
  p.detail((g) => {
    g.beginPath();
    body(g);
    g.clip();
    fill(g, '#F9DDB4', (h) => {
      h.moveTo(-28, -11);
      h.quadraticCurveTo(0, -1, 28, -11);
      h.lineTo(28, 0);
      h.lineTo(-28, 0);
    });
    for (const [x, y, bend] of [[-17, -27, -7], [-7.5, -25.5, -5], [8, -25.5, 5], [17, -27, 7]] as const) {
      line(g, '#D9A56E', 2.4, (h) => {
        h.moveTo(x * 0.1, -38);
        h.quadraticCurveTo(x * 0.5 + bend, -36, x, y);
      });
    }
    eyes(g, 0, -17, 9, 3.7);
    blush(g, 0, -11.6, 14.5, '#FFB0B8', 3.7);
    fill(g, C.ink, (h) => {
      h.moveTo(-4.4, -14.5);
      h.lineTo(4.4, -14.5);
      h.quadraticCurveTo(4, -7.5, 0, -7.5);
      h.quadraticCurveTo(-4, -7.5, -4.4, -14.5);
    });
    dots(g, C.pink, [[0, -9.3, 1.9]]);
  });
  p.shape('transparent', body);
});

/** mood: 0 grumpy, 1 cross, 2 about to blow. `hot` is the flashing frame. */
const durian = (mood: number, hot: boolean) => icon((p) => {
  const ball = (g: G) => {
    const n = 11;
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * TAU - Math.PI / 2 + TAU / (n * 2);
      const r = i % 2 ? 21 : 29;
      const x = Math.cos(a) * r * 1.03;
      const y = -24 + Math.sin(a) * r * 0.95;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
  };
  p.tube('#C98A58', 9, [[0, -44], [0, -56]], 3);
  p.tube('#C98A58', 9, [[-6, -57], [6, -58]], 3);
  p.detail((g) => line(g, '#C98A58', 5, (h) => { h.moveTo(0, -50); h.lineTo(0, -57); }));
  p.shape(hot ? C.orange : '#C6D854', ball, 3.6);
  p.detail((g) => {
    const thorn = hot ? '#F2506B' : '#8CA83B';
    for (const [x, y] of [[-12, -34], [-4.5, -38.5], [5, -38.5], [12.5, -34], [-17, -26], [17, -26], [-13, -8.5], [13, -8.5], [0, -4]] as const) {
      fill(g, thorn, (h) => {
        h.moveTo(x - 3.4, y + 2.6);
        h.lineTo(x, y - 3.6);
        h.lineTo(x + 3.4, y + 2.6);
      });
    }
    if (mood < 2) eyes(g, 0, -21, 7.5, 3.5);
    else {
      for (const s of [-1, 1]) {
        line(g, C.ink, 2.8, (h) => {
          h.moveTo(s * 11.5, -24.6);
          h.lineTo(s * 6, -21);
          h.lineTo(s * 11.5, -17.8);
        });
      }
    }
    line(g, C.ink, 3, (h) => {
      const tilt = mood === 0 ? 0.6 : 2.6;
      const y = mood === 2 ? -30 : -27.5;
      for (const side of [-1, 1]) {
        h.moveTo(side * 12.5, y - tilt);
        h.lineTo(side * 4, y + tilt);
      }
    });
    blush(g, 0, -15.5, 12.5, mood ? '#FF7A6B' : '#E8C24A', 2.6 + mood * 0.7);
    if (mood === 0) line(g, C.ink, 2.4, (h) => { h.moveTo(-3.4, -14); h.lineTo(3.4, -14); });
    if (mood === 1) line(g, C.ink, 2.5, (h) => h.arc(0, -11, 4, Math.PI + 0.35, -0.35));
    if (mood === 2) {
      fill(g, '#fff', (h) => h.roundRect(-6.5, -16, 13, 6.6, 2.6));
      line(g, C.ink, 2, (h) => {
        h.roundRect(-6.5, -16, 13, 6.6, 2.6);
        h.moveTo(-6, -12.7);
        h.lineTo(6, -12.7);
        h.moveTo(-2.2, -15.5);
        h.lineTo(-2.2, -10);
        h.moveTo(2.2, -15.5);
        h.lineTo(2.2, -10);
      });
    }
  });
});

const ITEMS = [lollyItem, tea, chilli, bun, durian(0, false)];
const DURIANS = [[ITEMS[DURIAN]!, durian(0, true)], [durian(1, false), durian(1, true)], [durian(2, false), durian(2, true)]];

// Scalloped halo behind good items.
const halo = sprite(-44, -44, 44, 44, (p) => p.detail((g) => {
  for (const [r, color] of [[38, '#FFF3B8'], [31, '#FFFBE6']] as const) {
    dots(g, color, [...Array.from({ length: 12 }, (_, i) =>
      [Math.cos((i / 12) * TAU) * r * 0.86, Math.sin((i / 12) * TAU) * r * 0.86, r * 0.23] as const), [0, 0, r * 0.88]]);
  }
}), { border: 0 });

const spark = sprite(-16, -16, 16, 16, (p) => {
  const star = (r: number) => (g: G) => {
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * TAU;
      g.lineTo(Math.cos(a) * r * (i % 2 ? 0.5 : 1), Math.sin(a) * r * (i % 2 ? 0.5 : 1));
    }
    g.closePath();
  };
  p.shape(C.orange, star(12), 3);
  p.shape('#FFF6C2', star(6.5), 0);
}, { border: 0 });

const steam = sprite(-14, -14, 14, 14, (p) => p.detail((g) => {
  dots(g, '#C9BFD6', [[-3, 2, 8.5], [5, 3, 7], [1, -4, 7.5]]);
  dots(g, '#fff', [[-3, 2, 6.7], [5, 3, 5.2], [1, -4, 5.7]]);
}), { border: 0 });

const DASH = [16, 13];

/** Items 0-4. The later ones live in items-new.ts. */
export function drawItem(g: G, it: Item, t: number): void {
  if (!ITEMS[it.kind]) return;
  if (it.kind === DURIAN) return drawDurian(g, it);
  if (it.age > 600 && Math.floor(it.age / (it.age > 670 ? 4 : 8)) % 2) return;
  const u = t * 3 + it.id;
  const air = it.on < 0;
  const y = it.y - (air ? 0 : 5 + Math.sin(u) * 4);
  const pop = Math.min(1, 0.35 + it.age / 14);
  g.save();
  g.globalAlpha *= 0.85;
  put(g, halo(), it.x, y - 24, t * 0.5, pop * (1 + Math.sin(u * 1.3) * 0.05));
  g.restore();
  if (it.kind === BUN) {
    for (let i = 0; i < 2; i++) {
      const v = (t * 0.7 + i * 0.5) % 1;
      put(g, steam(), it.x + (i ? 10 : -9) + Math.sin(v * 6 + i) * 3, y - 40 - v * 24, 0, Math.sin(v * Math.PI) * 0.75 + 0.01);
    }
  }
  const tilt = air ? it.vx * 0.05 + Math.sin(it.age * 0.35) * 0.25 : Math.sin(u * 0.8) * 0.07;
  put(g, ITEMS[it.kind]!(), it.x, y, tilt, pop);
}

function drawDurian(g: G, it: Item): void {
  const p = Math.min(1, it.age / DURIAN_FUSE);
  const mood = p < 0.35 ? 0 : p < 0.7 ? 1 : 2;
  const beat = it.age * (0.35 + p * 0.75);
  const hot = p > 0.25 && Math.sin(beat) > 0.35 - p * 0.3;
  const k = 1 + p * p * 0.5 + Math.sin(beat) * 0.05 * (0.4 + p);
  const shiver = mood === 2 ? (it.age % 2 ? 2.2 : -2.2) : 0;
  // Dashed ring closing in on the real blast radius: get out of it.
  g.save();
  g.globalAlpha *= 0.25 + p * 0.55;
  g.strokeStyle = hot ? C.red : C.orange;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.setLineDash(DASH);
  g.lineDashOffset = -it.age;
  g.beginPath();
  g.arc(it.x, it.y - 24, DURIAN_RADIUS * (0.55 + 0.45 * Math.min(1, p * 2.2)), 0, TAU);
  g.stroke();
  g.restore();
  const x = it.x + shiver;
  put(g, DURIANS[mood]![hot ? 1 : 0]!(), x, it.y, it.on < 0 ? it.vx * 0.04 : Math.sin(it.age * 0.9) * 0.05 * p, k * (1 + p * 0.06), k);
  // The stem burns like a fuse.
  put(g, spark(), x + 5 * k, it.y - (60 - p * 7) * k, it.age * 0.7, 0.7 + (it.age % 3) * 0.16 + p * 0.3);
}

/** Item centred at (0, 0), for the HUD. */
export function itemIcon(g: G, kind: number, size: number): void {
  const k = size / 66;
  put(g, ITEMS[kind]!(), 0, (kind === HAMMER ? 25 : 26) * k, 0, k);
}

// ---------------------------------------------------------------- projectiles, centred at (0, 0)

const shot = (paint: Paint, ink = 3.6) => sprite(-40, -40, 40, 40, paint, { ink, border: 11 });

const luffa = shot((p) => {
  const body = oval(0, 1, 25, 15.5);
  p.tube(C.leaf, 8, [[-23, 0], [-30, -1], [-32, -8]]);
  p.shape('#86C957', body, 0);
  p.detail((g) => {
    g.beginPath();
    body(g);
    g.clip();
    for (const y of [-13, -6.5, 12]) {
      line(g, '#4C9A4B', 3, (h) => {
        h.moveTo(-24, 1);
        h.quadraticCurveTo(0, y * 1.75, 24, 1);
      });
    }
    line(g, '#BEEA8F', 2.6, (h) => {
      h.moveTo(-14, -7);
      h.quadraticCurveTo(-7, -10, 0, -10.4);
    });
    dots(g, '#86C957', [[0, 3, 9]]);
    eyes(g, 0, 1, 5.6, 2.8);
    smile(g, 0, 4, 3);
    blush(g, 0, 5.6, 9.4, '#FFC36B', 2.4);
  });
  p.shape('transparent', body);
  // The gourd's own yellow flower on its tip.
  const petals = Array.from({ length: 5 }, (_, i) => [26 + Math.cos((i / 5) * TAU) * 6.6, Math.sin((i / 5) * TAU) * 6.6] as const);
  p.shape(C.mung, (g) => {
    for (const [x, y] of petals) {
      g.moveTo(x + 5.4, y);
      g.arc(x, y, 5.4, 0, TAU);
    }
  });
  p.detail((g) => {
    dots(g, C.mung, petals.map(([x, y]) => [x, y, 4] as const));
    dots(g, C.orange, [[26, 0, 4]]);
  });
});

const egg = shot((p) => {
  const shell = (g: G) => {
    g.moveTo(0, -21);
    g.bezierCurveTo(10, -21, 17, -6, 17, 3);
    g.bezierCurveTo(17, 14, 10, 20, 0, 20);
    g.bezierCurveTo(-10, 20, -17, 14, -17, 3);
    g.bezierCurveTo(-17, -6, -10, -21, 0, -21);
    g.closePath();
  };
  p.shape('#CFEDE8', shell, 0);
  p.detail((g) => {
    g.beginPath();
    shell(g);
    g.clip();
    fill(g, '#A9D9D4', (h) => {
      h.moveTo(17, -6);
      h.quadraticCurveTo(13, 12, -8, 18);
      h.lineTo(4, 24);
      h.lineTo(22, 12);
    });
    // Peeled top: egg white, then the rich orange yolk.
    fill(g, C.cream, (h) => h.fill(new Path2D('M-20-24L20-24L20-8L13-4L8-9L3-4L-3-9L-8-4L-13-8L-20-5Z')));
    line(g, C.ink, 2.6, (h) => h.stroke(new Path2D('M20-8L13-4L8-9L3-4L-3-9L-8-4L-13-8L-20-5')));
    fill(g, C.orange, oval(0, -17, 7.5, 5.5));
    fill(g, '#FFC36B', oval(-2, -18.5, 2.6, 1.7));
    dots(g, '#7DBDB8', [[-11, 13, 1.4], [11, 2, 1.3], [8, 15, 1.2], [-13, 4, 1.1]]);
    for (const s of [-1, 1]) {
      line(g, C.ink, 2.5, (h) => {
        h.moveTo(s * 8.4, 0.4);
        h.lineTo(s * 3.8, 3.2);
        h.lineTo(s * 8.4, 6);
      });
    }
    blush(g, 0, 9, 9.5);
    dots(g, C.ink, [[0, 10, 2.4]]);
  });
  p.shape('transparent', shell);
});

const slipper = shot((p) => {
  const sole = (dy: number) => (g: G) => {
    g.moveTo(-27, dy);
    g.bezierCurveTo(-28, -12 + dy, -12, -12 + dy, -3, -10 + dy);
    g.bezierCurveTo(6, -8 + dy, 9, -14 + dy, 17, -13 + dy);
    g.bezierCurveTo(33, -11 + dy, 33, 9 + dy, 18, 12 + dy);
    g.bezierCurveTo(9, 14 + dy, 6, 8 + dy, -3, 9 + dy);
    g.bezierCurveTo(-12, 11 + dy, -28, 11 + dy, -27, dy);
    g.closePath();
  };
  const holes = (g: G, color: string, x0: number, x1: number, r: number) => {
    const list: [number, number, number][] = [];
    for (let i = 0, x = x0; x <= x1; x += r * 3, i++) for (let y = -4; y <= 4; y++) list.push([x, (y + (i % 2) / 2) * r * 3.3, r]);
    dots(g, color, list);
  };
  p.shape('#E0A94E', sole(5));
  p.shape('#FFF0C4', sole(0), 0);
  p.detail((g) => {
    g.beginPath();
    sole(0)(g);
    g.clip();
    holes(g, '#E3B65C', -22, 30, 1.7);
  });
  p.shape('transparent', sole(0), 2.6);
  // The foot hole first, then the strap arching over it.
  p.shape(C.ink, (g) => {
    g.moveTo(-6, 9);
    g.bezierCurveTo(-12, -6, -6, -20, 5, -20);
    g.lineTo(5, 12);
    g.closePath();
  });
  const strap = (g: G) => {
    g.moveTo(-1, 13);
    g.bezierCurveTo(-6, -4, -2, -21, 6, -21);
    g.bezierCurveTo(15, -20, 18, -4, 15, 14);
    g.quadraticCurveTo(7, 18, -1, 13);
    g.closePath();
  };
  p.shape('#FFB547', strap, 0);
  p.detail((g) => {
    g.beginPath();
    strap(g);
    g.clip();
    holes(g, '#C2762B', -1, 18, 1.9);
  });
  p.shape('transparent', strap);
});

const starPath = (r: number, inner: number) => (g: G): void => {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    g.lineTo(Math.cos(a) * (i % 2 ? inner : r), Math.sin(a) * (i % 2 ? inner : r));
  }
  g.closePath();
};

const lantern = shot((p) => {
  // Paper tassels hanging from the two lower points.
  for (const side of [-1, 1]) {
    p.at(side * 13, 19, side * -0.2, () => {
      p.shape(C.pandan, (g) => {
        g.moveTo(-3, 0);
        g.lineTo(3, 0);
        g.lineTo(6, 14);
        g.lineTo(2, 11.5);
        g.lineTo(0, 15);
        g.lineTo(-2, 11.5);
        g.lineTo(-6, 14);
        g.closePath();
      }, 2.6);
    });
  }
  p.tube(C.mung, 5.4, Array.from({ length: 33 }, (_, i): Pt => [Math.cos((i / 32) * TAU) * 23, Math.sin((i / 32) * TAU) * 23]), 2.6);
  p.detail((g) => {
    for (let i = 0; i < 20; i++) dots(g, i % 2 ? C.pink : C.leaf, [[Math.cos((i / 20) * TAU) * 23, Math.sin((i / 20) * TAU) * 23, 1.5]]);
  });
  p.shape(C.red, starPath(25, 11.5));
  p.detail((g) => {
    // Cellophane facets.
    g.beginPath();
    starPath(23, 10.6)(g);
    g.clip();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      fill(g, '#FF8593', (h) => {
        h.moveTo(0, 0);
        h.lineTo(Math.cos(a) * 25, Math.sin(a) * 25);
        h.lineTo(Math.cos(a - TAU / 10) * 11.5, Math.sin(a - TAU / 10) * 11.5);
      });
    }
    dots(g, C.mung, [[0, 0.6, 10]]);
    dots(g, '#FFF6C2', [[0, 0.6, 7.6]]);
    eyes(g, 0, -0.4, 3.7, 1.9);
    smile(g, 0, 2.2, 2, 1.7);
  });
});

const glow = sprite(-42, -42, 42, 42, (p) => p.detail((g) => {
  g.globalAlpha = 0.75;
  dots(g, '#FFF0AE', [[0, 0, 40]]);
  g.globalAlpha = 1;
  dots(g, '#FFF9DA', [[0, 0, 33]]);
}), { border: 0 });

const paddle = shot((p) => {
  p.tube('#D9925A', 11, [[-6, 0], [-29, 0]]);
  p.detail((g) => dots(g, C.ink, [[-28, 0, 1.6]]));
  p.shape('#EBAE74', (g) => {
    g.moveTo(-10, -4);
    g.bezierCurveTo(-4, -7, -4, -15, 9, -15);
    g.bezierCurveTo(31, -15, 31, 15, 9, 15);
    g.bezierCurveTo(-4, 15, -4, 7, -10, 4);
    g.closePath();
  });
  const rice = (g: G) => {
    g.moveTo(1, 5);
    g.bezierCurveTo(-5, 0, 0, -9, 7, -8);
    g.bezierCurveTo(10, -14, 20, -11, 20, -5);
    g.bezierCurveTo(27, 0, 22, 9, 16, 8);
    g.bezierCurveTo(12, 13, 4, 11, 1, 5);
    g.closePath();
  };
  p.shape('#fff', rice, 2.6);
  p.detail((g) => {
    for (const [x, y, a] of [[4, -3, 0.6], [18, -5, -0.5], [20, 3, 0.8], [6, 7, -0.4], [13, -8, 0.2]] as const) {
      line(g, '#D8CBE3', 2, (h) => {
        h.moveTo(x - Math.cos(a) * 1.5, y - Math.sin(a) * 1.5);
        h.lineTo(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5);
      });
    }
    eyes(g, 11.5, -0.6, 4, 2);
    smile(g, 11.5, 2.2, 2.2, 1.8);
    blush(g, 11.5, 3.4, 7, '#FFB0C0', 2);
  });
});

const wisp = shot((p) => {
  const flame = (g: G) => {
    g.moveTo(0, 18);
    g.bezierCurveTo(-8, 21, -13, 17, -13, 13);
    g.bezierCurveTo(-20, 11, -21, 2, -15, -2);
    g.bezierCurveTo(-19, -8, -15, -13, -13, -18);
    g.bezierCurveTo(-9, -15, -7, -13, -5, -13);
    g.bezierCurveTo(-3, -21, 3, -29, 13, -32);
    g.bezierCurveTo(8, -23, 13, -18, 15, -9);
    g.bezierCurveTo(16, -6, 16, -4, 15, -2);
    g.bezierCurveTo(21, 2, 20, 11, 13, 13);
    g.bezierCurveTo(13, 17, 8, 21, 0, 18);
    g.closePath();
  };
  p.shape('#FFA9CB', flame, 0);
  p.detail((g) => {
    g.beginPath();
    flame(g);
    g.clip();
    dots(g, '#B9E6F7', [[4, -29, 12], [-14, -17, 5]]);
    dots(g, '#D9BDF6', [[-10, 14, 8], [2, 18, 8], [12, 13, 7]]);
    line(g, '#fff', 2.6, (h) => {
      h.moveTo(-2, -13);
      h.quadraticCurveTo(2, -20, 6, -22);
      h.moveTo(-15, 3);
      h.quadraticCurveTo(-15, -1, -12, -3);
    });
    fill(g, C.ink, (h) => {
      h.ellipse(-6, 0, 2.9, 4, 0, 0, TAU);
      h.ellipse(6, 0, 2.9, 4, 0, 0, TAU);
    });
    dots(g, '#fff', [[-5, -1.6, 1.2], [7, -1.6, 1.2]]);
    blush(g, 0, 5.4, 10.5, '#FF6F9F', 2.7);
    fill(g, C.ink, oval(0, 6.4, 2.6, 3.2));
    dots(g, C.red, [[0, 7.8, 1.5]]);
  });
  p.shape('transparent', flame);
});

const tinyChilli = shot((p) => {
  p.tube(C.leaf, 5.5, [[-14, 0], [-20, -1], [-22, -6]], 2.8);
  p.shape(C.red, (g) => {
    g.moveTo(-13, -8);
    g.bezierCurveTo(0, -12, 10, -7, 20, 3);
    g.bezierCurveTo(22, 6, 20, 8, 17, 7);
    g.bezierCurveTo(8, 6, -4, 13, -13, 8);
    g.bezierCurveTo(-17, 4, -17, -4, -13, -8);
    g.closePath();
  });
  p.shape(C.pandan, (g) => {
    g.moveTo(-10, -9.5);
    g.quadraticCurveTo(-13, -5, -8, -3);
    g.quadraticCurveTo(-13, 0, -8, 3.4);
    g.quadraticCurveTo(-13, 5, -10, 9.5);
    g.bezierCurveTo(-21, 9, -21, -9, -10, -9.5);
    g.closePath();
  }, 3);
  p.detail((g) => {
    line(g, '#FF9DAA', 2.4, (h) => {
      h.moveTo(-1, -6.6);
      h.quadraticCurveTo(5, -6, 9, -2.8);
    });
    dots(g, C.ink, [[-2, 0, 1.9], [5.4, 1, 1.9]]);
    line(g, C.ink, 1.8, (h) => h.arc(1.4, 3, 1.9, 0.3, Math.PI - 0.1));
  });
}, 3.2);

/** Projectiles of the ordinary specials. Skills and ultimates live in skill-shots.ts. */
const SHOT_ART: Partial<Record<ShotKind, () => Sprite>> = { luffa, egg, slipper, star: lantern, paddle, wisp, chili: tinyChilli };

export function drawShot(g: G, o: Shot, t: number): void {
  const s = SHOT_ART[o.kind]?.();
  if (!s) return;
  const dir = o.vx < 0 ? -1 : 1;
  switch (o.kind) {
    case 'luffa': return put(g, s, o.x, o.y, o.age * 0.3 * o.dir, 0.86);
    case 'egg': return put(g, s, o.x, o.y, o.age * 0.17 * o.dir, 0.98);
    case 'slipper': return put(g, s, o.x, o.y, o.age * 0.62 * o.dir, 0.92);
    case 'star':
      put(g, glow(), o.x, o.y, 0, 1 + Math.sin(t * 9 + o.id) * 0.08);
      return put(g, s, o.x, o.y, Math.sin(o.age * 0.13) * 0.35, 0.96);
    case 'paddle':
      for (let i = 3; i > 0; i--) {
        const v = ((o.age * 0.09 + i * 0.33) % 1);
        put(g, steam(), o.x - dir * (26 + v * 46), o.y + Math.sin(i * 2.4 + o.age * 0.2) * 5 - v * 8, 0, 1.05 - v * 0.85);
      }
      return put(g, s, o.x, o.y, Math.sin(o.age * 0.5) * 0.06, dir, 1);
    case 'wisp': {
      // The tail leans away from the movement and flips over like a flicker.
      const flick = o.age % 14 < 7 ? 1 : -1;
      const wob = Math.sin(o.age * 0.45);
      return put(g, s, o.x, o.y, Math.max(-0.5, Math.min(0.5, o.vx * 0.07)), flick * (0.93 - wob * 0.04), 0.93 + wob * 0.07);
    }
    case 'chili': return put(g, s, o.x, o.y, Math.atan2(o.vy, o.vx), 0.92, dir * 0.92);
  }
}
