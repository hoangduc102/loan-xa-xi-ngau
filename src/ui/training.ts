// The training room: every move of your character with its buttons, and what the dummy should do.

import { CHARS } from '../game/data.ts';
import type { Brain } from '../game/bot.ts';
import type { Move } from '../game/moves.ts';
import { AIR_INDEX, EXTRA_INDEX, SKILL_INDEX, ULT_INDEX } from '../game/sim.ts';
import { ATTACK, type CharId, type State } from '../game/types.ts';
import { h, icon, ICONS, say } from './dom.ts';
import type { Kit } from './kit.ts';

export type Prop = 'crate' | 'clean' | 'map';

const AIMS = ['', '→', '↑', '↓'] as const;

interface Entry { index: number; keys: string; when: string; move: Move }

/** What is special about a move, in a few words. */
function traits(m: Move): string {
  const first = m.hits[0];
  const said = [
    m.charge && 'giữ nút để tụ lực', first?.hold && 'ôm rồi quăng', m.counter && 'đỡ trúng là phản đòn', m.reflect && 'dội đạn lại',
    m.armor && 'lì đòn', m.pogo && 'trúng là nảy lên', m.blink && 'dịch chuyển', m.safe && !m.blink && 'né được đòn',
    m.hits.some((x) => x.pull) && 'kéo lại gần', m.hits.some((x) => x.burn) && 'phỏng', m.hits.some((x) => x.root) && 'trói chân',
    m.gain?.heal && 'hồi máu', m.gain?.guard && 'giáp', m.gain?.chili && 'chạy nhanh', m.rise && 'bay lên',
  ].filter(Boolean) as string[];
  return said.slice(0, 2).join(', ');
}

function entries(id: CharId, two: boolean): Entry[] {
  const c = CHARS[id];
  const touch = document.documentElement.classList.contains('thumbs');
  const [atk, spc, skill, ult] = touch ? ['Đánh', 'Chiêu', 'Skill', 'Ulti'] : two ? ['F', 'G', 'R', 'T'] : ['J', 'K', 'U', 'I'];
  const keys = (i: number) => `${AIMS[i % 4]} ${i > 3 ? spc : atk}`.trim();
  const list: Entry[] = [];
  c.moves.forEach((move, i) => {
    list.push({ index: i, keys: keys(i), when: '', move });
    // Follow-ups come right after the move they belong to.
    let at = move.next;
    for (let n = 2; at !== undefined && n < 5; n++) {
      const extra = c.extra![at]!;
      list.push({ index: EXTRA_INDEX + at, keys: `${i > 3 ? spc : atk} ×${n}`, when: 'bấm tiếp', move: extra });
      at = extra.next;
    }
    if (move.counter) list.push({ index: EXTRA_INDEX + move.counter[2], keys: keys(i), when: 'khi bị đánh', move: c.extra![move.counter[2]]! });
    const air = c.air?.[i];
    if (air) list.push({ index: AIR_INDEX + i, keys: keys(i), when: 'trên không', move: air });
  });
  list.push({ index: SKILL_INDEX, keys: skill!, when: 'chờ 7 giây', move: c.skill }, { index: ULT_INDEX, keys: ult!, when: 'đầy năng lượng', move: c.ult });
  return list;
}

export function createTraining(kit: Kit, a: { dummy(b: Brain): void; prop(p: Prop): void }) {
  const BRAINS: readonly Brain[] = [-1, 0, 1, 2];
  const brain = kit.radios('dummy-label', 'Bù nhìn', ['Đứng im', 'Dễ', 'Vừa', 'Khó'], (i) => a.dummy(BRAINS[i]!));
  const table = h('ul', 'moves');
  const name = h('h2', 'name');
  const close = h('button', 'btn square fold', [icon(ICONS.cross)], { type: 'button', 'aria-label': 'Gấp bảng chiêu', title: 'Gấp bảng chiêu' });
  const open = h('button', 'btn unfold', 'Bảng chiêu', { type: 'button' });
  const sheet = h('div', 'ticket training-sheet', [
    h('div', 'line', [name, close]), table, brain.el,
    h('div', 'props', [
      kit.button('small', 'Thả hòm', () => a.prop('crate')), kit.button('small', 'Đổi sân', () => a.prop('map')), kit.button('small', 'Về số 0', () => a.prop('clean')),
    ]),
  ]);
  const el = h('aside', 'training', [open, sheet], { 'aria-label': 'Tập luyện' });
  const fold = (shut: boolean) => el.classList.toggle('shut', shut);
  close.addEventListener('click', () => { close.blur(); fold(true); });
  open.addEventListener('click', () => { open.blur(); fold(false); });
  el.hidden = true;

  let rows = new Map<number, HTMLElement>();
  let shown: CharId | null = null;
  let lit = -1;
  let two = false; // sharing the keyboard, so the keys are others
  const list = (id: CharId) => {
    shown = id;
    lit = -1;
    rows = new Map();
    say(name, CHARS[id].name);
    table.replaceChildren(...entries(id, two).map((e) => {
      const li = h('li', e.when ? 'sub' : '', [h('kbd', '', e.keys), h('b', '', e.move.name), h('span', '', [e.when, traits(e.move)].filter(Boolean).join(' · '))]);
      if (!rows.has(e.index)) rows.set(e.index, li);
      return li;
    }));
  };

  return {
    el,
    /** How much of the width the open sheet hides, from the left. */
    get cover() { return el.hidden || el.classList.contains('shut') ? 0 : 350 / innerWidth; },
    /** `pal`: somebody else moves the dummy. */
    open(pal: boolean) {
      if (pal !== two) shown = null;
      two = pal;
      brain.el.hidden = pal;
      el.hidden = false;
      brain.set(0);
      fold(innerWidth < 900);
    },
    close() { el.hidden = true; },
    /** Follows the player: another character brings another list, and the move in use lights up. */
    update(st: State, me: number) {
      const f = st.fighters[me]!;
      if (f.char !== shown) list(f.char);
      const now = f.act === ATTACK ? f.move : -1;
      if (now === lit || now < 0) return;
      rows.get(lit)?.classList.remove('lit');
      const row = rows.get(now);
      row?.classList.add('lit');
      row?.scrollIntoView({ block: 'nearest' });
      lit = now;
    },
  };
}
