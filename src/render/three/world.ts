// The 3D world behind the fighters.
//
// The fighters stay 2D stickers on a transparent canvas above this one, so the plane z = 0
// must land on exactly the same pixels in both. A normal tilted camera would bend that
// plane. Instead the eye moves (up, and sideways with the fight) while the picture frame
// stays put: an off-centre projection. Everything off the plane shows real depth, the
// fight itself never shifts by a pixel.

import * as THREE from 'three';
import type { State } from '../../game/types.ts';
import type { Camera } from '../contracts.ts';
import { createCrates } from './crates.ts';
import type { Piece } from './kit.ts';
import { createPlatforms } from './platforms.ts';
import { createScenery } from './scenery.ts';

export const EYE_Z = 1500; // distance from the eye to the fight
const EYE_UP = 330; // how far above the picture centre the eye sits
const NEAR = 200;
const FAR = 9000;
export const SKY = '#CDEBF6';

/** Light per map: day, sunset, moonlit night. The scenery tints its unlit parts to match. */
const MOODS = [
  { top: '#ffffff', ground: '#ffd9e8', air: 1.75, sun: '#fff6df', power: 1.9, fog: SKY },
  { top: '#ffe9e2', ground: '#ffc0b4', air: 1.7, sun: '#ffbd8a', power: 1.8, fog: '#FFD3BC' },
  { top: '#8f98ea', ground: '#6a68b4', air: 1.5, sun: '#a9b6ff', power: 1, fog: '#4A4F92' },
].map((m) => ({
  ...m, top: new THREE.Color(m.top), ground: new THREE.Color(m.ground), sun: new THREE.Color(m.sun), fog: new THREE.Color(m.fog),
}));

export interface World {
  /** Size of the sticker canvas in device pixels, and the share of it to render at (0..1). */
  resize(w: number, h: number, q: number): void;
  render(cam: Camera, s: State, t: number): void;
}

/**
 * Draws solid things from near to far, so whatever is hidden costs nothing to shade. Outlines
 * come right after the bodies that cover most of them; see-through layers keep their own order.
 */
function nearFirst(scene: THREE.Scene): void {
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

  const pieces: Piece[] = [createScenery(), createPlatforms(), createCrates()];
  for (const p of pieces) scene.add(p.root);
  nearFirst(scene);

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
    const k = s.mapK * s.mapK * (3 - 2 * s.mapK);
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
      for (const p of pieces) p.update?.(t, s);
      renderer.render(scene, camera);
    },
  };
}
