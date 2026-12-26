// The cards of a match, for 2 to 4 fighters: a round portrait, the damage in fat letters, a
// cherry for every life, and syrup that fills up for the ultimate.

import { BUFF_TICKS, CHARS, ENERGY_FULL, GUARD_MAX, ITEM_NAMES, SKILL_COOLDOWN, WEAPON_USES } from '../game/data.ts';
import { BUN, CHARM, CHILI, DEAD, GUN, HAMMER, OUT, OVER, PAN, READY, ROD, STUN, type CharId, type Fighter, type State } from '../game/types.ts';
import type { Who } from '../net/types.ts';
import type { Mood } from '../render/contracts.ts';
import { LIFT } from '../render/mystery.ts';
import { WEAPON_ICONS } from '../render/weapons.ts';
import { MYSTERY } from './choice.ts';
import { h, icon, ICONS, say, still, TEAMS, TINT } from './dom.ts';
import type { Kit } from './kit.ts';

const INK_RGB = [0x8a, 0x3b, 0x62];
const ORANGE_RGB = [0xd9, 0x56, 0x14];
const RED_RGB = [0xd6, 0x1f, 0x2c];
const heat = (d: number): string => {
  const [from, to, k] = d < 60 ? [INK_RGB, ORANGE_RGB, d / 60] : [ORANGE_RGB, RED_RGB, Math.min(1, (d - 60) / 60)];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i]! - v) * k)).join(' ')})`;
};

const bump = (el: Element, big: number) => {
  if (!still.matches) el.animate([{ transform: `scale(${big}) rotate(-6deg)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.4,1)' });
};

/** True when somebody shares a side, so sides matter more than single fighters. */
export const inTeams = (st: State): boolean => new Set(st.fighters.map((f) => f.team)).size < st.fighters.length;

export const nameOf = (st: State, who: readonly Who[], i: number): string => {
  const f = st.fighters[i]!;
  return who[i]?.name || `${f.boss ? 'Trùm ' : ''}${CHARS[f.char].name}`;
};

/** What to call a side: the giant is a side of its own. */
export function sideOf(st: State, who: readonly Who[], team: number): string {
  const members = st.fighters.map((_, i) => i).filter((i) => st.fighters[i]!.team === team);
  return members.length === 1 ? nameOf(st, who, members[0]!) : st.fighters.some((f) => f.boss) ? 'Cả đội' : TEAMS[team]?.name ?? 'Đội';
}

const WEAPON_KINDS = [HAMMER, PAN, ROD, GUN] as const;

export function createHud(kit: Kit) {
  const cards = [0, 1, 2, 3].map(() => {
    const p = kit.pic();
    const name = h('span', 'hname');
    const tag = h('span', 'tag');
    const num = h('b');
    const token = h('div', 'token', [num], { title: 'Số càng to càng dễ văng' });
    const lives = h('div', 'lives', [], { role: 'img' });
    const chip = (picture: string, label: string, timed: boolean) => {
      const value = timed ? h('span', 'time', [h('i')]) : h('span', 'count');
      const pic = h('span', 'chip-pic', [icon(picture)]);
      const el = h('div', 'chip', [pic, value], { role: 'img', 'aria-label': label });
      el.hidden = true;
      return { el, pic, value, bar: timed ? value.firstElementChild as HTMLElement : null, last: 0 };
    };
    const weapon = chip(ICONS[HAMMER], ITEM_NAMES[HAMMER], false);
    const chili = chip(ICONS[CHILI], ITEM_NAMES[CHILI], true);
    const bun = chip(ICONS[BUN], ITEM_NAMES[BUN], true);
    const guard = chip(ICONS.guard, 'Đỡ đòn', true);
    const charm = chip(ICONS.charm, ITEM_NAMES[CHARM], false);
    charm.value.remove();
    const juice = h('i');
    const call = h('span');
    const energy = h('div', 'energy', [juice, call]);
    const cool = h('i');
    const key = h('span', '', 'U');
    const skillName = h('b');
    const skill = h('div', 'cool', [cool, key, skillName], { 'aria-hidden': 'true' });
    const el = h('div', 'card', [
      h('div', 'face-tile', [p.el]),
      h('div', 'bar', [h('div', 'mid', [h('div', 'line', [name, tag]), lives, energy]), token]),
      h('div', 'chips', [skill, weapon.el, chili.el, bun.el, guard.el, charm.el]),
    ], { role: 'group' });
    return {
      el, p, name, tag, num, token, lives, weapon, chili, bun, guard, charm, juice, call, energy, cool, skill, skillName, key,
      dmg: -1, left: -1, power: -1, ready: -1, kind: -1, char: '' as CharId | '', masked: false, hat: 0,
    };
  });
  type Card = (typeof cards)[number];
  const wings = [h('div', 'wing'), h('div', 'wing')] as const;
  const el = h('div', 'hud', wings);

  let people: readonly Who[] = [];
  let mineIs = -1;
  let palIs = -1;
  let count = 0;

  const timer = (c: Card['chili'], ticks: number, full: number) => {
    const v = Math.ceil(Math.min(1, ticks / full) * 40); // 40 steps are smooth enough and save writes
    if (v === c.last) return;
    if ((v > 0) !== (c.last > 0)) c.el.hidden = v <= 0;
    c.last = v;
    c.bar!.style.transform = `scaleX(${v / 40})`;
  };
  const update = (c: Card, f: Fighter, i: number, st: State) => {
    // Until the cover comes off, the card does not tell either.
    const masked = !!people[i]?.masked && st.phase === READY && st.phaseT < LIFT;
    if (f.char !== c.char || masked !== c.masked) {
      // Also in the middle of a match: masks and mirrors change who is who.
      c.char = f.char;
      c.masked = masked;
      const name = masked && !people[i]!.name ? MYSTERY : nameOf(st, people, i);
      say(c.name, name);
      c.skillName.textContent = masked ? '???' : CHARS[f.char].skill.name;
      c.el.style.setProperty('--tint', TINT[f.char]);
      c.el.setAttribute('aria-label', i === mineIs && palIs < 0 ? `Bạn: ${name}` : name);
    }
    const dmg = Math.round(f.dmg);
    if (dmg !== c.dmg) {
      c.num.textContent = String(dmg);
      c.token.style.color = heat(dmg);
      c.token.classList.toggle('long', dmg > 99);
      if (dmg > c.dmg && c.dmg >= 0) bump(c.token, 1.28);
      c.dmg = dmg;
    }
    if (f.lives !== c.left) {
      const most = Math.max(f.boss ? 1 : st.rules.lives, f.lives, c.lives.childElementCount * (c.left >= 0 ? 1 : 0));
      if (c.lives.childElementCount !== most) c.lives.replaceChildren(...Array.from({ length: most }, () => h('i')));
      Array.from(c.lives.children).forEach((dot, k) => dot.classList.toggle('on', k < f.lives));
      c.lives.setAttribute('aria-label', `Còn ${f.lives} mạng`);
      if (f.lives < c.left && c.lives.children[f.lives]) bump(c.lives.children[f.lives]!, 2.2);
      c.el.classList.toggle('out', f.lives <= 0);
      c.left = f.lives;
    }
    if (f.hammer !== c.weapon.last || (f.hammer > 0 && f.weapon !== c.kind)) {
      c.weapon.last = f.hammer;
      c.weapon.el.hidden = f.hammer <= 0;
      c.weapon.value.textContent = String(f.hammer);
      if (f.weapon !== c.kind) {
        c.kind = f.weapon;
        c.weapon.pic.replaceChildren(icon(WEAPON_ICONS[f.weapon] ?? ICONS[HAMMER]));
        c.weapon.el.setAttribute('aria-label', `${ITEM_NAMES[WEAPON_KINDS[f.weapon]!]}, còn dùng được ${WEAPON_USES[f.weapon]} lần khi mới nhặt`);
      }
    }
    if (f.charm !== c.charm.last) {
      c.charm.last = f.charm;
      c.charm.el.hidden = !f.charm;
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
    timer(c.chili, f.chiliT, BUFF_TICKS);
    timer(c.bun, f.bunT, BUFF_TICKS);
    timer(c.guard, f.guardT, GUARD_MAX);
    const mood: Mood = st.phase === OVER ? (st.winner === f.team ? 'win' : 'sad')
      : f.act === DEAD || f.act === OUT ? 'sad'
      : f.act === STUN ? 'hurt' : 'idle';
    const face = masked ? null : f.char;
    if (mood !== c.p.mood || face !== c.p.char) {
      kit.now = st.tick / 60;
      kit.show(c.p, face, mood, c.hat);
    }
  };

  return {
    el,
    /** `pal`: the second player at this keyboard, or -1. */
    match(st: State, who: readonly Who[], me: number, pal: number) {
      people = who;
      mineIs = me;
      palIs = pal;
      count = Math.min(st.fighters.length, cards.length);
      const teams = inTeams(st);
      el.className = `hud ${count > 2 ? 'crowd' : 'duel'}${teams ? ' teams' : ''}`;
      const sides: [HTMLElement[], HTMLElement[]] = [[], []];
      for (let i = 0; i < count; i++) {
        const c = cards[i]!;
        const f = st.fighters[i]!;
        const mine = i === me || i === pal;
        const right = teams ? f.team !== 0 : i >= Math.ceil(count / 2);
        const role = pal >= 0 && mine ? '' : mine ? 'Bạn' : who[i]?.human ? '' : f.boss ? 'Trùm' : 'Máy';
        sides[right ? 1 : 0].push(c.el);
        c.el.className = `card${right ? ' right' : ''}${mine ? ' mine' : ''}${f.boss ? ' boss' : ''} team-${f.team}`;
        c.tag.textContent = role;
        c.tag.className = `tag ${mine ? 'you' : 'bot'}`;
        c.tag.hidden = !role;
        c.skill.hidden = !mine; // the others' cooldown is their own business
        c.call.textContent = !mine ? 'Coi chừng!' : i === me && pal >= 0 ? 'Bấm T: ulti' : 'Bấm I: ulti';
        c.key.textContent = i === me && pal >= 0 ? 'R' : 'U';
        c.dmg = c.left = -1;
        c.char = '';
        c.hat = who[i]?.hat ?? 0;
        kit.show(c.p, who[i]?.masked ? null : f.char, 'idle', c.hat);
        update(c, f, i, st);
      }
      wings[0].replaceChildren(...sides[0]);
      wings[1].replaceChildren(...sides[1]);
    },
    update(st: State) {
      for (let i = 0; i < count; i++) update(cards[i]!, st.fighters[i]!, i, st);
    },
  };
}
