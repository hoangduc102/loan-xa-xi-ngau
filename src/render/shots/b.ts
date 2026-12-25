// dummy, string, parcel, puddle, icecube, dart, twister, minifly, spit, stink, tail, booger, shout, megaclaw, carp, scooter, flood, storm, stinkbomb

import type { FxLayer } from '../contracts.ts';
import type { ShotArt } from './index.ts';

export const SHOTS_B: ShotArt = {};

/** Bursts, splashes and trails of these shots. */
export const createShotFxB = (): FxLayer => ({ add() {}, update() {}, under() {}, over() {}, screen() {}, clear() {} });
