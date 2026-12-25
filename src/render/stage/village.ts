// Far scenery: tube houses, coconut trees and hills of candy floss.
// Every prop stands on (0, 0) and grows upwards.

import { box, circle, ell, lines, puffs, rng, smooth, type Art, type P } from './kit.ts';

export interface House {
  w: number;
  floors: number;
  wall: string;
  trim: string;
  roof: 'tank' | 'gable' | 'garden' | 'arch' | 'tin';
  win: 'arch' | 'shutter' | 'round' | 'wide';
  door: string;
}

/** "Nhà ống": one room wide, as many floors as the family could afford. */
export function house(a: Art, h: House): void {
  const g = a.g;
  const { w, floors } = h;
  const fh = w * 0.74;
  const top = -(floors * fh + w * 0.1);
  const x = -w / 2;
  // Roofs sit behind the facade line.
  if (h.roof === 'tank') {
    a.shape('#DCE6F2', () => box(g, x + w * 0.5, top - w * 0.42, w * 0.34, w * 0.3, w * 0.08));
    a.line(null, a.lw * 0.8, () => { g.moveTo(x + w * 0.56, top); g.lineTo(x + w * 0.56, top - w * 0.12); g.moveTo(x + w * 0.78, top); g.lineTo(x + w * 0.78, top - w * 0.12); g.moveTo(x + w * 0.2, top); g.lineTo(x + w * 0.2, top - w * 0.5); g.moveTo(x + w * 0.08, top - w * 0.4); g.lineTo(x + w * 0.32, top - w * 0.4); g.moveTo(x + w * 0.12, top - w * 0.3); g.lineTo(x + w * 0.28, top - w * 0.3); });
  } else if (h.roof === 'gable') {
    a.shape(h.trim, () => { g.moveTo(x - w * 0.1, top); g.quadraticCurveTo(-w * 0.1, top - w * 0.16, 0, top - w * 0.52); g.quadraticCurveTo(w * 0.1, top - w * 0.16, w * 0.6, top); g.closePath(); });
    a.fill('#FFFDF6', () => circle(g, 0, top - w * 0.17, w * 0.08));
  } else if (h.roof === 'garden') {
    a.shape('#8FD39A', () => { puffs(g, [[x, top], [x + w * 0.12, top - w * 0.2], [x + w * 0.42, top - w * 0.3], [x + w * 0.7, top - w * 0.2], [x + w, top]], 0.45); g.closePath(); });
    a.fill('#FF9DBB', () => { for (const [px, py] of [[0.2, 0.2], [0.45, 0.32], [0.74, 0.2]] as const) circle(g, x + w * px, top - w * py, w * 0.06); });
  } else if (h.roof === 'arch') {
    a.shape(h.wall, () => { g.moveTo(x + w * 0.08, top); g.arc(0, top, w * 0.42, Math.PI, 0); g.closePath(); });
    a.shape('#FFFDF6', () => circle(g, 0, top - w * 0.16, w * 0.12), a.lw * 0.8);
  } else {
    a.shape(h.trim, () => { g.moveTo(x - w * 0.12, top + w * 0.04); g.lineTo(x + w * 0.08, top - w * 0.3); g.lineTo(x + w * 1.06, top - w * 0.14); g.lineTo(x + w * 1.12, top + w * 0.04); g.closePath(); });
    a.line(null, a.lw * 0.6, () => { for (let i = 0; i < 4; i++) { g.moveTo(x + w * (0.18 + i * 0.24), top - w * (0.24 - i * 0.03)); g.lineTo(x + w * (0.12 + i * 0.27), top); } }, 0.6);
  }
  a.shape(h.wall, () => box(g, x, top, w, -top + 6));
  a.fill('#FFFFFF', () => box(g, x + w * 0.07, top + w * 0.08, w * 0.09, -top - w * 0.1), 0.45);
  if (h.roof !== 'gable' && h.roof !== 'tin') a.shape(h.trim, () => box(g, x - w * 0.06, top - w * 0.05, w * 1.12, w * 0.12, w * 0.04), a.lw * 0.8);
  // Ground floor: folding door under an awning.
  a.shape(h.door, () => box(g, x + w * 0.2, -fh * 0.7, w * 0.6, fh * 0.7 + 4, w * 0.04), a.lw * 0.8);
  a.line(null, a.lw * 0.5, () => { for (const k of [0.35, 0.5, 0.65]) { g.moveTo(x + w * k, -fh * 0.66); g.lineTo(x + w * k, 0); } }, 0.6);
  a.shape(h.trim, () => {
    g.moveTo(x + w * 0.1, -fh * 0.92); g.lineTo(x + w * 0.9, -fh * 0.92); g.lineTo(x + w * 1.04, -fh * 0.66);
    puffs(g, [[x + w * 1.04, -fh * 0.66], [x + w * 0.77, -fh * 0.66], [x + w * 0.5, -fh * 0.66], [x + w * 0.23, -fh * 0.66], [x - w * 0.04, -fh * 0.66]], 0.35, false);
    g.closePath();
  }, a.lw * 0.8);
  for (let f = 1; f < floors; f++) {
    const y = -f * fh;
    const glass = f % 2 ? '#BFE6F6' : '#FFF0B8';
    if (h.win === 'round') a.shape(glass, () => circle(g, 0, y - fh * 0.48, fh * 0.27), a.lw * 0.8);
    else if (h.win === 'wide') a.shape(glass, () => box(g, x + w * 0.16, y - fh * 0.74, w * 0.68, fh * 0.48, w * 0.06), a.lw * 0.8);
    else a.shape(glass, () => box(g, x + w * 0.3, y - fh * 0.8, w * 0.4, fh * 0.66, h.win === 'arch' ? [w * 0.2, w * 0.2, 0, 0] : 0), a.lw * 0.8);
    if (h.win === 'shutter') a.shape(h.door, () => { box(g, x + w * 0.13, y - fh * 0.8, w * 0.17, fh * 0.6); box(g, x + w * 0.7, y - fh * 0.8, w * 0.17, fh * 0.6); }, a.lw * 0.7);
    if (h.win !== 'round') a.line(null, a.lw * 0.5, () => { g.moveTo(0, y - fh * 0.76); g.lineTo(0, y - fh * 0.28); }, 0.7);
    // Balcony, some with plants.
    if ((f + floors) % 2 === 0) {
      a.fill('#8FD39A', () => { for (const k of [0.22, 0.4, 0.62, 0.8]) circle(g, x + w * k, y - fh * 0.2, w * 0.1); });
      a.fill('#FF9DBB', () => { circle(g, x + w * 0.3, y - fh * 0.26, w * 0.045); circle(g, x + w * 0.7, y - fh * 0.24, w * 0.045); });
    }
    a.shape('#FFFDF6', () => box(g, x - w * 0.08, y - fh * 0.14, w * 1.16, fh * 0.14, w * 0.04), a.lw * 0.8);
  }
}

/** Coconut tree. `lean` moves the crown sideways. */
export function coconut(a: Art, h: number, lean: number, seed = 1): void {
  const g = a.g;
  const rnd = rng(seed);
  const w = h * 0.045;
  const tx = (t: number): number => lean * t * t;
  a.shape('#E3C4A4', () => {
    const l: P[] = [];
    const r: P[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const k = w * (1.5 - 0.75 * t);
      l.push([tx(t) - k, -h * t + (i ? 0 : 5)]);
      r.unshift([tx(t) + k, -h * t + (i ? 0 : 5)]);
    }
    smooth(g, l);
    lines2(g, r);
    g.closePath();
  });
  a.line(null, a.lw * 0.6, () => {
    for (let i = 1; i < 8; i++) { const t = i / 8; const k = w * (1.4 - 0.7 * t); g.moveTo(tx(t) - k, -h * t); g.quadraticCurveTo(tx(t), -h * t + k * 0.7, tx(t) + k, -h * t); }
  }, 0.7);
  const L = h * 0.5;
  const frond = (ang: number, len: number, color: string): void => {
    const ex = Math.cos(ang) * len;
    const ey = Math.sin(ang) * len * 0.55 + len * 0.42; // tips droop
    const cx = Math.cos(ang) * len * 0.62;
    const cy = Math.sin(ang) * len * 0.95 - len * 0.12;
    const at = (t: number): P => [2 * t * (1 - t) * cx + t * t * ex, 2 * t * (1 - t) * cy + t * t * ey];
    a.shape(color, () => {
      g.moveTo(0, 0);
      g.quadraticCurveTo(cx, cy - len * 0.13, ex, ey);
      for (let i = 5; i > 0; i--) { // toothed lower edge
        const [px, py] = at(i / 6);
        const [qx, qy] = at((i - 0.35) / 6);
        const d = len * 0.17 * Math.sin((i / 6) * Math.PI * 0.85 + 0.3);
        g.lineTo(px + Math.sign(ex) * d * 0.2, py + d);
        g.lineTo(qx, qy + d * 0.25);
      }
      g.closePath();
    });
  };
  a.at(lean, -h, 0, () => {
    const list: readonly (readonly [number, number, string])[] = [
      [-2.0, 0.82, '#8CD3A0'], [-1.15, 0.86, '#8CD3A0'], [-2.75, 1, '#A4DFAE'], [-0.4, 1, '#A4DFAE'], [-3.35, 0.86, '#8CD3A0'], [0.2, 0.88, '#8CD3A0'],
    ];
    for (const [ang, k, c] of list) frond(ang + rnd(-0.12, 0.12), L * k, c);
    a.shape('#F2C78E', () => { circle(g, -w * 1.2, w * 0.9, w * 1.25); });
    a.shape('#F2C78E', () => { circle(g, w * 1.3, w * 0.8, w * 1.25); });
    a.shape('#FFD9A3', () => { circle(g, 0, w * 1.6, w * 1.3); });
  });
}

const lines2 = (g: CanvasRenderingContext2D, pts: readonly P[]): void => {
  for (const [x, y] of pts) g.lineTo(x, y);
};

/** Candy-floss hill: a puffy mound with spun-sugar strands. Base is flat at y = 0. */
export function floss(a: Art, w: number, h: number, color: string, light: string, seed: number): void {
  const g = a.g;
  const rnd = rng(seed);
  const n = Math.max(5, Math.round(w / 46));
  const rim: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    rim.push([-w / 2 + w * t + (i && i < n ? rnd(-6, 6) : 0), -h * Math.sin(Math.PI * t) ** 0.72 + (i && i < n ? rnd(-5, 5) : 0)]);
  }
  const path = (): void => { puffs(g, rim, 0.4); g.lineTo(w / 2, 400); g.lineTo(-w / 2, 400); g.closePath(); };
  a.shape(color, path);
  a.clip(path, () => {
    a.line(light, 3.6, () => {
      for (let r = 0.86; r > 0.2; r -= 0.17) {
        const from = rnd(0.08, 0.3);
        const to = from + rnd(0.24, 0.5);
        const pts: P[] = [];
        for (let i = 0; i <= 8; i++) {
          const t = from + ((to - from) * i) / 8;
          pts.push([(-w / 2 + w * t) * r, -h * r * Math.sin(Math.PI * t) ** 0.72 + Math.sin(i * 1.3) * 1.2]);
        }
        smooth(g, pts);
      }
    }, 0.8);
  });
}

/** Rice-terrace hill, stacked like a layer cake. */
export function terrace(a: Art, w: number, h: number, colors: readonly string[], seed: number): void {
  const g = a.g;
  const rnd = rng(seed);
  const steps = colors.length;
  for (let i = steps - 1; i >= 0; i--) {
    const k = (i + 1) / steps; // 1 = widest, lowest
    const ww = w * (0.24 + 0.76 * (1 - i / steps) ** 0.9);
    const y = -h * (i / steps);
    const off = (i / steps) * w * 0.07 * (seed % 2 ? 1 : -1);
    const pts: P[] = [];
    for (let j = 0; j <= 10; j++) {
      const t = j / 10;
      pts.push([off - ww / 2 + ww * t, y - (h / steps) * (0.5 + 1.05 * Math.sin(Math.PI * t) ** 0.6) + (j % 10 ? rnd(-2, 2) : h / steps)]);
    }
    a.shape(colors[i]!, () => { smooth(g, pts); g.lineTo(off + ww / 2, 420); g.lineTo(off - ww / 2, 420); g.closePath(); });
    a.line('#FFFFFF', 3, () => smooth(g, pts.slice(1, 10).map(([x, py]): P => [x, py + 5])), 0.7);
    if (k < 1) {
      a.line(null, a.lw * 0.7, () => { // rice shoots
        for (let j = 0; j < ww / 46; j++) { const x = off + rnd(-0.36, 0.36) * ww; const yy = y - h / steps * 0.7; g.moveTo(x, yy); g.lineTo(x - 2, yy - 5); g.moveTo(x, yy); g.lineTo(x + 2, yy - 5); }
      }, 0.5);
    }
  }
}

/** Buffalo with a napping rider in a conical hat. */
export function buffalo(a: Art): void {
  const g = a.g;
  for (const x of [-15, -8, 9, 16]) a.shape('#A9A0CC', () => box(g, x - 3, -10, 6, 12, 2));
  a.shape('#BDB4DC', () => { g.moveTo(-22, -8); g.bezierCurveTo(-26, -30, 10, -32, 20, -24); g.bezierCurveTo(26, -18, 24, -6, 16, -6); g.closePath(); });
  a.line(null, a.lw, () => { g.moveTo(-22, -20); g.quadraticCurveTo(-30, -14, -27, -5); });
  a.shape('#D9CFEF', () => { g.moveTo(20, -31); g.quadraticCurveTo(12, -44, 26, -44); g.quadraticCurveTo(19, -40, 25, -33); g.closePath(); });
  a.shape('#D9CFEF', () => { g.moveTo(31, -32); g.quadraticCurveTo(42, -42, 30, -46); g.quadraticCurveTo(35, -40, 27, -34); g.closePath(); });
  a.shape('#BDB4DC', () => ell(g, 26, -25, 10, 9, 0.2));
  a.shape('#F3D3DD', () => ell(g, 30, -20, 7, 5, 0.2));
  a.fill('#6E6596', () => { circle(g, 24, -28, 1.5); circle(g, 31, -27, 1.5); });
  a.shape('#FFB9A0', () => { g.moveTo(-10, -26); g.quadraticCurveTo(-8, -42, 2, -40); g.quadraticCurveTo(8, -38, 7, -27); g.closePath(); });
  a.shape('#FFE3CF', () => circle(g, 0, -45, 6));
  a.shape('#FFEFB5', () => { g.moveTo(-13, -46); g.quadraticCurveTo(-4, -52, 0, -61); g.quadraticCurveTo(4, -52, 13, -46); g.quadraticCurveTo(0, -42, -13, -46); g.closePath(); });
}

/** Haystack that looks like a flan. */
export function haystack(a: Art, s: number): void {
  const g = a.g;
  a.line(null, a.lw * 2, () => lines(g, [[0, -s], [0, -s * 1.28]]));
  a.shape('#FFE2A0', () => { g.moveTo(-s * 0.62, 3); g.bezierCurveTo(-s * 0.66, -s * 0.8, -s * 0.3, -s * 1.08, 0, -s * 1.1); g.bezierCurveTo(s * 0.3, -s * 1.08, s * 0.66, -s * 0.8, s * 0.62, 3); g.closePath(); });
  a.shape('#F6BE7C', () => { g.moveTo(-s * 0.47, -s * 0.7); g.quadraticCurveTo(-s * 0.3, -s * 1.08, 0, -s * 1.1); g.quadraticCurveTo(s * 0.3, -s * 1.08, s * 0.47, -s * 0.7); puffs(g, [[s * 0.47, -s * 0.7], [s * 0.2, -s * 0.62], [-s * 0.1, -s * 0.66], [-s * 0.47, -s * 0.7]], 0.4, false); g.closePath(); });
}
