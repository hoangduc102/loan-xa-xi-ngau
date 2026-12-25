// The start screen.

import type { Level } from '../game/bot.ts';
import { CHAR_IDS, CHARS, SHOTS } from '../game/data.ts';
import type { CharId } from '../game/types.ts';
import { MODE_NAMES, MODES } from '../net/types.ts';
import { C } from '../render/contracts.ts';
import { saveChoice, type Choice } from './choice.ts';
import { fonts, h, lettering, LEVELS, say, TINT } from './dom.ts';
import type { Kit } from './kit.ts';

/** Speed, power and weight as 2 to 6 pips. */
function stats(): Record<CharId, readonly [number, number, number]> {
  const raw = CHAR_IDS.map((id) => {
    const c = CHARS[id];
    const heavy = c.moves.filter((m) => m.heavy);
    const power = heavy.reduce((sum, m) => sum + (m.shot ? SHOTS[m.shot.kind].dmg : Math.max(...m.hits.map((x) => x.dmg))), 0);
    return [c.run, power / heavy.length, c.weight] as const;
  });
  const pip = (k: 0 | 1 | 2, v: number) => {
    const all = raw.map((r) => r[k]);
    const lo = Math.min(...all);
    return 2 + Math.round((4 * (v - lo)) / (Math.max(...all) - lo || 1)); // nobody looks useless
  };
  return Object.fromEntries(CHAR_IDS.map((id, i) => {
    const r = raw[i]!;
    return [id, [pip(0, r[0]), pip(1, r[1]), pip(2, r[2])]];
  })) as unknown as Record<CharId, readonly [number, number, number]>;
}

const STAT_NAMES = ['Tốc độ', 'Sức mạnh', 'Cân nặng'] as const;

/** Only shown on a phone held upright. */
export const turnTip = () => h('p', 'turn', 'Xoay ngang điện thoại thì sân đấu to hơn.');

export function createMenu(kit: Kit, pick: Choice, start: () => void, friends: () => void) {
  const stat = stats();
  const title = h('div', 'title');
  const nameEl = h('h2', 'name');
  const kindEl = h('span', 'kind');
  const blurbEl = h('p', 'blurb');
  const skillEl = h('span');
  const ultEl = h('span');
  const featsEl = h('p', 'feats', [h('span', '', [h('kbd', '', 'U'), h('em', '', 'Kỹ năng:'), skillEl]), h('span', '', [h('kbd', '', 'I'), h('em', '', 'Tuyệt chiêu:'), ultEl])]);
  const statRows = STAT_NAMES.map((name) => {
    const pips = h('span', 'pips', Array.from({ length: 6 }, () => h('i')));
    return { name, pips, el: h('div', 'stat', [h('span', '', name), pips], { role: 'img' }) };
  });

  const tell = (id: CharId) => {
    const c = CHARS[id];
    say(nameEl, c.name);
    kindEl.textContent = c.kind;
    skillEl.textContent = c.skill.name;
    ultEl.textContent = c.ult.name;
    blurbEl.textContent = c.blurb;
    kindEl.style.setProperty('--tint', TINT[id]);
    statRows.forEach((r, i) => {
      const v = stat[id][i]!;
      r.el.setAttribute('aria-label', `${r.name}: ${v} trên 6`);
      Array.from(r.pips.children).forEach((dot, k) => dot.classList.toggle('on', k < v));
    });
  };

  const grid = kit.chars('grid', 4, (id) => {
    pick.char = id;
    tell(id);
    saveChoice(pick);
  });
  const mode = kit.radios('mode-label', 'Kiểu đánh', MODES.map((m) => MODE_NAMES[m]), (i) => {
    pick.mode = MODES[i]!;
    saveChoice(pick);
  });
  const level = kit.radios('level-label', 'Độ khó', LEVELS, (i) => {
    pick.level = i as Level;
    saveChoice(pick);
  });

  const el = h('main', 'panel menu', [h('div', 'scroll', [
    h('h1', 'sr', 'Loạn Xạ Xí Ngầu'),
    title,
    kit.soundButton('square'),
    h('section', 'sheet', [
      grid.el,
      h('div', 'about', [
        h('div', 'who', [h('div', 'line', [nameEl, kindEl]), blurbEl], { 'aria-live': 'polite' }),
        h('div', 'stats', statRows.map((r) => r.el)),
        featsEl,
      ]),
    ]),
    h('div', 'choices', [mode.el, level.el]),
    h('div', 'go', [kit.button('', 'Chơi với bạn bè', friends), kit.button('primary', 'Vào đánh', start)]),
    turnTip(),
    kit.guide(),
  ])]);
  void fonts.then(() => title.replaceChildren(lettering([
    { text: 'Loạn Xạ', fill: C.pink },
    { text: 'Xí Ngầu', fill: C.sky },
  ], 106, '#E3A92F')));

  return {
    el,
    move: grid.move,
    frame: grid.frame,
    refresh() {
      grid.set(pick.char);
      tell(pick.char);
      mode.set(MODES.indexOf(pick.mode));
      level.set(pick.level);
    },
  };
}
