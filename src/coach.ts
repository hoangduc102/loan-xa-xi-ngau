// The very first match: six short lessons, one per face of a xí ngầu, and a word of advice when
// somebody is falling or has never seen a crate. It only watches; the rules know nothing of it.

import type { Brain } from './game/bot.ts';
import { ENERGY_FULL } from './game/data.ts';
import { AIR_INDEX } from './game/sim.ts';
import {
  ATK, ATTACK, DEAD, DODGE, FIGHT, JUMP, LEFT, OUT, OVER, RIGHT, SPC, ULT, UP, type CharId, type Ev, type Fighter, type State,
} from './game/types.ts';

/** What the card shows right now. `bits` are the buttons it is about. */
export interface Advice {
  face: number; // 1 to 6: which lesson; 0: a word in between
  keys: string; // with a keyboard
  touch: string; // with thumbs
  bits: readonly number[];
  done: boolean; // just managed it
}

interface Lesson { keys: string; touch: string; bits: readonly number[] }

export const LESSONS: readonly Lesson[] = [
  { keys: 'Đi qua đi lại', touch: 'Kéo cần tròn bên trái để đi', bits: [LEFT, RIGHT] },
  { keys: 'Nhảy, rồi bấm lần nữa khi còn trên không', touch: 'Bấm Nhảy, rồi bấm lần nữa khi còn trên không', bits: [JUMP] },
  { keys: 'Lại gần nó, bấm đánh liên tiếp', touch: 'Lại gần nó, bấm Đánh liên tiếp', bits: [ATK] },
  { keys: 'Ra chiêu. Giữ thêm một hướng là ra chiêu khác', touch: 'Bấm Chiêu. Kéo cần thêm một hướng là ra chiêu khác', bits: [SPC] },
  { keys: 'Số trên hạt gỗ càng to càng dễ văng. Hất nó ra khỏi sân!', touch: 'Số trên hạt gỗ càng to càng dễ văng. Hất nó ra khỏi sân!', bits: [ATK, SPC] },
  { keys: 'Đầy năng lượng rồi. Tung tuyệt chiêu!', touch: 'Đầy năng lượng rồi. Bấm Ulti!', bits: [ULT] },
];

const FALLING: Lesson = { keys: 'Nhảy về sân! Hết nhảy thì giữ lên rồi bấm chiêu', touch: 'Nhảy về sân! Hết nhảy thì kéo cần lên rồi bấm Chiêu', bits: [JUMP, UP, SPC] };
const CRATE: Lesson = { keys: 'Hòm quà kìa, lại đánh cho bể!', touch: 'Hòm quà kìa, lại đánh cho bể!', bits: [ATK] };
const DUCK: Lesson = { keys: 'Bị đánh dồn thì né', touch: 'Bị đánh dồn thì bấm Né', bits: [DODGE] };
const READY: Lesson = { keys: 'Biết chơi rồi đó! Đánh cho nó thua luôn đi', touch: 'Biết chơi rồi đó! Đánh cho nó thua luôn đi', bits: [] };

const PRAISE = 40; // ticks a finished lesson stays, with its stamp
const PATIENCE = 60 * 50; // after this long the sparring partner stops waiting
const ENOUGH = 34; // ticks of walking

export class Coach {
  /** What to show, or null. A new object whenever it changes. */
  advice: Advice | null = null;
  /** All lessons are through, or somebody had enough of them. */
  over = false;
  private readonly done = LESSONS.map(() => false);
  private at = 0; // the lesson on the card
  private praise = 0;
  private bye = 150; // how long the last words stay
  private walked = 0;
  private hits = 0;
  private hurt = 0; // hits taken without ever dodging
  private tip: { what: Lesson; left: number } | null = null;
  private readonly said = new Set<Lesson>();
  private time = 0;
  private readonly quiet: boolean;

  /** `quiet`: one opponent, who stands still until the lessons about hitting are through. */
  constructor(quiet: boolean) {
    this.quiet = quiet;
  }

  /** Still busy with the buttons: the opponent waits and nothing falls from the sky. */
  get early(): boolean {
    return !this.over && this.done.slice(0, 4).some((d) => !d) && this.time < PATIENCE;
  }

  /** How the opponent behaves at this moment. */
  brain(then: Brain): Brain {
    return this.quiet && this.early ? -1 : then;
  }

  /** Runs after every tick, with what happened in it. */
  tick(s: State, ev: readonly Ev[], me: number): void {
    if (this.over) return;
    const f = s.fighters[me]!;
    this.time++;
    if (s.phase === OVER || f.act === OUT) return this.finish();
    if (this.early) s.crateT = Math.max(s.crateT, 200);
    if (s.phase !== FIGHT) return;
    // Nobody should have to wait for the ultimate to learn about it.
    if (this.at === 5 && !this.done[5] && f.act !== DEAD) f.energy = ENERGY_FULL;

    const { done } = this;
    if (f.prev & (LEFT | RIGHT) && ++this.walked >= ENOUGH) done[0] = true;
    if (f.act === ATTACK && heavy(f.move)) done[3] = true;
    for (const e of ev) {
      if (e.t === 'airjump' && e.who === me) done[1] = true;
      else if (e.t === 'hit' && e.by === me && s.fighters[e.to]?.team !== f.team && ++this.hits >= 3) done[2] = true;
      else if (e.t === 'hit' && e.to === me) this.hurt++;
      else if (e.t === 'dodge' && e.who === me) this.hurt = -999;
      else if (e.t === 'ko' && s.fighters[e.who]?.team !== f.team) done[4] = true;
      else if (e.t === 'ult' && e.who === me) done[5] = true;
    }
    this.advise(s, f);
  }

  private advise(s: State, f: Fighter): void {
    // Falling comes first: there is no time for anything else.
    if (falling(s, f)) this.tip = { what: FALLING, left: 24 };
    else if (this.tip) {
      if (--this.tip.left <= 0) this.tip = null;
    } else if (!this.early) {
      if (!this.said.has(CRATE) && s.crates.some((c) => c.on >= 0)) this.once(CRATE);
      else if (!this.said.has(DUCK) && this.hurt >= 5) this.once(DUCK);
    }
    if (this.tip) return this.show(0, this.tip.what, false);

    if (this.praise > 0) {
      if (--this.praise > 0) return;
      while (this.at < LESSONS.length && this.done[this.at]) this.at++;
    }
    if (this.at >= LESSONS.length) {
      if (--this.bye <= 0) return this.finish();
      return this.show(6, READY, true);
    }
    if (this.done[this.at]) this.praise = PRAISE;
    this.show(this.at + 1, LESSONS[this.at]!, this.done[this.at]!);
  }

  private once(what: Lesson): void {
    this.said.add(what);
    this.tip = { what, left: 190 };
  }

  private show(face: number, l: Lesson, done: boolean): void {
    if (this.advice?.face === face && this.advice.keys === l.keys && this.advice.done === done) return;
    this.advice = { face, keys: l.keys, touch: l.touch, bits: done ? [] : l.bits, done };
  }

  finish(): void {
    this.over = true;
    this.advice = null;
  }
}

/** One of the four special moves, on the ground or in the air. */
const heavy = (move: number): boolean => { const n = move >= AIR_INDEX ? move - AIR_INDEX : move; return n > 3 && n < 8; };

/** Past the edge with nothing underneath, on the way down. */
function falling(s: State, f: Fighter): boolean {
  if (f.on >= 0 || f.act === DEAD || f.act === OUT || f.vy < 1) return false;
  return !s.plats.some((p) => f.x > p.x0 - 10 && f.x < p.x1 + 10 && p.y >= f.y - 4);
}

/** Good-natured, slow, and easy to hit: the first opponent anybody meets. */
export const PARTNERS: readonly CharId[] = ['mon', 'coc', 'mi'];

const STORE = 'loan-xa-xi-ngau-hoc';

export function learned(): boolean {
  try {
    return localStorage.getItem(STORE) !== null;
  } catch {
    return true; // cannot remember it, so better not repeat it every time
  }
}

export function setLearned(): void {
  try {
    localStorage.setItem(STORE, 'xong');
  } catch { /* then learned() says so anyway */ }
}
