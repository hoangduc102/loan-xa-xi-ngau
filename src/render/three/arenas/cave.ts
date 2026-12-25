// Hang kem: the ice cream cave. Platforms and landscape of map 6 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import { moves } from '../platforms-geo.ts';
import { lamps, wind } from '../scenery-batch.ts';
import { PLATS, buildPlats } from './cave-plats.ts';
import { createProps } from './cave-props.ts';
import { createWalls } from './cave-walls.ts';

export function create(): Piece {
  const root = new THREE.Group();
  const walls = createWalls();
  const props = createProps();
  const still = new THREE.Group();
  still.add(...walls.still, walls.beams, ...props.still, buildPlats());
  freeze(still);
  root.add(still, ...props.moving);
  return {
    root,
    update(t, s) {
      wind.value = t;
      lamps.value = 0;
      for (let i = 0; i < PLATS.length; i++) {
        const p = s.plats[i]!;
        moves[i]!.set(p.x0 - PLATS[i]!.x0, PLATS[i]!.y - p.y, 0);
      }
      props.update(t);
    },
  };
}
