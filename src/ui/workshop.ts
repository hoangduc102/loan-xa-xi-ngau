// The tools around an arena being built: a tray of parts on the left, a slip about whatever is
// picked at the bottom, and what to do with the arena at the top.

import type { Bench, Part } from '../bench.ts';
import { pack, tidy, tidyName, FAN, JAR, NAME_LENGTH, SLING, TRAP_NAMES, type Yard } from '../game/yard.ts';
import { drawTrapIcon } from '../render/traps.ts';
import { toWorld } from '../view.ts';
import { keep, sendYard } from '../yards.ts';
import { h, icon, ICONS, say, still } from './dom.ts';
import type { Kit } from './kit.ts';

export const SCENES = ['Đồng bánh ban ngày', 'Đồng bánh hoàng hôn', 'Đồng bánh đêm trăng', 'Chợ nổi', 'Mái nhà phố', 'Ruộng bậc thang', 'Hang kem'] as const;
const KINDS = ['Mềm', 'Mỏng', 'Khối', 'Cột'] as const;
const DEPTHS = [0, 60, 140, 700] as const;
const HINTS = [
  'Đạp lên là bật thật cao', 'Thò lên thụt xuống, rung là sắp đâm', 'Bốc khói là sắp phun lửa', 'Thổi ai đi ngang qua', 'Cứ ba giây bắn một viên bi',
  'Bấm xuống để chui, hiện ra ở cái lu kế tiếp',
] as const;
const PARTS: readonly { part: Part; name: string }[] = [
  { part: 'soft', name: 'Bục mềm' }, { part: 'solid', name: 'Bục cứng' }, ...TRAP_NAMES.map((name, part) => ({ part, name })),
];

/** One part, drawn small, for the tray. */
function paintPart(c: HTMLCanvasElement, part: Part, t: number): void {
  const g = c.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  const k = c.height / 100;
  g.translate(c.width / 2, c.height * 0.93);
  g.scale(k, k);
  if (typeof part === 'number') return drawTrapIcon(g, part, 1, t);
  const [w, d, y] = part === 'soft' ? [84, 20, -58] : [84, 58, -66];
  g.lineJoin = 'round';
  g.beginPath();
  g.roundRect(-w / 2, y, w, d, 9);
  g.fillStyle = part === 'soft' ? '#FFD9A0' : '#F3C489';
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = part === 'soft' ? '#FFB3C4' : '#BFE38A';
  g.fillRect(-w / 2, y, w, part === 'soft' ? 8 : 16);
  g.restore();
  g.strokeStyle = '#4A2A57';
  g.lineWidth = 6;
  g.stroke();
}

export interface WorkshopActions {
  test(y: Yard): void;
  back(): void;
  toast(text: string): void;
}

export function createWorkshop(kit: Kit, a: WorkshopActions) {
  let bench: Bench | null = null;
  let id: number | null = null; // place in the store, once it has one
  let saved = '';
  const tell = (why: string) => { if (why) a.toast(why); };

  /** Kept without asking: nobody should lose an arena to a wrong tap. */
  const store = (): boolean => {
    if (!bench) return true;
    const code = pack(tidy(bench.yard)!);
    if (code === saved || (id === null && !bench.canUndo)) return true; // nothing was done to it yet
    const k = keep(code, id);
    if (!k) {
      a.toast('Kho đầy rồi nên chưa cất được sân này. Gửi link cho mình để giữ lại, hoặc xóa bớt sân cũ');
      return false;
    }
    id = k.id;
    saved = code;
    return true;
  };

  // ---- top

  const name = kit.field('yard-name', 'Tên sân', () => name.input.blur(), { maxlength: String(NAME_LENGTH), enterkeyhint: 'done' });
  name.input.addEventListener('change', () => {
    if (bench) tell(bench.change({ name: tidyName(name.input.value) }));
    name.input.value = bench?.yard.name ?? '';
  });
  const small = (label: string, pic: string, run: () => void) => {
    const b = h('button', 'btn square tool', [icon(pic)], { type: 'button', 'aria-label': label, title: label });
    b.addEventListener('click', () => {
      b.blur();
      kit.click();
      run();
    });
    return b;
  };
  let warned = false; // the shed is full: leaving now would lose the arena, so that takes a second press
  const back = small('Về màn hình chính, sân được cất vào kho', ICONS.back, () => {
    if (!store() && !warned) {
      warned = true;
      return;
    }
    a.back();
  });
  const undo = small('Lùi một bước', ICONS.undo, () => bench?.undo());
  const zoom = small('Phóng to', ICONS.lens, () => {
    bench?.zoom();
    refresh();
  });
  const send = kit.button('send', '', () => {
    if (!bench) return;
    store();
    void sendYard(tidy(bench.yard)!).then(tell);
  });
  send.append(icon(ICONS.share), h('span', '', 'Gửi link'));
  send.setAttribute('aria-label', 'Gửi link sân này');
  const test = kit.button('primary', 'Đánh thử', () => {
    if (!bench) return;
    store();
    a.test(tidy(bench.yard)!);
  });
  const top = h('div', 'bench-top', [back, name.el, undo, zoom, h('span', 'gap'), send, test]);

  // ---- the tray: tap to add in the middle, or pull a part right into the arena

  let pull: { id: number; part: Part; x: number; y: number; out: boolean } | null = null;
  const cells = PARTS.map(({ part, name: label }) => {
    const c = h('canvas', '', [], { 'aria-hidden': 'true' });
    const el = h('button', 'part', [
      ...(typeof part === 'number' ? [h('span', 'no', String(part + 1))] : []), c, h('span', 'part-name', label),
    ], { type: 'button', 'aria-label': `Thêm ${label.toLowerCase()}` });
    el.addEventListener('pointerdown', (e) => {
      if (!bench || e.button) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pull = { id: e.pointerId, part, x: e.clientX, y: e.clientY, out: false };
      el.classList.add('on');
    });
    el.addEventListener('pointermove', (e) => {
      if (!bench || pull?.id !== e.pointerId) return;
      const at = toWorld(e.clientX, e.clientY);
      if (!pull.out) {
        if (Math.hypot(e.clientX - pull.x, e.clientY - pull.y) < 14) return;
        const why = bench.add(part, at.x, at.y, true);
        if (why) {
          pull = null;
          el.classList.remove('on');
          return tell(why);
        }
        pull.out = true;
      }
      bench.move(at.x, at.y);
    });
    const end = (e: PointerEvent) => {
      if (!bench || pull?.id !== e.pointerId) return;
      if (pull.out) bench.up();
      else if (e.type === 'pointerup') drop(part);
      pull = null;
      el.classList.remove('on');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', (e) => { if (e.detail === 0) drop(part); }); // by keyboard
    return { el, c, part };
  });
  /** Somewhere near the middle that is not taken yet. */
  const drop = (part: Part) => {
    if (!bench) return;
    kit.click();
    const n = bench.yard.plats.length;
    tell(bench.add(part, typeof part === 'number' ? ((bench.yard.traps.length * 170) % 700) - 300 : ((n * 260) % 1000) - 500, typeof part === 'number' ? -60 : -120 - ((n * 90) % 230), false));
  };
  const tray = h('div', 'bench-tray', cells.map((c) => c.el), { role: 'toolbar', 'aria-label': 'Khay đồ' });

  // ---- the slip about the picked part

  const about = h('p', 'bench-about', [h('b'), h('span')]);
  const depth = kit.radios('bench-depth', 'Loại bục', KINDS, (i) => tell(bench!.plat({ h: DEPTHS[i]! })));
  const drift = kit.radios('bench-drift', 'Di chuyển', ['Đứng yên', 'Qua lại', 'Lên xuống'], (i) => {
    const p = bench!.yard.plats[bench!.picked!.i]!;
    const way = p.x0 + p.x1 > 0 ? -1 : 1;
    tell(bench!.plat({ move: i === 0 ? null : i === 1 ? { dx: 240 * way, dy: 0 } : { dx: 0, dy: p.y > -120 ? -160 : 160 } }));
    refresh();
  });
  const turn = kit.button('small', 'Quay đầu', () => bench?.turn());
  const copy = kit.button('small', 'Thêm cái nữa', () => tell(bench!.copy()));
  const remove = kit.button('small', 'Bỏ đi', () => tell(bench!.remove()));
  const scene = h('b', 'scene-name');
  const step = (by: number) => {
    const b = h('button', 'btn small step', by < 0 ? '‹' : '›', { type: 'button', 'aria-label': by < 0 ? 'Cảnh trước' : 'Cảnh sau' });
    b.addEventListener('click', () => {
      b.blur();
      kit.click();
      tell(bench!.change({ scene: (bench!.yard.scene + by + SCENES.length) % SCENES.length }));
    });
    return b;
  };
  const land = h('div', 'level-block', [h('span', 'label', 'Phong cảnh'), h('div', 'scene', [step(-1), scene, step(1)])]);
  const air = kit.radios('bench-air', 'Nhảy', ['Thường', 'Bay bay'], (i) => tell(bench!.change({ float: i === 1 })));
  const floor = kit.radios('bench-floor', 'Mặt sàn', ['Nhám', 'Trơn'], (i) => tell(bench!.change({ ice: i === 1 })));
  const card = h('div', 'bench-card', [about, depth.el, drift.el, land, air.el, floor.el, h('div', 'bench-acts', [turn, copy, remove])]);

  function refresh(): void {
    if (!bench) return;
    const { picked, yard } = bench;
    const p = picked?.what === 'plat' ? yard.plats[picked.i]! : null;
    const t = picked?.what === 'trap' ? yard.traps[picked.i]! : null;
    const jars = yard.traps.filter((x) => x.kind === JAR).length;
    say(about.children[0] as HTMLElement, p ? (p.h ? 'Bục cứng' : 'Bục mềm') : t ? TRAP_NAMES[t.kind]! : 'Cả sân');
    about.children[1]!.textContent = p ? (p.h ? 'Đứng trên được, không chui qua được' : 'Nhảy xuyên từ dưới lên được, giữ xuống để rớt')
      : t ? (t.kind === JAR && jars < 2 ? 'Cần thêm một cái lu nữa mới chui được' : HINTS[t.kind]!)
      : 'Kéo đồ trong khay thả vào sân. Chạm vào món nào để chỉnh món đó';
    for (const el of [depth.el, drift.el, copy]) el.hidden = !p;
    for (const el of [land, air.el, floor.el]) el.hidden = !!picked;
    turn.hidden = !t || (t.kind !== FAN && t.kind !== SLING);
    remove.hidden = !picked;
    if (p) {
      depth.set(Math.max(0, DEPTHS.indexOf(p.h as 0)));
      drift.set(p.move?.dx ? 1 : p.move?.dy ? 2 : 0);
    }
    say(scene, SCENES[yard.scene]!);
    air.set(yard.float ? 1 : 0);
    floor.set(yard.ice ? 1 : 0);
    undo.disabled = !bench.canUndo;
    zoom.setAttribute('aria-pressed', String(bench.close));
    name.fill(yard.name);
  }

  // ---- the arena itself takes every other touch

  const area = h('div', 'bench-area');
  let finger = -1;
  area.addEventListener('pointerdown', (e) => {
    if (!bench || finger >= 0 || e.button) return;
    (document.activeElement as HTMLElement | null)?.blur();
    finger = e.pointerId;
    area.setPointerCapture(finger);
    const at = toWorld(e.clientX, e.clientY);
    bench.down(at.x, at.y, (e.pointerType === 'mouse' ? 13 : 24) * at.px);
  });
  area.addEventListener('pointermove', (e) => {
    if (!bench || e.pointerId !== finger) return;
    const at = toWorld(e.clientX, e.clientY);
    bench.move(at.x, at.y);
  });
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    bench?.up();
  };
  area.addEventListener('pointerup', lift);
  area.addEventListener('pointercancel', lift);
  area.addEventListener('dblclick', (e) => e.preventDefault());
  // Safari zooms the page on quick taps and pinches whatever touch-action says.
  for (const type of ['touchstart', 'touchmove', 'touchend', 'gesturestart']) area.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  const el = h('main', 'bench', [area, top, tray, card]);

  /** The tools' sizes, so the arena can be shown in what is left. */
  const measure = () => {
    if (!bench) return;
    const box = (e: Element) => e.getBoundingClientRect();
    const upright = innerHeight > innerWidth;
    const pic = document.querySelector('#game')!.getBoundingClientRect();
    bench.inset = upright
      ? { l: 6, r: 6, t: Math.max(0, box(top).bottom - pic.top), b: Math.max(0, pic.bottom - box(tray).top) }
      : { l: box(tray).right, r: 8, t: Math.max(0, box(top).bottom - pic.top), b: Math.max(0, pic.bottom - box(card).top) };
  };
  const sizes = new ResizeObserver((list) => {
    for (const { target, contentRect: r } of list) {
      if (!(target instanceof HTMLCanvasElement) || !r.width) continue;
      target.width = Math.round(r.width * Math.min(2, devicePixelRatio));
      target.height = Math.round(r.height * Math.min(2, devicePixelRatio));
    }
    paint(0);
    measure();
  });
  for (const e of [top, tray, card, ...cells.map((c) => c.c)]) sizes.observe(e);
  const paint = (t: number) => { for (const c of cells) if (c.c.width > 2) paintPart(c.c, c.part, t); };

  return {
    el,
    open(b: Bench, at: number | null) {
      bench = b;
      id = at;
      warned = false;
      saved = at === null ? '' : pack(tidy(b.yard)!);
      b.changed = refresh;
      refresh();
      requestAnimationFrame(measure);
    },
    close() { bench = null; },
    get id() { return id; },
    measure,
    frame(t: number) { if (!still.matches && Math.floor(t * 20) % 2 === 0) paint(t); },
    /** True when the key was for the workbench. */
    key(e: KeyboardEvent): boolean {
      if (!bench || e.target instanceof HTMLInputElement) return false;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') bench.undo();
      else if (e.ctrlKey || e.metaKey || e.altKey) return false;
      else if (e.code === 'Delete' || e.code === 'Backspace') tell(bench.remove());
      else if (e.code === 'KeyD' && bench.picked?.what === 'plat') tell(bench.copy());
      else return false;
      return true;
    },
  };
}
