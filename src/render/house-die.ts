// The xí ngầu of the house: rattled in a porcelain bowl at the top of the screen every now and
// then, and the face it lands on decides which surprise hits everybody (State.die, State.dieT).

import { DIE_SHOWN, DIE_TICKS } from '../game/data.ts';
import { ENERGY, OIL } from '../game/types.ts';
import { usingTouch } from '../touch.ts';
import { C, type FxLayer } from './contracts.ts';
import { FONT, bulbs, calm, giftSign, print, smooth } from './item-fx.ts';
import { itemArt } from './items-new.ts';
import { bake, dots, line, oval, put, sprite, type Paint, type Sprite } from './props.ts';
import { REST_PITCH, REST_YAW, drawDie } from './shots/dice.ts';
import { clamp01, dust, fill, filled, outBack, path, type Art } from './skill-shots.ts';

type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const COBALT = '#2C62B8';
const COBALT_LITE = '#7FA9E3';
const GLAZE = '#F6FAFF';
const PLUM = '#5B3A73';

// ---------------------------------------------------------------- the bowl, its rim around (0, 0)

const RIM = 51;
const bowlBack = sprite(-66, -26, 66, 26, (p) => {
  p.shape('#DCE8F7', oval(0, 0, RIM, 14));
  p.detail((g) => {
    fill(g, '#B9CDE8', oval(0, 4, RIM - 9, 9));
    line(g, COBALT, 2.4, oval(0, 0.5, RIM - 6, 10.6));
  });
}, { ink: 4, border: 10 });

const bowlFront = sprite(-66, -12, 66, 66, (p) => {
  p.shape(GLAZE, path('M-20 41L20 41L22 52C22 55 -22 55 -22 52Z'));
  p.detail((g) => line(g, COBALT, 3, path('M-20 48C-8 50 8 50 20 48')));
  const body = path(`M${-RIM} 0C-46 18 46 18 ${RIM} 0C51 24 36 44 18 45L-18 45C-36 44 -51 24 ${-RIM} 0Z`);
  filled(p, GLAZE, body, (g) => {
    fill(g, '#D3E1F4', path('M24 60C40 40 48 24 47 0L60 0L60 60Z'));
    // The border every such bowl has: a band of waves between two lines.
    line(g, COBALT, 2.4, path('M-52 3C-44 22 44 22 52 3'));
    line(g, COBALT, 2.4, path('M-52 13C-42 32 42 32 52 13'));
    for (let i = -4; i <= 4; i++) {
      const x = i * 10.6;
      const y = 22.4 - (x * x) / 190;
      line(g, COBALT, 2.6, (h) => {
        h.arc(x, y, 3.6, Math.PI * 0.9, TAU * 0.98);
        h.arc(x + 1.4, y - 0.2, 1.5, 0, Math.PI);
      });
    }
    // A carp, in three strokes.
    fill(g, COBALT, path('M-13 36C-8 29 5 29 10 35C5 41 -8 42 -13 36Z'));
    fill(g, COBALT, path('M8 35L18 29.500C16 33 16 37 18 41Z'));
    fill(g, COBALT_LITE, path('M-3 32C1 34 1 38 -3 40C3 40 6 38 6 35.500C6 33 3 31.500 -3 32Z'));
    dots(g, GLAZE, [[-8.4, 34.6, 1.4]]);
  });
}, { ink: 4, border: 10 });

// ---------------------------------------------------------------- what it can bring

const buffaloHead = sprite(-46, -42, 46, 42, (p) => {
  p.shape('#E9DCC6', path('M-12 -14C-30 -12 -39 -20 -38 -34C-30 -26 -20 -25 -8 -25L8 -25C20 -25 30 -26 38 -34C39 -20 30 -12 12 -14Z'));
  for (const s of [-1, 1]) p.shape('#7E6A97', oval(s * 24, -5, 9, 5, s * 0.4));
  p.shape('#7E6A97', path('M-17 -16C-8 -24 8 -24 17 -16C20 -4 15 6 16 14C16 28 -16 28 -16 14C-15 6 -20 -4 -17 -16Z'));
  p.shape('#F1B9C6', oval(0, 17, 17, 10.5));
  p.detail((g) => {
    dots(g, C.ink, [[-6.4, 15, 2.6], [6.4, 15, 2.6]]);
    dots(g, '#fff', [[-8, -4, 5], [8, -4, 5]]);
    dots(g, C.ink, [[-6.6, -3, 2.7], [6.6, -3, 2.7]]);
    line(g, C.ink, 3.6, path('M-15 -12L-4 -8M15 -12L4 -8'));
  });
  // Steam: it is not coming to say hello.
  for (const s of [-1, 1]) p.shape('#fff', oval(s * 25, 23, 7, 4.6, s * 0.3), 3);
}, { ink: 3.8, border: 9 });

const whirl = sprite(-42, -42, 42, 42, (p) => {
  for (const [x, y, w] of [[0, -23, 27], [3, -8, 20], [-1, 6, 13.5], [2, 18, 8]] as const) {
    filled(p, '#CFE9FF', (g) => g.roundRect(x - w, y - 7.5, w * 2, 15, 7.5), (g) => fill(g, '#8CC3F2', oval(x + w * 0.4, y + 7, w, 6)));
  }
  p.detail((g) => {
    dots(g, C.ink, [[-7, -9, 2.8], [8, -9, 2.8]]);
    line(g, C.ink, 2.8, path('M-3 -4.500C-1 -2.500 2 -2.500 4 -4.500'));
  });
  p.at(27, 10, 0.6, () => p.shape(C.pandan, path('M-9 0C-5 -7 5 -7 10 0C5 7 -5 7 -9 0Z'), 3));
}, { ink: 3.8, border: 9 });

interface Fate { lines: readonly string[]; paper: string; text: string; art: Art; size: number }
/** By face, in the order of SURPRISES. The colour and the picture never change, so that a two is wind at first sight. */
const FATES: readonly Fate[] = [
  { lines: ['Trâu tới!'], paper: '#FF9A85', text: C.ink, art: buffaloHead, size: 76 },
  { lines: ['Gió lốc!'], paper: '#A6E3F4', text: C.ink, art: whirl, size: 86 },
  { lines: ['Cúp điện!'], paper: PLUM, text: '#FFF3B0', art: bulbs[0], size: 78 },
  { lines: ['Sàn trơn', 'mỡ!'], paper: '#D5EC9A', text: C.ink, art: () => itemArt(OIL), size: 76 },
  { lines: ['Mưa', 'hòm quà!'], paper: '#FFC1D4', text: C.ink, art: giftSign, size: 78 },
  { lines: ['Cả bàn', 'nạp ulti!'], paper: '#FFD25E', text: C.ink, art: () => itemArt(ENERGY), size: 76 },
];

const PIC = 88; // middle of the picture, from the middle of the bowl
const WORDS = 123;
const TALL = 31; // half the height of the ticket
/** The ticket that comes out from under the bowl; the bowl stands on its left end. */
const tickets = FATES.map((f) => print(f.lines.join(''), () => {
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `100px ${FONT}`;
  const wide = Math.max(...f.lines.map((l) => probe.measureText(l).width)) / 100;
  const size = Math.min(f.lines.length > 1 ? 27 : 38, 134 / wide);
  const end = WORDS + wide * size + 17;
  const paint: Paint = (p) => {
    p.shape(f.paper, (g) => {
      g.moveTo(0, -TALL);
      g.lineTo(end, -TALL);
      for (let i = 0; i < 4; i++) { // torn off a roll
        const y = -TALL + (i * TALL) / 2;
        g.lineTo(end, y + 4);
        g.arc(end, y + TALL / 4, TALL / 4 - 3.6, -Math.PI / 2, Math.PI / 2, true);
      }
      g.lineTo(end, TALL);
      g.lineTo(0, TALL);
      g.closePath();
    });
    p.detail((g) => {
      g.globalAlpha = 0.4;
      line(g, '#fff', 3, (h) => {
        h.moveTo(8, -TALL + 6);
        h.lineTo(end - 12, -TALL + 6);
      });
      g.globalAlpha = 1;
      g.font = `${size}px ${FONT}`;
      g.fillStyle = f.text;
      f.lines.forEach((text, i) => g.fillText(text, WORDS, f.lines.length > 1 ? -5 + i * 25.5 : size * 0.35));
    });
  };
  return bake(-10, -TALL - 10, end + 12, TALL + 10, paint, { ink: 4, border: 10 });
}));

// ---------------------------------------------------------------- the show

const LANDS = DIE_TICKS - DIE_SHOWN;
const LEAVES = DIE_TICKS - 15;
const HINT = 125; // ticks the note about a picked item stays, in the same place (item-fx.ts)

/** Four cards along the top leave a narrow window no room between them (see .hud in style.css). */
const crowded = (fighters: number): boolean =>
  !usingTouch() && fighters > 2 && innerWidth - 970 < 350 * Math.min(innerHeight / 720, innerWidth / 900);

function show(g: G, w: number, h: number, face: number, a: number, away: number, dodge: number, fighters: number): void {
  const still = calm.matches;
  const u = Math.max(Math.min(h / 720, w / 900) * 1.05, 0.56 * Math.min(devicePixelRatio || 1, 2));
  const wide = w > h * 1.3;
  const ticket: Sprite = tickets[face]!();
  const reach = ticket.x + ticket.w - 12;
  const open = a < LANDS + 2 ? 0 : still ? 1 : Math.min(1.04, outBack(clamp01((a - LANDS - 1) / 9)));
  const drop = still ? 1 : outBack(clamp01((a + 1) / 13));
  const lift = Math.max(clamp01((a - LEAVES) / 14) ** 2, away);
  const high = usingTouch() ? 0.24 : crowded(fighters) ? 0.2 : 0.1;
  // Aside means to the left, under the cards; an upright picture only has room further down.
  const y = h * high + (wide ? h * Math.max(0, 0.2 - high) : 118 * u) * dodge;
  g.save();
  g.translate(w * (wide ? 0.5 - 0.32 * dodge : 0.5), y - (1 - drop + lift) * (y + 80 * u));
  g.scale(u, u);
  g.translate((-(reach - RIM) / 2) * Math.min(1, open), 0);

  if (open > 0) {
    // Slides out from under the bowl.
    g.save();
    g.beginPath();
    g.rect(0, -70, reach + 60, 140);
    g.clip();
    const back = (1 - open) * reach;
    put(g, ticket, -back, 8);
    const f = FATES[face]!;
    const art = f.art();
    const beat = still ? 0 : Math.sin((a - LANDS) * 0.22);
    put(g, art, PIC - back - (art.x + art.w / 2) * (f.size / art.h), 7 - (art.y + art.h / 2) * (f.size / art.h), beat * 0.07, (f.size / art.h) * (1 + beat * 0.03));
    g.restore();
  }

  const p = clamp01(a / LANDS);
  const loose = still ? 0 : 1 - p;
  const since = a - LANDS;
  const rock = p < 1 && !still ? Math.sin(a * 0.95) * 0.1 * Math.min(1, loose * 4) : 0;
  g.rotate(rock);
  put(g, bowlBack(), 0, 0);
  const hop = still ? 0 : Math.abs(Math.sin(p * Math.PI * 5)) * (8 + 24 * loose);
  const flat = since >= 0 && since < 20 && !still ? 0.24 * Math.exp(-since / 4) * Math.cos(since * 0.8) : 0;
  const rest = loose ** 1.2;
  g.save();
  g.translate(Math.sin(a * 0.6) * 9 * Math.min(1, loose * 2), 2 - hop);
  g.scale(1 + flat, 1 - flat);
  drawDie(g, 0, -27, 26, face, REST_YAW + rest * 17, REST_PITCH - rest * 12, rest * 3, null, 3.6, 4);
  g.restore();
  put(g, bowlFront(), 0, 0);
  if (since >= 0 && since < 12 && !still) {
    for (const s of [-1, 1]) put(g, dust[s > 0 ? 0 : 1]!(), s * (30 + since * 2.4), -6 - since, 0, 0.7 * (1 - since / 12) + 0.01);
  }
  g.restore();
}

export function createHouseDie(): FxLayer {
  let away = 0; // steps out of the way of the banners
  let hint = 0;
  let dodge = 0; // ... and of the note about an item
  let moving = false;
  return {
    add(ev) {
      for (const e of ev) if (e.t === 'pick') hint = HINT;
    },
    update(dt, s) {
      hint -= dt;
      away = clamp01(away + (s.ultT > 0 ? dt : -dt) / 9);
      if (s.dieT <= 0) {
        dodge = 0;
        moving = false;
        return;
      }
      if (hint > 0 && !moving) {
        moving = true;
        if (DIE_TICKS - s.dieT < 3) dodge = 1; // not on screen yet
      }
      if (moving) dodge = Math.min(1, dodge + dt / 12);
    },
    under() {},
    over() {},
    screen(g, w, h, s) {
      if (s.dieT > 0 && away < 1) show(g, w, h, s.die, DIE_TICKS - s.dieT, smooth(away), smooth(dodge), s.fighters.length);
    },
    clear() {
      away = hint = dodge = 0;
      moving = false;
    },
  };
}
