// The start screen: the chosen character stands in the arena, everything else is laid out on a
// table with coconut cream running over its edge. On a phone the table only holds the kinds of
// match; the whole cast is in a box that opens over it.

import type { Level } from '../game/bot.ts';
import { CHAR_IDS, CHARS, SHOTS } from '../game/data.ts';
import type { CharId } from '../game/types.ts';
import type { Chosen } from '../net/types.ts';
import type { Mood } from '../render/contracts.ts';
import { usingTouch } from '../touch.ts';
import { createLeaf } from './daily.ts';
import { isMode, KINDS, LINES_2, MYSTERY, saveChoice, type Choice } from './choice.ts';
import { h, icon, ICONS, LEVELS, logo, say, still } from './dom.ts';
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

/** Who the chosen character is: the name on a pandan leaf, and a card with the rest. */
export function stub() {
  const stat = stats();
  const nameEl = h('h2', 'plate');
  const kindEl = h('span', 'kind');
  const blurbEl = h('p', 'blurb');
  const [skillEl, ultEl] = [h('b', 'skill-name'), h('b', 'ult-name')];
  const statRows = STAT_NAMES.map((name) => {
    const pips = h('span', 'dots', Array.from({ length: 6 }, () => h('i')));
    return { name, pips, el: h('div', 'stat', [h('span', '', name), pips], { role: 'img' }) };
  });
  return {
    plate: nameEl,
    el: h('div', 'about', [
      h('div', 'who', [kindEl, blurbEl], { 'aria-live': 'polite' }),
      h('div', 'stats', statRows.map((r) => r.el)),
    ]),
    feats: h('p', 'feats', [h('span', '', ['Kỹ năng ', skillEl].map(text)), h('span', '', ['Tuyệt chiêu ', ultEl].map(text))]),
    tell(id: Chosen) {
      if (!id) {
        say(nameEl, MYSTERY);
        kindEl.textContent = 'trốn dưới lồng bàn';
        blurbEl.textContent = 'Vào trận mới biết là đứa nào!';
        skillEl.textContent = ultEl.textContent = '???';
        for (const r of statRows) {
          r.el.setAttribute('aria-label', `${r.name}: chưa biết`);
          for (const dot of Array.from(r.pips.children)) dot.classList.remove('on');
        }
        return;
      }
      const c = CHARS[id];
      say(nameEl, c.name);
      kindEl.textContent = c.kind;
      skillEl.textContent = c.skill.name;
      ultEl.textContent = c.ult.name;
      blurbEl.textContent = c.blurb;
      statRows.forEach((r, i) => {
        const v = stat[id][i]!;
        r.el.setAttribute('aria-label', `${r.name}: ${v} trên 6`);
        Array.from(r.pips.children).forEach((dot, k) => dot.classList.toggle('on', k < v));
      });
    },
  };
}
const text = (x: string | Node): Node => (typeof x === 'string' ? document.createTextNode(x) : x);

/** Somebody big on the stage. They cheer when they are picked, and now and then for no reason. */
export function actor(kit: Kit, cls = '') {
  const p = kit.pic('li', 'win');
  let since = 0;
  let always: Mood | null = null;
  return {
    el: h('div', `actor ${cls}`, [p.el]),
    /** `mood`: stays that way, after a match. */
    show(id: Chosen, hat: number, mood: Mood | null = null) {
      if (id !== p.char) since = kit.now;
      always = mood;
      kit.show(p, id, mood ?? p.mood, hat);
    },
    frame() {
      const t = (kit.now - since) % 6.5;
      p.mood = always ?? (t < 3.4 ? 'win' : 'idle');
      if (!still.matches) kit.paint(p);
    },
  };
}

/** Marks where on the page the feet are, for the arena behind it. `--ground` is in style.css. */
export const spot = (): HTMLElement => h('i', 'spot', [], { 'aria-hidden': 'true' });

export function createMenu(kit: Kit, pick: Choice, go: { start(): void; friends(): void; rules(): void; closet(): void; yards(): void; daily(): void; moved(): void }) {
  const about = stub();
  const [one, other] = [actor(kit), actor(kit, 'other')];
  const choose = kit.button('primary choose', 'Chọn', () => open(false));
  const star = () => {
    one.show(pick.char, pick.hat);
    other.show(pick.char2, 0);
    const id = shown ? pick.char2 : pick.char;
    about.tell(id);
    say(choose, `Chọn ${id ? CHARS[id].name : MYSTERY}`);
  };
  let shown = 0; // whose character the plate and the card are about
  const grid = kit.chars('grid', 6, (id, player) => {
    if (player) pick.char2 = id;
    else pick.char = id;
    turn.set(player);
    grid.turn(player);
    shown = player;
    el.classList.toggle('second', player > 0);
    star();
    saveChoice(pick);
  });
  // Two people at one keyboard: the second one gets a blueberry. Not on phones (style.css).
  const crowd = kit.radios('crowd-label', 'Mấy người chơi máy này?', ['Một', 'Hai'], (i) => {
    pick.players = i ? 2 : 1;
    whose(i);
    describe();
    saveChoice(pick);
  });
  crowd.el.classList.add('crowd-pick');
  const turn = kit.radios('turn-label', 'Đang chọn cho', ['Người 1', 'Người 2'], (i) => whose(i));
  turn.el.classList.add('turn-pick');
  const whose = (i: number) => {
    shown = i;
    el.classList.toggle('second', i > 0);
    turn.set(i);
    grid.turn(i);
    star();
  };
  const step = (by: number, label: string) => {
    const b = h('button', `step ${by < 0 ? 'prev' : 'next'}`, [icon(ICONS.next)], { type: 'button', 'aria-label': label });
    b.addEventListener('click', () => {
      b.blur();
      grid.move(by, 0, shown);
    });
    return b;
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
    const odd = isMode(pick.kind) ? rulesInWords(pick.options) : '';
    caption.children[1]!.textContent = (!two ? k.line : k.kind === '2v2' && pick.apart ? 'Khác đội, mỗi người một máy theo phe' : LINES_2[k.kind]) + (odd && odd !== 'Như thường lệ' ? `. Luật: ${odd}` : '');
    rules.classList.toggle('odd', !!odd && odd !== 'Như thường lệ');
    sides.hidden = !two || k.kind !== '2v2';
    sides.textContent = pick.apart ? 'Cho về chung đội' : 'Cho khác đội';
    turn.el.hidden = !two;
    grid.pal(two ? pick.char2 : undefined);
    if (!two && shown) whose(0);
    el.classList.toggle('two', two);
    // The tower gets harder by itself, and the dummy in training does as it is told.
    level.el.classList.toggle('off', !isMode(pick.kind) || (two && pick.kind === '1v1'));
    rules.classList.toggle('off', !isMode(pick.kind));
  };
  const mode = kit.radios('mode-label', 'Kiểu chơi', KINDS.map((k) => k.name), (i) => {
    pick.kind = KINDS[i]!.kind;
    if (isMode(pick.kind)) pick.mode = pick.kind;
    describe();
    saveChoice(pick);
  }, { dice: KINDS.map((k) => k.face) });
  const level = kit.radios('level-label', 'Máy đánh', LEVELS, (i) => {
    pick.level = i as Level;
    saveChoice(pick);
  }, { dots: true });
  const leaf = createLeaf(kit, go.daily);
  const rules = kit.tile('Luật chơi', ICONS.rules, go.rules);
  const closet = kit.tile('Tủ đồ', ICONS.hat, go.closet);
  const yards = kit.tile('Xây sân', ICONS.yard, go.yards);
  const news = h('i', 'news');
  news.hidden = true;
  closet.append(news);

  // ---- the box with the whole cast, on phones
  const all = h('button', 'link all', `Xem đủ ${CHAR_IDS.length} nhân vật`, { type: 'button' });
  const shut = h('button', 'btn square shut', [icon(ICONS.cross)], { type: 'button', 'aria-label': 'Đóng' });
  const open = (on: boolean) => {
    el.classList.toggle('picking', on);
    if (on) (grid.el.querySelector('[aria-checked=true]') as HTMLElement | null)?.focus({ preventScroll: true });
    go.moved();
  };
  for (const [b, on] of [[all, true], [shut, false]] as const) {
    b.addEventListener('click', () => {
      b.blur();
      kit.click();
      open(on);
    });
  }
  one.el.addEventListener('click', () => {
    if (getComputedStyle(all).display === 'none') return; // the biscuits are on the table already
    kit.click();
    open(true);
  });

  const el = h('main', 'panel menu', [
    h('div', 'scene', [
      h('h1', 'sr', 'Loạn Xạ Xí Ngầu'), logo(), spot(),
      h('div', 'actors', [one.el, other.el]),
      step(-1, 'Nhân vật trước'), step(1, 'Nhân vật sau'), about.plate,
      h('nav', 'tiles', [leaf.el, closet, yards, rules]),
      kit.guide(),
    ]),
    h('div', 'cake', [h('div', 'scroll', [
      crowd.el,
      h('section', 'cast', [grid.el, turn.el]),
      h('div', 'bio', [about.el, about.feats]), mode.el,
      h('div', 'how', [caption, level.el]),
      h('div', 'go', [kit.button('mint', 'Rủ bạn', go.friends), kit.button('primary', 'Vào đánh!', go.start)]),
      all, choose, turnTip(),
    ])]),
    kit.soundButton('square'), kit.fullButton('square'), shut,
  ]);

  return {
    el,
    move: grid.move,
    get picking() { return el.classList.contains('picking'); },
    shut: () => open(false),
    frame() {
      grid.frame();
      one.frame();
      if (el.classList.contains('two')) other.frame();
    },
    /** Marks the wardrobe when something new hangs in it. */
    news(on: boolean) { news.hidden = !on; },
    refresh() {
      grid.set(pick.char);
      crowd.set(pick.players - 1);
      mode.set(KINDS.findIndex((k) => k.kind === pick.kind));
      level.set(pick.level);
      leaf.refresh();
      describe();
      whose(0);
    },
  };
}
