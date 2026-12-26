// Controls shared by the screens: portraits, buttons, choice groups and text fields.

import { CHAR_IDS, CHARS } from '../game/data.ts';
import type { Chosen } from '../net/types.ts';
import type { Mood } from '../render/contracts.ts';
import { mysteryPortrait } from '../render/mystery.ts';
import { MYSTERY } from './choice.ts';
import { DIRS, h, icon, ICONS, say, sesame, still, TINT } from './dom.ts';
import { isFull, onFullChange, wantsFull } from '../fullscreen.ts';
import type { UiActions } from './ui.ts';

const KEYS = [
  ['Di chuyển', 'A', 'D'], ['Nhảy', 'W'], ['Rơi', 'S'], ['Đánh', 'J'], ['Chiêu', 'K'], ['Né', 'L'], ['Kỹ năng', 'U'], ['Tuyệt chiêu', 'I'],
  ['Biểu cảm', '1', '6'],
] as const;

const KEYS_SHORT = [['Đi', 'A', 'D'], ['Nhảy', 'W'], ['Đánh', 'J'], ['Chiêu', 'K'], ['Né', 'L'], ['Kỹ năng', 'U'], ['Ulti', 'I']] as const;

/** The same for two people at one keyboard. */
const KEYS_2 = [
  { who: 'Người 1', keys: [['Đi', 'A', 'D'], ['Nhảy', 'W'], ['Đánh', 'F'], ['Chiêu', 'G'], ['Né', 'H'], ['Kỹ năng', 'R'], ['Ulti', 'T'], ['Biểu cảm', '1', '6']] },
  { who: 'Người 2', keys: [['Đi', '←', '→'], ['Nhảy', '↑'], ['Đánh', 'J'], ['Chiêu', 'K'], ['Né', 'L'], ['Kỹ năng', 'U'], ['Ulti', 'I'], ['Biểu cảm', '7', '=']] },
] as const;

export interface Pic {
  el: HTMLCanvasElement;
  char: Chosen; // null: the one under the cover
  mood: Mood;
  hat: number;
}

export interface Radios {
  el: HTMLElement; // label and choices
  group: HTMLElement;
  set(i: number): void;
  allow(ok: (i: number) => boolean, why: string): void;
}

export interface CharPicker {
  el: HTMLElement;
  set(id: Chosen): void;
  /** Marks what the second player at this keyboard picked; undefined: there is none. */
  pal(id: Chosen | undefined): void;
  /** Whose fruit the next pick moves: 0 the cherry, 1 the blueberry. */
  turn(player: number): void;
  move(dx: number, dy: number, player?: number): void;
  frame(): void;
}

export interface Field {
  el: HTMLElement;
  input: HTMLInputElement;
  /** Shows a value, unless the player is typing in it right now. */
  fill(text: string): void;
}

export type Kit = ReturnType<typeof createKit>;

export function createKit(a: UiActions, sound: boolean, full: () => void) {
  const kit = { now: 0 }; // seconds, last time given to frame()

  // Portrait canvases get their backing size from the observer, so nothing here reads layout.
  const pics = new Map<Element, Pic>();
  const paint = (p: Pic) => {
    if (p.el.width < 2) return;
    const g = p.el.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, p.el.width, p.el.height);
    if (p.char) a.portrait(p.el, p.char, p.mood, kit.now, p.hat);
    else mysteryPortrait(p.el, p.mood, kit.now);
  };
  const sizes = new ResizeObserver((list) => {
    for (const e of list) {
      const p = pics.get(e.target);
      const w = Math.round(e.contentRect.width * devicePixelRatio);
      const hh = Math.round(e.contentRect.height * devicePixelRatio);
      if (!p || !w || !hh) continue;
      p.el.width = w;
      p.el.height = hh;
      paint(p);
    }
  });
  const pic = (char: Chosen = 'li', mood: Mood = 'idle'): Pic => {
    const p: Pic = { el: h('canvas', 'pic', [], { 'aria-hidden': 'true' }), char, mood, hat: 0 };
    pics.set(p.el, p);
    sizes.observe(p.el);
    return p;
  };
  const show = (p: Pic, char: Chosen, mood: Mood, hat = p.hat) => {
    if (p.char === char && p.mood === mood && p.hat === hat) return;
    p.char = char;
    p.mood = mood;
    p.hat = hat;
    paint(p);
  };

  // Blurs after a click, so Space or Enter during the match cannot press it again.
  const button = (cls: string, label: string, run: () => void): HTMLButtonElement => {
    const b = h('button', `btn ${cls}`, [], { type: 'button' });
    say(b, label);
    b.addEventListener('click', () => {
      b.blur();
      a.click();
      run();
    });
    return b;
  };

  /** A round biscuit with a picture on it and a word below. */
  const tile = (label: string, picture: string, run: () => void): HTMLButtonElement => {
    const b = h('button', 'biscuit', [h('span', 'top', [icon(picture)]), h('span', 'word', label)], { type: 'button' });
    b.addEventListener('click', () => {
      b.blur();
      a.click();
      run();
    });
    return b;
  };

  const soundButtons: { el: HTMLButtonElement; label: HTMLElement }[] = [];
  const paintSound = () => {
    for (const { el, label } of soundButtons) {
      el.setAttribute('aria-pressed', String(sound));
      label.textContent = sound ? 'Tiếng đang bật' : 'Tiếng đang tắt';
    }
  };
  const soundButton = (cls: string): HTMLButtonElement => {
    const label = h('span', cls.includes('square') ? 'sr' : '');
    const el = h('button', `btn sound ${cls}`, [icon(ICONS.sound), label], { type: 'button' });
    el.addEventListener('click', () => {
      el.blur();
      sound = a.toggleSound();
      paintSound();
      if (sound) a.click();
    });
    soundButtons.push({ el, label });
    paintSound();
    return el;
  };

  const fullButtons: { el: HTMLButtonElement; label: HTMLElement }[] = [];
  const paintFull = () => {
    for (const { el, label } of fullButtons) {
      el.hidden = !wantsFull();
      el.setAttribute('aria-pressed', String(isFull()));
      label.textContent = isFull() ? 'Thu nhỏ lại' : 'Toàn màn hình';
    }
  };
  onFullChange(paintFull);
  const fullButton = (cls: string): HTMLButtonElement => {
    const label = h('span', cls.includes('square') ? 'sr' : '');
    const el = h('button', `btn sound full ${cls}`, [icon(ICONS.full), label], { type: 'button', title: 'Toàn màn hình' });
    el.addEventListener('click', () => {
      el.blur();
      a.click();
      full();
    });
    fullButtons.push({ el, label });
    paintFull();
    return el;
  };

  const keyList = (rows: readonly (readonly string[])[]) => h('ul', 'keys', rows.map(([what, ...keys]) => h('li', '', [
    h('span', 'caps', keys.map((k) => h('kbd', '', k))),
    h('span', '', what!),
  ])));
  const guide = (full = false) => h('div', 'guide', [
    h('div', 'for-one', [keyList(full ? KEYS : KEYS_SHORT)]),
    h('div', 'for-two', KEYS_2.map((p, i) => h('div', '', [h('b', `who-${i}`, p.who), keyList(p.keys)]))),
    ...(full ? [h('p', '', 'Có tay cầm thì cắm vào là chơi được. Bấm Esc để mở hay đóng bảng này.')] : []),
  ]);

  /** Arrow keys inside a group move the choice; the window handler then leaves them alone. */
  const arrows = (el: HTMLElement, move: (dx: number, dy: number, code: string) => void) => {
    el.addEventListener('keydown', (e) => {
      const dir = e.ctrlKey || e.metaKey || e.altKey ? undefined : DIRS[e.code];
      if (!dir) return;
      e.preventDefault();
      move(dir[0], dir[1], e.code);
    });
  };

  /** `dots`: cherries, the more the harder. `dice`: rice cakes with as many sesame seeds as the face of a xí ngầu. */
  const radios = (id: string, label: string, names: readonly string[], run: (i: number) => void, look: { dots?: boolean; dice?: readonly number[] } = {}): Radios => {
    let on = 0;
    const pick = (i: number) => {
      set(i);
      a.click();
      run(i);
    };
    const items = names.map((name, i) => {
      const el = look.dice
        ? h('button', 'mode', [sesame(look.dice[i]!)], { type: 'button', role: 'radio', 'aria-label': name, title: name })
        : look.dots ? h('button', 'cherry', [], { type: 'button', role: 'radio', 'aria-label': name, title: name })
        : h('button', 'level', [h('span', '', name)], { type: 'button', role: 'radio' });
      el.addEventListener('click', () => pick(i));
      return el;
    });
    const now = h('span', 'now', '', { 'aria-hidden': 'true' });
    const group = h('div', look.dice ? 'modes' : look.dots ? 'cherries' : 'levels', look.dots ? [...items, now] : items, { role: 'radiogroup', 'aria-labelledby': id });
    arrows(group, (dx, dy) => {
      let i = on;
      do i = (i + dx + dy + items.length) % items.length; while (items[i]!.disabled && i !== on);
      items[i]!.focus();
      pick(i);
    });
    function set(next: number): void {
      on = next;
      items.forEach((el, i) => {
        el.setAttribute('aria-checked', String(i === on));
        el.classList.toggle('ripe', i <= on);
        el.tabIndex = i === on ? 0 : -1;
      });
      now.textContent = names[on] ?? '';
    }
    return {
      el: h('div', 'level-block', [h('span', 'label', label, { id }), group]),
      group,
      set,
      allow(ok, why) {
        items.forEach((el, i) => {
          const off = !ok(i);
          if (el.disabled === off) return;
          el.disabled = off;
          el.title = off ? why : '';
        });
      },
    };
  };

  /**
   * The characters on biscuits, `cols` to a line for the arrow keys. A cherry lies on the chosen
   * one, a blueberry on the second player's. The last one leaves it to chance: who that is shows
   * when the match begins.
   */
  const chars = (cls: string, cols: number, run: (id: Chosen, player: number) => void): CharPicker => {
    let on: Chosen = 'li';
    let two: Chosen | undefined;
    let turn = 0;
    let cheer = -1; // the newly picked character celebrates until this time
    let happy: Chosen = 'li';
    const pick = (id: Chosen, player = turn) => {
      if (player && two !== undefined) pal(id);
      else set(id);
      happy = id;
      cheer = kit.now + 0.9;
      a.click();
      run(id, player && two !== undefined ? 1 : 0);
    };
    const everybody: readonly Chosen[] = [...CHAR_IDS, null];
    const tiles = everybody.map((id) => {
      const p = pic(id);
      const el = h('button', 'tile', [p.el, h('i', 'cap'), h('i', 'cap two')], {
        type: 'button', role: 'radio', ...(id ? { 'aria-label': `${CHARS[id].name}, ${CHARS[id].kind}`, title: CHARS[id].name } : { 'aria-label': `${MYSTERY}, vào trận mới biết là ai`, title: MYSTERY }),
      });
      if (id) el.style.setProperty('--tint', TINT[id]);
      el.addEventListener('click', () => pick(id));
      return { id, p, el };
    });
    function set(id: Chosen): void {
      on = id;
      for (const t of tiles) {
        t.el.setAttribute('aria-checked', String(t.id === id));
        t.el.tabIndex = t.id === id ? 0 : -1;
      }
    }
    function pal(id: Chosen | undefined): void {
      two = id;
      for (const t of tiles) t.el.classList.toggle('taken', t.id === id);
    }
    const move = (dx: number, dy: number, player = 0) => {
      const i = everybody.indexOf(player && two !== undefined ? two : on);
      const n = tiles.length;
      let next = i + dx + dy * cols;
      if (next < 0 || next >= n) next = dy ? (i + dy * cols + cols * Math.ceil(n / cols)) % (cols * Math.ceil(n / cols)) : (next + n) % n;
      tiles[next]!.el.focus();
      pick(tiles[next]!.id, player);
    };
    const el = h('div', cls, tiles.map((t) => t.el), { role: 'radiogroup', 'aria-label': 'Chọn nhân vật' });
    // With two people, each moves their own cap with their own keys.
    arrows(el, (dx, dy, code) => move(dx, dy, two !== undefined ? Number(code.startsWith('Arrow')) : 0));
    return {
      el, set, move, pal,
      turn(player) { turn = player; },
      frame() {
        if (!el.offsetParent) return; // on a phone the biscuits are in a box that is mostly closed
        tiles.forEach(({ id, p }, i) => {
          const blink = !still.matches && (kit.now + i * 0.77) % 4.3 < 0.13;
          const mood: Mood = id === happy && kit.now < cheer ? 'win' : blink ? 'blink' : 'idle';
          if ((id === on || id === two) && !still.matches) {
            p.mood = mood;
            paint(p);
          } else show(p, id, mood);
        });
      },
    };
  };

  /** Text input whose keys never reach the game or the menus. */
  const field = (id: string, label: string, enter: () => void, attrs: Record<string, string> = {}): Field => {
    const input = h('input', 'input', [], { id, type: 'text', autocomplete: 'off', spellcheck: 'false', ...attrs });
    const own = (e: Event) => e.stopPropagation();
    input.addEventListener('keyup', own);
    input.addEventListener('keypress', own);
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return; // Enter that only accepts a word of the input method
      if (e.code === 'Escape') input.blur();
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (!e.repeat) enter();
      }
    });
    return {
      el: h('div', 'field', [h('label', 'label', label, { for: id }), input]),
      input,
      fill(text) {
        if (document.activeElement !== input && input.value !== text) input.value = text;
      },
    };
  };

  return Object.assign(kit, { paint, pic, show, button, tile, soundButton, fullButton, guide, radios, chars, field, click: () => a.click() });
}
