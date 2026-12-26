// Ties everything together: screens, keys, sound, and the match being played.

import { createAudio } from './audio.ts';
import { Bench } from './bench.ts';
import { Coach, learned, PARTNERS, setLearned } from './coach.ts';
import { left, matchOf, puzzleOf, readDare, Referee, score, spend, today, TRIES, type Puzzle } from './daily.ts';
import type { Brain } from './game/bot.ts';
import { CHAR_IDS, CHARS } from './game/data.ts';
import { YARD } from './game/maps.ts';
import { pack, type Yard } from './game/yard.ts';
import { FIGHT, OVER, READY, TICKET, type CharId, type Ev, type State } from './game/types.ts';
import { fill, fillByItself } from './fullscreen.ts';
import { createInput } from './input.ts';
import { brainOf, DEFAULT_OPTIONS, lineup, placeOf, rulesOf, SEATS, type MatchSetup, type Mode, type Options } from './net/types.ts';
import { Online } from './online.ts';
import { LocalPlay, TICK, type Play } from './play.ts';
import { book, mercy, played, watch } from './progress.ts';
import { setCast } from './render/cast.ts';
import { drawPortrait } from './render/fighter.ts';
import { warmTitles } from './render/skill-fx.ts';
import { Recorder, Replay } from './replay.ts';
import { arena } from './game/sim.ts';
import { LIFT } from './render/mystery.ts';
import { Stand } from './stand.ts';
import { count, startCounting } from './stats.ts';
import { FLOORS, towerMatch, type Climb } from './tower.ts';
import { createTouch, usingTouch } from './touch.ts';
import { settle, type Settled } from './ui/choice.ts';
import type { DayResult } from './ui/daily.ts';
import { nameOf } from './ui/hud.ts';
import { createUi } from './ui/ui.ts';
import { blank, sharedYard } from './yards.ts';
import { adapt, animate, build, buildStage, cam, direct, draw, inspect, resize, showMatch, stale } from './view.ts';

type Screen = 'menu' | 'room' | 'match' | 'result' | 'bench';

const audio = createAudio();
let screen: Screen = 'menu';
let play: Play;
let climb: Climb | null = null; // on the way up the tower
let training = false;
let bench: Bench | null = null; // the arena being built; stays while it is tried out
let trial: Yard | null = null; // the match on screen is such a try
let lastPick: Readonly<Settled>;
let masks: readonly boolean[] = []; // player one and two left the choice to chance
let coach: Coach | null = null; // the first match, with lessons
let daily: { puzzle: Puzzle; referee: Referee } | null = null; // the match of the day
let film: { replay: Replay; real: Play } | null = null; // the last blow is being shown again
const recorder = new Recorder();
let paused = false; // the pause menu is open; only stops matches nobody else is in
let uncovered = true; // the player's own surprise is out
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

/** Somebody next to the player at the same keyboard, and the seat they take. */
interface Pal { char: CharId; seat: number }

/** A match against the computer; without `char` everybody is a computer. */
function localSetup(char: CharId | null, m: Mode, options: Options = DEFAULT_OPTIONS, hat = 0, pal: Pal | null = null): MatchSetup {
  const others = shuffled(CHAR_IDS.filter((c) => c !== char && c !== pal?.char));
  const slots = lineup(m, Array.from({ length: SEATS[m] }, (_, i) => (i === 0 && char ? char : i === pal?.seat ? pal.char : others.pop()!)));
  const human = (i: number) => !!char && (i === 0 || i === pal?.seat);
  return {
    slots,
    // Nameless computers go by whatever character they are at the moment.
    who: slots.map((_, i) => ({ name: pal && human(i) ? (i ? 'Người 2' : 'Người 1') : '', human: human(i), you: i === 0 && !!char, hat: i === 0 ? hat : 0 })),
    me: char ? 0 : -1,
    pal: pal?.seat ?? -1,
    seed: Math.floor(Math.random() * 2 ** 32),
    ...placeOf(options),
    rules: rulesOf(options),
  };
}

/** Two at one keyboard, and who the second one plays; null for a player alone, and on phones. */
const palOf = (pick: Readonly<Settled>): Pal | null =>
  pick.players === 2 && !usingTouch() ? { char: pick.char2, seat: pick.kind === '2v2' && pick.apart ? 2 : 1 } : null;

function run(p: Play, setup: MatchSetup): void {
  direct(null);
  play = p;
  film = behind = null;
  shownPhase = -1;
  recorder.clear();
  uncovered = !setup.who[p.me]?.masked;
  introduce(p.state, setup.who, setup.me, p.pal);
  showMatch(p);
}

let known = ''; // the characters whose names are on show
/** Names over the heads. Masks and mirrors change who is who, so this can happen mid-match. */
function introduce(s: State, who: Play['who'], me: number, pal: number): void {
  known = s.fighters.map((f) => f.char).join();
  warmTitles(s.fighters.map((f) => f.char));
  setCast(me, s.fighters.map((_, i) => nameOf(s, who, i)), s.fighters.map((f) => f.team), s.fighters.length > 2 || online.active || pal >= 0, who.map((w) => w.hat), pal, who.map((w) => !!w.masked));
}

let stand: Stand; // the quiet arena behind the menus
let behind: Play | null = null; // the match that has just ended, which a room still needs for a moment
/** Two computers in the background of the start screen. */
function sparring(map: number, yard: Yard | null): LocalPlay {
  const setup = { ...localSetup(null, '1v1', { ...DEFAULT_OPTIONS, events: false, crates: 0 }), map, yard };
  return new LocalPlay(setup, setup.slots.map(() => 1));
}

/** The arena for the chosen character to stand in, with or without a fight going on behind. */
function showStand(map: number, yard: Yard | null, fight: boolean): void {
  const feet = stand?.feet;
  stand = new Stand(map, yard, fight ? () => sparring(map, yard) : null);
  if (feet) stand.feet = feet;
  play = stand;
  film = null;
  shownPhase = -1;
  known = '';
  setCast(-1, [], [], false);
  showMatch(stand);
  direct(stand);
}

function startMatch(p: Play, setup: MatchSetup): void {
  // A surprise is one only once: further up the tower everybody knows. Rooms have their own.
  if (!online.active && !daily && (!climb || climb.floor * climb.tries === 1)) {
    [p.me, p.pal].forEach((seat, k) => { if (setup.who[seat] && masks[k]) setup.who[seat].masked = true; });
  }
  audio.unlock();
  audio.pause(false);
  audio.ui('start');
  audio.music('fight');
  run(p, setup);
  screen = 'match';
  paused = false;
  input.players = p.pal >= 0 ? 2 : 1;
  input.active = true;
  ui.trouble(null);
  ui.match(p.state, setup.who, setup.me, { online: online.active, training, pal: p.pal, trial, daily: daily !== null });
}

/** What kind of match this is, for the counter. */
const LEVEL_WORDS = ['de', 'vua', 'kho'] as const;

/** An ordinary match against the computer, which holds back after a few losses in a row. */
function startPlain(pick: Readonly<Settled>): void {
  const pal = palOf(pick);
  if (!learned() && !played() && !pal) return startFirst(pick);
  const setup = localSetup(pick.char, pick.mode, pick.options, pick.hat, pal);
  const p = new LocalPlay(setup, setup.slots.map((s): Brain => brainOf(s, pick.level)));
  p.ease = pick.level < 2 ? mercy() : 0; // whoever asks for the hard one gets it
  startMatch(p, setup);
  if (p.ease > 0 && p.ease < 0.5) ui.toast('Nhà cái thấy thương, dặn máy nhẹ tay một chút');
  count(`tran/${pick.mode}${pal ? '-2nguoi' : ''}/${LEVEL_WORDS[pick.level]}`);
}

/** Somebody new: an easy opponent who waits, on plain ground, and lessons on the way. */
function startFirst(pick: Readonly<Settled>): void {
  const duel = pick.mode === '1v1';
  const options: Options = { ...pick.options, events: false, map: pick.options.map < 0 ? 0 : pick.options.map };
  const setup = localSetup(pick.char, pick.mode, options, pick.hat);
  if (duel) setup.slots[1]!.char = PARTNERS.find((c) => c !== pick.char)!;
  const brains = setup.slots.map((s): Brain => brainOf(s, 0));
  const p = new LocalPlay(setup, brains);
  const teacher = coach = new Coach(duel);
  p.ease = 1;
  p.after = (s, ev) => {
    teacher.tick(s, ev, p.me);
    if (duel) p.brains[1] = teacher.brain(brains[1]!);
  };
  startMatch(p, setup);
  count('hoc/bat-dau');
}

/** The match of the day. Costs one of the three throws. */
function startDaily(hat: number): void {
  const puzzle = puzzleOf(today());
  if (!left(puzzle.day)) return;
  trial = climb = coach = null;
  training = false;
  online.leave();
  const { setup, brains, rnd } = matchOf(puzzle, hat);
  const p = new LocalPlay(setup, brains, rnd);
  const referee = new Referee(puzzle, p.state);
  p.after = (s, ev) => {
    puzzle.twist.run(s);
    referee.tick(s, ev);
  };
  daily = { puzzle, referee };
  spend(puzzle.day);
  startMatch(p, setup);
  ui.toast(`${puzzle.twist.name}. ${puzzle.task.ask}!`);
  count(`de-ngay/luot-${TRIES - left(puzzle.day)}`);
}

/** One floor of the tower. */
function startFloor(): void {
  const { setup, brains } = towerMatch(lastPick.char, lastPick.hat, climb!.floor, palOf(lastPick)?.char);
  climb!.tries++;
  startMatch(new LocalPlay(setup, brains), setup);
  ui.toast(`Tầng ${climb!.floor} trên ${FLOORS.length}${FLOORS[climb!.floor - 1]!.boss ? ': trùm đang đợi' : ''}`);
}

/** A quiet place: no lives lost, the special moves always ready, and a dummy that obeys. */
function startTraining(pick: Readonly<Settled>): void {
  const setup = localSetup(pick.char, '1v1', { ...DEFAULT_OPTIONS, map: Math.max(0, pick.options.map), yard: pick.options.yard }, pick.hat, palOf(pick));
  setup.rules = { lives: 3, crates: 0, events: false, endless: true };
  const p = new LocalPlay(setup, [0, -1]);
  p.after = (s) => {
    for (const i of [0, p.pal]) {
      const f = s.fighters[i];
      if (!f) continue;
      f.energy = 100;
      f.skillCd = Math.min(f.skillCd, 40);
    }
  };
  startMatch(p, setup);
}

/** The workshop: nobody fights, and the workbench holds the camera. */
function openBench(id: number | null): void {
  screen = 'bench';
  paused = false;
  input.active = false;
  film = null;
  known = '';
  play = bench!;
  setCast(-1, [], [], false);
  showMatch(bench!);
  direct(bench);
  audio.pause(false);
  audio.music('menu');
  ui.bench(bench!, id);
}

/** Back to one of the panels with the demo fight beside it. */
function leaveMatch(to: 'menu' | 'room'): void {
  screen = to;
  paused = false;
  input.active = false;
  behind = null;
  // The same arena as before: building another one would hold the menu up. On a phone the table
  // of a room covers nearly everything, so a fight there would only cost battery.
  showStand(stand?.map ?? 0, stand?.yard ?? null, to === 'menu' || !usingTouch());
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
  // Beating the friend next to you earns nothing: that would be too easy to arrange.
  const friendly = play.pal >= 0 && s.fighters[play.pal]!.team !== s.fighters[play.me]!.team;
  const earned = friendly || trial ? [] : book(s, play.me, { online: online.active, floor: climb && won ? climb.floor : 0, lives, daily: daily !== null });
  if (coach) {
    coach.finish();
    setLearned();
    count(`hoc/xong-${won ? 'thang' : 'thua'}`);
  }
  let day: DayResult | null = null;
  if (daily) {
    const thrown = daily.referee.throw(s);
    const better = score(daily.puzzle.day, thrown);
    day = { puzzle: daily.puzzle, thrown, better, left: left(daily.puzzle.day), rival: null };
    count(`de-ngay/diem-${thrown.total}`);
  } else if (!coach && !trial && !climb && !online.active && play.pal < 0) count(`ket-qua/${lastPick.mode}/${LEVEL_WORDS[lastPick.level]}/${won ? 'thang' : 'thua'}`);
  coach = null;
  screen = 'result';
  paused = false;
  input.active = false;
  ui.countdown('');
  ui.replay(false);
  const { who, me, pal } = play;
  behind = online.active ? play : null;
  showStand(arena(s), s.yard, false);
  ui.result(s, who, me, online.active ? { host: !!online.host } : null, climb && { ...climb, top: FLOORS.length }, earned, pal, day);
  if (climb && won) {
    if (climb.floor < FLOORS.length) climb.floor++;
    else climb = { floor: 1, tries: 0 };
  }
  audio.music('menu');
}

/** Big words and the end of the match. Follows what is certain, so nothing is taken back. */
function followPhase(): void {
  const s = play.sure;
  if (play.me < 0) return;
  if (screen !== 'match' || film) return;
  if (s.phase !== shownPhase) {
    // Whoever comes back into a running match does not need the opening words.
    if (s.phase === FIGHT) ui.countdown(s.phaseT < 45 ? 'Đánh!' : '');
    else ui.countdown(s.phase === OVER ? 'Hết trận!' : !uncovered && s.phaseT < LIFT ? 'Ai đây ta…' : 'Sẵn sàng…');
    if (s.phase === OVER && play instanceof LocalPlay) play.speed = 0.3;
    shownPhase = s.phase;
  }
  if (!uncovered && s.phase === READY && s.phaseT >= LIFT) {
    uncovered = true;
    ui.countdown(`${CHARS[s.fighters[play.me]!.char].name}!`);
    audio.ui('start');
  }
  if (s.phase === FIGHT && s.phaseT >= 45 && s.phaseT < 60) ui.countdown('');
  if (s.phase === OVER) {
    if (play instanceof LocalPlay) play.speed = Math.min(1, play.speed + 0.012);
    if (s.phaseT > 78) {
      const replay = recorder.play(play.who, play.me, play.pal);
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

/** Without a network nobody could come: better to say so than to wait in an empty room. */
function alone(): boolean {
  if (navigator.onLine) return false;
  ui.toast('Đang mất mạng, chưa rủ bạn được. Đánh với máy thì vẫn chơi được');
  return true;
}

const ui = createUi(document.querySelector<HTMLElement>('#ui')!, {
  build(y, id) {
    bench = new Bench(y ?? blank());
    openBench(id);
  },
  test(y, choice) {
    const pick = settle(choice);
    training = false;
    climb = coach = daily = null;
    trial = y;
    const setup = localSetup(pick.char, '1v1', { ...DEFAULT_OPTIONS, map: YARD, yard: pack(y) }, pick.hat, palOf({ ...pick, kind: '1v1' }));
    const p = new LocalPlay(setup, setup.slots.map((): Brain => pick.level));
    p.state.phaseT = 80; // no long speeches between two tries
    startMatch(p, setup);
  },
  leaveBench() {
    bench = null;
    leaveMatch('menu');
    ui.menu();
  },
  start(pick) {
    trial = coach = daily = null;
    if (usingTouch() && fillByItself()) void fill(true);
    online.leave();
    lastPick = settle(pick);
    masks = [pick.char, pick.char2].map((c) => !c);
    training = pick.kind === 'train';
    climb = pick.kind === 'tower' ? { floor: 1, tries: 0 } : null;
    if (climb) {
      count('thap');
      return startFloor();
    }
    if (training) return startTraining(lastPick);
    startPlain(lastPick);
  },
  daily(hat) {
    if (usingTouch() && fillByItself()) void fill(true);
    startDaily(hat);
  },
  skipCoach() {
    coach?.finish();
    setLearned();
    count('hoc/bo-qua');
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
    if (coach?.advice) count(`hoc/roi-bai-${coach.advice.face}`);
    coach = daily = null;
    if (trial && bench) {
      trial = null;
      return openBench(null);
    }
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
  feet(at) {
    stand.feet = at;
    farPainted = 0;
  },
  click: () => audio.ui('click'),
  host(pick) {
    if (alone()) return;
    if (usingTouch() && fillByItself()) void fill(true);
    training = false;
    climb = trial = coach = daily = null;
    count('phong/mo');
    void online.create(pick.name, pick.char, pick.hat, pick.mode, pick.level, pick.options);
  },
  join(code, pick) {
    if (alone()) return;
    if (usingTouch() && fillByItself()) void fill(true);
    training = false;
    climb = trial = coach = daily = null;
    count('phong/vao');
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
  behind?.frame(dt, () => 0, []);
  const shown = film?.replay ?? play;
  const speed = shown instanceof LocalPlay || shown instanceof Replay ? shown.speed : 1;
  if (online.guest && screen !== 'match' && screen !== 'result') online.guest.watch();
  if (play.me >= 0) audio.events(events, shown.state);
  if (screen === 'match' && !film) {
    recorder.note(play.state, events);
    if (!training && (play.pal < 0 || play.state.fighters[play.pal]!.team === play.state.fighters[play.me]!.team)) watch(events, play.state, play.me);
  }
  if (shown.state.fighters.some((f, i) => f.char !== known.split(',')[i])) introduce(shown.state, play.who, play.me, play.pal);
  clock += (Math.min(dt, 100) / 1000) * speed;
  animate(events, (Math.min(dt, 100) / TICK) * speed, Math.min(dt, 100), training && !usingTouch() ? ui.cover() : 0, usingTouch() ? 0.06 : -0.1);
  followPhase();
  if (film?.replay.done) showResult();
  return dt;
}

const NONE: readonly number[] = [];

let painted = 0; // when the picture behind the menus was last drawn
let farPainted = 0; // and the arena in it

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = update(now);
  const weak = usingTouch();
  const busy = screen === 'match' || screen === 'bench';
  build(dt, busy);
  // Behind the menus only clouds and kites move in the arena: a few pictures a second are enough
  // there. The fight in it gets half the frames on a phone, whose battery is grateful.
  const fight = play === stand && stand.lively;
  const far = busy || stale || now - farPainted > (weak ? 90 : 30);
  const drawn = far || (fight && (!weak || now - painted > 30));
  if (drawn) {
    draw(clock, far);
    painted = now;
    if (far) farPainted = now;
    if (busy || (fight && !weak)) adapt(dt);
  }
  touch.show(screen === 'match' && !paused && !film);
  if (screen === 'match') {
    touch.update(play.state, play.me);
    const advice = paused || film ? null : coach?.advice ?? null;
    touch.point(advice?.bits ?? NONE);
    ui.coach(advice);
    ui.hud(play.state);
    audio.follow(play.state);
    if (online.guest) ui.ping(online.guest.ping);
  } else if (!drawn || !weak || busy) ui.frame(now / 1000); // a phone takes turns: the arena, then the portraits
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
document.querySelector('#boot')?.remove();
requestAnimationFrame(frame);
requestAnimationFrame(() => setTimeout(() => void buildStage())); // after the first picture of the menu

const back = online.returning();
const invited = Online.invited();
if (back) void online.join(back.code, back.name, back.char, back.hat ?? 0);
else if (invited) ui.invited(invited);
else ui.menu();
const given = sharedYard();
if (given) {
  history.replaceState(null, '', location.pathname + location.search); // a reload should not ask again
  ui.gift(given);
}
const dared = readDare(location.hash);
if (dared && !back && !invited) {
  history.replaceState(null, '', location.pathname + location.search);
  ui.dared(dared);
  count('de-ngay/duoc-thach');
}
startCounting();
// Next time the game opens without a network too. Later, when nothing else is waiting for the line.
if (import.meta.env.PROD) setTimeout(() => void navigator.serviceWorker?.register('./sw.js').catch(() => {}), 8000);

if (import.meta.env.DEV) {
  /** Runs n ticks at once, for checking the game from the console. */
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) {
      const ev: Ev[] = [];
      play.frame(TICK, input.read, ev);
      animate(ev, 1, TICK, 0, usingTouch() ? 0.06 : -0.1);
      followPhase();
    }
  };
  Object.assign(window, { game: { get state() { return play.state; }, get play() { return play; }, cam, draw, step: advance, online, inspect } });
}
