// "Đề hôm nay": one match a day, the same for everybody, scored with three xí ngầu.
//
// The day itself is the seed, so nothing has to be fetched. Three throws a day, the best one
// counts, and every day played puts a flag on the week's board, like the one in kindergarten.

import type { Brain } from './game/bot.ts';
import { CHAR_IDS, ENERGY_FULL } from './game/data.ts';
import { MAPS, YARD } from './game/maps.ts';
import { DEAD, FIGHT, MASK, MORPH, OUT, OVER, STUN, TEA, TICKET, type CharId, type Ev, type Slot, type State } from './game/types.ts';
import type { Yard } from './game/yard.ts';
import { BOSSES, type MatchSetup } from './net/types.ts';
import { cleanName } from './ui/choice.ts';
import { SAMPLES } from './yards.ts';

// ---------------------------------------------------------------- the day

const DAY = 86_400_000;
const HANOI = 7 * 3_600_000; // midnight is midnight in Việt Nam, wherever the phone is
const FIRST = 20_813; // 26 December 2026
export const TRIES = 3;

export const dayOf = (ms: number): number => Math.floor((ms + HANOI) / DAY);
export const today = (): number => dayOf(Date.now());
/** Hours and minutes until the next one. */
export const untilNext = (ms = Date.now()): string => {
  const left = Math.ceil(((dayOf(ms) + 1) * DAY - HANOI - ms) / 60_000);
  return left >= 60 ? `${Math.floor(left / 60)} giờ ${left % 60} phút` : `${left} phút`;
};
/** 0 is Monday. 1 January 1970 was a Thursday. */
export const weekday = (day: number): number => (day + 3) % 7;
export const WEEKDAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'] as const;
export const dateOf = (day: number): { d: number; m: number } => {
  const at = new Date(day * DAY);
  return { d: at.getUTCDate(), m: at.getUTCMonth() + 1 };
};

/** Small and the same in every browser. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Goes through the whole list before anything comes back, in another order every round. */
function deal<T>(list: readonly T[], day: number, salt: number): T {
  const rnd = dice(Math.floor(day / list.length) * 977 + salt);
  const order = list.map((v) => ({ v, k: rnd() })).sort((a, b) => a.k - b.k);
  return order[day % list.length]!.v;
}

// ---------------------------------------------------------------- what may be asked

/** Something odd about the day. Runs after every tick of the match. */
interface Twist { name: string; run(s: State): void }

const everybody = (s: State, run: (f: State['fighters'][number]) => void): void => {
  for (const f of s.fighters) if (f.act !== DEAD && f.act !== OUT) run(f);
};

export const TWISTS: readonly Twist[] = [
  { name: 'Ai cũng ngậm ớt', run: (s) => everybody(s, (f) => { f.chiliT = Math.max(f.chiliT, 40); }) },
  { name: 'Ai cũng tí hon', run: (s) => everybody(s, (f) => { if (!f.boss) f.tinyT = Math.max(f.tinyT, 40); }) },
  { name: 'Ai cũng khổng lồ', run: (s) => everybody(s, (f) => { if (!f.boss && !f.tinyT) f.bunT = Math.max(f.bunT, 40); }) },
  { name: 'Ai cũng cột bong bóng', run: (s) => everybody(s, (f) => { f.balloonT = Math.max(f.balloonT, 40); }) },
  { name: 'Thanh ulti đầy vèo vèo', run: (s) => { if (s.phase === FIGHT) everybody(s, (f) => { f.energy = Math.min(ENERGY_FULL, f.energy + 0.16); }); } },
  { name: 'Kỹ năng hồi trong một giây', run: (s) => everybody(s, (f) => { f.skillCd = Math.min(f.skillCd, 60); }) },
  { name: 'Ai cũng cầm búa kẹo', run: (s) => everybody(s, (f) => { if (!f.hammer) { f.weapon = 0; f.hammer = 5; } }) },
];

/** What the third xí ngầu counts. `steps`: how many it takes for two pips, three, up to six. */
export interface Task { id: 'crates' | 'air' | 'skill' | 'ult' | 'combo'; name: string; ask: string; unit: string; steps: readonly number[] }

export const TASKS: readonly Task[] = [
  { id: 'crates', name: 'Đập hòm', ask: 'Đập càng nhiều hòm quà càng tốt', unit: 'hòm', steps: [1, 2, 3, 5, 7] },
  { id: 'air', name: 'Đánh trên không', ask: 'Đánh trúng khi đang nhảy', unit: 'lần', steps: [1, 3, 6, 10, 15] },
  { id: 'skill', name: 'Kỹ năng riêng', ask: 'Dùng kỹ năng riêng càng nhiều càng tốt', unit: 'lần', steps: [1, 3, 5, 7, 10] },
  { id: 'ult', name: 'Tuyệt chiêu', ask: 'Tung tuyệt chiêu càng nhiều càng tốt', unit: 'lần', steps: [1, 2, 3, 4, 6] },
  { id: 'combo', name: 'Chuỗi đòn', ask: 'Đánh trúng liên tiếp, không cho nó kịp thở', unit: 'đòn', steps: [2, 3, 4, 5, 7] },
];

/** Gentle on Mondays, a giant on Sundays. */
const WEEK: readonly { who: string; foes: number; brain: Brain; lives: number; together?: boolean; boss?: boolean }[] = [
  { who: 'một đứa hiền', foes: 1, brain: 0, lives: 3 },
  { who: 'một đứa vừa vừa', foes: 1, brain: 1, lives: 3 },
  { who: 'hai đứa chung phe', foes: 2, brain: 0, lives: 2, together: true },
  { who: 'một đứa vừa vừa', foes: 1, brain: 1, lives: 3 },
  { who: 'ba đứa, mạnh ai nấy đánh', foes: 3, brain: 0, lives: 2 },
  { who: 'một đứa rất dữ', foes: 1, brain: 2, lives: 3 },
  { who: 'con trùm khổng lồ', foes: 1, brain: 3, lives: 2, boss: true },
];

export interface Puzzle {
  day: number;
  no: number; // counted from the first one ever
  char: CharId;
  foes: Slot[];
  brain: Brain;
  who: string;
  map: number;
  yard: Yard | null;
  place: string;
  twist: Twist;
  task: Task;
}

export function puzzleOf(day: number): Puzzle {
  const rnd = dice(day * 7919 + 13);
  const plan = WEEK[weekday(day)]!;
  const char = deal(CHAR_IDS, day, 1);
  const pool = (plan.boss ? BOSSES : CHAR_IDS).filter((c) => c !== char);
  const foes = Array.from({ length: plan.foes }, (_, i): Slot => ({
    char: pool.splice(Math.floor(rnd() * pool.length), 1)[0]!, team: plan.together ? 1 : i + 1, lives: plan.lives, ...(plan.boss ? { boss: true } : {}),
  }));
  const places = [...MAPS.map((m, map) => ({ map, yard: null as Yard | null, place: m.name })), ...SAMPLES.map((yard) => ({ map: YARD, yard, place: yard.name }))];
  const task = deal(TASKS, day, 3);
  // The ultimate has to come round more than once if that is what counts.
  const twist = task.id === 'ult' ? TWISTS[4]! : task.id === 'skill' ? TWISTS[5]! : deal(TWISTS.filter((_, i) => i !== 4 && i !== 5), day, 4);
  return { day, no: day - FIRST + 1, char, foes, brain: plan.brain, who: plan.who, ...deal(places, day, 2), twist, task };
}

export function matchOf(p: Puzzle, hat: number): { setup: MatchSetup; brains: Brain[]; rnd: () => number } {
  const slots: Slot[] = [{ char: p.char, team: 0 }, ...p.foes];
  return {
    setup: {
      slots, me: 0, pal: -1, seed: p.day * 65_537, map: p.map, yard: p.yard,
      who: slots.map((_, i) => ({ name: '', human: i === 0, you: i === 0, hat: i ? 0 : hat })),
      rules: { lives: 3, crates: p.task.id === 'crates' ? 2 : 1, events: false, endless: false },
    },
    brains: slots.map(() => p.brain),
    rnd: dice(p.day * 31 + 7),
  };
}

// ---------------------------------------------------------------- the three xí ngầu

export interface Throw {
  faces: readonly [number, number, number];
  said: readonly [string, string, string]; // what each of them is for
  total: number;
}

export const LEAST = 3;
export const MOST = 18;

/** Follows one match and counts. */
export class Referee {
  private readonly task: Task;
  private readonly start: number; // lives of the player
  private readonly foes: number; // lives of the others together
  private took = 0;
  private count = 0;
  private was = 0;
  private ticks = 0;
  private readonly run: number[]; // hits in a row on each of them

  constructor(p: Puzzle, s: State) {
    this.task = p.task;
    this.start = s.fighters[0]!.lives;
    this.foes = s.fighters.reduce((n, f, i) => n + (i ? f.lives : 0), 0);
    this.run = s.fighters.map(() => 0);
  }

  /** After every tick, with what happened in it. */
  tick(s: State, ev: readonly Ev[]): void {
    const f = s.fighters[0]!;
    // Who you are and where you fight is what everybody has in common today.
    for (const it of s.items) if (it.kind === MASK || it.kind === MORPH || it.kind === TICKET) it.kind = TEA;
    if (s.phase === FIGHT) this.ticks++;
    if (f.dmg > this.was) this.took += f.dmg - this.was;
    this.was = f.dmg;
    if (this.task.id === 'crates') this.count = f.opened;
    const id = this.task.id;
    for (const e of ev) {
      if (e.t === 'hit' && e.by === 0 && e.to !== 0) {
        if (id === 'air' && s.fighters[0]!.on < 0) this.count++;
        if (id === 'combo') this.count = Math.max(this.count, ++this.run[e.to]!);
      } else if (e.t === id && 'who' in e && e.who === 0) this.count++; // 'skill' and 'ult'
    }
    // Whoever is no longer reeling has had time to breathe.
    if (id === 'combo') s.fighters.forEach((g, i) => { if (i && g.act !== STUN && g.stop === 0) this.run[i] = 0; });
  }

  throw(s: State): Throw {
    const me = s.fighters[0]!;
    const won = s.phase === OVER && s.winner === me.team;
    const seconds = Math.round(this.ticks / 60);
    const gone = this.foes - s.fighters.reduce((n, f, i) => n + (i ? Math.max(0, f.lives) : 0), 0);
    const first = won ? (this.ticks < this.foes * 15 * 60 ? 6 : this.ticks < this.foes * 26 * 60 ? 5 : 4)
      : s.winner < 0 ? 3 : gone * 2 >= this.foes ? 3 : gone > 0 ? 2 : 1;
    const lost = this.start - Math.max(0, me.lives);
    const pain = this.took + lost * 45;
    const second = 6 - [40, 95, 160, 230, 320].filter((most) => pain > most).length;
    const third = 1 + this.task.steps.filter((n) => this.count >= n).length;
    return {
      faces: [first, second, third],
      said: [
        won ? `Thắng trong ${seconds} giây` : `Hạ ${gone} trên ${this.foes} mạng`,
        `Ăn ${Math.round(this.took)} sát thương${lost ? `, mất ${lost} mạng` : ''}`,
        `${this.task.name}: ${this.count} ${this.task.unit}`,
      ],
      total: first + second + third,
    };
  }
}

// ---------------------------------------------------------------- kept on this machine

interface Book {
  day: number; // of `tries` and `best`
  tries: number;
  best: Throw | null;
  log: Record<string, number>; // day: best total
}

const STORE = 'loan-xa-xi-ngau-moi-ngay';
const face = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 6;

export function readThrow(v: unknown): Throw | null {
  const t = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const [faces, said] = [t['faces'], t['said']];
  if (!Array.isArray(faces) || faces.length !== 3 || !faces.every(face) || !Array.isArray(said) || said.length !== 3) return null;
  return { faces: faces as unknown as Throw['faces'], said: said.map((x) => String(x).slice(0, 60)) as unknown as Throw['said'], total: faces.reduce((a: number, b: number) => a + b, 0) };
}

function load(): Book {
  let v: Record<string, unknown> = {};
  try {
    v = (JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}) as typeof v;
  } catch { /* start fresh */ }
  const log: Record<string, number> = {};
  if (typeof v['log'] === 'object' && v['log'] !== null) {
    for (const [k, n] of Object.entries(v['log'] as object)) if (/^\d{5}$/.test(k) && Number.isInteger(n) && n >= LEAST && n <= MOST) log[k] = n;
  }
  const whole = (n: unknown): number => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);
  return { day: whole(v['day']), tries: Math.min(TRIES, whole(v['tries'])), best: readThrow(v['best']), log };
}

let book = load();
const save = (): void => {
  // A year is enough for the board and the longest row anybody asks about.
  for (const k of Object.keys(book.log)) if (Number(k) < book.day - 400) delete book.log[k];
  try {
    localStorage.setItem(STORE, JSON.stringify(book));
  } catch { /* not remembered then */ }
};
const turn = (day: number): void => { if (book.day !== day) book = { ...book, day, tries: 0, best: null }; };

export const left = (day = today()): number => (book.day === day ? TRIES - book.tries : TRIES);
export const best = (day = today()): Throw | null => (book.day === day ? book.best : null);

/** Starting is what costs a throw, or people would leave whenever it goes badly. */
export function spend(day: number): void {
  turn(day);
  book.tries = Math.min(TRIES, book.tries + 1);
  save();
}

/** Writes a throw down. True if it is the best one of the day. */
export function score(day: number, t: Throw): boolean {
  if (book.day !== day) return false; // midnight has passed since it began
  const better = !book.best || t.total > book.best.total;
  if (better) {
    book.best = t;
    book.log[day] = t.total;
  }
  save();
  return better;
}

/** The week around `day`, Monday first: the totals, 0 for a day without. */
export const week = (day = today()): number[] => Array.from({ length: 7 }, (_, i) => book.log[day - weekday(day) + i] ?? 0);

/** Days in a row up to today; a day that is not over yet does not break it. */
export function row(day = today()): number {
  let n = 0;
  for (let d = book.log[day] ? day : day - 1; book.log[d]; d--) n++;
  return n;
}

// ---------------------------------------------------------------- daring somebody

export interface Dare { day: number; total: number; name: string }

export const dareLink = (d: Dare): string => `${location.origin}${location.pathname}#thach=${d.day}.${d.total}.${encodeURIComponent(d.name)}`;

/** Whatever a link says is only ever shown as text. */
export function readDare(hash: string): Dare | null {
  const m = /[#&]thach=(\d{5})\.(\d{1,2})\.([^&]{0,200})/.exec(hash);
  if (!m) return null;
  const total = Number(m[2]);
  let name = '';
  try {
    name = decodeURIComponent(m[3]!);
  } catch { /* cut off on the way: no name then */ }
  name = cleanName(name.replace(/\p{C}+/gu, ' '));
  return total >= LEAST && total <= MOST ? { day: Number(m[1]), total, name: name || 'Bạn của bạn' } : null;
}

const GLYPHS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
export const inGlyphs = (t: Throw): string => t.faces.map((f) => GLYPHS[f - 1]).join('');
