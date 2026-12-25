// The six gadgets of home-made arenas, and what happens when somebody meets them (events
// `spring`, `jar`, `sling`). Where they are and what they are doing: trapAt() in sim.ts, beat() in yard.ts.

import type { State } from '../game/types.ts';
import type { FxLayer } from './contracts.ts';

/** World space, right after the platforms and before the fighters. */
export function drawTraps(_g: CanvasRenderingContext2D, _s: State, _t: number): void {}

/** One gadget on its own, base at (0, 0), for the editor's palette. `k` runs through its rhythm, 0..1. */
export function drawTrapIcon(_g: CanvasRenderingContext2D, _kind: number, _dir: number, _t: number): void {}

export function createTrapFx(): FxLayer {
  return { add() {}, update() {}, under() {}, over() {}, screen() {}, clear() {} };
}
