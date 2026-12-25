import { ATK, DODGE, DOWN, EMOTE_SHIFT, JUMP, LEFT, RIGHT, SKILL, SPC, ULT, UP } from './game/types.ts';

// Physical key codes, so the layout and Vietnamese input methods do not matter.
type Keys = Record<string, number>;
const WASD: Keys = { KeyA: LEFT, KeyD: RIGHT, KeyW: UP | JUMP, KeyS: DOWN, Space: JUMP };
const ARROWS: Keys = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP | JUMP, ArrowDown: DOWN };
const RIGHT_HAND: Keys = { KeyJ: ATK, KeyK: SPC, KeyL: DODGE, KeyU: SKILL, KeyI: ULT };
/** One player has the whole keyboard to themselves. */
const ALONE: readonly Keys[] = [{ ...WASD, ...ARROWS, ...RIGHT_HAND, KeyZ: ATK, KeyX: SPC, KeyC: DODGE, KeyV: SKILL, KeyB: ULT }];
/** Two share it: left half and right half, or the number block next to the arrows. */
const SHARED: readonly Keys[] = [
  { ...WASD, KeyF: ATK, KeyG: SPC, KeyH: DODGE, KeyR: SKILL, KeyT: ULT },
  { ...ARROWS, ...RIGHT_HAND, Numpad1: ATK, Numpad2: SPC, Numpad3: DODGE, Numpad4: SKILL, Numpad5: ULT },
];
/** Emotes of the second player: the other half of the number row. */
const EMOTES_2 = ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

/** Buttons of a gamepad in the standard layout, by number. */
const PAD: readonly number[] = [JUMP, SPC, ATK, SKILL, ULT, DODGE, ULT, DODGE, 0, 0, 0, 0, UP, DOWN, LEFT, RIGHT];
const PAD_START = 9;

export interface Input {
  /** Buttons for the next tick, of the first or the second player. A key tapped between two ticks still counts once. */
  read(player?: number): number;
  /** While off, keys belong to the menus. */
  active: boolean;
  /** One or two people on this keyboard. */
  players: 1 | 2;
  /** Everything held on the touch controls right now. */
  touch(bits: number): void;
  /** Says something: emote 1 to 6. */
  emote(n: number, player?: number): void;
}

export function createInput(onKey: (code: string) => boolean): Input {
  const down = new Set<string>();
  const tapped = [0, 0];
  const saying = [0, 0];
  const ticks = [0, 0]; // a few ticks long, so that a lost packet does not swallow it
  let layout = ALONE;
  let active = false;
  let thumbs = 0;
  let pads = 0; // gamepads seen so far; without any, nobody has to look for them every tick
  let paused = false; // the start button is down

  /** Alone, any gamepad will do. For two, the first one goes to player two: player one has the keys. */
  const padBits = (player: number): number => {
    if (!pads) return 0;
    const all = navigator.getGamepads().filter((p) => p?.connected && p.mapping === 'standard');
    const start = all.some((p) => p!.buttons[PAD_START]?.pressed);
    if (start && !paused) onKey('Escape');
    paused = start;
    const mine = layout === ALONE ? all : [all.length > 1 ? all[player] : player ? all[0] : null];
    let bits = 0;
    for (const p of mine) {
      if (!p) continue;
      PAD.forEach((b, i) => { if (b && p.buttons[i]?.pressed) bits |= b; });
      const [x = 0, y = 0] = p.axes;
      if (Math.abs(x) > 0.35) bits |= x > 0 ? RIGHT : LEFT;
      if (y < -0.5) bits |= UP; // the stick only aims: jumping has its own button
      if (y > 0.6) bits |= DOWN;
    }
    return bits;
  };

  const input: Input = {
    get active() { return active; },
    set active(on) {
      active = on;
      down.clear(); // keys held while a menu opens must not stay pressed
      tapped.fill(0);
    },
    get players() { return layout === ALONE ? 1 : 2; },
    set players(n) { layout = n === 2 ? SHARED : ALONE; },
    read(player = 0) {
      const keys = layout[player];
      if (!active || !keys) return 0;
      let held = tapped[player]! | padBits(player);
      tapped[player] = 0;
      if (player === 0) held |= thumbs;
      for (const code of down) held |= keys[code] ?? 0;
      // Opposite directions cancel out.
      if ((held & (LEFT | RIGHT)) === (LEFT | RIGHT)) held &= ~(LEFT | RIGHT);
      return ticks[player]!-- > 0 ? held | (saying[player]! << EMOTE_SHIFT) : held;
    },
    emote(n, player = 0) {
      saying[player] = n;
      ticks[player] = 4;
    },
    touch(bits) {
      if (active) tapped[0]! |= bits & ~thumbs; // a quick tap counts even between two ticks
      thumbs = bits;
    },
  };

  addEventListener('gamepadconnected', () => pads++);
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return; // somebody is typing a name
    if (!e.repeat && onKey(e.code)) {
      e.preventDefault();
      return;
    }
    const player = layout.findIndex((keys) => keys[e.code] !== undefined);
    if (active && layout === SHARED && EMOTES_2.includes(e.code)) input.emote(EMOTES_2.indexOf(e.code) + 1, 1);
    if (!active || player < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    tapped[player]! |= layout[player]![e.code]!;
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  return input;
}
