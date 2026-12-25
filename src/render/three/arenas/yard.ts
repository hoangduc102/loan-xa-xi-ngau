// The ground of home-made arenas: any list of platforms, in the material of the landscape around
// it. The level editor drags, stretches and deletes them live, so every platform is a model of
// its own that is only built again when its size or kind changes; moving it costs nothing.

import * as THREE from 'three';
import type { State } from '../../../game/types.ts';
import type { Piece } from '../kit.ts';
import { Clay, cord, leafy } from '../platforms-geo.ts';
import { EYE_Z } from '../world.ts';
import { FRONT, type Plan } from './yard-kit.ts';
import { field } from './yard-field.ts';
import { frozen } from './yard-ice.ts';
import { floating } from './yard-river.ts';
import { sweet } from './yard-sweets.ts';
import { house } from './yard-town.ts';

/** Who models the ground, by landscape. */
const MAKERS: readonly ((c: Clay, q: Plan) => void)[] = [sweet, sweet, sweet, floating, house, field, frozen];
const STYLE = [0, 0, 0, 3, 4, 5, 6]; // the cakes look the same at any time of day
const MOST = 12;

interface Model { key: number; body: THREE.Group }

const kind = (h: number): number => (h ? (h < 100 ? 1 : h < 300 ? 2 : 3) : 0);
const DEPTH = [0, 60, 140, 700];

/** Everything that decides how platform `i` looks, in one number. */
function keyOf(s: State, i: number): number {
  const p = s.plats[i]!;
  const w = Math.round(p.x1 - p.x0);
  let twins = 0; // platforms of the same size take turns in colour
  for (let k = 0; k < i; k++) if (Math.round(s.plats[k]!.x1 - s.plats[k]!.x0) === w && kind(s.plats[k]!.h) === kind(p.h)) twins++;
  return ((w * 4 + kind(p.h)) * 4 + ((twins + kind(p.h)) % 4)) * 8 + STYLE[s.yard!.scene]!;
}

function build(key: number): THREE.Group {
  const [style, v, k, w] = [key & 7, (key >> 3) & 3, (key >> 5) & 3, key >> 7];
  const c = new Clay();
  MAKERS[style]!(c, { hw: w / 2, h: DEPTH[k]!, v });
  const body = c.one();
  // Between the other solid things of the scene, see nearFirst() in world.ts.
  body.children.forEach((m, i) => { m.renderOrder = -1000 + (EYE_Z - FRONT - 10) / 20 + i * 0.5; });
  return body;
}

/** Little wings on both ends of a platform that wanders about. */
function wing(c: Clay): void {
  for (const [dx, dy, r, k] of [[46, 15, 8.4, 0], [40, 3, 7.6, 1], [30, -8, 6.6, 2]] as const) {
    c.add('trim', cord([[-6, 0, -k], [dx * 0.5, dy * 0.8 + 3, -k], [dx, dy, -k]], leafy(r), ['#FFFFFF', '#F3F6FF', '#E2E9FB'][k]!, { flat: 0.42, n: 6, sides: 7 }));
  }
}

export function createYard(): Piece {
  const root = new THREE.Group();
  let models: Model[] = [];
  const keys = new Int32Array(MOST * 4);

  const feather = new Clay();
  wing(feather);
  const wings = feather.pool(MOST * 2);
  root.add(wings.root);

  /** Finds out which platforms changed; the others keep their model, wherever they are in the list. */
  const refit = (n: number): void => {
    const old = models.filter((m, i) => i >= n || m.key !== keys[i]);
    const kept = models;
    models = Array.from({ length: n }, (_, i) => {
      if (kept[i]?.key === keys[i]) return kept[i]!;
      const at = old.findIndex((m) => m.key === keys[i]);
      if (at >= 0) return old.splice(at, 1)[0]!;
      const body = build(keys[i]!);
      root.add(body);
      return { key: keys[i]!, body };
    });
    for (const { body } of old) {
      root.remove(body);
      for (const m of body.children) (m as THREE.Mesh).geometry.dispose();
    }
  };

  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const lean = new THREE.Euler();
  const ONE = new THREE.Vector3(1, 1, 1);

  return {
    root,
    update(t, s) {
      const n = Math.min(s.plats.length, keys.length);
      let same = n === models.length;
      for (let i = 0; i < n; i++) {
        keys[i] = keyOf(s, i);
        if (same && models[i]!.key !== keys[i]) same = false;
      }
      if (!same) refit(n);
      let flying = 0;
      for (let i = 0; i < n; i++) {
        const p = s.plats[i]!;
        models[i]!.body.position.set((p.x0 + p.x1) / 2, -p.y, 0);
        if (!s.yard!.plats[i]?.move || flying >= MOST * 2) continue;
        for (const d of [-1, 1]) {
          turn.setFromEuler(lean.set(0, d < 0 ? Math.PI : 0, 0.3 + 0.42 * Math.sin(t * 6.5 + i * 1.7)));
          wings.set(flying++, m.compose(at.set(d < 0 ? p.x0 : p.x1, -p.y - 16, 4), turn, ONE));
        }
      }
      wings.show(flying);
    },
  };
}
