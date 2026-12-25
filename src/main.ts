// Ties everything together: screens, keys, sound, and the match being played.

import { createAudio } from './audio.ts';
import type { Brain, Level } from './game/bot.ts';
import { CHAR_IDS } from './game/data.ts';
import { FIGHT, OVER, TICKET, type CharId, type Ev, type State } from './game/types.ts';
import { createInput } from './input.ts';
import { brainOf, DEFAULT_OPTIONS, lineup, placeOf, rulesOf, SEATS, type MatchSetup, type Mode, type Options } from './net/types.ts';
import { Online } from './online.ts';
import { LocalPlay, TICK, type Play } from './play.ts';
import { book, watch } from './progress.ts';
import { setCast } from './render/cast.ts';
import { drawPortrait } from './render/fighter.ts';
import { warmTitles } from './render/skill-fx.ts';
import { Recorder, Replay } from './replay.ts';
import { FLOORS, towerMatch, type Climb } from './tower.ts';
import { createTouch, goFullscreen, usingTouch } from './touch.ts';
import type { Choice } from './ui/choice.ts';
import { nameOf } from './ui/hud.ts';
import { createUi } from './ui/ui.ts';
import { adapt, animate, buildStage, cam, draw, inspect, resize, showMatch } from './view.ts';

type Screen = 'menu' | 'room' | 'match' | 'result';

const audio = createAudio();
let screen: Screen = 'menu';
let play: Play;
let climb: Climb | null = null; // on the way up the tower
let training = false;
let lastPick: Readonly<Choice>;
let film: { replay: Replay; real: Play } | null = null; // the last blow is being shown again
const recorder = new Recorder();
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
function localSetup(char: CharId | null, m: Mode, options: Options = DEFAULT_OPTIONS, hat = 0): MatchSetup {
  const others = shuffled(CHAR_IDS.filter((c) => c !== char));
  const slots = lineup(m, Array.from({ length: SEATS[m] }, (_, i) => (i === 0 && char ? char : others.pop()!)));
  return {
    slots,
    // Nameless computers go by whatever character they are at the moment.
    who: slots.map((_, i) => ({ name: '', human: i === 0 && !!char, you: i === 0 && !!char, hat: i === 0 ? hat : 0 })),
    me: char ? 0 : -1,
    seed: Math.floor(Math.random() * 2 ** 32),
    ...placeOf(options),
    rules: rulesOf(options),
  };
}

function run(p: Play, setup: MatchSetup): void {
  play = p;
  film = null;
  shownPhase = -1;
  recorder.clear();
  introduce(p.state, setup.who, setup.me);
  showMatch(p);
}

let known = ''; // the characters whose names are on show
/** Names over the heads. Masks and mirrors change who is who, so this can happen mid-match. */
function introduce(s: State, who: Play['who'], me: number): void {
  known = s.fighters.map((f) => f.char).join();
  warmTitles(s.fighters.map((f) => f.char));
  setCast(me, s.fighters.map((_, i) => nameOf(s, who, i)), s.fighters.map((f) => f.team), s.fighters.length > 2 || online.active, who.map((w) => w.hat));
}

/** Two computers fight behind the menus. */
function startDemo(): void {
  const setup = localSetup(null, '1v1');
  const p = new LocalPlay(setup, setup.slots.map(() => 1));
  // Nothing hides the jump to another arena behind the menus, so nobody gets a ticket there.
  p.after = (s) => { s.items = s.items.filter((it) => it.kind !== TICKET); };
  run(p, setup);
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
  ui.match(p.state, setup.who, setup.me, { online: online.active, training });
}

/** One floor of the tower. */
function startFloor(): void {
  const { setup, brains } = towerMatch(lastPick.char, lastPick.hat, climb!.floor);
  climb!.tries++;
  startMatch(new LocalPlay(setup, brains), setup);
  ui.toast(`Tầng ${climb!.floor} trên ${FLOORS.length}${FLOORS[climb!.floor - 1]!.boss ? ': trùm đang đợi' : ''}`);
}

/** A quiet place: no lives lost, the special moves always ready, and a dummy that obeys. */
function startTraining(pick: Readonly<Choice>): void {
  const setup = localSetup(pick.char, '1v1', { ...DEFAULT_OPTIONS, map: Math.max(0, pick.options.map) }, pick.hat);
  setup.rules = { lives: 3, crates: 0, events: false, endless: true };
  const p = new LocalPlay(setup, [0, -1]);
  p.after = (s) => {
    const f = s.fighters[0]!;
    f.energy = 100;
    f.skillCd = Math.min(f.skillCd, 40);
  };
  startMatch(p, setup);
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
  if (film) {
    play = film.real;
    film = null;
    showMatch(play);
  }
  const s = play.sure;
  const won = s.winner === s.fighters[play.me]!.team;
  const lives = play.state.rules.lives;
  const earned = book(s, play.me, { online: online.active, floor: climb && won ? climb.floor : 0, lives });
  screen = 'result';
  paused = false;
  input.active = false;
  ui.countdown('');
  ui.replay(false);
  ui.result(s, play.who, play.me, online.active ? { host: !!online.host } : null, climb && { ...climb, top: FLOORS.length }, earned);
  if (climb && won) {
    if (climb.floor < FLOORS.length) climb.floor++;
    else climb = { floor: 1, tries: 0 };
  }
  audio.music('menu');
}

/** Big words and the end of the match. Follows what is certain, so nothing is taken back. */
function followPhase(): void {
  const s = play.sure;
  if (play.me < 0) {
    if (s.phase === OVER && s.phaseT > 200) startDemo();
    return;
  }
  if (screen !== 'match' || film) return;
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
    if (s.phaseT > 78) {
      const replay = recorder.play(play.who, play.me);
      if (!replay) return showResult();
      film = { replay, real: play };
      ui.countdown('');
      ui.replay(true);
      showMatch(replay);
    }
  }
}

// ---------------------------------------------------------------- screens

function setPause(on: boolean): void {
  if (film) return showResult();
  if (screen !== 'match' || on === paused) return;
  paused = on;
  input.active = !on;
  ui.pause(on);
  if (!online.active) audio.pause(on);
}

const input = createInput((code) => {
  audio.unlock();
  if (screen !== 'match') return false;
  if (film) {
    showResult();
    return true;
  }
  const digit = /^Digit([1-6])$/.exec(code);
  if (digit) input.emote(Number(digit[1]));
  if (code === 'Escape' || code === 'KeyP') setPause(!paused);
  else return !!digit;
  return true;
});
addEventListener('pointerdown', () => { if (film && film.replay.state.tick > 0) showResult(); });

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
  start(pick) {
    void goFullscreen();
    online.leave();
    lastPick = { ...pick };
    training = pick.kind === 'train';
    climb = pick.kind === 'tower' ? { floor: 1, tries: 0 } : null;
    if (climb) return startFloor();
    if (training) return startTraining(pick);
    const setup = localSetup(pick.char, pick.mode, pick.options, pick.hat);
    startMatch(new LocalPlay(setup, setup.slots.map((s): Brain => brainOf(s, pick.level as Level))), setup);
  },
  climb: () => startFloor(),
  dummy(brain) {
    if (play instanceof LocalPlay) play.brains = [0, brain];
  },
  prop(what) {
    const s = play.state;
    const f = s.fighters[0]!;
    if (what === 'clean') for (const g of s.fighters) g.dmg = 0;
    else if (what === 'crate') s.crates.push({ id: s.nextId++, kind: 0, x: f.x + 90 * f.face, y: f.y - 420, vy: 0, on: -1, age: 0 });
    else s.items.push({ id: s.nextId++, kind: TICKET, x: f.x, y: f.y, vx: 0, vy: 0, on: f.on, age: 20 });
  },
  emote: (n) => input.emote(n),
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
  portrait: (c, char, mood, t, hat) => drawPortrait(c, char, mood, t, hat),
  click: () => audio.ui('click'),
  host(pick) {
    void goFullscreen();
    climb = null;
    training = false;
    void online.create(pick.name, pick.char, pick.hat, pick.mode, pick.level, pick.options);
  },
  join(code, pick) {
    void goFullscreen();
    climb = null;
    training = false;
    void online.join(code, pick.name, pick.char, pick.hat);
  },
  setMe: (name, char, hat) => online.setMe(name, char, hat),
  setRoom: (m, lv, options) => online.setRoom(m, lv, options),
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

  events.length = 0;
  // A room goes on behind the replay: others may still be playing their last moments.
  if (film) {
    if (online.active) film.real.frame(dt, () => 0, []);
    film.replay.frame(dt, input.read, events);
  } else play.frame(dt, input.read, events);
  const shown = film?.replay ?? play;
  const speed = shown instanceof LocalPlay || shown instanceof Replay ? shown.speed : 1;
  if (online.guest && screen !== 'match' && screen !== 'result') online.guest.watch();
  if (play.me >= 0) audio.events(events, shown.state);
  if (screen === 'match' && !film) {
    recorder.note(play.state, events);
    if (!training) watch(events, play.state, play.me);
  }
  if (shown.state.fighters.some((f, i) => f.char !== known.split(',')[i])) introduce(shown.state, play.who, play.me);
  clock += (Math.min(dt, 100) / 1000) * speed;
  const panel = screen === 'menu' || screen === 'room';
  const cover = panel && innerWidth > 900 ? Math.min(0.46, 580 / innerWidth) : 0;
  animate(events, (Math.min(dt, 100) / TICK) * speed, Math.min(dt, 100), cover, panel ? 0 : usingTouch() ? 0.06 : 0.15);
  followPhase();
  if (film?.replay.done) showResult();
  return dt;
}

/** Where style.css lets the panels take the full width. */
const covered = matchMedia('(max-width: 860px), (max-height: 520px) and (orientation: landscape)');

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = update(now);
  // On a phone the panels cover the whole fight: nothing to draw, and the battery is grateful.
  if (screen === 'match' || !covered.matches) {
    draw(clock);
    adapt(dt);
  }
  touch.show(screen === 'match' && !paused && !film);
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
requestAnimationFrame(frame);
requestAnimationFrame(() => setTimeout(() => void buildStage(() => screen !== 'match'))); // after the first picture of the menu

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
