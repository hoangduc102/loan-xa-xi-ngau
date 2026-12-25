// A guest's copy of the match: what is certain, and a guess of what is happening right now.
//
// `sure` only moves with ticks the host has confirmed. Every frame the guess is rebuilt from
// it by replaying our own newer buttons and assuming everybody else keeps holding theirs. So
// our fighter answers at once, and a wrong guess about the others corrects itself.

import { cloneState, step } from '../game/sim.ts';
import type { Ev, State } from '../game/types.ts';

/** Too important to show on a guess and take back: these wait for the host. */
const SURE_ONLY = new Set<Ev['t']>(['ko', 'over', 'respawn', 'pick', 'crate', 'map', 'cut', 'join', 'swap', 'morph', 'switch', 'charm', 'arrive', 'ult', 'duo', 'go', 'warn', 'crow', 'boom']);
const SAME = 5; // ticks within which two reports of the same thing are one event

const keyOf = (e: Ev): string => {
  const o = e as { who?: number; to?: number | string; by?: number; kind?: string | number };
  return `${e.t}:${o.who ?? ''}:${o.to ?? ''}:${o.by ?? ''}:${o.kind ?? ''}`;
};

export class Prediction {
  sure: State;
  guess: State;
  /** Positions one tick before the guess, for drawing between ticks. */
  beforeX: number[];
  beforeY: number[];
  /** What a correction moved, fading out so nobody jumps. Added when drawing. */
  slipX: number[];
  slipY: number[];
  private readonly me: number;
  private readonly mine = new Map<number, number>();
  private readonly known = new Map<number, number[]>();
  private held: number[];
  private readonly played = new Map<string, number>();
  private leapt = false; // the guess skipped ahead: nothing to compare with

  constructor(state: State, me: number) {
    this.sure = state;
    this.guess = cloneState(state);
    this.me = me;
    this.held = state.fighters.map(() => 0);
    this.beforeX = state.fighters.map((f) => f.x);
    this.beforeY = state.fighters.map((f) => f.y);
    this.slipX = state.fighters.map(() => 0);
    this.slipY = state.fighters.map(() => 0);
  }

  get tick(): number {
    return this.guess.tick;
  }

  /** The host sent its whole state: start over from there. */
  reset(state: State): void {
    this.sure = state;
    this.known.clear();
    this.leapt = true;
    this.rebuild(Math.max(state.tick, this.guess.tick), []);
  }

  /** Confirmed buttons for consecutive ticks starting at `first`. */
  receive(first: number, rows: readonly number[][]): void {
    rows.forEach((row, i) => {
      if (first + i > this.sure.tick && row.length === this.sure.fighters.length) this.known.set(first + i, row);
    });
  }

  /** Plays all confirmed ticks, calling `onTick` after each. */
  settle(ev: Ev[], onTick?: (s: State) => void): boolean {
    let moved = false;
    for (let row = this.known.get(this.sure.tick + 1); row; row = this.known.get(this.sure.tick + 1)) {
      const out: Ev[] = [];
      step(this.sure, row, out);
      const t = this.sure.tick;
      this.known.delete(t);
      this.mine.delete(t);
      this.held = row;
      for (const e of out) if (this.fresh(e, t)) ev.push(e);
      onTick?.(this.sure);
      moved = true;
    }
    return moved;
  }

  /** Our own buttons for a tick still to come. */
  press(tick: number, input: number): void {
    this.mine.set(tick, input);
  }

  /** After a long gap: carry on at `tick` without filling in what was missed. */
  jump(tick: number): void {
    this.guess.tick = tick;
    this.leapt = true;
  }

  /** Our unconfirmed buttons, for sending again. */
  pending(after: number, upTo: number): { first: number; inputs: number[] } {
    const first = Math.max(after + 1, upTo - 59);
    const inputs: number[] = [];
    let last = 0;
    for (let t = first; t <= upTo; t++) inputs.push((last = this.mine.get(t) ?? last));
    return { first, inputs };
  }

  /** Rebuilds the guess up to `tick`. */
  rebuild(tick: number, ev: Ev[]): void {
    const old = this.guess;
    const next = cloneState(this.sure);
    const row = [...this.held];
    let mine = this.held[this.me] ?? 0;
    const n = next.fighters.length;
    for (let i = 0; i < n; i++) {
      this.beforeX[i] = next.fighters[i]!.x;
      this.beforeY[i] = next.fighters[i]!.y;
    }
    while (next.tick < tick) {
      const t = next.tick + 1;
      const sure = this.known.get(t); // confirmed, but behind a gap
      mine = this.mine.get(t) ?? mine;
      row[this.me] = mine;
      if (t === old.tick + 1) this.compare(old, next);
      if (t === tick) {
        for (let i = 0; i < n; i++) {
          this.beforeX[i] = next.fighters[i]!.x;
          this.beforeY[i] = next.fighters[i]!.y;
        }
      }
      const out: Ev[] = [];
      step(next, sure ?? row, out);
      for (const e of out) {
        if ((e.t === 'respawn' || e.t === 'jar') && t === tick) {
          this.beforeX[e.who] = next.fighters[e.who]!.x;
          this.beforeY[e.who] = next.fighters[e.who]!.y;
        }
        if (!SURE_ONLY.has(e.t) && this.fresh(e, t)) ev.push(e);
      }
    }
    if (next.tick === old.tick) this.compare(old, next);
    this.guess = next;
    this.leapt = false;
    if (this.played.size > 160) {
      for (const [k, at] of this.played) if (at < this.sure.tick - 60) this.played.delete(k);
    }
  }

  /** Same moment, old guess against new one: remember the difference as a fading slip. */
  private compare(old: State, now: State): void {
    if (this.leapt) return;
    now.fighters.forEach((f, i) => {
      const was = old.fighters[i]!;
      const dx = was.x - f.x;
      const dy = was.y - f.y;
      // Respawns and teleports are meant to jump.
      if (was.lives !== f.lives || was.act !== f.act && Math.abs(dx) + Math.abs(dy) > 400) return;
      if (Math.abs(dx) + Math.abs(dy) > 500) return;
      this.slipX[i]! += dx;
      this.slipY[i]! += dy;
    });
  }

  /** Lets the slips fade; `dt` in ticks. */
  fade(dt: number): void {
    const k = Math.pow(0.82, dt);
    for (let i = 0; i < this.slipX.length; i++) {
      this.slipX[i] = Math.abs(this.slipX[i]!) < 0.2 ? 0 : this.slipX[i]! * k;
      this.slipY[i] = Math.abs(this.slipY[i]!) < 0.2 ? 0 : this.slipY[i]! * k;
    }
  }

  /** True once per event, however often its tick is replayed. */
  private fresh(e: Ev, tick: number): boolean {
    const key = keyOf(e);
    const at = this.played.get(key);
    if (at !== undefined && Math.abs(tick - at) <= SAME) return false;
    this.played.set(key, tick);
    return true;
  }
}
