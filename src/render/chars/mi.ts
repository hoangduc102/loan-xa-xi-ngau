// Mì Giòn: a tiny walking bánh mì. One upright crusty roll is both head and body,
// pickles and coriander sprout from the top as hair, the lower half is still in its paper.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const CRUST = '#FFB347';
const CRUST_D = '#EE8A34';
const BAKED = '#9C4A1C';
const CRUMB = '#FFE9B0';
const PAPER = '#FFF6E2';
const PRINT = '#B9A9C4';
const CARROT = '#FF7F2E';
const RADISH = '#FFFBEA';
const HERB = '#3FA757';
const HERB_L = '#86D65F';
const HAM = '#FF8FA8';
const MAW = '#8A2540';
const TONGUE = '#FF6F8E';
const TIN = '#DCE6EF';
const TIN_D = '#A9B8CC';
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- shapes

const PTS = 12;
const px = new Float64Array(PTS);
const py = new Float64Array(PTS);

/** Outline of the roll. It bends because the lower points follow the body and the upper ones the head. */
function setRoll(r: Rig): void {
  const [bx, by] = r.body;
  const [hx, hy] = r.head;
  const c = Math.cos(r.headRot);
  const s = Math.sin(r.headRot);
  const head = (i: number, x: number, y: number) => {
    px[i] = hx + x * c - y * s;
    py[i] = hy + x * s + y * c;
  };
  const low = (i: number, x: number, y: number) => {
    px[i] = bx + x;
    py[i] = by + y;
  };
  const midX = (bx + hx) / 2;
  const midY = (by + hy) / 2 + 2;
  low(0, 0, 14);
  low(1, -16, 9.5);
  low(2, -25, -4);
  px[3] = midX - 27.5; py[3] = midY;
  head(4, -26.5, -7);
  head(5, -19, -25);
  head(6, 1, -33);
  head(7, 20, -24);
  head(8, 26.5, -6);
  px[9] = midX + 27.5; py[9] = midY;
  low(10, 25, -4);
  low(11, 16, 9.5);
}

function rollPath(g: G): void {
  g.moveTo(px[0]!, py[0]!);
  for (let i = 0; i < PTS; i++) {
    const a = (i + PTS - 1) % PTS;
    const b = (i + 1) % PTS;
    const d = (i + 2) % PTS;
    g.bezierCurveTo(
      px[i]! + (px[b]! - px[a]!) / 6, py[i]! + (py[b]! - py[a]!) / 6,
      px[b]! - (px[d]! - px[i]!) / 6, py[b]! - (py[d]! - py[i]!) / 6,
      px[b]!, py[b]!,
    );
  }
  g.closePath();
}

/** Coriander leaf, stem end at the origin, pointing up. */
function leafPath(g: G, s: number): void {
  g.moveTo(0, 0);
  g.bezierCurveTo(-s * 0.5, s * 0.25, -s * 1.25, -s * 0.1, -s * 0.95, -s * 0.72);
  g.bezierCurveTo(-s * 1.05, -s * 1.3, -s * 0.5, -s * 1.35, -s * 0.38, -s * 1.15);
  g.bezierCurveTo(-s * 0.4, -s * 1.85, s * 0.4, -s * 1.85, s * 0.38, -s * 1.15);
  g.bezierCurveTo(s * 0.5, -s * 1.35, s * 1.05, -s * 1.3, s * 0.95, -s * 0.72);
  g.bezierCurveTo(s * 1.25, -s * 0.1, s * 0.5, s * 0.25, 0, 0);
}

function boot(p: Pen, x: number, y: number, rot: number): void {
  p.at(x, y, rot, () => {
    p.shape(C.red, (g) => {
      g.moveTo(-6.5, -9);
      g.lineTo(5, -9);
      g.quadraticCurveTo(5, -5, 9, -4.5);
      g.quadraticCurveTo(14, -3, 13, 1);
      g.quadraticCurveTo(12.5, 3, 10, 3);
      g.lineTo(-5, 3);
      g.quadraticCurveTo(-8, 3, -8, 0);
      g.closePath();
    }, 4);
    p.detail((g) => {
      g.strokeStyle = '#FFB9C6';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(-5, -5.6); g.lineTo(3, -5.6);
      g.stroke();
    });
  });
}

// ---------------------------------------------------------------- face

function line(g: G, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.stroke();
}

const EL = -8;
const ER = 16;

/** Huge glossy eye. `cut` lowers a slanted upper lid (0 = wide open). */
function eye(g: G, x: number, w: number, h: number, cut: number, slant: number, wet: number): void {
  const y = -1;
  g.save();
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, TAU);
  g.fillStyle = C.ink;
  g.fill();
  g.clip();
  g.fillStyle = '#F0702E';
  g.beginPath();
  g.ellipse(x, y + h * 0.62, w * 0.78, h * 0.42, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x - w * 0.24, y - h * 0.3 + wet, w * 0.47, 0, TAU);
  g.arc(x + w * 0.46, y + h * 0.36 - wet, w * 0.23, 0, TAU);
  g.fill();
  if (cut > 0) {
    g.fillStyle = CRUST;
    g.beginPath();
    g.moveTo(x - w - 2, y - h - 6);
    g.lineTo(x + w + 2, y - h - 6);
    g.lineTo(x + w + 2, y - h + cut + slant);
    g.lineTo(x - w - 2, y - h + cut - slant);
    g.fill();
  }
  g.restore();
}

function spiral(g: G, x: number, y: number, r0: number, r1: number, a: number, turns: number, squash = 1): void {
  g.beginPath();
  const n = Math.ceil(turns * 10);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const rad = r0 + (r1 - r0) * k;
    const b = a + k * turns * TAU;
    g.lineTo(x + Math.cos(b) * rad, y + Math.sin(b) * rad * squash);
  }
}

/** Laughing mouth, wider on top, with an upper row of teeth and a tongue. */
function laugh(g: G, x: number, y: number, w: number, h: number, tilt: number): void {
  const lips = () => {
    g.beginPath();
    g.moveTo(x - w, y + tilt);
    g.quadraticCurveTo(x, y + h * 0.16, x + w, y - tilt);
    g.bezierCurveTo(x + w * 0.95, y + h * 1.25, x - w * 0.95, y + h * 1.4, x - w, y + tilt);
    g.closePath();
  };
  lips();
  g.fillStyle = MAW;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = TONGUE;
  g.beginPath();
  g.ellipse(x, y + h * 1.02, w * 0.6, h * 0.36, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(x - w * 0.42, y - 3, w * 0.62, h * 0.3 + 3);
  g.restore();
  lips();
  g.stroke();
}

function tear(g: G, x: number, y: number, s: number): void {
  g.fillStyle = C.blue;
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(x, y - s * 1.6);
  g.bezierCurveTo(x + s * 1.3, y, x + s, y + s, x, y + s);
  g.bezierCurveTo(x - s, y + s, x - s * 1.3, y, x, y - s * 1.6);
  g.fill();
  g.stroke();
}

/** Thick crusty brows: outer and inner end heights of each. */
function brows(g: G, l0: number, l1: number, r0: number, r1: number): void {
  g.strokeStyle = BAKED;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(EL - 5.5, l0); g.lineTo(EL + 5, l1);
  g.moveTo(ER - 5, r0); g.lineTo(ER + 5, r1);
  g.stroke();
  g.strokeStyle = C.ink;
}

function face(g: G, r: Rig): void {
  const { t, mood } = r;
  g.fillStyle = '#FF6B78';
  g.beginPath();
  g.ellipse(-17, 13, 6, 4.4, 0, 0, TAU);
  g.ellipse(22, 13, 4.2, 4.4, 0, 0, TAU);
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3.6;

  switch (mood) {
    case 'blink':
      line(g, EL - 8, 0, EL, 8, EL + 8, 0);
      line(g, ER - 7, 0, ER, 8, ER + 7, 0);
      brows(g, -14, -16, -16, -14);
      break;
    case 'atk':
      eye(g, EL, 8.8, 11, 7, 3.6, 0);
      eye(g, ER, 8, 11, 7, -3.6, 0);
      brows(g, -13, -6, -6, -13);
      break;
    case 'hurt':
      g.lineWidth = 4.2;
      g.beginPath();
      g.moveTo(EL - 8, -8); g.lineTo(EL + 6, -0.5); g.lineTo(EL - 8, 7);
      g.moveTo(ER + 7, -8); g.lineTo(ER - 6, -0.5); g.lineTo(ER + 7, 7);
      g.stroke();
      brows(g, -13, -18, -18, -13);
      break;
    case 'dizzy':
      g.fillStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(EL, -1, 10, 0, TAU);
      g.moveTo(ER + 9, -1);
      g.arc(ER, -1, 9, 0, TAU);
      g.fill();
      g.stroke();
      g.lineWidth = 2.6;
      spiral(g, EL, -1, 0.5, 6.8, t * 7, 1.8);
      g.stroke();
      spiral(g, ER, -1, 0.5, 6, t * 7 + 2, 1.8);
      g.stroke();
      brows(g, -18, -15, -19, -15);
      break;
    case 'win':
      g.lineWidth = 4.4;
      line(g, EL - 8, 4, EL, -13, EL + 8, 4);
      line(g, ER - 7, 4, ER, -13, ER + 7, 4);
      brows(g, -16, -18, -18, -16);
      break;
    case 'sad': {
      const wet = Math.sin(t * 9) * 0.7;
      eye(g, EL, 8.8, 10.5, 0, 0, wet);
      eye(g, ER, 8, 10.5, 0, 0, wet);
      brows(g, -12.5, -18, -18, -12.5);
      break;
    }
    default:
      eye(g, EL, 8.8, 11, 0, 0, 0);
      eye(g, ER, 8, 11, 0, 0, 0);
      brows(g, -15.5, -18, -19, -17);
  }

  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  switch (mood) {
    case 'win':
      laugh(g, 4.5, 8, 11.5, 13, 0);
      break;
    case 'atk': // gritted teeth
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(-4.5, 12);
      g.quadraticCurveTo(4, 15, 13, 10);
      g.quadraticCurveTo(15, 17, 9, 18.5);
      g.quadraticCurveTo(-5, 21.5, -4.5, 12);
      g.fill();
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(1.4, 13); g.lineTo(1.4, 19);
      g.moveTo(7.2, 12.6); g.lineTo(7.2, 18.6);
      g.stroke();
      break;
    case 'hurt':
      g.fillStyle = MAW;
      g.beginPath();
      g.ellipse(4, 15, 4.6, 5.4, 0, 0, TAU);
      g.fill();
      g.stroke();
      tear(g, -17, 4, 3.2);
      break;
    case 'dizzy': {
      const w = Math.sin(t * 11) * 1.4;
      g.fillStyle = TONGUE;
      g.beginPath();
      g.moveTo(5, 14); g.lineTo(5, 19); g.quadraticCurveTo(8.5, 23, 11, 19); g.lineTo(11, 13);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-6, 13);
      g.bezierCurveTo(-3, 9 + w, 0, 18 - w, 4, 14); g.bezierCurveTo(7, 10 + w, 11, 17 - w, 14, 12);
      g.stroke();
      break;
    }
    case 'sad': {
      const w = Math.sin(t * 13) * 0.9;
      g.beginPath();
      g.moveTo(-3, 18); g.bezierCurveTo(-1, 11 + w, 3, 14 - w, 4, 13); g.bezierCurveTo(6, 11 + w, 10, 13 - w, 11, 18);
      g.stroke();
      tear(g, EL - 5, 12 + ((t * 1.3) % 1) * 4, 3.2);
      tear(g, ER + 4, 12 + ((t * 1.3 + 0.5) % 1) * 4, 3.2);
      break;
    }
    case 'blink':
      line(g, -4, 11, 4, 18, 12, 9);
      break;
    default:
      laugh(g, 4.5, 11, 7.8, 8.4, 1.4);
  }
}

// ---------------------------------------------------------------- effects

function crumb(g: G, x: number, y: number, s: number, a: number): void {
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const b = a + (i * TAU) / 5;
    const d = s * (i % 2 ? 0.75 : 1.1);
    g.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d);
  }
  g.closePath();
  g.fillStyle = CRUST;
  g.lineWidth = 3.4;
  g.strokeStyle = C.ink;
  g.stroke();
  g.fill();
}

function stick(g: G, x: number, y: number, s: number, a: number): void {
  const dx = Math.cos(a) * s;
  const dy = Math.sin(a) * s;
  g.beginPath();
  g.moveTo(x - dx, y - dy);
  g.lineTo(x + dx, y + dy);
  g.strokeStyle = C.ink;
  g.lineWidth = 8;
  g.stroke();
  g.strokeStyle = CARROT;
  g.lineWidth = 4.4;
  g.stroke();
}

function sprig(g: G, x: number, y: number, s: number, a: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  leafPath(g, s);
  g.fillStyle = HERB_L;
  g.strokeStyle = C.ink;
  g.lineWidth = 3.4;
  g.stroke();
  g.fill();
  g.restore();
}

/** Bits of the sandwich flying out of the hit circle over an arc of directions. */
function bits(g: G, h: Hit, k: number, n: number, a0: number, a1: number, squash = 1): void {
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
    const d = h.r * (0.72 + 0.55 * k + (i % 2) * 0.12);
    const x = h.x + Math.cos(a) * d;
    const y = h.y + Math.sin(a) * d * squash + k * k * 10;
    const s = 1.2 - k * 0.45;
    if (i % 3 === 1) stick(g, x, y, 5 * s, a + k * 4);
    else if (i % 3 === 2) sprig(g, x, y, 6.5 * s, a + 1.57 + k * 2);
    else crumb(g, x, y, 6 * s, a + k * 5);
  }
}

/** Crunchy swoosh: a fat zigzag running along an arc from a0 to a1. */
function crunch(g: G, x: number, y: number, rad: number, a0: number, a1: number, color: string, squash = 1): void {
  const n = Math.max(4, Math.round((Math.abs(a1 - a0) * rad) / 12));
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const d = rad + (i % 2 ? 6 : -6);
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * squash);
  }
  g.strokeStyle = C.ink;
  g.lineWidth = 11.5;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 6.5;
  g.stroke();
}

/** Little flour clouds rolling away behind the feet. */
function flour(g: G, h: Hit, k: number): void {
  for (let i = 0; i < 4; i++) {
    const q = (k + i * 0.25) % 1;
    const s = 5 + Math.sin(q * Math.PI) * 7;
    g.beginPath();
    g.arc(h.x - 36 - q * h.r, -6 - Math.sin(q * 2.4) * 16 - (i % 2) * 5, s, 0, TAU);
    g.strokeStyle = C.ink;
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
  }
}

/** Comic burst behind a hard knock. */
function pow(g: G, x: number, y: number, s: number, rot: number, fill: string): void {
  if (s < 3) return;
  g.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = rot + (i * Math.PI) / 7;
    const d = i % 2 ? s * 0.58 : s;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3.6;
  g.stroke();
}

/** Tongue of fire hanging down from (x, y). */
function fire(g: G, x: number, y: number, s: number, t: number): void {
  const w = Math.sin(t * 43 + x) * s * 0.3;
  for (const [k, color] of [[1, C.orange], [0.5, C.mung]] as const) {
    const q = s * k;
    g.beginPath();
    g.moveTo(x - q * 0.8, y);
    g.quadraticCurveTo(x - q * 1.1, y + q * 1.1, x + w * k, y + q * 2.6);
    g.quadraticCurveTo(x + q * 1.1, y + q * 1.1, x + q * 0.8, y);
    g.quadraticCurveTo(x, y - q * 0.6, x - q * 0.8, y);
    g.fillStyle = color;
    g.fill();
    if (k < 1) continue;
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.stroke();
  }
}

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  const k = r.hit || 1; // the last frames after the active ticks report 0
  const out = 1 - (1 - k) * (1 - k);
  const { t } = r;
  switch (r.move) {
    case 0: // Gõ đầu: knock knock
      crunch(g, h.x - 4, h.y, h.r * (0.8 + 0.2 * out), -1.1, 1.1, C.mung);
      bits(g, h, out, 4, -1.4, 1.4);
      break;
    case 19: // Gõ nữa: and now properly
      pow(g, h.x + 14, h.y, 27 * (1.15 - out * 0.5), 0.2 + out * 0.4, '#fff');
      crunch(g, h.x - 4, h.y, h.r * (0.95 + 0.25 * out), -1.25, 1.25, C.orange);
      bits(g, h, out, 7, -1.7, 1.7);
      break;
    case 1: // Trượt bơ: on a wave of butter
      g.beginPath();
      g.moveTo(h.x - 92 - out * 14, 1);
      g.quadraticCurveTo(h.x - 50, -9, h.x - 6, -6);
      g.bezierCurveTo(h.x + 14, -5, h.x + 26, -10, h.x + 30 + out * 6, -29);
      g.bezierCurveTo(h.x + 46, -15, h.x + 44, 3, h.x + 26, 6);
      g.bezierCurveTo(h.x, 9, h.x - 50, 7, h.x - 92 - out * 14, 1);
      g.closePath();
      g.strokeStyle = C.ink;
      g.lineWidth = 7;
      g.stroke();
      g.fillStyle = C.mung;
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = 3.4;
      line(g, h.x - 48, -1, h.x - 24, -2, h.x + 2, -0.5);
      for (let i = 0; i < 4; i++) {
        // Drips thrown up by the bow
        const q = (t * 3.2 + i / 4) % 1;
        g.beginPath();
        g.arc(h.x + 28 + q * 26 - (i % 2) * 14, -22 - Math.sin(q * 2.8) * (22 + i * 5), 6.5 * (1 - q * 0.6), 0, TAU);
        g.fillStyle = C.mung;
        g.fill();
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        g.stroke();
      }
      break;
    case 2: // Húc ngò: a faceful of coriander
      crunch(g, h.x, h.y + 6, h.r * (1.05 + 0.15 * out), -2.6, -0.5, HERB_L);
      for (let i = 0; i < 6; i++) {
        const a = -2.75 + i * 0.47;
        const d = h.r * (1 + 0.6 * out);
        if (i % 3 === 2) stick(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 6.5, a + k * 3);
        else sprig(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 9.5 * (1.1 - out * 0.4), a + 1.57 + k * 2);
      }
      break;
    case 3: // Rắc vụn: two handfuls of crumbs skipping over the floor
      for (const s of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
          const far = 0.45 + i * 0.13;
          const q = clamp(out * 1.25 - i * 0.03);
          const x = s * h.r * far * (0.55 + 0.75 * q);
          const y = -4 - Math.abs(Math.sin(q * 4.4 + i * 0.9)) * (30 - i * 2.4);
          if (i === 2) stick(g, x, y, 5.5, i + k * 6);
          else if (i === 5) sprig(g, x, y, 7, s * k * 4);
          else crumb(g, x, y, 7.5 - (i % 3) * 1.6, i + k * 6 * s);
        }
        crunch(g, s * (h.r * (0.72 + 0.3 * out)), 2, 17, s > 0 ? -1.5 : Math.PI + 0.1, s > 0 ? -0.1 : Math.PI + 1.5, C.mung);
      }
      break;
    case 5: { // Lăn bột: flour everywhere
      const a = k * 14;
      flour(g, h, (k * 4) % 1);
      crunch(g, h.x, h.y, h.r * 1.08, a, a + 1.3, '#fff');
      crunch(g, h.x, h.y, h.r * 1.08, a + Math.PI, a + Math.PI + 1.3, C.mung);
      break;
    }
    case 6: // Nướng bật: straight out of the toaster, still burning
      for (const s of [-1, 1]) {
        // Glowing wires on both sides
        g.beginPath();
        for (let i = 0; i < 6; i++) g.lineTo(h.x + s * (h.r * 0.86 + (i % 2 ? 7 : -5)), h.y + 48 - i * 14 - out * 14);
        g.strokeStyle = C.ink;
        g.lineWidth = 11;
        g.stroke();
        g.strokeStyle = s > 0 ? C.red : C.orange;
        g.lineWidth = 6;
        g.stroke();
      }
      for (let i = 0; i < 3; i++) fire(g, (i - 1) * 15, -2 - (i === 1 ? 0 : 6), i === 1 ? 15 : 10, t);
      for (let i = 0; i < 4; i++) {
        const q = (t * 3 + i / 4) % 1;
        crumb(g, (i - 1.5) * 18 * (1 + q * 0.4), 12 + q * 46, 5.5 * (1 - q * 0.5), i + q * 6);
      }
      break;
    case 7: { // Kẹp nhân: the bread itself is drawn with the body
      const x = 46;
      if (h === m.hits[0]) {
        for (const s of [-1, 1]) crunch(g, x, h.y - 2, 55 + out * 8, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5, C.mung);
        return;
      }
      const q = clamp((k - 0.7) / 0.3); // this second half only
      pow(g, x - 6, h.y + 6, 42 * (0.8 + q * 0.4), q * 0.4, C.mung);
      pow(g, x - 6, h.y + 6, 24 * (0.8 + q * 0.4), q * 0.4, '#fff');
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.42;
        const d = 46 + q * 38 + (i % 2) * 10;
        const bx = x - 6 + Math.cos(a) * d;
        const by = h.y + 4 + Math.sin(a) * d;
        if (i % 3 === 0) sprig(g, bx, by, 9.5, a + 1.57 + q);
        else if (i % 3 === 1) stick(g, bx, by, 7.5, a + q * 3);
        else crumb(g, bx, by, 8, a + q * 5);
      }
      break;
    }
    case 11: { // Xoay ổ: a crusty ring round the middle
      const a = t * 16;
      for (let i = 0; i < 2; i++) crunch(g, h.x, h.y + 10, h.r * 1.02, a + i * Math.PI, a + i * Math.PI + 1.9, i ? C.orange : C.mung, 0.4);
      for (let i = 0; i < 6; i++) {
        const b = -a * 0.35 + (i / 6) * TAU;
        const d = h.r * (1.05 + 0.3 * out);
        const x = h.x + Math.cos(b) * d;
        const y = h.y - 2 + Math.sin(b) * d * 0.55;
        if (i % 3 === 1) stick(g, x, y, 6, b);
        else if (i % 3 === 2) sprig(g, x, y, 8, b);
        else crumb(g, x, y, 7, b * 2);
      }
      break;
    }
    case 14: { // Rớt bánh: heels first, crust cracking below
      crunch(g, h.x, h.y - 8, h.r * 1.02, 0.5, 2.64, C.mung);
      crunch(g, h.x, h.y - 2, h.r * 1.28, 0.95, 2.19, C.orange);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const x = h.x + s * (38 + i * 15);
          const y = h.y - 22 - i * 20;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y - 34 + i * 8);
          g.strokeStyle = C.ink;
          g.lineWidth = 10;
          g.stroke();
          g.strokeStyle = i ? CRUST : '#fff';
          g.lineWidth = 4.6;
          g.stroke();
        }
        const q = (t * 3.6 + (s > 0 ? 0.5 : 0)) % 1;
        crumb(g, h.x + s * (30 + q * 14), h.y + 10 - q * 60, 7 * (1 - q * 0.5), q * 6);
      }
      break;
    }
    default:
      bits(g, h, out, 5, -2.6, -0.55);
  }
}

// ---------------------------------------------------------------- props

/** Half a loaf, cut side down, `w` wide each way. */
function half(p: Pen, w: number): void {
  p.shape(HERB_L, (g) => { // lettuce frill
    g.moveTo(-w + 3, -4);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x0 = -w + 3 + ((w * 2 - 6) * i) / n;
      const x1 = -w + 3 + ((w * 2 - 6) * (i + 1)) / n;
      g.quadraticCurveTo((x0 + x1) / 2, 15, x1, 1);
    }
    g.lineTo(w - 3, -5);
    g.closePath();
  }, 4);
  p.shape(CRUST, (g) => {
    g.moveTo(-w, 1);
    g.bezierCurveTo(-w - 7, -16, -w * 0.62, -31, 0, -31);
    g.bezierCurveTo(w * 0.62, -31, w + 7, -16, w, 1);
    g.quadraticCurveTo(0, 5, -w, 1);
    g.closePath();
  });
  p.detail((g) => {
    g.strokeStyle = CRUMB;
    g.lineWidth = 5;
    line(g, -w + 6, -2, 0, 1.4, w - 6, -2);
    g.fillStyle = CRUMB;
    for (let i = -1; i <= 1; i++) {
      const x = i * w * 0.48;
      g.beginPath();
      g.moveTo(x - 9, -11);
      g.quadraticCurveTo(x - 3, -22, x + 11, -23);
      g.quadraticCurveTo(x + 4, -11, x - 9, -11);
      g.fill();
    }
  });
}

/** Little tin toaster with the floor at y = 0. */
function toaster(p: Pen, t: number, hot: number): void {
  p.shape(TIN, (g) => g.roundRect(-37, -40, 74, 38, 11));
  p.shape(C.red, (g) => g.roundRect(35, -31 + hot * 13, 11, 8, 3), 4);
  p.detail((g) => {
    g.fillStyle = TIN_D;
    g.beginPath();
    g.roundRect(-33, -14, 66, 9, 4);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    line(g, -30, -28, -30, -35, -20, -35);
    // Glow through three slots
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.roundRect(i * 17 - 5.5, -31, 11, 13, 4);
      g.fillStyle = Math.sin(t * 40 + i) > -hot ? C.orange : C.mung;
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 2.6;
      g.stroke();
    }
  });
}

// ---------------------------------------------------------------- the sandwich

export const mi: CharArt = {
  main: CRUST,
  accent: HERB_L,
  strike,
  draw(p, r) {
    const { t, run } = r;
    const [bx, by] = r.body;
    const [hx, hy] = r.head;
    const vy = Math.max(-10, Math.min(12, r.vy));
    // Hair lags behind: pressed down on the way up, floating on the way down.
    const bob = vy * -0.55 + Math.sin(t * 3.1) * 0.8 - Math.abs(Math.sin(t * 13)) * run * 3;
    const flow = -run * 7 + Math.sin(t * 2.3) * 1.4;
    setRoll(r);

    // The roll is wide, so the hands sit further out than in the shared poses, and raised
    // arms go round the face.
    const upF = Math.max(0, Math.min(1, (-r.pf[1] - 36) / 20));
    const upB = Math.max(0, Math.min(1, (-r.pb[1] - 36) / 20));
    const ax = r.pf[0] + 8 + upF * Math.max(0, 30 - r.pf[0]) * Math.max(0, Math.min(1, (r.pf[0] + 2) / 12));
    const ay = r.pf[1] + 1;
    const cx = r.pb[0] - 9 - upB * 7;
    const cy = r.pb[1] + 1;

    const frontArm = () => {
      p.tube(CRUST, 9, [[bx + 23, by - 13], [(bx + 24 + ax) / 2 + upF * 14, (by - 13 + ay) / 2 + 2], [ax, ay]]);
      p.shape(CRUST, (g) => g.arc(ax, ay, 7.5, 0, TAU), 4);
    };
    // Wound up behind the head, the front arm must not cross the face.
    const behind = upF > 0 && r.pf[0] < 0;
    if (behind) frontArm();

    // Back arm and both legs tuck in behind the roll.
    p.tube(CRUST_D, 9, [[bx - 22, by - 13], [(bx - 24 + cx) / 2 - upB * 14, (by - 13 + cy) / 2 + 3], [cx, cy]]);
    p.shape(CRUST, (g) => g.arc(cx, cy, 7, 0, TAU), 4);
    p.tube(CRUST_D, 8.5, [[bx - 9, by + 6], [r.fb[0], r.fb[1] - 7]]);
    boot(p, r.fb[0], r.fb[1], (r.fb[1] + 3) * -0.02);
    p.tube(CRUST_D, 8.5, [[bx + 9, by + 6], [r.ff[0], r.ff[1] - 7]]);
    boot(p, r.ff[0], r.ff[1], (r.ff[1] + 3) * 0.02);

    // Hair: a fan of pickles and coriander stuck into the top of the roll.
    p.at(hx, hy, r.headRot, () => {
      p.tube(CARROT, 9, [[9, -24], [16, -38], [27 + flow * 0.6, -42 - bob * 0.8]], 4);
      p.tube(RADISH, 8, [[-6, -26], [-10, -42], [-22 + flow * 0.6, -41 - bob * 0.8]], 4);
      const grow = 1 + (r.move === 2 ? clamp((-r.pf[1] - 25) / 73) * 1.1 : 0);
      p.at(3 + flow * 0.8, -34 - bob, 0.05 + flow * 0.04, () => {
        p.shape(HERB_L, (g) => leafPath(g, 13), 4);
        p.detail((g) => {
          g.strokeStyle = HERB;
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(0, 2); g.lineTo(0, -14);
          g.moveTo(-7, -9); g.lineTo(0, -3); g.lineTo(7, -9);
          g.stroke();
        });
      }, grow);
    });

    // Lettuce frill poking out of the open side.
    p.shape(HERB_L, (g) => {
      let x0 = px[5]! + 4;
      let y0 = py[5]! + 6;
      g.moveTo(x0, y0);
      for (let i = 1; i <= 3; i++) {
        const k = i / 3;
        const x1 = (1 - k) * px[4]! + k * (bx - 24) - Math.sin(k * Math.PI) * 3;
        const y1 = (1 - k) * (py[5]! + 14) + k * (by - 1);
        g.bezierCurveTo(x0 - 11, y0 + 1, x1 - 12, y1 - 2, x1, y1);
        x0 = x1; y0 = y1;
      }
      g.lineTo(bx, by);
      g.closePath();
    }, 4);

    // The roll.
    p.shape(CRUST, rollPath);
    p.detail((g) => {
      g.save();
      g.beginPath();
      rollPath(g);
      g.clip();
      g.strokeStyle = CRUST_D;
      g.lineWidth = 11;
      line(g, bx + 26, by + 10, bx + 33, (by + hy) / 2, px[7]! + 5, py[7]! - 6);
      // The opening with the filling inside, like an unbuttoned jacket.
      const oy = py[4]! + 10;
      g.fillStyle = HAM;
      g.beginPath();
      g.moveTo(px[4]! - 6, oy - 8);
      g.bezierCurveTo(px[4]! + 6, oy + 12, bx - 14, by - 22, bx + 1, by + 6);
      g.lineTo(bx - 40, by + 6);
      g.closePath();
      g.fill();
      g.strokeStyle = CRUMB;
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = HERB;
      g.lineWidth = 7;
      line(g, bx - 30, by - 22, bx - 24, by - 8, bx - 12, by + 4);
      // Scores: three pale slashes.
      g.fillStyle = CRUMB;
      for (let i = 0; i < 3; i++) {
        const x = i === 0 ? hx + 8 : bx + 12 + (i - 1) * 4;
        const y = i === 0 ? hy - 24 : by - 17 + (i - 1) * 9;
        g.beginPath();
        g.moveTo(x - 10, y + 4);
        g.quadraticCurveTo(x - 2, y - 6, x + 12, y - 5);
        g.quadraticCurveTo(x + 3, y + 5, x - 10, y + 4);
        g.fill();
      }
      g.restore();
      g.strokeStyle = C.ink;
      g.lineWidth = 4.5;
      g.beginPath();
      rollPath(g);
      g.stroke();
    });

    // Newspaper wrapper and rubber band.
    p.shape(PAPER, (g) => {
      g.moveTo(bx - 26, by - 6);
      g.lineTo(bx - 14, by);
      g.lineTo(bx - 4, by - 5);
      g.lineTo(bx + 8, by);
      g.lineTo(bx + 26, by - 8);
      g.bezierCurveTo(bx + 25, by + 6, bx + 18, by + 15.5, bx, by + 15.5);
      g.bezierCurveTo(bx - 18, by + 15.5, bx - 25, by + 7, bx - 26, by - 6);
      g.closePath();
    }, 4);
    p.detail((g) => {
      g.strokeStyle = PRINT;
      g.lineWidth = 2.2;
      line(g, bx - 9, by + 1.5, bx - 5, by - 1, bx, by + 1.5);
      line(g, bx + 11, by + 1.5, bx + 16, by - 2.5, bx + 20, by - 1.5);
      line(g, bx - 7, by + 12, bx, by + 10.5, bx + 7, by + 12);
      g.strokeStyle = C.red;
      g.lineWidth = 4;
      line(g, bx - 23, by + 4, bx + 1, by + 10, bx + 23, by + 2.5);
    });

    p.at(hx, hy, r.headRot, () => {
      // Cucumber slice worn like a hair clip.
      p.shape('#DDF5AE', (g) => g.arc(-13, -30, 9.5, 0, TAU), 4);
      p.detail((g) => {
        g.strokeStyle = HERB;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(-13, -30, 6.6, 0, TAU);
        g.stroke();
        face(g, r);
      });
    });

    if (r.move === 4 && !r.armed && r.wind > 0.12 && r.wind < 1) {
      // Three chilies, held like darts
      for (let i = -1; i <= 1; i++) {
        p.at(ax, ay, -0.35 + i * 0.5, () => {
          p.shape(C.red, (g) => {
            g.moveTo(8, -4.5);
            g.bezierCurveTo(20, -7, 28, -3, 33, 4);
            g.bezierCurveTo(24, 5, 14, 7, 8, 4.5);
            g.closePath();
          }, 3.6);
          p.shape(HERB, (g) => g.arc(7, 0, 4, 0, TAU), 3.2);
        });
      }
    }
    if (!behind) frontArm();

    if (r.move === 6) {
      // Waits in a toaster; the toaster stays behind when it goes off.
      const fall = r.wind < 1 ? 0 : r.hit > 0 ? r.hit * 330 : 999;
      if (fall < 130) {
        const jitter = r.wind < 1 ? Math.sin(t * 60) * r.wind * 1.6 : 0;
        const size = Math.min(1, r.wind * 4);
        p.at(jitter, 2 + fall, 0, () => toaster(p, t, r.wind < 1 ? r.wind : 0), size);
      }
    }
    if (r.move === 7 && r.wind > 0.5) {
      // Two halves of a loaf snap shut on whoever stands in front, hold, and spring open.
      const k = clamp((r.pf[0] - 20) / 23);
      const shut = r.wind < 1 ? 0 : r.hit > 0 && r.hit < 0.72 ? 1 : 0;
      const chew = shut ? Math.sin(t * 34) * 2.5 : 0;
      const gap = shut ? 25 + chew : r.wind < 1 ? 46 : 58;
      const size = 0.55 + 0.45 * k;
      if (k > 0.12) {
        p.at(0, -36, -0.2 * k, () => p.at(44, 36 - 46, 0, () => {
          p.at(0, -gap, r.wind < 1 || shut ? -0.05 : -0.3, () => half(p, 41), size);
          p.at(0, gap, r.wind < 1 || shut ? 0.05 : 0.2, () => half(p, 41), size, -size);
        }));
      }
    }
  },
};
