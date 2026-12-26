// What the menus stand in: an arena, behind the start screen with two computers fighting in it.
// The page decides where on it the chosen character is standing; this turns that into a camera.

import { createState } from './game/sim.ts';
import { OVER, STUN, TICKET, type Ev, type State } from './game/types.ts';
import type { Yard } from './game/yard.ts';
import { TICK, type LocalPlay, type Play } from './play.ts';
import type { Camera } from './render/contracts.ts';

const SOFT: ReadonlySet<Ev['t']> = new Set<Ev['t']>(['jump', 'airjump', 'land', 'dodge', 'respawn', 'crateland', 'poof']);
const VIEW_H = 720; // world units visible vertically at zoom 1

/** Where the feet are on the page, in CSS pixels, and how much of the width the ground takes. */
export interface Feet {
  x: number; y: number; width: number;
  free: readonly [number, number]; // from where to where nothing is in the way, for the fight behind
}

export class Stand implements Play {
  readonly me = -1;
  readonly pal = -1;
  readonly slipX = null;
  readonly slipY = null;
  readonly high = true;
  readonly map: number;
  readonly yard: Yard | null;
  private readonly empty: State;
  private fight: LocalPlay | null = null;
  private readonly next: (() => LocalPlay) | null;
  feet: Feet = { x: innerWidth / 2, y: innerHeight * 0.5, width: innerWidth, free: [0, innerWidth] };
  private roomOf: Feet | null = null;
  private free: readonly [number, number] = [0, 0];
  private time = 0;
  private readonly at: { x: number; y: number; w: number }; // the piece of ground stood on

  /** `next` starts a fight for the background, and another one when that is over. */
  constructor(map: number, yard: Yard | null, next: (() => LocalPlay) | null) {
    this.map = map;
    this.yard = yard;
    this.next = next;
    this.empty = createState([], 1, map, undefined, yard);
    // The widest solid ground near the middle, no higher than the others.
    const solid = this.empty.plats.filter((p) => p.h > 0);
    const best = solid.reduce((a, p) => (score(p) > score(a) ? p : a), solid[0]!);
    this.at = { x: (best.x0 + best.x1) / 2, y: best.y, w: best.x1 - best.x0 };
    if (next) this.begin();
  }

  /**
   * Kept calm, because there are buttons in front: no ultimates and no tickets to elsewhere. And
   * kept where it can be seen, next to whoever is standing in front of it.
   */
  private begin(): void {
    const p = this.fight = this.next!();
    let first = true;
    p.after = (s) => {
      const [lo, hi] = this.room();
      s.items = s.items.filter((it) => it.kind !== TICKET);
      s.fighters.forEach((f, i) => {
        f.energy = 0;
        if (first) {
          f.x = lo + (hi - lo) * (i ? 0.85 : 0.15);
          f.y = this.at.y;
        } else if (f.act !== STUN) f.x += Math.max(-7, Math.min(7, (Math.max(lo, Math.min(hi, f.x)) - f.x) * 0.12));
      });
      first = false;
    };
  }

  /** The free part of the ground, in world units. */
  private room(): readonly [number, number] {
    if (this.roomOf !== this.feet) {
      const { x, width, free } = this.roomOf = this.feet;
      const px = 1240 / width;
      const mid = this.at.x + this.side(innerWidth);
      const [left, right] = [this.at.x - this.at.w / 2 + 40, this.at.x + this.at.w / 2 - 40];
      const lo = Math.max(left, mid + (free[0] - x) * px);
      this.free = [lo, Math.max(lo + 160, Math.min(right, mid + (free[1] - x) * px))];
    }
    return this.free;
  }

  get state(): State { return this.fight?.state ?? this.empty; }
  get sure(): State { return this.state; }
  get who(): Play['who'] { return this.fight?.who ?? []; }
  get beforeX(): readonly number[] { return this.fight?.beforeX ?? []; }
  get beforeY(): readonly number[] { return this.fight?.beforeY ?? []; }
  get alpha(): number { return this.fight?.alpha ?? 1; }
  get lively(): boolean { return !!this.next; }

  frame(dt: number, _read: unknown, ev: Ev[]): void {
    if (!this.fight) {
      this.time += dt / TICK;
      this.empty.tick = Math.floor(this.time);
      return;
    }
    const all: Ev[] = [];
    this.fight.frame(dt, () => 0, all);
    // Something to watch, not to read around: soft blows and dust, no blasts and no big words.
    for (const e of all) {
      if (e.t === 'hit') ev.push({ ...e, k: Math.min(e.k, 13) });
      else if (SOFT.has(e.t)) ev.push(e);
    }
    const s = this.fight.state;
    if (s.phase === OVER && s.phaseT > 150) this.begin();
  }

  /** Beside a panel the character stands on the left of a wide slab, or half of it would be hidden. */
  private side(w: number): number {
    return this.feet.x < w * 0.44 && this.at.w > 900 ? -0.235 * this.at.w : 0;
  }

  camera(w: number, h: number): Camera {
    const { x, y, width } = this.feet;
    const px = 1240 / width; // world units in a CSS pixel
    return { x: this.at.x + this.side(w) - (x - w / 2) * px, y: this.at.y + 5 - (y - h / 2) * px, zoom: VIEW_H / h / px };
  }

  overlay(): void {}
}

const score = (p: { x0: number; x1: number }): number => p.x1 - p.x0 - Math.abs(p.x0 + p.x1) * 0.6;
