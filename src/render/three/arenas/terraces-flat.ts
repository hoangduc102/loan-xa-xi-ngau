// Flat, unlit paper shapes for the far distance: sky, mountains, mist. All of them go into one
// mesh with a colour per corner. Also used by the ice cream cave.

import * as THREE from 'three';

const rgb = new THREE.Color();
const rgb2 = new THREE.Color();

export class Flat {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];

  private point(x: number, y: number, z: number, c: THREE.Color): number {
    this.pos.push(x, y, z);
    this.col.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }

  /** Curtain between two lines y(x), coloured from top to bottom. */
  strip(x0: number, x1: number, n: number, z: number, top: (x: number) => number, low: (x: number) => number, c0: string, c1 = c0): void {
    rgb.set(c0);
    rgb2.set(c1);
    let was = -1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const a = this.point(x, top(x), z, rgb);
      this.point(x, low(x), z, rgb2);
      if (was >= 0) this.idx.push(was, was + 1, a, a, was + 1, a + 1);
      was = a;
    }
  }

  /** Lying capsule, the building block of mist. */
  capsule(x: number, y: number, z: number, w: number, h: number, color: string, seg = 7): void {
    rgb.set(color);
    const r = h / 2;
    const mid = this.point(x, y, z, rgb);
    const first = mid + 1;
    const n = (seg + 1) * 2;
    for (let i = 0; i < n; i++) {
      const right = i <= seg;
      const a = right ? -Math.PI / 2 + (i / seg) * Math.PI : Math.PI / 2 + ((i - seg - 1) / seg) * Math.PI;
      this.point(x + (right ? w / 2 - r : r - w / 2) + Math.cos(a) * r, y + Math.sin(a) * r, z, rgb);
      this.idx.push(mid, first + i, first + ((i + 1) % n));
    }
  }

  /** Band lying on the ground along points [x, z, half width]. */
  ribbon(pts: readonly (readonly [number, number, number])[], y: number, color: string): void {
    rgb.set(color);
    let was = -1;
    pts.forEach(([x, z, w], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)]!;
      const [bx, bz] = pts[Math.min(pts.length - 1, i + 1)]!;
      const l = Math.hypot(bx - ax, bz - az) || 1;
      const [nx, nz] = [((bz - az) / l) * w, (-(bx - ax) / l) * w];
      const a = this.point(x + nx, y, z + nz, rgb);
      this.point(x - nx, y, z - nz, rgb);
      if (was >= 0) this.idx.push(was, was + 1, a, a, was + 1, a + 1);
      was = a;
    });
  }

  /** Upright sheet between two outlines with the same number of points [x, y]. */
  sheet(a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[], z: number, color: string, outer = color): void {
    rgb.set(color);
    rgb2.set(outer);
    let was = -1;
    a.forEach(([x, y], i) => {
      const p = this.point(x, y, z, rgb);
      this.point(b[i]![0], b[i]![1], z, rgb2);
      if (was >= 0) this.idx.push(was, was + 1, p, p, was + 1, p + 1);
      was = p;
    });
  }

  /** Closed shape seen from the front, fanned out from `mid`. Corners may be given any depth. */
  fan(mid: readonly [number, number, number], edge: readonly (readonly [number, number, number])[], color: string, middle = color): void {
    const m = this.point(mid[0], mid[1], mid[2], rgb.set(middle));
    rgb.set(color);
    edge.forEach(([x, y, z], i) => {
      this.point(x, y, z, rgb);
      this.idx.push(m, m + 1 + i, m + 1 + ((i + 1) % edge.length));
    });
  }

  build(fog = false, opacity = 1): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      vertexColors: true, fog, side: THREE.DoubleSide, ...(opacity < 1 ? { transparent: true, opacity, depthWrite: false } : {}),
    }));
    m.frustumCulled = false;
    return m;
  }
}
