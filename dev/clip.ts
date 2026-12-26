// Film strip of something really happening in a match, with every layer the game draws.
//
//   /dev/clip.html?char=ngo&move=4            move 0-7, "skill", "ult"; air=1 starts it in the air
//     &foe=mon &gap=70 &foeY=0                who stands where (gap may be negative)
//     &hold=40                                keeps the button down that long (charged moves)
//     &again=1                                keeps tapping the button (combos)
//     &from=0 &every=6 &frames=12             which ticks to show
//     &item=21                                picks that item up first (then does the move, if any)
//     &event=dark|wind|gifts|buffalo|oil|rage the house xí ngầu is thrown at tick 0 and shows this
//     &mate=mi &join=14                       a teammate behind you; joins the ultimate at that tick (use move=ult)
//     &mate=mi &call=1                        ... or only asks for one
//     &yard=demo|<code>                       a home-made arena, `demo` has all six gadgets
//     &map=0..6 &bg=pale|dark &zoom=0.8 &cols=4 &w=560 &h=380 &x= &y=   the camera
//     &set=iceT:90,burnT:200                  sets fields of the foe (me.x:.. for the player) at the start
import '@fontsource/coiny/latin-400.css';
import '@fontsource/coiny/vietnamese-400.css';
import '@fontsource/mali/latin-700.css';
import '@fontsource/mali/vietnamese-700.css';
import { DIE_TICKS } from '../src/game/data.ts';
import { YARD } from '../src/game/maps.ts';
import { createState, isUp, step } from '../src/game/sim.ts';
import { SURPRISES, ATK, ATTACK, DOWN, DURIAN, FIGHT, RIGHT, SKILL, SPC, ULT, UP, type CharId, type Ev } from '../src/game/types.ts';
import { tidy, unpack } from '../src/game/yard.ts';
import { cast, setCast } from '../src/render/cast.ts';
import { createDuoFx } from '../src/render/duo-fx.ts';
import { createEffects, drawBuffs } from '../src/render/effects.ts';
import { drawFighter } from '../src/render/fighter.ts';
import { createHouseDie } from '../src/render/house-die.ts';
import { createItemFx } from '../src/render/item-fx.ts';
import { drawNewItem, warmItems } from '../src/render/items-new.ts';
import { drawCrate, drawItem, drawShot } from '../src/render/props.ts';
import { createShotFxA } from '../src/render/shots/a.ts';
import { createShotFxB } from '../src/render/shots/b.ts';
import { BEHIND, drawNewShot } from '../src/render/shots/index.ts';
import { createSkillFx, warmSkills } from '../src/render/skill-fx.ts';
import { drawSkillShot } from '../src/render/skill-shots.ts';
import { createStatusFx, drawStatus } from '../src/render/status.ts';
import { createTrapFx, drawTraps } from '../src/render/traps.ts';
import { drawWeapon } from '../src/render/weapons.ts';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all(['60px Coiny', '800 27px "Baloo 2"'].map((f) => document.fonts.load(f, 'Đánh ừ ộ')));
warmItems();
warmSkills();

const demo = tidy({
  name: 'Sân thử bẫy', scene: num('scene', 0), float: false, ice: false,
  plats: [{ x0: -600, x1: 600, y: 0, h: 140 }, { x0: -420, x1: -200, y: -160, h: 0 }, { x0: 200, x1: 420, y: -160, h: 0, move: { dx: 0, dy: -120 } }],
  traps: [0, 1, 2, 3, 4, 5, 5].map((kind, i) => ({ kind, on: 0, x: 80 + i * 170, dir: i % 2 ? 1 : -1 })),
})!;
const yard = q.has('yard') ? unpack(q.get('yard')!) ?? demo : null;
const cast2 = [{ char: (q.get('char') ?? 'li') as CharId, team: 0 }, { char: (q.get('foe') ?? 'mon') as CharId, team: 1 }];
if (q.has('mate')) cast2.push({ char: q.get('mate') as CharId, team: 0 }, { char: 'vit', team: 1 });
setCast(0, ['Bạn', 'Máy', 'Bạn thân', 'Máy 2'], cast2.map((c) => c.team), false);
const s = createState(cast2, 1, yard ? YARD : num('map', 0), undefined, yard);
while (s.phase !== FIGHT) step(s, [], []);
s.crateT = s.eventT = 1e9;
const [me, foe] = [s.fighters[0]!, s.fighters[1]!];
const ground = s.plats[0]!.y;
Object.assign(me, { x: -60, y: ground - (q.has('air') ? 170 : 0), on: q.has('air') ? -1 : 0, face: 1, energy: 100, vy: 0 });
const foeY = num('foeY', 0);
Object.assign(foe, { x: -60 + num('gap', 70), y: ground + foeY, on: foeY ? -1 : 0, face: -1, dmg: num('dmg', 20) });
if (q.has('mate')) {
  Object.assign(s.fighters[2]!, { x: me.x - 80, y: ground, on: 0, face: 1, energy: 60 });
  Object.assign(s.fighters[3]!, { x: foe.x + 220, y: ground, on: 0, face: -1 });
}
for (const part of (q.get('set') ?? '').split(',').filter(Boolean)) {
  const [key, value] = part.split(':') as [string, string];
  if (key.startsWith('me.')) Object.assign(me, { [key.slice(3)]: Number(value) });
  else Object.assign(foe, { [key]: Number(value) });
}

const fx = createEffects();
const layers = [createItemFx(), createSkillFx(), createShotFxA(), createShotFxB(), createTrapFx(), createDuoFx(), createHouseDie(), createStatusFx()];
const look = { t: 0, sub: 0, won: false, hat: num('hat', 0), rim: '#FFF9EF', weapon: drawWeapon };
const m = q.get('move');
const aim = m === 'skill' ? SKILL : m === 'ult' ? ULT : m === null ? 0 : [0, RIGHT, UP, DOWN][Number(m) % 4]! | (Number(m) > 3 ? SPC : ATK);
const press = (t: number): number => {
  if (t < 2) return 0;
  if (q.has('again')) return (t - 2) % 4 < 2 ? aim : 0;
  return t - 2 <= num('hold', 0) ? aim : 0;
};

const [w, h, cols, zoom] = [num('w', 560), num('h', 380), num('cols', 4), num('zoom', 0.8)];
const [from, every, frames] = [num('from', 0), num('every', 6), num('frames', 12)];
const canvas = document.createElement('canvas');
canvas.width = cols * w;
canvas.height = Math.ceil(frames / cols) * h;
canvas.style.display = 'block';
document.body.append(canvas);
const g = canvas.getContext('2d')!;
const cam = { x: num('x', 40), y: num('y', ground - 90) };

const shots = (behind: boolean, t: number) => {
  for (const o of s.shots) {
    if (o.age < 0 || BEHIND.has(o.kind) !== behind) continue;
    drawShot(g, o, t);
    drawSkillShot(g, o, t, s);
    drawNewShot(g, o, t, s);
  }
};
const cell = document.createElement('canvas'); // for the full-screen parts of the layers
function frame(n: number, tick: number): void {
  const t = tick / 60;
  g.save();
  g.translate((n % cols) * w, Math.floor(n / cols) * h);
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.fillStyle = q.get('bg') === 'dark' ? '#4A4F92' : '#D9F1F8';
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(zoom, zoom);
  g.translate(-cam.x, -cam.y);
  g.fillStyle = q.get('bg') === 'dark' ? '#6A68B4' : '#CDE8A9';
  for (const p of s.plats) g.fillRect(p.x0, p.y, p.x1 - p.x0, p.h || 18);
  drawTraps(g, s, t);
  fx.under(g);
  for (const l of layers) l.under(g, s, t);
  for (const c of s.crates) drawCrate(g, c, t);
  for (const it of s.items) (it.kind <= DURIAN ? drawItem : drawNewItem)(g, it, t);
  shots(true, t);
  const order = me.act === ATTACK ? [3, 2, 1, 0] : [0, 1, 2, 3];
  for (const i of order) {
    const f = s.fighters[i];
    if (!f || !isUp(f)) continue;
    look.rim = cast.tints[i]!;
    look.t = t;
    for (const front of [false, true]) {
      if (front) drawFighter(g, f, f.x, f.y, look);
      g.save();
      g.translate(f.x, f.y);
      drawBuffs(g, f, t, front);
      drawStatus(g, f, t, front);
      g.restore();
    }
  }
  shots(false, t);
  for (const l of layers) l.over(g, s, t);
  fx.over(g);
  g.restore();
  // Layers reset the transform for their screen part, so that goes through a canvas of its own.
  cell.width = w;
  cell.height = h;
  const c = cell.getContext('2d')!;
  for (const l of layers) l.screen(c, w, h, s, t);
  g.drawImage(cell, 0, 0);
  g.fillStyle = q.get('bg') === 'dark' ? '#fff' : '#4A2A57';
  g.font = '12px sans-serif';
  g.fillText(String(tick), 6, 14);
  g.strokeStyle = '#ffffff99';
  g.strokeRect(0.5, 0.5, w - 1, h - 1);
  g.restore();
}

if (q.has('item')) s.items.push({ id: 9999, kind: num('item', 0), x: me.x, y: me.y, vx: 0, vy: 0, on: 0, age: 20 });
if (q.has('event')) {
  s.die = SURPRISES.indexOf(q.get('event') as 'dark');
  s.dieT = DIE_TICKS;
}
const last = from + every * (frames - 1);
for (let tick = 0; tick <= last; tick++) {
  if (tick >= from && (tick - from) % every === 0) frame((tick - from) / every, tick);
  const ev: Ev[] = [];
  if (tick === 0 && s.dieT > 0) ev.push({ t: 'roll', face: s.die });
  step(s, [press(tick), 0, q.has('mate') && (tick === num('join', -1) || (q.has('call') && tick === 1)) ? ULT : 0, 0], ev);
  s.eventT = Math.max(s.eventT, 1e6);
  fx.add(ev, s);
  fx.update(1, s);
  for (const l of layers) {
    l.add(ev, s);
    l.update(1, s);
  }
}
document.title = 'xong';
