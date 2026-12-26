// What this player has achieved so far, on this device only. Every quest earns one "phiếu bé
// ngoan", the good-child slip from kindergarten, and with it one accessory.

import { OVER, type CharId, type Ev, type State } from './game/types.ts';
import { MAPS } from './game/maps.ts';
import { arena } from './game/sim.ts';

interface Tally {
  matches: number;
  wins: number;
  kos: number;
  crates: number;
  flawless: number; // wins without losing a life
  boss: number;
  online: number;
  changes: number; // turned into somebody else, by mirror or mask
  counters: number;
  tower: number; // highest floor cleared
  losses: number; // against the computer, one after the other
  streak: number; // the same for wins
  chars: CharId[]; // won with
  maps: number[]; // fought on
}

const FRESH: Tally = {
  matches: 0, wins: 0, kos: 0, crates: 0, flawless: 0, boss: 0, online: 0, changes: 0, counters: 0, tower: 0, losses: 0, streak: 0, chars: [], maps: [],
};
const STORE = 'loan-xa-xi-ngau-tien-do';

export interface Quest {
  hat: number; // index in HATS
  text: string;
  goal: number;
  have(t: Tally): number;
}

export const QUESTS: readonly Quest[] = [
  { hat: 1, text: 'Đánh xong trận đầu tiên', goal: 1, have: (t) => t.matches },
  { hat: 2, text: 'Thắng 3 trận', goal: 3, have: (t) => t.wins },
  { hat: 3, text: 'Đập 20 hòm quà', goal: 20, have: (t) => t.crates },
  { hat: 4, text: 'Hạ gục 25 lần', goal: 25, have: (t) => t.kos },
  { hat: 5, text: 'Thắng bằng 3 nhân vật khác nhau', goal: 3, have: (t) => t.chars.length },
  { hat: 6, text: 'Đánh trên đủ 7 sân', goal: MAPS.length, have: (t) => t.maps.length },
  { hat: 7, text: 'Thắng một trận mà không mất mạng nào', goal: 1, have: (t) => t.flawless },
  { hat: 8, text: 'Leo qua tầng 3 của tháp', goal: 3, have: (t) => t.tower },
  { hat: 9, text: 'Leo hết 5 tầng tháp', goal: 5, have: (t) => t.tower },
  { hat: 10, text: 'Hạ được con trùm khổng lồ', goal: 1, have: (t) => t.boss },
  { hat: 11, text: 'Chơi 3 trận trong phòng với bạn bè', goal: 3, have: (t) => t.online },
  { hat: 12, text: 'Biến hình hoặc tráo hồn 5 lần', goal: 5, have: (t) => t.changes },
  { hat: 13, text: 'Phản đòn 10 lần', goal: 10, have: (t) => t.counters },
  { hat: 14, text: 'Thắng bằng 10 nhân vật khác nhau', goal: 10, have: (t) => t.chars.length },
];

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? [...new Set(v as T[])].slice(0, 99) : []);

function load(): Tally {
  let v: Record<string, unknown> = {};
  try {
    v = (JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}) as typeof v;
  } catch { /* start fresh */ }
  return {
    ...Object.fromEntries(Object.keys(FRESH).map((k) => [k, count(v[k])])) as unknown as Tally, chars: list<CharId>(v['chars']), maps: list<number>(v['maps']),
  };
}

const tally = load();
const save = (): void => {
  try {
    localStorage.setItem(STORE, JSON.stringify(tally));
  } catch { /* not remembered then */ }
};

export const have = (q: Quest): number => Math.min(q.goal, q.have(tally));
export const isDone = (q: Quest): boolean => q.have(tally) >= q.goal;
export const owns = (hat: number): boolean => hat === 0 || QUESTS.some((q) => q.hat === hat && isDone(q));
export const bestFloor = (): number => tally.tower;
export const played = (): number => tally.matches;
export const winsInARow = (): number => tally.streak;

/** How much the computer holds back, 0 to 1: more with every loss in a row after the first. */
export const mercy = (): number => Math.max(0, Math.min(1, (tally.losses - 1) * 0.35));

/** Watches a match as it goes, for the things the final state does not tell. */
export function watch(ev: readonly Ev[], s: State, me: number): void {
  for (const e of ev) {
    if (e.t === 'counter' && e.who === me) tally.counters++;
    else if (e.t === 'morph' && e.who === me) tally.changes++;
    else if (e.t === 'swap' && (s.swapA === me || s.swapB === me)) tally.changes++;
  }
}

/** Books a finished match. Returns the quests it completed. */
export function book(s: State, me: number, how: { online: boolean; floor: number; lives: number; daily?: boolean }): Quest[] {
  const open = QUESTS.filter((q) => !isDone(q));
  const f = s.fighters[me];
  if (s.phase !== OVER || !f) return [];
  const won = s.winner === f.team;
  tally.matches++;
  tally.kos += f.kos;
  tally.crates += f.opened;
  if (how.online) tally.online++;
  else if (!how.daily) {
    // One win does not undo all of it, or the next match would be the old wall again.
    tally.losses = won ? Math.max(0, tally.losses - 2) : Math.min(5, tally.losses + 1);
    tally.streak = won ? tally.streak + 1 : 0;
  }
  const map = arena(s);
  if (map < MAPS.length && !tally.maps.includes(map)) tally.maps.push(map);
  if (won) {
    tally.wins++;
    if (f.lives >= how.lives) tally.flawless++;
    if (!tally.chars.includes(f.char)) tally.chars.push(f.char);
    if (s.fighters.some((g) => g.boss && g.team !== f.team)) tally.boss++;
    tally.tower = Math.max(tally.tower, how.floor);
  }
  save();
  return open.filter(isDone);
}
