// The wardrobe: accessories, and the quests that earn them. A finished quest is a "phiếu bé
// ngoan", the pink slip good children bring home from kindergarten.

import { have, isDone, owns, QUESTS, type Quest } from '../progress.ts';
import { HATS } from '../render/hats.ts';
import { saveChoice, type Choice } from './choice.ts';
import { h, icon, ICONS, say, sign, TINT } from './dom.ts';
import type { Kit, Pic } from './kit.ts';

export function createCloset(kit: Kit, pick: Choice, close: () => void) {
  const me = kit.pic();
  const stage = h('div', 'podium top', [me.el]);
  const wearing = h('p', 'cheer');
  const total = h('p', 'hint');

  interface Row { quest: Quest | null; hat: number; el: HTMLButtonElement; p: Pic; note: HTMLElement; bar: HTMLElement }
  const rows: Row[] = [null, ...QUESTS].filter((q) => !q || HATS[q.hat]).map((quest) => {
    const hat = quest?.hat ?? 0;
    const p = kit.pic();
    const note = h('span', 'note');
    const bar = h('i');
    const el = h('button', 'phieu', [
      h('span', 'phieu-pic', [p.el, icon(ICONS.lock, 'icon lock')]),
      h('span', 'phieu-text', [h('b', '', HATS[hat]!.name), note, ...(quest ? [h('span', 'time', [bar])] : [])]),
    ], { type: 'button', role: 'radio' });
    el.addEventListener('click', () => {
      if (!owns(hat)) return;
      kit.click();
      pick.hat = hat;
      saveChoice(pick);
      refresh();
    });
    return { quest, hat, el, p, note, bar };
  });

  function refresh(): void {
    if (!owns(pick.hat) || !HATS[pick.hat]) pick.hat = 0;
    kit.show(me, pick.char, 'idle', pick.hat);
    stage.style.setProperty('--tint', pick.char ? TINT[pick.char] : '');
    say(wearing, pick.hat ? `Đang đeo: ${HATS[pick.hat]!.name}` : 'Đang không đeo gì');
    for (const r of rows) {
      const mine = owns(r.hat);
      r.el.classList.toggle('locked', !mine);
      r.el.setAttribute('aria-checked', String(r.hat === pick.hat));
      r.el.setAttribute('aria-disabled', String(!mine));
      kit.show(r.p, pick.char, 'idle', r.hat);
      if (!r.quest) {
        r.note.textContent = 'Để đầu trần cho mát';
        continue;
      }
      const n = have(r.quest);
      r.note.textContent = mine ? r.quest.text : `${r.quest.text} (${n}/${r.quest.goal})`;
      r.bar.style.transform = `scaleX(${n / r.quest.goal})`;
    }
    const done = QUESTS.filter(isDone).length;
    total.textContent = `Được ${done} trên ${QUESTS.length} phiếu bé ngoan. Tiến độ lưu trên máy này thôi.`;
  }

  const el = h('div', 'veil', [h('div', 'dialog closet', [
    h('h2', 'sr', 'Tủ đồ', { id: 'closet-title' }),
    sign(['Tủ đồ']),
    h('div', 'closet-top', [stage, h('div', '', [wearing, total])]),
    h('div', 'phieus', rows.map((r) => r.el), { role: 'radiogroup', 'aria-label': 'Phụ kiện' }),
    kit.button('primary', 'Xong', close),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'closet-title' })]);
  return { el, refresh, frame: () => kit.paint(me) };
}
