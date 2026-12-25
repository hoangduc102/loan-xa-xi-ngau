// Ties everything together: screens, keys, sound, and the match being played.

import { createAudio } from './audio.ts';
import type { Level } from './game/bot.ts';
import { CHAR_IDS, CHARS } from './game/data.ts';
import { FIGHT, OVER, type CharId, type Ev } from './game/types.ts';
import { createInput } from './input.ts';
import { brainOf, DEFAULT_OPTIONS, lineup, mapOf, rulesOf, SEATS, type MatchSetup, type Mode, type Options } from './net/types.ts';
import { Online } from './online.ts';
import { LocalPlay, TICK, type Play } from './play.ts';
import { setCast } from './render/cast.ts';
import { drawPortrait } from './render/fighter.ts';
import { createTouch, goFullscreen, usingTouch } from './touch.ts';
import { createUi } from './ui/ui.ts';
import { adapt, animate, cam, draw, inspect, resize, showMatch, warmUp } from './view.ts';

type Screen = 'menu' | 'room' | 'match' | 'result';

const audio = createAudio();
let screen: Screen = 'menu';
let play: Play;
let mode: Mode = '1v1';
let level: Level = 1;
let paused = false; // the pause menu is open; only stops matches nobody else is in
let shownPhase = -1; // phase of the match the big words have caught up with
let clock = 0; // seconds of animation time
const events: Ev[] = [];

// ---------------------------------------------------------------- matches

const shuffled = <T>(list: readonly T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/** A match against the computer; without `char` everybody is a computer. */
function localSetup(char: CharId | null, m: Mode, options: Options = DEFAULT_OPTIONS): MatchSetup {
  const others = shuffled(CHAR_IDS.filter((c) => c !== char));
  const slots = lineup(m, Array.from({ length: SEATS[m] }, (_, i) => (i === 0 && char ? char : others.pop()!)));
  return {
    slots,
    // Nameless computers go by whatever character they are at the moment.
    who: slots.map((_, i) => ({ name: '', human: i === 0 && !!char, you: i === 0 && !!char, hat: 0 })),
    me: char ? 0 : -1,
    seed: Math.floor(Math.random() * 2 ** 32),
    map: mapOf(options),
    rules: rulesOf(options),
  };
}

function run(p: Play, setup: MatchSetup): void {
  play = p;
  shownPhase = -1;
  setCast(setup.me, setup.who.map((w, i) => w.name || CHARS[setup.slots[i]!.char].name), setup.slots.map((s) => s.team), setup.slots.length > 2 || online.active, setup.who.map((w) => w.hat));
  showMatch(p);
}

/** Two computers fight behind the menus. */
function startDemo(): void {
  const setup = localSetup(null, '1v1');
  run(new LocalPlay(setup, setup.slots.map(() => 1)), setup);
}

function startMatch(p: Play, setup: MatchSetup): void {
  audio.unlock();
  audio.pause(false);
  audio.ui('start');
  audio.music('fight');
  run(p, setup);
  screen = 'match';
  paused = false;
  input.active = true;
  ui.trouble(null);
  ui.match(p.state, setup.who, setup.me, online.active);
}

/** Back to one of the panels with the demo fight beside it. */
function leaveMatch(to: 'menu' | 'room'): void {
  screen = to;
  paused = false;
  input.active = false;
  startDemo();
  ui.ping(null);
  audio.pause(false);
  audio.music('menu');
}

function showResult(): void {
  screen = 'result';
  paused = false;
  input.active = false;
  ui.countdown('');
  ui.result(play.sure, play.who, play.me, online.active ? { host: !!online.host } : null);
  audio.music('menu');
}

/** Big words and the end of the match. Follows what is certain, so nothing is taken back. */
function followPhase(): void {
  const s = play.sure;
  if (play.me < 0) {
    if (s.phase === OVER && s.phaseT > 200) startDemo();
    return;
  }
  if (screen !== 'match') return;
  if (s.phase !== shownPhase) {
    // Whoever comes back into a running match does not need the opening words.
    if (s.phase === FIGHT) ui.countdown(s.phaseT < 45 ? 'Đánh!' : '');
    else ui.countdown(s.phase === OVER ? 'Hết trận!' : 'Sẵn sàng…');
    if (s.phase === OVER && play instanceof LocalPlay) play.speed = 0.3;
    shownPhase = s.phase;
  }
  if (s.phase === FIGHT && s.phaseT >= 45 && s.phaseT < 60) ui.countdown('');
  if (s.phase === OVER) {
    if (play instanceof LocalPlay) play.speed = Math.min(1, play.speed + 0.012);
    if (s.phaseT > 95) showResult();
  }
}

// ---------------------------------------------------------------- screens

function setPause(on: boolean): void {
  if (screen !== 'match' || on === paused) return;
  paused = on;
  input.active = !on;
  ui.pause(on);
  if (!online.active) audio.pause(on);
}

const input = createInput((code) => {
  audio.unlock();
  if ((code !== 'Escape' && code !== 'KeyP') || screen !== 'match') return false;
  setPause(!paused);
  return true;
});

const touch = createTouch(input, () => setPause(true));

const online = new Online({
  lobby(view, link) {
    // While a match or its result is on screen the lobby only matters later, unless the host
    // has already gone back while our last moments of the match were still on their way.
    if (screen === 'match') {
      if (online.guest && !view.playing && play.sure.phase === OVER) showResult();
      return;
    }
    if (screen === 'result') return;
    if (screen !== 'room') leaveMatch('room');
    ui.lobby(view, link);
  },
  start: startMatch,
  trouble(what) {
    const final = what !== null && what !== 'connecting' && what !== 'lost';
    if (final && (screen === 'match' || screen === 'result')) leaveMatch('room');
    else if (what === 'connecting') screen = 'room';
    ui.trouble(what);
  },
  toast: (text) => ui.toast(text),
  beat() {
    // Drawing has stopped (hidden tab, covered window): the others still need the match to run.
    const now = performance.now();
    if (now - last > 40) update(now);
  },
});

const ui = createUi(document.querySelector<HTMLElement>('#ui')!, {
  start(char, lv, m) {
    void goFullscreen();
    online.leave();
    level = lv;
    mode = m;
    const setup = localSetup(char, mode);
    startMatch(new LocalPlay(setup, setup.slots.map((s) => brainOf(s, level))), setup);
  },
  resume: () => setPause(false),
  quit() {
    online.leave();
    leaveMatch('menu');
    ui.trouble(null);
    ui.menu();
  },
  toggleSound() {
    audio.unlock();
    return audio.toggle();
  },
  portrait: (c, char, mood, t) => drawPortrait(c, char, mood, t),
  click: () => audio.ui('click'),
  host(name, char, lv, m) {
    void goFullscreen();
    void online.create(name, char, 0, m, lv, DEFAULT_OPTIONS);
  },
  join(code, name, char) {
    void goFullscreen();
    void online.join(code, name, char, 0);
  },
  setMe: (name, char) => online.setMe(name, char, 0),
  setRoom: (m, lv) => online.setRoom(m, lv, DEFAULT_OPTIONS),
  sit: (seat) => online.sit(seat),
  kick: (seat) => online.kick(seat),
  startRoom: () => online.startMatch(),
  backToRoom() {
    leaveMatch('room');
    online.backToRoom();
  },
}, { soundOn: audio.on });

// ---------------------------------------------------------------- main loop

let last = 0;

/** Moves the match on to `now`. In a room this also runs while nothing is being drawn. */
function update(now: number): number {
  const dt = Math.max(0, Math.min(online.active ? 500 : 100, last ? now - last : TICK));
  last = now;
  if (paused && !online.active) return dt;

  const speed = play instanceof LocalPlay ? play.speed : 1;
  events.length = 0;
  play.frame(dt, input.read, events);
  if (online.guest && screen !== 'match' && screen !== 'result') online.guest.watch();
  if (play.me >= 0) audio.events(events, play.state);
  clock += (Math.min(dt, 100) / 1000) * speed;
  const panel = screen === 'menu' || screen === 'room';
  const cover = panel && innerWidth > 900 ? Math.min(0.46, 580 / innerWidth) : 0;
  animate(events, (Math.min(dt, 100) / TICK) * speed, Math.min(dt, 100), cover, panel ? 0 : usingTouch() ? 0.06 : 0.15);
  followPhase();
  return dt;
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = update(now);
  draw(clock);
  adapt(dt);
  touch.show(screen === 'match' && !paused);
  if (screen === 'match') {
    touch.update(play.state, play.me);
    ui.hud(play.state);
    audio.follow(play.state);
    if (online.guest) ui.ping(online.guest.ping);
  } else ui.frame(now / 1000);
}

addEventListener('resize', resize);
// A touch only counts as permission to make sound once the finger lifts.
for (const type of ['pointerdown', 'pointerup', 'touchend']) addEventListener(type, () => audio.unlock());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !online.active) setPause(true);
  if (!paused || online.active) audio.pause(document.hidden);
  if (!online.active) last = 0;
});

resize();
leaveMatch('menu');
warmUp();
requestAnimationFrame(frame);

const back = online.returning();
const invited = Online.invited();
if (back) void online.join(back.code, back.name, back.char, back.hat ?? 0);
else if (invited) ui.invited(invited);
else ui.menu();

if (import.meta.env.DEV) {
  /** Runs n ticks at once, for checking the game from the console. */
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) {
      const ev: Ev[] = [];
      play.frame(TICK, input.read, ev);
      animate(ev, 1, TICK, 0, 0.15);
      followPhase();
    }
  };
  Object.assign(window, { game: { get state() { return play.state; }, get play() { return play; }, cam, draw, step: advance, online, inspect } });
}
