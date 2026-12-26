// What the player chose last time: character, kind of match, rules, accessory and name.

import type { Level } from '../game/bot.ts';
import { CHAR_IDS } from '../game/data.ts';
import type { CharId } from '../game/types.ts';
import { DEFAULT_OPTIONS, readOptions, type Chosen, type Mode, type Options } from '../net/types.ts';

/** The six ways to play are the six faces of a xí ngầu; the pips count something real. */
export type Kind = 'train' | Mode | 'tower';
export const KINDS: readonly { kind: Kind; face: number; name: string; line: string }[] = [
  { kind: 'train', face: 1, name: 'Tập luyện', line: 'Một mình với con bù nhìn, xem đủ chiêu của từng đứa' },
  { kind: '1v1', face: 2, name: '1 đấu 1', line: 'Hai đứa, một cái sân' },
  { kind: 'boss', face: 3, name: 'Đánh trùm', line: 'Ba đứa chung đội đập một con khổng lồ' },
  { kind: '2v2', face: 4, name: '2 đấu 2', line: 'Bốn đứa chia hai đội' },
  { kind: 'tower', face: 5, name: 'Leo tháp', line: 'Năm tầng, càng cao càng khó, trùm ngồi trên đỉnh' },
  { kind: 'ffa', face: 6, name: 'Loạn đả', line: 'Bốn đứa, mạnh ai nấy đánh' },
];

export interface Choice {
  char: Chosen;
  level: Level;
  kind: Kind;
  mode: Mode; // the last kind that can also be played in a room
  options: Options;
  hat: number;
  name: string;
  players: 1 | 2; // people at this keyboard
  char2: Chosen; // who the second one plays
  apart: boolean; // in 2v2 the two are opponents instead of one team
}

/** What a kind of match means with two people at one keyboard. */
export const LINES_2: Record<Kind, string> = {
  train: 'Người 1 tập chiêu, Người 2 làm bù nhìn', '1v1': 'Hai người đấu tay đôi', boss: 'Hai người với một máy, đập con khổng lồ',
  '2v2': 'Chung một đội, ra được đòn đôi', tower: 'Hai người cùng leo, mỗi tầng hai đối thủ', ffa: 'Hai người, hai máy, mạnh ai nấy đánh',
};

/** Everybody known by name, and the one under the cover. */
export const MYSTERY = 'Bé Bí Ẩn';

/** The same choice with chance having had its say: from here on everybody is somebody. */
export type Settled = Choice & { char: CharId; char2: CharId };
export function settle(pick: Readonly<Choice>): Settled {
  const draw = (not: Chosen): CharId => {
    const all = CHAR_IDS.filter((c) => c !== not);
    return all[Math.floor(Math.random() * all.length)]!;
  };
  const char = pick.char ?? draw(pick.char2);
  return { ...pick, char, char2: pick.char2 ?? draw(char) };
}

export const MAX_NAME = 14;
const STORE = 'loan-xa-xi-ngau';

export const cleanName = (text: string): string =>
  Array.from(text.normalize('NFC').replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME).join('').trim();

const guest = (): string => `Khách ${10 + Math.floor(Math.random() * 90)}`;
export const isMode = (k: Kind): k is Mode => k !== 'train' && k !== 'tower';

export function loadChoice(): Choice {
  let v: Partial<Record<keyof Choice, unknown>> = {};
  try {
    v = (JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}) as typeof v;
  } catch {
    // Blocked storage or damaged data: start fresh.
  }
  const kind = KINDS.find((k) => k.kind === v.kind)?.kind;
  const mode = kind && isMode(kind) ? kind : KINDS.find((k) => isMode(k.kind) && k.kind === v.mode)?.kind as Mode | undefined;
  return {
    char: v.char === null ? null : CHAR_IDS.find((id) => id === v.char) ?? 'li',
    level: v.level === 1 || v.level === 2 ? v.level : 0, // somebody new starts easy
    kind: kind ?? mode ?? '1v1',
    mode: mode ?? '1v1',
    options: v.options ? readOptions(v.options) : DEFAULT_OPTIONS,
    hat: Number.isInteger(v.hat) && (v.hat as number) >= 0 ? (v.hat as number) : 0,
    players: v.players === 2 ? 2 : 1,
    char2: v.char2 === null ? null : CHAR_IDS.find((id) => id === v.char2) ?? 'meo',
    apart: v.apart === true,
    name: (typeof v.name === 'string' && cleanName(v.name)) || guest(),
  };
}

export function saveChoice(v: Choice): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(v));
  } catch {
    // Private mode or blocked storage: the choice just is not remembered.
  }
}
