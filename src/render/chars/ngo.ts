// Ngoại Chổi: a small round grandma with a big head, glasses halfway down her nose and a feather duster.

import type { Hit } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig, type XY } from '../contracts.ts';
import {
  clamp, curve, dot, elbow, gripping, inked, keyed, mix, phase, puff, readPhase, shinyEye, starPath, streak, swirlEye, swoosh,
} from './li.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const SKIN = '#F3BF98';
const SKIN_LOW = '#DB9A78';
const SILVER = '#E2DDF0';
const SILVER_LOW = '#B9AED6';
const PLUM = '#AE69CC';
const PLUM_LOW = '#8A4BAA';
const TROUSERS = '#6A5486';
const JADE = '#57C9B4';
const JADE_LOW = '#2F9A8A';
const BAMBOO = '#F0CB6E';
const FEATHER = '#F5873A';
const RUST = '#C9502E';
const TAIL = '#2F9A8A'; // the one green feather every rooster has
const BETEL = '#E0364F';
const MOUTH = '#8A2348';
const TONGUE = '#FF8FA6';
const TEAR = '#8FD8FF';
const CHECK = '#6A4C86';
const LENS = '#EAF8FD';

// ---------------------------------------------------------------- things she holds

type Quad = readonly [cx: number, cy: number, x: number, y: number, backX: number, backY: number];
// Overlapping feather tips along one side of the duster: control, tip, and the notch behind it.
const FRINGE: readonly Quad[] = [[13, -10, 25, -10.5, 21, -7], [24, -14, 36, -13, 32, -8.5], [35, -16, 48, -13.5, 44, -7]];

function plume(g: G): void {
  g.moveTo(11, -3.4);
  for (const [cx, cy, x, y, bx, by] of FRINGE) {
    g.quadraticCurveTo(cx, cy, x, y);
    g.lineTo(bx, by);
  }
  g.quadraticCurveTo(54, -7, 57, 0);
  g.quadraticCurveTo(54, 7, 44, 7);
  for (let i = FRINGE.length - 1; i >= 0; i--) {
    const [cx, cy, x, y] = FRINGE[i]!;
    g.lineTo(x, -y);
    const root = FRINGE[i - 1];
    g.quadraticCurveTo(cx, -cy, root ? root[4] : 11, root ? -root[5] : 3.4);
  }
  g.closePath();
}

const tailFeather = (g: G) => {
  g.moveTo(-6, -4);
  g.quadraticCurveTo(10, -9, 24, 2);
  g.quadraticCurveTo(9, 8, -6, 4);
  g.closePath();
};

function plumeMarks(g: G): void {
  // Darker barbs, each row tucked under the next.
  g.fillStyle = RUST;
  for (const [x, w] of [[15, 5], [25.5, 8], [36.5, 9]] as const) {
    g.beginPath();
    g.moveTo(x, -w);
    g.quadraticCurveTo(x + 9, -w * 0.4, x + 9, 0);
    g.quadraticCurveTo(x + 9, w * 0.4, x, w);
    g.quadraticCurveTo(x + 4.5, 0, x, -w);
    g.fill();
  }
  curve(g, '#FFC07A', 2.6, 40, -8.6, 48, -7, 52, -2.5);
}

/** The feather duster along `dir`, hand at (x, y). `lag` bends the tail feathers. */
function duster(p: Pen, x: number, y: number, dir: number, lag = 0, k = 1): void {
  p.at(x, y, dir, () => {
    p.tube(BAMBOO, 6.4, [[-13, 0], [22, 0]], 3.6);
    p.at(47, -4, -0.42 + lag, () => p.shape(TAIL, tailFeather, 3.4));
    p.at(47, 4, 0.42 + lag, () => p.shape(RUST, tailFeather, 3.4));
    p.shape(FEATHER, plume, 3.8);
    p.detail((g) => {
      plumeMarks(g);
      curve(g, RUST, 2, -4, -2.4, -3.2, 0, -4, 2.4);
    });
  }, k);
}

const fanBlade = (g: G) => {
  g.moveTo(8, -4.5);
  g.bezierCurveTo(12, -19, 30, -24, 46, -20);
  g.quadraticCurveTo(52, 0, 46, 20);
  g.bezierCurveTo(30, 24, 12, 19, 8, 4.5);
  g.closePath();
};

/** Quạt mo: a fan cut from the sheath of an areca leaf. */
function palmFan(p: Pen, x: number, y: number, dir: number, charge: number, t: number): void {
  p.at(x, y, dir, () => {
    p.tube('#C98F52', 8, [[-9, 0], [12, 0]], 3.6);
    p.shape('#F2D39A', fanBlade);
    p.detail((g) => {
      if (charge > 0) {
        // Air winding up behind the fan while she holds it back.
        for (let i = 0; i < 3; i++) {
          const a = t * 9 + (i / 3) * TAU;
          const d = 40 - charge * 8 + i * 2;
          for (const [color, w] of [[C.ink, 7], [i ? '#fff' : C.sky, 3.2]] as const) {
            g.strokeStyle = color;
            g.lineWidth = w;
            g.beginPath();
            g.arc(28, 0, d, a, a + 0.5 + charge * 0.9);
            g.stroke();
          }
        }
      }
      for (const s of [-1, 1]) {
        curve(g, '#D9A860', 2.6, 13, s * 3, 28, s * 5, 44, s * 6);
        curve(g, '#D9A860', 2.6, 14, s * 6.5, 26, s * 13, 43, s * 14);
      }
      curve(g, '#FFF0CC', 3, 18, -13, 28, -18, 40, -17.6);
    });
  });
}

/** Dầu gió xanh: the little green bottle that cures everything. */
function oilBottle(p: Pen, x: number, y: number, rot: number): void {
  p.at(x, y, rot, () => {
    p.shape(C.mung, (g) => g.roundRect(-4.5, -21, 9, 8, 2), 3.4);
    p.shape('#3FB86B', (g) => g.roundRect(-8, -14, 16, 22, 5), 3.8);
    p.detail((g) => {
      g.fillStyle = C.cream;
      g.fillRect(-6, -6.5, 12, 9);
      g.fillStyle = C.red;
      g.fillRect(-1.3, -5.4, 2.6, 6.8);
      g.fillRect(-3.6, -3.2, 7.2, 2.6);
    });
  });
}

function riceBowl(p: Pen, x: number, y: number, t: number): void {
  p.detail((g) => {
    for (let i = -1; i <= 1; i++) {
      const s = Math.sin(t * 6 + i * 2) * 3;
      const top = y - 38 - Math.abs(i) * -4;
      curve(g, C.ink, 6.4, x + i * 8, y - 20, x + i * 8 + s + 4, y - 29, x + i * 8 + s, top);
      curve(g, '#fff', 2.8, x + i * 8, y - 20, x + i * 8 + s + 4, y - 29, x + i * 8 + s, top);
    }
  });
  p.at(x, y, 0, () => {
    p.shape('#fff', (g) => {
      g.moveTo(-16, -8);
      g.bezierCurveTo(-15, -22, -5, -20, -2, -23);
      g.bezierCurveTo(6, -26, 15, -20, 16, -8);
      g.closePath();
    }, 3.8);
    p.shape(C.sky, (g) => {
      g.moveTo(-18, -9);
      g.lineTo(18, -9);
      g.bezierCurveTo(17, 3, 9, 8, 6, 8);
      g.lineTo(-6, 8);
      g.bezierCurveTo(-9, 8, -17, 3, -18, -9);
    }, 3.8);
    p.detail((g) => curve(g, C.blue, 3, -14, -2.5, 0, 1.5, 14, -2.5));
  });
}

function ladle(p: Pen, x: number, y: number, dir: number): void {
  p.at(x, y, dir, () => {
    p.tube('#C98F52', 6.4, [[-10, 0], [24, 0]], 3.6);
    p.shape(BAMBOO, (g) => g.ellipse(34, 0, 14, 11, 0, 0, TAU), 3.8);
    p.detail((g) => {
      for (const [dx, dy] of [[30, -3], [36, -4], [33, 3], [39, 2]] as const) dot(g, '#fff', dx, dy, 3.6, 2.8, 0.4);
    });
  });
}

// ---------------------------------------------------------------- body

function leg(p: Pen, hx: number, foot: readonly [number, number]): void {
  const [fx, fy] = foot;
  const hy = -15;
  const len = Math.hypot(fx - hx, fy - hy);
  const lift = clamp((-fy - 4) / 12, 0, 1);
  p.at(fx, fy, lift * (fx < 0 ? 0.8 : -0.35), () => {
    p.shape(SKIN, (g) => g.ellipse(-3, -3, 7, 6, 0, 0, TAU), 3.4);
    p.shape(JADE, (g) => {
      g.moveTo(-10, 0);
      g.quadraticCurveTo(-4, -0.5, 0, -4);
      g.bezierCurveTo(3, -11, 14, -10, 15.5, -1);
      g.quadraticCurveTo(16.5, 5, 11, 5);
      g.lineTo(-7, 5);
      g.quadraticCurveTo(-11, 4.6, -10, 0);
    }, 3.6);
    p.detail((g) => {
      for (const [x, y] of [[4, -4], [8.4, -5.4], [12, -2.6], [7.6, -1]] as const) dot(g, JADE_LOW, x, y, 1.6);
    });
  });
  p.at(hx, hy, Math.atan2(fy - hy, fx - hx) - Math.PI / 2, () => p.shape(TROUSERS, (g) => {
    g.moveTo(-7.5, -3);
    g.lineTo(-9, len - 5);
    g.quadraticCurveTo(0, len - 2, 9, len - 5);
    g.lineTo(7.5, -3);
    g.closePath();
  }));
}

function arm(p: Pen, side: number, hx: number, hy: number, low = false): void {
  const sx = side * 13;
  const sy = -26;
  const [cx, cy] = low ? [(sx + hx) / 2 + side * 5, (sy + hy) / 2 + 5] as const : elbow(sx, sy, hx, hy, side);
  const k = 0.74;
  const ax = mix(sx, cx, k);
  const ay = mix(sy, cy, k);
  p.tube(SKIN, 10, [[sx, sy], [cx, cy], [hx, hy]]);
  p.tube(PLUM, 15, [[sx, sy], [ax, ay], [mix(ax, mix(cx, hx, k), k), mix(ay, mix(cy, hy, k), k)]]);
  p.shape(SKIN, (g) => g.arc(hx, hy, 6.2, 0, TAU), 3.8);
}

const blouse = (g: G) => {
  g.moveTo(-9, -40);
  g.bezierCurveTo(-18, -33, -24, -22, -22, -12);
  g.quadraticCurveTo(0, -7, 22, -12);
  g.bezierCurveTo(24, -22, 18, -33, 10, -40);
  g.closePath();
};

function flower(g: G, x: number, y: number, s: number): void {
  g.fillStyle = C.cream;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.moveTo(x, y);
    g.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.74, 0, TAU);
  }
  g.fill();
  dot(g, C.mung, x, y, s * 0.66);
}

/** Khăn rằn round the neck, one end flying behind her. */
function scarfTail(p: Pen, r: Rig): void {
  const wave = Math.sin(r.t * 3.4) * 0.08 + r.run * Math.sin(r.t * 15) * 0.1;
  p.at(-12, -34, 2.5 + r.run * 0.5 + clamp(-r.vy * 0.05, -0.5, 0.7) + wave, () => {
    p.shape(C.cream, (g) => {
      g.moveTo(-4, -5);
      g.quadraticCurveTo(12, -5 - wave * 40, 27, -11);
      g.lineTo(24, -4.5);
      g.lineTo(29, -0.5);
      g.lineTo(25, 4);
      g.lineTo(28.5, 9.5);
      g.quadraticCurveTo(12, 8 - wave * 40, -4, 5);
      g.closePath();
    }, 3.8);
    p.detail((g) => {
      g.strokeStyle = CHECK;
      g.lineWidth = 3;
      g.lineCap = 'butt';
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const x = 5 + i * 7;
        g.moveTo(x, -5 - i); g.lineTo(x, 5 + i);
      }
      g.moveTo(0, 0); g.lineTo(23, -0.5);
      g.stroke();
    });
  }, 1.22);
}

// ---------------------------------------------------------------- head

const headPath = (g: G) => {
  g.moveTo(-31, 0);
  g.bezierCurveTo(-31, -21, -16, -31, 2, -31);
  g.bezierCurveTo(21, -31, 33, -21, 33, -1);
  g.bezierCurveTo(41, 13, 28, 27, 6, 27);
  g.bezierCurveTo(-17, 27, -39, 16, -31, 0);
};

// Parted in the middle and pulled back tightly.
const hairEdge = (g: G) => {
  g.moveTo(-35, 11);
  g.bezierCurveTo(-26, 4, -20, -11, 9, -19);
  g.bezierCurveTo(22, -13, 29, -5, 36, 6);
};
const hairFront = (g: G) => {
  hairEdge(g);
  g.bezierCurveTo(40, -25, 21, -36, 2, -36);
  g.bezierCurveTo(-21, -36, -40, -23, -35, 11);
  g.closePath();
};

function bun(p: Pen, r: Rig): void {
  const sag = clamp(r.vy * -0.22, -3, 3) + Math.sin(r.t * 3.1 + 0.8) * 0.5;
  p.at(-11 - r.run * 2, -43 + sag, -0.2 - r.run * 0.1, () => {
    // The hairpin is a leaf, stuck right through.
    p.tube(BAMBOO, 5, [[-23, 7], [6, -2]], 3.4);
    p.at(16, -7, -0.42 + Math.sin(r.t * 2.9) * 0.05, () => {
      p.shape(C.pandan, (g) => {
        g.moveTo(-6, 0);
        g.bezierCurveTo(0, -13, 15, -14, 25, -3);
        g.bezierCurveTo(16, 8, 2, 9, -6, 0);
      }, 3.8);
      p.detail((g) => curve(g, C.leaf, 2.4, 0, -0.5, 9, -4, 19, -3.4));
    });
    p.shape(SILVER, (g) => g.ellipse(0, 0, 17, 15.5, 0, 0, TAU));
    p.detail((g) => {
      curve(g, SILVER_LOW, 3, -10, 4, -8, -9, 4, -8.6);
      curve(g, SILVER_LOW, 3, 4, -8.6, 12.5, -5, 8, 3);
      curve(g, SILVER_LOW, 3, 8, 3, 2, 9, -3, 3);
      curve(g, '#fff', 3, -4, -11.4, 1, -13, 6, -11);
    });
  });
}

const LX = -7.5;
const RX = 20.5;

/** Pale lenses go under the eyes and the rims over them, so that she looks at you across the top. */
function glasses(g: G, dy: number, rot: number, eyes: () => void): void {
  g.fillStyle = LENS;
  for (const x of [LX, RX]) {
    g.beginPath();
    g.arc(x, 7.5 + dy + (x - 6.5) * rot, 10.4, 0, TAU);
    g.fill();
  }
  eyes();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  for (const x of [LX, RX]) {
    g.beginPath();
    g.arc(x, 7.5 + dy + (x - 6.5) * rot, 10.4, 0, TAU);
    g.stroke();
  }
  dot(g, SKIN_LOW, 6.5, 12.6 + dy, 3.6, 2.8);
  curve(g, C.ink, 3, LX + 10, 6.5 + dy - 10 * rot, 6.5, 3 + dy, RX - 10, 6.5 + dy + 10 * rot);
  curve(g, C.ink, 2.6, LX - 10, 5.5 + dy - 14 * rot, LX - 17, 2 + dy, LX - 25, 3 + dy);
}

function brows(g: G, y: number, tilt: number, lift = 0): void {
  // Bushy silver caterpillars, inked so that they read from far away.
  for (const [s, x] of [[-1, LX - 0.5], [1, RX + 0.5]] as const) {
    const up = s > 0 ? lift : 0;
    for (const [color, w] of [[C.ink, 9.6], [SILVER, 5]] as const) {
      curve(g, color, w, x + s * 8.5, y - tilt - up, x + s * 2, y - 3.5 - up, x - s * 6.5, y + tilt - up);
    }
  }
}

/** Red lips round whatever mouth `path` describes. */
function lips(g: G, path: () => void, open: boolean): void {
  g.beginPath();
  path();
  g.strokeStyle = C.ink;
  g.lineWidth = 8;
  g.stroke();
  g.strokeStyle = BETEL;
  g.lineWidth = 3.8;
  g.stroke();
  if (!open) return;
  g.fillStyle = MOUTH;
  g.fill();
}

function yell(g: G, x: number, y: number, w: number, h: number): void {
  lips(g, () => g.ellipse(x, y, w, h, 0, 0, TAU), true);
  g.save();
  g.beginPath();
  g.ellipse(x, y, w - 1.6, h - 1.6, 0, 0, TAU);
  g.clip();
  dot(g, TONGUE, x, y + h * 0.75, w * 0.62, h * 0.5);
  // Two teeth left, and proud of them.
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(x - w * 0.55, y - h - 1, w * 0.5, h * 0.72, 2);
  g.roundRect(x + w * 0.22, y - h - 1, w * 0.44, h * 0.6, 2);
  g.fill();
  g.restore();
}

function face(g: G, r: Rig): void {
  const { t, mood } = r;
  const shouting = mood === 'atk' && (r.move === 7 || r.move === 10);
  const relief = r.move === 9 && r.wind >= 0.8;
  g.lineCap = g.lineJoin = 'round';
  g.globalAlpha = 0.75;
  dot(g, C.pink, -22, 15, 6.4, 4.4);
  dot(g, C.pink, 31, 14, 4.6, 4.4);
  g.globalAlpha = 1;

  const shut = (y: number, bend: number) => {
    for (const x of [LX, RX]) curve(g, C.ink, 3.6, x - 6.4, y, x, y + bend, x + 6.4, y);
  };

  if (relief) {
    glasses(g, 1, 0, () => shut(7, 7));
    brows(g, -10, -2);
    lips(g, () => { g.moveTo(-1, 21); g.quadraticCurveTo(7, 26, 15, 21); }, false);
    return;
  }

  switch (mood) {
    case 'idle':
      glasses(g, 0, 0.04, () => {
        for (const x of [LX, RX]) {
          shinyEye(g, x + 0.6, 3.6, 6.6, 8.2, '#9A62C8');
          // Heavy lids: she has seen better behaviour.
          g.fillStyle = SKIN;
          g.fillRect(x - 8, -7, 17, 6);
          curve(g, C.ink, 3, x - 7.4, -0.4, x, -2, x + 8, -0.4);
        }
      });
      brows(g, -8.4, 2.4, 3);
      lips(g, () => { g.moveTo(-3.5, 21.4); g.quadraticCurveTo(5, 24.6, 13.5, 20); }, false);
      break;
    case 'blink':
      glasses(g, 0, 0.04, () => shut(6.5, 6));
      brows(g, -8, 2, 3);
      lips(g, () => { g.moveTo(-3.5, 21.4); g.quadraticCurveTo(5, 24.6, 13.5, 20); }, false);
      break;
    case 'atk': {
      const q = shouting && r.hit > 0 ? Math.sin(t * 60) * 0.8 : 0;
      glasses(g, shouting ? -4 + q : -1, 0.02, () => {
        for (const x of [LX, RX]) shinyEye(g, x + 1, shouting ? 1 : 4, 6.4, 7.4, '#EE5A3F');
      });
      if (shouting) yell(g, 8, 19, 11.5, (r.wind >= 1 ? 10 : 5) + q);
      else yell(g, 8, 21, 8, 5);
      brows(g, shouting ? -7.5 : -5.6, 4.6);
      break;
    }
    case 'hurt':
      glasses(g, 2, 0.22, () => {
        g.strokeStyle = C.ink;
        g.lineWidth = 3.6;
        g.beginPath();
        for (const [x, s] of [[LX, 1], [RX, -1]] as const) {
          g.moveTo(x - s * 5.6, -1); g.lineTo(x + s * 5, 4); g.lineTo(x - s * 5.6, 9);
        }
        g.stroke();
      });
      brows(g, -11, -2.6);
      yell(g, 6, 22, 6, 4);
      dot(g, TEAR, -25, -3, 2.6, 3.6, 0.5);
      dot(g, TEAR, 36, 0, 2.4, 3.4, -0.5);
      break;
    case 'dizzy': {
      // The swirls fill her glasses.
      const w = Math.sin(t * 9) * 1.2;
      glasses(g, -2, 0, () => {
        swirlEye(g, LX, 5.5, 10.4, t * 7);
        swirlEye(g, RX, 5.5, 10.4, -t * 7 + 2);
      });
      brows(g, -11, -2);
      lips(g, () => {
        g.moveTo(-3, 21 + w);
        g.quadraticCurveTo(1, 17.5 - w, 5, 21.4);
        g.quadraticCurveTo(10, 25.5 + w, 16, 20.6 - w);
      }, false);
      break;
    }
    case 'win':
      glasses(g, -1, -0.03, () => shut(7, -13));
      brows(g, -11, -1.6);
      yell(g, 7.5, 20.6, 10.5, 6);
      break;
    case 'sad': {
      const q = Math.sin(t * 11) * 0.7;
      glasses(g, 1, 0.03, () => {
        for (const x of [LX, RX]) {
          shinyEye(g, x, 5, 6.8, 8.4, '#B58CD4');
          dot(g, TEAR, x, 12, 6.4, 2.8);
        }
      });
      brows(g, -9, -4);
      lips(g, () => { g.moveTo(1, 24 + q); g.quadraticCurveTo(7, 18.6 - q, 13, 24 + q); }, false);
      const f = (t * 0.7) % 1;
      dot(g, TEAR, LX - 11, 14 + f * 8, 3 * (1 - f * 0.3), 4 * (1 - f * 0.3));
      break;
    }
  }
}

function headArt(p: Pen, r: Rig): void {
  bun(p, r);
  p.shape(SILVER, (g) => {
    g.moveTo(-24, 19);
    g.bezierCurveTo(-46, 16, -46, -37, 2, -37);
    g.bezierCurveTo(46, -37, 44, 8, 31, 15);
    g.closePath();
  });
  p.shape(SKIN, headPath);
  p.shape(SILVER, hairFront, 0);
  p.detail((g) => {
    g.strokeStyle = C.ink;
    g.lineWidth = 3.6;
    g.beginPath();
    hairEdge(g);
    g.stroke();
    curve(g, SILVER_LOW, 3, 6, -24, -18, -21, -29, -4);
    curve(g, SILVER_LOW, 3, 5, -31, -18, -30, -31, -16);
    curve(g, SILVER_LOW, 3, 14, -23, 25, -19, 32, -8);
    curve(g, '#fff', 3.6, -14, -30.5, -8, -33, 0, -33.4);
    // Laugh lines; and jade in the ear.
    curve(g, SKIN_LOW, 2.4, -13, 20, -16, 22.5, -15, 25);
    curve(g, SKIN_LOW, 2.4, 26, 20, 28, 21.6, 27.4, 24);
    dot(g, C.ink, -30, 15, 4.4);
    dot(g, JADE, -30, 15, 2.6);
    face(g, r);
    if (r.charge > 0) {
      const f = (r.t * 3) % 1;
      dot(g, TEAR, -34 - f * 6, -14 - f * 5, 2.8, 4, 0.8);
      dot(g, TEAR, 37 + f * 6, -14 - ((f + 0.5) % 1) * 5, 2.8, 4, -0.8);
    }
    if (r.move === 9 && r.wind >= 0.8) {
      // Cool green wind curling off her temples.
      for (const [x, s] of [[-30, -1], [39, 1]] as const) {
        const u = Math.sin(r.t * 5 + s) * 3;
        for (const [color, w] of [[C.ink, 6.6], [C.pandan, 3]] as const) {
          curve(g, color, w, x, -8, x + s * 14 + u, -14, x + s * 4, -24);
          curve(g, color, w, x + s * 4, -24, x - s * 7 + u, -34, x + s * 8, -41);
        }
      }
    }
  });
}

// ---------------------------------------------------------------- poses

const HOLD = -0.74; // how she carries the duster around

/** Duster angle at the wind-up and at the blow, in her own frame. */
const SWING: Partial<Record<number, readonly [number, number]>> = {
  0: [-2.35, -0.32], 1: [-1.9, -0.5], 2: [-0.4, -1.5], 3: [2.7, 0.16], 7: [-1.8, -1.15], 11: [-1.3, -0.95], 14: [-0.6, 1.57], 19: [2.75, -0.5],
};

function draw(p: Pen, r: Rig): void {
  readPhase(r);
  const s = phase.s;
  // Shared poses that throw the whole body forward: she stays upright and lets her legs or the broom do it.
  const lean = r.move === 1 ? 0.36 * s : r.move === 6 ? 1.25 * s : 0;
  if (lean) p.at(0, -36, -lean, () => p.at(0, 36, 0, () => grandma(p, gripping(r, -lean))));
  else grandma(p, r);
}

function grandma(p: Pen, r: Rig): void {
  const { move, t } = r;
  const out = r.mood === 'win' ? 13 : 0;
  let pf: XY = [r.pf[0] + (r.armed ? 0 : out), r.pf[1]];
  let pb: XY = [r.pb[0] - out, r.pb[1]];
  let ff = r.ff;
  let fb = r.fb;
  const ride = move === 6;
  const own = !r.armed && move !== 4 && move !== 9 && move !== 10;
  let angle = HOLD + Math.sin(t * 2.7) * 0.05 - r.run * 0.25;
  const swing = SWING[move];
  if (swing) angle = keyed(HOLD, swing[0], swing[1]);
  if (r.mood === 'win') angle = -1.2 + Math.sin(t * 12) * 0.3;
  else if (r.mood === 'hurt' || r.mood === 'dizzy') angle = -0.6 + Math.sin(t * 20) * 0.3;

  if (move === 1 && phase.s > 0) {
    // Running after somebody, whacking all the way.
    const beat = r.hit > 0 ? (r.hit * 21) / 8 : 0;
    const c = Math.cos(beat * TAU);
    const run = Math.sin(beat * TAU * 1.5) * phase.s;
    angle -= c * 0.75 * phase.s;
    pf = [pf[0], pf[1] - (6 + c * 14) * phase.s];
    pb = [mix(pb[0], -24, phase.s), mix(pb[1], -38, phase.s)];
    ff = [mix(ff[0], 4 + run * 20, phase.s), -4 - Math.max(0, run) * 9];
    fb = [mix(fb[0], -4 - run * 20, phase.s), -4 - Math.max(0, -run) * 9];
  } else if (move === 2) pf = [keyed(20, -16, 20), keyed(-25, -34, -92)];
  else if (move === 3 && r.hit > 0) angle += Math.sin(r.hit * 9) * 0.2;
  else if (move === 5) {
    // One hand twists the ear, the other gets the duster ready behind her back.
    const spank = clamp((r.hit - 0.74) / 0.14, 0, 1);
    const twist = r.hit > 0 && r.hit < 0.74 ? Math.sin(r.hit * 42) * 3 : 0;
    pf = [pf[0] + twist, pf[1] - Math.abs(twist) * 1.4];
    pb = [keyed(-18, -26, mix(-30, 36, spank)), keyed(-25, -40, mix(-48, -64, spank))];
  } else if (move === 7 && r.hit > 0) angle += Math.sin(t * 50) * 0.14;
  else if (move === 9) pf = [keyed(20, 26, 35), keyed(-25, -40, -56)];
  else if (move === 10) {
    pf = [keyed(20, 24, 38), keyed(-25, -40, -66)];
    pb = [keyed(-18, -24, -38), keyed(-25, -34, -50)];
  } else if (move === 14) {
    pf = [keyed(20, 14, 14), keyed(-25, -60, -30)];
    pb = [keyed(-18, -10, 2), keyed(-25, -56, -36)];
  } else if (ride) {
    pf = [keyed(20, 24, 31), keyed(-25, -20, -20)];
    pb = [keyed(-18, -4, 14), keyed(-25, -16, -17)];
    ff = [keyed(10, 13, 16), keyed(-3, -4, -1)];
    fb = [keyed(-10, -9, -12), keyed(-3, -4, 1)];
  }
  if (move === 4) pf = [keyed(20, -36, 42), keyed(-25, -62, -40) + Math.sin(t * 40) * 3 * r.charge];

  if (r.armed) pf = r.pf;
  // Carried a little away from her, clear of the face.
  const calm = own && !ride && move !== 5 ? 1 - phase.w - phase.s : 0;
  const hx = pf[0] + calm * 5;
  const hy = pf[1] + calm * 3;
  const lag = clamp(r.vy * 0.03, -0.35, 0.35) - r.run * 0.2;
  const behind = hx < 2 && hy < -45;
  const front = () => {
    if (own && !ride && move !== 5) duster(p, hx, hy, angle, lag, 1 - calm * 0.12);
    else if (r.armed) {
      // The hand is taken.
    } else if (move === 4) palmFan(p, hx, hy, keyed(-0.8, -2.5, -0.3), r.charge, t);
    else if (move === 9) oilBottle(p, hx + 2, hy - 7, keyed(0, 0.2, -0.45));
    else if (move === 10) ladle(p, hx, hy, keyed(-1, -1.6, -1.15) + (r.hit > 0 ? Math.sin(t * 40) * 0.12 : 0));
    arm(p, 1, hx, hy);
  };

  scarfTail(p, r);
  if (!own && !ride && move !== 5) duster(p, -10, -20, -2.55, lag, 0.9); // tucked into her waistband
  if (move === 5) duster(p, pb[0], pb[1], keyed(-2, -2.3, mix(-2.2, -0.75, clamp((r.hit - 0.74) / 0.14, 0, 1))), lag);
  if (move === 10) riceBowl(p, pb[0] - 2, pb[1] - 9, t);
  arm(p, -1, pb[0], pb[1]);
  if (behind) front();
  const saddle = ride ? phase.w + phase.s : 0;
  leg(p, -7.5, fb);
  if (saddle > 0) p.at(0, -12, keyed(0.5, -0.1, -0.05), () => duster(p, 28, 0, Math.PI, 0, mix(0.9, 1.6, saddle)));
  leg(p, 7.5, ff);
  p.at(r.body[0], r.body[1] + 24, 0, () => {
    p.shape(PLUM, blouse);
    p.detail((g) => {
      curve(g, PLUM_LOW, 3.2, -18, -14, 0, -9.8, 18, -14);
      curve(g, PLUM_LOW, 2.4, 5, -32, 7.4, -22, 7, -12);
      flower(g, -11.5, -19, 2.5);
      flower(g, 14.4, -20.4, 2.3);
      flower(g, -1.6, -24, 2.1);
      flower(g, 0.6, -15, 2.1);
    });
    // The knot of the scarf under her chin.
    p.shape(C.cream, (g) => {
      g.moveTo(-15, -36);
      g.quadraticCurveTo(0, -25, 17, -36);
      g.lineTo(13, -42);
      g.lineTo(-12, -42);
      g.closePath();
    }, 3.6);
    p.detail((g) => {
      for (const [x, y] of [[-9, -32.4], [-3, -30.6], [4, -30.6], [10, -32.4]] as const) dot(g, CHECK, x, y, 1.7);
    });
  });
  p.at(r.head[0], r.head[1], r.headRot, () => headArt(p, r));
  if (!behind) front();
}

// ---------------------------------------------------------------- strike effects

const FEATHERS = [FEATHER, RUST, TAIL, C.mung];

/** One loose feather, quill first, along `a`. */
function feather(g: G, color: string, x: number, y: number, a: number, len: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.35, -len * 0.42, len, -len * 0.08);
  g.quadraticCurveTo(len * 0.55, len * 0.34, 0, 0);
  g.moveTo(0, 0);
  g.lineTo(-len * 0.28, len * 0.06);
  inked(g, color, 2.8);
  g.restore();
}

/** Feathers thrown out of (x, y) over an arc. */
function molt(g: G, x: number, y: number, d: number, a0: number, a1: number, n: number, turn: number, size = 17): void {
  for (let i = 0; i < n; i++) {
    const a = mix(a0, a1, (i + 0.5) / n);
    const o = d * (i % 2 ? 0.78 : 1);
    feather(g, FEATHERS[i % 4]!, x + Math.cos(a) * o, y + Math.sin(a) * o, a + (i % 2 ? 0.8 : -0.5) + turn, size * (i % 3 === 1 ? 0.8 : 1));
  }
}

function whack(g: G, x: number, y: number, R: number, rot: number): void {
  g.beginPath();
  starPath(g, x, y, R, R * 0.56, rot, 8);
  inked(g, C.mung, 3.4);
  g.beginPath();
  starPath(g, x, y, R * 0.52, R * 0.28, -rot, 8);
  g.fillStyle = '#fff';
  g.fill();
}

const WEB = 7;
/** A cobweb being torn off the ceiling, and its owner. */
function cobweb(g: G, x: number, y: number, R: number, k: number): void {
  const turn = k * 0.7 - 0.3;
  g.beginPath();
  for (let i = 0; i < WEB; i++) {
    const a = turn + (i / WEB) * TAU;
    const b = turn + ((i + 1) / WEB) * TAU;
    const m = (a + b) / 2;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
    if (i === 2) continue; // the hole the duster made
    for (const d of [0.42, 0.78]) {
      g.moveTo(x + Math.cos(a) * R * d, y + Math.sin(a) * R * d);
      g.quadraticCurveTo(x + Math.cos(m) * R * d * 0.62, y + Math.sin(m) * R * d * 0.62, x + Math.cos(b) * R * d, y + Math.sin(b) * R * d);
    }
  }
  g.strokeStyle = C.ink;
  g.lineWidth = 6;
  g.stroke();
  g.strokeStyle = '#fff';
  g.lineWidth = 2.6;
  g.stroke();
}

function spider(g: G, x: number, y: number, k: number): void {
  g.strokeStyle = C.ink;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(x, y - 40 - k * 20);
  g.lineTo(x, y);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = Math.sin(k * 26 + i) * 2.4;
      g.moveTo(x, y);
      g.quadraticCurveTo(x + s * 10, y - 11 + i * 6, x + s * 14, y - 5 + i * 7 + w);
    }
  }
  g.stroke();
  dot(g, C.ink, x, y, 8.4);
  dot(g, C.lilac, x, y, 6.4);
  for (const s of [-1, 1]) {
    dot(g, '#fff', x + s * 3, y - 1, 3, 3.6);
    dot(g, C.ink, x + s * 3, y - 0.4, 1.3);
  }
}

/** Exclamation mark leaning along `a`. */
function bang(g: G, fill: string, x: number, y: number, a: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(-s * 0.3, -s);
  g.quadraticCurveTo(0, -s * 1.3, s * 0.3, -s);
  g.lineTo(s * 0.13, s * 0.25);
  g.lineTo(-s * 0.13, s * 0.25);
  g.closePath();
  inked(g, fill, 3.2);
  g.beginPath();
  g.arc(0, s * 0.72, s * 0.24, 0, TAU);
  inked(g, fill, 3.2);
  g.restore();
}

function strike(g: G, r: Rig, h: Hit): void {
  const k = r.hit || 1;
  const e = 1 - (1 - k) * (1 - k);
  const fade = clamp((1.15 - k) * 3, 0.25, 1);
  const { x, y } = h;
  const R = h.r;
  const alpha = g.globalAlpha;
  g.globalAlpha = alpha * fade;

  switch (r.move) {
    case 0: { // Phất chổi: straight down from overhead
      const a = mix(-0.35, 0.42, e);
      swoosh(g, FEATHER, 14, -38, x + R - 16, 78, a - 1.55, a, 21);
      swoosh(g, C.mung, 14, -38, x + R - 34, 60, a - 1.1, a - 0.12, 10, 3.2);
      molt(g, 14 + Math.cos(a) * 76, -38 + Math.sin(a) * 76, 12 + e * 24, -0.9, 1.2, 4, k);
      break;
    }
    case 19: { // Phất lại: the backhand, coming up
      const a = mix(0.35, -0.75, e);
      swoosh(g, RUST, 10, -34, x + R - 10, 84, a + 1.5, a, 20);
      swoosh(g, C.mung, 10, -34, x + R - 27, 66, a + 1.1, a + 0.12, 10, 3.2);
      whack(g, x + 14, y - 8, 15 + e * 7, k);
      molt(g, x, y - 12, 24 + e * 22, -2.4, 0, 5, -k);
      break;
    }
    case 1: { // Rượt đánh: three whacks on the run
      const n = h.g ?? 0;
      const u = clamp((r.hit * 21 - n * 8) / 5, 0, 1);
      const side = n === 1 ? -1 : 1;
      g.globalAlpha = alpha;
      swoosh(g, FEATHER, x - 22, y, R * 1.5, R * 1.15, -side * 1.3, side * mix(0.2, 0.8, u), 15);
      whack(g, x + 20, y + side * 12, (n === 2 ? 21 : 15) * (0.8 + u * 0.3), n + u);
      molt(g, x + 14, y, 24 + u * 22, -1.5, 0.9, n === 2 ? 5 : 3, u + n);
      for (let i = 0; i < 3; i++) streak(g, C.cream, -38 - i * 5, -66 + i * 23, Math.PI, 26 + ((i + n) % 3) * 9, 3.6, 3);
      puff(g, C.cream, '#fff', -28 - u * 20, -5, 12 * (1 - u * 0.5), n);
      break;
    }
    case 2: { // Quơ mạng nhện
      const a = k * 9;
      cobweb(g, x, y - 4, R * (0.8 + 0.26 * e), k);
      swoosh(g, FEATHER, x, y + 6, R * 0.94, R * 0.4, a, a + 2.7, 14);
      spider(g, x + 40, y - 14 + e * 26, k);
      molt(g, x, y, R * (0.7 + 0.35 * e), -2.6, -0.9, 3, k);
      break;
    }
    case 3: { // Quét nhà: dust bunnies do not like it
      const a = mix(1.9, 0.1, e);
      swoosh(g, FEATHER, x - 18, -9, R * 1.25, 19, a + 2, a, 15);
      for (let i = 0; i < 3; i++) {
        const px = x - 14 + i * 24 + e * 22;
        const py = -11 - Math.abs(Math.sin(k * 5 + i * 1.3)) * 17;
        const s = 15 - i * 2.4;
        puff(g, SILVER, '#fff', px, py, s, k * 4 + i);
        dot(g, C.ink, px - 2.6, py + 0.6, 1.8, 2.3);
        dot(g, C.ink, px + 4.6, py + 0.6, 1.8, 2.3);
      }
      molt(g, x, -16, R * (0.6 + e * 0.5), -1.5, -0.3, 2, k);
      break;
    }
    case 5: // Véo tai, and then the duster
      if (h.g !== 1) {
        const a = k * 30;
        swoosh(g, C.red, 46, -60, 25, 25, a, a + 4.3, 9, 3.4);
        for (let i = 0; i < 4; i++) {
          const b = -2.6 + i * 0.7;
          streak(g, i % 2 ? C.red : C.mung, 46 + Math.cos(b) * 30, -60 + Math.sin(b) * 30, b, 14, 4);
        }
        break;
      } else {
        const u = clamp((k - 0.76) / 0.24, 0, 1);
        const a = mix(-0.2, -1.5, u);
        g.globalAlpha = alpha;
        swoosh(g, FEATHER, 12, y + 10, R + 6, R + 14, a + 1.9, a, 22);
        whack(g, 42, y - 6, 24 + u * 8, u * 2);
        molt(g, 34, y - 16, 34 + u * 34, -2.7, -0.2, 6, u * 2, 19);
      }
      break;
    case 6: // Cưỡi chổi: riding on dust
      for (let i = 0; i < 4; i++) {
        const u = (k * 3 + i * 0.25) % 1;
        puff(g, i % 2 ? C.lilac : C.cream, '#fff', -44 - u * 34, -4 + u * 26 - i * 3, 15 * (1 - u * 0.6), i + k * 3);
      }
      swoosh(g, C.mung, x - 6, y, R * 1.1, R * 1.05, -1.5, 0.75, 11);
      for (let i = 0; i < 3; i++) streak(g, C.cream, -36 - i * 7, -62 + i * 16, 2.75, 30 - i * 5, 3.6, 3);
      molt(g, -44, 0, 16 + e * 26, 1.2, 3.4, 3, k * 3);
      break;
    case 7: { // La rầy: a wall of scolding
      const d = R * mix(0.62, 0.86, e);
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU - Math.PI / 2 + 0.31;
        const far = i % 2 ? 1 : 0.86;
        streak(g, i % 2 ? C.red : C.mung, x + Math.cos(a) * d * far, y + Math.sin(a) * d * far, a + Math.PI, 20 + e * 6, 8.5);
      }
      for (const [a, s] of [[-0.5, 19], [-2.64, 19], [-1.57, 23], [0.42, 15], [2.72, 15]] as const) {
        const b = d + 16;
        bang(g, a === -1.57 ? C.red : C.cream, x + Math.cos(a) * b, y + Math.sin(a) * b, (a + 1.57) * 0.45 + Math.sin(k * 40) * 0.08, s);
      }
      break;
    }
    case 11: { // Phủi bụi
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.3;
        const o = R * (0.45 + 0.5 * e) * (i % 2 ? 1 : 0.84);
        puff(g, i % 3 === 0 ? C.lilac : C.cream, '#fff', x + Math.cos(a) * o, y + Math.sin(a) * o, (i % 2 ? 17 : 13) * (0.65 + 0.45 * fade), i + k);
      }
      molt(g, x, y, R * (0.6 + 0.6 * e), -2.7, -0.3, 4, k * 2);
      break;
    }
    case 14: // Chổi chổng ngược: feathers first, straight down
      for (const i of [-1, 1]) {
        streak(g, FEATHER, x + i * 34, y - 20, -Math.PI / 2, 46, 6);
        streak(g, C.mung, x + i * 52, y - 34, -Math.PI / 2, 32, 5);
      }
      swoosh(g, FEATHER, x, y - 6, R * 0.95, R * 0.82, 2.9, 0.25, 11);
      molt(g, x, y - 20, 34 + ((k * 3) % 1) * 26, -2.7, -0.4, 4, k * 4);
      break;
    default:
      molt(g, x, y, R * (0.5 + 0.5 * e), 0, TAU, 5, k);
  }
  g.globalAlpha = alpha;
}

export const ngo: CharArt = { main: PLUM, accent: FEATHER, draw, strike };
