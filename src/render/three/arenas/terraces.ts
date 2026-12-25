// Ruộng bậc thang: rice terraces. Platforms and landscape of map 5 (see game/maps.ts).

import * as THREE from 'three';
import { MAPS } from '../../../game/maps.ts';
import { freeze, type Piece } from '../kit.ts';
import { createBlocks } from './blocks.ts';
import { createFar } from './terraces-far.ts';
import { createLand } from './terraces-land.ts';

export function create(): Piece {
  const root = new THREE.Group();
  const still = new THREE.Group();
  const far = createFar();
  still.add(createLand(), ...far.still);
  root.add(...far.clouds, far.sun);
  freeze(still);
  root.add(still);
  const b = createBlocks(5);
  root.add(b.root);
  void MAPS;
  return { root, update(t, s) { b.update!(t, s); } };
}
