// Drawing helpers for the stage art. Everything here runs only while sprites are being baked.

export type G = CanvasRenderingContext2D;
export type P = readonly [number, number];
export type Path = (g: G) => void;

/** A baked picture. x, y, w, h place it in the units it was drawn in. */
export interface Sprite {
  c: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function bake(x: number, y: number, w: number, h: number, scale: number, draw: (g: G) => void): Sprite {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const g = c.getContext('2d')!;
  g.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  g.lineJoin = g.lineCap = 'round';
  draw(g);
  return { c, x, y, w: c.width / scale, h: c.height / scale };
}

/** Bakes a drawing and wraps its silhouette in an even die-cut border. */
export function bakeSticker(
  x: number, y: number, w: number, h: number, scale: number, border: number, color: string, draw: (g: G) => void,
): Sprite {
  const art = bake(x, y, w, h, scale, draw);
  const mask = bake(x, y, w, h, scale, (g) => {
    g.drawImage(art.c, x, y, art.w, art.h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(x, y, art.w, art.h);
  });
  const out = bake(x, y, w, h, scale, (g) => {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      g.drawImage(mask.c, x + Math.cos(a) * border, y + Math.sin(a) * border, art.w, art.h);
    }
    g.drawImage(art.c, x, y, art.w, art.h);
  });
  art.c.width = mask.c.width = 0; // release the scratch memory now
  return out;
}

export function mix(a: string, b: string, k: number): string {
  const p = parseInt(a.slice(1), 16);
  const q = parseInt(b.slice(1), 16);
  let v = 0;
  for (let s = 16; s >= 0; s -= 8) {
    const m = (p >> s) & 255;
    const n = (q >> s) & 255;
    v |= Math.round(m + (n - m) * k) << s;
  }
  return '#' + v.toString(16).padStart(6, '0');
}

/** Seeded random numbers, so the stage looks the same on every visit. */
export function rng(seed: number): (lo?: number, hi?: number) => number {
  let a = seed;
  return (lo = 0, hi = 1) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return lo + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo);
  };
}

export const circle = (g: G, x: number, y: number, r: number): void => ell(g, x, y, r, r);

export function ell(g: G, x: number, y: number, rx: number, ry: number, rot = 0): void {
  g.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.closePath();
}

export function box(g: G, x: number, y: number, w: number, h: number, r: number | number[] = 0): void {
  g.roundRect(x, y, w, h, r);
}

/** Polyline, or a smooth curve through the points. */
export function lines(g: G, pts: readonly P[]): void {
  g.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]![0], pts[i]![1]);
}

export function smooth(g: G, pts: readonly P[], closed = false): void {
  const n = pts.length;
  const at = (i: number): P => (closed ? pts[(i + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!);
  g.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    g.bezierCurveTo(
      b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1],
    );
  }
  if (closed) g.closePath();
}

/** Puffy outline: every pair of points is joined by a bump to the left of the direction of travel. */
export function puffs(g: G, pts: readonly P[], bulge = 0.42, start = true): void {
  if (start) g.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!;
    const [bx, by] = pts[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const n = bulge * 1.33;
    const o = 0.12; // lets bumps swell past their ends
    g.bezierCurveTo(ax + dy * n - dx * o, ay - dx * n - dy * o, bx + dy * n + dx * o, by - dx * n + dy * o, bx, by);
  }
}

/** Colours and outline of one depth. All colours pass through the haze of that depth. */
export class Art {
  readonly g: G;
  readonly ink: string;
  readonly lw: number;
  private readonly haze: string;
  private readonly amount: number;

  constructor(g: G, ink: string, lw: number, haze = '#ffffff', amount = 0) {
    this.g = g;
    this.ink = ink;
    this.lw = lw;
    this.haze = haze;
    this.amount = amount;
  }

  tint(color: string): string {
    return this.amount ? mix(color, this.haze, this.amount) : color;
  }

  /** Filled and outlined. */
  shape(color: string, path: Path, lw = this.lw): void {
    const g = this.g;
    g.beginPath();
    path(g);
    g.fillStyle = this.tint(color);
    g.fill();
    g.strokeStyle = this.ink;
    g.lineWidth = lw;
    g.stroke();
  }

  fill(color: string, path: Path, alpha = 1): void {
    const g = this.g;
    g.beginPath();
    path(g);
    g.globalAlpha *= alpha;
    g.fillStyle = this.tint(color);
    g.fill();
    g.globalAlpha /= alpha;
  }

  /** Stroke in any colour; pass `null` for the outline colour. */
  line(color: string | null, w: number, path: Path, alpha = 1): void {
    const g = this.g;
    g.beginPath();
    path(g);
    g.globalAlpha *= alpha;
    g.strokeStyle = color === null ? this.ink : this.tint(color);
    g.lineWidth = w;
    g.stroke();
    g.globalAlpha /= alpha;
  }

  /** Outlined tube along a path. */
  tube(color: string, w: number, path: Path, lw = this.lw): void {
    this.line(null, w + lw, path);
    this.line(color, w - lw, path);
  }

  clip(path: Path, draw: () => void): void {
    this.g.save();
    this.g.beginPath();
    path(this.g);
    this.g.clip();
    draw();
    this.g.restore();
  }

  at(x: number, y: number, rot: number, draw: () => void, sx = 1, sy = sx): void {
    this.g.save();
    this.g.translate(x, y);
    this.g.rotate(rot);
    this.g.scale(sx, sy);
    draw();
    this.g.restore();
  }

  /** Little face: 'zz' sleeping, 'hi' awake, 'joy' smiling eyes. `s` is half the eye distance. */
  face(x: number, y: number, s: number, kind: 'zz' | 'hi' | 'joy', blush = '#FF9DBB'): void {
    const g = this.g;
    const w = Math.max(this.lw * 0.8, s * 0.13);
    for (const d of [-1, 1]) {
      this.fill(blush, () => ell(g, x + d * s * 1.42, y + s * 0.42, s * 0.34, s * 0.2), 0.75);
      if (kind === 'hi') {
        g.beginPath();
        ell(g, x + d * s, y, s * 0.2, s * 0.26);
        g.fillStyle = this.ink;
        g.fill();
        this.fill('#ffffff', () => circle(g, x + d * s - s * 0.06, y - s * 0.09, s * 0.08));
      } else {
        const v = kind === 'zz' ? 1 : -1;
        this.line(null, w, () => {
          g.moveTo(x + (d - 0.27) * s, y - v * s * 0.05);
          g.quadraticCurveTo(x + d * s, y + v * s * 0.3, x + (d + 0.27) * s, y - v * s * 0.05);
        });
      }
    }
    this.line(null, w, () => {
      const m = kind === 'zz' ? 0.13 : 0.2;
      g.moveTo(x - m * s, y + s * 0.3);
      g.quadraticCurveTo(x, y + s * (0.3 + m * 1.6), x + m * s, y + s * 0.3);
    });
  }
}
