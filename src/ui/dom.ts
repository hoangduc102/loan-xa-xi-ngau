// Building blocks of the DOM screens: element helpers, icons and the sticker lettering.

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

/**
 * Text for elements set in Coiny. Its V is drawn just like its U ("Uịt Nón"), so that one
 * letter is borrowed from Mali and fattened in CSS.
 */
export function say(e: HTMLElement, text: string): void {
  e.replaceChildren(...text.split(/(V)/).filter(Boolean).map((part) => (part === 'V' ? h('span', 'v', part) : part)));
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
  sound: `<path d="M6 18.500h8.500L25 9v30L14.500 29.500H6Z" fill="${C.mung}" ${INK}/>
    <path class="on" d="M32 17.500c3.500 4 3.500 9 0 13M37.500 11.500c7 7 7 18 0 25" fill="none" ${INK}/>
    <path class="off" d="M32.500 18.500l11 11M43.500 18.500l-11 11" fill="none" ${INK}/>`,
  cross: `<path d="M14 14l20 20M34 14l-20 20" fill="none" ${INK} style="stroke-width:7"/>`,
  pencil: `<path d="M8 40l3-11L32 8c2-2 5-2 7 0l1 1c2 2 2 5 0 7L19 37Z" fill="${C.mung}" ${INK}/><path d="M28 12l8 8" fill="none" ${INK}/>`,
} as const;

// ---------------------------------------------------------------- sticker lettering

const NS = 'http://www.w3.org/2000/svg';

function s(tag: string, attrs: Record<string, string | number>, kids: readonly Node[] = []): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  e.append(...kids);
  return e;
}

const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
};

export interface Line {
  text: string;
  fill: string;
  size?: number; // 1 = 100 units
  dx?: number; // indent
  mid?: boolean; // indent further if that is what it takes to sit under a long line
}

let ruler: CanvasRenderingContext2D | null = null;

/** Player names may hold emoji and loose accents; those must not be torn apart. */
const segments = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('vi') : null;
const graphemes = (text: string): string[] =>
  segments ? Array.from(segments.segment(text), (x) => x.segment) : Array.from(text.normalize('NFC'));

/**
 * Chunky tilted letters as one die-cut sticker. The heavy-tone dot of Vietnamese letters
 * (ạ, ậ, ...) is a tiny dice; as on the real xí ngầu, faces 1 and 4 have red pips.
 */
export function lettering(lines: readonly Line[], pitch = 100, lip: string = C.ink): SVGElement {
  ruler ??= document.createElement('canvas').getContext('2d')!;
  const measure = (t: string): number => {
    let w = 0;
    for (const part of t.split(/(V)/)) {
      ruler!.font = part === 'V' ? '700 100px Mali' : '100px Coiny';
      w += ruler!.measureText(part).width;
    }
    return w;
  };
  const TILT = [-6, 4, -3, 6, -5, 3, -4, 5];
  const RISE = [0, -4, 3, -2, 4, -3, 2];
  const passes = [0, 1, 2].map(() => [] as SVGElement[]); // lip, white border, ink and colour
  const dice: SVGElement[] = []; // on top of everything, they may lean on the line below
  let n = 0;
  let right = 0;
  let faces = 0;
  let y = 0;
  const widest = Math.max(...lines.map((l) => measure(l.text) * (l.size ?? 1)));
  lines.forEach(({ text, fill, size = 1, dx = 0, mid }, row) => {
    if (mid) dx = Math.max(dx, (widest - measure(text) * size) / 2);
    if (row > 0) y += pitch * size;
    let x1 = 0;
    let before = '';
    for (const letter of graphemes(text)) {
      const x0 = x1;
      before += letter;
      x1 = measure(before);
      const w = x1 - x0;
      right = Math.max(right, dx + (x0 + w) * size);
      if (letter === ' ') continue;
      const parts = letter.normalize('NFD');
      const dotted = parts.includes('\u0323');
      const glyph = parts.replace('\u0323', '').normalize('NFC');
      const at = `translate(${(dx + (x0 + w / 2) * size).toFixed(1)} ${y + RISE[n % 7]! * size}) rotate(${TILT[n % 8]}) scale(${size})`;
      // The outer group places the letter, the inner one is free for the CSS pop.
      const place = (kids: Node[]) => s('g', { transform: at, fill }, [s('g', { class: 'pop', style: `--i:${n}` }, kids)]);
      passes.forEach((out, pass) => {
        const word = (cls: string, extra = {}) => {
          const e = s('text', { 'text-anchor': 'middle', class: cls, ...extra });
          e.textContent = glyph;
          return e;
        };
        if (glyph !== 'V') out.push(place([word('')]));
        else out.push(place(pass === 2 ? [word('v'), word('v fat', { stroke: fill })] : [word('v')]));
      });
      if (dotted) {
        const face = faces++ % 2 === 0 ? 1 : 4;
        const die = (cls: string) => s('rect', { x: -17, y: -17, width: 34, height: 34, rx: 10, class: cls });
        const [gap, r] = face === 1 ? [0, 6.5] : [7, 4];
        dice.push(place([s('g', { transform: `translate(0 27) rotate(${face === 1 ? 16 : -12})` }, [
          die('die-cut'), die('die'),
          ...PIPS[face]!.map(([px, py]) => s('circle', { cx: px * gap, cy: py * gap, r, fill: C.red })),
        ])]));
      }
      n++;
    }
  });
  const top = -92 * (lines[0]!.size ?? 1);
  return s('svg', { class: 'letters', viewBox: `-22 ${top} ${Math.ceil(right + 44)} ${Math.ceil(y - top + 52)}`, 'aria-hidden': 'true' }, [
    s('g', { class: 'lip', transform: 'translate(0 9)', stroke: lip }, passes[0]),
    s('g', { class: 'cut' }, passes[1]),
    s('g', { class: 'face' }, passes[2]),
    s('g', { class: 'dice' }, dice),
  ]);
}

/** One dice as a sticker, for the waiting animation. Faces 1 and 4 have red pips. */
export function dice(face: 1 | 3 | 4): Element {
  const at = { 1: [[24, 24]], 3: [[15, 15], [24, 24], [33, 33]], 4: [[16, 16], [32, 16], [16, 32], [32, 32]] }[face];
  const r = face === 1 ? 6.5 : 4;
  return icon(`<rect x="6" y="6" width="36" height="36" rx="11" fill="#fff" stroke="#fff" stroke-width="12"/>
    <rect x="6" y="6" width="36" height="36" rx="11" fill="${C.cream}" ${INK}/>
    ${at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${face === 3 ? C.ink : C.red}"/>`).join('')}`, 'dice-one');
}

/** Lettering is measured, so it waits for the fonts (or gives up and uses the fallback). */
export const fonts: Promise<unknown> = Promise.race([
  Promise.all([document.fonts.load('100px Coiny', 'Loạn Xạ Xí Ngầu Sẵn sàng… Đánh!'), document.fonts.load('700 100px Mali', 'V')]),
  new Promise((done) => setTimeout(done, 2500)),
]).catch(() => undefined);
