// Building blocks of the DOM screens: element helpers, icons, painted signs and dice.

import '@fontsource/bungee/latin-400.css';
import '@fontsource/bungee/vietnamese-400.css';
import '@fontsource/coiny/latin-400.css';
import '@fontsource/coiny/vietnamese-400.css';
import '@fontsource/mali/latin-500.css';
import '@fontsource/mali/latin-700.css';
import '@fontsource/mali/vietnamese-500.css';
import '@fontsource/mali/vietnamese-700.css';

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
const HEART = 'M24 41C10 31 5 24 5 16.500C5 10.500 9.500 6.500 14.500 6.500C18.500 6.500 22 8.800 24 12.500C26 8.800 29.500 6.500 33.500 6.500C38.500 6.500 43 10.500 43 16.500C43 24 38 31 24 41Z';
export const ICONS = {
  heart: `<path class="full" d="${HEART}" fill="${C.red}" ${INK}/>
    <path class="full" d="M12.500 17c0-2.600 1.500-4 3.400-4" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/>
    <path class="hole" d="${HEART}" fill="none" stroke="${C.ink}" stroke-width="3" stroke-dasharray="4.500 5" stroke-linecap="round"/>`,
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
  back: `<path d="M29 8L13 24l16 16" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`,
  undo: `<path d="M17 8L7 18l10 10M8 18h20a11 11 0 0 1 0 22H16" fill="none" stroke="${C.ink}" stroke-width="6.500" stroke-linejoin="round" stroke-linecap="round"/>`,
  lens: `<path d="M30 30L42 42" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/><circle cx="20" cy="20" r="14" fill="${C.sky}" ${INK}/>
    <path d="M20 14v12M14 20h12" stroke="${C.ink}" stroke-width="4.500" stroke-linecap="round"/>`,
  full: `<path d="M6 18V6h12M30 6h12v12M42 30v12H30M18 42H6V30" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="16" y="16" width="16" height="16" rx="4" fill="${C.red}" ${INK}/>`,
  share: `<path d="M16 20h-6v22h28V20h-6" fill="none" ${INK}/><path d="M24 30V6M15 14l9-8 9 8" fill="none" ${INK}/>`,
  sound: `<path d="M6 18.500h8.500L25 9v30L14.500 29.500H6Z" fill="${C.mung}" ${INK}/>
    <path class="on" d="M32 17.500c3.500 4 3.500 9 0 13M37.500 11.500c7 7 7 18 0 25" fill="none" ${INK}/>
    <path class="off" d="M32.500 18.500l11 11M43.500 18.500l-11 11" fill="none" ${INK}/>`,
  charm: `<rect x="13" y="10" width="22" height="30" rx="4" fill="${C.red}" ${INK}/><path d="M19 20h10M19 28h10" fill="none" stroke="${C.mung}" stroke-width="4" stroke-linecap="round"/><path d="M18 10c0-7 12-7 12 0" fill="none" ${INK}/>`,
  guard: `<path d="M24 5l16 6c0 16-5 26-16 32C13 37 8 27 8 11Z" fill="${C.orange}" ${INK}/><path d="M24 12v24M15 20h18" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  lock: `<rect x="10" y="21" width="28" height="21" rx="5" fill="${C.mung}" ${INK}/><path d="M16 21v-6c0-10 16-10 16 0v6" fill="none" ${INK}/>`,
  talk: `<path d="M7 9h34v23H25l-9 9v-9H7Z" fill="#fff" ${INK}/><path d="M16 18v4M32 18v4M17 26c4 3 10 3 14 0" fill="none" stroke="${C.ink}" stroke-width="3.6" stroke-linecap="round"/>`,
  cross: `<path d="M14 14l20 20M34 14l-20 20" fill="none" ${INK} style="stroke-width:7"/>`,
  pencil: `<path d="M8 40l3-11L32 8c2-2 5-2 7 0l1 1c2 2 2 5 0 7L19 37Z" fill="${C.mung}" ${INK}/><path d="M28 12l8 8" fill="none" ${INK}/>`,
} as const;

// ---------------------------------------------------------------- painted signs

/** A headline the way sign painters do it: solid letters with a thick block shadow, one line per text. */
export function sign(lines: readonly string[], cls = ''): HTMLElement {
  return h('div', `sign ${cls}`, lines.map((text) => h('span', '', text)), { 'aria-hidden': 'true' });
}

/** Middle of each pip on a 3 x 3 grid, by face. */
export const PIPS: readonly (readonly number[])[] = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/** On a real xí ngầu the 1 and the 4 are red. */
const isRed = (face: number): boolean => face === 1 || face === 4;

const dieBody = (x: number, y: number, a: number): string => `<rect x="${x}" y="${y + a * 0.13}" width="${a}" height="${a}" rx="${a * 0.2}" fill="#D9BE8E" stroke="${C.ink}" stroke-width="${a * 0.055}"/>
  <rect x="${x}" y="${y}" width="${a}" height="${a}" rx="${a * 0.2}" fill="#FFFDF6" stroke="${C.ink}" stroke-width="${a * 0.055}"/>`;

/** One face of a xí ngầu, seen a little from above. */
export function dieFace(face: number, cls = 'die'): Element {
  const pips = PIPS[face]!.map((i) => {
    const r = face === 1 ? 9.5 : 5.6;
    return `<circle cx="${(24 + ((i % 3) - 1) * 12).toFixed(1)}" cy="${(22 + (Math.floor(i / 3) - 1) * 12).toFixed(1)}" r="${r}" fill="${isRed(face) ? '#E0362C' : C.ink}"/>`;
  });
  return icon(dieBody(4, 2, 40) + pips.join(''), cls);
}

/** The name of the game: two painted words, then six dice for the six letters of "xí ngầu". */
export function logo(): Element {
  const t = document.createElement('template');
  const word = (text: string, x: number, y: number, turn: number) => {
    const at = (dx: number, fill: string, extra = '') => `<text x="${dx}" y="${dx}" fill="${fill}" ${extra}>${text}</text>`;
    const block = [9, 7.5, 6, 4.5, 3, 1.5].map((d) => at(d, C.ink, `stroke="${C.ink}" stroke-width="7"`)).join('');
    return `<g transform="translate(${x} ${y}) rotate(${turn})">${block}${at(0, '#E0362C', `stroke="${C.ink}" stroke-width="7" paint-order="stroke"`)}</g>`;
  };
  const dice = [...'XÍNGẦU'].map((letter, i) => {
    const [dy, turn] = [[4, 7], [-3, -9], [3, 6], [-2, -7], [5, 9], [-3, -6]][i]!;
    const x = 8 + i * 76 + (i > 1 ? 14 : 0);
    return `<g transform="translate(${x + 32} ${150 + dy!}) rotate(${turn})"><g class="roll" style="--i:${i}">${dieBody(-32, -32, 64)}
      <text x="0" y="17" font-size="45" text-anchor="middle" fill="${i % 2 ? C.ink : '#E0362C'}">${letter}</text></g></g>`;
  });
  t.innerHTML = `<svg class="logo" viewBox="0 0 484 200" aria-hidden="true"><g font-family="Bungee" font-size="92" stroke-linejoin="round">${word('LOẠN', 6, 92, -2)}${word('XẠ', 330, 86, 3)}${dice.join('')}</g></svg>`;
  return t.content.firstElementChild!;
}

/** Fonts are measured by the canvas drawings, so they are asked for early. */
export const fonts: Promise<unknown> = Promise.race([
  Promise.all(['100px Coiny', '100px Bungee', '700 100px Mali'].map((f) => document.fonts.load(f, 'Loạn Xạ Xí Ngầu Sẵn sàng… Đánh!'))).catch(() => undefined),
  new Promise((done) => setTimeout(done, 2500)),
]);
