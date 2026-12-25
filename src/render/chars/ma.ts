// Ma Gòn: a ghost spun from cotton candy, wearing a checked khăn rằn scarf.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const MINT = '#56D8BE';
const MINT_D = '#2FB59E';
const PINK = '#FF8CC0';
const PINK_D = '#EE5F9C';
const FACE = '#FFCBE1';
const CHEEK = '#FF7BA8';
const TONGUE = '#F9557F';
const MAW = '#7A2348';
const CHECK = '#5E4070'; // a touch lighter than the ink, so the cloth keeps its outline
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- scarf

const SEG = 6;
const lx = new Float64Array(SEG);
const ly = new Float64Array(SEG);
const mx = new Float64Array(SEG);
const my = new Float64Array(SEG);
const rx = new Float64Array(SEG);
const ry = new Float64Array(SEG);

/** Checked cloth along a quadratic curve, with a wave travelling towards its loose end. */
function cloth(
  p: Pen, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number,
  w0: number, w1: number, amp: number, phase: number,
): void {
  for (let i = 0; i < SEG; i++) {
    const k = i / (SEG - 1);
    const q = 1 - k;
    let dx = q * (x1 - x0) + k * (x2 - x1);
    let dy = q * (y1 - y0) + k * (y2 - y1);
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const wave = Math.sin(phase - k * 4.4) * amp * k;
    const x = q * q * x0 + 2 * q * k * x1 + k * k * x2 - dy * wave;
    const y = q * q * y0 + 2 * q * k * y1 + k * k * y2 + dx * wave;
    const w = w0 + (w1 - w0) * k;
    mx[i] = x; my[i] = y;
    lx[i] = x - dy * w; ly[i] = y + dx * w;
    rx[i] = x + dy * w; ry[i] = y - dx * w;
  }
  p.shape('#FFFFFF', (g) => {
    g.moveTo(lx[0]!, ly[0]!);
    for (let i = 1; i < SEG; i++) g.lineTo(lx[i]!, ly[i]!);
    for (let i = SEG - 1; i >= 0; i--) g.lineTo(rx[i]!, ry[i]!);
    g.closePath();
  }, 4);
  p.detail((g) => {
    g.fillStyle = CHECK;
    g.beginPath();
    for (let i = 0; i < SEG - 1; i++) {
      const [ax, ay] = i % 2 ? [lx, ly] : [rx, ry];
      g.moveTo(mx[i]!, my[i]!);
      g.lineTo(ax[i]!, ay[i]!);
      g.lineTo(ax[i + 1]!, ay[i + 1]!);
      g.lineTo(mx[i + 1]!, my[i + 1]!);
    }
    g.fill();
  });
}

// ---------------------------------------------------------------- floss shapes

/** Head puff: big soft bumps, then a peak that hooks over at (tx, ty). */
function puff(g: G, tx: number, ty: number): void {
  g.moveTo(16, -24);
  g.bezierCurveTo(30, -31, 41, -18, 34, -8);
  g.bezierCurveTo(46, -3, 46, 13, 34, 15);
  g.bezierCurveTo(32, 27, 17, 31, 9, 24);
  g.bezierCurveTo(1, 32, -17, 31, -21, 22);
  g.bezierCurveTo(-34, 24, -44, 9, -35, 1);
  g.bezierCurveTo(-46, -8, -39, -24, -26, -21);
  g.bezierCurveTo(-30, -34, -18, -40, -9, -34);
  g.bezierCurveTo(-8, -50, tx - 12, ty - 9, tx, ty - 4);
  g.bezierCurveTo(tx + 14, ty + 2, tx + 12, ty + 20, tx, ty + 18);
  g.bezierCurveTo(tx - 7, ty + 16, tx - 4, ty + 8, tx, ty + 9);
  g.bezierCurveTo(tx - 10, ty + 5, 8, -31, 16, -24);
}

function mitten(p: Pen, x: number, y: number, rot: number, color: string): void {
  p.at(x, y, rot, () => p.shape(color, (g) => {
    g.moveTo(-6, 6);
    g.bezierCurveTo(-13, 3, -11, -7, -4, -7);
    g.bezierCurveTo(-2, -13, 7, -12, 7, -6);
    g.bezierCurveTo(14, -5, 13, 5, 7, 6);
    g.bezierCurveTo(4, 11, -4, 11, -6, 6);
  }, 4));
}

// ---------------------------------------------------------------- face

/** Curl drawn with half circles; cheap and always smooth. */
function curl(g: G, x: number, y: number, size: number, rot: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  const s = size / 4;
  g.arc(0, 0, s, Math.PI, TAU);
  g.arc(-s * 0.5, 0, s * 1.5, 0, Math.PI);
  g.arc(s * 0.5, 0, s * 2.5, Math.PI, TAU);
  g.arc(-s * 0.5, 0, s * 3.5, 0, Math.PI * 0.8);
  g.stroke();
  g.restore();
}

/** Heavy-lidded eye. `slant` lifts the left end of the lid and lowers the right one. */
function eye(g: G, x: number, y: number, w: number, h: number, open: number, slant: number, wet: number): void {
  const top = -h * 0.2 * open;
  g.fillStyle = C.ink;
  g.beginPath();
  g.moveTo(x - w, y + top - slant);
  g.bezierCurveTo(x - w * 0.86, y - h * 1.12 * open - slant * 0.6, x + w * 0.86, y - h * 1.12 * open + slant * 0.6, x + w, y + top + slant);
  g.bezierCurveTo(x + w * 1.08, y + h * 0.75, x + w * 0.55, y + h, x, y + h);
  g.bezierCurveTo(x - w * 0.55, y + h, x - w * 1.08, y + h * 0.75, x - w, y + top - slant);
  g.fill();
  g.fillStyle = '#A06BE8';
  g.beginPath();
  g.ellipse(x, y + h * 0.5, w * 0.66, h * 0.36, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(x - w * 0.27, y - h * 0.2 + wet, w * 0.43, h * 0.36, 0, 0, TAU);
  g.ellipse(x + w * 0.42, y + h * 0.42 - wet, w * 0.2, h * 0.17, 0, 0, TAU);
  g.fill();
}

function line(g: G, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.stroke();
}

function cheeks(g: G): void {
  g.fillStyle = CHEEK;
  g.beginPath();
  g.ellipse(-20, 12, 7, 4.6, 0, 0, TAU);
  g.ellipse(29, 12, 5.6, 4.6, 0, 0, TAU);
  g.fill();
}

/** Open mouth with a tongue; (x, y) is the middle of its upper edge. */
function maw(g: G, x: number, y: number, w: number, h: number, fangs: boolean): void {
  const lips = () => {
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y + h * 0.12, x + w, y);
    g.bezierCurveTo(x + w * 1.05, y + h * 1.32, x - w * 1.05, y + h * 1.32, x - w, y);
    g.closePath();
  };
  lips();
  g.fillStyle = MAW;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = TONGUE;
  g.beginPath();
  g.ellipse(x + w * 0.1, y + h * 0.98, w * 0.62, h * 0.42, 0, 0, TAU);
  g.fill();
  if (fangs) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(x - w * 0.72, y - 1); g.lineTo(x - w * 0.44, y + h * 0.36); g.lineTo(x - w * 0.16, y);
    g.moveTo(x + w * 0.16, y); g.lineTo(x + w * 0.44, y + h * 0.36); g.lineTo(x + w * 0.72, y - 1);
    g.fill();
  }
  g.restore();
  lips();
  g.strokeStyle = C.ink;
  g.lineWidth = 3.2;
  g.stroke();
}

function drop(g: G, x: number, y: number, s: number, rot = 0): void {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.beginPath();
  g.moveTo(0, -s * 1.7);
  g.bezierCurveTo(s * 0.5, -s * 0.8, s, -s * 0.4, s, s * 0.15);
  g.bezierCurveTo(s, s * 1.3, -s, s * 1.3, -s, s * 0.15);
  g.bezierCurveTo(-s, -s * 0.4, -s * 0.5, -s * 0.8, 0, -s * 1.7);
  g.fill();
  g.stroke();
  g.restore();
}

const EL = -8;
const ER = 20;
const EY = 1;

function face(g: G, r: Rig): void {
  const { t } = r;
  const mood = r.move === 7 && r.wind >= 1 ? 'win' : r.mood; // back again, and delighted about it
  g.strokeStyle = C.ink;
  g.lineWidth = 3.6;
  cheeks(g);

  if ((r.pose === 'boo' || r.move === 10) && r.wind > 0.65) {
    // Hù! Saucer eyes and a mouth that takes over the whole face.
    g.lineWidth = 3.4;
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(EL - 2, EY - 7, 10, 11.5, 0, 0, TAU);
    g.moveTo(ER + 11, EY - 7);
    g.ellipse(ER + 1, EY - 7, 10, 11.5, 0, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = C.ink;
    g.beginPath();
    g.arc(EL, EY - 6, 3.2, 0, TAU);
    g.arc(ER, EY - 6, 3.2, 0, TAU);
    g.fill();
    maw(g, 5.5, 7, 16, 17, true);
    return;
  }

  if (r.move === 14 && r.wind > 0.3) {
    // Khóc nhè: bawling with both eyes squeezed shut.
    line(g, EL - 9, EY + 2, EL, EY + 9, EL + 8, EY - 1);
    line(g, ER - 8, EY - 1, ER, EY + 9, ER + 9, EY + 2);
    line(g, EL - 8, EY - 10, EL - 1, EY - 14, EL + 5, EY - 15);
    line(g, ER - 5, EY - 15, ER + 1, EY - 14, ER + 8, EY - 10);
    maw(g, 5.5, 9 + Math.sin(t * 40) * 0.8, 11, 13, false);
    g.fillStyle = C.sky;
    g.lineWidth = 2.4;
    drop(g, EL - 9, EY + 12, 3.6);
    drop(g, ER + 9, EY + 12, 3.6);
    return;
  }

  switch (mood) {
    case 'blink':
      line(g, EL - 8, EY + 3, EL, EY + 9, EL + 8, EY + 3);
      line(g, ER - 8, EY + 3, ER, EY + 9, ER + 8, EY + 3);
      break;
    case 'atk':
      eye(g, EL, EY, 9.2, 11, 0.85, 3, 0);
      eye(g, ER, EY, 8.8, 11, 0.85, -3, 0);
      g.lineWidth = 4.4;
      line(g, EL - 10, EY - 12, EL, EY - 11, EL + 9, EY - 4);
      line(g, ER - 9, EY - 4, ER, EY - 11, ER + 10, EY - 12);
      break;
    case 'hurt':
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(EL - 8, EY - 6); g.lineTo(EL + 6, EY + 1); g.lineTo(EL - 8, EY + 8);
      g.moveTo(ER + 8, EY - 6); g.lineTo(ER - 6, EY + 1); g.lineTo(ER + 8, EY + 8);
      g.stroke();
      break;
    case 'dizzy':
      g.fillStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(EL, EY, 10, 0, TAU);
      g.moveTo(ER + 9.5, EY);
      g.arc(ER, EY, 9.5, 0, TAU);
      g.fill();
      g.stroke();
      g.lineWidth = 2.5;
      curl(g, EL, EY, 7, t * 7);
      curl(g, ER, EY, 7, t * 7 + 2);
      break;
    case 'win':
      g.lineWidth = 4.2;
      line(g, EL - 8, EY + 5, EL, EY - 10, EL + 8, EY + 5);
      line(g, ER - 8, EY + 5, ER, EY - 10, ER + 8, EY + 5);
      break;
    case 'sad': {
      const wet = Math.sin(t * 9) * 0.6;
      eye(g, EL, EY + 1, 9.2, 11, 1, -2.4, wet);
      eye(g, ER, EY + 1, 8.8, 11, 1, 2.4, wet);
      line(g, EL - 9, EY - 10, EL - 2, EY - 15, EL + 5, EY - 16);
      line(g, ER - 5, EY - 16, ER + 2, EY - 15, ER + 9, EY - 10);
      break;
    }
    default:
      eye(g, EL, EY, 9.4, 11.4, 0.92, -1.6, 0);
      eye(g, ER, EY, 9, 11.4, 0.92, 1.6, 0);
      g.lineWidth = 3;
      line(g, EL - 6, EY - 13, EL - 1, EY - 17, EL + 4, EY - 16);
      line(g, ER - 4, EY - 16, ER + 1, EY - 17, ER + 6, EY - 13);
  }

  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  switch (mood) {
    case 'win':
      maw(g, 6, 8, 11, 14, false);
      break;
    case 'atk':
      maw(g, 6, 11, 8, 9, r.pose !== 'jab');
      break;
    case 'hurt':
      g.beginPath();
      g.moveTo(-1, 16); g.quadraticCurveTo(2, 11, 6, 15); g.quadraticCurveTo(10, 19, 13, 13);
      g.stroke();
      break;
    case 'dizzy': {
      const w = Math.sin(t * 11) * 1.4;
      g.beginPath();
      g.moveTo(-4, 15);
      g.bezierCurveTo(0, 10 + w, 3, 20 - w, 7, 15); g.bezierCurveTo(10, 11 + w, 13, 19 - w, 16, 14);
      g.stroke();
      break;
    }
    case 'sad': {
      const w = Math.sin(t * 13) * 0.9;
      g.beginPath();
      g.moveTo(-1, 18); g.bezierCurveTo(1, 11 + w, 5, 14 - w, 6, 13); g.bezierCurveTo(8, 11 + w, 12, 13 - w, 13, 18);
      g.stroke();
      g.fillStyle = C.blue;
      g.lineWidth = 2.2;
      drop(g, EL - 7, EY + 12 + ((t * 1.3) % 1) * 5, 3.4);
      drop(g, ER + 6, EY + 12 + ((t * 1.3 + 0.5) % 1) * 5, 3.4);
      break;
    }
    default:
      g.fillStyle = MAW;
      g.beginPath();
      g.ellipse(6, 14, 4.4, 4.8, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = TONGUE;
      g.beginPath();
      g.ellipse(6.4, 16.4, 2.6, 2, 0, 0, TAU);
      g.fill();
  }
}

// ---------------------------------------------------------------- effects

function spiral(g: G, x: number, y: number, r0: number, r1: number, a: number, turns: number, squash = 1): void {
  g.beginPath();
  const n = Math.max(12, Math.ceil(turns * 12));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const rad = r0 + (r1 - r0) * k;
    const b = a + k * turns * TAU;
    g.lineTo(x + Math.cos(b) * rad, y + Math.sin(b) * rad * squash);
  }
}

/** Strokes the current path as a fat floss strand with an ink rim. */
function strand(g: G, color: string, w: number): void {
  g.strokeStyle = C.ink;
  g.lineWidth = w + 5;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

function sugar(g: G, x: number, y: number, s: number, rot: number, color: string): void {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const d = i % 2 ? s * 0.42 : s;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.lineWidth = 5;
  g.strokeStyle = C.ink;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

const STARS = [MINT, C.mung, PINK, '#FFFFFF'];

/** Tuft of cotton candy torn off the ghost. */
function fluff(g: G, x: number, y: number, s: number, turn: number, color: string): void {
  if (s < 2) return;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TAU;
    g.arc(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.5, s * 0.5, a - 1.3, a + 1.3);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3.4;
  g.stroke();
  g.fillStyle = '#ffffffb0';
  g.beginPath();
  g.ellipse(x - s * 0.25, y - s * 0.3, s * 0.3, s * 0.18, -0.4, 0, TAU);
  g.fill();
}

/** Will-o'-the-wisp: a cold little flame, tip up. */
function flame(g: G, x: number, y: number, s: number, t: number): void {
  const lick = Math.sin(t * 17 + x) * s * 0.25;
  for (const [k, color] of [[1, MINT], [0.52, '#E4FFF6']] as const) {
    const q = s * k;
    g.beginPath();
    g.moveTo(x + lick * k, y - q * 2);
    g.bezierCurveTo(x + q * 0.4, y - q * 1.1, x + q * 1.1, y - q * 0.7, x + q, y + q * 0.1);
    g.bezierCurveTo(x + q, y + q * 1.3, x - q, y + q * 1.3, x - q, y + q * 0.1);
    g.bezierCurveTo(x - q * 1.1, y - q * 0.8, x - q * 0.3, y - q * 0.8, x + lick * k, y - q * 2);
    g.fillStyle = color;
    g.fill();
    if (k < 1) continue;
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.stroke();
  }
}

function strike(g: G, r: Rig, h: Hit, _m: Move): void {
  const k = r.hit || 1; // the last frames after the active ticks report 0
  const out = 1 - (1 - k) * (1 - k);
  const fade = 0.35 + 0.65 * Math.min(1, (1 - k) * 2);
  const { t } = r;
  switch (r.move) {
    case 0: { // Liếm: caught on the tongue and reeled in
      const back = out * 26;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(h.x + 22 - back, h.y + s * 27);
        g.quadraticCurveTo(h.x - 4 - back, h.y + s * 32, h.x - 26 - back, h.y + s * 20);
        g.moveTo(h.x - 14 - back, h.y + s * 32);
        g.lineTo(h.x - 26 - back, h.y + s * 20);
        g.lineTo(h.x - 11 - back, h.y + s * 13);
        strand(g, s < 0 ? MINT : PINK, 5);
      }
      g.strokeStyle = C.ink;
      g.lineWidth = 2.6;
      g.fillStyle = C.sky;
      for (let i = 0; i < 4; i++) {
        const a = -1.15 + i * 0.75;
        const d = h.r * (0.72 + 0.5 * out);
        drop(g, h.x + 8 + Math.cos(a) * d, h.y + Math.sin(a) * d, (5.5 - (i % 2) * 1.2) * fade, a + 1.57);
      }
      break;
    }
    case 1: // Lướt bông: threads of itself left hanging in the air
      for (let i = 0; i < 3; i++) {
        const y = h.y - 22 + i * 24;
        const len = 34 + (i % 2) * 16 + out * 14;
        const w = Math.sin(t * 20 + i * 2) * 4;
        g.beginPath();
        g.moveTo(h.x - 66 - len, y + 3 + w);
        g.bezierCurveTo(h.x - 66 - len * 0.7, y - 9, h.x - 66 - len * 0.35, y + 9, h.x - 66, y);
        strand(g, i % 2 ? '#fff' : i ? MINT : PINK, 5);
      }
      for (let i = 0; i < 4; i++) {
        const q = (t * 2.8 + i / 4) % 1;
        fluff(g, h.x - 58 - q * 62, h.y - 20 + ((i * 19) % 46), 11 * (1 - q * 0.6), i + q * 2, i % 2 ? MINT : PINK);
      }
      sugar(g, h.x + h.r * 1.35, h.y - 22 - out * 6, 9 * fade, k * 3, C.mung);
      sugar(g, h.x + h.r * 1.3, h.y + 22 + out * 4, 7 * fade, -k * 3, '#fff');
      break;
    case 2: // Trồi lên: out of its own puddle like a cork
      g.beginPath();
      g.ellipse(0, -2, 34 + out * 26, 8 + out * 3, 0, 0.15, Math.PI - 0.15);
      strand(g, PINK, 6 * fade);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * (26 + out * 10), -8);
        g.quadraticCurveTo(s * (54 + out * 8), h.y + 44, s * (h.r + 4 + out * 8), h.y + 6 - out * 12);
        strand(g, s > 0 ? PINK : MINT, 6);
        fluff(g, s * (38 + out * 24), -14 - Math.sin(k * 2.6) * 22, 11 * fade, k * 2, s > 0 ? MINT : PINK);
      }
      for (let i = 0; i < 5; i++) {
        const a = -2.5 + i * 0.47;
        const d = h.r * (0.95 + 0.35 * out);
        sugar(g, h.x + Math.cos(a) * d, h.y - 4 + Math.sin(a) * d, (10 - (i % 2) * 2.5) * fade, k * 3 + i, STARS[i % 4]!);
      }
      break;
    case 3: // Quất khăn rằn: both ends of the scarf crack like whips
      for (const s of [-1, 1]) {
        const x = s * (h.x + h.r * 0.8);
        g.beginPath();
        g.moveTo(s * (h.x - 26), h.y - 30 - out * 5);
        g.quadraticCurveTo(x + s * 8, h.y - 30 - out * 5, x + s * (14 + out * 5), h.y + 2);
        strand(g, s > 0 ? MINT : PINK, 6);
        sugar(g, x + s * 4, h.y + 3, 19 * fade, 0.2 + k, '#fff');
        sugar(g, x + s * 4, h.y + 3, 8 * fade, 0.2 + k, C.mung);
        for (let i = 0; i < 3; i++) {
          const a = -1.15 + i * 0.6;
          const d = 27 + out * 12;
          g.beginPath();
          g.moveTo(x + s * Math.cos(a) * d, h.y + 3 + Math.sin(a) * d);
          g.lineTo(x + s * Math.cos(a) * (d + 9 * fade), h.y + 3 + Math.sin(a) * (d + 9 * fade));
          strand(g, i === 1 ? C.mung : '#fff', 3);
        }
      }
      break;
    case 5: // Hù sau lưng: shock lines popping out round the big face
      g.strokeStyle = C.ink;
      g.lineWidth = 6;
      for (let i = 0; i < 8; i++) { // a fan on each side, clear of the face and the curl
        const a = (i < 4 ? 0 : Math.PI) - 0.6 + (i % 4) * 0.4;
        const d0 = h.r * (1 + 0.12 * out);
        const d1 = h.r * (1.36 + 0.14 * out) - (i % 2) * 9;
        const w = 0.12;
        g.beginPath();
        g.moveTo(h.x + Math.cos(a - w) * d0, h.y + Math.sin(a - w) * d0);
        g.lineTo(h.x + Math.cos(a) * d1, h.y + Math.sin(a) * d1);
        g.lineTo(h.x + Math.cos(a + w) * d0, h.y + Math.sin(a + w) * d0);
        g.closePath();
        g.fillStyle = i % 2 ? MINT : C.mung;
        g.stroke();
        g.fill();
      }
      break;
    case 6: // Bay hơi: evaporating upwards in a loose coil
      // The loops pass under the chin and over the peak, never across the face.
      for (let i = 0; i < 3; i++) {
        const y = h.y + (i === 2 ? -46 : 40 - i * 17) - out * 6;
        const w = h.r * (i === 2 ? 0.55 : 0.95 - i * 0.1);
        g.beginPath();
        g.ellipse(h.x, y, w, 8, -0.1, -0.5 + k * 1.2 + i * 0.3, 2.9 + k * 1.2 + i * 0.3);
        strand(g, i % 2 ? MINT : PINK, 6);
      }
      for (let i = 0; i < 6; i++) {
        const q = (t * 2.4 + i / 6) % 1;
        fluff(g, (i % 2 ? 1 : -1) * (12 + q * 26), h.y + 52 + q * 44, 12 * (1 - q * 0.7), i + q, i % 3 ? '#fff' : MINT);
      }
      break;
    case 7: { // Tan biến: thin air bursts into candy
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.2;
        const d = h.r * (0.72 + 0.4 * out);
        fluff(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.92, (i % 2 ? 17 : 13) * fade, i + k * 2, i % 2 ? PINK : MINT);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.5;
        const d = h.r * (0.95 + 0.45 * out);
        sugar(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.92, 10 * fade, k * 3 + i, STARS[i % 4]!);
      }
      break;
    }
    default: { // Xoắn kẹo: sugar threads winding up on a stick
      const a = t * 17;
      for (let i = 0; i < 3; i++) {
        spiral(g, h.x, h.y, h.r * 0.95, h.r * 1.22, a + (i / 3) * TAU, 0.34);
        strand(g, i === 1 ? '#fff' : i ? MINT : PINK, 7);
      }
      for (let i = 0; i < 4; i++) {
        const b = -a * 0.4 + (i / 4) * TAU;
        sugar(g, h.x + Math.cos(b) * h.r * 1.34, h.y + Math.sin(b) * h.r * 1.34, 8, b, STARS[i]!);
      }
    }
  }
}

// ---------------------------------------------------------------- the ghost

/** How far it has dissolved, 0..1, from the wind-up of the moves that vanish. */
function gone(r: Rig): number {
  if (r.wind >= 1) return 0;
  const between = (a: number, b: number, c: number, d: number) => Math.min(clamp((r.wind - a) / (b - a)), clamp((d - r.wind) / (d - c)));
  if (r.move === 7) return between(0.05, 0.16, 0.9, 0.97);
  if (r.move === 5) return between(0.26, 0.42, 0.84, 0.97);
  if (r.move === 6) return between(0.1, 0.32, 0.75, 0.98) * 0.7;
  return 0;
}

/** Nothing left but the eyes, a grin and a few threads. */
function traces(p: Pen, r: Rig): void {
  const { t } = r;
  p.detail((g) => {
    g.globalAlpha = 0.45;
    g.lineWidth = 3;
    g.setLineDash([7, 11]);
    g.lineDashOffset = -t * 26;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.translate(2, -58 + Math.sin(t * 5) * 2);
    puff(g, 15, -50);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 0.8;
    const shut = (t * 0.9) % 1 < 0.12;
    for (const x of [EL, ER]) {
      g.beginPath();
      g.ellipse(x, EY, 7, shut ? 1.2 : 8, 0, 0, TAU);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 2.6;
      g.stroke();
      if (shut) continue;
      g.beginPath();
      g.arc(x + 2, EY + 1, 3, 0, TAU);
      g.fillStyle = C.ink;
      g.fill();
    }
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    line(g, -3, 14, 6, 22, 15, 14);
  });
}

function draw(p: Pen, r: Rig): void {
  const q = gone(r);
  if (q > 0.62 && r.move !== 6) {
    traces(p, r);
    return;
  }
  if (q > 0) {
    // Spun away to a thread
    p.at(0, -44, 0, () => p.at(0, 44, 0, () => ghost(p, r)), 1 - q * 0.8, 1 + q * 0.25);
    return;
  }
  if (r.move === 2 && r.wind < 1) {
    // Sinks into a puddle, then shoots up out of it.
    const sink = r.wind < 0.65 ? clamp(r.wind / 0.5) : 1 - (r.wind - 0.65) / 0.35;
    p.at(0, 0, 0, () => ghost(p, r), 1 + sink * 0.42, 1 - sink * 0.68);
    return;
  }
  if (r.move === 7) {
    // The shared pose is still ducking when it comes back; this one jumps out at people.
    const up = clamp((r.pf[1] + 25) / 11);
    p.at(0, 0, 0, () => ghost(p, r), 1 + up * 0.06, 1 + up * 0.55);
    return;
  }
  ghost(p, r);
}

function ghost(p: Pen, r: Rig): void {
  const { t, run, pose } = r;
  const vy = Math.max(-10, Math.min(12, r.vy));
  const sway = Math.sin(t * 2.4);
  const whip = r.move === 3 && r.wind > 0.5;
  const [px, py] = r.pf;
  const [qx, qy] = r.pb;

  p.at(0, -5 + Math.sin(t * 2.1) * 2.4, 0, () => {
    // Loose scarf ends trail behind, or whip out to both sides.
    if (whip) {
      cloth(p, -8, -31, qx * 0.5, qy - 20, qx * 1.45 - 36, qy + 4, 7, 11, 4, t * 16);
    } else {
      const back = -54 - run * 6;
      cloth(p, -10, -30, -24, -26 - vy * 0.4, back + 15, -20 - run * 8 - vy - sway * 2, 5, 7, 3 + run, t * 7 + 1.6);
      cloth(p, -10, -35, -28, -46 - vy * 0.5, back, -46 - vy * 1.4 + sway * 2, 5.5, 8.5, 4 + run * 2, t * 7);
    }

    // Raised hands float beside the wide head instead of over the face.
    const upF = Math.max(0, Math.min(1, (-py - 32) / 16));
    const upB = Math.max(0, Math.min(1, (-qy - 32) / 16));
    const fx = px + upF * Math.max(0, 41 - Math.abs(px)) * Math.max(-1, Math.min(1, px / 14));
    const gx = qx + upB * Math.max(0, 40 - Math.abs(qx)) * Math.max(-1, Math.min(1, qx / 14));

    // Body: a twist of floss that thins out into a curled wisp.
    const bx = r.body[0];
    const by = r.body[1];
    const tail = bx - 37 - run * 8 + sway * 4;
    const body = (g: G) => {
      g.moveTo(bx - 13, by - 14);
      g.bezierCurveTo(bx - 22, by - 8, bx - 22, by, bx - 19, by + 6);
      g.bezierCurveTo(bx - 21, by + 14, tail + 10, by + 15, tail, by + 9 - sway * 2);
      g.bezierCurveTo(tail, by + 19, tail + 14, by + 25, bx - 4, by + 23);
      g.bezierCurveTo(bx + 15, by + 21, bx + 26, by + 7, bx + 20, by - 5);
      g.bezierCurveTo(bx + 18, by - 12, bx + 14, by - 14, bx + 12, by - 15);
      g.closePath();
    };
    p.shape(MINT, body);
    p.detail((g) => {
      g.beginPath();
      body(g);
      g.save();
      g.clip();
      g.strokeStyle = PINK;
      g.lineWidth = 8;
      line(g, bx - 26, by + 7, bx + 2, by + 9, bx + 24, by - 7);
      line(g, tail - 4, by + 21, bx - 12, by + 24, bx + 12, by + 15);
      g.strokeStyle = MINT_D;
      g.lineWidth = 2.4;
      line(g, bx - 24, by + 1, bx + 2, by + 3, bx + 22, by - 12);
      g.restore();
      g.strokeStyle = C.ink;
      g.lineWidth = 4.5;
      g.beginPath();
      body(g);
      g.stroke();
    });

    if (whip) cloth(p, 10, -30, px * 0.5, py - 18, px * 1.45 + 36, py + 4, 7, 11, 4, t * 16 + 2);
    cloth(p, -22, -39, 1, -21, 24, -39, 7.5, 7.5, 0, 0);
    mitten(p, gx - 1, qy + 2, -0.3, MINT);

    // Head.
    const tipX = 15 + sway * 1.6 - run * 9 - r.headRot * 14;
    const tipY = -50 - vy * 0.5;
    p.at(r.head[0], r.head[1] - 5, r.headRot, () => {
      p.shape(PINK, (g) => puff(g, tipX, tipY));
      p.detail((g) => {
        g.beginPath();
        puff(g, tipX, tipY);
        g.save();
        g.clip();
        g.fillStyle = FACE;
        g.beginPath();
        g.moveTo(-50, -6);
        g.bezierCurveTo(-24, -20, 18, -22, 50, -8);
        g.lineTo(50, 14);
        g.bezierCurveTo(24, 30, -12, 30, -50, 14);
        g.fill();
        g.strokeStyle = MINT;
        g.lineWidth = 9;
        line(g, -48, -5, -4, -27, 46, -14);
        line(g, -46, 17, 2, 36, 46, 17);
        g.lineWidth = 10;
        line(g, -24, -30, 2, -40, tipX + 10, tipY + 2);
        g.strokeStyle = PINK_D;
        g.lineWidth = 2.4;
        line(g, -34, -18, -8, -31, 22, -26);
        g.strokeStyle = '#fff';
        g.lineWidth = 3;
        line(g, -34, -12, -31, -16, -26, -17);
        g.restore();
        g.strokeStyle = C.ink;
        g.lineWidth = 4.5;
        g.beginPath();
        puff(g, tipX, tipY);
        g.stroke();
        face(g, r);
      });
    });

    // Liếm: a very long tongue that sticks to people and comes back with them.
    const lick = pose === 'jab' ? clamp((px - 14) / 32) : 0;
    if (lick > 0.05) {
      const x0 = r.head[0] + 8;
      const y0 = r.head[1] + 14;
      const x1 = x0 + 4 + lick * 62;
      const y1 = y0 + 4 - lick * 11;
      const wob = Math.sin(t * 38) * 3;
      p.tube(TONGUE, 14, [[x0, y0], [(x0 + x1) / 2, y0 + 13 + wob], [x1, y1]]);
      p.at(x1, y1, -0.5, () => p.shape(TONGUE, (g) => g.ellipse(2, 0, 11, 9, 0, 0, TAU)));
      p.detail((g) => {
        g.fillStyle = TONGUE;
        g.beginPath();
        g.arc(x1 - 4, y1 + 2, 5.2, 0, TAU);
        g.fill();
        g.strokeStyle = '#C93463';
        g.lineWidth = 2.6;
        line(g, x0 + 4, y0 + 2, (x0 + x1) / 2, y0 + 12 + wob, x1 + 5, y1 - 2);
        g.strokeStyle = '#FFB3C4';
        g.lineWidth = 2.4;
        line(g, x1 - 2, y1 - 6, x1 + 3, y1 - 8, x1 + 7, y1 - 5);
      });
    }
    const ready = !r.armed && r.wind > 0.12 && r.wind < 1;
    if (ready && r.move === 4) p.detail((g) => flame(g, fx + 1, py - 19, 7 + r.wind * 8, t));
    if (ready && r.move === 9) {
      // Pulling candy between its hands
      p.tube(PINK, 12, [[fx, py], [(fx + gx) / 2, Math.max(py, qy) + 10], [gx, qy]]);
      p.shape(PINK, (g) => g.arc(fx, py - 9, 7 + r.wind * 6, 0, TAU));
      p.detail((g) => {
        g.strokeStyle = '#FFD3E6';
        g.lineWidth = 3;
        line(g, fx - 5, py - 13, fx - 2, py - 17, fx + 3, py - 16);
      });
    }
    if (r.move === 10 && r.wind > 0.5) {
      // The guests are arriving.
      p.detail((g) => {
        for (let i = 0; i < 3; i++) {
          const a = t * 3.4 + (i / 3) * TAU;
          flame(g, Math.cos(a) * 60, -108 + Math.sin(a) * 11 - i * 4, 9, t + i);
        }
      });
    }
    if (r.move === 14 && r.wind >= 1) {
      // Two fountains of tears, drying up as it calms down
      const flow = clamp((-qy - 30) / 30);
      p.detail((g) => {
        g.strokeStyle = C.ink;
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const q = (t * 2.2 + i / 4) % 1;
            g.fillStyle = i % 2 ? C.sky : C.blue;
            g.lineWidth = 3.2;
            const size = (5 + q * 4) * flow;
            if (size > 1.5) drop(g, 5 + s * (34 + q * 34), -62 - Math.sin(q * Math.PI) * 34 + q * q * 46, size, -s * (1.9 - q * 1.9));
          }
        }
      });
    }
    mitten(p, pose === 'jab' ? Math.min(px, 19) : fx + 2, pose === 'jab' ? Math.max(py, -28) : py, 0.3, PINK);
  });
}

export const ma: CharArt = { main: MINT, accent: PINK, draw, strike };
