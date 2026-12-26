// The end of a match: who won, what everybody did, and what to do next.

import { type Fighter, type State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import type { Quest } from '../progress.ts';
import { HATS } from '../render/hats.ts';
import type { Choice } from './choice.ts';
import { best, TRIES, untilNext } from '../daily.ts';
import { createSignature, dare, throwRow, type DayResult } from './daily.ts';
import { h, LEVELS, say, sign, still, TINT } from './dom.ts';
import { inTeams, nameOf, sideOf } from './hud.ts';
import type { Kit } from './kit.ts';
import { actor, spot } from './menu.ts';
import { shareResult } from './share.ts';
import type { UiActions } from './ui.ts';

/** Where the player stands in the tower. */
export interface Tower { floor: number; top: number; tries: number }

const ROWS: readonly (readonly [string, (f: Fighter) => number])[] = [
  ['Hạ gục', (f) => f.kos],
  ['Sát thương', (f) => Math.round(f.dealt)],
  ['Hòm đã đập', (f) => f.opened],
];

/** One friendly sentence from the player's own point of view. */
function comment(st: State, who: readonly Who[], me: number, pal: number): string {
  const my = st.fighters[me]!;
  if (pal >= 0) return together(st, who, me, pal);
  const won = st.winner === my.team;
  const mate = st.fighters.findIndex((f, i) => i !== me && f.team === my.team);
  const giant = st.fighters.find((f) => f.boss);
  if (giant && giant.team !== my.team) return won ? 'Con khổng lồ mà cũng đo sàn. Quá dữ!' : `Trùm còn ${giant.lives} mạng. Nhào vô lần nữa đi!`;
  if (st.winner < 0) return st.fighters.length > 2 ? 'Không ai chịu thua ai. Thêm ván nữa nhé?' : 'Hai bên ngang tài. Thêm ván nữa cho biết nhé?';
  if (mate >= 0) {
    const name = nameOf(st, who, mate);
    if (won) {
      return my.lives === 0 ? `Bạn gục trước, ${name} đã lo nốt phần còn lại.`
        : st.fighters[mate]!.lives === 0 ? 'Bạn trụ tới phút cuối cho cả đội.'
        : `Bạn và ${name} phối hợp quá ăn ý.`;
    }
    const left = st.fighters.reduce((sum, f) => sum + (f.team === my.team ? 0 : f.lives), 0);
    return left === 1 ? 'Tiếc quá, đội bạn chỉ còn kém một mạng thôi.' : `Không sao, bạn và ${name} gỡ lại ván sau.`;
  }
  if (won) return st.fighters.length > 2 ? `Bạn trụ lại cuối cùng, còn ${my.lives} mạng.` : `Bạn thắng khi còn ${my.lives} mạng.`;
  if (st.fighters.length > 2) {
    const top = st.fighters.every((f) => f === my || f.kos < my.kos);
    return top ? 'Bạn hạ gục nhiều nhất trận, chỉ thiếu chút may mắn.' : 'Không sao, ván sau mình gỡ lại.';
  }
  return st.fighters[1 - me]!.lives === 1 ? 'Tiếc quá, bạn chỉ còn kém một mạng thôi.' : 'Không sao, ván sau mình gỡ lại.';
}

/** The same for two people looking at one screen: never "you", both of them are. */
function together(st: State, who: readonly Who[], me: number, pal: number): string {
  const [a, b] = [st.fighters[me]!, st.fighters[pal]!];
  if (a.team === b.team) {
    const giant = st.fighters.find((f) => f.boss);
    if (st.winner !== a.team) return giant ? `Trùm còn ${giant.lives} mạng. Hai người nhào vô lần nữa đi!` : 'Hụt mất rồi. Hai người đứng gần nhau hơn mà ra đòn đôi!';
    return a.kos === b.kos ? 'Hai người chia đều công trạng, khỏi cãi nhau.' : `Công đầu thuộc về ${nameOf(st, who, a.kos > b.kos ? me : pal)}.`;
  }
  if (st.winner < 0) return 'Ngang tài ngang sức. Thêm ván nữa cho ra lẽ!';
  if (st.winner !== a.team && st.winner !== b.team) return 'Hai người mải đánh nhau, để máy hốt trọn.';
  const loser = st.winner === a.team ? pal : me;
  return `${nameOf(st, who, loser)} đi rót nước mời người thắng nhé.`;
}

/** How the throw of the day went, compared with the others. */
function verdict(d: DayResult): string {
  const { total } = d.thrown;
  if (d.rival) {
    if (total > d.rival.total) return `Vượt ${d.rival.name} (${d.rival.total} điểm) rồi! Thách lại đi.`;
    if (total === d.rival.total) return `Bằng điểm ${d.rival.name}. Thêm một chấm nữa thôi!`;
    if (d.left) return `${d.rival.name} được ${d.rival.total} điểm, còn kém ${d.rival.total - total}.`;
  }
  if (total >= 16) return 'Tay này đỏ quá, nhà cái phải nể!';
  if (!d.better) return 'Chưa bằng lượt trước, nhưng lượt cao nhất vẫn được giữ.';
  return total >= 11 ? 'Ra tay cũng ngon đó.' : 'Khởi động vậy thôi, lượt sau gieo tiếp.';
}

/** Colours of the confetti, and their outlines. */
const PAPER = [['#ff6e9e', '#b72a5e'], ['#ffdb6e', '#c98a17'], ['#9be3c4', '#3e9c7c'], ['#cdb0f5', '#8a62c6'], ['#93dcef', '#3f9dbd']] as const;

/** Where everybody stands, in percent of the stage, and how big: winners in front, the others behind on the right. */
function places(up: number, down: number): { x: number; s: number }[] {
  const front = [[], [36], [22, 48], [17, 38, 59], [14, 38, 62, 86]][up]!.map((x) => ({ x: down ? x : x + 14 * Number(up < 3), s: [1, 1, 0.74, 0.6, 0.52][up]! }));
  const back = [[], [80], [71, 89], [61, 75, 88]][Math.min(3, down)]!.map((x) => ({ x, s: down > 2 ? 0.38 : 0.48 }));
  return [...front, ...back];
}

export function createResult(kit: Kit, a: UiActions, pick: Choice, start: () => void, harder: () => void, toast: (text: string) => void) {
  const title = h('h2', 'sr');
  const headline = h('div', 'headline');
  const cast = [0, 1, 2, 3].map(() => actor(kit));
  const stage = h('div', 'actors', cast.map((c) => c.el));
  const confetti = h('div', 'confetti', Array.from({ length: 26 }, (_, i) => {
    const e = h('i');
    const [c, d] = PAPER[i % PAPER.length]!;
    const vars = { x: `${((i * 0.7549 + 0.1) % 1) * 100}%`, c, d, t: `${2.6 + (i * 0.37) % 1.8}s`, w: `${-((i * 0.57) % 3)}s`, turn: `${(i % 2 ? 1 : -1) * (400 + i * 23)}deg` };
    for (const [k, v] of Object.entries(vars)) e.style.setProperty(`--${k}`, v);
    return e;
  }), { 'aria-hidden': 'true' });
  const stamp = h('span', 'stamp', 'Kinh!'); // what people shout when they win at lô tô
  const slips = h('div', 'slips');
  const line = h('p', 'cheer');
  const sides = [0, 1, 2, 3].map(() => {
    const p = kit.pic();
    const name = h('span', 'hname');
    const tag = h('span', 'tag');
    const tile = h('div', 'podium', [p.el]);
    return { p, name, tag, tile, el: h('th', '', [tile, name, tag], { scope: 'col' }) };
  });
  const cols = h('colgroup');
  const thead = h('thead');
  const tbody = h('tbody');

  let shown: { st: State; who: readonly Who[]; me: number; online: { host: boolean } | null; tower: Tower | null; day: DayResult | null } | null = null;
  const SHARE = 'Khoe kết quả';
  const share = kit.button('mint', SHARE, () => {
    if (!shown) return;
    shareResult(shown.st, shown.who, shown.me, shown.online ? null : shown.tower ? `tháp tầng ${shown.tower.floor}` : LEVELS[pick.level], a.portrait, shown.day)
      .catch(() => 'Không tạo được ảnh, thử lại nhé')
      .then((said) => {
        if (!said) return;
        share.textContent = said;
        setTimeout(() => { share.textContent = SHARE; }, 2600);
      });
  });
  const again = kit.button('primary', 'Đánh lại', () => {
    if (shown?.online) a.startRoom();
    else if (shown?.tower) a.climb();
    else start();
  });
  const send = kit.button('mint', 'Thách bạn bè', () => {
    if (!shown?.day) return;
    const { day: d } = shown.day.puzzle;
    void dare(pick.name, d, best(d) ?? shown.day.thrown).then((said) => { if (said) toast(said); });
  });
  const change = kit.button('', 'Đổi nhân vật', () => a.quit());
  const room = kit.button('', 'Về phòng', () => a.backToRoom());
  const wait = h('p', 'wait', 'Chờ chủ phòng cho đánh lại…', { role: 'status' });
  const all = [again, send, share, change, room];
  const day = h('div', 'day-result');
  const signature = createSignature(kit, 'result-name', pick);

  const el = h('section', 'panel result', [h('div', 'scene', [title, confetti, headline, spot(), stage, stamp]), h('div', 'cake', [h('div', 'scroll', [
    line, day,
    h('div', 'score', [h('table', '', [h('caption', 'sr', 'So sánh các bên'), cols, thead, tbody])]),
    slips, signature.el,
    h('div', 'stack duo', [again, wait, send, share, change, room]),
  ])])]);

  return {
    el,
    buttons: () => all.filter((b) => !b.hidden),
    show(st: State, who: readonly Who[], me: number, online: { host: boolean } | null, tower: Tower | null, earned: readonly Quest[], pal: number, trial: boolean, thrown: DayResult | null, wins: number) {
      shown = { st, who, me, online, tower, day: thrown };
      const n = Math.min(st.fighters.length, sides.length);
      const teams = inTeams(st);
      const many = n > 2;
      const draw = st.winner < 0;
      // Two opponents at one screen: whoever won, somebody here did.
      const won = !draw && (st.winner === st.fighters[me]!.team || (pal >= 0 && st.winner === st.fighters[pal]!.team));
      const winner = draw ? '' : sideOf(st, who, st.winner);
      title.textContent = draw ? 'Hòa nhau!' : `${winner} thắng!`;
      const words = draw ? ['Hòa nhau!'] : tower ? [won ? (tower.floor < tower.top ? `Qua tầng ${tower.floor}!` : 'Lên tới đỉnh!') : `Kẹt tầng ${tower.floor}!`]
        : pal >= 0 && st.fighters[me]!.team !== st.fighters[pal]!.team ? [winner, 'thắng!'] : [won ? 'Thắng rồi!' : 'Thua mất rồi!'];
      const shout = (lines: readonly string[]) => {
        headline.replaceChildren(sign(lines));
        headline.classList.toggle('long', Math.max(...lines.map((x) => x.length)) > 11);
      };
      shout(words);
      // Winners big in front, whoever lost cries behind them.
      const order = st.fighters.map((_, i) => i).slice(0, cast.length).sort((a, b) => Number(st.fighters[b]!.team === st.winner) - Number(st.fighters[a]!.team === st.winner));
      const up = draw ? n : order.filter((i) => st.fighters[i]!.team === st.winner).length;
      const at = places(up, n - up);
      cast.forEach((c, k) => {
        const i = order[k];
        c.el.hidden = i === undefined;
        if (i === undefined) return;
        const f = st.fighters[i]!;
        const glad = !draw && k < up;
        c.show(f.char, who[i]?.hat ?? 0, draw ? 'idle' : glad ? 'win' : 'sad');
        c.el.className = `actor${glad ? ' glad' : ''}${k >= up || (draw && k >= n / 2) ? ' flip' : ''}`;
        c.el.style.setProperty('--x', `${at[k]!.x}%`);
        c.el.style.setProperty('--s', String(at[k]!.s * (f.boss ? 1.3 : 1)));
      });
      confetti.hidden = !won || still.matches;
      line.textContent = tower && won
        ? (tower.floor < tower.top ? `Còn ${tower.top - tower.floor} tầng nữa là tới đỉnh tháp.` : `Hạ cả trùm trên đỉnh. Cả thảy ${tower.tries} lượt đánh.`)
        : tower ? `Kẹt ở tầng ${tower.floor}. Đánh lại tầng này, không phải leo từ đầu.` : comment(st, who, me, pal);
      if (thrown) {
        title.textContent = `Được ${thrown.thrown.total} điểm`;
        shout([`${thrown.thrown.total} điểm!`]);
        line.textContent = verdict(thrown);
        day.replaceChildren(throwRow(thrown.thrown));
      }
      day.hidden = !thrown;
      el.classList.toggle('daily', !!thrown);
      stamp.hidden = !won;
      slips.replaceChildren(...earned.map((q) => h('p', 'slip-new', [h('b', '', 'Phiếu bé ngoan'), document.createTextNode(` ${q.text}. Được tặng: `), h('b', '', HATS[q.hat]?.name ?? 'một món đồ')])));
      if (wins) {
        const up = LEVELS[pick.level + 1]!;
        slips.append(h('p', 'slip-new ready', [h('b', '', `Thắng ${wins} trận liền!`), document.createTextNode(' Máy mức này hết cửa rồi. '), kit.button('small', `Lên mức ${up}`, harder)]));
      }
      slips.hidden = !slips.childElementCount;

      el.classList.toggle('many', many);
      el.classList.toggle('teams', teams);
      const columns = sides.slice(0, n).map((side, i) => {
        const f = st.fighters[i]!;
        const top = !draw && f.team === st.winner;
        const name = nameOf(st, who, i);
        say(side.name, name);
        side.name.title = name;
        side.tag.textContent = i === me && pal < 0 ? 'Bạn' : f.boss ? 'Trùm' : 'Máy';
        side.tag.className = `tag ${i === me ? 'you' : 'bot'}`;
        side.tag.classList.toggle('none', (i !== me || pal >= 0) && !!who[i]?.human);
        side.el.className = `${i >= n / 2 ? 'right ' : ''}team-${f.team}`;
        side.tile.classList.toggle('top', top);
        side.tile.style.setProperty('--tint', TINT[f.char]);
        kit.show(side.p, f.char, draw ? 'idle' : top ? 'win' : 'sad', who[i]?.hat ?? 0);
        return side.el;
      });
      // Two fighters: labels in the middle. More: labels first.
      const place = <T extends Node>(label: T, cells: readonly Node[]) => (many ? [label, ...cells] : [cells[0]!, label, cells[1]!]);
      const heads = teams ? [h('tr', 'bands', [h('td'), ...[0, 1].map((k) => {
        const band = h('span', `team-name side-${k}`);
        say(band, st.fighters.some((f) => f.boss) ? (k ? 'Trùm' : 'Cả đội') : sideOf(st, who, k));
        return h('th', '', [band], { colspan: String(st.fighters.filter((f) => f.team === k).length), scope: 'colgroup' });
      })])] : [];
      cols.replaceChildren(...place(h('col', 'names'), columns.map(() => h('col'))));
      thead.replaceChildren(...heads, h('tr', '', place(h('td'), columns)));
      tbody.replaceChildren(...ROWS.map(([label, value]) => {
        const v = st.fighters.slice(0, n).map(value);
        const best = Math.max(...v);
        const mixed = v.some((x) => x < best);
        return h('tr', '', place(h('th', '', label, { scope: 'row' }),
          v.map((x) => h('td', '', [h('span', mixed && x === best ? 'best' : '', String(x))]))));
      }));

      share.textContent = SHARE;
      say(again, tower ? (won ? (tower.floor < tower.top ? `Lên tầng ${tower.floor + 1}` : 'Leo lại từ đầu') : 'Đánh lại tầng này') : 'Đánh lại');
      if (thrown) say(again, `Gieo lượt ${TRIES - thrown.left + 1} trong ${TRIES}`);
      wait.textContent = thrown ? `Hết ba lượt. Đề mới sau ${untilNext()}.` : 'Chờ chủ phòng cho đánh lại…';
      again.hidden = (online !== null && !online.host) || thrown?.left === 0;
      wait.hidden = !again.hidden;
      send.hidden = !thrown;
      send.classList.toggle('primary', thrown?.left === 0);
      change.classList.toggle('wide', !!thrown && thrown.left > 0);
      signature.show(!!thrown);
      change.hidden = online !== null;
      say(change, trial ? 'Về xưởng' : thrown ? 'Về màn hình chính' : 'Đổi nhân vật');
      room.hidden = online === null;
    },
    frame() {
      if (!shown) return;
      for (const c of cast) if (!c.el.hidden) c.frame();
      const n = Math.min(shown.st.fighters.length, sides.length);
      for (let i = 0; i < n; i++) kit.paint(sides[i]!.p);
    },
  };
}
