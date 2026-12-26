// The match of the day: a biscuit with today's date in the menu, and the page behind it with
// today's terms, the three cubes of sugar, and a cup cake for every day of the week.

import { best, dareLink, dateOf, inGlyphs, left, puzzleOf, row, today, TRIES, untilNext, week, weekday, WEEKDAYS, type Dare, type Puzzle, type Throw } from '../daily.ts';
import { CHARS } from '../game/data.ts';
import { cleanName, MAX_NAME, saveChoice, type Choice } from './choice.ts';
import { dieFace, h, icon, ICONS, say, sign } from './dom.ts';
import type { Kit } from './kit.ts';

/** What a finished match of the day adds to the result screen. */
export interface DayResult {
  puzzle: Puzzle;
  thrown: Throw;
  better: boolean; // the best one so far
  left: number;
  rival: Dare | null;
}

/** Paper cases, Monday first, with their outlines. */
const CASES = [['#FF9EC0', '#D4517F'], ['#FFD966', '#D49A1E'], ['#B9E58C', '#6FA63F'], ['#93DCEF', '#3F9DBD'], ['#CDB0F5', '#8A62C6'], ['#FFBE8A', '#D97C35'], ['#FF9EC0', '#D4517F']] as const;
/** A cup cake: with a flag once that day was played, with a candle while it is today. */
function cup(day: number, total: number, now: boolean): Element {
  const [c, d] = CASES[day]!;
  const t = document.createElement('template');
  t.innerHTML = `<svg class="cup" viewBox="0 0 50 72" aria-hidden="true">${total
    ? `<path d="M24 40V5" stroke="#A8692B" stroke-width="3" stroke-linecap="round"/><path d="M25 5h23l-5 8.500 5 8.500H25Z" fill="#F2446F" stroke="#A61C48" stroke-width="2.2" stroke-linejoin="round"/><text x="34" y="18" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="12.5" fill="#fff">${total}</text>`
    : ''}<path d="M9 48h32l-5 21q-11 3-22 0Z" fill="${c}" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 52l2 15M25 52v16M32 52l-2 15" stroke="${d}" stroke-width="1.8" opacity=".6"/>
    <path d="M7 48c-4-8 3-12 6-11 0-8 9-11 14-7 7-2 11 3 10 8 6 0 8 6 5 10-7 4-28 4-35 0Z" fill="${now ? '#FFF1B8' : '#FFFDF8'}" stroke="${now ? '#E0A21C' : '#E59AB4'}" stroke-width="2.5" stroke-linejoin="round"/>
    ${now && !total ? '<path d="M25 31V15" stroke="#73B9E8" stroke-width="5"/><path d="M25 14q-5-5 0-11 5 6 0 11Z" fill="#FFB02E" stroke="#E07B12" stroke-width="1.8"/>' : ''}</svg>`;
  return t.content.firstElementChild!;
}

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

/** The biscuit with today's date in the menu. */
export function createLeaf(kit: Kit, open: () => void) {
  const number = h('b', 'date');
  const foot = h('span', 'left');
  const el = kit.tile('Đề hôm nay', ICONS.day, open);
  el.querySelector('.top')!.append(number, foot);
  return {
    el,
    refresh() {
      const [got, n] = [best(), left()];
      say(number, String(dateOf(today()).d));
      foot.textContent = got ? String(got.total) : ''; // today's score on a little flag
      foot.hidden = !got;
      el.setAttribute('aria-label', got ? `Đề hôm nay, đang được ${got.total} điểm` : `Đề hôm nay, còn ${n} lượt`);
      el.classList.toggle('fresh', n === TRIES);
    },
  };
}

export function createDaily(kit: Kit, pick: Choice, a: { play(): void; toast(text: string): void }, close: () => void) {
  const mine = kit.pic();
  const foes = [0, 1, 2].map(() => kit.pic());
  const faces = h('div', 'day-faces', [mine.el, h('span', 'versus', 'gặp'), ...foes.map((f) => f.el)]);
  const [dayName, dayNumber, month] = [h('span'), h('b'), h('span')];
  const [you, them, where, odd] = [h('b'), h('span', 'term'), h('span', 'term'), h('span', 'term')];
  const rivalLine = h('p', 'rival');
  const dice = h('div', 'day-dice');
  const board = h('ul', 'board', [], { 'aria-label': 'Bảng cắm cờ tuần này' });
  const streak = h('span', 'streak');
  const go = kit.button('primary', '', a.play);
  const send = kit.button('', 'Thách bạn bè', () => {
    const t = best();
    if (t) void dare(pick.name, today(), t).then((said) => { if (said) a.toast(said); });
  });
  const shut = h('button', 'btn square shut', [icon(ICONS.cross)], { type: 'button', 'aria-label': 'Đóng' });
  shut.addEventListener('click', () => {
    shut.blur();
    kit.click();
    close();
  });
  const signature = createSignature(kit, 'daily-name', pick);
  const el = h('div', 'veil', [h('div', 'dialog daily-dialog', [
    h('h2', 'sr', 'Đề hôm nay', { id: 'daily-title' }),
    sign(['Đề hôm nay']),
    h('div', 'day', [
      h('div', 'page', [dayName, dayNumber, month]),
      h('div', 'day-terms', [
        faces,
        you, h('div', 'terms', [odd, them, where]),
      ]),
    ]),
    rivalLine, dice,
    h('div', 'board-row', [board, streak]),
    signature.el,
    h('div', 'stack', [go, send]), shut,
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
      say(them, p.who[0]!.toUpperCase() + p.who.slice(1));
      say(where, p.place);
      say(odd, p.twist.name);
      kit.show(mine, p.char, 'idle', pick.hat);
      faces.classList.toggle('many', p.foes.length > 2);
      foes.forEach((f, i) => {
        const foe = p.foes[i];
        f.el.hidden = !foe;
        if (foe) kit.show(f, foe.char, 'idle', 0);
      });
      rivalLine.hidden = !rival;
      if (rival) {
        rivalLine.textContent = rival.day !== day ? `${rival.name} được ${rival.total} điểm ở đề ngày cũ. Đề hôm nay mới nè, gieo thử đi.`
          : !got ? `${rival.name} được ${rival.total} điểm. Vượt nổi không?`
          : got.total > rival.total ? `Bạn đã vượt ${rival.name} (${rival.total} điểm).` : `${rival.name} được ${rival.total} điểm, bạn đang có ${got.total}.`;
      }
      dice.replaceChildren(
        h('p', 'day-total', got ? [document.createTextNode('Cao nhất hôm nay '), h('b', '', `${got.total} điểm`)] : [document.createTextNode('Xong trận gieo ba viên đường, cộng chấm')]),
        throwRow(got, ['Thắng, càng nhanh càng nhiều chấm', 'Ăn ít đòn, giữ được mạng', p.task.ask]),
      );
      const flags = week(day);
      board.replaceChildren(...flags.map((total, i) => h('li', `${i === weekday(day) ? 'now' : ''} ${total ? 'won' : ''}`, [
        cup(i, total, i === weekday(day)), h('span', '', i === 6 ? 'CN' : `T${i + 2}`),
      ], { 'aria-label': `${WEEKDAYS[i]!}: ${total ? `${total} điểm` : 'chưa đánh'}` })));
      const r = row(day);
      streak.textContent = !n ? `Hết ba lượt. Đề mới sau ${untilNext()}.` : r > 1 ? `${r} ngày liền` : got ? 'Cắm cờ rồi, mai ghé tiếp nhé' : 'Đánh mỗi ngày để cắm cờ';
      go.hidden = !n;
      say(go, `Gieo lượt ${TRIES - n + 1} trong ${TRIES}`);
      send.hidden = !got;
      send.classList.toggle('primary', !n);
      send.classList.toggle('mint', !!n);
      send.classList.toggle('wide', true);
      signature.show(!!got);
    },
    frame() {
      kit.paint(mine);
      foes.forEach((f) => { if (!f.el.hidden) kit.paint(f); });
    },
  };
}
