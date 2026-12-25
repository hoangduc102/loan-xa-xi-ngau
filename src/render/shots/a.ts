// water, cracker, lantern, hat, dropegg, quake, crust, tear, butter, gust, mud, raincloud, fireball, smoke, pearl, bubble, puppethead, thunder, dragon

import type { FxLayer } from '../contracts.ts';
import type { ShotArt } from './index.ts';

export const SHOTS_A: ShotArt = {};

/** Bursts, splashes and trails of these shots. */
export const createShotFxA = (): FxLayer => ({ add() {}, update() {}, under() {}, over() {}, screen() {}, clear() {} });
