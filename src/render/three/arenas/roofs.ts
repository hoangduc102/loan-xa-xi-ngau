// Mái nhà phố: old town roofs. Platforms and landscape of map 4 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import { Signs, lamps, wind } from './market-kit.ts';
import { createHouses, paintBoards } from './roofs-houses.ts';
import { createTown } from './roofs-town.ts';

export function create(): Piece {
  const root = new THREE.Group();
  const signs = new Signs(1024, 512);
  const boards = paintBoards(signs);
  const houses = createHouses(signs, boards);
  const town = createTown(signs, boards);
  root.add(town.root, houses.root);
  signs.paint();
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
