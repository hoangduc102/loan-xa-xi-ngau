// Everything that is DOM: the screens and which of them is showing.
//
// The look: a bakery that smiles. The table is a pink cake with coconut cream running over its
// edge, characters lie on biscuits marked with a cherry, the kinds of match are rice cakes with
// sesame seeds in the order of a xí ngầu, headlines are icing, and buttons are sweets with a face.
//
// menu.ts, rules.ts, closet.ts, friends.ts, lobby.ts, hud.ts, training.ts, emotes.ts, result.ts
// and trouble.ts are the screens, kit.ts the controls they share, dom.ts signs, dice and icons.

import type { Brain, Level } from '../game/bot.ts';
import type { Bench } from '../bench.ts';
import type { Advice } from '../coach.ts';
import type { Dare } from '../daily.ts';
import { YARD } from '../game/maps.ts';
import type { CharId, State } from '../game/types.ts';
import { pack, type Yard } from '../game/yard.ts';
import type { Chosen, Mode, Options, RoomTrouble, RoomView, Who } from '../net/types.ts';
import { mercy, played, winsInARow, type Quest } from '../progress.ts';
import type { Mood } from '../render/contracts.ts';
import { canFill, shouldExplain, toggleFull } from '../fullscreen.ts';
import { usingTouch } from '../touch.ts';
import { keep } from '../yards.ts';
import { isMode, loadChoice, saveChoice, type Choice } from './choice.ts';
import { createCloset } from './closet.ts';
import { createCoach } from './coach.ts';
import { createDaily, type DayResult } from './daily.ts';
import { DIRS, h, say as say2, sign, still } from './dom.ts';
import { createEmotes } from './emotes.ts';
import { createFriends } from './friends.ts';
import { createFullHelp } from './full.ts';
import { createHud } from './hud.ts';
import { createKit } from './kit.ts';
import { createLobby } from './lobby.ts';
import { createMenu } from './menu.ts';
import { createResult, type Tower } from './result.ts';
import { createRules } from './rules.ts';
import { createTraining, type Prop } from './training.ts';
import { createTrouble } from './trouble.ts';
import { createWorkshop } from './workshop.ts';
import { createGift, createYards } from './yards.ts';

export interface UiActions {
  build(y: Yard | null, id: number | null): void; // open the workshop: an arena from the shed, or an empty lot
  test(y: Yard, pick: Readonly<Choice>): void; // a quick match on what is being built
  leaveBench(): void;
  start(pick: Readonly<Choice>): void; // offline: a match, the tower from the bottom, or training; also a rematch
  daily(hat: number): void; // the match of the day, which costs one of the three throws
  climb(): void; // next floor of the tower, or the same one again
  dummy(brain: Brain): void; // training: what the other one does
  prop(what: Prop): void; // training: a crate, another arena, no damage
  emote(n: number): void; // 1 to 6
  skipCoach(): void; // enough of the lessons
  resume(): void;
  quit(): void; // back to the menu; leaves the room when online
  toggleSound(): boolean; // returns true when sound is now on
  portrait(canvas: HTMLCanvasElement, char: CharId, mood: Mood, t: number, hat?: number): void; // fills the canvas
  click(): void; // UI sound
  /** Where the character of a screen stands on the page, and between which edges the arena is free to see. */
  feet(at: { x: number; y: number; width: number; free: readonly [number, number] }): void;
  host(pick: Readonly<Choice>): void; // open a room
  join(code: string, pick: Readonly<Choice>): void;
  setMe(name: string, char: Chosen, hat: number): void; // while in a room
  setRoom(mode: Mode, level: Level, options: Options): void; // host only
  sit(seat: number): void; // move to a seat held by a computer
  kick(seat: number): void; // host only
  startRoom(): void; // host only: start, or rematch after a result
  backToRoom(): void; // from the online result screen to the lobby
}

export interface Ui {
  /** The workshop. `id`: the arena's place in the shed, null for a new one. */
  bench(b: Bench, id: number | null): void;
  /** The page was opened with somebody's arena in its link. */
  gift(y: Yard): void;
  /** The page was opened with somebody's score of the day in its link. */
  dared(d: Dare): void;
  menu(): void; // show the start screen
  /** Hides the screens and builds the HUD for 2 to 4 fighters; `me` is the player's index. */
  match(s: State, who: readonly Who[], me: number, how: { online: boolean; training: boolean; pal: number; trial: Yard | null; daily: boolean }): void;
  cover(): number; // share of the width, from the left, that a sheet hides during a match
  hud(s: State): void; // called every frame; touches the DOM only when a value changed
  /** The lesson of the first match, null for none; called every frame. */
  coach(a: Advice | null): void;
  ping(ms: number | null): void; // round trip time of an online match, null hides it
  countdown(text: string): void; // big word over the stage; '' hides it
  pause(on: boolean): void; // online the match goes on behind it
  /** Black bars and a way to skip while the last blow is shown again. */
  replay(on: boolean): void;
  result(s: State, who: readonly Who[], me: number, online: { host: boolean } | null, tower: Tower | null, earned: readonly Quest[], pal: number, day: DayResult | null): void;
  frame(t: number): void; // called every frame while a screen other than the match is visible
  invited(code: string): void; // opened through an invite link
  lobby(room: RoomView, link: string): void; // shows the lobby, or updates it in place
  /** Connection states. A new screen clears them, except that 'lost' stays over a result. */
  trouble(what: RoomTrouble | null): void;
  toast(text: string): void; // short message, on any screen
}

type Screen = 'bench' | 'menu' | 'friends' | 'invited' | 'lobby' | 'match' | 'pause' | 'result';

export function createUi(root: HTMLElement, a: UiActions, opts: { soundOn: boolean }): Ui {
  const pick = loadChoice();
  const kit = createKit(a, opts.soundOn, () => {
    if (canFill()) void toggleFull(usingTouch());
    else help.open();
  });
  const help = createFullHelp(kit);
  let screen: Screen = 'match';
  let online = false;
  let focusTimer = 0;
  let joining: string | null = null; // the room asked for last; null: a room of our own

  const drop = () => (document.activeElement as HTMLElement | null)?.blur();
  const start = () => {
    saveChoice(pick);
    drop();
    // Phones that cannot do it by themselves: say once how the bars go away, but not to somebody
    // who has not even seen the game yet.
    if (usingTouch() && played() > 0 && shouldExplain()) help.open(() => a.start(pick));
    else a.start(pick);
  };
  const host = () => {
    joining = null;
    drop();
    a.host(pick);
  };
  const join = (code: string) => {
    joining = code;
    drop();
    a.join(code, pick);
  };

  /** Fights in an arena of our own, in whatever kind of match was last chosen. */
  const playYard = (code: string) => {
    pick.options = { ...pick.options, map: YARD, yard: code };
    if (!isMode(pick.kind)) pick.kind = pick.mode;
    over();
    start();
  };
  let trial: Yard | null = null; // the match on screen tries out what is on the workbench
  let daily = false; // it is the match of the day
  const again = () => {
    drop();
    if (daily) a.daily(pick.hat);
    else if (trial) a.test(trial, pick);
    else start();
  };

  const menu = createMenu(kit, pick, {
    start,
    yards: () => dialog(yards),
    daily: () => dialog(day),
    moved: () => stance(),
    friends() {
      go('friends');
      friends.open();
    },
    rules: () => dialog(rules),
    closet() {
      menu.news(false);
      dialog(closet);
    },
  });
  /** Things opened on top of the menu. */
  const over = (): void => {
    for (const d of [rules, closet, yards, day]) d.el.hidden = true;
    menu.el.inert = false;
    menu.refresh();
  };
  const dialog = (d: { el: HTMLElement; refresh(): void }) => {
    d.refresh();
    d.el.hidden = false;
    menu.el.inert = true;
    d.el.querySelector<HTMLElement>('[aria-checked=true], .btn.primary')?.focus({ preventScroll: true });
  };
  const rules = createRules(kit, () => pick.options, (o) => {
    pick.options = o;
    saveChoice(pick);
  }, over);
  const closet = createCloset(kit, pick, over);
  const say = (text: string) => trouble.toast(text);
  const yards = createYards(kit, {
    play: playYard,
    edit(y, id) {
      over();
      a.build(y, id);
    },
    toast: say,
  }, over);
  const day = createDaily(kit, pick, {
    play() {
      over();
      drop();
      a.daily(pick.hat);
    },
    toast: say,
  }, over);
  const workshop = createWorkshop(kit, {
    test(y) {
      drop();
      a.test(y, pick);
    },
    back() {
      workshop.close();
      a.leaveBench();
    },
    toast: say,
  });
  const gift = createGift(kit, {
    play(y) {
      keep(pack(y));
      playYard(pack(y));
    },
    keep(y) {
      say(keep(pack(y)) ? `Đã cất "${y.name}" vào kho` : 'Kho đầy rồi, xóa bớt sân cũ đã');
      menu.refresh();
    },
  });
  addEventListener('resize', () => { if (screen === 'bench') requestAnimationFrame(workshop.measure); });
  for (const d of [rules, closet, yards, day]) {
    d.el.hidden = true;
    d.el.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') over();
      e.stopPropagation();
    });
    d.el.addEventListener('pointerdown', (e) => { if (e.target === d.el) over(); });
  }
  const training = createTraining(kit, a);
  const emotes = createEmotes(a);
  const coach = createCoach(a.skipCoach);
  const friends = createFriends(kit, pick, {
    host, join,
    back() {
      go('menu');
      menu.refresh();
    },
  });
  const lobby = createLobby(kit, a, pick);
  const hud = createHud(kit);
  const result = createResult(kit, a, pick, again, () => {
    pick.level = Math.min(2, pick.level + 1) as Level;
    saveChoice(pick);
    again();
  }, say);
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
  function countdown(text: string): void {
    if (text === bigNow) return;
    bigNow = text;
    bigText.textContent = text;
    bigEl.replaceChildren(...(text ? [sign([text])] : []));
    bigEl.classList.toggle('shout', text === 'Đánh!');
  }

  // ---- pause

  const LEAVE = 'Rời phòng';
  let sure = false;
  const leave = kit.button('', LEAVE, () => {
    if (sure) return a.quit();
    sure = true;
    say2(leave, 'Rời thật?');
    leave.classList.add('sure');
    leave.focus();
  });
  const unsure = () => {
    sure = false;
    say2(leave, LEAVE);
    leave.classList.remove('sure');
  };
  const resume = kit.button('primary', 'Chơi tiếp', () => a.resume());
  const offlineOnly = [kit.button('', 'Đánh lại từ đầu', again), kit.button('', 'Về màn hình chính', () => a.quit())];
  const pauseButtons = [resume, ...offlineOnly, kit.soundButton(''), kit.fullButton(''), leave];
  const pauseName = h('h2', 'sr', '', { id: 'pause-title' });
  const pauseTitle = h('div', 'headline');
  const film = h('div', 'film', [h('b', '', 'Chiếu lại'), h('span', '', 'bấm nút nào cũng bỏ qua được')]);
  film.hidden = true;
  const pauseEl = h('div', 'veil', [h('div', 'dialog', [
    pauseName, pauseTitle,
    h('div', 'stack', pauseButtons),
    kit.guide(true),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pause-title' })]);

  root.replaceChildren(menu.el, friends.el, friends.invited, lobby.el, hud.el, training.el, emotes.el, coach.el, bigEl, bigText, film, pauseEl, result.el, rules.el, closet.el, yards.el, day.el, workshop.el, gift.el, help.el, trouble.veil, trouble.pingEl, trouble.notes);

  // ---- which screen

  const PANELS: readonly (readonly [Screen, HTMLElement])[] = [
    ['menu', menu.el], ['friends', friends.el], ['invited', friends.invited], ['lobby', lobby.el], ['result', result.el], ['bench', workshop.el],
  ];
  function go(next: Screen): void {
    screen = next;
    for (const [name, el] of PANELS) el.hidden = name !== next;
    hud.el.hidden = next !== 'match' && next !== 'pause';
    emotes.el.hidden = next !== 'match';
    if (next !== 'match') coach.show(null, false);
    film.hidden = true;
    if (hud.el.hidden) training.close();
    pauseEl.hidden = next !== 'pause';
    root.classList.toggle('side', hud.el.hidden && next !== 'bench'); // a table on the right
    clearTimeout(focusTimer);
    stance();
  }
  /** Tells the arena where on the page somebody is standing in it. */
  function stance(): void {
    const panel = PANELS.find(([name]) => name === screen)?.[1];
    const s = panel?.querySelector<HTMLElement>('.spot');
    if (!panel || !s?.offsetParent) return;
    const r = s.getBoundingClientRect();
    const [scene, who] = ['.scene', '.actor'].map((q) => panel.querySelector(q)!.getBoundingClientRect());
    const beside = who!.left + who!.width * 0.86;
    a.feet({
      x: r.left + r.width / 2, y: r.bottom, width: Number(getComputedStyle(s).getPropertyValue('--ground')) * innerWidth,
      free: [panel.classList.contains('two') ? scene!.left : beside, scene!.right],
    });
  }
  addEventListener('resize', () => requestAnimationFrame(stance));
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
    if (screen === 'bench') {
      if (workshop.key(e)) e.preventDefault();
      return;
    }
    if (screen === 'match' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) return e.preventDefault();
    if (e.defaultPrevented) return; // a choice group or a dialog took it
    const on = e.target instanceof HTMLElement ? e.target : document.body;
    const dir = DIRS[e.code];
    if (screen === 'menu') {
      if (!rules.el.hidden || !closet.el.hidden || !yards.el.hidden || !day.el.hidden || !gift.el.hidden || !help.el.hidden) return;
      if (dir) menu.move(dir[0], dir[1], pick.players === 2 && e.code.startsWith('Arrow') ? 1 : 0);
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

    match(st, who, me, how) {
      const net = how.online;
      online = net;
      countdown('');
      setTrouble(null);
      if (!net) trouble.ping(null);
      go('match');
      drop();
      trial = how.trial;
      daily = how.daily;
      say2(offlineOnly[1]!, trial ? 'Về xưởng' : 'Về màn hình chính');
      hud.match(st, who, me, how.pal);
      root.classList.toggle('two', how.pal >= 0);
      root.classList.toggle('odd-day', daily);
      if (how.training) training.open(how.pal >= 0);
      else training.close();
    },

    cover: () => training.cover,
    hud(st) {
      hud.update(st);
      if (!training.el.hidden) training.update(st, 0);
    },
    replay(on) {
      film.hidden = !on;
      hud.el.hidden = emotes.el.hidden = on;
    },
    coach: (a) => coach.show(a, usingTouch()),
    ping: trouble.ping,
    countdown,

    pause(on) {
      if (on === (screen === 'pause')) return;
      if (on) {
        const name = online ? 'Menu' : 'Tạm dừng';
        if (pauseName.textContent !== name) {
          pauseName.textContent = name;
          pauseTitle.replaceChildren(sign([name]));
        }
        for (const b of offlineOnly) b.hidden = online;
        if (daily) offlineOnly[0]!.hidden = true; // every start costs a throw
        leave.hidden = !online;
        pauseEl.classList.toggle('live', online);
        unsure();
      }
      go(on ? 'pause' : 'match');
      if (on) focusSoon(resume, 60);
      else drop();
    },

    result(st, who, me, net, tower, earned, pal, thrown) {
      countdown('');
      trouble.ping(null);
      if (earned.length) menu.news(true);
      if (thrown) thrown.rival = day.rival;
      const won = st.winner === st.fighters[me]!.team;
      const plain = !net && !tower && !thrown && !trial && pal < 0 && isMode(pick.kind);
      const ready = plain && won && pick.level < 2 && winsInARow() > 1 && mercy() === 0;
      result.show(st, who, me, net, tower, earned, pal, trial !== null, thrown, ready ? winsInARow() : 0);
      go('result');
      focusSoon(result.buttons()[0], 700);
    },

    bench(b, id) {
      countdown('');
      setTrouble(null);
      trial = null;
      go('bench');
      workshop.open(b, id ?? workshop.id);
    },
    gift: (y) => gift.open(y),
    dared(d) {
      day.rival = d;
      dialog(day);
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
      if (screen === 'bench') workshop.frame(t);
      if (screen === 'menu') {
        if (!closet.el.hidden) closet.frame();
        else if (!day.el.hidden) day.frame();
        else if (rules.el.hidden && yards.el.hidden) menu.frame();
      }
      else if (screen === 'friends' || screen === 'invited') friends.frame(screen);
      else if (screen === 'lobby') lobby.frame();
      else if (screen === 'result' && !still.matches) result.frame();
    },
  };
}
