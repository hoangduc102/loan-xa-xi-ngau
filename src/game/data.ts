import type { CharId, ShotKind } from './types.ts';

export interface Platform {
  x0: number;
  x1: number;
  y: number;
  h: number; // thickness; 0 = soft platform you can jump up through
}

export const PLATS: readonly Platform[] = [
  { x0: -620, x1: 620, y: 0, h: 128 }, // main slab
  { x0: -985, x1: -775, y: -30, h: 0 }, // side clouds, across a gap
  { x0: 775, x1: 985, y: -30, h: 0 },
  { x0: -510, x1: -280, y: -150, h: 0 },
  { x0: 280, x1: 510, y: -150, h: 0 },
  { x0: -150, x1: 150, y: -262, h: 0 },
  { x0: -760, x1: -590, y: -300, h: 0 },
  { x0: 590, x1: 760, y: -300, h: 0 },
];

/** Centres of platforms 1-7 for each map; the widths never change. */
export const LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[-880, -30], [880, -30], [-395, -150], [395, -150], [0, -262], [-675, -300], [675, -300]],
  [[-880, -70], [890, -250], [-430, -135], [250, -285], [-95, -215], [-690, -250], [600, -390]],
  [[-880, -190], [880, -190], [-245, -165], [245, -165], [0, -325], [-560, -255], [560, -255]],
];
export const MAP_NAMES = ['Ban ngày', 'Hoàng hôn', 'Đêm trăng'] as const;
export const MAP_TICKS = 70;
export const MOON_GRAVITY = 0.7;
export const SPLIT_GAP = 115; // how far each half slides
export const SPLIT_TICKS = 660;

export const ENERGY_FULL = 100;
export const SKILL_COOLDOWN = 420;
export const ULT_FREEZE = 42;
export const MIX_TICKS = 420;
export const SWAP_TICKS = 330;
export const BOMB_TICKS = 330;
export const BOMB_RADIUS = 205;
export const BAND_TICKS = 540;
export const BAND_LENGTH = 230;
export const OIL_TICKS = 540;
export const DANCE_TICKS = 130;
export const TINY_TICKS = 480;
export const TINY_SCALE = 0.58;
export const MAGNET_TICKS = 330;
export const PARTY_TICKS = 600;
export const DRAG_TICKS = 360;
export const MIRROR_TICKS = 480;
export const WIND_TICKS = 330;
export const EVENT_WARNING = 100;

// Leaving this box costs a life.
export const BLAST = { x: 1360, top: -1050, bottom: 640 };

export const HALF_W = 24;
export const HEIGHT = 88;
export const LIVES = 3;
export const BUFF_TICKS = 480;
export const HAMMER_USES = 5;
export const BUN_SCALE = 1.5;
export const DURIAN_FUSE = 62;
export const DURIAN_RADIUS = 175;

export type Pose =
  | 'jab' | 'dash' | 'upper' | 'sweep' | 'throw' | 'headbutt' | 'spin' | 'slam' | 'hammer'
  | 'roll' | 'boo' | 'pulse' | 'kick' | 'rocket';

export interface Hit {
  a: number; // first active tick
  b: number; // last active tick
  x: number; // circle, relative to the feet, x forward
  y: number;
  r: number;
  dmg: number;
  kb: number; // knockback at 0%
  ks: number; // extra knockback per 100%
  dx: number; // launch direction, x forward
  dy: number;
  g?: number; // hits of the same group connect once per target
  out?: boolean; // launch away from the attacker, whatever side the target is on
}

export interface Move {
  name: string;
  pose: Pose;
  total: number;
  hits: Hit[];
  push?: { f: number; vx?: number; vy?: number }[];
  shot?: { f: number; kind: ShotKind; spread?: number[] };
  cast?: { f: number; kind: ShotKind; n?: number; gap?: number }; // a volley: n shots, gap ticks apart
  rise?: boolean; // once per airtime
  dive?: { f: number; hold: number }; // falls fast from f, waits at hold until landing
  blink?: { f: number; dist: number };
  safe?: [number, number]; // ticks that cannot be hit
  armor?: [number, number]; // ticks that take damage without flinching
  heavy?: boolean;
}

export interface Character {
  id: CharId;
  name: string;
  kind: string;
  blurb: string;
  size: number;
  run: number;
  jump: number;
  gravity: number;
  airJumps: number;
  weight: number;
  moves: Move[]; // light: neutral, side, up, down; then the same for special
  skill: Move;
  ult: Move;
}

type H = Partial<Hit>;
type M = Partial<Move>;

// Shared shapes for the simple attacks. Characters override what makes them different.
const light = (pose: Pose, total: number, base: Hit) => (name: string, h: H = {}, m: M = {}): Move =>
  ({ name, pose, total, hits: [{ ...base, ...h }], ...m });

const jab = light('jab', 17, { a: 4, b: 6, x: 46, y: -38, r: 27, dmg: 4, kb: 4.6, ks: 2.5, dx: 0.9, dy: -0.45 });
const upper = light('upper', 25, { a: 5, b: 10, x: 6, y: -100, r: 38, dmg: 6, kb: 6.5, ks: 5, dx: 0.15, dy: -1 });
const sweep = light('sweep', 25, { a: 5, b: 9, x: 0, y: -10, r: 55, dmg: 5, kb: 6, ks: 3.5, dx: 0.45, dy: -0.9, out: true });

const dash = (name: string, vx: number, h: H = {}, m: M = {}): Move => ({
  name, pose: 'dash', total: 27, push: [{ f: 4, vx }],
  hits: [{ a: 6, b: 11, x: 42, y: -36, r: 29, dmg: 7, kb: 5.6, ks: 5, dx: 0.85, dy: -0.55, ...h }], ...m,
});

const lunge = (name: string, f: number, vx: number, h: H = {}, m: M = {}): Move => ({
  name, pose: 'headbutt', total: f + 30, heavy: true, push: [{ f, vx }],
  hits: [{ a: f, b: f + 7, x: 38, y: -42, r: 35, dmg: 13, kb: 8, ks: 14, dx: 0.88, dy: -0.5, ...h }], ...m,
});

const rise = (name: string, f: number, vy: number, h: H = {}, m: M = {}): Move => ({
  name, pose: 'spin', total: f + 35, heavy: true, rise: true, push: [{ f, vy }],
  hits: [{ a: f, b: f + 13, x: 0, y: -60, r: 48, dmg: 9, kb: 7, ks: 10, dx: 0.3, dy: -0.95, out: true, ...h }], ...m,
});

const slam = (name: string, f: number, r: number, dmg: number, m: M = {}): Move => ({
  name, pose: 'slam', total: f + 37, heavy: true, push: [{ f: 5, vy: -8 }], dive: { f, hold: f + 5 },
  hits: [
    { a: f, b: f + 5, x: 0, y: -8, r: 34, dmg: dmg - 2, kb: 8, ks: 8, dx: 0.3, dy: 1, g: 0, out: true },
    { a: f + 6, b: f + 10, x: 0, y: -14, r, dmg, kb: 7.5, ks: 11, dx: 0.7, dy: -0.8, g: 1, out: true },
  ], ...m,
});

const toss = (name: string, f: number, kind: ShotKind, m: M = {}): Move =>
  ({ name, pose: 'throw', total: f + 22, heavy: true, shot: { f, kind }, hits: [], ...m });

export const HAMMER_MOVE: Move = {
  name: 'Búa kẹo mút', pose: 'hammer', total: 38, heavy: true, push: [{ f: 11, vx: 5 }],
  hits: [{ a: 13, b: 17, x: 62, y: -48, r: 46, dmg: 15, kb: 9, ks: 13, dx: 0.9, dy: -0.55 }],
};

const CHARS_BASE: Record<CharId, Omit<Character, 'skill' | 'ult'>> = {
  li: {
    id: 'li', name: 'Nhóc Lì', kind: 'Bé trai',
    blurb: 'Cân bằng, dép ném ra tự bay về',
    size: 1, run: 7.4, jump: 14.4, gravity: 1, airJumps: 2, weight: 1.06,
    moves: [
      jab('Vả dép', { x: 50, r: 29, dmg: 5 }),
      dash('Dép lướt', 11.5, { x: 46, r: 32, dmg: 8 }),
      upper('Hất dép', { x: 12 }),
      sweep('Quét chân', { x: 34, y: -12, r: 34, dx: 0.35, dy: -0.95, out: false }, { pose: 'kick' }),
      toss('Dép bay về', 11, 'slipper'),
      lunge('Đá bay', 12, 15, { x: 44, y: -30, dmg: 12 }, { pose: 'kick', push: [{ f: 12, vx: 15, vy: -4 }] }),
      rise('Dép lốc xoáy', 6, -17.6),
      slam('Giậm gót', 14, 80, 11),
    ],
  },
  na: {
    id: 'na', name: 'Mãng Cầu', kind: 'Bé gái',
    blurb: 'Đèn ông sao đánh xa, giữ khoảng cách tốt',
    size: 0.96, run: 7, jump: 14.8, gravity: 0.94, airJumps: 2, weight: 0.95,
    moves: [
      jab('Chọc đèn', { a: 5, b: 9, x: 64, y: -40, r: 28, dmg: 5 }, { total: 21 }),
      dash('Xoay váy', 9, { x: 30, r: 40, dmg: 6 }, { pose: 'spin' }),
      upper('Giơ đèn', { a: 6, y: -118, r: 34, dmg: 7 }, { total: 28 }),
      sweep('Vẽ vòng', { r: 60, dmg: 5 }, { total: 27 }),
      toss('Thả sao', 12, 'star'),
      {
        name: 'Múa đèn', pose: 'spin', total: 50, heavy: true,
        push: [{ f: 10, vx: 9 }, { f: 16, vx: 9 }, { f: 22, vx: 9 }, { f: 28, vx: 6 }],
        hits: [
          { a: 10, b: 13, x: 24, y: -44, r: 46, dmg: 3, kb: 5, ks: 0, dx: 1, dy: -0.35, g: 0 },
          { a: 17, b: 20, x: 24, y: -44, r: 46, dmg: 3, kb: 5, ks: 0, dx: 1, dy: -0.35, g: 1 },
          { a: 26, b: 30, x: 28, y: -46, r: 52, dmg: 8, kb: 8, ks: 13.5, dx: 0.8, dy: -0.65, g: 2 },
        ],
      },
      rise('Đèn trời', 7, -18.5, { dmg: 7 }),
      {
        name: 'Pháo hoa', pose: 'pulse', total: 46, heavy: true,
        hits: [{ a: 16, b: 21, x: 0, y: -46, r: 96, dmg: 11, kb: 8, ks: 11.5, dx: 0.8, dy: -0.7, out: true }],
      },
    ],
  },
  meo: {
    id: 'meo', name: 'Mèo Mướp', kind: 'Động vật',
    blurb: 'Nhanh, ra đòn liên tục, dễ bị văng xa',
    size: 0.95, run: 8.4, jump: 14.6, gravity: 1, airJumps: 2, weight: 1.05,
    moves: [
      jab('Tát mèo', { a: 3, b: 5, dmg: 3 }, { total: 14 }),
      dash('Lướt cào', 12.5, { dmg: 7, r: 32 }, { total: 25 }),
      upper('Cào ngược', { a: 4, b: 9 }, { total: 23 }),
      sweep('Quét đuôi', { a: 4, b: 8 }, { total: 22 }),
      toss('Lăn trái mướp', 9, 'luffa'),
      lunge('Húc đầu', 11, 16.5, { dmg: 13, r: 38 }),
      rise('Mèo bay xoáy', 5, -17.5, { dmg: 8 }),
      slam('Rơi mông', 14, 70, 9),
    ],
  },
  vit: {
    id: 'vit', name: 'Vịt Nón', kind: 'Động vật',
    blurb: 'Tròn và lì đòn, ném trứng từ xa',
    size: 1, run: 6.8, jump: 14.4, gravity: 0.97, airJumps: 3, weight: 1.06,
    moves: [
      jab('Mổ', { a: 5, b: 8, x: 50, y: -46, r: 26, dmg: 5 }, { pose: 'headbutt', total: 20 }),
      dash('Trượt bụng', 11.5, { a: 6, b: 14, x: 36, y: -22, r: 30, dx: 0.6, dy: -0.8 }, { total: 30 }),
      upper('Vẫy cánh', { a: 6, b: 13, x: 0, r: 42, dmg: 7 }, { total: 28 }),
      sweep('Đạp nước', { a: 6, b: 11, dmg: 6 }, { total: 27 }),
      toss('Trứng muối', 12, 'egg'),
      lunge('Cạp lao', 16, 15.5, { dmg: 14 }),
      rise('Vịt phản lực', 7, -18, { dmg: 10 }),
      slam('Bom mông', 17, 84, 12),
    ],
  },
  mon: {
    id: 'mon', name: 'Ú Chôm', kind: 'Quái vật',
    blurb: 'To, chậm, khó bị văng, đòn nào cũng đau',
    size: 1.22, run: 6.4, jump: 14.2, gravity: 1.05, airJumps: 2, weight: 1.46,
    moves: [
      jab('Tát gai', { a: 7, b: 10, x: 46, r: 30, dmg: 7, kb: 5.5, ks: 4 }, { total: 25 }),
      dash('Ủi bụng', 9.5, { a: 8, b: 15, x: 30, r: 34, dmg: 9 }, { total: 34, armor: [6, 15] }),
      upper('Xù lông', { a: 8, b: 13, x: 4, y: -92, r: 42, dmg: 9 }, { total: 32 }),
      sweep('Giậm chân', { a: 8, b: 12, r: 62, dmg: 8 }, { total: 32 }),
      {
        name: 'Ợ hơi', pose: 'boo', total: 52, heavy: true,
        hits: [{ a: 18, b: 26, x: 74, y: -50, r: 56, dmg: 13, kb: 10, ks: 10, dx: 1, dy: -0.35 }],
      },
      {
        name: 'Lăn tròn', pose: 'roll', total: 62, heavy: true, armor: [12, 34],
        push: [{ f: 14, vx: 10 }, { f: 20, vx: 11 }, { f: 26, vx: 11 }, { f: 32, vx: 10 }],
        hits: [{ a: 14, b: 38, x: 6, y: -38, r: 42, dmg: 14, kb: 8, ks: 12.5, dx: 0.75, dy: -0.75 }],
      },
      rise('Nhảy ú ù', 9, -18.5, { dmg: 12, r: 44 }, { pose: 'upper' }),
      slam('Đè bẹp', 19, 96, 15),
    ],
  },
  bot: {
    id: 'bot', name: 'Tút Cơm', kind: 'Robot',
    blurb: 'Phóng vá cơm thật xa, xì hơi nước để bay',
    size: 1.06, run: 6.5, jump: 13.8, gravity: 1.08, airJumps: 1, weight: 1.12,
    moves: [
      jab('Gõ vá', { a: 5, b: 8, x: 52, dmg: 5 }, { total: 20 }),
      dash('Bánh xe', 12, { a: 7, b: 15, y: -26, dmg: 8 }, { total: 32 }),
      upper('Bật nắp nồi', { a: 6, b: 14, y: -112, r: 32, dmg: 7 }, { total: 28 }),
      sweep('Xoay hông', { a: 6, b: 12, y: -34, r: 58, dmg: 7 }, { total: 30, pose: 'spin' }),
      toss('Phóng vá cơm', 15, 'paddle'),
      {
        name: 'Húc sôi', pose: 'headbutt', total: 54, heavy: true,
        push: [{ f: 14, vx: 11 }, { f: 20, vx: 11 }, { f: 26, vx: 12 }],
        hits: [
          { a: 14, b: 17, x: 46, y: -42, r: 32, dmg: 3, kb: 6, ks: 0, dx: 1, dy: -0.2, g: 0 },
          { a: 20, b: 23, x: 46, y: -42, r: 32, dmg: 3, kb: 6, ks: 0, dx: 1, dy: -0.2, g: 1 },
          { a: 27, b: 32, x: 48, y: -42, r: 36, dmg: 9, kb: 8.5, ks: 13.5, dx: 0.9, dy: -0.5, g: 2 },
        ],
      },
      rise('Xì hơi nước', 6, -13, { b: 30, y: -10, r: 34, dmg: 8, dy: 1, dx: 0.2, kb: 6, ks: 6 }, {
        pose: 'rocket', total: 46,
        push: [{ f: 6, vy: -13 }, { f: 11, vy: -13 }, { f: 16, vy: -13 }, { f: 21, vy: -13 }, { f: 26, vy: -12 }],
      }),
      slam('Rơi tạ', 18, 88, 13),
    ],
  },
  ma: {
    id: 'ma', name: 'Ma Gòn', kind: 'Ma',
    blurb: 'Lơ lửng, biến mất rồi hù sau lưng',
    size: 0.98, run: 6.8, jump: 12.6, gravity: 0.78, airJumps: 3, weight: 0.8,
    moves: [
      jab('Liếm', { a: 5, b: 8, x: 54, r: 25, dmg: 4 }, { total: 19 }),
      dash('Lướt bông', 12, { x: 26, r: 36, dmg: 6 }, { safe: [4, 9], total: 30 }),
      upper('Trồi lên', { y: -94, r: 40, dmg: 6 }),
      sweep('Quất khăn rằn', { r: 58, dmg: 5 }),
      toss('Lửa ma trơi', 13, 'wisp'),
      {
        name: 'Hù!', pose: 'boo', total: 48, heavy: true, blink: { f: 14, dist: 230 }, safe: [6, 16],
        hits: [{ a: 18, b: 24, x: 8, y: -46, r: 58, dmg: 13, kb: 8, ks: 13, dx: 0.8, dy: -0.65, out: true }],
      },
      rise('Bay hơi', 6, -15.5, { dmg: 8 }, { safe: [4, 12] }),
      {
        name: 'Khóc nhè', pose: 'pulse', total: 50, heavy: true,
        hits: [{ a: 15, b: 24, x: 0, y: -40, r: 82, dmg: 9, kb: 7.5, ks: 10, dx: 0.6, dy: -0.85, out: true }],
      },
    ],
  },
  mi: {
    id: 'mi', name: 'Mì Giòn', kind: 'Đồ ăn',
    blurb: 'Nhỏ xíu, khó trúng, rải ớt tứ tung',
    size: 0.82, run: 8.8, jump: 15.2, gravity: 1.04, airJumps: 2, weight: 1.02,
    moves: [
      jab('Gõ đầu', { a: 3, b: 6, x: 50, y: -52, r: 32, dmg: 5 }, { pose: 'headbutt', total: 15 }),
      dash('Trượt bơ', 14, { a: 5, b: 11, x: 38, y: -24, r: 30, dmg: 6, dx: 0.6, dy: -0.8 }, { total: 26 }),
      upper('Húc ngò', { a: 4, b: 9, y: -112, dmg: 6 }, { total: 22 }),
      sweep('Rắc vụn', { a: 4, b: 9, r: 58 }, { total: 22 }),
      toss('Rải ớt', 9, 'chili', { shot: { f: 9, kind: 'chili', spread: [-6, -3, 0] } }),
      {
        name: 'Lăn bột', pose: 'roll', total: 44, heavy: true,
        push: [{ f: 10, vx: 14 }, { f: 16, vx: 14 }, { f: 22, vx: 12 }],
        hits: [{ a: 10, b: 27, x: 6, y: -42, r: 48, dmg: 13, kb: 8, ks: 14, dx: 0.8, dy: -0.65 }],
      },
      rise('Nướng bật', 4, -18.5, { dmg: 8 }),
      slam('Bẻ đôi', 12, 78, 9),
    ],
  },
};

export const CHARS = CHARS_BASE as Record<CharId, Character>; // completed just below

const SKILLS: Record<CharId, [skill: Move, ult: Move]> = {
  li: [
    { name: 'Dép hộ thân', pose: 'spin', total: 24, hits: [], cast: { f: 8, kind: 'orbit', n: 3 } },
    { name: 'Mưa dép tổ ong', pose: 'pulse', total: 60, hits: [], cast: { f: 10, kind: 'bigslip', n: 22, gap: 8 } },
  ],
  na: [
    { name: 'Bẫy sao', pose: 'throw', total: 28, hits: [], cast: { f: 9, kind: 'mine' } },
    { name: 'Đại hội pháo hoa', pose: 'pulse', total: 60, hits: [], cast: { f: 8, kind: 'firework', n: 6, gap: 20 } },
  ],
  meo: [
    {
      name: 'Vồ liên hoàn', pose: 'dash', total: 58, heavy: true,
      push: [{ f: 7, vx: 9 }, { f: 13, vx: 9 }, { f: 19, vx: 9 }, { f: 25, vx: 9 }, { f: 32, vx: 13 }],
      hits: [7, 13, 19, 25, 33].map((a, g) => ({
        a, b: a + 4, x: 34, y: -40, r: 40, dmg: g === 4 ? 8 : 3, kb: g === 4 ? 8 : 6, ks: g === 4 ? 11 : 0,
        dx: g === 4 ? 0.8 : 1, dy: g === 4 ? -0.6 : -0.22, g,
      })),
    },
    { name: 'Mướp khổng lồ', pose: 'pulse', total: 56, hits: [], cast: { f: 8, kind: 'bigluffa' } },
  ],
  vit: [
    { name: 'Đàn vịt con', pose: 'pulse', total: 30, hits: [], cast: { f: 8, kind: 'duckling', n: 3, gap: 13 } },
    { name: 'Vịt chạy đồng', pose: 'pulse', total: 60, hits: [], cast: { f: 8, kind: 'duck', n: 18, gap: 7 } },
  ],
  mon: [
    {
      name: 'Xù gai', pose: 'pulse', total: 46, heavy: true, armor: [3, 34], cast: { f: 15, kind: 'hair', n: 8 },
      hits: [{ a: 15, b: 20, x: 0, y: -44, r: 84, dmg: 10, kb: 8, ks: 9, dx: 0.8, dy: -0.7, out: true }],
    },
    { name: 'Thiên thạch chôm chôm', pose: 'pulse', total: 60, hits: [], cast: { f: 8, kind: 'meteor' } },
  ],
  bot: [
    { name: 'Cột hơi nước', pose: 'throw', total: 34, hits: [], cast: { f: 8, kind: 'geyser' } },
    { name: 'Tia cơm sôi', pose: 'boo', total: 122, hits: [], cast: { f: 18, kind: 'beam' } },
  ],
  ma: [
    { name: 'Kẹo dính', pose: 'throw', total: 28, hits: [], cast: { f: 10, kind: 'goo' } },
    { name: 'Đêm ma hội', pose: 'pulse', total: 60, hits: [], cast: { f: 8, kind: 'spirit', n: 14, gap: 9 } },
  ],
  mi: [
    {
      name: 'Mưa ngò', pose: 'spin', total: 40, hits: [], push: [{ f: 5, vy: -13 }],
      cast: { f: 14, kind: 'leaf', n: 7, gap: 2 },
    },
    { name: 'Ổ mì trời giáng', pose: 'pulse', total: 60, hits: [], cast: { f: 8, kind: 'bigbread' } },
  ],
};
for (const [id, [skill, ult]] of Object.entries(SKILLS)) {
  // Nothing knocks a fighter out of an ultimate once it has started.
  Object.assign(CHARS[id as CharId], { skill, ult: { ...ult, heavy: true, armor: [0, ult.total] } });
}

export const CHAR_IDS = Object.keys(CHARS) as CharId[];

export interface ShotSpec {
  vx: number; vy: number; g: number; r: number; life: number; dmg: number; kb: number; ks: number;
  bounce?: boolean; back?: number; drag?: number; seek?: number;
  at?: 'self' | 'foe' | 'edge' | 'sky' | 'front'; // where it appears; default: the hand
  box?: [w: number, h: number]; // half sizes; a rectangle instead of a circle
  arm?: number; // ticks of warning before it can hurt
  every?: number; // goes through targets, hitting each again after this many ticks
  blast?: number; // explodes with this radius
  stick?: boolean; // rests where it lands
  walk?: boolean; // runs along the ground
  through?: boolean; // ignores platforms
  follow?: boolean; // stays with its owner
  up?: boolean; // launches upwards
  slow?: number;
  ult?: boolean; // gives no energy back
}

export const SHOTS: Record<ShotKind, ShotSpec> = {
  luffa: { vx: 11.5, vy: -2, g: 0.45, r: 18, life: 80, dmg: 6, kb: 5.5, ks: 4, bounce: true },
  egg: { vx: 9, vy: -9.5, g: 0.5, r: 18, life: 110, dmg: 8, kb: 6, ks: 5 },
  slipper: { vx: 15, vy: -0.6, g: 0, r: 19, life: 90, dmg: 6, kb: 5.5, ks: 4.5, back: 0.5 },
  star: { vx: 9, vy: -0.5, g: 0, r: 22, life: 130, dmg: 7, kb: 6, ks: 5, drag: 0.95 },
  paddle: { vx: 17.5, vy: 0, g: 0, r: 20, life: 34, dmg: 8, kb: 6.5, ks: 6 },
  wisp: { vx: 5, vy: -2, g: 0, r: 17, life: 130, dmg: 5, kb: 4.5, ks: 3, seek: 0.24 },
  orbit: { vx: 0, vy: 0, g: 0, r: 22, life: 230, dmg: 4, kb: 5.5, ks: 2.5, follow: true, every: 26, through: true },
  mine: { vx: 5, vy: -5, g: 0.5, r: 42, life: 560, dmg: 14, kb: 8, ks: 8, arm: 26, stick: true, blast: 100 },
  duckling: { vx: 5.4, vy: -4, g: 0.5, r: 19, life: 210, dmg: 6, kb: 5.5, ks: 4, at: 'self', walk: true },
  hair: { vx: 11, vy: 0, g: 0, r: 15, life: 32, dmg: 4, kb: 5, ks: 3, at: 'self' },
  geyser: { vx: 0, vy: 0, g: 0, r: 0, life: 70, dmg: 11, kb: 9.5, ks: 8, at: 'foe', arm: 32, box: [46, 150], every: 999, through: true, up: true },
  goo: { vx: 11, vy: -6, g: 0.4, r: 22, life: 90, dmg: 5, kb: 4, ks: 2, slow: 260 },
  leaf: { vx: 0, vy: 0, g: 0.35, r: 17, life: 70, dmg: 5, kb: 5.5, ks: 4, at: 'self' },

  bigslip: { vx: 0, vy: 13, g: 0.25, r: 40, life: 130, dmg: 8, kb: 7, ks: 6, at: 'sky', through: true, ult: true },
  firework: { vx: 0, vy: 0, g: 0, r: 0, life: 27, dmg: 8, kb: 6.5, ks: 6, at: 'foe', arm: 99, blast: 130, through: true, ult: true },
  bigluffa: { vx: 14.5, vy: 0, g: 0, r: 108, life: 210, dmg: 28, kb: 10, ks: 10, at: 'edge', through: true, every: 60, ult: true },
  duck: { vx: 12.5, vy: 0, g: 0, r: 32, life: 230, dmg: 5, kb: 6, ks: 4.5, at: 'edge', through: true, every: 90, ult: true },
  meteor: { vx: 0, vy: 0, g: 0, r: 95, life: 140, dmg: 27, kb: 11, ks: 10, at: 'foe', arm: 44, blast: 250, through: true, ult: true },
  beam: { vx: 0, vy: 0, g: 0, r: 0, life: 88, dmg: 3, kb: 5, ks: 0.5, box: [520, 44], every: 9, follow: true, through: true, ult: true },
  spirit: { vx: 6, vy: 0, g: 0, r: 20, life: 170, dmg: 4, kb: 4.5, ks: 3.5, at: 'self', seek: 0.31, through: true, ult: true },
  bigbread: { vx: 0, vy: 0, g: 0, r: 60, life: 140, dmg: 28, kb: 11, ks: 10, at: 'front', arm: 36, blast: 280, through: true, ult: true },

  marble: { vx: 0, vy: 6, g: 0.4, r: 15, life: 260, dmg: 4, kb: 5, ks: 3, at: 'sky', bounce: true },
  buffalo: { vx: 13, vy: 0, g: 0, r: 66, life: 260, dmg: 15, kb: 9, ks: 8, at: 'edge', through: true, every: 120 },

  chili: { vx: 12, vy: -2, g: 0.32, r: 15, life: 42, dmg: 4, kb: 5, ks: 3 },
};

export const ITEM_NAMES = [
  'Búa kẹo mút', 'Trà sữa', 'Ớt hiểm', 'Bánh bao', 'Sầu riêng', 'Kẹo loạn não', 'Mặt nạ tráo hồn', 'Bánh chưng hẹn giờ',
  'Dao cắt bánh', 'Tấm vé đổi map', 'Lì xì', 'Dây thun', 'Chanh muối', 'Loa kẹo kéo', 'Mỡ hành', 'Nam châm',
  'Băng cát xét', 'Đĩa than xước', 'Gà trống gáy', 'Gương phản đòn', 'Mưa bi ve',
] as const;

/** How often each item comes out of a crate, same order as ITEM_NAMES. */
export const ITEM_WEIGHTS = [10, 9, 8, 8, 6, 6, 6, 7, 6, 6, 5, 7, 7, 7, 6, 6, 6, 6, 6, 6, 6];
