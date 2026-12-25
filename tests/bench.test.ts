// The workshop: what a drag does to an arena.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bench } from '../src/bench.ts';
import { trapAt } from '../src/game/sim.ts';
import { BOX, JAR, MAX_PLATS, pack, SPRING, tidy, unpack } from '../src/game/yard.ts';
import { blank, SAMPLES } from '../src/yards.ts';

/** Presses at one spot, moves to another in a few steps, and lets go. */
function drag(b: Bench, x0: number, y0: number, x1: number, y1: number): void {
  b.down(x0, y0, 20);
  for (let k = 1; k <= 4; k++) b.move(x0 + ((x1 - x0) * k) / 4, y0 + ((y1 - y0) * k) / 4);
  b.up();
}

test('samples and the empty lot are arenas that survive their own link', () => {
  for (const y of [blank(), ...SAMPLES]) assert.deepEqual(unpack(pack(y)), y);
  assert.equal(new Set(SAMPLES.map((y) => y.name)).size, SAMPLES.length);
});

test('platforms: dragged on the grid, never out of the lot, one step to undo', () => {
  const b = new Bench(blank());
  drag(b, 260, -150, 333, -259);
  const p = b.yard.plats[2]!;
  assert.deepEqual([p.x0, p.x1, p.y], [240, 440, -260]);
  assert.deepEqual(b.state.plats[2]!.y, -260); // the picture follows
  drag(b, 300, -250, 304, -247);
  assert.equal(b.yard.plats[2]!.x0, 240, 'a trembling finger moves nothing');
  drag(b, 300, -250, 5000, -5000);
  assert.deepEqual([b.yard.plats[2]!.x1, b.yard.plats[2]!.y], [BOX.x, BOX.top]);
  b.undo();
  b.undo();
  assert.deepEqual(b.yard, blank());
  assert.ok(!b.canUndo);
});

test('platforms: pulled at the ends, sent drifting, copied and taken away', () => {
  const b = new Bench(blank());
  b.add(SPRING, 0, -60, false);
  assert.deepEqual(trapAt(b.state, 0), { x: 0, y: 0 });
  b.down(0, 60, 20); // the slab
  b.up();
  drag(b, -440, 35, -600, 35);
  assert.equal(b.yard.plats[0]!.x0, -600);
  assert.equal(trapAt(b.state, 0).x, 0, 'gadgets stay where they are');
  drag(b, 440, 35, -5000, 35);
  assert.equal(b.yard.plats[0]!.x1 - b.yard.plats[0]!.x0, 160);
  assert.ok(trapAt(b.state, 0).x < b.yard.plats[0]!.x1, 'gadgets are pulled back onto it');
  assert.notEqual(b.remove(), '', 'the last solid ground stays');
  assert.equal(b.plat({ move: { dx: 200, dy: 0 } }), '');
  drag(b, -520 + 200, 35, -520 + 10, 35 - 150);
  assert.deepEqual([b.yard.plats[0]!.move!.dx, b.yard.plats[0]!.move!.dy], [0, -140]);
  assert.equal(b.copy(), '');
  assert.deepEqual(b.picked, { what: 'plat', i: 3 });
  b.down(-520, 30, 20);
  b.up();
  assert.equal(b.picked!.i, 0);
  assert.equal(b.remove(), '');
  assert.equal(b.yard.traps.length, 0, 'gadgets go with their platform');
  assert.ok(tidy(b.yard));
});

test('gadgets: pulled out of the tray, moved to another platform, and limits', () => {
  const b = new Bench(blank());
  assert.equal(b.add(JAR, 400, 300, true), '');
  b.move(0, -40);
  b.move(-250, -200);
  b.up();
  assert.equal(b.yard.traps[0]!.on, 1);
  assert.deepEqual(trapAt(b.state, 0), { x: -240, y: -160 });
  b.undo();
  assert.equal(b.yard.traps.length, 0, 'pulling it in was one step');
  while (b.yard.plats.length < MAX_PLATS) assert.equal(b.add('soft', 0, -200, false), '');
  assert.notEqual(b.add('solid', 0, 0, false), '');
  for (let i = 0; i < 10; i++) assert.equal(b.add(i % 6, i * 60 - 300, -30, false), '');
  assert.notEqual(b.add(0, 0, 0, false), '');
  assert.ok(pack(tidy(b.yard)!).length < 160);
});

test('the camera leaves room for the tools', () => {
  const b = new Bench(blank());
  for (const [w, h, inset] of [[1440, 810, { l: 190, t: 64, r: 8, b: 90 }], [844, 340, { l: 108, t: 50, r: 8, b: 60 }], [414, 517, { l: 6, t: 60, r: 6, b: 10 }]] as const) {
    b.inset = inset;
    const c = b.camera(w, h);
    const u = (c.zoom * h) / 720;
    const at = (x: number, y: number) => [w / 2 + (x - c.x) * u, h / 2 + (y - c.y) * u] as const;
    const [left, up] = at(-BOX.x, BOX.top);
    const [right, down] = at(BOX.x, BOX.bottom);
    assert.ok(left >= inset.l && right <= w - inset.r && up >= inset.t && down <= h - inset.b, `${w}x${h}`);
  }
});
