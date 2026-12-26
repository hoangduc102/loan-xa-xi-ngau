// Thumbs instead of keys: a stick on the left, buttons on the right.
//
// The stick appears wherever the left thumb lands, and a thumb may slide from one button to
// the next without lifting. Everything ends up as the same button bits the keyboard gives.

import { ATK, DODGE, DOWN, JUMP, LEFT, RIGHT, SKILL, SPC, ULT, UP, type State } from './game/types.ts';
import { DUO_COST, ENERGY_FULL, SKILL_COOLDOWN } from './game/data.ts';
import { canJoin, mateNear } from './game/sim.ts';
import type { Input } from './input.ts';

interface Pad {
  bit: number;
  label: string;
  cls: string;
  x: number; // centre, measured from the bottom right corner
  y: number;
  r: number;
}

const PADS: readonly Pad[] = [
  { bit: ATK, label: 'Đánh', cls: 'atk', x: 41, y: 40, r: 33 },
  { bit: JUMP, label: 'Nhảy', cls: 'jump', x: 114, y: 32, r: 28 },
  { bit: SPC, label: 'Chiêu', cls: 'spc', x: 99, y: 95, r: 27 },
  { bit: SKILL, label: 'Skill', cls: 'skill', x: 35, y: 109, r: 25 },
  { bit: DODGE, label: 'Né', cls: 'dodge', x: 173, y: 31, r: 24 },
  { bit: ULT, label: 'Ulti', cls: 'ult', x: 161, y: 90, r: 26 },
];

const SKILL_PAD = PADS.findIndex((p) => p.bit === SKILL);
const ULT_PAD = PADS.findIndex((p) => p.bit === ULT);

/** Everything grows a little where there is room: below an upright picture, on a tablet. */
const sizeOf = (): number => (innerHeight > innerWidth ? Math.min(1.18, innerWidth / 352) : Math.max(0.94, Math.min(1.25, innerHeight / 365)));

const REACH = 42; // how far the knob travels
const DEAD = 9; // px the thumb may wobble without moving the fighter
const SLACK = 26; // px a touch may miss a button by

export interface Touch {
  /** Shows the controls during a match, hides them behind menus. */
  show(on: boolean): void;
  /** Fills the skill and ultimate buttons; called every frame. */
  update(s: State, me: number): void;
  /** Shows which buttons a lesson is about. */
  point(bits: readonly number[]): void;
}

/** Marks the page as being used by touch, which also rearranges the HUD (see style.css). */
const setMode = (on: boolean): void => {
  if (document.documentElement.classList.contains('thumbs') === on) return;
  document.documentElement.classList.toggle('thumbs', on);
  dispatchEvent(new Event('resize')); // the picture moves to make room
};

export const usingTouch = (): boolean => document.documentElement.classList.contains('thumbs');

export function createTouch(input: Input, pause: () => void): Touch {
  const el = (tag: string, cls: string, text = ''): HTMLElement => {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    return e;
  };
  const root = el('div', 'pads');
  const base = el('div', 'stick');
  const knob = el('div', 'knob');
  base.append(knob);
  const buttons = PADS.map((p) => {
    const b = el('div', `pad ${p.cls}`);
    const fill = el('i', '');
    b.append(fill, el('span', '', p.label));
    return { b, fill, shown: -1 };
  });
  const stop = el('button', 'pause-pad') as HTMLButtonElement;
  stop.type = 'button';
  stop.setAttribute('aria-label', 'Tạm dừng');
  stop.append(el('i', ''), el('i', ''));
  root.append(el('div', 'deck'), base, ...buttons.map((x) => x.b), stop);
  root.hidden = true;
  document.querySelector('#ui')!.before(root);
  let size = 1;
  const arrange = () => {
    size = sizeOf();
    root.style.setProperty('--k', String(size));
    PADS.forEach((p, i) => {
      const s = buttons[i]!.b.style;
      s.right = `${(p.x - p.r) * size}px`;
      s.bottom = `${(p.y - p.r) * size}px`;
      s.width = s.height = `${p.r * 2 * size}px`;
    });
  };
  arrange();
  addEventListener('resize', () => {
    letGo(); // turning the phone ends whatever the thumbs were doing
    for (const id of [...held.keys()]) release(id);
    send();
    arrange();
  });

  // ---- state of the thumbs

  let visible = false;
  let both = false; // the ultimate button offers a double one
  let stick: { id: number; x: number; y: number } | null = null;
  let stickBits = 0;
  const held = new Map<number, number>(); // finger → index in PADS

  const send = () => {
    let bits = stickBits;
    for (const i of held.values()) bits |= PADS[i]!.bit;
    input.touch(bits);
  };

  const place = (x: number, y: number) => {
    base.style.left = `${x}px`;
    base.style.top = `${y}px`;
  };

  function steer(x: number, y: number): void {
    const s = stick!;
    let dx = x - s.x;
    let dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > REACH) {
      // The base trails behind the thumb, so turning round takes no long way back.
      s.x += dx * (1 - REACH / d);
      s.y += dy * (1 - REACH / d);
      dx *= REACH / d;
      dy *= REACH / d;
      place(s.x, s.y);
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const [ax, ay] = [Math.abs(dx), Math.abs(dy)];
    let bits = 0;
    if (ax > DEAD && ax > ay * 0.42) bits |= dx > 0 ? RIGHT : LEFT;
    // Up only aims: jumping has its own button. Down needs a clear push, it drops through floors.
    if (dy < -DEAD - 4 && ay > ax * 0.42) bits |= UP;
    if (dy > DEAD + 8 && ay > ax * 0.7) bits |= DOWN;
    stickBits = bits;
  }

  function letGo(): void {
    stick = null;
    stickBits = 0;
    knob.style.transform = '';
    base.style.left = base.style.top = '';
    base.classList.remove('on');
  }

  /** Nearest button to a touch, or -1. */
  function padAt(x: number, y: number): number {
    const box = root.getBoundingClientRect();
    let best = -1;
    let near = SLACK;
    PADS.forEach((p, i) => {
      const gap = Math.hypot(box.right - p.x * size - x, box.bottom - p.y * size - y) - p.r * size;
      if (gap < near) {
        near = gap;
        best = i;
      }
    });
    return best;
  }

  function hold(id: number, i: number): void {
    const was = held.get(id);
    if (was === i || i < 0) return; // sliding off keeps the last button until the thumb lifts
    if (was !== undefined) release(id);
    held.set(id, i);
    buttons[i]!.b.classList.add('on');
    navigator.vibrate?.(9);
  }

  function release(id: number): void {
    const i = held.get(id);
    if (i === undefined) return;
    held.delete(id);
    if (![...held.values()].includes(i)) buttons[i]!.b.classList.remove('on');
  }

  root.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Element && e.target.closest('.pause-pad')) return;
    e.preventDefault();
    const pad = padAt(e.clientX, e.clientY);
    if (pad >= 0) hold(e.pointerId, pad);
    else if (!stick && e.clientX < innerWidth * 0.5) {
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
      base.classList.add('on');
      place(e.clientX, e.clientY);
      steer(e.clientX, e.clientY);
    }
    send();
  });
  addEventListener('pointermove', (e) => {
    if (stick?.id === e.pointerId) steer(e.clientX, e.clientY);
    else if (held.has(e.pointerId)) hold(e.pointerId, padAt(e.clientX, e.clientY));
    else return;
    send();
  });
  const up = (e: PointerEvent) => {
    if (stick?.id === e.pointerId) letGo();
    else if (held.has(e.pointerId)) release(e.pointerId);
    else return;
    send();
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', (e) => e.preventDefault()); // long press

  // ---- keep the browser's own zoom out of a match

  // Safari on iPhones takes two thumbs, or quick taps, for a zoom of the whole page. It ignores
  // the viewport limits and does not always honour touch-action, so the touches are taken away.
  const mine = (e: Event) => {
    if (root.hidden || !e.cancelable) return;
    if (e.target instanceof Element && e.target.closest('.pause-pad, .notes, .veil, .emotes, .training, .coach')) return; // those need their click
    e.preventDefault();
  };
  for (const type of ['touchstart', 'touchmove', 'touchend', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, mine, { passive: false, capture: true });
  }
  /** Back to the normal size, should the page be zoomed all the same. */
  const unzoom = () => {
    const view = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
    if (root.hidden || !view || (visualViewport?.scale ?? 1) < 1.02) return;
    const as = view.content;
    view.content = `${as}, minimum-scale=1, user-scalable=no`; // a changed tag makes Safari apply it again
    requestAnimationFrame(() => { view.content = as; });
  };
  visualViewport?.addEventListener('resize', () => setTimeout(unzoom, 60));
  stop.addEventListener('click', () => {
    stop.blur();
    pause();
  });

  // ---- touch or keys: whatever was used last

  const refresh = () => {
    root.hidden = !visible || !usingTouch();
    unzoom(); // tapping a text field may have zoomed in before the match
  };
  if (matchMedia('(hover: none) and (pointer: coarse)').matches) setMode(true);
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    setMode(true);
    refresh();
  }, true);
  addEventListener('keydown', (e) => {
    if (!visible || e.target instanceof HTMLInputElement) return;
    setMode(false);
    refresh();
  });

  /** Fills a button from below; 24 steps are smooth enough and save writes. */
  function fill(i: number, level: number): void {
    const x = buttons[i]!;
    const step = Math.floor(level * 24);
    if (step === x.shown) return;
    x.shown = step;
    x.fill.style.transform = `scaleY(${step / 24})`;
    x.b.classList.toggle('ready', step >= 24);
  }

  let pointed: readonly number[] = [];

  return {
    point(bits) {
      if (bits === pointed) return;
      pointed = bits;
      PADS.forEach((p, i) => buttons[i]!.b.classList.toggle('this', bits.includes(p.bit)));
      base.classList.toggle('this', bits.includes(LEFT) || bits.includes(UP));
    },
    show(on) {
      if (on === visible) return;
      visible = on;
      if (!on) {
        for (const id of [...held.keys()]) release(id);
        letGo();
        input.touch(0);
      }
      refresh();
    },
    update(s, me) {
      if (root.hidden) return;
      const f = s.fighters[me]!;
      fill(SKILL_PAD, 1 - f.skillCd / SKILL_COOLDOWN);
      fill(ULT_PAD, f.energy / ENERGY_FULL);
      // Together with the teammate next to us: now, or as soon as one of us starts.
      const mate = f.energy >= DUO_COST ? s.fighters[mateNear(s, me)] : undefined;
      const pair = canJoin(s, me) || (!!mate && mate.energy >= DUO_COST && (mate.energy >= ENERGY_FULL || f.energy >= ENERGY_FULL));
      if (pair === both) return;
      both = pair;
      buttons[ULT_PAD]!.b.classList.toggle('pair', pair);
      buttons[ULT_PAD]!.b.lastElementChild!.textContent = pair ? 'Đôi!' : PADS[ULT_PAD]!.label;
    },
  };
}
