// The xí ngầu of the house: thrown high over the arena every now and then, and the face it lands
// on decides which surprise hits everybody (State.die, State.dieT, event `roll`, then `warn`).

import type { FxLayer } from './contracts.ts';

export function createHouseDie(): FxLayer {
  return { add() {}, update() {}, under() {}, over() {}, screen() {}, clear() {} };
}
