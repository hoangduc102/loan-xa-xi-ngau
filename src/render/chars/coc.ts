// Cóc Tía: the toad who marched up to Heaven and beat the drum until it rained.
// Head and body are one wide blob, with two golden eyes sitting on top.

import type { Hit } from '../../game/moves.ts';
import { C, type CharArt, type Pen, type Rig } from '../contracts.ts';
import { clamp, curve, dot, gripping, inked, mix, phase, puff, readPhase, starPath, streak, swirlEye, swoosh } from './li.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const SKIN = '#BF5490';
const DARK = '#96396F';
const LIGHT = '#E48CBB';
const BELLY = '#FFE4BC';
const BELLY_LOW = '#F6BE97';
const SAC = '#FFCDB4';
const GOLD = '#FFCB45';
const AMBER = '#F59A2B';
const MOUTH = '#8A1F4B';
const TONGUE = '#FF7E9E';
const TONGUE_HI = '#FFB3C4';
const MUD = '#A9744A';
const MUD_HI = '#D3A272';
const WATER = '#8FD8FF';

// ---------------------------------------------------------------- what this frame looks like

type Mouth = 'smile' | 'open' | 'o' | 'teeth' | 'full' | 'frown' | 'wavy' | 'gape';

/** Swallowing: the first hit gulps, the belly carries, the last hit spits (shares of the active time). */
const GULPED = 0.2;
const SPIT = 0.83;

function mouthOf(r: Rig): Mouth {
  const struck = r.hit > 0 || r.wind >= 1;
  switch (r.move) {
    case 0: return struck ? 'o' : 'full';
    case 1: case 11: case 14: return 'open';
    case 2: return 'teeth';
    case 3: case 9: return 'full';
    case 4: return struck ? 'o' : 'full';
    case 5: return !struck || (r.hit > 0 && r.hit < GULPED) ? 'gape' : r.hit > 0 && r.hit < SPIT ? 'full' : 'o';
    case 6: return struck ? 'open' : 'teeth';
    case 7: return struck && r.hit >= 0.5 ? 'smile' : 'full';
    case 10: return 'gape';
    case 19: return struck ? 'full' : 'gape';
  }
  switch (r.mood) {
    case 'atk': return 'open';
    case 'hurt': case 'dizzy': return 'wavy';
    case 'win': return 'open';
    case 'sad': return 'frown';
    default: return 'smile';
  }
}

// ---------------------------------------------------------------- parts

const blob = (g: G) => {
  g.moveTo(-43, -1);
  g.bezierCurveTo(-45, -19, -31, -29, -15, -29);
  g.bezierCurveTo(-2, -26, 12, -26, 24, -29);
  g.bezierCurveTo(40, -28, 50, -17, 48, -1);
  g.bezierCurveTo(49, 17, 41, 31, 22, 31);
  g.bezierCurveTo(8, 33, -8, 33, -20, 31);
  g.bezierCurveTo(-38, 30, -44, 15, -43, -1);
  g.closePath();
};

const EYES = [[-15.5, -33, 17.5], [24, -34, 16.5]] as const;
const WARTS = [[-34, -13, 4], [-37, 3, 3], [-25, -21, 2.8], [4, -21, 3], [38, -16, 3.4], [42, -5, 2.4]] as const;

function eyes(g: G, r: Rig): void {
  const { t, mood } = r;
  const up = r.move === 9 || r.move === 10 || r.move === 2 ? 1 : 0; // glaring at the sky
  const angry = mood === 'atk';
  for (const [x, y, s] of EYES) {
    const side = x < 0 ? -1 : 1;
    const R = s - 2.2;
    if (mood === 'dizzy') {
      swirlEye(g, x, y, R, t * 7 * side);
      continue;
    }
    const shut = mood === 'blink' || mood === 'win' || mood === 'hurt';
    if (shut) {
      dot(g, LIGHT, x, y, R);
      if (mood === 'hurt') {
        g.strokeStyle = C.ink;
        g.lineWidth = 3.8;
        g.beginPath();
        g.moveTo(x + side * 6, y - 6); g.lineTo(x - side * 5, y); g.lineTo(x + side * 6, y + 6);
        g.stroke();
      } else if (mood === 'win') curve(g, C.ink, 3.8, x - 8, y + 4, x, y - 9, x + 8, y + 4);
      else curve(g, C.ink, 3.6, x - 9, y + 1, x, y + 8, x + 9, y + 1);
      continue;
    }
    dot(g, GOLD, x, y, R);
    g.save();
    g.beginPath();
    g.arc(x, y, R, 0, TAU);
    g.clip();
    dot(g, AMBER, x, y + R * 0.95, R * 1.05, R * 0.62);
    const px = x + 1.6;
    const py = y + (up ? -4 : 1.6);
    const big = mood === 'sad' ? 1.12 : 1;
    dot(g, C.ink, px, py, 10 * big, (angry ? 6.4 : 8.2) * big);
    dot(g, '#fff', px - 4, py - 2.6, 3.8, 3.2);
    dot(g, '#fff', px + 4.6, py + 2.4, 1.8);
    if (mood === 'sad') dot(g, WATER, x, y + R * 0.9, R, R * 0.42);
    // Lids: drowsy and self-important, or slammed down in anger.
    g.beginPath();
    const inner = angry ? 0 : mood === 'sad' ? -0.9 : -0.5;
    const outer = angry ? -0.7 : mood === 'sad' ? -0.3 : -0.5;
    g.moveTo(x - side * R * 1.2, y + R * inner);
    g.lineTo(x + side * R * 1.2, y + R * outer);
    g.lineTo(x + side * R * 1.2, y - R * 1.4);
    g.lineTo(x - side * R * 1.2, y - R * 1.4);
    g.closePath();
    g.fillStyle = SKIN;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 3.4;
    g.stroke();
    g.restore();
  }
}

/** The mouth goes from ear to ear, if he had ears. */
function lipLine(g: G, dip: number, w = 4): void {
  curve(g, C.ink, w, -34, -6, 6, dip, 42, -8);
  curve(g, C.ink, w, -36, -10, -33.6, -8, -34, -5);
  curve(g, C.ink, w, 44, -12, 41.6, -10, 42, -7);
}

function openMouth(g: G, h: number): void {
  const path = () => {
    g.beginPath();
    g.moveTo(-33, -8);
    g.quadraticCurveTo(6, 0, 42, -10);
    g.bezierCurveTo(43, h * 0.8, 26, h, 6, h);
    g.bezierCurveTo(-16, h, -34, h * 0.8, -33, -8);
    g.closePath();
  };
  path();
  g.fillStyle = MOUTH;
  g.fill();
  g.save();
  g.clip();
  dot(g, TONGUE, 7, h + 1, 24, h * 0.52);
  dot(g, TONGUE_HI, 1, h - 3, 8, h * 0.16);
  g.restore();
  g.strokeStyle = C.ink;
  g.lineWidth = 3.8;
  path();
  g.stroke();
}

function mouth(g: G, r: Rig, kind: Mouth): void {
  const { t } = r;
  switch (kind) {
    case 'smile': return lipLine(g, 13);
    case 'open': return openMouth(g, r.mood === 'win' ? 20 : 16);
    case 'gape': return openMouth(g, 27 + Math.sin(t * 40) * 0.8);
    case 'frown': {
      const q = Math.sin(t * 9) * 0.8;
      curve(g, C.ink, 4, -32, 5 + q, 6, -11 - q, 40, 3 + q);
      return;
    }
    case 'wavy': {
      const q = Math.sin(t * 12) * 1.4;
      g.beginPath();
      g.moveTo(9, 1);
      g.quadraticCurveTo(8, 18, 16, 18);
      g.quadraticCurveTo(24, 17, 21, 0);
      inked(g, TONGUE, 3);
      g.beginPath();
      g.moveTo(-33, -3 + q);
      g.quadraticCurveTo(-23, -11, -13, -2 - q);
      g.quadraticCurveTo(-3, 7, 8, 0 + q);
      g.quadraticCurveTo(19, -7, 28, -1 - q);
      g.quadraticCurveTo(35, 4, 41, -4);
      g.strokeStyle = C.ink;
      g.lineWidth = 4;
      g.stroke();
      return;
    }
    case 'full':
      // Lips pressed together, both cheeks about to burst.
      for (const x of [-31, 40]) {
        dot(g, LIGHT, x, 0, 11, 10);
        curve(g, C.ink, 3, x + (x < 0 ? 10 : -10), -6, x + (x < 0 ? 14 : -14), 1, x + (x < 0 ? 9 : -9), 8);
      }
      g.strokeStyle = C.ink;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-12, 1);
      g.quadraticCurveTo(-4, -4, 5, 1);
      g.quadraticCurveTo(13, 5, 21, -1);
      g.stroke();
      return;
    case 'o':
      dot(g, C.ink, 27, -1, 15, 14.6);
      dot(g, r.move === 4 ? MUD : LIGHT, 27, -1, 11.6, 11.2);
      dot(g, MOUTH, 28, -1, 8.6, 8.4);
      return;
    case 'teeth': {
      // Much too good for a toad.
      const q = Math.sin(t * 55) * 1.8;
      g.beginPath();
      g.moveTo(-30, -8);
      g.quadraticCurveTo(6, -2, 40, -10);
      g.quadraticCurveTo(43, 13, 6, 15);
      g.quadraticCurveTo(-31, 14, -30, -8);
      g.closePath();
      g.fillStyle = '#fff';
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = C.ink;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-32, 2); g.quadraticCurveTo(6, 7, 42, 1);
      for (let i = -2; i <= 3; i++) {
        g.moveTo(i * 12 + q, -12); g.lineTo(i * 12 + q, 4);
        g.moveTo(i * 12 + 6 - q, 4); g.lineTo(i * 12 + 6 - q, 18);
      }
      g.stroke();
      g.restore();
      g.strokeStyle = C.ink;
      g.lineWidth = 3.8;
      g.beginPath();
      g.moveTo(-30, -8);
      g.quadraticCurveTo(6, -2, 40, -10);
      g.quadraticCurveTo(43, 13, 6, 15);
      g.quadraticCurveTo(-31, 14, -30, -8);
      g.closePath();
      g.stroke();
      return;
    }
  }
}

/** Trống: his one possession, on a red strap. */
function drum(p: Pen, x: number, y: number, rot: number, k: number): void {
  p.at(x, y, rot, () => {
    p.shape(C.red, (g) => {
      g.moveTo(-14, -11);
      g.bezierCurveTo(-20, -4, -20, 6, -14, 13);
      g.quadraticCurveTo(0, 19, 14, 13);
      g.bezierCurveTo(20, 6, 20, -4, 14, -11);
      g.closePath();
    });
    p.shape('#FFE6A8', (g) => g.ellipse(0, -11, 15, 6.4, 0, 0, TAU), 3.8);
    p.detail((g) => {
      dot(g, C.orange, 0, -11, 6.4, 2.6);
      for (let i = -2; i <= 2; i++) dot(g, GOLD, i * 6.4, -1.4 - Math.abs(i) * 1.1 + 1, 2);
      curve(g, GOLD, 2.6, -13.4, 9, 0, 14.4, 13.4, 9);
    });
  }, k);
}

function foot(p: Pen, x: number, y: number, side: number, rot: number): void {
  p.at(x, y, rot, () => {
    p.shape(side > 0 ? SKIN : DARK, (g) => {
      g.moveTo(-10, -1);
      g.bezierCurveTo(-10, -11, 4, -11, 9, -8);
      g.quadraticCurveTo(17, -11, 18, -5);
      g.quadraticCurveTo(25, -4, 22, 1);
      g.quadraticCurveTo(22, 5.4, 14, 5);
      g.lineTo(-5, 5);
      g.quadraticCurveTo(-11, 5, -10, -1);
    }, 4);
    p.detail((g) => {
      curve(g, C.ink, 2.2, 8, -4, 11, -3.6, 13, -2);
      curve(g, C.ink, 2.2, 7, 0.4, 11, 0.4, 14, 1);
      dot(g, GOLD, -2, -3.6, 2.2);
    });
  }, side, 1);
}

/** `st` 0 is folded under him like a spring, 1 is stretched out as long as it goes. */
function leg(p: Pen, side: number, hx: number, hy: number, x: number, y: number, st: number): void {
  const color = side > 0 ? SKIN : DARK;
  const kx = mix(Math.max(Math.abs(hx), Math.abs(x)) + 10, Math.abs(hx + x) / 2 + 5, st) * side;
  const ky = mix(hy - 6, (hy + y) / 2, st);
  if (st > 0.15) p.tube(color, 14, [[hx, hy], [kx, ky], [x, y - 3]]);
  foot(p, x, y, side, st > 0.15 ? side * st * 1.05 : 0);
  if (st > 0.75) return;
  // Big round thigh.
  p.at(mix(hx + side * 7, kx * 0.8, st), mix(hy + 3, ky, st), side * (0.5 + st * 0.5), () => {
    p.shape(color, (g) => g.ellipse(0, 0, 14.5 - st * 4, 17 - st * 3, 0, 0, TAU));
    p.detail((g) => {
      curve(g, side > 0 ? LIGHT : SKIN, 3.6, -7, -8, -2, -12.6, 5, -11.4);
      dot(g, GOLD, 4, -2, 2.8);
      dot(g, GOLD, -3, 5, 2.1);
    });
  });
}

function arm(p: Pen, side: number, sx: number, sy: number, x: number, y: number): void {
  const color = side > 0 ? SKIN : DARK;
  const up = clamp((-50 - y) / 26, 0, 1);
  p.tube(color, 13, [[sx, sy], [(sx + x) / 2 + side * (6 + up * 12), (sy + y) / 2 + 4 * (1 - up)], [x, y]]);
  const a = Math.atan2(y - sy, x - sx);
  p.at(x, y, a, () => {
    // Four round finger pads.
    p.shape(color, (g) => {
      for (let i = 0; i < 4; i++) {
        const b = -1.25 + i * 0.83;
        g.arc(Math.cos(b) * 7, Math.sin(b) * 7.4, 4.4, b - 1.35, b + 1.35);
      }
      g.arc(-1, 0, 7, 1.7, 4.6);
      g.closePath();
    }, 3.8);
    p.detail((g) => {
      for (let i = 0; i < 4; i++) {
        const b = -1.25 + i * 0.83;
        dot(g, side > 0 ? LIGHT : SKIN, Math.cos(b) * 8, Math.sin(b) * 8.4, 2);
      }
    });
  });
}

/** Tongue from (x0, y0) to a sticky pad at (x1, y1). */
function tongue(g: G, x0: number, y0: number, x1: number, y1: number, wave: number): void {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + wave;
  for (const [color, w, pad] of [[C.cream, 25, 21], [C.ink, 17, 16.6], [TONGUE, 10, 12.8]] as const) {
    curve(g, color, w, x0, y0, mx, my, x1 - 6, y1);
    dot(g, color, x1, y1, pad, pad * 0.92);
  }
  curve(g, TONGUE_HI, 3, x0, y0 - 2.4, mx, my - 2.6, x1 - 12, y1 - 3);
  dot(g, TONGUE_HI, x1 + 1, y1 - 5, 6, 3.4, 0.3);
}

// ---------------------------------------------------------------- the toad

function draw(p: Pen, r: Rig): void {
  readPhase(r);
  const s = phase.s;
  const struck = r.wind >= 1;
  let turn = 0; // undoes part of what the shared pose does to the whole body
  let sx = 1;
  let sy = 1;
  let py = -36;
  if (r.move === 6 && struck) {
    sx = (1 - 0.1 * s) / (1 + 0.2 * s);
    sy = (1 + 0.16 * s) / (1 - 0.26 * s);
  } else if (r.move === 19) turn = -0.4 * s;
  else if (r.move === 7 && r.hit >= 0.5) {
    // Flat as a pancake, then wobbling back.
    const u = (r.hit - 0.5) * 2;
    const flat = Math.cos(u * 7) * (1 - u * 0.7);
    sx = 1 + 0.24 * flat;
    sy = 1 - 0.34 * flat;
    py = 0;
  }
  if (turn || sx !== 1 || sy !== 1) p.at(0, py, turn, () => p.at(0, -py, 0, () => toad(p, gripping(r, turn, sx, sy, py))), sx, sy);
  else toad(p, r);
}

function toad(p: Pen, r: Rig): void {
  const { t, move, head, body } = r;
  const s = phase.s;
  const kind = mouthOf(r);

  // The blob sits between body and head, like the ball of a head that never got a neck.
  const dx = head[0] - body[0];
  const dy = head[1] - body[1];
  const tall = clamp(-dy / 34, 0.85, 1.15);
  let bx = 1.35 - tall * 0.35;
  let by = 0.55 + tall * 0.45;
  if (move === 3) {
    const pop = r.hit > 0 ? 0.42 - Math.cos(r.hit * 16) * 0.1 * (1 - r.hit) : 0.38 * s;
    bx += pop;
    by += pop * 0.86;
  } else if (move === 5 && r.hit >= GULPED && r.hit < SPIT) {
    // Somebody is in there, and would like to get out.
    bx += 0.2 + Math.sin(t * 34) * 0.06;
    by += 0.12 - Math.sin(t * 34 + 0.8) * 0.06;
  } else if (move === 6 && r.charge > 0) bx += 0.06 * Math.sin(t * 60) * r.charge;
  const cx = body[0] + dx * 0.8;
  const cy = -35.5 + (dy + 34) * 0.7 - (by - 1) * 26;
  const rot = clamp(dx * 0.012 - 0.024, -0.12, 0.14) + r.headRot * 0.6;

  // ---- limbs
  const kickOut = move === 11 ? s : 0;
  const down = move === 14 ? s : 0;
  let st = r.air ? clamp(-r.vy / 13, 0, 1) : 0;
  if (move >= 0) st = move === 6 && r.wind >= 1 ? s : kickOut || down;
  let ffx = r.ff[0] * 1.1 + 24;
  let ffy = r.ff[1];
  let fbx = r.fb[0] * 1.1 - 22;
  let fby = r.fb[1];
  if (st > 0 && !kickOut) {
    ffx = mix(ffx, 24, st);
    fbx = mix(fbx, -20, st);
    ffy = mix(ffy, 22, st);
    fby = mix(fby, 24, st);
  }
  if (kickOut) {
    const w = Math.sin(r.hit * 14) * 9;
    ffx = mix(ffx, 62, st); ffy = mix(ffy, -26 + w, st);
    fbx = mix(fbx, -60, st); fby = mix(fby, -24 - w, st);
  }
  const hipX = 25 * bx;
  const hipY = cy + 17;
  const legs = () => {
    leg(p, -1, cx - hipX, hipY, fbx, fby, st);
    leg(p, 1, cx + hipX, hipY, ffx, ffy, st);
  };

  const calm = 1 - phase.w - phase.s;
  // At rest the hands hang over his belly; otherwise they are only pushed clear of it.
  let fx = r.pf[0] + (r.armed ? 0 : 13 + (r.pf[1] < -50 ? 12 : 0));
  let fy = r.pf[1] + (r.armed ? 0 : 6 * calm);
  let hx = r.pb[0] - 14 - (r.pb[1] < -50 ? 12 : 0);
  let hy = r.pb[1] + 6 * calm;
  if (!r.armed && move >= 0) {
    fx = Math.max(fx, 45);
    fy = Math.max(fy, -72);
    hx = Math.min(hx, -42);
    hy = Math.max(hy, -72);
  }
  const drumming = move === 10 ? phase.w + phase.s : 0;
  if (drumming) {
    const beat = r.hit > 0 || r.wind >= 1 ? Math.sin(t * 26) * 11 : 0;
    if (!r.armed) { fx = mix(fx, 56, drumming); fy = mix(fy, -44 + beat, drumming); }
    hx = mix(hx, 0, drumming); hy = mix(hy, -30 - beat, drumming);
  }

  if (!drumming) drum(p, cx - 46 * bx, cy - 1 + clamp(r.vy * -0.4, -5, 5), -0.42 + Math.sin(t * 3.1) * 0.04 - r.run * 0.2, 0.96);
  if (st > 0.4) legs();
  if (!drumming) arm(p, -1, cx - 35 * bx, cy + 9, hx, hy);

  p.at(cx, cy, rot, () => {
    for (const [x, y, d] of EYES) p.shape(x < 0 ? DARK : SKIN, (g) => g.arc(x, y, d, 0, TAU));
    p.shape(SKIN, blob);
    p.detail((g) => {
      g.save();
      g.beginPath();
      blob(g);
      g.clip();
      dot(g, DARK, -30, 34, 30, 22, 0.5);
      g.beginPath();
      g.moveTo(-34, -6);
      g.quadraticCurveTo(6, 14, 42, -8);
      g.bezierCurveTo(48, 16, 36, 36, 6, 36);
      g.bezierCurveTo(-24, 36, -38, 16, -34, -6);
      g.fillStyle = BELLY;
      g.fill();
      dot(g, BELLY_LOW, 6, 37, 34, 9);
      // The strap doubles as a royal sash.
      curve(g, C.ink, 13, -46, 9, 0, 40, 50, 14);
      curve(g, C.red, 7.6, -46, 9, 0, 40, 50, 14);
      curve(g, GOLD, 2, -46, 9, 0, 40, 50, 14);
      g.restore();
      g.strokeStyle = C.ink;
      g.lineWidth = 4.5;
      g.beginPath();
      blob(g);
      g.stroke();
    });
    // Throat, breathing.
    const breath = Math.max(0, Math.sin(t * 3.1)) ** 2;
    const croak = move === 9 || move === 3 ? 1.5 + Math.sin(t * 30) * 0.2 : kind === 'full' ? 0.7 : 0;
    const b = Math.max(breath * (kind === 'smile' ? 0.75 : 0.2), croak * (0.4 + 0.6 * (phase.w + phase.s)));
    if (kind !== 'gape' && kind !== 'open' && kind !== 'teeth') {
      p.shape(SAC, (g) => g.ellipse(6, 11 + b * 5, 21 + b * 9, 8 + b * 10, 0, 0, TAU), 3.6);
      p.detail((g) => {
        dot(g, '#FFEBDD', -1 - b * 3, 9 + b * 1.5, 6 + b * 3, 2.6 + b * 2.4, -0.15);
        // The sac grows out from under the lip, so its upper half goes back under the skin.
        g.beginPath();
        g.moveTo(-34, -7);
        g.quadraticCurveTo(6, 12, 42, -9);
        g.lineTo(30, -16);
        g.lineTo(-20, -16);
        g.closePath();
        g.fillStyle = SKIN;
        g.fill();
      });
    }
    p.detail((g) => {
      g.lineCap = g.lineJoin = 'round';
      curve(g, LIGHT, 5, -37, -14, -34, -21, -28, -23.4);
      for (const [x, y, d] of WARTS) {
        dot(g, C.ink, x, y, d + 1.8);
        dot(g, GOLD, x, y, d);
        dot(g, '#FFEFA8', x - d * 0.3, y - d * 0.35, d * 0.36);
      }
      g.globalAlpha = 0.75;
      dot(g, C.pink, -26, -1.6, 6, 4);
      dot(g, C.pink, 34, -3, 5, 3.8);
      g.globalAlpha = 1;
      dot(g, C.ink, 6.5, -12.5, 2, 2.6, 0.3);
      dot(g, C.ink, 14.5, -12.8, 2, 2.6, -0.3);
      mouth(g, r, kind);
      eyes(g, r);
      if (r.charge > 0 || r.mood === 'sad') {
        const f = (t * (r.charge > 0 ? 3 : 0.8)) % 1;
        dot(g, WATER, -46 - f * 5, -24 + f * (r.charge > 0 ? -6 : 14), 3, 4.4, 0.5);
        if (r.charge > 0) dot(g, WATER, 52 + f * 5, -26 - f * 6, 3, 4.4, -0.5);
      }
      if (move === 4 && kind === 'full') {
        // It is dripping already.
        dot(g, C.ink, 12, 9, 5.4, 7.4);
        dot(g, MUD, 12, 8.6, 3.4, 5.2);
      }
      if (move === 0 && r.wind >= 1 && r.hit === 0 && s > 0.08) tongue(g, 28, 0, 34 + s * 62, 6 - s * 4, 5 * s);
    });
  }, bx, by);

  if (st <= 0.4) legs();
  if (drumming) {
    drum(p, 29, -9, 0.05, mix(1, 1.22, drumming));
    for (const [x, y, side] of [[hx, hy, -1], [fx, fy, 1]] as const) {
      if (side > 0 && r.armed) continue;
      p.at(x, y, side > 0 ? 2.3 : 0.85, () => {
        p.tube(C.mung, 6, [[-6, 0], [19, 0]], 3.4);
        p.shape(C.cream, (g) => g.arc(20, 0, 5.4, 0, TAU), 3.4);
      });
    }
    arm(p, -1, cx - 33 * bx, cy + 9, hx, hy);
  }
  arm(p, 1, cx + 37 * bx, cy + 9, fx, fy);
  // Shaken all the way to the sky.
  if (move === 9 && r.wind >= 1) {
    p.detail((g) => {
      for (let i = 0; i < 2; i++) {
        const u = (t * 2.2 + i * 0.5) % 1;
        for (const [color, w] of [[C.ink, 7 - u * 2], [i ? C.sky : GOLD, 3.4 - u]] as const) {
          for (const side of [-1, 1]) {
            g.strokeStyle = color;
            g.lineWidth = w;
            g.beginPath();
            const a = side > 0 ? -0.62 : Math.PI + 0.62;
            g.arc(cx, cy - 6, 60 + u * 22, a - 0.36, a + 0.36);
            g.stroke();
          }
        }
      }
    });
  }
}

// ---------------------------------------------------------------- strike effects

function drop(g: G, fill: string, x: number, y: number, a: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(-s * 1.7, 0);
  g.quadraticCurveTo(-s * 0.2, -s * 1.1, s * 0.4, -s);
  g.arc(s * 0.4, 0, s, -Math.PI / 2, Math.PI / 2);
  g.quadraticCurveTo(-s * 0.2, s * 1.1, -s * 1.7, 0);
  inked(g, fill, 2.8);
  g.restore();
}

function splash(g: G, fill: string, x: number, y: number, d: number, a0: number, a1: number, n: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const a = mix(a0, a1, n > 1 ? i / (n - 1) : 0.5);
    const o = d * (i % 2 ? 0.76 : 1);
    drop(g, fill, x + Math.cos(a) * o, y + Math.sin(a) * o, a, s * (i % 2 ? 0.75 : 1));
  }
}

/** Broken ring, like a sound the ear can see. */
function croakRing(g: G, fill: string, x: number, y: number, R: number, w: number, gaps: number): void {
  for (const [color, width] of [[C.ink, w + 6], [fill, w]] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i < gaps; i++) {
      const a = (i / gaps) * TAU + 0.2;
      g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
      g.arc(x, y, R, a, a + (TAU / gaps) * 0.62);
    }
    g.stroke();
  }
}

/** One row of teeth; `side` 1 hangs down, -1 stands up. */
function teethRow(g: G, x: number, y: number, w: number, side: number): void {
  const n = 5;
  g.beginPath();
  g.moveTo(x - w - 7, y);
  g.quadraticCurveTo(x, y - side * 34, x + w + 7, y);
  g.quadraticCurveTo(x, y + side * 9, x - w - 7, y);
  g.closePath();
  inked(g, C.pink, 3.8);
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) / ((n - 1) / 2);
    const tw = (w * 2) / n;
    g.beginPath();
    g.roundRect(x + u * (w - tw / 2) - tw / 2, y + (side > 0 ? -5 + (1 - u * u) * 3 : -13 - (1 - u * u) * 3), tw, 18, 4.5);
    inked(g, '#fff', 3);
  }
}

function lilyPad(g: G, x: number, y: number, w: number): void {
  g.beginPath();
  g.ellipse(x, y + 4, w, w * 0.3, 0, 0.42, TAU + 0.02);
  g.lineTo(x + w * 0.1, y + 4);
  g.closePath();
  inked(g, C.leaf, 3.8);
  g.beginPath();
  g.ellipse(x, y, w, w * 0.28, 0, 0.42, TAU + 0.02);
  g.lineTo(x + w * 0.1, y);
  g.closePath();
  inked(g, C.pandan, 3.4);
  g.strokeStyle = C.leaf;
  g.lineWidth = 2.4;
  g.beginPath();
  for (const a of [1.6, 2.6, 3.7, 4.7, 5.7]) {
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * w * 0.74, y + Math.sin(a) * w * 0.2);
  }
  g.stroke();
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
    case 0: { // Phóng lưỡi
      g.globalAlpha = alpha;
      const reach = k < 0.35 ? mix(0.62, 1, k / 0.35) : k > 0.8 ? mix(1, 0.72, (k - 0.8) / 0.2) : 1;
      const tx = mix(34, x + 8, reach);
      tongue(g, 32, -38, tx, y + Math.sin(k * 9) * 2, Math.sin(k * 12) * 9);
      g.globalAlpha = alpha * fade;
      for (const a of [-1.15, 0, 1.15]) streak(g, C.mung, tx + 8 + Math.cos(a) * 17, y + Math.sin(a) * 20, a, 15, 4.2);
      splash(g, WATER, 74, -42, 16 + e * 10, -2.3, -0.8, 3, 4.4);
      break;
    }
    case 19: { // Táp: a bite mark snapping shut
      const gap = 24 * (1 - Math.min(1, k * 1.7));
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const u = (i - 2.5) / 2.5;
          const bx = x + 6 + u * 34;
          const by = y + s * (gap + 5 + (1 - u * u) * 19);
          g.save();
          g.translate(bx, by);
          g.rotate(-s * u * 0.75);
          g.scale(1, s);
          g.beginPath();
          g.moveTo(-7.4, 6);
          g.quadraticCurveTo(-7, -9, 0, -11);
          g.quadraticCurveTo(7, -9, 7.4, 6);
          g.closePath();
          inked(g, i % 2 ? GOLD : C.cream, 3.4);
          g.restore();
        }
      }
      for (const a of [-0.8, 0, 0.8]) streak(g, TONGUE, x + 6 + Math.cos(a) * 46, y + Math.sin(a) * 40, a, 16 + e * 8, 4.6);
      splash(g, WATER, x + 4, y - 24, 14 + e * 14, -2.3, -0.9, 3, 4.4);
      break;
    }
    case 1: { // Nhảy cóc: a rolling somersault
      const a = k * 11;
      swoosh(g, GOLD, x - 8, y - 8, R * 1.2, R * 1.12, a, a + 2.2, 11);
      swoosh(g, LIGHT, x - 8, y - 8, R * 1.2, R * 1.12, a + Math.PI, a + Math.PI + 2.2, 11);
      for (let i = 0; i < 3; i++) {
        const u = (k * 2.4 + i / 3) % 1;
        puff(g, i % 2 ? C.pandan : C.cream, '#fff', -34 - u * 30, 2 - u * 6 + i * 3, 12 * (1 - u * 0.7), i);
      }
      break;
    }
    case 2: { // Nghiến răng: the sound that brings rain
      const q = Math.sin(k * 44) * 5;
      const bite = Math.abs(Math.cos(k * 15)) * 9 * (1 - k * 0.6);
      teethRow(g, x + q, y - 22 - bite, 28, 1);
      teethRow(g, x - q, y - 10 + bite, 28, -1);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const zx = x + s * (45 + i * 13 + e * 6);
          const zy = y - 22 + i * 5;
          g.beginPath();
          g.moveTo(zx, zy - 15);
          for (let j = 1; j <= 4; j++) g.lineTo(zx + (j % 2 ? s * 7 : 0), zy - 15 + j * 8);
          g.strokeStyle = C.ink;
          g.lineWidth = 8.6;
          g.stroke();
          g.strokeStyle = i ? WATER : C.mung;
          g.lineWidth = 3.8;
          g.stroke();
        }
      }
      splash(g, WATER, x, y - 18, R * (0.86 + e * 0.3), -2.3, -0.84, 4, 5.4);
      break;
    }
    case 3: // Phồng bụng: boing
      croakRing(g, C.mung, x, y - 2, R * (0.94 + 0.2 * e), 6, 6);
      croakRing(g, LIGHT, x, y - 2, R * (1.12 + 0.34 * e), 4.4 * fade + 1, 8);
      for (let i = 0; i < 4; i++) {
        const a = -2.5 + i * 0.62;
        g.beginPath();
        const d = R * (1.05 + 0.34 * e);
        starPath(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 9, 3.6, k * 2 + i, 4);
        inked(g, C.cream, 2.8);
      }
      break;
    case 5:
      if (h.g !== 1) {
        // Nuốt: everything within reach goes in.
        for (let i = 0; i < 6; i++) {
          const a = -1.15 + i * 0.46;
          const d = 78 - ((k * 9 + i * 0.35) % 1) * 24;
          streak(g, i % 2 ? C.cream : C.mung, 30 + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI, 24, 5);
        }
        swoosh(g, TONGUE, 40, y, 42, 40, 1.5, -1.3, 12);
      } else {
        // ... rồi nhả: out again, in a shower of spit.
        const u = clamp((k - 0.83) / 0.17, 0, 1);
        g.globalAlpha = alpha;
        swoosh(g, WATER, 26, y, 58 + u * 12, 52 + u * 8, -1.05, 1.05, 15);
        g.beginPath();
        starPath(g, 52, y, 27 + u * 9, 16, u, 9);
        inked(g, C.cream, 3.6);
        dot(g, WATER, 52, y, 9 + u * 3);
        splash(g, WATER, 40, y, 44 + u * 32, -1.25, 1.1, 7, 6.6);
      }
      break;
    case 6: { // Đại bật: launched off a spring
      const top = y - R - 4;
      swoosh(g, C.mung, x, top + 34, 52, 40, -2.75, -0.35, 15);
      for (const s of [-1, 1]) {
        streak(g, C.cream, x + s * 50, -34, Math.PI / 2, 52 + e * 10, 5);
        streak(g, LIGHT, x + s * 34, 12, Math.PI / 2, 46, 5);
      }
      const len = mix(26, 58, e);
      g.beginPath();
      g.moveTo(-15, 30);
      for (let i = 1; i <= 7; i++) g.lineTo(i % 2 ? 15 : -15, 30 + (i / 7) * len);
      g.strokeStyle = C.ink;
      g.lineWidth = 10;
      g.stroke();
      g.strokeStyle = GOLD;
      g.lineWidth = 4.6;
      g.stroke();
      splash(g, WATER, x, top + 28, 44 + e * 18, -2.5, -0.64, 4, 5);
      break;
    }
    case 7: // Ngồi bẹp
      if (h.g === 0) {
        for (let i = -1; i <= 1; i++) streak(g, i ? LIGHT : C.mung, i * 30, -84 - (i ? 0 : 14), -Math.PI / 2, 46 - Math.abs(i) * 10, 6);
      } else {
        const u = clamp((k - 0.5) * 2, 0, 1);
        const o = 1 - (1 - u) * (1 - u);
        const w = R * (0.72 + o * 0.34);
        swoosh(g, MUD, 0, -2, w, w * 0.2, 0.35, 2.9, 13);
        for (const s of [-1, 1]) {
          swoosh(g, MUD, s * (w - 22), 2, 26, 38 * (1 - u * 0.25), s > 0 ? -2.6 : -0.54, s > 0 ? -0.3 : -2.84, 15);
          puff(g, MUD_HI, C.cream, s * (w * 0.62), -5, 15 * (1 - u * 0.4), u * 2);
          splash(g, MUD, s * w * 0.6, -8, 34 + o * 30, s > 0 ? -1.35 : -1.8, s > 0 ? -0.3 : -2.84, 4, 6.4);
        }
      }
      break;
    case 11: { // Vẫy chân: breaststroke in mid-air
      const w = Math.sin(k * 14) * 0.25;
      for (const s of [-1, 1]) {
        const a = s > 0 ? -0.95 + w : Math.PI + 0.95 + w;
        swoosh(g, WATER, x - 8, y + 4, R * 1.22, R, a, a + s * 1.9, 15);
        swoosh(g, C.cream, x - 8, y + 4, R * 0.98, R * 0.8, a + s * 0.3, a + s * 1.7, 8, 3.2);
        splash(g, WATER, x - 8 + s * R, y + 2, 14 + e * 18, s > 0 ? -1.1 : -2.04, s > 0 ? 0.6 : -3.74, 3, 5);
      }
      break;
    }
    case 14: { // Đạp bèo: hopping off a lily pad that was not there before
      const w = R * (1.05 + 0.1 * Math.sin(k * 20));
      swoosh(g, WATER, x, y + 20, w * (1.1 + e * 0.35), 15 + e * 4, 0.2, 2.94, 8);
      lilyPad(g, x, y + 16, w);
      splash(g, WATER, x, y + 12, w * (1 + e * 0.3), -2.9, -0.24, 6, 5.2);
      break;
    }
    default:
      croakRing(g, C.mung, x, y, R * (0.8 + 0.3 * e), 5, 7);
  }
  g.globalAlpha = alpha;
}

export const coc: CharArt = { main: SKIN, accent: GOLD, draw, strike };
