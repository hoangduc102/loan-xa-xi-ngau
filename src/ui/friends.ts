// The two ways into a room: from the menu (open one, or type a code) and through an invite link.

import { C } from '../render/contracts.ts';
import { cleanName, MAX_NAME, saveChoice, type Choice } from './choice.ts';
import { fonts, h, lettering, still, TINT } from './dom.ts';
import type { Kit } from './kit.ts';
import { turnTip } from './menu.ts';

const NAME = { maxlength: String(MAX_NAME), placeholder: 'Tên của bạn', enterkeyhint: 'go' };

/** Accepts the code however it was copied: with spaces, in small letters or inside the whole link. */
const cleanCode = (text: string): string =>
  (text.trim().split(/[/#?=&]/).filter(Boolean).pop() ?? '').replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();

export function createFriends(kit: Kit, pick: Choice, go: { host(): void; join(code: string): void; back(): void }) {
  const names: HTMLInputElement[] = [];
  const nameField = (id: string, enter: () => void) => {
    const f = kit.field(id, 'Tên của bạn', enter, NAME);
    f.input.addEventListener('input', () => {
      const name = cleanName(f.input.value);
      if (!name) return; // an emptied field keeps the last good name
      pick.name = name;
      saveChoice(pick);
    });
    f.input.addEventListener('blur', () => { f.input.value = pick.name; });
    names.push(f.input);
    return f;
  };

  // ---- from the menu
  const headline = h('div', 'headline');
  const name = nameField('host-name', go.host);
  const code = kit.field('room-code', 'Có mã phòng rồi?', () => join(), {
    placeholder: 'Nhập mã', autocapitalize: 'characters', enterkeyhint: 'go',
  });
  const oops = h('p', 'oops', '', { role: 'alert' });
  code.input.classList.add('code-input');
  code.input.addEventListener('input', () => {
    oops.textContent = '';
    if (/[/#?]/.test(code.input.value)) code.input.value = cleanCode(code.input.value); // a pasted link
  });
  const join = () => {
    const typed = cleanCode(code.input.value);
    if (typed) return go.join(typed);
    oops.textContent = 'Bạn chưa nhập mã phòng.';
    code.input.focus();
  };
  const me = kit.pic();
  const tile = h('div', 'podium top', [me.el]);
  const el = h('main', 'panel friends', [h('div', 'scroll', [
    h('h1', 'sr', 'Chơi với bạn bè'),
    headline,
    kit.soundButton('square'),
    h('section', 'sheet coupon', [
      h('div', 'open', [
        tile,
        h('div', '', [name.el, h('p', 'hint', 'Mở phòng xong bạn có một cái link để gửi cho cả nhóm.')]),
      ]),
      kit.button('primary', 'Tạo phòng', go.host),
      h('div', 'tear', [code.el, kit.button('', 'Vào phòng', join), oops]),
    ]),
    turnTip(),
    kit.button('quiet', 'Quay lại', go.back),
  ])]);

  // ---- through a link
  const welcome = h('div', 'headline');
  const invitedTitle = h('h1', 'sr');
  const waiting = h('p', 'cheer');
  const guestName = nameField('guest-name', () => go.join(invite));
  const grid = kit.chars('grid', 4, (id) => {
    pick.char = id;
    saveChoice(pick);
  });
  let invite = '';
  const invited = h('main', 'panel friends invited', [h('div', 'scroll', [
    invitedTitle, welcome,
    kit.soundButton('square'),
    waiting,
    h('section', 'sheet', [guestName.el, grid.el]),
    kit.button('primary', 'Vào phòng', () => go.join(invite)),
    turnTip(),
    kit.guide(),
  ])]);

  void fonts.then(() => {
    headline.replaceChildren(lettering([{ text: 'Rủ cả nhóm', fill: C.sky }, { text: 'chơi nào!', fill: C.pink, dx: 60 }], 104, '#E3A92F'));
    welcome.replaceChildren(lettering([{ text: 'Có người rủ', fill: C.sky }, { text: 'chơi nè!', fill: C.pink, dx: 90 }], 104, '#E3A92F'));
  });

  // Straight to the name on a computer; on a phone that would pop the keyboard up.
  const focusName = (input: HTMLInputElement) => {
    if (!matchMedia('(pointer: fine)').matches) return;
    input.focus({ preventScroll: true });
    input.select();
  };
  const refresh = () => {
    for (const input of names) if (document.activeElement !== input) input.value = pick.name;
    kit.show(me, pick.char, 'idle');
    tile.style.setProperty('--tint', TINT[pick.char]);
    grid.set(pick.char);
  };

  return {
    el, invited,
    open() {
      refresh();
      oops.textContent = '';
      focusName(name.input);
    },
    invite(to: string) {
      invite = to;
      refresh();
      invitedTitle.textContent = `Bạn được mời vào phòng ${to}`;
      waiting.replaceChildren('Phòng ', h('b', 'code-word', to), ' đang chờ bạn.');
      focusName(guestName.input);
    },
    frame(which: 'friends' | 'invited') {
      if (which === 'invited') grid.frame();
      else if (!still.matches) kit.paint(me);
    },
  };
}
