// Turns a simulated fighter into a body placement (Rig) for the character art.
// All characters share these poses; what they look like is entirely up to their own file.

import type { Pose } from '../game/moves.ts';
import { ATTACK, DEAD, DODGING, FREE, OUT, STUN, type Fighter } from '../game/types.ts';
import { moveOf } from '../game/sim.ts';
import type { Mood, Rig, XY } from './contracts.ts';

/** Whole-body transform the fighter renderer applies before drawing. */
export interface Placed {
  rig: Rig;
  rot: number; // radians, forward is positive, about the body centre
  sx: number;
  sy: number;
  lift: number; // extra height, negative is up
}

// rot, sx, sy, lift, headX, headY, headRot, pfx, pfy, pbx, pby, ffx, ffy, fbx, fby
type Key = readonly number[];
const REST: Key = [0, 1, 1, 0, 2, -58, 0, 20, -25, -18, -25, 10, -3, -10, -3];
const N = REST.length;

/** Wind-up and strike key frames per attack pose. */
const KEYS: Record<Pose, readonly [Key, Key]> = {
  jab: [
    [-0.16, 0.96, 1.03, 0, -3, -59, -0.1, -10, -34, -20, -26, 13, -3, -13, -3],
    [0.2, 1.06, 0.97, 0, 9, -57, 0.08, 47, -38, -22, -30, 18, -3, -17, -3],
  ],
  dash: [
    [-0.24, 1.08, 0.9, 0, -4, -54, -0.1, -14, -30, -26, -22, 12, -3, -16, -3],
    [0.52, 1.14, 0.9, 4, 10, -57, -0.2, 44, -34, 34, -20, -14, -4, -28, -8],
  ],
  upper: [
    [0.06, 1.12, 0.82, 0, 2, -52, 0.15, 16, -10, -16, -14, 13, -3, -13, -3],
    [-0.1, 0.92, 1.14, -5, 3, -61, -0.22, 13, -98, -16, -20, 9, -3, -11, -3],
  ],
  sweep: [
    [0, 1.12, 0.84, 0, 2, -52, 0, -22, -22, 20, -22, 6, -3, -8, -3],
    [0, 1.18, 0.82, 0, 2, -52, 0.05, 40, -12, -40, -12, 24, -3, -24, -3],
  ],
  kick: [
    [-0.2, 0.95, 1.03, 0, -3, -58, 0.05, 16, -32, -18, -32, -6, -8, -10, -3],
    [-0.42, 1.04, 1, -4, -4, -57, 0.2, 4, -34, -26, -36, 46, -22, -8, -3],
  ],
  throw: [
    [-0.28, 0.98, 1.03, 0, -4, -58, -0.1, -24, -62, 18, -30, 14, -3, -12, -3],
    [0.24, 1.05, 0.96, 0, 8, -57, 0.1, 42, -40, -22, -24, 17, -3, -18, -3],
  ],
  headbutt: [
    [-0.4, 0.96, 1, 0, -6, -57, -0.2, -8, -28, -24, -26, 14, -3, -10, -3],
    [0.72, 1.12, 0.94, -4, 9, -58, -0.25, -14, -20, -24, -26, -8, -5, -20, -8],
  ],
  spin: [
    [0, 1.12, 0.84, 0, 2, -53, 0, 14, -14, -14, -14, 11, -3, -11, -3],
    [0, 0.96, 1.1, -4, 0, -60, 0, 34, -40, -34, -40, 5, -3, -5, -3],
  ],
  slam: [
    [-0.25, 0.94, 0.98, -4, 2, -56, 0.1, 18, -44, -18, -44, 14, -16, -4, -14],
    [0, 1.14, 0.88, 0, 1, -55, 0, 27, -58, -27, -58, 17, -12, -15, -12],
  ],
  hammer: [
    [-0.34, 0.97, 1.04, 0, -4, -58, -0.12, -16, -70, -20, -58, 15, -3, -14, -3],
    [0.34, 1.08, 0.94, 0, 9, -56, 0.12, 34, -34, 24, -26, 19, -3, -18, -3],
  ],
  roll: [
    [0, 1.12, 0.84, 0, 2, -52, 0, 14, -18, -14, -18, 9, -4, -9, -4],
    [0, 0.96, 0.96, 2, 2, -52, 0.1, 18, -22, -16, -22, 11, -11, -9, -11],
  ],
  boo: [
    [-0.1, 0.9, 0.86, 0, -2, -52, 0.1, 10, -40, -10, -40, 7, -3, -7, -3],
    [0.08, 1.2, 1.12, -4, 6, -59, -0.05, 34, -62, -30, -62, 14, -3, -14, -3],
  ],
  pulse: [
    [0, 0.94, 0.9, 0, 2, -53, 0.12, 12, -34, -12, -34, 9, -3, -9, -3],
    [0, 1.08, 1.08, -5, 2, -60, -0.1, 34, -66, -34, -66, 12, -3, -12, -3],
  ],
  rocket: [
    [0, 1.12, 0.84, 0, 2, -53, 0.05, 20, -18, -20, -18, 10, -3, -10, -3],
    [0.04, 0.94, 1.1, 0, 2, -60, -0.12, 20, -12, -20, -12, 8, 0, -8, 0],
  ],
  cross: [ // the back hand comes through
    [-0.1, 0.97, 1.02, 0, -1, -58, -0.05, 24, -36, -26, -34, 13, -3, -13, -3],
    [0.26, 1.07, 0.96, 0, 10, -57, 0.1, -12, -28, 50, -42, 20, -3, -18, -3],
  ],
  overhead: [
    [-0.3, 0.95, 1.06, 0, -3, -60, -0.15, -12, -92, -20, -60, 13, -3, -13, -3],
    [0.32, 1.1, 0.92, 0, 9, -55, 0.15, 50, -34, 20, -30, 20, -3, -18, -3],
  ],
  clap: [
    [-0.12, 1.02, 1, 0, 0, -58, 0, 8, -72, -34, -60, 12, -3, -12, -3],
    [0.12, 1.06, 0.97, -2, 6, -58, 0.05, 43, -56, 38, -44, 15, -3, -15, -3],
  ],
  stomp: [
    [-0.12, 0.96, 1.06, -4, -2, -60, -0.1, 24, -46, -24, -46, 16, -26, -8, -3],
    [0.06, 1.1, 0.9, 0, 3, -54, 0.1, 28, -20, -28, -20, 14, 1, -12, -3],
  ],
  twirl: [
    [0, 1.06, 0.92, 0, 2, -55, 0, -18, -36, 18, -30, 9, -3, -9, -3],
    [0, 1.02, 1.02, -2, 1, -59, 0, 46, -46, -38, -42, 8, -3, -8, -6],
  ],
  back: [
    [-0.2, 0.98, 1.02, 0, -4, -58, -0.15, -26, -50, -14, -26, 12, -3, -14, -3],
    [0.1, 1.08, 0.97, 0, 6, -58, 0.12, 44, -58, -26, -34, 22, -3, -16, -3],
  ],
  flip: [
    [-0.15, 1.06, 0.9, 0, 0, -54, 0, 14, -20, -14, -20, 9, -4, -9, -4],
    [0, 1, 1, 0, 2, -54, 0, 22, -28, -20, -28, 16, -10, -12, -8],
  ],
  hug: [
    [-0.14, 1, 1.02, 0, -2, -58, -0.05, 30, -60, -6, -64, 13, -3, -13, -3],
    [0.22, 1.08, 0.96, 0, 7, -56, 0.08, 43, -42, 36, -30, 19, -3, -17, -3],
  ],
  aim: [
    [-0.06, 0.99, 1.01, 0, 0, -58, 0, 10, -46, -16, -30, 12, -3, -12, -3],
    [-0.1, 1.04, 0.99, -1, 2, -58, -0.05, 46, -48, -20, -26, 20, -3, -20, -3],
  ],
  crouch: [
    [0, 1.1, 0.84, 0, 2, -52, 0.05, 16, -16, -16, -16, 12, -3, -12, -3],
    [0, 1.2, 0.74, 0, 2, -50, 0.08, 22, -14, -22, -14, 17, -3, -17, -3],
  ],
  glide: [ // flat through the air, arms first
    [-0.2, 1.04, 0.95, 0, -2, -56, 0, -8, -30, -22, -28, 8, -3, -14, -3],
    [1.05, 0.96, 1.08, 0, 6, -58, -0.55, 25, -80, 8, -82, -4, -4, -11, -5],
  ],
  drink: [
    [-0.05, 1, 1, 0, 1, -58, 0, 16, -50, -16, -28, 10, -3, -10, -3],
    [-0.16, 1.02, 1.02, -1, -2, -58, -0.35, 12, -64, -20, -26, 11, -3, -11, -3],
  ],
};

const cur = new Array<number>(N).fill(0);
const ease = (k: number) => 1 - (1 - k) * (1 - k);

function blend(a: Key, b: Key, k: number): void {
  for (let i = 0; i < N; i++) cur[i] = a[i]! + (b[i]! - a[i]!) * k;
}

/**
 * `t` is in seconds, `sub` the fraction of a tick since the state was simulated,
 * `won` true once this fighter's side has won.
 */
export function placeFighter(f: Fighter, t: number, sub: number, won: boolean): Placed {
  if (f.iceT > 0) t = 0.5; // frozen in the middle of whatever it was
  const speed = Math.min(1, Math.abs(f.vx) / 7);
  const phase = f.x * 0.055;
  let mood: Mood = (t * 0.31 + (f.team + 1) * 0.37) % 1 < 0.045 ? 'blink' : 'idle';
  let pose: Pose | null = null;
  let wind = 0;
  let hit = 0;
  let spin = 0;
  let turn = 1; // horizontal flip used by spinning attacks
  let charge = 0;

  if (f.act === ATTACK) {
    const m = moveOf(f);
    const a = m.hits[0]?.a ?? m.shot?.f ?? m.cast?.f ?? m.gain?.f ?? 8;
    const b = m.hits[m.hits.length - 1]?.b ?? a + 5;
    const at = f.af + (f.stop > 0 ? 0 : sub);
    pose = m.pose;
    mood = 'atk';
    const [w, s] = KEYS[m.pose];
    if (at < a) {
      wind = at / a;
      if (wind < 0.65) blend(REST, w, ease(wind / 0.65));
      else blend(w, s, (wind - 0.65) / 0.35);
    } else if (at <= b + 1) {
      wind = 1;
      hit = Math.max(0.01, Math.min(1, (at - a) / (b - a + 1)));
      blend(s, s, 0);
    } else {
      wind = 1;
      blend(s, REST, ease(Math.min(1, (at - b) / Math.max(1, m.total - b))));
    }
    if (m.pose === 'spin' && at >= a) turn = Math.cos(((at - a) / Math.max(1, m.total - a)) * Math.PI * 6);
    if (m.pose === 'twirl' && at >= a) turn = Math.cos(((at - a) / Math.max(1, m.total - a)) * Math.PI * 4);
    if (m.pose === 'roll' && at >= a && at <= b) spin = ((at - a) / 13) * Math.PI * 2;
    if (m.pose === 'flip') spin = ease(Math.min(1, Math.max(0, at - a * 0.5) / Math.max(1, b - a * 0.5))) * Math.PI * 2;
    if (m.charge && f.charge > 0 && f.af <= m.charge.f) {
      charge = f.charge / m.charge.max;
      cur[7]! += Math.sin(t * 70) * 2 * charge; // trembling with it
      cur[1]! *= 1 + 0.08 * charge;
      cur[2]! *= 1 - 0.07 * charge;
    }
  } else if (f.act === STUN) {
    blend(REST, REST, 0);
    const wild = Math.min(1, f.stun / 26);
    mood = f.stun > 22 ? 'dizzy' : 'hurt';
    cur[7] = 30; cur[8] = -44; cur[9] = -30; cur[10] = -46; // arms thrown out
    cur[11] = 18; cur[12] = -8; cur[13] = -17; cur[14] = -9;
    cur[6] = -0.2;
    spin = f.on < 0 && f.stun > 20 ? -t * 13 : -0.35 * wild;
  } else if (f.act === DODGING) {
    const k = Math.min(1, f.af / 24);
    blend(REST, KEYS.roll[1], 1 - k);
    spin = f.on >= 0 || Math.abs(f.vx) > 1 ? k * Math.PI * 2 : 0;
  } else if (won && f.act === FREE && f.on >= 0) {
    const hop = Math.abs(Math.sin(t * 6));
    blend(REST, REST, 0);
    mood = 'win';
    cur[3] = -hop * 22;
    cur[1] = 1.1 - hop * 0.14; cur[2] = 0.9 + hop * 0.16;
    cur[7] = 26; cur[8] = -70 - hop * 12; cur[9] = -26; cur[10] = -70 - hop * 12;
    cur[6] = Math.sin(t * 6) * 0.16;
  } else if (f.on < 0) {
    blend(REST, REST, 0);
    const up = Math.max(-1, Math.min(1, -f.vy / 11));
    cur[0] = up * -0.06 + (f.vx * f.face > 2 ? 0.1 : 0);
    cur[1] = 1 - Math.abs(up) * 0.05; cur[2] = 1 + Math.abs(up) * 0.07;
    cur[7] = 24; cur[8] = -30 - (up < 0 ? 26 : 2); cur[9] = -24; cur[10] = -30 - (up < 0 ? 26 : 2);
    cur[11] = 10; cur[12] = up > 0 ? -10 : -3; cur[13] = -9; cur[14] = up > 0 ? -3 : -8;
    if (f.fast) mood = 'atk';
  } else {
    blend(REST, REST, 0);
    if (speed > 0.12) {
      const s = Math.sin(phase * 2.4);
      const c = Math.cos(phase * 2.4);
      cur[0] = 0.13 * speed;
      cur[3] = -Math.abs(c) * 6 * speed;
      cur[11] = 19 * s * speed; cur[12] = -3 - Math.max(0, c) * 12 * speed;
      cur[13] = -19 * s * speed; cur[14] = -3 - Math.max(0, -c) * 12 * speed;
      cur[7] = 16 - 16 * s * speed; cur[8] = -27 - 4 * speed;
      cur[9] = -14 + 16 * s * speed; cur[10] = -27 - 4 * speed;
      cur[6] = 0.05 * s * speed;
    } else {
      const b = Math.sin(t * 3.1 + f.team * 1.7);
      cur[1] = 1 + b * 0.016; cur[2] = 1 - b * 0.02;
      cur[5] = -58 + b * 1.1;
      cur[8] = -25 + b * 1.2; cur[10] = -25 + b * 1.2;
    }
    if (f.dmg > 110 && mood === 'idle') mood = 'sad';
  }

  if (f.act === DEAD || f.act === OUT) mood = 'dizzy';

  return {
    rot: cur[0]! + spin,
    sx: cur[1]! * turn,
    sy: cur[2]!,
    lift: cur[3]!,
    rig: {
      head: [cur[4]!, cur[5]!] as XY,
      headRot: cur[6]!,
      body: [0, -24],
      pf: [cur[7]!, cur[8]!],
      pb: [cur[9]!, cur[10]!],
      ff: [cur[11]!, cur[12]!],
      fb: [cur[13]!, cur[14]!],
      mood, t, run: speed, air: f.on < 0, vy: f.vy, pose, move: f.act === ATTACK ? f.move : -1, wind, hit, charge,
      armed: f.hammer > 0 || (f.act === ATTACK && f.move === 8),
    },
  };
}
