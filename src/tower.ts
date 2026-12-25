// Five floors, each harder than the one below, and the giant on top.

import type { Brain } from './game/bot.ts';
import { CHAR_IDS } from './game/data.ts';
import type { CharId, Slot } from './game/types.ts';
import { BOSSES, type MatchSetup } from './net/types.ts';

interface Floor { foes: number; brain: Brain; map: number; boss?: boolean }

export const FLOORS: readonly Floor[] = [
  { foes: 1, brain: 0, map: 0 },
  { foes: 1, brain: 1, map: 3 },
  { foes: 2, brain: 0, map: 5 },
  { foes: 1, brain: 2, map: 4 },
  { foes: 1, brain: 3, map: 6, boss: true },
];

export interface Climb { floor: number; tries: number }

/** The match on a floor (1-5), and who thinks for whom. A friend at the same keyboard brings one more opponent along. */
export function towerMatch(char: CharId, hat: number, floor: number, pal: CharId | null = null): { setup: MatchSetup; brains: Brain[] } {
  const f = FLOORS[floor - 1]!;
  const pool = (f.boss ? BOSSES : CHAR_IDS).filter((c) => c !== char && c !== pal);
  const foes: Slot[] = Array.from({ length: pal && !f.boss ? 2 : f.foes }, () => {
    const pick = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!;
    return f.boss ? { char: pick, team: 1, boss: true, lives: pal ? 3 : 2 } : { char: pick, team: 1, lives: f.foes > 1 && !pal ? 2 : 3 };
  });
  const people = pal ? 2 : 1;
  const slots = [{ char, team: 0 }, ...(pal ? [{ char: pal, team: 0 }] : []), ...foes];
  return {
    setup: {
      slots, me: 0, pal: pal ? 1 : -1, seed: Math.floor(Math.random() * 2 ** 32), map: f.map, yard: null,
      who: slots.map((_, i) => ({ name: pal && i < people ? `Người ${i + 1}` : '', human: i < people, you: i === 0, hat: i ? 0 : hat })),
      rules: { lives: 3, crates: 1, events: true, endless: false },
    },
    brains: slots.map((_, i) => (i < people ? 0 : f.brain)),
  };
}
