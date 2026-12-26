// What the online room looks like to the rest of the game. No networking in here.

import type { Brain, Level } from '../game/bot.ts';
import { MAPS, YARD } from '../game/maps.ts';
import { unpack, type Yard } from '../game/yard.ts';
import type { CharId, Rules, Slot } from '../game/types.ts';

/** What somebody picked; null: a surprise, drawn anew when each match begins. */
export type Chosen = CharId | null;

export type Mode = '1v1' | '2v2' | 'ffa' | 'boss';
export const MODES: readonly Mode[] = ['1v1', '2v2', 'ffa', 'boss'];
export const MODE_NAMES: Record<Mode, string> = { '1v1': '1 đấu 1', '2v2': '2 đấu 2', ffa: 'Loạn đả', boss: 'Đánh trùm' };
/** Seats people can take. In a boss fight the giant comes on top of these. */
export const SEATS: Record<Mode, number> = { '1v1': 2, '2v2': 4, ffa: 4, boss: 3 };

/** Seats 0 and 1 against 2 and 3 in 2v2, all together against the giant, otherwise everyone for themselves. */
export const teamOf = (mode: Mode, seat: number): number => (mode === '2v2' ? (seat < 2 ? 0 : 1) : mode === 'boss' ? 0 : seat);

/** Who can come along as the giant. */
export const BOSSES: readonly CharId[] = ['cua', 'mon', 'coc', 'rong', 'bot', 'ngo'];

/** The fighters of a match: one per seat, and the giant if there is one. */
export function lineup(mode: Mode, chars: readonly CharId[]): Slot[] {
  const slots: Slot[] = chars.map((char, i) => ({ char, team: teamOf(mode, i) }));
  if (mode !== 'boss') return slots;
  const free = BOSSES.filter((c) => !chars.includes(c));
  return [...slots, { char: free[Math.floor(Math.random() * free.length)]!, team: 1, boss: true }];
}

/** The computer behind a fighter: giants have a mind of their own. */
export const brainOf = (slot: Slot, level: Level): Brain => (slot.boss ? ((3 + level) as Brain) : level);

/** What the host, or a player alone, can set up before a match. */
export interface Options {
  lives: 1 | 3 | 5;
  crates: 0 | 1 | 2; // none, normal, a lot
  events: boolean;
  map: number; // -1: a random one, YARD: the one in `yard`
  yard: string; // code of a home-made arena, or nothing
}
export const DEFAULT_OPTIONS: Options = { lives: 3, crates: 1, events: true, map: -1, yard: '' };
export const rulesOf = (o: Options): Rules => ({ lives: o.lives, crates: o.crates, events: o.events, endless: false });
/** Where to fight. A code that cannot be read counts as "anywhere". */
export function placeOf(o: Options): { map: number; yard: Yard | null } {
  const yard = o.map === YARD ? unpack(o.yard) : null;
  return { map: yard ? YARD : o.map >= 0 && o.map < MAPS.length ? o.map : Math.floor(Math.random() * MAPS.length), yard };
}

/** Shape check for options that were stored or sent. */
export function readOptions(v: unknown): Options {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const d = DEFAULT_OPTIONS;
  const yard = o['map'] === YARD && typeof o['yard'] === 'string' && unpack(o['yard']) ? o['yard'] : '';
  return {
    lives: o['lives'] === 1 || o['lives'] === 5 ? o['lives'] : d.lives,
    crates: o['crates'] === 0 || o['crates'] === 2 ? o['crates'] : d.crates,
    events: typeof o['events'] === 'boolean' ? o['events'] : d.events,
    map: yard ? YARD : Number.isInteger(o['map']) && (o['map'] as number) >= -1 && (o['map'] as number) < MAPS.length ? (o['map'] as number) : d.map,
    yard,
  };
}

/** Who is behind each fighter of a match, same order as State.fighters. */
export interface Who {
  name: string;
  human: boolean;
  you: boolean;
  hat: number; // accessory they wear, 0 for none
  masked?: boolean; // nobody knew who they would be: they start under a cover
}

export interface Seat {
  human: boolean; // false: the computer fills this seat
  name: string;
  char: Chosen;
  hat: number;
  you: boolean;
  host: boolean;
  online: boolean; // false: lost the connection, the computer plays on for them
}

export interface RoomView {
  code: string;
  host: boolean; // you are the host
  mode: Mode;
  level: Level; // of the computers filling empty seats
  options: Options;
  seats: Seat[];
  playing: boolean; // a match is running and you are not in it (you joined late)
}

export type RoomTrouble =
  | 'connecting' // looking for the room
  | 'not-found' // nobody answered for a while
  | 'blocked' // found each other, but the networks refuse a direct connection
  | 'full'
  | 'version' // the two pages are different builds
  | 'host-left'
  | 'kicked'
  | 'lost'; // connection dropped, trying again

export interface MatchSetup {
  slots: Slot[];
  who: Who[];
  me: number; // index of your fighter
  pal?: number; // the second player at the same machine
  seed: number;
  map: number;
  yard: Yard | null;
  rules: Rules;
}
