// Chợ nổi: the floating market. Platforms and landscape of map 3 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import { createBlocks } from './blocks.ts';
import { Signs, lamps, wind } from './market-kit.ts';
import { createRiver } from './market-river.ts';

export function create(): Piece {
  const root = new THREE.Group();
  const signs = new Signs(512, 256);
  const river = createRiver(signs);
  const b = createBlocks(3);
  root.add(river.root, b.root);
  signs.paint();
  root.updateMatrixWorld(true);
  for (const o of river.still) freeze(o);
  return {
    root,
    update(t, s) {
      wind.value = t;
      lamps.value = 0.5;
      river.update(t);
      b.update!(t, s);
    },
  };
}
