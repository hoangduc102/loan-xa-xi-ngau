// How to get rid of the browser's bars where a button alone cannot do it (iPhones).

import { steps } from '../fullscreen.ts';
import { h, icon, ICONS, sign } from './dom.ts';
import type { Kit } from './kit.ts';

export function createFullHelp(kit: Kit) {
  let then: (() => void) | null = null;
  const later = kit.button('primary', 'Hiểu rồi', () => {
    const run = then;
    el.hidden = true;
    then = null;
    run?.();
  });
  const list = h('ol', 'steps', steps().map((line) => {
    const [before, after] = line.split('{share}');
    return h('li', '', [h('span', '', after === undefined ? [document.createTextNode(line)]
      : [document.createTextNode(before!), icon(ICONS.share), document.createTextNode(after)])]);
  }));
  const el = h('div', 'veil', [h('div', 'dialog full-dialog', [
    h('h2', 'sr', 'Chơi toàn màn hình', { id: 'full-title' }),
    sign(['Toàn màn hình']),
    h('p', '', 'Điện thoại này không cho trang web tự mở hết màn hình. Làm một lần, từ sau mở như app:'),
    list,
    later,
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'full-title' })]);
  el.hidden = true;
  el.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') later.click();
    e.stopPropagation();
  });
  return {
    el,
    /** `next` runs once it is closed. */
    open(next: (() => void) | null = null) {
      then = next;
      later.textContent = next ? 'Để sau, vào đánh' : 'Hiểu rồi';
      el.hidden = false;
      later.focus({ preventScroll: true });
    },
  };
}
