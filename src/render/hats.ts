// Accessories players unlock and wear, whatever character they play.

import type { CharId } from '../game/types.ts';
import type { Pen, Rig } from './contracts.ts';

export interface Hat {
  name: string;
  /** Drawn in character units around the anchor of the character wearing it. */
  draw(p: Pen, r: Rig): void;
}

/** Index 0 is "nothing". The order is stored and sent online: only ever append. */
export const HATS: readonly Hat[] = [{ name: 'Không đeo gì', draw() {} }];

/** Called inside the fighter's own frame, after the character, in both passes of the pen. */
export function drawHat(p: Pen, hat: number, char: CharId, r: Rig): void {
  void char;
  HATS[hat]?.draw(p, r);
}
