// Cua Càng: a field crab who got away from the pot. The shell is the face, one claw is far too
// big, and the straw rope somebody tied him up with is still hanging off it.

import type { Hit, Move } from '../../game/moves.ts';
import { C, INK_W, type CharArt, type Mood, type Pen, type Rig, type XY } from '../contracts.ts';
import { TAU, blob, clamp, frame, line, phase, tear } from './meo.ts';

type G = CanvasRenderingContext2D;

const SHELL = '#DE8A43';
const LOW = '#B9632F';
const LITE = '#FFC184';
const NEW = '#FFA764'; // freshly moulted
const CLAW = '#F56F3D';
const CLAW_LOW = '#D2502F';
const CLAW_TIP = '#5E2E56';
const BELLY = '#FFEBC4';
const LEAF = '#79C94E';
const VEIN = '#4B9E45';
const STRAW = '#F6DE9C';
const SAND = '#F4D596';
const SAND_LOW = '#D9AE68';
const WATER = '#8FDCF7';
const FOAM = '#E4FAFF';
const OLD = '#EBCFA6';

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const out = (k: number): number => 1 - (1 - k) * (1 - k);

// What each move index means here (see src/game/chars/cua.ts).
const DIG = 3, FOAMY = 4, THROW = 5, JET = 6, GUARD = 7, MOULT = 9, SHELLFALL = 14, CLAP = 20;

// ---- claws ---------------------------------------------------------------------------------------

const palmPath = (g: G): void => {
  g.moveTo(-13, 2);
  g.bezierCurveTo(-15, -12, -4, -21, 8, -18);
  g.quadraticCurveTo(16, -12, 18, -2);
  g.quadraticCurveTo(31, 3, 47, -6);
  g.bezierCurveTo(49, 7, 34, 19, 14, 19);
  g.bezierCurveTo(-2, 20, -12, 14, -13, 2);
};

const fingerPath = (g: G): void => {
  g.moveTo(-7, 3);
  g.bezierCurveTo(-9, -11, 4, -18, 17, -16);
  g.bezierCurveTo(30, -14, 39, -4, 40, 8);
  g.quadraticCurveTo(30, 1, 20, 3);
  g.quadraticCurveTo(11, 7, 3, 8);
  g.quadraticCurveTo(-6, 8, -7, 3);
};

/** One pincer along +x, its wrist at the origin. `open` 0..1. */
function claw(p: Pen, open: number, far: boolean, rope: boolean): void {
  const fill = far ? CLAW_LOW : CLAW;
  p.at(9, -12, -open * 0.85, () => {
    p.shape(BELLY, (g) => {
      g.moveTo(8, 4);
      for (const x of [13, 21, 29]) {
        g.lineTo(x, 9);
        g.lineTo(x + 4, 2);
      }
      g.closePath();
    }, 2.6);
    p.shape(fill, fingerPath);
    p.detail((g) => {
      tipOf(g, fingerPath, 27, -20, 45, 12);
      line(g, LITE, 3.4, () => { g.moveTo(1, -7.5); g.quadraticCurveTo(8, -12, 17, -11.4); });
    });
  });
  p.shape(BELLY, (g) => {
    g.moveTo(17, 2);
    for (const x of [22, 30, 37]) {
      g.lineTo(x, -5.6);
      g.lineTo(x + 4, 1);
    }
    g.closePath();
  }, 2.6);
  p.shape(fill, palmPath);
  p.detail((g) => {
    tipOf(g, palmPath, 36, -12, 52, 22);
    line(g, LITE, 3.4, () => { g.moveTo(-7.5, 0); g.quadraticCurveTo(-7, -9, 1, -12); });
    for (const [x, y, s] of [[2, 9, 2.4], [10, 12, 1.8], [-3, 4, 1.6]] as const) blob(g, far ? '#A93A26' : CLAW_LOW, x, y, s);
  });
  if (!rope) return;
  // What is left of the rope: a few turns around the wrist.
  p.shape(STRAW, (g) => {
    g.moveTo(-17, -9);
    g.quadraticCurveTo(-11, -13, -7, -10);
    g.quadraticCurveTo(-10, 2, -6, 14);
    g.quadraticCurveTo(-11, 17, -16, 13);
    g.quadraticCurveTo(-20, 2, -17, -9);
  }, 3.6);
  p.detail((g) => line(g, '#C99B52', 2.2, () => {
    for (const y of [-6, 0, 6, 11]) {
      g.moveTo(-17, y);
      g.lineTo(-9.4, y - 3);
    }
  }));
}

/** Dark horn on the end of a claw, cut off by the outline of the claw itself. */
function tipOf(g: G, path: (g: G) => void, x0: number, y0: number, x1: number, y1: number): void {
  g.save();
  g.beginPath();
  path(g);
  g.clip();
  g.fillStyle = CLAW_TIP;
  g.beginPath();
  g.moveTo(x0 + 3, y0);
  g.quadraticCurveTo(x0 - 3, (y0 + y1) / 2, x0 + 2, y1);
  g.lineTo(x1, y1);
  g.lineTo(x1, y0);
  g.fill();
  g.restore();
  g.beginPath();
  path(g);
  g.strokeStyle = C.ink;
  g.lineWidth = INK_W;
  g.stroke();
}

interface Hand {
  x: number;
  y: number;
  a: number; // direction in its own half: 0 points away from the body, negative is up
  flip: boolean; // on the left side of the body
}

/** Turns the shared hand position into a place for a claw, clear of the wide shell. */
function place(x: number, y: number, side: number): Hand {
  // The small claw can come through to the front; the big one only pulls back as far as the shell.
  const flip = side < 0 && x <= 8;
  const q = flip ? -x : x;
  const reach = clamp((q - 20) / 26);
  const up = clamp((-46 - y) / 22);
  return {
    x: (Math.max(4, q) + mix(27, 8, reach)) * (flip ? -1 : 1),
    y: mix(y - 5, y * 0.72 - 6, up),
    a: mix(mix(-1.12, -0.04, reach), -1.42, up),
    flip,
  };
}

// ---- the rest of the body ------------------------------------------------------------------------

/** A pointed leg bent at the knee. */
function leg(p: Pen, x: number, y: number, kx: number, ky: number, tx: number, ty: number, w: number, far: boolean): void {
  const s = tx < x ? -1 : 1;
  p.shape(far ? LOW : SHELL, (g) => {
    g.moveTo(x, y - w);
    g.quadraticCurveTo(kx + s * w * 0.9, ky - w * 1.1, tx + s * 1.6, ty);
    g.quadraticCurveTo(tx, ty + 2.4, tx - s * 1.8, ty);
    g.quadraticCurveTo(kx - s * w * 0.8, ky + w * 0.9, x, y + w);
    g.closePath();
  }, 4);
}

const shellPath = (g: G): void => {
  g.moveTo(0, -25);
  g.bezierCurveTo(15, -27, 29, -23, 35, -16);
  g.lineTo(42, -17.5);
  g.lineTo(41, -9.5);
  g.lineTo(47, -7);
  g.quadraticCurveTo(44, -3, 43, 1);
  g.bezierCurveTo(40, 17, 22, 25, 0, 25);
  g.bezierCurveTo(-22, 25, -40, 17, -43, 1);
  g.quadraticCurveTo(-44, -3, -47, -7);
  g.lineTo(-41, -9.5);
  g.lineTo(-42, -17.5);
  g.lineTo(-35, -16);
  g.bezierCurveTo(-29, -23, -15, -27, 0, -25);
};

const leafPath = (g: G): void => {
  g.moveTo(-35, -14);
  g.quadraticCurveTo(-44, -18, -36, -24);
  g.quadraticCurveTo(-31, -39, -10, -43);
  g.quadraticCurveTo(3, -48, 16, -43);
  g.quadraticCurveTo(38, -37, 41, -24);
  g.quadraticCurveTo(48, -17, 38, -14);
  g.quadraticCurveTo(31, -9, 25, -16);
  g.quadraticCurveTo(17, -11, 9, -16.5);
  g.quadraticCurveTo(1, -11.5, -8, -16.5);
  g.quadraticCurveTo(-17, -10, -23, -16);
  g.quadraticCurveTo(-29, -9, -35, -14);
};

function leafCap(p: Pen, t: number): void {
  p.tube(VEIN, 6, [[2, -42], [2, -49], [-3 + Math.sin(t * 2.6) * 1.4, -56]]);
  p.shape(LEAF, leafPath);
  p.detail((g) => {
    line(g, VEIN, 2.4, () => {
      for (const x of [-27, -12, 3, 18, 31]) {
        g.moveTo(3 + (x - 3) * 0.14, -42);
        g.quadraticCurveTo(3 + (x - 3) * 0.8, -36, x, -19 - Math.abs(x - 3) * 0.05);
      }
    });
    blob(g, '#B4E58A', -20, -31, 6, 2.8, -0.7);
  });
}

function mouth(g: G, x: number, y: number, w: number, d: number): void {
  const path = (): void => {
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y + d * 0.2, x + w, y - 1.5);
    g.bezierCurveTo(x + w * 1.05, y + d * 1.2, x - w * 1.05, y + d * 1.35, x - w, y);
    g.closePath();
  };
  path();
  g.fillStyle = '#8E2A3E';
  g.fill();
  g.save();
  g.clip();
  blob(g, C.pink, x, y + d, w * 0.6, d * 0.42);
  g.fillStyle = '#fff';
  g.fillRect(x - w * 0.15, y - 2, 6.5, 6.6);
  g.restore();
  path();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.stroke();
}

function face(g: G, r: Rig, puffed: boolean, blowing: boolean): void {
  const { mood, t } = r;
  const hot = mood === 'atk' || mood === 'win';
  const c = puffed ? 1.7 : 1;
  blob(g, hot ? '#FF7A62' : '#FF9468', -20, 3, 6.6 * c, 4.6 * c);
  blob(g, hot ? '#FF7A62' : '#FF9468', 32, 2.6, 5.4 * c, 4.4 * c);
  const x = 6;
  if (puffed || blowing) {
    blob(g, C.ink, x + 2, 2, blowing ? 6.4 : 3.4, blowing ? 6.8 : 3.4);
    if (blowing) blob(g, '#8E2A3E', x + 2, 2.4, 3.6, 4);
    return;
  }
  switch (mood) {
    case 'atk': mouth(g, x, -4, 13, 12); break;
    case 'win': mouth(g, x, -5, 14.5, 14); break;
    case 'hurt': mouth(g, x, -1, 7.5, 9); break;
    case 'idle':
    case 'blink':
      // A lopsided, very pleased smile with one square tooth.
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(8, 3);
      g.lineTo(8.6, 9.4);
      g.lineTo(14.6, 8);
      g.lineTo(14.6, 0.6);
      g.fill();
      line(g, C.ink, 2.2, () => { g.moveTo(8, 3); g.lineTo(8.6, 9.4); g.lineTo(14.6, 8); g.lineTo(14.6, 0.6); });
      line(g, C.ink, 3.2, () => {
        g.moveTo(-9, -2.4);
        g.quadraticCurveTo(6, 9, 20, -4.4);
        g.moveTo(17.4, -6.8);
        g.quadraticCurveTo(20, -5, 22.4, -2.8);
      });
      break;
    default: {
      const sad = mood === 'sad';
      line(g, C.ink, 3.2, () => {
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          g.lineTo(-6 + u * 24, 4 - (sad ? Math.sin(u * Math.PI) * 6 : 0) + Math.sin(u * 13 + t * 12) * 1.4);
        }
      });
    }
  }
}

/** What is painted on an eyeball of radius 11.5 around (0, 0). `s` 1 for the left eye, -1 for the right. */
function eyeball(g: G, mood: Mood, s: number, t: number, skin: string): void {
  if (mood === 'blink' || mood === 'win') {
    line(g, C.ink, 3.8, () => {
      const b = mood === 'win' ? -1 : 1;
      g.moveTo(-6.5, -b * 2);
      g.quadraticCurveTo(0, b * 7.5, 6.5, -b * 2);
    });
    return;
  }
  if (mood === 'hurt') {
    line(g, C.ink, 3.8, () => { g.moveTo(-5 * s, -5.4); g.lineTo(5 * s, 0); g.lineTo(-5 * s, 5.4); });
    return;
  }
  if (mood === 'dizzy') {
    line(g, C.ink, 2.6, () => {
      for (let i = 0; i <= 17; i++) {
        const a = i * 0.64 * s - t * 9 * s;
        const q = 0.6 + i * 0.45;
        g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
    });
    return;
  }
  const x = mood === 'atk' ? 3 : 1.6;
  const big = mood === 'sad' ? 7.6 : 6.4;
  blob(g, C.ink, x, 1.4, big, big + 0.8);
  blob(g, '#A7552C', x, 4.8, big * 0.62, 2.8);
  blob(g, '#fff', x - 2, -1.6, 2.8);
  blob(g, '#fff', x + 2.6, 3.8, 1.4);
  if (mood === 'sad') blob(g, '#BFEBFA', x, 7, 5.6, 2.8 + Math.sin(t * 9) * 0.4);
  // Heavy lids: half shut and pleased with himself, or slanted with rage.
  const inner = mood === 'atk' ? 2.4 : mood === 'sad' ? -7 : -4.4;
  const outer = mood === 'atk' ? -6.5 : mood === 'sad' ? -1.4 : -4;
  g.save();
  g.beginPath();
  g.arc(0, 0, 10, 0, TAU);
  g.clip();
  g.fillStyle = skin;
  g.beginPath();
  g.moveTo(-12 * s, -13);
  g.lineTo(-12 * s, outer);
  g.lineTo(12 * s, inner);
  g.lineTo(12 * s, -13);
  g.fill();
  line(g, C.ink, 3.6, () => { g.moveTo(-12 * s, outer); g.lineTo(12 * s, inner); });
  g.restore();
}

function eyes(p: Pen, r: Rig, skin: string, tuck: number): void {
  const { mood, t } = r;
  const lag = clamp(-r.vy * 0.5, -5, 7);
  for (const s of [1, -1]) {
    const bx = s > 0 ? -12 : 19;
    const soft = mood === 'dizzy' ? 5 : 1.6;
    const x = bx + (s > 0 ? -2.5 : 2.5) + Math.sin(t * (mood === 'dizzy' ? 8 : 2.7) + s) * soft - r.run * 5 + (mood === 'atk' ? 3 : 0) + (mood === 'sad' ? -s * 5 : 0);
    const y = mix(-41 + Math.sin(t * 3.3 + s * 2) * 1.2 + lag + (mood === 'sad' ? 6 : 0), -12, tuck);
    p.tube(skin, 8.5, [[bx, -20], [bx, (y - 20) / 2], [x, y]]);
    const shut = mood === 'blink' || mood === 'win';
    p.shape(shut ? skin : '#FFFDF4', (g) => g.arc(x, y, 11.5, 0, TAU), 4.2);
    p.detail((g) => {
      g.translate(x, y);
      eyeball(g, mood, s, t, skin);
    });
  }
}

/** The shell with everything that sits on it, around its own middle. */
function shell(p: Pen, r: Rig, tuck: number, skin: string, cracks: number): void {
  const puffed = r.move === FOAMY && r.wind < 1 && r.wind > 0.3;
  const blowing = r.move === FOAMY && r.wind >= 1;
  p.shape(skin, shellPath);
  p.detail((g) => {
    g.save();
    g.beginPath();
    g.ellipse(0, 0, 40.4, 22.4, 0, 0, TAU);
    g.clip();
    if (skin === SHELL) {
      g.fillStyle = LOW;
      g.beginPath();
      g.arc(0, -8, 41, 0.35, Math.PI + 0.1);
      g.quadraticCurveTo(-24, 20, 40, 8);
      g.fill();
    }
    // Pale underside with the plates of its apron.
    blob(g, BELLY, 4, 27, 29, 14.5);
    line(g, '#E2BC83', 2.4, () => {
      g.moveTo(-9, 24);
      g.lineTo(-3, 15);
      g.quadraticCurveTo(4, 13, 11, 15);
      g.lineTo(17, 24);
      g.moveTo(-6, 20);
      g.quadraticCurveTo(4, 17.6, 14, 20);
    });
    g.restore();
    blob(g, skin === SHELL ? LITE : '#FFE0B8', -27, -13, 6.6, 3, -0.6);
    for (const [x, y, s] of [[-34, -3, 1.9], [-31, 4, 1.5], [37, -7, 1.7], [-28, -4, 1.3]] as const) blob(g, skin === SHELL ? '#A2532A' : '#E98544', x, y, s);
    face(g, r, puffed, blowing);
    if (cracks > 0) {
      line(g, C.ink, 3, () => {
        g.moveTo(-4, -23);
        g.lineTo(-9, -15);
        g.lineTo(-2, -12);
        if (cracks > 0.5) g.lineTo(-7, -5);
        g.moveTo(30, -18);
        g.lineTo(25, -11);
        if (cracks > 0.5) { g.lineTo(31, -8); g.lineTo(27, -3); }
        if (cracks > 0.3) { g.moveTo(-38, 2); g.lineTo(-30, 8); g.lineTo(-31, 14); }
      });
    }
  });
  if (tuck < 0.5) leafCap(p, r.t);
  eyes(p, tuck > 0.5 && r.mood === 'atk' ? { ...r, mood: 'hurt' } : r, skin, tuck);
}

/** Recovery of a pose whose front hand returns from height `from` to its resting place: 0..1. */
const settle = (r: Rig, from: number): number => clamp((r.pf[1] - from) / (-25 - from));

/** Everything drawn after this, up to the end of the enclosing `at`, stops at the ground. */
function cutAt(p: Pen, y: number): void {
  p.shape(SAND, (g) => {
    g.rect(-200, -300, 400, 300 + y);
    g.clip();
    g.beginPath();
  }, 0);
}

function mound(p: Pen, y: number, s: number, t: number): void {
  p.at(0, y, 0, () => {
    p.shape(SAND, (g) => {
      const b = Math.sin(t * 26) * 1.4;
      g.moveTo(-50, 3);
      g.quadraticCurveTo(-42, -8, -30, -8 - b);
      g.quadraticCurveTo(-20, -18, -4, -14 + b);
      g.quadraticCurveTo(12, -21, 26, -10 - b);
      g.quadraticCurveTo(42, -9, 50, 3);
      g.quadraticCurveTo(0, 8, -50, 3);
    });
    p.detail((g) => {
      line(g, SAND_LOW, 2.6, () => {
        g.moveTo(-32, -1);
        g.quadraticCurveTo(-22, -4, -14, -1);
        g.moveTo(8, -4);
        g.quadraticCurveTo(20, -7, 30, -2);
      });
      for (const [x, yy] of [[-22, -8], [2, -9], [16, -12], [38, -3]] as const) blob(g, SAND_LOW, x, yy, 1.8);
    });
    // Crumbs jumping out behind.
    for (let i = 0; i < 4; i++) {
      const q = (t * 3.4 + i * 0.25) % 1;
      const x = -34 - q * 26 - i * 3;
      p.shape(i % 2 ? SAND : SAND_LOW, (g) => g.arc(x, -4 - Math.sin(q * Math.PI) * (16 + i * 5), 4.6 * (1 - q * 0.5), 0, TAU), 3);
    }
  }, s);
}

function draw(p: Pen, r: Rig): void {
  const { move, wind, hit, t } = r;
  if (r.pose === 'dash') {
    // Crabs do not dive: undo the lean of the shared pose and scuttle upright, claw first.
    const k = clamp((r.pb[0] + 18) / 52);
    p.at(0, -36, -0.44 * k, () => p.at(0, 36, 0, () => {
      crab(p, { ...r, pb: [mix(-18, -26, k), -28], pf: [mix(r.pf[0], 40, k), mix(r.pf[1], -34, k)], ff: [16, -3], fb: [-14, -3] });
    }));
    return;
  }
  if (move === DIG && wind > 0) {
    // Ticks of the move itself: under the sand from 8 to 31.
    const af = wind * 32;
    const under = wind < 1 ? clamp((af - 3) / 5) * (1 - clamp((af - 29) / 3)) : 0;
    const sy = wind < 0.65 ? mix(1, 0.84, out(wind / 0.65)) : wind < 1 ? mix(0.84, 0.74, (wind - 0.65) / 0.35) : 0.74;
    const ground = 36 / sy - 36; // where the floor is inside the squashed frame
    const hop = hit > 0 ? -22 * Math.sin(Math.min(1, hit * 1.2) * Math.PI) : 0;
    const paws = under > 0 ? { ...r, pf: [18, -8] as XY, pb: [-18, -8] as XY } : hit > 0 ? { ...r, pf: [26, -72] as XY, pb: [-26, -70] as XY } : r;
    if (under > 0) {
      p.at(0, 0, 0, () => {
        cutAt(p, ground);
        p.at(0, under * 49 + ground, 0, () => crab(p, paws));
      });
      mound(p, ground, Math.min(1, under * 1.4) * (1 / Math.max(0.8, sy)), t);
    } else p.at(0, hop, 0, () => crab(p, paws));
    return;
  }
  if (move === SHELLFALL && wind > 0.4) {
    // Everything tucked in and upside down: only the shell comes down. The hat is slower.
    const k = wind < 1 ? clamp((wind - 0.45) / 0.45) : hit > 0 ? 1 : 1 - settle(r, -58);
    const turn = k * k * (3 - 2 * k);
    p.at(0, -36 + turn * 13, turn * Math.PI, () => p.at(0, 36, 0, () => crab(p, { ...r, pf: [18, -30], pb: [-18, -30] }, turn)));
    if (turn >= 0.5) p.at(-3 + Math.sin(t * 9) * 6, -66 - 12 * turn, Math.sin(t * 9) * 0.22, () => leafCap(p, t), 0.9);
    return;
  }
  crab(p, r);
}

function crab(p: Pen, r: Rig, tuck = 0): void {
  const { t, move, wind, hit, mood } = r;
  const [bx, by] = r.body;
  const cx = bx + (r.head[0] - bx - 2) * 0.55;
  const cy = by - 14 + (r.head[1] + 58) * 0.6;
  const rot = r.headRot * 0.4;

  // The two feet of the rig, and two more pairs that only follow along.
  const step = (r.ff[0] - 10) / 19;
  const kick = tuck * Math.sin(t * 24) * 7;
  for (const s of [-1, 1]) {
    const beat = (s > 0 ? step : -step) * 7 + kick * s;
    const lift = r.run > 0.12 ? Math.max(0, -beat) * 0.8 : 0;
    const hang = r.air ? 5 : 0;
    leg(p, cx + s * 30, cy + 12, cx + s * 54, cy + 6 - lift, bx + s * 57 - beat, -3 - lift + hang, 5.4, true);
    leg(p, cx + s * 25, cy + 16, cx + s * 43, cy + 14, bx + s * 42 + beat, -1 - lift * 0.6 + hang, 5.6, true);
  }

  let skin = SHELL;
  let cracks = 0;
  let shed = -1; // flight of the old shell, 0..1
  let shake = 0;
  if (move === MOULT) {
    cracks = wind < 1 ? wind : 0;
    shake = wind < 1 ? Math.sin(t * 60) * 2.4 * wind : 0;
    if (wind >= 1) {
      skin = NEW;
      shed = hit > 0 ? hit * 0.35 : 0.35 + 0.65 * (1 - Math.sqrt(1 - settle(r, -14)));
    }
  }

  // ---- hands
  const clack = t % 3.1 < 0.5 && move < 0 ? Math.abs(Math.sin((t % 3.1) * Math.PI * 4)) : 0;
  let open = mood === 'atk' ? (wind < 1 ? 0.35 + 0.65 * wind : hit > 0 ? 0.9 * (1 - clamp(hit * 3.4)) : 0.12) : mood === 'win' ? Math.abs(Math.sin(t * 12)) : 0.3 - clack * 0.3;
  if (mood === 'dizzy') open = 0.8;
  const f = place(r.pf[0], r.pf[1], 1);
  const b = place(r.pb[0], r.pb[1], -1);
  let bothFront = !b.flip;
  if (move === THROW && wind >= 1) {
    // Grabbed at tick 9; from 23 on the claw swings over the top and lets go behind.
    const at = 9 + hit * 23;
    const k = hit > 0 ? clamp((at - 22) / 6) : 1 - clamp((43 - r.pf[0]) / 23);
    const a = -2.5 * k * k * (3 - 2 * k);
    f.x = cx + Math.cos(a) * 46;
    f.y = cy - 2 + Math.sin(a) * 44;
    f.a = a;
    open = hit > 0 ? (at < 26 ? 0 : 1) : 0.4;
  } else if (move === JET) {
    f.a = mix(f.a, 0.7, clamp(wind * 1.4));
    b.a = mix(b.a, 0.7, clamp(wind * 1.4));
  } else if (move === GUARD) {
    // Up in front of the face until the guard runs out (tick 36), then quickly down.
    const k = wind < 1 ? out(clamp(wind * 1.5)) : 1 - clamp((settle(r, -14) - 0.84) / 0.12);
    f.x = mix(f.x, cx + 25, k); f.y = mix(f.y, cy + 17, k); f.a = mix(f.a, -2, k);
    b.x = mix(b.x, cx - 19, k); b.y = mix(b.y, cy + 15, k); b.a = mix(b.a, -1.95, k);
    bothFront = k > 0.3;
    open = 0.1;
  } else if (move === CLAP && wind >= 1) {
    f.y -= 8;
    b.y += 6;
  }
  if (r.armed) {
    // The found weapon is gripped between the fingers.
    f.a = -0.5;
    f.x = r.pf[0] - Math.cos(f.a) * 24;
    f.y = r.pf[1] - Math.sin(f.a) * 24;
    open = 0.45;
  }

  const limb = (h: Hand, big: boolean): void => {
    const s = h.flip ? -1 : 1;
    const across = !big && !h.flip; // the small claw reaching past the belly
    const size = big ? 1.02 : across ? 0.84 : 0.7;
    const sx = cx + (big ? 35 : across ? 12 : -35);
    const sy = cy + (across ? 15 : 8);
    const wx = h.x - Math.cos(h.a) * 11 * size * s;
    const wy = h.y - Math.sin(h.a) * 11 * size;
    p.tube(big ? CLAW : CLAW_LOW, big ? 13 : 11, [[sx, sy], [(sx + wx) / 2 + s * 3, Math.max(sy, wy) + 6], [wx, wy]]);
    if (big && !r.armed) {
      const sway = Math.sin(t * 2.9) * 3 - r.run * 9;
      const fall = clamp(-r.vy * 1.4, -16, 6);
      p.tube(STRAW, 6, [[wx, wy + 4], [wx + sway * 0.3 - 3, wy + 12 + fall * 0.4], [wx + sway - 1, wy + 19 + fall]]);
      p.detail((g) => line(g, STRAW, 2.4, () => {
        for (const q of [-3.6, 0, 3.6]) {
          g.moveTo(wx + sway - 1, wy + 19 + fall);
          g.lineTo(wx + sway - 1 + q, wy + 25 + fall * 1.2);
        }
      }));
    }
    p.at(h.x, h.y, 0, () => p.at(0, 0, h.a, () => claw(p, open, !big && h.flip, big), size), s, 1);
  };

  if (!bothFront) limb(b, false);
  leg(p, cx - 13, cy + 17, bx - 27, cy + 21, r.fb[0] * 1.4 - 4, r.fb[1] + 3, 7, true);
  leg(p, cx + 13, cy + 17, bx + 27, cy + 21, r.ff[0] * 1.4 + 4, r.ff[1] + 3, 7, false);
  p.at(cx + shake, cy, rot, () => shell(p, r, tuck, skin, cracks));

  if (move === FOAMY && wind >= 1 && hit > 0) {
    for (const [x, y, s] of [[26, -2, 7], [37, -9, 5], [36, 6, 5.6]] as const) bubble(p, cx + x, cy + y, s * (0.6 + 0.4 * Math.sin(t * 30 + x)));
  } else if (mood === 'idle' && move < 0) {
    // Froth at the corner of the mouth, as crabs do: it grows, and pops.
    const q = (t * 0.42) % 1;
    if (q < 0.9) bubble(p, cx + 25, cy - 1 + q * 2, 2.4 + q * 6);
    bubble(p, cx + 20, cy + 5, 3.6);
  } else if (mood === 'sad') {
    p.detail((g) => tear(g, cx - 14, cy - 24 + ((t * 0.7) % 1) * 8, 3.6));
  }

  if (bothFront) limb(b, false);
  limb(f, true);
  if (move === GUARD && bothFront && wind >= 1) {
    p.detail((g) => {
      // A glint runs over the crossed claws.
      const q = (t * 2.2) % 1;
      if (q > 0.6) return;
      line(g, '#fff', 4.4, () => {
        const x = cx - 22 + q * 66;
        g.moveTo(x, cy - 12);
        g.lineTo(x - 9, cy + 10);
      });
    });
  }

  if (shed >= 0 && shed < 1) {
    // The old shell flies off like a pot lid.
    const s = 1.04 * Math.min(1, (1 - shed) * 3.2);
    p.at(cx - 14 * shed, cy - 18 - 78 * Math.sin(shed * 2.2), -shed * 2.6, () => {
      p.shape(OLD, shellPath);
      p.detail((g) => {
        blob(g, '#D3AC79', 4, 12, 26, 7);
        line(g, C.ink, 3, () => { g.moveTo(-4, -23); g.lineTo(-9, -14); g.lineTo(-1, -9); g.lineTo(-7, 0); g.lineTo(2, 6); });
        for (const x of [-20, 22]) line(g, C.ink, 3, () => { g.moveTo(x - 4, -8); g.lineTo(x + 4, 0); g.moveTo(x + 4, -8); g.lineTo(x - 4, 0); });
      });
    }, s);
  }
  if (skin === NEW) {
    p.detail((g) => {
      for (const [x, y, s] of [[-34, -26, 8], [38, -20, 6.5], [-24, 14, 5.5]] as const) spark(g, cx + x, cy + y, s * (0.75 + 0.25 * Math.sin(t * 22 + x)), '#fff');
    });
  }
}

function bubble(p: Pen, x: number, y: number, s: number): void {
  if (s < 1) return;
  p.shape(FOAM, (g) => g.arc(x, y, s, 0, TAU), 2.8);
  p.detail((g) => blob(g, '#fff', x - s * 0.3, y - s * 0.35, s * 0.3));
}

// ---- strikes ---------------------------------------------------------------------------------------

function inked(g: G, fill: string, ink = 6.6): void {
  g.strokeStyle = C.ink;
  g.lineWidth = ink;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}

/** A four-pointed "ting". */
function spark(g: G, x: number, y: number, s: number, fill: string = C.mung): void {
  if (s < 1.5) return;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const q = i % 2 ? s * 0.36 : s;
    if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  inked(g, fill, 5.6);
}

/** Two toothed jaws around the origin that bite towards +x. `gape` 0 shut .. 1 wide open. */
function jaws(g: G, x: number, y: number, s: number, rot: number, gape: number, fill: string, edge: string, k: number): void {
  frame(g, x, y, rot, () => {
    for (const side of [1, -1]) {
      g.save();
      g.scale(1, side);
      g.translate(-s, 0);
      g.rotate(-gape * 0.75);
      g.translate(s, 0);
      g.beginPath();
      g.moveTo(-s * 1.04, -s * 0.02);
      g.bezierCurveTo(-s * 0.9, -s * 0.86, s * 0.42, -s * 1.06, s * 1.26, -s * 0.05);
      g.quadraticCurveTo(s * 1.0, -s * 0.2, s * 0.8, -s * 0.36);
      const d = side > 0 ? 0 : 0.14; // the teeth of one jaw fit between those of the other
      for (const q of [0.5, 0.14, -0.22]) {
        g.lineTo((q + d) * s, -s * 0.12);
        g.lineTo((q - 0.16 + d) * s, -s * 0.46);
      }
      g.quadraticCurveTo(-s * 0.7, -s * 0.3, -s * 1.04, -s * 0.02);
      g.closePath();
      inked(g, fill, 7);
      line(g, edge, 3.6, () => {
        g.moveTo(-s * 0.7, -s * 0.42);
        g.bezierCurveTo(-s * 0.42, -s * 0.72, s * 0.1, -s * 0.76, s * 0.42, -s * 0.6);
      });
      g.restore();
    }
    // Snap!
    if (gape > 0.15) return;
    const f = 1 - k * 0.7;
    for (const a of [-0.62, 0, 0.62]) {
      frame(g, Math.cos(a) * s * (1.42 + k * 0.25), Math.sin(a) * s * (1.1 + k * 0.25), a, () => {
        g.beginPath();
        g.moveTo(0, -4.6 * f);
        g.lineTo(s * 0.42 * f + 3, 0);
        g.lineTo(0, 4.6 * f);
        g.closePath();
        inked(g, a ? '#fff' : C.mung, 6);
      });
    }
  });
}

/** Tapered arc centred on (x, y). */
function swoosh(g: G, x: number, y: number, rad: number, a0: number, a1: number, thick: number, fill: string): void {
  if (thick < 0.8) return;
  const am = (a0 + a1) / 2;
  const q = 2 * (rad - thick) - rad * Math.cos((a1 - a0) / 2);
  g.beginPath();
  g.arc(x, y, rad, a0, a1);
  g.quadraticCurveTo(x + Math.cos(am) * q, y + Math.sin(am) * q, x + Math.cos(a0) * rad, y + Math.sin(a0) * rad);
  g.closePath();
  inked(g, fill);
}

function clod(g: G, x: number, y: number, s: number, fill: string = SAND): void {
  if (s < 1) return;
  g.beginPath();
  g.ellipse(x, y, s, s * 0.86, 0.3, 0, TAU);
  inked(g, fill, 5.6);
}

/** Sand thrown up and outwards on both sides of the hole at (0, y); whoever jumped out stays in view. */
function splash(g: G, y: number, w: number, tall: number): void {
  if (tall < 4) return;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(0, y);
    g.scale(s, 1);
    g.beginPath();
    g.moveTo(w * 0.1, 3);
    g.quadraticCurveTo(w * 0.4, -tall * 0.12, w * 0.46, -tall * 0.56);
    g.quadraticCurveTo(w * 0.62, -tall * 0.42, w * 0.68, -tall * 0.26);
    g.quadraticCurveTo(w * 0.86, -tall * 0.5, w * 0.9, -tall * 1.12);
    g.quadraticCurveTo(w * 1.12, -tall * 0.72, w * 1.06, -tall * 0.36);
    g.quadraticCurveTo(w * 1.24, -tall * 0.44, w * 1.44, -tall * 0.74);
    g.quadraticCurveTo(w * 1.46, -tall * 0.2, w * 1.14, 3);
    g.quadraticCurveTo(w * 0.6, 8, w * 0.1, 3);
    g.closePath();
    inked(g, SAND, 6.8);
    line(g, '#FFF3D2', 3.6, () => {
      g.moveTo(w * 0.48, -4);
      g.lineTo(w * 0.54, -tall * 0.2);
      g.moveTo(w * 0.88, -5);
      g.quadraticCurveTo(w * 0.98, -tall * 0.3, w * 0.97, -tall * 0.62);
    });
    g.restore();
  }
}

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  const k = phase(r, h, m);
  const e = out(k);
  const f = 0.35 + 0.65 * Math.min(1, (1 - k) * 2.4);
  const gape = 1 - clamp(k * 2.6);

  switch (r.move) {
    case 0: // Kẹp trái
      jaws(g, h.x + 4, h.y, h.r * 0.95, -0.08, gape, CLAW, LITE, k);
      return;
    case 19: // Kẹp phải: the small claw comes from below
      swoosh(g, h.x - 26, h.y + 4, h.r * 1.35, -0.7, 0.95 - e * 0.5, 8 * f, '#fff');
      jaws(g, h.x + 8, h.y - 2, h.r * 0.82, -0.55, gape, C.orange, '#FFE0B0', k);
      spark(g, h.x + h.r * 0.9, h.y - h.r * 0.95, 13 * f * e);
      return;
    case CLAP: { // Kẹp trả: both at once, with interest
      jaws(g, h.x + 8, h.y, h.r * 0.98, 0, gape, C.red, '#FFB1A6', k);
      for (const [x, y, s] of [[-0.3, -1.15, 17], [0.75, 1.05, 14], [0.9, -0.95, 12]] as const) spark(g, h.x + x * h.r, h.y + y * h.r, s * f * (0.4 + 0.6 * e));
      return;
    }
    case 2: // Giơ càng
      for (const s of [-1, 1]) swoosh(g, h.x - s * 30, h.y + 34, 62, s > 0 ? -0.75 : Math.PI + 0.1, s > 0 ? -0.1 : Math.PI + 0.75, 8 * f, s > 0 ? LITE : '#fff');
      jaws(g, h.x + 4, h.y - 6, h.r * 0.74, -Math.PI / 2, gape, CLAW, LITE, k);
      return;
    case 1: { // Bò ngang: a wall of shell, sand spraying behind
      const x = h.x + 30;
      swoosh(g, x - 26, h.y - 4, h.r * 1.5, -0.72, 0.6, 12 * f, LITE);
      swoosh(g, x - 40, h.y - 4, h.r * 1.4, -0.6, 0.5, 8 * f, '#fff');
      for (let i = 0; i < 5; i++) {
        const q = (r.t * 4.5 + i * 0.2) % 1;
        clod(g, -30 - q * 52, -4 - Math.sin(q * Math.PI) * (12 + (i % 3) * 9), 8.5 * (1 - q * 0.65), i % 2 ? SAND_LOW : SAND);
      }
      return;
    }
    case DIG: {
      splash(g, 0, h.r * 0.96, h.r * 1.15 * Math.sin(Math.min(1, 0.3 + k * 0.6) * Math.PI * 0.86));
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * [0.1, 0.3, 0.42, 0.58, 0.7, 0.9][i]!;
        const d = h.r * (1.1 + 0.65 * e);
        clod(g, Math.cos(a) * d, -14 + Math.sin(a) * d, (i % 2 ? 6 : 8.5) * f, i % 2 ? SAND_LOW : SAND);
      }
      return;
    }
    case THROW:
      if (h.hold) {
        jaws(g, h.x + 2, h.y, h.r * 0.9, 0.05, gape * 0.8, CLAW, LITE, 1);
        return;
      }
      // Over the top and gone.
      sweepBack(g, h.x - 10, h.y + 4, h.r * 1.1, e, 15 * f);
      spark(g, h.x - 14 - h.r * 0.95, h.y - h.r * 0.3, 17 * f);
      spark(g, h.x - 40 - h.r * 0.75, h.y - h.r * 0.78, 10 * f, '#fff');
      return;
    case JET: { // Phun nước
      const n = Math.floor(r.t * 18);
      const w = 13 + (n % 2) * 2;
      const bottom = h.y + h.r + 10;
      g.beginPath();
      g.moveTo(-w * 0.6, -20);
      g.quadraticCurveTo(-w * 0.7, bottom * 0.4, -w * 1.5, bottom);
      g.quadraticCurveTo(-w, bottom + 13, 0, bottom + 7);
      g.quadraticCurveTo(w, bottom + 13, w * 1.5, bottom);
      g.quadraticCurveTo(w * 0.7, bottom * 0.4, w * 0.6, -20);
      g.closePath();
      inked(g, WATER, 7);
      line(g, '#fff', 4, () => {
        g.moveTo(-3, -12);
        g.quadraticCurveTo(-4, bottom * 0.4, -9, bottom - 5);
        g.moveTo(5, 2);
        g.lineTo(7, bottom * 0.7);
      });
      for (let i = 0; i < 6; i++) {
        const q = (r.t * 3.6 + i / 6) % 1;
        const s = i % 2 ? 1 : -1;
        clod(g, s * (12 + q * 30), bottom - 8 + q * 12 - Math.sin(q * Math.PI) * 18, 7.5 * (1 - q * 0.6), i % 3 ? WATER : '#fff');
      }
      return;
    }
    case 11: { // Múa càng
      const a = k * TAU * 1.15;
      for (let i = 0; i < 2; i++) {
        const b = a + i * Math.PI;
        swoosh(g, h.x, h.y, h.r * 0.98, b - 1.7, b - 0.16, 13 * f, i ? '#fff' : LITE);
        jaws(g, h.x + Math.cos(b) * h.r * 0.9, h.y + Math.sin(b) * h.r * 0.9, i ? 14 : 21, b + Math.PI / 2, 0.45, CLAW, LITE, 0);
      }
      return;
    }
    case SHELLFALL: {
      if (h.g === 0) {
        for (const x of [-46, 46]) {
          g.beginPath();
          g.moveTo(x - 4, h.y - 18);
          g.lineTo(x * 0.92, h.y - 74);
          g.lineTo(x + 4, h.y - 18);
          g.closePath();
          inked(g, '#fff', 6);
        }
        return;
      }
      // The ground jumps on both sides.
      for (const s of [-1, 1]) {
        const d = h.r * (0.64 + 0.36 * e);
        g.save();
        g.scale(s, 1);
        swoosh(g, d - 30, 2, 38, -Math.PI * 0.62, 0.1, 16 * f, SAND);
        swoosh(g, d - 50, 2, 25, -Math.PI * 0.62, 0.1, 11 * f, LITE);
        clod(g, d * 0.8, -40 - e * 24, 8 * f);
        clod(g, d * 1.06, -26 - e * 16, 6 * f, SAND_LOW);
        clod(g, d * 0.52, -54 - e * 26, 5.4 * f, SAND_LOW);
        g.restore();
      }
      return;
    }
    default:
      jaws(g, h.x, h.y, h.r * 0.9, 0, gape, CLAW, LITE, k);
  }
}

/** The trail of the throw: up from the front, over the head, down behind. */
function sweepBack(g: G, x: number, y: number, rad: number, e: number, thick: number): void {
  const a1 = -0.5 - e * 2.35;
  const a0 = Math.min(-0.2, a1 + 1.5);
  swoosh(g, x, y, rad, a1, a0, thick, LITE);
  swoosh(g, x, y, rad * 0.74, a1 + 0.12, a0 - 0.1, thick * 0.6, '#fff');
}

export const cua: CharArt = { main: SHELL, accent: LEAF, draw, strike };
