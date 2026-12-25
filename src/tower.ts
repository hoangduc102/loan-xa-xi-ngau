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

/** The match on a floor (1-5), and who thinks for whom. */
export function towerMatch(char: CharId, hat: number, floor: number): { setup: MatchSetup; brains: Brain[] } {
  const f = FLOORS[floor - 1]!;
  const pool = (f.boss ? BOSSES : CHAR_IDS).filter((c) => c !== char);
  const foes: Slot[] = Array.from({ length: f.foes }, () => {
    const pick = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!;
    return f.boss ? { char: pick, team: 1, boss: true, lives: 2 } : { char: pick, team: 1, lives: f.foes > 1 ? 2 : 3 };
  });
  const slots = [{ char, team: 0 }, ...foes];
  return {
    setup: {
      slots, me: 0, seed: Math.floor(Math.random() * 2 ** 32), map: f.map, yard: null,
      who: slots.map((_, i) => ({ name: '', human: i === 0, you: i === 0, hat: i ? 0 : hat })),
      rules: { lives: 3, crates: 1, events: true, endless: false },
    },
    brains: slots.map((_, i) => (i ? f.brain : 0)),
  };
}
