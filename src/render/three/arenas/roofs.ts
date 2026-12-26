// Mái nhà phố: old town roofs. Platforms and landscape of map 4 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import type { Slow } from '../slices.ts';
import { Signs, lamps, wind } from './market-kit.ts';
import { createHouses, paintBoards } from './roofs-houses.ts';
import { createTown } from './roofs-town.ts';

/** The town alone, for home-made ground. */
export function* createBack(): Slow<Piece> {
  const signs = new Signs(1024, 512);
  const town = yield* createTown(signs, paintBoards(signs), false);
  yield* signs.paint();
  for (const o of town.still) freeze(o);
  return {
    root: town.root,
    update(t) {
      wind.value = t;
      lamps.value = 0.85;
      town.update(t);
    },
  };
}

export function* create(): Slow<Piece> {
  const root = new THREE.Group();
  const signs = new Signs(1024, 512);
  const boards = paintBoards(signs);
  const houses = yield* createHouses(signs, boards);
  const town = yield* createTown(signs, boards, true);
  root.add(town.root, houses.root);
  yield* signs.paint();
  for (const o of [...town.still, ...houses.still]) freeze(o);
  return {
    root,
    update(t, s) {
      wind.value = t;
      lamps.value = 0.85;
      town.update(t);
      houses.update(s);
    },
  };
}
