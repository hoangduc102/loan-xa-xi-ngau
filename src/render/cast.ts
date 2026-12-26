// Who is who in the current match, for everything drawn over the fighters: name tags, item
// hints, swapped souls. Set once when a match starts.

import { C } from './contracts.ts';

export interface Cast {
  me: number; // your fighter, -1 in the demo behind the menu
  pal: number; // the second player on this machine, -1 for nobody
  names: readonly string[];
  tints: readonly string[]; // one colour per fighter: their team's, or their own in a free-for-all
  teams: readonly number[];
  tags: boolean; // show names over the heads
  hats: readonly number[]; // accessory of each player
  masks: readonly boolean[]; // who begins the match under a cover
}

const TEAM_TINTS = [C.pink, C.blue, C.mung, C.pandan] as const;

export let cast: Cast = { me: 0, pal: -1, names: ['Bạn', 'Máy'], tints: [C.pink, C.blue], teams: [0, 1], tags: false, hats: [0, 0], masks: [] };
/** Goes up with every match, so that pictures baked with names know when to be redone. */
export let castNo = 0;

/** Whoever sits in front of this screen. Their business is shown loud, everybody else's quietly. */
export const isOurs = (i: number): boolean => i >= 0 && (i === cast.me || i === cast.pal);

export function setCast(me: number, names: readonly string[], teams: readonly number[], tags: boolean, hats: readonly number[] = [], pal = -1, masks: readonly boolean[] = []): void {
  // Long names would cover the fight.
  const short = names.map((n) => ([...n].length > 10 ? `${[...n].slice(0, 9).join('')}…` : n));
  cast = { me, pal, names: short, teams, tints: teams.map((t) => TEAM_TINTS[t % TEAM_TINTS.length]!), tags, hats, masks };
  castNo++;
}
