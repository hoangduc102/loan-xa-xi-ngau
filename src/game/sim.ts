// The whole rulebook. `step` advances the match by one tick (1/60 s).
//
// It is a pure function of (state, inputs): no clock, no Math.random, no DOM. The same
// inputs always give the same match, which keeps it testable and lets an online mode
// replay or roll back ticks later without touching these rules.

import {
  BAND_LENGTH, BAND_TICKS, EVENT_WARNING, MIRROR_TICKS, WIND_TICKS, BLAST, BOMB_RADIUS, BOMB_TICKS, BUFF_TICKS, BUN_SCALE, CHARS, DANCE_TICKS, DRAG_TICKS,
  DURIAN_FUSE, DURIAN_RADIUS, ENERGY_FULL, HALF_W, HAMMER_MOVE, HAMMER_USES, HEIGHT, ITEM_WEIGHTS, LAYOUTS, LIVES,
  MAGNET_TICKS, MAP_TICKS, MIX_TICKS, MOON_GRAVITY, OIL_TICKS, PARTY_TICKS, PLATS, SHOTS, SKILL_COOLDOWN, SPLIT_GAP,
  SPLIT_TICKS, SWAP_TICKS, TINY_SCALE, TINY_TICKS, ULT_FREEZE, type Hit, type Move, type ShotSpec,
} from './data.ts';
import {
  ATK, ATTACK, BAND, BOMB, BUN, CHILI, DEAD, DODGE, DODGING, DOWN, DURIAN, FIGHT, FREE, HAMMER, JUMP, KNIFE, LEFT, LEMON,
  LIXI, MAGNET, MARBLES, MASK, MIRROR, MIX, OIL, ROOSTER, OUT, OVER, READY, RIGHT, SKILL, SPC, SPEAKER, STUN, TAPE, TEA, TICKET, ULT, UP, VINYL,
  type Crate, type Ev, type Fighter, type Item, type Plat, type Shot, type ShotKind, type Slot, type State,
} from './types.ts';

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
const MAX_CRATES = 6;
const ACTIONS = ATK | SPC | DODGE | JUMP | SKILL | ULT;
const MAIN = PLATS[0]!;
/** Eight directions for volleys. Written out: Math.sin may differ between browsers. */
const RING = [[1, 0], [0.7071, -0.7071], [0, -1], [-0.7071, -0.7071], [-1, 0], [-0.7071, 0.7071], [0, 1], [0.7071, 0.7071]] as const;
/** Starting places from left to right; the first half of the fighters stands on the left. */
const SPAWN_X: Record<number, readonly number[]> = { 2: [-300, 300], 3: [-380, 0, 380], 4: [-440, -230, 230, 440] };
const spawnX = (i: number, count: number): number => SPAWN_X[count]?.[i] ?? 0;

export function createState(slots: Slot[], seed: number, map = 0): State {
  return {
    tick: 0,
    rng: seed >>> 0,
    nextId: 1,
    phase: READY,
    phaseT: 0,
    winner: -1,
    crateT: 200,
    plats: startPlats(map),
    map,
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
    eventT: 1300,
    windT: 0,
    windX: 1,
    fighters: slots.map((s, i) => newFighter(s, spawnX(i, slots.length))),
    shots: [],
    crates: [],
    items: [],
  };
}

function newFighter(s: Slot, x: number): Fighter {
  return {
    char: s.char, team: s.team, x, y: 0, vx: 0, vy: 0, face: x < 0 ? 1 : -1, on: 0,
    jumps: CHARS[s.char].airJumps, coyote: 0, hop: 0, fast: 0, drop: 0, downT: 0, rec: 0, airDodge: 0,
    act: FREE, af: 0, move: 0, mask: 0, stun: 0, combo: 0, stop: 0, inv: 0, dodgeCd: 0,
    prev: 0, buf: 0, bufT: 0, dmg: 0, lives: LIVES, hammer: 0, chiliT: 0, bunT: 0,
    energy: 0, skillCd: 0, mixT: 0, mixK: 1, bombT: 0, danceT: 0, tinyT: 0, slowT: 0, magnetT: 0, mirrorT: 0, last: -1, lastT: 0,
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
  };
}

export function moveOf(f: Fighter): Move {
  const c = CHARS[f.char];
  if (f.move === HAMMER_INDEX) return HAMMER_MOVE;
  return f.move === SKILL_INDEX ? c.skill : f.move === ULT_INDEX ? c.ult : c.moves[f.move]!;
}
export const scaleOf = (f: Fighter): number =>
  CHARS[f.char].size * (f.bunT > 0 ? BUN_SCALE : 1) * (f.tinyT > 0 ? TINY_SCALE : 1);
/** Whose body player `i` is steering: their own, unless the mask has swapped them. */
export const bodyOf = (s: State, i: number): number =>
  s.swapT <= 0 ? i : i === s.swapA ? s.swapB : i === s.swapB ? s.swapA : i;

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
    s.ultT--;
    return;
  }
  stepPlats(s, ev);
  if (s.oilT > 0) s.oilT--;
  if (s.partyT > 0) s.partyT--;
  if (s.dragT > 0) s.dragT--;
  if (s.swapT > 0 && --s.swapT === 0) ev.push({ t: 'unswap' });
  if (s.bandT > 0) s.bandT--;
  if (s.windT > 0) s.windT--;
  if (s.phase === FIGHT && --s.eventT <= 0) surprise(s, ev);

  for (let i = 0; i < s.fighters.length; i++) {
    const f = s.fighters[i]!;
    let inp = s.phase === FIGHT ? (inputs[bodyOf(s, i)] ?? 0) : 0;
    if (f.mixT > 0) inp = scramble(inp, f.mixK);
    if (f.danceT > 0) inp = 0;
    stepFighter(s, i, inp, ev);
  }
  stepBombs(s, ev);
  pushApart(s);
  stepShots(s, ev);
  stepCrates(s, ev);
  stepItems(s, ev);
  resolveAttacks(s, ev);
  checkBlast(s, ev);
  if (s.phase === FIGHT) checkWinner(s, ev);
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

function startPlats(map: number): Plat[] {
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

function movePlat(p: Plat, x0: number, y: number): void {
  p.vx = x0 - p.x0;
  p.vy = y - p.y;
  p.x0 += p.vx;
  p.x1 += p.vx;
  p.y = y;
}

function stepPlats(s: State, ev: Ev[]): void {
  if (s.mapK < 1) s.mapK = Math.min(1, s.mapK + 1 / MAP_TICKS);
  const k = ease(s.mapK);
  for (let i = 1; i < PLATS.length; i++) {
    const [ax, ay] = LAYOUTS[s.mapFrom]![i - 1]!;
    const [bx, by] = LAYOUTS[s.map]![i - 1]!;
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

/** Now and then the village itself joins the fight. */
function surprise(s: State, ev: Ev[]): void {
  s.eventT = 1500 + Math.floor(random(s) * 900);
  const dir = random(s) < 0.5 ? 1 : -1;
  if (random(s) < 0.5) {
    s.shots.push({
      id: s.nextId++, kind: 'buffalo', owner: s.fighters.length, x: 0, y: 0, vx: 0, vy: 0, dir, age: -EVENT_WARNING, n: 0, next: [],
    });
    ev.push({ t: 'warn', what: 'buffalo', dir });
  } else {
    s.windX = dir;
    s.windT = WIND_TICKS + EVENT_WARNING;
    ev.push({ t: 'warn', what: 'wind', dir });
  }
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

  if (f.skillCd > 0) f.skillCd--;
  if (s.phase === FIGHT) f.energy = Math.min(ENERGY_FULL, f.energy + 0.025);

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
  if (f.lastT > 0 && --f.lastT === 0) f.last = -1;

  const dir = (inp & RIGHT ? 1 : 0) - (inp & LEFT ? 1 : 0);

  if (f.act === FREE) startAction(s, i, inp, dir, ev);

  const moon = (s.map === 2 ? s.mapK : s.mapFrom === 2 ? 1 - s.mapK : 0) * (1 - MOON_GRAVITY);
  let gravity = GRAVITY * c.gravity;
  switch (f.act) {
    case FREE: walk(s, f, inp, pressed, dir); break;
    case ATTACK: gravity *= attack(s, i, dir, ev); break;
    case DODGING: gravity = dodge(f); break;
    case STUN:
      gravity = STUN_GRAVITY;
      f.vx = f.vx * (f.on >= 0 ? (s.oilT > 0 ? 0.985 : 0.9) : 0.982) + dir * 0.16;
      if (--f.stun <= 0) {
        f.act = FREE;
        f.combo = 0;
      }
      break;
  }

  gravity *= 1 - moon;
  const drift = pulls(s, i);
  if (f.on < 0) {
    // Letting go of jump early gives a short hop.
    if (f.hop && f.vy < -5 && !(inp & JUMP)) gravity += 0.9;
    const top = f.fast ? FAST_FALL : f.act === STUN ? 22 : MAX_FALL;
    if (f.vy < top) f.vy = Math.min(top, f.vy + gravity);
  }
  moveBody(s, f, i, drift, ev);
}

/** Sideways drag from magnets and the rubber band. The band also lifts and drops. */
function pulls(s: State, i: number): number {
  const f = s.fighters[i]!;
  // The gust needs its warning time to build up.
  let drift = s.windT > 0 && s.windT < WIND_TICKS ? s.windX * (f.on >= 0 ? 2.6 : 3.4) : 0;
  if (f.act !== DODGING) {
    for (const g of s.fighters) {
      if (g.magnetT <= 0 || g.team === f.team || !isUp(g)) continue;
      const gap = g.x - f.x;
      if (Math.abs(gap) > 66 && Math.abs(gap) < 1100) drift += gap > 0 ? 3.4 : -3.4;
    }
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
  if (f.buf & ULT && f.energy >= ENERGY_FULL) {
    f.energy = 0;
    beginMove(f, ULT_INDEX, dir);
    f.vx = 0;
    f.inv = Math.max(f.inv, 20);
    s.ultT = ULT_FREEZE;
    s.ultBy = i;
    ev.push({ t: 'ult', x: f.x, y: f.y, who: i, char: f.char });
    return;
  }
  if (f.buf & SKILL && f.skillCd === 0) {
    f.skillCd = SKILL_COOLDOWN;
    beginMove(f, SKILL_INDEX, dir);
    ev.push({ t: 'skill', x: f.x, y: f.y, who: i, char: f.char });
    return;
  }
  if (f.buf & (ATK | SPC)) {
    const side = inp & UP ? 2 : inp & DOWN ? 3 : dir ? 1 : 0;
    const heavy = (f.buf & SPC) !== 0;
    const useHammer = !heavy && f.hammer > 0;
    const index = useHammer ? HAMMER_INDEX : side + (heavy ? 4 : 0);
    const m = useHammer ? HAMMER_MOVE : c.moves[index]!;
    f.buf = 0;
    if (!(m.rise && f.rec)) {
      if (useHammer) f.hammer--;
      if (m.rise) f.rec = 1;
      beginMove(f, index, dir);
      return;
    }
  }
  if (f.buf & JUMP) {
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

function beginMove(f: Fighter, index: number, dir: number): void {
  if (dir) f.face = dir;
  f.act = ATTACK;
  f.af = 0;
  f.move = index;
  f.buf = 0;
  f.mask = 0;
  f.hop = 0;
  f.fast = 0;
}

function walk(s: State, f: Fighter, inp: number, pressed: number, dir: number): void {
  const c = CHARS[f.char];
  const speed = c.run * (f.chiliT > 0 ? 1.4 : 1) * (f.bunT > 0 ? 0.9 : 1) * (f.slowT > 0 ? 0.5 : 1) * (s.partyT > 0 ? 1.3 : 1);
  const oily = f.on >= 0 && s.oilT > 0;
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
function attack(s: State, i: number, dir: number, ev: Ev[]): number {
  const f = s.fighters[i]!;
  const m = moveOf(f);
  f.af++;
  if (f.on >= 0) f.vx *= s.oilT > 0 ? 0.975 : 0.9;
  else f.vx = clamp(f.vx + dir * 0.35, -16, 16) * 0.985;

  if (m.push) {
    for (const p of m.push) {
      if (p.f !== f.af) continue;
      if (p.vx !== undefined) f.vx = p.vx * f.face;
      if (p.vy !== undefined) {
        f.vy = p.vy;
        if (p.vy < 0) f.on = -1;
      }
    }
  }
  if (m.blink && f.af === m.blink.f) f.x += m.blink.dist * f.face;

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
      if (f.y > 120) f.act = FREE; // missed the stage: give control back
    }
  }

  if (m.cast && f.af === m.cast.f) cast(s, i, m.cast, ev);
  const first = m.hits[0]?.a ?? m.shot?.f ?? m.cast?.f ?? 0;
  if (f.af === Math.max(1, first - 2)) ev.push({ t: 'swing', x: f.x, y: f.y, who: i, heavy: !!m.heavy });
  if (m.shot && f.af === m.shot.f) shoot(s, i, m, ev);
  if (f.af >= m.total) f.act = FREE;

  // Ground lunges keep their height; everything else falls normally.
  return m.push && !m.rise && !m.dive && f.af <= (m.hits[0]?.b ?? 0) ? 0.35 : 1;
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
  f.act = FREE;
  f.x = spawnX(i, s.fighters.length) * 0.6;
  f.y = -430;
  f.vx = f.vy = f.dmg = f.stun = f.stop = f.combo = f.buf = f.bufT = f.af = 0;
  f.rec = f.airDodge = f.fast = f.drop = f.hop = 0;
  clearBuffs(f);
  f.on = -1;
  f.jumps = CHARS[f.char].airJumps;
  f.face = f.x < 0 ? 1 : -1;
  f.inv = 130;
  ev.push({ t: 'respawn', x: f.x, y: f.y, who: i });
}

function clearBuffs(f: Fighter): void {
  f.hammer = f.chiliT = f.bunT = f.mixT = f.bombT = f.danceT = f.tinyT = f.slowT = f.magnetT = f.mirrorT = 0;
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
    if (carries(p, f.x)) return;
    // Step over onto a floor at the same height: the other half of the slab.
    const next = s.plats.findIndex((q) => Math.abs(q.y - p.y) < 1 && carries(q, f.x));
    if (next >= 0) {
      f.on = next;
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
    if (f.y - p.y < 36 && f.vy > -8 && f.act !== STUN) {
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
        landed.push({ by, to, h, x, y, k: f.bunT > 0 ? 1.25 : 1 });
      });
      for (const c of s.crates) {
        if (Math.abs(c.x - x) < r + CRATE_R && Math.abs(c.y - CRATE_R - y) < r + CRATE_R) openCrate(s, c, by, ev);
      }
    }
  });
  for (const l of landed) {
    const f = s.fighters[l.by]!;
    const v = s.fighters[l.to]!;
    const side = l.h.out && v.x !== f.x ? (v.x > f.x ? 1 : -1) : f.face;
    strike(s, l.by, l.to, l.h.dmg * l.k, l.h.kb * l.k, l.h.ks * l.k, l.h.dx * side, l.h.dy, ev);
  }
}

function strike(
  s: State, by: number, to: number, dmg: number, kb: number, ks: number, dx: number, dy: number, ev: Ev[],
  noEnergy = false,
): void {
  const v = s.fighters[to]!;
  const a = s.fighters[by];
  const m = v.act === ATTACK ? moveOf(v) : null;
  const armored = !!m?.armor && v.af >= m.armor[0] && v.af <= m.armor[1];

  v.dmg = Math.min(999, v.dmg + dmg);
  const k = ((kb + (ks * 1.6 * v.dmg) / 100) / CHARS[v.char].weight) * (v.bunT > 0 ? 0.66 : 1) * (v.tinyT > 0 ? 1.3 : 1);
  v.danceT = 0;
  v.energy = Math.min(ENERGY_FULL, v.energy + dmg * 0.7);
  const stop = Math.min(13, 3 + Math.round(dmg * 0.6));
  v.stop = stop;
  if (a && by !== to) {
    a.dealt += dmg;
    if (!noEnergy) a.energy = Math.min(ENERGY_FULL, a.energy + dmg * 1.15);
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
  ev.push({ t: 'hit', x: v.x, y: midY, k: armored ? 0 : k, dx, dy, by, to });
  if (armored) return;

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
  noEnergy = false,
): void {
  if (team < 0) ev.push({ t: 'boom', x, y, cake: r === BOMB_RADIUS });
  s.fighters.forEach((v, to) => {
    if (v.team === team || !isUp(v) || isSafe(v) || !inBody(v, x, y, r)) return;
    strike(s, by, to, dmg, kb, ks, v.x >= x ? 0.7 : -0.7, -0.8, ev, noEnergy);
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
  for (const vy of spread ?? [0]) {
    s.shots.push({
      id: s.nextId++, kind, owner: i, x: f.x + 34 * f.face * k, y: f.y - 46 * k,
      vx: spec.vx * f.face, vy: spec.vy + vy, dir: f.face, age: 0, n: 0, next: [],
    });
  }
  ev.push({ t: 'shoot', x: f.x + 34 * f.face, y: f.y - 46, who: i });
}

/** Queues a volley. Each shot waits for its turn with a negative age. */
function cast(s: State, i: number, c: { kind: ShotKind; n?: number; gap?: number }, ev: Ev[]): void {
  const f = s.fighters[i]!;
  for (let n = 0; n < (c.n ?? 1); n++) {
    s.shots.push({
      id: s.nextId++, kind: c.kind, owner: i, x: f.x, y: f.y - 46, vx: 0, vy: 0, dir: f.face,
      age: -1 - n * (c.gap ?? 0), n, next: [],
    });
  }
  ev.push({ t: 'shoot', x: f.x + 30 * f.face, y: f.y - 46, who: i });
}

/** Puts a cast shot into the world on its first live tick. */
function appear(s: State, o: Shot, spec: ShotSpec): void {
  const f = s.fighters[o.owner]; // missing for surprises, which belong to nobody
  // Volleys share themselves out among several opponents, nearest first.
  const foes = f ? s.fighters.filter((g) => g.team !== f.team && isUp(g)) : [];
  if (f) foes.sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x));
  const foe = foes[o.n % (foes.length || 1)];
  const fx = f?.x ?? 0;
  o.vx = spec.vx * o.dir;
  o.vy = spec.vy;
  o.x = fx + (spec.at ? 0 : 34 * o.dir);
  o.y = (f?.y ?? 0) - 46;
  switch (spec.at) {
    case 'foe': {
      o.x = foe ? foe.x + foe.vx * 6 : fx + 200 * o.dir;
      o.y = foe ? foe.y - 44 : -44;
      if (o.kind === 'geyser') {
        // Rises out of the floor below the target.
        let top = Infinity;
        for (const p of s.plats) if (o.x > p.x0 && o.x < p.x1 && p.y >= (foe?.y ?? 0) - 4) top = Math.min(top, p.y);
        o.y = (top === Infinity ? foe?.y ?? 0 : top) - spec.box![1];
      }
      if (o.kind === 'meteor') o.y = -980;
      break;
    }
    case 'edge':
      o.x = -o.dir * 1290;
      o.y = MAIN.y - spec.r - (o.kind === 'duck' ? [0, 26, 8, 44, 18][o.n % 5]! : 0);
      break;
    case 'sky':
      o.x = foe && o.n % 3 === 0 ? foe.x + (random(s) - 0.5) * 80 : (random(s) - 0.5) * 1700;
      o.y = -880;
      break;
    case 'front':
      o.x = fx + 300 * o.dir;
      o.y = -900;
      break;
  }
  const ring = RING[o.n % 8]!;
  if (o.kind === 'hair' || o.kind === 'spirit') {
    o.vx = ring[0] * spec.vx;
    o.vy = ring[1] * spec.vx;
  } else if (o.kind === 'leaf') {
    o.vx = (o.n - 3) * 3.1;
    o.vy = 7;
  } else if (o.kind === 'orbit') {
    // For orbiting shots the velocity holds the spoke, turned a little every tick.
    const spokes = [[1, 0], [-0.5, 0.866], [-0.5, -0.866]] as const;
    [o.vx, o.vy] = spokes[o.n % 3]!;
  }
}

function burst(s: State, o: Shot, spec: ShotSpec, y: number, ev: Ev[]): void {
  ev.push({ t: 'burst', x: o.x, y, r: spec.blast!, kind: o.kind });
  blast(s, o.x, y, spec.blast!, o.owner, spec.dmg, spec.kb, spec.ks, s.fighters[o.owner]?.team ?? -1, ev, spec.ult);
}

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
  if ((o.kind === 'meteor' || o.kind === 'bigbread') && o.age === spec.arm) o.vy = 32;
  if (spec.back) o.vx -= o.dir * spec.back;
  if (spec.drag) o.vx *= spec.drag;
  if (spec.seek) seek(s, o, owner?.team ?? -1, spec.seek);
  o.vy += spec.g;
  o.x += o.vx;
  o.y += o.vy;

  if (o.y > BLAST.bottom || Math.abs(o.x) > BLAST.x + 60) return false;
  if (spec.back && o.age > 24 && owner && isUp(owner) && inBody(owner, o.x, o.y, spec.r)) return false;

  if (spec.through) {
    if ((o.kind === 'meteor' || o.kind === 'bigbread') && o.y >= MAIN.y - 30) {
      burst(s, o, spec, MAIN.y - 30, ev);
      return false;
    }
    return true;
  }
  for (const p of s.plats) {
    if (spec.g <= 0 || o.vy < 0 || o.x < p.x0 || o.x > p.x1) continue;
    const r = spec.stick ? 16 : spec.r;
    if (py + r > p.y - p.vy + 6 || o.y + r < p.y) continue;
    o.y = p.y - r;
    if (spec.stick) o.vx = o.vy = 0;
    else if (spec.walk) {
      o.vx = spec.vx * o.dir;
      o.vy = o.age % 22 === 0 ? -5 : 0;
    } else if (spec.bounce) o.vy = o.vy > 3 ? -o.vy * 0.6 : 0;
    else {
      ev.push({ t: 'splat', x: o.x, y: p.y });
      return false;
    }
  }
  return true;
}

/** Does the shot touch this body? Rectangles for beams and columns, circles for the rest. */
function touches(o: Shot, spec: ShotSpec, v: Fighter): boolean {
  if (!spec.box) return inBody(v, o.x, o.y, spec.r);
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
      if (o.kind === 'firework') burst(s, o, spec, o.y, ev);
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
      if (v.mirrorT > 0 && !spec.follow && !spec.blast && !spec.box) {
        // Straight back to the sender, who now has to dodge it.
        o.owner = to;
        o.vx = -o.vx;
        o.vy = -Math.abs(o.vy) * 0.4;
        o.dir = -o.dir;
        o.next = [];
        ev.push({ t: 'reflect', x: o.x, y: o.y, who: to });
        return true;
      }
      if (spec.stick && spec.blast) {
        burst(s, o, spec, o.y, ev);
        return false;
      }
      const last = o.kind === 'beam' && o.age > spec.life - 12; // the beam ends with a shove
      const side = spec.follow && o.kind === 'orbit' ? (v.x >= owner!.x ? 1 : -1) : o.vx > 0 ? 1 : o.vx < 0 ? -1 : o.dir;
      strike(
        s, o.owner, to, last ? 12 : spec.dmg, last ? 11 : spec.kb, last ? 11 : spec.ks,
        side * (spec.up ? 0.12 : 0.85), spec.up ? -1 : o.kind === 'beam' && !last ? -0.12 : -0.55, ev, spec.ult,
      );
      if (spec.slow) v.slowT = Math.max(v.slowT, spec.slow);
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
  const p = s.plats[Math.floor(random(s) * s.plats.length)]!;
  const x = p.x0 + 45 + random(s) * (p.x1 - p.x0 - 90);
  s.crates.push({ id: s.nextId++, x, y, vy: 0, on: -1, age: 0 });
}

function stepCrates(s: State, ev: Ev[]): void {
  if (s.phase === FIGHT && --s.crateT <= 0) {
    s.crateT = Math.floor((250 + random(s) * 210) * (s.fighters.length > 2 ? 0.7 : 1));
    if (s.crates.length < 3) dropCrate(s, -760);
  }
  s.crates = s.crates.filter((c) => {
    if (c.age < 0) return false; // opened this tick
    c.age++;
    ride(s, c);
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

function openCrate(s: State, c: Crate, by: number, ev: Ev[]): void {
  if (c.age < 0) return;
  c.age = -1;
  const opener = s.fighters[by];
  if (opener) opener.opened++;
  ev.push({ t: 'crate', x: c.x, y: c.y - CRATE_R });
  let roll = random(s) * ITEM_WEIGHTS.reduce((a, b) => a + b, 0);
  let kind = 0;
  while (kind < ITEM_WEIGHTS.length - 1 && (roll -= ITEM_WEIGHTS[kind]!) > 0) kind++;
  const vx = (random(s) - 0.5) * 3;
  s.items.push({ id: s.nextId++, kind, x: c.x, y: c.y - 10, vx, vy: -9, on: -1, age: 0 });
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

function pick(s: State, i: number, it: Item, ev: Ev[]): void {
  const f = s.fighters[i]!;
  const foes = s.fighters.filter((g) => g.team !== f.team && isUp(g));
  switch (it.kind) {
    case HAMMER: f.hammer = HAMMER_USES; break;
    case TEA: f.dmg = Math.max(0, f.dmg - 35); break;
    case CHILI: f.chiliT = BUFF_TICKS; break;
    case BUN: f.bunT = BUFF_TICKS; f.tinyT = 0; break;
    case MIX: f.mixT = MIX_TICKS; f.mixK = random(s) < 0.5 ? 1 : 2; break;
    case MASK: {
      const g = nearestFoe(s, i);
      if (g < 0) break;
      s.swapT = SWAP_TICKS;
      s.swapA = i;
      s.swapB = g;
      ev.push({ t: 'swap' });
      break;
    }
    case BOMB: f.bombT = BOMB_TICKS; break;
    case KNIFE:
      s.splitT = SPLIT_TICKS;
      ev.push({ t: 'cut' });
      break;
    case TICKET:
      // Finish a change still under way before starting the next one.
      s.mapFrom = s.map;
      s.map = (s.map + 1 + Math.floor(random(s) * 2)) % LAYOUTS.length;
      s.mapK = 0;
      ev.push({ t: 'map', to: s.map });
      break;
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
    const by = f.last;
    if (by >= 0) s.fighters[by]!.kos++;
    ev.push({
      t: 'ko', x: clamp(f.x, -BLAST.x, BLAST.x), y: clamp(f.y, BLAST.top, BLAST.bottom), who: i, by,
    });
    f.lives--;
    f.act = f.lives > 0 ? DEAD : OUT;
    f.af = f.vx = f.vy = f.stop = f.stun = 0;
    clearBuffs(f);
    if (i === s.bandA || i === s.bandB) s.bandT = 0;
    if (s.swapT > 0 && f.lives <= 0 && (i === s.swapA || i === s.swapB)) s.swapT = 1; // nobody steers a ghost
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
