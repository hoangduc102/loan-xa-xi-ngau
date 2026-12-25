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
  const { t, mood } = r;
  g.strokeStyle = C.ink;
  g.lineWidth = 3.6;
  cheeks(g);

  if (r.pose === 'boo' && r.wind > 0.65) {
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

  if (r.pose === 'pulse' && r.wind > 0.3) {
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
  const n = Math.ceil(turns * 12);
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

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  const k = r.hit || 1; // the last frames after the active ticks report 0
  const out = 1 - (1 - k) * (1 - k);
  switch (m.pose) {
    case 'jab': // slurp
      for (let i = 0; i < 3; i++) {
        const a = -0.75 + i * 0.75;
        const d = h.r * (0.75 + 0.3 * out);
        sugar(g, h.x + 4 + Math.cos(a) * d, h.y + 6 + Math.sin(a) * d, 8 - (i % 2) * 1.5, k * 2 + i, STARS[i]!);
      }
      spiral(g, h.x + 5, h.y - h.r - 4, 2, 6 + out * 3, -2 + k * 3, 1.2);
      strand(g, MINT, 3.6);
      break;
    case 'sweep': // the scarf ends whip round at ankle height
      for (const s of [-1, 1]) {
        const e = h.r * (0.95 + 0.2 * out);
        g.beginPath();
        g.moveTo(h.x + s * (e - 4), h.y - 26);
        g.quadraticCurveTo(h.x + s * (e + 12), h.y - 4, h.x + s * (e - 12), h.y + 9);
        strand(g, s > 0 ? MINT : PINK, 5);
        sugar(g, h.x + s * h.r * (0.9 + 0.2 * out), h.y - 36 - out * 8, 7.5, k * 3, s > 0 ? C.mung : '#fff');
      }
      break;
    case 'boo': { // shock lines popping out round the big face
      g.strokeStyle = C.ink;
      g.lineWidth = 6;
      for (let i = 0; i < 8; i++) { // a fan on each side, clear of the face and the curl
        const a = (i < 4 ? 0 : Math.PI) - 0.6 + (i % 4) * 0.4;
        const d0 = h.r * (1 + 0.12 * out);
        const d1 = h.r * (1.3 + 0.14 * out) - (i % 2) * 8;
        const w = 0.1;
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
    }
    case 'spin': // evaporating upwards in a loose coil
      // The loops pass under the chin and over the peak, never across the face.
      for (let i = 0; i < 3; i++) {
        const y = h.y + (i === 2 ? -46 : 40 - i * 17) - out * 6;
        const w = h.r * (i === 2 ? 0.55 : 0.95 - i * 0.1);
        g.beginPath();
        g.ellipse(h.x, y, w, 8, -0.1, -0.5 + k * 1.2 + i * 0.3, 2.9 + k * 1.2 + i * 0.3);
        strand(g, i % 2 ? MINT : PINK, 6);
      }
      for (let i = 0; i < 4; i++) {
        const s1 = i % 2 ? 1 : -1;
        sugar(g, h.x + s1 * h.r * (0.85 + 0.2 * out), h.y + 12 - i * 16 - out * 14, 8 - i * 0.7, k * 3 + i, STARS[i]!);
      }
      break;
    case 'pulse': // two fountains of tears
      g.strokeStyle = C.ink;
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const q = (k * 0.9 + i / 4) % 1;
          const x = h.x + s * (30 + q * h.r * 0.8);
          const y = -64 - Math.sin(q * Math.PI) * 42 + q * q * 52;
          g.fillStyle = i % 2 ? C.sky : C.blue;
          g.lineWidth = 3.6;
          drop(g, x, y, 6 + q * 5, -s * (1.9 - q * 1.9));
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(x - 2, y, 2 + q, 0, TAU);
          g.fill();
        }
      }
      break;
    case 'upper': // popping up through the floor of the clouds
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(h.x + s * h.r * 0.95, h.y + 34 - out * 8);
        g.quadraticCurveTo(h.x + s * h.r * 1.3, h.y + 4, h.x + s * h.r * (0.8 + 0.1 * out), h.y - 22 - out * 10);
        strand(g, s > 0 ? PINK : MINT, 6);
      }
      for (let i = 0; i < 5; i++) {
        const a = -2.5 + i * 0.47;
        const d = h.r * (0.95 + 0.35 * out);
        sugar(g, h.x + Math.cos(a) * d, h.y - 4 + Math.sin(a) * d, 8.5 - (i % 2) * 2, k * 3 + i, STARS[i % 4]!);
      }
      break;
    default: // dash: strands streaming off the shoulders and a small curl in front
      for (let i = 0; i < 3; i++) {
        const y = h.y - 24 + i * 25;
        const len = 34 + (i % 2) * 14 + out * 12;
        g.beginPath();
        g.moveTo(h.x - 62 - len, y + 3);
        g.quadraticCurveTo(h.x - 62 - len * 0.5, y - 7, h.x - 62, y);
        strand(g, i % 2 ? MINT : PINK, 5);
      }
      spiral(g, h.x + h.r * 1.4, h.y - 2, 2, 8 + out * 5, k * 5, 1.3);
      strand(g, PINK, 4.5);
      sugar(g, h.x + h.r * 1.3, h.y - 24 - out * 6, 7.5, k * 3, C.mung);
      sugar(g, h.x + h.r * 1.25, h.y + 22 + out * 4, 6.5, -k * 3, MINT);
  }
}

// ---------------------------------------------------------------- the ghost

export const ma: CharArt = {
  main: MINT,
  accent: PINK,
  strike,
  draw(p, r) {
    const { t, run, pose } = r;
    const vy = Math.max(-10, Math.min(12, r.vy));
    const sway = Math.sin(t * 2.4);
    const whip = pose === 'sweep' && r.wind > 0.5;
    const [px, py] = r.pf;
    const [qx, qy] = r.pb;

    p.at(0, -5 + Math.sin(t * 2.1) * 2.4, 0, () => {
      // Loose scarf ends trail behind, or whip out to both sides.
      if (whip) {
        cloth(p, -8, -31, qx * 0.5, qy - 20, qx - 24, qy + 2, 6.5, 9.5, 3, t * 16);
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

      if (whip) cloth(p, 10, -30, px * 0.5, py - 18, px + 24, py + 2, 6.5, 9.5, 3, t * 16 + 2);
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

      // Liếm: the tongue shoots out of the mouth as far as the front hand reaches.
      const lick = pose === 'jab' ? Math.max(0, Math.min(1, (px - 14) / 32)) : 0;
      if (lick > 0.05) {
        const x0 = r.head[0] + 8;
        const y0 = r.head[1] + 14;
        const x1 = x0 + 5 + lick * 48;
        const y1 = y0 + 6 - lick * 12;
        p.tube(TONGUE, 13, [[x0, y0], [(x0 + x1) / 2, y0 + 12], [x1, y1]]);
        p.detail((g) => {
          g.strokeStyle = '#C93463';
          g.lineWidth = 2.4;
          line(g, x0 + 4, y0 + 2, (x0 + x1) / 2, y0 + 11, x1 - 5, y1 + 2);
        });
      }
      mitten(p, pose === 'jab' ? Math.min(px, 19) : fx + 2, pose === 'jab' ? Math.max(py, -28) : py, 0.3, PINK);
    });
  },
};
