// Shared look and the interfaces between the drawing modules.
//
// Look: die-cut stickers. Every solid thing has a plum ink outline, and things the player
// interacts with also get a white sticker border around the ink. Flat candy colours, chunky
// rounded shapes, small highlights. Never pure black, never blur or soft shadows.

import type { Ev, Fighter, State } from '../game/types.ts';
import type { Hit, Move, Pose } from '../game/moves.ts';

export const C = {
  ink: '#4A2A57', // plum: outlines and text
  cream: '#FFF9EF', // sticker border, paper
  pink: '#FF7DA8', // strawberry
  red: '#F2506B',
  pandan: '#8FD06A', // bánh da lợn green
  leaf: '#4FA65B',
  mung: '#FFDD6B', // bánh da lợn yellow
  orange: '#FF9A4D',
  sky: '#A6E3F4',
  blue: '#5BB8E8',
  lilac: '#C9A6F0',
  brown: '#B9764A',
} as const;

export const INK_W = 4.5; // ink outline width at world scale 1
export const STICKER_W = 13; // white border width at world scale 1

/** World point shown at the middle of the screen. screen = (world - cam) * zoom + size / 2. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Draws one sticker. The whole drawing runs twice: first a white pass that fattens every
 * shape into the die-cut border, then the ink-and-colour pass. Characters only call these
 * methods and never need to know which pass is running.
 */
export interface Pen {
  /** Outlined, filled shape. `path` builds a path (beginPath is done for you). */
  shape(fill: string, path: (g: CanvasRenderingContext2D) => void, ink?: number): void;
  /** Outlined tube through points, for arms, legs and tails. */
  tube(color: string, width: number, points: readonly (readonly [number, number])[], ink?: number): void;
  /** Free drawing on top of the shapes so far. Skipped in the white pass, not outlined. */
  detail(draw: (g: CanvasRenderingContext2D) => void): void;
  /** Runs `draw` inside a translated, rotated (radians) and scaled frame. */
  at(x: number, y: number, rot: number, draw: () => void, sx?: number, sy?: number): void;
}

export type Mood = 'idle' | 'blink' | 'atk' | 'hurt' | 'dizzy' | 'win' | 'sad';
export type XY = [number, number];

/**
 * Body placement for one frame, in character units: feet at (0, 0), y up is negative,
 * facing right, about 88 tall including the head. The caller has already applied position,
 * facing, size, squash and whole-body rotation.
 */
export interface Rig {
  head: XY; // head centre, around (2, -58)
  headRot: number;
  body: XY; // body centre, around (0, -24)
  pf: XY; // front paw/hand
  pb: XY; // back paw/hand
  ff: XY; // front foot
  fb: XY; // back foot
  mood: Mood;
  t: number; // seconds, for idle motion such as tails and leaves
  run: number; // 0 standing .. 1 full speed
  air: boolean;
  vy: number; // vertical speed, for hair and scarves
  pose: Pose | null; // attack pose in progress
  /**
   * Index of the move, -1 if none: 0-3 light (neutral, side, up, down), 4-7 special, 8 the weapon
   * in hand, 9 skill, 10 ultimate, 11-18 the air versions of 0-7, 19 and up the character's `extra`.
   */
  move: number;
  wind: number; // 0..1 wind-up before the hit
  hit: number; // 0..1 through the active ticks, 0 outside them
  charge: number; // 0..1 while a charged move is held back
  armed: boolean; // holding a found weapon: do not draw your own in pf
}

export interface CharArt {
  main: string; // signature colour, used by the HUD and trails
  accent: string;
  draw(p: Pen, r: Rig): void;
  /**
   * The character's own strike effect (claw marks, feathers, steam ...), drawn over the
   * fighter while an attack is active. Same units as `draw`. `h` is the live hit circle.
   */
  strike(g: CanvasRenderingContext2D, r: Rig, h: Hit, m: Move): void;
}

/** src/render/stage.ts exports `createStage(): Stage`. */
export interface Stage {
  /** Called once per resize with the backing-store size in device pixels. */
  resize(w: number, h: number): void;
  /** Paints the full screen: sky and parallax layers. The transform is identity (device pixels). */
  back(g: CanvasRenderingContext2D, cam: Camera, t: number, s: State): void;
  /** The platforms where `s.plats` says they are now. The transform is already world space. */
  platforms(g: CanvasRenderingContext2D, t: number, s: State): void;
  /** Light foreground dressing over the fighters; must never hide them. Identity transform. */
  front(g: CanvasRenderingContext2D, cam: Camera, t: number): void;
}

/** src/render/effects.ts exports `createEffects(): Effects`. */
export interface Effects {
  /** Feed the events of one simulated tick. */
  add(ev: readonly Ev[], s: State): void;
  /** Advance by dt in ticks (1 = 1/60 s, may be fractional). `s` is for trails and dust. */
  update(dt: number, s: State): void;
  /** World space, behind the fighters: trails, dust. */
  under(g: CanvasRenderingContext2D): void;
  /** World space, over the fighters: bursts, words, confetti. */
  over(g: CanvasRenderingContext2D): void;
  /** Screen shake in world units for this frame. */
  readonly shakeX: number;
  readonly shakeY: number;
  clear(): void;
}

/**
 * Extra effect layers, same life cycle as Effects.
 * src/render/skill-fx.ts exports createSkillFx(), src/render/item-fx.ts exports createItemFx().
 */
export interface FxLayer {
  add(ev: readonly Ev[], s: State): void;
  update(dt: number, s: State): void; // dt in ticks
  under(g: CanvasRenderingContext2D, s: State, t: number): void; // world space, behind the fighters
  over(g: CanvasRenderingContext2D, s: State, t: number): void; // world space, over the fighters
  /** Device pixels, over everything: cut-ins, warnings, flashes. */
  screen(g: CanvasRenderingContext2D, w: number, h: number, s: State, t: number): void;
  clear(): void;
}

/** Aura of a powered-up fighter, exported by effects.ts as `drawBuffs`. World units, feet at 0,0. */
export type DrawBuffs = (g: CanvasRenderingContext2D, f: Fighter, t: number, front: boolean) => void;
