// The match of the day: a leaf of the tear-off calendar in the menu, and the page behind it with
// today's terms, the three xí ngầu, and the week's board of flags.

import { best, dareLink, dateOf, inGlyphs, left, puzzleOf, row, today, TRIES, untilNext, week, weekday, WEEKDAYS, type Dare, type Puzzle, type Throw } from '../daily.ts';
import { CHARS } from '../game/data.ts';
import { cleanName, MAX_NAME, saveChoice, type Choice } from './choice.ts';
import { dieFace, h, say, sign, TINT } from './dom.ts';
import type { Kit } from './kit.ts';

/** What a finished match of the day adds to the result screen. */
export interface DayResult {
  puzzle: Puzzle;
  thrown: Throw;
  better: boolean; // the best one so far
  left: number;
  rival: Dare | null;
}

const flag = (): Element => {
  const t = document.createElement('template');
  t.innerHTML = '<svg class="flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 22V3" stroke="#4A2A57" stroke-width="2.6" stroke-linecap="round"/><path d="M7 3.5h14l-4 4.700 4 4.800H7Z" fill="#E0362C" stroke="#4A2A57" stroke-width="2" stroke-linejoin="round"/></svg>';
  return t.content.firstElementChild!;
};

/** Three xí ngầu in a row, each with what it stands for. */
export function throwRow(t: Throw | null, asks: readonly string[] = []): HTMLElement {
  return h('ol', 'throw', [0, 1, 2].map((i) => h('li', '', [
    dieFace(t ? t.faces[i]! : 0),
    h('span', '', t ? t.said[i]! : asks[i]!),
  ])));
}

/** Sends the dare on its way, or copies it. Returns what to say about it. */
export async function dare(name: string, day: number, t: Throw): Promise<string> {
  const { d, m } = dateOf(day);
  const url = dareLink({ day, total: t.total, name });
  const text = `Đề ngày ${d}/${m} trong Loạn Xạ Xí Ngầu: ${inGlyphs(t)} được ${t.total} điểm. Vượt nổi không?`;
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Loạn Xạ Xí Ngầu', text, url });
      return '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return '';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'Đã chép lời thách, dán gửi bạn bè nhé';
  } catch {
    return url;
  }
}

/** Who the dare is from. Only asked of people who never gave themselves a name. */
export function createSignature(kit: Kit, id: string, pick: Choice) {
  const f = kit.field(id, 'Ký tên', () => f.input.blur(), { maxlength: String(MAX_NAME * 2), placeholder: pick.name, enterkeyhint: 'done' });
  f.el.classList.add('signature');
  f.input.addEventListener('input', () => {
    const name = cleanName(f.input.value);
    if (!name) return;
    pick.name = name;
    saveChoice(pick);
  });
  return {
    el: f.el,
    show(wanted: boolean) { f.el.hidden = !wanted || !/^Khách \d+$/.test(pick.name); },
  };
}

/** The leaf that hangs in the menu. */
export function createLeaf(kit: Kit, open: () => void) {
  const number = h('b');
  const foot = h('span', 'leaf-foot');
  const el = h('button', 'leaf', [h('span', 'leaf-top', 'Đề hôm nay'), number, foot], { type: 'button' });
  el.addEventListener('click', () => {
    el.blur();
    kit.click();
    open();
  });
  return {
    el,
    refresh() {
      const [got, n] = [best(), left()];
      say(number, String(dateOf(today()).d));
      foot.replaceChildren(...(got ? [document.createTextNode(`${got.total} điểm`)]
        : [h('span', 'dots', Array.from({ length: TRIES }, (_, i) => h('i', i < n ? 'on' : '')))]));
      el.setAttribute('aria-label', got ? `Đề hôm nay, đang được ${got.total} điểm` : `Đề hôm nay, còn ${n} lượt`);
      el.classList.toggle('fresh', n === TRIES);
    },
  };
}

export function createDaily(kit: Kit, pick: Choice, a: { play(): void; toast(text: string): void }, close: () => void) {
  const mine = kit.pic();
  const mineTile = h('div', 'podium', [mine.el]);
  const foes = [0, 1, 2].map(() => {
    const p = kit.pic();
    return { p, tile: h('div', 'podium', [p.el]) };
  });
  const faces = h('div', 'day-faces', [mineTile, h('span', 'versus', 'gặp'), ...foes.map((f) => f.tile)]);
  const [dayName, dayNumber, month] = [h('span', 'leaf-top'), h('b'), h('span', 'leaf-foot')];
  const [you, them, where, odd] = [h('b'), h('span'), h('span'), h('span', 'odd')];
  const rivalLine = h('p', 'rival');
  const dice = h('div', 'day-dice');
  const board = h('ul', 'board', [], { 'aria-label': 'Bảng cắm cờ tuần này' });
  const streak = h('span', 'streak');
  const go = kit.button('primary', '', a.play);
  const send = kit.button('', 'Thách bạn bè', () => {
    const t = best();
    if (t) void dare(pick.name, today(), t).then((said) => { if (said) a.toast(said); });
  });
  const shut = kit.button('', 'Đóng', close);
  const signature = createSignature(kit, 'daily-name', pick);
  const el = h('div', 'veil', [h('div', 'dialog daily-dialog', [
    h('h2', 'sr', 'Đề hôm nay', { id: 'daily-title' }),
    sign(['Đề hôm nay']),
    h('div', 'day', [
      h('div', 'leaf page', [dayName, dayNumber, month]),
      h('div', 'day-terms', [
        faces,
        you, h('span', '', [them, document.createTextNode(', '), where]), odd,
      ]),
    ]),
    rivalLine, dice,
    h('div', 'board-row', [board, streak]),
    signature.el,
    h('div', 'stack', [go, send, shut]),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'daily-title' })]);
  let rival: Dare | null = null;

  return {
    el,
    /** Somebody's result came along in the link. */
    set rival(d: Dare | null) { rival = d; },
    get rival() { return rival?.day === today() ? rival : null; },
    refresh() {
      const day = today();
      const p = puzzleOf(day);
      const { d, m } = dateOf(day);
      const [got, n] = [best(day), left(day)];
      say(dayName, WEEKDAYS[weekday(day)]!);
      say(dayNumber, String(d));
      say(month, `tháng ${m}`);
      say(you, `Bạn là ${CHARS[p.char].name}`);
      say(them, `Gặp ${p.who}`);
      say(where, `ở ${p.place}`);
      say(odd, p.twist.name);
      kit.show(mine, p.char, 'idle', pick.hat);
      mineTile.style.setProperty('--tint', TINT[p.char]);
      faces.classList.toggle('many', p.foes.length > 2);
      foes.forEach((f, i) => {
        const foe = p.foes[i];
        f.tile.hidden = !foe;
        if (!foe) return;
        kit.show(f.p, foe.char, 'idle', 0);
        f.tile.style.setProperty('--tint', TINT[foe.char]);
      });
      rivalLine.hidden = !rival;
      if (rival) {
        rivalLine.textContent = rival.day !== day ? `${rival.name} được ${rival.total} điểm ở đề ngày cũ. Đề hôm nay mới nè, gieo thử đi.`
          : !got ? `${rival.name} được ${rival.total} điểm. Vượt nổi không?`
          : got.total > rival.total ? `Bạn đã vượt ${rival.name} (${rival.total} điểm).` : `${rival.name} được ${rival.total} điểm, bạn đang có ${got.total}.`;
      }
      dice.replaceChildren(
        h('p', 'day-total', got ? [document.createTextNode('Cao nhất hôm nay '), h('b', '', `${got.total} điểm`)] : [document.createTextNode('Xong trận gieo ba viên, cộng chấm')]),
        throwRow(got, ['Thắng, càng nhanh càng nhiều chấm', 'Ăn ít đòn, giữ được mạng', p.task.ask]),
      );
      const flags = week(day);
      board.replaceChildren(...flags.map((total, i) => h('li', i === weekday(day) ? 'now' : '', [
        h('span', '', i === 6 ? 'CN' : `T${i + 2}`), ...(total ? [flag(), h('b', '', String(total))] : []),
      ])));
      const r = row(day);
      streak.textContent = !n ? `Hết ba lượt. Đề mới sau ${untilNext()}.` : r > 1 ? `${r} ngày liền` : got ? 'Cắm cờ rồi, mai ghé tiếp nhé' : 'Đánh mỗi ngày để cắm cờ';
      go.hidden = !n;
      say(go, `Gieo lượt ${TRIES - n + 1} trong ${TRIES}`);
      send.hidden = !got;
      send.classList.toggle('primary', !n);
      shut.classList.toggle('wide', !got || !n);
      signature.show(!!got);
    },
    frame() {
      kit.paint(mine);
      foes.forEach((f) => { if (!f.tile.hidden) kit.paint(f.p); });
    },
  };
}
