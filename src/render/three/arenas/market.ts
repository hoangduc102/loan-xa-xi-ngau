// Chợ nổi: the floating market. Platforms and landscape of map 3 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import { createBoats } from './market-boats.ts';
import { Signs, lamps, wind } from './market-kit.ts';
import { createRiver } from './market-river.ts';

export function create(): Piece {
  const root = new THREE.Group();
  const signs = new Signs(512, 128);
  const river = createRiver(signs);
  const boats = createBoats(signs);
  root.add(river.root, boats.root);
  signs.paint();
  for (const o of [...river.still, boats.still]) freeze(o);
  return {
    root,
    update(t, s) {
      wind.value = t;
      lamps.value = 0.5;
      river.update(t);
      boats.update(t, s);
    },
  };
}
