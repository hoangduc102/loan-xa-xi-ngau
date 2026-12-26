// The two ways into a room: from the menu (open one, or type a code) and through an invite link.

import { cleanName, MAX_NAME, saveChoice, type Choice } from './choice.ts';
import { h, sign } from './dom.ts';
import type { Kit } from './kit.ts';
import { actor, spot, stub, turnTip } from './menu.ts';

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
  const headline = sign(['Rủ cả nhóm', 'chơi nào!'], 'headline');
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
  const me = actor(kit);
  const el = h('main', 'panel friends', [h('div', 'scene', [h('h1', 'sr', 'Chơi với bạn bè'), headline, spot(), h('div', 'actors', [me.el])]), h('div', 'cake', [h('div', 'scroll', [
    h('section', 'ticket coupon', [
      name.el, h('p', 'hint', 'Mở phòng xong bạn có một cái link để gửi cho cả nhóm.'),
      kit.button('primary', 'Tạo phòng', go.host),
      h('div', 'tear', [code.el, kit.button('', 'Vào phòng', join), oops]),
    ]),
    kit.button('quiet', 'Quay lại', go.back),
  ])]), kit.soundButton('square')]);

  // ---- through a link
  const welcome = sign(['Có người', 'rủ chơi nè!'], 'headline');
  const invitedTitle = h('h1', 'sr');
  const waiting = h('p', 'cheer');
  const guestName = nameField('guest-name', () => go.join(invite));
  const about = stub();
  const grid = kit.chars('grid', 6, (id) => {
    pick.char = id;
    guest.show(id, pick.hat);
    about.tell(id);
    saveChoice(pick);
  });
  let invite = '';
  const guest = actor(kit);
  const invited = h('main', 'panel friends invited', [h('div', 'scene', [invitedTitle, welcome, spot(), h('div', 'actors', [guest.el]), about.plate]), h('div', 'cake', [h('div', 'scroll', [
    waiting, guestName.el, grid.el, h('div', 'bio', [about.el, about.feats]),
    kit.button('primary', 'Vào phòng', () => go.join(invite)),
    turnTip(),
  ])]), kit.soundButton('square')]);

  // Straight to the name on a computer; on a phone that would pop the keyboard up.
  const focusName = (input: HTMLInputElement) => {
    if (!matchMedia('(pointer: fine)').matches) return;
    input.focus({ preventScroll: true });
    input.select();
  };
  const refresh = () => {
    for (const input of names) if (document.activeElement !== input) input.value = pick.name;
    for (const a of [me, guest]) a.show(pick.char, pick.hat);
    about.tell(pick.char);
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
      (which === 'invited' ? guest : me).frame();
    },
  };
}
