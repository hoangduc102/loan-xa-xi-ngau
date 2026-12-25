// Ú Chôm: a big soft monster made of a rambutan. Head and body are one hairy ball.

import type { Hit } from '../../game/moves.ts';
import { C, INK_W, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const RED = '#F2407A';
const DEEP = '#CB2A64';
const LIGHT = '#FF8CAE';
const LIME = '#B9E24B';
const FLESH = '#FBF5FF';
const RIM = '#FFB9CC';
const MOUTH = '#8A1F4B';
const TONGUE = '#FF86A6';
const CREAM = '#FFF1D6';
const TEAR = '#8ADCF7';

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---- hair ring -------------------------------------------------------------------------------

const R = 38; // ball radius
const N = 15; // hairs in the silhouette
const STEP = TAU / N;
const LONG = [1, 1.15, 0.92, 0.8, 0.72, 0.72, 0.8, 0.95, 1.12, 0.94, 1.1, 1, 1.16, 0.95, 1.12];
// Per hair: valley, control, tip, control (x, y each). The next hair's valley closes it.
const ring = new Float64Array((N + 1) * 8);

/** Hairs fall away from the crown to both sides, hooked at the tip. */
function comb(r: Rig, len: number, bristle: number, droop: number): void {
  const back = -2 - r.run * 7;
  const lag = clamp(-r.vy * 0.55, -7, 7);
  for (let i = 0; i <= N; i++) {
    const n = i % N;
    const a = n * STEP + 0.1;
    const l = len * LONG[n]!;
    const side = Math.cos(a) >= -0.12 ? 1 : -1;
    const sway = Math.sin(r.t * 2.4 + n * 1.7) * 0.035;
    const at = a + sway + side * (0.17 - bristle * 0.13 + droop * (0.12 + 0.2 * Math.abs(Math.cos(a))));
    // The outer side of a hair bulges, the inner side is hollow.
    const h0 = side > 0 ? 1.02 : 0.42;
    const h1 = side > 0 ? 0.42 : 1.02;
    const o = i * 8;
    ring[o] = Math.cos(a - STEP / 2) * R;
    ring[o + 1] = Math.sin(a - STEP / 2) * R;
    ring[o + 2] = Math.cos(a - STEP * 0.26) * (R + l * h0) + back * 0.4;
    ring[o + 3] = Math.sin(a - STEP * 0.26) * (R + l * h0) + lag * 0.4;
    ring[o + 4] = Math.cos(at) * (R + l) + back;
    ring[o + 5] = Math.sin(at) * (R + l) + lag + droop * 4;
    ring[o + 6] = Math.cos(a + STEP * 0.26) * (R + l * h1) + back * 0.4;
    ring[o + 7] = Math.sin(a + STEP * 0.26) * (R + l * h1) + lag * 0.4;
  }
}

function ringPath(g: G): void {
  g.moveTo(ring[0]!, ring[1]!);
  for (let i = 0; i < N; i++) {
    const o = i * 8;
    g.quadraticCurveTo(ring[o + 2]!, ring[o + 3]!, ring[o + 4]!, ring[o + 5]!);
    g.quadraticCurveTo(ring[o + 6]!, ring[o + 7]!, ring[o + 8]!, ring[o + 9]!);
  }
  g.closePath();
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const quad = (a: number, b: number, c: number, k: number) => mix(mix(a, b, k), mix(b, c, k), k);

/** The same silhouette with the hairs cut short, so the lime underneath shows as tips. */
function skinPath(g: G): void {
  const k = 0.4;
  g.moveTo(ring[0]!, ring[1]!);
  for (let i = 0; i < N; i++) {
    const o = i * 8;
    const v = (n: number) => ring[o + n]!;
    g.quadraticCurveTo(mix(v(0), v(2), k), mix(v(1), v(3), k), quad(v(0), v(2), v(4), k), quad(v(1), v(3), v(5), k));
    g.lineTo(quad(v(4), v(6), v(8), 1 - k), quad(v(5), v(7), v(9), 1 - k));
    g.quadraticCurveTo(mix(v(6), v(8), 1 - k), mix(v(7), v(9), 1 - k), v(8), v(9));
  }
  g.closePath();
}

/** One loose curved hair with a lime tip, pointing along `a`. */
function hair(g: G, x: number, y: number, a: number, len: number, w: number, ink: number, rooted = false): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -w);
  g.quadraticCurveTo(len * 0.6, -w, len, w * 0.5);
  g.quadraticCurveTo(len * 0.45, w * 1.1, 0, w);
  if (!rooted) g.quadraticCurveTo(-w, 0, 0, -w);
  g.fillStyle = RED;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = ink;
  g.stroke();
  g.beginPath();
  g.moveTo(len * 0.5, -w * 0.62);
  g.quadraticCurveTo(len * 0.8, -w * 0.3, len, w * 0.5);
  g.quadraticCurveTo(len * 0.72, w * 0.8, len * 0.5, w * 0.86);
  g.closePath();
  g.fillStyle = LIME;
  g.fill();
  g.restore();
}

// ---- face ------------------------------------------------------------------------------------

const EYES = [[-6.5, 1, 1], [24.5, 1, 0.9]] as const; // x, y, width: the far eye is a bit narrower

function stroke(g: G, w: number, path: () => void, color: string = C.ink): void {
  g.beginPath();
  path();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

function blob(g: G, color: string, x: number, y: number, rx: number, ry = rx, rot = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fillStyle = color;
  g.fill();
}

function drop(g: G, x: number, y: number, s: number, rot = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.moveTo(0, -s * 1.7);
  g.quadraticCurveTo(s * 1.1, -s * 0.2, s, s * 0.3);
  g.arc(0, s * 0.3, s, 0, Math.PI);
  g.quadraticCurveTo(-s * 1.1, -s * 0.2, 0, -s * 1.7);
  g.fillStyle = TEAR;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

/** The crooked snaggletooth, hanging from (x, y). */
function tooth(g: G, x: number, y: number, s = 1): void {
  g.beginPath();
  g.moveTo(x - 4 * s, y - 0.8);
  g.quadraticCurveTo(x - 2 * s, y + 7 * s, x + 1.8 * s, y + 7.4 * s);
  g.quadraticCurveTo(x + 4 * s, y + 5 * s, x + 3.6 * s, y - 1.6);
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 2.4;
  g.stroke();
}

function openMouth(g: G, x: number, y: number, w: number, h: number): void {
  const path = () => {
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y + h * 0.22, x + w, y - 1);
    g.bezierCurveTo(x + w * 1.05, y + h * 1.25, x - w * 1.05, y + h * 1.4, x - w, y);
    g.closePath();
  };
  path();
  g.fillStyle = MOUTH;
  g.fill();
  g.save();
  g.clip();
  blob(g, TONGUE, x - 1, y + h * 1.02, w * 0.62, h * 0.42);
  g.restore();
  path();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.stroke();
}

function sparkle(g: G, x: number, y: number, wx: number, big: number): void {
  blob(g, C.ink, x, y, 10 * wx, 11.4);
  blob(g, '#B4447F', x + 0.4, y + 5.4, 6.4 * wx, 4.2);
  blob(g, '#fff', x - 3 * wx, y - 4.2, 4 * big, 4.5 * big, 0.3);
  blob(g, '#fff', x + 3.8 * wx, y + 3.4, 2 * big);
}

function face(g: G, r: Rig): void {
  const { t, mood } = r;
  g.lineCap = g.lineJoin = 'round';
  const burp = r.pose === 'boo';
  const puffed = burp && r.wind < 1;
  const relief = burp && r.wind >= 1 && r.hit === 0;

  // Cheeks
  const c = puffed ? 1.5 + r.charge * 0.7 : 1;
  blob(g, '#FF9DBB', -11, 13.5, 6 * c, 4 * c);
  blob(g, '#FF9DBB', 29.5, 13, 4.8 * c, 3.9 * c);

  // Brows
  const brow = (dy: number, tilt: number, w: number) => {
    for (const s of [-1, 1]) {
      const x = 9 + s * 13.5;
      stroke(g, w, () => {
        g.moveTo(x - s * 5, -12 + dy + tilt);
        g.quadraticCurveTo(x + s * 1, -13.4 + dy - Math.abs(tilt) * 0.2, x + s * 5.5, -12 + dy - tilt);
      });
    }
  };

  switch (relief ? 'blink' : mood) {
    case 'idle':
      brow(-1, 0.6, 2.8);
      for (const [x, y, w] of EYES) sparkle(g, x, y, w, 1);
      stroke(g, 3, () => { g.moveTo(-3, 13); g.quadraticCurveTo(9, 23, 21, 12.5); });
      tooth(g, 14.5, 16.6);
      break;
    case 'blink':
      brow(-0.5, 0.6, 2.8);
      for (const [x, y] of EYES) stroke(g, 3.4, () => { g.moveTo(x - 7, y + 1); g.quadraticCurveTo(x, y + 8, x + 7, y + 1); });
      stroke(g, 3, () => { g.moveTo(-3, 13); g.quadraticCurveTo(9, 23, 21, 12.5); });
      tooth(g, 14.5, 16.6);
      break;
    case 'atk':
      if (burp) {
        // Cheeks full of gas, then a huge round burp.
        for (const [x, y] of EYES) {
          const s = x < 9 ? 1 : -1;
          stroke(g, 3.6, () => { g.moveTo(x - s * 6, y - 5); g.lineTo(x + s * 5, y); g.lineTo(x - s * 6, y + 4); });
        }
        if (puffed) {
          stroke(g, 3, () => { g.moveTo(5, 13); g.quadraticCurveTo(9, 10, 9, 14); g.quadraticCurveTo(9, 19, 13.5, 15); });
          // Held back for longer, it starts to leak.
          for (let i = 0; i < 3 && r.charge > 0.1; i++) {
            const q = (t * 2.2 + i / 3) % 1;
            const s = (4 + r.charge * 5) * Math.sin(q * Math.PI);
            cloud(g, 18 + q * 22, 14 - q * 20 + i * 5, s, i % 2 ? '#C4EA63' : '#FFA3BF', i % 2 ? '#E9FAB4' : '#FFD3E0', i);
          }
        } else {
          blob(g, C.ink, 13, 14.5, 12.5, 11.5);
          blob(g, MOUTH, 13, 14.5, 9.6, 8.6);
          blob(g, TONGUE, 12, 19.5, 6, 3.4);
          tooth(g, 17.5, 5.6, 0.9);
        }
        break;
      }
      for (const [x, y, w] of EYES) {
        const near = x < 9;
        g.beginPath();
        if (near) g.ellipse(x, y, 9 * w, 9.6, 0, -0.12, Math.PI + 0.72);
        else g.ellipse(x, y, 9 * w, 9.6, 0, -0.72, Math.PI + 0.12);
        g.closePath();
        g.fillStyle = C.ink;
        g.fill();
        blob(g, '#D8336B', x + 0.4, y + 5, 5.4 * w, 3.2);
        blob(g, '#fff', x + (near ? -2.6 : 2.2), y + 0.4, 2.7);
      }
      brow(4.2, 3.9, 4.4);
      openMouth(g, 9.5, 10.5, 12, 10);
      tooth(g, 16, 11.4, 0.95);
      break;
    case 'hurt':
      for (const [x, y] of EYES) {
        const s = x < 9 ? 1 : -1;
        stroke(g, 4, () => { g.moveTo(x - s * 6, y - 6.5); g.lineTo(x + s * 5.5, y); g.lineTo(x - s * 6, y + 6); });
      }
      openMouth(g, 9.5, 13.5, 7.5, 7);
      tooth(g, 13, 14, 0.75);
      drop(g, -15.5, -8, 3, -0.7);
      drop(g, 33, -8, 3, 0.7);
      break;
    case 'dizzy':
      for (const [x, y, w] of EYES) {
        stroke(g, 2.9, () => {
          for (let i = 0; i <= 22; i++) {
            const a = i * 0.68 + t * 7 * (x < 9 ? 1 : -1);
            const d = 0.6 + i * 0.4;
            if (i) g.lineTo(x + Math.cos(a) * d * w, y + Math.sin(a) * d);
            else g.moveTo(x, y);
          }
        });
      }
      blob(g, C.ink, 14, 19.5, 5.6, 6.4);
      blob(g, TONGUE, 14, 19.8, 3.2, 4);
      stroke(g, 3.2, () => {
        g.moveTo(-3, 15);
        g.quadraticCurveTo(0, 10.5, 3, 14.5);
        g.quadraticCurveTo(6, 18.5, 10, 14.5);
        g.quadraticCurveTo(14, 10.5, 21, 15);
      });
      break;
    case 'win':
      brow(-2.5, 0.8, 2.8);
      for (const [x, y] of EYES) stroke(g, 4, () => { g.moveTo(x - 7, y + 4); g.quadraticCurveTo(x, y - 9.5, x + 7, y + 4); });
      openMouth(g, 9.5, 9.5, 13, 12);
      tooth(g, 16.5, 10.6);
      break;
    case 'sad': {
      const q = Math.sin(t * 9) * 0.7;
      brow(-0.5, -2.6, 3);
      for (const [x, y, w] of EYES) {
        sparkle(g, x, y + 1, w, 1.12);
        g.beginPath();
        g.ellipse(x, y + 1, 8.8 * w, 10, 0, 0.45, Math.PI - 0.45);
        g.closePath();
        g.fillStyle = TEAR;
        g.fill();
      }
      stroke(g, 3, () => {
        g.moveTo(1, 19 + q);
        g.quadraticCurveTo(4, 13, 9, 15.5 - q);
        g.quadraticCurveTo(14, 13, 18, 19 + q);
      });
      tooth(g, 13.5, 15.4, 0.7);
      const fall = (t * 0.7) % 1;
      drop(g, -8, 13 + fall * 9, 3.2 * (1 - fall * 0.3));
      break;
    }
  }
}

function patch(g: G, k: number): void {
  // Peeled window, dipping between the eyes.
  const x = (v: number) => 9 + (v - 9) * k;
  const y = (v: number) => 2 + (v - 2) * k;
  g.moveTo(x(9), y(-18));
  g.bezierCurveTo(x(16), y(-26), x(37.5), y(-23), x(38), y(1));
  g.bezierCurveTo(x(37.5), y(21), x(25), y(28.5), x(9), y(28.5));
  g.bezierCurveTo(x(-12), y(28.5), x(-24), y(19), x(-24), y(1));
  g.bezierCurveTo(x(-23.5), y(-23), x(0), y(-27), x(9), y(-18));
  g.closePath();
}

// ---- limbs -----------------------------------------------------------------------------------

function foot(p: Pen, x: number, y: number, far: boolean): void {
  p.at(x, y, 0, () => {
    p.shape(far ? DEEP : RED, (g) => {
      g.moveTo(-13, -4);
      g.bezierCurveTo(-13, -17, 11, -18, 15, -6);
      g.bezierCurveTo(18, 3, 12, 3, 6, 3);
      g.lineTo(-7, 3);
      g.quadraticCurveTo(-13, 3, -13, -4);
    });
    p.detail((g) => {
      g.strokeStyle = C.ink;
      g.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(1.6 + i * 5.6, -1.6 - i * 0.9, 3.3, 3.9, 0.15, 0, TAU);
        g.fillStyle = CREAM;
        g.fill();
        g.stroke();
      }
    });
  });
}

function arm(p: Pen, sx: number, sy: number, ex: number, ey: number, x: number, y: number, far: boolean): void {
  const color = far ? DEEP : RED;
  p.tube(color, 16, [[sx, sy], [ex, ey], [x, y]]);
  p.at(x, y, Math.atan2(y - ey, x - ex), () => {
    p.shape(color, (g) => g.ellipse(1, 0, 9.4, 10, 0, 0, TAU));
    p.detail((g) => {
      // Hide the seam at the wrist, then three cream claws.
      blob(g, color, -5, 0, 5.4);
      g.strokeStyle = C.ink;
      g.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.ellipse(9.6 - Math.abs(i) * 2, i * 5.6, 3.5, 2.5, i * 0.5, 0, TAU);
        g.fillStyle = CREAM;
        g.fill();
        g.stroke();
      }
    });
  });
}

// Inner tufts: x, y, direction.
const TUFTS = [[-28, -12, 3.5], [-31, 7, 3.1], [-22, 23, 2.5], [-13, -27, 4.2], [3, 31, 1.8]] as const;

/** Move numbers, see `Rig.move`. */
const SLAP = 0, BUMP = 1, FLUFF = 2, STOMP = 3, BURP = 4, HUG = 5, HOP = 6, ROLL = 7, SPIKES = 9, SPREAD = 11, SQUASH = 14, UPPERCUT = 19;

function draw(p: Pen, r: Rig): void {
  if (r.pose === 'dash') {
    // The shared pose dives head first; a belly bump stays upright and leads with the tummy.
    const k = clamp((r.pb[0] + 18) / 52);
    const to = (a: number, b: number) => a + (b - a) * k;
    const up: Rig = {
      ...r,
      ff: [to(r.ff[0], 14), to(r.ff[1], -5)],
      fb: [to(r.fb[0], -13), to(r.fb[1], -2)],
      pf: [to(r.pf[0], 26), to(r.pf[1], -52)],
      pb: [to(r.pb[0], -26), to(r.pb[1], -52)],
    };
    p.at(0, -36 - 2 * k, -0.62 * k, () => p.at(0, 36, 0, () => ball(p, up)));
  } else if (r.move === HUG && r.hit > 0.4) {
    // Heaves the victim up, then throws the whole belly after them.
    const down = clamp((r.hit - 0.74) / 0.08);
    const a = -0.3 * clamp((r.hit - 0.52) / 0.16) * (1 - down) + 0.24 * down;
    p.at(0, 0, a, () => ball(p, r));
  } else ball(p, r);
}

function ball(p: Pen, r: Rig): void {
  const { t, mood, head, body } = r;
  const rolling = r.pose === 'roll' && r.wind >= 1 && r.hit > 0;
  const striking = r.hit > 0;

  // The ball sits between body and head and stretches along the line that joins them.
  const dx = head[0] - body[0];
  const dy = head[1] - body[1];
  const tall = clamp(Math.hypot(dx, dy) / 34, 0.85, 1.15);
  const sy = 0.5 + tall * 0.5;
  const sx = (1.5 - tall * 0.5) * (1 + r.charge * 0.07);
  const cx = rolling ? 0 : body[0] + dx * 0.85;
  const cy = rolling ? -38 : body[1] + dy * 0.86;
  const rot = rolling ? 0 : Math.atan2(dx - 2, -dy) * 0.5 + r.headRot;

  const bristle = mood === 'atk' ? (striking ? 1 : 0.35 + r.wind * 0.25) : mood === 'hurt' ? 0.55 : 0;
  const droop = mood === 'sad' ? 1 : mood === 'dizzy' ? 0.45 : 0;
  // The moves made of hair push it out further, just before it flies.
  const fluffed = r.move === SPIKES || r.move === FLUFF || r.move === SPREAD ? clamp((r.wind - 0.6) * 2.5) * (r.wind < 1 || striking ? 1 : 0.4) : 0;
  comb(r, 17 + bristle * 8 - droop + fluffed * 9, bristle, droop);

  // Hands are pushed outwards, clear of the wide ball, and hang lower at rest.
  const wide = (y: number) => 20 + 9 * clamp(1 - Math.abs(y + 56) / 26);
  const low = (y: number) => 8 * clamp((y + 48) / 20);
  // With the hammer the grip must stay on r.pf.
  let fx = r.pf[0] + (r.armed ? 0 : wide(r.pf[1]));
  let fy = r.pf[1] + (r.armed ? 0 : low(r.pf[1]));
  const bx = r.pb[0] - wide(r.pb[1]);
  const by = r.pb[1] + low(r.pb[1]);
  if (r.move === UPPERCUT && r.wind < 1 && !r.armed) {
    // Swings up from below instead of across the eyes.
    const k = clamp((20 - r.pf[0]) / 40);
    fx += (16 - fx) * k;
    fy += (-2 - fy) * k;
  }

  // For the bear hug the far arm reaches around in front as well.
  const wrap = r.move === HUG ? clamp((r.pb[0] + 4) / 34) : 0;
  if (wrap > 0.2) arm(p, cx + 24, cy - 8, cx + 44, cy - 22 * wrap, cx + 38 + 28 * wrap, cy - 14 + 2 * wrap, true);
  else arm(p, cx - 31, cy + 23, Math.min(cx - 38, (cx - 34 + bx) / 2) - Math.max(0, -by - 50) * 0.3, (cy + 23 + by) / 2 + 3, bx, by, true);
  p.at(cx, cy, rot, () => {
    // Stem and leaf
    const lean = Math.sin(t * 2.1) * 0.1 - r.run * 0.35 + clamp(r.vy * 0.03, -0.35, 0.35);
    p.at(2, -R + 2, lean, () => {
      p.tube(C.brown, 9, [[0, 0], [0, -10], [3, -17]]);
      p.at(2, -13, -0.35 + lean * 1.4 + droop * 0.5, () => {
        p.shape('#6CC04F', (g) => {
          g.moveTo(0, 0);
          g.bezierCurveTo(6, -13, 19, -13, 27, -4);
          g.bezierCurveTo(19, 6, 8, 7, 0, 0);
        }, 4);
        p.detail((g) => stroke(g, 2, () => { g.moveTo(5, -1); g.quadraticCurveTo(12, -4, 20, -3.6); }, '#3F8F45'));
      });
    });

    p.shape(LIME, ringPath);
    p.detail((g) => {
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      skinPath(g);
      g.fillStyle = RED;
      g.fill();
      // Shade on the lower back, light on the crown.
      g.beginPath();
      g.arc(0, 0, R - 1, 0.55, Math.PI + 0.35);
      g.quadraticCurveTo(-20, 26, Math.cos(0.55) * (R - 1), Math.sin(0.55) * (R - 1));
      g.fillStyle = DEEP;
      g.fill();
      blob(g, LIGHT, -15, -25, 9, 4.6, -0.55);
      g.beginPath();
      ringPath(g);
      g.strokeStyle = C.ink;
      g.lineWidth = INK_W;
      g.stroke();
      for (const [x, y, a] of TUFTS) {
        const down = Math.sin(a - Math.PI / 2) * -0.6 * droop;
        hair(g, x, y, a + down + Math.sin(t * 2.4 + x) * 0.08, 12 + bristle * 5, 4.6, 2.6, true);
      }
    });

    p.shape(RIM, (g) => patch(g, 1), 4);
    p.detail((g) => {
      g.beginPath();
      patch(g, 0.9);
      g.fillStyle = FLESH;
      g.fill();
      // Forelock hanging into the dip between the eyes.
      const s = Math.sin(t * 2.4) * 0.06 - r.run * 0.15;
      hair(g, 4, -25, 1.95 + s, 11, 4.4, 2.8, true);
      hair(g, 15, -25, 1.35 + s, 12.5, 4.6, 2.8, true);
      face(g, r);
    });
  }, sx, sy);

  foot(p, r.fb[0] * 1.35 - 4, r.fb[1], true);
  foot(p, r.ff[0] * 1.35 + 2, r.ff[1], false);
  arm(p, cx + 34, cy + 24, Math.max(cx + 41, (cx + 36 + fx) / 2) + Math.max(0, -fy - 50) * 0.35, (cy + 24 + fy) / 2 + 3, fx, fy, false);
}

// ---- strike effects --------------------------------------------------------------------------

/** Tapered arc centred on (x, y). */
function swoosh(g: G, x: number, y: number, rad: number, a0: number, a1: number, thick: number, fill: string): void {
  if (thick < 0.6) return;
  const am = (a0 + a1) / 2;
  const x0 = x + Math.cos(a0) * rad, y0 = y + Math.sin(a0) * rad;
  const x1 = x + Math.cos(a1) * rad, y1 = y + Math.sin(a1) * rad;
  g.beginPath();
  g.arc(x, y, rad, a0, a1);
  g.quadraticCurveTo(
    2 * (x + Math.cos(am) * (rad - thick)) - (x0 + x1) / 2,
    2 * (y + Math.sin(am) * (rad - thick)) - (y0 + y1) / 2, x0, y0);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = clamp(thick * 0.42, 1.6, 3.6); // a thin one must not turn into plain ink
  g.stroke();
}

function cloud(g: G, x: number, y: number, s: number, fill: string, light: string, turn: number): void {
  if (s < 2) return;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * TAU;
    g.arc(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.55, s * 0.45, a - 1.25, a + 1.25);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3.4;
  g.stroke();
  blob(g, light, x - s * 0.25, y - s * 0.3, s * 0.34, s * 0.24, -0.4);
}

const out = (k: number) => 1 - (1 - k) * (1 - k);

/** A heart, for the hug. */
function heart(g: G, x: number, y: number, s: number, rot: number): void {
  if (s < 2) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.moveTo(0, s);
  g.bezierCurveTo(-s * 1.7, -s * 0.2, -s * 0.9, -s * 1.3, 0, -s * 0.4);
  g.bezierCurveTo(s * 0.9, -s * 1.3, s * 1.7, -s * 0.2, 0, s);
  g.closePath();
  g.fillStyle = LIGHT;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.stroke();
  g.restore();
}

/** The print of a paw with three claws, slapped on at (x, y). */
function paw(g: G, x: number, y: number, s: number, rot: number): void {
  if (s < 3) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.strokeStyle = C.ink;
  g.lineWidth = 3.4;
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.ellipse(s * (0.86 - Math.abs(i) * 0.16), i * s * 0.62, s * 0.34, s * 0.25, i * 0.5, 0, TAU);
    g.fillStyle = CREAM;
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.ellipse(-s * 0.05, 0, s * 0.6, s * 0.7, 0, 0, TAU);
  g.fillStyle = LIGHT;
  g.fill();
  g.stroke();
  g.restore();
}

/** Shock running along the ground to both sides: crooked cracks, a wave and what it throws up. */
function tremor(g: G, reach: number, k: number, f: number, cracks: boolean): void {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    if (cracks) {
      g.beginPath();
      g.moveTo(14, 0);
      g.lineTo(reach * 0.42, 7);
      g.lineTo(reach * 0.55, 1);
      g.lineTo(reach * 0.95, 9);
      g.lineTo(reach * 0.62, 10);
      g.lineTo(reach * 0.5, 15);
      g.lineTo(18, 6);
      g.closePath();
      g.fillStyle = C.ink;
      g.fill();
    }
    swoosh(g, reach - 24, 0, 27, -Math.PI * 0.62, 0.12, 13 * f, LIME);
    swoosh(g, reach - 42, 0, 19, -Math.PI * 0.62, 0.12, 9 * f, RED);
    cloud(g, reach - 6, -5, 11 * f, C.cream, '#fff', k);
    g.restore();
  }
}

function strike(g: G, r: Rig, h: Hit): void {
  if (r.hit <= 0) return;
  // r.hit runs over all hits of the move; the hug has a second one that starts afresh.
  const thrown = r.move === HUG && h.r > 60;
  const k = r.move === HUG ? (thrown ? clamp((r.hit - 0.8) * 5) : clamp(r.hit * 4)) : r.hit;
  const e = out(k);
  const fade = Math.min(1, (1 - k) * 2.2);
  const f = 0.5 + 0.5 * fade;
  g.globalAlpha *= clamp((1 - k) * 5, 0.3, 1);

  switch (r.move) {
    case BURP: {
      // Six puffs fan out from the mouth.
      for (let i = 5; i >= 0; i--) {
        const far = 0.35 + (i % 3) * 0.32;
        const side = i < 3 ? -1 : 1;
        const d = far * e;
        const x = 26 + d * (h.x + h.r - 48);
        const y = h.y + 4 + side * (6 + d * 21) + Math.sin(i * 2.1) * 5;
        const s = (9 + d * 15) * (0.55 + 0.45 * fade);
        const pink = i % 2 === 0;
        cloud(g, x, y, s, pink ? '#FFA3BF' : '#C4EA63', pink ? '#FFD3E0' : '#E9FAB4', i + k);
      }
      for (let i = 0; i < 3; i++) {
        const a = -0.45 + i * 0.45;
        const d = 34 + e * 66;
        hair(g, 22 + Math.cos(a) * d, h.y + Math.sin(a) * d, a, 13 * (0.4 + 0.6 * fade), 4, 3);
      }
      return;
    }
    case ROLL: {
      // Wind arcs circling the ball, and dust kicked up behind.
      const a = k * TAU * 2;
      for (let i = 0; i < 3; i++) {
        const b = a + (i * TAU) / 3;
        swoosh(g, 0, -38, h.r * 1.42, b, b + 1.15, 9, i % 2 ? LIME : '#FFD0DE');
      }
      for (let i = 0; i < 2; i++) {
        const q = (k * 4 + i * 0.5) % 1;
        cloud(g, -36 - q * 26, -5 - q * 12, 11 * (1 - q * 0.7), C.cream, '#fff', i);
      }
      return;
    }
    case SLAP: {
      // Three claws rake down in front.
      for (let i = 0; i < 3; i++) {
        const a = 0.15 + e * 0.5 - i * 0.12;
        swoosh(g, h.x - 44 + i * 17, h.y + 2, 48, a - 1.15 + i * 0.1, a, 9 * f, i === 1 ? LIME : CREAM);
      }
      hair(g, h.x + 20 + e * 14, h.y - 26 - e * 8, -0.7, 14 * f, 4.4, 3);
      hair(g, h.x + 26 + e * 12, h.y + 16 + e * 8, 0.6, 13 * f, 4.2, 3);
      return;
    }
    case UPPERCUT: {
      // The back of the paw comes up from below and leaves its mark.
      swoosh(g, h.x - h.r * 1.05, h.y + 6, h.r * (1.9 + 0.1 * e), -1.05 - e * 0.15, 0.75 - e * 0.35, 17 * f, LIME);
      swoosh(g, h.x - h.r * 1.05, h.y + 6, h.r * 1.45, -0.9 - e * 0.15, 0.7 - e * 0.35, 9 * f, '#FFD0DE');
      paw(g, h.x + 8, h.y - 8 - e * 12, (17 + e * 7) * f, -0.7);
      for (let i = 0; i < 3; i++) {
        const b = -2 + i * 0.62;
        hair(g, h.x + 8 + Math.cos(b) * h.r * (0.8 + 0.5 * e), h.y - 14 + Math.sin(b) * h.r * (0.8 + 0.5 * e), b, 15 * f, 4.6, 3);
      }
      return;
    }
    case BUMP: {
      // Boing: rings that spread off the belly, dust from the heels.
      for (let i = 0; i < 3; i++) {
        const rad = h.r * (1.02 + i * 0.3) + e * 8;
        swoosh(g, h.x, h.y, rad, -0.95 + i * 0.16, 0.95 - i * 0.16, (12 - i * 2.6) * f, [LIME, '#FFD0DE', CREAM][i]!);
      }
      for (let i = 0; i < 3; i++) {
        const q = (k * 2.5 + i / 3) % 1;
        cloud(g, -44 - q * 28, -5 - q * 12, 12 * (1 - q * 0.65), C.cream, '#fff', i);
      }
      return;
    }
    case FLUFF: {
      // A crown of hairs shoots out over the head.
      for (let i = 0; i < 7; i++) {
        const b = -Math.PI / 2 + (i - 3) * 0.42;
        const d = 60 + e * 26 + (i % 2) * 7;
        hair(g, Math.cos(b) * d, -46 + Math.sin(b) * d, b, (i % 2 ? 19 : 24) * f, 6, 3.4);
      }
      swoosh(g, 0, -46, 62 + e * 8, -Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95, 8 * f, '#FFD0DE');
      return;
    }
    case SPREAD: {
      // Spinning like a chestnut: hairs lie along the circle.
      const a = k * 7;
      for (let i = 0; i < 3; i++) {
        const b = a + (i * TAU) / 3;
        swoosh(g, h.x, h.y, h.r * 1.12, b, b + 1.05, 12 * f, i === 1 ? '#FFD0DE' : LIME);
        const c = b + 1.45;
        hair(g, h.x + Math.cos(c) * h.r * 1.05, h.y + Math.sin(c) * h.r * 1.05, c + 1.2, 19 * f, 5.6, 3.2);
      }
      return;
    }
    case SPIKES: {
      // Everything goes off at once, all the way round.
      for (let i = 0; i < 12; i++) {
        const b = (i / 12) * TAU + 0.13;
        const d = 62 + e * 42 + (i % 2) * 8;
        hair(g, h.x + Math.cos(b) * d, h.y + Math.sin(b) * d, b, (i % 2 ? 22 : 30) * f, 7, 3.6);
      }
      for (let i = 0; i < 4; i++) {
        const b = (i / 4) * TAU + 0.5;
        swoosh(g, h.x, h.y, h.r * (0.86 + 0.24 * e), b - 0.42, b + 0.42, 11 * f, i % 2 ? '#FFD0DE' : LIME);
      }
      return;
    }
    case STOMP: {
      tremor(g, h.r * (0.8 + 0.5 * e), k, f, true);
      // Pebbles hop, the foot leaves a ring.
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 32;
        const y = -Math.sin(Math.min(1, k * 1.1) * Math.PI) * (34 + (i % 2) * 14) - 4;
        g.beginPath();
        g.roundRect(x - 5, y - 5, 10, 9, 3.6);
        g.fillStyle = i % 2 ? C.brown : CREAM;
        g.fill();
        g.strokeStyle = C.ink;
        g.lineWidth = 2.8;
        g.stroke();
      }
      return;
    }
    case HUG: {
      if (!thrown) {
        // Two arms' worth of affection closing from above and below
        const gap = 1 - e;
        swoosh(g, h.x - 4, h.y - 10 - gap * 14, 38, -1.9, 0.1, 10 * f, LIME);
        swoosh(g, h.x - 4, h.y + 10 + gap * 14, 38, -0.1, 1.9, 10 * f, '#FFD0DE');
        heart(g, h.x + 34 + e * 8, h.y - 34 - e * 14, 9 * f, 0.3);
        heart(g, h.x + 46 + e * 6, h.y - 8 - e * 10, 6.5 * f, -0.2);
        return;
      }
      tremor(g, h.r * (0.75 + 0.35 * e), k, f, !r.air);
      for (let i = 0; i < 5; i++) {
        const b = -Math.PI / 2 + (i - 2) * 0.5 + 0.2;
        const d = 34 + e * 44;
        hair(g, h.x + 14 + Math.cos(b) * d, -14 + Math.sin(b) * d, b, 17 * f, 5, 3.2);
      }
      return;
    }
    case HOP: {
      // Wobbling rings of air under the behind, one big dent above
      for (let i = 0; i < 3; i++) {
        const w = 34 - i * 8 + Math.sin(k * 14 + i * 2) * 4;
        g.save();
        g.translate(0, 12 + i * 15 + e * 8);
        g.scale(1, 0.32);
        g.beginPath();
        g.arc(0, 0, w, 0, TAU);
        g.restore();
        g.strokeStyle = C.ink;
        g.lineWidth = 9.6 - i;
        g.stroke();
        g.strokeStyle = [LIME, '#FFD0DE', CREAM][i]!;
        g.lineWidth = 4.4 - i * 0.6;
        g.stroke();
      }
      const oy = Math.min(h.y, -90) + 4;
      swoosh(g, h.x, oy, h.r * (0.9 + 0.26 * e), -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05, 14 * f, LIME);
      for (const s of [-1, 1]) hair(g, h.x + s * h.r * (0.9 + 0.3 * e), oy - 16 - e * 12, -Math.PI / 2 + s * 0.9, 15 * f, 4.6, 3);
      return;
    }
    case SQUASH: {
      if (h.r < 50) {
        // Still falling: wind lines over the back.
        for (const x of [-34, 0, 34]) swoosh(g, x, h.y - 84 - (x ? 0 : 10), 17, Math.PI * 1.15, Math.PI * 1.85, 7, '#FFD0DE');
        return;
      }
      const q = clamp((k - 0.46) * 1.9);
      const b = Math.min(1, (1 - q) * 2);
      const reach = h.r * (0.55 + 0.5 * out(q));
      tremor(g, reach, q, 0.4 + 0.6 * b, true);
      for (const s of [-1, 1]) {
        g.save();
        g.scale(s, 1);
        hair(g, reach * 0.8, -26 - out(q) * 26, -0.9, 18 * (0.4 + 0.6 * b), 5.4, 3.2);
        hair(g, reach * 1.02, -18 - out(q) * 12, -0.4, 16 * (0.4 + 0.6 * b), 5, 3.2);
        g.restore();
      }
      return;
    }
  }
}

export const mon: CharArt = { main: RED, accent: LIME, draw, strike };
