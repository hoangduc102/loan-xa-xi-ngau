// The cards along the bottom of a match, for 2 to 4 fighters.

import { BUFF_TICKS, CHARS, ENERGY_FULL, ITEM_NAMES, LIVES, SKILL_COOLDOWN } from '../game/data.ts';
import { BUN, CHILI, DEAD, HAMMER, OUT, OVER, STUN, type Fighter, type State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import type { Mood } from '../render/contracts.ts';
import { h, icon, ICONS, say, still, TINT } from './dom.ts';
import type { Kit } from './kit.ts';

const INK_RGB = [0x4a, 0x2a, 0x57];
const ORANGE_RGB = [0xdb, 0x62, 0x0c];
const RED_RGB = [0xd6, 0x1f, 0x46];
const heat = (d: number): string => {
  const [from, to, k] = d < 60 ? [INK_RGB, ORANGE_RGB, d / 60] : [ORANGE_RGB, RED_RGB, Math.min(1, (d - 60) / 60)];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i]! - v) * k)).join(' ')})`;
};

const bump = (el: Element, big: number) => {
  if (!still.matches) el.animate([{ transform: `scale(${big}) rotate(-4deg)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.4,1)' });
};

/** True when somebody shares a side, so sides matter more than single fighters. */
export const inTeams = (st: State): boolean => new Set(st.fighters.map((f) => f.team)).size < st.fighters.length;

export const nameOf = (st: State, who: readonly Who[], i: number): string => who[i]?.name || CHARS[st.fighters[i]!.char].name;

export function createHud(kit: Kit) {
  const cards = [0, 1, 2, 3].map(() => {
    const p = kit.pic();
    const name = h('span', 'hname');
    const tag = h('span', 'tag');
    const num = h('b');
    const pct = h('div', 'pct', [num, h('small', '', '%')]);
    const hearts = Array.from({ length: LIVES }, () => icon(ICONS.heart, 'heart'));
    const lives = h('div', 'hearts', hearts, { role: 'img' });
    const chip = (kind: typeof HAMMER | typeof CHILI | typeof BUN) => {
      const value = kind === HAMMER ? h('span', 'count') : h('span', 'time', [h('i')]);
      const el = h('div', 'chip', [icon(ICONS[kind]), value], { role: 'img', 'aria-label': ITEM_NAMES[kind]! });
      el.hidden = true;
      return { el, value, bar: value.firstElementChild as HTMLElement | null, last: 0 };
    };
    const hammer = chip(HAMMER);
    const chili = chip(CHILI);
    const bun = chip(BUN);
    const juice = h('i');
    const call = h('span');
    const energy = h('div', 'energy', [juice, call]);
    const cool = h('i');
    const skill = h('div', 'cool', [cool, h('span', '', 'U')], { 'aria-hidden': 'true' });
    const el = h('div', 'card', [
      h('div', 'power', [energy, skill]),
      h('div', 'face-tile', [p.el]),
      h('div', 'mid', [h('div', 'line', [name, tag]), lives]),
      pct,
      h('div', 'chips', [hammer.el, chili.el, bun.el]),
    ], { role: 'group' });
    return { el, p, name, tag, num, pct, hearts, lives, hammer, chili, bun, juice, call, energy, cool, skill, dmg: -1, left: -1, power: -1, ready: -1 };
  });
  type Card = (typeof cards)[number];
  const wings = [h('div', 'wing'), h('div', 'wing')] as const;
  const el = h('div', 'hud', wings);

  const timer = (c: Card['chili'], ticks: number) => {
    const v = Math.ceil((ticks / BUFF_TICKS) * 40); // 40 steps are smooth enough and save writes
    if (v === c.last) return;
    if ((v > 0) !== (c.last > 0)) c.el.hidden = v <= 0;
    c.last = v;
    c.bar!.style.transform = `scaleX(${v / 40})`;
  };
  const update = (c: Card, f: Fighter, st: State) => {
    const dmg = Math.round(f.dmg);
    if (dmg !== c.dmg) {
      c.num.textContent = String(dmg);
      c.pct.style.color = heat(dmg);
      if (dmg > c.dmg && c.dmg >= 0) bump(c.pct, 1.32);
      c.dmg = dmg;
    }
    if (f.lives !== c.left) {
      c.hearts.forEach((heart, i) => heart.classList.toggle('lost', i >= f.lives));
      c.lives.setAttribute('aria-label', `Còn ${f.lives} mạng`);
      if (f.lives < c.left && c.hearts[f.lives]) bump(c.hearts[f.lives]!, 1.9);
      c.el.classList.toggle('out', f.lives <= 0);
      c.left = f.lives;
    }
    if (f.hammer !== c.hammer.last) {
      c.hammer.last = f.hammer;
      c.hammer.el.hidden = f.hammer <= 0;
      c.hammer.value.textContent = String(f.hammer);
    }
    const power = Math.floor((f.energy / ENERGY_FULL) * 60);
    if (power !== c.power) {
      c.power = power;
      c.juice.style.transform = `scaleX(${power / 60})`;
      c.energy.classList.toggle('full', power >= 60);
    }
    const ready = 20 - Math.ceil((f.skillCd / SKILL_COOLDOWN) * 20);
    if (ready !== c.ready) {
      c.ready = ready;
      c.cool.style.transform = `scaleY(${ready / 20})`;
      c.skill.classList.toggle('full', ready >= 20);
    }
    timer(c.chili, f.chiliT);
    timer(c.bun, f.bunT);
    const mood: Mood = st.phase === OVER ? (st.winner === f.team ? 'win' : 'sad')
      : f.act === DEAD || f.act === OUT ? 'sad'
      : f.act === STUN ? 'hurt' : 'idle';
    if (mood !== c.p.mood) {
      kit.now = st.tick / 60;
      kit.show(c.p, f.char, mood);
    }
  };

  let count = 0;
  return {
    el,
    match(st: State, who: readonly Who[], me: number) {
      count = Math.min(st.fighters.length, cards.length);
      const teams = inTeams(st);
      el.className = `hud ${count > 2 ? 'crowd' : 'duel'}${teams ? ' teams' : ''}`;
      const sides: [HTMLElement[], HTMLElement[]] = [[], []];
      for (let i = 0; i < count; i++) {
        const c = cards[i]!;
        const f = st.fighters[i]!;
        const mine = i === me;
        const right = teams ? f.team !== 0 : i >= Math.ceil(count / 2);
        const name = nameOf(st, who, i);
        const role = mine ? 'Bạn' : who[i]?.human ? '' : 'Máy';
        sides[right ? 1 : 0].push(c.el);
        c.el.className = `card${right ? ' right' : ''}${mine ? ' mine' : ''} team-${f.team}`;
        c.el.setAttribute('aria-label', role ? `${role}: ${name}` : name);
        c.el.style.setProperty('--tint', TINT[f.char]);
        say(c.name, name);
        c.tag.textContent = role;
        c.tag.className = `tag ${mine ? 'you' : 'bot'}`;
        c.tag.hidden = !role;
        c.skill.hidden = !mine; // the others' cooldown is their own business
        c.call.textContent = mine ? 'Tuyệt chiêu: bấm I' : 'Coi chừng tuyệt chiêu!';
        c.dmg = c.left = -1;
        kit.show(c.p, f.char, 'idle');
        update(c, f, st);
      }
      wings[0].replaceChildren(...sides[0]);
      wings[1].replaceChildren(...sides[1]);
    },
    update(st: State) {
      for (let i = 0; i < count; i++) update(cards[i]!, st.fighters[i]!, st);
    },
  };
}
