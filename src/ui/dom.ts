// Building blocks of the DOM screens: element helpers, icons, dancing letters and sugar cubes.

import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/baloo-2/vietnamese-700.css';
import '@fontsource/baloo-2/vietnamese-800.css';
import '@fontsource/cherry-bomb-one/latin-400.css';
import '@fontsource/cherry-bomb-one/vietnamese-400.css';
import '@fontsource/coiny/latin-400.css';
import '@fontsource/coiny/vietnamese-400.css';
import '../fonts/dd.css';

import { BUN, CHILI, HAMMER, type CharId } from '../game/types.ts';
import { C } from '../render/contracts.ts';

export const LEVELS = ['Dễ', 'Vừa', 'Khó'] as const;

/** 2v2 sides, by team number. */
export const TEAMS = [{ name: 'Đội hồng', fill: C.pink }, { name: 'Đội xanh', fill: C.sky }] as const;

/** Tile colour behind each portrait. */
export const TINT: Record<CharId, string> = {
  li: '#FFC79A', na: '#C9EBA9', meo: '#FFE996', vit: '#BDEAF7',
  mon: '#FFB9BF', bot: '#DCC8F7', ma: '#FFD3E3', mi: '#FFDDA6',
  ngo: '#E9D3F2', coc: '#D3E8B0', rong: '#BFE9DC', cua: '#FFC3A0', roi: '#FFE08A', ship: '#BFE6C4', phin: '#E6CDB4', chuon: '#CFE8F7', hoang: '#CDEB9A',
};

export const DIRS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
};

export const still = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- small DOM helpers

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, cls = '', kids: string | readonly Node[] = [], attrs: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (typeof kids === 'string') e.textContent = kids;
  else e.append(...kids);
  for (const k in attrs) e.setAttribute(k, attrs[k]!);
  return e;
}

/** Sets a text only when it changed: most of this runs every frame. */
export function say(e: HTMLElement, text: string): void {
  if (e.textContent !== text) e.textContent = text;
}

/** Trusted, constant markup only. */
export function icon(body: string, cls = 'icon'): Element {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
  return t.content.firstElementChild!;
}

const INK = `stroke="${C.ink}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const WAFER = '#8A5A1C'; // the brown of a well-baked biscuit
export const ICONS = {
  [HAMMER]: `<path d="M22 24L36 43" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
    <path d="M22 24L36 43" fill="none" stroke="${C.cream}" stroke-width="3.500" stroke-linecap="round"/>
    <circle cx="19" cy="18" r="14" fill="${C.pink}" ${INK}/>
    <path d="M19 18c0-3 4.500-3 4.500 1c0 5-9.500 5-9.500-1.500c0-7 13-8 14.500 0" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>`,
  [CHILI]: `<path d="M31 14c6 3 6.500 10 1 16.500C26 38 15 42 5 41c9-3.500 12-8 14-15c1.700-6 5.500-14 12-12Z" fill="${C.red}" ${INK}/>
    <path d="M22 17c2.500-5 9-7 14-2.500c2 1.800 1.500 5-.500 5.500c-4.500 1-9-3-13.500-3Z" fill="${C.pandan}" ${INK}/>
    <path d="M32 12c0-4 2-6.500 6-7" fill="none" ${INK}/>`,
  [BUN]: `<path d="M4.500 32C4.500 18 13 9.500 24 9.500S43.500 18 43.500 32c0 5.500-6 8-19.500 8S4.500 37.500 4.500 32Z" fill="#fff" ${INK}/>
    <path d="M24 10c-1 5-4 8-8.500 9.500M24 10c1 5 4 8 8.500 9.500M24 11v9" fill="none" ${INK}/>
    <path d="M11 31h4M33 31h4" stroke="${C.pink}" stroke-width="5" stroke-linecap="round"/>`,
  back: `<path d="M29 9L14 24l15 15" fill="none" stroke="${WAFER}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>`,
  undo: `<path d="M17 8L7 18l10 10M8 18h20a11 11 0 0 1 0 22H16" fill="none" stroke="${WAFER}" stroke-width="6.500" stroke-linejoin="round" stroke-linecap="round"/>`,
  lens: `<path d="M30 30L42 42" stroke="${WAFER}" stroke-width="8" stroke-linecap="round"/><circle cx="20" cy="20" r="14" fill="#CDEEF9" stroke="${WAFER}" stroke-width="4"/>
    <path d="M20 14v12M14 20h12" stroke="${WAFER}" stroke-width="4.500" stroke-linecap="round"/>`,
  full: `<path d="M8 18V8h10M30 8h10v10M40 30v10H30M18 40H8V30" fill="none" stroke="#A8791B" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`,
  share: `<path d="M16 20h-6v22h28V20h-6" fill="none" stroke="${WAFER}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 30V6M15 14l9-8 9 8" fill="none" stroke="${WAFER}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>`,
  sound: `<path d="M7 18.500h8.500L26 9v30L15.500 29.500H7Z" fill="#FFD966" stroke="#A8791B" stroke-width="3.6" stroke-linejoin="round"/>
    <path class="on" d="M33 17.500c3.500 4 3.500 9 0 13M38.500 12c6.500 7 6.500 17 0 24" fill="none" stroke="#A8791B" stroke-width="4" stroke-linecap="round"/>
    <path class="off" d="M33 19l10 10M43 19l-10 10" fill="none" stroke="#C9405F" stroke-width="4.5" stroke-linecap="round"/>`,
  day: `<path d="M8 8h32v33H8Z" fill="#fff" stroke="#B23A55" stroke-width="3.4" stroke-linejoin="round"/><path d="M8 8h32v11H8Z" fill="#F2446F" stroke="#B23A55" stroke-width="3.4" stroke-linejoin="round"/>`,
  hat: `<path d="M8 32c0-14 7-20 16-20s16 6 16 20" fill="#FF9EC0" stroke="#A5386A" stroke-width="3.2"/><path d="M4 34c11 5 29 5 40 0" fill="none" stroke="#A5386A" stroke-width="6" stroke-linecap="round"/><circle cx="24" cy="10" r="4.6" fill="#FFD966" stroke="#A5386A" stroke-width="2.8"/>`,
  yard: `<path d="M6 32h36v9H6Z" fill="#9BD977" stroke="#4C7F35" stroke-width="3.2" stroke-linejoin="round"/><path d="M14 21h20v8H14Z" fill="#FFD966" stroke="#A8791B" stroke-width="3.2" stroke-linejoin="round"/><path d="M24 17V7M19.500 11h9" stroke="#4C7F35" stroke-width="3.8" stroke-linecap="round"/>`,
  rules: `<path d="M11 6h26v36H11Z" fill="#fff" stroke="#6C4AA0" stroke-width="3.2" stroke-linejoin="round"/><path d="M17 16h14M17 24h14M17 32h8" stroke="#B08BE0" stroke-width="3.8" stroke-linecap="round"/>`,
  next: `<path d="M17 9l15 15-15 15" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
  charm: `<rect x="13" y="10" width="22" height="30" rx="4" fill="${C.red}" ${INK}/><path d="M19 20h10M19 28h10" fill="none" stroke="${C.mung}" stroke-width="4" stroke-linecap="round"/><path d="M18 10c0-7 12-7 12 0" fill="none" ${INK}/>`,
  guard: `<path d="M24 5l16 6c0 16-5 26-16 32C13 37 8 27 8 11Z" fill="${C.orange}" ${INK}/><path d="M24 12v24M15 20h18" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  lock: `<rect x="10" y="21" width="28" height="21" rx="5" fill="${C.mung}" ${INK}/><path d="M16 21v-6c0-10 16-10 16 0v6" fill="none" ${INK}/>`,
  cross: `<path d="M13 13l22 22M35 13L13 35" fill="none" stroke="#A8601B" stroke-width="8" stroke-linecap="round"/>`,
  pencil: `<path d="M8 40l3-11L32 8c2-2 5-2 7 0l1 1c2 2 2 5 0 7L19 37Z" fill="${C.mung}" ${INK}/><path d="M28 12l8 8" fill="none" ${INK}/>`,
} as const;

// ---------------------------------------------------------------- letters and sugar cubes

const TILT = [-7, 5, -4, 6, -3, 4, -5, 7] as const;
const LIFT = [3, -2, 1, -3, 2, -1, 0, 3] as const;

/** Letters that dance a little. Words stay in one piece when a line has to break. */
function dancing(text: string, from = 0): HTMLElement[] {
  let n = from;
  return text.split(' ').filter(Boolean).map((word) => h('span', 'word', [...word].map((c) => {
    const e = h('span', '', c);
    e.style.setProperty('--r', `${TILT[n % TILT.length]!}deg`);
    e.style.setProperty('--y', String(LIFT[n++ % LIFT.length]!));
    return e;
  })));
}

/** A headline: puffy letters with a thick outline, one line per text. */
export function sign(lines: readonly string[], cls = ''): HTMLElement {
  return h('div', `sign ${cls}`, lines.map((text, i) => h('div', '', dancing(text, i * 3))), { 'aria-hidden': 'true' });
}

/** The name of the game. */
export const logo = (): HTMLElement => sign(['Loạn Xạ', 'Xí Ngầu'], 'logo');

/** Middle of each pip on a 3 x 3 grid, by face. */
export const PIPS: readonly (readonly number[])[] = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/** On a real xí ngầu the 1 and the 4 are red. */
const isRed = (face: number): boolean => face === 1 || face === 4;
const pips = (face: number, cx: number, cy: number, gap: number, r: number, fill: string): string => PIPS[face]!.map((i) =>
  `<circle cx="${cx + ((i % 3) - 1) * gap}" cy="${cy + (Math.floor(i / 3) - 1) * gap}" r="${face === 1 ? r * 1.5 : r}" fill="${fill}"/>`).join('');

/** A xí ngầu made of a cube of sugar. Face 0 has not been thrown yet. */
export function dieFace(face: number, cls = 'die'): Element {
  return icon(`<rect x="4" y="9.500" width="40" height="37" rx="10" fill="#E9A6BF"/><rect x="4" y="2.500" width="40" height="38" rx="10" fill="#fff" stroke="#D46A93" stroke-width="2.4"/>
    <path d="M10.500 11q1.500-4 6-4" fill="none" stroke="#FFD9E6" stroke-width="3.2" stroke-linecap="round"/>
    ${face ? pips(face, 24, 21.5, 10, 3.9, isRed(face) ? '#F2446F' : '#7A3A5C') : `<path d="M18.500 17q.8-6 6-6 6 0 6 5.300 0 3.700-4.500 5.200-2.200.8-2.200 3.800" fill="none" stroke="#F0A9C3" stroke-width="4" stroke-linecap="round"/><circle cx="23.800" cy="32" r="2.600" fill="#F0A9C3"/>`}`, cls);
}

/** Sesame on a little rice cake: which kind of match it stands for. The cake itself is in style.css. */
export const sesame = (face: number): Element => icon(pips(face, 24, 22, 9, 3.6, '#7A3A4C'), 'sesame');

/** Fonts are measured by the canvas drawings, so they are asked for early. */
export const fonts: Promise<unknown> = Promise.race([
  Promise.all(['100px Coiny', '100px "Cherry Bomb One"', '800 100px "Baloo 2"'].map((f) => document.fonts.load(f, 'Loạn Xạ Xí Ngầu Sẵn sàng… Đánh!'))).catch(() => undefined),
  new Promise((done) => setTimeout(done, 2500)),
]);
