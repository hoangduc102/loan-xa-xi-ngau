// The home-made arenas kept on this machine, a few to start with, and the links they travel in.
// An arena is its code: nothing is stored on any server.

import { MAX_PLATS, pack, tidy, unpack, type Trap, type Yard } from './game/yard.ts';

export interface Kept { id: number; code: string }

export const MOST = 12;
const STORE = 'loan-xa-xi-ngau-san';

function load(): Kept[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((k): k is Kept => Number.isInteger(k?.id) && typeof k.code === 'string' && !!unpack(k.code)).slice(0, MOST);
  } catch {
    return [];
  }
}
let list = load();
const save = (): void => {
  try {
    localStorage.setItem(STORE, JSON.stringify(list));
  } catch { /* not remembered then */ }
};

export const kept = (): readonly Kept[] => list;

/** Stores an arena, in the place of `id` if that is given. Null when there is no room for another one. */
export function keep(code: string, id: number | null = null): Kept | null {
  const old = list.find((k) => k.id === id || (id === null && k.code === code));
  if (old) {
    old.code = code;
    save();
    return old;
  }
  if (list.length >= MOST) return null;
  const fresh = { id: 1 + Math.max(0, ...list.map((k) => k.id)), code };
  list = [fresh, ...list];
  save();
  return fresh;
}

export function forget(id: number): void {
  list = list.filter((k) => k.id !== id);
  save();
}

// ---------------------------------------------------------------- to begin with

type Rough = Omit<Yard, 'traps' | 'name' | 'float' | 'ice'> & Partial<Pick<Yard, 'float' | 'ice'>> & { traps: Partial<Trap>[] };
const make = (name: string, y: Rough): Yard =>
  tidy({ float: false, ice: false, ...y, name, traps: y.traps.map((t) => ({ kind: 0, on: 0, x: 100, dir: 1, ...t })) })!;

/** An empty lot: one slab and two boards above it. */
export const blank = (): Yard => make('Sân nhà mình', {
  scene: 0,
  plats: [{ x0: -440, x1: 440, y: 0, h: 140 }, { x0: -360, x1: -160, y: -160, h: 0 }, { x0: 160, x1: 360, y: -160, h: 0 }],
  traps: [],
});

export const SAMPLES: readonly Yard[] = [
  make('Xóm cái lu', {
    scene: 5,
    plats: [
      { x0: -260, x1: 260, y: 0, h: 140 }, { x0: -840, x1: -440, y: 80, h: 700 }, { x0: 440, x1: 840, y: 80, h: 700 },
      { x0: -120, x1: 120, y: -180, h: 0 }, { x0: -760, x1: -560, y: -120, h: 0 }, { x0: 560, x1: 760, y: -120, h: 0 },
    ],
    traps: [{ kind: 5, on: 0, x: 60 }, { kind: 5, on: 1, x: 200 }, { kind: 5, on: 2, x: 200 }, { kind: 0, on: 0, x: 460 }],
  }),
  make('Bếp nhà ngoại', {
    scene: 0,
    plats: [
      { x0: -560, x1: 560, y: 0, h: 140 }, { x0: -480, x1: -260, y: -170, h: 0 }, { x0: 260, x1: 480, y: -170, h: 0 },
      { x0: -140, x1: 140, y: -290, h: 0, move: { dx: 0, dy: 120, period: 0 } },
    ],
    traps: [{ kind: 2, on: 0, x: 380 }, { kind: 2, on: 0, x: 740 }, { kind: 1, on: 0, x: 560 }],
  }),
  make('Sân thượng gió lộng', {
    scene: 4,
    plats: [
      { x0: -700, x1: -160, y: 20, h: 700 }, { x0: 160, x1: 700, y: 20, h: 700 }, { x0: -100, x1: 100, y: -120, h: 0, move: { dx: 0, dy: -160, period: 0 } },
      { x0: -620, x1: -420, y: -140, h: 0 }, { x0: 420, x1: 620, y: -140, h: 0 },
    ],
    traps: [{ kind: 3, on: 0, x: 60, dir: 1 }, { kind: 3, on: 1, x: 480, dir: -1 }, { kind: 0, on: 0, x: 440 }, { kind: 0, on: 1, x: 100 }],
  }),
  // Two boats go to and fro past a raft, each with a slingshot aimed at the middle.
  make('Bến ghe đua', {
    scene: 3,
    plats: [
      { x0: -220, x1: 220, y: 0, h: 60 }, { x0: -820, x1: -480, y: 20, h: 60, move: { dx: 200, dy: 0, period: 0 } },
      { x0: 480, x1: 820, y: 20, h: 60, move: { dx: -200, dy: 0, period: 0 } }, { x0: -380, x1: -200, y: -160, h: 0, move: { dx: 0, dy: -100, period: 0 } },
      { x0: 200, x1: 380, y: -160, h: 0, move: { dx: 0, dy: -100, period: 0 } }, { x0: -100, x1: 100, y: -320, h: 0 },
    ],
    traps: [{ kind: 4, on: 1, x: 60, dir: 1 }, { kind: 4, on: 2, x: 280, dir: -1 }, { kind: 0, on: 0, x: 220 }],
  }),
];

// ---------------------------------------------------------------- links

export const yardLink = (code: string): string => `${location.origin}${location.pathname}#san=${code}`;

/** The arena in the link this page was opened with. */
export function sharedYard(): Yard | null {
  const code = /[#&]san=([\w-]+)/.exec(location.hash)?.[1];
  return code ? unpack(code) : null;
}

/** Puts the link where it can be sent: the phone's own share sheet, or the clipboard. What to tell the player, or nothing. */
export async function sendYard(y: Yard): Promise<string> {
  const url = yardLink(pack(y));
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Loạn Xạ Xí Ngầu', text: `Vào sân "${y.name}" đánh với mình nè!`, url });
      return '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return ''; // changed their mind
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'Đã chép link sân, dán gửi bạn bè nhé';
  } catch {
    prompt('Chép link này gửi bạn bè:', url);
    return '';
  }
}

export const isFullOfPlats = (y: Yard): boolean => y.plats.length >= MAX_PLATS;
