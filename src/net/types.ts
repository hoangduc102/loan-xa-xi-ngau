// What the online room looks like to the rest of the game. No networking in here.

import type { Level } from '../game/bot.ts';
import type { CharId, Slot } from '../game/types.ts';

export type Mode = '1v1' | '2v2' | 'ffa';
export const MODES: readonly Mode[] = ['1v1', '2v2', 'ffa'];
export const MODE_NAMES: Record<Mode, string> = { '1v1': '1 đấu 1', '2v2': '2 đấu 2', ffa: 'Loạn đả' };
export const SEATS: Record<Mode, number> = { '1v1': 2, '2v2': 4, ffa: 4 };

/** Seats 0 and 1 against 2 and 3 in 2v2; otherwise everyone for themselves. */
export const teamOf = (mode: Mode, seat: number): number => (mode === '2v2' ? (seat < 2 ? 0 : 1) : seat);

/** Who is behind each fighter of a match, same order as State.fighters. */
export interface Who {
  name: string;
  human: boolean;
  you: boolean;
}

export interface Seat {
  human: boolean; // false: the computer fills this seat
  name: string;
  char: CharId;
  you: boolean;
  host: boolean;
  online: boolean; // false: lost the connection, the computer plays on for them
}

export interface RoomView {
  code: string;
  host: boolean; // you are the host
  mode: Mode;
  level: Level; // of the computers filling empty seats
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
  seed: number;
  map: number;
}
