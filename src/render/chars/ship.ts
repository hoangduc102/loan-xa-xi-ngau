// Anh Ship: delivers anything, anywhere, late. Pinwheel on the helmet, mask under the chin, the
// big hot box on his back. His scooter has a face of its own and only shows up when he rides it.

import type { Hit } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig, type XY } from '../contracts.ts';
import { clamp, curve, dot, elbow, inked, mix, shinyEye, starPath, swirlEye, swoosh } from './li.ts';
import { rays, ribbon, streak, upright } from './roi.ts';

type G = CanvasRenderingContext2D;

const SKIN = '#F6BC8C';
const SKIN_LOW = '#E0935F';
const HAIR = '#74433F';
const HAIR_HI = '#A66A5C';
const JACKET = '#6FDDB4';
const JACKET_LOW = '#3DB48C';
const SHINE = '#FFF7C2'; // reflective stripe
const PANTS = '#6672C8';
const PANTS_LOW = '#4C56A6';
const GLOVE = '#6E5396';
const SANDAL = '#A9643C';
const HELMET = '#FFCE45';
const HELMET_LOW = '#F0A62F';
const BOX = '#FF8A5C';
const BOX_LOW = '#E3663F';
const MASK = '#A9E4F6';
const SCOOT = '#FF6F7F';
const SCOOT_LOW = '#D9475F';
const RUBBER = '#5F4378';
const STEEL = '#D8CDEC';
const CARD = '#EDB56E';
const MOUTH = '#8C2B4B';
const TONGUE = '#FF8FA6';
const TEAR = '#8FD8FF';

const TAU = Math.PI * 2;
const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Move numbers, see `Rig.move`. */
const HORN = 0, WEAVE = 1, TOSS = 2, DRIFT = 3, PARCEL = 4, REV = 5, WHEELIE = 6, BRAKE = 7, RUSH = 9, JAM = 10, BOXING = 11, DROP = 14, PUNCH = 19;

/** The moves he rides, with the place of the hand in the shared pose: tells how far the recovery is. */
const RIDES: Partial<Record<number, XY>> = {
  1: [44, -34], 3: [34, -40], 5: [22, -14], 6: [20, -12], 7: [44, -58], 14: [27, -58],
};

// ---------------------------------------------------------------- things he owns

/** A bowl of noodles with a smile: the sticker of his one-man company. */
function bowl(g: G, x: number, y: number, k: number): void {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  dot(g, C.cream, 0, 0, 13.5, 13.5);
  g.strokeStyle = C.ink;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(3, -4); g.lineTo(9, -12);
  g.moveTo(6, -4); g.lineTo(12, -9);
  g.stroke();
  g.beginPath();
  g.arc(-4.5, -3, 3.6, Math.PI, 0);
  g.arc(1.5, -3, 3.6, Math.PI, 0);
  g.closePath();
  inked(g, C.mung, 2.2);
  g.beginPath();
  g.moveTo(-10, -2.5); g.lineTo(10, -2.5);
  g.quadraticCurveTo(9, 9.5, 0, 9.5);
  g.quadraticCurveTo(-9, 9.5, -10, -2.5);
  g.closePath();
  inked(g, C.red, 2.4);
  dot(g, '#fff', -3.6, 1.6, 1.6);
  dot(g, '#fff', 3.8, 1.6, 1.6);
  curve(g, '#fff', 1.8, -2.6, 4.4, 0, 7, 2.8, 4.4);
  g.restore();
}

/** The hot box, `lid` radians open. */
function hotBox(p: Pen, lid: number): void {
  p.shape(BOX, (g) => g.roundRect(-20, -13, 40, 33, 6));
  p.detail((g) => {
    g.fillStyle = BOX_LOW;
    g.beginPath();
    g.roundRect(-17.7, 12, 35.4, 5.8, 3);
    g.fill();
    g.fillStyle = SHINE;
    g.fillRect(-17.7, -9, 35.4, 3.4);
    bowl(g, -3, 5, 0.92);
  });
  p.at(-19, -13, -lid, () => {
    p.shape(BOX, (g) => g.roundRect(-2, -10, 42, 11, 5));
    p.detail((g) => {
      curve(g, '#FFC3A6', 2.8, 4, -5.6, 14, -6.4, 26, -5.6);
      g.beginPath();
      g.roundRect(29, -3.4, 6, 6, 2);
      inked(g, STEEL, 2);
    });
  });
}

/** A small parcel with a strip of pink tape. */
function parcel(p: Pen, k: number): void {
  p.at(0, 0, 0, () => {
    p.shape(CARD, (g) => g.roundRect(-15, -14, 30, 27, 4));
    p.detail((g) => {
      g.fillStyle = '#FF9DBB';
      g.fillRect(-4, -11.8, 8, 22.6);
      g.fillStyle = '#C98A48';
      g.fillRect(-12.8, 6.4, 25.6, 4.4);
    });
  }, k);
}

/** Bulb horn, squeezed by `squeeze`. The hand is at the bulb. */
function bulbHorn(p: Pen, squeeze: number): void {
  p.shape(HELMET, (g) => {
    g.moveTo(5, -3.5);
    g.quadraticCurveTo(18, -4, 25, -13 - squeeze * 4);
    g.quadraticCurveTo(30, 0, 25, 13 + squeeze * 4);
    g.quadraticCurveTo(18, 4, 5, 3.5);
    g.closePath();
  }, 4);
  p.detail((g) => {
    curve(g, '#FFF3B8', 2.6, 11, -1.8, 18, -3, 22, -7.4);
    dot(g, HELMET_LOW, 24.6, 0, 2.2, 8 + squeeze * 3);
  });
  p.shape(C.red, (g) => g.ellipse(-3, 0, 9.5 + squeeze * 2, 8.5 - squeeze * 3.5, 0, 0, TAU), 4);
}

function phone(p: Pen, t: number): void {
  const a = Math.sin(t * 60) * 0.12;
  p.at(4, -13, 0.12 + a, () => {
    p.shape(GLOVE, (g) => g.roundRect(-8, -14, 16, 27, 4), 4);
    p.detail((g) => {
      g.fillStyle = '#C9FFEC';
      g.fillRect(-5, -10.4, 10, 18);
      dot(g, C.red, 0, -2.6, 3.4);
      dot(g, C.ink, 0, 4.4, 1.5);
    });
  });
}

/** Can of something very strong. */
function can(p: Pen): void {
  p.shape(C.red, (g) => g.roundRect(-7.5, -14, 15, 26, 4), 4);
  p.detail((g) => {
    g.fillStyle = STEEL;
    g.fillRect(-5.4, -12, 10.8, 3.2);
    g.beginPath();
    g.moveTo(2.4, -7); g.lineTo(-4, 2.4); g.lineTo(-0.4, 2.4); g.lineTo(-2, 9); g.lineTo(4.4, -0.8); g.lineTo(0.8, -0.8);
    g.closePath();
    g.fillStyle = C.mung;
    g.fill();
  });
}

/** Half helmet with a pinwheel; the origin is where it sits on the head's centre. */
function helmet(p: Pen, turn: number, wind: number): void {
  // Pinwheel first, so the shell covers its foot.
  p.at(3, -40, -0.1 - wind * 0.35, () => {
    p.tube(STEEL, 6.5, [[0, 2], [0, -12]], 3.6);
    const c = Math.cos(turn);
    const L = 21 * Math.max(0.24, Math.abs(c));
    const flip = c < 0 ? -1 : 1;
    for (const s of [-1, 1]) {
      p.shape(s * flip > 0 ? C.red : C.blue, (g) => {
        g.moveTo(0, -13);
        g.bezierCurveTo(s * L * 0.4, -22, s * L, -21, s * L, -14);
        g.bezierCurveTo(s * L, -9, s * L * 0.4, -9, 0, -13);
        g.closePath();
      }, 3.6);
    }
    p.shape(C.cream, (g) => g.arc(0, -13.5, 3.6, 0, TAU), 3);
  });
  p.shape(HELMET, (g) => {
    g.moveTo(-34, -5);
    g.bezierCurveTo(-37, -31, -17, -42, 3, -42);
    g.bezierCurveTo(25, -42, 40, -30, 37, -6);
    g.quadraticCurveTo(2, -14, -34, -5);
    g.closePath();
  });
  p.detail((g) => {
    // Cream racing stripe, shade at the back, shine on top
    g.beginPath();
    g.moveTo(-4, -39.6);
    g.quadraticCurveTo(4, -40.4, 11, -39);
    g.quadraticCurveTo(18, -26, 18, -12.4);
    g.quadraticCurveTo(10, -12.8, 2, -12.6);
    g.quadraticCurveTo(4, -26, -4, -39.6);
    g.closePath();
    g.fillStyle = C.cream;
    g.fill();
    curve(g, HELMET_LOW, 4.4, -30.6, -9.6, -31, -20, -26, -27);
    curve(g, '#FFF1B0', 4, -20, -31, -15, -35, -9, -37);
  });
  // Sunglasses pushed up over the rim
  p.shape(C.ink, (g) => {
    g.roundRect(-8, -26, 20, 13.5, 6);
    g.roundRect(17, -25.5, 18, 13, 6);
  }, 3.4);
  p.detail((g) => {
    curve(g, C.ink, 4, 11, -20, 14.5, -22, 18, -20);
    curve(g, C.ink, 3, -8, -20, -20, -18, -33, -11);
    g.fillStyle = '#7C5BB8';
    g.beginPath();
    g.roundRect(-5.6, -23.6, 15.2, 8.8, 4);
    g.roundRect(19.4, -23.2, 13.2, 8.4, 4);
    g.fill();
    curve(g, '#D9C2FF', 2.8, -2, -17.6, 0, -20.6, 3, -21.6);
    curve(g, '#D9C2FF', 2.8, 22.6, -17.6, 24.4, -20.4, 27, -21.4);
  });
}

// ---------------------------------------------------------------- scooter

type Feeling = 'happy' | 'wild' | 'scared';

function wheel(p: Pen, x: number, y: number, a: number): void {
  p.shape(RUBBER, (g) => g.arc(x, y, 10.5, 0, TAU));
  p.detail((g) => {
    dot(g, STEEL, x, y, 5.4);
    g.strokeStyle = C.ink;
    g.lineWidth = 2.2;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const c = Math.cos(a + i * 1.047) * 5.4, s = Math.sin(a + i * 1.047) * 5.4;
      g.moveTo(x - c, y - s); g.lineTo(x + c, y + s);
    }
    g.stroke();
  });
}

/** Faces right, wheels on y = 0. The rider sits at about (-12, -40) and holds (18, -51). */
function scooter(p: Pen, t: number, spin: number, feeling: Feeling): void {
  p.tube(STEEL, 9, [[-12, -8], [-46, -10]], 4);
  wheel(p, -26, -10.5, spin);
  wheel(p, 31, -10.5, spin);
  // Handlebar and mirror
  p.tube(STEEL, 5.5, [[27, -50], [30, -65]], 3.4);
  p.shape(C.cream, (g) => g.ellipse(31, -67, 6, 4.6, -0.2, 0, TAU), 3.4);
  p.tube(RUBBER, 8, [[26, -49], [14, -53]], 4);
  // One rounded piece from the seat over the footboard to the shield
  p.shape(SCOOT, (g) => {
    g.moveTo(-45, -18);
    g.bezierCurveTo(-48, -38, -30, -38, -5, -37);
    g.quadraticCurveTo(-1, -22, 8, -19);
    g.quadraticCurveTo(13, -30, 14, -48);
    g.quadraticCurveTo(24, -53, 31, -46);
    g.lineTo(33, -26);
    g.quadraticCurveTo(45, -24, 45, -11);
    g.quadraticCurveTo(38, -23, 29, -22);
    g.quadraticCurveTo(20, -20, 18, -8);
    g.lineTo(-12, -8);
    g.quadraticCurveTo(-15, -22, -27, -22.5);
    g.quadraticCurveTo(-39, -22, -45, -18);
    g.closePath();
  });
  p.detail((g) => {
    curve(g, SCOOT_LOW, 4, -10, -11, 4, -11, 15, -11);
    curve(g, '#FFB3BC', 3.4, -40, -27, -37, -33.4, -28, -34);
    curve(g, C.cream, 3.4, -30, -28.4, -18, -28.4, -9, -26);
  });
  p.shape(RUBBER, (g) => g.roundRect(-37, -43, 34, 8.5, 4), 4);
  // Headlight: a round little face
  p.at(35, -41, Math.sin(t * 40) * 0.03, () => {
    p.shape(C.cream, (g) => g.arc(0, 0, 13, 0, TAU));
    p.detail((g) => {
      dot(g, C.mung, 1, 1.4, 9.4);
      dot(g, C.pink, -6, 4.4, 2.6, 1.9);
      dot(g, C.pink, 9, 4.4, 2.2, 1.9);
      if (feeling === 'scared') {
        for (const x of [-3, 6.4]) {
          dot(g, '#fff', x, -1.6, 3.8, 4.4);
          dot(g, C.ink, x + 0.4, -1.2, 1.7);
        }
        g.beginPath();
        g.ellipse(2, 6.4, 3, 2.6, 0, 0, TAU);
        g.fillStyle = MOUTH;
        g.fill();
      } else {
        dot(g, C.ink, -2.8, -1, 2.3, 3.1);
        dot(g, C.ink, 6.4, -1, 2.2, 3.1);
        dot(g, '#fff', -3.4, -2.2, 0.9);
        dot(g, '#fff', 5.8, -2.2, 0.9);
        if (feeling === 'wild') {
          curve(g, C.ink, 2.6, -6.4, -6.6, -3, -5.6, -0.4, -3.8);
          curve(g, C.ink, 2.6, 4, -3.8, 6.8, -5.6, 9.6, -6.6);
        }
        curve(g, C.ink, 2.4, -1.4, 4.4, 2, 8, 5.6, 4.4);
      }
    });
  });
}

// ---------------------------------------------------------------- head

const headPath = (g: G) => {
  g.moveTo(-31, -2);
  g.bezierCurveTo(-31, -22, -17, -32, 1, -32);
  g.bezierCurveTo(21, -32, 34, -22, 34, -1);
  g.bezierCurveTo(37, 16, 23, 26, 5, 26);
  g.bezierCurveTo(-15, 26, -34, 17, -31, -2);
};

/** Mouth with a row of teeth. */
function grin(g: G, x: number, y: number, w: number, h: number): void {
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x, y + h * 0.3, x + w, y - 1);
  g.bezierCurveTo(x + w, y + h * 1.2, x - w, y + h * 1.3, x - w, y);
  g.closePath();
  g.fillStyle = MOUTH;
  g.fill();
  g.save();
  g.clip();
  dot(g, TONGUE, x, y + h * 1.02, w * 0.6, h * 0.36);
  g.fillStyle = '#fff';
  g.fillRect(x - w, y - 2, w * 2, h * 0.46);
  g.restore();
  g.strokeStyle = C.ink;
  g.lineWidth = 2.8;
  g.stroke();
}

function face(g: G, r: Rig): void {
  const { mood, t } = r;
  const L = -7, R = 20;
  g.globalAlpha = 0.85;
  dot(g, C.pink, -17, 12, 6, 4);
  dot(g, C.pink, 28.6, 11, 4.6, 3.8);
  g.globalAlpha = 1;
  curve(g, SKIN_LOW, 2.6, 6, 7.6, 9.5, 8.6, 8.6, 5);
  switch (mood) {
    case 'idle':
      shinyEye(g, L, 2, 6.2, 7.6, '#3E8F7C');
      shinyEye(g, R, 2, 5.8, 7.6, '#3E8F7C');
      grin(g, 7.6, 12.4, 9.6, 7.4);
      break;
    case 'blink':
      curve(g, C.ink, 3.4, L - 6.5, 1.5, L, 7.5, L + 6.5, 1.5);
      curve(g, C.ink, 3.4, R - 6, 1.5, R, 7.5, R + 6, 1.5);
      curve(g, C.ink, 3, 0, 14, 8, 20.5, 16, 13);
      break;
    case 'atk':
      shinyEye(g, L, 3, 6.2, 7, '#3E8F7C');
      shinyEye(g, R, 3, 5.8, 7, '#3E8F7C');
      curve(g, HAIR, 5.6, L - 9, -6.5, L, -5, L + 8, 0);
      curve(g, HAIR, 5.6, R - 7.5, 0, R, -5, R + 9, -6.5);
      grin(g, 7.6, 11.6, 11, 10.4);
      break;
    case 'win':
      curve(g, C.ink, 4, L - 7, 5, L, -7.5, L + 7, 5);
      curve(g, C.ink, 4, R - 6.5, 5, R, -7.5, R + 6.5, 5);
      grin(g, 7.6, 11.4, 12, 11);
      break;
    case 'hurt':
      g.strokeStyle = C.ink;
      g.lineWidth = 3.7;
      g.beginPath();
      g.moveTo(L - 7, -4); g.lineTo(L + 5.5, 2); g.lineTo(L - 7, 8);
      g.moveTo(R + 7, -4); g.lineTo(R - 5.5, 2); g.lineTo(R + 7, 8);
      g.stroke();
      dot(g, C.ink, 8, 17, 6, 5);
      dot(g, TONGUE, 8, 19, 3.6, 2);
      dot(g, TEAR, -20, -1, 2.6, 3.6, 0.5);
      break;
    case 'dizzy': {
      swirlEye(g, L, 1.5, 8.2, t * 7);
      swirlEye(g, R, 1.5, 7.6, -t * 7);
      const w = Math.sin(t * 9) * 1.3;
      g.strokeStyle = C.ink;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-1, 16 + w);
      g.quadraticCurveTo(3, 12 - w, 7, 16);
      g.quadraticCurveTo(11, 20 + w, 17, 15);
      g.stroke();
      break;
    }
    case 'sad': {
      const q = Math.sin(t * 10) * 0.6;
      shinyEye(g, L, 3, 6.6, 7.8, '#3E8F7C');
      shinyEye(g, R, 3, 6.2, 7.8, '#3E8F7C');
      dot(g, TEAR, L, 9.4, 5.6, 2.4 + q);
      dot(g, TEAR, R, 9.4, 5.2, 2.4 - q);
      curve(g, HAIR, 3.8, L - 8, -3, L - 2, -7, L + 5, -8.4);
      curve(g, HAIR, 3.8, R - 5, -8.4, R + 2, -7, R + 8, -3);
      curve(g, C.ink, 3, 1, 18 + q, 8, 11.5 - q, 14.6, 17.6 + q);
      break;
    }
  }
}

function head(p: Pen, r: Rig, bare: boolean, turn: number): void {
  if (bare) {
    // Helmet hair: flat on top, wild at the sides.
    p.shape(HAIR, (g) => {
      g.moveTo(-26, 6);
      g.quadraticCurveTo(-41, 9, -43, 0);
      g.quadraticCurveTo(-37, 1, -35, -4);
      g.quadraticCurveTo(-46, -10, -43, -19);
      g.quadraticCurveTo(-37, -14, -33, -16);
      g.bezierCurveTo(-33, -38, -12, -40, 2, -37);
      g.quadraticCurveTo(8, -46, 17, -44);
      g.quadraticCurveTo(14, -40, 17, -36);
      g.bezierCurveTo(30, -36, 38, -26, 37, -16);
      g.quadraticCurveTo(46, -14, 48, -22);
      g.quadraticCurveTo(51, -8, 36, -4);
      g.lineTo(0, 4);
      g.closePath();
    });
  } else {
    p.shape(HAIR, (g) => {
      g.moveTo(-26, 9);
      g.quadraticCurveTo(-40, 13, -42, 4);
      g.quadraticCurveTo(-37, 5, -36, 0);
      g.quadraticCurveTo(-41, -4, -35, -11);
      g.lineTo(-20, -14);
      g.closePath();
    });
  }
  p.shape(SKIN, headPath);
  p.shape(SKIN, (g) => g.ellipse(-28, 6, 6.2, 7.4, -0.2, 0, TAU), 3.6);
  // The mask waits under the chin.
  p.shape(MASK, (g) => {
    g.moveTo(-19, 17.6);
    g.quadraticCurveTo(-9, 25, 6, 25.6);
    g.quadraticCurveTo(22, 25, 31, 15.4);
    g.quadraticCurveTo(30, 34, 7, 34.6);
    g.quadraticCurveTo(-15, 34, -19, 17.6);
    g.closePath();
  }, 3.8);
  p.detail((g) => {
    dot(g, SKIN_LOW, -27.6, 6.4, 2.5, 3.7, -0.2);
    curve(g, C.ink, 2.4, -19, 18, -25, 14, -26, 10);
    curve(g, '#fff', 2.6, -8, 27.6, 6, 31, 20, 26.6);
    if (bare) {
      g.beginPath();
      g.moveTo(-31, -4);
      g.quadraticCurveTo(-24, -7, -21, -15);
      g.quadraticCurveTo(-10, -10, -2, -16);
      g.quadraticCurveTo(10, -10, 17, -17);
      g.quadraticCurveTo(25, -12, 34, -11);
      g.quadraticCurveTo(28, -33, 2, -34);
      g.quadraticCurveTo(-27, -33, -31, -4);
      g.closePath();
      g.fillStyle = HAIR;
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(-31, -4);
      g.quadraticCurveTo(-24, -7, -21, -15);
      g.quadraticCurveTo(-10, -10, -2, -16);
      g.quadraticCurveTo(10, -10, 17, -17);
      g.quadraticCurveTo(25, -12, 34, -11);
      g.stroke();
      curve(g, HAIR_HI, 4, -22, -25, -13, -33, -1, -33);
    }
    face(g, r);
  });
  if (!bare) helmet(p, turn, r.run);
}

// ---------------------------------------------------------------- body

function glove(p: Pen, x: number, y: number, a: number, far: boolean): void {
  p.at(x, y, a, () => {
    p.shape(SKIN, (g) => g.ellipse(4, 0, 6, 6.2, 0, 0, TAU), 4); // bare fingers
    p.shape(far ? '#584079' : GLOVE, (g) => g.roundRect(-8, -7, 12.5, 14, 5), 4);
    p.detail((g) => {
      curve(g, SHINE, 2.2, -4.6, -3.6, -4, 0, -4.6, 3.6);
      curve(g, SKIN_LOW, 1.8, 6, -2, 8, -1.6, 9, -2);
      curve(g, SKIN_LOW, 1.8, 6, 2, 8, 2, 9, 1.8);
    });
  });
}

function arm(p: Pen, side: number, sx: number, sy: number, x: number, y: number): void {
  const [ex, ey] = elbow(sx, sy, x, y, side);
  p.tube(side > 0 ? JACKET : JACKET_LOW, 13, [[sx, sy], [ex, ey], [x, y]]);
  glove(p, x, y, Math.atan2(y - ey, x - ex), side < 0);
}

function leg(p: Pen, hx: number, hy: number, kx: number, ky: number, fx: number, fy: number, far: boolean): void {
  p.tube(far ? PANTS_LOW : PANTS, 13, [[hx, hy], [kx, ky], [fx, fy - 5]]);
  p.shape(SKIN, (g) => {
    g.moveTo(fx - 7, fy);
    g.quadraticCurveTo(fx - 8, fy - 8, fx, fy - 8);
    g.quadraticCurveTo(fx + 12, fy - 7, fx + 12, fy);
    g.closePath();
  }, 3.8);
  p.shape(SANDAL, (g) => g.roundRect(fx - 9.5, fy - 1.4, 23, 5.2, 2.4), 3.4);
  p.detail((g) => curve(g, SANDAL, 3.6, fx + 1, fy - 7, fx + 5, fy - 5.5, fx + 6, fy - 1));
}

function torso(p: Pen, x: number, y: number): void {
  p.at(x, y, 0, () => {
    p.shape(PANTS, (g) => g.roundRect(-14, 6, 29, 13, 6));
    p.shape(JACKET, (g) => {
      g.moveTo(-12, -17);
      g.quadraticCurveTo(1, -21, 14, -17);
      g.quadraticCurveTo(20, -4, 18.5, 11);
      g.quadraticCurveTo(2, 15.6, -17, 11);
      g.quadraticCurveTo(-18, -4, -12, -17);
      g.closePath();
    });
    p.detail((g) => {
      g.save();
      g.beginPath();
      g.moveTo(-15.6, 0);
      g.quadraticCurveTo(2, 4, 17.4, 0);
      g.lineTo(17.2, 6);
      g.quadraticCurveTo(2, 10, -15.6, 6);
      g.closePath();
      g.fillStyle = SHINE;
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 1.8;
      g.stroke();
      g.restore();
      curve(g, C.ink, 2.2, 5, -15, 6.4, -4, 5.6, 12);
      curve(g, JACKET_LOW, 3.2, -13, -8, -14.6, -4, -14.8, -2);
      // Strap of the hot box
      curve(g, BOX_LOW, 4.4, -8, -17, -4, -8, -13, 1);
    });
  });
}

interface Look {
  bare?: boolean; // no helmet on
  box?: 'back' | 'hands'; // otherwise it is nowhere
  lid?: number;
}

/** Shifts the front hand of the shared poses so that what he holds is not in his face. */
function reach(r: Rig): readonly [number, number] {
  const [x, y] = r.pf;
  const k = smooth(ramp(r.wind, 0.1, 0.5));
  switch (r.move) {
    case HORN: return r.wind < 1 ? [Math.max(0, 36 - x) * k, Math.max(0, -y - 36) * k] : [0, 0];
    case PARCEL: return r.wind < 1 ? [-16 * k * clamp((20 - x) / 44, 0, 1), -18 * k * clamp((20 - x) / 44, 0, 1)] : [0, 0];
    case RUSH: return [(27 - x) * k * (r.wind < 1 || r.hit > 0 ? 1 : 0.7), (-39 - y) * k * (r.wind < 1 || r.hit > 0 ? 1 : 0.7)];
    case JAM: return [Math.max(0, 46 - x) * k, 0];
    default: return [0, 0];
  }
}

/** `ride` 0..1: how far he sits on the scooter instead of standing. */
function rider(p: Pen, r: Rig, ride: number, look: Look, under?: () => void, held?: () => void): void {
  const { t, mood } = r;
  const m = (a: number, b: number) => mix(a, b, ride);
  const bx = m(r.body[0], -12), by = m(r.body[1], -48);
  const hx = m(r.head[0], -7), hy = m(r.head[1], -84);
  const wideArms = mood === 'win' || mood === 'hurt' || mood === 'dizzy' || (r.move < 0 && r.air);
  const calm = r.move < 0 && !wideArms;
  let fx = r.pf[0], fy = r.pf[1];
  if (!r.armed) {
    const [ox, oy] = reach(r);
    fx = m(fx + (wideArms ? 13 : calm ? 5 : ox), 18);
    fy = m(fy + (calm ? 5 : oy), -51);
  }
  const kx = m(r.pb[0] - (wideArms ? 12 : calm ? 3 : 0), 10);
  const ky = m(r.pb[1] + (calm ? 6 : 0), -52);
  const turn = t * (6 + r.run * 14 + ride * 14 + (r.air ? 6 : 0));

  if (look.box === 'back') {
    const bounce = Math.sin(t * 24) * (r.run * 1.4 + ride) + clamp(-r.vy * 0.3, -4, 4);
    p.at(bx - 35, by - 9 + bounce, -0.06 - r.run * 0.05, () => hotBox(p, look.lid ?? 0));
  }
  const across = r.move === PUNCH && kx > 8; // the back hand comes through
  if (ride < 0.5 && !across) arm(p, -1, bx - 11, by - 9, kx, ky);
  under?.();
  if (ride > 0.3) {
    leg(p, bx + 4, by + 12, bx + 22, by + 12, 6, -18, false);
  } else {
    leg(p, bx - 7, by + 12, (bx - 7 + r.fb[0]) / 2 + 1, -9, r.fb[0], r.fb[1] - ride * 20, true);
    leg(p, bx + 8, by + 12, (bx + 8 + r.ff[0]) / 2 + 1, -9, r.ff[0], r.ff[1] - ride * 20, false);
  }
  torso(p, bx, by);
  const front = () => {
    arm(p, 1, bx + 12, by - 8, fx, fy);
    if (held && r.move !== PARCEL) p.at(fx, fy, 0, held);
  };
  // Arms stay behind the big head unless the hand would vanish there.
  const early = ride < 0.5 && (r.move === PARCEL || r.move === TOSS || ((fx - hx) / 32) ** 2 + ((fy - hy) / 30) ** 2 > 1);
  if (early) front();
  if (across) arm(p, -1, bx - 6, by - 6, kx, ky);
  p.at(hx, hy, r.headRot * (1 - ride * 0.6), () => head(p, r, !!look.bare, turn));
  if (!early) front();
  if (held && r.move === PARCEL) p.at(fx, fy, 0, held); // the box is not to be hidden by the helmet
}

/** Turns around a point. */
const about = (p: Pen, x: number, y: number, a: number, draw: () => void) => p.at(x, y, a, () => p.at(-x, -y, 0, draw));

function riding(p: Pen, r: Rig, hand: XY): void {
  const { t, move } = r;
  const after = r.wind >= 1 && r.hit === 0;
  const back = 1 - Math.hypot(r.pf[0] - 20, r.pf[1] + 25) / Math.hypot(hand[0] - 20, hand[1] + 25);
  const on = after ? 1 - smooth(ramp(back, 0.6, 0.97)) : smooth(ramp(r.wind, 0.08, 0.45));
  const go = after ? on * clamp(1 - back * 1.4, 0, 1) : r.wind < 1 ? ramp(r.wind, 0.7, 1) : 1; // how far into the stunt
  const charge = r.charge;
  const shake = move === REV && r.wind < 1 ? Math.sin(t * 90) * (0.6 + charge * 2) : 0;
  const spin = move === BRAKE ? (go > 0.5 ? 0.4 : t * 30) : t * (move === REV ? 24 + charge * 40 : 34);
  const feeling: Feeling = move === DROP || move === BRAKE ? 'scared' : move === REV || move === WHEELIE ? 'wild' : 'happy';

  let tilt = 0;
  let px = 0;
  if (move === WEAVE) tilt = -0.3 * go + Math.sin(r.hit * 11) * 0.16; // against the lean of the shared pose
  else if (move === REV) { tilt = go > 0 ? -0.26 * go : -0.05 - charge * 0.09; px = -26; }
  else if (move === WHEELIE) { tilt = -0.72 * go; px = -26; }
  else if (move === BRAKE) { tilt = 0.24 * go; px = 31; }
  else if (move === DROP) tilt = 0.16 * go;

  const body = () => rider(p, r, on, { box: 'back' }, () => {
    if (on > 0.05) {
      const size = 0.35 + 0.65 * on;
      p.at(0, 0, 0, () => {
        if (move === REV && r.wind < 1) {
          // The back wheel burns on the spot.
          for (let i = 0; i < 4; i++) {
            const q = (t * 2.6 + i / 4) % 1;
            puff(p, -36 - q * (26 + charge * 34), -7 - q * (12 + charge * 22), (7 + q * (6 + charge * 15)) * (1 - q * 0.35), i);
          }
        }
        scooter(p, t, spin, feeling);
        if (move === REV && charge > 0.35) flame(p, -48, -10, 8 + charge * 16 + Math.sin(t * 60) * 3);
      }, size);
    }
  });
  about(p, px, move === WEAVE || move === DROP ? -36 : 0, tilt, () => p.at(shake, 0, 0, body));
}

function puff(p: Pen, x: number, y: number, s: number, turn: number): void {
  if (s < 3) return;
  p.shape(C.cream, (g) => smokePath(g, x, y, s, turn), 3.4);
}

function smokePath(g: G, x: number, y: number, s: number, turn: number): void {
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TAU;
    g.arc(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.55, s * 0.48, a - 1.4, a + 1.4);
  }
  g.closePath();
}

/** Flame out of the exhaust, pointing back. */
function flame(p: Pen, x: number, y: number, len: number): void {
  p.shape(C.orange, (g) => {
    g.moveTo(x, y - 5);
    g.quadraticCurveTo(x - len * 0.4, y - 9, x - len, y - 4);
    g.quadraticCurveTo(x - len * 0.7, y, x - len * 0.85, y + 5);
    g.quadraticCurveTo(x - len * 0.3, y + 7, x, y + 5);
    g.closePath();
  }, 3.4);
  p.detail((g) => dot(g, C.mung, x - len * 0.25, y, len * 0.26, 3));
}

// ---------------------------------------------------------------- draw

function draw(p: Pen, r: Rig): void {
  const hand = RIDES[r.move];
  if (hand) {
    if (r.pose === 'crouch') return upright(p, r, () => riding(p, r, hand));
    return riding(p, r, hand);
  }
  const { t, move, wind, hit } = r;
  const after = wind >= 1 && hit === 0;
  const free = !r.armed;
  switch (move) {
    case HORN: {
      const squeeze = hit > 0 ? 1 - hit * 0.5 : 0;
      return rider(p, r, 0, { box: 'back' }, undefined, free ? () => p.at(4, -2, -0.06, () => bulbHorn(p, squeeze), 1.12) : undefined);
    }
    case TOSS: {
      // The helmet leaves the head, spins overhead and drops back on.
      const air = wind >= 1 && r.pf[1] < -44;
      rider(p, r, 0, { box: 'back', bare: air });
      if (air) {
        const up = hit > 0 ? Math.sin(hit * Math.PI * 0.8) : ramp(-r.pf[1], 44, 98) * 0.5;
        p.at(9, -92 - up * 24, hit * 11, () => p.at(0, 22, 0, () => helmet(p, t * 40, 0)), 0.92);
      }
      return;
    }
    case PARCEL: {
      const thrown = wind >= 1;
      return rider(p, r, 0, { box: 'back', lid: thrown ? 0 : 0.9 * Math.sin(ramp(wind, 0, 0.75) * Math.PI) }, undefined,
        thrown || !free ? undefined : () => p.at(-1, -14, -0.2, () => parcel(p, ramp(wind, 0.1, 0.35) + 0.01)));
    }
    case RUSH: {
      // Downs the can; then steam comes out of his ears.
      const drunk = after || hit > 0;
      if (drunk) {
        const q = (t * 3) % 1;
        for (const s of [-1, 1]) puff(p, 2 + s * (38 + q * 16), -60 - q * 10, 10 * (1 - q * 0.6), s);
      }
      return rider(p, r, 0, { box: 'back' }, undefined, free ? () => p.at(-1, -5, after ? 0.2 : -1.2 * ramp(wind, 0.45, 0.8), () => can(p)) : undefined);
    }
    case JAM: {
      rider(p, r, 0, { box: 'back' }, undefined, free ? () => phone(p, t) : undefined);
      if (free && wind > 0.6) {
        p.detail((g) => {
          // Orders keep coming in.
          for (const s of [-1, 1]) {
            curve(g, C.ink, 4, r.pf[0] + 4 + s * 17, r.pf[1] - 24, r.pf[0] + 4 + s * 23, r.pf[1] - 14, r.pf[0] + 4 + s * 17, r.pf[1] - 4);
          }
        });
      }
      return;
    }
    case BOXING: {
      const out = wind > 0.35 && !(after && r.pf[0] < 27);
      if (!out) return rider(p, r, 0, { box: 'back' });
      return rider(p, r, 0, {}, undefined, () => p.at(free ? 20 : 0, free ? 0 : 26, hit > 0 ? 0.25 : 0, () => hotBox(p, hit > 0 ? 0.5 : 0.1), 1.06));
    }
    default:
      return rider(p, r, 0, { box: 'back' });
  }
}

// ---------------------------------------------------------------- strikes

function smoke(g: G, x: number, y: number, s: number, turn: number, fill: string = C.cream): void {
  if (s < 3) return;
  g.beginPath();
  smokePath(g, x, y, s, turn);
  inked(g, fill, 3.4);
  curve(g, '#E5D3DD', 2.6, x - s * 0.1, y + s * 0.5, x + s * 0.5, y + s * 0.5, x + s * 0.55, y);
}

function bang(g: G, x: number, y: number, s: number, rot: number, fill: string, n = 8): void {
  if (s < 3) return;
  g.beginPath();
  starPath(g, x, y, s, s * 0.55, rot, n);
  inked(g, fill, 3.6);
  g.beginPath();
  starPath(g, x, y, s * 0.55, s * 0.3, rot, n);
  g.fillStyle = '#fff';
  g.fill();
}

function shoutWord(g: G, text: string, x: number, y: number, size: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(-0.12);
  if (g.getTransform().a < 0) g.scale(-1, 1); // he faces left: the letters must not
  g.font = `${Math.round(size)}px "Coiny", "Arial Rounded MT Bold", sans-serif`;
  g.textAlign = 'center';
  g.strokeStyle = C.cream;
  g.lineWidth = 13;
  g.strokeText(text, 0, 0);
  g.strokeStyle = C.ink;
  g.lineWidth = 7;
  g.strokeText(text, 0, 0);
  g.fillStyle = color;
  g.fillText(text, 0, 0);
  g.restore();
}

/** Tyre mark on the ground, from x0 to x1. */
function skid(g: G, x0: number, x1: number, y: number): void {
  g.save();
  g.strokeStyle = C.ink;
  g.lineCap = 'butt';
  g.lineWidth = 6;
  g.setLineDash([7, 4]);
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();
  g.restore();
}

function spark(g: G, x: number, y: number, s: number): void {
  if (s < 2) return;
  g.beginPath();
  starPath(g, x, y, s, s * 0.36, 0, 4);
  inked(g, C.mung, 2.6);
}

function strike(g: G, r: Rig, h: Hit): void {
  const k = r.hit;
  if (k <= 0) return;
  const e = 1 - (1 - k) * (1 - k);
  const f = 0.5 + 0.5 * clamp((1 - k) * 2.2, 0, 1);
  const { x, y, r: R } = h;
  g.globalAlpha *= clamp((1 - k) * 5, 0.3, 1);

  switch (r.move) {
    case HORN: {
      // Three rings of noise
      for (let i = 2; i >= 0; i--) {
        const d = 14 + i * 15 + e * 12;
        swoosh(g, i % 2 ? C.cream : C.mung, x - 14, y + 2, d, d * 1.05, -0.85, 0.85, 8 * f, 3.6);
      }
      shoutWord(g, 'BÍP!', x + 14, y - 46 - e * 8, 30 + 8 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.6), C.mung);
      return;
    }
    case PUNCH: {
      bang(g, x + 6, y, R * (0.62 + 0.3 * e) * f + 4, k * 0.4, C.orange, 9);
      for (const d of [-1, 0, 1]) streak(g, d ? C.cream : JACKET, -26 - Math.abs(d) * 6, y + 14 + d * 14, Math.PI, 30 + e * 18 - Math.abs(d) * 8, 4 * f);
      spark(g, x + R * 0.8, y - R * 0.8 - e * 8, 10 * f);
      return;
    }
    case WEAVE: {
      // S-shaped skid behind, wind at the front
      g.save();
      g.lineCap = 'butt';
      g.strokeStyle = C.ink;
      g.lineWidth = 6;
      g.setLineDash([7, 4]);
      g.beginPath();
      g.moveTo(-30, -1);
      g.bezierCurveTo(-50, 9, -62, -9, -84 - e * 26, 1);
      g.stroke();
      g.restore();
      swoosh(g, C.cream, x - R * 0.7, y - 2, R * 1.75, R * 1.15, -0.95, 0.8, 13 * f);
      swoosh(g, SCOOT, x - R * 0.7, y - 2, R * 1.4, R * 0.9, -0.8, 0.65, 8 * f);
      for (let i = 0; i < 3; i++) {
        const q = (k * 3 + i / 3) % 1;
        smoke(g, -48 - q * 34, -12 - q * 12, 11 * (1 - q * 0.6), i);
      }
      return;
    }
    case TOSS: {
      const a = k * 12;
      ribbon(g, C.red, x, y - 6, R * 1.1, R * 0.32, a, a + 2.2, 12 * f);
      ribbon(g, C.blue, x, y - 6, R * 1.1, R * 0.32, a + Math.PI, a + Math.PI + 2.2, 12 * f);
      for (const s of [-1, 1]) streak(g, C.cream, x - 6 + s * 44, y + 36, Math.PI / 2, 30, 3.8 * f);
      spark(g, x + R * 0.9, y - R * 0.6, 11 * f);
      spark(g, x - R * 0.95, y - R * 0.3, 8 * f);
      return;
    }
    case DRIFT: {
      // Doughnut: a ring of rubber on the ground and the smoke it raises
      const a = k * 9;
      g.save();
      g.lineCap = 'butt';
      g.strokeStyle = C.ink;
      g.lineWidth = 6;
      g.setLineDash([8, 4]);
      g.beginPath();
      g.ellipse(x, 0, R * 0.92, 11, 0, a - 4.4, a);
      g.stroke();
      g.restore();
      ribbon(g, SCOOT, x, y - 4, R * 1.04, R * 0.24, a - 2.2, a, 15 * f);
      ribbon(g, C.cream, x, y + 8, R * 0.98, R * 0.22, a + 1.2, a + 3, 11 * f);
      for (let i = 0; i < 4; i++) {
        const b = a - 0.7 - i * 0.75;
        smoke(g, x + Math.cos(b) * R * 1.02, -6 + Math.sin(b) * 9, (15 - i * 2.6) * f, i);
      }
      return;
    }
    case REV: {
      // Headlight first, then everything else
      const L = 62 + e * 22;
      g.save();
      g.globalAlpha *= 0.6;
      g.beginPath();
      g.moveTo(44, -50);
      g.lineTo(44 + L, -78 - e * 8);
      g.quadraticCurveTo(56 + L, -44, 44 + L, -10);
      g.lineTo(44, -34);
      g.closePath();
      g.fillStyle = C.mung;
      g.fill();
      g.restore();
      swoosh(g, C.orange, x - R * 0.5, y, R * 1.6, R * 1.2, -1.1, 0.95, 16 * f);
      swoosh(g, C.mung, x - R * 0.5, y, R * 1.22, R * 0.92, -0.9, 0.75, 9 * f);
      for (const d of [0, 1, 2]) streak(g, d === 1 ? C.mung : C.orange, -50 - d * 4, -14 - d * 22, Math.PI, 40 + e * 26, 5 * f);
      smoke(g, -66 - e * 22, -8, 15 * f, 0);
      smoke(g, -90 - e * 26, -12, 11 * f, 1);
      return;
    }
    case WHEELIE: {
      swoosh(g, SCOOT, x - R * 0.7, y + 6, R * 1.7, R * 1.6, 0.2, -1.5, 15 * f);
      swoosh(g, C.cream, x - R * 0.7, y + 6, R * 1.36, R * 1.28, 0.1, -1.3, 9 * f);
      for (let i = 0; i < 4; i++) {
        const q = (k * 4 + i / 4) % 1;
        smoke(g, -34 - q * 14 + (i % 2) * 12, 4 + q * 34, 13 * (1 - q * 0.65), i);
      }
      spark(g, x + R * 0.7, y - R * 0.75, 12 * f);
      return;
    }
    case BRAKE: {
      // Sparks fly ahead, rubber burns behind.
      const d = Math.abs(x);
      skid(g, -d - 26, -14, 1);
      for (let i = 0; i < 3; i++) smoke(g, -d + 14 - i * 17 - e * 10, -9 - i * 9 - e * 8, (18 - i * 3) * f, i, i === 1 ? '#FFD9B0' : C.cream);
      swoosh(g, C.mung, d - R * 0.8, y + 6, R * 1.5, R * 1.1, -0.95, 0.45, 12 * f);
      rays(g, 34, -6, 22 + e * 12, 40 + e * 20, -0.75, -0.05, 3, C.orange, 4);
      spark(g, d + 6 + e * 10, -28 - e * 16, 11 * f);
      spark(g, d + 22 + e * 12, -8 - e * 8, 8 * f);
      shoutWord(g, 'KÉT!', -d + 6, -62 - e * 8, 24, C.orange);
      return;
    }
    case BOXING: {
      const a = k * 8 - 0.6;
      ribbon(g, BOX, x, y + 16, R * 1.04, R * 0.24, a - 2.5, a, 20 * f);
      ribbon(g, C.mung, x, y + 28, R * 0.94, R * 0.22, a - 2.2, a - 0.2, 9 * f);
      // Somebody's lunch
      for (let i = 0; i < 3; i++) {
        const b = a - 0.4 - i * 0.9;
        const nx = x + Math.cos(b) * R * 1.1, ny = y - 8 + Math.sin(b) * R * 0.4 - e * 14;
        for (const [c, w] of [[C.ink, 6.4], [C.mung, 3]] as const) {
          g.strokeStyle = c;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(nx - 11, ny);
          g.bezierCurveTo(nx - 6, ny - 9, nx - 2, ny + 9, nx + 2, ny);
          g.bezierCurveTo(nx + 5, ny - 8, nx + 8, ny + 4, nx + 12, ny - 2);
          g.stroke();
        }
      }
      return;
    }
    case DROP: {
      const wob = Math.sin(r.t * 50) * 3;
      for (const s of [-1, 1]) {
        streak(g, SCOOT, s * 58, y - 34, -Math.PI / 2, 56 + wob * s, 4.6);
        streak(g, C.cream, s * 40, y - 112, -Math.PI / 2, 36 - wob * s, 3.8);
      }
      swoosh(g, C.mung, x, y - 14, R * 1.3, R * 0.8, 0.35, Math.PI - 0.35, 14);
      rays(g, x, y - 12, R * 0.94, R * 1.22, 0.6, Math.PI - 0.6, 5, C.orange, 4);
      return;
    }
  }
}

export const ship: CharArt = { main: JACKET_LOW, accent: C.orange, draw, strike };
