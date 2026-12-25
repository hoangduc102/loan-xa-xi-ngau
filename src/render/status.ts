// What has happened to a fighter (frozen, burning, rooted ...), emote bubbles, the power cut,
// and the wipe between two arenas.

import type { Fighter } from '../game/types.ts';
import type { FxLayer } from './contracts.ts';

/** World units, feet at (0, 0), not mirrored. Called once behind and once in front of the fighter. */
export function drawStatus(g: CanvasRenderingContext2D, f: Fighter, t: number, front: boolean): void {
  void [g, f, t, front];
}

export const createStatusFx = (): FxLayer => ({ add() {}, update() {}, under() {}, over() {}, screen() {}, clear() {} });
