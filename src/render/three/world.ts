// The 3D world behind the fighters.
//
// The fighters stay 2D stickers on a transparent canvas above this one, so the plane z = 0
// must land on exactly the same pixels in both. A normal tilted camera would bend that
// plane. Instead the eye moves (up, and sideways with the fight) while the picture frame
// stays put: an off-centre projection. Everything off the plane shows real depth, the
// fight itself never shifts by a pixel.

import * as THREE from 'three';
import { CAKE_MAPS, MAPS } from '../../game/maps.ts';
import { arena } from '../../game/sim.ts';
import type { State } from '../../game/types.ts';
import type { Camera } from '../contracts.ts';
import { createBlocks } from './arenas/blocks.ts';
import { createCrates } from './crates.ts';
import type { Piece } from './kit.ts';
import { createPlatforms } from './platforms.ts';
import { createScenery } from './scenery.ts';

export const EYE_Z = 1500; // distance from the eye to the fight
const EYE_UP = 330; // how far above the picture centre the eye sits
const NEAR = 200;
const FAR = 9000;
export const SKY = '#CDEBF6';

/** The arenas after the cakes, by map number. Loaded one by one once the menu is up. */
const ARENAS: Record<number, () => Promise<{ create(): Piece }>> = {
  3: () => import('./arenas/market.ts'),
  4: () => import('./arenas/roofs.ts'),
  5: () => import('./arenas/terraces.ts'),
  6: () => import('./arenas/cave.ts'),
};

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
  /** Size of the sticker canvas in device pixels, and the share of it to render at (0..1). */
  resize(w: number, h: number, q: number): void;
  render(cam: Camera, s: State, t: number): void;
  /** Builds everything that is not there yet, a little at a time and only while `idle` says so. */
  prepare(idle: () => boolean): Promise<void>;
}

/**
 * Draws solid things from near to far, so whatever is hidden costs nothing to shade. Outlines
 * come right after the bodies that cover most of them; see-through layers keep their own order.
 */
function nearFirst(scene: THREE.Object3D): void {
  const box = new THREE.Box3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material as THREE.Material;
    if (mat.transparent) return;
    box.setFromObject(o);
    const depth = o instanceof THREE.InstancedMesh ? 0 : EYE_Z - box.max.z;
    o.renderOrder = -1000 + depth / 20 + (mat.side === THREE.BackSide ? 0.5 : 0);
  });
}

/** Returns null when WebGL is not available; the caller then uses the flat 2D stage. */
export function createWorld(canvas: HTMLCanvasElement): World | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(SKY);
  renderer.info.autoReset = true;

  const scene = new THREE.Scene();
  // Distance fades everything towards the sky, which keeps the background quiet.
  const fog = new THREE.Fog(SKY, EYE_Z + 250, EYE_Z + 5200);
  scene.fog = fog;
  const air = new THREE.HemisphereLight();
  scene.add(air);
  const sun = new THREE.DirectionalLight();
  sun.position.set(-500, 900, 900);
  scene.add(sun);

  /** Puts a finished part into the scene. */
  const settle = (piece: Piece): Piece => {
    scene.add(piece.root);
    nearFirst(piece.root);
    return piece;
  };
  // Every part is big. They come one per frame when somebody is waiting, or ahead of time from
  // prepare(). Arenas are only built once their file has arrived; until then there are blocks.
  let scenery: Piece | null = null;
  let cake: Piece | null = null;
  let crates: Piece | null = null;
  const nextPart = (): boolean => {
    if (!scenery) scenery = settle(createScenery());
    else if (!cake) cake = settle(createPlatforms());
    else if (!crates) crates = settle(createCrates());
    else return false;
    return true;
  };
  const makers = new Map<number, () => Piece>();
  const arenas = new Map<number, Piece>();
  const blocks = new Map<number, Piece>();
  const arenaOf = (map: number): Piece => {
    const make = makers.get(map);
    let piece = arenas.get(map);
    if (!piece && make) {
      try {
        arenas.set(map, (piece = settle(make())));
      } catch (e) {
        console.warn('arena', map, e); // the blocks will do
        makers.delete(map);
      }
    }
    if (piece) return piece;
    piece = blocks.get(map) ?? settle(createBlocks(map));
    blocks.set(map, piece);
    return piece;
  };
  /** Shows what belongs to this map and moves it. */
  const show = (map: number, t: number, s: State) => {
    const own = map < CAKE_MAPS ? null : arenaOf(map);
    if (scenery) scenery.root.visible = !arenas.has(map);
    if (cake) cake.root.visible = !own;
    for (const list of [arenas, blocks]) for (const p of list.values()) p.root.visible = p === own;
    for (const p of [scenery?.root.visible ? scenery : null, own ?? cake, crates]) p?.update?.(t, s);
  };

  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;
  let w = 1;
  let h = 1;
  let sway = 0;

  let lit = '';
  const light = (s: State) => {
    const key = `${s.mapFrom} ${s.map} ${s.mapK}`;
    if (key === lit) return;
    lit = key;
    const [a, b] = [MOODS[s.mapFrom]!, MOODS[s.map]!];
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
    resize(nw, nh, q) {
      w = nw;
      h = nh;
      renderer.setSize(Math.max(1, Math.round(w * q)), Math.max(1, Math.round(h * q)), false);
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
      nextPart();
      show(arena(s), t, s);
      renderer.render(scene, camera);
    },
    async prepare(idle) {
      const pause = async (ms: number) => {
        do await new Promise((done) => setTimeout(done, ms)); while (!idle());
      };
      /**
       * The first look at a model costs a compiled shader and an upload per mesh, together long
       * enough to be felt when a match moves there. So each mesh is drawn once beforehand, a few
       * at a time, into a single pixel that the next real frame paints over.
       */
      const warm = async (root: THREE.Object3D) => {
        const parts: THREE.Object3D[] = [];
        root.traverse((o) => { if ((o as THREE.Mesh).isMesh) parts.push(o); });
        const lone = new THREE.PerspectiveCamera(60, 1, 1, 1e5);
        lone.position.z = EYE_Z;
        lone.updateMatrixWorld();
        lone.layers.set(1);
        air.layers.enable(1);
        sun.layers.enable(1);
        for (let i = 0; i < parts.length; i += 3) {
          await pause(24);
          const some = parts.slice(i, i + 3);
          const was = [root.visible, ...some.map((o) => o.frustumCulled)] as const;
          root.visible = true;
          for (const o of some) {
            o.layers.enable(1);
            o.frustumCulled = false;
          }
          renderer.setScissorTest(true);
          renderer.setScissor(0, 0, 1, 1);
          renderer.setViewport(0, 0, 1, 1);
          renderer.render(scene, lone);
          renderer.setScissorTest(false);
          const size = renderer.getSize(new THREE.Vector2());
          renderer.setViewport(0, 0, size.x, size.y);
          root.visible = was[0];
          some.forEach((o, n) => {
            o.layers.disable(1);
            o.frustumCulled = was[n + 1]!;
          });
        }
      };
      // The files first: they are small, and a ticket may ask for any arena soon.
      for (const [map, load] of Object.entries(ARENAS)) {
        load().then(({ create }) => makers.set(Number(map), create), (e: unknown) => console.warn('arena', map, e));
      }
      do await pause(60); while (nextPart());
      await warm(scenery!.root);
      await warm(cake!.root);
      for (let map = CAKE_MAPS; map < MAPS.length; map++) {
        for (let n = 0; n < 40 && !makers.has(map); n++) await pause(250);
        await pause(150); // let the menu breathe in between
        if (!makers.has(map)) continue;
        const known = arenas.has(map);
        const piece = arenaOf(map);
        if (known) continue; // a match has already been there
        piece.root.visible = false;
        await warm(piece.root);
      }
    },
  };
}
