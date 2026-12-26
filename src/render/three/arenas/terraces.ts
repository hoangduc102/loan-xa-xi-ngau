// Ruộng bậc thang: rice terraces. Platforms and landscape of map 5 (see game/maps.ts).

import * as THREE from 'three';
import { freeze, type Piece } from '../kit.ts';
import { Clay, moves } from '../platforms-geo.ts';
import { lamps, wind } from '../scenery-batch.ts';
import type { Slow } from '../slices.ts';
import { createFar } from './terraces-far.ts';
import { createLand } from './terraces-land.ts';
import { CRAB, DROPS, DROP_GAP, PLATS, buildPlats, rayTail } from './terraces-plats.ts';
import { BOY, createLife } from './terraces-props.ts';

const RAY = 8;
const STRING = 14; // pieces of kite string

/** The valley alone, for home-made ground. */
export const createBack = (): Slow<Piece> => createValley(null);

function* createValley(build: typeof buildPlats | null): Slow<{ root: THREE.Group; update(t: number): void }> {
  const root = new THREE.Group();
  const ground = build ? [yield* build()] : [];
  const far = yield* createFar();
  const life = yield* createLife();
  const still = new THREE.Group();
  still.add(yield* createLand(), ...far.still, ...life.still, ...ground);
  freeze(still);
  root.add(still, ...far.clouds, far.sun, ...life.moving);
  return {
    root,
    update(t) {
      wind.value = t;
      lamps.value = 0;
      far.clouds.forEach((c, i) => c.position.setX(Math.sin(t * (i ? 0.03 : 0.021) + i * 2) * 380));
      life.update(t);
    },
  };
}

export function* create(): Slow<Piece> {
  const { root, update } = yield* createValley(buildPlats);
  yield;

  const tailClay = new Clay();
  rayTail(tailClay);
  const tail = tailClay.pool(1);
  freeze(tail.root);
  root.add(tail.root);

  const line = new THREE.BufferAttribute(new Float32Array((STRING + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const thread = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', line), new THREE.LineBasicMaterial({ color: '#8D7FB0' }));
  thread.frustumCulled = false;
  root.add(thread);

  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const lean = new THREE.Euler();
  const ONE = new THREE.Vector3(1, 1, 1);

  return {
    root,
    update(t, s) {
      update(t);
      for (let i = 0; i < PLATS.length; i++) {
        const p = s.plats[i]!;
        moves[i]!.set(p.x0 - PLATS[i]!.x0, PLATS[i]!.y - p.y, 0);
      }
      moves[DROPS]!.set(0, -((t * 170) % DROP_GAP), 0);
      // The crab scuttles a bit, stops to think, and scuttles back.
      const u = t * 0.35;
      moves[CRAB]!.set(Math.sin(u + 0.8 * Math.sin(u * 2)) * 105, Math.abs(Math.sin(t * 9)) * 1.6 * Math.abs(Math.cos(u)), 0);

      const ray = s.plats[RAY]!;
      const x = (ray.x0 + ray.x1) / 2;
      turn.setFromEuler(lean.set(0.1 * Math.sin(t * 1.3), 0, 0.16 * Math.sin(t * 1.9)));
      tail.set(0, m.compose(at.set(x, -ray.y - 20, -46), turn, ONE));
      tail.show(1);
      for (let i = 0; i <= STRING; i++) {
        const k = i / STRING;
        const sag = 4 * k * (1 - k) * (150 + 30 * Math.sin(t * 0.8));
        line.setXYZ(i, x + (BOY[0] - x) * k, -ray.y - 32 + (BOY[1] + ray.y + 32) * k - sag, BOY[2] * k);
      }
      line.needsUpdate = true;
    },
  };
}
