// Chợ nổi: the floating market. Platforms and landscape of map 3 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import type { Slow } from '../slices.ts';
import { createBoats } from './market-boats.ts';
import { Signs, lamps, wind } from './market-kit.ts';
import { WATER, createRiver } from './market-river.ts';

/** How far a deck sticks out of the water: thin rafts float flat, boats lie deeper. */
const sinks = (h: number): number => (h > 300 ? 54 : h > 100 ? 84 : 44);

/** The river alone, for home-made ground. It stands as high as the lowest raft wants to float. */
export function* createBack(): Slow<Piece> {
  const signs = new Signs(256, 128);
  const river = yield* createRiver(signs);
  yield* signs.paint();
  let level = NaN;
  return {
    root: river.root,
    update(t, s) {
      wind.value = t;
      lamps.value = 0.5;
      river.update(t);
      let want = 0;
      for (const p of s.yard?.plats ?? []) want = Math.min(want, -p.y - Math.max(0, p.move?.dy ?? 0) - sinks(p.h) - WATER);
      level = Number.isNaN(level) ? want : level + (want - level) * 0.12;
      river.root.position.y = level;
    },
  };
}

export function* create(): Slow<Piece> {
  const root = new THREE.Group();
  const signs = new Signs(512, 128);
  const river = yield* createRiver(signs);
  const boats = yield* createBoats(signs);
  root.add(river.root, boats.root);
  yield* signs.paint();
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
