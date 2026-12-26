// The match of the day, the lessons of the first match, and how easy "easy" is.

import assert from 'node:assert/strict';
import test from 'node:test';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });

const { newMind, think } = await import('../src/game/bot.ts');
const { CHAR_IDS } = await import('../src/game/data.ts');
const { createState, moveOf, step } = await import('../src/game/sim.ts');
const T = await import('../src/game/types.ts');
const D = await import('../src/daily.ts');
const { Coach, LESSONS } = await import('../src/coach.ts');
const { book, mercy, winsInARow } = await import('../src/progress.ts');

const DAY = 20_813; // 26 December 2026, a Saturday
type State = import('../src/game/types.ts').State;
type Ev = import('../src/game/types.ts').Ev;

test('the day changes at midnight in Việt Nam and knows its name', () => {
  assert.equal(D.dayOf(Date.UTC(2026, 11, 25, 16, 59, 59)), DAY - 1);
  assert.equal(D.dayOf(Date.UTC(2026, 11, 25, 17, 0, 0)), DAY);
  assert.equal(D.WEEKDAYS[D.weekday(DAY)], 'Thứ Bảy');
  assert.deepEqual(D.dateOf(DAY), { d: 26, m: 12 });
  assert.equal(D.untilNext(Date.UTC(2026, 11, 26, 15, 30)), '1 giờ 30 phút');
  assert.equal(D.untilNext(Date.UTC(2026, 11, 26, 16, 59)), '1 phút');
});

test('the same day asks the same of everybody, and other days ask something else', () => {
  assert.deepEqual(JSON.stringify(D.puzzleOf(DAY)), JSON.stringify(D.puzzleOf(DAY)));
  assert.equal(D.puzzleOf(DAY).no, 1);
  const chars = new Set<string>();
  const start = Math.ceil(DAY / CHAR_IDS.length) * CHAR_IDS.length;
  for (let d = start; d < start + CHAR_IDS.length; d++) chars.add(D.puzzleOf(d).char);
  assert.equal(chars.size, CHAR_IDS.length, 'everybody gets a turn before anybody comes back');
  for (let d = DAY; d < DAY + 400; d++) {
    const p = D.puzzleOf(d);
    assert.ok(p.foes.every((f) => f.char !== p.char), 'never against oneself');
    assert.equal(p.foes.some((f) => f.boss), D.weekday(d) === 6, 'giants come on Sundays');
  }
});

/** Plays a day with the computer in the player's place. */
function playDay(day: number, seed: number): { s: State; t: import('../src/daily.ts').Throw } {
  const p = D.puzzleOf(day);
  const { setup, brains, rnd } = D.matchOf(p, 0);
  const s = createState(setup.slots, setup.seed, setup.map, setup.rules, setup.yard);
  const referee = new D.Referee(p, s);
  const minds = s.fighters.map(() => newMind());
  const mine = D.dice(seed);
  for (let t = 0; t < 60 * 400 && s.phase !== T.OVER; t++) {
    const ev: Ev[] = [];
    step(s, s.fighters.map((_, i) => think(s, i, i ? brains[i]! : 2, minds[i]!, i ? rnd : mine)), ev);
    p.twist.run(s);
    referee.tick(s, ev);
    assert.equal(s.fighters[0]!.char, p.char, 'nobody loses the character of the day');
  }
  return { s, t: referee.throw(s) };
}

test('every kind of day can be played to its end and is scored from 3 to 18', () => {
  const totals: number[] = [];
  for (let d = DAY; d < DAY + 42; d++) {
    const { s, t } = playDay(d, d);
    assert.equal(s.phase, T.OVER, `day ${d} ends`);
    assert.ok(t.faces.every((f) => Number.isInteger(f) && f >= 1 && f <= 6), JSON.stringify(t));
    assert.equal(t.total, t.faces[0] + t.faces[1] + t.faces[2]);
    assert.ok(t.said.every((x) => x.length > 3 && x.length < 60));
    if (s.winner === 0) assert.ok(t.faces[0] >= 4);
    else assert.ok(t.faces[0] <= 3);
    totals.push(t.total);
  }
  assert.ok(new Set(totals).size > 5, `scores tell people apart: ${totals}`);
});

test('three throws a day, the best one counts, flags and rows', () => {
  const thrown = (a: number, b: number, c: number) => ({ faces: [a, b, c] as const, said: ['a', 'b', 'c'] as const, total: a + b + c });
  for (const [d, t] of [[DAY - 2, thrown(1, 1, 2)], [DAY - 1, thrown(2, 2, 2)]] as const) {
    D.spend(d);
    assert.equal(D.score(d, t), true);
  }
  assert.equal(D.row(DAY), 2, 'today is not over yet');
  assert.equal(D.left(DAY), 3);
  D.spend(DAY);
  assert.equal(D.left(DAY), 2);
  assert.equal(D.score(DAY, thrown(4, 3, 3)), true);
  D.spend(DAY);
  assert.equal(D.score(DAY, thrown(1, 3, 3)), false);
  assert.equal(D.best(DAY)!.total, 10);
  D.spend(DAY);
  assert.equal(D.left(DAY), 0);
  assert.equal(D.row(DAY), 3);
  assert.deepEqual(D.week(DAY), [0, 0, 0, 4, 6, 10, 0]);
  assert.equal(D.left(DAY + 1), 3);
  assert.equal(D.best(DAY + 1), null);
  assert.equal(D.score(DAY + 1, thrown(6, 6, 6)), false, 'a match that began before midnight belongs to no day');
});

test('a dare survives the trip, and a broken one does no harm', () => {
  Object.assign(globalThis, { location: { origin: 'https://a.b', pathname: '/c/' } });
  const d = { day: DAY, total: 14, name: 'Bé Na & Tí' };
  assert.deepEqual(D.readDare(new URL(D.dareLink(d)).hash), d);
  for (const bad of ['', '#thach=1.2', '#thach=20813.2.A', '#thach=20813.19.A', '#san=abc']) assert.equal(D.readDare(bad), null);
  assert.equal(D.readDare('#thach=20813.9.%E0%A4%A')!.name, 'Bạn của bạn');
  assert.equal(D.readDare(`#thach=20813.9.${encodeURIComponent('x'.repeat(40))}`)!.name.length, 14);
});

test('the lessons follow what the player does, and the partner waits until they are through', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'mon', team: 1 }], 5, 0, { lives: 3, crates: 1, events: false, endless: false });
  const c = new Coach(true);
  const foe = newMind();
  const rnd = D.dice(3);
  let shown = 0;
  const seen: number[] = [];
  const run = (input: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const ev: Ev[] = [];
      step(s, [input, think(s, 1, c.brain(0), foe, rnd, 1)], ev);
      c.tick(s, ev, 0);
      if (c.advice && c.advice.face !== shown && c.advice.face) seen.push(shown = c.advice.face);
    }
  };
  run(0, 200);
  assert.equal(c.advice!.face, 1);
  assert.equal(c.brain(0), -1);
  assert.equal(s.fighters[1]!.x, 300, 'the partner stands still');
  assert.equal(s.crates.length, 0);
  run(T.RIGHT, 40);
  run(0, 60);
  assert.equal(c.advice!.face, 2);
  run(T.JUMP, 3);
  run(0, 18);
  run(T.JUMP, 3);
  run(0, 120);
  assert.equal(c.advice!.face, 3);
  for (let i = 0; i < 400 && c.advice?.face !== 4; i++) {
    const gap = s.fighters[1]!.x - s.fighters[0]!.x;
    run(Math.abs(gap) > 70 ? (gap > 0 ? T.RIGHT : T.LEFT) : i % 2 ? T.ATK | (gap > 0 ? T.RIGHT : T.LEFT) : 0, 4);
  }
  assert.equal(c.advice!.face, 4);
  run(0, 60);
  run(T.SPC, 3);
  run(0, 100);
  assert.equal(c.advice!.face, 5);
  assert.equal(c.brain(0), 0, 'now it fights');
  Object.assign(s.fighters[1]!, { x: 2400, on: -1, last: 0, lastT: 200 });
  run(0, 60);
  assert.equal(c.advice!.face, 6);
  assert.equal(s.fighters[0]!.energy, 100, 'nobody has to wait for the ultimate');
  Object.assign(s.fighters[0]!, { x: 0, y: 0, on: 0, act: T.FREE, stun: 0 });
  run(T.ULT, 3);
  run(0, 400);
  assert.ok(c.over);
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6]);
  assert.equal(LESSONS.length, 6);
});

test('losing twice in a row makes the computer hold back, winning takes some of it away', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'na', team: 1 }], 5);
  s.phase = T.OVER;
  const end = (winner: number, more = {}) => { s.winner = winner; book(s, 0, { online: false, floor: 0, lives: 3, ...more }); };
  assert.equal(mercy(), 0);
  end(1);
  assert.equal(mercy(), 0, 'once is nothing');
  end(1);
  const one = mercy();
  assert.ok(one > 0);
  end(1, { daily: true });
  end(1, { online: true });
  assert.equal(mercy(), one, 'other matches have nothing to do with it');
  end(1); end(1); end(1);
  assert.equal(mercy(), 1);
  end(0);
  assert.ok(mercy() < 1);
  end(0); end(0);
  assert.equal(mercy(), 0);
  assert.equal(winsInARow(), 3);
});

/** Somebody who has never played: slow, walks up to the other one and presses whatever is at hand. */
function beginner(level: 0 | 1 | 2, ease: number, matches: number): number {
  let wins = 0;
  for (let seed = 1; seed <= matches; seed++) {
    const pick = (k: number) => CHAR_IDS[(seed * k + 3) % CHAR_IDS.length]!;
    const s = createState([{ char: pick(1), team: 0 }, { char: pick(7), team: 1 }], seed, 0);
    const mind = newMind();
    const rnd = D.dice(seed * 101);
    let held = 0;
    for (let t = 0; t < 60 * 300 && s.winner < 0; t++) {
      const [f, e] = s.fighters as [State['fighters'][number], State['fighters'][number]];
      if (t % 22 === 0) {
        const dx = e.x - f.x;
        const out = f.on < 0 && Math.abs(f.x) > 600;
        held = out ? (f.x > 0 ? T.LEFT : T.RIGHT) | (rnd() < 0.7 ? T.JUMP : 0) | (f.jumps ? 0 : T.UP | T.SPC)
          : rnd() < 0.25 ? 0 : Math.abs(dx) > 105 ? (dx > 0 ? T.RIGHT : T.LEFT) : rnd() < 0.3 ? T.SPC : 0;
        if (f.on >= 0 && Math.abs(f.x + (held & T.RIGHT ? 80 : held & T.LEFT ? -80 : 0)) > 600) held = 0;
      }
      const near = Math.abs(e.x - f.x) < 130 && t % 12 < 4;
      step(s, [(t % 22 < 17 ? held : 0) | (near ? T.ATK : 0), think(s, 1, level, mind, rnd, ease)], []);
    }
    if (s.winner === 0) wins++;
  }
  return wins / matches;
}

test('easy is easy: a beginner wins about half, and the levels are steps', () => {
  const [easy, normal, gentle] = [beginner(0, 0, 40), beginner(1, 0, 40), beginner(0, 1, 40)];
  const said = `easy ${easy}, normal ${normal}, gentle ${gentle}`;
  assert.ok(easy >= 0.45, said);
  assert.ok(normal < easy - 0.15, said);
  assert.ok(gentle > easy, said);
});

test('nobody lunges off the edge by accident, but whoever walks still falls', () => {
  const s = createState([{ char: 'li', team: 0 }, { char: 'na', team: 1 }], 5, 0);
  while (s.phase !== T.FIGHT) step(s, [0, 0], []);
  s.crateT = s.eventT = 1e9;
  const f = s.fighters[0]!;
  const edge = Math.max(...s.plats.filter((p) => p.h > 0).map((p) => p.x1));
  let tried = 0;
  for (const char of CHAR_IDS) {
    Object.assign(f, { char, x: edge - 12, y: s.plats[0]!.y, on: 0, vx: 0, vy: 0, act: T.FREE, face: 1, prev: 0, energy: 0, skillCd: 999 });
    step(s, [T.ATK | T.RIGHT, 0], []);
    if (f.act !== T.ATTACK || moveOf(f).push?.some((p) => (p.vy ?? 0) < 0)) continue; // a leap is a leap
    for (let t = 0; t < 90 && f.act === T.ATTACK; t++) step(s, [0, 0], []);
    tried++;
    assert.ok(f.x <= edge + 9, `${char} stays: ${f.x} of ${edge}`);
  }
  assert.ok(tried > 6, `${tried} characters`);
  Object.assign(f, { x: edge - 12, y: s.plats[0]!.y, on: 0, vx: 0, vy: 0, act: T.FREE, prev: 0 });
  for (let t = 0; t < 30; t++) step(s, [T.RIGHT, 0], []);
  assert.equal(f.on, -1);
});
