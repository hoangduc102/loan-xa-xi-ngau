// What surrounds a match: the tower, the replay of the last blow, and the quests.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLAST, CHAR_IDS } from '../src/game/data.ts';
import { MAPS } from '../src/game/maps.ts';
import { createState, step } from '../src/game/sim.ts';
import { FIGHT, LEFT, OVER, RIGHT, type Ev, type State } from '../src/game/types.ts';
import { LocalPlay } from '../src/play.ts';
import { book, isDone, owns, QUESTS, watch } from '../src/progress.ts';
import { Recorder } from '../src/replay.ts';
import { FLOORS, towerMatch } from '../src/tower.ts';

function duel(): State {
  const s = createState([{ char: 'li', team: 0 }, { char: 'vit', team: 1, lives: 1 }], 3);
  while (s.phase !== FIGHT) step(s, [], []);
  s.crateT = s.eventT = 1e9;
  return s;
}

test('tower: five floors on real arenas, a giant on top, and never yourself as the opponent', () => {
  assert.equal(FLOORS.length, 5);
  for (let floor = 1; floor <= FLOORS.length; floor++) {
    for (const char of CHAR_IDS) {
      const { setup, brains } = towerMatch(char, 0, floor);
      assert.equal(brains.length, setup.slots.length);
      assert.ok(setup.map < MAPS.length);
      assert.ok(setup.slots.slice(1).every((s) => s.team === 1 && s.char !== char));
      assert.equal(setup.slots.some((s) => s.boss), floor === FLOORS.length);
      createState(setup.slots, setup.seed, setup.map, setup.rules);
    }
  }
});

test('two at one keyboard: each has their own buttons, together up the tower or against each other', () => {
  for (let floor = 1; floor <= FLOORS.length; floor++) {
    const { setup, brains } = towerMatch('li', 3, floor, 'na');
    const giant = FLOORS[floor - 1]!.boss;
    assert.deepEqual(setup.slots.map((s) => s.team), giant ? [0, 0, 1] : [0, 0, 1, 1]);
    assert.deepEqual([setup.me, setup.pal, setup.who[0]!.name, setup.who[1]!.name], [0, 1, 'Người 1', 'Người 2']);
    assert.ok(setup.slots.slice(2).every((s) => s.char !== 'li' && s.char !== 'na'));
    const p = new LocalPlay(setup, brains);
    p.state.eventT = p.state.crateT = 1e9;
    while (p.state.phase !== FIGHT) p.tick(() => 0, []);
    for (const f of p.state.fighters.slice(2)) f.stop = 1e9;
    const [a, b] = p.state.fighters.map((f) => f.x) as [number, number];
    for (let t = 0; t < 12; t++) p.tick((player = 0) => (player ? LEFT : RIGHT), []);
    assert.ok(p.state.fighters[0]!.x > a + 10 && p.state.fighters[1]!.x < b - 10);
  }
});

test('replay: the last seconds before the final knock-out, played slowly to the end', () => {
  const s = duel();
  const tape = new Recorder();
  const tick = () => {
    const ev: Ev[] = [];
    step(s, [], ev);
    tape.note(s, ev);
  };
  for (let t = 0; t < 200; t++) tick();
  assert.equal(tape.play([], 0, -1), null, 'nothing to show while the match is on');
  Object.assign(s.fighters[1]!, { x: BLAST.x + 5, on: -1 });
  for (let t = 0; t < 100; t++) tick();
  assert.equal(s.phase, OVER);
  const film = tape.play([], 0, -1)!;
  const start = film.state.tick;
  const ev: Ev[] = [];
  let frames = 0;
  while (!film.done && frames < 1000) {
    film.frame(1000 / 60, () => 0, ev);
    assert.ok(film.alpha >= 0 && film.alpha <= 1);
    frames++;
  }
  assert.ok(film.done && film.state.tick - start > 60);
  assert.ok(frames > (film.state.tick - start) * 1.3, 'slower than life');
  assert.equal(ev.filter((e) => e.t === 'ko').length, 1);
  assert.ok(!ev.some((e) => e.t === 'over'));
});

test('quests: every accessory has one, and playing completes them', () => {
  assert.deepEqual(QUESTS.map((q) => q.hat), QUESTS.map((_, i) => i + 1));
  assert.ok(owns(0) && !owns(1));
  const s = duel();
  assert.deepEqual(book(s, 0, { online: false, floor: 0, lives: 3 }), [], 'an unfinished match does not count');
  watch([{ t: 'counter', x: 0, y: 0, who: 0 }, { t: 'counter', x: 0, y: 0, who: 1 }], s, 0);
  Object.assign(s.fighters[1]!, { x: BLAST.x + 5, on: -1 });
  step(s, [], []);
  const earned = book(s, 0, { online: false, floor: 5, lives: 3 });
  assert.deepEqual(earned.map((q) => q.hat), [1, 7, 8, 9], 'first match, flawless, and the whole tower');
  assert.ok(owns(1) && isDone(QUESTS[0]!) && !owns(2));
  assert.deepEqual(book(s, 0, { online: false, floor: 0, lives: 3 }), [], 'only once');
});
