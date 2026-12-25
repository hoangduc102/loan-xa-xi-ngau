// Home-made arenas ("sân tự xây"): what they are made of, the limits, and the short code they
// travel in. A code comes from strangers, so everything read from one goes through `tidy`.

import type { MapDef, PlatDef } from './maps.ts';

/** The six gadgets are the six faces of a xí ngầu, in this order. */
export const SPRING = 0;
export const SPIKES = 1;
export const STOVE = 2;
export const FAN = 3;
export const SLING = 4;
export const JAR = 5;
export const TRAP_NAMES = ['Lò xo', 'Chông tre', 'Bếp than', 'Quạt máy', 'Ná bắn bi', 'Cái lu'] as const;

export interface Trap {
  kind: number;
  on: number; // platform it is fixed to
  x: number; // from the left edge of that platform
  dir: number; // 1 right, -1 left: fans and slings
}

export interface Yard {
  name: string;
  scene: number; // landscape, same numbers as MAPS
  float: boolean; // moon gravity
  ice: boolean;
  plats: PlatDef[]; // the widest solid one comes first
  traps: Trap[];
}

export const MAX_PLATS = 12;
export const MAX_TRAPS = 10;
export const NAME_LENGTH = 18;
/** Everything sits on this grid. */
export const GRID = 20;
/** Where things may stand, and how big they may be. */
export const BOX = { x: 960, top: -380, bottom: 200 };
export const SOFT = { least: 100, most: 900 };
export const SOLID = { least: 160, most: 1800 };
/** Thickness of a solid platform: slab, block, or all the way down. */
export const DEPTHS = [0, 60, 140, 700] as const;
export const REACH = { x: 400, y: 300 };
/** Half the room a gadget needs on its platform. */
export const TRAP_HALF = 30;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const snap = (v: number) => Math.round(v / GRID) * GRID || 0; // never -0, it would not survive JSON

/** Ticks for the way there and back. A drifting platform keeps about the same pace however far it goes. */
const periodOf = (dx: number, dy: number): number => Math.max(260, Math.round((Math.abs(dx) + Math.abs(dy)) * 3.6));

/** A platform within the limits. */
export function tidyPlat(p: { x0: number; x1: number; y: number; h: number; move?: { dx: number; dy: number } }): PlatDef {
  const h = DEPTHS.reduce((best, d) => (Math.abs(d - p.h) < Math.abs(best - p.h) ? d : best), 0 as number);
  const size = h ? SOLID : SOFT;
  const wide = clamp(snap(p.x1 - p.x0), size.least, size.most);
  const x0 = clamp(snap(p.x0), -BOX.x, BOX.x - wide);
  const y = clamp(snap(p.y), BOX.top, BOX.bottom);
  const dx = p.move ? clamp(snap(p.move.dx), Math.max(-REACH.x, -BOX.x - x0), Math.min(REACH.x, BOX.x - wide - x0)) : 0;
  const dy = p.move && !dx ? clamp(snap(p.move.dy), Math.max(-REACH.y, BOX.top - y), Math.min(REACH.y, BOX.bottom - y)) : 0;
  return { x0, x1: x0 + wide, y, h, ...(dx || dy ? { move: { dx: dx || 0, dy: dy || 0, period: periodOf(dx, dy) } } : {}) };
}

export const tidyName = (text: string): string =>
  [...text.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('').trim() || 'Sân chưa đặt tên';

const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;

/** Checks and straightens anything that claims to be an arena. Null when it cannot be played on. */
export function tidy(v: unknown): Yard | null {
  const o = v as Partial<Record<keyof Yard, unknown>> | null;
  if (typeof o !== 'object' || o === null || !Array.isArray(o.plats) || !Array.isArray(o.traps)) return null;
  if (!isInt(o.scene, 0, 6) || o.plats.length > MAX_PLATS || o.traps.length > MAX_TRAPS) return null;
  const plats: PlatDef[] = [];
  for (const p of o.plats as (Partial<PlatDef> | null)[]) {
    if (!p || ![p.x0, p.x1, p.y, p.h].every((n) => isInt(n, -5000, 5000))) return null;
    if (p.move && ![p.move.dx, p.move.dy].every((n) => isInt(n, -5000, 5000))) return null;
    plats.push(tidyPlat(p as PlatDef));
  }
  const order = plats.map((_, i) => i);
  const worth = (i: number) => (plats[i]!.h ? plats[i]!.x1 - plats[i]!.x0 : 0);
  const first = order.reduce((best, i) => (worth(i) > worth(best) ? i : best), 0);
  if (!plats.length || worth(first) === 0) return null; // nothing solid to stand on
  order.sort((a, b) => Number(b === first) - Number(a === first) || a - b);
  const traps: Trap[] = [];
  for (const t of o.traps as (Partial<Trap> | null)[]) {
    if (!t || !isInt(t.kind, 0, 5) || !isInt(t.on, 0, plats.length - 1) || !isInt(t.x, -5000, 5000)) return null;
    const p = plats[t.on]!;
    traps.push({ kind: t.kind, on: order.indexOf(t.on), x: clamp(snap(t.x), TRAP_HALF + 10, p.x1 - p.x0 - TRAP_HALF - 10), dir: t.dir === -1 ? -1 : 1 });
  }
  return {
    name: tidyName(typeof o.name === 'string' ? o.name : ''), scene: o.scene, float: o.float === true, ice: o.ice === true,
    plats: order.map((i) => plats[i]!), traps,
  };
}

/** The same thing seen as a map. */
export const yardMap = (y: Yard): MapDef => ({ name: y.name, ground: y.plats, spawnY: -480, gravity: y.float ? 0.7 : 1, ice: y.ice });

// ---------------------------------------------------------------- the code in a link

const VERSION = 1;
const TEXT = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** About a hundred letters for a full arena, so it fits into a link without a server. */
export function pack(y: Yard): string {
  const name = new TextEncoder().encode(y.name);
  const b: number[] = [VERSION, y.scene | (y.float ? 8 : 0) | (y.ice ? 16 : 0), name.length, ...name, y.plats.length];
  for (const p of y.plats) {
    const way = p.move?.dx ? 1 : p.move?.dy ? 2 : 0;
    b.push(p.x0 / GRID + 128, (p.x1 - p.x0) / GRID, p.y / GRID + 128, DEPTHS.indexOf(p.h as 0) | (way << 2));
    if (way) b.push((way === 1 ? p.move!.dx : p.move!.dy) / GRID + 128);
  }
  b.push(y.traps.length);
  for (const t of y.traps) b.push(t.kind | (t.dir < 0 ? 8 : 0) | (t.on << 4), t.x / GRID);
  b.push(b.reduce((sum, n) => (sum * 31 + n) & 255, 7));
  let out = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    for (let k = 0; k < Math.min(4, b.length - i + 1); k++) out += TEXT[(n >> (18 - k * 6)) & 63];
  }
  return out;
}

export function unpack(code: string): Yard | null {
  if (!/^[\w-]{8,400}$/.test(code)) return null;
  const b: number[] = [];
  for (let i = 0; i < code.length; i += 4) {
    let n = 0;
    for (let k = 0; k < 4; k++) n = (n << 6) | Math.max(0, TEXT.indexOf(code[i + k] ?? 'A'));
    for (let k = 0; k < Math.min(3, code.length - i - 1); k++) b.push((n >> (16 - k * 8)) & 255);
  }
  const sum = b.pop();
  if (b[0] !== VERSION || sum !== b.reduce((s, n) => (s * 31 + n) & 255, 7)) return null; // cut off or mistyped
  let at = 1;
  const next = () => b[at++] ?? 0;
  const look = next();
  const length = next();
  const name = new TextDecoder().decode(new Uint8Array(b.slice(at, (at += length))));
  const plats = Array.from({ length: Math.min(next(), MAX_PLATS) }, () => {
    const x0 = (next() - 128) * GRID;
    const wide = next() * GRID;
    const y = (next() - 128) * GRID;
    const kind = next();
    const far = kind >> 2 ? (next() - 128) * GRID : 0;
    return { x0, x1: x0 + wide, y, h: DEPTHS[kind & 3]!, ...(far ? { move: kind >> 2 === 1 ? { dx: far, dy: 0 } : { dx: 0, dy: far } } : {}) };
  });
  const traps = Array.from({ length: Math.min(next(), MAX_TRAPS) }, () => {
    const t = next();
    return { kind: t & 7, dir: t & 8 ? -1 : 1, on: t >> 4, x: next() * GRID };
  });
  return tidy({ name, scene: look & 7, float: (look & 8) > 0, ice: (look & 16) > 0, plats, traps });
}

// ---------------------------------------------------------------- the rhythm of the gadgets

/** Ticks of a full round, when the warning starts, and when it bites. 0: always or on touch. */
const BEAT: readonly (readonly [round: number, warn: number, from: number, to: number])[] = [
  [0, 0, 0, 0], [230, 118, 150, 212], [290, 156, 200, 272], [0, 0, 0, 0], [190, 146, 189, 190], [0, 0, 0, 0],
];

/**
 * What gadget number `i` is doing: resting, warning, or biting, and how far along (0..1).
 * Only depends on the tick, so nothing has to be stored or sent.
 */
export function beat(t: Trap, i: number, tick: number): { phase: 'rest' | 'warn' | 'on'; k: number } {
  const [round, warn, from, to] = BEAT[t.kind]!;
  if (!round) return { phase: 'rest', k: 0 };
  const at = (tick + i * 67) % round;
  if (at < warn) return { phase: 'rest', k: at / warn };
  if (at < from) return { phase: 'warn', k: (at - warn) / (from - warn) };
  if (at < to) return { phase: 'on', k: (at - from) / (to - from) };
  return { phase: 'rest', k: 0 };
}
