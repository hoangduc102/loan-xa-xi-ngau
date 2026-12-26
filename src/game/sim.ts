// The whole rulebook. `step` advances the match by one tick (1/60 s).
//
// It is a pure function of (state, inputs): no clock, no Math.random, no DOM. The same
// inputs always give the same match, which keeps it testable and lets an online mode
// replay or roll back ticks later without touching these rules.

import {
  BALLOON_TICKS, BAND_LENGTH, BAND_TICKS, BLAST, BOMB_RADIUS, BOMB_TICKS, BUFF_TICKS, BUN_SCALE, BURN_EVERY, CALL_TICKS, CHARS, CRACK_TICKS,
  DANCE_TICKS, DARK_TICKS, DEFAULT_RULES, DIE_SHOWN, DIE_TICKS, DRAG_TICKS, DUO_COST, DUO_FREEZE, DUO_NEAR, DURIAN_FUSE, DURIAN_RADIUS, ENERGY_FULL, EVENT_WARNING, HALF_W, HEIGHT,
  ICE_TICKS, ITEM_WEIGHTS, LAYOUTS, MAGNET_TICKS, MAP_TICKS, MIRROR_TICKS, MIX_TICKS, OIL_TICKS, PARTY_TICKS, PLATS, RAGE, SHOTS, SKILL_COOLDOWN, SPLIT_GAP,
  SPLIT_TICKS, SWAP_TICKS, TINY_SCALE, TINY_TICKS, ULT_FREEZE, WEAPONS, WEAPON_USES, WIND_TICKS, type ShotSpec,
} from './data.ts';
import { CAKE_MAPS, drift as drifted, mapDef, MAPS, YARD, type PlatDef } from './maps.ts';
import type { Hit, Move } from './moves.ts';
import {
  ATK, ATTACK, BALLOON, BAND, BOMB, BUN, CHARM, CHILI, CRACKER, DEAD, DODGE, DODGING, DOWN, DURIAN, EMOTE_SHIFT, ENERGY, FIGHT, FREE,
  GUN, HAMMER, ICECREAM, INPUT_MASK, JUMP, KNIFE, LEFT, LEMON, LIXI, MAGNET, MARBLES, MASK, MIRROR, MIX, MORPH, OIL, OUT, OVER, PAN,
  READY, RIGHT, ROD, ROOSTER, SKILL, SPC, SPEAKER, STUN, SURPRISES, SWITCH, TAPE, TEA, TICKET, ULT, UP, VINYL,
  type CharId, type Crate, type Ev, type Fighter, type Item, type Plat, type Rules, type Shot, type ShotKind, type Slot, type State,
} from './types.ts';
import { beat, FAN, JAR, SLING, SPIKES, SPRING, STOVE, type Yard } from './yard.ts';

const GRAVITY = 0.6;
const STUN_GRAVITY = 0.42;
const MAX_FALL = 13;
const FAST_FALL = 19;
const READY_TICKS = 130;
const RESPAWN_TICKS = 70;
const DODGE_TICKS = 24;
const BUFFER_TICKS = 8;
const ITEM_LIFE = 720;
const CRATE_LIFE = 1100;
const CRATE_R = 32;
const HAMMER_INDEX = 8;
export const SKILL_INDEX = 9;
export const ULT_INDEX = 10;
/** 11-18: the air versions of moves 0-7. From 19 on: follow-ups and counters. */
export const AIR_INDEX = 11;
export const EXTRA_INDEX = 19;
const BOSS_SCALE = 1.75;
const MAX_CRATES = 6;
const ACTIONS = ATK | SPC | DODGE | JUMP | SKILL | ULT;
const MAIN = PLATS[0]!;
/** Eight directions for volleys. Written out: Math.sin may differ between browsers. */
const RING = [[1, 0], [0.7071, -0.7071], [0, -1], [-0.7071, -0.7071], [-1, 0], [-0.7071, 0.7071], [0, 1], [0.7071, 0.7071]] as const;
/** Starting places from left to right; the first half of the fighters stands on the left. */
const SPAWN_X: Record<number, readonly number[]> = { 2: [-300, 300], 3: [-380, 0, 380], 4: [-440, -230, 230, 440] };

/** Where fighter i of `count` starts: the solid ground closest to their usual place. */
function spot(plats: readonly Plat[], i: number, count: number, squeeze = 1): { x: number; on: number } {
  const want = (SPAWN_X[count]?.[i] ?? 0) * squeeze;
  let best = { x: want, on: 0 };
  let near = Infinity;
  plats.forEach((p, on) => {
    if (p.h === 0) return;
    const x = clamp(want, p.x0 + 40, p.x1 - 40);
    if (Math.abs(x - want) < near) {
      near = Math.abs(x - want);
      best = { x, on };
    }
  });
  return best;
}

/** Drops somebody in from above, clear of whatever they were doing. */
function dropIn(s: State, i: number, inv: number): void {
  const f = s.fighters[i]!;
  f.x = spot(s.plats, i, s.fighters.length, 0.6).x;
  f.y = mapDef(s.map, s.yard).spawnY;
  f.vx = f.vy = f.stun = f.stop = f.rec = f.airDodge = f.fast = f.hop = f.drop = f.combo = 0;
  f.act = FREE;
  f.on = -1;
  f.jumps = CHARS[f.char].airJumps;
  f.inv = Math.max(f.inv, inv);
}

export function createState(slots: Slot[], seed: number, map = 0, rules: Rules = DEFAULT_RULES, yard: Yard | null = null): State {
  const plats = layGround(map, yard);
  return {
    tick: 0,
    rng: seed >>> 0,
    nextId: 1,
    phase: READY,
    phaseT: 0,
    winner: -1,
    crateT: 200,
    plats,
    map,
    yard,
    trapT: yard ? yard.traps.map(() => 0) : [],
    mapFrom: map,
    mapK: 1,
    split: 0,
    splitT: 0,
    swapT: 0,
    swapA: 0,
    swapB: 0,
    bandT: 0,
    bandA: 0,
    bandB: 0,
    oilT: 0,
    partyT: 0,
    dragT: 0,
    ultT: 0,
    ultBy: 0,
    duo: -1,
    pips: 0,
    eventT: 1200,
    die: 0,
    dieT: 0,
    windT: 0,
    windX: 1,
    darkT: 0,
    rules: { ...rules },
    fighters: slots.map((s, i) => newFighter(s, spot(plats, i, slots.length), plats, rules)),
    shots: [],
    crates: [],
    items: [],
  };
}

function newFighter(s: Slot, at: { x: number; on: number }, plats: readonly Plat[], rules: Rules): Fighter {
  return {
    char: s.char, team: s.team, x: at.x, y: plats[at.on]!.y, vx: 0, vy: 0, face: at.x < 0 ? 1 : -1, on: at.on,
    jumps: CHARS[s.char].airJumps, coyote: 0, hop: 0, fast: 0, drop: 0, downT: 0, rec: 0, airDodge: 0,
    act: FREE, af: 0, move: 0, mask: 0, stun: 0, combo: 0, stop: 0, inv: 0, dodgeCd: 0,
    prev: 0, buf: 0, bufT: 0, dmg: 0, lives: s.lives ?? rules.lives, weapon: 0, hammer: 0, chiliT: 0, bunT: 0,
    charge: 0, burnT: 0, rootT: 0, iceT: 0, guardT: 0, balloonT: 0, crackT: 0, charm: 0, boss: s.boss ? 1 : 0, emote: 0, emoteT: 0,
    energy: 0, callT: 0, skillCd: 0, mixT: 0, mixK: 1, bombT: 0, danceT: 0, tinyT: 0, slowT: 0, magnetT: 0, mirrorT: 0, last: -1, lastT: 0,
    kos: 0, dealt: 0, opened: 0,
  };
}

export function cloneState(s: State): State {
  return {
    ...s,
    fighters: s.fighters.map((f) => ({ ...f })),
    plats: s.plats.map((o) => ({ ...o })),
    shots: s.shots.map((o) => ({ ...o, next: [...o.next] })),
    crates: s.crates.map((o) => ({ ...o })),
    items: s.items.map((o) => ({ ...o })),
    trapT: [...s.trapT],
  };
}

export function moveOf(f: Fighter): Move {
  const c = CHARS[f.char];
  if (f.move < HAMMER_INDEX) return c.moves[f.move]!;
  if (f.move === HAMMER_INDEX) return WEAPONS[f.weapon]!;
  if (f.move === SKILL_INDEX) return c.skill;
  if (f.move === ULT_INDEX) return c.ult;
  return (f.move < EXTRA_INDEX ? c.air?.[f.move - AIR_INDEX] : c.extra?.[f.move - EXTRA_INDEX]) ?? c.moves[0]!;
}
export const scaleOf = (f: Fighter): number =>
  CHARS[f.char].size * (f.bunT > 0 && !f.boss ? BUN_SCALE : 1) * (f.tinyT > 0 ? TINY_SCALE : 1) * (f.boss ? BOSS_SCALE : 1);
const weightOf = (f: Fighter): number => CHARS[f.char].weight * (f.boss ? 1.75 : 1);

/** Index of the closest living opponent, -1 if there is none. */
export function nearestFoe(s: State, i: number): number {
  const f = s.fighters[i]!;
  let best = -1;
  let near = Infinity;
  s.fighters.forEach((g, n) => {
    if (g.team === f.team || !isUp(g)) return;
    const d = Math.abs(g.x - f.x) + Math.abs(g.y - f.y) * 1.3;
    if (d < near) {
      near = d;
      best = n;
    }
  });
  return best;
}
export const isUp = (f: Fighter): boolean => f.act !== DEAD && f.act !== OUT;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

function random(s: State): number {
  // mulberry32: integer maths only, so every browser agrees on the result.
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function step(s: State, inputs: readonly number[], ev: Ev[]): void {
  s.tick++;
  s.phaseT++;
  if (s.phase === READY && s.phaseT >= READY_TICKS) {
    s.phase = FIGHT;
    s.phaseT = 0;
    ev.push({ t: 'go' });
  }

  if (s.ultT > 0) {
    // The world stands still, but a teammate next to the ultimate may still jump in.
    for (let i = 0; i < s.fighters.length; i++) {
      const raw = inputs[i] ?? 0;
      if (raw & ULT && !(s.fighters[i]!.prev & ULT) && canJoin(s, i)) team(s, i, ev);
    }
    s.ultT--;
    return;
  }
  stepPlats(s, ev);
  if (s.oilT > 0) s.oilT--;
  if (s.partyT > 0) s.partyT--;
  if (s.dragT > 0) s.dragT--;
  if (s.swapT > 0) s.swapT--;
  if (s.darkT > 0) s.darkT--;
  if (s.bandT > 0) s.bandT--;
  if (s.windT > 0) s.windT--;
  if (s.phase === FIGHT && s.rules.events && --s.eventT <= 0) roll(s, ev);
  if (s.dieT > 0 && --s.dieT === DIE_SHOWN && s.phase === FIGHT) surprise(s, ev);

  for (let i = 0; i < s.fighters.length; i++) {
    const f = s.fighters[i]!;
    const raw = (inputs[i] ?? 0) & INPUT_MASK;
    express(f, i, raw >> EMOTE_SHIFT, ev);
    let inp = s.phase === FIGHT ? raw & ((1 << EMOTE_SHIFT) - 1) : 0;
    if (f.mixT > 0) inp = scramble(inp, f.mixK);
    if (f.danceT > 0 || f.iceT > 0) inp = 0;
    stepFighter(s, i, inp, ev);
  }
  stepTraps(s, ev);
  stepBombs(s, ev);
  pushApart(s);
  stepShots(s, ev);
  stepCrates(s, ev);
  stepItems(s, ev);
  resolveAttacks(s, ev);
  checkBlast(s, ev);
  if (s.phase === FIGHT) checkWinner(s, ev);
}

/** Speech bubbles. A new one has to wait until the last is nearly gone. */
function express(f: Fighter, i: number, n: number, ev: Ev[]): void {
  if (f.emoteT > 0) f.emoteT--;
  if (n < 1 || n > 6 || f.emoteT > 40 || !isUp(f)) return;
  f.emote = n;
  f.emoteT = 110;
  ev.push({ t: 'emote', x: f.x, y: f.y, who: i });
}

/** Left is right, and the attack, special and dodge buttons trade places. */
function scramble(inp: number, k: number): number {
  const buttons = [ATK, SPC, DODGE];
  let out = inp & ~(LEFT | RIGHT | ATK | SPC | DODGE);
  if (inp & LEFT) out |= RIGHT;
  if (inp & RIGHT) out |= LEFT;
  buttons.forEach((b, i) => {
    if (inp & b) out |= buttons[(i + k) % 3]!;
  });
  return out;
}

// ---------------------------------------------------------------- the map

const ease = (k: number) => k * k * (3 - 2 * k);

/** The ground of an arena before anything has moved. */
export function layGround(map: number, yard: Yard | null): Plat[] {
  const ground = mapDef(map, yard).ground;
  if (ground) {
    return ground.map((p) => {
      const [x, y] = place(p, 0);
      return { x0: x, x1: x + p.x1 - p.x0, y, h: p.h, vx: 0, vy: 0 };
    });
  }
  const mid = (MAIN.x0 + MAIN.x1) / 2;
  const still = { vx: 0, vy: 0 };
  const list: Plat[] = PLATS.map((p, i) => {
    if (i === 0) return { x0: p.x0, x1: mid, y: p.y, h: p.h, ...still };
    const [x, y] = LAYOUTS[map]![i - 1]!;
    const half = (p.x1 - p.x0) / 2;
    return { x0: x - half, x1: x + half, y, h: p.h, ...still };
  });
  list.push({ x0: mid, x1: MAIN.x1, y: MAIN.y, h: MAIN.h, ...still });
  return list;
}

/** Left edge and height of a platform at a tick. */
function place(p: PlatDef, tick: number): [x: number, y: number] {
  const k = drifted(p, tick);
  return [p.x0 + (p.move?.dx ?? 0) * k, p.y + (p.move?.dy ?? 0) * k];
}

/** Everybody lands on another arena: new ground, and a drop in from above for all. */
function travel(s: State): void {
  s.plats = layGround(s.map, s.yard);
  s.splitT = s.split = 0;
  s.crates = [];
  s.items = [];
  s.shots = s.shots.filter((o) => o.age < 0 || SHOTS[o.kind].follow);
  s.fighters.forEach((f, i) => {
    if (isUp(f)) dropIn(s, i, 80);
  });
}

function movePlat(p: Plat, x0: number, y: number): void {
  p.vx = x0 - p.x0;
  p.vy = y - p.y;
  p.x0 += p.vx;
  p.x1 += p.vx;
  p.y = y;
}

/** The three cakes slide into each other; every other change is a hard cut half way. */
const sliding = (s: State): boolean => s.map < CAKE_MAPS && s.mapFrom < CAKE_MAPS;
/** The arena whose ground is under our feet right now. */
export const arena = (s: State): number => (sliding(s) || s.mapK >= 0.5 ? s.map : s.mapFrom);

/**
 * Where a ticket goes: anywhere but here. It is settled the moment the ticket falls out of its
 * crate, so whoever draws the match can get that place ready before somebody picks it up.
 */
export function ticketTo(s: State, it: Item): number {
  let k = Math.imul(it.id + 1, 0x9e3779b1);
  k = Math.imul(k ^ (k >>> 15), 0x85ebca6b);
  k = (k ^ (k >>> 13)) >>> 0;
  const places = MAPS.length + (s.yard ? 1 : 0);
  const here = arena(s);
  let to = (here + 1 + (k % (places - 1))) % places;
  while (to === here || to === s.map) to = (to + 1) % places; // a change may be under way already
  return to;
}

function stepPlats(s: State, ev: Ev[]): void {
  const cake = sliding(s);
  if (s.mapK < 1) {
    const was = s.mapK;
    s.mapK = Math.min(1, s.mapK + 1 / MAP_TICKS);
    // The new arena appears half way, behind the banner that wipes across the screen.
    if (!cake && was < 0.5 && s.mapK >= 0.5) {
      travel(s);
      ev.push({ t: 'arrive' });
    }
  }
  const here = arena(s);
  const ground = mapDef(here, s.yard).ground;
  if (ground) {
    ground.forEach((p, i) => {
      if (!p.move) return;
      const [x, y] = place(p, s.tick);
      movePlat(s.plats[i]!, x, y);
    });
    return;
  }
  const k = cake ? ease(s.mapK) : 1;
  const from = cake ? s.mapFrom : here;
  for (let i = 1; i < PLATS.length; i++) {
    const [ax, ay] = LAYOUTS[from]![i - 1]!;
    const [bx, by] = LAYOUTS[here]![i - 1]!;
    const half = (PLATS[i]!.x1 - PLATS[i]!.x0) / 2;
    movePlat(s.plats[i]!, ax + (bx - ax) * k - half, ay + (by - ay) * k);
  }

  if (s.splitT > 0 && --s.splitT === 0) ev.push({ t: 'join' });
  const was = s.split;
  s.split = s.splitT > 0 ? Math.min(1, s.split + 1 / 45) : Math.max(0, s.split - 1 / 60);
  const gap = SPLIT_GAP * ease(s.split);
  movePlat(s.plats[0]!, MAIN.x0 - gap, MAIN.y);
  movePlat(s.plats[8]!, gap, MAIN.y);
  if (s.split >= was || gap > 40) return;
  // The halves are closing: whoever is still in between pops out of the top.
  s.fighters.forEach((f, i) => {
    const h = HEIGHT * scaleOf(f);
    if (!isUp(f) || f.on >= 0 || Math.abs(f.x) > gap + 26 || f.y <= MAIN.y || f.y - h > MAIN.y + MAIN.h) return;
    f.y = MAIN.y;
    f.vy = -16;
    f.vx = 0;
    ev.push({ t: 'bounce', x: f.x, y: f.y, who: i });
  });
}

/** Now and then the house throws its own xí ngầu, and the face decides what hits everybody. */
function roll(s: State, ev: Ev[]): void {
  if (s.shots.some((o) => SHOTS[o.kind].ult)) {
    s.eventT = 40; // one big thing at a time
    return;
  }
  s.eventT = 1350 + Math.floor(random(s) * 700);
  s.die = Math.floor(random(s) * 6);
  s.dieT = DIE_TICKS;
  ev.push({ t: 'roll', face: s.die });
}

function surprise(s: State, ev: Ev[]): void {
  const dir = random(s) < 0.5 ? 1 : -1;
  const what = SURPRISES[s.die]!;
  switch (what) {
    case 'buffalo':
      s.shots.push({
        id: s.nextId++, kind: 'buffalo', owner: s.fighters.length, x: 0, y: 0, vx: 0, vy: 0, dir, pw: 1, age: -EVENT_WARNING, n: 0, next: [],
      });
      break;
    case 'wind':
      s.windX = dir;
      s.windT = WIND_TICKS + EVENT_WARNING;
      break;
    case 'dark': s.darkT = DARK_TICKS; break;
    case 'oil': s.oilT = OIL_TICKS; break;
    case 'gifts': for (let n = 0; n < 4; n++) dropCrate(s, -640 - n * 130); break;
    case 'rage': for (const f of s.fighters) if (isUp(f)) f.energy = Math.min(ENERGY_FULL, f.energy + RAGE); break;
  }
  ev.push({ t: 'warn', what, dir });
}

/** Top middle of gadget number `n`, wherever its platform is now. */
export function trapAt(s: State, n: number): { x: number; y: number } {
  const t = s.yard!.traps[n]!;
  const p = s.plats[t.on]!;
  return { x: p.x0 + t.x, y: p.y };
}

/** Are the gadgets of a home-made arena around right now? */
const rigged = (s: State): boolean => s.yard !== null && s.yard.traps.length > 0 && arena(s) === YARD;

function stepTraps(s: State, ev: Ev[]): void {
  if (!rigged(s)) return;
  s.yard!.traps.forEach((t, n) => {
    if (s.trapT[n]! > 0) s.trapT[n]!--;
    const { x, y } = trapAt(s, n);
    const now = beat(t, n, s.tick);
    if (t.kind === SLING) {
      if (now.phase !== 'on' || s.phase !== FIGHT) return;
      s.shots.push({
        id: s.nextId++, kind: 'marble', owner: s.fighters.length, x: x + 26 * t.dir, y: y - 52, vx: 13 * t.dir, vy: -3.5, dir: t.dir, pw: 1.15, age: 1, n, next: [],
      });
      ev.push({ t: 'sling', x: x + 26 * t.dir, y: y - 52 });
      return;
    }
    s.fighters.forEach((f, i) => {
      if (!isUp(f) || f.stop > 0) return;
      const off = Math.abs(f.x - x);
      if (t.kind === SPRING) {
        if (f.on !== t.on || off > 34 || f.iceT > 0) return;
        f.on = -1;
        f.vy = -20.5;
        f.hop = f.rec = f.airDodge = f.fast = 0;
        f.jumps = CHARS[f.char].airJumps;
        s.trapT[n] = 30;
        ev.push({ t: 'spring', x, y, who: i });
        return;
      }
      const high = t.kind === STOVE ? 118 : 34;
      if ((t.kind !== STOVE && t.kind !== SPIKES) || now.phase !== 'on' || f.act === STUN || isSafe(f)) return;
      if (off > 26 + HALF_W * scaleOf(f) || f.y <= y - high || f.y > y + 8) return;
      const side = f.x >= x ? 0.35 : -0.35;
      if (t.kind === STOVE) strike(s, s.fighters.length, i, 4, 7, 2, side, -1, ev, { burn: 110 });
      else strike(s, s.fighters.length, i, 7, 8, 5, side, -1, ev);
    });
  });
}

/** Down into a jar, and up out of the next one. True when that happened. */
function dive(s: State, i: number, ev: Ev[]): boolean {
  if (!rigged(s)) return false;
  const f = s.fighters[i]!;
  const traps = s.yard!.traps;
  const from = traps.findIndex((t, n) => t.kind === JAR && t.on === f.on && s.trapT[n] === 0 && Math.abs(trapAt(s, n).x - f.x) <= 38);
  if (from < 0) return false;
  let to = from;
  do to = (to + 1) % traps.length; while (traps[to]!.kind !== JAR);
  if (to === from) return false;
  const [a, b] = [trapAt(s, from), trapAt(s, to)];
  Object.assign(f, { x: b.x, y: b.y - 40, vx: 0, vy: -13, on: -1, hop: 0, fast: 0, downT: 0, inv: Math.max(f.inv, 14) });
  s.trapT[from] = s.trapT[to] = 40;
  ev.push({ t: 'jar', x: a.x, y: a.y, who: i, tx: b.x, ty: b.y });
  return true;
}

/** The ticking cake: counts down on its carrier, then takes everyone near along. */
function stepBombs(s: State, ev: Ev[]): void {
  s.fighters.forEach((f, i) => {
    if (f.bombT <= 0 || !isUp(f)) return;
    f.bombT--;
    if (f.bombT > 0) {
      if (f.bombT % (f.bombT > 120 ? 30 : 12) === 0) ev.push({ t: 'tick', x: f.x, y: f.y, who: i });
      return;
    }
    f.inv = 0;
    blast(s, f.x, f.y - 40, BOMB_RADIUS, s.fighters.length, 24, 12, 10, -1, ev);
  });
}

// ---------------------------------------------------------------- fighters

function stepFighter(s: State, i: number, inp: number, ev: Ev[]): void {
  const f = s.fighters[i]!;
  const c = CHARS[f.char];
  if (f.act === OUT) return;

  const pressed = inp & ~f.prev;
  f.prev = inp;
  if (pressed & ACTIONS) {
    f.buf = pressed & ACTIONS;
    f.bufT = BUFFER_TICKS;
  }

  if (f.callT > 0) f.callT--;
  if (pressed & ULT && f.energy >= DUO_COST && f.energy < ENERGY_FULL && f.callT === 0 && isUp(f) && mateNear(s, i) >= 0) {
    f.callT = CALL_TICKS; // not enough for an ultimate alone, but for half of one
    ev.push({ t: 'call', x: f.x, y: f.y, who: i });
  }
  if (f.skillCd > 0) f.skillCd--;
  if (s.phase === FIGHT) f.energy = Math.min(ENERGY_FULL, f.energy + (f.boss ? 0.13 : 0.025));

  if (f.act === DEAD) {
    if (++f.af >= RESPAWN_TICKS) respawn(s, i, ev);
    return;
  }
  if (f.on >= 0) {
    const p = s.plats[f.on]!; // ride along with a moving platform
    f.x += p.vx;
    f.y = p.y;
  }
  if (f.stop > 0) {
    f.stop--;
    return;
  }

  if (f.bufT > 0 && --f.bufT === 0) f.buf = 0;
  if (f.inv > 0) f.inv--;
  if (f.dodgeCd > 0) f.dodgeCd--;
  if (f.drop > 0) f.drop--;
  if (f.coyote > 0) f.coyote--;
  if (f.chiliT > 0) f.chiliT--;
  if (f.bunT > 0) f.bunT--;
  if (f.mixT > 0) f.mixT--;
  if (f.danceT > 0) f.danceT--;
  if (f.tinyT > 0) f.tinyT--;
  if (f.slowT > 0) f.slowT--;
  if (f.magnetT > 0) f.magnetT--;
  if (f.mirrorT > 0) f.mirrorT--;
  if (f.rootT > 0) f.rootT--;
  if (f.guardT > 0) f.guardT--;
  if (f.balloonT > 0) f.balloonT--;
  if (f.iceT > 0 && --f.iceT === 0) ev.push({ t: 'thaw', x: f.x, y: f.y, who: i });
  if (f.burnT > 0 && --f.burnT % BURN_EVERY === 0) f.dmg = Math.min(999, f.dmg + 1);
  if (f.crackT > 0 && --f.crackT % 15 === 0) drop(s, i, 'cracker');
  if (f.lastT > 0 && --f.lastT === 0) f.last = -1;

  const dir = (inp & RIGHT ? 1 : 0) - (inp & LEFT ? 1 : 0);

  if (f.act === FREE && f.iceT === 0) startAction(s, i, inp, dir, ev);

  let gravity = GRAVITY * c.gravity;
  switch (f.act) {
    case FREE:
      if (pressed & DOWN && f.on >= 0 && dive(s, i, ev)) break;
      walk(s, f, inp, pressed, dir);
      break;
    case ATTACK: gravity *= attack(s, i, inp, dir, ev); break;
    case DODGING: gravity = dodge(f); break;
    case STUN:
      gravity = STUN_GRAVITY;
      f.vx = f.vx * (f.on >= 0 ? (slick(s) ? 0.985 : 0.9) : 0.982) + dir * 0.16;
      if (--f.stun <= 0) {
        f.act = FREE;
        f.combo = 0;
      }
      break;
  }

  const [from, to] = [mapDef(s.mapFrom, s.yard).gravity, mapDef(s.map, s.yard).gravity];
  gravity *= (from + (to - from) * s.mapK) * (f.balloonT > 0 && f.act !== STUN ? 0.42 : 1) * (f.iceT > 0 ? 0.3 : 1);
  const drift = pulls(s, i);
  if (f.on < 0) {
    // Letting go of jump early gives a short hop.
    if (f.hop && f.vy < -5 && !(inp & JUMP)) gravity += 0.9;
    const top = f.fast ? FAST_FALL : f.act === STUN ? 22 : f.balloonT > 0 ? 5 : MAX_FALL;
    if (f.vy < top) f.vy = Math.min(top, f.vy + gravity);
  }
  moveBody(s, f, i, drift, ev);
}

const slick = (s: State): boolean => s.oilT > 0 || !!mapDef(arena(s), s.yard).ice;

/** Sideways drag from magnets and the rubber band. The band also lifts and drops. */
function pulls(s: State, i: number): number {
  const f = s.fighters[i]!;
  // The gust needs its warning time to build up.
  let drift = s.windT > 0 && s.windT < WIND_TICKS ? s.windX * (f.on >= 0 ? 2.6 : 3.4) : 0;
  if (f.act !== DODGING && rigged(s)) {
    s.yard!.traps.forEach((t, n) => {
      if (t.kind !== FAN) return;
      const { x, y } = trapAt(s, n);
      const far = (f.x - x) * t.dir;
      if (far > -24 && far < 440 && f.y > y - 150 && f.y < y + 30) drift += t.dir * 4.2 * (1 - far / 560);
    });
  }
  if (f.act !== DODGING) {
    for (const g of s.fighters) {
      if (g.magnetT <= 0 || g.team === f.team || !isUp(g)) continue;
      const gap = g.x - f.x;
      if (Math.abs(gap) > 66 && Math.abs(gap) < 1100) drift += gap > 0 ? 3.4 : -3.4;
    }
  }
  for (const o of s.shots) {
    const suck = SHOTS[o.kind].suck;
    if (!suck || o.age < 0 || s.fighters[o.owner]?.team === f.team) continue;
    const gap = o.x - f.x;
    if (Math.abs(gap) > 40 && Math.abs(gap) < 520) drift += gap > 0 ? suck : -suck;
  }
  if (s.bandT > 0 && (i === s.bandA || i === s.bandB)) {
    const g = s.fighters[i === s.bandA ? s.bandB : s.bandA]!;
    if (isUp(g)) {
      const dx = g.x - f.x;
      const dy = g.y - f.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      const over = Math.min(420, len - BAND_LENGTH);
      if (over > 0) {
        const pull = over * 0.0052;
        f.vx += (dx / len) * pull * (f.on >= 0 ? 2.2 : 1);
        if (f.on < 0) f.vy += (dy / len) * pull;
        else if (dy < -120 && over > 160) {
          f.on = -1; // yanked off the floor
          f.vy = -9;
        }
      }
    }
  }
  return drift;
}

function startAction(s: State, i: number, inp: number, dir: number, ev: Ev[]): void {
  const f = s.fighters[i]!;
  const c = CHARS[f.char];
  if (f.buf & DODGE && f.dodgeCd === 0 && (f.on >= 0 || !f.airDodge)) {
    f.rootT = 0; // tearing loose
    f.act = DODGING;
    f.af = 0;
    f.buf = 0;
    f.dodgeCd = 55;
    f.hop = 0;
    const dy = f.on >= 0 ? 0 : (inp & DOWN ? 1 : 0) - (inp & UP ? 1 : 0);
    const n = dir !== 0 && dy !== 0 ? 0.7071 : 1;
    f.vx = dir * 13 * n;
    f.vy = dy * 11 * n;
    if (f.on < 0) f.airDodge = 1;
    if (dir) f.face = dir;
    ev.push({ t: 'dodge', x: f.x, y: f.y, who: i });
    return;
  }
  if (f.buf & ULT && s.ultT > 0 && canJoin(s, i)) {
    team(s, i, ev); // both pressed on the very same tick
    return;
  }
  if (f.buf & ULT && f.energy >= ENERGY_FULL) {
    f.energy = 0;
    beginMove(f, ULT_INDEX, dir);
    f.vx = 0;
    f.inv = Math.max(f.inv, 20);
    s.ultT = ULT_FREEZE;
    s.ultBy = i;
    s.duo = -1;
    ev.push({ t: 'ult', x: f.x, y: f.y, who: i, char: f.char });
    const mate = s.fighters.findIndex((g, n) => g.callT > 0 && canJoin(s, n)); // had already asked
    if (mate >= 0) team(s, mate, ev);
    return;
  }
  if (f.buf & SKILL && f.skillCd === 0) {
    f.skillCd = f.boss ? SKILL_COOLDOWN * 0.5 : SKILL_COOLDOWN;
    beginMove(f, SKILL_INDEX, dir);
    ev.push({ t: 'skill', x: f.x, y: f.y, who: i, char: f.char });
    return;
  }
  if (f.buf & (ATK | SPC)) {
    const side = inp & UP ? 2 : inp & DOWN ? 3 : dir ? 1 : 0;
    const heavy = (f.buf & SPC) !== 0;
    const useHammer = !heavy && f.hammer > 0;
    const base = side + (heavy ? 4 : 0);
    const airborne = f.on < 0 && f.coyote === 0 && !!c.air?.[base];
    const index = useHammer ? HAMMER_INDEX : airborne ? AIR_INDEX + base : base;
    const m = useHammer ? WEAPONS[f.weapon]! : airborne ? c.air![base]! : c.moves[base]!;
    f.buf = 0;
    if (!(m.rise && f.rec)) {
      if (useHammer) f.hammer--;
      if (m.rise) f.rec = 1;
      beginMove(f, index, dir);
      return;
    }
  }
  if (f.buf & JUMP && f.rootT === 0) {
    const grounded = f.on >= 0 || f.coyote > 0;
    if (grounded || f.jumps > 0) {
      if (!grounded) f.jumps--;
      const boost = (f.chiliT > 0 ? 1.1 : 1) * (f.slowT > 0 ? 0.85 : 1);
      f.vy = -c.jump * (grounded ? 1 : 0.93) * boost;
      f.on = -1;
      f.coyote = 0;
      f.hop = 1;
      f.fast = 0;
      f.buf = 0;
      if (dir) f.face = dir;
      ev.push({ t: grounded ? 'jump' : 'airjump', x: f.x, y: f.y, who: i });
    }
  }
}

const beside = (f: Fighter, g: Fighter): boolean => Math.abs(f.x - g.x) <= DUO_NEAR.x && Math.abs(f.y - g.y) <= DUO_NEAR.y;

/** The teammate standing close enough for a double ultimate, -1 if there is none. */
export const mateNear = (s: State, i: number): number =>
  s.fighters.findIndex((g, n) => n !== i && g.team === s.fighters[i]!.team && isUp(g) && beside(s.fighters[i]!, g));

/** May fighter i jump into the ultimate that is just starting? */
export function canJoin(s: State, i: number): boolean {
  const f = s.fighters[i]!;
  const g = s.fighters[s.ultBy];
  return s.ultT > 0 && s.duo < 0 && !!g && i !== s.ultBy && g.team === f.team && f.energy >= DUO_COST
    && isUp(f) && f.act !== STUN && f.iceT === 0 && f.danceT === 0 && beside(f, g);
}

/**
 * Two make a double: both do their own ultimate, and each throws a giant xí ngầu on top. The
 * throw decides how hard those hit; the same face twice is the best that can happen.
 */
function team(s: State, i: number, ev: Ev[]): void {
  const pair = [s.ultBy, i];
  const f = s.fighters[i]!;
  f.energy = 0;
  f.prev |= ULT;
  const throws = pair.map(() => Math.floor(random(s) * 6));
  const twins = throws[0] === throws[1];
  s.duo = i;
  s.pips = throws[0]! * 6 + throws[1]!;
  s.ultT = DUO_FREEZE;
  const foes = s.fighters.map((_, n) => n).filter((n) => s.fighters[n]!.team !== f.team && isUp(s.fighters[n]!));
  pair.forEach((who, k) => {
    const g = s.fighters[who]!;
    g.callT = 0;
    foes.sort((a, b) => Math.abs(s.fighters[a]!.x - g.x) - Math.abs(s.fighters[b]!.x - g.x) || a - b);
    const foe = s.fighters[foes[k % (foes.length || 1)] ?? -1];
    const gap = foe ? foe.x - g.x : 400 * g.face;
    if (k) {
      beginMove(g, ULT_INDEX, gap >= 0 ? 1 : -1);
      g.vx = 0;
    }
    g.inv = Math.max(g.inv, 30);
    s.shots.push({
      id: s.nextId++, kind: 'bigdice', owner: who, x: g.x, y: g.y - 150 * scaleOf(g), vx: (gap >= 0 ? 1 : -1) * clamp(Math.abs(gap) / 40, 4.5, 15), vy: -6 - k * 2,
      dir: gap >= 0 ? 1 : -1, pw: (0.8 + throws[k]! * 0.1) * (twins ? 1.25 : 1), age: 0, n: throws[k]!, next: [],
    });
  });
  ev.push({ t: 'duo', x: (f.x + s.fighters[s.ultBy]!.x) / 2, y: f.y, who: s.ultBy, with: i, pips: s.pips });
}

function beginMove(f: Fighter, index: number, dir: number): void {
  if (dir) f.face = dir;
  f.act = ATTACK;
  f.af = 0;
  f.move = index;
  f.buf = 0;
  f.mask = 0;
  f.charge = 0;
  f.hop = 0;
  f.fast = 0;
}

function walk(s: State, f: Fighter, inp: number, pressed: number, dir: number): void {
  const c = CHARS[f.char];
  const speed = c.run * (f.chiliT > 0 ? 1.4 : 1) * (f.bunT > 0 ? 0.9 : 1) * (f.slowT > 0 ? 0.5 : 1) * (s.partyT > 0 ? 1.3 : 1)
    * (f.rootT > 0 ? 0 : 1) * (f.boss ? 0.85 : 1);
  const oily = f.on >= 0 && slick(s);
  if (dir) {
    f.vx = toward(f.vx, dir * speed * (oily ? 1.25 : 1), oily ? 0.22 : f.on >= 0 ? 1.3 : 0.6);
    f.face = dir;
  } else {
    f.vx *= oily ? 0.988 : f.on >= 0 ? 0.76 : 0.96;
  }
  f.downT = inp & DOWN ? f.downT + 1 : 0;
  if (f.on >= 0) {
    if (f.downT === 6 && s.plats[f.on]!.h === 0) {
      f.on = -1;
      f.drop = 10;
      f.vy = 3;
    }
  } else if (pressed & DOWN && f.vy > -4) {
    f.fast = 1;
    f.vy = Math.max(f.vy, 13);
  }
}

/** Advances the current attack. Returns the gravity factor for this tick. */
function attack(s: State, i: number, inp: number, dir: number, ev: Ev[]): number {
  const f = s.fighters[i]!;
  const m = moveOf(f);
  const button = m.heavy ? SPC : ATK;
  if (m.charge && f.af === m.charge.f && inp & button && f.charge < m.charge.max) {
    f.charge++; // held back, getting stronger
    f.vx *= 0.8;
    return f.on < 0 ? 0.25 : 1;
  }
  f.af++;
  if (f.on >= 0) f.vx *= slick(s) ? 0.975 : 0.9;
  else f.vx = clamp(f.vx + dir * 0.35, -16, 16) * 0.985;

  if (m.push) {
    for (const p of m.push) {
      if (p.f !== f.af) continue;
      const strong = m.charge ? 1 + (0.35 * f.charge) / m.charge.max : 1;
      if (p.vx !== undefined) f.vx = p.vx * f.face * strong;
      if (p.vy !== undefined) {
        f.vy = p.vy * strong;
        if (p.vy < 0) f.on = -1;
      }
    }
  }
  if (m.blink && f.af === m.blink.f) {
    const g = m.blink.behind ? s.fighters[nearestFoe(s, i)] : undefined;
    if (g && Math.abs(g.x - f.x) < 520 && Math.abs(g.y - f.y) < 260) {
      const side = g.x >= f.x ? 1 : -1;
      f.x = g.x + side * 64;
      f.y = g.y;
      f.on = g.on;
      f.vy = 0;
      f.face = -side;
    } else f.x += m.blink.dist * f.face;
  }
  if (m.gain && f.af === m.gain.f) {
    const u = m.gain;
    if (u.heal) f.dmg = Math.max(0, f.dmg - u.heal);
    if (u.energy) f.energy = Math.min(ENERGY_FULL, f.energy + u.energy);
    if (u.chili) f.chiliT = Math.max(f.chiliT, u.chili);
    if (u.guard) f.guardT = Math.max(f.guardT, u.guard);
    if (u.mirror) f.mirrorT = Math.max(f.mirrorT, u.mirror);
    ev.push({ t: 'heal', x: f.x, y: f.y, who: i });
  }
  if (m.trail && f.af >= m.trail.from && f.af <= m.trail.to && (f.af - m.trail.from) % m.trail.every === 0) drop(s, i, m.trail.kind);

  if (m.dive && f.af >= m.dive.f && f.af <= m.dive.hold) {
    if (f.on >= 0) {
      f.af = m.dive.hold + 1;
      f.vx = 0;
      ev.push({ t: 'slam', x: f.x, y: f.y, who: i });
    } else {
      f.vx *= 0.85;
      f.vy = FAST_FALL;
      f.fast = 1;
      if (f.af === m.dive.hold) f.af--; // keep falling until something stops us
      if (f.y > 170) f.act = FREE; // missed the stage: give control back
    }
  }

  if (m.cast && f.af === m.cast.f) cast(s, i, m.cast, ev);
  const first = m.hits[0]?.a ?? m.shot?.f ?? m.cast?.f ?? 0;
  if (f.af === Math.max(1, first - 2)) ev.push({ t: 'swing', x: f.x, y: f.y, who: i, heavy: !!m.heavy });
  if (m.shot && f.af === m.shot.f) shoot(s, i, m, ev);
  if (f.af >= m.total) f.act = FREE;
  const ready = Math.max(m.hits[m.hits.length - 1]?.b ?? 0, 5);
  if (m.next !== undefined && f.af > ready && f.buf & button) {
    beginMove(f, EXTRA_INDEX + m.next, dir); // the combo goes on
    return 1;
  }
  if (m.hits[0]?.hold && f.mask) return carry(s, i, m);
  if (m.float !== undefined) return m.float;

  // Ground lunges keep their height; everything else falls normally.
  return m.push && !m.rise && !m.dive && f.af <= (m.hits[0]?.b ?? 0) ? 0.35 : 1;
}

/** Whoever we grabbed comes along until the throw. */
function carry(s: State, i: number, m: Move): number {
  const f = s.fighters[i]!;
  if (f.af > m.hits[m.hits.length - 1]!.b) return 1;
  s.fighters.forEach((v, to) => {
    if (!(f.mask & (1 << to)) || v.act !== STUN || v.stop === 0 || v.last !== i) return;
    v.x = f.x + f.face * 44 * scaleOf(f);
    v.y = f.y;
    v.on = f.on;
  });
  if (f.vy > 0) f.vy = 0;
  return f.vy < 0 ? 1 : 0;
}

function dodge(f: Fighter): number {
  f.af++;
  f.vx *= 0.93;
  f.vy *= 0.93;
  if (f.af >= DODGE_TICKS) f.act = FREE;
  return f.af > 15 ? GRAVITY : 0;
}

const isSafe = (f: Fighter): boolean => {
  if (f.inv > 0) return true;
  if (f.act === DODGING) return f.af >= 1 && f.af <= 17;
  if (f.act !== ATTACK) return false;
  const safe = moveOf(f).safe;
  return !!safe && f.af >= safe[0] && f.af <= safe[1];
};

function respawn(s: State, i: number, ev: Ev[]): void {
  const f = s.fighters[i]!;
  clearBuffs(f);
  f.dmg = f.buf = f.bufT = f.af = f.inv = 0;
  dropIn(s, i, 130);
  f.face = f.x < 0 ? 1 : -1;
  ev.push({ t: 'respawn', x: f.x, y: f.y, who: i });
}

function clearBuffs(f: Fighter): void {
  f.hammer = f.chiliT = f.bunT = f.mixT = f.bombT = f.danceT = f.tinyT = f.slowT = f.magnetT = f.mirrorT = 0;
  f.callT = f.burnT = f.rootT = f.iceT = f.guardT = f.balloonT = f.crackT = f.charm = 0;
}

function land(s: State, f: Fighter, i: number, on: number, ev: Ev[]): void {
  const p = s.plats[on]!;
  f.y = p.y;
  if (f.act === STUN && f.vy > 8 && f.stun > 4) {
    f.vy *= -0.55;
    f.vx *= 0.85;
    ev.push({ t: 'bounce', x: f.x, y: f.y, who: i });
    return;
  }
  if (f.vy > 5) ev.push({ t: 'land', x: f.x, y: f.y, who: i });
  f.on = on;
  f.vy = 0;
  f.jumps = CHARS[f.char].airJumps;
  f.rec = f.airDodge = f.fast = f.hop = 0;
}

const carries = (p: Plat, x: number) => x >= p.x0 - 8 && x <= p.x1 + 8;

function moveBody(s: State, f: Fighter, i: number, drift: number, ev: Ev[]): void {
  const px = f.x;
  const py = f.y;
  f.x += f.vx + drift;

  if (f.on >= 0) {
    const p = s.plats[f.on]!;
    // A higher terrace next to ours is a wall.
    const wide = HALF_W * scaleOf(f);
    for (let n = 0; n < s.plats.length; n++) {
      const q = s.plats[n]!;
      if (q.h === 0 || n === f.on || q.y >= p.y - 1 || q.y + q.h <= p.y - 4) continue;
      if (f.x <= q.x0 - wide || f.x >= q.x1 + wide) continue;
      const leftSide = px < (q.x0 + q.x1) / 2;
      f.x = leftSide ? q.x0 - wide : q.x1 + wide;
      f.vx = f.act === STUN ? -f.vx * 0.5 : 0;
    }
    if (carries(p, f.x)) return;
    // Step over onto a floor at the same height: the other half of the slab.
    const next = s.plats.findIndex((q) => Math.abs(q.y - p.y) < 1 && carries(q, f.x));
    if (next >= 0) {
      f.on = next;
      return;
    }
    if (f.act === ATTACK || f.act === DODGING) {
      // Nobody lunges or rolls off by accident: whoever wants to go over the edge walks or jumps.
      f.x = clamp(f.x, p.x0 - 8, p.x1 + 8);
      f.vx = 0;
      return;
    }
    f.on = -1;
    f.coyote = 6;
    f.vy = 0;
  }

  f.y += f.vy;
  const k = scaleOf(f);
  const w = HALF_W * k;
  const h = HEIGHT * k;
  for (let n = 0; n < s.plats.length; n++) {
    const p = s.plats[n]!;
    const soft = p.h === 0;
    if (f.vy >= p.vy && py <= p.y - p.vy + 0.01 && f.y >= p.y && carries(p, f.x) && !(soft && f.drop > 0)) {
      land(s, f, i, n, ev);
      return;
    }
    if (soft || f.y <= p.y || f.y - h >= p.y + p.h || f.x <= p.x0 - w || f.x >= p.x1 + w) continue;
    if (py - h >= p.y + p.h) {
      f.y = p.y + p.h + h; // bumped our head
      f.vy = Math.max(0, f.vy);
      continue;
    }
    const left = px < (p.x0 + p.x1) / 2;
    if (f.y - p.y < 36 && f.vy > -8 && f.act !== STUN && f.coyote === 0) {
      // Close enough to the edge: climb up instead of falling to a pixel miss.
      f.x = left ? Math.max(f.x, p.x0) : Math.min(f.x, p.x1);
      f.vy = 0;
      land(s, f, i, n, ev);
      return;
    }
    f.x = left ? p.x0 - w : p.x1 + w;
    f.vx = f.act === STUN ? -f.vx * 0.5 : 0;
  }
}

/** Fighters standing in the same spot slide apart so both stay readable. */
function pushApart(s: State): void {
  for (let a = 0; a < s.fighters.length; a++) {
    for (let b = a + 1; b < s.fighters.length; b++) {
      const f = s.fighters[a]!;
      const g = s.fighters[b]!;
      if (f.on < 0 || f.on !== g.on || !isUp(f) || !isUp(g) || f.act === DODGING || g.act === DODGING) continue;
      if (f.stop > 0 || g.stop > 0) continue;
      const gap = g.x - f.x;
      if (Math.abs(gap) >= 38) continue;
      const push = gap >= 0 ? 1.4 : -1.4;
      f.x -= push;
      g.x += push;
    }
  }
}

// ---------------------------------------------------------------- hits

const inBody = (f: Fighter, x: number, y: number, r: number): boolean => {
  const k = scaleOf(f);
  const dx = x - clamp(x, f.x - HALF_W * k, f.x + HALF_W * k);
  const dy = y - clamp(y, f.y - HEIGHT * k, f.y);
  return dx * dx + dy * dy <= r * r;
};

function resolveAttacks(s: State, ev: Ev[]): void {
  // Collect first, apply after: two fighters who connect on the same tick trade blows.
  const landed: { by: number; to: number; h: Hit; x: number; y: number; k: number }[] = [];
  s.fighters.forEach((f, by) => {
    if (f.act !== ATTACK || f.stop > 0) return;
    const k = scaleOf(f);
    for (const h of moveOf(f).hits) {
      if (f.af < h.a || f.af > h.b) continue;
      const x = f.x + h.x * f.face * k;
      const y = f.y + h.y * k;
      const r = h.r * k;
      const group = (h.g ?? 0) * 4;
      s.fighters.forEach((v, to) => {
        const bit = 1 << (group + to);
        if (v.team === f.team || !isUp(v) || f.mask & bit || isSafe(v) || !inBody(v, x, y, r)) return;
        f.mask |= bit;
        const m = moveOf(f);
        const charged = m.charge ? 1 + (0.7 * f.charge) / m.charge.max : 1;
        landed.push({ by, to, h, x, y, k: (f.bunT > 0 ? 1.25 : f.boss ? 1.15 : 1) * charged });
      });
      for (const c of s.crates) {
        if (Math.abs(c.x - x) < r + CRATE_R && Math.abs(c.y - CRATE_R - y) < r + CRATE_R) openCrate(s, c, by, ev);
      }
    }
  });
  for (const l of landed) {
    const f = s.fighters[l.by]!;
    const v = s.fighters[l.to]!;
    const away = v.x === f.x ? f.face : v.x > f.x ? 1 : -1;
    const side = l.h.pull ? -away : l.h.out ? away : f.face;
    strike(s, l.by, l.to, l.h.dmg * l.k, l.h.kb * l.k, l.h.ks * l.k, l.h.dx * side, l.h.dy, ev, l.h);
    const m = f.act === ATTACK ? moveOf(f) : null;
    if (m?.pogo) {
      f.vy = -m.pogo;
      f.on = -1;
      f.fast = 0;
      f.jumps = Math.max(f.jumps, 1);
      f.af = Math.max(f.af, m.total - 8);
    }
  }
}

/** Side effects of a hit. */
type Extra = Partial<Pick<Hit, 'slow' | 'burn' | 'root' | 'ice' | 'hold'>> & { noEnergy?: boolean };

function strike(
  s: State, by: number, to: number, dmg: number, kb: number, ks: number, dx: number, dy: number, ev: Ev[],
  with_: Extra = {},
): void {
  const v = s.fighters[to]!;
  const a = s.fighters[by];
  const m = v.act === ATTACK ? moveOf(v) : null;
  if (m?.counter && a && by !== to && v.af >= m.counter[0] && v.af <= m.counter[1]) {
    beginMove(v, EXTRA_INDEX + m.counter[2], a.x >= v.x ? 1 : -1);
    v.inv = Math.max(v.inv, 16);
    a.stop = Math.max(a.stop, 14);
    ev.push({ t: 'counter', x: v.x, y: v.y, who: to });
    return;
  }
  if (v.iceT > 0) {
    v.iceT = 0; // shattered
    dmg *= 1.4;
    ev.push({ t: 'thaw', x: v.x, y: v.y, who: to });
  }
  if (v.guardT > 0) dmg *= 0.5;

  v.dmg = Math.min(999, v.dmg + dmg);
  const k = ((kb + (ks * 1.6 * v.dmg) / 100) / weightOf(v)) * (v.bunT > 0 ? 0.66 : 1) * (v.tinyT > 0 ? 1.3 : 1)
    * (v.guardT > 0 ? 0.5 : 1);
  const armored = (!!m?.armor && v.af >= m.armor[0] && v.af <= m.armor[1]) || ((v.guardT > 0 || v.boss > 0) && k < 9);
  if (with_.slow) v.slowT = Math.max(v.slowT, with_.slow);
  if (with_.burn) v.burnT = Math.max(v.burnT, with_.burn);
  if (with_.root) v.rootT = Math.max(v.rootT, with_.root);
  v.danceT = 0;
  v.energy = Math.min(ENERGY_FULL, v.energy + dmg * 0.7);
  const stop = Math.min(13, 3 + Math.round(dmg * 0.6));
  v.stop = stop;
  if (a && by !== to) {
    a.dealt += dmg;
    if (!with_.noEnergy) a.energy = Math.min(ENERGY_FULL, a.energy + dmg * 1.15);
    if (a.bombT > 0 && v.bombT === 0) {
      v.bombT = Math.max(a.bombT, 55); // hot potato
      a.bombT = 0;
      ev.push({ t: 'pass', x: v.x, y: v.y, who: to });
    }
    a.stop = Math.max(a.stop, a.act === ATTACK ? stop : 0);
    v.last = by;
    v.lastT = 360;
  }
  const midY = v.y - HEIGHT * 0.5 * scaleOf(v);
  ev.push({ t: 'hit', x: v.x, y: midY, k: armored ? 0 : with_.hold ? 4 : k, dx, dy, by, to });
  if (armored) return;
  if (with_.ice && !v.boss) {
    v.iceT = with_.ice;
    v.act = FREE;
    v.vx = v.stun = 0;
    ev.push({ t: 'freeze', x: v.x, y: v.y, who: to });
    return;
  }
  if (with_.hold && a && !v.boss) {
    // Held right in front of the attacker until the throw.
    v.act = STUN;
    v.af = 0;
    v.stun = with_.hold + 6;
    v.stop = with_.hold;
    v.vx = v.vy = 0;
    v.x = a.x + a.face * 44 * scaleOf(a);
    v.y = a.y;
    v.on = a.on;
    a.stop = 0;
    return;
  }

  const n = Math.sqrt(dx * dx + dy * dy) || 1;
  v.combo = v.act === STUN ? v.combo + 1 : 0;
  v.act = STUN;
  v.af = 0;
  v.stun = clamp(Math.round(10 + k * 1.5 - v.combo * 3), 7, 60);
  v.vx = (dx / n) * k;
  v.vy = (dy / n) * k;
  v.hop = v.fast = 0;
  if (v.on >= 0 && v.vy > 0) v.vy *= -0.7; // spiked into the floor: bounce
  if (v.vy < 0) v.on = -1;
  if (Math.abs(v.vx) > 0.5) v.face = v.vx > 0 ? -1 : 1;
}

/** Explosion. `team` is spared; pass -1 to hurt everyone. */
function blast(
  s: State, x: number, y: number, r: number, by: number, dmg: number, kb: number, ks: number, team: number, ev: Ev[],
  with_: Extra = {},
): void {
  if (team < 0) ev.push({ t: 'boom', x, y, cake: r === BOMB_RADIUS });
  s.fighters.forEach((v, to) => {
    if (v.team === team || !isUp(v) || isSafe(v) || !inBody(v, x, y, r)) return;
    strike(s, by, to, dmg, kb, ks, v.x >= x ? 0.7 : -0.7, -0.8, ev, with_);
  });
  for (const c of s.crates) {
    if (by < s.fighters.length && Math.abs(c.x - x) < r && Math.abs(c.y - CRATE_R - y) < r) openCrate(s, c, by, ev);
  }
}

// ---------------------------------------------------------------- projectiles

function shoot(s: State, i: number, m: Move, ev: Ev[]): void {
  const f = s.fighters[i]!;
  const { kind, spread } = m.shot!;
  const spec = SHOTS[kind];
  const k = scaleOf(f);
  const power = m.charge ? 1 + (0.9 * f.charge) / m.charge.max : 1;
  for (const vy of spread ?? [0]) {
    s.shots.push({
      id: s.nextId++, kind, owner: i, x: f.x + 34 * f.face * k, y: f.y - 46 * k,
      vx: spec.vx * f.face * (1 + (power - 1) * 0.5), vy: spec.vy + vy, dir: f.face, pw: power, age: 0, n: 0, next: [],
    });
  }
  ev.push({ t: 'shoot', x: f.x + 34 * f.face, y: f.y - 46, who: i });
}

/** Queues a volley. Each shot waits for its turn with a negative age. */
function cast(s: State, i: number, c: { kind: ShotKind; n?: number; gap?: number }, ev: Ev[]): void {
  const f = s.fighters[i]!;
  for (let n = 0; n < (c.n ?? 1); n++) {
    s.shots.push({
      id: s.nextId++, kind: c.kind, owner: i, x: f.x, y: f.y - 46, vx: 0, vy: 0, dir: f.face, pw: 1,
      age: -1 - n * (c.gap ?? 0), n, next: [],
    });
  }
  ev.push({ t: 'shoot', x: f.x + 30 * f.face, y: f.y - 46, who: i });
}

/** Leaves something at a fighter's feet. */
function drop(s: State, i: number, kind: ShotKind): void {
  const f = s.fighters[i]!;
  s.shots.push({ id: s.nextId++, kind, owner: i, x: f.x, y: f.y, vx: 0, vy: 0, dir: f.face, pw: 1, age: -1, n: 0, next: [] });
}

/** Top of the ground at x, looking down from y. 0 where there is none: the old floor line. */
function groundAt(s: State, x: number, y: number, solid = false): number {
  let top = Infinity;
  for (const p of s.plats) if ((!solid || p.h > 0) && x >= p.x0 && x <= p.x1 && p.y >= y - 4) top = Math.min(top, p.y);
  return top === Infinity ? Math.max(0, solid ? 0 : y) : top;
}

/** Puts a cast shot into the world on its first live tick. */
function appear(s: State, o: Shot, spec: ShotSpec): void {
  const f = s.fighters[o.owner]; // missing for surprises, which belong to nobody
  // Volleys share themselves out among several opponents, nearest first.
  const foes = f ? s.fighters.filter((g) => g.team !== f.team && isUp(g)) : [];
  if (f) foes.sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x));
  const foe = foes[o.n % (foes.length || 1)];
  const fx = f?.x ?? 0;
  const fy = f?.y ?? 0;
  const half = spec.box?.[1] ?? spec.r;
  if (spec.both && o.n % 2) o.dir = -o.dir;
  o.vx = spec.vx * o.dir;
  o.vy = spec.vy;
  o.x = fx + (spec.at ? 0 : 34 * o.dir);
  o.y = fy - 46;
  switch (spec.at) {
    case 'feet': o.y = fy - half; break;
    case 'foe':
      o.x = foe ? foe.x + foe.vx * 6 : fx + 200 * o.dir;
      o.y = foe ? foe.y - 44 : fy - 44;
      break;
    case 'above':
      o.x = foe ? foe.x : fx + 200 * o.dir;
      o.y = (foe ? foe.y : fy) - 210;
      break;
    case 'edge':
      o.x = -o.dir * 1290;
      o.y = groundAt(s, 0, -200, true) - half - laneOf(o, spec);
      break;
    case 'sky':
      o.x = foe && o.n % 3 === 0 ? foe.x + (random(s) - 0.5) * 80 : (random(s) - 0.5) * 1700;
      o.y = -880;
      break;
    case 'below':
      o.x = (foe?.x ?? fx) + ((o.n * 5) % 9 - 4) * 105;
      o.y = 380;
      break;
    case 'front': o.x = fx + 300 * o.dir; break;
  }
  if (spec.floor) o.y = groundAt(s, o.x, (foe ?? f)?.y ?? 0) - half; // rises out of the floor
  if (spec.fall) o.y = -960;
  if (spec.ring) {
    const [x, y] = RING[o.n % 8]!;
    o.vx = x * spec.vx;
    o.vy = y * spec.vx;
  }
  if (spec.fan) {
    const at = o.n - (spec.fan.n - 1) / 2;
    o.vx = spec.vx * o.dir + at * spec.fan.dx;
    o.vy = spec.vy + at * spec.fan.dy;
  }
  if (o.kind === 'orbit') {
    // For orbiting shots the velocity holds the spoke, turned a little every tick.
    const spokes = [[1, 0], [-0.5, 0.866], [-0.5, -0.866]] as const;
    [o.vx, o.vy] = spokes[o.n % 3]!;
  }
}

const laneOf = (o: Shot, spec: ShotSpec): number => spec.lanes?.[o.n % spec.lanes.length] ?? 0;

function burst(s: State, o: Shot, spec: ShotSpec, y: number, ev: Ev[]): void {
  const r = spec.blast! * (0.6 + 0.4 * o.pw);
  ev.push({ t: 'burst', x: o.x, y, r, kind: o.kind });
  blast(s, o.x, y, r, o.owner, spec.dmg * o.pw, spec.kb, spec.ks, s.fighters[o.owner]?.team ?? -2, ev, { ...effectsOf(spec), noEnergy: !!spec.ult });
}

const effectsOf = (spec: ShotSpec): Extra => ({
  slow: spec.slow ?? 0, burn: spec.burn ?? 0, root: spec.root ?? 0, ice: spec.ice ?? 0,
});

/** Moves one shot. Returns false when it is gone. */
function moveShot(s: State, o: Shot, spec: ShotSpec, owner: Fighter | undefined, ev: Ev[]): boolean {
  const py = o.y;
  if (spec.follow) {
    if (!owner || !isUp(owner)) return false;
    if (o.kind === 'orbit') {
      const [x, y] = [o.vx, o.vy];
      o.vx = x * 0.99395 - y * 0.10978;
      o.vy = x * 0.10978 + y * 0.99395;
      o.x = owner.x + o.vx * 82;
      o.y = owner.y - 44 + o.vy * 62;
    } else {
      if (owner.act !== ATTACK) return false; // the beam ends with its move
      o.dir = owner.face;
      o.x = owner.x + o.dir * (spec.box![0] + 34);
      o.y = owner.y - 50 * scaleOf(owner);
    }
    return true;
  }
  if (spec.haunt) {
    // Hangs over the nearest opponent and trails after them.
    const g = owner ? s.fighters[nearestFoe(s, o.owner)] : undefined;
    if (g) {
      o.x += clamp(g.x - o.x, -spec.haunt, spec.haunt);
      o.y += clamp(g.y - 200 - o.y, -4, 4);
    }
    return true;
  }
  if (spec.fall && o.age === spec.arm) o.vy = spec.fall;
  if (spec.back) o.vx -= o.dir * spec.back;
  if (spec.drag) o.vx *= spec.drag;
  if (spec.seek) seek(s, o, owner?.team ?? -1, spec.seek);
  o.vy += spec.g;
  o.x += o.vx;
  o.y += o.vy;

  if (o.y > BLAST.bottom || Math.abs(o.x) > BLAST.x + 60) return false;
  if (spec.back && o.age > 24 && owner && isUp(owner) && inBody(owner, o.x, o.y, spec.r)) return false;

  if (spec.crawl) {
    // Hugs the ground and ends with it.
    const half = spec.box?.[1] ?? spec.r;
    let top = Infinity;
    for (const p of s.plats) if (o.x >= p.x0 && o.x <= p.x1 && Math.abs(p.y - half - o.y) < 46) top = Math.min(top, p.y);
    if (top === Infinity) return false;
    o.y = top - half;
    return true;
  }
  if (spec.fall && o.vy > 0) {
    const top = groundAt(s, o.x, -120, true) - 30;
    if (o.y >= top) {
      burst(s, o, spec, top, ev);
      return false;
    }
  }
  if (spec.at === 'edge') {
    // Runs over hill and dale; pits are jumped at the same height.
    const want = groundAt(s, o.x, -200, true) - (spec.box?.[1] ?? spec.r) - laneOf(o, spec);
    if (s.plats.some((p) => p.h > 0 && o.x >= p.x0 && o.x <= p.x1)) o.y += clamp(want - o.y, -16, 9);
  }
  if (spec.through) return true;
  for (const p of s.plats) {
    if (spec.g <= 0 || o.vy < 0 || o.x < p.x0 || o.x > p.x1) continue;
    const r = spec.stick ? Math.min(16, spec.r) : spec.r;
    if (py + r > p.y - p.vy + 6 || o.y + r < p.y) continue;
    o.y = p.y - r;
    if (spec.stick) {
      o.vx = p.vx;
      o.vy = 0;
    } else if (spec.walk) {
      o.vx = spec.vx * o.dir;
      o.vy = o.age % 22 === 0 ? -5 : 0;
    } else if (spec.bounce) {
      o.vy = o.vy > 3 ? -o.vy * 0.6 : 0;
      o.vx *= spec.pop ? 0.7 : 1;
    } else if (spec.blast) {
      burst(s, o, spec, p.y - 20, ev);
      return false;
    } else {
      ev.push({ t: 'splat', x: o.x, y: p.y });
      return false;
    }
  }
  return true;
}

/** Does the shot touch this body? Rectangles for beams and columns, circles for the rest. */
function touches(o: Shot, spec: ShotSpec, v: Fighter): boolean {
  if (!spec.box) return inBody(v, o.x, o.y, spec.r * (0.6 + 0.4 * o.pw)); // charged shots are bigger
  const k = scaleOf(v);
  return Math.abs(v.x - o.x) < spec.box[0] + HALF_W * k && Math.abs(v.y - (HEIGHT * k) / 2 - o.y) < spec.box[1] + (HEIGHT * k) / 2;
}

function stepShots(s: State, ev: Ev[]): void {
  const flying = s.shots;
  s.shots = []; // a blast may open crates; nothing adds shots while we filter
  s.shots = flying.filter((o) => {
    const spec = SHOTS[o.kind];
    const owner = s.fighters[o.owner];
    if (++o.age < 0) return true;
    if (o.age === 0) appear(s, o, spec);
    if (o.age > spec.life) {
      if (spec.pop) burst(s, o, spec, o.y, ev);
      return false;
    }
    if (!moveShot(s, o, spec, owner, ev)) return false;
    if (o.age < (spec.arm ?? 0)) return true;

    const size = spec.box ?? [spec.r, spec.r];
    for (const c of s.crates) {
      if (Math.abs(c.x - o.x) >= CRATE_R + size[0] || Math.abs(c.y - CRATE_R - o.y) >= CRATE_R + size[1]) continue;
      if (spec.stick) continue;
      openCrate(s, c, o.owner, ev);
      if (!spec.every) return false;
    }
    for (let to = 0; to < s.fighters.length; to++) {
      const v = s.fighters[to]!;
      if (v.team === owner?.team || !isUp(v) || isSafe(v) || o.age < (o.next[to] ?? 0) || !touches(o, spec, v)) continue;
      const back = v.act === ATTACK ? moveOf(v).reflect : undefined;
      const turned = v.mirrorT > 0 || (!!back && v.af >= back[0] && v.af <= back[1]);
      if (turned && !spec.follow && !spec.blast && !spec.box) {
        // Straight back to the sender, who now has to dodge it.
        o.owner = to;
        o.vx = -o.vx;
        o.vy = -Math.abs(o.vy) * 0.4;
        o.dir = -o.dir;
        o.next = [];
        ev.push({ t: 'reflect', x: o.x, y: o.y, who: to });
        return true;
      }
      if (spec.blast && !spec.every) {
        burst(s, o, spec, o.y, ev);
        return false;
      }
      const last = o.kind === 'beam' && o.age > spec.life - 12; // the beam ends with a shove
      const side = spec.follow && o.kind === 'orbit' ? (v.x >= owner!.x ? 1 : -1) : o.vx > 0 ? 1 : o.vx < 0 ? -1 : o.dir;
      strike(
        s, o.owner, to, (last ? 12 : spec.dmg) * o.pw, last ? 11 : spec.kb, last ? 11 : spec.ks,
        side * (spec.up ? 0.12 : 0.85), spec.up ? -1 : o.kind === 'beam' && !last ? -0.12 : -0.55, ev,
        { ...effectsOf(spec), noEnergy: !!spec.ult },
      );
      if (!spec.follow) ev.push({ t: 'splat', x: o.x, y: o.y });
      if (!spec.every) return false;
      o.next[to] = last ? 1e9 : o.age + spec.every;
    }
    return true;
  });
}

function seek(s: State, o: { x: number; y: number; vx: number; vy: number }, team: number, pull: number): void {
  let best: Fighter | null = null;
  let near = Infinity;
  for (const v of s.fighters) {
    if (v.team === team || !isUp(v)) continue;
    const d = Math.abs(v.x - o.x) + Math.abs(v.y - 44 - o.y);
    if (d < near) {
      near = d;
      best = v;
    }
  }
  if (best) {
    const dx = best.x - o.x;
    const dy = best.y - 44 - o.y;
    const n = Math.sqrt(dx * dx + dy * dy) || 1;
    o.vx += (dx / n) * pull;
    o.vy += (dy / n) * pull;
  }
  o.vx *= 0.955;
  o.vy *= 0.955;
}

// ---------------------------------------------------------------- crates and items

const surfaceBelow = (s: State, x: number, from: number, to: number): number =>
  s.plats.findIndex((p) => x >= p.x0 && x <= p.x1 && from <= p.y - p.vy + 0.01 && to >= p.y);

/** Things lying on a platform move with it, and fall when it slides away. */
function ride(s: State, o: { x: number; y: number; on: number }): void {
  if (o.on < 0) return;
  const p = s.plats[o.on]!;
  o.x += p.vx;
  o.y = p.y;
}

function dropCrate(s: State, y: number): void {
  if (s.crates.length >= MAX_CRATES) return;
  let p = s.plats[Math.floor(random(s) * s.plats.length)]!;
  if (p.vx || p.vy) p = s.plats[Math.floor(random(s) * s.plats.length)]!; // it may drift away meanwhile
  const x = p.x0 + 45 + random(s) * (p.x1 - p.x0 - 90);
  const luck = random(s);
  s.crates.push({ id: s.nextId++, kind: luck < 0.12 ? 1 : luck < 0.26 ? 2 : 0, x, y, vy: 0, on: -1, age: 0 });
}

function stepCrates(s: State, ev: Ev[]): void {
  if (s.phase === FIGHT && s.rules.crates > 0 && --s.crateT <= 0) {
    const lots = s.rules.crates > 1;
    s.crateT = Math.floor((230 + random(s) * 200) * (s.fighters.length > 2 ? 0.85 : 1) * (lots ? 0.45 : 1));
    if (s.crates.length < (lots ? 5 : 2)) dropCrate(s, -760);
  }
  s.crates = s.crates.filter((c) => {
    if (c.age < 0) return false; // opened this tick
    c.age++;
    ride(s, c);
    if (c.kind === 2 && c.on >= 0) scurry(s, c);
    if (c.on < 0) {
      const py = c.y;
      c.vy = Math.min(5.5, c.vy + 0.25);
      c.y += c.vy;
      const n = surfaceBelow(s, c.x, py, c.y);
      if (n >= 0) {
        c.on = n;
        c.y = s.plats[n]!.y;
        ev.push({ t: 'crateland', x: c.x, y: c.y });
      }
    }
    if (c.age > CRATE_LIFE) ev.push({ t: 'poof', x: c.x, y: c.y - CRATE_R });
    return c.age <= CRATE_LIFE && c.y < BLAST.bottom;
  });
}

/** A crate on legs runs from whoever comes close, but not over the edge. */
function scurry(s: State, c: Crate): void {
  let near = 280;
  let from = 0;
  for (const f of s.fighters) {
    const d = Math.abs(f.x - c.x);
    if (!isUp(f) || Math.abs(f.y - c.y) > 120 || d >= near) continue;
    near = d;
    from = f.x < c.x ? 1 : -1;
  }
  const p = s.plats[c.on]!;
  c.x = clamp(c.x + from * 5, p.x0 + 34, p.x1 - 34);
}

/**
 * How often each item comes up here. Where everybody fights for themselves, players know each
 * other only by their characters, so nothing that trades or changes characters turns up.
 */
function chances(s: State): readonly number[] {
  const sides = new Set(s.fighters.map((f) => f.team)).size;
  return sides > 2 ? ITEM_WEIGHTS.map((w, kind) => (kind === MASK || kind === MORPH ? 0 : w)) : ITEM_WEIGHTS;
}

function openCrate(s: State, c: Crate, by: number, ev: Ev[]): void {
  if (c.age < 0) return;
  c.age = -1;
  const opener = s.fighters[by];
  if (opener) opener.opened++;
  ev.push({ t: 'crate', x: c.x, y: c.y - CRATE_R });
  const count = c.kind === 1 ? 3 : c.kind === 2 ? 2 : 1;
  const weights = chances(s);
  for (let n = 0; n < count; n++) {
    let roll = random(s) * weights.reduce((a, b) => a + b, 0);
    let kind = 0;
    while (kind < weights.length - 1 && (roll -= weights[kind]!) > 0) kind++;
    if (weights[kind] === 0) kind = TEA; // only when the throw lands exactly on the edge
    if (kind === KNIFE && mapDef(arena(s), s.yard).ground) kind = TICKET; // only the cake can be cut
    const vx = (random(s) - 0.5) * 3 + (n - (count - 1) / 2) * 3.4;
    s.items.push({ id: s.nextId++, kind, x: c.x, y: c.y - 10, vx, vy: -9 - n * 0.7, on: -1, age: 0 });
  }
}

function stepItems(s: State, ev: Ev[]): void {
  s.items = s.items.filter((it) => {
    it.age++;
    ride(s, it);
    if (it.on < 0) {
      const py = it.y;
      it.vy = Math.min(11, it.vy + 0.45);
      it.x += it.vx;
      it.y += it.vy;
      const n = it.vy > 0 ? surfaceBelow(s, it.x, py, it.y) : -1;
      if (n >= 0) {
        it.on = n;
        it.y = s.plats[n]!.y;
      }
    }
    if (it.kind === DURIAN) {
      if (it.age < DURIAN_FUSE) return true;
      blast(s, it.x, it.y - 24, DURIAN_RADIUS, s.fighters.length, 16, 11, 9, -1, ev);
      return false;
    }
    if (it.age > 14) {
      for (let i = 0; i < s.fighters.length; i++) {
        const f = s.fighters[i]!;
        if (!isUp(f) || f.act === STUN || !inBody(f, it.x, it.y - 22, 26)) continue;
        pick(s, i, it, ev);
        ev.push({ t: 'pick', x: it.x, y: it.y - 24, who: i, kind: it.kind });
        return false;
      }
    }
    if (it.age > ITEM_LIFE) ev.push({ t: 'poof', x: it.x, y: it.y - 20 });
    return it.age <= ITEM_LIFE && it.y < BLAST.bottom;
  });
}

const arm = (f: Fighter, weapon: number): void => {
  f.weapon = weapon;
  f.hammer = WEAPON_USES[weapon]!;
};

/** Turns into another character for the rest of the match. Lives and damage stay. */
function become(s: State, i: number, ev: Ev[]): void {
  const f = s.fighters[i]!;
  const others = (Object.keys(CHARS) as CharId[]).filter((id) => !s.fighters.some((g) => g.char === id));
  f.char = others[Math.floor(random(s) * others.length)] ?? f.char;
  f.act = FREE;
  f.jumps = CHARS[f.char].airJumps;
  f.skillCd = f.rec = 0;
  f.inv = Math.max(f.inv, 30);
  ev.push({ t: 'morph', x: f.x, y: f.y, who: i });
}

/**
 * Two players trade characters for good: position, damage, lives and all. What belongs to the
 * player stays: side, statistics, and the keys they are holding.
 */
function trade(s: State, i: number, j: number): void {
  const [a, b] = [s.fighters[i]!, s.fighters[j]!];
  const swapped = (to: Fighter, body: Fighter): Fighter => ({
    ...body, team: to.team, kos: to.kos, dealt: to.dealt, opened: to.opened, prev: to.prev, emote: to.emote, emoteT: to.emoteT,
    last: body.last === i ? j : body.last === j ? i : body.last, inv: Math.max(body.inv, 24),
  });
  s.fighters[i] = swapped(a, b);
  s.fighters[j] = swapped(b, a);
  for (const o of s.shots) if (SHOTS[o.kind].follow) o.owner = o.owner === i ? j : o.owner === j ? i : o.owner;
  s.swapT = SWAP_TICKS;
  s.swapA = i;
  s.swapB = j;
}

function pick(s: State, i: number, it: Item, ev: Ev[]): void {
  const f = s.fighters[i]!;
  const foes = s.fighters.filter((g) => g.team !== f.team && isUp(g));
  switch (it.kind) {
    case HAMMER: arm(f, 0); break;
    case PAN: arm(f, 1); break;
    case ROD: arm(f, 2); break;
    case GUN: arm(f, 3); break;
    case BALLOON: f.balloonT = BALLOON_TICKS; break;
    case CHARM: f.charm = 1; break;
    case CRACKER: f.crackT = CRACK_TICKS; break;
    case ENERGY: f.energy = ENERGY_FULL; break;
    case ICECREAM: {
      const g = s.fighters[nearestFoe(s, i)];
      if (!g || g.boss) break;
      g.iceT = ICE_TICKS;
      g.act = FREE;
      g.vx = g.stun = 0;
      ev.push({ t: 'freeze', x: g.x, y: g.y, who: s.fighters.indexOf(g) });
      break;
    }
    case SWITCH: {
      const g = s.fighters[nearestFoe(s, i)];
      if (!g) break;
      [f.x, g.x] = [g.x, f.x];
      [f.y, g.y] = [g.y, f.y];
      [f.on, g.on] = [g.on, f.on];
      f.inv = Math.max(f.inv, 20);
      ev.push({ t: 'switch', x: f.x, y: f.y, who: i });
      break;
    }
    case MORPH: become(s, i, ev); break;
    case TEA: f.dmg = Math.max(0, f.dmg - 35); break;
    case CHILI: f.chiliT = BUFF_TICKS; break;
    case BUN: f.bunT = BUFF_TICKS; f.tinyT = 0; break;
    case MIX: f.mixT = MIX_TICKS; f.mixK = random(s) < 0.5 ? 1 : 2; break;
    case MASK: {
      const g = nearestFoe(s, i);
      if (g < 0) break;
      if (f.boss || s.fighters[g]!.boss) become(s, i, ev); // nobody gets to be the giant
      else {
        trade(s, i, g);
        ev.push({ t: 'swap' });
      }
      break;
    }
    case BOMB: f.bombT = BOMB_TICKS; break;
    case KNIFE:
      s.splitT = SPLIT_TICKS;
      ev.push({ t: 'cut' });
      break;
    case TICKET: {
      const to = ticketTo(s, it);
      // From wherever we really are, should a change still be under way.
      s.mapFrom = arena(s);
      s.map = to;
      s.mapK = 0;
      ev.push({ t: 'map', to: s.map });
      break;
    }
    case LIXI: for (let n = 0; n < 4; n++) dropCrate(s, -620 - n * 110); break;
    case BAND: {
      const g = nearestFoe(s, i);
      if (g < 0) break;
      s.bandT = BAND_TICKS;
      s.bandA = i;
      s.bandB = g;
      break;
    }
    case LEMON: for (const g of foes) { g.tinyT = TINY_TICKS; g.bunT = 0; } break;
    case SPEAKER: for (const g of foes) g.danceT = DANCE_TICKS; break;
    case OIL: s.oilT = OIL_TICKS; break;
    case MAGNET: f.magnetT = MAGNET_TICKS; break;
    case MIRROR: f.mirrorT = MIRROR_TICKS; break;
    case MARBLES: cast(s, i, { kind: 'marble', n: 16, gap: 7 }, ev); break;
    case ROOSTER:
      ev.push({ t: 'crow', x: f.x, y: f.y, who: i });
      s.fighters.forEach((g, to) => {
        if (foes.includes(g) && !isSafe(g)) strike(s, i, to, 5, 9, 0, 0, -1, ev);
      });
      break;
    case TAPE: s.partyT = PARTY_TICKS; s.dragT = 0; break;
    case VINYL:
      s.dragT = DRAG_TICKS;
      s.partyT = 0;
      for (const g of foes) g.slowT = DRAG_TICKS;
      break;
  }
}

// ---------------------------------------------------------------- lives

function checkBlast(s: State, ev: Ev[]): void {
  s.fighters.forEach((f, i) => {
    if (!isUp(f)) return;
    // Going out through the top only counts while being launched.
    const high = f.y < BLAST.top && f.act === STUN;
    if (Math.abs(f.x) < BLAST.x && f.y < BLAST.bottom && !high) return;
    if (s.phase === OVER) {
      if (f.team === s.winner) respawn(s, i, ev); // the winner never dies during the celebration
      return;
    }
    if (f.charm) {
      // The charm pulls them back, just this once.
      f.charm = 0;
      dropIn(s, i, 90);
      ev.push({ t: 'charm', x: f.x, y: f.y, who: i });
      return;
    }
    const by = f.last;
    if (by >= 0) s.fighters[by]!.kos++;
    ev.push({
      t: 'ko', x: clamp(f.x, -BLAST.x, BLAST.x), y: clamp(f.y, BLAST.top, BLAST.bottom), who: i, by,
    });
    if (!s.rules.endless) f.lives--;
    f.act = f.lives > 0 ? DEAD : OUT;
    f.af = f.vx = f.vy = f.stop = f.stun = 0;
    clearBuffs(f);
    if (i === s.bandA || i === s.bandB) s.bandT = 0;
    f.last = -1;
    f.on = -1;
  });
}

function checkWinner(s: State, ev: Ev[]): void {
  const alive = new Set(s.fighters.filter((f) => f.lives > 0).map((f) => f.team));
  if (alive.size > 1) return;
  s.phase = OVER;
  s.phaseT = 0;
  s.winner = alive.size ? [...alive][0]! : -1;
  ev.push({ t: 'over' });
}
