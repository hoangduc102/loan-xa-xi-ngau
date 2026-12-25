// The shed: all arenas built or received on this machine, and three to start with.

import { pack, TRAP_NAMES, unpack, type Yard } from '../game/yard.ts';
import { drawTrapIcon } from '../render/traps.ts';
import { forget, kept, SAMPLES, sendYard } from '../yards.ts';
import { h, sign } from './dom.ts';
import type { Kit } from './kit.ts';
import { SCENES } from './workshop.ts';

const SKY = ['#CDEBF6', '#FFD3BC', '#8C93D6', '#FFE9C9', '#D9BFE8', '#DDF3E0', '#E6DCF9'] as const;
const GROUND = ['#A9D66C', '#E9B66F', '#7E7BC4', '#C98550', '#E9785C', '#9ACB63', '#B99BE8'] as const;

/** A small plan of an arena. */
export function paintYard(c: HTMLCanvasElement, y: Yard): void {
  const g = c.getContext('2d')!;
  const { width: w, height: hh } = c;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = SKY[y.scene]!;
  g.fillRect(0, 0, w, hh);
  const k = Math.min(w / 1960, hh / 860);
  g.translate(w / 2, hh * 0.62);
  g.scale(k, k);
  g.lineJoin = 'round';
  g.strokeStyle = '#4A2A57';
  g.lineWidth = 13;
  for (const p of y.plats) {
    if (p.move) {
      g.globalAlpha = 0.35;
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(p.x0 + p.move.dx, p.y + p.move.dy, p.x1 - p.x0, 34, 14);
      g.fill();
      g.globalAlpha = 1;
    }
    g.beginPath();
    g.roundRect(p.x0, p.y, p.x1 - p.x0, p.h || 34, 16);
    g.fillStyle = p.h ? GROUND[y.scene]! : '#FFE08A';
    g.fill();
    g.stroke();
  }
  for (const t of y.traps) {
    const p = y.plats[t.on]!;
    g.save();
    g.translate(p.x0 + t.x, p.y);
    g.scale(1.35, 1.35);
    drawTrapIcon(g, t.kind, t.dir, 0);
    g.restore();
  }
}

/** "8 bục, 3 bẫy", or what makes it special. */
function words(y: Yard): string {
  const kinds = [...new Set(y.traps.map((t) => t.kind))].map((k) => TRAP_NAMES[k]!.toLowerCase());
  return `${SCENES[y.scene]}, ${y.plats.length} bục${kinds.length ? `, có ${kinds.slice(0, 3).join(', ')}${kinds.length > 3 ? '…' : ''}` : ''}`;
}

export interface YardActions {
  play(code: string): void;
  /** `id` null: a copy, which becomes one of ours when it is kept. */
  edit(y: Yard | null, id: number | null): void;
  toast(text: string): void;
}

export function createYards(kit: Kit, a: YardActions, close: () => void) {
  const list = h('div', 'yards');
  let sure = -1; // the arena whose bin was pressed once

  const row = (y: Yard, id: number | null): HTMLElement => {
    const c = h('canvas', '', [], { width: '236', height: '124', 'aria-hidden': 'true' });
    paintYard(c, y);
    const code = pack(y);
    const say = (text: string) => { if (text) a.toast(text); };
    const bin = id === null ? null : kit.button(`small${sure === id ? ' sure' : ''}`, sure === id ? 'Xóa thật?' : 'Xóa', () => {
      if (sure === id) forget(id);
      sure = sure === id ? -1 : id;
      refresh();
    });
    return h('div', 'yard ticket', [
      c,
      h('div', 'yard-text', [h('b', '', y.name), h('span', 'note', id === null ? `Mẫu có sẵn. ${words(y)}` : words(y))]),
      h('div', 'yard-acts', [
        kit.button('small go-in', 'Đánh', () => a.play(code)), kit.button('small', id === null ? 'Lấy về sửa' : 'Sửa', () => a.edit(y, id)),
        kit.button('small', 'Gửi link', () => void sendYard(y).then(say)), ...(bin ? [bin] : []),
      ]),
    ]);
  };
  function refresh(): void {
    list.replaceChildren(...kept().map((k) => row(unpack(k.code)!, k.id)), ...SAMPLES.map((y) => row(y, null)));
  }

  const el = h('div', 'veil', [h('div', 'dialog yards-dialog', [
    h('h2', 'sr', 'Sân nhà mình', { id: 'yards-title' }),
    sign(['Sân nhà mình']),
    h('p', 'hint', 'Tự kéo bục, đặt bẫy rồi gửi link cho bạn bè. Sân nằm trong link, mở ra là đánh được.'),
    list,
    h('div', 'stack duo', [
      kit.button('primary', 'Xây sân mới', () => a.edit(null, null)),
      kit.button('', 'Đóng', close),
    ]),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'yards-title' })]);
  return {
    el,
    refresh() {
      sure = -1;
      refresh();
    },
  };
}

/** Shown when the page was opened with somebody's arena in the link. */
export function createGift(kit: Kit, a: { play(y: Yard): void; keep(y: Yard): void }) {
  const c = h('canvas', '', [], { width: '760', height: '360', 'aria-hidden': 'true' });
  const name = h('b', 'gift-name');
  const note = h('span', 'note');
  let yard: Yard | null = null;
  const done = (run: (y: Yard) => void) => {
    el.hidden = true;
    if (yard) run(yard);
  };
  const el = h('div', 'veil', [h('div', 'dialog gift-dialog', [
    h('h2', 'sr', 'Có người gửi sân cho bạn', { id: 'gift-title' }),
    sign(['Sân bạn gửi']),
    h('div', 'ticket', [c, name, note]),
    h('div', 'stack', [
      kit.button('primary', 'Vào đánh thử', () => done(a.play)),
      kit.button('', 'Cất vào kho, đánh sau', () => done(a.keep)),
    ]),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gift-title' })]);
  el.hidden = true;
  return {
    el,
    open(y: Yard) {
      yard = y;
      paintYard(c, y);
      name.textContent = y.name;
      note.textContent = words(y);
      el.hidden = false;
      el.querySelector<HTMLElement>('.primary')!.focus({ preventScroll: true });
    },
  };
}
