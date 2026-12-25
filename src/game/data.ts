import { li } from './chars/li.ts';
import { na } from './chars/na.ts';
import { meo } from './chars/meo.ts';
import { vit } from './chars/vit.ts';
import { mon } from './chars/mon.ts';
import { bot } from './chars/bot.ts';
import { ma } from './chars/ma.ts';
import { mi } from './chars/mi.ts';
import { ngo } from './chars/ngo.ts';
import { coc } from './chars/coc.ts';
import { rong } from './chars/rong.ts';
import { cua } from './chars/cua.ts';
import { roi } from './chars/roi.ts';
import { ship } from './chars/ship.ts';
import { phin } from './chars/phin.ts';
import { chuon } from './chars/chuon.ts';
import { hoang } from './chars/hoang.ts';
import { heavy, hit, light, type Character, type Move } from './moves.ts';
import type { CharId, Rules, ShotKind } from './types.ts';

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
export const MAP_TICKS = 70;
export const SPLIT_GAP = 115; // how far each half slides
export const SPLIT_TICKS = 660;

export const ENERGY_FULL = 100;
export const SKILL_COOLDOWN = 420;
/** A teammate this close, with this much energy, can join an ultimate while the world stands still. */
export const DUO_NEAR = { x: 175, y: 130 };
export const DUO_COST = 50;
export const DUO_FREEZE = 84;
export const CALL_TICKS = 80;
export const ULT_FREEZE = 42;
export const MIX_TICKS = 420;
export const SWAP_TICKS = 56; // the show after two players traded characters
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
/** The house xí ngầu: ticks from the throw until it is put away, and how many of them it lies still. */
export const DIE_TICKS = 190;
export const DIE_SHOWN = 125;
export const RAGE = 50; // energy for everybody

// Leaving this box costs a life.
export const BLAST = { x: 1360, top: -1050, bottom: 640 };

export const HALF_W = 24;
export const HEIGHT = 88;
export const LIVES = 3;
export const BUFF_TICKS = 480;
export const BUN_SCALE = 1.5;
export const DURIAN_FUSE = 62;
export const DURIAN_RADIUS = 175;

export const BURN_EVERY = 22;
export const ICE_TICKS = 95;
/** The longest guard any move gives, for the timer in the HUD. */
export const GUARD_MAX = 260;
export const BALLOON_TICKS = 480;
export const CRACK_TICKS = 300;
export const DARK_TICKS = 540;
export const DEFAULT_RULES: Rules = { lives: LIVES, crates: 1, events: true, endless: false };

/** What replaces the neutral attack while armed, and how often: hammer, pan, rod, water pistol. */
export const WEAPONS: readonly Move[] = [
  heavy('Búa kẹo mút', 'hammer', 38, [hit(13, 17, 62, -48, 46, 15, 9, 13, 0.9, -0.55)], { push: [{ f: 11, vx: 5 }], heavy: false }),
  light('Chảo chống dính', 'back', 25, [hit(6, 10, 54, -46, 40, 9, 7, 8, 0.85, -0.6)], { reflect: [3, 14] }),
  light('Cần câu', 'overhead', 36, [hit(12, 16, 165, -44, 42, 7, 11, 0, 1, -0.3, { pull: true })]),
  light('Súng nước', 'aim', 13, [], { shot: { f: 4, kind: 'water' } }),
];
export const WEAPON_USES: readonly number[] = [5, 8, 6, 16];

export const CHARS: Record<CharId, Character> = {
  li, na, meo, vit, mon, bot, ma, mi, ngo, coc, rong, cua, roi, ship, phin, chuon, hoang,
};

export const CHAR_IDS = Object.keys(CHARS) as CharId[];

export interface ShotSpec {
  vx: number; vy: number; g: number; r: number; life: number; dmg: number; kb: number; ks: number;
  bounce?: boolean; back?: number; drag?: number; seek?: number;
  /** Where it appears; default: the hand. */
  at?: 'self' | 'foe' | 'above' | 'edge' | 'sky' | 'below' | 'front' | 'feet';
  both?: boolean; // every other shot of a volley goes the other way
  lanes?: number[]; // heights a volley from the edge is spread over
  floor?: boolean; // starts on the ground below that place
  ring?: boolean; // a volley in all directions
  fan?: { n: number; dx: number; dy: number }; // a volley side by side
  box?: [w: number, h: number]; // half sizes; a rectangle instead of a circle
  arm?: number; // ticks of warning before it can hurt
  every?: number; // goes through targets, hitting each again after this many ticks
  blast?: number; // explodes with this radius
  pop?: boolean; // explodes when its time is up
  fall?: number; // waits high above, then drops at this speed and explodes on the ground
  stick?: boolean; // rests where it lands
  walk?: boolean; // runs along the ground
  crawl?: boolean; // hugs the ground and ends where it ends
  haunt?: number; // hangs over the nearest opponent, following at this speed
  through?: boolean; // ignores platforms
  follow?: boolean; // stays with its owner
  suck?: number; // drags opponents towards itself
  up?: boolean; // launches upwards
  slow?: number; burn?: number; root?: number; ice?: number; // status effects, in ticks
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
  hair: { vx: 11, vy: 0, g: 0, r: 15, life: 32, dmg: 4, kb: 5, ks: 3, at: 'self', ring: true },
  geyser: { vx: 0, vy: 0, g: 0, r: 0, life: 70, dmg: 11, kb: 9.5, ks: 8, at: 'foe', floor: true, arm: 32, box: [46, 150], every: 999, through: true, up: true },
  goo: { vx: 11, vy: -6, g: 0.4, r: 22, life: 90, dmg: 5, kb: 4, ks: 2, slow: 260 },
  leaf: { vx: 0, vy: 7, g: 0.35, fan: { n: 7, dx: 3.1, dy: 0 }, r: 17, life: 70, dmg: 5, kb: 5.5, ks: 4, at: 'self' },

  bigslip: { vx: 0, vy: 13, g: 0.25, r: 40, life: 130, dmg: 8, kb: 7, ks: 6, at: 'sky', through: true, ult: true },
  firework: { vx: 0, vy: 0, g: 0, r: 0, life: 27, dmg: 8, kb: 6.5, ks: 6, at: 'foe', arm: 99, pop: true, blast: 130, through: true, ult: true },
  bigluffa: { vx: 14.5, vy: 0, g: 0, r: 108, life: 210, dmg: 28, kb: 10, ks: 10, at: 'edge', through: true, every: 60, ult: true },
  duck: { vx: 12.5, vy: 0, g: 0, r: 32, life: 230, dmg: 5, kb: 6, ks: 4.5, at: 'edge', lanes: [0, 26, 8, 44, 18], through: true, every: 90, ult: true },
  meteor: { vx: 0, vy: 0, g: 0, r: 95, life: 140, dmg: 27, kb: 11, ks: 10, at: 'foe', arm: 44, fall: 32, blast: 250, through: true, ult: true },
  beam: { vx: 0, vy: 0, g: 0, r: 0, life: 88, dmg: 3, kb: 5, ks: 0.5, box: [520, 44], every: 9, follow: true, through: true, ult: true },
  spirit: { vx: 6, vy: 0, g: 0, r: 20, life: 170, dmg: 4, kb: 4.5, ks: 3.5, at: 'self', ring: true, seek: 0.31, through: true, ult: true },
  bigbread: { vx: 0, vy: 0, g: 0, r: 60, life: 140, dmg: 28, kb: 11, ks: 10, at: 'front', arm: 36, fall: 32, blast: 280, through: true, ult: true },

  marble: { vx: 0, vy: 6, g: 0.4, r: 15, life: 260, dmg: 4, kb: 5, ks: 3, at: 'sky', bounce: true },
  buffalo: { vx: 13, vy: 0, g: 0, r: 66, life: 260, dmg: 15, kb: 9, ks: 8, at: 'edge', through: true, every: 120 },

  chili: { vx: 12, vy: -2, g: 0.32, r: 15, life: 42, dmg: 4, kb: 5, ks: 3 },

  // more specials
  water: { vx: 15, vy: -1, g: 0.18, r: 14, life: 34, dmg: 2, kb: 5, ks: 1 },
  cracker: { vx: 0, vy: 0, g: 0, r: 12, life: 24, dmg: 5, kb: 6, ks: 4, at: 'feet', arm: 99, pop: true, blast: 66, through: true },
  lantern: { vx: 2.4, vy: 0, g: 0, r: 25, life: 210, dmg: 6, kb: 5.5, ks: 4 },
  hat: { vx: 1.4, vy: -15, g: 0.55, r: 26, life: 60, dmg: 6, kb: 7, ks: 5, up: true, every: 24, through: true },
  dropegg: { vx: 0, vy: 2, g: 0.6, r: 19, life: 140, dmg: 11, kb: 7, ks: 7, at: 'self', blast: 84 },
  quake: { vx: 7.5, vy: 0, g: 0, r: 26, life: 46, dmg: 6, kb: 7, ks: 4, at: 'feet', both: true, crawl: true, every: 999, up: true },
  crust: { vx: 0, vy: -7, g: 0.5, r: 24, life: 430, dmg: 5, kb: 5, ks: 3, at: 'self', fan: { n: 3, dx: 4.2, dy: 0 }, arm: 24, stick: true, up: true, slow: 90 },
  tear: { vx: 0, vy: 3, g: 0.35, r: 17, life: 80, dmg: 4, kb: 5, ks: 3, at: 'self', fan: { n: 5, dx: 2.6, dy: 0 }, slow: 40 },
  butter: { vx: 0, vy: 0, g: 0.5, r: 12, life: 230, dmg: 2, kb: 4, ks: 1, at: 'feet', box: [30, 10], stick: true, arm: 8, up: true, slow: 100 },
  gust: { vx: 12, vy: 0, g: 0, r: 46, life: 30, dmg: 5, kb: 10, ks: 5, every: 999, through: true },
  mud: { vx: 9.5, vy: -6.5, g: 0.45, r: 19, life: 90, dmg: 3.5, kb: 5, ks: 3, slow: 130 },
  raincloud: { vx: 0, vy: 0, g: 0, r: 0, life: 300, dmg: 2, kb: 2.5, ks: 0, at: 'above', box: [46, 200], arm: 30, every: 34, haunt: 2.6, through: true, slow: 50 },
  fireball: { vx: 9.5, vy: 0, g: 0, r: 26, life: 58, dmg: 6.5, kb: 6, ks: 4, burn: 70 },
  smoke: { vx: 3, vy: 0, g: 0, r: 58, life: 170, dmg: 2, kb: 2, ks: 0, at: 'front', drag: 0.94, every: 30, through: true, slow: 60 },
  pearl: { vx: 6, vy: -4, g: 0, r: 22, life: 280, dmg: 5, kb: 6, ks: 4, at: 'self', seek: 0.27, every: 45, through: true, burn: 50 },
  bubble: { vx: 5.5, vy: -1, g: -0.015, r: 21, life: 130, dmg: 3, kb: 5, ks: 2, at: 'self', fan: { n: 5, dx: 0.9, dy: 1.1 }, drag: 0.985, up: true, root: 36 },
  puppethead: { vx: 14, vy: -3.4, g: 0.12, r: 28, life: 70, dmg: 10, kb: 7, ks: 8, back: 0.46, through: true },
  dummy: { vx: 0, vy: 0, g: 0.5, r: 34, life: 95, dmg: 14, kb: 8, ks: 10, at: 'self', stick: true, arm: 14, pop: true, blast: 112 },
  string: { vx: 15, vy: 0, g: 0, r: 20, life: 36, dmg: 4, kb: 1, ks: 0, root: 95 },
  parcel: { vx: 9, vy: -7.5, g: 0.5, r: 23, life: 78, dmg: 13, kb: 8, ks: 10, bounce: true, pop: true, blast: 108 },
  puddle: { vx: 0, vy: 0, g: 0.5, r: 12, life: 200, dmg: 2, kb: 4, ks: 1, at: 'feet', box: [54, 12], stick: true, arm: 6, every: 36, up: true, burn: 60, slow: 60 },
  icecube: { vx: 10.5, vy: -3, g: 0.2, r: 20, life: 58, dmg: 5, kb: 3, ks: 1, ice: 46 },
  dart: { vx: 17, vy: 0, g: 0, r: 14, life: 36, dmg: 2.8, kb: 5, ks: 4 },
  twister: { vx: 4.6, vy: 0, g: 0, r: 0, life: 130, dmg: 3, kb: 8, ks: 2, at: 'self', floor: true, box: [38, 78], crawl: true, every: 34, up: true, suck: 1.1 },
  minifly: { vx: 7, vy: 0, g: 0, r: 16, life: 230, dmg: 3, kb: 4, ks: 2, at: 'self', ring: true, seek: 0.3, through: true },

  spit: { vx: 11, vy: -4, g: 0.3, r: 22, life: 80, dmg: 9, kb: 6.5, ks: 7, slow: 150 },
  stink: { vx: 0, vy: 0, g: 0, r: 52, life: 120, dmg: 2, kb: 2, ks: 0, at: 'feet', every: 28, through: true, slow: 70 },
  tail: { vx: 3.6, vy: -6, g: 0.55, r: 22, life: 230, dmg: 5, kb: 6.5, ks: 4, at: 'self', walk: true, every: 50, up: true },
  booger: { vx: 7, vy: -7, g: 0.5, r: 17, life: 260, dmg: 4, kb: 1, ks: 0, at: 'self', fan: { n: 3, dx: 2.6, dy: 1.4 }, stick: true, root: 75 },

  // more ultimates
  shout: { vx: 13, vy: 0, g: 0, r: 0, life: 110, dmg: 17, kb: 9, ks: 10, at: 'self', both: true, box: [46, 190], every: 999, through: true, slow: 150, ult: true },
  thunder: { vx: 0, vy: 0, g: 0, r: 0, life: 40, dmg: 7, kb: 6.5, ks: 4, at: 'foe', floor: true, arm: 28, box: [36, 420], every: 999, through: true, up: true, ult: true },
  dragon: { vx: 10.5, vy: 0, g: 0, r: 0, life: 270, dmg: 3, kb: 5, ks: 2.5, at: 'edge', box: [170, 190], every: 13, through: true, burn: 140, ult: true },
  megaclaw: { vx: 0, vy: 0, g: 0, r: 0, life: 56, dmg: 15, kb: 10, ks: 9, at: 'foe', arm: 38, box: [96, 88], every: 999, through: true, up: true, ult: true },
  bigdice: { vx: 0, vy: 0, g: 0.42, r: 50, life: 82, dmg: 14, kb: 8.5, ks: 8, bounce: true, pop: true, blast: 170, ult: true },
  carp: { vx: 1.5, vy: -23, g: 0.52, r: 36, life: 110, dmg: 7, kb: 7, ks: 6, at: 'below', both: true, through: true, every: 60, up: true, ult: true },
  scooter: { vx: 14, vy: 0, g: 0, r: 40, life: 210, dmg: 7, kb: 7, ks: 5.5, at: 'edge', both: true, lanes: [0, 0, 150, 0, 290], through: true, every: 90, ult: true },
  flood: { vx: 9, vy: 0, g: 0, r: 0, life: 320, dmg: 7, kb: 7, ks: 5, at: 'edge', box: [190, 62], every: 40, through: true, burn: 90, slow: 90, ult: true },
  stinkbomb: { vx: 0, vy: 0, g: 0, r: 0, life: 150, dmg: 3.5, kb: 2.5, ks: 0, at: 'self', box: [330, 130], arm: 10, every: 22, through: true, slow: 90, pop: true, blast: 330, ult: true },
  storm: { vx: 2.2, vy: 0, g: 0, r: 0, life: 210, dmg: 3, kb: 7, ks: 2.5, at: 'front', floor: true, box: [84, 240], every: 17, through: true, up: true, suck: 3.6, ult: true },
};

export const ITEM_NAMES = [
  'Búa kẹo mút', 'Trà sữa', 'Ớt hiểm', 'Bánh bao', 'Sầu riêng', 'Kẹo loạn não', 'Mặt nạ tráo hồn', 'Bánh chưng hẹn giờ',
  'Dao cắt bánh', 'Tấm vé đổi map', 'Lì xì', 'Dây thun', 'Chanh muối', 'Loa kẹo kéo', 'Mỡ hành', 'Nam châm',
  'Băng cát xét', 'Đĩa than xước', 'Gà trống gáy', 'Gương phản đòn', 'Mưa bi ve',
  'Chảo chống dính', 'Cần câu', 'Súng nước', 'Chùm bong bóng', 'Kem cây', 'Bùa hộ mệnh', 'Dây pháo', 'Nước tăng lực',
  'Dép xỏ lộn', 'Gương biến hình',
] as const;

/** How often each item comes out of a crate, same order as ITEM_NAMES. */
export const ITEM_WEIGHTS = [
  6, 8, 7, 7, 5, 5, 8, 6, 5, 9, 4, 6, 6, 6, 5, 5, 5, 5, 5, 5, 5, 6, 5, 6, 5, 6, 4, 5, 4, 5, 9,
];
