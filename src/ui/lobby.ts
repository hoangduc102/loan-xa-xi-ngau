// The room before a match: invite link, seats, character, and the host's settings.

import type { Level } from '../game/bot.ts';
import { CHARS } from '../game/data.ts';
import { MODE_NAMES, SEATS, type Mode, type RoomView, type Seat } from '../net/types.ts';
import { cleanName, isMode, KINDS, MAX_NAME, saveChoice, type Choice, MYSTERY } from './choice.ts';
import { h, icon, ICONS, LEVELS, logo, say, still, TEAMS, TINT } from './dom.ts';
import type { Kit, Pic } from './kit.ts';
import { ruleControls, rulesInWords } from './rules.ts';
import { actor, spot } from './menu.ts';
import type { UiActions } from './ui.ts';

/** The faces of the dice that can be played in a room. */
const GAMES = KINDS.filter((k) => isMode(k.kind)) as readonly { kind: Mode; face: number; name: string; line: string }[];

const COPY = 'Chép link mời';
const SHARE = 'Gửi link mời';

export function createLobby(kit: Kit, a: UiActions, pick: Choice) {
  let room: RoomView | null = null;

  // ---- the invitation
  const codeEl = h('div', 'code');
  const title = h('h1', 'sr');
  const linkEl = h('input', 'input link', [], { type: 'text', readonly: '', 'aria-label': 'Link mời', spellcheck: 'false' });
  for (const type of ['keydown', 'keyup', 'keypress']) linkEl.addEventListener(type, (e) => e.stopPropagation());
  linkEl.addEventListener('focus', () => linkEl.select());

  const canShare = matchMedia('(pointer: coarse)').matches && 'share' in navigator;
  const label = canShare ? SHARE : COPY;
  let copyTimer = 0;
  const copyButton = kit.button('copy', label, () => {
    void send().then((said) => {
      if (!said) return;
      say(copyButton, said);
      copyButton.classList.add('done');
      clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        say(copyButton, label);
        copyButton.classList.remove('done');
      }, 2600);
    });
  });
  copyButton.setAttribute('aria-live', 'polite');
  async function send(): Promise<string> {
    const url = linkEl.value;
    if (canShare) {
      try {
        await navigator.share({ title: 'Loạn Xạ Xí Ngầu', text: 'Vào đánh với mình nè!', url });
        return 'Đã gửi lời mời!';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return '';
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Plain http or a refused permission: the old way still works from a click.
      linkEl.focus();
      linkEl.select();
      if (!document.execCommand('copy')) return 'Bấm Ctrl+C để chép nhé';
      linkEl.blur();
    }
    return 'Đã chép, gửi bạn bè đi!';
  }

  // ---- seats: built once and updated in place, so nothing loses focus while people come and go
  interface Chair {
    el: HTMLElement; p: Pic; face: HTMLElement; name: HTMLElement; tags: HTMLElement;
    sit: HTMLButtonElement; kick: HTMLButtonElement; key: string;
  }
  const chairs: Chair[] = [0, 1, 2, 3].map((i) => {
    const p = kit.pic();
    const face = h('div', 'seat-face', [p.el]);
    const name = h('span', 'hname');
    const tags = h('div', 'tags');
    const sit = kit.button('sit', 'Ngồi đây', () => a.sit(i));
    const kick = h('button', 'kick', [icon(ICONS.cross)], { type: 'button', 'aria-label': 'Mời ra khỏi phòng', title: 'Mời ra khỏi phòng' });
    kick.addEventListener('click', () => {
      kick.blur();
      a.click();
      a.kick(i);
    });
    const el = h('div', 'seat', [face, h('div', 'seat-body', [name, tags, sit]), kick], { role: 'group' });
    return { el, p, face, name, tags, sit, kick, key: '' };
  });

  // Your own name is edited right in your seat. One field, which moves along with you.
  const rename = () => {
    const name = cleanName(nameInput.value);
    const mine = room?.seats.find((s) => s.you);
    if (!name || !mine) {
      if (mine) nameInput.value = mine.name;
      return;
    }
    nameInput.value = name;
    if (name === mine.name) return;
    pick.name = name;
    saveChoice(pick);
    a.setMe(name, pick.char, pick.hat);
  };
  const nameField = kit.field('my-name', 'Tên của bạn', () => nameInput.blur(), { maxlength: String(MAX_NAME), enterkeyhint: 'done' });
  const nameInput = nameField.input;
  nameField.el.classList.add('rename');
  nameField.el.append(icon(ICONS.pencil));
  nameField.el.querySelector('label')!.className = 'sr';
  nameInput.addEventListener('blur', () => { if (nameInput.isConnected && !moving) rename(); });

  const sides = [0, 1].map((k) => {
    const head = h('h2', 'team-name');
    say(head, TEAMS[k]!.name);
    return { head, el: h('div', `side side-${k}`) };
  });
  const versus = h('span', 'versus');
  say(versus, 'đấu với');
  const seatsEl = h('section', 'seats', [sides[0]!.el, versus, sides[1]!.el], { 'aria-label': 'Chỗ ngồi' });

  let shape: Mode | null = null;
  let moving = false;
  /** Moves nodes without dropping the keyboard focus that may be inside them. */
  const keepFocus = (change: () => void) => {
    const on = document.activeElement;
    const typed = on === nameInput ? [nameInput.selectionStart, nameInput.selectionEnd] as const : null;
    moving = true;
    change();
    moving = false;
    if (on instanceof HTMLElement && on !== document.activeElement && el.contains(on)) {
      on.focus({ preventScroll: true });
      if (typed) nameInput.setSelectionRange(...typed);
    }
  };
  const arrange = (mode: Mode) => {
    if (mode === shape) return;
    shape = mode;
    const half = mode === 'boss' ? 3 : SEATS[mode] / 2;
    seatsEl.className = `seats ${mode === '1v1' ? 'duel' : mode === '2v2' ? 'teams' : mode === 'boss' ? 'gang' : 'ffa'}`;
    versus.hidden = mode !== '1v1';
    keepFocus(() => sides.forEach((side, k) => {
      side.el.replaceChildren(...(mode === '2v2' ? [side.head] : []), ...chairs.slice(k * half, Math.min((k + 1) * half, SEATS[mode])).map((c) => c.el));
    }));
  };
  const seat = (c: Chair, s: Seat, host: boolean) => {
    if (s.you) nameField.fill(s.name);
    const key = `${s.human}|${s.name}|${s.char}|${s.you}|${s.host}|${s.online}|${s.hat}|${host}`;
    if (key === c.key) return;
    c.key = key;
    const name = s.name || (s.char ? CHARS[s.char].name : MYSTERY);
    const off = s.human && !s.online;
    c.el.className = `seat${s.human ? '' : ' free'}${s.you ? ' you' : ''}${off ? ' off' : ''}`;
    c.el.setAttribute('aria-label', name);
    c.face.style.setProperty('--tint', s.char ? TINT[s.char] : '');
    say(c.name, name);
    c.name.title = name;
    c.name.hidden = s.you;
    if (s.you && nameField.el.parentElement !== c.name.parentElement) keepFocus(() => c.name.after(nameField.el));
    const tag = (cls: string, text: string) => h('span', `tag ${cls}`, text);
    c.tags.replaceChildren(
      ...(s.you ? [tag('you', 'Bạn')] : []),
      ...(s.host ? [tag('host', 'Chủ phòng')] : []),
      ...(s.human ? [] : [tag('bot', 'Máy')]),
      ...(off ? [tag('gone', 'Mất kết nối')] : []),
    );
    c.sit.hidden = s.human;
    c.sit.setAttribute('aria-label', `Ngồi đây, thay ${name}`);
    c.kick.hidden = !host || !s.human || s.you;
    kit.show(c.p, s.char, off ? 'sad' : 'idle', s.hat);
  };

  // ---- your character, the host's settings
  const row = kit.chars('chars', 9, (id) => {
    pick.char = id;
    saveChoice(pick);
    a.setMe(room?.seats.find((s) => s.you)?.name ?? pick.name, id, pick.hat);
  });
  const set = () => {
    saveChoice(pick);
    a.setRoom(pick.mode, pick.level, pick.options);
  };
  const mode = kit.radios('room-mode', 'Kiểu đánh', GAMES.map((g) => g.name), (i) => {
    pick.mode = pick.kind = GAMES[i]!.kind;
    set();
  }, { dice: GAMES.map((g) => g.face) });
  const caption = h('p', 'caption', [h('b'), h('span')]);
  const level = kit.radios('room-level', 'Máy lấp chỗ trống', LEVELS, (i) => {
    pick.level = i as Level;
    set();
  }, { dots: true });
  const house = ruleControls(kit, 'room', () => pick.options, (o) => {
    pick.options = o;
    set();
  });
  const settings = h('div', 'room-rules', [h('div', '', [mode.el, caption]), h('div', 'choices', [level.el, ...house.els])]);
  const rules = h('p', 'rules');
  const guide = kit.guide(); // something to read while waiting for the host

  const startButton = kit.button('primary', 'Bắt đầu', () => a.startRoom());
  const wait = h('p', 'wait', [], { role: 'status' });
  const me = actor(kit);
  const plate = h('h2', 'plate');
  const el = h('main', 'panel lobby', [h('div', 'scene', [title, logo(), spot(), h('div', 'actors', [me.el]), plate]), h('div', 'cake', [h('div', 'scroll', [
    h('div', 'papers', [ // a column of its own on a phone on its side
      h('section', 'invite', [
        h('div', 'code-row', [codeEl, h('p', 'hint', 'Đọc mã này cho bạn bè, hoặc gửi link:')]),
        h('div', 'link-row', [linkEl, copyButton]),
      ]),
      settings, rules, guide,
      h('p', 'hint', 'Máy của mọi người nối thẳng với nhau, nên chỉ gửi link cho người bạn quen.'),
    ]),
    seatsEl,
    row.el,
    h('div', 'go', [kit.button('', 'Rời phòng', () => a.quit()), startButton, wait]),
  ])]), kit.soundButton('square')]);

  return {
    el,
    focus: () => { if (matchMedia('(pointer: fine)').matches) copyButton.focus({ preventScroll: true }); },
    update(next: RoomView, link: string) {
      if (next.code !== room?.code) {
        title.textContent = `Phòng ${next.code}`;
        codeEl.replaceChildren(...[...next.code].map((x) => h('span', '', x)));
      }
      room = next;
      if (linkEl.value !== link) linkEl.value = link;
      arrange(next.mode);
      next.seats.forEach((s, i) => { if (chairs[i]) seat(chairs[i], s, next.host); });

      row.set(pick.char);
      me.show(pick.char, pick.hat);
      say(plate, pick.char ? CHARS[pick.char].name : MYSTERY);
      const game = GAMES.find((g) => g.kind === next.mode)!;
      say(caption.children[0] as HTMLElement, game.name);
      caption.children[1]!.textContent = game.line;
      settings.hidden = !next.host;
      rules.hidden = guide.hidden = next.host;
      if (next.host) {
        pick.mode = next.mode;
        pick.level = next.level;
        pick.options = next.options;
        house.refresh();
        mode.set(GAMES.findIndex((g) => g.kind === next.mode));
        level.set(next.level);
        const people = next.seats.filter((s) => s.human).length;
        mode.allow((i) => SEATS[GAMES[i]!.kind] >= people, `Phòng đang có ${people} người, kiểu này không đủ chỗ`);
      } else {
        const bots = next.seats.some((s) => !s.human);
        rules.textContent = `Kiểu đánh: ${MODE_NAMES[next.mode]}.${bots ? ` Máy lấp chỗ trống, mức ${LEVELS[next.level]}.` : ''} Luật: ${rulesInWords(next.options).toLowerCase()}.`;
      }
      startButton.hidden = !next.host || next.playing;
      wait.hidden = !startButton.hidden;
      const text = next.playing ? 'Trận đang đánh, bạn vào ván sau nhé' : 'Chờ chủ phòng bắt đầu…';
      if (!wait.hidden && wait.textContent !== text) wait.textContent = text;
    },
    frame() {
      row.frame();
      if (still.matches) return;
      if (me.el.offsetParent) me.frame();
      const n = shape ? SEATS[shape] : 0;
      for (let i = 0; i < n; i++) kit.paint(chairs[i]!.p);
    },
  };
}
