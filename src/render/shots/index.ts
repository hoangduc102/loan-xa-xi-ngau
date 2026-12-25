// Drawings of the newer projectiles, by kind. World units; the drawer positions itself at (o.x, o.y).

import { SHOTS } from '../../game/data.ts';
import type { Shot, ShotKind, State } from '../../game/types.ts';
import { C } from '../contracts.ts';
import { SHOTS_A } from './a.ts';
import { SHOTS_B } from './b.ts';
import { SHOTS_DICE } from './dice.ts';

type G = CanvasRenderingContext2D;
/** `t` is the animation clock in seconds; `o.age` counts ticks since the shot appeared (0 or more here). */
export type ShotArt = Partial<Record<ShotKind, (g: G, o: Shot, t: number, s: State) => void>>;

const ART: ShotArt = { ...SHOTS_A, ...SHOTS_B, ...SHOTS_DICE };

/** Kinds that are drawn behind the fighters, because they would hide them. */
export const BEHIND: ReadonlySet<ShotKind> = new Set<ShotKind>([
  'beam', 'geyser', 'bigluffa', 'butter', 'crust', 'puddle', 'smoke', 'stink', 'raincloud', 'twister', 'thunder', 'dragon', 'flood', 'storm', 'stinkbomb',
]);

/** Kinds older files draw (props.ts and skill-shots.ts). */
const ELSEWHERE = new Set<ShotKind>([
  'luffa', 'egg', 'slipper', 'star', 'paddle', 'wisp', 'chili', 'orbit', 'mine', 'duckling', 'hair', 'geyser', 'goo', 'leaf',
  'bigslip', 'firework', 'bigluffa', 'duck', 'meteor', 'beam', 'spirit', 'bigbread', 'marble', 'buffalo',
]);

export function drawNewShot(g: G, o: Shot, t: number, s: State): void {
  const art = ART[o.kind];
  if (art) return art(g, o, t, s);
  if (ELSEWHERE.has(o.kind)) return;
  // Not drawn yet: show the area that hurts.
  const spec = SHOTS[o.kind];
  g.globalAlpha = o.age < (spec.arm ?? 0) ? 0.25 : 0.6;
  g.fillStyle = C.lilac;
  g.strokeStyle = C.ink;
  g.lineWidth = 4;
  g.beginPath();
  if (spec.box) g.rect(o.x - spec.box[0], o.y - spec.box[1], spec.box[0] * 2, spec.box[1] * 2);
  else g.arc(o.x, o.y, Math.max(8, spec.r), 0, 7);
  g.fill();
  g.stroke();
  g.globalAlpha = 1;
}
