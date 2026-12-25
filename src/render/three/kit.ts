// Shared look of the 3D world: toon shading, plum ink outlines, helpers to build cheaply.
//
// Units are the game's world units, so PLATS can be used directly, but y points UP here:
// three y = -(world y). The fight happens on the plane z = 0; +z comes towards the viewer.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { State } from '../../game/types.ts';
import { C } from '../contracts.ts';

/** A part of the 3D world. `update` runs every frame: move things, never allocate. */
export interface Piece {
  root: THREE.Object3D;
  update?(t: number, s: State): void;
}

const ramp = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const toons = new Map<string, THREE.MeshToonMaterial>();

/** Flat candy colour with three hard light steps. Shared per colour. */
export function toon(color: string): THREE.MeshToonMaterial {
  let m = toons.get(color);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: ramp });
    toons.set(color, m);
  }
  return m;
}

/** One toon material for geometry that carries vertex colours (see `paint` and `merge`). */
export const toonVertex = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });

const inks = new Map<string, THREE.MeshBasicMaterial>();

function inkMaterial(width: number, color: string): THREE.MeshBasicMaterial {
  const key = `${width} ${color}`;
  let m = inks.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = position + normalize(normal) * ${width.toFixed(2)};`,
      );
    };
    m.customProgramCacheKey = () => key;
    inks.set(key, m);
  }
  return m;
}

/**
 * Ink outline: the same geometry pushed outwards and seen from the inside. The geometry
 * needs smooth normals (rounded shapes); hard-edged boxes tear open at the corners.
 */
export function ink(mesh: THREE.Mesh, width = 3, color: string = C.ink): THREE.Mesh {
  const hull = new THREE.Mesh(mesh.geometry, inkMaterial(width, color));
  hull.renderOrder = -1;
  mesh.add(hull);
  return mesh;
}

/** Gives a geometry one flat vertex colour, ready for `merge`. */
export function paint<T extends THREE.BufferGeometry>(geo: T, color: string): T {
  const c = new THREE.Color(color);
  const n = geo.getAttribute('position').count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return geo;
}

/** Joins painted geometries into one mesh, so a detailed model costs a single draw call. */
export function merge(parts: THREE.BufferGeometry[], inkWidth = 0): THREE.Mesh {
  const flat = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    }
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(flat)!, toonVertex);
  return inkWidth > 0 ? ink(mesh, inkWidth) : mesh;
}

/** Static things: compute matrices once and never again. */
export function freeze(o: THREE.Object3D): void {
  o.updateMatrixWorld(true);
  o.traverse((c) => {
    c.matrixAutoUpdate = false;
    c.matrixWorldAutoUpdate = false;
  });
}

/** A canvas painted once and used as a texture. */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
