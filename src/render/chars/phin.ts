// Phin Đá: a glass of iced milk coffee that never got enough sleep. The glass is head and body in
// one, the metal phin filter is its hat and the striped straw its sword.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const COFFEE = '#C78A55';
const DARK = '#7A4527';
const MILK = '#FFF1D2';
const SWIRL = '#E8BE8B';
const LIMB = '#8F5732';
const LID = '#96592F';
const GLASS = '#DDF3FA';
const GLASS_D = '#9FD5E9';
const ICE = '#EAF9FF';
const METAL = '#E6ECF4';
const METAL_D = '#A9B6CE';
const MINT = '#3FDBA8';
const CHEEK = '#FF8F78';
const MAW = '#6B2340';
const TONGUE = '#FF7F8E';

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far a value of the rig has come from its rest place to the one of the strike. */
const way = (v: number, rest: number, strike: number) => clamp((v - rest) / (strike - rest));
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);

// ---- small drawing helpers -------------------------------------------------------------------

function blob(g: G, color: string, x: number, y: number, rx: number, ry = rx, rot = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fillStyle = color;
  g.fill();
}

function curve(g: G, w: number, color: string, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

function inked(g: G, fill: string, w: number, path: () => void): void {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = w;
  g.stroke();
}

/** Strokes the current path as a fat ribbon with an ink rim. */
function ribbon(g: G, color: string, w: number): void {
  g.strokeStyle = C.ink;
  g.lineWidth = w + 6;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

function drop(g: G, x: number, y: number, s: number, rot: number, color: string): void {
  if (s < 0.8) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  inked(g, color, Math.min(3.2, s * 0.6), () => {
    g.moveTo(0, -s * 1.8);
    g.quadraticCurveTo(s * 1.1, -s * 0.3, s, s * 0.25);
    g.arc(0, s * 0.25, s, 0, Math.PI);
    g.quadraticCurveTo(-s * 1.1, -s * 0.3, 0, -s * 1.8);
  });
  if (s > 3.4) blob(g, '#fff', -s * 0.35, s * 0.1, s * 0.24, s * 0.36);
  g.restore();
}

/** Ice cube, the same one that floats in the glass and flies through the air. */
function cube(g: G, x: number, y: number, s: number, rot: number, ink = 3.2): void {
  if (s < 2) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  inked(g, ICE, ink, () => g.roundRect(-s, -s, s * 2, s * 2, s * 0.45));
  g.fillStyle = GLASS_D;
  g.beginPath();
  g.roundRect(-s * 0.05, s * 0.2, s * 0.7, s * 0.45, s * 0.2);
  g.fill();
  curve(g, s * 0.26, '#fff', -s * 0.55, s * 0.1, -s * 0.6, -s * 0.6, s * 0.1, -s * 0.56);
  g.restore();
}

function sparkle(g: G, x: number, y: number, s: number, fill: string, rot = 0): void {
  if (s < 1.5) return;
  inked(g, fill, 3, () => {
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      const d = i % 2 ? s * 0.46 : s;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
  });
}

/** Straw through the points of `path`: mint with white candy stripes. `flow` runs coffee through it. */
function straw(p: Pen, pts: readonly (readonly [number, number])[], w = 11, flow = 0): void {
  p.tube(MINT, w, pts, 4);
  p.detail((g) => {
    g.beginPath();
    g.moveTo(pts[0]![0], pts[0]![1]);
    if (pts.length === 3) g.quadraticCurveTo(pts[1]![0], pts[1]![1], pts[2]![0], pts[2]![1]);
    else for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]![0], pts[i]![1]);
    g.lineCap = 'butt';
    g.lineWidth = w - 4;
    g.strokeStyle = flow ? DARK : '#fff';
    g.setLineDash([5, 7]);
    g.lineDashOffset = -flow;
    g.stroke();
  });
}

function hand(p: Pen, x: number, y: number): void {
  p.shape(MILK, (g) => g.arc(x, y, 7.6, 0, TAU), 4);
}

function shoe(p: Pen, x: number, y: number, rot: number): void {
  p.at(x, y, rot, () => {
    p.shape(MINT, (g) => {
      g.moveTo(-7.5, -9);
      g.lineTo(4, -9);
      g.quadraticCurveTo(6, -5, 10, -4.6);
      g.quadraticCurveTo(15, -3, 14, 1);
      g.quadraticCurveTo(13.5, 3, 11, 3);
      g.lineTo(-6, 3);
      g.quadraticCurveTo(-9, 3, -9, 0);
      g.closePath();
    }, 4);
    p.detail((g) => curve(g, 3, '#fff', -6, 0.6, 2, 0.8, 11, 0.4));
  });
}

// ---- glass -----------------------------------------------------------------------------------

const TOP = -34; // rim
const WIDE = 33;
const BASE = 27;

function glassPath(g: G): void {
  g.moveTo(-WIDE, TOP);
  g.lineTo(WIDE, TOP);
  g.lineTo(BASE, 21);
  g.quadraticCurveTo(BASE - 1, 29, BASE - 9, 29);
  g.lineTo(9 - BASE, 29);
  g.quadraticCurveTo(1 - BASE, 29, -BASE, 21);
  g.closePath();
}

function innerPath(g: G): void {
  g.moveTo(3 - WIDE, TOP);
  g.lineTo(WIDE - 3, TOP);
  g.lineTo(BASE - 3, 18);
  g.quadraticCurveTo(BASE - 4, 22.5, BASE - 10, 22.5);
  g.lineTo(10 - BASE, 22.5);
  g.quadraticCurveTo(4 - BASE, 22.5, 3 - BASE, 18);
  g.closePath();
}

/** Coffee over condensed milk with ice on top. The surface runs through (0, level) with slope `tilt`. */
function drink(g: G, t: number, level: number, tilt: number, wild: number): void {
  g.save();
  g.beginPath();
  innerPath(g);
  g.clip();
  const y = (x: number) => level + x * tilt;
  const w = Math.sin(t * 3 + 1) * (1.2 + wild * 4);
  const surface = () => {
    g.beginPath();
    g.moveTo(-34, y(-34));
    g.bezierCurveTo(-12, y(-12) - 3 - w, 12, y(12) + 3 + w, 34, y(34));
  };
  surface();
  g.lineTo(34, 30);
  g.lineTo(-34, 30);
  g.fillStyle = COFFEE;
  g.fill();
  for (let i = 0; i < 3; i++) {
    const x = -16 + i * 15.5;
    const bob = Math.sin(t * 2.3 + i * 2.1) * (1.1 + wild * 3);
    cube(g, x, y(x) - 1.5 - (i === 1 ? 2.5 : 0) + bob, 7.4, 0.25 - i * 0.42 + tilt + bob * 0.05, 2.6);
  }
  // The strong coffee on top covers the lower half of the ice.
  surface();
  g.lineTo(34, y(34) + 8);
  g.bezierCurveTo(14, y(14) + 13, -8, y(-8) + 5, -34, y(-34) + 10);
  g.fillStyle = DARK;
  g.fill();
  const m = 12 + Math.sin(t * 1.7) * 0.8;
  const milk = () => {
    g.beginPath();
    g.moveTo(-34, m - tilt * 8);
    g.bezierCurveTo(-18, m - 7 - w, -6, m + 5 + w, 8, m);
    g.bezierCurveTo(16, m - 4, 22, m - 1, 34, m - 3 + tilt * 8);
  };
  milk();
  g.lineTo(34, 30);
  g.lineTo(-34, 30);
  g.fillStyle = MILK;
  g.fill();
  milk();
  g.strokeStyle = SWIRL;
  g.lineWidth = 3.4;
  g.stroke();
  // Bubbles climbing up the side
  for (let i = 0; i < 3; i++) {
    const q = (t * 0.45 + i * 0.37) % 1;
    blob(g, SWIRL, -20 + i * 3 + Math.sin(q * 9 + i) * 1.5, mix(9, y(-18) + 12, q), 1.9);
  }
  g.restore();
}

// ---- face ------------------------------------------------------------------------------------

const EL = -9;
const ER = 18;
const EY = -5;

function mouthOpen(g: G, x: number, y: number, w: number, h: number): void {
  const lips = () => {
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y + h * 0.15, x + w, y - 0.5);
    g.bezierCurveTo(x + w, y + h * 1.3, x - w, y + h * 1.35, x - w, y);
    g.closePath();
  };
  lips();
  g.fillStyle = MAW;
  g.fill();
  g.save();
  g.clip();
  blob(g, TONGUE, x, y + h, w * 0.62, h * 0.4);
  g.restore();
  lips();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.stroke();
}

/** White of the eye with a pupil and a heavy lid; `shut` 0..1 is how far the lid hangs down. */
function eye(g: G, x: number, w: number, h: number, shut: number, slant: number, pupil: number, px: number, py: number): void {
  g.beginPath();
  g.ellipse(x, EY, w, h, 0, 0, TAU);
  g.fillStyle = '#fff';
  g.fill();
  g.save();
  g.clip();
  blob(g, C.ink, x + px, EY + py, pupil, pupil * 1.12);
  blob(g, '#fff', x + px - pupil * 0.32, EY + py - pupil * 0.4, pupil * 0.36);
  if (shut > 0) {
    const y = EY - h + h * 2 * shut;
    g.beginPath();
    g.moveTo(x - w - 3, y - slant);
    g.lineTo(x + w + 3, y + slant);
    g.lineTo(x + w + 3, EY - h - 4);
    g.lineTo(x - w - 3, EY - h - 4);
    g.closePath();
    g.fillStyle = LID;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 3.4;
    g.stroke();
  }
  g.restore();
  g.beginPath();
  g.ellipse(x, EY, w, h, 0, 0, TAU);
  g.strokeStyle = C.ink;
  g.lineWidth = 3.4;
  g.stroke();
}

function face(g: G, r: Rig): void {
  const { t, mood, move } = r;
  const sucking = (move === 9 && r.wind > 0.5) || (move === 7 && r.wind > 0.2);
  g.lineCap = g.lineJoin = 'round';
  blob(g, CHEEK, -15.5, 9, sucking ? 6 : 4.8, sucking ? 5 : 3.2);
  if (!sucking) blob(g, CHEEK, 23, 8.5, 3.4, 3.2);

  if (move === 7 && r.wind < 1) {
    // Blissful first sip.
    for (const x of [EL, ER]) curve(g, 3.8, C.ink, x - 7.5, EY, x, EY + 9, x + 7.5, EY);
    blob(g, C.ink, 10, 9, 3.4);
    return;
  }

  switch (mood) {
    case 'atk': {
      // Wide awake.
      const jump = Math.sin(t * 47) * 0.7;
      eye(g, EL, 11, 12, 0, 0, move === 7 ? 6.6 : 4.4, 1.6 + jump, 0.5);
      eye(g, ER, 10, 11.6, 0, 0, move === 7 ? 6 : 4.2, 1.4 + jump, 0.5);
      if (sucking) {
        blob(g, C.ink, 10, 9.5, 4.4);
        break;
      }
      mouthOpen(g, 6, 9, 9.5, 9);
      g.fillStyle = '#fff';
      g.fillRect(1.5, 9.8, 9, 2.8);
      break;
    }
    case 'blink':
      for (const x of [EL, ER]) curve(g, 4, C.ink, x - 8, EY + 1, x, EY + 7, x + 8, EY + 1);
      curve(g, 3, C.ink, 1, 10.5, 7, 12.5, 13, 8.5);
      break;
    case 'hurt':
      g.strokeStyle = C.ink;
      g.lineWidth = 7.5;
      for (let pass = 0; pass < 2; pass++) {
        g.beginPath();
        g.moveTo(EL - 7, EY - 7); g.lineTo(EL + 6, EY); g.lineTo(EL - 7, EY + 7);
        g.moveTo(ER + 7, EY - 7); g.lineTo(ER - 5, EY); g.lineTo(ER + 7, EY + 7);
        g.stroke();
        g.strokeStyle = '#fff'; // light lines, because the coffee behind them is dark
        g.lineWidth = 2.6;
      }
      mouthOpen(g, 6, 9, 6, 8);
      break;
    case 'dizzy':
      for (const [x, w] of [[EL, 10.5], [ER, 9.6]] as const) {
        inked(g, '#fff', 3.2, () => g.ellipse(x, EY, w, w + 0.6, 0, 0, TAU));
        g.beginPath();
        for (let i = 0; i <= 18; i++) {
          const a = i * 0.7 + t * 7;
          g.lineTo(x + Math.cos(a) * i * 0.4, EY + Math.sin(a) * i * 0.4);
        }
        g.lineWidth = 2.6;
        g.stroke();
      }
      blob(g, C.ink, 9, 14, 4.6, 5.4);
      blob(g, TONGUE, 9, 14.6, 2.6, 3.6);
      curve(g, 3, C.ink, 0, 11, 6, 8.5, 14, 11);
      break;
    case 'win':
      for (const x of [EL, ER]) curve(g, 8, C.ink, x - 7.5, EY + 4, x, EY - 13, x + 7.5, EY + 4);
      for (const x of [EL, ER]) curve(g, 3, '#fff', x - 7.5, EY + 4, x, EY - 13, x + 7.5, EY + 4);
      mouthOpen(g, 6, 7, 10.5, 12);
      break;
    case 'sad': {
      const q = Math.sin(t * 9) * 0.6;
      eye(g, EL, 10, 10.6, 0.26, -3.4, 5.6, 1, 2 + q);
      eye(g, ER, 9.2, 10.4, 0.26, 3.4, 5.2, 1, 2 + q);
      curve(g, 3, C.ink, 0, 13.5, 6, 7.5 + q, 12, 13.5);
      const fall = (t * 0.7) % 1;
      drop(g, EL - 5, 7 + fall * 9, 3.3 * (1 - fall * 0.4), 0, C.sky);
      break;
    }
    default:
      // Half asleep and too cool to hide it.
      eye(g, EL, 10, 10.6, 0.45, 0.8, 4.6, 2, 3.6);
      eye(g, ER, 9.2, 10.4, 0.45, -0.8, 4.3, 1.8, 3.6);
      curve(g, 3, C.ink, 0, 10.5, 8, 13, 14, 8.6);
  }
}

// ---- hat -------------------------------------------------------------------------------------

function lid(p: Pen, x: number, y: number, rot: number): void {
  p.at(x, y, rot, () => {
    p.shape(METAL, (g) => g.arc(0, -11.5, 5, 0, TAU), 4);
    p.shape(METAL, (g) => {
      g.moveTo(-22, 1.5);
      g.quadraticCurveTo(-24, -4, -18, -5.5);
      g.bezierCurveTo(-10, -12, 10, -12, 18, -5.5);
      g.quadraticCurveTo(24, -4, 22, 1.5);
      g.closePath();
    }, 4);
    p.detail((g) => {
      curve(g, 2.6, METAL_D, -16, -1.4, 0, 0, 17, -1.4);
      curve(g, 2.6, '#fff', -12, -6, -6, -8.4, 0, -8.4);
    });
  });
}

/** The filter: a cup on a wide saucer. Origin at the rim of the glass. */
function filter(p: Pen): void {
  p.shape(METAL, (g) => {
    g.moveTo(-17, -4);
    g.lineTo(-19.5, -18);
    g.lineTo(19.5, -18);
    g.lineTo(17, -4);
    g.closePath();
  }, 4);
  p.detail((g) => {
    g.fillStyle = METAL_D;
    g.beginPath();
    g.moveTo(17.3, -16); g.lineTo(9, -16); g.lineTo(8, -5); g.lineTo(15.4, -5);
    g.fill();
    curve(g, 3, '#fff', -13.4, -14.5, -13, -10, -12.4, -8);
  });
  p.shape(METAL, (g) => g.roundRect(-38, -5, 76, 9.5, 4.7), 4);
  p.detail((g) => {
    curve(g, 2.6, METAL_D, -32, 1.6, 0, 2.2, 32, 1.6);
    curve(g, 2.4, '#fff', -32, -1.8, -24, -2.2, -14, -2);
  });
}

// ---- the glass on legs -----------------------------------------------------------------------

/** Curly straw from the rim round to its own mouth. */
const LOOP = Array.from({ length: 15 }, (_, i): [number, number] => {
  const k = i / 14;
  const q = 1 - k;
  const b = (a: number, c: number, d: number, e: number) => q * q * q * a + 3 * q * q * k * c + 3 * q * k * k * d + k * k * k * e;
  return [b(21, 60, 72, 11), b(-32, -78, 26, 9)];
});

function cup(p: Pen, r: Rig): void {
  const { t, mood, move, head, body, wind, hit } = r;
  const shake = move === 5 && wind >= 1 && hit > 0.16 && hit < 0.86 ? Math.sin(t * 52) : 0;
  const pour = move === 3 ? way(r.pb[0], -18, -40) : 0;
  const burst = move === 10 ? way(r.pb[1], -25, -66) : 0;
  const lidUp = move === 2 ? way(r.pf[1], -25, -98) : 0;
  const lunge = r.pose === 'aim' ? way(r.pf[0], 20, 46) : 0;
  const hurt = mood === 'hurt' || mood === 'dizzy';

  // The glass stands between body and head and leans along the line that joins them.
  const dx = head[0] - body[0];
  const dy = head[1] - body[1];
  const tall = clamp(-dy / 34, 0.85, 1.12);
  const sx = 1.5 - tall * 0.5;
  const sy = 0.5 + tall * 0.5;
  const rot = Math.atan2(dx - 2, -dy) * 0.7 + r.headRot * 0.6 + pour * 0.78;
  const cx = body[0] + dx * 0.5 + pour * 12;
  const cy = -13 - 28 * sy + pour * 3 + shake * 5;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const px = (x: number, y: number) => cx + x * sx * cos - y * sy * sin;
  const py = (x: number, y: number) => cy + x * sx * sin + y * sy * cos;

  // Hands hang clear of the wide glass. With a found weapon the grip must stay on r.pf.
  const clear = (v: number) => 13 * clamp(1 - (Math.abs(v) - 18) / 26);
  const behind = !r.armed && r.pf[0] < 6 && r.pf[1] < -30; // wound up behind the head
  let fx = r.armed ? r.pf[0] : behind ? r.pf[0] - 16 : r.pf[0] + clear(r.pf[0]);
  let fy = r.pf[1];
  let bx = r.pb[0] > 6 ? r.pb[0] + 4 : r.pb[0] - clear(r.pb[0]);
  let by = r.pb[1];
  if (lidUp) { fx = mix(fx, 47, lidUp); fy = mix(fy, -104, lidUp); }
  if (move === 5) { fy += shake * 9 - 10; by += shake * 9 + 6; }
  if (move === 9) fy = mix(fy, -35, lunge);
  if (move === 7) { fx += 14; fy += 16; }
  if (pour) { fx = mix(fx, 26, pour); fy = mix(fy, -20, pour); by = mix(by, -34, pour); }

  // What the front hand holds.
  const spoon = move === 19;
  const inHand = !r.armed && !lidUp && !(move >= 3 && move <= 5) && move !== 7 && move !== 9 && move !== 10;
  if (!inHand && move !== 7 && move !== 9) {
    // Parked in the glass, behind the filter.
    p.at(cx, cy, rot, () => straw(p, [[17, -20], [30, -56], [47, -63]], 10), sx, sy);
  }

  const frontArm = () => {
    const x0 = px(25, 7);
    const y0 = py(25, 7);
    p.tube(LIMB, 9, [[x0, y0], [(x0 + fx) / 2 + (behind ? -8 : 6), (y0 + fy) / 2 + 6], [fx, fy]]);
    if (inHand && spoon) {
      const a = mix(-0.9, 0.05, wind >= 1 ? 1 : 0) + Math.sin(hit * 9) * 0.5;
      p.at(fx, fy, a, () => {
        p.tube(METAL, 8, [[-13, 0], [34, 0]], 4);
        p.shape(METAL, (g) => g.ellipse(43, 0, 12, 8.5, 0, 0, TAU), 4);
        p.detail((g) => blob(g, METAL_D, 44, 1, 7, 4));
      });
    } else if (inHand) {
      let a = -1.12 + Math.sin(t * 3.1) * 0.05 - r.run * 0.25 + clamp(r.vy * 0.03, -0.4, 0.3);
      if (move === 0) a = wind < 0.65 ? mix(-1.1, 0.1, wind / 0.65) : mix(-1.1, 0.12, lunge || 1);
      else if (move === 1) a = -0.25;
      else if (move === 11 || move === 14) a = mix(-1.1, -0.1, Math.min(1, wind));
      else if (hurt) a = -0.5 + Math.sin(t * 9) * 0.2;
      else if (mood === 'win') a = -1.3 + Math.sin(t * 12) * 0.35;
      const len = move === 0 ? 56 : 45;
      p.at(fx, fy, a, () => straw(p, [[-14, 3], [-8, 0], [len, 0]]));
    } else if (move === 4 && wind < 1 && wind > 0.12) {
      p.at(fx - 3, fy - 13, wind * 2.4, () => {
        p.shape(ICE, (g) => g.roundRect(-12, -12, 24, 24, 6));
        p.detail((g) => cube(g, 0, 0, 10, 0, 0.01));
      }, Math.min(1, wind * 2.4));
    }
    if (move !== 9) hand(p, fx, fy);
  };
  if (behind) frontArm();

  // The liquid stays level while the glass leans, and swings when it is knocked about.
  const wild = hurt ? 1 : Math.abs(shake) * 0.8 + r.run * 0.3 + (move === 11 ? 1 : 0);
  const tilt = clamp(-rot * 0.75 + Math.sin(t * 2.2) * 0.03 + r.run * Math.sin(t * 13) * 0.16
    + (hurt ? 0.12 + Math.sin(t * 17) * 0.34 : 0) + shake * 0.3, -0.62, 0.62);
  let level = -20 + clamp(r.vy * 0.4, -4, 4);
  if (move === 7) level += 5 * wind;
  if (move === 9) level -= 5 * hit;

  // Filter hat, a little late in everything the glass does.
  const hat = () => {
    const boil = (t * 0.36) % 1;
    const rattle = boil > 0.8 ? Math.abs(Math.sin((boil - 0.8) * 47)) * 4.5 : 0;
    const float = clamp(r.vy * 0.5, 0, 7);
    const hatRot = clamp(-tilt * 0.12 - r.run * 0.1, -0.2, 0.2) + (hurt ? -0.2 : 0) - pour * 0.35;
    const foam = move === 6 && wind > 0.5;
    p.at(hurt ? -3 : 0, TOP - float - (hurt || foam ? 7 : 0), hatRot, () => {
      if (foam || burst > 0.15 || lidUp > 0.4) {
        const h = foam ? 9 : 2;
        p.shape(foam ? MILK : DARK, (g) => {
          g.moveTo(-16, -15);
          g.bezierCurveTo(-24, -20 - h, -10, -26 - h, -6, -20 - h * 0.4);
          g.bezierCurveTo(-4, -28 - h, 8, -27 - h, 7, -20 - h * 0.4);
          g.bezierCurveTo(12, -26 - h, 24, -19 - h, 16, -15);
          g.closePath();
        }, 4);
      }
      if (burst > 0.1) {
        // Ultimate: a geyser of coffee with the lid riding on top.
        const h = 46 * burst + Math.sin(t * 30) * 3;
        p.shape(DARK, (g) => {
          g.moveTo(-10, -15);
          g.quadraticCurveTo(-6, -15 - h * 0.6, -13, -20 - h);
          g.bezierCurveTo(-26, -18 - h, -27, -32 - h, -13, -30 - h);
          g.bezierCurveTo(-8, -40 - h, 9, -40 - h, 13, -30 - h);
          g.bezierCurveTo(27, -32 - h, 26, -18 - h, 13, -20 - h);
          g.quadraticCurveTo(6, -15 - h * 0.6, 10, -15);
          g.closePath();
        }, 4);
        p.detail((g) => {
          curve(g, 4, COFFEE, -4, -18, -1, -18 - h * 0.6, -6, -22 - h);
          for (const s of [-1, 1]) drop(g, s * (26 + burst * 6), -16 - h * 0.7, 5, s * 0.6, COFFEE);
        });
        lid(p, 0, -34 - h, Math.sin(t * 21) * 0.2);
      } else if (!lidUp) lid(p, 0, -18 - rattle - float * 0.6 - (hurt ? 6 : 0) - (foam ? 13 : 0) - Math.abs(shake) * 5, rattle * 0.03 + (hurt ? -0.3 : 0));
      filter(p);
      p.detail((g) => {
        // One slow drip from the edge of the saucer
        const q = (t * 0.55) % 1;
        if (!r.pose && !hurt) {
          if (q < 0.45) drop(g, 36, 6 + q * 4, q * 8.4, 0, DARK);
          else drop(g, 36, 8 + (q - 0.45) ** 2 * 190, 3.6 * (1 - (q - 0.45) * 0.9), 0, DARK);
        }
        if (rattle > 1.5) curve(g, 2.6, '#fff', 25, -20, 30, -26, 26, -31);
      });
    });
  };

  // Back arm and legs
  const ax = px(-25, 7);
  const ay = py(-25, 7);
  p.tube(LIMB, 9, [[ax, ay], [(ax + bx) / 2 - 6, (ay + by) / 2 + 5], [bx, by]]);
  // To pour, the hat comes off and goes to the back hand.
  if (pour) p.at(mix(px(0, 0), bx + 2, pour), mix(py(0, 0), by + 24, pour), 0, () => hat());
  hand(p, bx, by);
  p.tube(LIMB, 9.5, [[-9, -16], [r.fb[0] - 1, r.fb[1] - 6]]);
  shoe(p, r.fb[0] - 1, r.fb[1], (r.fb[1] + 3) * -0.02);
  p.tube(LIMB, 9.5, [[9, -16], [r.ff[0] + 1, r.ff[1] - 6]]);
  shoe(p, r.ff[0] + 1, r.ff[1], (r.ff[1] + 3) * 0.02);

  p.at(cx, cy, rot, () => {
    p.shape(GLASS, glassPath);
    p.detail((g) => {
      drink(g, t, level, tilt, wild);
      curve(g, 3.6, GLASS_D, 13 - BASE, 25.8, 0, 26.4, BASE - 13, 25.8);
      g.globalAlpha = 0.85;
      curve(g, 4, '#fff', -22.6, -16, -21.4, -4, -20.4, 7);
      g.globalAlpha = 1;
      face(g, r);
      if (hurt) {
        // Slopping over the edge
        for (let i = 0; i < 3; i++) {
          const q = (t * 1.7 + i / 3) % 1;
          drop(g, (i % 2 ? 1 : -1) * (30 + q * 15), TOP - 2 - Math.sin(q * 2.6) * 15 + q * 18, 4.4 * (1 - q * 0.5), i % 2 ? 0.5 : -0.5, COFFEE);
        }
      }
    });

    if (!pour) hat();
    if (move === 7 && wind > 0.12) {
      straw(p, LOOP, 11, wind < 1 ? t * 60 : 0);
    }
  }, sx, sy);

  if (move === 9 && wind > 0.3) {
    // The straw as a hoover: out of the mouth, far ahead of the hand.
    const x = px(11, 10);
    const y = py(11, 10);
    const len = mix(34, 82, lunge);
    p.at(x, y, 0, () => {
      straw(p, [[0, 0], [len * 0.5, 0], [len, 0]], 12, hit > 0 ? -t * 90 : 0);
      p.shape(MINT, (g) => {
        g.moveTo(len - 4, -5);
        g.quadraticCurveTo(len + 6, -6, len + 11, -13);
        g.lineTo(len + 11, 13);
        g.quadraticCurveTo(len + 6, 6, len - 4, 5);
        g.closePath();
      }, 4);
    });
    fy = y + 1;
  }
  if (move === 9) hand(p, fx, fy);
  if (!behind) frontArm();
  if (lidUp) lid(p, fx + 2, fy + 9, 0.25 * lidUp + Math.sin(t * 20) * 0.05);

  if (move === 7 && hit > 0) {
    // Caffeine arrives.
    p.detail((g) => {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.62;
        const d = 74 + hit * 12;
        sparkle(g, cx + Math.cos(a) * d * 0.86, cy + Math.sin(a) * d, (i % 2 ? 7 : 10) * (1.1 - hit * 0.5), i % 2 ? '#fff' : C.mung, hit);
      }
    });
  }
}

function draw(p: Pen, r: Rig): void {
  const k = r.move === 1 ? clamp((-r.pb[1] - 28) / 54) : 0;
  if (k <= 0) {
    cup(p, r);
    return;
  }
  // The shared pose flies head first. This one surfs on a slab of ice, leaning back.
  const up: Rig = {
    ...r,
    head: [mix(r.head[0], 1, k), mix(r.head[1], -57, k)],
    headRot: r.headRot * (1 - k),
    ff: [mix(r.ff[0], 17, k), mix(r.ff[1], -3, k)],
    fb: [mix(r.fb[0], -13, k), mix(r.fb[1], -3, k)],
    pf: [mix(r.pf[0], 24, k), mix(r.pf[1], -38, k)],
    pb: [mix(r.pb[0], -26, k), mix(r.pb[1], -50, k)],
  };
  p.at(0, -36, -1.05 * k, () => {
    p.at(0, 36, 0, () => {
      p.at(3, -4, 0, () => {
        p.shape(ICE, (g) => {
          g.moveTo(-36, -7);
          g.lineTo(32, -7);
          g.quadraticCurveTo(48, -8, 47, -17);
          g.quadraticCurveTo(57, -2, 40, 7);
          g.lineTo(-32, 7);
          g.quadraticCurveTo(-44, 5, -36, -7);
        });
        p.detail((g) => {
          curve(g, 4, GLASS_D, -31, 3, 0, 4, 34, 3);
          curve(g, 3, '#fff', -28, -3, -10, -3.6, 4, -3.4);
        });
      }, k, k);
      p.at(0, -11 * k, -0.24 * k, () => cup(p, up));
    });
  });
}

// ---- strike effects --------------------------------------------------------------------------

/** Tapered arc centred on (x, y). */
function swoosh(g: G, x: number, y: number, rad: number, a0: number, a1: number, thick: number, fill: string): void {
  if (thick < 0.6) return;
  const am = (a0 + a1) / 2;
  const x0 = x + Math.cos(a0) * rad, y0 = y + Math.sin(a0) * rad;
  const x1 = x + Math.cos(a1) * rad, y1 = y + Math.sin(a1) * rad;
  inked(g, fill, 3.4, () => {
    g.arc(x, y, rad, a0, a1);
    g.quadraticCurveTo(
      2 * (x + Math.cos(am) * (rad - thick)) - (x0 + x1) / 2,
      2 * (y + Math.sin(am) * (rad - thick)) - (y0 + y1) / 2, x0, y0);
    g.closePath();
  });
}

/** Thin tapered streak ending in a point at (x1, y1). */
function lance(g: G, x0: number, y0: number, x1: number, y1: number, w: number, fill: string): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / d) * w;
  const ny = ((x1 - x0) / d) * w;
  inked(g, fill, 3, () => {
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mix(x0, x1, 0.75) + nx, mix(y0, y1, 0.75) + ny, x1, y1);
    g.quadraticCurveTo(mix(x0, x1, 0.75) - nx, mix(y0, y1, 0.75) - ny, x0, y0);
  });
}

/** Steam wriggling upwards from (x, y), with a curl at its end. */
function curl(g: G, x: number, y: number, h: number, w: number, thick: number): void {
  if (thick < 1) return;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x + w * 1.4, y - h * 0.3, x - w * 1.5, y - h * 0.55, x + w * 0.2, y - h * 0.86);
  g.bezierCurveTo(x + w * 0.9, y - h * 1.02, x + w * 1.5, y - h * 0.8, x + w * 0.85, y - h * 0.72);
  ribbon(g, '#fff', thick);
}

function puff(g: G, x: number, y: number, s: number, turn: number, fill: string = '#fff'): void {
  if (s < 2) return;
  inked(g, fill, 3.2, () => {
    for (let i = 0; i < 5; i++) {
      const a = turn + (i / 5) * TAU;
      g.arc(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.5, s * 0.5, a - 1.3, a + 1.3);
    }
    g.closePath();
  });
}

/** Liquid splashing up out of (x, y) in `n` fat fingers with round ends. */
function splash(g: G, x: number, y: number, w: number, h: number, fill: string, n = 5): void {
  for (let pass = 0; pass < 2; pass++) {
    const extra = pass ? 0 : 7;
    g.strokeStyle = g.fillStyle = pass ? fill : C.ink;
    g.beginPath();
    g.ellipse(x, y, w * 0.8 + extra / 2, 6 + extra / 2, 0, 0, TAU);
    g.fill();
    for (let i = 0; i < n; i++) {
      const s = (i / (n - 1)) * 2 - 1;
      const tx = x + s * w * 1.25;
      const ty = y - h * (1 - 0.5 * s * s) * (i % 2 ? 0.72 : 1);
      g.beginPath();
      g.moveTo(x + s * w * 0.5, y);
      g.quadraticCurveTo(x + s * w * 0.75, mix(y, ty, 0.6), tx, ty);
      g.lineWidth = 8.5 + extra;
      g.stroke();
      g.beginPath();
      g.arc(tx, ty, 6 + extra / 2, 0, TAU);
      g.fill();
    }
  }
}

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  // Progress through this hit alone; r.hit runs over all hits of the move and is 0 after them.
  const first = m.hits[0]!.a;
  const at = first + (r.hit || 1) * (m.hits[m.hits.length - 1]!.b - first + 1);
  const k = clamp((at - h.a) / (h.b - h.a + 1));
  const e = easeOut(k);
  const f = 0.3 + 0.7 * Math.min(1, (1 - k) * 2); // size of things on their way out
  const { t } = r;

  switch (r.move) {
    case 0: { // Ống hút: a fencing thrust
      const tip = h.x + h.r * (0.95 + 0.25 * e);
      lance(g, h.x - 48, h.y - 17, tip - 8, h.y - 12, 11 * f, '#fff');
      lance(g, h.x - 40, h.y + 17, tip - 10, h.y + 11, 11 * f, MINT);
      sparkle(g, tip + 5, h.y - 1, 23 * f, C.mung, 0.2);
      sparkle(g, tip + 5, h.y - 1, 10 * f, '#fff', 0.2);
      drop(g, tip + 10 + e * 12, h.y - 17 - e * 6, 4.4 * f, 1, COFFEE);
      drop(g, tip + 8 + e * 14, h.y + 16 + e * 5, 3.8 * f, 2, COFFEE);
      return;
    }
    case 1: // Trượt đá: ice dust in the wake
      for (let i = 0; i < 6; i++) {
        const q = (t * 3.4 + i / 6) % 1;
        const x = -26 - q * 52;
        const y = -5 - Math.sin(q * 2.8) * (15 + (i % 3) * 11);
        if (i % 3 === 0) cube(g, x, y, 7 * (1 - q * 0.6), q * 5 + i, 2.8);
        else puff(g, x, y, 9.5 * (1 - q * 0.65), i, i % 2 ? '#fff' : ICE);
      }
      for (let i = 0; i < 3; i++) lance(g, -96 - i * 5, -26 - i * 20, -40 + i * 3, -26 - i * 20, 3, i % 2 ? MINT : '#fff');
      sparkle(g, h.x + 40, h.y - 26 - k * 10, 10, '#fff', k * 3);
      sparkle(g, h.x + 32, h.y + 8, 7.5, ICE, -k * 3);
      return;
    case 2: { // Hơi nóng: steam wriggling out of the open filter
      const rise = r.hit * 30;
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 21 + Math.sin(t * 9 + i * 2) * 4;
        curl(g, x, h.y + 32 - rise * 0.5, 54 + (i === 1 ? 16 : 0) + rise * 0.6, (i % 2 ? -1 : 1) * 14, 8);
      }
      for (let i = 0; i < 4; i++) {
        const q = (t * 2.6 + i / 4) % 1;
        drop(g, (i - 1.5) * 24 * (0.7 + q * 0.5), h.y + 14 - Math.sin(q * 2.6) * 40, 4 * (1 - q * 0.5), (i - 1.5) * 0.4, i % 2 ? DARK : C.orange);
      }
      return;
    }
    case 3: { // Đổ cà phê: a jet over the rim, splashing where it lands
      const x = h.x + 20;
      inked(g, COFFEE, 4, () => {
        g.moveTo(50, -50);
        g.quadraticCurveTo(x + 9, -50, x + 11, 0);
        g.lineTo(x - 10, 0);
        g.quadraticCurveTo(x - 10, -30, 45, -36);
        g.closePath();
      });
      curve(g, 4, SWIRL, 54, -44, x + 1, -40, x + 1, -8);
      splash(g, x, 0, 25 + e * 9, 30 * (1.1 - e * 0.5), COFFEE);
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? 1 : -1;
        drop(g, x + s * (22 + i * 5 + e * 14), -16 - i * 4 - Math.sin(k * 2.6) * 16, 5 * f, s * 0.6, i > 1 ? MILK : COFFEE);
      }
      cube(g, x + 14 + e * 14, -24 - Math.sin(k * 2.8) * 18, 7.5 * f, k * 5);
      return;
    }
    case 5: { // Lắc đều: whoever was grabbed is the shaker
      const x = 46;
      if (h === m.hits[0]) {
        for (const s of [-1, 1]) swoosh(g, x, h.y, 36 + e * 4, s > 0 ? 0.2 : -1.6, s > 0 ? 1.6 : -0.2, 9 * f, s > 0 ? MINT : '#fff');
        return;
      }
      if (h !== m.hits[m.hits.length - 1]) {
        const j = Math.sin(t * 52) * 7;
        for (let i = 0; i < 2; i++) {
          // Up and down
          swoosh(g, x, -68 + j - i * 13, 27 - i * 5, Math.PI * 1.2, Math.PI * 1.8, 7, i ? MINT : '#fff');
          swoosh(g, x, -20 + j + i * 13, 27 - i * 5, Math.PI * 0.2, Math.PI * 0.8, 7, i ? MINT : '#fff');
        }
        for (let i = 0; i < 5; i++) {
          const q = (t * 3.1 + i / 5) % 1;
          const s = i % 2 ? 1 : -1;
          const cxr = x + s * (22 + q * 34);
          const cyr = -50 - Math.sin(q * 2.7) * 38 + (i % 3) * 16;
          if (i % 2) cube(g, cxr, cyr, 7.5 * (1.1 - q * 0.5), q * 6);
          else drop(g, cxr, cyr, 5 * (1.1 - q * 0.5), s * (0.5 + q), i ? COFFEE : MILK);
        }
        return;
      }
      // Pop: everything goes up at once.
      const lift = e * 24;
      splash(g, x - 4, h.y + 20, 32 + e * 12, 74 * (0.7 + 0.4 * e), COFFEE, 5);
      splash(g, x - 4, h.y + 20, 14 + e * 6, 44 * (0.7 + 0.4 * e), MILK, 3);
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.42;
        const d = 50 + lift + (i % 2) * 14;
        const bx = x - 4 + Math.cos(a) * d;
        const byy = h.y + 6 + Math.sin(a) * d;
        if (i % 2) cube(g, bx, byy, 9 * f, k * 5 + i);
        else drop(g, bx, byy, 6.5 * f, a + Math.PI / 2, i % 4 ? MILK : COFFEE);
      }
      return;
    }
    case 6: { // Trào bọt: riding up on a column of foam
      const w = Math.sin(t * 34) * 3;
      inked(g, MILK, 4, () => {
        g.moveTo(-20, -8);
        g.quadraticCurveTo(-28 + w, 22, -17, 46);
        g.quadraticCurveTo(-9, 66 + w, 0, 52);
        g.quadraticCurveTo(9, 70 - w, 17, 46);
        g.quadraticCurveTo(28 + w, 22, 20, -8);
        g.closePath();
      });
      curve(g, 5, SWIRL, -7, 2, -11 + w, 22, -6, 42);
      curve(g, 4, SWIRL, 8, 4, 12 + w, 18, 7, 32);
      for (let i = 0; i < 7; i++) {
        const q = (t * 2.7 + i / 7) % 1;
        const s = i % 2 ? 1 : -1;
        const rad = (11 - (i % 3) * 2) * (1 - q * 0.45);
        const x = s * (19 + q * 15);
        const y = -9 + q * 60;
        inked(g, i % 3 ? '#fff' : MILK, 3.2, () => g.arc(x, y, rad, 0, TAU));
        blob(g, i % 3 ? SWIRL : '#fff', x - rad * 0.3, y - rad * 0.35, rad * 0.24);
      }
      return;
    }
    case 9: { // Hút rột rột: rings of air running into the straw
      const x0 = 104;
      for (let i = 4; i >= 0; i--) {
        const q = 1 - ((t * 1.9 + i / 5) % 1);
        const d = 10 + q * 86;
        const ry = 9 + d * 0.52;
        const a = t * 11 + i * 1.9;
        g.beginPath();
        g.ellipse(x0 + d, h.y, ry * 0.36, ry, 0, a, a + 3.9);
        ribbon(g, i % 2 ? '#fff' : MINT, 2.5 + 3.5 * Math.min(1, (1 - q) * 3 + 0.25));
      }
      for (let i = 0; i < 4; i++) {
        const q = 1 - ((t * 1.5 + i / 4 + 0.1) % 1);
        const y = h.y + Math.sin(i * 2.3 + q * 5) * q * 44;
        if (i % 2) cube(g, x0 + 6 + q * 92, y, 3 + q * 4.5, q * 9, 2.6);
        else drop(g, x0 + 6 + q * 92, y, 2.5 + q * 3, -Math.PI / 2, COFFEE);
      }
      return;
    }
    case 11: { // Xoay ly: coffee swinging round in a ring
      const a = t * 15;
      for (let i = 0; i < 3; i++) {
        const b = a + (i / 3) * TAU;
        g.beginPath();
        g.ellipse(h.x, h.y + 19, h.r * (1 + 0.12 * e), 21, 0.06, b, b + 1.55);
        ribbon(g, i === 1 ? MILK : i ? DARK : COFFEE, 11 * f + 1);
      }
      for (let i = 0; i < 6; i++) {
        const b = a + (i / 6) * TAU;
        const x = h.x + Math.cos(b) * h.r * (0.95 + 0.25 * e);
        const y = h.y + 6 + Math.sin(b) * h.r * 0.42 - 6 - e * 6;
        if (i % 3 === 1) cube(g, x, y, 7 * f, b * 2);
        else drop(g, x, y, 5 * f, b + Math.PI / 2, i % 2 ? MILK : COFFEE);
      }
      return;
    }
    case 14: { // Đổ xuống: hot coffee straight down
      const len = h.y + h.r * (0.2 + 0.5 * e);
      const w = Math.sin(t * 40) * 2;
      inked(g, DARK, 4, () => {
        g.moveTo(h.x - 15, -6);
        g.quadraticCurveTo(h.x - 12 + w, len * 0.5, h.x - 20, len);
        g.quadraticCurveTo(h.x - 12, len + 18, h.x - 6, len + 3);
        g.quadraticCurveTo(h.x + 1, len + 26, h.x + 7, len + 3);
        g.quadraticCurveTo(h.x + 13, len + 16, h.x + 20, len);
        g.quadraticCurveTo(h.x + 12 + w, len * 0.5, h.x + 15, -6);
        g.quadraticCurveTo(h.x, -14, h.x - 15, -6);
      });
      curve(g, 5, COFFEE, h.x - 5, -2, h.x - 3 + w, len * 0.4, h.x - 9, len - 2);
      for (const s of [-1, 1]) {
        curl(g, h.x + s * 34, h.y + 10 - e * 16, 34, s * 10, 6 * f + 1);
        drop(g, h.x + s * (24 + e * 14), len - 8, 5.5 * f, s * -0.5, DARK);
        drop(g, h.x + s * (14 + e * 6), len + 22 + e * 8, 5 * f, 0, C.orange);
      }
      return;
    }
    default: { // Muỗng khuấy: a big stir with the long spoon
      const a = -2.2 + e * 2.6;
      for (let i = 0; i < 3; i++) {
        // Three streaks of the drink chasing each other round
        g.beginPath();
        g.arc(h.x + 6, h.y, h.r * (1.02 - i * 0.25), a - 1.9 + i * 0.5, a + 0.6 + i * 0.35);
        ribbon(g, i === 1 ? MILK : i ? MINT : COFFEE, (10 - i * 1.5) * f + 1);
      }
      for (let i = 0; i < 4; i++) {
        const b = a + 0.9 + i * 0.35;
        const d = h.r * (0.95 + 0.24 * e) + (i % 2) * 7;
        if (i % 2) cube(g, h.x + Math.cos(b) * d, h.y + Math.sin(b) * d, 7.5 * f, b * 2);
        else drop(g, h.x + Math.cos(b) * d, h.y + Math.sin(b) * d, 5 * f, b, i ? MILK : COFFEE);
      }
    }
  }
}

export const phin: CharArt = { main: '#B9723F', accent: MINT, draw, strike };
