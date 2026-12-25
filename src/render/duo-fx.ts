// Double ultimates: the call for a partner, the prompt while the world stands still, the banner
// for two, and the giant xí ngầu they throw (State.duo, State.pips, Fighter.callT, event `burst`).
//
// Nearly everything is read off the state, so a match that is rolled back or replayed shows the same.

import { CALL_TICKS, DUO_COST, DUO_FREEZE, ENERGY_FULL, ULT_FREEZE } from '../game/data.ts';
import { canJoin, isUp, mateNear, scaleOf } from '../game/sim.ts';
import { FIGHT, type CharId, type Fighter, type State } from '../game/types.ts';
import { usingTouch } from '../touch.ts';
import { cast, isOurs } from './cast.ts';
import { C, type FxLayer } from './contracts.ts';
import { drawPortrait } from './fighter.ts';
import { FONT, calm, popIn, print } from './item-fx.ts';
import { bake, fine, line, put, sprite, type Sprite } from './props.ts';
import { MUGS, PIP_RED, REST_PITCH, REST_YAW, drawDie, looseDots, shell } from './shots/dice.ts';
import { THEMES, lettering, rays, strip, type Theme } from './skill-fx.ts';
import { NOISE, bit, clamp01, dust, outBack, outCubic, path, stamp } from './skill-shots.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const VEIL = '#3A1F47';

// ---------------------------------------------------------------- lettering

const TITLE = print('ĐÒN ĐÔI!', () => lettering(['ĐÒN', 'ĐÔI!'], [C.cream, C.mung], 460, 250, fine(1.3), 0.075, 0));
const TITLE_LOW = print('ĐÒN ĐÔI!', () => lettering(['ĐÒN ĐÔI!'], [C.mung], 700, 190, fine(1.2), 0.075, 0));
const TWINS = print('TRÚNG ĐÔI!', () => lettering(['TRÚNG ĐÔI!'], ['#FFD23F'], 460, 90, fine(1.6), 0.07));
const JOIN = print('VÀO ĐÔI!', () => lettering(['VÀO ĐÔI!'], [C.mung], 400, 84, fine(1.8), 0.07));

// Fronts of the key: the letters are drawn, not typed, so that an I does not look like a stick.
const keyArt = (d: string) => bit(50, (p) => p.detail((g) => {
  g.lineCap = g.lineJoin = 'round';
  line(g, PIP_RED, 12, path(d));
}), 3, 0, 2);
const KEY_I = keyArt('M-15 -26L15 -26M0 -26L0 26M-15 26L15 26');
const KEY_T = keyArt('M-24 -14L-24 -26L24 -26L24 -14M0 -26L0 26M-10 26L10 26');
// The button on the glass says the same while a double is possible, see touch.ts.
const KEY_TOUCH = print('Đôi!', () => bake(-50, -50, 50, 50, (p) => p.detail((g) => {
  g.font = `40px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = PIP_RED;
  g.fillText('Đôi!', 0, 15, 84);
}), { border: 0 }));
/** The key for ultimates, as in input.ts: two people at one keyboard have one each. */
const keyOf = (i: number): Sprite => (usingTouch() ? KEY_TOUCH : i === cast.me && cast.pal >= 0 ? KEY_T : KEY_I)();

// ---------------------------------------------------------------- the banner for two

const PORTRAIT_W = 640;
const PORTRAIT_H = 588;
const LAND = 45; // the dice lie still
const TWIN_AT = 50;
const GONE = 11; // ticks the whole show takes to get out of the way

const portraits = [0, 1].map(() => ({ c: document.createElement('canvas'), char: '' as CharId | '' }));

/** Paints the two of this ultimate, once. */
function sitters(s: State): void {
  for (let k = 0; k < 2; k++) {
    const who = k ? s.duo : s.ultBy;
    const char = s.fighters[who]!.char;
    const p = portraits[k]!;
    if (p.char === char) continue;
    if (!p.char) {
      p.c.width = PORTRAIT_W;
      p.c.height = PORTRAIT_H;
    }
    p.char = char;
    drawPortrait(p.c, char, 'atk', 0.5);
  }
}

/** The torn line between the two halves, from top to bottom. */
function seam(g: G, x: number, lean: number, tooth: number, tall: number): void {
  for (let i = 0; i <= 8; i++) {
    const y = (i / 4 - 1) * tall;
    g.lineTo(x + lean * y + (i % 2 ? tooth : -tooth), y);
  }
}

/** One half, drawn as if its fighter stood on the left and charged to the right. */
function half(
  g: G, th: Theme, face: HTMLCanvasElement, band: number, long: number, edgeAt: number, lean: number, tooth: number,
  px: number, tall: number, age: number,
): void {
  const u = band / 100;
  const top = -band / 2;
  const still = calm.matches;
  g.save();
  g.beginPath();
  g.moveTo(-long * 2, -band * 1.5);
  seam(g, edgeAt, lean, tooth, band * 1.5);
  g.lineTo(-long * 2, band * 1.5);
  g.closePath();
  g.clip();
  for (const s of [-1, 1]) {
    strip(g, th.edge, long, s * (band / 2 + u * 5), u * 8, s, still ? 0 : age * u * 3 * s);
    g.strokeStyle = C.cream;
    g.lineWidth = u * 5;
    g.stroke();
    g.strokeStyle = C.ink;
    g.lineWidth = u * 2.2;
    g.stroke();
    g.fillStyle = th.accent;
    g.fill();
  }
  g.fillStyle = th.band;
  g.fillRect(-long, top, long * 2, band);
  g.save();
  g.beginPath();
  g.rect(-long, top, long * 2, band);
  g.clip();
  rays(g, px, 0, 14, u * 10, long * 2.4, 0.115, still ? 0 : age * 0.012);
  g.fillStyle = th.lite;
  g.fill();
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const v = NOISE[i + 20]! + (still ? 0 : age * (0.045 + 0.03 * NOISE[i + 70]!));
    const run = long * (0.2 + 0.3 * NOISE[i + 33]!);
    const x = (v - Math.floor(v)) * (long * 2 + run) - long;
    const y = top + (band * (i + 0.5)) / 8;
    const t = u * (0.5 + NOISE[i + 90]!);
    g.moveTo(x, y - t);
    g.lineTo(x, y + t);
    g.lineTo(x - run, y);
    g.closePath();
  }
  g.fillStyle = C.cream;
  g.fill();
  g.restore();
  g.fillStyle = C.ink;
  g.fillRect(-long, top - u * 1.3, long * 2, u * 2.6);
  // Bursts out over the upper edge, cut off by the lower one.
  const cut = PORTRAIT_H * 0.93;
  const k = (tall / cut) * (still ? 1 : 0.84 + 0.16 * outBack(clamp01(age / 9)));
  g.drawImage(face, 0, 0, PORTRAIT_W, cut, px - (PORTRAIT_W / 2) * k, band / 2 - cut * k, PORTRAIT_W * k, cut * k);
  g.fillStyle = C.ink;
  g.fillRect(-long, band / 2 - u * 1.3, long * 2, u * 2.6);
  g.restore();
  g.beginPath();
  seam(g, edgeAt, lean, tooth, band * 0.62);
  g.lineJoin = 'miter';
  g.lineCap = 'round';
  g.strokeStyle = C.cream;
  g.lineWidth = u * 10;
  g.stroke();
  g.strokeStyle = C.ink;
  g.lineWidth = u * 3.4;
  g.stroke();
  g.lineJoin = 'round';
}

/** An eight-pointed star: two squares, one turned. Backwards it cuts a hole. */
function squares(g: G, x: number, y: number, r: number, turn: number, back = false): void {
  for (let j = 0; j < 16; j++) {
    const a = ((back ? 15 - j : j) / 16) * TAU + turn;
    const d = j % 2 === (back ? 1 : 0) ? r : r * 0.765;
    if (j) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

/** `lead`: how long the first one's own banner had been up when the second joined. */
function banner(g: G, w: number, h: number, s: State, age: number, lead: number): void {
  const leave = clamp01((age - (DUO_FREEZE - GONE)) / (GONE - 1));
  if (leave >= 1) return;
  const still = calm.matches;
  const side = s.fighters[s.ultBy]!.face === -1 ? -1 : 1; // the first one stands where their own banner had them
  const wide = w > h * 1.15;
  const band = wide ? Math.min(h * 0.5, w * 0.36) : Math.min(h * 0.44, w * 0.62);
  const long = w * 0.62 + band;
  const gone = leave * leave;
  const enter = outCubic(clamp01((age + 1 + lead) / 7));
  const crash = outCubic(clamp01((age + 1) / 8));

  g.globalAlpha = 0.7 * Math.min(1, (age + 2 + lead) / 5) * (1 - leave);
  g.fillStyle = VEIL;
  g.fillRect(0, 0, w, h);
  const fade = still ? Math.min(1, (age + 1) / 6, (1 - leave) * 1.5) : 1;
  g.globalAlpha = fade;
  g.save();
  const hand = usingTouch(); // the cards and the pause button are bigger there, compared to the picture
  g.translate(w / 2, h * (wide ? (hand ? 0.51 : 0.485) : 0.54));
  g.lineJoin = g.lineCap = 'round';

  g.save();
  g.rotate(-0.05 * side);
  const px = -w * (wide ? 0.345 : 0.27) + (still ? 0 : (age - 40) * band * 0.0011);
  const tall = band * (wide ? 1.36 : 1.16);
  for (let k = 0; k < 2; k++) {
    const p = portraits[k]!;
    if (!p.char) continue;
    g.save();
    g.scale(k ? -side : side, 1);
    if (!still) g.translate(-long * 2 * (1 - (k ? crash : enter)) - long * 1.3 * gone, 0);
    // The second one pushes the first aside.
    half(g, THEMES[p.char], p.c, band, long, k || still ? 0 : long * 2 * (1 - crash), k ? 0.2 : -0.2, band * (k ? -0.045 : 0.045), px, tall, k ? age : age + lead);
    g.restore();
  }
  g.restore();

  // Where they meet.
  const bang = (age - 4) / 9;
  if (bang > 0 && bang < 1 && !still) {
    const r = band * (0.2 + 0.42 * outCubic(bang));
    g.beginPath();
    squares(g, 0, 0, r, 0.2);
    squares(g, 0, 0, r * bang ** 0.7, 0.2, true);
    stamp(g, C.cream, band * 0.012, band * 0.012);
  }

  const size = band * (wide ? 0.245 : 0.225);
  const floor = band * (wide ? 0.45 : 0.55);
  const twins = Math.floor(s.pips / 6) === s.pips % 6 && age >= TWIN_AT;
  if (twins) {
    const open = outBack(clamp01((age - TWIN_AT + 1) / 9)) * (1 - clamp01(leave * 2.5));
    if (open > 0.02) {
      rays(g, 0, floor, 18, size * 1.2, size * (1.2 + 1.9 * open), 0.1 * open, still ? 0 : age * 0.012);
      stamp(g, C.mung, band * 0.012, band * 0.01);
    }
  }

  const name = (wide ? TITLE : TITLE_LOW)();
  const slam = still ? 1 : 1 + 0.9 * (1 - clamp01((age - 4) / 7)) ** 2;
  if (age >= 4 && leave < 0.9) {
    const fit = wide ? Math.min((w * 0.37) / name.w, (band * (hand ? 0.94 : 1.1)) / name.h) : (w * 0.88) / name.w;
    put(g, name, 0, (wide ? -band * 0.34 : -band * 0.6) - gone * h * 0.75, 0, fit * slam);
  }

  // The dice come rolling in, each from its owner's side, and lie still with what the rules have thrown.
  const v = clamp01((age - 7) / (LAND - 7));
  const rest = (1 - v) ** 1.4;
  const since = age - LAND;
  for (let k = 0; k < 2; k++) {
    const from = (k ? 1 : -1) * side;
    const n = k ? s.pips % 6 : Math.floor(s.pips / 6);
    const x = from * (size * 1.3 * (1 - gone) + (still ? 0 : (1 - v) ** 1.6 * w * 0.62));
    const hop = still ? 0 : Math.abs(Math.cos(v * Math.PI * 2.5)) * (1 - v) * band * 1.05 + (twins ? Math.abs(Math.sin((age - TWIN_AT) * 0.3)) * size * 0.24 : 0);
    const flat = since >= 0 && !still ? 0.2 * Math.exp(-since / 4) * Math.cos(since * 0.8) : 0;
    if (since >= 0 && since < 14 && !still) {
      for (const d of [-1, 1]) put(g, dust[0]!(), x + d * size * (1 + since * 0.05), floor + size * 0.9, 0, (size / 38) * (1 - since / 14) + 0.01);
    }
    g.save();
    g.translate(x, floor + size - hop - gone * h * 0.8);
    g.scale((1 + flat) * (1 - gone * 0.9), (1 - flat) * (1 - gone * 0.9));
    drawDie(g, 0, -size, size, n, REST_YAW * -from + (still ? 0 : rest * 12 * from), REST_PITCH - (still ? 0 : rest * 9), still ? 0 : rest * 2.6 * from,
      since >= 2 ? MUGS[n]!() : null, size * 0.085, size * 0.12);
    g.restore();
  }
  if (twins && leave < 0.8) {
    const cry = TWINS();
    const fit = Math.min((w * 0.7) / cry.w, (band * 0.3) / cry.h);
    put(g, cry, 0, floor + size * (wide ? 1.68 : 1.58), still ? 0 : Math.sin(age * 0.35) * 0.03, fit * (still ? 1 : popIn(age - TWIN_AT)) * (1 - leave));
  }
  g.restore();
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- the prompt

/** "Your turn, quick": a key shaped like a die that presses itself, below the banner of the other one. */
function prompt(g: G, w: number, h: number, s: State, i: number): void {
  const a = ULT_FREEZE - s.ultT;
  const still = calm.matches;
  const word = JOIN();
  const total = 104 + word.w;
  const thumbs = usingTouch() && w > h * 1.3; // on a phone held sideways the buttons take the corners
  const k = Math.min((w * (thumbs ? 0.53 : 0.95)) / total, h / (usingTouch() ? 470 : 580)) * popIn(a + 1.5);
  const down = !still && a % 14 >= 8 ? 1 : 0;
  g.save();
  g.translate(w * (thumbs ? 0.455 : 0.5), h * 0.835);
  g.scale(k, k);
  g.lineJoin = g.lineCap = 'round';
  const x = -total / 2 + 52;
  // Its socket, in the colour of whoever is asked.
  g.beginPath();
  g.roundRect(x - 45, 10, 90, 38, 15);
  stamp(g, cast.tints[i] ?? C.pink, 4, 5);
  if (down) {
    g.beginPath();
    for (const d of [-1, 0, 1]) {
      g.moveTo(x + d * 40, -48 + Math.abs(d) * 12);
      g.lineTo(x + d * 54, -64 + Math.abs(d) * 16);
    }
    g.strokeStyle = C.ink;
    g.lineWidth = 11;
    g.stroke();
    g.strokeStyle = C.mung;
    g.lineWidth = 5;
    g.stroke();
  }
  drawDie(g, x, down ? 4 : -9, 36, 3, REST_YAW * 0.8, REST_PITCH, 0, keyOf(i), 4, 5, false, true);
  put(g, word, x + 52 + word.w / 2, -4, 0, down ? 1.07 : 1);
  // How long the offer stands.
  const left = clamp01(s.ultT / ULT_FREEZE);
  const wide = word.w - 60;
  for (const [color, fat, part] of [[C.cream, 17, 1], [C.ink, 11, 1], [C.mung, 5, left]] as const) {
    g.beginPath();
    g.moveTo(x + 82, 48);
    g.lineTo(x + 82 + wide * part, 48);
    g.strokeStyle = color;
    g.lineWidth = fat;
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- over the heads

const bubble = sprite(-62, -88, 62, 10, (p) => {
  p.shape('#FFFFFF', path('M-30 -76L30 -76C44 -76 52 -68 52 -54L52 -44C52 -30 44 -22 30 -22L10 -22C7 -12 3 -5 -3 0C-3 -8 -5 -15 -9 -22L-30 -22C-44 -22 -52 -30 -52 -44L-52 -54C-52 -68 -44 -76 -30 -76Z'));
  p.detail((g) => {
    g.lineCap = 'round';
    line(g, PIP_RED, 6.4, path('M27 -57C27 -66 41 -66 41 -57C41 -50 34 -50 34 -43'));
    line(g, PIP_RED, 7.4, path('M34 -34L34 -33.900'));
  });
}, { ink: 4, border: 9 });

/** "Together?": two little dice clicking their heads. */
function call(g: G, f: Fighter, i: number): void {
  const a = CALL_TICKS - f.callT;
  const still = calm.matches;
  const ours = cast.teams[i] === cast.teams[Math.max(0, cast.me)];
  const k = (ours ? 1 : 0.8) * popIn(a) * Math.min(1, 0.1 + f.callT / 7);
  const beat = (a % 26) / 26;
  const apart = still ? 2 : Math.sin(beat * Math.PI) * 6;
  g.save();
  g.translate(f.x, f.y - 88 * scaleOf(f) - 60);
  g.scale(k, k);
  g.rotate(still ? 0 : Math.sin(a * 0.12) * 0.03);
  put(g, bubble(), 0, 0);
  drawDie(g, -28.5 - apart * 0.5, -48.5, 11.5, 4, -REST_YAW, REST_PITCH, still ? 0.1 : 0.16 - apart * 0.05, null, 2.6, 0);
  drawDie(g, -2 + apart * 0.5, -48.5, 11.5, 0, REST_YAW, REST_PITCH, still ? -0.1 : -0.16 + apart * 0.05, null, 2.6, 0);
  if (beat < 0.3 && !still) {
    const r = 5 + beat * 18;
    g.lineCap = 'round';
    g.beginPath();
    for (const d of [-0.6, 0, 0.6]) {
      g.moveTo(-15 + Math.sin(d) * r, -60 - Math.cos(d) * r * 0.5);
      g.lineTo(-15 + Math.sin(d) * (r + 5), -60 - Math.cos(d) * (r + 5) * 0.8);
    }
    g.strokeStyle = C.orange;
    g.lineWidth = 3;
    g.stroke();
  }
  g.restore();
}

/** These two could: a thread of beads from head to head, with a tiny die on it. */
function thread(g: G, a: Fighter, b: Fighter, k: number, t: number): void {
  const [ka, kb] = [scaleOf(a), scaleOf(b)];
  const way = a.x < b.x ? 1 : -1;
  const [x0, y0] = [a.x + way * 22 * ka, a.y - 84 * ka];
  const [x1, y1] = [b.x - way * 22 * kb, b.y - 84 * kb];
  const mx = (a.x + b.x) / 2;
  const my = Math.min(y0, y1) - 34 + (calm.matches ? 0 : Math.sin(t * 2.4) * 2.5);
  const [cx, cy] = [mx * 2 - (x0 + x1) / 2, my * 2 - (y0 + y1) / 2];
  const beads = Math.abs(x1 - x0) > 30 && way * (x1 - x0) > 0 ? 6 : 0;
  for (let pass = 0; pass < 2 && beads; pass++) {
    g.fillStyle = pass ? C.mung : C.ink;
    g.beginPath();
    for (let i = 0; i < beads * 2; i++) {
      const v = (i + 0.6) / (beads * 2 + 0.2);
      if (Math.abs(v - 0.5) < 0.09) continue; // that is where the die hangs
      const x = (1 - v) ** 2 * x0 + 2 * v * (1 - v) * cx + v * v * x1;
      const y = (1 - v) ** 2 * y0 + 2 * v * (1 - v) * cy + v * v * y1;
      const r = (pass ? 1.9 : 4) * k;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  }
  drawDie(g, mx, my, 10.5 * outBack(k), 4, REST_YAW, REST_PITCH, calm.matches ? 0 : Math.sin(t * 2.4 + 1) * 0.12, null, 2.8, 3);
}

// ---------------------------------------------------------------- the blast

interface Pop { x: number; y: number; r: number; age: number }
const POP = 28;
const DONE = 1e9;

/** The die goes to pieces: a blast with corners, and its pips fly off. */
function burst(g: G, b: Pop): void {
  const { x, y, r, age: a } = b;
  const k = outCubic(clamp01((a + 1.5) / 7));
  const hole = clamp01((a - 3) / 11) ** 1.2;
  const turn = 0.2 + (calm.matches ? 0 : a * 0.018);
  if (hole < 1) {
    g.beginPath();
    squares(g, x, y, r * k, turn);
    if (hole > 0) squares(g, x, y, r * k * hole, turn, true);
    stamp(g, C.red, 4.5, 6);
    if (hole < 0.45) {
      g.beginPath();
      squares(g, x, y, r * 0.74 * k, turn + 0.2);
      if (hole > 0) squares(g, x, y, r * 1.6 * k * hole + 0.1, turn + 0.2, true);
      g.fillStyle = C.mung;
      g.fill();
    }
    if (hole === 0) {
      g.beginPath();
      squares(g, x, y, r * 0.44 * k, turn);
      g.fillStyle = '#FFFBE6';
      g.fill();
    }
  }
  const v = a / POP;
  const out = outCubic(v);
  const size = Math.min(1, 0.5 + a * 0.15) * (1 - v ** 4);
  for (let i = 0; i < 15; i++) {
    const at = (i / 15) * TAU + NOISE[i + 11]! * 0.35;
    const d = r * (0.16 + (0.72 + 0.42 * NOISE[i + 40]!) * out);
    const third = i % 3;
    const art = third === 2 ? shell[i & 1]! : looseDots[third]!;
    put(g, art(), x + Math.cos(at) * d, y + Math.sin(at) * d + a * a * 0.09, third === 2 ? i + a * 0.2 : 0, size * (third ? 1.25 : 1.5) + 0.01);
  }
}

// ---------------------------------------------------------------- the layer

export function createDuoFx(): FxLayer {
  const pops: Pop[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, r: 0, age: DONE }));
  let next = 0;
  let age = 0; // of the banner for two
  let lead = 0;
  // Threads between two who could join forces, by the fighter in front of this screen.
  const strength = [0, 0, 0, 0];
  const mates = [-1, -1, -1, -1];

  /** Whom fighter i could do a double with right now, -1 for nobody. */
  const partner = (s: State, i: number): number => {
    if (!isOurs(i) || s.phase !== FIGHT || s.ultT > 0 || !isUp(s.fighters[i]!)) return -1;
    const n = mateNear(s, i);
    if (n < 0 || (isOurs(n) && n < i)) return -1; // the other one shows it already
    const [e, f] = [s.fighters[i]!.energy, s.fighters[n]!.energy];
    return Math.max(e, f) >= ENERGY_FULL && Math.min(e, f) >= DUO_COST ? n : -1;
  };

  return {
    add(ev) {
      for (const e of ev) {
        if (e.t !== 'burst' || e.kind !== 'bigdice') continue;
        const p = pops[next]!;
        next = (next + 1) % pops.length;
        p.x = e.x;
        p.y = e.y;
        p.r = e.r;
        p.age = 0;
      }
    },
    update(dt, s) {
      for (const p of pops) if (p.age < DONE) p.age += dt;
      if (s.ultT <= 0) lead = 0;
      else if (s.duo < 0) lead = ULT_FREEZE - s.ultT;
      else {
        // The freeze itself is the clock, whatever the frame rate.
        const at = DUO_FREEZE - s.ultT;
        age = Math.min(at + 1, Math.max(at - 1, age + dt));
        if (cast.me >= 0) sitters(s);
      }
      for (let i = 0; i < s.fighters.length && i < strength.length; i++) {
        const n = partner(s, i);
        if (n >= 0) mates[i] = n;
        strength[i] = clamp01(strength[i]! + (n >= 0 ? dt / 14 : -dt / 8));
      }
    },
    under() {},
    over(g, s, t) {
      for (let i = 0; i < s.fighters.length; i++) {
        const f = s.fighters[i]!;
        const mate = s.fighters[mates[i] ?? -1];
        if (strength[i]! > 0.02 && mate) thread(g, f, mate, strength[i]!, t);
      }
      for (let i = 0; i < s.fighters.length; i++) {
        const f = s.fighters[i]!;
        if (f.callT > 0 && isUp(f)) call(g, f, i);
      }
      for (const p of pops) if (p.age < POP) burst(g, p);
    },
    screen(g, w, h, s) {
      if (s.ultT <= 0) return;
      if (s.duo >= 0) return banner(g, w, h, s, age, lead);
      const i = isOurs(cast.me) && canJoin(s, cast.me) ? cast.me : isOurs(cast.pal) && canJoin(s, cast.pal) ? cast.pal : -1;
      if (i >= 0) prompt(g, w, h, s, i);
    },
    clear() {
      for (const p of pops) p.age = DONE;
      strength.fill(0);
      lead = age = 0;
    },
  };
}
