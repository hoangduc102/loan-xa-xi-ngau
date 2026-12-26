// The computer player. It sees the same state a human sees and answers with the same
// buttons, so it can never do anything a player cannot.

import { CHARS, DUO_COST, ENERGY_FULL, HEIGHT, SHOTS, WEAPONS } from './data.ts';
import { YARD } from './maps.ts';
import type { Move } from './moves.ts';
import { AIR_INDEX, arena, canJoin, mateNear, moveOf, nearestFoe, scaleOf, trapAt } from './sim.ts';
import {
  ATK, ATTACK, DEAD, DODGE, DOWN, DURIAN, EMOTE_SHIFT, FIGHT, FREE, JUMP, LEFT, MIX, OUT, RIGHT, SKILL, SPC, STUN, TEA, ULT, UP,
  type CharId, type Fighter, type Plat, type ShotKind, type State,
} from './types.ts';
import { beat, SPIKES, STOVE } from './yard.ts';

export type Level = 0 | 1 | 2;
/** Easy, normal, hard; 3 to 5 the same for giants. -1 is the training dummy, which only stands there. */
export type Brain = Level | -1 | 3 | 4 | 5;

interface Skill {
  think: number; // ticks between decisions
  attack: number; // chance per tick to take an opening
  dodge: number; // chance to answer an incoming attack
  heavy: number; // damage at which it starts fishing for the knock-out
  loot: number; // interest in crates and items
  slip: number; // chance to waste a recovery input
  fumble: number; // chance, once per fall, to get the way back wrong
  rest: number; // ticks of standing back after landing a hit, so that the other one gets a turn
  skill: number; // chance per tick to use the skill when it fits
  ult: number;
  trick: number; // chance per tick to set a trap, drink something, wait for a counter; also follows combos through
}

const SKILLS: readonly Skill[] = [
  { think: 42, attack: 0.015, dodge: 0.03, heavy: 160, loot: 0.35, slip: 0.9, fumble: 0.85, rest: 105, skill: 0.004, ult: 0.005, trick: 0.002 },
  { think: 20, attack: 0.065, dodge: 0.2, heavy: 95, loot: 0.6, slip: 0.5, fumble: 0.35, rest: 36, skill: 0.02, ult: 0.03, trick: 0.006 },
  { think: 7, attack: 0.34, dodge: 0.62, heavy: 60, loot: 0.8, slip: 0, fumble: 0, rest: 0, skill: 0.06, ult: 0.12, trick: 0.014 },
  { think: 40, attack: 0.022, dodge: 0, heavy: 90, loot: 0.1, slip: 0.5, fumble: 0.3, rest: 45, skill: 0.006, ult: 0.01, trick: 0.003 },
  { think: 20, attack: 0.085, dodge: 0, heavy: 65, loot: 0.12, slip: 0.1, fumble: 0.08, rest: 12, skill: 0.025, ult: 0.05, trick: 0.006 },
  { think: 12, attack: 0.17, dodge: 0.1, heavy: 52, loot: 0.15, slip: 0, fumble: 0, rest: 0, skill: 0.05, ult: 0.12, trick: 0.01 },
];

/** What every level leans towards when it is told to go easy on somebody. */
const GENTLE: Skill = { think: 52, attack: 0.008, dodge: 0, heavy: 190, loot: 0.2, slip: 0.95, fumble: 0.96, rest: 150, skill: 0.001, ult: 0.001, trick: 0 };

const blends = new Map<number, Skill>();
/** The skill of a level, `ease` (0 to 1) of the way towards gentle. */
function skillOf(level: number, ease: number): Skill {
  const step = Math.round(Math.max(0, Math.min(1, ease)) * 8);
  const base = SKILLS[level]!;
  if (!step) return base;
  const key = level * 16 + step;
  let mixed = blends.get(key);
  if (!mixed) {
    mixed = Object.fromEntries((Object.keys(base) as (keyof Skill)[]).map((k) => [k, base[k] + (GENTLE[k] - base[k]) * (step / 8)])) as unknown as Skill;
    blends.set(key, mixed);
  }
  return mixed;
}

export interface BotMind {
  wait: number;
  goalAir: boolean; // the goal is somebody in mid-air, who will come down by themselves
  goalX: number;
  goalY: number;
  hold: number; // short random strafe, so it does not stand on top of the target
  seen: boolean; // already reacted to the attack in progress
  hold2: number; // how long to keep charging the current move
  kos: number; // to notice a knock-out worth gloating over
  lives: number;
  say: number; // emote waiting to be sent
  rest: number; // ticks left of standing back
  dealt: number; // to notice a hit that landed
  fall: number; // the way back this time: 0 not falling, 1 as it should be, 2 forgets the rising special, 3 the jumps too
}

export const newMind = (): BotMind => ({ wait: 0, goalAir: false, goalX: 0, goalY: 0, hold: 0, seen: false, hold2: 0, kos: 0, lives: 0, say: 0, rest: 0, dealt: 0, fall: 0 });

/** Where each hit of a move ends up relative to the start of the attack. */
interface Reach { index: number; run: number; f: number; x: number; y: number; r: number; both: boolean; leap: boolean }

function reachOf(m: Move, index: number): Reach[] {
  let speed = 0;
  let run = m.blink ? m.blink.dist : 0; // how far the whole attack carries us
  for (let f = 1; f <= m.total; f++) {
    speed *= 0.9;
    for (const p of m.push ?? []) if (p.f === f && p.vx !== undefined) speed = p.vx;
    run += speed;
  }
  return m.hits.filter((h) => h.dmg > 0).map((h) => {
    let v = 0;
    let x = m.blink ? m.blink.dist : 0;
    for (let f = 1; f <= h.a; f++) {
      v *= 0.9;
      for (const p of m.push ?? []) if (p.f === f && p.vx !== undefined) v = p.vx;
      x += v;
    }
    return { index, run, f: h.a, x: x + h.x, y: h.y, r: h.r, both: h.x === 0 && x === 0, leap: !!m.push?.some((p) => (p.vy ?? 0) < 0) };
  });
}

const REACH = Object.fromEntries(
  Object.values(CHARS).map((c) => [c.id, [
    ...c.moves.flatMap(reachOf), ...Object.entries(c.air ?? {}).flatMap(([n, m]) => reachOf(m!, AIR_INDEX + Number(n))),
  ]]),
) as Record<CharId, Reach[]>;
const WEAPON_REACH = WEAPONS.map((m) => reachOf(m, 0));

/** How far away a shot of this kind is still worth sending, and how level the target must be. */
function rangeOf(kind: ShotKind): { near: number; far: number; tall: number } {
  const o = SHOTS[kind];
  if (o.haunt || o.at === 'foe') return { near: 0, far: 1000, tall: 600 };
  if (o.seek) return { near: 60, far: 620, tall: 300 };
  if (o.follow) return { near: 0, far: 260, tall: 120 };
  if (o.stick) return { near: 0, far: 210, tall: 100 };
  if (o.ring) return { near: 0, far: 170, tall: 110 };
  if (o.vy < -9 || o.vy > 4) return { near: 0, far: 120, tall: 420 }; // goes up, or drops
  const far = o.drag ? o.vx / (1 - o.drag) : Math.abs(o.vx) * o.life * 0.7;
  return { near: 120, far: Math.min(620, far + (o.at === 'front' ? 300 : 0)), tall: 90 + (o.box?.[1] ?? 0) };
}

/** Outer edges of the solid ground. */
const left = (s: State) => Math.min(...s.plats.filter((p) => p.h > 0).map((p) => p.x0));
const right = (s: State) => Math.max(...s.plats.filter((p) => p.h > 0).map((p) => p.x1));

/** `ease`: 0 plays as the level says, 1 goes as easy as it can. */
export function think(s: State, i: number, level: Brain, mind: BotMind, rnd: () => number, ease = 0): number {
  const me = s.fighters[i]!;
  if (level < 0) return 0;
  const skill = skillOf(level, ease);
  const talk = chatter(me, mind, rnd);
  if (s.phase !== FIGHT || me.act === DEAD || me.act === OUT) return talk;
  return talk | act(s, i, me, level, skill, mind, rnd);
}

/** Gloats now and then, sulks after a fall. */
function chatter(me: Fighter, mind: BotMind, rnd: () => number): number {
  if (me.kos > mind.kos && rnd() < 0.35) mind.say = rnd() < 0.5 ? 1 : 3;
  else if (me.lives < mind.lives && rnd() < 0.3) mind.say = rnd() < 0.5 ? 2 : 5;
  mind.kos = me.kos;
  mind.lives = me.lives;
  if (!mind.say || me.emoteT > 40 || me.act === DEAD) return 0;
  const said = mind.say;
  mind.say = 0;
  return said << EMOTE_SHIFT;
}

function act(s: State, i: number, me: Fighter, level: Brain, skill: Skill, mind: BotMind, rnd: () => number): number {
  // A button only counts when it goes down, so let go for a tick between presses.
  const tap = (b: number) => (me.prev & b & (ATK | SPC | DODGE | JUMP) ? 0 : b);

  // The world stands still for a teammate's ultimate: time to jump in.
  if (s.ultT > 0) return canJoin(s, i) && rnd() < skill.ult * 0.8 ? ULT : 0;

  if (me.act === ATTACK) {
    const m = moveOf(me);
    const button = m.heavy ? SPC : ATK;
    const steer = me.face > 0 ? RIGHT : LEFT;
    if (m.charge && me.af <= m.charge.f) {
      if (me.af < 2) mind.hold2 = level > 0 && rnd() < 0.5 ? Math.floor(rnd() * m.charge.max) : 0;
      return me.charge < mind.hold2 ? button : 0;
    }
    if (m.next !== undefined && me.mask && rnd() < skill.attack) return tap(button) | steer;
    if (me.on >= 0) return 0;
  }
  if (me.act === STUN) return me.x > 0 ? LEFT : RIGHT;
  if (me.dealt > mind.dealt && skill.rest) mind.rest = Math.round(skill.rest * (0.6 + rnd() * 0.8));
  mind.dealt = me.dealt;
  const saved = recover(s, me, skill, mind, rnd, tap);
  if (saved >= 0) return saved;
  mind.fall = 0;

  const durian = s.items.find((it) => it.kind === DURIAN && Math.abs(it.x - me.x) < 230 && Math.abs(it.y - me.y) < 230);
  if (durian && level > 0) {
    return away(s, me, durian.x) | (durian.age > 46 && me.dodgeCd === 0 ? tap(DODGE) : 0);
  }

  const foe = s.fighters[nearestFoe(s, i)];
  if (!foe) return 0;

  if (level > 0) {
    const flee = hot(s, me);
    if (flee) return flee > 0 ? RIGHT : LEFT;
  }
  const mate = me.act === FREE && !(me.prev & ULT) && me.energy >= DUO_COST ? s.fighters[mateNear(s, i)] : undefined;
  if (mate) {
    // Answers a teammate who asks for a double ultimate, and asks for one now and then.
    if (me.energy >= ENERGY_FULL ? mate.callT > 0 && rnd() < 0.05 + skill.ult : mate.energy >= ENERGY_FULL && rnd() < 0.012) return ULT;
  }

  // Keep away from a ticking cake that is about to go off, unless it is ours to pass on.
  if (level > 0 && foe.bombT > 0 && foe.bombT < 100 && me.bombT === 0 && Math.abs(foe.x - me.x) < 330) {
    return away(s, me, foe.x) | (Math.abs(foe.x - me.x) < 120 && me.dodgeCd === 0 ? tap(DODGE) : 0);
  }

  if (mind.rest > 0) {
    mind.rest--;
    return Math.abs(foe.x - me.x) < 210 ? away(s, me, foe.x) : 0;
  }

  const threat = foe.act === ATTACK && Math.abs(foe.x - me.x) < 170 && Math.abs(foe.y - me.y) < 150;
  if (!threat) mind.seen = false;
  else if (!mind.seen && foe.af >= 3) {
    mind.seen = true;
    const guard = me.on >= 0 && rnd() < skill.trick * 18 ? CHARS[me.char].moves.findIndex((m) => m.counter) : -1;
    if (me.act === FREE && guard >= 0) return aim(guard, foe.x >= me.x ? 1 : -1) & ~(ATK | SPC) | tap(guard > 3 ? SPC : ATK);
    if (me.act === FREE && me.dodgeCd === 0 && rnd() < skill.dodge) return (foe.x > me.x ? LEFT : RIGHT) | tap(DODGE);
  }

  if (me.act === FREE && foe.inv === 0) {
    const special = bigMove(me, foe, skill, rnd) || trick(s, me, foe, skill, rnd);
    if (special) return special & (ULT | SKILL | ATK | SPC) & me.prev ? 0 : special;
  }
  if (me.act === FREE && rnd() < skill.attack) {
    const hit = chooseAttack(s, me, foe, skill, rnd);
    if (hit) return (hit & ~(ATK | SPC)) | tap(hit & (ATK | SPC));
  }

  if (--mind.wait <= 0) {
    mind.wait = Math.round(skill.think * (0.6 + rnd() * 0.8));
    mind.hold = rnd() < 0.22 ? (rnd() < 0.5 ? -1 : 1) : 0;
    const loot = rnd() < skill.loot ? bestLoot(s, me, foe, level) : null;
    mind.goalX = loot ? loot.x : foe.x;
    mind.goalY = loot ? loot.y : foe.y;
    mind.goalAir = !loot && foe.on < 0;
    if (loot?.crate && Math.abs(loot.x - me.x) < 62 && Math.abs(loot.y - me.y) < 50) {
      return (loot.x > me.x ? RIGHT : LEFT) | tap(ATK);
    }
  }
  return travel(s, me, mind, rnd, tap);
}

/** Standing where spikes or flames are about to come up: which way is out, or 0. */
function hot(s: State, me: Fighter): number {
  if (!s.yard || me.on < 0 || arena(s) !== YARD) return 0;
  for (let n = 0; n < s.yard.traps.length; n++) {
    const t = s.yard.traps[n]!;
    if ((t.kind !== SPIKES && t.kind !== STOVE) || t.on !== me.on) continue;
    const x = trapAt(s, n).x;
    if (Math.abs(me.x - x) > 78 || beat(t, n, s.tick).phase === 'rest') continue;
    const p = s.plats[me.on]!;
    return me.x >= x ? (p.x1 - x > 90 ? 1 : -1) : x - p.x0 > 90 ? -1 : 1;
  }
  return 0;
}

/** Run from x, but not over the edge. */
function away(s: State, me: Fighter, x: number): number {
  const dir = me.x >= x ? 1 : -1;
  const edge = dir > 0 ? right(s) - 70 : left(s) + 70;
  return (me.x - edge) * dir > 0 ? 0 : dir > 0 ? RIGHT : LEFT;
}

/** Buttons for one of the eight moves. */
const aim = (index: number, dir: number): number =>
  (index > 3 ? SPC : ATK) | [0, dir > 0 ? RIGHT : LEFT, UP, DOWN][index % 4]!;

/** Skill or ultimate, when it has a fair chance to do something. */
function bigMove(me: Fighter, foe: Fighter, skill: Skill, rnd: () => number): number {
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const tall = Math.abs(foe.y - me.y);
  const face = dx >= 0 ? RIGHT : LEFT;
  if (me.energy >= ENERGY_FULL && rnd() < skill.ult) {
    const kind = CHARS[me.char].ult.cast?.kind;
    const at = kind && SHOTS[kind].at;
    const fits = kind === 'beam' ? tall < 90 && dist < 900 : at === 'front' ? dist > 80 && dist < 560
      : kind === 'shout' ? tall < 170 && dist < 900 : foe.on >= 0;
    if (fits) return ULT | face;
  }
  if (me.skillCd === 0 && rnd() < skill.skill && useful(CHARS[me.char].skill, me, foe, dist, tall)) return SKILL | face;
  return 0;
}

/** Moves without a hit of their own: is now a good time? */
function useful(m: Move, me: Fighter, foe: Fighter, dist: number, tall: number): boolean {
  if (m.gain) return m.gain.heal ? me.dmg > 25 && dist > 150 : dist > 130 && dist < 700;
  const kind = m.cast?.kind ?? m.shot?.kind;
  if (kind && !m.hits.length) {
    const r = rangeOf(kind);
    return dist >= r.near && dist < r.far && tall < r.tall && (SHOTS[kind].vy <= 4 || foe.y > me.y + 60 || dist < 90);
  }
  return dist < 170 && tall < 90;
}

/** Shots, traps, drinks: whatever does not depend on touching somebody right now. */
function trick(s: State, me: Fighter, foe: Fighter, skill: Skill, rnd: () => number): number {
  if (rnd() >= skill.trick * 3) return 0;
  const c = CHARS[me.char];
  const dir = foe.x >= me.x ? 1 : -1;
  const [dist, tall] = [Math.abs(foe.x - me.x), Math.abs(foe.y - me.y)];
  const fits: number[] = [];
  for (let n = 0; n < 8; n++) {
    const m = (me.on < 0 && c.air?.[n]) || c.moves[n]!;
    if (m.hits.length || m.counter || (n < 4 && me.hammer > 0) || !useful(m, me, foe, dist, tall)) continue;
    if (m.blink && !overSlab(s, me.x + m.blink.dist * dir)) continue;
    if (n % 4 === 0 && me.face !== dir) continue;
    fits.push(aim(n, dir));
  }
  return fits.length ? fits[Math.floor(rnd() * fits.length)]! : 0;
}

/** Off the stage: come back. Returns -1 when there is nothing to recover from. */
function recover(s: State, me: Fighter, skill: Skill, mind: BotMind, rnd: () => number, tap: (b: number) => number): number {
  if (me.on >= 0) return -1;
  if (s.plats.some((p) => me.x > p.x0 - 4 && me.x < p.x1 + 4 && me.y <= p.y + 1)) return -1;
  const below = s.plats.some((p) => p.h > 0 && me.x > p.x0 && me.x < p.x1);
  if (below && me.y < s.plats[0]!.y - 60 && me.vy < 4) return -1;

  // Under a solid block the only way is out and around its nearer open side.
  let slab: Plat | null = null;
  for (const p of s.plats) if (p.h > 0 && me.y > p.y + 30 && me.x > p.x0 - 26 && me.x < p.x1 + 26 && me.y - 60 > p.y + p.h) slab = p;
  if (slab) {
    const roof = slab;
    const shut = (x: number) => s.plats.some((p) => p !== roof && p.h > 0 && x > p.x0 - 50 && x < p.x1 + 50);
    const goLeft = shut(roof.x0 - 5) ? false : shut(roof.x1 + 5) ? true : me.x < (roof.x0 + roof.x1) / 2;
    return goLeft ? LEFT : RIGHT;
  }

  // Head for the closest place to land, counting height we would have to climb.
  let best = s.plats[0]!;
  let cost = Infinity;
  for (const p of s.plats) {
    const x = Math.max(p.x0 + 14, Math.min(p.x1 - 14, me.x));
    const c = Math.abs(x - me.x) + Math.max(0, me.y - p.y) * 1.3 + Math.max(0, p.y - me.y) * 0.1;
    if (c < cost) {
      cost = c;
      best = p;
    }
  }
  // Decided once: chances taken every tick add up to certainty.
  if (!mind.fall) mind.fall = rnd() >= skill.fumble ? 1 : rnd() < 0.5 ? 2 : 3;
  const dir = me.x < (best.x0 + best.x1) / 2 ? RIGHT : LEFT;
  if (me.act !== FREE || me.vy < 1.5 || me.y < best.y - 130) return dir;
  if (rnd() < skill.slip * 0.8) return dir;
  if (me.jumps > 0 && mind.fall < 3) return dir | tap(JUMP);
  if (!me.rec && mind.fall < 2 && me.y > best.y - 30) return dir | UP | tap(SPC);
  return dir;
}

const overSlab = (s: State, x: number) => s.plats.some((p) => p.h > 0 && x > p.x0 + 10 && x < p.x1 - 10);

function chooseAttack(s: State, me: Fighter, foe: Fighter, skill: Skill, rnd: () => number): number {
  if (foe.inv > 0) return 0;
  const k = scaleOf(me);
  const fk = scaleOf(foe);
  const dir = foe.x >= me.x ? 1 : -1;
  const options: { bits: number; w: number }[] = [];
  const wantsKill = foe.dmg >= skill.heavy;

  const c = CHARS[me.char];
  const armed = me.hammer > 0;
  const gun = armed && me.weapon === 3;
  if (gun && me.face === dir && Math.abs(foe.x - me.x) < 380 && Math.abs(foe.y - me.y) < 70) return ATK;
  for (const r of armed ? [...WEAPON_REACH[me.weapon]!, ...REACH[me.char].filter((q) => q.index % AIR_INDEX > 3)] : REACH[me.char]) {
    const inAir = r.index >= AIR_INDEX;
    const base = inAir ? r.index - AIR_INDEX : r.index;
    if (inAir ? me.on >= 0 : me.on < 0 && c.air?.[base]) continue; // that one needs the other footing
    const move = inAir ? c.air![base]! : c.moves[base]!;
    if (move.rise && (me.rec || (me.on < 0 && !overSlab(s, me.x)))) continue;
    if (move.dive && !overSlab(s, me.x)) continue; // do not dive off the edge
    const side = base % 4;
    if ((me.on < 0 || r.leap) && r.run > 40 && !overSlab(s, me.x + r.run * dir * k) && rnd() > skill.slip * 0.5) continue; // would carry us off; on the ground the edge holds us
    if (side === 0 && me.face !== dir) continue;
    const ex = foe.x + foe.vx * r.f * 0.8;
    const ey = foe.y + (foe.on < 0 ? foe.vy * r.f * 0.6 : 0) - HEIGHT * fk * 0.5;
    const ax = me.x + (r.both ? 0 : r.x * dir * k);
    const ay = me.y + (me.on < 0 && base < 6 ? me.vy * r.f * 0.6 : 0) + r.y * k;
    if (Math.abs(ex - ax) > r.r * k + 20 * fk || Math.abs(ey - ay) > r.r * k + 34 * fk) continue;
    options.push({ bits: aim(base, dir), w: (base > 3 || armed) === wantsKill ? 3 : 1 });
  }

  const shot = c.moves[4]!.shot;
  if (shot && me.face === dir) {
    const reach = rangeOf(shot.kind);
    const d = Math.abs(foe.x - me.x);
    if (d > 170 && d < reach.far && Math.abs(foe.y - me.y) < 90) options.push({ bits: SPC, w: 0.35 });
  }
  if (!options.length) return 0;
  let pick = rnd() * options.reduce((n, o) => n + o.w, 0);
  for (const o of options) {
    pick -= o.w;
    if (pick <= 0) return o.bits;
  }
  return options[0]!.bits;
}

function bestLoot(s: State, me: Fighter, foe: Fighter, level: Brain): { x: number; y: number; crate: boolean } | null {
  let best: { x: number; y: number; crate: boolean } | null = null;
  let score = 520;
  const consider = (x: number, y: number, bonus: number, crate: boolean) => {
    const mine = Math.abs(x - me.x) + Math.abs(y - me.y) * 1.4;
    const theirs = Math.abs(x - foe.x) + Math.abs(y - foe.y) * 1.4;
    const cost = mine - bonus + (theirs < mine ? 90 : 0);
    if (cost < score) {
      score = cost;
      best = { x, y, crate };
    }
  };
  for (const it of s.items) {
    if (it.kind === DURIAN || (it.kind === MIX && level > 0)) continue;
    if (it.on >= 0) consider(it.x, it.y, it.kind === TEA ? me.dmg : 80, false);
  }
  for (const c of s.crates) if (c.on >= 0) consider(c.x, c.y, 0, true);
  return best;
}

function travel(s: State, me: Fighter, mind: BotMind, rnd: () => number, tap: (b: number) => number): number {
  const dx = mind.goalX - me.x;
  const dy = mind.goalY - me.y;
  let dir = Math.abs(dx) > 46 ? Math.sign(dx) : mind.hold;
  let out = 0;

  if (me.on >= 0 && dir) {
    const p = s.plats[me.on]!;
    const ahead = dir > 0 ? p.x1 - me.x : me.x - p.x0;
    const next = me.x + dir * (ahead + 40);
    const floor = s.plats.some((q) => q !== p && next > q.x0 && next < q.x1 && q.y >= p.y - 1);
    if (ahead < 55 && !floor) {
      // Nothing beyond this edge: jump if there is a landing in reach on the way, else stay.
      const landing = s.plats.some((q) => {
        const near = dir > 0 ? q.x0 - p.x1 : p.x0 - q.x1;
        return q !== p && near > 0 && near < 290 && q.y > p.y - 190;
      });
      if (landing && Math.abs(dx) > ahead + 60) out |= tap(JUMP);
      else dir = 0;
    }
  }

  // A step up right ahead: hop onto it.
  const wall = dir !== 0 && s.plats.some((q) => {
    const gap = dir > 0 ? q.x0 - me.x : me.x - q.x1;
    return q.h > 0 && q.y < me.y - 1 && me.y < q.y + q.h && gap > 0 && gap < 80;
  });
  if (wall && (me.on >= 0 || (me.vy > 1 && me.jumps > 0))) out |= tap(JUMP);
  else if (wall && me.vy < 0) out |= me.prev & JUMP;

  if (dir) out |= dir > 0 ? RIGHT : LEFT;
  if (dy < -70 && Math.abs(dx) < 340) {
    // Two who jump after each other never land. Wait below for whoever is only passing through.
    const eager = mind.goalAir ? 0.12 : 1;
    if (me.on >= 0 ? rnd() < 0.1 * eager : me.vy > 1 && me.jumps > 0 && rnd() < 0.3 * eager) out |= tap(JUMP) | JUMP;
    else if (me.vy < 0) out |= me.prev & JUMP; // keep holding for the full height
  } else if (dy > 70 && me.on >= 0 && s.plats[me.on]!.h === 0 && Math.abs(dx) < 260) {
    // Only drop when there is something to land on.
    if (s.plats.some((q) => q.y > me.y + 1 && me.x > q.x0 && me.x < q.x1)) out |= DOWN;
  } else if (me.on >= 0 && rnd() < 0.002) {
    out |= tap(JUMP);
  }
  return out;
}
