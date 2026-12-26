// The three ways a match can run: here against the computer, here as the host of a room, or
// on a friend's machine with us as a guest. The rest of the game only sees `Play`.

import { newMind, think, type BotMind, type Brain } from './game/bot.ts';
import { createState, step } from './game/sim.ts';
import type { Ev, State } from './game/types.ts';
import type { GuestRoom } from './net/guest.ts';
import type { HostRoom } from './net/host.ts';
import type { MatchSetup, Who } from './net/types.ts';

export const TICK = 1000 / 60;

/** The buttons of the first (0) or second (1) player at this machine. */
export type Read = (player?: number) => number;

export interface Play {
  /** What to draw. For a guest this is a guess of the present. */
  readonly state: State;
  /** What has certainly happened: decides about countdown, end and result. */
  readonly sure: State;
  readonly me: number; // -1: nobody here plays, both are computers
  readonly pal: number; // the second player on this machine, -1 for nobody
  readonly who: readonly Who[];
  /** Positions one tick ago, and how far between the two ticks we are now. */
  readonly beforeX: readonly number[];
  readonly beforeY: readonly number[];
  readonly alpha: number;
  /** Corrections of a guess, fading out. Null when there is no guessing. */
  readonly slipX: readonly number[] | null;
  readonly slipY: readonly number[] | null;
  /** Moves the match on by `dt` ms and collects what happened. */
  frame(dt: number, read: Read, ev: Ev[]): void;
}

/** Remembers positions before each tick, for drawing in between. */
class Trail {
  x: number[] = [];
  y: number[] = [];

  note(s: State): void {
    s.fighters.forEach((f, i) => {
      this.x[i] = f.x;
      this.y[i] = f.y;
    });
  }

  /** A respawn must not be smeared across the screen. */
  settle(s: State, ev: readonly Ev[], from: number): void {
    for (let i = from; i < ev.length; i++) {
      const e = ev[i]!;
      if (e.t === 'arrive' || e.t === 'swap' || e.t === 'switch') this.note(s);
      if (e.t !== 'respawn' && e.t !== 'charm' && e.t !== 'jar') continue;
      this.x[e.who] = s.fighters[e.who]!.x;
      this.y[e.who] = s.fighters[e.who]!.y;
    }
  }
}

export class LocalPlay implements Play {
  readonly state: State;
  readonly me: number;
  readonly pal: number;
  readonly who: readonly Who[];
  readonly slipX = null;
  readonly slipY = null;
  speed = 1; // below 1: slow motion
  /** Runs after every tick with what happened in it; training, lessons and the match of the day hook in here. */
  after: ((s: State, ev: readonly Ev[]) => void) | null = null;
  alpha = 1;
  /** One computer mind per fighter; the training room changes them on the fly. */
  brains: Brain[];
  /** How much the other side holds back, 0 to 1. Never our own teammates. */
  ease = 0;
  private readonly minds: BotMind[];
  private readonly trail = new Trail();
  private readonly rnd: () => number;
  private acc = 0;
  private pace = TICK;

  /** `rnd`: what the computers roll their dice with; a fixed one makes the same match for everybody. */
  constructor(setup: MatchSetup, brains: Brain[], rnd: () => number = Math.random) {
    this.rnd = rnd;
    this.state = createState(setup.slots, setup.seed, setup.map, setup.rules, setup.yard);
    this.me = setup.me;
    this.pal = setup.pal ?? -1;
    this.who = setup.who;
    this.brains = brains;
    this.minds = setup.slots.map(() => newMind());
    this.trail.note(this.state);
  }

  get sure(): State { return this.state; }
  get beforeX(): readonly number[] { return this.trail.x; }
  get beforeY(): readonly number[] { return this.trail.y; }

  tick(read: Read, ev: Ev[]): void {
    const s = this.state;
    this.trail.note(s);
    const ours = s.fighters[this.me]?.team;
    const inputs = s.fighters.map((_, i) => (i === this.me ? read(0) : i === this.pal ? read(1) : think(s, i, this.brains[i]!, this.minds[i]!, this.rnd, s.fighters[i]!.team === ours ? 0 : this.ease)));
    const from = ev.length;
    step(s, inputs, ev);
    this.trail.settle(s, ev, from);
    this.after?.(s, ev.slice(from));
  }

  frame(dt: number, read: Read, ev: Ev[]): void {
    this.pace += (Math.min(dt, 50) - this.pace) * 0.05;
    if (this.speed === 1 && Math.abs(this.pace - TICK) < 0.7) {
      // 60 Hz screen: one tick per frame, shown the moment it is simulated.
      this.acc = 0;
      this.alpha = 1;
      const n = Math.min(4, Math.max(1, Math.round(dt / TICK)));
      for (let i = 0; i < n; i++) this.tick(read, ev);
      return;
    }
    this.acc += dt * this.speed;
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.tick(read, ev);
    }
    this.alpha = this.acc / TICK;
  }
}

/** The host's match runs on the clock, never on the screen: others depend on it. */
export class HostPlay implements Play {
  readonly me: number;
  readonly pal = -1;
  readonly who: readonly Who[];
  readonly slipX = null;
  readonly slipY = null;
  alpha = 1;
  private readonly room: HostRoom;
  private readonly trail = new Trail();
  private last: State;
  private acc = 0;

  constructor(room: HostRoom, setup: MatchSetup) {
    this.room = room;
    this.me = setup.me;
    this.who = setup.who;
    this.last = room.state!;
    this.trail.note(this.last);
  }

  /** Stays available after the room has closed the match, for the result screen. */
  get state(): State { return this.room.state ?? this.last; }
  get sure(): State { return this.state; }
  get beforeX(): readonly number[] { return this.trail.x; }
  get beforeY(): readonly number[] { return this.trail.y; }

  frame(dt: number, read: Read, ev: Ev[]): void {
    if (!this.room.state) return;
    this.last = this.room.state;
    this.acc = Math.min(this.acc + dt, TICK * 30);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.trail.note(this.last);
      const from = ev.length;
      this.room.tick(read(), ev);
      this.trail.settle(this.last, ev, from);
    }
    this.alpha = this.acc / TICK;
  }
}

export class GuestPlay implements Play {
  readonly me: number;
  readonly pal = -1;
  readonly who: readonly Who[];
  private readonly room: GuestRoom;
  private readonly match: NonNullable<GuestRoom['match']>;

  constructor(room: GuestRoom, setup: MatchSetup) {
    this.room = room;
    this.match = room.match!;
    this.me = setup.me;
    this.who = setup.who;
  }

  get state(): State { return this.match.guess; }
  get sure(): State { return this.match.sure; }
  get beforeX(): readonly number[] { return this.match.beforeX; }
  get beforeY(): readonly number[] { return this.match.beforeY; }
  get slipX(): readonly number[] { return this.match.slipX; }
  get slipY(): readonly number[] { return this.match.slipY; }
  get alpha(): number { return this.room.alpha; }

  frame(dt: number, read: Read, ev: Ev[]): void {
    this.room.frame(dt, read, ev);
  }
}
