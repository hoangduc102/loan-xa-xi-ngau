// A guest's side of a room: finding the host, the lobby as the host describes it, and
// keeping the predicted match in step with the host's.

import { createState } from '../game/sim.ts';
import type { Ev } from '../game/types.ts';
import type { Link } from './link.ts';
import { Prediction } from './prediction.ts';
import { BUILD, cleanName, hashState, readTicks, readToGuest, writeInputs, type ToHost, type WireSetup } from './protocol.ts';
import type { Chosen, MatchSetup, RoomTrouble, RoomView } from './types.ts';

const TICK = 1000 / 60;
const PATIENCE = 35_000; // ms to look for the host before giving up
const RETURN = 14_000; // ms to wait for a host who dropped out

export interface GuestEvents {
  room(view: RoomView): void;
  start(setup: MatchSetup): void;
  trouble(what: RoomTrouble | null): void;
}

export class GuestRoom {
  readonly code: string;
  match: Prediction | null = null;
  ping: number | null = null; // ms, there and back
  private readonly link: Link;
  private readonly on: GuestEvents;
  private readonly now: () => number;
  private readonly id: string;
  private name: string;
  private char: Chosen;
  private hat: number;
  private host: string | null = null;
  private lastHost: string | null = null;
  private over = false; // refused, kicked or left: nothing more to say
  private since: number;
  private lostAt = 0;
  private sawBlocked = false;
  private matchId = -1;

  // Clock: how far our ticks run ahead of our own time, steered by the host's packets.
  private lead = 0;
  private synced = false;
  private cushion = 2; // extra ticks our buttons arrive early, grows when they come late
  private acc = 0;
  private got = 0; // newest of our ticks the host has
  private hashAt = 0;
  private hash = 0;
  private askedAt = -1e9;

  constructor(link: Link, code: string, id: string, name: string, char: Chosen, hat: number, on: GuestEvents, now: () => number = () => performance.now()) {
    this.link = link;
    this.code = code;
    this.id = id;
    this.name = cleanName(name);
    this.char = char;
    this.hat = hat;
    this.on = on;
    this.now = now;
    this.since = now();
    on.trouble('connecting');
  }

  // ---- lobby

  onJoin(peer: string): void {
    if (!this.over) this.say(peer, { t: 'hi', v: BUILD, id: this.id, name: this.name, char: this.char, hat: this.hat });
  }

  private say(peer: string | null, msg: ToHost): void {
    if (peer) this.link.send(peer, msg);
  }

  setMe(name: string, char: Chosen, hat: number): void {
    this.name = cleanName(name);
    this.char = char;
    this.hat = hat;
    this.say(this.host, { t: 'me', name: this.name, char, hat });
  }

  sit(seat: number): void {
    this.say(this.host, { t: 'sit', seat });
  }

  onLeave(peer: string): void {
    if (peer !== this.host || this.over) return;
    this.host = null;
    this.lostAt = this.now();
    this.on.trouble('lost');
  }

  onBlocked(): void {
    this.sawBlocked = true;
  }

  /** Called every frame, also while waiting: gives up after a while. */
  watch(): void {
    if (this.over || this.host) return;
    const t = this.now();
    if (this.lostAt ? t - this.lostAt > RETURN : t - this.since > PATIENCE) {
      this.finish(this.lostAt ? 'host-left' : this.sawBlocked ? 'blocked' : 'not-found');
    }
  }

  private finish(why: RoomTrouble): void {
    this.over = true;
    this.match = null;
    this.on.trouble(why);
    this.link.close();
  }

  onMessage(peer: string, raw: unknown): void {
    const m = readToGuest(raw);
    if (!m || this.over || (this.host && peer !== this.host)) return;
    // The goodbye may arrive after the line has already gone quiet.
    if (m.t === 'bye') return peer === this.lastHost ? this.finish('host-left') : undefined;
    if (m.t === 'room') {
      if (!this.host) {
        this.host = this.lastHost = peer;
        this.lostAt = 0;
        this.on.trouble(null);
      }
      this.on.room({
        code: this.code, host: false, mode: m.mode, level: m.level, options: m.options, playing: m.playing,
        seats: m.seats.map((s, i) => ({ ...s, you: i === m.you })),
      });
    } else if (m.t === 'no') this.finish(m.why);
    else if (!this.host) return;
    else if (m.t === 'start') this.begin(m.id, m.setup, m.you);
    else if (m.t === 'state' && m.id === this.matchId && this.match && m.state.fighters.length === this.match.sure.fighters.length) {
      this.match.reset(m.state);
    }
  }

  private begin(id: number, setup: WireSetup, you: number): void {
    this.matchId = id;
    this.match = new Prediction(createState(setup.slots, setup.seed, setup.map, setup.rules, setup.yard), you);
    this.synced = false;
    this.cushion = 2;
    this.acc = this.got = this.hashAt = 0;
    this.on.start({ ...setup, me: you, who: setup.names.map((name, i) => ({ name, human: setup.humans[i]!, you: i === you, hat: setup.hats[i]!, masked: setup.masks[i]! })) });
  }

  // ---- match

  onFast(peer: string, data: ArrayBuffer): void {
    const p = peer === this.host && this.match ? readTicks(data) : null;
    if (!p || p.id !== this.matchId) return;
    const now = this.now();
    this.match!.receive(p.first, p.rows);
    if (p.hashTick > this.hashAt) {
      this.hashAt = p.hashTick;
      this.hash = p.hash;
    }

    // The stamp comes back with the time the host held it, which leaves the pure travel time.
    if (p.got > 0) {
      const trip = ((Math.round(now) - p.echo) & 0xffff) - p.held;
      if (trip >= 0 && trip < 4000) this.ping = this.ping === null ? trip : this.ping + (trip - this.ping) * 0.1;
    }
    // Our buttons should reach the host just before it needs them.
    if (p.got > this.got) {
      this.got = p.got;
      const early = p.got - p.now;
      if (early < 1) this.cushion = Math.min(14, this.cushion + 0.6);
      else this.cushion = Math.max(1.5, this.cushion - 0.004);
    }
    const target = p.now + (this.ping ?? 90) / TICK + this.cushion - now / TICK;
    if (!this.synced) {
      this.lead = target;
      this.synced = true;
    } else this.lead += (target - this.lead) * 0.08;
  }

  /** Moves the match on by `dt` ms. `read` gives the buttons for each new tick. */
  frame(dt: number, read: () => number, ev: Ev[]): void {
    this.watch();
    const m = this.match;
    if (!m) return;
    m.settle(ev, (s) => {
      if (s.tick === this.hashAt && this.hash && hashState(s) !== this.hash) this.resync();
    });

    if (this.synced) {
      const want = this.now() / TICK + this.lead - m.tick;
      if (want > 40) m.jump(m.tick + Math.floor(want)); // back from a hidden tab
      else {
        // Drift gently towards the right moment instead of jumping there.
        this.acc += (dt / TICK) * (1 + Math.max(-0.25, Math.min(0.25, (want - 0.5) * 0.06)));
        if (want < -25) this.acc = 0;
      }
    }
    let tick = m.tick;
    while (this.acc >= 1) {
      this.acc--;
      m.press(++tick, read());
    }
    if (tick > m.tick) this.sendInputs(m, tick);
    m.rebuild(tick, ev);
    m.fade(dt / TICK);
  }

  /** Share of a tick already passed, for drawing between ticks. */
  get alpha(): number {
    return Math.min(1, this.acc);
  }

  private resync(): void {
    if (this.now() - this.askedAt < 1500) return;
    this.askedAt = this.now();
    this.say(this.host, { t: 'sync' });
  }

  private sendInputs(m: Prediction, tick: number): void {
    if (!this.host) return;
    const { first, inputs } = m.pending(this.got, tick);
    this.link.fast(this.host, writeInputs({ id: this.matchId, stamp: Math.round(this.now()) & 0xffff, ack: m.sure.tick, first, inputs }));
  }

  close(): void {
    this.say(this.host, { t: 'bye' });
    this.over = true;
    this.link.close();
  }
}
