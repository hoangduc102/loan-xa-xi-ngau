// The building blocks of an attack. Characters combine them; sim.ts gives them meaning.

import type { CharId, ShotKind } from './types.ts';

export type Pose =
  | 'jab' | 'dash' | 'upper' | 'sweep' | 'throw' | 'headbutt' | 'spin' | 'slam' | 'hammer'
  | 'roll' | 'boo' | 'pulse' | 'kick' | 'rocket'
  | 'cross' | 'overhead' | 'clap' | 'stomp' | 'twirl' | 'back' | 'flip' | 'hug' | 'aim' | 'crouch' | 'glide' | 'drink';

export interface Hit {
  a: number; // first active tick
  b: number; // last active tick
  x: number; // circle, relative to the feet, x forward
  y: number;
  r: number;
  dmg: number;
  kb: number; // knockback at 0%
  ks: number; // extra knockback per 100%
  dx: number; // launch direction, x forward
  dy: number;
  g?: number; // hits of the same group connect once per target
  out?: boolean; // launch away from the attacker, whatever side the target is on
  pull?: boolean; // launch towards the attacker instead
  hold?: number; // grabs: the target hangs in front of us for this many ticks, until a later hit
  slow?: number; // status effects, in ticks
  burn?: number;
  root?: number;
  ice?: number;
}

export interface Move {
  name: string;
  pose: Pose;
  total: number;
  hits: Hit[];
  push?: { f: number; vx?: number; vy?: number }[];
  shot?: { f: number; kind: ShotKind; spread?: number[] };
  cast?: { f: number; kind: ShotKind; n?: number; gap?: number }; // a volley: n shots, gap ticks apart
  trail?: { kind: ShotKind; from: number; to: number; every: number }; // left behind at the feet
  rise?: boolean; // once per airtime
  dive?: { f: number; hold: number }; // falls fast from f, waits at hold until landing
  blink?: { f: number; dist: number; behind?: boolean }; // teleport; `behind`: to the back of the nearest foe
  safe?: [number, number]; // ticks that cannot be hit
  armor?: [number, number]; // ticks that take damage without flinching
  reflect?: [number, number]; // ticks that send projectiles back
  counter?: [from: number, to: number, extra: number]; // being hit in this window answers with extra[n]
  next?: number; // pressing the same button again goes on with extra[n]
  charge?: { f: number; max: number }; // waits at f while the button is held; full = 1.7x strength
  pogo?: number; // hitting somebody throws us up at this speed and gives a jump back
  float?: number; // gravity factor while the move lasts
  gain?: { f: number; heal?: number; energy?: number; chili?: number; guard?: number; mirror?: number };
  heavy?: boolean; // uses the special button
}

export interface Character {
  id: CharId;
  name: string;
  kind: string;
  blurb: string;
  size: number;
  run: number;
  jump: number;
  gravity: number;
  airJumps: number;
  weight: number;
  /** Attack neutral, side, up, down; then the same for the special button. */
  moves: Move[];
  /** Different versions in the air, same positions as `moves`. */
  air?: Partial<Record<number, Move>>;
  /** Follow-ups and counters, reached through `next` and `counter`. */
  extra?: Move[];
  skill: Move;
  ult: Move;
}

/** One hit circle: active ticks, place, size, damage, knockback (base, growth), direction. */
export const hit = (
  a: number, b: number, x: number, y: number, r: number, dmg: number, kb: number, ks: number, dx: number, dy: number,
  more: Partial<Hit> = {},
): Hit => ({ a, b, x, y, r, dmg, kb, ks, dx, dy, ...more });

export const light = (name: string, pose: Pose, total: number, hits: Hit[], more: Partial<Move> = {}): Move =>
  ({ name, pose, total, hits, ...more });

export const heavy = (name: string, pose: Pose, total: number, hits: Hit[], more: Partial<Move> = {}): Move =>
  ({ name, pose, total, hits, heavy: true, ...more });

/** The same hit several times, `gap` ticks apart, each connecting on its own. */
export const flurry = (n: number, gap: number, h: Hit, last: Partial<Hit> = {}): Hit[] =>
  Array.from({ length: n }, (_, i) => ({
    ...h, a: h.a + i * gap, b: Math.min(h.b, h.a + gap - 1) + i * gap, g: (h.g ?? 0) + i, ...(i === n - 1 ? last : {}),
  }));

/** Nothing knocks a fighter out of an ultimate once it has started. */
export const ultimate = (name: string, pose: Pose, total: number, more: Partial<Move>): Move =>
  ({ name, pose, total, hits: [], heavy: true, armor: [0, total], ...more });
