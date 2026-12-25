// Chuồn Tre: the bamboo dragonfly that balances on its beak. Never quite touches the floor and is
// rather pleased with itself.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const RED = '#F4523F';
const RED_D = '#CF3340';
const YEL = '#FFD23F';
const GRN = '#4DBB55';
const GRN_L = '#9BDD55';
const BLUE = '#4B8BFF';
const BLUE_D = '#3464D2';
const PETAL = '#FFF4D6';
const EYE = '#168A8C';
const EYE_L = '#3CCFB0';
const FACET = '#A8F5DD';
const CHEEK = '#FFA23F';
const MAW = '#7A2036';

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far a value of the rig has come from its rest place to the one of the strike. */
const way = (v: number, rest: number, strike: number) => clamp((v - rest) / (strike - rest));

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

/** Painted flower with five petals. */
function flower(g: G, x: number, y: number, s: number, rot: number, petals: string, heart: string): void {
  g.fillStyle = petals;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU;
    const px = x + Math.cos(a) * s * 0.62;
    const py = y + Math.sin(a) * s * 0.62;
    g.moveTo(px + s * 0.5, py);
    g.arc(px, py, s * 0.5, 0, TAU);
  }
  g.fill();
  blob(g, heart, x, y, s * 0.42);
}

// ---- wings -----------------------------------------------------------------------------------

/** Broad bamboo paddle, root at the origin, pointing along x. */
function wingPath(g: G): void {
  g.moveTo(0, -3.5);
  g.bezierCurveTo(12, -8, 20, -17, 37, -16);
  g.bezierCurveTo(53, -15, 59, -6, 57, 2);
  g.bezierCurveTo(54, 14, 36, 15, 24, 11);
  g.bezierCurveTo(13, 8, 8, 4, 0, 3.5);
  g.closePath();
}

function wing(p: Pen, x: number, y: number, a: number, far: boolean, long = 1, wide = 1): void {
  p.at(x, y, a, () => {
    p.shape(far ? BLUE_D : BLUE, wingPath);
    p.detail((g) => {
      curve(g, 3, far ? BLUE : '#9CC4FF', 20, -9, 34, -13.5, 46, -9.5);
      curve(g, 3.4, GRN_L, 5, 0, 14, 1, 23, 0);
      flower(g, 38, -0.5, 9, a, far ? '#FFE28A' : PETAL, RED);
      blob(g, YEL, 52, 0, 2.4);
      blob(g, YEL, 23, 5, 2.2);
    });
  }, long, wide);
}

// ---- body plans ------------------------------------------------------------------------------

// Head x, y and angle of the beak, thorax x, y, tail control x, y and tip x, y, then the angles of
// the wings: far front, far hind, near front, near hind.
type Plan = readonly number[];
const REST: Plan = [9, -64, 0.1, -6, -32, -30, -10, -60, -30, -1.0, -1.6, -2.2, -2.85];
const ARROW: Plan = [22, -44, 0, -7, -44, -32, -47, -68, -44, -1.5, -2.0, -2.45, -2.9];
const STAB: Plan = [33, -43, 0, 4, -43, -22, -45, -58, -42, -1.7, -2.15, -2.55, -2.95];
const DIVE: Plan = [4, -30, 1.35, -3, -58, -10, -84, 0, -108, -0.7, -1.15, -1.95, -2.4];
const CLIMB: Plan = [2, -74, -1.3, -5, -45, -12, -22, -4, 6, 0.5, 0.95, 2.2, 2.65];
const BALANCE: Plan = [0, -47, 1.5, -4, -75, -10, -102, -36, -106, -0.1, -0.5, -2.62, -3.02];
const SPREAD: Plan = [9, -64, 0.02, -6, -32, -30, -8, -60, -22, -0.62, -1.2, -1.95, -2.55];
const LIFTED: Plan = [7, -58, -0.05, -6, -28, -28, -8, -56, -30, -1.2, -1.45, -1.7, -1.95];
const plan = new Float64Array(REST.length);

function setPlan(to: Plan, k: number): void {
  for (let i = 0; i < plan.length; i++) plan[i] = mix(REST[i]!, to[i]!, k);
}

// ---- face ------------------------------------------------------------------------------------

const EL = -10;
const ER = 17;
const EY = -4;

/** Inside of a bulging compound eye. `cut` is how far the lid hangs down, `slant` tips it inwards. */
function compound(g: G, x: number, w: number, h: number, cut: number, slant: number, wet: number): void {
  g.save();
  g.beginPath();
  g.ellipse(x, EY, w - 2, h - 2, 0, 0, TAU);
  g.clip();
  blob(g, EYE_L, x + 1, EY + h * 0.72, w * 1.05, h * 0.78);
  g.fillStyle = FACET;
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const row = i < 4 ? 0 : 1;
    const fx = x + (i < 4 ? i - 1.5 : i - 5) * w * 0.52;
    const fy = EY + h * (0.24 + row * 0.38);
    const s = w * 0.2;
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * TAU;
      if (j) g.lineTo(fx + Math.cos(a) * s, fy + Math.sin(a) * s);
      else g.moveTo(fx + s, fy);
    }
  }
  g.fill();
  blob(g, '#fff', x - w * 0.3, EY - h * 0.28 + wet, w * 0.36, h * 0.3, -0.4);
  blob(g, '#fff', x + w * 0.42, EY + h * 0.02 - wet, w * 0.15);
  if (cut > 0) {
    const y = EY - h + h * 2 * cut;
    g.beginPath();
    g.moveTo(x - w - 2, y - slant);
    g.lineTo(x + w + 2, y + slant);
    g.lineTo(x + w + 2, EY - h - 4);
    g.lineTo(x - w - 2, EY - h - 4);
    g.closePath();
    g.fillStyle = RED;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 3.8;
    g.stroke();
  }
  g.restore();
}

function skull(p: Pen, r: Rig): void {
  const { t, mood } = r;
  const open = mood === 'idle' || mood === 'atk' || mood === 'sad';

  // Two bamboo leaves for a fringe
  const sway = Math.sin(t * 2.3) * 0.1 - r.run * 0.3 + clamp(r.vy * 0.03, -0.3, 0.3);
  for (const s of [-1, 1]) {
    p.at(1, -23, s * 0.62 - 0.15 + sway, () => p.shape(s < 0 ? GRN : GRN_L, (g) => {
      g.moveTo(-3, 0);
      g.quadraticCurveTo(-7, -11, 1, -22);
      g.quadraticCurveTo(7, -11, 3, 0);
      g.closePath();
    }, 4));
  }

  // The beak it balances on
  p.shape(YEL, (g) => {
    g.moveTo(19, 3);
    g.quadraticCurveTo(36, 8, 56, 13);
    g.quadraticCurveTo(60, 15, 56, 16);
    g.quadraticCurveTo(36, 20, 15, 21);
    g.closePath();
  }, 4);
  p.detail((g) => {
    g.beginPath();
    g.moveTo(40, 11);
    g.lineTo(56, 14.4);
    g.lineTo(40, 17);
    g.closePath();
    g.fillStyle = RED;
    g.fill();
    curve(g, 2.2, C.ink, 26, 13.6, 34, 14.6, 42, 14.6);
  });

  p.shape(RED, (g) => g.ellipse(0, 3, 28, 25, 0, 0, TAU));
  p.detail((g) => {
    blob(g, RED_D, -7, 21, 15, 4.4, 0.25);
    blob(g, CHEEK, -17, 16.5, 5.4, 3.8);
    // Smirk tucked in beside the beak
    if (mood === 'win' || mood === 'atk') {
      inked(g, MAW, 3, () => {
        g.moveTo(-6, 15.5);
        g.quadraticCurveTo(3, 18.5, 13, 15.5);
        g.quadraticCurveTo(10, mood === 'win' ? 29 : 26, 2, 25);
        g.quadraticCurveTo(-5, 23, -6, 15.5);
        g.closePath();
      });
    } else if (mood === 'hurt' || mood === 'dizzy') blob(g, C.ink, 4, 20, 4.4, 3.8);
    else if (mood === 'sad') curve(g, 3, C.ink, -3, 23, 4, 16, 11, 21.5);
    else curve(g, 3.2, C.ink, -6, 17.5, 3, 25, 13, 16);
  });

  for (const [x, w, h] of [[ER, 14, 16], [EL, 17, 18.5]] as const) {
    p.shape(open ? EYE : mood === 'dizzy' ? '#fff' : RED, (g) => g.ellipse(x, EY, w, h, 0, 0, TAU), 4);
    p.detail((g) => {
      const near = x === EL;
      switch (mood) {
        case 'idle':
          compound(g, x, w, h, 0.3, near ? 1.4 : -1.4, 0);
          break;
        case 'atk':
          compound(g, x, w, h, 0.22, near ? 5 : -5, 0);
          break;
        case 'sad':
          compound(g, x, w, h, 0.2, near ? -4.5 : 4.5, Math.sin(t * 9) * 0.7);
          break;
        case 'blink':
          curve(g, 3.8, C.ink, x - w * 0.72, EY + 2, x, EY + 9, x + w * 0.72, EY + 2);
          break;
        case 'win':
          curve(g, 4.2, C.ink, x - w * 0.62, EY + 5, x, EY - 11, x + w * 0.62, EY + 5);
          break;
        case 'hurt': {
          const s = near ? 1 : -1;
          g.beginPath();
          g.moveTo(x - s * 6, EY - 7);
          g.lineTo(x + s * 6, EY);
          g.lineTo(x - s * 6, EY + 7);
          g.strokeStyle = C.ink;
          g.lineWidth = 4.2;
          g.stroke();
          break;
        }
        case 'dizzy':
          g.beginPath();
          for (let i = 0; i <= 18; i++) {
            const a = i * 0.72 + t * (near ? 7 : -7);
            g.lineTo(x + Math.cos(a) * i * w * 0.042, EY + Math.sin(a) * i * w * 0.042);
          }
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          g.stroke();
          break;
      }
    });
  }
  if (mood === 'sad') {
    p.detail((g) => {
      const q = (t * 0.7) % 1;
      inked(g, C.sky, 2.4, () => {
        const y = 16 + q * 10;
        g.moveTo(-20, y - 7);
        g.quadraticCurveTo(-14.5, y + 5, -20, y + 5);
        g.quadraticCurveTo(-25.5, y + 5, -20, y - 7);
      });
    });
  }
}

// ---- the dragonfly ---------------------------------------------------------------------------

function fly(p: Pen, r: Rig): void {
  const { t, move, mood, run } = r;
  let to: Plan = REST;
  let k = 1;
  let rotor = 0; // wings spinning flat over the head
  let fan = 0; // wings spinning like an electric fan
  switch (move) {
    case 0: case 19: to = STAB; k = clamp((10 - r.ff[0]) / 18); break;
    case 1: to = ARROW; k = clamp((-r.pb[1] - 28) / 54); break;
    case 2: case 10: to = LIFTED; k = 1; rotor = way(r.pf[0], 10, 46); break;
    case 3: to = BALANCE; k = way(r.pf[0], 20, 34); break;
    case 5: to = ARROW; k = way(r.head[1], -58, -54); break;
    case 6: to = CLIMB; k = way(r.pf[1], -25, -12); break;
    case 7: case 9: to = SPREAD; k = way(r.pb[1], -25, -60); break;
    case 11: fan = way(r.pf[0], 0, 40); break;
    case 14: to = DIVE; k = way(r.pf[0], 20, 28); break;
  }
  setPlan(to, k);
  const v = plan as unknown as readonly number[];
  const calm = move < 0;
  const hx = v[0]! + (calm ? r.head[0] - 2 : 0);
  const hy = v[1]! + (calm ? r.head[1] + 58 : 0);
  const tx = v[3]!;
  const ty = v[4]!;
  const hurt = mood === 'hurt' || mood === 'dizzy';
  const busy = r.air || !calm;

  // Slow and graceful near the floor, a blur in the air.
  const beat = hurt ? Math.sin(t * 31) * 0.4 : busy ? Math.sin(t * 58) * (move === 7 ? 0.42 : 0.24) : Math.sin(t * (7 + run * 26)) * (0.1 + run * 0.1);
  const lag = clamp(r.vy * 0.03, -0.32, 0.36) + run * 0.12;
  const wx = tx - 3;
  const wy = ty - 9;
  const flat = Math.abs(beat) * 0.5;

  // Tail: bamboo joints in three colours
  const swing = Math.sin(t * 2.6) * 3 * (1 - k * (calm ? 0 : 1));
  const ex = v[7]! - run * 6;
  const ey = v[8]! + swing - clamp(r.vy * 1.6, -16, 20) * (calm ? 1 : 0.2);
  p.tube(RED, 14, [[tx, ty + 2], [v[5]!, v[6]!], [ex, ey]]);
  p.detail((g) => {
    g.lineCap = 'butt';
    const run3 = (color: string, w: number, on: number, off: number, start: number) => {
      g.beginPath();
      g.moveTo(tx, ty + 2);
      g.quadraticCurveTo(v[5]!, v[6]!, ex, ey);
      g.strokeStyle = color;
      g.lineWidth = w;
      g.setLineDash([on, off]);
      g.lineDashOffset = -start;
      g.stroke();
    };
    run3(YEL, 9.6, 10, 20, 0);
    run3(GRN, 9.6, 10, 20, 10);
    run3(C.ink, 9.6, 2.4, 7.6, 9);
  });
  p.shape(RED, (g) => g.arc(ex, ey, 7, 0, TAU), 4);

  if (fan > 0.05) {
    const a = t * 24;
    for (let i = 0; i < 4; i++) wing(p, wx, wy + 2, a + (i * Math.PI) / 2, i % 2 === 0, 0.9 + fan * 0.2);
  } else if (rotor <= 0.05) {
    wing(p, wx + 2, wy, v[9]! - beat - lag, true, 0.94, 1 - flat);
    wing(p, wx, wy, v[10]! - beat * 0.8 - lag * 0.6, true, 0.94, 1 - flat);
  }

  // Back arm and dangling feet
  const sx = tx + 3;
  const sy = ty - 5;
  const reach = move === 4 || calm ? 0.8 : 0.62;
  const bx = tx - 5 + (r.pb[0] - tx) * 0.72;
  const by = sy + (r.pb[1] - sy) * 0.72;
  p.tube(GRN, 8, [[tx - 6, sy], [bx, by]]);
  p.shape(GRN_L, (g) => g.arc(bx, by, 5.4, 0, TAU), 4);
  const cosT = Math.cos(v[2]! * (calm ? 0 : 0.9) * (to === REST || to === SPREAD || to === LIFTED ? 0 : 1));
  for (const [f, s] of [[r.fb, -1], [r.ff, 1]] as const) {
    // They hang under the body, and trail behind it when it lies flat or stands on its head.
    const dangle = Math.sin(t * 3.4 + s) * 1.4;
    const drop = to === ARROW || to === STAB ? mix(24, 10, k) : 24;
    const fx = tx + 3 + s * 5 + f[0] * 0.22 - run * 9 - (to === ARROW || to === STAB ? k * 17 : 0) + dangle;
    const fy = cosT < 0.4 && to !== CLIMB ? ty - 19 : ty + drop + (f[1] + 3) * 0.4;
    p.tube(GRN, 8, [[tx + s * 5, ty + (cosT < 0.4 && to !== CLIMB ? -6 : 7)], [fx, fy]]);
    p.at(fx + 1.5, fy, cosT < 0.4 && to !== CLIMB ? Math.PI : 0.12 * s + run * 0.4, () => p.shape(YEL, (g) => g.ellipse(1.5, 0.5, 8, 5, 0, 0, TAU), 4));
  }

  // Thorax: one fat bamboo joint, painted all round
  const along = Math.atan2(v[1]! - ty, v[0]! - tx) + Math.PI / 2;
  p.at(tx, ty, along * 0.8, () => {
    p.shape(YEL, (g) => g.roundRect(-12.5, -16, 25, 33, 12));
    p.detail((g) => {
      g.beginPath();
      g.roundRect(-10.3, -14, 20.6, 28.8, 10);
      g.clip();
      g.fillStyle = GRN;
      g.fillRect(-13, 7.5, 26, 12);
      g.fillStyle = RED;
      g.fillRect(-13, -4, 26, 7);
      blob(g, PETAL, -4, -8, 2.2);
      blob(g, PETAL, 4, -8, 2.2);
    });
  });

  if (fan <= 0.05 && rotor <= 0.05) {
    wing(p, wx - 1, wy, v[12]! + beat * 0.8 + lag * 0.7, false, 1, 1 - flat);
    wing(p, wx, wy, v[11]! + beat + lag, false, 1, 1 - flat);
  }

  p.at(hx, hy, v[2]! + (calm ? r.headRot : 0), () => skull(p, r));

  if (rotor > 0.05) {
    // The wings stand on a bamboo pin and whirl, seen a little from below.
    const y = hy - 42 - rotor * 5;
    p.tube(YEL, 8, [[hx - 2, hy - 24], [hx - 2, y]], 4);
    const long = (move === 10 ? 1.25 : 1.02) * (0.6 + 0.4 * rotor);
    for (const front of [false, true]) {
      for (let i = 0; i < 4; i++) {
        const a = t * 21 + (i * Math.PI) / 2;
        const c = Math.cos(a);
        const s = Math.sin(a) * 0.3;
        if (s > 0 !== front) continue;
        wing(p, hx - 2, y, Math.atan2(s, c), !front, long * Math.max(0.35, Math.hypot(c, s)), 0.62);
      }
    }
    p.shape(RED, (g) => g.arc(hx - 2, y, 5.5, 0, TAU), 4);
  }

  // Front arm. With a found weapon the grip must be on r.pf.
  const ax = r.armed ? r.pf[0] : sx + 5 + (r.pf[0] - sx) * reach;
  const ay = r.armed ? r.pf[1] : calm || move === 4 ? Math.max(sy - 3, sy + 4 + (r.pf[1] - sy) * reach) : sy + 4 + (r.pf[1] - sy) * reach;
  if (move === 4 && !r.armed && r.wind < 1 && r.wind > 0.12) {
    // A fistful of toothpicks
    for (let i = -1; i <= 1; i++) {
      p.at(ax, ay, -0.5 + i * 0.42, () => p.shape(i ? YEL : PETAL, (g) => {
        g.moveTo(-12, -2.6);
        g.lineTo(22, -2.6);
        g.lineTo(33, 0);
        g.lineTo(22, 2.6);
        g.lineTo(-12, 2.6);
        g.closePath();
      }, 3.6));
    }
  }
  p.tube(GRN, 8, [[sx + 5, sy], [ax, ay]]);
  p.shape(GRN_L, (g) => g.arc(ax, ay, 5.8, 0, TAU), 4);

  if (move === 9 && r.wind >= 0.5) {
    // Calling the flock
    p.detail((g) => {
      for (let i = 0; i < 3; i++) {
        const a = -0.7 + i * 0.62;
        const d = 9 + Math.sin(t * 24 + i) * 2;
        const x = hx + 60;
        const y = hy + 13;
        curve(g, 7, C.ink, x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + 8), y + Math.sin(a) * (d + 8), x + Math.cos(a) * (d + 14), y + Math.sin(a) * (d + 14));
        curve(g, 3, YEL, x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + 8), y + Math.sin(a) * (d + 8), x + Math.cos(a) * (d + 14), y + Math.sin(a) * (d + 14));
      }
    });
  }
}

function draw(p: Pen, r: Rig): void {
  // The shared poses tip the whole body over; a beak has to point where it is going, so that is undone.
  const undo = r.move === 0 || r.move === 19 ? 0.72 * clamp((10 - r.ff[0]) / 18)
    : r.move === 1 ? 1.05 * clamp((-r.pb[1] - 28) / 54) : 0;
  const hover = r.move === 3 ? -6 : -8 + Math.sin(r.t * 2.6) * (r.move < 0 ? 2.6 : 0);
  if (undo) p.at(0, -36, -undo, () => p.at(0, 36 + hover, 0, () => fly(p, r)));
  else p.at(0, hover, 0, () => fly(p, r));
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

/** Ribbon of air along part of an ellipse. */
function ring(g: G, x: number, y: number, rx: number, ry: number, a0: number, a1: number, w: number, fill: string): void {
  if (w < 1) return;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, a0, a1);
  g.strokeStyle = C.ink;
  g.lineWidth = w + 6;
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = w;
  g.stroke();
}

/** Needle: fat behind its point at (x1, y1), thin at the far end. */
function needle(g: G, x0: number, y0: number, x1: number, y1: number, w: number, fill: string): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / d) * w;
  const ny = ((x1 - x0) / d) * w;
  const bx = mix(x0, x1, 0.72);
  const by = mix(y0, y1, 0.72);
  inked(g, fill, 3.2, () => {
    g.moveTo(x0, y0);
    g.lineTo(bx + nx, by + ny);
    g.lineTo(x1, y1);
    g.lineTo(bx - nx, by - ny);
    g.closePath();
  });
}

function spark(g: G, x: number, y: number, s: number, fill: string, rot = 0): void {
  if (s < 1.5) return;
  inked(g, fill, 3, () => {
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      const d = i % 2 ? s * 0.44 : s;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
  });
}

/** Loose petal of the painted flowers. */
function petal(g: G, x: number, y: number, s: number, a: number, fill: string): void {
  if (s < 1.5) return;
  inked(g, fill, 2.8, () => {
    g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s);
    g.quadraticCurveTo(x - Math.sin(a) * s, y + Math.cos(a) * s, x + Math.cos(a) * s, y + Math.sin(a) * s);
    g.quadraticCurveTo(x + Math.sin(a) * s, y - Math.cos(a) * s, x - Math.cos(a) * s, y - Math.sin(a) * s);
  });
}

const STRIPES = [RED, YEL, GRN] as const;
const PETALS = [PETAL, YEL, '#FF8FA8', '#fff'] as const;

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  // Progress through the whole move (for spins) and through this hit alone (for what flies off).
  const whole = r.hit || 1;
  const first = m.hits[0]!.a;
  const at = first + whole * (m.hits[m.hits.length - 1]!.b - first + 1);
  const k = clamp((at - h.a) / (h.b - h.a + 1));
  const e = 1 - (1 - k) * (1 - k);
  const f = 0.3 + 0.7 * Math.min(1, (1 - k) * 2);
  const { t } = r;

  switch (r.move) {
    case 0: { // Chọc kim: one clean prick
      const tip = h.x + h.r * (0.9 + 0.35 * e);
      needle(g, h.x - 8, h.y - 19, tip - 4, h.y - 8, 5 * f, YEL);
      needle(g, h.x - 8, h.y + 22, tip - 4, h.y + 9, 5 * f, GRN_L);
      spark(g, tip + 4, h.y, 20 * f, '#fff', 0.15);
      for (let i = -1; i <= 1; i++) needle(g, tip + 40 * f + 4, h.y + i * 19, tip + 21, h.y + i * 10, 3 * f, RED);
      return;
    }
    case 19: { // Chọc nữa: the big one, petals everywhere
      const tip = h.x + h.r * (0.85 + 0.35 * e);
      for (let i = 1; i >= -1; i--) needle(g, h.x - (i ? 6 : -4), h.y + i * 28, tip + (i ? 2 : 24), h.y + i * 11, (i ? 7.5 : 9) * f, STRIPES[i + 1]!);
      spark(g, tip + 8, h.y, 27 * f, YEL, 0.2 + k * 0.5);
      spark(g, tip + 8, h.y, 13 * f, '#fff', 0.2 + k * 0.5);
      for (let i = 0; i < 7; i++) {
        const a = -1.7 + i * 0.57;
        const d = 24 + e * 30;
        petal(g, tip + 6 + Math.cos(a) * d, h.y + Math.sin(a) * d, 8.5 * f, a + k * 2, PETALS[i % 4]!);
      }
      return;
    }
    case 1: { // Lượn: ribbons of air off the wing tips
      for (let i = 0; i < 3; i++) {
        const y = h.y - 40 + i * 28;
        const w = Math.sin(t * 22 + i * 2) * 5;
        g.beginPath();
        g.moveTo(-48 + i * 6, y);
        g.bezierCurveTo(-70, y - 9 + w, -88, y + 9 - w, -112 - (i % 2) * 14, y - 2 + w);
        g.strokeStyle = C.ink;
        g.lineWidth = 11;
        g.stroke();
        g.strokeStyle = i === 1 ? '#fff' : i ? YEL : '#A9CCFF';
        g.lineWidth = 5.4;
        g.stroke();
      }
      ring(g, h.x + 26, h.y, 50, 50, -0.5, 0.5, 5, '#fff');
      for (let i = 0; i < 4; i++) {
        const q = (t * 2.6 + i / 4) % 1;
        petal(g, -20 - q * 80, h.y - 24 + ((i * 23) % 52) + Math.sin(q * 8 + i) * 6, 7.5 * (1 - q * 0.5), q * 7 + i, PETALS[i]!);
      }
      return;
    }
    case 2: { // Cánh quạt: a propeller disc over the head, air rushing up
      for (let i = 0; i < 3; i++) {
        const a = t * 19 + (i / 3) * TAU;
        ring(g, 0, h.y - 14, h.r * 1.32, 17, a, a + 1.35, 6, i === 1 ? YEL : i ? '#A9CCFF' : '#fff');
      }
      for (let i = 0; i < 4; i++) {
        const q = (t * 4 + i * 0.27) % 1;
        const x = (i - 1.5) * 25;
        needle(g, x * 0.9, h.y - 14 - q * 26, x, h.y - 48 - q * 34, 6 * (1 - q * 0.6), i % 2 ? YEL : '#fff');
      }
      return;
    }
    case 3: { // Xoay tròn: spinning on the beak like a top
      for (let i = 0; i < 3; i++) {
        const a = -t * 17 + (i / 3) * TAU;
        ring(g, 0, h.y + 8, h.r * (0.98 + 0.12 * e), 21, a, a + 1.6, 10 * f + 1, STRIPES[i]!);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + e * 1.4;
        const d = h.r * (0.9 + 0.35 * e);
        const x = Math.cos(a) * d;
        const y = h.y + 10 + Math.sin(a) * d * 0.34 - e * 8;
        if (i % 2) petal(g, x, y, 8 * f, a * 2, PETALS[(i >> 1) + 1]!);
        else spark(g, x, y, 9 * f, '#fff', a);
      }
      return;
    }
    case 5: { // Lộn vòng: the loop it has just flown
      const a = whole * TAU * 1.05 - 0.6;
      for (let i = 0; i < 3; i++) {
        const long = 2.4 - i * 0.45;
        swoosh(g, h.x, h.y + 6, h.r * (1.36 - i * 0.2), a - long, a, 10 - i * 1.4, i === 0 ? '#A9CCFF' : i === 1 ? YEL : RED);
      }
      for (let i = 0; i < 5; i++) {
        const b = a - 0.4 - i * 0.62;
        petal(g, h.x + Math.cos(b) * h.r * (1.45 + (i % 2) * 0.2), h.y + 6 + Math.sin(b) * h.r * (1.45 + (i % 2) * 0.2), 8 - i, b * 2, PETALS[i % 4]!);
      }
      return;
    }
    case 6: // Vút lên: straight up like a rocket, a corkscrew of air behind
      for (let i = 0; i < 4; i++) {
        // Speed lines, long ones close to the body
        const x = (i % 2 ? 1 : -1) * (i < 2 ? 44 : 60);
        const y = h.y - 22 + (i < 2 ? 0 : 26) - e * 10;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + (i < 2 ? 46 : 28) * f);
        g.strokeStyle = C.ink;
        g.lineWidth = 10;
        g.stroke();
        g.strokeStyle = i % 3 ? YEL : '#fff';
        g.lineWidth = 4.6;
        g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const q = (t * 3.4 + i / 4) % 1;
        ring(g, 0, h.y + 62 + q * 56, 30 - q * 15, 9 - q * 4, 0.2 + q * 4, 3.4 + q * 4, 7 * (1 - q * 0.6), STRIPES[i % 3]!);
      }
      spark(g, 6, h.y - h.r - 26 - e * 8, 14 * f, YEL, k);
      return;
    case 11: { // Quạt gió: an electric fan on full
      const a = t * 20;
      for (let i = 0; i < 4; i++) ring(g, h.x, h.y, h.r * 1.08, h.r * 1.08, a + (i * TAU) / 4, a + (i * TAU) / 4 + 0.95, 6.5, i % 2 ? '#fff' : '#A9CCFF');
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const q = (t * 3.6 + i / 3) % 1;
          const x = h.x + s * (h.r + 4 + q * 30);
          ring(g, x - s * 16, h.y - 28 + i * 28, 20, 20, s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6, 5.5 * (1 - q * 0.75), i === 1 ? YEL : '#fff');
        }
      }
      return;
    }
    case 14: { // Cắm đầu: the beak drills
      const x = h.x;
      const y0 = -8;
      const y1 = h.y + h.r + 10;
      inked(g, YEL, 4, () => {
        g.moveTo(x - 25, y0);
        g.quadraticCurveTo(x, y0 + 9, x + 25, y0);
        g.lineTo(x + 3, y1);
        g.lineTo(x - 3, y1);
        g.closePath();
      });
      for (let i = 0; i < 4; i++) {
        // Threads running down the drill
        const q = (t * 5 + i / 4) % 1;
        const w = 24 * (1 - q);
        const y = mix(y0, y1, q) + 2;
        if (w > 3) curve(g, 6 * (1 - q * 0.5), i % 2 ? RED : GRN, x - w, y - 2, x + 2, y + 7 * (1 - q), x + w * 0.86, y + 3);
      }
      g.beginPath();
      g.moveTo(x - 25, y0);
      g.lineTo(x - 3, y1);
      g.moveTo(x + 25, y0);
      g.lineTo(x + 3, y1);
      g.strokeStyle = C.ink;
      g.lineWidth = 4;
      g.stroke();
      for (const s of [-1, 1]) {
        ring(g, x + s * 4, h.y + 2, 32, 32, s > 0 ? -0.5 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.5, 5.5 * f, '#fff');
        spark(g, x + s * (24 + e * 14), y1 - 12 - e * 12, 9 * f, s > 0 ? YEL : '#fff', k * 2);
        petal(g, x + s * (36 + e * 10), h.y - 26 - e * 16, 7.5 * f, k * 5, PETALS[s + 1]!);
      }
      return;
    }
    default:
      swoosh(g, h.x, h.y, h.r, -0.9, 0.9, 11 * f, YEL);
  }
}

export const chuon: CharArt = { main: BLUE, accent: YEL, draw, strike };
