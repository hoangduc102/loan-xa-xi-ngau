// Hang kem: the ice cream cave. Platforms and landscape of map 6 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import { moves } from '../platforms-geo.ts';
import { lamps, wind } from '../scenery-batch.ts';
import type { Slow } from '../slices.ts';
import { PLATS, buildPlats } from './cave-plats.ts';
import { createProps } from './cave-props.ts';
import { createWalls } from './cave-walls.ts';

/** The empty cave, for home-made ground. */
export const createBack = (): Slow<Piece> => createCave(null);

function* createCave(build: typeof buildPlats | null): Slow<{ root: THREE.Group; update(t: number): void }> {
  const root = new THREE.Group();
  const ground = build ? [yield* build()] : [];
  const walls = yield* createWalls();
  const props = yield* createProps();
  const still = new THREE.Group();
  still.add(...walls.still, walls.beams, ...props.still, ...ground);
  freeze(still);
  root.add(still, ...props.moving);
  return {
    root,
    update(t) {
      wind.value = t;
      lamps.value = 0;
      props.update(t);
    },
  };
}

export function* create(): Slow<Piece> {
  const { root, update } = yield* createCave(buildPlats);
  return {
    root,
    update(t, s) {
      update(t);
      for (let i = 0; i < PLATS.length; i++) {
        const p = s.plats[i]!;
        moves[i]!.set(p.x0 - PLATS[i]!.x0, PLATS[i]!.y - p.y, 0);
      }
    },
  };
}
