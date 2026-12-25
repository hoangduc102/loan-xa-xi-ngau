// The arenas. The first three share the cake and only rearrange it (sim.ts slides the pieces
// around); the others have ground of their own.

import { yardMap, type Yard } from './yard.ts';

export interface PlatDef {
  x0: number;
  x1: number;
  y: number;
  h: number; // thickness; 0 = soft platform you can jump up through
  /** Drifts back and forth by dx, dy within `period` ticks; `at` 0..1 shifts the start. */
  move?: { dx: number; dy: number; period: number; at?: number };
}

export interface MapDef {
  name: string;
  /** Only for maps that are not the cake. */
  ground?: readonly PlatDef[];
  spawnY: number; // fighters drop in from here
  gravity: number;
  ice?: boolean; // slippery everywhere
}

export const CAKE_MAPS = 3;
/** The number of the home-made arena of a match, one after the built-in ones. */
export const YARD = 7;

export const MAPS: readonly MapDef[] = [
  { name: 'Sàn bánh ban ngày', spawnY: -430, gravity: 1 },
  { name: 'Sàn bánh hoàng hôn', spawnY: -430, gravity: 1 },
  { name: 'Sàn bánh đêm trăng', spawnY: -430, gravity: 0.7 },
  {
    // Three boats on the river. The outer two drift, so the gaps keep changing.
    name: 'Chợ nổi', spawnY: -450, gravity: 1,
    ground: [
      { x0: -270, x1: 270, y: -10, h: 84 },
      { x0: -760, x1: -400, y: 10, h: 72, move: { dx: 70, dy: 0, period: 560 } },
      { x0: 400, x1: 760, y: 10, h: 72, move: { dx: -70, dy: 0, period: 560, at: 0.25 } },
      { x0: -120, x1: 120, y: -172, h: 0 }, // awning of the big boat
      { x0: -660, x1: -500, y: -138, h: 0, move: { dx: 70, dy: 0, period: 560 } },
      { x0: 500, x1: 660, y: -138, h: 0, move: { dx: -70, dy: 0, period: 560, at: 0.25 } },
      { x0: -390, x1: -230, y: -285, h: 0 }, // fruit poles
      { x0: 230, x1: 390, y: -285, h: 0 },
      { x0: -80, x1: 80, y: -390, h: 0, move: { dx: 260, dy: 0, period: 900 } }, // a basket on a pulley
    ],
  },
  {
    // Old town roofs of different heights. Between them it goes down to the street.
    name: 'Mái nhà phố', spawnY: -480, gravity: 1,
    ground: [
      { x0: -860, x1: -520, y: 60, h: 700 },
      { x0: -420, x1: -110, y: -50, h: 700 },
      { x0: -10, x1: 300, y: 40, h: 700 },
      { x0: 400, x1: 620, y: -100, h: 700 },
      { x0: 720, x1: 900, y: 50, h: 700 },
      { x0: -800, x1: -660, y: -95, h: 0 }, // water tank
      { x0: -330, x1: -190, y: -200, h: 0 }, // laundry
      { x0: 70, x1: 230, y: -118, h: 0 }, // awning
      { x0: 60, x1: 320, y: -300, h: 0, move: { dx: 0, dy: 70, period: 620 } }, // a sign on a crane
    ],
  },
  {
    // Rice terraces: real steps, and the middle is the hill to be king of.
    name: 'Ruộng bậc thang', spawnY: -480, gravity: 1,
    ground: [
      { x0: -840, x1: -500, y: 110, h: 640 },
      { x0: -500, x1: -190, y: 20, h: 730 },
      { x0: -190, x1: 190, y: -70, h: 820 },
      { x0: 190, x1: 470, y: 10, h: 740 },
      { x0: 470, x1: 840, y: 100, h: 650 },
      { x0: -700, x1: -540, y: -55, h: 0 }, // haystack
      { x0: 560, x1: 720, y: -65, h: 0 },
      { x0: -90, x1: 90, y: -225, h: 0 }, // watch hut
      { x0: -420, x1: -270, y: -240, h: 0, move: { dx: 660, dy: 0, period: 1100 } }, // a kite wandering across
    ],
  },
  {
    // Ice cream cave: everything slides, and scoops go up and down over the hole.
    name: 'Hang kem', spawnY: -450, gravity: 1, ice: true,
    ground: [
      { x0: -660, x1: -130, y: 0, h: 128 },
      { x0: 130, x1: 660, y: 0, h: 128 },
      { x0: -92, x1: 92, y: 40, h: 0, move: { dx: 0, dy: -230, period: 520 } },
      { x0: -560, x1: -380, y: -150, h: 0 },
      { x0: 380, x1: 560, y: -150, h: 0 },
      { x0: -300, x1: -180, y: -270, h: 0, move: { dx: 0, dy: 90, period: 460 } },
      { x0: 180, x1: 300, y: -270, h: 0, move: { dx: 0, dy: 90, period: 460, at: 0.5 } },
      { x0: -980, x1: -800, y: -60, h: 0 },
      { x0: 800, x1: 980, y: -60, h: 0 },
    ],
  },
];

/** The rules of a place; `yard` is the home-made arena of the match, if there is one. */
export function mapDef(map: number, yard: Yard | null): MapDef {
  if (map !== YARD || !yard) return MAPS[map] ?? MAPS[0]!;
  if (made?.of !== yard) made = { of: yard, def: yardMap(yard) };
  return made.def;
}
let made: { of: Yard; def: MapDef } | null = null;
/** Whose landscape, light and song a place has. */
export const sceneOf = (map: number, yard: Yard | null): number => (map === YARD ? yard?.scene ?? 0 : map);

/** Where a drifting platform is at a tick: 0 → 1 → 0, slowing down at the ends. No sines. */
export function drift(p: PlatDef, tick: number): number {
  if (!p.move) return 0;
  const u = ((tick / p.move.period + (p.move.at ?? 0)) % 1) * 2;
  const k = u < 1 ? u : 2 - u;
  return k * k * (3 - 2 * k);
}
