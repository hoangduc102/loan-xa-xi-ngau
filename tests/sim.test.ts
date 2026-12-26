import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newMind, think, type Level } from '../src/game/bot.ts';
import {
  BLAST, BOMB_TICKS, CHARS, CHAR_IDS, DEFAULT_RULES, ENERGY_FULL, ITEM_NAMES, ITEM_WEIGHTS, LAYOUTS, LIVES, PLATS, SPLIT_GAP, ULT_FREEZE,
  WEAPONS, WEAPON_USES,
} from '../src/game/data.ts';
import { CAKE_MAPS, MAPS, YARD } from '../src/game/maps.ts';
import { arena, canJoin, cloneState, createState, step, ticketTo, trapAt } from '../src/game/sim.ts';
import { pack, SLING, tidy, unpack, type Yard } from '../src/game/yard.ts';
import {
  ATK, BAND, BOMB, BUN, CHARM, CHILI, DEAD, DOWN, DURIAN, EMOTE_SHIFT, ENERGY, FIGHT, FREE, HAMMER, ICECREAM, INPUT_MASK, JUMP, KNIFE, SURPRISES,
  LEFT, LEMON, LIXI, MASK, MIRROR, MIX, MORPH, OUT, OVER, PAN, RIGHT, SKILL, SPC, SPEAKER, STUN, SWITCH, TEA, TICKET, ULT, UP,
  type CharId, type Ev, type Item, type State,
} from '../src/game/types.ts';

const duel = (a: CharId = 'li', b: CharId = 'vit', seed = 1) =>
  createState([{ char: a, team: 0 }, { char: b, team: 1 }], seed);

/** A match past the countdown, with no crates unless asked for. */
function fighting(a?: CharId, b?: CharId): State {
  const s = duel(a, b);
  while (s.phase !== FIGHT) step(s, [0, 0], []);
  s.crateT = s.eventT = 1e9;
  return s;
}

function run(s: State, ticks: number, input: (t: number) => number[]): Ev[] {
  const ev: Ev[] = [];
  for (let t = 0; t < ticks; t++) step(s, input(t), ev);
  return ev;
}

function seeded(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function botMatch(a: CharId, b: CharId, la: Level, lb: Level, seed: number): State {
  const s = duel(a, b, seed);
  const minds = [newMind(), newMind()];
  const rnd = seeded(seed + 1);
  while (s.phase !== OVER && s.tick < 60 * 600) {
    step(s, [think(s, 0, la, minds[0]!, rnd), think(s, 1, lb, minds[1]!, rnd)], []);
    for (const f of s.fighters) assert.ok(CHARS[f.char] && Number.isFinite(f.x + f.y + f.vx + f.vy + f.dmg), `${a} vs ${b}: broken number`);
  }
  return s;
}

test('inputs are ignored until the countdown ends', () => {
  const s = duel();
  const x = s.fighters[0]!.x;
  run(s, 60, () => [RIGHT, 0]);
  assert.equal(s.fighters[0]!.x, x);
});

test('replaying the same inputs from a copy gives exactly the same match', () => {
  const rnd = seeded(5);
  const s = fighting('mi', 'ma');
  s.crateT = 1;
  s.eventT = 60;
  for (const f of s.fighters) f.energy = ENERGY_FULL;
  run(s, 200, () => [Math.floor(rnd() * (INPUT_MASK + 1)), Math.floor(rnd() * (INPUT_MASK + 1))]);
  const copy = cloneState(s);
  const script = Array.from({ length: 900 }, () => [Math.floor(rnd() * (INPUT_MASK + 1)), Math.floor(rnd() * (INPUT_MASK + 1))]);
  run(s, 900, (t) => script[t]!);
  run(copy, 900, (t) => script[t]!);
  assert.deepEqual(copy, s);
});

test('a hit adds damage and higher damage launches further', () => {
  const launch = (dmg: number) => {
    const s = fighting();
    Object.assign(s.fighters[0]!, { x: 0, face: 1 });
    Object.assign(s.fighters[1]!, { x: 45, dmg });
    const ev = run(s, 25, (t) => [t === 0 ? ATK : 0, 0]);
    const hit = ev.find((e) => e.t === 'hit');
    assert.ok(hit && hit.t === 'hit', 'the jab connects');
    assert.ok(s.fighters[1]!.dmg > dmg);
    return hit.k;
  };
  assert.ok(launch(120) > launch(0) * 1.4);
});

test('one swing hits the same target once', () => {
  const s = fighting('mon', 'vit');
  Object.assign(s.fighters[0]!, { x: 0, face: 1 });
  Object.assign(s.fighters[1]!, { x: 45 });
  const ev = run(s, 30, (t) => [t === 0 ? ATK : 0, 0]);
  assert.equal(ev.filter((e) => e.t === 'hit').length, 1);
});

test('leaving the map costs a life, then the fighter returns with 0%', () => {
  const s = fighting();
  Object.assign(s.fighters[1]!, { x: BLAST.x + 5, y: 100, on: -1, dmg: 80, last: 0, lastT: 100 });
  const ev = run(s, 1, () => [0, 0]);
  assert.ok(ev.some((e) => e.t === 'ko' && e.who === 1 && e.by === 0));
  assert.equal(s.fighters[1]!.lives, LIVES - 1);
  assert.equal(s.fighters[1]!.act, DEAD);
  assert.equal(s.fighters[0]!.kos, 1);
  run(s, 80, () => [0, 0]);
  assert.equal(s.fighters[1]!.dmg, 0);
  assert.ok(s.fighters[1]!.inv > 0);
});

test('losing the last life ends the match', () => {
  const s = fighting();
  Object.assign(s.fighters[1]!, { x: BLAST.x + 5, on: -1, lives: 1 });
  run(s, 1, () => [0, 0]);
  assert.equal(s.phase, OVER);
  assert.equal(s.winner, 0);
  assert.equal(s.fighters[1]!.act, OUT);
});

/** Puts an item at the feet of fighter 0 and lets them pick it up. */
function grant(s: State, kind: number): Ev[] {
  const f = s.fighters[0]!;
  s.items.push({ id: s.nextId++, kind, x: f.x, y: f.y, vx: 0, vy: 0, on: f.on, age: 20 });
  return run(s, 1, () => [0, 0]);
}

test('every item kind has a name and can drop', () => {
  assert.equal(ITEM_NAMES.length, ITEM_WEIGHTS.length);
  assert.ok(ITEM_WEIGHTS.every((w) => w > 0));
});

test('nobody changes character where everybody fights for themselves', () => {
  /** Everything that comes out of a pile of crates opened by the first fighter. */
  const loot = (teams: readonly number[]): Set<number> => {
    const chars = ['li', 'na', 'meo', 'vit'] as const;
    const s = createState(teams.map((team, i) => ({ char: chars[i]!, team })), 21);
    while (s.phase !== FIGHT) step(s, [], []);
    s.crateT = s.eventT = 1e9;
    const seen = new Set<number>();
    for (let n = 0; n < 900; n++) {
      const f = s.fighters[0]!;
      Object.assign(f, { act: FREE, x: 0, y: 0, on: 0, stop: 0, inv: 1e9, prev: 0 });
      s.crates = [{ id: 1, kind: 1, x: 60 * f.face, y: 0, vy: 0, on: 0, age: 30 }];
      s.items = [];
      for (let t = 0; t < 12 && !s.items.length; t++) step(s, [t ? 0 : ATK], []);
      for (const it of s.items) seen.add(it.kind);
    }
    return seen;
  };
  const all = loot([0, 1, 2, 3]);
  assert.ok(!all.has(MASK) && !all.has(MORPH));
  assert.equal(all.size, ITEM_WEIGHTS.length - 2, 'everything else still turns up');
  for (const teams of [[0, 1], [0, 0, 1, 1], [0, 0, 0, 1]]) {
    const seen = loot(teams);
    assert.ok(seen.has(MASK) && seen.has(MORPH), `${teams}`);
  }
});

test('dizzy candy: right goes left', () => {
  const s = fighting();
  grant(s, MIX);
  const x = s.fighters[0]!.x;
  run(s, 20, () => [RIGHT, 0]);
  assert.ok(s.fighters[0]!.x < x - 20);
});

test('mask: two players trade characters for good, with lives and damage', () => {
  const s = fighting('li', 'mon');
  Object.assign(s.fighters[1]!, { lives: 1, dmg: 90 });
  Object.assign(s.fighters[0]!, { kos: 2 });
  const [a, b] = s.fighters.map((f) => f.x) as [number, number];
  const ev = grant(s, MASK);
  assert.ok(ev.some((e) => e.t === 'swap'));
  assert.deepEqual(s.fighters.map((f) => [f.char, f.lives, f.team, f.kos]), [['mon', 1, 0, 2], ['li', 3, 1, 0]]);
  assert.ok(s.fighters[0]!.dmg >= 90);
  assert.ok(Math.abs(s.fighters[0]!.x - b) < 2 && Math.abs(s.fighters[1]!.x - a) < 2);
  run(s, 900, () => [0, 0]);
  const x = s.fighters[0]!.x;
  run(s, 15, () => [LEFT, 0]);
  assert.equal(s.fighters[0]!.char, 'mon', 'still traded much later');
  assert.ok(s.fighters[0]!.x < x - 20, 'and the keys move the new character');
});

test('mirror of change: another character, same lives, damage and place', () => {
  const s = fighting('li', 'vit');
  const f = s.fighters[0]!;
  Object.assign(f, { dmg: 44, lives: 2 });
  const x = f.x;
  const ev = grant(s, MORPH);
  assert.ok(ev.some((e) => e.t === 'morph' && e.who === 0));
  assert.ok(f.char !== 'li' && f.char !== 'vit');
  assert.deepEqual([f.dmg, f.lives, Math.round(f.x)], [44, 2, Math.round(x)]);
});

test('charm, ice cream and swapped slippers', () => {
  const s = fighting();
  grant(s, CHARM);
  Object.assign(s.fighters[0]!, { x: BLAST.x + 5, on: -1 });
  const ev = run(s, 1, () => [0, 0]);
  assert.ok(ev.some((e) => e.t === 'charm'));
  assert.equal(s.fighters[0]!.lives, LIVES);

  const cold = fighting();
  grant(cold, ICECREAM);
  const x = cold.fighters[1]!.x;
  run(cold, 40, () => [0, LEFT | JUMP]);
  assert.equal(cold.fighters[1]!.x, x, 'frozen fighters do nothing');
  run(cold, 100, () => [0, LEFT]);
  assert.ok(cold.fighters[1]!.x < x - 20, 'until they thaw');

  const trade = fighting();
  const [a, b] = trade.fighters.map((f) => f.x) as [number, number];
  grant(trade, SWITCH);
  assert.deepEqual(trade.fighters.map((f) => Math.round(f.x)), [Math.round(b), Math.round(a)]);
});

test('time bomb: a hit passes it on, and it takes its last owner', () => {
  const s = fighting();
  grant(s, BOMB);
  assert.ok(s.fighters[0]!.bombT > BOMB_TICKS - 3);
  Object.assign(s.fighters[0]!, { x: 0, face: 1 });
  Object.assign(s.fighters[1]!, { x: 45 });
  const ev = run(s, 25, (t) => [t === 0 ? ATK : 0, 0]);
  assert.ok(ev.some((e) => e.t === 'pass' && e.who === 1));
  assert.equal(s.fighters[0]!.bombT, 0);
  s.fighters[0]!.x = -500;
  const before = s.fighters[1]!.dmg;
  const boom = run(s, BOMB_TICKS, () => [0, 0]);
  assert.equal(boom.filter((e) => e.t === 'boom').length, 1);
  assert.ok(s.fighters[1]!.dmg >= before + 20);
});

test('cake knife: a pit opens in the middle, then the floor joins again', () => {
  const s = fighting();
  grant(s, KNIFE);
  run(s, 60, () => [0, 0]);
  assert.equal(s.plats[8]!.x0 - s.plats[0]!.x1, SPLIT_GAP * 2);
  Object.assign(s.fighters[1]!, { x: 0, y: -200, on: -1, act: FREE });
  run(s, 60, () => [0, 0]);
  assert.ok(s.fighters[1]!.y > 50 || s.fighters[1]!.act === DEAD, 'falls through the gap');
  run(s, 700, () => [0, 0]);
  assert.equal(s.plats[0]!.x1, 0);
  assert.equal(s.plats[8]!.x0, 0);
  const f = s.fighters[0]!;
  Object.assign(f, { x: -40, y: 0, on: 0, act: FREE, vx: 0, inv: 200 });
  run(s, 25, () => [RIGHT, 0]);
  assert.ok(f.x > 20 && f.on === 8, 'walks across the seam');
});

test('ticket: platforms fly to another layout and carry whoever stands on them', () => {
  const s = fighting();
  const f = s.fighters[1]!;
  const p = s.plats[3]!;
  Object.assign(f, { x: (p.x0 + p.x1) / 2, y: p.y, on: 3 });
  Object.assign(s, { map: 1, mapFrom: 0, mapK: 0 });
  run(s, 90, () => [0, 0]);
  const [x, y] = LAYOUTS[1]![2]!;
  assert.ok(Math.abs((s.plats[3]!.x0 + s.plats[3]!.x1) / 2 - x) < 0.01);
  assert.equal(f.on, 3);
  assert.ok(Math.abs(f.y - y) < 0.01 && Math.abs(f.x - x) < 1);
});

test('ticket: the whole match can move to any other arena and back', () => {
  const seen = new Set<number>();
  const s = fighting('li', 'vit');
  for (let n = 0; n < 60; n++) {
    const from = s.map;
    for (const f of s.fighters) Object.assign(f, { lives: 9, act: FREE });
    const ticket = { id: s.nextId, kind: TICKET } as Item; // the one `grant` is about to drop
    const promised = ticketTo(s, ticket);
    grant(s, TICKET);
    assert.notEqual(s.map, from);
    assert.equal(s.map, promised, 'it goes where it said it would');
    seen.add(s.map);
    const ev = run(s, n % 5 === 4 ? 12 : 200, () => [0, 0]); // now and then the next ticket comes at once
    assert.equal(s.plats.length, 9);
    if (n % 5 !== 4) {
      assert.ok(!ev.some((e) => e.t === 'ko'), 'nobody is dropped into a pit');
      assert.ok(s.fighters.every((f) => f.on >= 0), `everybody lands on map ${s.map}`);
    }
  }
  assert.equal(seen.size, MAPS.length);
});

test('a match can start on every arena, with 2, 3 and 4 fighters', () => {
  for (let map = 0; map < MAPS.length; map++) {
    for (const n of [2, 3, 4]) {
      const s = createState(CHAR_IDS.slice(0, n).map((char, team) => ({ char, team })), 1, map);
      s.eventT = s.crateT = 1e9;
      run(s, 200, () => []);
      for (const f of s.fighters) assert.ok(f.on >= 0 && s.plats[f.on]!.h > 0, `map ${map}: standing on solid ground`);
    }
  }
});

test('terraces: a higher step stops walkers, walking off a step goes down', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'vit', team: 1 }], 1, 5);
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  const f = s.fighters[0]!;
  Object.assign(f, { x: -300, y: s.plats[1]!.y, on: 1, vx: 0 });
  run(s, 60, () => [RIGHT, 0]);
  assert.ok(f.on === 1 && f.x < s.plats[2]!.x0, 'the wall holds');
  run(s, 60, (t) => [RIGHT | (t % 30 < 12 ? JUMP : 0), 0]);
  assert.ok(f.x > s.plats[2]!.x0, 'jumping gets up');
  Object.assign(f, { x: -300, y: s.plats[1]!.y, on: 1, vx: 0, vy: 0, act: FREE });
  run(s, 70, () => [LEFT, 0]);
  assert.equal(f.on, 0, 'and down on the other side');
});

test('ice cave: hard to stop; floating platforms carry their riders', () => {
  const glide = (map: number) => {
    const s = createState([{ char: 'li', team: 0 }, { char: 'vit', team: 1 }], 1, map);
    while (s.phase !== FIGHT) step(s, [], []);
    s.crateT = s.eventT = 1e9;
    const f = s.fighters[0]!;
    Object.assign(f, { x: map ? -640 : -500 });
    run(s, 14, () => [RIGHT, 0]);
    const x = f.x;
    run(s, 25, () => [0, 0]);
    return f.x - x;
  };
  assert.ok(glide(6) > glide(0) * 2.5);
  const s = createState([{ char: 'li', team: 0 }, { char: 'vit', team: 1 }], 1, 6);
  const f = s.fighters[0]!;
  Object.assign(f, { x: 0, y: s.plats[2]!.y, on: 2 });
  let [lo, hi] = [Infinity, -Infinity];
  run(s, 520, () => { lo = Math.min(lo, f.y); hi = Math.max(hi, f.y); return [0, 0]; });
  assert.ok(f.on === 2 && hi - lo > 200);
});

test('rubber band, lemon, speaker, mirror and lucky envelope', () => {
  const band = fighting();
  grant(band, BAND);
  run(band, 90, () => [0, 0]);
  assert.ok(Math.abs(band.fighters[0]!.x - band.fighters[1]!.x) < 420, 'the band pulls both together');

  const small = fighting();
  grant(small, LEMON);
  assert.ok(small.fighters[1]!.tinyT > 0 && small.fighters[0]!.tinyT === 0);

  const dance = fighting();
  grant(dance, SPEAKER);
  const x = dance.fighters[1]!.x;
  run(dance, 30, () => [0, LEFT]);
  assert.equal(dance.fighters[1]!.x, x, 'dancing fighters cannot walk');

  const glass = fighting('meo', 'mi');
  grant(glass, MIRROR);
  Object.assign(glass.fighters[0]!, { x: 0 });
  Object.assign(glass.fighters[1]!, { x: 300, face: -1 });
  const ev = run(glass, 60, (t) => [0, t === 0 ? SPC : 0]);
  assert.ok(ev.some((e) => e.t === 'reflect' && e.who === 0));
  assert.equal(glass.fighters[0]!.dmg, 0);

  const rain = fighting();
  grant(rain, LIXI);
  assert.equal(rain.crates.length, 4);
});

test('skills have a cooldown, ultimates need full energy and freeze the world', () => {
  for (const id of CHAR_IDS) {
    const s = fighting(id, id === 'mon' ? 'li' : 'mon');
    const f = s.fighters[0]!;
    Object.assign(f, { x: -60, face: 1 });
    Object.assign(s.fighters[1]!, { x: 60 });
    f.energy = 50;
    const none = run(s, 3, (t) => [t === 0 ? ULT : 0, 0]);
    assert.ok(!none.some((e) => e.t === 'ult'), 'half a bar is not enough');
    run(s, 20, () => [0, 0]);
    const first = run(s, 120, (t) => [t % 40 === 0 ? SKILL : 0, 0]);
    assert.equal(first.filter((e) => e.t === 'skill').length, 1, `${id} skill once per cooldown`);
    run(s, 60, () => [0, 0]);
    Object.assign(f, { x: -90, y: 0, on: 0, act: FREE, vx: 0, face: 1, energy: ENERGY_FULL });
    Object.assign(s.fighters[1]!, { x: 90, y: 0, on: 0, act: FREE, vx: 0, vy: 0, stun: 0, inv: 0, dmg: 0, energy: 0 });
    const ev = run(s, 1, () => [ULT, 0]);
    assert.ok(ev.some((e) => e.t === 'ult' && e.who === 0));
    assert.equal(s.ultT, ULT_FREEZE);
    run(s, 300, () => [0, 0]);
    assert.ok(s.fighters[1]!.dmg > 8, `${id} ultimate hurts a target that stands still`);
  }
});

test('surprises happen and leave nothing behind', () => {
  const seen = new Set<string>();
  for (let map = 0; map < MAPS.length; map++) {
    for (let seed = 1; seed < 13; seed++) {
      const s = createState([{ char: 'li', team: 0 }, { char: 'vit', team: 1 }], seed * 77 + map * 1009, map);
      while (s.phase !== FIGHT) step(s, [], []);
      s.crateT = 1e9;
      for (const f of s.fighters) f.inv = 1e9;
      s.eventT = 2;
      const ev = run(s, 900, () => [0, 0]);
      const thrown = ev.find((e) => e.t === 'roll');
      const shown = ev.find((e) => e.t === 'warn');
      assert.ok(thrown?.t === 'roll' && shown?.t === 'warn');
      assert.equal(SURPRISES[thrown.face], shown.what); // the face says what comes
      assert.ok(ev.indexOf(thrown) < ev.indexOf(shown));
      seen.add(shown.what);
      assert.equal(s.shots.length, 0);
      assert.equal(s.windT + s.darkT, 0);
    }
  }
  assert.deepEqual([...seen].sort(), [...SURPRISES].sort());
});

test('every item does what the description says', () => {
  const give = (kind: number) => {
    const s = fighting();
    const f = s.fighters[0]!;
    f.dmg = 50;
    const ev = grant(s, kind);
    assert.equal(s.items.length, kind === DURIAN ? 1 : 0);
    return { s, f, ev };
  };
  assert.equal(give(HAMMER).f.hammer, WEAPON_USES[0]);
  assert.equal(give(PAN).f.weapon, 1);
  assert.equal(give(ENERGY).f.energy, ENERGY_FULL);
  assert.equal(give(TEA).f.dmg, 15);
  assert.ok(give(CHILI).f.chiliT > 400);
  assert.ok(give(BUN).f.bunT > 400);
  const { s } = give(DURIAN);
  const ev = run(s, 60, () => [0, 0]);
  assert.ok(ev.some((e) => e.t === 'boom'));
  assert.ok(s.fighters[0]!.dmg > 50);
});

test('hitting a crate opens it and drops one item', () => {
  const s = fighting();
  const f = s.fighters[0]!;
  Object.assign(f, { x: 0, face: 1 });
  s.crates.push({ id: 7, kind: 0, x: 60, y: 0, vy: 0, on: 0, age: 10 });
  const ev = run(s, 10, (t) => [t === 0 ? ATK : 0, 0]);
  assert.equal(ev.filter((e) => e.t === 'crate').length, 1);
  assert.equal(s.crates.length, 0);
  assert.equal(s.items.length, 1);
  assert.equal(f.opened, 1);
});

test('soft platforms: jump up through, hold down to drop', () => {
  const s = fighting();
  const p = PLATS[3]!;
  const f = s.fighters[0]!;
  Object.assign(f, { x: (p.x0 + p.x1) / 2 });
  run(s, 70, (t) => [t < 20 ? JUMP : 0, 0]);
  assert.equal(f.on, 3);
  run(s, 60, (t) => [t < 12 ? DOWN : 0, 0]);
  assert.equal(f.on, 0);
});

test('every character can get back from below the edge', () => {
  for (const id of CHAR_IDS) {
    for (const x of [690, -690]) {
      const s = fighting(id, 'vit');
      const f = s.fighters[0]!;
      Object.assign(f, { x, y: 60, on: -1, act: FREE, vy: 6 });
      const mind = newMind();
      const rnd = seeded(3);
      for (let t = 0; t < 240 && f.on < 0 && f.act !== DEAD; t++) step(s, [think(s, 0, 2, mind, rnd), 0], []);
      assert.ok(f.on >= 0, `${id} from x=${x}`);
    }
  }
});

test('the rising special works once per airtime', () => {
  const s = fighting('meo');
  const f = s.fighters[0]!;
  Object.assign(f, { x: 200, y: -600, on: -1 }); // clear of every platform
  let rises = 0;
  let was = 0;
  run(s, 55, (t) => {
    if (f.rec && !was) rises++;
    was = f.rec;
    return [t % 10 === 0 ? UP | SPC : 0, 0];
  });
  assert.equal(rises, 1);
});

test('move data is consistent', () => {
  for (const c of Object.values(CHARS)) {
    assert.equal(c.moves.length, 8);
    for (const m of [...c.moves, ...Object.values(c.air ?? {}).map((m) => m!), ...(c.extra ?? []), ...WEAPONS, c.skill, c.ult]) {
      assert.ok(m.hits.length > 0 || m.shot || m.cast || m.counter || m.gain, `${m.name} does something`);
      if (m.next !== undefined) assert.ok(c.extra?.[m.next], `${c.id} ${m.name} goes on`);
      if (m.counter) assert.ok(c.extra?.[m.counter[2]], `${c.id} ${m.name} answers`);
      assert.ok(m.hits.every((h) => (h.g ?? 0) < 8), `${c.id} ${m.name}: too many groups`);
      for (const h of m.hits) assert.ok(h.a <= h.b && h.b < m.total, `${c.id} ${m.name}: hit outside the move`);
    }
  }
});

test('computer matches always finish, and a harder computer beats an easier one', () => {
  let wins = 0;
  CHAR_IDS.forEach((id, i) => {
    const s = botMatch(id, CHAR_IDS[(i + 3) % CHAR_IDS.length]!, 0, 2, 40 + i);
    assert.equal(s.phase, OVER);
    if (s.winner === 1) wins++;
  });
  assert.ok(wins >= CHAR_IDS.length * 0.75, `hard won ${wins} of ${CHAR_IDS.length}`);
});

test('2v2: teammates cannot hurt each other, and a team falls together', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'meo', team: 0 }, { char: 'vit', team: 1 }, { char: 'mon', team: 1 }], 4);
  assert.ok(s.fighters[1]!.x < 0 && s.fighters[2]!.x > 0, 'teams start on their own side');
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  Object.assign(s.fighters[0]!, { x: 0, face: 1 });
  Object.assign(s.fighters[1]!, { x: 40 });
  Object.assign(s.fighters[2]!, { x: 50 });
  run(s, 20, (t) => [t === 0 ? ATK : 0, 0, 0, 0]);
  assert.equal(s.fighters[1]!.dmg, 0);
  assert.ok(s.fighters[2]!.dmg > 0);

  Object.assign(s.fighters[2]!, { x: BLAST.x + 5, on: -1, lives: 1 });
  run(s, 1, () => []);
  assert.equal(s.phase, FIGHT, 'one of the two is still standing');
  Object.assign(s.fighters[3]!, { x: BLAST.x + 5, on: -1, lives: 1 });
  run(s, 1, () => []);
  assert.equal(s.phase, OVER);
  assert.equal(s.winner, 0);
});

test('with four fighters the mask trades only the picker and the nearest opponent', () => {
  const s = createState([0, 1, 2, 3].map((team) => ({ char: CHAR_IDS[team]!, team })), 4);
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  s.fighters.forEach((f, i) => Object.assign(f, { x: [-500, -300, 200, 500][i] }));
  grant(s, MASK);
  assert.deepEqual(s.fighters.map((f) => f.char), [CHAR_IDS[1], CHAR_IDS[0], CHAR_IDS[2], CHAR_IDS[3]]);
});

/** Two fighters face to face, the first about to press something. */
function facing(a: CharId, b: CharId, gap = 46): State {
  const s = fighting(a, b);
  Object.assign(s.fighters[0]!, { x: 0, face: 1 });
  Object.assign(s.fighters[1]!, { x: gap, face: -1 });
  return s;
}

test('combos: the same button again goes on, waiting ends it', () => {
  for (const id of CHAR_IDS) {
    if (CHARS[id].moves[0]!.next === undefined) continue;
    const s = facing(id, 'mon');
    const moves = new Set<number>();
    run(s, 70, (t) => { moves.add(s.fighters[0]!.act === 1 ? s.fighters[0]!.move : -1); return [t % 4 === 0 ? ATK : 0, 0]; });
    assert.ok([...moves].some((m) => m >= 19), `${id} has a second hit`);
  }
});

test('grabs hold the victim until the throw', () => {
  for (const id of CHAR_IDS) {
    const n = CHARS[id].moves.findIndex((m) => m.hits[0]?.hold);
    if (n < 0) continue;
    for (const high of [0, 1]) {
      const s = facing(id, 'li', 40);
      if (high) for (const f of s.fighters) Object.assign(f, { y: -430, on: -1, vy: 0 });
      const aim = [0, RIGHT, UP, DOWN][n % 4]! | (n > 3 ? SPC : ATK);
      const ev = run(s, 70, (t) => [t === 0 ? aim : 0, 0]);
      const hits = ev.filter((e) => e.t === 'hit' && e.to === 1);
      assert.ok(hits.length >= 2, `${id}: caught and thrown ${high ? 'in the air' : 'on the ground'}`);
      assert.ok(ev.some((e) => e.t === 'hit' && e.k > 5), `${id}: the throw launches`);
    }
  }
});

test('counters answer an attack instead of taking it', () => {
  for (const id of CHAR_IDS) {
    const n = CHARS[id].moves.findIndex((m) => m.counter);
    if (n < 0) continue;
    const s = facing('li', id);
    const ev = run(s, 40, (t) => [t === 6 ? ATK : 0, t === 0 ? DOWN | SPC : 0]);
    assert.ok(ev.some((e) => e.t === 'counter' && e.who === 1), `${id} counters`);
    assert.ok(s.fighters[0]!.dmg > 5 && s.fighters[1]!.dmg === 0);
  }
});

test('charging makes a move stronger', () => {
  for (const id of CHAR_IDS) {
    CHARS[id].moves.forEach((m, n) => {
      if (!m.charge) return;
      const aim = [0, RIGHT, UP, DOWN][n % 4]! | (n > 3 ? SPC : ATK);
      const deal = (hold: number) => {
        const s = facing(id, 'mon', m.shot || m.hits[0]!.x > 60 ? 90 : 50);
        run(s, 150, (t) => [t < hold ? aim : 0, 0]);
        return s.fighters[0]!.dealt;
      };
      assert.ok(deal(120) > deal(2) * 1.3 && deal(2) > 0, `${id} ${m.name}`);
    });
  }
});

test('bouncing off somebody gives a jump back', () => {
  for (const id of CHAR_IDS) {
    const m = CHARS[id].air?.[3];
    if (!m?.pogo) continue;
    const s = fighting(id, 'mon');
    Object.assign(s.fighters[1]!, { x: 0 });
    Object.assign(s.fighters[0]!, { x: 0, y: -185, on: -1, vy: 0, jumps: 0 });
    let up = 0;
    run(s, 45, (t) => { up = Math.min(up, s.fighters[0]!.vy); return [t === 1 ? DOWN | ATK : 0, 0]; });
    assert.ok(up < -7 && s.fighters[0]!.jumps > 0, `${id} ${m.name}`);
  }
});

test('every attack of every character can hurt somebody', () => {
  for (const id of CHAR_IDS) {
    for (let n = 0; n < 16; n++) {
      const base = n % 8;
      const air = n > 7;
      const m = air ? CHARS[id].air?.[base] : CHARS[id].moves[base]!;
      if (!m || m.counter || (m.gain && !m.hits.length)) continue;
      const aim = [0, RIGHT, UP, DOWN][base % 4]! | (base > 3 ? SPC : ATK);
      let hurt = false;
      for (const [dx, dy] of [[45, 0], [70, 0], [110, 0], [20, -90], [40, -60], [0, 130], [30, 90], [-50, 0], [10, 50], [250, 0], [70, 150]] as const) {
        const s = fighting(id, id === 'mon' ? 'li' : 'mon');
        const up = air ? -170 : 0;
        Object.assign(s.fighters[0]!, { x: 0, face: 1, y: up, on: air ? -1 : 0, vy: 0 });
        const y = Math.min(0, up + dy);
        Object.assign(s.fighters[1]!, { x: dx, y, on: y === 0 ? 0 : -1, vy: 0 });
        run(s, 200, (t) => [t === 0 ? aim : 0, 0]);
        if (s.fighters[0]!.dealt > 0) { hurt = true; break; }
      }
      assert.ok(hurt, `${id} ${air ? 'air ' : ''}${m.name} never hits`);
    }
  }
});

test('the giant: big, stubborn, and no use for a mask', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'cua', team: 1, boss: true }], 3);
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  Object.assign(s.fighters[0]!, { x: 0, face: 1 });
  Object.assign(s.fighters[1]!, { x: 70, inv: 0 });
  run(s, 20, (t) => [t === 0 ? ATK : 0, 0]);
  assert.ok(s.fighters[1]!.dmg > 0 && s.fighters[1]!.act !== STUN, 'small hits do not move it');
  grant(s, MASK);
  assert.equal(s.fighters[0]!.boss, 0);
  assert.equal(s.fighters[1]!.char, 'cua');
  assert.notEqual(s.fighters[0]!.char, 'li', 'the mask changes the picker instead');
});

test('own rules: lives, no crates, no surprises, training without end', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'vit', team: 1 }], 1, 0, { lives: 5, crates: 0, events: false, endless: true });
  assert.equal(s.fighters[0]!.lives, 5);
  const ev = run(s, 6000, () => [0, 0]);
  assert.ok(!ev.some((e) => e.t === 'crateland' || e.t === 'warn'));
  Object.assign(s.fighters[1]!, { x: BLAST.x + 5, on: -1 });
  run(s, 200, () => [0, 0]);
  assert.equal(s.fighters[1]!.lives, 5);
  assert.equal(s.phase, FIGHT);
  assert.equal(DEFAULT_RULES.lives, LIVES);
});

test('emotes: shown once, not spammed', () => {
  const s = fighting();
  const ev = run(s, 60, () => [3 << EMOTE_SHIFT, 0]);
  assert.equal(ev.filter((e) => e.t === 'emote').length, 1);
  assert.equal(s.fighters[0]!.emote, 3);
  assert.ok(s.fighters[0]!.emoteT > 0);
});

test('computer matches finish on every arena', () => {
  for (let map = CAKE_MAPS; map < MAPS.length; map++) {
    const s = createState([{ char: CHAR_IDS[map]!, team: 0 }, { char: CHAR_IDS[map + 6]!, team: 1 }], 5, map);
    const minds = [newMind(), newMind()];
    const rnd = seeded(map);
    while (s.phase !== OVER && s.tick < 60 * 600) step(s, [think(s, 0, 1, minds[0]!, rnd), think(s, 1, 1, minds[1]!, rnd)], []);
    assert.equal(s.phase, OVER, `map ${map}`);
  }
});

test('things that crawl along the floor cross the seam between the two halves', () => {
  for (const x of [-60, -61, -63.75, 0]) {
    const s = fighting('mon', 'li');
    Object.assign(s.fighters[0]!, { x, face: 1 });
    Object.assign(s.fighters[1]!, { x: -600 });
    run(s, 14, (t) => [t === 0 ? DOWN | ATK : 0, 0]);
    run(s, 14, () => [0, 0]);
    assert.equal(s.shots.filter((o) => o.kind === 'quake').length, 2, `stomping at x = ${x}`);
  }
});

// ---------------------------------------------------------------- double ultimates

/** Two against two on the cake, the first two side by side in the middle. */
function pairs(energy: [number, number]): State {
  const s = createState((['li', 'na', 'meo', 'vit'] as const).map((char, i) => ({ char, team: i < 2 ? 0 : 1 })), 5);
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  s.fighters[0]!.x = -40;
  s.fighters[1]!.x = 40;
  [s.fighters[0]!.energy, s.fighters[1]!.energy] = energy;
  return s;
}

test('double ultimate: a teammate next to the ultimate jumps in with half the energy', () => {
  const s = pairs([100, 60]);
  let ev = run(s, 1, () => [ULT, 0, 0, 0]);
  assert.ok(ev.some((e) => e.t === 'ult') && canJoin(s, 1));
  assert.ok(!canJoin(s, 0) && !canJoin(s, 2));
  run(s, 10, () => [ULT, 0, 0, 0]);
  ev = run(s, 1, () => [0, ULT, 0, 0]);
  const duo = ev.find((e) => e.t === 'duo');
  assert.ok(duo?.t === 'duo' && duo.who === 0 && duo.with === 1);
  assert.equal(s.fighters[1]!.energy, 0);
  assert.equal(s.shots.filter((o) => o.kind === 'bigdice').length, 2);
  assert.deepEqual(s.shots.map((o) => o.n), [Math.floor(s.pips / 6), s.pips % 6]);
  ev = run(s, 400, () => [0, 0, 0, 0]);
  assert.equal(ev.filter((e) => e.t === 'burst' && e.kind === 'bigdice').length, 2);
  assert.ok(s.fighters[2]!.dmg + s.fighters[3]!.dmg + 100 * (6 - s.fighters[2]!.lives - s.fighters[3]!.lives) > 20);
  assert.ok(!ev.some((e) => e.t === 'hit' && e.by < 2 && e.to < 2), 'never hurts the own side');
});

test('double ultimate: asking first, pressing together, and when it does not work', () => {
  let s = pairs([100, 55]);
  let ev = run(s, 1, () => [0, ULT, 0, 0]);
  assert.ok(ev.some((e) => e.t === 'call' && e.who === 1));
  run(s, 30, () => [0, 0, 0, 0]);
  ev = run(s, 1, () => [ULT, 0, 0, 0]);
  assert.ok(ev.some((e) => e.t === 'duo'), 'the call is answered');

  s = pairs([100, 100]);
  ev = run(s, 1, () => [ULT, ULT, 0, 0]);
  assert.ok(ev.some((e) => e.t === 'duo'), 'both on the same tick');
  assert.equal(ev.filter((e) => e.t === 'ult').length, 1);

  s = pairs([100, 40]);
  run(s, 1, () => [ULT, 0, 0, 0]);
  assert.ok(!canJoin(s, 1), 'too little energy');
  s = pairs([100, 100]);
  s.fighters[1]!.x = 400;
  run(s, 1, () => [ULT, 0, 0, 0]);
  assert.ok(!canJoin(s, 1), 'too far away');
  run(s, 5, () => [0, ULT, 0, 0]);
  assert.equal(s.duo, -1);
});

test('double ultimate: a computer teammate answers and joins', () => {
  let joined = 0;
  for (let seed = 1; seed <= 12; seed++) {
    // We ask with half the energy, the computer next to us has all of it; and the other way round.
    for (const energy of [[60, 100], [100, 60]] as [number, number][]) {
      const s = pairs(energy);
      const mind = newMind();
      const rnd = seeded(seed);
      for (let t = 0; t < 90 && s.duo < 0; t++) step(s, [t === 0 ? ULT : 0, think(s, 1, 2, mind, rnd), 0, 0], []);
      if (s.duo >= 0) joined++;
    }
  }
  assert.ok(joined >= 14, `only ${joined} of 24`);
});

// ---------------------------------------------------------------- home-made arenas

const HOME: Yard = tidy({
  name: 'Sân nhà Tí', scene: 5, float: false, ice: false,
  plats: [
    { x0: -200, x1: 0, y: -160, h: 0, move: { dx: 200, dy: 0 } },
    { x0: -500, x1: 500, y: 0, h: 140 },
    { x0: 560, x1: 720, y: -60, h: 0, move: { dx: 0, dy: -140 } },
  ],
  traps: [0, 1, 2, 3, 4, 5, 5].map((kind, i) => ({ kind, on: 1, x: 100 + i * 120, dir: i % 2 ? -1 : 1 })),
})!;

const home = (yard: Yard, chars: readonly CharId[] = ['li', 'vit']): State => {
  const s = createState(chars.map((char, team) => ({ char, team })), 3, YARD, { lives: 3, crates: 0, events: false, endless: false }, yard);
  while (s.phase !== FIGHT) step(s, [], []);
  return s;
};

test('arena codes: there and back, and nothing broken gets in', () => {
  assert.equal(HOME.plats[0]!.h, 140); // the widest solid ground comes first ...
  assert.ok(HOME.traps.every((t) => t.on === 0)); // ... and takes its gadgets along
  assert.deepEqual(unpack(pack(HOME)), HOME);
  assert.deepEqual(JSON.parse(JSON.stringify(HOME)), HOME);
  assert.ok(pack(HOME).length < 120);
  const code = pack(HOME);
  assert.equal(unpack(code.slice(0, -3)), null);
  assert.equal(unpack(code.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))), null);
  for (const junk of ['', 'x', '<script>', 'A'.repeat(300), code + code]) assert.equal(unpack(junk), null);
  assert.equal(tidy({ ...HOME, plats: [{ x0: 0, x1: 200, y: 0, h: 0 }], traps: [] }), null, 'no solid ground');
  assert.equal(tidy({ ...HOME, traps: [{ kind: 9, on: 0, x: 0, dir: 1 }] }), null);
  const wild = tidy({ ...HOME, name: 'a\u0000b\n'.repeat(30), plats: [{ x0: -5000, x1: 5000, y: 4000, h: 9 }, { x0: 900, x1: 901, y: 0, h: 60, move: { dx: 5000, dy: 0 } }], traps: [] })!;
  assert.ok(wild.plats.every((p) => p.x0 >= -960 && p.x1 <= 960 && p.y <= 200 && p.x1 + (p.move?.dx ?? 0) <= 960));
  assert.ok([...wild.name].length <= 20);
});

test('gadgets: spring, spikes, stove, fan, sling and jars', () => {
  // One kind at a time on an empty slab: together they push people out of each other's way.
  const put = (kind: number, then: number, held = 0) => {
    const traps = [{ kind, on: 0, x: 300, dir: 1 }, ...(kind === 5 ? [{ kind, on: 0, x: 800, dir: 1 }] : [])];
    const s = home(tidy({ ...HOME, plats: [HOME.plats[0]!], traps })!);
    const f = s.fighters[0]!;
    s.fighters[1]!.x = 480;
    f.x = trapAt(s, 0).x;
    f.inv = 0;
    const x = f.x;
    const ev = run(s, then, (t) => [t > 0 ? held : 0, 0]);
    return { s, f, ev, x };
  };
  assert.ok(put(0, 1).f.vy < -15);
  assert.ok(put(1, 300).f.dmg >= 7);
  const stove = put(2, 300);
  assert.ok(stove.f.dmg >= 4 && stove.ev.some((e) => e.t === 'hit' && e.by === 2)); // nobody gets the credit
  const fan = put(3, 30);
  assert.ok(fan.f.x - fan.x > 40);
  const sling = put(SLING, 400);
  assert.ok(sling.ev.some((e) => e.t === 'sling') && sling.f.dmg > 0);
  const jar = put(5, 4, DOWN);
  assert.ok(jar.ev.some((e) => e.t === 'jar'));
  assert.ok(Math.abs(jar.f.x - trapAt(jar.s, 1).x) < 5 && jar.f.vy < 0);
});

test('home-made arenas: whole matches by the computer, the same twice, and tickets lead back', () => {
  let away = false;
  let back = false;
  for (let seed = 1; seed < 9; seed++) {
    away = false;
    const s = createState([{ char: 'coc', team: 0 }, { char: 'bot', team: 1 }], seed, YARD, undefined, HOME);
    const minds = s.fighters.map(() => newMind());
    let n = seed;
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const twin = cloneState(s);
    for (let t = 0; t < 5000 && s.phase !== OVER; t++) {
      if (t % 900 === 899) grant(s, TICKET), grant(twin, TICKET);
      const row = s.fighters.map((_, i) => think(s, i, 1, minds[i]!, rnd));
      step(s, row, []);
      step(twin, row, []);
      assert.equal(s.plats.length, arena(s) === YARD ? HOME.plats.length : 9);
      if (arena(s) !== YARD) away = true;
      else if (away) back = true;
    }
    assert.deepEqual(twin, s);
  }
  assert.ok(back);
});
