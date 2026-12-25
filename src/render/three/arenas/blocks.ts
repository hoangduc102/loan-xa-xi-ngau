// Plain rounded blocks for any arena: shown while the real one is still loading.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PlatDef } from '../../../game/maps.ts';
import { ink, toon, type Piece } from '../kit.ts';

const DEEP = 150;

export function createBlocks(ground: readonly PlatDef[]): Piece {
  const root = new THREE.Group();
  const blocks = ground.map((p) => {
    const h = p.h || 26;
    const m = ink(new THREE.Mesh(new RoundedBoxGeometry(p.x1 - p.x0, h, DEEP, 3, Math.min(12, h / 3)), toon(p.h ? '#C9A6F0' : '#FFDD6B')));
    root.add(m);
    return { m, h };
  });
  return {
    root,
    update(_t, s) {
      blocks.forEach(({ m, h }, i) => {
        const p = s.plats[i]!;
        m.position.set((p.x0 + p.x1) / 2, -p.y - h / 2, 0);
      });
    },
  };
}
