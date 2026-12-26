// The card of the first match: which lesson, what to do, and with which button.

import { LESSONS, type Advice } from '../coach.ts';
import { ATK, DODGE, JUMP, LEFT, RIGHT, SPC, ULT, UP } from '../game/types.ts';
import { dieFace, h, say } from './dom.ts';

const KEY: Record<number, string> = { [LEFT]: 'A', [RIGHT]: 'D', [JUMP]: 'W', [UP]: 'W', [ATK]: 'J', [SPC]: 'K', [DODGE]: 'L', [ULT]: 'I' };

export function createCoach(skip: () => void) {
  const face = h('span', 'coach-face');
  const text = h('b', 'coach-text');
  const keys = h('span', 'caps');
  const ok = h('span', 'coach-ok', 'Được!');
  const enough = h('button', 'coach-skip', 'Bỏ qua', { type: 'button', 'aria-label': 'Bỏ qua chỉ dẫn' });
  enough.addEventListener('click', () => {
    enough.blur();
    skip();
  });
  const el = h('div', 'coach', [face, h('div', 'coach-say', [text, keys]), ok, enough], { role: 'status' });
  el.hidden = true;
  let shown: Advice | null = null;

  return {
    el,
    /** Called every frame; works only when the advice has changed. */
    show(a: Advice | null, thumbs: boolean) {
      if (a === shown) return;
      const next = !shown || !a || a.face !== shown.face;
      shown = a;
      el.hidden = !a;
      if (!a) return;
      say(text, thumbs ? a.touch : a.keys);
      face.replaceChildren(...(a.face ? [dieFace(a.face)] : []));
      face.hidden = !a.face;
      el.setAttribute('aria-label', a.face ? `Bài ${a.face} trên ${LESSONS.length}` : 'Mách nhỏ');
      const caps = thumbs ? [] : [...new Set(a.bits.map((b) => KEY[b]!))];
      keys.replaceChildren(...caps.map((k) => h('kbd', '', k)));
      keys.hidden = !caps.length;
      ok.hidden = !a.done;
      enough.hidden = a.done;
      el.classList.toggle('done', a.done);
      el.classList.toggle('tip', !a.face);
      if (!next) return;
      el.classList.remove('fresh');
      void el.offsetWidth; // so that the card drops in again
      el.classList.add('fresh');
    },
  };
}
