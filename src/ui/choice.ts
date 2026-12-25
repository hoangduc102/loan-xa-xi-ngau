// What the player chose last time: character, level, kind of match and name.

import type { Level } from '../game/bot.ts';
import { CHAR_IDS } from '../game/data.ts';
import type { CharId } from '../game/types.ts';
import { MODES, type Mode } from '../net/types.ts';

export interface Choice {
  char: CharId;
  level: Level;
  mode: Mode;
  name: string;
}

export const MAX_NAME = 14;
const STORE = 'loan-xa-xi-ngau';

export const cleanName = (text: string): string =>
  Array.from(text.normalize('NFC').replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME).join('').trim();

const guest = (): string => `Khách ${10 + Math.floor(Math.random() * 90)}`;

export function loadChoice(): Choice {
  let v: Partial<Record<keyof Choice, unknown>> = {};
  try {
    v = (JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}) as typeof v;
  } catch {
    // Blocked storage or damaged data: start fresh.
  }
  return {
    char: CHAR_IDS.find((id) => id === v.char) ?? 'li',
    level: v.level === 0 || v.level === 2 ? v.level : 1,
    mode: MODES.find((m) => m === v.mode) ?? '1v1',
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
