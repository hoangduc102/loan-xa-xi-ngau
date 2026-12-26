// The platforms of PLATS as solid sweets, all in one merged model. Every platform is a slot
// of that model, moved in the vertex shader when the rules push it around (State.plats).

import * as THREE from 'three';
import { PLATS } from '../../game/data.ts';
import { freeze, type Piece } from './kit.ts';
import { Clay, moves, type V3 } from './platforms-geo.ts';
import type { Slow } from './slices.ts';
import { ANT_FROM, ANT_TO, ANT_Z, HALVES, ant, antY, slab } from './platforms-slab.ts';
import { boat, cloudLeft, cloudRight, iceBar, jelly, pia, propeller, snore, wafers } from './platforms-sweets.ts';

const MODELS = [cloudLeft, cloudRight, wafers, iceBar, pia, jelly, boat]; // same order as PLATS, after the slab
const BOAT = 7;
const ANTS = 3;
const AWAY = 1e5; // parts that are not shown wait up here
const ONE = new THREE.Vector3(1, 1, 1);

export function* createPlatforms(): Slow<Piece> {
  const root = new THREE.Group();

  const cakes = new Clay();
  for (const [i, p] of PLATS.entries()) {
    cakes.slot = i;
    const place: V3 = [(p.x0 + p.x1) / 2, -p.y, 0];
    if (i) cakes.at(place, [0, 0, 0], 1, () => MODELS[i - 1]!(cakes));
    else yield* cakes.slowly(place, slab(cakes));
    yield;
  }
  const model = yield* cakes.build();
  freeze(model);
  root.add(model);

  const pool = (draw: (c: Clay) => void, n: number) => {
    const c = new Clay();
    draw(c);
    const p = c.pool(n);
    freeze(p.root);
    root.add(p.root);
    return p;
  };
  yield;
  const bubble = pool(snore, 1);
  const screw = pool(propeller, 1);
  const ants = pool(ant, ANTS);
  yield;

  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  const Z = new THREE.Vector3(0, 0, 1);

  return {
    root,
    update(t, s) {
      const left = moves[HALVES.left]!;
      const right = moves[HALVES.right]!;
      for (let i = 0; i < 9; i++) {
        const p = s.plats[i]!;
        const base = PLATS[i % 8]!; // 8, the right half, belongs to the same cake as 0
        moves[i]!.set(p.x0 - (i === HALVES.right ? 0 : base.x0), base.y - p.y, 0);
      }
      // Torn apart, the cake wakes up with a gasp; closed again, it dozes off.
      const awake = Math.abs(right.x - left.x) > 1.5 || Math.abs(right.y - left.y) > 1.5;
      moves[HALVES.asleepL]!.copy(left).y += awake ? AWAY : 0;
      moves[HALVES.asleepR]!.copy(right).y += awake ? AWAY : 0;
      moves[HALVES.awakeL]!.copy(left).y += awake ? 0 : AWAY;
      moves[HALVES.awakeR]!.copy(right).y += awake ? 0 : AWAY;

      // Slow breath: the bubble swells, then shrinks back.
      const k = Math.sin(t * 1.5) * 0.5 + 0.5;
      turn.setFromAxisAngle(Z, Math.sin(t * 0.75) * 0.12);
      bubble.set(0, m.compose(at.set(15, -96, 80).add(right), turn, size.setScalar(0.42 + k * k * 0.5)));
      bubble.show(awake ? 0 : 1);

      const sea = PLATS[BOAT]!;
      turn.setFromAxisAngle(X, t * 5);
      screw.set(0, m.compose(at.set(sea.x0 - 9, -sea.y - 21, -6).add(moves[BOAT]!), turn, ONE));
      screw.show(1);

      for (let i = 0; i < ANTS; i++) {
        const u = (t * 0.045 + i / ANTS) % 1;
        const x = ANT_FROM + (ANT_TO - ANT_FROM) * u;
        const step = Math.sin(t * 11 + i * 2);
        at.set(x, antY(x) + Math.abs(step) * 1.2, ANT_Z).add(right);
        turn.setFromAxisAngle(Z, step * 0.06);
        size.setScalar(Math.min(1, u * 14, (1 - u) * 14)); // in and out of holes in the cake
        ants.set(i, m.compose(at, turn, size));
      }
      ants.show(ANTS);
    },
  };
}
