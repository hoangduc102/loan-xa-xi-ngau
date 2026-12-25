import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newMind, think, type Level } from '../src/game/bot.ts';
import {
  BLAST, BOMB_TICKS, CHARS, CHAR_IDS, ENERGY_FULL, HAMMER_MOVE, HAMMER_USES, ITEM_NAMES, ITEM_WEIGHTS, LAYOUTS, LIVES, PLATS, SPLIT_GAP,
  ULT_FREEZE,
} from '../src/game/data.ts';
import { bodyOf, cloneState, createState, step } from '../src/game/sim.ts';
import {
  ATK, BAND, BOMB, BUN, CHILI, DEAD, DOWN, DURIAN, FIGHT, FREE, HAMMER, JUMP, KNIFE, LEFT, LEMON, LIXI, MASK, MIRROR, MIX, OUT, OVER,
  RIGHT, SKILL, SPC, SPEAKER, TEA, TICKET, ULT, UP,
  type CharId, type Ev, type State,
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
    for (const f of s.fighters) assert.ok(Number.isFinite(f.x + f.y + f.vx + f.vy + f.dmg), `${a} vs ${b}: broken number`);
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
  run(s, 200, () => [Math.floor(rnd() * 1024), Math.floor(rnd() * 1024)]);
  const copy = cloneState(s);
  const script = Array.from({ length: 900 }, () => [Math.floor(rnd() * 1024), Math.floor(rnd() * 1024)]);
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
  s.items.push({ id: 99, kind, x: f.x, y: f.y, vx: 0, vy: 0, on: f.on, age: 20 });
  return run(s, 1, () => [0, 0]);
}

test('every item kind has a name and can drop', () => {
  assert.equal(ITEM_NAMES.length, ITEM_WEIGHTS.length);
  assert.ok(ITEM_WEIGHTS.every((w) => w > 0));
});

test('dizzy candy: right goes left', () => {
  const s = fighting();
  grant(s, MIX);
  const x = s.fighters[0]!.x;
  run(s, 20, () => [RIGHT, 0]);
  assert.ok(s.fighters[0]!.x < x - 20);
});

test('mask: each player steers the other body, then gets their own back', () => {
  const s = fighting();
  grant(s, MASK);
  const [a, b] = s.fighters.map((f) => f.x) as [number, number];
  run(s, 15, () => [LEFT, 0]);
  assert.equal(s.fighters[0]!.x, a);
  assert.ok(s.fighters[1]!.x < b - 20);
  s.swapT = 1;
  run(s, 1, () => [0, 0]);
  run(s, 15, () => [LEFT, 0]);
  assert.ok(s.fighters[0]!.x < a - 20);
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
  grant(s, TICKET);
  assert.notEqual(s.map, 0);
  run(s, 90, () => [0, 0]);
  const [x, y] = LAYOUTS[s.map]![2]!;
  assert.ok(Math.abs((s.plats[3]!.x0 + s.plats[3]!.x1) / 2 - x) < 0.01);
  assert.equal(f.on, 3);
  assert.ok(Math.abs(f.y - y) < 0.01 && Math.abs(f.x - x) < 1);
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
  const s = fighting();
  for (const f of s.fighters) f.inv = 1e9;
  s.eventT = 2;
  const ev = run(s, 900, () => [0, 0]);
  assert.ok(ev.some((e) => e.t === 'warn'));
  assert.equal(s.shots.length, 0);
  assert.equal(s.windT, 0);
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
  assert.equal(give(HAMMER).f.hammer, HAMMER_USES);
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
  s.crates.push({ id: 7, x: 60, y: 0, vy: 0, on: 0, age: 10 });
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
    for (const m of [...c.moves, HAMMER_MOVE, c.skill, c.ult]) {
      assert.ok(m.hits.length > 0 || m.shot || m.cast, `${m.name} does something`);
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
  assert.ok(wins >= 6, `hard won ${wins} of 8`);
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

test('with four fighters the mask swaps only the picker and the nearest opponent', () => {
  const s = createState([0, 1, 2, 3].map((team) => ({ char: CHAR_IDS[team]!, team })), 4);
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  s.fighters.forEach((f, i) => Object.assign(f, { x: [-500, -300, 200, 500][i] }));
  grant(s, MASK);
  assert.deepEqual([0, 1, 2, 3].map((i) => bodyOf(s, i)), [1, 0, 2, 3]);
  const x = s.fighters.map((f) => f.x);
  run(s, 12, () => [RIGHT, 0, 0, 0]);
  assert.ok(s.fighters[1]!.x > x[1]! + 20);
  assert.equal(s.fighters[0]!.x, x[0]);
});
