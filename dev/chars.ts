// Contact sheet: /dev/chars.html?c=meo,vit&k=2 draws every pose of the given characters.
// &only=basic|moves, &hat=3 puts an accessory on.
import { CHARS as DATA, CHAR_IDS } from '../src/game/data.ts';
import { ATTACK, STUN, type CharId, type Fighter } from '../src/game/types.ts';
import { AIR_INDEX, createState, EXTRA_INDEX, SKILL_INDEX, ULT_INDEX } from '../src/game/sim.ts';
import type { Move } from '../src/game/moves.ts';
import { drawWeapon } from '../src/render/weapons.ts';
import { drawFighter } from '../src/render/fighter.ts';

const q = new URLSearchParams(location.search);
const ids = (q.get('c')?.split(',') ?? CHAR_IDS) as CharId[];
const k = Number(q.get('k') ?? 1.6);
const only = q.get('only'); // "basic" or "moves"

const CELL_W = 150;
const CELL_H = 175;
const COLS = 8;

type Shot = [string, Partial<Fighter>, number?, boolean?];
const basic: Shot[] = [
  ['đứng', {}, 0.6], ['chớp mắt', {}, 2.1], ['chạy 1', { vx: 7, x: 5 }], ['chạy 2', { vx: 7, x: 30 }],
  ['nhảy', { on: -1, vy: -11 }], ['rơi', { on: -1, vy: 10 }], ['trúng đòn', { act: STUN, stun: 14, on: -1 }],
  ['choáng', { act: STUN, stun: 40, on: -1 }, 0.98], ['% cao', { dmg: 140 }, 0.6], ['thắng', {}, 0.27, true],
  ['cầm búa', { hammer: 3 }, 0.6], ['quay trái', { face: -1 }, 0.6],
];

for (const id of ids) {
  const c = DATA[id];
  const all: [string, Move, number][] = [
    ...c.moves.map((m, i): [string, Move, number] => [`${i}`, m, i]),
    ...Object.entries(c.air ?? {}).map(([i, m]): [string, Move, number] => [`không trung ${i}`, m!, AIR_INDEX + Number(i)]),
    ...(c.extra ?? []).map((m, i): [string, Move, number] => [`nối ${i}`, m, EXTRA_INDEX + i]),
    ['kỹ năng', c.skill, SKILL_INDEX], ['tuyệt chiêu', c.ult, ULT_INDEX],
  ];
  const moves: Shot[] = all.flatMap(([slot, m, i]): Shot[] => {
    const a = m.hits[0]?.a ?? m.shot?.f ?? m.cast?.f ?? m.gain?.f ?? 8;
    const last = m.hits.at(-1);
    return [
      [`${slot} ${m.name}: đà`, { act: ATTACK, move: i, af: Math.round(a * 0.62), on: i >= AIR_INDEX && i < EXTRA_INDEX ? -1 : 0 }],
      [`${slot} ${m.name}`, { act: ATTACK, move: i, af: last ? Math.round((last.a + last.b) / 2) : a + 1, on: i >= AIR_INDEX && i < EXTRA_INDEX ? -1 : 0 }],
    ];
  });
  const shots = only === 'basic' ? basic : only === 'moves' ? moves : [...basic, ...moves];
  const canvas = document.createElement('canvas');
  const rows = Math.ceil(shots.length / COLS);
  canvas.width = COLS * CELL_W * k;
  canvas.height = rows * CELL_H * k;
  canvas.style.cssText = 'display:block;width:100%';
  const title = document.createElement('h2');
  title.textContent = `${DATA[id].name} (${id})`;
  title.style.margin = '6px 10px';
  document.body.append(title, canvas);
  const g = canvas.getContext('2d')!;
  g.scale(k, k);
  shots.forEach(([label, over, t = 0.6, won = false], n) => {
    const x = (n % COLS) * CELL_W + CELL_W / 2;
    const y = Math.floor(n / COLS) * CELL_H + 142;
    g.strokeStyle = '#8fd06a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 60, y);
    g.lineTo(x + 60, y);
    g.stroke();
    const f: Fighter = { ...createState([{ char: id, team: 0 }], 1).fighters[0]!, x: 0, ...over };
    drawFighter(g, f, x, y, { t, sub: 0, won, hat: Number(q.get('hat') ?? 0), rim: '#FFF9EF', weapon: drawWeapon });
    g.fillStyle = '#4A2A57';
    g.font = '11px sans-serif';
    g.textAlign = 'center';
    g.fillText(label, x, y + 22);
  });
}
