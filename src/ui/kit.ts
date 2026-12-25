// Controls shared by the screens: portraits, buttons, choice groups and text fields.

import { CHAR_IDS, CHARS } from '../game/data.ts';
import type { CharId } from '../game/types.ts';
import type { Mood } from '../render/contracts.ts';
import { DIRS, h, icon, ICONS, say, still, TINT } from './dom.ts';
import type { UiActions } from './ui.ts';

const KEYS = [
  ['Di chuyển', 'A', 'D'], ['Nhảy', 'W'], ['Rơi', 'S'], ['Đánh', 'J'], ['Chiêu', 'K'], ['Né', 'L'], ['Kỹ năng', 'U'], ['Tuyệt chiêu', 'I'],
] as const;

export interface Pic {
  el: HTMLCanvasElement;
  char: CharId;
  mood: Mood;
}

export interface Radios {
  el: HTMLElement; // label and choices
  group: HTMLElement;
  set(i: number): void;
  allow(ok: (i: number) => boolean, why: string): void;
}

export interface CharPicker {
  el: HTMLElement;
  set(id: CharId): void;
  move(dx: number, dy: number): void;
  frame(): void;
}

export interface Field {
  el: HTMLElement;
  input: HTMLInputElement;
  /** Shows a value, unless the player is typing in it right now. */
  fill(text: string): void;
}

export type Kit = ReturnType<typeof createKit>;

export function createKit(a: UiActions, sound: boolean) {
  const kit = { now: 0 }; // seconds, last time given to frame()

  // Portrait canvases get their backing size from the observer, so nothing here reads layout.
  const pics = new Map<Element, Pic>();
  const paint = (p: Pic) => {
    if (p.el.width < 2) return;
    const g = p.el.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, p.el.width, p.el.height);
    a.portrait(p.el, p.char, p.mood, kit.now);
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
  const pic = (char: CharId = 'li', mood: Mood = 'idle'): Pic => {
    const p: Pic = { el: h('canvas', 'pic', [], { 'aria-hidden': 'true' }), char, mood };
    pics.set(p.el, p);
    sizes.observe(p.el);
    return p;
  };
  const show = (p: Pic, char: CharId, mood: Mood) => {
    if (p.char === char && p.mood === mood) return;
    p.char = char;
    p.mood = mood;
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

  const guide = (full = false) => h('div', 'guide', [
    h('ul', 'keys', KEYS.map(([what, ...keys]) => h('li', '', [
      h('span', 'caps', keys.map((k) => h('kbd', '', k))),
      h('span', '', what),
    ]))),
    ...(full ? [h('p', '', 'Hoặc dùng phím mũi tên với Z X C V B. Bấm Esc để mở hay đóng bảng này.')] : []),
  ]);

  /** Arrow keys inside a group move the choice; the window handler then leaves them alone. */
  const arrows = (el: HTMLElement, move: (dx: number, dy: number) => void) => {
    el.addEventListener('keydown', (e) => {
      const dir = e.ctrlKey || e.metaKey || e.altKey ? undefined : DIRS[e.code];
      if (!dir) return;
      e.preventDefault();
      move(dir[0], dir[1]);
    });
  };

  const radios = (id: string, label: string, names: readonly string[], run: (i: number) => void): Radios => {
    let on = 0;
    const pick = (i: number) => {
      set(i);
      a.click();
      run(i);
    };
    const items = names.map((name, i) => {
      const el = h('button', 'level', [], { type: 'button', role: 'radio' });
      say(el, name);
      el.addEventListener('click', () => pick(i));
      return el;
    });
    const group = h('div', 'levels', items, { role: 'radiogroup', 'aria-labelledby': id });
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
        el.tabIndex = i === on ? 0 : -1;
      });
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

  /** The eight portraits, `cols` to a line for the arrow keys. */
  const chars = (cls: string, cols: number, run: (id: CharId) => void): CharPicker => {
    let on: CharId = 'li';
    let cheer = -1; // the newly picked character celebrates until this time
    const pick = (id: CharId) => {
      set(id);
      cheer = kit.now + 0.9;
      a.click();
      run(id);
    };
    const tiles = CHAR_IDS.map((id) => {
      const p = pic(id);
      const el = h('button', 'tile', [p.el], { type: 'button', role: 'radio', 'aria-label': `${CHARS[id].name}, ${CHARS[id].kind}`, title: CHARS[id].name });
      el.style.setProperty('--tint', TINT[id]);
      el.addEventListener('click', () => pick(id));
      return { id, p, el };
    });
    function set(id: CharId): void {
      on = id;
      for (const t of tiles) {
        t.el.setAttribute('aria-checked', String(t.id === id));
        t.el.tabIndex = t.id === id ? 0 : -1;
      }
    }
    const move = (dx: number, dy: number) => {
      const i = CHAR_IDS.indexOf(on);
      const rows = tiles.length / cols;
      const next = rows === 1
        ? (i + dx + dy + cols) % cols
        : ((Math.floor(i / cols) + dy + rows) % rows) * cols + ((i % cols) + dx + cols) % cols;
      tiles[next]!.el.focus();
      pick(tiles[next]!.id);
    };
    const el = h('div', cls, tiles.map((t) => t.el), { role: 'radiogroup', 'aria-label': 'Chọn nhân vật' });
    arrows(el, move);
    return {
      el, set, move,
      frame() {
        tiles.forEach(({ id, p }, i) => {
          const blink = !still.matches && (kit.now + i * 0.77) % 4.3 < 0.13;
          const mood: Mood = id === on && kit.now < cheer ? 'win' : blink ? 'blink' : 'idle';
          if (id === on && !still.matches) {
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

  return Object.assign(kit, { paint, pic, show, button, soundButton, guide, radios, chars, field });
}
