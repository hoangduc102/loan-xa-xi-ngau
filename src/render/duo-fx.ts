// Double ultimates: the call for a partner, the prompt while the world stands still, the banner
// for two, and the giant xí ngầu they throw (State.duo, State.pips, Fighter.callT, events `call`, `duo`).

import type { FxLayer } from './contracts.ts';

export function createDuoFx(): FxLayer {
  return { add() {}, update() {}, under() {}, over() {}, screen() {}, clear() {} };
}
