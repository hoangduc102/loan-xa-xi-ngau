// The last blow once more, slowly. Every frame of a match leaves a copy of its state here; when
// it is over, the seconds before the final knock-out are played back like a match of their own.

import { cloneState } from './game/sim.ts';
import type { Ev, State } from './game/types.ts';
import type { Who } from './net/types.ts';
import { TICK, type Play, type Read } from './play.ts';

const BEFORE = 75; // ticks shown before the knock-out
const AFTER = 26;
const KEEP = 240; // longer than BEFORE: the end of a match runs on for a while before the replay starts

interface Shot { s: State; ev: Ev[] }

export class Recorder {
  private reel: Shot[] = [];
  private end = -1; // tick of the knock-out that decided the match

  clear(): void {
    this.reel = [];
    this.end = -1;
  }

  /** Called after every update of the match. */
  note(s: State, ev: readonly Ev[]): void {
    const last = this.reel.at(-1);
    if (last?.s.tick === s.tick || this.end >= 0 && s.tick > this.end + AFTER) return;
    this.reel.push({ s: cloneState(s), ev: [...ev] });
    if (this.reel.length > KEEP) this.reel.shift();
    if (ev.some((e) => e.t === 'over')) this.end = s.tick;
  }

  /** The film, if there is anything worth showing. */
  play(who: readonly Who[], me: number, pal: number): Replay | null {
    const reel = this.reel.filter((r) => r.s.tick >= this.end - BEFORE && r.s.tick <= this.end + AFTER);
    return this.end < 0 || reel.length < 40 ? null : new Replay(reel, this.end, who, me, pal);
  }
}

export class Replay implements Play {
  readonly me: number;
  readonly pal: number;
  readonly who: readonly Who[];
  readonly slipX = null;
  readonly slipY = null;
  beforeX: number[] = [];
  beforeY: number[] = [];
  alpha = 1;
  speed = 1;
  private readonly reel: readonly Shot[];
  private readonly end: number;
  private at = 0; // place in the film, in frames

  constructor(reel: readonly Shot[], end: number, who: readonly Who[], me: number, pal: number) {
    this.reel = reel;
    this.end = end;
    this.who = who;
    this.me = me;
    this.pal = pal;
    this.before(0);
  }

  get state(): State { return this.reel[Math.min(this.reel.length - 1, Math.ceil(this.at))]!.s; }
  get sure(): State { return this.state; }
  get done(): boolean { return this.at >= this.reel.length - 1; }

  private before(i: number): void {
    this.reel[i]!.s.fighters.forEach((f, n) => {
      this.beforeX[n] = f.x;
      this.beforeY[n] = f.y;
    });
  }

  frame(dt: number, _read: Read, ev: Ev[]): void {
    const left = this.end - this.state.tick;
    this.speed = left > 45 ? 0.75 : left > -6 ? 0.3 : 0.6; // slowest around the blow itself
    const from = Math.ceil(this.at);
    this.at = Math.min(this.reel.length - 1, this.at + (dt / TICK) * this.speed);
    const to = Math.ceil(this.at);
    for (let i = from + 1; i <= to; i++) ev.push(...this.reel[i]!.ev.filter((e) => e.t !== 'over' && e.t !== 'pick' && e.t !== 'warn'));
    if (to > 0) this.before(to - 1);
    this.alpha = 1 - (to - this.at);
  }
}
