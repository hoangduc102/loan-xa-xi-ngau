// Minh Hoàng: a lizard who has never met a bar of soap. Bean body, flowery boxer shorts, a snot
// bubble, two loyal flies, and a tongue that is longer than he is.

import type { Hit, Move } from '../../game/moves.ts';
import { C, INK_W, type CharArt, type Pen, type Rig } from '../contracts.ts';

type G = CanvasRenderingContext2D;

const GREEN = '#7ADB3C';
const FAR = '#5BBF33'; // limbs on the far side
const SPOT = '#4DB235';
const LIGHT = '#C0F383';
const BELLY = '#EEF59A';
const TONGUE = '#FF86AC';
const VEIN = '#E4517F';
const MOUTH = '#7D1D49';
const THROAT = '#54123A';
const SHORTS = '#FF6A48';
const PLASTER = '#FFDDB0';
const SNOT = '#D3F4B4';
const GAS = '#C3DC4C';
const GAS_LIGHT = '#EDF6A4';
const DROOL = '#BDEBFA';
const TOOTH = '#FFF6C8';

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const out = (k: number) => 1 - (1 - k) * (1 - k);

// ---- small drawing helpers ---------------------------------------------------------------------

function blob(g: G, color: string, x: number, y: number, rx: number, ry = rx, rot = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fillStyle = color;
  g.fill();
}

function stroke(g: G, w: number, color: string, path: () => void): void {
  g.beginPath();
  path();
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

/** Several overlapping parts that share one outline. */
function union(p: Pen, fill: string, path: (g: G) => void, ink = 3.4): void {
  p.shape(fill, path, ink * 2);
  p.detail((g) => {
    g.beginPath();
    path(g);
    g.fillStyle = fill;
    g.fill();
  });
}

function dropPath(g: G, x: number, y: number, s: number): void {
  g.moveTo(x, y - s * 1.8);
  g.quadraticCurveTo(x + s * 1.1, y - s * 0.2, x + s, y + s * 0.3);
  g.arc(x, y + s * 0.3, s, 0, Math.PI);
  g.quadraticCurveTo(x - s * 1.1, y - s * 0.2, x, y - s * 1.8);
}

function drool(g: G, x: number, y: number, s: number, rot = 0): void {
  if (s < 1) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  inked(g, DROOL, 2.8, () => dropPath(g, 0, 0, s));
  blob(g, '#fff', -s * 0.3, s * 0.1, s * 0.25);
  g.restore();
}

function cloudPath(g: G, x: number, y: number, s: number, turn: number): void {
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * TAU;
    g.arc(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.55, s * 0.46, a - 1.25, a + 1.25);
  }
  g.closePath();
}

function gas(g: G, x: number, y: number, s: number, turn: number): void {
  if (s < 2) return;
  inked(g, GAS, 3.4, () => cloudPath(g, x, y, s, turn));
  blob(g, GAS_LIGHT, x - s * 0.24, y - s * 0.3, s * 0.36, s * 0.24, -0.4);
}

function star(g: G, x: number, y: number, s: number, fill: string, turn = 0): void {
  if (s < 2) return;
  inked(g, fill, 3, () => {
    for (let i = 0; i < 10; i++) {
      const a = turn + (i / 10) * TAU;
      const d = i % 2 ? s * 0.48 : s;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
  });
}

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

function flower(g: G, x: number, y: number, s: number, petal: string, heart: string): void {
  g.fillStyle = petal;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + x + (i / 5) * TAU;
    g.moveTo(x, y);
    g.arc(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.5, a - 2.4, a + 2.4);
  }
  g.fill();
  blob(g, heart, x, y, s * 0.36);
}

// ---- ribbons: the tail and every tongue are a centre line with a width -------------------------

const N = 20;
const X = new Float64Array(N + 1);
const Y = new Float64Array(N + 1);
const W = new Float64Array(N + 1);

function ribbonPath(g: G): void {
  for (let side = 1; side >= -1; side -= 2) {
    for (let j = 0; j <= N; j++) {
      const i = side > 0 ? j : N - j;
      const a = Math.max(0, i - 1);
      const b = Math.min(N, i + 1);
      const dx = X[b]! - X[a]!;
      const dy = Y[b]! - Y[a]!;
      const d = (W[i]! * side) / (Math.hypot(dx, dy) || 1);
      if (side < 0 && i === N) {
        const at = Math.atan2(dy, dx);
        g.arc(X[N]!, Y[N]!, W[N]!, at + Math.PI / 2, at - Math.PI / 2, true);
      } else g.lineTo(X[i]! - dy * d, Y[i]! + dx * d);
    }
  }
  g.closePath();
}

/** Lays the ribbon along a cubic curve, with a fat rounded end as tongues have. */
function lay(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, w: number, wave = 0, phase = 0): void {
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const q = 1 - k;
    X[i] = q * q * q * x0 + 3 * q * q * k * x1 + 3 * q * k * k * x2 + k * k * k * x3;
    Y[i] = q * q * q * y0 + 3 * q * q * k * y1 + 3 * q * k * k * y2 + k * k * k * y3 + Math.sin(k * 7 + phase) * wave * k;
    W[i] = w * (0.78 + 0.34 * k * k);
  }
}

/** Lays the ribbon by its heading, which turns faster and faster towards the end. */
function curl(x: number, y: number, heading: number, turn: number, len: number, w0: number, w1: number, pow = 1.5): void {
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    X[i] = x;
    Y[i] = y;
    W[i] = mix(w0, w1, k ** 0.8);
    const a = heading + turn * k ** pow;
    x += (Math.cos(a) * len) / N;
    y += (Math.sin(a) * len) / N;
  }
}

function tongueLines(g: G, w: number): void {
  g.lineCap = g.lineJoin = 'round';
  stroke(g, Math.max(1.8, w * 0.24), VEIN, () => { for (let i = 1; i <= N - 3; i++) g.lineTo(X[i]!, Y[i]!); });
  stroke(g, Math.max(1.4, w * 0.18), '#FFD0DF', () => {
    for (let i = N - 7; i <= N - 1; i++) g.lineTo(X[i]!, Y[i]! - W[i]! * 0.55);
  });
}

function tongue(p: Pen, w: number): void {
  p.shape(TONGUE, ribbonPath, 4);
  p.detail((g) => tongueLines(g, w));
}

/** Where a point of the fighter's own frame lies inside the posed body (see `place` in fighter.ts). */
function inBody(x: number, y: number, rot: number, sx: number, sy: number, lift: number): readonly [number, number] {
  const dy = y + 36 - lift;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [(x * c + dy * s) / sx, (-x * s + dy * c) / sy - 36];
}
const WHIP = inBody(108, -50, -0.1, 1.04, 0.99, -1);
const HOOK = inBody(110, -46, 0.26, 1.07, 0.96, 0);

// ---- what he is up to, worked out once per frame --------------------------------------------------

/** Front hand at the moment of the strike, per move; tells how far the recovery has come. */
const REACH: Partial<Record<number, readonly [number, number]>> = {
  0: [46, -48], 1: [25, -80], 2: [34, -62], 3: [44, -58], 4: [-14, -20], 5: [44, -34], 6: [20, -12], 7: [22, -14],
  9: [42, -40], 10: [34, -66], 11: [46, -46], 14: [28, -20], 19: [-12, -28], 20: [13, -98],
};

type Eyes = 'mood' | 'wild' | 'shut' | 'cross' | 'bliss' | 'strain' | 'shock';

const s = {
  go: 0, // 0..1 into the strike, stays 1 through it, back to 0 while recovering
  pre: 0, // 0..1..0 over the wind-up
  open: 0, tilt: 0, hx: 0, hy: 0, puff: 0, red: 0,
  eyes: 'mood' as Eyes,
  fx: 0, fy: 0, bx: 0, by: 0, fa: 0, ba: 0, // hands and their angles
  ffx: 0, ffy: 0, fbx: 0, fby: 0,
  turn: 0, dx: 0, dy: 0, // extra turn of the whole body around its middle
  tail: true, tailAt: 0, curl: 0, tailLen: 0,
  belly: 0,
  pick: 0, // finger up the nose
};

function act(r: Rig): void {
  const { t, wind, hit, move } = r;
  const on = REACH[move];
  let back = 0;
  if (on && wind >= 1) back = hit > 0 ? 1 : clamp(1 - Math.hypot(r.pf[0] - on[0], r.pf[1] - on[1]) / Math.hypot(20 - on[0], -25 - on[1]));
  const go = wind < 1 ? clamp((wind - 0.6) / 0.4) : back;
  const pre = wind >= 1 || !on ? 0 : wind < 0.65 ? out(wind / 0.65) : (1 - wind) / 0.35;
  s.go = go;
  s.pre = pre;

  const { mood } = r;
  s.open = mood === 'win' ? 0.55 + 0.25 * Math.sin(t * 12) : mood === 'hurt' ? 0.42 : mood === 'atk' ? 0.3 : 0;
  s.tilt = mood === 'sad' ? 0.14 : 0;
  s.hx = s.hy = s.puff = s.red = s.belly = s.turn = s.dx = s.dy = s.pick = 0;
  s.eyes = 'mood';
  s.tail = true;
  const wag = Math.sin(t * 2.6);
  s.tailAt = Math.PI + 0.12 + wag * 0.05 - r.run * 0.25 + clamp(-r.vy * 0.05, -0.5, 0.6);
  s.curl = 5 + wag * 0.35 - r.run * 2.2 - (r.air ? 1.2 : 0) - (mood === 'sad' ? 2.6 : 0);
  s.tailLen = 84;

  // Hands are held out sideways, fingers spread, as if nothing here were safe to touch.
  const wave = Math.sin(t * 3.1) * 1.5;
  const lift = clamp((r.pf[1] + 60) / 30);
  const liftB = clamp((r.pb[1] + 60) / 30);
  s.fx = r.pf[0] + (r.armed ? 0 : 17);
  s.fy = r.pf[1] - (r.armed ? 0 : 13 * lift - wave);
  s.bx = r.pb[0] - (r.pb[0] < 5 ? 20 : 0);
  s.by = r.pb[1] - 22 * liftB - wave;
  s.fa = -0.55;
  s.ba = Math.PI + 0.55;
  s.ffx = r.ff[0] * 1.2 + 6;
  s.ffy = r.ff[1];
  s.fbx = r.fb[0] * 1.2 - 6;
  s.fby = r.fb[1];
  if (mood === 'win') { s.fx += 12; s.fa = -1; s.ba = Math.PI + 1; }
  if (r.run > 0.3 && move < 0) {
    // Runs with the arms streaming behind him.
    s.bx -= 6 * r.run;
    s.by -= 6 * r.run;
  }

  switch (move) {
    case 0: // tongue whip
    case 19: // and again, hooked
      s.open = Math.max(pre * 0.25, go);
      s.tilt = -0.1 * go + 0.12 * pre;
      s.eyes = 'wild';
      // Out of the tongue's way
      s.fx = mix(s.fx, move === 0 ? 30 : 20, go);
      s.fy = mix(s.fy, move === 0 ? -20 : -16, go);
      s.fa = mix(s.fa, 0.7, go);
      if (move === 19) { s.bx = mix(s.bx, -34, go); s.by = mix(s.by, -60, go); }
      break;
    case 20: // the big wet lick, from below
      s.open = Math.max(pre * 0.5, go);
      s.tilt = 0.3 * pre - 0.12 * go;
      s.eyes = 'bliss';
      s.fx = mix(s.fx, 30, go);
      s.fy = mix(s.fy, -30, go);
      break;
    case 1: // belly slide: lies down, chin first
      s.turn = 0.42 * go;
      s.dx = 9.5 * go;
      s.dy = 6 * go;
      s.tilt = -0.95 * go;
      s.hy = -14 * go; // his neck leads the way
      s.open = 0.72 * go;
      s.eyes = 'wild';
      s.fx = mix(s.fx, 30, go);
      s.fy = mix(s.fy, -88, go);
      s.bx = mix(s.bx, -34, go);
      s.by = mix(s.by, -56 + Math.sin(t * 34) * 7, go);
      s.ba = mix(s.ba, Math.PI + 0.9, go);
      s.fbx = mix(s.fbx, -22, go);
      s.fby = mix(s.fby, 6, go);
      s.ffx = mix(s.ffx, -4, go);
      s.ffy = mix(s.ffy, 8 + Math.sin(t * 34) * 4, go);
      s.tailAt = mix(s.tailAt, Math.PI * 0.72, go);
      s.curl = mix(s.curl, 1.4, go);
      break;
    case 2: // burp: the whole face points at the sky
      s.puff = pre;
      s.belly = pre;
      s.tilt = 0.25 * pre - 1.15 * go;
      s.open = go * (0.85 + 0.12 * Math.sin(t * 60));
      s.eyes = go > 0.4 ? 'shut' : 'strain';
      s.hy = 3 * go;
      break;
    case 3: // turns his back and lets the tail do the talking
      s.tilt = -0.3 * go;
      s.open = 0.22;
      s.eyes = 'bliss';
      s.turn = 0.22 * go;
      s.tailLen = 84 + 32 * go + 6 * pre;
      s.curl = mix(s.curl, 0.9, Math.max(go, pre * 0.7));
      s.tailAt = hit > 0 ? mix(Math.PI * 1.62, Math.PI * 0.86, 0.74 + 0.26 * out(clamp(hit * 1.6))) : wind < 1 ? mix(Math.PI + 0.1, Math.PI * 1.62, Math.max(pre, go)) : mix(Math.PI + 0.1, Math.PI * 0.86, go);
      break;
    case 4: // gathers it all up, then spits
      s.puff = Math.max(pre * 0.6, wind < 1 ? wind * 0.7 : 0) + r.charge * 0.75;
      if (wind >= 1) s.puff = 0;
      s.red = r.charge;
      s.tilt = wind < 1 ? -0.3 * pre : -0.25 * go;
      s.open = wind >= 1 ? 0.3 * go : 0;
      s.turn = -0.34 * go;
      s.eyes = wind < 1 ? 'cross' : 'strain';
      break;
    case 5: { // runs amok
      const beat = t * 34;
      s.turn = -0.5 * go;
      s.dy = -Math.abs(Math.sin(beat)) * 6 * go;
      s.open = mix(0.3, 0.86 + 0.14 * Math.sin(t * 40), go);
      s.tilt = -0.12 * go + Math.sin(beat) * 0.1 * go;
      s.eyes = 'wild';
      s.fx = mix(s.fx, 34 + Math.sin(beat) * 10, go);
      s.fy = mix(s.fy, -88 + Math.cos(beat) * 16, go);
      s.bx = mix(s.bx, -38 + Math.cos(beat) * 8, go);
      s.by = mix(s.by, -84 + Math.sin(beat) * 16, go);
      s.fa = mix(s.fa, -1.3 + Math.sin(beat) * 0.5, go);
      s.ba = mix(s.ba, Math.PI + 1.3 + Math.cos(beat) * 0.5, go);
      s.ffx = mix(s.ffx, 5 + Math.sin(beat) * 24, go);
      s.ffy = mix(s.ffy, -3 - Math.max(0, Math.cos(beat)) * 13, go);
      s.fbx = mix(s.fbx, -5 - Math.sin(beat) * 24, go);
      s.fby = mix(s.fby, -3 - Math.max(0, -Math.cos(beat)) * 13, go);
      s.curl = mix(s.curl, 2, go);
      break;
    }
    case 6: // fart rocket
      s.eyes = 'strain';
      s.red = Math.max(pre, go);
      s.puff = 0.55 * Math.max(pre, go);
      s.open = 0;
      s.belly = pre;
      s.fx = mix(s.fx, 32, go);
      s.fy = mix(s.fy, -50, go);
      s.bx = mix(s.bx, -34, go);
      s.by = mix(s.by, -52, go);
      s.ffx = mix(s.ffx, 24, go);
      s.ffy = mix(s.ffy, -9, go);
      s.fbx = mix(s.fbx, -24, go);
      s.fby = mix(s.fby, -9, go);
      s.curl = mix(s.curl, 2.2, go);
      s.tailAt = mix(s.tailAt, Math.PI * 0.8, go);
      break;
    case 7: // off comes the tail
      s.tail = wind < 1;
      s.eyes = wind < 1 ? 'strain' : 'shock';
      s.red = pre;
      s.open = wind < 1 ? 0 : 0.34 * go;
      s.tilt = -0.12 * go;
      s.fx = mix(s.fx, 38, go);
      s.fy = mix(s.fy, -74, go);
      s.bx = mix(s.bx, -36, go);
      s.by = mix(s.by, -76, go);
      s.fa = mix(s.fa, -1.1, go);
      s.ba = mix(s.ba, Math.PI + 1.1, go);
      s.tailAt += Math.sin(t * 50) * 0.16 * pre;
      break;
    case 9: // finger in, finger out
      s.pick = wind < 0.86 ? clamp(wind * 5) : 0;
      s.eyes = s.pick > 0 ? 'cross' : 'wild';
      s.open = s.pick > 0 ? 0.12 : 0.5 * go;
      s.tilt = -0.18 * s.pick;
      s.fa = s.pick > 0 ? 0 : -0.15;
      break;
    case 10: // holds it in, holds it in ...
      s.puff = wind < 1 ? wind : 0;
      s.red = wind < 1 ? wind : 0;
      s.belly = wind < 1 ? wind * 1.6 : 0;
      s.eyes = wind < 1 ? 'strain' : 'bliss';
      s.open = wind < 1 ? 0 : go;
      s.tilt = wind < 1 ? 0 : -0.35 * go;
      s.fx += Math.sin(t * 70) * 2 * pre;
      s.curl = mix(s.curl, 1.2, go);
      s.tailAt = mix(s.tailAt, Math.PI * 1.35, go);
      break;
    case 11: // tongue helicopter
      s.open = Math.max(pre * 0.4, go);
      s.tilt = -0.12 * go;
      s.eyes = 'wild';
      break;
    case 14: // fart cushion
      s.eyes = go > 0.3 ? 'bliss' : 'strain';
      s.red = pre;
      s.open = 0.2 * go;
      s.puff = 0.5 * pre;
      s.fy = mix(s.fy, -66, go);
      s.by = mix(s.by, -66, go);
      s.ffx = mix(s.ffx, 27, go);
      s.ffy = mix(s.ffy, -15, go);
      s.fbx = mix(s.fbx, -26, go);
      s.fby = mix(s.fby, -15, go);
      s.tailAt = mix(s.tailAt, Math.PI * 1.25, go);
      s.curl = mix(s.curl, 3, go);
      break;
  }
  if (r.armed) {
    // A found weapon is drawn at r.pf, whatever the body does around it.
    const x = r.pf[0] - s.dx;
    const y = r.pf[1] + 36 - s.dy;
    s.fx = x * Math.cos(s.turn) + y * Math.sin(s.turn);
    s.fy = y * Math.cos(s.turn) - x * Math.sin(s.turn) - 36;
    s.pick = 0;
  }
}

/** Turned and moved with the whole body, on top of what the shared pose does. */
function whole(p: Pen, draw: () => void): void {
  if (s.turn || s.dx || s.dy) p.at(s.dx, s.dy - 36, s.turn, () => p.at(0, 36, 0, draw));
  else draw();
}

// ---- head ---------------------------------------------------------------------------------------

const HX = -13; // jaw hinge
const HY = 5;

const skullPath = (g: G): void => {
  g.moveTo(-26, 8);
  g.bezierCurveTo(-33, -10, -21, -23, -3, -23);
  g.bezierCurveTo(13, -23, 24, -17, 34, -13);
  g.bezierCurveTo(48, -8, 50, 3, 41, 6);
  g.bezierCurveTo(29, 10, 8, 11, -8, 11);
  g.closePath();
};

const jawPath = (g: G): void => {
  g.moveTo(-26, 0);
  g.bezierCurveTo(-29, 18, -12, 24, 6, 23);
  g.bezierCurveTo(23, 22, 39, 16, 39, 7);
  g.quadraticCurveTo(14, 9, -10, 5);
  g.closePath();
};

const EYES = [[17.5, -23, 10.6], [-6, -26, 12.8]] as const; // far, near

function eye(p: Pen, r: Rig, n: number): void {
  const [x, y0, rad0] = EYES[n]!;
  const { t, mood } = r;
  const k = s.eyes;
  const near = n === 1;
  const wild = k === 'wild' || k === 'shock';
  const rad = rad0 * (wild ? 1.1 : 1);
  const y = y0 - (wild ? 1.5 : 0);
  const shut = k === 'shut' || k === 'strain' || k === 'bliss' || (k === 'mood' && (mood === 'blink' || mood === 'win'));
  p.shape(shut ? GREEN : '#fff', (g) => g.ellipse(x, y, rad, rad * 1.04, 0, 0, TAU), 4);
  p.detail((g) => {
    g.lineCap = g.lineJoin = 'round';
    const side = near ? 1 : -1; // towards the other eye
    if (k === 'strain' || (k === 'mood' && mood === 'hurt')) {
      stroke(g, 3.8, C.ink, () => {
        g.moveTo(x - side * 5.4, y - 5.5);
        g.lineTo(x + side * 4.6, y);
        g.lineTo(x - side * 5.4, y + 5.5);
      });
      return;
    }
    if (shut) {
      const happy = k === 'bliss' || mood === 'win';
      stroke(g, 3.6, C.ink, () => {
        g.moveTo(x - 6.5, y + (happy ? 3 : 0));
        g.quadraticCurveTo(x, y + (happy ? -7.5 : 7), x + 6.5, y + (happy ? 3 : 0));
      });
      if (k !== 'bliss' && mood !== 'win') blob(g, LIGHT, x - rad * 0.3, y - rad * 0.55, rad * 0.32, rad * 0.18, -0.4);
      return;
    }
    if (k === 'mood' && mood === 'dizzy') {
      stroke(g, 2.6, C.ink, () => {
        g.moveTo(x, y);
        for (let i = 1; i <= 20; i++) {
          const a = i * 0.68 + t * 7 * side;
          g.lineTo(x + Math.cos(a) * (0.5 + i * 0.42), y + Math.sin(a) * (0.5 + i * 0.42));
        }
      });
      return;
    }
    // The two pupils never quite agree on where to look.
    let px: number, py: number, pr = near ? 5 : 4.6;
    if (k === 'cross') { px = near ? 6 : 1.5; py = 4.5; }
    else if (wild) { px = near ? -2.6 : 3.6; py = near ? -3.4 : 2.4; pr *= 0.72; }
    else if (mood === 'sad') { px = near ? 1 : -0.5; py = 2; pr *= 1.35; }
    else {
      px = near ? -3.4 + Math.sin(t * 0.9) * 1.2 : 4 + Math.sin(t * 0.7 + 2) * 0.8;
      py = near ? -2.6 + Math.cos(t * 0.6) * 1.4 : 2.6;
    }
    blob(g, C.ink, x + px, y + py, pr, pr * 1.08);
    blob(g, '#fff', x + px - pr * 0.35, y + py - pr * 0.4, pr * 0.36);
    if (wild) return;
    // Heavy lids, at different heights.
    g.beginPath();
    g.ellipse(x, y, rad - 1.9, rad * 1.04 - 1.9, 0, 0, TAU);
    g.clip();
    const sad = mood === 'sad';
    const l = y - rad * (sad ? 0.4 : k === 'cross' ? 0.5 : near ? 0.86 : 0.58);
    const lean = sad ? 4.5 * side : near ? -1.4 : 1.2;
    g.beginPath();
    g.moveTo(x - 16, y - 20);
    g.lineTo(x + 16, y - 20);
    g.lineTo(x + 16, l - lean);
    g.lineTo(x - 16, l + lean);
    g.fillStyle = GREEN;
    g.fill();
    stroke(g, 3, C.ink, () => { g.moveTo(x - 16, l + lean); g.lineTo(x + 16, l - lean); });
    if (sad) blob(g, DROOL, x, y + rad * 0.86, rad * 0.7, rad * 0.3 + Math.sin(t * 7) * 0.5);
  });
}

/** The skull with everything that tips back when the mouth opens. Origin as the closed head. */
function skull(p: Pen, r: Rig): void {
  const { t, mood } = r;
  // Three greasy hairs
  const flop = Math.sin(t * 2.3) * 2 - r.run * 5;
  const blow = clamp(r.vy * 0.8, -8, 8);
  p.tube(SPOT, 6, [[-20, -17], [-28 + flop, -26 - blow * 0.4], [-37 + flop, -21 - blow]], 4.2);
  p.tube(SPOT, 6, [[-17, -20], [-21 + flop, -34 - blow * 0.4], [-32 + flop, -34 - blow]], 4.2);
  p.shape(GREEN, skullPath);
  p.detail((g) => {
    blob(g, SPOT, -20, -7, 4.2, 5, 0.3);
    blob(g, SPOT, -13.5, -13.5, 2.4);
    blob(g, SPOT, 27, -8.5, 3.4, 2.4, 0.5);
    blob(g, LIGHT, 33, -9, 4.6, 1.9, 0.42);
    const hot = s.red > 0.05 || mood === 'win' || mood === 'atk';
    blob(g, hot ? '#FF8E7E' : '#FFB27C', -4, 0.5, 6 + s.red * 2, 4.2 + s.red);
    blob(g, C.ink, 38.5, -4.6, 2, 1.5, 0.4);
    blob(g, C.ink, 43, -2.4, 1.3, 1.5, 0.2);
  });
  eye(p, r, 0);
  eye(p, r, 1);

  // Snot bubble: grows and shrinks with his breath, gone while he is busy with that nostril.
  if (r.move !== 9 && r.move !== 4 && s.puff < 0.3) {
    const b = 0.5 - 0.5 * Math.cos(t * 2.1);
    const q = 4.6 + b * 8;
    p.at(37.5 + q * 0.2, -3.4 + q * 0.95, 0, () => {
      p.shape(SNOT, (g) => g.ellipse(0, 0, q, q * 0.96, 0, 0, TAU), 3);
      p.detail((g) => {
        blob(g, '#fff', -q * 0.32, -q * 0.36, q * 0.3, q * 0.22, -0.6);
        if (q > 7) stroke(g, 1.8, '#fff', () => g.arc(0, 0, q * 0.62, 0.3, 1.3));
      });
    });
  }
}

function tooth(p: Pen, x: number, y: number, len: number, rot: number): void {
  p.at(x, y, rot, () => p.detail((g) => {
    g.lineJoin = 'round';
    inked(g, TOOTH, 2.6, () => {
      g.moveTo(-4, 0);
      g.quadraticCurveTo(-3, len, 0.6, len);
      g.quadraticCurveTo(4, len * 0.8, 4.2, 0);
      g.closePath();
    });
  }));
}

const GROW = 0.12; // the mouth outgrows him
const tip = (): number => -clamp(s.open) * 1.12;
const headX = (r: Rig): number => r.head[0] - 4 + s.hx;
const headY = (r: Rig): number => r.head[1] - 9 + s.hy;

function head(p: Pen, r: Rig): void {
  const { t, mood } = r;
  const o = clamp(s.open);
  const up = tip();
  const down = o * 0.56;
  const around = (a: number, draw: () => void) => p.at(HX, HY, a, () => p.at(-HX, -HY, 0, draw));

  around(down, () => p.shape(GREEN, jawPath));

  if (o > 0.04) {
    // The inside, from lip to lip, hollowed towards the hinge
    const rim = 54;
    const x0 = HX + Math.cos(up) * rim, y0 = HY + Math.sin(up) * rim;
    const x1 = HX + Math.cos(down + 0.04) * (rim - 3), y1 = HY + Math.sin(down + 0.04) * (rim - 3);
    const path = (g: G): void => {
      g.moveTo(HX, HY);
      g.lineTo(x0, y0);
      g.quadraticCurveTo(HX + 34 - o * 3, HY - o * 4, x1, y1);
      g.closePath();
    };
    p.shape(MOUTH, path, 4);
    p.detail((g) => {
      g.beginPath();
      path(g);
      g.clip();
      blob(g, THROAT, HX + 10, HY - 3 * o, 15, 13 * o + 2);
      blob(g, VEIN, HX + 28, HY + 5 + 14 * o, 20, 9, down);
    });
    // One crooked tooth below, a smaller one above
    around(down, () => tooth(p, 24, 9, -8.5, 0.35));
    around(up, () => tooth(p, 27, 8, 9, 0.3));
  }

  mouthful(p, r);
  around(up, () => skull(p, r));
  p.detail((g) => {
    // Cheek skin over the hinge, so that both jaws grow from one head
    blob(g, GREEN, HX - 0.5, HY + 1.5, 10.8, 9.4);
    if (o > 0.1) {
      g.lineCap = 'round';
      stroke(g, 3.4, C.ink, () => g.arc(HX - 1, HY + 1, 11.6, up * 0.8, down * 0.9 + 0.1));
    }
  });

  if (o <= 0.04) {
    if (s.puff > 0.05) {
      // Cheeks full to bursting, lips pressed together
      const q = 9 + 12 * s.puff;
      const j = Math.sin(t * 60) * s.puff * 0.7;
      p.shape(s.red > 0.5 ? '#B9DD45' : '#94E04E', (g) => g.ellipse(15 + j, 10, q * 1.12, q, 0, 0, TAU), 4);
      p.detail((g) => {
        blob(g, LIGHT, 15 + j - q * 0.35, 10 - q * 0.42, q * 0.34, q * 0.2, -0.5);
        blob(g, '#FF8E7E', 15 + j, 10 + q * 0.2, q * 0.5, q * 0.34);
        g.lineCap = 'round';
        stroke(g, 3, C.ink, () => { g.moveTo(37, 5); g.quadraticCurveTo(41, 8, 38, 11); });
      });
    } else {
      p.detail((g) => {
        g.lineCap = 'round';
        // The mouth runs on into the cheek: up when he is happy, down when he is not.
        const c = mood === 'sad' || mood === 'dizzy' ? 5 : -6;
        stroke(g, INK_W, C.ink, () => { g.moveTo(-2, 11); g.quadraticCurveTo(-9, 11, -11, 11 + c); });
      });
      tooth(p, 12, 10, mood === 'sad' ? 6 : 8.5, 0.32);
    }
  }
  if (mood === 'sad') p.detail((g) => drool(g, -14, -8 + ((t * 0.8) % 1) * 22, 3.6));
  if (mood === 'hurt') p.detail((g) => { drool(g, -26, -30, 3.4, -0.7); drool(g, 34, -30, 3.4, 0.7); });
}

/** Tongues that hang or flop inside the head's own frame. Those that reach a target are drawn in `licks`. */
function mouthful(p: Pen, r: Rig): void {
  const { t, mood, move } = r;
  const o = clamp(s.open);
  if (move === 0 || move === 19 || move === 20 || move === 11 || move === 9 || move === 2 || move === 4 || s.puff > 0.05) return;
  if (move === 5 || move === 1) {
    // Streams back over his cheek in the wind
    const f = Math.sin(t * 38) * 7;
    if (s.go < 0.2) return;
    if (move === 1) {
      lay(0, 12, 30, 20, 56, 26, 66, 4 + f * 0.7, 8.5, 2, t * 30);
      tongue(p, 8.5);
      return;
    }
    lay(0, 12, 34, 14 + f * 0.3, 42, 42 + f, 6 - 14 * s.go, 44 - f, 8.5, 4, t * 30);
    tongue(p, 8.5);
    return;
  }
  if (o > 0.12) {
    const l = mood === 'win' || move === 10 ? 1 : 0.55;
    const f = Math.sin(t * 13) * 5 * l;
    lay(6, 8 + o * 6, 30, 6 + o * 12, 42, 14 + o * 14, 38 + f, 18 + o * 14 + 18 * l, 7.6);
    tongue(p, 7.6);
    return;
  }
  // A blep: the tip never quite fits
  const long = mood === 'dizzy' ? 18 : 9 + Math.sin(t * 1.7) * 2;
  p.at(28, 7, -0.08 + Math.sin(t * 2.2) * 0.07, () => {
    p.shape(TONGUE, (g) => {
      g.moveTo(-6.2, -3);
      g.lineTo(-6.6, long - 2);
      g.arc(0, long - 1, 6.6, Math.PI, 0, true);
      g.lineTo(6.2, -3);
      g.closePath();
    }, 3.8);
    p.detail((g) => { g.lineCap = 'round'; stroke(g, 2.2, VEIN, () => { g.moveTo(0, 1); g.lineTo(0, long - 2); }); });
  });
}

/** Tongues with a target, in the body's frame. (mx, my) is the throat. */
function licks(p: Pen, r: Rig, mx: number, my: number): void {
  const { t, hit, move, wind } = r;
  if (move === 0) {
    const e = hit > 0 ? 0.9 + 0.1 * out(clamp(hit * 2.6)) : wind < 1 ? s.go * s.go * 0.8 : s.go * s.go;
    if (e < 0.06) return;
    const x = mix(mx, WHIP[0], e);
    const y = mix(my, WHIP[1], e);
    lay(mx, my, mix(mx, x, 0.35), my + 10 * e, mix(mx, x, 0.7), y + 14 * e, x, y, 9.5, 5 * (1 - (hit > 0 ? hit : 1) * 0.6), t * 40);
    tongue(p, 9.5);
  } else if (move === 19) {
    // Out, hook, and back with whatever stuck to it
    const e = hit > 0 ? 1 - clamp(hit - 0.3) * 0.5 : wind < 1 ? s.go * s.go * 0.85 : s.go * s.go * 0.65;
    if (e < 0.06) return;
    const bend = hit > 0 ? 0.3 + 0.7 * clamp(hit * 2) : wind < 1 ? 0 : 1;
    const x = mix(mx, HOOK[0] - 4, e);
    const y = mix(my, HOOK[1], e);
    lay(mx, my, mix(mx, x, 0.5), my + 6, mix(mx, x, 1.12), y + 20 * bend, mix(x, x - 24, bend), y - 20 * bend, 10);
    tongue(p, 10);
  } else if (move === 20) {
    const e = hit > 0 ? 0.55 + 0.45 * out(clamp(hit * 1.6)) : wind < 1 ? s.go * 0.5 : s.go;
    if (e < 0.05) {
      if (wind > 0.3 && wind < 1) { lay(mx, my, mx + 22, my + 4, mx + 30, my + 14, mx + 26, my + 26, 12); tongue(p, 12); }
      return;
    }
    // A slab of tongue swinging up from the knees to over the head
    const a = mix(1.15, -1.12, hit > 0 ? e : 1);
    const l = mix(20, 66, e);
    lay(mx - 2, my, mx + 20, my + 12, mx + Math.cos(a) * l * 0.62 + 18, my + Math.sin(a) * l * 0.5 + 14, mx + Math.cos(a) * l + 8, my + Math.sin(a) * l, 18);
    p.shape(TONGUE, ribbonPath, 4.4);
    p.detail((g) => {
      tongueLines(g, 16);
      g.beginPath();
      for (let i = 6; i < N; i += 3) for (const q of [-0.5, 0.5]) { g.moveTo(X[i]! + 9 * q, Y[i]! + 7 * q); g.arc(X[i]! + 9 * q, Y[i]! + 7 * q, 1.5, 0, TAU); }
      g.fillStyle = VEIN;
      g.fill();
    });
  } else if (move === 11 && hit === 0 && wind >= 1 && s.go > 0.1) {
    lay(mx, my, mx + 20, my + 4, mx + 34 * s.go, my + 16, mx + 40 * s.go, my + 30 * s.go, 9);
    tongue(p, 9);
  }
}

// ---- body ---------------------------------------------------------------------------------------

function hand(p: Pen, x: number, y: number, rot: number, color: string, pose: 'splay' | 'fist' | 'point'): void {
  p.at(x, y, rot, () => {
    if (pose === 'fist') {
      p.shape(color, (g) => g.arc(0, 0, 7, 0, TAU), 4);
      return;
    }
    union(p, color, (g) => {
      g.moveTo(5, 0);
      g.arc(0, 0, 5, 0, TAU);
      if (pose === 'point') {
        g.roundRect(0, -3.2, 14, 6.4, 3.2);
        return;
      }
      for (let i = -1; i <= 2; i++) {
        const a = -0.5 + i * 0.86;
        const l = i === 2 ? 8.5 : 11.5;
        const c = Math.cos(a), q = Math.sin(a);
        g.moveTo(-q * 1.9, c * 1.9);
        g.lineTo(q * 1.9, -c * 1.9);
        g.lineTo(c * l + q * 1.9, q * l - c * 1.9);
        g.lineTo(c * l - q * 1.9, q * l + c * 1.9);
        g.closePath();
        g.moveTo(c * l + 3.7, q * l);
        g.arc(c * l, q * l, 3.7, 0, TAU);
      }
    });
  });
}

function foot(p: Pen, x: number, y: number, color: string, rot = 0): void {
  p.at(x, y, rot, () => union(p, color, (g) => {
    g.moveTo(8, -2);
    g.ellipse(1, -2, 8, 5.4, 0, 0, TAU);
    for (const [tx, ty] of [[6, 0.6], [11.5, -1.2], [14.5, -5.2]] as const) {
      g.moveTo(tx + 3.6, ty);
      g.arc(tx, ty, 3.6, 0, TAU);
    }
  }));
}

function tail(p: Pen, x: number, y: number, r: Rig): void {
  if (!s.tail) {
    // Only a stump, and a small pop where the rest used to be
    p.shape(GREEN, (g) => g.ellipse(x - 13, y - 5, 10, 7.6, 0.4, 0, TAU));
    p.detail((g) => {
      g.lineCap = g.lineJoin = 'round';
      blob(g, '#FFC3B0', x - 18, y - 6.4, 3.2, 4.4, 0.4);
      if (r.hit > 0) {
        const e = 8 + r.hit * 10;
        for (let i = 0; i < 5; i++) {
          const a = Math.PI + (i - 2) * 0.5;
          stroke(g, 4, C.ink, () => { g.moveTo(x - 20 + Math.cos(a) * e, y - 6 + Math.sin(a) * e); g.lineTo(x - 20 + Math.cos(a) * (e + 9), y - 6 + Math.sin(a) * (e + 9)); });
        }
      }
    });
    return;
  }
  curl(x, y, s.tailAt, s.curl, s.tailLen, 10.5, 4.6);
  p.shape(GREEN, ribbonPath);
  p.detail((g) => {
    for (const i of [4, 7, 13, 16]) blob(g, SPOT, X[i]! + (i % 2 ? 2 : -2), Y[i]! - W[i]! * 0.3, W[i]! * 0.38, W[i]! * 0.32);
  });
  const i = 10;
  p.at(X[i]!, Y[i]!, Math.atan2(Y[i + 1]! - Y[i - 1]!, X[i + 1]! - X[i - 1]!) + 0.15, () => {
    const w = W[i]! + 1.8;
    p.shape(PLASTER, (g) => g.roundRect(-5, -w, 10, w * 2, 3), 3);
    p.detail((g) => { blob(g, '#E3AE78', 0, -3, 1.2); blob(g, '#E3AE78', 0, 3, 1.2); });
  });
}

function fly(p: Pen, x: number, y: number, t: number, face: number): void {
  const beat = 0.5 + 0.5 * Math.sin(t * 70);
  p.at(x, y, 0, () => {
    p.shape('#F1FAFF', (g) => {
      g.ellipse(-3, -4.6, 2.6 + beat * 1.2, 4.4, -0.7, 0, TAU);
      g.moveTo(4, -4.6);
      g.ellipse(2, -5, 2.4 + beat, 4.4, 0.5, 0, TAU);
    }, 2.2);
    p.shape('#6B4E86', (g) => g.ellipse(0, 0, 5, 3.9, 0, 0, TAU), 2.4);
    p.detail((g) => blob(g, '#fff', 2.4, -0.8, 1.3));
  }, face, 1);
}

/** They circle wide enough to stay off his face. */
function flies(p: Pen, r: Rig, x: number, y: number): void {
  for (let i = 0; i < 2; i++) {
    const a = r.t * (1.9 + i * 0.6) + i * 2.9 - 1.9;
    const d = 1 + Math.sin(r.t * 7 + i * 2) * 0.07 + i * 0.05;
    fly(p, x + Math.cos(a) * 54 * d, y + Math.sin(a) * 47 * d, r.t + i, Math.sin(a) > 0 ? -1 : 1);
  }
}

function shorts(p: Pen, r: Rig, x: number, y: number): void {
  const flap = Math.sin(r.t * 4) * 0.6 + (r.move === 6 || r.move === 14 || r.move === 10 ? Math.sin(r.t * 60) * 2.4 * s.go : 0) + r.run * Math.sin(r.t * 22) * 1.6;
  const puff = r.air ? clamp(r.vy * 0.25, -1, 3) : 0;
  const path = (g: G): void => {
    g.moveTo(x - 22, y - 2);
    g.quadraticCurveTo(x + 1, y + 4, x + 24, y - 2);
    g.bezierCurveTo(x + 28, y + 5, x + 31 + puff, y + 9, x + 30 + puff, y + 15 + flap);
    g.quadraticCurveTo(x + 17, y + 20 + flap, x + 5, y + 16);
    g.quadraticCurveTo(x + 2, y + 10, x - 2, y + 16);
    g.quadraticCurveTo(x - 15, y + 20 - flap, x - 28 - puff, y + 15 - flap);
    g.bezierCurveTo(x - 29 - puff, y + 9, x - 26, y + 5, x - 22, y - 2);
  };
  p.shape(SHORTS, path, 4);
  p.detail((g) => {
    g.save();
    g.beginPath();
    path(g);
    g.clip();
    flower(g, x - 15.5, y + 10.5, 7.2, '#FFE14D', '#fff');
    flower(g, x + 15, y + 9.5, 7.6, '#FFE14D', '#fff');
    flower(g, x + 28, y + 13, 4.6, '#fff', '#FFC02E');
    flower(g, x - 27, y + 6, 4.4, '#fff', '#FFC02E');
    for (const [a, b] of [[-5, 13], [0, 6], [6, 15], [23, 3], [-20, 1.5]] as const) blob(g, '#8FE3F5', x + a, y + b, 1.9);
    g.restore();
    g.beginPath();
    path(g);
    g.strokeStyle = C.ink;
    g.lineWidth = 4;
    g.stroke();
  });
  // Tired elastic, hanging lower on one side
  p.tube('#FFF4DA', 8.2, [[x - 21, y - 2], [x + 1, y + 4], [x + 23, y - 3]], 4);
  p.detail((g) => {
    g.lineCap = 'round';
    stroke(g, 1.7, '#D9A98C', () => { for (const [a, b] of [[-14, 0.4], [-6, 1.6], [3, 1.8], [12, 0.6]] as const) { g.moveTo(x + a, y + b - 1.6); g.lineTo(x + a, y + b + 1.6); } });
  });
}

function lizard(p: Pen, r: Rig): void {
  const bx = r.body[0] - 1;
  const by = r.body[1] - 6;
  const hx = headX(r);
  const hy = headY(r);
  const rot = r.headRot + s.tilt;
  const nx = hx + Math.sin(rot) * -10;
  const ny = hy + 15;

  tail(p, bx - 12, by + 9, r);

  // Far arm and leg
  const sbx = bx - 14, sby = by - 11;
  p.tube(FAR, 9, [[sbx, sby], [(sbx + s.bx) / 2 - 3, (sby + s.by) / 2 + 7], [s.bx, s.by]]);
  hand(p, s.bx, s.by, s.ba, FAR, 'splay');
  p.tube(FAR, 11, [[bx - 11, by + 11], [Math.min(bx - 20, s.fbx - 6), by + 17], [s.fbx, s.fby - 4]]);
  foot(p, s.fbx - 2, s.fby, FAR);
  p.tube(GREEN, 11, [[bx + 12, by + 11], [Math.max(bx + 22, s.ffx + 5), by + 17], [s.ffx, s.ffy - 4]]);
  foot(p, s.ffx - 1, s.ffy, GREEN);

  const fat = s.belly * 6;
  const torso = (g: G): void => {
    g.moveTo(nx - 18, ny - 10);
    g.bezierCurveTo(nx - 20, ny + 8, bx - 24, by - 8, bx - 22, by + 5);
    g.bezierCurveTo(bx - 20, by + 17, bx + 16, by + 18, bx + 22 + fat * 0.6, by + 5);
    g.bezierCurveTo(bx + 31 + fat * 1.6, by - 10, nx + 25 + fat, ny + 8, nx + 14, ny - 10);
    g.closePath();
  };
  p.shape(GREEN, torso);
  p.detail((g) => {
    g.beginPath();
    torso(g);
    g.clip();
    blob(g, BELLY, bx + 12 + fat * 0.7, by - 5, 15 + fat, 18, 0.12);
    blob(g, SPOT, bx - 16, by - 8, 3.4, 4.2);
    blob(g, SPOT, bx - 10, by - 15, 2.4);
    // Yesterday's lunch
    blob(g, '#C9A052', bx + 14 + fat, by - 9, 3.6, 2.6, 0.3);
    blob(g, '#C9A052', bx + 19 + fat, by - 5, 1.6);
    g.beginPath();
    torso(g);
    g.strokeStyle = C.ink;
    g.lineWidth = INK_W;
    g.stroke();
  });
  shorts(p, r, bx, by + 4);

  let { fx, fy } = s;
  let fa = s.fa;
  // Raised past the snout the near arm goes behind the head, or it would cross the face.
  const above = !r.armed && s.pick === 0 && fy < hy + 4;
  const arm = (): void => {
    const sfx = bx + 17, sfy = by - 11;
    p.tube(GREEN, 9, [[sfx, sfy], [(sfx + fx) / 2 + (above ? 12 : 3), (sfy + fy) / 2 + 8], [fx, fy]]);
    hand(p, fx, fy, fa, GREEN, r.armed ? 'fist' : s.pick > 0 ? 'point' : 'splay');
  };
  if (above) arm();

  // A finger at work belongs over the face; so does an arm that crosses in front.
  p.at(hx, hy, rot, () => head(p, r), 1 + GROW * clamp(s.open));
  p.detail((g) => {
    // Melt the nape into the back
    g.beginPath();
    g.ellipse(nx - 7, ny - 4, 8.6, 9, 0, 0, TAU);
    g.fillStyle = GREEN;
    if (s.open < 0.5 && Math.abs(rot) < 0.5) g.fill();
  });

  const c = Math.cos(rot), q = Math.sin(rot);
  licks(p, r, hx + 4 * c - 9 * q, hy + 4 * q + 9 * c);

  if (s.pick > 0) {
    // Fingertip into the nostril, turning
    const drill = Math.sin(r.t * 24) * 1.6;
    fx = mix(fx, hx + 53 * c + 9 * q + drill, s.pick);
    fy = mix(fy, hy + 53 * q + 12 * c, s.pick);
    fa = mix(fa, Math.PI + 0.75, s.pick);
  }
  if (!above) arm();
  if (r.move === 9 && s.pick === 0 && s.go > 0.35) {
    // A last string of it still sticks to the finger
    const l = (1 - s.go) * 14;
    p.tube('#A8D13A', 6, [[fx + 11, fy - 4], [fx + 17, fy + 3 + l], [fx + 15, fy + 9 + l * 1.4]], 3.4);
  }

  puffs(p, r, bx, by);
  flies(p, r, hx + 2, hy + 2);
}

/** Bursts for the moves that throw something: `strike` is not called for those. */
function puffs(p: Pen, r: Rig, bx: number, by: number): void {
  if (r.move === 4 && r.wind >= 1 && s.go > 0.2) {
    const [hx, hy] = r.head;
    const e = 1 - s.go;
    for (let i = 0; i < 3; i++) {
      const a = -0.95 + i * 0.8;
      const d = 18 + (r.hit * 0.5 + e) * 26;
      p.at(hx + 44 + Math.cos(a) * d, hy - 6 + Math.sin(a) * d, a + 1.57, () => p.shape('#BFE36A', (g) => dropPath(g, 0, 0, 5.6 * s.go), 3));
    }
  } else if (r.move === 10 && r.wind >= 1 && s.go > 0.05) {
    for (let i = 0; i < 6; i++) {
      const q = (r.t * 2.4 + i / 6) % 1;
      const side = i % 2 ? 1 : -1;
      const z = (7 + q * 13) * Math.sin(Math.PI * clamp(q + 0.12)) * s.go;
      if (z < 4) continue;
      p.at(bx + side * (20 + q * 46), by + 16 - q * 26 - (i % 3) * 9, 0, () => {
        p.shape(GAS, (g) => cloudPath(g, 0, 0, z, i), 3.4);
        p.detail((g) => blob(g, GAS_LIGHT, -z * 0.24, -z * 0.3, z * 0.36, z * 0.24, -0.4));
      });
    }
  }
}

function draw(p: Pen, r: Rig): void {
  act(r);
  whole(p, () => lizard(p, r));
}

/** For what he wears: the frame of the tipping skull, or of the body. */
export function wearing(p: Pen, r: Rig, skullToo: boolean, draw: () => void): void {
  act(r);
  whole(p, () => {
    if (!skullToo) return draw();
    p.at(headX(r), headY(r), r.headRot + s.tilt, () => {
      p.at(HX, HY, tip(), () => p.at(-HX, -HY, 0, draw));
    }, 1 + GROW * clamp(s.open));
  });
}

// ---- strike effects ------------------------------------------------------------------------------

function strike(g: G, r: Rig, h: Hit, m: Move): void {
  if (r.hit <= 0) return;
  // Progress through this hit alone; r.hit runs over all hits of the move.
  const first = m.hits[0]!.a;
  const at = first + r.hit * (m.hits[m.hits.length - 1]!.b - first + 1);
  const k = clamp((at - h.a) / (h.b - h.a + 1));
  const e = out(k);
  const f = 0.3 + 0.7 * Math.min(1, (1 - k) * 2);
  const { t } = r;

  switch (r.move) {
    case 0:
      // A smack of spit where the tip lands
      swoosh(g, h.x - 6, h.y, h.r * (0.85 + 0.35 * e), -0.85, 0.85, 9 * f, '#FFC3D6');
      for (let i = 0; i < 4; i++) {
        const a = -1.35 + i * 0.9;
        const d = h.r * (0.8 + 0.7 * e);
        drool(g, h.x + 6 + Math.cos(a) * d, h.y + Math.sin(a) * d, 5.4 * f, a + 1.57);
      }
      return;
    case 19:
      // Lines that run home with the hook
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const y = h.y - 26 + i * 24;
        const x = h.x + 14 - e * 26;
        stroke(g, 7.5 * f, C.ink, () => { g.moveTo(x, y); g.lineTo(x - 24, y); });
        stroke(g, 3.6 * f, '#FFC3D6', () => { g.moveTo(x, y); g.lineTo(x - 24, y); });
      }
      drool(g, h.x + 10, h.y + 22 + e * 10, 5 * f, 0);
      drool(g, h.x - 20, h.y - 34, 4 * f, -0.4);
      return;
    case 20:
      swoosh(g, h.x - 22, h.y + 6, h.r * 1.5, 0.9 - 2.3 * e, 1.05 - 1.1 * e, 13 * f, DROOL);
      for (let i = 0; i < 6; i++) {
        const a = -1.95 + i * 0.44;
        const d = h.r * (0.75 + 0.55 * e);
        drool(g, h.x + 4 + Math.cos(a) * d, h.y - 6 + Math.sin(a) * d, (i % 2 ? 7 : 4.6) * f, a + 1.57);
      }
      return;
    case 1: {
      // Skids on his own slime
      inked(g, '#D6F07A', 3, () => {
        const end = -78 - e * 34;
        g.moveTo(12, 3);
        g.quadraticCurveTo(4, -5, -14, -3);
        g.quadraticCurveTo(-26, -7, -38, -2);
        g.quadraticCurveTo(end + 14, -4, end, 3);
        g.closePath();
      });
      for (let i = 0; i < 3; i++) {
        const q = (t * 4 + i / 3) % 1;
        inked(g, C.cream, 3, () => cloudPath(g, -34 - q * 46, -7 - q * 14, 11 * (1 - q * 0.65), i));
      }
      drool(g, 74 + e * 10, -30 - e * 16, 4.6 * f, 0.6);
      drool(g, 78 + e * 16, -8, 3.6 * f, 1.3);
      return;
    }
    case 2: {
      // The burp climbs out of the mouth and spreads
      const top = h.y - 20 - e * 16;
      gas(g, h.x + 9, h.y + 20, 9 * f + 2, 0);
      gas(g, h.x - 24 * e, top + 18, 15 + 5 * e, 1);
      gas(g, h.x + 26 * e, top + 15, 14 + 6 * e, 2);
      gas(g, h.x + 2, top, 21 + 14 * e, 3 + k);
      g.save();
      g.translate(h.x + 2, top + 2);
      g.rotate(-0.12 + Math.sin(t * 40) * 0.05);
      const z = 0.5 + 0.5 * e;
      g.scale(z, z);
      g.font = '38px Coiny, sans-serif';
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = 9;
      g.strokeStyle = C.ink;
      g.strokeText('Ợ!', 0, 13);
      g.fillStyle = '#fff';
      g.fillText('Ợ!', 0, 13);
      g.restore();
      return;
    }
    case 3: {
      const a0 = -Math.PI * 0.42;
      const a1 = mix(a0 - 1.5, -Math.PI * 1.1, out(clamp(k * 1.5)));
      swoosh(g, -14, -20, h.r * 1.32, a1, Math.min(a0, a1 + 1.7), 17 * f, '#E9FBC0');
      star(g, h.x - h.r * 0.82, h.y + 8, (12 + 8 * e) * f, C.mung, k);
      star(g, h.x - h.r * 0.45, h.y - 36 - 14 * e, 9 * f, '#fff', 1 - k);
      inked(g, C.cream, 3.2, () => cloudPath(g, h.x - 34 - 22 * e, 2, 11 * f, 1));
      return;
    }
    case 5: {
      const last = h.r > 40;
      if (last) for (const side of [-1, 1]) {
        g.save();
        g.translate(h.x + 14, h.y - 6);
        g.scale(1, side);
        swoosh(g, 0, -4 + 14 * clamp(k * 2.2), h.r * 1.02, -1.35, 0.1, 17 * f, TONGUE);
        g.restore();
      }
      for (let i = 0; i < 4; i++) {
        const q = (t * 3.4 + i / 4) % 1;
        drool(g, h.x + 6 - q * 84, h.y - 26 - Math.sin(q * 3.1) * 26 - (i % 2) * 14, 5.6 * (1 - q * 0.5), -1.2 + q);
      }
      if (last) star(g, h.x + 24, h.y - 4, h.r * 0.5 * f, C.mung, k);
      return;
    }
    case 6: {
      // Full throttle
      const len = 44 + Math.sin(t * 55) * 6;
      inked(g, GAS, 3.6, () => {
        g.moveTo(-14, -8);
        g.quadraticCurveTo(-24, len * 0.5, 0, len);
        g.quadraticCurveTo(24, len * 0.5, 14, -8);
        g.closePath();
      });
      blob(g, GAS_LIGHT, 0, 10, 6, 13);
      for (let i = 0; i < 5; i++) {
        const q = (t * 3 + i / 5) % 1;
        gas(g, (i % 2 ? 1 : -1) * (8 + q * 26), 22 + q * 34, 15 * (1 - q * 0.55), i);
      }
      return;
    }
    case 11: {
      // The tongue goes round like a rope
      const a = 0.5 - e * TAU * 1.5;
      const [mx, my] = [4, -50];
      const reach = h.r * (0.7 + 0.3 * clamp(k * 4));
      // The root stays in the mouth of a body that turns too (twice per move, see rig.ts).
      const face = Math.cos(((at - first) / (m.total - first)) * Math.PI * 4);
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        const b = a + q * 2.7;
        const d = reach * (0.75 + 0.25 * q);
        const j = clamp(q * 2.1);
        const l = j * j * (3 - 2 * j);
        X[i] = mix(20 * face, mx + Math.cos(b) * d, l);
        Y[i] = mix(-56, my + Math.sin(b) * d * 0.62, l);
        W[i] = 8 + 3 * q * q;
      }
      g.beginPath();
      ribbonPath(g);
      g.strokeStyle = C.cream;
      g.lineWidth = 13;
      g.stroke();
      inked(g, TONGUE, 4, () => ribbonPath(g));
      tongueLines(g, 9);
      for (let i = 0; i < 3; i++) {
        const b = a + 2.4 + i * 1.9;
        drool(g, mx + Math.cos(b) * h.r * 1.1, my + Math.sin(b) * h.r * 0.8, 4.6 * f, b);
      }
      return;
    }
    case 14: {
      for (const side of [-1, 1]) {
        gas(g, h.x + side * (12 + 24 * e), h.y - 8 + 8 * e, 13 + 6 * e, side + 2);
        gas(g, h.x + side * (6 + 12 * e), h.y + 14 + 12 * e, 12 + 5 * e, side + 4);
      }
      gas(g, h.x, h.y + 2 + 6 * e, 19 + 9 * e, k * 2);
      g.lineCap = 'round';
      for (const x of [-30, 0, 30]) {
        stroke(g, 4 * f, C.ink, () => { g.moveTo(h.x + x, h.y + 36 + e * 8); g.lineTo(h.x + x * 1.2, h.y + 46 + e * 14); });
      }
      return;
    }
  }
}

export const hoang: CharArt = { main: GREEN, accent: TONGUE, draw, strike };
