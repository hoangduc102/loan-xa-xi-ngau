// The host's side of a room: the lobby, and the one true copy of the match.
//
// The host never waits for anybody. A tick is played with whatever buttons have arrived;
// guests run a little ahead of the host so that theirs normally arrive in time.

import { newMind, think, type BotMind, type Level } from '../game/bot.ts';
import { CHAR_IDS, CHARS } from '../game/data.ts';
import { createState, step } from '../game/sim.ts';
import { ATK, DODGE, JUMP, SKILL, SPC, ULT, type CharId, type Ev, type State } from '../game/types.ts';
import type { Link } from './link.ts';
import { BUILD, cleanName, hashState, readInputs, readToHost, writeTicks, type ToGuest, type WireSeat, type WireSetup } from './protocol.ts';
import {
  brainOf, DEFAULT_OPTIONS, lineup, placeOf, MODE_NAMES, rulesOf, SEATS, type Chosen, type MatchSetup, type Mode, type Options, type RoomView,
} from './types.ts';

const PRESSES = ATK | SPC | DODGE | JUMP | SKILL | ULT;
const SEND_EVERY = 2; // ticks between packets to each guest
const HISTORY = 900; // ticks kept for guests who fell behind; older than that they get the whole state
const SILENT = 40; // ticks without news from a guest before their buttons count as released
const HASH_EVERY = 120;

interface Player {
  id: string; // stays the same when the page reloads
  peer: string | null; // null while disconnected; the host's own is ''
  name: string;
  char: Chosen;
  hat: number;
}

interface Seated {
  id: string | null; // player, or null for the computer
  mind: BotMind;
  queue: Map<number, number>;
  newest: number; // newest tick of input received
  last: number;
  late: number; // presses that arrived too late, played on the next tick instead of lost
  ack: number;
  stamp: number;
  stampAt: number;
}

export interface HostEvents {
  changed(): void;
  toast(text: string): void;
}

export class HostRoom {
  readonly code: string;
  mode: Mode;
  level: Level;
  options: Options = DEFAULT_OPTIONS;
  state: State | null = null;
  private readonly link: Link;
  private readonly on: HostEvents;
  private readonly now: () => number;
  private readonly me: Player;
  private seats: (Player | null)[] = [];
  private robots: CharId[];
  private setup: WireSetup | null = null;
  private seated: Seated[] = [];
  private rows: number[][] = []; // rows[i] was played on tick base + i
  private base = 1;
  private matchId = 0;
  private hash = 0;
  private hashTick = 0;

  constructor(link: Link, code: string, name: string, char: Chosen, hat: number, mode: Mode, level: Level, on: HostEvents, now: () => number = () => performance.now()) {
    this.link = link;
    this.code = code;
    this.mode = mode;
    this.level = level;
    this.on = on;
    this.now = now;
    this.me = { id: 'host', peer: '', name: cleanName(name), char, hat };
    this.robots = [...CHAR_IDS].sort(() => Math.random() - 0.5).slice(0, 4);
    this.seats = Array.from({ length: SEATS[mode] }, (_, i) => (i === 0 ? this.me : null));
  }

  // ---- lobby

  private wireSeats(): WireSeat[] {
    return this.seats.map((p, i) => (p
      ? { human: true, name: p.name, char: p.char, hat: p.hat, host: p === this.me, online: p.peer !== null }
      : { human: false, name: CHARS[this.robots[i]!].name, char: this.robots[i]!, hat: 0, host: false, online: true }));
  }

  get playing(): boolean {
    return !!this.state && !!this.setup;
  }

  view(): RoomView {
    return {
      code: this.code, host: true, mode: this.mode, level: this.level, options: this.options, playing: false,
      seats: this.wireSeats().map((s, i) => ({ ...s, you: this.seats[i] === this.me })),
    };
  }

  private tell(p: Player, msg: ToGuest): void {
    if (p.peer) this.link.send(p.peer, msg);
  }

  /** Something in the lobby changed: tell everybody, including our own screen. */
  private publish(): void {
    const seats = this.wireSeats();
    for (const p of this.seats) {
      if (!p || p === this.me) continue;
      const inMatch = this.seated.some((q) => q.id === p.id);
      this.tell(p, { t: 'room', mode: this.mode, level: this.level, options: this.options, seats, you: this.seats.indexOf(p), playing: this.playing && !inMatch });
    }
    this.on.changed();
  }

  setMe(name: string, char: Chosen, hat: number): void {
    this.me.name = cleanName(name);
    this.me.char = char;
    this.me.hat = hat;
    this.publish();
  }

  setRoom(mode: Mode, level: Level, options: Options): void {
    this.level = level;
    this.options = options;
    if (mode !== this.mode) {
      const people = this.seats.filter((p) => p !== null);
      if (people.length > SEATS[mode]) this.on.toast(`Phòng đang có ${people.length} người, không đổi sang ${MODE_NAMES[mode]} được`);
      else {
        // Keep everyone on their seat where possible; the rest moves to free ones.
        const next: (Player | null)[] = Array.from({ length: SEATS[mode] }, (_, i) => this.seats[i] ?? null);
        for (const p of people) if (!next.includes(p)) next[next.indexOf(null)] = p;
        // Two friends in a 1v1 want to end up on the same side of a 2v2 only if they choose to.
        this.seats = next;
        this.mode = mode;
      }
    }
    this.publish();
  }

  private move(p: Player, seat: number): void {
    if (seat >= this.seats.length || this.seats[seat]) return;
    this.seats[this.seats.indexOf(p)] = null;
    this.seats[seat] = p;
    this.publish();
  }

  sit(seat: number): void {
    this.move(this.me, seat);
  }

  kick(seat: number): void {
    const p = this.seats[seat];
    if (!p || p === this.me) return;
    this.tell(p, { t: 'no', why: 'kicked' });
    this.remove(p);
  }

  private remove(p: Player): void {
    const i = this.seats.indexOf(p);
    if (i >= 0) this.seats[i] = null;
    p.peer = null;
    for (const q of this.seated) if (q.id === p.id) q.id = null; // the computer takes over for good
    this.publish();
  }

  private byPeer(peer: string): Player | undefined {
    return this.seats.find((p) => p && p.peer === peer) ?? undefined;
  }

  // ---- messages

  onMessage(peer: string, raw: unknown): void {
    const m = readToHost(raw);
    if (!m) return;
    const p = this.byPeer(peer);
    if (m.t === 'hi') this.welcome(peer, m);
    else if (!p) return;
    else if (m.t === 'me') {
      p.name = m.name;
      p.char = m.char;
      p.hat = m.hat;
      this.publish();
    } else if (m.t === 'sit') this.move(p, m.seat);
    else if (m.t === 'sync') this.sendState(p);
    else if (m.t === 'bye') {
      this.on.toast(`${p.name} đã rời phòng`);
      this.remove(p);
    }
  }

  private welcome(peer: string, m: { v: string; id: string; name: string; char: Chosen; hat: number }): void {
    if (m.v !== BUILD) return this.link.send(peer, { t: 'no', why: 'version' } satisfies ToGuest);
    let p = this.seats.find((q) => q && q !== this.me && q.id === m.id);
    if (p) {
      if (p.peer === null) this.on.toast(`${p.name} đã vào lại`);
      p.peer = peer;
    } else {
      const free = this.freeSeat();
      if (free < 0) return this.link.send(peer, { t: 'no', why: 'full' } satisfies ToGuest);
      p = { id: m.id, peer, name: m.name, char: m.char, hat: m.hat };
      this.seats[free] = p;
      this.on.toast(`${p.name} vừa vào phòng`);
    }
    this.publish();
    const i = this.seated.findIndex((q) => q.id === m.id);
    if (this.playing && i >= 0) {
      this.tell(p, { t: 'start', id: this.matchId, setup: this.setup!, you: i });
      this.sendState(p);
    }
  }

  /** Friends fill the host's own team first in 2v2: seat 1 before 2 and 3. */
  private freeSeat(): number {
    return this.seats.indexOf(null);
  }

  onLeave(peer: string): void {
    const p = this.byPeer(peer);
    if (!p) return;
    p.peer = null;
    if (this.playing && this.seated.some((q) => q.id === p.id)) {
      this.on.toast(`${p.name} mất kết nối, máy đánh thay`);
      this.publish(); // keep the seat, they may come back
    } else {
      this.on.toast(`${p.name} đã rời phòng`);
      this.remove(p);
    }
  }

  // ---- match

  start(): MatchSetup {
    const robots = [...CHAR_IDS].sort(() => Math.random() - 0.5);
    const taken = new Set<Chosen>(this.seats.filter((p) => p).map((p) => p!.char));
    this.robots = this.robots.map(() => {
      const c = robots.find((r) => !taken.has(r)) ?? robots[0]!;
      taken.add(c);
      return c;
    });
    // People who vanished while the last match ran do not get a place in the next one.
    this.seats = this.seats.map((p) => (p && p.peer === null ? null : p));

    // Whoever left it to chance finds out now, together with everybody else.
    const secret = (): CharId => {
      const c = robots.find((r) => !taken.has(r)) ?? robots[0]!;
      taken.add(c);
      return c;
    };
    const slots = lineup(this.mode, this.seats.map((p, i) => (p ? p.char ?? secret() : this.robots[i]!)));
    const setup: WireSetup = {
      slots,
      names: slots.map((s, i) => this.seats[i]?.name ?? CHARS[s.char].name),
      humans: slots.map((_, i) => !!this.seats[i]),
      hats: slots.map((_, i) => this.seats[i]?.hat ?? 0),
      masks: slots.map((_, i) => this.seats[i]?.char === null),
      seed: Math.floor(Math.random() * 2 ** 32),
      ...placeOf(this.options),
      rules: rulesOf(this.options),
    };
    this.setup = setup;
    this.matchId = (this.matchId + 1) % 256;
    this.state = createState(setup.slots, setup.seed, setup.map, setup.rules, setup.yard);
    this.rows = [];
    this.base = 1;
    this.hash = this.hashTick = 0;
    this.seated = slots.map((_, i) => ({
      id: this.seats[i]?.id ?? null, mind: newMind(), queue: new Map(), newest: 0, last: 0, late: 0, ack: 0, stamp: 0, stampAt: this.now(),
    }));
    this.seats.forEach((p, i) => {
      if (p && p !== this.me) this.tell(p, { t: 'start', id: this.matchId, setup, you: i });
    });
    this.publish();
    const me = this.seats.indexOf(this.me);
    return { ...setup, me, who: setup.names.map((name, i) => ({ name, human: setup.humans[i]!, you: i === me, hat: setup.hats[i]!, masked: setup.masks[i]! })) };
  }

  /** Leaves the finished match behind; late joiners may now take part again. */
  endMatch(): void {
    this.state = null;
    this.setup = null;
    this.seated = [];
    this.publish();
  }

  /** Plays one tick with our own buttons and everything received so far. */
  tick(input: number, ev: Ev[]): void {
    const s = this.state!;
    const t = s.tick + 1;
    const row = this.seated.map((q, i) => {
      const p = q.id === null ? null : this.seats.find((x) => x?.id === q.id);
      if (p === this.me) return input;
      if (!p || p.peer === null) return think(s, i, brainOf(this.setup!.slots[i]!, this.level), q.mind, Math.random);
      const got = q.queue.get(t);
      if (got !== undefined) {
        q.last = got;
        q.queue.delete(t);
      } else if (t - q.newest > SILENT) q.last = 0;
      const buttons = q.last | q.late;
      q.late = 0;
      return buttons;
    });
    step(s, row, ev);
    this.rows.push(row);
    if (this.rows.length > HISTORY) {
      this.rows.shift();
      this.base++;
    }
    if (t % HASH_EVERY === 0) {
      this.hash = hashState(s);
      this.hashTick = t;
    }
    if (t % SEND_EVERY === 0) this.broadcast();
  }

  onFast(peer: string, data: ArrayBuffer): void {
    const m = readInputs(data);
    const p = this.byPeer(peer);
    const q = p && this.seated.find((x) => x.id === p.id);
    if (!m || !q || !this.state || m.id !== this.matchId) return;
    if (m.ack > q.ack && m.ack <= this.state.tick) q.ack = m.ack;
    q.stamp = m.stamp;
    q.stampAt = this.now();
    m.inputs.forEach((bits, k) => {
      const t = m.first + k;
      if (t <= q.newest) return; // a repeat
      if (t > this.state!.tick + 300) return; // nonsense
      if (t > this.state!.tick) q.queue.set(t, bits);
      else {
        // Too late for its tick. A tap must still count, and holding goes on from here.
        q.late |= bits & ~q.last & PRESSES;
        q.last = bits;
      }
      q.newest = t;
    });
  }

  private broadcast(): void {
    const s = this.state!;
    for (const q of this.seated) {
      const p = q.id === null ? null : this.seats.find((x) => x?.id === q.id);
      if (!p || !p.peer) continue;
      const first = q.ack + 1;
      if (first < this.base) {
        this.sendState(p);
        continue;
      }
      // Repeat everything unconfirmed, but keep packets small when a guest is far behind.
      const rows = this.rows.slice(first - this.base, first - this.base + 60);
      this.link.fast(p.peer, writeTicks({
        id: this.matchId, echo: q.stamp, held: this.now() - q.stampAt, got: q.newest, now: s.tick,
        hashTick: this.hashTick, hash: this.hash, first, rows,
      }));
    }
  }

  private sendState(p: Player): void {
    const q = this.seated.find((x) => x.id === p.id);
    if (!q || !this.state) return;
    q.ack = this.state.tick;
    q.queue.clear();
    this.tell(p, { t: 'state', id: this.matchId, state: this.state });
  }

  close(): void {
    for (const p of this.seats) if (p && p !== this.me) this.tell(p, { t: 'bye' });
    this.link.close();
  }
}
