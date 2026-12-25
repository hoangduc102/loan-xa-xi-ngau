// Rối Tễu: the joker of the water puppets. Lacquered wood on strings, so everything about him is
// stiff, jointed and comes apart: the head flies off, the limbs fall in a heap, the strings snap.

import type { Hit } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig, type XY } from '../contracts.ts';
import { clamp, curve, dot, elbow, inked, mix, starPath, swirlEye, swoosh } from './li.ts';

type G = CanvasRenderingContext2D;

const SKIN = '#FFC3AA'; // pink lacquer
const SKIN_LOW = '#EF937F';
const CHEEK = '#FF6480';
const HAIR = '#5F3F7C';
const HAIR_HI = '#9A78BC';
const VEST = '#EE3C55';
const VEST_LOW = '#C22845';
const GOLD = '#FFCB3F';
const WOOD = '#D08A4E';
const WOOD_HI = '#F0B878';
const BAMBOO = '#CFE06A';
const BAMBOO_LOW = '#93B53F';
const LEAF = '#4FB862';
const STEEL = '#D8CDEC';
const WATER = '#7FD6F5';
const FOAM = '#EAFBFF';
const MOUTH = '#8C2B4B';
const TONGUE = '#FF8FA6';

const TAU = Math.PI * 2;
const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Move numbers, see `Rig.move`. */
const STICK = 0, FLIP = 1, CLAP = 2, SPLASH = 3, HEAD = 4, HEAP = 5, PULLED = 6, DOUBLE = 7, WEB = 9, SHOW = 10, SWING = 11, SNAP = 14, REVERSE = 19;

// ---------------------------------------------------------------- strings

/** How far the whole body leans over: the wind-up and the blow of each shared pose he uses, and the hand in it. */
const LEANS: Partial<Record<number, readonly [wind: number, blow: number, hand: number]>> = {
  0: [-0.3, 0.32, 50], 2: [-0.12, 0.12, 43], 4: [-0.4, 0.72, -14], 9: [-0.06, -0.1, 46], 14: [-0.12, 0.06, 28], 19: [-0.2, 0.1, 44],
};

function leanOf(r: Rig): number {
  const key = LEANS[r.move];
  if (!key) return r.move < 0 && !r.air ? 0.13 * r.run : 0;
  const [w, s, hand] = key;
  if (r.wind < 0.65) return w * (1 - (1 - r.wind / 0.65) ** 2);
  if (r.wind < 1) return mix(w, s, (r.wind - 0.65) / 0.35);
  return r.hit > 0 ? s : s * clamp((r.pf[0] - 20) / (hand - 20), 0, 1);
}

/** One string going up from (x, y) along (ux, uy), fading out at the top. */
function thread(g: G, x: number, y: number, len: number, ux = 0, uy = -1): void {
  g.lineCap = 'butt';
  for (const [color, w] of [[C.ink, 4], ['#FFF6DC', 1.9]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    for (let i = 0; i < 4; i++) { // a third in full, then three steps fainter
      const a = i ? len * (0.13 + i * 0.22) : 0;
      const b = len * (0.35 + i * 0.22);
      g.globalAlpha = 1 - i * 0.27;
      g.beginPath();
      g.moveTo(x + ux * a, y + uy * a);
      g.lineTo(x + ux * b, y + uy * b);
      g.stroke();
    }
  }
  g.lineCap = 'round';
  g.globalAlpha = 1;
}

/** A snapped string: a loose curl. */
function curl(g: G, x: number, y: number, s: number, t: number): void {
  for (const [color, w] of [[C.ink, 4.4], ['#FFF6DC', 2.1]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    const q = Math.sin(t * 9 + x) * 4;
    g.bezierCurveTo(x + 16 * s, y - 10, x - 12 * s, y - 20, x + 3 * s + q, y - 27);
    g.quadraticCurveTo(x + 13 * s + q, y - 33, x + 9 * s + q, y - 22);
    g.stroke();
  }
}

// ---------------------------------------------------------------- props

/** Bamboo stick with the hand at the origin, pointing along +x. */
function stick(p: Pen): void {
  p.tube(BAMBOO, 9, [[-14, 0], [44, 0]], 4);
  p.detail((g) => {
    g.lineCap = 'butt';
    for (const x of [-4, 14, 31]) {
      g.strokeStyle = C.ink;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x, -3.6); g.lineTo(x, 3.6);
      g.stroke();
    }
    g.lineCap = 'round';
    curve(g, '#F1F7B4', 1.8, 17, -1.4, 22, -1.8, 28, -1.4);
  });
  p.at(32, -4, -0.9, () => {
    p.shape(LEAF, (g) => {
      g.moveTo(0, 0);
      g.quadraticCurveTo(5, -9, 18, -5);
      g.quadraticCurveTo(12, 5, 0, 0);
    }, 3.2);
  });
}

function clapper(p: Pen, x: number, y: number, side: number): void {
  p.at(x, y, side * 0.1, () => {
    p.shape(WOOD, (g) => g.roundRect(-6, -21, 12, 34, 3.5), 3.8);
    p.detail((g) => {
      curve(g, WOOD_HI, 2.6, -2, -15, -2.6, -6, -2, 3);
      dot(g, VEST, 0, 8, 2.6);
    });
  });
}

function scissors(p: Pen, x: number, y: number, open: number): void {
  p.at(x, y, 0.3, () => {
    for (const s of [-1, 1]) {
      p.at(0, 0, s * open, () => {
        p.shape(STEEL, (g) => {
          g.moveTo(0, -3 * s); g.lineTo(-24, 0); g.lineTo(0, 3 * s);
          g.closePath();
        }, 3);
        p.shape(CHEEK, (g) => { g.ellipse(10, s * 4.5, 7, 5.2, s * 0.35, 0, TAU); }, 3);
        p.detail((g) => dot(g, FOAM, 10, s * 4.5, 2.8, 1.8, s * 0.35));
      });
    }
  });
}

function puff(p: Pen, x: number, y: number, s: number, turn: number): void {
  if (s < 3) return;
  p.shape('#FFF4E0', (g) => {
    for (let i = 0; i < 6; i++) {
      const a = turn + (i / 6) * TAU;
      g.arc(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.55, s * 0.47, a - 1.25, a + 1.25);
    }
    g.closePath();
  }, 3.8);
  p.detail((g) => curve(g, '#E5CDB9', 3, x - s * 0.1, y + s * 0.5, x + s * 0.5, y + s * 0.5, x + s * 0.55, y - s * 0.05));
}

/** The pool he stands in. */
function pool(p: Pen, r: Rig): void {
  const k = 1 - r.run * 0.35;
  p.shape(WATER, (g) => g.ellipse(1, 1, 34 * k, 6.2, 0, 0, TAU), 3.4);
  p.detail((g) => {
    const q = (r.t * 0.6) % 1;
    g.strokeStyle = FOAM;
    g.lineWidth = 2.2;
    g.beginPath();
    g.ellipse(1, 1, (12 + 17 * q) * k, 1.4 + 3 * q, 0, 0.3, Math.PI - 0.3);
    g.stroke();
    g.beginPath();
    g.ellipse(1, 1, 29 * k, 4.2, 0, Math.PI + 0.35, Math.PI + 1.2);
    g.stroke();
  });
}

// ---------------------------------------------------------------- head

const headPath = (g: G) => {
  g.moveTo(-31, -3);
  g.bezierCurveTo(-31, -24, -16, -33, 2, -33);
  g.bezierCurveTo(21, -33, 34, -24, 34, -3);
  g.bezierCurveTo(39, 15, 25, 27, 4, 27);
  g.bezierCurveTo(-18, 27, -36, 16, -31, -3);
};

/** A tuft of hair in a tie, growing up from the origin. */
function tuft(p: Pen, x: number, y: number, rot: number, k: number): void {
  p.at(x, y, rot, () => {
    p.shape(HAIR, (g) => {
      g.moveTo(-5, 2);
      g.bezierCurveTo(-17, -6, -13, -22, 2, -27);
      g.quadraticCurveTo(0, -20, 5, -18);
      g.bezierCurveTo(15, -13, 13, -3, 5, 2);
      g.closePath();
    });
    p.detail((g) => curve(g, HAIR_HI, 3, -7, -9, -7, -15, -2, -19));
    p.shape(GOLD, (g) => g.roundRect(-7, -2, 14, 6.5, 3), 3.2);
  }, k);
}

function eye(g: G, x: number, y: number, w: number, look: number): void {
  dot(g, '#fff', x, y, 8.4 * w, 8.6);
  dot(g, C.ink, x + look, y + 0.8, 5.6 * w, 6.6);
  dot(g, '#fff', x + look - 1.8, y - 1.8, 2.1);
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(x, y, 8.4 * w, 8.6, 0, 0, TAU);
  g.stroke();
  // Painted lash: one brush stroke over the lid, flicking outwards.
  g.lineWidth = 3.8;
  g.beginPath();
  g.ellipse(x, y, 8.4 * w, 8.6, 0, Math.PI + 0.25, TAU - 0.25);
  g.stroke();
}

const EL = -8.5;
const ER = 20;

function face(g: G, r: Rig, jaw: number): void {
  const { mood, t } = r;
  // Doll cheeks: solid painted rounds.
  dot(g, CHEEK, -18, 11, 6.6, 5.8);
  dot(g, CHEEK, 29, 10.4, 5, 5.6);
  dot(g, '#FFB0BD', -19.6, 9, 1.9, 1.4);
  // Red mark on the forehead
  dot(g, VEST, 6.5, -17.5, 3, 3.8);

  const brow = (lift: number, tilt: number, w: number) => {
    curve(g, HAIR, w, EL - 7.5, -9 - lift - tilt, EL, -14.5 - lift, EL + 7, -9 - lift + tilt);
    curve(g, HAIR, w, ER - 6.5, -9 - lift + tilt, ER, -14.5 - lift, ER + 7, -9 - lift - tilt);
  };

  switch (mood) {
    case 'idle':
      brow(1.5, 0, 3.4);
      eye(g, EL, 1, 1, 1.6);
      eye(g, ER, 1, 0.92, 1.4);
      break;
    case 'blink':
      brow(0.5, 0, 3.4);
      for (const x of [EL, ER]) curve(g, C.ink, 3.8, x - 7.5, 0, x, 7.5, x + 7.5, 0);
      break;
    case 'atk':
      eye(g, EL, 1.6, 1, 2.2);
      eye(g, ER, 1.6, 0.92, 1.2);
      // Heavy brows come down over the eyes.
      curve(g, HAIR, 6.4, EL - 9, -10.5, EL, -9, EL + 9, -2.5);
      curve(g, HAIR, 6.4, ER - 8, -2.5, ER, -9, ER + 9, -10.5);
      break;
    case 'win':
      brow(3, 0, 3.4);
      for (const x of [EL, ER]) curve(g, C.ink, 4.2, x - 7.5, 4, x, -9.5, x + 7.5, 4);
      break;
    case 'hurt':
      g.strokeStyle = C.ink;
      g.lineWidth = 3.8;
      g.beginPath();
      g.moveTo(EL - 7, -6); g.lineTo(EL + 6, 0.5); g.lineTo(EL - 7, 7);
      g.moveTo(ER + 7, -6); g.lineTo(ER - 6, 0.5); g.lineTo(ER + 7, 7);
      g.stroke();
      brow(3, -2, 3.4);
      break;
    case 'dizzy':
      swirlEye(g, EL, 0.5, 9, t * 7);
      swirlEye(g, ER, 0.5, 8.4, -t * 7);
      brow(3, 2, 3.4);
      break;
    case 'sad': {
      brow(1, -3.4, 3.4);
      eye(g, EL, 2, 1, 0.4);
      eye(g, ER, 2, 0.92, 0.4);
      const q = Math.sin(t * 8) * 0.6;
      dot(g, WATER, EL, 8.4, 6.8, 2.8 + q);
      dot(g, WATER, ER, 8.4, 6.2, 2.8 - q);
      break;
    }
  }
  // Round nose
  dot(g, SKIN_LOW, 7, 8.6, 4.6, 3.6);
  dot(g, '#FFE3D6', 6, 7.4, 1.7, 1.2);

  if (jaw > 0.12) return;
  // Closed mouth: painted lips and the two cuts of the moving jaw.
  const down = mood === 'sad' || mood === 'hurt';
  g.strokeStyle = C.ink;
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(-5.5, 17); g.lineTo(-4.4, 25);
  g.moveTo(20, 16.5); g.lineTo(19.2, 25);
  g.stroke();
  if (down) {
    curve(g, C.ink, 7.4, -1.5, 21, 7, 13.5, 15.5, 21);
    curve(g, VEST, 3.4, -1.5, 21, 7, 13.5, 15.5, 21);
    return;
  }
  g.beginPath();
  g.moveTo(-5.5, 13.5);
  g.quadraticCurveTo(7, 17.5, 20.5, 12.6);
  g.quadraticCurveTo(18, 25, 7, 25);
  g.quadraticCurveTo(-3.5, 25, -5.5, 13.5);
  g.closePath();
  g.strokeStyle = C.ink;
  g.lineWidth = 6.8;
  g.stroke();
  g.fillStyle = '#fff';
  g.fill();
  g.strokeStyle = VEST;
  g.lineWidth = 3;
  g.stroke();
  curve(g, '#C9B9D8', 1.6, -1, 18.6, 7, 21.4, 16, 17.8);
}

/** The jaw is a separate block of wood that drops straight down. */
function jawBlock(p: Pen, jaw: number, askew: number): void {
  const d = jaw * 12;
  p.at(7, 14 + d, askew, () => {
    p.shape(SKIN, (g) => {
      g.moveTo(-13, 1);
      g.lineTo(13, 0);
      g.quadraticCurveTo(13, 12, 7, 13);
      g.lineTo(-6, 13);
      g.quadraticCurveTo(-12, 12, -13, 1);
      g.closePath();
    }, 3.6);
  });
  p.detail((g) => {
    // The hole between the head and the jaw
    g.save();
    g.translate(7, 0);
    g.beginPath();
    g.moveTo(-12.5, 11.5);
    g.quadraticCurveTo(0, 15, 13, 10.8);
    g.lineTo(12.4 + askew * -8, 15 + d);
    g.quadraticCurveTo(0, 18.6 + d, -12.4 + askew * -8, 16 + d);
    g.closePath();
    inked(g, MOUTH, 0.01);
    g.save();
    g.clip();
    dot(g, TONGUE, 0, 17 + d, 8, 3 + d * 0.35);
    g.fillStyle = '#fff';
    g.fillRect(-13, 9, 26, 6.6);
    g.restore();
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.stroke();
    // Painted lower lip
    curve(g, VEST, 3.2, -9, 18.4 + d, 0, 21.4 + d, 9, 17.8 + d);
    g.restore();
  });
}

function head(p: Pen, r: Rig): void {
  const { mood, t } = r;
  const lag = clamp(-r.vy * 0.03, -0.4, 0.4) - r.run * 0.25;
  const bob = Math.sin(t * 5) * 0.05;
  const jaw = mood === 'win' ? 0.45 + 0.4 * Math.abs(Math.sin(t * 11))
    : mood === 'atk' ? (r.hit > 0 ? 1 : 0.3 + r.wind * 0.2)
    : mood === 'dizzy' ? 0.8 : 0;

  tuft(p, -26, -21, -0.95 + lag + bob, 0.78);
  tuft(p, 30, -21, 0.85 + lag - bob, 0.72);
  p.shape(SKIN, (g) => g.ellipse(-31, 5, 7, 9.5, -0.15, 0, TAU), 3.8);
  p.shape(SKIN, headPath);
  p.detail((g) => {
    dot(g, SKIN_LOW, -31.5, 5, 3, 5, -0.15);
    // Lacquer: a hard shine and a little wood grain
    curve(g, '#fff', 4.4, -21, -17, -16, -25.5, -6, -27.5);
    dot(g, '#fff', -23.6, -10.6, 2.2, 2.8, 0.3);
    curve(g, SKIN_LOW, 2, 26, -20, 30.5, -13, 30.5, -6);
    curve(g, SKIN_LOW, 2, 21, -22, 26, -16, 27, -10);
    curve(g, SKIN_LOW, 3.4, -24, 16, -15, 25, 0, 24.6);
  });
  if (jaw > 0.12) jawBlock(p, jaw, mood === 'dizzy' ? 0.22 : 0);
  p.detail((g) => face(g, r, jaw));
  tuft(p, 3, -31, 0.12 + lag * 1.2 + bob, 1.02);
}

/** What is left when the head has gone flying. */
function spring(p: Pen, x: number, y: number, len: number, bend: number): void {
  p.shape(WOOD, (g) => g.ellipse(x, y + 1, 9, 4.6, 0, 0, TAU), 3.4);
  const pts: XY[] = [];
  for (let i = 0; i <= 8; i++) {
    const k = i / 8;
    pts.push([x + (i % 2 ? 8 : -8) * (i === 0 || i === 8 ? 0 : 1) + bend * k * k, y - k * len]);
  }
  p.tube(STEEL, 7, pts, 4);
  p.shape(GOLD, (g) => g.ellipse(x + bend, y - len - 2, 9.5, 5, bend * 0.02, 0, TAU), 3.4);
}

// ---------------------------------------------------------------- limbs

/** Two stiff pieces of wood with a ball between them. */
function limb(p: Pen, ax: number, ay: number, jx: number, jy: number, bx: number, by: number, w: number, upper: string, lower: string): void {
  const la = Math.hypot(jx - ax, jy - ay) || 1;
  const lb = Math.hypot(bx - jx, by - jy) || 1;
  const ga = Math.min(0.5, 5.4 / la);
  const gb = Math.min(0.5, 5.4 / lb);
  p.tube(upper, w, [[ax, ay], [mix(jx, ax, ga), mix(jy, ay, ga)]], 4);
  p.tube(lower, w, [[mix(jx, bx, gb), mix(jy, by, gb)], [bx, by]], 4);
  p.shape(WOOD, (g) => g.arc(jx, jy, w * 0.48, 0, TAU), 3);
  p.detail((g) => dot(g, WOOD_HI, jx - 1.2, jy - 1.4, 1.8));
}

function arm(p: Pen, side: number, x: number, y: number, fist: boolean): void {
  const sx = side * 13;
  const sy = -33;
  const [cx, cy] = elbow(sx, sy, x, y, side);
  // The control point of a curve, pulled in to where a joint would sit.
  const jx = mix((sx + x) / 2, cx, 0.62) + side * 4 * clamp(1 - Math.hypot(x - sx, y - sy) / 40, 0, 1);
  const jy = mix((sy + y) / 2, cy, 0.62) + 2;
  limb(p, sx, sy, jx, jy, x, y, 10.5, SKIN, SKIN);
  p.shape(SKIN, (g) => g.arc(x, y, 7, 0, TAU), 4);
  if (fist) return;
  const a = Math.atan2(y - jy, x - jx);
  p.at(x, y, a, () => {
    p.shape(SKIN, (g) => g.ellipse(2, side * -6.4, 5.4, 2.8, side * -0.5, 0, TAU), 3); // thumb
    p.detail((g) => dot(g, SKIN, 0, side * -3.4, 4.4, 3));
  });
}

function leg(p: Pen, hx: number, hy: number, fx: number, fy: number, far: boolean): void {
  const jx = (hx + fx) / 2 + 2;
  const jy = (hy + fy - 3) / 2;
  limb(p, hx, hy, jx, jy, fx, fy - 4, 11, far ? VEST_LOW : VEST, SKIN);
  p.shape(far ? SKIN_LOW : SKIN, (g) => {
    g.moveTo(fx - 7, fy + 3.4);
    g.quadraticCurveTo(fx - 8, fy - 6, fx + 1, fy - 6);
    g.quadraticCurveTo(fx + 13, fy - 5, fx + 12.5, fy + 3.4);
    g.closePath();
  }, 4);
}

function torso(p: Pen, x: number, y: number): void {
  p.at(x, y, 0, () => {
    p.shape(SKIN, (g) => g.ellipse(4, 3, 16, 14.5, 0, 0, TAU));
    p.detail((g) => {
      curve(g, SKIN_LOW, 3, -6, 13, 6, 18.5, 16, 11);
      dot(g, SKIN_LOW, 7, 5.6, 2.2, 2.6);
      dot(g, '#fff', 1, -4, 3, 2.2, -0.4);
    });
    // Loincloth and its gold-edged flap
    p.shape(VEST, (g) => {
      g.moveTo(-14, 9.5);
      g.quadraticCurveTo(3, 17, 19, 9.5);
      g.quadraticCurveTo(20, 17, 15, 19);
      g.lineTo(-10, 19);
      g.quadraticCurveTo(-15, 17, -14, 9.5);
      g.closePath();
    }, 4);
    // Open vest: a flap on either side of the belly
    p.shape(VEST, (g) => {
      g.moveTo(-12, -16);
      g.lineTo(0, -17);
      g.quadraticCurveTo(-8, -4, -5, 13);
      g.lineTo(-20, 15);
      g.quadraticCurveTo(-19, -4, -12, -16);
      g.closePath();
    });
    p.shape(VEST, (g) => {
      g.moveTo(6, -17);
      g.lineTo(14, -16);
      g.quadraticCurveTo(21, -4, 23, 14);
      g.lineTo(14, 13);
      g.quadraticCurveTo(17, -5, 6, -17);
      g.closePath();
    });
    p.detail((g) => {
      curve(g, GOLD, 3.2, -3.6, -13.4, -10.4, -2, -8, 10.4);
      curve(g, GOLD, 3.2, -17, 12, -13, 11.6, -8.6, 10.6);
      curve(g, GOLD, 2.8, 11, -11.6, 17.8, -3, 17.4, 10.4);
      curve(g, VEST_LOW, 3, -16, -1, -17, 4, -17, 8);
    });
    p.shape(VEST, (g) => {
      g.moveTo(0, 13); g.lineTo(11, 13); g.lineTo(12, 23); g.quadraticCurveTo(5.5, 26, -1, 23);
      g.closePath();
    }, 3.4);
    p.detail((g) => curve(g, GOLD, 2.8, 2, 20.6, 5.5, 22.4, 9.4, 20.6));
  });
}

// ---------------------------------------------------------------- the whole puppet

/** Angle of the stick for the strike with it, from the wind-up over the blow back to rest. */
function stickAngle(r: Rig, rest: number): number {
  let from = rest;
  let to = rest;
  if (r.move === STICK) { from = -2.35; to = -0.5; }
  else if (r.move === REVERSE) { from = 2.3; to = -0.75; }
  else if (r.move === SHOW) { from = -0.6; to = -1.2 + Math.sin(r.t * 14) * 0.45; }
  else return rest;
  if (r.wind < 0.65) return mix(rest, from, smooth(r.wind / 0.65));
  if (r.wind < 1) return mix(from, to, (r.wind - 0.65) / 0.35);
  if (r.hit > 0) return to + (r.move === SHOW ? 0 : r.hit * 0.25);
  return mix(rest, to, clamp((Math.abs(r.pf[0] - 20)) / 26, 0, 1));
}

/** Undoes the flattening of the shared crouch pose, which is not how a puppet moves. */
export function upright(p: Pen, r: Rig, draw: () => void): void {
  const f = r.ff[0];
  const winding = r.wind < 1;
  const sx = winding ? (f < 12 ? 1 + (f - 10) * 0.05 : 1.1 + (f - 12) * 0.02) : 1 + ((f - 10) / 7) * 0.2;
  const sy = winding ? (f < 12 ? 1 - (f - 10) * 0.08 : 0.84 - (f - 12) * 0.02) : 1 - ((f - 10) / 7) * 0.26;
  p.at(0, -36, 0, () => p.at(0, 36, 0, draw), 1 / sx, 1 / sy);
}

function puppet(p: Pen, r: Rig): void {
  const { t, move, mood } = r;
  const calm = move < 0 && (mood === 'idle' || mood === 'blink' || mood === 'sad');
  // Held by strings, he moves in little ticks instead of swaying.
  const tick = calm ? clamp(Math.sin(t * 2.3) * 3.2, -1, 1) : 0;
  const [bx, by] = r.body;
  let [hx, hy] = r.head;
  let fx = r.pf[0], fy = r.pf[1];
  let kx = r.pb[0], ky = r.pb[1];
  let ffx = r.ff[0], ffy = r.ff[1];
  let fbx = r.fb[0], fby = r.fb[1];
  let rot = r.headRot + tick * 0.07;
  let holds = !r.armed;
  let strings = 1; // 0 gone, 1 ordinary, 2 snapped
  let behind = false; // both hands around the rope
  const after = r.wind >= 1 && r.hit === 0;

  if (calm || r.run > 0) {
    // Hands hang clear of the round body.
    fx += 7; fy += 3 + tick * 1.6;
    kx -= 8; ky += 3 - tick * 1.6;
  }
  // Thrown-up hands go beside the head, not over the face.
  if (mood === 'win' || mood === 'hurt' || mood === 'dizzy' || (move < 0 && r.air)) { fx += 13; kx -= 12; }
  if (mood === 'hurt' || mood === 'dizzy') strings = 2;

  const s = after ? 0.5 : r.wind >= 1 ? 1 : smooth(ramp(r.wind, 0.2, 0.9)); // how far into the pose
  switch (move) {
    case FLIP:
      strings = 0;
      break;
    case HEAP:
      strings = 2;
      break;
    case CLAP: {
      // Clappers meet above the head.
      const wide = r.wind >= 1 ? 9 : mix(30, 9, ramp(r.wind, 0.7, 1));
      const up = after ? ramp(-fy, 24, 57) : s;
      fx = mix(fx, 4 + wide, up); fy = mix(fy, -103, up);
      kx = mix(kx, 0 - wide, up); ky = mix(ky, -103, up);
      holds = false;
      strings = 0;
      break;
    }
    case SPLASH: case WEB: case SWING: case PULLED: case HEAD: case DOUBLE: case SNAP:
      holds = false;
      break;
  }
  if (move === PULLED) {
    // The hands go first, the rest hangs from them.
    const up = after ? ramp(-r.pf[1], 25, 12) : s;
    fx = mix(fx, 25, up); fy = mix(fy, -104, up);
    kx = mix(kx, -21, up); ky = mix(ky, -104, up);
    const swing = Math.sin(t * 22) * 5 * up;
    ffx = mix(ffx, 6 + swing, up); fbx = mix(fbx, -6 + swing * 0.7, up);
    ffy = mix(ffy, 3, up); fby = mix(fby, 1, up);
    hy += 3 * up;
    rot = mix(rot, 0.18, up);
    if (r.hit > 0) strings = 0; // the strike draws them, up to the wooden cross
  } else if (move === SWING) {
    const up = after ? ramp(r.pf[0], 20, 34) : s;
    fx = mix(fx, 13, up); fy = mix(fy, -106, up);
    kx = mix(kx, -4, up); ky = mix(ky, -100, up);
    ffx = mix(ffx, 40, up); ffy = mix(ffy, -16, up);
    fbx = mix(fbx, 30, up); fby = mix(fby, -6, up);
    behind = true;
    strings = 0;
  } else if (move === SNAP) {
    fx = mix(fx, 36, s); fy = mix(fy, -82 + Math.sin(t * 40) * 5, s);
    kx = mix(kx, -36, s); ky = mix(ky, -82 - Math.sin(t * 40) * 5, s);
    ffx = mix(ffx, 9, s); ffy = mix(ffy, 6, s);
    fbx = mix(fbx, -9, s); fby = mix(fby, 6, s);
    strings = r.wind > 0.55 ? 2 : 1;
  } else if (move === REVERSE && r.wind < 1) {
    fy = mix(fy, -16, s); // swung from below
    fx = mix(fx, -4, s);
  } else if (move === WEB && r.wind < 1) {
    fx = Math.max(fx, 38 * s);
  } else if (move === HEAD && r.wind >= 1) {
    // One hand feels around for the head that is not there.
    fx = 20 + Math.sin(t * 13) * 6; fy = -62 + Math.cos(t * 13) * 5;
  } else if (move === SPLASH && r.hit > 0) {
    fx = mix(38, 46, r.hit); fy = mix(-6, -44, r.hit);
    kx = mix(10, 34, r.hit); ky = mix(-4, -26, r.hit);
  }

  const headless = move === HEAD && r.wind >= 1;
  // At the end of the move a spare head pops up on the spring.
  const spare = headless && r.hit === 0 ? ramp(r.pf[0], 16.5, 19.6) : 0;

  const lean = leanOf(r);
  p.detail((g) => {
    if (strings === 1) {
      // Straight up in the world, however far the body leans.
      const a = lean + r.run * 0.14 + Math.sin(t * 1.7) * 0.03;
      const ux = -Math.sin(a), uy = -Math.cos(a);
      thread(g, kx, ky, Math.max(70, ky + 150), ux, uy);
      thread(g, fx, fy, Math.max(70, fy + 150), ux, uy);
      if (!headless) thread(g, hx + 5, hy - 44, 48, ux, uy);
    } else if (strings === 2) {
      curl(g, kx, ky - 4, -1, t);
      curl(g, fx, fy - 4, 1, t);
    }
  });
  if (!r.air && mood !== 'dizzy' && mood !== 'hurt' && move !== FLIP && move !== PULLED) {
    p.at(0, -36, -lean, () => p.at(0, 36, 0, () => pool(p, r)));
  }

  const held = move === CLAP;
  arm(p, -1, kx, ky, behind);
  if (held) clapper(p, kx + 5, ky, -1);
  leg(p, bx - 7, by + 13, fbx, fby, true);
  leg(p, bx + 9, by + 13, ffx, ffy, false);
  torso(p, bx, by);

  const front = () => {
    const swinging = move === STICK || move === REVERSE || move === SHOW;
    if (holds && move !== FLIP) p.at(fx, fy, stickAngle(r, -0.72 + (mood === 'win' ? -0.4 : 0) + tick * 0.05), () => stick(p), swinging && r.hit > 0 ? 1.15 : 1);
    if (held) clapper(p, fx - 5, fy, 1);
    arm(p, 1, fx, fy, holds || r.armed || behind);
  };
  // Arms stay behind the big head unless the hand would vanish there.
  const early = behind || held || ((move === STICK || move === REVERSE) && r.wind < 1) || move === PULLED || move === SNAP || ((fx - hx) / 33) ** 2 + ((fy - hy) / 30) ** 2 > 1;
  if (early) front();

  if (headless) {
    const boing = Math.sin(t * 30) * 5 * (r.hit > 0 ? 1 : 0.5);
    spring(p, bx + 3, by - 18, 24 + boing, Math.sin(t * 19) * 9);
    if (spare > 0) p.at(bx + 3 + Math.sin(t * 19) * 9, by - 44 - boing, Math.sin(t * 24) * 0.25 * (1 - spare), () => head(p, r), 0.25 + 0.75 * spare);
  } else {
    p.at(hx, hy, rot, () => head(p, r));
  }
  if (!early) front();

  if (move === WEB) {
    // A coil of string, thrown from the hand.
    p.detail((g) => {
      g.save();
      g.translate(fx + 4, fy);
      for (const [color, w] of [[C.ink, 5], ['#FFF6DC', 2.4]] as const) {
        g.strokeStyle = color;
        g.lineWidth = w;
        g.beginPath();
        const turns = r.wind < 1 ? 26 : 15; // most of it has been thrown
        for (let i = 0; i <= turns; i++) {
          const a = i * 0.72 + t * 16;
          const d = 5 + i * 0.36;
          g.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.8);
        }
        g.stroke();
      }
      g.restore();
    });
  } else if (move === SNAP && r.wind < 1) {
    scissors(p, mix(66, 40, r.wind), -112, 0.5 * Math.abs(Math.cos(r.wind * 6)));
  } else if (move === SHOW) {
    // The stage answers: jets of water on both sides.
    const up = after ? 0.6 : s;
    for (const side of [-1, 1]) {
      const h = (46 + Math.sin(t * 13 + side) * 7) * up;
      p.shape(WATER, (g) => {
        // A jet that parts at the top and falls to both sides
        const x = side * 48;
        g.moveTo(x - 6, 3);
        g.quadraticCurveTo(x - 3, -h * 0.5, x - 5, -h * 0.8);
        g.quadraticCurveTo(x - 13, -h * 0.95, x - 17, -h * 0.55);
        g.bezierCurveTo(x - 25, -h * 1.02, x - 12, -h * 1.3, x, -h * 1.08);
        g.bezierCurveTo(x + 12, -h * 1.3, x + 25, -h * 1.02, x + 17, -h * 0.55);
        g.quadraticCurveTo(x + 13, -h * 0.95, x + 5, -h * 0.8);
        g.quadraticCurveTo(x + 3, -h * 0.5, x + 6, 3);
        g.closePath();
      }, 3.8);
      p.detail((g) => curve(g, FOAM, 3, side * 48 - 0.5, -4, side * 48, -h * 0.5, side * 48 - 1, -h * 0.9));
    }
  }
}

/** Buông dây: the strings let go, he drops into a heap of wood and springs back out of it. */
function heap(p: Pen, r: Rig): void {
  const down = r.wind < 1 ? smooth(ramp(r.wind, 0.12, 0.36)) * (1 - smooth(ramp(r.wind, 0.84, 1))) : 0;
  const leap = r.wind < 1 ? ramp(r.wind, 0.9, 1) : r.hit > 0 ? 1 : ramp(r.ff[0], 11, 17);
  if (down > 0.5) {
    const jit = Math.sin(r.t * 46) * 1.2;
    p.detail((g) => { curl(g, -30, -34, -1, r.t); curl(g, 30, -40, 1, r.t); });
    pool(p, r);
    limb(p, -14, -8, -28, -13, -42, -5, 11, VEST_LOW, SKIN);
    limb(p, 16, -7, 30, -10, 46, -5, 11, VEST, SKIN);
    limb(p, -10, -24, -30, -26, -36, -14, 10.5, SKIN, SKIN);
    p.shape(SKIN, (g) => g.arc(-37, -11, 7, 0, TAU), 4);
    p.at(0, 8, 0, () => torso(p, 0, -24), 1.1, 0.72);
    p.at(8, -34 + jit, 0.42, () => head(p, { ...r, mood: 'dizzy' }));
    limb(p, 14, -16, 30, -24, 42, -14, 10.5, SKIN, SKIN);
    p.shape(SKIN, (g) => g.arc(43, -12, 7, 0, TAU), 4);
    p.at(24, -4, -0.12, () => stick(p));
    return;
  }
  const lean: Rig = {
    ...r,
    head: [mix(2, 22, leap), mix(-58, -56, leap)],
    headRot: -0.35 * leap,
    pf: r.armed ? r.pf : [mix(r.pf[0], 56, leap), mix(r.pf[1], -52, leap)],
    pb: [mix(r.pb[0], 48, leap), mix(r.pb[1], -24, leap)],
    ff: [mix(10, -12, leap), mix(-3, -5, leap)],
    fb: [mix(-10, -30, leap), mix(-3, -13, leap)],
    armed: true, // both hands are busy grabbing
    air: true, // and he has left his pool
  };
  p.at(0, -30 * leap, 0.34 * leap, () => p.at(0, 22 * leap, 0, () => puppet(p, lean)));
}

function draw(p: Pen, r: Rig): void {
  if (r.move === HEAP) return upright(p, r, () => heap(p, r));
  if (r.move === DOUBLE) {
    // Folds up into a puff, steps out of another one somewhere else. The jump itself is a third into `hit`.
    const gone = r.wind < 1 ? 0 : r.hit > 0 ? r.hit : 1;
    const k = gone < 0.33 ? 1 - gone / 0.33 : ramp(gone, 0.33, 0.8);
    upright(p, r, () => {
      if (k > 0.15) {
        const sign: Rig = r.wind < 1 || r.hit > 0 ? { ...r, pf: r.armed ? r.pf : [15, -30], pb: [6, -26] } : r;
        p.at(0, -34, (1 - k) * 2.4, () => p.at(0, 34, 0, () => puppet(p, sign)), 0.3 + 0.7 * k);
      }
      const q = r.hit > 0 ? 1 - Math.abs(gone - 0.33) * 0.9 : ramp(r.wind, 0.7, 1) * 0.6 * (r.wind < 1 ? 1 : 0);
      if (q > 0.1) {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + 0.4;
          const d = 14 + 22 * Math.max(0, gone - 0.2);
          puff(p, Math.cos(a) * d * 1.2, -38 + Math.sin(a) * d * 1.3, (22 + (i % 3) * 4) * q, i);
        }
      }
    });
    return;
  }
  puppet(p, r);
}

// ---------------------------------------------------------------- strikes

function drop(g: G, x: number, y: number, a: number, s: number): void {
  if (s < 1) return;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(-s * 1.9, 0);
  g.quadraticCurveTo(-s * 0.4, -s, s * 0.3, -s);
  g.arc(s * 0.3, 0, s, -Math.PI / 2, Math.PI / 2);
  g.quadraticCurveTo(-s * 0.4, s, -s * 1.9, 0);
  g.closePath();
  inked(g, WATER, 2.8);
  dot(g, FOAM, s * 0.4, -s * 0.3, s * 0.34);
  g.restore();
}

function leaf(g: G, x: number, y: number, a: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(-s, 0);
  g.quadraticCurveTo(-s * 0.1, -s * 0.8, s, 0);
  g.quadraticCurveTo(-s * 0.1, s * 0.5, -s, 0);
  inked(g, LEAF, 2.8);
  g.restore();
}

/** Wood on wood: a short, hard spark. */
function knock(g: G, x: number, y: number, s: number, rot: number, fill: string = GOLD): void {
  if (s < 3) return;
  g.beginPath();
  starPath(g, x, y, s, s * 0.46, rot, 7);
  inked(g, fill, 3.4);
  g.beginPath();
  starPath(g, x, y, s * 0.5, s * 0.24, rot, 7);
  g.fillStyle = '#fff';
  g.fill();
}

/** Ribbon flung around a turning body: a flat ring that keeps its thickness seen from the side. */
export function ribbon(g: G, fill: string, x: number, y: number, rx: number, ry: number, a0: number, a1: number, w: number, ink = 3.8): void {
  const n = 14;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = mix(a0, a1, i / n);
    g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry - w * 0.5 * Math.sin(Math.PI * (i / n) ** 1.6));
  }
  for (let i = n - 1; i > 0; i--) {
    const a = mix(a0, a1, i / n);
    g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry + w * 0.5 * Math.sin(Math.PI * (i / n) ** 1.6));
  }
  g.closePath();
  inked(g, fill, ink);
}

/** Speed line: a long drop, fat at (x, y) and thin at the far end. */
export function streak(g: G, fill: string, x: number, y: number, a: number, len: number, w: number): void {
  if (w < 1) return;
  const c = Math.cos(a), s = Math.sin(a);
  g.beginPath();
  g.moveTo(x - s * w, y + c * w);
  g.lineTo(x + c * len, y + s * len);
  g.lineTo(x + s * w, y - c * w);
  g.arc(x, y, w, a - Math.PI / 2, a + Math.PI / 2, true);
  g.closePath();
  inked(g, fill, 3.4);
}

/** Short straight lines around a circle. */
export function rays(g: G, x: number, y: number, r0: number, r1: number, a0: number, a1: number, n: number, color: string, w = 4.5): void {
  for (const [c, wide] of [[C.ink, w + 4], [color, w]] as const) {
    g.strokeStyle = c;
    g.lineWidth = wide;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = mix(a0, a1, n > 1 ? i / (n - 1) : 0.5);
      const d = i % 2 ? r1 : mix(r0, r1, 0.72);
      g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.stroke();
  }
}

function splash(g: G, x: number, y: number, R: number, k: number, a0: number, a1: number, n: number, s: number): void {
  const e = 1 - (1 - k) * (1 - k);
  for (let i = 0; i < n; i++) {
    const a = mix(a0, a1, (i + 0.5) / n);
    const d = R * (0.45 + 0.65 * e) * (i % 2 ? 1 : 0.8);
    drop(g, x + Math.cos(a) * d, y + Math.sin(a) * d + e * e * 14, a, s * (i % 2 ? 0.75 : 1) * (1.15 - e * 0.55));
  }
}

function strike(g: G, r: Rig, h: Hit): void {
  const k = r.hit;
  if (k <= 0) return;
  const e = 1 - (1 - k) * (1 - k);
  const f = 0.5 + 0.5 * clamp((1 - k) * 2.2, 0, 1); // thins out towards the end
  g.globalAlpha *= clamp((1 - k) * 5, 0.25, 1);
  const { x, y, r: R } = h;

  switch (r.move) {
    case STICK: {
      const a = mix(-0.2, 0.75, e);
      swoosh(g, BAMBOO, x - R * 1.5, y + 4, R * 2.25, R * 1.75, a - 1.35, a, 15 * f);
      knock(g, x + R * 0.55, y + R * 0.5, R * 0.62 * f, k * 0.6);
      leaf(g, x + R * 0.2 + e * 12, y - R * 0.7 - e * 14, 0.6 + k * 3, 8);
      leaf(g, x + R * 0.9 + e * 10, y - R * 0.2 - e * 8, -0.6 - k * 3, 7);
      return;
    }
    case REVERSE: {
      const a = mix(-0.35, -1.15, e);
      swoosh(g, BAMBOO, x - R * 1.35, y + 4, R * 2.15, R * 1.9, a + 1.75, a, 17 * f);
      swoosh(g, BAMBOO_LOW, x - R * 1.35, y + 6, R * 1.6, R * 1.42, a + 1.6, a + 0.1, 9 * f);
      knock(g, x + R * 0.3, y - R * 0.55, R * 0.62 * f, k);
      leaf(g, x + R * 0.8, y - R * 0.9 - e * 20, k * 4, 9);
      return;
    }
    case FLIP: {
      // Yanked along by the strings: they twang above him while he turns over.
      for (const s of [-1, 1]) {
        const sx = s * 13;
        for (const [c, w] of [[C.ink, 5], ['#FFF6DC', 2.4]] as const) {
          g.strokeStyle = c;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(sx, -92);
          for (let i = 1; i <= 6; i++) g.lineTo(sx + 26 * (i / 6) + (i % 2 ? 7 : -7) * f * (1 - i / 7), -92 - i * 13);
          g.stroke();
        }
      }
      const a = k * TAU * 1.2;
      swoosh(g, WATER, 0, -36, 56, 56, a - 1.5, a, 13);
      swoosh(g, VEST, 0, -36, 56, 56, a + Math.PI - 1.3, a + Math.PI, 11);
      splash(g, 0, -36, 58, k, a - 2.6, a - 1.5, 3, 7);
      return;
    }
    case CLAP: {
      rays(g, x + 2, y, 26 + e * 14, 44 + e * 20, -Math.PI - 0.35, 0.35, 9, k < 0.5 ? GOLD : '#FFF6DC', 5 * f + 1);
      knock(g, x + 2, y - 4, 30 * f, k * 0.5);
      return;
    }
    case SPLASH: {
      // A curling wave thrown forward by both hands.
      const d = mix(-8, 26, e);
      g.save();
      g.translate(x - 22 + d, 2);
      g.scale(0.6 + 0.5 * e, (0.55 + 0.65 * e) * (0.7 + 0.3 * f));
      g.beginPath();
      g.moveTo(-34, 0);
      g.bezierCurveTo(-12, -6, -4, -30, 6, -50);
      g.bezierCurveTo(14, -66, 40, -64, 44, -44);
      g.bezierCurveTo(34, -52, 24, -46, 26, -34);
      g.bezierCurveTo(28, -18, 40, -8, 52, 0);
      g.closePath();
      inked(g, WATER, 4);
      g.beginPath();
      g.moveTo(-6, -8);
      g.bezierCurveTo(6, -20, 10, -44, 24, -53);
      g.strokeStyle = FOAM;
      g.lineWidth = 5;
      g.stroke();
      curve(g, FOAM, 4, 16, -8, 14, -20, 17, -30);
      g.restore();
      splash(g, x, y - 6, R * 1.05, k, -1.9, 0.15, 6, 8.5);
      return;
    }
    case HEAP: {
      // Jack in the box
      swoosh(g, GOLD, x - R * 0.5, y, R * 1.45, R * 1.05, -1.15, 0.95, 14 * f);
      knock(g, x + R * 0.75, y - 2, R * 0.52 * f, k * 0.8, VEST);
      g.save();
      g.translate(-14 - e * 14, -30);
      for (const [c, w] of [[C.ink, 9], [STEEL, 4.6]] as const) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        for (let i = 0; i <= 7; i++) g.lineTo(-i * 7 * (0.6 + 0.6 * e), i === 0 || i === 7 ? 0 : i % 2 ? 11 * f : -11 * f);
        g.stroke();
      }
      g.restore();
      splash(g, -6, -4, 40, k, -2.9, -1.9, 3, 6);
      return;
    }
    case PULLED: {
      // The control cross that hauls him up, and the hole he leaves in the water.
      const top = -168 - Math.sin(k * Math.PI) * 6;
      for (const s of [-1, 1]) {
        for (const [c, w] of [[C.ink, 5], ['#FFF6DC', 2.4]] as const) {
          g.strokeStyle = c;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(s * 22, -108); g.lineTo(s * 30, top);
          g.stroke();
        }
      }
      g.beginPath();
      g.roundRect(-40, top - 7, 80, 12, 5);
      inked(g, WOOD, 4);
      g.beginPath();
      g.roundRect(-7, top - 19, 14, 34, 5);
      inked(g, WOOD, 4);
      curve(g, WOOD_HI, 2.8, -32, top - 3, -22, top - 3.6, -12, top - 3);
      curve(g, WOOD_HI, 2.8, 12, top - 3, 22, top - 3.6, 32, top - 3);
      rays(g, 0, -70, 48, 62, -2.7, -0.44, 6, GOLD, 4 * f + 1);
      splash(g, 0, 10, 34, k, 0.25, Math.PI - 0.25, 6, 7);
      return;
    }
    case SWING: {
      // Swinging round and round on a rope that hangs from nowhere.
      thread(g, 4, -104, 90);
      const a = k * 10;
      ribbon(g, VEST, x, y + 16, R * 0.96, R * 0.2, a + 3.2, a + 5.4, 12 * f);
      ribbon(g, WATER, x, y + 30, R * 1.06, R * 0.22, a, a + 2.7, 20 * f);
      splash(g, x, y + 14, R * 1.05, k, a, a + TAU, 5, 6.5);
      return;
    }
    case SNAP: {
      // Dropped like a stone, strings whipping above.
      const wob = Math.sin(r.t * 50) * 3;
      for (const s of [-1, 1]) {
        streak(g, GOLD, s * 50, y - 26, -Math.PI / 2, 62 + wob * s, 4.6);
        streak(g, VEST, s * 33, y - 98, -Math.PI / 2, 44 - wob * s, 3.8);
      }
      swoosh(g, WATER, x, y - 12, R * 1.1, R * 0.82, 0.3, Math.PI - 0.3, 14);
      splash(g, x, y, R * 0.95, (r.t * 5) % 1, 0.15, Math.PI - 0.15, 4, 7);
      return;
    }
  }
}

export const roi: CharArt = { main: VEST, accent: GOLD, draw, strike };
