// The end of a match: who won, what everybody did, and what to do next.

import { type Fighter, type State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import { C } from '../render/contracts.ts';
import type { Choice } from './choice.ts';
import { h, lettering, LEVELS, say, TEAMS, TINT } from './dom.ts';
import { inTeams, nameOf } from './hud.ts';
import type { Kit } from './kit.ts';
import { shareResult } from './share.ts';
import type { UiActions } from './ui.ts';

const ROWS: readonly (readonly [string, (f: Fighter) => number])[] = [
  ['Hạ gục', (f) => f.kos],
  ['Sát thương gây ra', (f) => Math.round(f.dealt)],
  ['Hòm đã đập', (f) => f.opened],
];

/** One friendly sentence from the player's own point of view. */
function comment(st: State, who: readonly Who[], me: number): string {
  const my = st.fighters[me]!;
  const won = st.winner === my.team;
  const mate = st.fighters.findIndex((f, i) => i !== me && f.team === my.team);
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

export function createResult(kit: Kit, a: UiActions, pick: Choice, start: () => void) {
  const title = h('h2', 'sr');
  const headline = h('div', 'headline');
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

  let shown: { st: State; who: readonly Who[]; me: number; online: { host: boolean } | null } | null = null;
  const SHARE = 'Khoe kết quả';
  const share = kit.button('', SHARE, () => {
    if (!shown) return;
    shareResult(shown.st, shown.who, shown.me, shown.online ? null : LEVELS[pick.level], a.portrait)
      .catch(() => 'Không tạo được ảnh, thử lại nhé')
      .then((said) => {
        if (!said) return;
        share.textContent = said;
        setTimeout(() => { share.textContent = SHARE; }, 2600);
      });
  });
  const again = kit.button('primary', 'Đánh lại', () => (shown?.online ? a.startRoom() : start()));
  const change = kit.button('', 'Đổi nhân vật', () => a.quit());
  const room = kit.button('', 'Về phòng', () => a.backToRoom());
  const wait = h('p', 'wait', 'Chờ chủ phòng cho đánh lại…', { role: 'status' });
  const all = [again, share, change, room];

  const el = h('section', 'panel result', [h('div', 'scroll', [
    title, headline, line,
    h('table', 'sheet', [h('caption', 'sr', 'So sánh các bên'), cols, thead, tbody]),
    h('div', 'stack duo', [again, wait, share, change, room]),
  ])]);

  return {
    el,
    buttons: () => all.filter((b) => !b.hidden),
    show(st: State, who: readonly Who[], me: number, online: { host: boolean } | null) {
      shown = { st, who, me, online };
      const n = Math.min(st.fighters.length, sides.length);
      const teams = inTeams(st);
      const many = n > 2;
      const draw = st.winner < 0;
      const won = st.winner === st.fighters[me]!.team;
      const winner = draw ? '' : teams ? TEAMS[st.winner]!.name : nameOf(st, who, st.fighters.findIndex((f) => f.team === st.winner));
      title.textContent = draw ? 'Hòa nhau!' : `${winner} thắng!`;
      headline.replaceChildren(lettering(draw
        ? [{ text: 'Hòa nhau!', fill: C.mung }]
        : [{ text: winner, fill: teams ? TEAMS[st.winner]!.fill : won ? C.pink : C.sky }, { text: 'thắng!', fill: C.cream, dx: 40, mid: true }], 104, '#E3A92F'));
      line.textContent = comment(st, who, me);

      el.classList.toggle('many', many);
      el.classList.toggle('teams', teams);
      const columns = sides.slice(0, n).map((side, i) => {
        const f = st.fighters[i]!;
        const top = !draw && f.team === st.winner;
        const name = nameOf(st, who, i);
        say(side.name, name);
        side.name.title = name;
        side.tag.textContent = i === me ? 'Bạn' : 'Máy';
        side.tag.className = `tag ${i === me ? 'you' : 'bot'}`;
        side.tag.classList.toggle('none', i !== me && !!who[i]?.human);
        side.el.className = `${i >= n / 2 ? 'right ' : ''}team-${f.team}`;
        side.tile.classList.toggle('top', top);
        side.tile.style.setProperty('--tint', TINT[f.char]);
        kit.show(side.p, f.char, draw ? 'idle' : top ? 'win' : 'sad');
        return side.el;
      });
      // Two fighters: labels in the middle. More: labels first.
      const place = <T extends Node>(label: T, cells: readonly Node[]) => (many ? [label, ...cells] : [cells[0]!, label, cells[1]!]);
      const heads = teams ? [h('tr', 'bands', [h('td'), ...TEAMS.map((t, k) => {
        const band = h('span', `team-name side-${k}`);
        say(band, t.name);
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
      again.hidden = online !== null && !online.host;
      wait.hidden = !again.hidden;
      change.hidden = online !== null;
      room.hidden = online === null;
    },
    frame() {
      if (!shown) return;
      const n = Math.min(shown.st.fighters.length, sides.length);
      for (let i = 0; i < n; i++) kit.paint(sides[i]!.p);
    },
  };
}
