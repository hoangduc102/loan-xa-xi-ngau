// The weapons found in crates, as held in the hand: 0 lollipop hammer, 1 pan, 2 fishing rod, 3 water pistol.

import { drawHammer } from './props.ts';

/** Origin: the fist. The weapon points up (negative y) and is turned by the caller. */
export function drawWeapon(g: CanvasRenderingContext2D, kind: number, t: number): void {
  void kind;
  drawHammer(g, t);
}
