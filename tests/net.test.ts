import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newMind, think } from '../src/game/bot.ts';
import { ATK, EMOTE_SHIFT, FIGHT, INPUT_MASK, JUMP, RIGHT, type Ev } from '../src/game/types.ts';
import { GuestRoom } from '../src/net/guest.ts';
import { HostRoom } from '../src/net/host.ts';
import type { Link, LinkEvents } from '../src/net/link.ts';
import { BUILD, cleanName, hashState, readInputs, readTicks, readToGuest, readToHost, writeInputs, writeTicks } from '../src/net/protocol.ts';
import { DEFAULT_OPTIONS, readOptions, type MatchSetup, type Mode, type RoomTrouble, type RoomView } from '../src/net/types.ts';

const TICK = 1000 / 60;

function seeded(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Weather { delay: number; jitter: number; loss: number }

/** A made-up internet between named machines, driven by a clock we control. */
class FakeNet {
  time = 0;
  private readonly weather: Weather;
  private readonly rnd = seeded(77);
  private readonly ends = new Map<string, LinkEvents>();
  private mail: { at: number; to: string; run: (e: LinkEvents) => void }[] = [];
  private readonly lastReliable = new Map<string, number>();

  constructor(weather: Weather) {
    this.weather = weather;
  }

  link(name: string, events: LinkEvents): Link {
    this.ends.set(name, events);
    for (const other of this.ends.keys()) {
      if (other === name) continue;
      this.post(name, 0, (e) => e.join(other));
      this.post(other, 0, (e) => e.join(name));
    }
    const travel = () => this.weather.delay + this.rnd() * this.weather.jitter;
    return {
      send: (peer, msg) => {
        const copy: unknown = JSON.parse(JSON.stringify(msg));
        // Reliable: arrives in order, and a lost piece costs a retransmission.
        const at = Math.max(this.time + travel() + (this.rnd() < this.weather.loss ? 200 : 0), this.lastReliable.get(name + peer) ?? 0);
        this.lastReliable.set(name + peer, at);
        this.mail.push({ at, to: peer, run: (e) => e.message(name, copy) });
      },
      fast: (peer, data) => {
        if (this.rnd() < this.weather.loss) return;
        const copy = data.slice().buffer;
        this.mail.push({ at: this.time + travel(), to: peer, run: (e) => e.fast(name, copy) });
      },
      close: () => this.cut(name),
    };
  }

  private post(to: string, delay: number, run: (e: LinkEvents) => void): void {
    this.mail.push({ at: this.time + delay, to, run });
  }

  cut(name: string): void {
    if (!this.ends.delete(name)) return;
    for (const other of this.ends.keys()) this.post(other, 5, (e) => e.leave(name));
  }

  advance(ms: number): void {
    this.time += ms;
    const due = this.mail.filter((m) => m.at <= this.time).sort((a, b) => a.at - b.at);
    this.mail = this.mail.filter((m) => m.at > this.time);
    for (const m of due) {
      const e = this.ends.get(m.to);
      if (e) m.run(e);
    }
  }
}

class Guest {
  room: GuestRoom;
  view: RoomView | null = null;
  setup: MatchSetup | null = null;
  troubles: (RoomTrouble | null)[] = [];
  events: Ev[] = [];
  hz: number;
  due = 0;
  worstSlip = 0;
  delays: number[] = [];
  private readonly mind = newMind();
  private readonly rnd: () => number;

  constructor(net: FakeNet, name: string, id: string, hz = 60, seed = 1) {
    this.hz = hz;
    this.rnd = seeded(seed);
    const events: LinkEvents = {
      join: (p) => this.room.onJoin(p),
      leave: (p) => this.room.onLeave(p),
      message: (p, m) => this.room.onMessage(p, m),
      fast: (p, d) => this.room.onFast(p, d),
      blocked: () => this.room.onBlocked(),
    };
    this.room = new GuestRoom(net.link(name, events), 'ABCD2345', id, name, 'meo', 2, {
      room: (v) => { this.view = v; },
      start: (s) => { this.setup = s; },
      trouble: (t) => { this.troubles.push(t); },
    }, () => net.time);
  }

  frame(buttons?: () => number): void {
    const m = this.room.match;
    this.room.frame(1000 / this.hz, () => buttons?.() ?? (m ? think(m.guess, this.setup!.me, 1, this.mind, this.rnd) : 0), this.events);
    if (m) for (let i = 0; i < m.slipX.length; i++) this.worstSlip = Math.max(this.worstSlip, Math.abs(m.slipX[i]!));
  }
}

function openRoom(net: FakeNet, mode: Mode): { host: HostRoom; toasts: string[] } {
  const toasts: string[] = [];
  let host: HostRoom;
  const link = net.link('chu', {
    join: () => {},
    leave: (p) => host.onLeave(p),
    message: (p, m) => host.onMessage(p, m),
    fast: (p, d) => host.onFast(p, d),
    blocked: () => {},
  });
  host = new HostRoom(link, 'ABCD2345', 'Chủ', 'vit', 1, mode, 1, { changed: () => {}, toast: (t) => toasts.push(t) }, () => net.time);
  return { host, toasts };
}

/** Runs everybody for `ms`, the host at 60 ticks a second and each guest at its own frame rate. */
function run(net: FakeNet, host: HostRoom, guests: Guest[], ms: number, hostKeys: () => number = () => 0, keys?: () => number): Ev[] {
  const ev: Ev[] = [];
  const end = net.time + ms;
  let nextTick = net.time;
  while (net.time < end) {
    net.advance(1);
    while (host.state && nextTick <= net.time) {
      nextTick += TICK;
      host.tick(hostKeys(), ev);
    }
    for (const g of guests) {
      g.due -= 1;
      if (g.due <= 0) {
        g.due += 1000 / g.hz;
        g.frame(keys);
      }
    }
  }
  return ev;
}

test('names from other people are cut down to something harmless', () => {
  assert.equal(cleanName('  Bin\n\u202E đẹp   trai  '), 'Bin đẹp trai');
  assert.equal(cleanName('x'.repeat(500)).length, 14);
  assert.equal(cleanName({ evil: 1 }), 'Khách');
  assert.equal(cleanName('\u200B\u0000'), 'Khách');
});

test('packets survive the trip, and broken ones are refused', () => {
  const inputs = { id: 3, stamp: 65000, ack: 99, first: 100, inputs: [0, INPUT_MASK, 5] };
  assert.deepEqual(readInputs(writeInputs(inputs).slice().buffer), inputs);
  const ticks = { id: 3, echo: 9, held: 12, got: 50, now: 60, hashTick: 0, hash: 4294967295, first: 41, rows: [[1, 2, 3, 4], [5, 6, 7, INPUT_MASK]] };
  assert.deepEqual(readTicks(writeTicks(ticks).slice().buffer), ticks);
  for (const bytes of [[], [1], [2, 0, 0], Array(28).fill(255)]) {
    const b = new Uint8Array(bytes as number[]).buffer;
    assert.equal(readInputs(b), null);
    assert.equal(readTicks(b), null);
  }
  for (const junk of [null, 5, 'hi', [], {}, { t: 'hi' }, { t: 'sit', seat: 9 }, { t: 'hi', id: '<b>', char: 'li' }, { t: 'me', char: '__proto__' }]) assert.equal(readToHost(junk), null);
  for (const junk of [null, { t: 'room' }, { t: 'start', id: 1, you: 0, setup: { slots: [] } }, { t: 'state', id: 1, state: { tick: 1 } }]) assert.equal(readToGuest(junk), null);
});

test('friends join by link, take seats, and the room fills up', () => {
  const net = new FakeNet({ delay: 40, jitter: 10, loss: 0 });
  const { host, toasts } = openRoom(net, '1v1');
  const a = new Guest(net, 'An', 'token-an-1');
  run(net, host, [a], 300);
  assert.deepEqual(a.view?.seats.map((s) => [s.human, s.name, s.you, s.host]), [[true, 'Chủ', false, true], [true, 'An', true, false]]);
  assert.ok(toasts.some((t) => t.includes('An vừa vào phòng')));

  const b = new Guest(net, 'Bi', 'token-bi-1');
  run(net, host, [a, b], 300);
  assert.equal(b.troubles.at(-1), 'full');

  host.setRoom('2v2', 2, DEFAULT_OPTIONS);
  const c = new Guest(net, 'Cu', 'token-cu-1');
  run(net, host, [a, c], 300);
  assert.equal(c.view?.seats.filter((s) => s.human).length, 3);
  c.room.sit(3);
  run(net, host, [a, c], 300);
  assert.equal(host.view().seats[3]!.name, 'Cu');
  host.setRoom('1v1', 2, DEFAULT_OPTIONS);
  assert.equal(host.mode, '2v2', 'three people do not fit into a duel');
  host.kick(3);
  run(net, host, [a, c], 300);
  assert.equal(c.troubles.at(-1), 'kicked');
});

test('whoever leaves it to chance stays a surprise until the match begins', () => {
  const net = new FakeNet({ delay: 40, jitter: 10, loss: 0 });
  const { host } = openRoom(net, '2v2');
  const a = new Guest(net, 'An', 'token-an-1');
  run(net, host, [a], 300);
  a.room.setMe('An', null, 0);
  host.setMe('Chủ', null, 0);
  run(net, host, [a], 300);
  assert.deepEqual(a.view?.seats.map((s) => [s.human, s.char === null]), [[true, true], [true, true], [false, false], [false, false]]);

  const seen = new Set<string>();
  for (let round = 0; round < 12; round++) {
    const setup = host.start();
    run(net, host, [a], 200);
    assert.deepEqual(setup.who.map((w) => w.masked), [true, true, false, false]);
    assert.deepEqual(a.setup?.who.map((w) => w.masked), [true, true, false, false]);
    assert.deepEqual(a.setup?.slots, setup.slots, 'both see the same fighters');
    assert.equal(new Set(setup.slots.map((s) => s.char)).size, 4, 'nobody twice');
    seen.add(setup.slots[0]!.char);
    host.endMatch();
    run(net, host, [a], 200);
    assert.equal(a.view?.seats[1]!.char, null, 'and a surprise again next time');
  }
  assert.ok(seen.size > 3);
});

test('a page from another build is told to reload', () => {
  const net = new FakeNet({ delay: 10, jitter: 0, loss: 0 });
  const { host } = openRoom(net, '1v1');
  const said: unknown[] = [];
  const link = net.link('cu', { join: () => {}, leave: () => {}, message: (_, m) => said.push(m), fast: () => {}, blocked: () => {} });
  link.send('chu', { t: 'hi', v: BUILD + 'x', id: 'token-old-1', name: 'Cũ', char: 'li' });
  run(net, host, [], 100);
  assert.deepEqual(said, [{ t: 'no', why: 'version' }]);
});

const WEATHERS: [string, Weather][] = [
  ['good wifi', { delay: 15, jitter: 5, loss: 0 }],
  ['across the country', { delay: 45, jitter: 20, loss: 0.01 }],
  ['bad mobile', { delay: 110, jitter: 60, loss: 0.08 }],
];

for (const [name, weather] of WEATHERS) {
  test(`2v2 over ${name}: every machine sees the same match`, () => {
    const net = new FakeNet(weather);
    const { host } = openRoom(net, '2v2');
    const guests = [new Guest(net, 'An', 'token-an-1', 60, 3), new Guest(net, 'Bi', 'token-bi-1', 144, 4)];
    run(net, host, guests, 900);
    host.start();
    const mind = newMind();
    const rnd = seeded(9);
    run(net, host, guests, 40_000, () => think(host.state!, 0, 1, mind, rnd));
    assert.ok(host.state!.tick > 2300);

    // Let the last packets arrive while nobody plays on.
    const final = host.state!.tick;
    const truth = hashState(host.state!);
    run(net, host, guests, 0);
    for (const g of guests) {
      const m = g.room.match!;
      assert.ok(m.sure.tick > final - 60, `${g.view?.seats.length} guest keeps up: ${m.sure.tick} of ${final}`);
      const lead = m.tick - final;
      assert.ok(lead > 0 && lead < 40, `runs ahead by ${lead} ticks`);
    }
    const sync = new Map<number, number>();
    for (const g of guests) sync.set(g.room.match!.sure.tick, hashState(g.room.match!.sure));
    if (sync.has(final)) assert.equal(sync.get(final), truth);
    assert.ok(guests.every((g) => g.room.ping! > weather.delay * 1.6 && g.room.ping! < (weather.delay + weather.jitter) * 2 + 40), 'measures the ping');
  });
}

test('guests arrive at exactly the host state, tick by tick', () => {
  const net = new FakeNet({ delay: 60, jitter: 30, loss: 0.05 });
  const { host } = openRoom(net, 'ffa');
  const g = new Guest(net, 'An', 'token-an-1', 60, 5);
  run(net, host, [g], 700);
  host.start();
  const truth = new Map<number, number>();
  let checked = 0;
  for (let i = 0; i < 1500; i++) {
    run(net, host, [g], TICK);
    truth.set(host.state!.tick, hashState(host.state!));
    const sure = g.room.match?.sure;
    if (sure && truth.has(sure.tick)) {
      assert.equal(hashState(sure), truth.get(sure.tick), `tick ${sure.tick}`);
      checked++;
    }
  }
  assert.ok(checked > 1000, `${checked} ticks compared`);
});

test('a guest answers its own buttons at once and the host hears every tap', () => {
  const net = new FakeNet({ delay: 90, jitter: 20, loss: 0.03 });
  const { host } = openRoom(net, '1v1');
  const g = new Guest(net, 'An', 'token-an-1');
  run(net, host, [g], 700, undefined, () => 0);
  host.start();
  run(net, host, [g], 4000, undefined, () => 0);
  const m = g.room.match!;
  assert.equal(m.guess.phase, FIGHT);
  const x = m.guess.fighters[1]!.x;
  run(net, host, [g], 34, undefined, () => RIGHT);
  assert.ok(g.room.match!.guess.fighters[1]!.x > x, 'moves within two frames, long before the host could answer');

  run(net, host, [g], 600, undefined, () => 0);
  let taps = 0;
  let attacks = 0;
  for (let i = 0; i < 20; i++) {
    let first = true;
    taps++;
    const ev = run(net, host, [g], 700, undefined, () => {
      const b = first ? (i % 2 ? ATK : JUMP) : 0;
      first = false;
      return b;
    });
    if (ev.some((e) => (e.t === 'swing' || e.t === 'jump') && e.who === 1)) attacks++;
  }
  assert.equal(attacks, taps);
});

test('a dropped guest is replaced by the computer and can come back', () => {
  const net = new FakeNet({ delay: 30, jitter: 10, loss: 0 });
  const { host, toasts } = openRoom(net, '1v1');
  const g = new Guest(net, 'An', 'token-an-1');
  run(net, host, [g], 400);
  host.start();
  run(net, host, [g], 5000);
  net.cut('An');
  run(net, host, [], 3000);
  assert.ok(toasts.some((t) => t.includes('mất kết nối')));
  assert.equal(host.view().seats[1]!.online, false);

  const back = new Guest(net, 'An2', 'token-an-1'); // same person after a reload
  run(net, host, [back], 2500);
  assert.ok(back.setup, 'is put straight back into the match');
  assert.ok(back.room.match!.sure.tick > host.state!.tick - 30);
  assert.equal(host.view().seats[1]!.online, true);
});

test('when the host leaves, guests are told', () => {
  const net = new FakeNet({ delay: 30, jitter: 0, loss: 0 });
  const { host } = openRoom(net, '1v1');
  const g = new Guest(net, 'An', 'token-an-1');
  run(net, host, [g], 300);
  host.close();
  run(net, host, [g], 200);
  assert.equal(g.troubles.at(-1), 'host-left');
});

test('nobody home: the search ends with a clear answer', () => {
  const net = new FakeNet({ delay: 30, jitter: 0, loss: 0 });
  const g = new Guest(net, 'An', 'token-an-1');
  for (let i = 0; i < 2300; i++) {
    net.advance(TICK);
    g.frame();
  }
  assert.equal(g.troubles.at(-1), 'not-found');
});

test('two friends against the giant, with their own rules and an emote', () => {
  const net = new FakeNet({ delay: 45, jitter: 20, loss: 0.01 });
  const { host } = openRoom(net, 'boss');
  host.setRoom('boss', 1, { lives: 5, crates: 2, events: false, map: 4, yard: '' });
  const a = new Guest(net, 'An', 'token-an-1');
  run(net, host, [a], 300);
  assert.deepEqual(a.view?.options, { lives: 5, crates: 2, events: false, map: 4, yard: '' });
  assert.equal(a.view?.seats[1]!.hat, 2);
  host.start();
  const s = host.state!;
  assert.deepEqual([s.map, s.rules.lives], [4, 5]); // a ticket may take them elsewhere later
  run(net, host, [a], 6000, () => 0, () => 2 << EMOTE_SHIFT);
  assert.equal(s.fighters.length, 4);
  assert.ok(s.fighters[3]!.boss && s.fighters[3]!.team === 1);
  assert.ok(s.fighters.slice(0, 3).every((f) => f.team === 0));
  assert.equal(s.fighters[1]!.emote, 2);
  const m = a.room.match!;
  assert.equal(m.sure.fighters[1]!.emote, 2);
  host.close();
});

test('options from elsewhere are checked', () => {
  assert.deepEqual(readOptions(null), DEFAULT_OPTIONS);
  assert.deepEqual(readOptions({ lives: 99, crates: -1, events: 'no', map: 1e9 }), DEFAULT_OPTIONS);
  assert.deepEqual(readOptions({ lives: 1, crates: 0, events: false, map: 3 }), { lives: 1, crates: 0, events: false, map: 3, yard: '' });
});
