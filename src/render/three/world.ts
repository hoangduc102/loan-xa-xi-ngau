// The 3D world behind the fighters.
//
// The fighters stay 2D stickers on a transparent canvas above this one, so the plane z = 0
// must land on exactly the same pixels in both. A normal tilted camera would bend that
// plane. Instead the eye moves (up, and sideways with the fight) while the picture frame
// stays put: an off-centre projection. Everything off the plane shows real depth, the
// fight itself never shifts by a pixel.

import * as THREE from 'three';
import { CAKE_MAPS, MAPS, sceneOf, YARD } from '../../game/maps.ts';
import type { Yard } from '../../game/yard.ts';
import { arena, ticketTo } from '../../game/sim.ts';
import { TICKET, type State } from '../../game/types.ts';
import type { Camera } from '../contracts.ts';
import { createBlocks } from './arenas/blocks.ts';
import { createCrates } from './crates.ts';
import type { Piece } from './kit.ts';
import { createPlatforms } from './platforms.ts';
import { createScenery } from './scenery.ts';
import type { Slow } from './slices.ts';

export const EYE_Z = 1500; // distance from the eye to the fight
const EYE_UP = 330; // how far above the picture centre the eye sits
const NEAR = 200;
const FAR = 9000;
export const SKY = '#CDEBF6';

/** The arenas after the cakes, by map number. Loaded one by one once the menu is up. */
const ARENAS: Record<number, () => Promise<{ create(): Slow<Piece>; createBack(): Slow<Piece> }>> = {
  3: () => import('./arenas/market.ts'),
  4: () => import('./arenas/roofs.ts'),
  5: () => import('./arenas/terraces.ts'),
  6: () => import('./arenas/cave.ts'),
};
/** Added to the number of a map: only its landscape, for home-made ground. */
const BACK = 100;
/** What is not an arena, among the numbers of things to build. */
const [CRATES, SCENERY, CAKE] = [-1, -2, -3];

/** Light per map, same order as MAPS. The scenery tints its unlit parts to match. */
const MOODS = [
  { top: '#ffffff', ground: '#ffd9e8', air: 1.75, sun: '#fff6df', power: 1.9, fog: SKY },
  { top: '#ffe9e2', ground: '#ffc0b4', air: 1.7, sun: '#ffbd8a', power: 1.8, fog: '#FFD3BC' },
  { top: '#8f98ea', ground: '#6a68b4', air: 1.5, sun: '#a9b6ff', power: 1, fog: '#4A4F92' },
  { top: '#fff4e0', ground: '#c9e4d8', air: 1.75, sun: '#ffe2a8', power: 1.9, fog: '#FFE9C9' }, // floating market, early morning
  { top: '#efe6ff', ground: '#ffcfc0', air: 1.7, sun: '#ffd6ac', power: 1.7, fog: '#D3B4E4' }, // roofs at dusk
  { top: '#ffffff', ground: '#d6efb0', air: 1.8, sun: '#fff3cf', power: 2, fog: '#DDF3E0' }, // terraces at noon
  { top: '#f1f4ff', ground: '#ffdcee', air: 1.85, sun: '#fff3fb', power: 1.8, fog: '#E6DCF9' }, // ice cream cave
].map((m) => ({
  ...m, top: new THREE.Color(m.top), ground: new THREE.Color(m.ground), sun: new THREE.Color(m.sun), fog: new THREE.Color(m.fog),
}));

export interface World {
  /** The graphics card has dropped everything, as phones do to pages in the background. */
  readonly lost: boolean;
  /** Size of the sticker canvas in device pixels, and the share of it to render at (0..1). */
  resize(w: number, h: number, q: number): void;
  render(cam: Camera, s: State, t: number): void;
  /** Whether everything is there that this moment needs. Until then plain blocks stand in for the ground. */
  ready(s: State): boolean;
  /**
   * Carries on building for about `ms`: first what is needed now, then what will be needed next,
   * and with `ahead` everything else as well. Sometimes that wipes the picture, which must then be
   * drawn again.
   */
  build(s: State, ms: number, ahead: boolean): 'nothing' | 'some' | 'wiped';
  /** Fetches the files of the arenas. */
  load(): void;
  /** Starts over on another canvas, when the old one does not come back. False if there is no way. */
  revive(canvas: HTMLCanvasElement): boolean;
}

/**
 * Draws solid things from near to far, so whatever is hidden costs nothing to shade. Outlines
 * come right after the bodies that cover most of them; see-through layers keep their own order.
 */
function* nearFirst(scene: THREE.Object3D): Slow<void> {
  const box = new THREE.Box3();
  scene.updateMatrixWorld(true);
  for (const o of meshesOf(scene)) {
    const mat = o.material as THREE.Material;
    if (mat.transparent) continue;
    box.setFromObject(o);
    const depth = o instanceof THREE.InstancedMesh ? 0 : EYE_Z - box.max.z;
    o.renderOrder = -1000 + depth / 20 + (mat.side === THREE.BackSide ? 0.5 : 0);
    yield;
  }
}

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) list.push(o); });
  return list;
}

/**
 * A material used by single and by instanced meshes makes three.js look its shader up again every
 * time it goes from one to the other, dozens of times a frame. Instanced meshes get their own copy.
 */
const copies = new Map<THREE.Material, THREE.Material>();
function apart(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh)) return;
    const own = o.material as THREE.Material;
    if (own.transparent) return; // clouds and the like already have one to themselves
    let copy = copies.get(own);
    if (!copy) {
      copy = own.clone();
      copy.onBeforeCompile = own.onBeforeCompile;
      copy.customProgramCacheKey = own.customProgramCacheKey;
      copies.set(own, copy);
    }
    o.material = copy;
  });
}

/** Gives the memory of an arena back. Materials are shared and stay. */
function discard(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const map = (o.material as THREE.MeshBasicMaterial).map;
    if (map) map.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}

function painter(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setClearColor(SKY);
  // Asking the card whether a shader is fine makes everybody wait for the answer.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  return renderer;
}

/**
 * Returns null when WebGL is not available; the caller then uses the flat 2D stage. A `frugal`
 * world, for phones, builds an arena when a match goes there and keeps no more than two.
 * Landscapes for home-made ground are always built on demand, and never more than two are kept.
 */
export function createWorld(canvas: HTMLCanvasElement, frugal: boolean): World | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = painter(canvas);
  } catch {
    return null;
  }

  const scene = new THREE.Scene();
  // Distance fades everything towards the sky, which keeps the background quiet.
  const fog = new THREE.Fog(SKY, EYE_Z + 250, EYE_Z + 5200);
  scene.fog = fog;
  const air = new THREE.HemisphereLight();
  scene.add(air);
  const sun = new THREE.DirectionalLight();
  sun.position.set(-500, 900, 900);
  scene.add(sun);

  // ---- building, a slice at a time

  const makers = new Map<number, () => Slow<Piece>>([[CRATES, createCrates], [SCENERY, createScenery], [CAKE, createPlatforms]]); // arenas follow when their files are here
  const pieces = new Map<number, Piece>(); // arenas in the order they were last used
  const jobs = new Map<number, Slow<Piece>>(); // half finished
  const failed = new Set<number>(); // the blocks have to do
  const blocks = new Map<string, Piece>();
  let wiped = false;

  const lone = new THREE.PerspectiveCamera(60, 1, 1, 1e5);
  lone.position.z = EYE_Z;
  lone.updateMatrixWorld();
  lone.layers.set(1);
  air.layers.enable(1);
  sun.layers.enable(1);
  const size = new THREE.Vector2();
  /**
   * The first look at a model costs a compiled shader and an upload per mesh, together long
   * enough to be felt. So each mesh is drawn once beforehand, one at a time, into a single pixel
   * that the next real picture paints over.
   */
  function* warm(root: THREE.Object3D): Slow<void> {
    for (const o of meshesOf(root)) {
      yield;
      // Crates and the like wait unseen, with not one copy to draw.
      const { frustumCulled, visible } = o;
      const some = o instanceof THREE.InstancedMesh ? o.count : 1;
      if (o instanceof THREE.InstancedMesh) o.count = 1;
      scene.add(root);
      o.layers.enable(1);
      o.visible = true;
      o.frustumCulled = false;
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      renderer.setViewport(0, 0, 1, 1);
      renderer.render(scene, lone);
      renderer.setScissorTest(false);
      renderer.getSize(size);
      renderer.setViewport(0, 0, size.x, size.y);
      wiped = true;
      scene.remove(root);
      o.layers.disable(1);
      Object.assign(o, { frustumCulled, visible });
      if (o instanceof THREE.InstancedMesh) o.count = some;
    }
  }

  function* whole(make: () => Slow<Piece>): Slow<Piece> {
    const piece = yield* make();
    yield;
    yield* nearFirst(piece.root);
    apart(piece.root);
    // The card compiles on its own, so nobody has to stand by.
    const shaders: Promise<unknown>[] = [];
    for (const o of meshesOf(piece.root)) {
      shaders.push(renderer.compileAsync(o, lone, scene));
      yield;
    }
    let compiled = false;
    Promise.all(shaders).then(() => { compiled = true; }, () => { compiled = true; });
    for (let n = 0; !compiled && n < 300; n++) yield 'wait';
    yield* warm(piece.root);
    return piece;
  }

  const drop = (piece: Piece) => {
    scene.remove(piece.root);
    discard(piece.root);
  };
  const landOf = (map: number, s: State): number => (map === YARD ? BACK + sceneOf(map, s.yard) : map);
  /** What a map is made of. */
  const partsOf = (map: number, s: State): number[] => {
    const land = landOf(map, s);
    return land % BACK >= CAKE_MAPS ? [CRATES, land] : map === YARD ? [CRATES, SCENERY] : [CRATES, SCENERY, CAKE];
  };
  /** Everything worth having, the most urgent first. */
  function* wishes(s: State, ahead: boolean): Generator<number> {
    yield* partsOf(arena(s), s);
    if (s.mapK < 1) yield* partsOf(s.map, s);
    // Tickets know where they go long before anybody picks them up.
    for (const it of s.items) if (it.kind === TICKET) yield* partsOf(ticketTo(s, it), s);
    if (!ahead) return;
    yield* [CRATES, SCENERY, CAKE];
    if (!frugal) for (let map = CAKE_MAPS; map < MAPS.length; map++) yield map;
  }
  const keep = (key: number, piece: Piece, s: State) => {
    pieces.set(key, piece);
    const spare = [...pieces.keys()].filter((k) => k >= CAKE_MAPS && (frugal || k >= BACK));
    const needed = new Set(wishes(s, false));
    let over = spare.length - 2;
    for (const old of spare) {
      if (over <= 0) break;
      if (needed.has(old)) continue;
      drop(pieces.get(old)!);
      pieces.delete(old);
      over--;
    }
  };
  const blocksOf = (map: number, s: State): Piece => {
    const ground = MAPS[map]!.ground ?? s.plats;
    const key = MAPS[map]!.ground ? `${map}` : 'cake';
    let piece = blocks.get(key);
    if (!piece) {
      piece = createBlocks(ground);
      apart(piece.root);
      blocks.set(key, piece);
    }
    return piece;
  };
  let makeYard: (() => Piece) | null = null;
  let yard: Piece | null = null; // home-made ground; it follows the state by itself
  let stand: { piece: Piece; of: Yard; size: string } | null = null; // plain blocks until its file has arrived
  const yardOf = (s: State): Piece => {
    if (!yard && makeYard) {
      yard = makeYard();
      apart(yard.root);
    }
    const size = yard ? '' : s.plats.map((p) => p.x1 - p.x0).join();
    if (stand && (yard || stand.of !== s.yard || stand.size !== size)) {
      drop(stand.piece);
      stand = null;
    }
    if (yard) return yard;
    stand ??= { piece: createBlocks(s.plats), of: s.yard!, size };
    return stand.piece;
  };
  let shown: (Piece | null)[] = [];
  /** Shows what belongs to this map and moves it. */
  const show = (map: number, t: number, s: State) => {
    const land = landOf(map, s);
    const own = pieces.get(land) ?? null;
    if (own) {
      pieces.delete(land); // last used, last to go
      pieces.set(land, own);
    }
    const theirs = land % BACK >= CAKE_MAPS;
    const ground = map === YARD ? yardOf(s) : theirs ? (own ? null : blocksOf(map, s)) : pieces.get(CAKE) ?? blocksOf(map, s);
    if (yard && !s.yard) { // that match is over
      drop(yard);
      yard = null;
    }
    const next = [own ?? pieces.get(SCENERY) ?? null, ground, pieces.get(CRATES) ?? null];
    if (next.some((p, i) => p !== shown[i])) {
      for (const p of shown) if (p) scene.remove(p.root);
      for (const p of next) if (p) scene.add(p.root);
      shown = next;
    }
    for (const p of next) p?.update?.(t, s);
  };

  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;
  let w = 1;
  let h = 1;
  let share = 1;
  let sway = 0;

  let lit = '';
  const light = (s: State) => {
    const key = `${s.mapFrom} ${s.map} ${s.mapK} ${s.yard?.scene}`;
    if (key === lit) return;
    lit = key;
    const [a, b] = [MOODS[sceneOf(s.mapFrom, s.yard)]!, MOODS[sceneOf(s.map, s.yard)]!];
    const slides = s.map < CAKE_MAPS && s.mapFrom < CAKE_MAPS;
    const k = slides ? s.mapK * s.mapK * (3 - 2 * s.mapK) : s.mapK >= 0.5 ? 1 : 0;
    air.color.lerpColors(a.top, b.top, k);
    air.groundColor.lerpColors(a.ground, b.ground, k);
    air.intensity = a.air + (b.air - a.air) * k;
    sun.color.lerpColors(a.sun, b.sun, k);
    sun.intensity = a.power + (b.power - a.power) * k;
    fog.color.lerpColors(a.fog, b.fog, k);
    renderer.setClearColor(fog.color);
  };

  return {
    get lost() { return renderer.getContext().isContextLost(); },
    resize(nw, nh, q) {
      w = nw;
      h = nh;
      share = q;
      renderer.setSize(Math.max(1, Math.round(w * q)), Math.max(1, Math.round(h * q)), false);
    },
    ready: (s) => partsOf(arena(s), s).every((key) => pieces.has(key) || failed.has(key)),
    revive(fresh) {
      try {
        const next = painter(fresh);
        renderer.dispose();
        renderer = next;
      } catch {
        return false;
      }
      renderer.setClearColor(fog.color);
      this.resize(w, h, share);
      return true;
    },
    build(s, ms, ahead) {
      if (this.lost) return 'nothing';
      let done: 'nothing' | 'some' | 'wiped' = 'nothing';
      const until = performance.now() + ms;
      const waiting = new Set<number>();
      do {
        let key: number | undefined;
        for (const k of wishes(s, ahead)) {
          if (pieces.has(k) || !makers.has(k) || waiting.has(k)) continue;
          key = k;
          break;
        }
        if (key === undefined) {
          if (!waiting.size) jobs.clear(); // whatever is left of them is not wanted any more
          break;
        }
        done = 'some';
        let job = jobs.get(key);
        if (!job) jobs.set(key, (job = whole(makers.get(key)!)));
        try {
          const r = job.next();
          if (!r.done) {
            if (r.value) waiting.add(key);
            continue;
          }
          jobs.delete(key);
          keep(key, r.value, s);
        } catch (e) {
          console.warn('arena', key, e);
          jobs.delete(key);
          makers.delete(key);
          failed.add(key);
        }
      } while (performance.now() < until);
      if (wiped) done = 'wiped';
      wiped = false;
      return done;
    },
    render(cam, s, t) {
      const halfW = w / cam.zoom / 2;
      const halfH = h / cam.zoom / 2;
      sway += (cam.x * 0.22 + Math.sin(t * 0.25) * 26 - sway) * 0.04;
      const ox = sway;
      const oy = EYE_UP + Math.sin(t * 0.19) * 14;
      camera.position.set(cam.x + ox, -cam.y + oy, EYE_Z);
      const k = NEAR / EYE_Z;
      camera.projectionMatrix.makePerspective(
        (-halfW - ox) * k, (halfW - ox) * k, (halfH - oy) * k, (-halfH - oy) * k, NEAR, FAR,
        camera.coordinateSystem,
      );
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      light(s);
      show(arena(s), t, s);
      renderer.render(scene, camera);
    },
    load() {
      for (const [map, get] of Object.entries(ARENAS)) {
        get().then(({ create, createBack }) => {
          makers.set(Number(map), create);
          makers.set(BACK + Number(map), createBack);
        }, (e: unknown) => {
          console.warn('arena', map, e);
          failed.add(Number(map)).add(BACK + Number(map));
        });
      }
      import('./arenas/yard.ts').then((m) => { makeYard = m.createYard; }, (e: unknown) => console.warn('yard', e));
    },
  };
}
