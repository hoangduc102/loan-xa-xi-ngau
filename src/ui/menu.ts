// The start screen.

import type { Level } from '../game/bot.ts';
import { CHAR_IDS, CHARS, SHOTS } from '../game/data.ts';
import type { CharId } from '../game/types.ts';
import { usingTouch } from '../touch.ts';
import { createLeaf } from './daily.ts';
import { isMode, KINDS, LINES_2, saveChoice, type Choice } from './choice.ts';
import { h, LEVELS, logo, say, TINT } from './dom.ts';
import type { Kit } from './kit.ts';
import { rulesInWords } from './rules.ts';

/** Speed, power and weight as 2 to 6 pips. */
function stats(): Record<CharId, readonly [number, number, number]> {
  const raw = CHAR_IDS.map((id) => {
    const c = CHARS[id];
    const heavy = c.moves.filter((m) => m.heavy);
    const power = heavy.reduce((sum, m) => {
      const kind = m.shot?.kind ?? m.cast?.kind;
      return sum + Math.max(kind ? SHOTS[kind].dmg : 0, ...m.hits.map((x) => x.dmg));
    }, 0);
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

/** The part of a ticket that says who the marked square is. */
export function stub() {
  const stat = stats();
  const nameEl = h('h2', 'name');
  const kindEl = h('span', 'kind');
  const blurbEl = h('p', 'blurb');
  const [skillEl, ultEl] = [h('b'), h('b')];
  const statRows = STAT_NAMES.map((name) => {
    const pips = h('span', 'dots', Array.from({ length: 6 }, () => h('i')));
    return { name, pips, el: h('div', 'stat', [h('span', '', name), pips], { role: 'img' }) };
  });
  return {
    el: h('div', 'about', [
      h('div', 'who', [h('div', 'line', [nameEl, kindEl]), blurbEl], { 'aria-live': 'polite' }),
      h('div', 'stats', statRows.map((r) => r.el)),
      h('p', 'feats', [h('span', '', ['Kỹ năng ', skillEl].map(text)), h('span', '', ['Tuyệt chiêu ', ultEl].map(text))]),
    ]),
    tell(id: CharId) {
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
    },
  };
}
const text = (x: string | Node): Node => (typeof x === 'string' ? document.createTextNode(x) : x);

export function createMenu(kit: Kit, pick: Choice, go: { start(): void; friends(): void; rules(): void; closet(): void; yards(): void; daily(): void }) {
  const about = stub();
  const grid = kit.chars('grid', 6, (id, player) => {
    if (player) pick.char2 = id;
    else pick.char = id;
    about.tell(id);
    turn.set(player);
    grid.turn(player);
    saveChoice(pick);
  });
  // Two people at one keyboard: the second one gets a blue bottle cap. Not on phones (style.css).
  const crowd = kit.radios('crowd-label', 'Mấy người chơi máy này', ['Một', 'Hai'], (i) => {
    pick.players = i ? 2 : 1;
    whose(i);
    describe();
    saveChoice(pick);
  });
  crowd.el.classList.add('crowd-pick');
  const turn = kit.radios('turn-label', 'Đang chọn cho', ['Người 1', 'Người 2'], (i) => whose(i));
  turn.el.classList.add('turn-pick');
  const whose = (i: number) => {
    turn.set(i);
    grid.turn(i);
    about.tell(i ? pick.char2 : pick.char);
  };
  const sides = h('button', 'swap', '', { type: 'button' });
  sides.addEventListener('click', () => {
    sides.blur();
    kit.click();
    pick.apart = !pick.apart;
    describe();
    saveChoice(pick);
  });
  const caption = h('p', 'caption', [h('b'), h('span'), sides], { 'aria-live': 'polite' });
  const describe = () => {
    const k = KINDS.find((x) => x.kind === pick.kind)!;
    say(caption.children[0] as HTMLElement, k.name);
    const two = pick.players === 2 && !usingTouch(); // two pairs of thumbs do not fit on one phone
    caption.children[1]!.textContent = !two ? k.line : k.kind === '2v2' && pick.apart ? 'Khác đội, mỗi người một máy theo phe' : LINES_2[k.kind];
    sides.hidden = !two || k.kind !== '2v2';
    sides.textContent = pick.apart ? 'Cho về chung đội' : 'Cho khác đội';
    turn.el.hidden = !two;
    grid.pal(two ? pick.char2 : null);
    el.classList.toggle('two', two);
    // The tower gets harder by itself, and the dummy in training does as it is told.
    level.el.classList.toggle('off', !isMode(pick.kind) || (two && pick.kind === '1v1'));
    rules.classList.toggle('off', !isMode(pick.kind));
  };
  const mode = kit.radios('mode-label', 'Đổ mặt nào, chơi kiểu đó', KINDS.map((k) => k.name), (i) => {
    pick.kind = KINDS[i]!.kind;
    if (isMode(pick.kind)) pick.mode = pick.kind;
    describe();
    saveChoice(pick);
  }, { dice: KINDS.map((k) => k.face) });
  const level = kit.radios('level-label', 'Máy đánh', LEVELS, (i) => {
    pick.level = i as Level;
    saveChoice(pick);
  }, { dots: true });
  const rulesText = h('span');
  const tag = (label: string, extra: Node, run: () => void) => {
    const b = h('button', 'slip', [h('b', '', label), extra], { type: 'button' });
    b.addEventListener('click', () => {
      b.blur();
      kit.click();
      run();
    });
    return b;
  };
  const rules = tag('Luật chơi', rulesText, go.rules);
  const closetFace = kit.pic();
  const closet = tag('Tủ đồ', h('span', 'closet-face', [closetFace.el]), go.closet);
  const yards = tag('Xây sân', h('span', '', 'Tự tay xây'), go.yards);
  const leaf = createLeaf(kit, go.daily);
  const news = h('i', 'news');
  news.hidden = true;
  closet.append(news);

  const el = h('main', 'panel menu', [h('div', 'scroll', [
    h('h1', 'sr', 'Loạn Xạ Xí Ngầu'),
    h('header', 'title', [logo()]),
    kit.fullButton('square'), kit.soundButton('square'), crowd.el,
    h('section', 'ticket', [grid.el, turn.el, about.el]),
    h('section', 'setup', [
      mode.el, caption,
      h('div', 'extras', [leaf.el, level.el, rules, yards, closet]),
    ]),
    h('div', 'go', [kit.button('', 'Rủ bạn', go.friends), kit.button('primary', 'Vào đánh', go.start)]),
    turnTip(),
    kit.guide(),
  ])]);

  return {
    el,
    move: grid.move,
    frame: grid.frame,
    /** Marks the wardrobe when something new hangs in it. */
    news(on: boolean) { news.hidden = !on; },
    refresh() {
      grid.set(pick.char);
      crowd.set(pick.players - 1);
      whose(0);
      mode.set(KINDS.findIndex((k) => k.kind === pick.kind));
      level.set(pick.level);
      rulesText.textContent = rulesInWords(pick.options);
      kit.show(closetFace, pick.char, 'idle', pick.hat);
      leaf.refresh();
      describe();
    },
  };
}
