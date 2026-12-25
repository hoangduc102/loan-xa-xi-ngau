// Everything that is DOM: the screens and which of them is showing.
//
// One visual rule runs through all of it: a choice you have not taken is still on the
// sticker sheet (dashed cut line), the one you took is cut out (ink outline, white border).
//
// menu.ts, friends.ts, lobby.ts, hud.ts, result.ts and trouble.ts are the screens, kit.ts the
// controls they share, dom.ts the lettering and icons.

import type { Level } from '../game/bot.ts';
import type { CharId, State } from '../game/types.ts';
import type { Mode, RoomTrouble, RoomView, Who } from '../net/types.ts';
import { C, type Mood } from '../render/contracts.ts';
import { loadChoice, saveChoice } from './choice.ts';
import { DIRS, h, lettering, say, still } from './dom.ts';
import { createFriends } from './friends.ts';
import { createHud } from './hud.ts';
import { createKit } from './kit.ts';
import { createLobby } from './lobby.ts';
import { createMenu } from './menu.ts';
import { createResult } from './result.ts';
import { createTrouble } from './trouble.ts';

export interface UiActions {
  start(char: CharId, level: Level, mode: Mode): void; // offline match against the computer, also a rematch
  resume(): void;
  quit(): void; // back to the menu; leaves the room when online
  toggleSound(): boolean; // returns true when sound is now on
  portrait(canvas: HTMLCanvasElement, char: CharId, mood: Mood, t: number): void; // fills the canvas
  click(): void; // UI sound
  host(name: string, char: CharId, level: Level, mode: Mode): void; // open a room
  join(code: string, name: string, char: CharId): void;
  setMe(name: string, char: CharId): void; // while in a room
  setRoom(mode: Mode, level: Level): void; // host only
  sit(seat: number): void; // move to a seat held by a computer
  kick(seat: number): void; // host only
  startRoom(): void; // host only: start, or rematch after a result
  backToRoom(): void; // from the online result screen to the lobby
}

export interface Ui {
  menu(): void; // show the start screen
  /** Hides the screens and builds the HUD for 2 to 4 fighters; `me` is the player's index. */
  match(s: State, who: readonly Who[], me: number, online: boolean): void;
  hud(s: State): void; // called every frame; touches the DOM only when a value changed
  ping(ms: number | null): void; // round trip time of an online match, null hides it
  countdown(text: string): void; // big word over the stage; '' hides it
  pause(on: boolean): void; // online the match goes on behind it
  result(s: State, who: readonly Who[], me: number, online: { host: boolean } | null): void;
  frame(t: number): void; // called every frame while a screen other than the match is visible
  invited(code: string): void; // opened through an invite link
  lobby(room: RoomView, link: string): void; // shows the lobby, or updates it in place
  /** Connection states. A new screen clears them, except that 'lost' stays over a result. */
  trouble(what: RoomTrouble | null): void;
  toast(text: string): void; // short message, on any screen
}

type Screen = 'menu' | 'friends' | 'invited' | 'lobby' | 'match' | 'pause' | 'result';

export function createUi(root: HTMLElement, a: UiActions, opts: { soundOn: boolean }): Ui {
  const pick = loadChoice();
  const kit = createKit(a, opts.soundOn);
  let screen: Screen = 'match';
  let online = false;
  let focusTimer = 0;
  let joining: string | null = null; // the room asked for last; null: a room of our own

  const drop = () => (document.activeElement as HTMLElement | null)?.blur();
  const start = () => {
    saveChoice(pick);
    drop();
    a.start(pick.char, pick.level, pick.mode);
  };
  const host = () => {
    joining = null;
    drop();
    a.host(pick.name, pick.char, pick.level, pick.mode);
  };
  const join = (code: string) => {
    joining = code;
    drop();
    a.join(code, pick.name, pick.char);
  };

  const menu = createMenu(kit, pick, start, () => {
    go('friends');
    friends.open();
  });
  const friends = createFriends(kit, pick, {
    host, join,
    back() {
      go('menu');
      menu.refresh();
    },
  });
  const lobby = createLobby(kit, a, pick);
  const hud = createHud(kit);
  const result = createResult(kit, a, pick, start);
  const trouble = createTrouble(kit, pick, (way) => {
    if (way === 'reload') return location.reload();
    setTrouble(null);
    if (way === 'home') a.quit();
    else if (way === 'own' || joining === null) host();
    else join(joining);
  });

  // ---- countdown

  const bigEl = h('div', 'big');
  const bigText = h('p', 'sr', '', { role: 'status' });
  let bigNow = '';
  const BIG: Record<string, string> = { 'Đánh!': C.pink, 'Hết trận!': C.sky };
  function countdown(text: string): void {
    if (text === bigNow) return;
    bigNow = text;
    bigText.textContent = text;
    bigEl.replaceChildren(...(text ? [lettering([{ text, fill: BIG[text] ?? C.mung }])] : []));
    bigEl.classList.toggle('shout', text === 'Đánh!');
  }

  // ---- pause

  const LEAVE = 'Rời phòng';
  let sure = false;
  const leave = kit.button('', LEAVE, () => {
    if (sure) return a.quit();
    sure = true;
    say(leave, 'Rời thật?');
    leave.classList.add('sure');
    leave.focus();
  });
  const unsure = () => {
    sure = false;
    say(leave, LEAVE);
    leave.classList.remove('sure');
  };
  const resume = kit.button('primary', 'Chơi tiếp', () => a.resume());
  const offlineOnly = [kit.button('', 'Đánh lại từ đầu', start), kit.button('', 'Về màn hình chính', () => a.quit())];
  const pauseButtons = [resume, ...offlineOnly, kit.soundButton(''), leave];
  const pauseName = h('h2', 'sr', '', { id: 'pause-title' });
  const pauseTitle = h('div', 'headline');
  const pauseEl = h('div', 'veil', [h('div', 'dialog', [
    pauseName, pauseTitle,
    h('div', 'stack', pauseButtons),
    kit.guide(true),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pause-title' })]);

  root.replaceChildren(menu.el, friends.el, friends.invited, lobby.el, hud.el, bigEl, bigText, pauseEl, result.el, trouble.veil, trouble.pingEl, trouble.notes);

  // ---- which screen

  const PANELS: readonly (readonly [Screen, HTMLElement])[] = [
    ['menu', menu.el], ['friends', friends.el], ['invited', friends.invited], ['lobby', lobby.el], ['result', result.el],
  ];
  function go(next: Screen): void {
    screen = next;
    for (const [name, el] of PANELS) el.hidden = name !== next;
    hud.el.hidden = next !== 'match' && next !== 'pause';
    pauseEl.hidden = next !== 'pause';
    root.classList.toggle('side', hud.el.hidden); // a panel covers the left part
    clearTimeout(focusTimer);
  }
  function setTrouble(what: RoomTrouble | null): void {
    if (what === trouble.what && what !== 'connecting') return;
    trouble.set(what, joining);
    for (const [, el] of PANELS) el.inert = trouble.stops;
    pauseEl.inert = trouble.stops;
  }
  // Wait a moment, so a key still held down from the fight does not press the button.
  const focusSoon = (el: HTMLElement | undefined, ms: number) => {
    focusTimer = window.setTimeout(() => { if (!trouble.stops) el?.focus({ preventScroll: true }); }, ms);
  };

  window.addEventListener('keydown', (e) => {
    if (screen === 'match' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) return e.preventDefault();
    if (e.defaultPrevented) return; // a choice group or a dialog took it
    const on = e.target instanceof HTMLElement ? e.target : document.body;
    const dir = DIRS[e.code];
    if (screen === 'menu') {
      if (dir) menu.move(dir[0], dir[1]);
      else if (e.code === 'Enter' && !on.classList.contains('btn')) {
        a.click();
        start();
      } else return;
      e.preventDefault();
    } else if (screen === 'friends') {
      if (e.code !== 'Escape') return;
      go('menu');
      menu.refresh();
    } else if (dir && (screen === 'pause' || screen === 'result')) {
      const list = screen === 'pause' ? pauseButtons.filter((b) => !b.hidden) : result.buttons();
      const i = list.indexOf(on as HTMLButtonElement);
      list[i < 0 ? 0 : (i + dir[0] + dir[1] + list.length) % list.length]!.focus();
      e.preventDefault();
    }
  });

  menu.refresh();
  go('match');
  hud.el.hidden = true;

  return {
    menu() {
      countdown('');
      setTrouble(null);
      trouble.ping(null);
      go('menu');
      menu.refresh();
    },

    match(st, who, me, net) {
      online = net;
      countdown('');
      setTrouble(null);
      if (!net) trouble.ping(null);
      go('match');
      drop();
      hud.match(st, who, me);
    },

    hud: hud.update,
    ping: trouble.ping,
    countdown,

    pause(on) {
      if (on === (screen === 'pause')) return;
      if (on) {
        const name = online ? 'Menu' : 'Tạm dừng';
        if (pauseName.textContent !== name) {
          pauseName.textContent = name;
          pauseTitle.replaceChildren(lettering([{ text: name, fill: C.mung }]));
        }
        for (const b of offlineOnly) b.hidden = online;
        leave.hidden = !online;
        pauseEl.classList.toggle('live', online);
        unsure();
      }
      go(on ? 'pause' : 'match');
      if (on) focusSoon(resume, 60);
      else drop();
    },

    result(st, who, me, net) {
      countdown('');
      trouble.ping(null);
      result.show(st, who, me, net);
      go('result');
      focusSoon(result.buttons()[0], 700);
    },

    invited(code) {
      countdown('');
      setTrouble(null);
      joining = code;
      go('invited');
      friends.invite(code);
    },

    lobby(room, link) {
      const fresh = screen !== 'lobby';
      if (fresh || trouble.what === 'connecting') setTrouble(null);
      lobby.update(room, link);
      if (!fresh) return;
      countdown('');
      trouble.ping(null);
      go('lobby');
      if (room.host) lobby.focus();
      else drop();
    },

    trouble: setTrouble,
    toast: trouble.toast,

    frame(t) {
      kit.now = t;
      if (trouble.stops) trouble.frame();
      if (screen === 'menu') menu.frame();
      else if (screen === 'friends' || screen === 'invited') friends.frame(screen);
      else if (screen === 'lobby') lobby.frame();
      else if (screen === 'result' && !still.matches) result.frame();
    },
  };
}
