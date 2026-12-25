// The end of a match: who won, what everybody did, and what to do next.

import { type Fighter, type State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import type { Quest } from '../progress.ts';
import { HATS } from '../render/hats.ts';
import type { Choice } from './choice.ts';
import { h, LEVELS, say, sign, TINT } from './dom.ts';
import { inTeams, nameOf, sideOf } from './hud.ts';
import type { Kit } from './kit.ts';
import { shareResult } from './share.ts';
import type { UiActions } from './ui.ts';

/** Where the player stands in the tower. */
export interface Tower { floor: number; top: number; tries: number }

const ROWS: readonly (readonly [string, (f: Fighter) => number])[] = [
  ['Hạ gục', (f) => f.kos],
  ['Sát thương gây ra', (f) => Math.round(f.dealt)],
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

export function createResult(kit: Kit, a: UiActions, pick: Choice, start: () => void) {
  const title = h('h2', 'sr');
  const headline = h('div', 'headline');
  const stamp = h('span', 'stamp', 'Kinh!'); // what people shout when their lô tô ticket is full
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

  let shown: { st: State; who: readonly Who[]; me: number; online: { host: boolean } | null; tower: Tower | null } | null = null;
  const SHARE = 'Khoe kết quả';
  const share = kit.button('', SHARE, () => {
    if (!shown) return;
    shareResult(shown.st, shown.who, shown.me, shown.online ? null : shown.tower ? `tháp tầng ${shown.tower.floor}` : LEVELS[pick.level], a.portrait)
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
  const change = kit.button('', 'Đổi nhân vật', () => a.quit());
  const room = kit.button('', 'Về phòng', () => a.backToRoom());
  const wait = h('p', 'wait', 'Chờ chủ phòng cho đánh lại…', { role: 'status' });
  const all = [again, share, change, room];

  const el = h('section', 'panel result', [h('div', 'scroll', [
    title, headline, line,
    h('div', 'ticket score', [h('table', '', [h('caption', 'sr', 'So sánh các bên'), cols, thead, tbody]), stamp]),
    slips,
    h('div', 'stack duo', [again, wait, share, change, room]),
  ])]);

  return {
    el,
    buttons: () => all.filter((b) => !b.hidden),
    show(st: State, who: readonly Who[], me: number, online: { host: boolean } | null, tower: Tower | null, earned: readonly Quest[], pal: number, trial: boolean) {
      shown = { st, who, me, online, tower };
      const n = Math.min(st.fighters.length, sides.length);
      const teams = inTeams(st);
      const many = n > 2;
      const draw = st.winner < 0;
      // Two opponents at one screen: whoever won, somebody here did.
      const won = !draw && (st.winner === st.fighters[me]!.team || (pal >= 0 && st.winner === st.fighters[pal]!.team));
      const winner = draw ? '' : sideOf(st, who, st.winner);
      title.textContent = draw ? 'Hòa nhau!' : `${winner} thắng!`;
      const words = draw ? ['Hòa nhau!'] : tower && won ? (tower.floor < tower.top ? [`Qua tầng ${tower.floor}!`] : ['Lên tới đỉnh!']) : [winner, 'thắng!'];
      headline.replaceChildren(sign(words, won ? 'won' : ''));
      line.textContent = tower && won
        ? (tower.floor < tower.top ? `Còn ${tower.top - tower.floor} tầng nữa là tới đỉnh tháp.` : `Hạ cả trùm trên đỉnh. Cả thảy ${tower.tries} lượt đánh.`)
        : tower ? `Kẹt ở tầng ${tower.floor}. Đánh lại tầng này, không phải leo từ đầu.` : comment(st, who, me, pal);
      stamp.hidden = !won;
      slips.replaceChildren(...earned.map((q) => h('p', 'slip-new', [h('b', '', 'Phiếu bé ngoan'), document.createTextNode(` ${q.text}. Được tặng: `), h('b', '', HATS[q.hat]?.name ?? 'một món đồ')])));
      slips.hidden = !earned.length;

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
      again.hidden = online !== null && !online.host;
      wait.hidden = !again.hidden;
      change.hidden = online !== null;
      say(change, trial ? 'Về xưởng' : 'Đổi nhân vật');
      room.hidden = online === null;
    },
    frame() {
      if (!shown) return;
      const n = Math.min(shown.st.fighters.length, sides.length);
      for (let i = 0; i < n; i++) kit.paint(sides[i]!.p);
    },
  };
}
