// The workbench: an arena being built, shown by the same renderer as a match, so what you see is
// what you will fight on. This file knows what a drag means; the buttons around it are ui/workshop.ts.

import { YARD } from './game/maps.ts';
import { createState, layGround, trapAt } from './game/sim.ts';
import type { Plat, State } from './game/types.ts';
import {
  BOX, FAN, GRID, MAX_PLATS, MAX_TRAPS, SLING, SOFT, SOLID, tidy, tidyPlat, TRAP_HALF, type Trap, type Yard,
} from './game/yard.ts';
import { TICK, type Play } from './play.ts';
import { C, type Camera } from './render/contracts.ts';

type Drag =
  | { do: 'plat'; dx: number; dy: number } // the grip, relative to the upper left corner
  | { do: 'left' | 'right' | 'goal' | 'trap' }
  | { do: 'pan'; x: number; y: number };

export type Picked = { what: 'plat' | 'trap'; i: number } | null;
/** What lies in the tray: a soft or a solid platform, or gadget 0 to 5. */
export type Part = 'soft' | 'solid' | number;

/** CSS pixels taken by the tools around the arena. */
export interface Inset { l: number; t: number; r: number; b: number }

const snap = (v: number) => Math.round(v / GRID) * GRID || 0;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const put = <T>(list: readonly T[], i: number, v: T): T[] => list.map((o, n) => (n === i ? v : o));
const gripY = (p: { y: number; h: number }) => p.y + (p.h ? Math.min(p.h, 70) / 2 : 12);

export class Bench implements Play {
  readonly state: State;
  readonly me = -1;
  readonly pal = -1;
  readonly who = [];
  readonly beforeX = [];
  readonly beforeY = [];
  readonly slipX = null;
  readonly slipY = null;
  readonly alpha = 1;
  yard: Yard;
  picked: Picked = null;
  close = false; // zoomed in
  inset: Inset = { l: 0, t: 0, r: 0, b: 0 };
  /** Called whenever the tools have something new to show. */
  changed: () => void = () => {};
  private readonly past: Yard[] = [];
  private drag: Drag | null = null;
  private before: Yard | null = null; // as it was when the finger went down
  private still: { x: number; y: number; r: number } | null = null; // a tap that trembles is not a drag yet
  private look = { x: 0, y: -80 };

  constructor(yard: Yard) {
    this.yard = yard;
    this.state = createState([], 1, YARD, undefined, yard);
  }

  get sure(): State { return this.state; }
  get canUndo(): boolean { return this.past.length > 0; }

  /** Time only passes for the gadgets: platforms wait where they were put. */
  frame(dt: number): void {
    this.state.tick += Math.max(1, Math.round(dt / TICK));
  }

  // ---------------------------------------------------------------- changing it

  private set(y: Yard): void {
    this.yard = this.state.yard = y;
    this.state.plats = layGround(YARD, y);
    this.state.trapT = y.traps.map(() => 0);
    if (this.picked && !(this.picked.what === 'plat' ? y.plats : y.traps)[this.picked.i]) this.picked = null;
  }

  /** One step the player can take back. Returns why not, or nothing. */
  change(part: Partial<Yard>): string {
    const next = { ...this.yard, ...part };
    if (!tidy(next)) return 'Phải còn ít nhất một bục cứng để đứng';
    this.past.push(this.yard);
    if (this.past.length > 60) this.past.shift();
    this.set(next);
    this.changed();
    return '';
  }

  undo(): void {
    const last = this.past.pop();
    if (!last) return;
    this.set(last);
    this.changed();
  }

  plat(part: { h?: number; move?: { dx: number; dy: number } | null }): string {
    const i = this.picked!.i;
    const { move, ...old } = this.yard.plats[i]!;
    const way = part.move === undefined ? move : part.move;
    return this.change({ plats: put(this.yard.plats, i, tidyPlat({ ...old, h: part.h ?? old.h, ...(way ? { move: way } : {}) })), traps: this.fitted(i) });
  }

  /** Gadgets of platform i pulled back onto it. */
  private fitted(i: number, plats = this.yard.plats): Trap[] {
    const wide = plats[i]!.x1 - plats[i]!.x0;
    return this.yard.traps.map((t) => (t.on === i ? { ...t, x: clamp(t.x, TRAP_HALF + 10, wide - TRAP_HALF - 10) } : t));
  }

  turn(): void {
    const i = this.picked!.i;
    this.change({ traps: put(this.yard.traps, i, { ...this.yard.traps[i]!, dir: -this.yard.traps[i]!.dir }) });
  }

  remove(): string {
    const { picked, yard } = this;
    if (!picked) return '';
    if (picked.what === 'trap') return this.change({ traps: yard.traps.filter((_, i) => i !== picked.i) });
    return this.change({
      plats: yard.plats.filter((_, i) => i !== picked.i),
      traps: yard.traps.filter((t) => t.on !== picked.i).map((t) => ({ ...t, on: t.on > picked.i ? t.on - 1 : t.on })),
    });
  }

  copy(): string {
    const p = this.yard.plats[this.picked!.i]!;
    if (this.yard.plats.length >= MAX_PLATS) return `Tối đa ${MAX_PLATS} bục thôi`;
    const step = p.x1 + (p.x1 - p.x0) + 40 <= BOX.x ? p.x1 - p.x0 + 40 : p.x0 - (p.x1 - p.x0) - 40 - p.x0;
    this.change({ plats: [...this.yard.plats, tidyPlat({ ...p, x0: p.x0 + step, x1: p.x1 + step })] });
    this.picked = { what: 'plat', i: this.yard.plats.length - 1 };
    this.changed();
    return '';
  }

  /** Puts a new part down at (x, y), with the finger still on it when `held`. Returns why not, or nothing. */
  add(part: Part, x: number, y: number, held: boolean): string {
    const { yard } = this;
    const was = yard;
    if (typeof part === 'number') {
      if (yard.traps.length >= MAX_TRAPS) return `Tối đa ${MAX_TRAPS} món bẫy thôi`;
      const on = this.under(x, y);
      this.change({ traps: [...yard.traps, { kind: part, on, x: 100, dir: x > 0 ? -1 : 1 }] });
      this.picked = { what: 'trap', i: this.yard.traps.length - 1 };
      this.slide(x, y);
    } else {
      if (yard.plats.length >= MAX_PLATS) return `Tối đa ${MAX_PLATS} bục thôi`;
      const wide = part === 'soft' ? 220 : 360;
      this.change({ plats: [...yard.plats, tidyPlat({ x0: x - wide / 2, x1: x + wide / 2, y, h: part === 'soft' ? 0 : 140 })] });
      this.picked = { what: 'plat', i: this.yard.plats.length - 1 };
    }
    if (held) {
      this.before = was;
      this.still = null;
      this.past.pop(); // up() books the whole move as one step
      this.drag = typeof part === 'number' ? { do: 'trap' } : { do: 'plat', dx: part === 'soft' ? 110 : 180, dy: 0 };
    }
    this.changed();
    return '';
  }

  /** The platform a gadget at (x, y) would fall onto; the nearest one if there is none below. */
  private under(x: number, y: number): number {
    let best = 0;
    let near = Infinity;
    this.yard.plats.forEach((p, i) => {
      const side = Math.max(0, p.x0 + TRAP_HALF - x, x - p.x1 + TRAP_HALF);
      const gap = p.y - y;
      const cost = side * 3 + (gap >= -30 ? Math.abs(gap) : -gap * 2.5);
      if (cost < near) {
        near = cost;
        best = i;
      }
    });
    return best;
  }

  /** Moves the picked gadget to (x, y), onto another platform if that is closer. */
  private slide(x: number, y: number): void {
    const i = this.picked!.i;
    const on = this.under(x, y);
    const p = this.yard.plats[on]!;
    const at = clamp(snap(x - p.x0), TRAP_HALF + 10, p.x1 - p.x0 - TRAP_HALF - 10);
    this.set({ ...this.yard, traps: put(this.yard.traps, i, { ...this.yard.traps[i]!, on, x: snap(at) }) });
  }

  // ---------------------------------------------------------------- the finger

  /** `near`: how far off a touch may be, in units. */
  down(x: number, y: number, near: number): void {
    this.before = this.yard;
    this.drag = this.grab(x, y, near);
    this.still = { x, y, r: near * 0.3 };
    this.changed();
  }

  private grab(x: number, y: number, near: number): Drag {
    const { plats, traps } = this.yard;
    const touches = (gx: number, gy: number, r = near) => Math.abs(gx - x) < r && Math.abs(gy - y) < r;
    if (this.picked?.what === 'plat') {
      const p = plats[this.picked.i]!;
      // Ends first, unless the platform is so small that they would leave nothing to hold it by.
      const r = Math.min(near, (p.x1 - p.x0) / 3.2);
      if (p.move && touches((p.x0 + p.x1) / 2 + p.move.dx, gripY(p) + p.move.dy)) return { do: 'goal' };
      if (Math.abs(gripY(p) - y) < near * 1.3) {
        if (x > p.x0 - near * 1.2 && x < p.x0 + r) return { do: 'left' };
        if (x < p.x1 + near * 1.2 && x > p.x1 - r) return { do: 'right' };
      }
    }
    for (let i = traps.length - 1; i >= 0; i--) {
      const at = trapAt(this.state, i);
      if (Math.abs(at.x - x) > Math.max(34, near * 0.8) || y < at.y - 84 || y > at.y + 6) continue;
      this.picked = { what: 'trap', i };
      return { do: 'trap' };
    }
    let best = -1;
    let least = near * 0.8;
    plats.forEach((p, i) => {
      const off = Math.max(p.x0 - x, x - p.x1, p.y - y, y - p.y - Math.max(p.h, 26));
      if (off >= least) return;
      least = Math.max(0, off);
      best = i;
    });
    if (best < 0) {
      this.picked = null;
      return { do: 'pan', x, y };
    }
    this.picked = { what: 'plat', i: best };
    return { do: 'plat', dx: x - plats[best]!.x0, dy: y - plats[best]!.y };
  }

  move(x: number, y: number): void {
    const { drag, picked, yard, still } = this;
    if (!drag || (still && Math.hypot(x - still.x, y - still.y) < still.r)) return;
    this.still = null;
    if (drag.do === 'pan') {
      if (!this.close) return;
      this.look.x = clamp(this.look.x + drag.x - x, -BOX.x, BOX.x);
      this.look.y = clamp(this.look.y + drag.y - y, BOX.top, BOX.bottom);
      return;
    }
    if (!picked) return;
    if (drag.do === 'trap') return this.slide(x, y);
    const i = picked.i;
    const p = yard.plats[i]!;
    const least = p.h ? SOLID.least : SOFT.least;
    const most = p.h ? SOLID.most : SOFT.most;
    const next = { ...p };
    let traps = yard.traps;
    switch (drag.do) {
      case 'plat': {
        const wide = p.x1 - p.x0;
        next.x0 = clamp(snap(x - drag.dx), -BOX.x, BOX.x - wide);
        next.x1 = next.x0 + wide;
        next.y = snap(y - drag.dy);
        break;
      }
      case 'left': next.x0 = clamp(snap(x), Math.max(-BOX.x, p.x1 - most), p.x1 - least); break;
      case 'right': next.x1 = clamp(snap(x), p.x0 + least, Math.min(BOX.x, p.x0 + most)); break;
      case 'goal': {
        const [dx, dy] = [snap(x - (p.x0 + p.x1) / 2), snap(y - gripY(p))];
        // One way only, whichever the finger went further; never quite back to where it started.
        const side = Math.abs(dx) > Math.abs(dy);
        next.move = { dx: side ? dx || GRID : 0, dy: side ? 0 : dy || GRID, period: 0 };
        break;
      }
    }
    const plats = put(yard.plats, i, tidyPlat(next));
    if (drag.do === 'left') {
      const by = plats[i]!.x0 - p.x0; // gadgets stay where they are in the world
      traps = traps.map((t) => (t.on === i ? { ...t, x: t.x - by } : t));
    }
    this.set({ ...yard, plats, traps });
    if (drag.do === 'left' || drag.do === 'right') this.set({ ...this.yard, traps: this.fitted(i, plats) });
  }

  up(): void {
    if (this.before && this.before !== this.yard) this.past.push(this.before);
    this.before = null;
    this.drag = null;
    this.changed();
  }

  // ---------------------------------------------------------------- showing it

  /** Where the camera has to be, for a picture of w x h CSS pixels. The arena fills what the tools leave free. */
  camera(w: number, h: number): Camera {
    const { l, t, r, b } = this.inset;
    const [wide, tall] = [Math.max(80, w - l - r), Math.max(80, h - t - b)];
    let u = Math.min(wide / (BOX.x * 2 + 60), tall / (BOX.bottom - BOX.top + 230)); // CSS pixels per unit
    let [x, y] = [0, (BOX.top + BOX.bottom) / 2 - 20];
    if (this.close) {
      u *= 2;
      const [fx, fy] = [Math.max(0, BOX.x + 60 - wide / u / 2), Math.max(0, (BOX.bottom - BOX.top + 260 - tall / u) / 2)];
      this.look.x = clamp(this.look.x, -fx, fx);
      this.look.y = clamp(this.look.y, y - fy, y + fy);
      ({ x, y } = this.look);
    }
    return { x: x - (l + wide / 2 - w / 2) / u, y: y - (t + tall / 2 - h / 2) / u, zoom: (u * 720) / h };
  }

  zoom(): void {
    this.close = !this.close;
    const { picked } = this;
    if (!this.close) return;
    if (picked?.what === 'trap') this.look = { ...trapAt(this.state, picked.i) };
    else if (picked) {
      const p = this.yard.plats[picked.i]!;
      this.look = { x: (p.x0 + p.x1) / 2, y: p.y };
    }
  }

  /** Grips and guides, in world units over everything else. `px`: units per CSS pixel. */
  readonly overlay = (g: CanvasRenderingContext2D, px: number): void => {
    g.lineJoin = g.lineCap = 'round';
    // The lot.
    g.setLineDash([10 * px, 9 * px]);
    g.strokeStyle = 'rgba(74, 42, 87, .32)';
    g.lineWidth = 2 * px;
    g.strokeRect(-BOX.x - 8, BOX.top - 8, BOX.x * 2 + 16, BOX.bottom - BOX.top + 40);
    this.yard.plats.forEach((p, i) => {
      if (!p.move) return;
      const mine = this.picked?.what === 'plat' && this.picked.i === i;
      const { dx, dy } = p.move;
      const [x, y] = [(p.x0 + p.x1) / 2, gripY(p)];
      // Where it drifts to.
      g.setLineDash([7 * px, 7 * px]);
      g.strokeStyle = mine ? C.red : 'rgba(74, 42, 87, .5)';
      g.lineWidth = (mine ? 3 : 2) * px;
      g.beginPath();
      g.roundRect(p.x0 + dx, p.y + dy, p.x1 - p.x0, p.h ? Math.min(p.h, 70) : 26, 10);
      g.moveTo(x, y);
      g.lineTo(x + dx, y + dy);
      g.stroke();
      if (mine) grip(g, x + dx, y + dy, px, C.red, dx ? 'side' : 'up');
    });
    g.setLineDash([]);
    const { picked } = this;
    if (!picked) return;
    if (picked.what === 'plat') {
      const p = this.state.plats[picked.i] as Plat;
      g.strokeStyle = C.red;
      g.lineWidth = 4 * px;
      g.beginPath();
      g.roundRect(p.x0 - 5 * px, p.y - 5 * px, p.x1 - p.x0 + 10 * px, Math.min(p.h || 26, 160) + 10 * px, 12);
      g.stroke();
      grip(g, p.x0, gripY(p), px, C.mung, 'side');
      grip(g, p.x1, gripY(p), px, C.mung, 'side');
      return;
    }
    const at = trapAt(this.state, picked.i);
    const t = this.yard.traps[picked.i]!;
    g.strokeStyle = C.red;
    g.lineWidth = 4 * px;
    g.beginPath();
    g.roundRect(at.x - 42, at.y - 88, 84, 94, 12);
    g.stroke();
    if (t.kind !== FAN && t.kind !== SLING) return;
    g.beginPath();
    g.moveTo(at.x + 54 * t.dir, at.y - 58);
    g.lineTo(at.x + 80 * t.dir, at.y - 42);
    g.lineTo(at.x + 54 * t.dir, at.y - 26);
    g.closePath();
    g.fillStyle = C.red;
    g.fill();
  };
}

function grip(g: CanvasRenderingContext2D, x: number, y: number, px: number, color: string, way: 'side' | 'up'): void {
  const r = 12 * px;
  g.setLineDash([]);
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3 * px;
  g.stroke();
  g.beginPath();
  for (const s of [-1, 1]) {
    const [a, b] = [s * r * 0.55, s * r * 0.2];
    if (way === 'side') {
      g.moveTo(x + b, y - r * 0.35);
      g.lineTo(x + a, y);
      g.lineTo(x + b, y + r * 0.35);
    } else {
      g.moveTo(x - r * 0.35, y + b);
      g.lineTo(x, y + a);
      g.lineTo(x + r * 0.35, y + b);
    }
  }
  g.lineWidth = 2.4 * px;
  g.stroke();
}
