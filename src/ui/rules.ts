// House rules: how many lives, how many crates, surprises or not, and where.

import { MAPS } from '../game/maps.ts';
import { DEFAULT_OPTIONS, type Options } from '../net/types.ts';
import { h, sign } from './dom.ts';
import type { Kit } from './kit.ts';

const LIVES = [1, 3, 5] as const;
const CRATES = ['Không có', 'Vừa vừa', 'Ngập sân'] as const;

/** Only what is not usual gets mentioned. */
export function rulesInWords(o: Options): string {
  const odd = [
    ...(o.lives !== DEFAULT_OPTIONS.lives ? [`${o.lives} mạng`] : []),
    ...(o.crates !== DEFAULT_OPTIONS.crates ? [o.crates ? 'hòm ngập sân' : 'không hòm'] : []),
    ...(!o.events ? ['không bất ngờ'] : []),
    ...(o.map >= 0 ? [MAPS[o.map]!.name] : []),
  ];
  return odd.length ? odd.join(', ') : 'Như thường lệ';
}

/** The controls themselves, for the dialog here and for the host's room. */
export function ruleControls(kit: Kit, id: string, get: () => Options, set: (o: Options) => void) {
  const change = (part: Partial<Options>) => set({ ...get(), ...part });
  const lives = kit.radios(`${id}-lives`, 'Số mạng', LIVES.map(String), (i) => change({ lives: LIVES[i]! }));
  const crates = kit.radios(`${id}-crates`, 'Hòm quà', CRATES, (i) => change({ crates: i as Options['crates'] }));
  const events = kit.radios(`${id}-events`, 'Chuyện bất ngờ', ['Có', 'Không'], (i) => change({ events: i === 0 }));
  const places = kit.radios(`${id}-map`, 'Đánh ở đâu', ['Bốc thăm', ...MAPS.map((m) => m.name)], (i) => change({ map: i - 1 }));
  places.el.classList.add('places');
  return {
    els: [lives.el, crates.el, events.el, places.el],
    refresh() {
      const o = get();
      lives.set(LIVES.indexOf(o.lives));
      crates.set(o.crates);
      events.set(o.events ? 0 : 1);
      places.set(o.map + 1);
    },
  };
}

export function createRules(kit: Kit, get: () => Options, set: (o: Options) => void, close: () => void) {
  const controls = ruleControls(kit, 'rules', get, set);
  const el = h('div', 'veil', [h('div', 'dialog rules-dialog', [
    h('h2', 'sr', 'Luật chơi', { id: 'rules-title' }),
    sign(['Luật chơi']),
    h('div', 'choices', controls.els),
    h('p', 'hint', 'Chuyện bất ngờ là đàn trâu chạy ngang, gió lốc, mưa hòm và cúp điện.'),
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
