// Six things to say in a match without typing. Keys 1 to 6, or the balloon button on a phone.

import * as status from '../render/status.ts';
import { h, icon, ICONS } from './dom.ts';

interface Emote { text: string; paint(g: CanvasRenderingContext2D, size: number): void }
const EMOTES = (status as { EMOTES?: readonly Emote[] }).EMOTES ?? [];

export function createEmotes(a: { emote(n: number): void }) {
  const strip = h('div', 'emote-strip', EMOTES.map((e, i) => {
    const c = h('canvas');
    c.width = c.height = 112;
    const b = h('button', 'emote', [c, h('span', '', e.text)], { type: 'button', 'aria-label': e.text });
    void document.fonts.ready.then(() => e.paint(c.getContext('2d')!, c.width));
    b.addEventListener('click', () => {
      b.blur();
      a.emote(i + 1);
      strip.hidden = true;
    });
    return b;
  }));
  strip.hidden = true;
  const toggle = h('button', 'emote-toggle', [icon(ICONS.talk)], { type: 'button', 'aria-label': 'Biểu cảm', title: 'Biểu cảm (phím 1 tới 6)' });
  toggle.addEventListener('click', () => {
    toggle.blur();
    strip.hidden = !strip.hidden;
  });
  return { el: h('div', 'emotes', [toggle, strip]) };
}
