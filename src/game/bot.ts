// The computer player. It sees the same state a human sees and answers with the same
// buttons, so it can never do anything a player cannot.

import { CHARS, ENERGY_FULL, HAMMER_MOVE, HEIGHT, SHOTS, type Move } from './data.ts';
import { bodyOf, nearestFoe, scaleOf } from './sim.ts';
import {
  ATK, ATTACK, DEAD, DODGE, DOWN, DURIAN, FIGHT, FREE, JUMP, LEFT, MIX, OUT, RIGHT, SKILL, SPC, STUN, TEA, ULT, UP,
  type CharId, type Fighter, type Plat, type State,
} from './types.ts';

export type Level = 0 | 1 | 2;

interface Skill {
  think: number; // ticks between decisions
  attack: number; // chance per tick to take an opening
  dodge: number; // chance to answer an incoming attack
  heavy: number; // damage at which it starts fishing for the knock-out
  loot: number; // interest in crates and items
  slip: number; // chance to waste a recovery input
  skill: number; // chance per tick to use the skill when it fits
  ult: number;
  spite: number; // chance to throw a borrowed body off the stage
}

const SKILLS: readonly Skill[] = [
  { think: 34, attack: 0.03, dodge: 0.05, heavy: 120, loot: 0.35, slip: 0.9, skill: 0.006, ult: 0.006, spite: 0 },
  { think: 17, attack: 0.1, dodge: 0.28, heavy: 80, loot: 0.6, slip: 0.5, skill: 0.02, ult: 0.03, spite: 0.45 },
  { think: 7, attack: 0.34, dodge: 0.62, heavy: 60, loot: 0.8, slip: 0, skill: 0.06, ult: 0.12, spite: 0.9 },
];

export interface BotMind {
  wait: number;
  goalX: number;
  goalY: number;
  hold: number; // short random strafe, so it does not stand on top of the target
  seen: boolean; // already reacted to the attack in progress
  plan: number; // for a swapped body: -1 undecided, 0 fight on, 1 jump into the pit
}

export const newMind = (): BotMind => ({ wait: 0, goalX: 0, goalY: 0, hold: 0, seen: false, plan: -1 });

/** Where each hit of a move ends up relative to the start of the attack. */
interface Reach { index: number; run: number; f: number; x: number; y: number; r: number; both: boolean }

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
    return { index, run, f: h.a, x: x + h.x, y: h.y, r: h.r, both: h.x === 0 && !m.blink };
  });
}

const REACH = Object.fromEntries(
  Object.values(CHARS).map((c) => [c.id, c.moves.flatMap(reachOf)]),
) as Record<CharId, Reach[]>;
const HAMMER_REACH = reachOf(HAMMER_MOVE, 0);

/** Outer edges of the main slab, and the gap in its middle (0 while it is whole). */
const left = (s: State) => s.plats[0]!.x0;
const right = (s: State) => s.plats[8]!.x1;
const gapOf = (s: State) => s.plats[8]!.x0;

export function think(s: State, i: number, level: Level, mind: BotMind, rnd: () => number): number {
  const body = bodyOf(s, i);
  const me = s.fighters[body]!;
  const skill = SKILLS[level]!;
  if (s.phase !== FIGHT || me.act === DEAD || me.act === OUT) return 0;

  // A button only counts when it goes down, so let go for a tick between presses.
  const tap = (b: number) => (me.prev & b & (ATK | SPC | DODGE | JUMP) ? 0 : b);

  if (body !== i) {
    if (mind.plan < 0) mind.plan = rnd() < skill.spite ? 1 : 0;
    if (mind.plan) return me.x < 0 ? LEFT : RIGHT; // not my body, not my problem
  } else mind.plan = -1;

  if (me.act === STUN) return me.x > 0 ? LEFT : RIGHT;
  const saved = recover(s, me, skill, rnd, tap);
  if (saved >= 0) return saved;

  const durian = s.items.find((it) => it.kind === DURIAN && Math.abs(it.x - me.x) < 230 && Math.abs(it.y - me.y) < 230);
  if (durian && level > 0) {
    return away(s, me, durian.x) | (durian.age > 46 && me.dodgeCd === 0 ? tap(DODGE) : 0);
  }

  const foe = s.fighters[nearestFoe(s, body)];
  if (!foe) return 0;

  // Keep away from a ticking cake that is about to go off, unless it is ours to pass on.
  if (level > 0 && foe.bombT > 0 && foe.bombT < 100 && me.bombT === 0 && Math.abs(foe.x - me.x) < 330) {
    return away(s, me, foe.x) | (Math.abs(foe.x - me.x) < 120 && me.dodgeCd === 0 ? tap(DODGE) : 0);
  }

  const threat = foe.act === ATTACK && Math.abs(foe.x - me.x) < 170 && Math.abs(foe.y - me.y) < 150;
  if (!threat) mind.seen = false;
  else if (!mind.seen && foe.af >= 3) {
    mind.seen = true;
    if (me.act === FREE && me.dodgeCd === 0 && rnd() < skill.dodge) return (foe.x > me.x ? LEFT : RIGHT) | tap(DODGE);
  }

  if (me.act === FREE && foe.inv === 0) {
    const special = bigMove(me, foe, skill, rnd);
    if (special) return special & (ULT | SKILL) & me.prev ? 0 : special;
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
    if (loot?.crate && Math.abs(loot.x - me.x) < 62 && Math.abs(loot.y - me.y) < 50) {
      return (loot.x > me.x ? RIGHT : LEFT) | tap(ATK);
    }
  }
  return travel(s, me, mind, rnd, tap);
}

/** Run from x, but not over the edge. */
function away(s: State, me: Fighter, x: number): number {
  const dir = me.x >= x ? 1 : -1;
  const edge = dir > 0 ? right(s) - 70 : left(s) + 70;
  return (me.x - edge) * dir > 0 ? 0 : dir > 0 ? RIGHT : LEFT;
}

/** Skill or ultimate, when it has a fair chance to do something. */
function bigMove(me: Fighter, foe: Fighter, skill: Skill, rnd: () => number): number {
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const level = Math.abs(foe.y - me.y) < 90;
  const face = dx >= 0 ? RIGHT : LEFT;
  if (me.energy >= ENERGY_FULL && rnd() < skill.ult) {
    const kind = CHARS[me.char].ult.cast?.kind;
    const fits = kind === 'beam' ? level && dist < 900 : kind === 'bigbread' ? dist > 80 && dist < 560 : foe.on >= 0;
    if (fits) return ULT | face;
  }
  if (me.skillCd === 0 && rnd() < skill.skill) {
    const kind = CHARS[me.char].skill.cast?.kind;
    const reach = kind === 'orbit' ? 260 : kind === 'mine' ? 420 : kind === 'duckling' ? 700 : kind === 'geyser' ? 1200
      : kind === 'goo' ? 380 : kind === 'leaf' ? 190 : 170;
    if (dist < reach && (level || kind === 'geyser' || kind === 'leaf')) return SKILL | face;
  }
  return 0;
}

/** Off the stage: come back. Returns -1 when there is nothing to recover from. */
function recover(s: State, me: Fighter, skill: Skill, rnd: () => number, tap: (b: number) => number): number {
  if (me.on >= 0) return -1;
  if (s.plats.some((p) => me.x > p.x0 - 4 && me.x < p.x1 + 4 && me.y <= p.y + 1)) return -1;
  if (me.x > left(s) && me.x < right(s) && me.y < s.plats[0]!.y - 60 && me.vy < 4) return -1;

  // Below a solid half the only way is out and around its nearer side.
  let slab: Plat | null = null;
  for (const p of s.plats) if (p.h > 0 && me.y > p.y && me.x > p.x0 - 26 && me.x < p.x1 + 26) slab = p;
  if (slab) {
    const gap = gapOf(s) > 60;
    const goLeft = slab === s.plats[0] ? !gap || me.x < (slab.x0 + slab.x1) / 2 : gap && me.x < (slab.x0 + slab.x1) / 2;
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
  const dir = me.x < (best.x0 + best.x1) / 2 ? RIGHT : LEFT;
  if (me.act !== FREE || me.vy < 1.5 || me.y < best.y - 130) return dir;
  if (rnd() < skill.slip * 0.8) return dir;
  if (me.jumps > 0) return dir | tap(JUMP);
  if (!me.rec && me.y > best.y - 30) return dir | UP | tap(SPC);
  return dir;
}

const overSlab = (s: State, x: number) => x > left(s) + 10 && x < right(s) - 10 && Math.abs(x) >= gapOf(s);

function chooseAttack(s: State, me: Fighter, foe: Fighter, skill: Skill, rnd: () => number): number {
  if (foe.inv > 0) return 0;
  const k = scaleOf(me);
  const fk = scaleOf(foe);
  const dir = foe.x >= me.x ? 1 : -1;
  const options: { bits: number; w: number }[] = [];
  const wantsKill = foe.dmg >= skill.heavy;

  for (const r of me.hammer > 0 ? [...HAMMER_REACH, ...REACH[me.char].filter((q) => q.index > 3)] : REACH[me.char]) {
    if (r.index === 6 && me.rec) continue;
    if (r.index === 7 && !overSlab(s, me.x)) continue; // do not dive off the edge
    if (r.index === 6 && me.on < 0 && (me.x < left(s) || me.x > right(s))) continue;
    const side = r.index % 4;
    if (r.run > 40 && !overSlab(s, me.x + r.run * dir * k) && rnd() > skill.slip * 0.5) continue; // would carry us off
    if (side === 0 && me.face !== dir) continue;
    const ex = foe.x + foe.vx * r.f * 0.8;
    const ey = foe.y + (foe.on < 0 ? foe.vy * r.f * 0.6 : 0) - HEIGHT * fk * 0.5;
    const ax = me.x + (r.both ? 0 : r.x * dir * k);
    const ay = me.y + (me.on < 0 && r.index < 6 ? me.vy * r.f * 0.6 : 0) + r.y * k;
    if (Math.abs(ex - ax) > r.r * k + 20 * fk || Math.abs(ey - ay) > r.r * k + 34 * fk) continue;
    const heavy = r.index > 3 || me.hammer > 0;
    const bits = (heavy && r.index > 3 ? SPC : ATK) | (side === 2 ? UP : side === 3 ? DOWN : side === 1 ? (dir > 0 ? RIGHT : LEFT) : 0);
    options.push({ bits, w: heavy === wantsKill ? 3 : 1 });
  }

  const shot = CHARS[me.char].moves[4]!.shot;
  if (shot && me.face === dir) {
    const d = Math.abs(foe.x - me.x);
    const spec = SHOTS[shot.kind];
    const far = Math.min(620, spec.seek ? 600 : Math.abs(spec.vx) * spec.life * 0.7);
    if (d > 170 && d < far && Math.abs(foe.y - me.y) < 90) options.push({ bits: SPC, w: 0.35 });
  }
  if (!options.length) return 0;
  let pick = rnd() * options.reduce((n, o) => n + o.w, 0);
  for (const o of options) {
    pick -= o.w;
    if (pick <= 0) return o.bits;
  }
  return options[0]!.bits;
}

function bestLoot(s: State, me: Fighter, foe: Fighter, level: Level): { x: number; y: number; crate: boolean } | null {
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

  if (dir) out |= dir > 0 ? RIGHT : LEFT;
  if (dy < -70 && Math.abs(dx) < 340) {
    if (me.on >= 0 ? rnd() < 0.12 : me.vy > 1 && me.jumps > 0 && rnd() < 0.3) out |= tap(JUMP) | JUMP;
    else if (me.vy < 0) out |= me.prev & JUMP; // keep holding for the full height
  } else if (dy > 70 && me.on >= 0 && s.plats[me.on]!.h === 0 && Math.abs(dx) < 260) {
    // Only drop when there is something to land on.
    if (s.plats.some((q) => q.y > me.y + 1 && me.x > q.x0 && me.x < q.x1)) out |= DOWN;
  } else if (me.on >= 0 && rnd() < 0.006) {
    out |= tap(JUMP);
  }
  return out;
}
