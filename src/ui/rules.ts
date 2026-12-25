// House rules: how many lives, how many crates, surprises or not, and where.

import { MAPS, YARD } from '../game/maps.ts';
import { pack, unpack } from '../game/yard.ts';
import { DEFAULT_OPTIONS, type Options } from '../net/types.ts';
import { kept, SAMPLES } from '../yards.ts';
import { h, sign } from './dom.ts';
import type { Kit } from './kit.ts';

const LIVES = [1, 3, 5] as const;
const CRATES = ['Không', 'Vừa', 'Ngập sân'] as const;

/** Only what is not usual gets mentioned. */
export function rulesInWords(o: Options): string {
  const odd = [
    ...(o.lives !== DEFAULT_OPTIONS.lives ? [`${o.lives} mạng`] : []),
    ...(o.crates !== DEFAULT_OPTIONS.crates ? [o.crates ? 'hòm ngập sân' : 'không hòm'] : []),
    ...(!o.events ? ['không bất ngờ'] : []),
    ...(o.map === YARD ? [unpack(o.yard)?.name ?? 'Sân tự xây'] : o.map >= 0 ? [MAPS[o.map]!.name] : []),
  ];
  return odd.length ? odd.join(', ') : 'Như thường lệ';
}

/** The controls themselves, for the dialog here and for the host's room. */
export function ruleControls(kit: Kit, id: string, get: () => Options, set: (o: Options) => void) {
  const change = (part: Partial<Options>) => set({ ...get(), ...part });
  const lives = kit.radios(`${id}-lives`, 'Số mạng', LIVES.map(String), (i) => change({ lives: LIVES[i]! }));
  const crates = kit.radios(`${id}-crates`, 'Hòm quà', CRATES, (i) => change({ crates: i as Options['crates'] }));
  const events = kit.radios(`${id}-events`, 'Chuyện bất ngờ', ['Có', 'Không'], (i) => change({ events: i === 0 }));
  /** Everything in the shed, and an arena somebody else brought along. */
  const own = () => {
    const codes = [...kept().map((k) => k.code), ...SAMPLES.map(pack)];
    const { yard } = get();
    return yard && !codes.includes(yard) ? [yard, ...codes] : codes;
  };
  const places = kit.radios(`${id}-map`, 'Đánh ở đâu', ['Bốc thăm', ...MAPS.map((m) => m.name), 'Sân tự xây'], (i) => {
    if (i - 1 < YARD) change({ map: i - 1, yard: '' });
    else change({ map: YARD, yard: own()[0]! });
    showOwn();
  });
  places.el.classList.add('places');
  const shelf = h('div', 'levels shelf', [], { role: 'group', 'aria-label': 'Sân tự xây' });
  places.el.append(shelf);
  const showOwn = () => {
    const o = get();
    shelf.hidden = o.map !== YARD;
    if (shelf.hidden) return;
    shelf.replaceChildren(...own().map((code) => {
      const b = h('button', 'level', unpack(code)!.name, { type: 'button', 'aria-pressed': String(code === o.yard) });
      b.addEventListener('click', () => {
        kit.click();
        change({ map: YARD, yard: code });
        showOwn();
      });
      return b;
    }));
  };
  return {
    els: [lives.el, crates.el, events.el, places.el],
    refresh() {
      const o = get();
      lives.set(LIVES.indexOf(o.lives));
      crates.set(o.crates);
      events.set(o.events ? 0 : 1);
      places.set(o.map + 1);
      showOwn();
    },
  };
}

export function createRules(kit: Kit, get: () => Options, set: (o: Options) => void, close: () => void) {
  const controls = ruleControls(kit, 'rules', get, set);
  const el = h('div', 'veil', [h('div', 'dialog rules-dialog', [
    h('h2', 'sr', 'Luật chơi', { id: 'rules-title' }),
    sign(['Luật chơi']),
    h('div', 'choices', controls.els),
    h('p', 'hint', 'Chuyện bất ngờ: lâu lâu nhà cái gieo xí ngầu, ra trâu chạy, gió lốc, cúp điện, sàn trơn, mưa hòm hoặc nạp ulti cho cả bàn.'),
    h('div', 'stack', [
      kit.button('primary', 'Xong', close),
      kit.button('', 'Như thường lệ', () => {
        set({ ...DEFAULT_OPTIONS });
        controls.refresh();
      }),
    ]),
  ], { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rules-title' })]);
  return { el, refresh: controls.refresh };
}
