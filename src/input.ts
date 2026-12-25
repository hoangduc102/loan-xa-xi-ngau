import { ATK, DODGE, DOWN, EMOTE_SHIFT, JUMP, LEFT, RIGHT, SKILL, SPC, ULT, UP } from './game/types.ts';

// Physical key codes, so the layout and Vietnamese input methods do not matter.
const KEYS: Record<string, number> = {
  KeyA: LEFT, ArrowLeft: LEFT,
  KeyD: RIGHT, ArrowRight: RIGHT,
  KeyW: UP | JUMP, ArrowUp: UP | JUMP,
  KeyS: DOWN, ArrowDown: DOWN,
  Space: JUMP,
  KeyJ: ATK, KeyZ: ATK,
  KeyK: SPC, KeyX: SPC,
  KeyL: DODGE, KeyC: DODGE,
  KeyU: SKILL, KeyV: SKILL,
  KeyI: ULT, KeyB: ULT,
};

export interface Input {
  /** Buttons for the next tick. A key tapped between two ticks still counts once. */
  read(): number;
  /** While off, keys belong to the menus. */
  active: boolean;
  /** Everything held on the touch controls right now. */
  touch(bits: number): void;
  /** Says something: emote 1 to 6. */
  emote(n: number): void;
}

export function createInput(onKey: (code: string) => boolean): Input {
  const down = new Set<string>();
  let tapped = 0;
  let active = false;
  let thumbs = 0;
  let saying = 0;
  let ticks = 0; // a few ticks long, so that a lost packet does not swallow it

  const input: Input = {
    get active() { return active; },
    set active(on) {
      active = on;
      down.clear(); // keys held while a menu opens must not stay pressed
      tapped = 0;
    },
    read() {
      if (!active) return 0;
      let held = tapped;
      tapped = 0;
      held |= thumbs;
      for (const code of down) held |= KEYS[code]!;
      // Opposite directions cancel out.
      if ((held & (LEFT | RIGHT)) === (LEFT | RIGHT)) held &= ~(LEFT | RIGHT);
      return ticks-- > 0 ? held | (saying << EMOTE_SHIFT) : held;
    },
    emote(n) {
      saying = n;
      ticks = 4;
    },
    touch(bits) {
      if (active) tapped |= bits & ~thumbs; // a quick tap counts even between two ticks
      thumbs = bits;
    },
  };

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return; // somebody is typing a name
    if (!e.repeat && onKey(e.code)) {
      e.preventDefault();
      return;
    }
    const bits = KEYS[e.code];
    if (!active || bits === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    tapped |= bits;
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  return input;
}
