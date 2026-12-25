// Sky: flat bands like layered agar, a mooncake sun, cream clouds, kites and small floating things.

import { Art, bake, box, circle, ell, lines, puffs, rng, smooth, type P, type Sprite } from './kit.ts';
import { wavePts } from './lake.ts';

const BANDS = ['#B9E3F2', '#C6EAF4', '#D5F0F5', '#E5F5F0', '#F5F5E4', '#FFF0DC', '#FFE7DE'];
export const SUN: P = [-318, -212];

/** Covers `halfW` units to each side of the view centre. */
export function bakeSky(halfW: number, scale: number): Sprite {
  return bake(-halfW, -400, halfW * 2, 700, scale, (g) => {
    g.fillStyle = BANDS[0]!;
    g.fillRect(-halfW, -400, halfW * 2, 700);
    for (let i = 1; i < BANDS.length; i++) {
      g.fillStyle = BANDS[i]!;
      g.beginPath();
      smooth(g, wavePts(-halfW - 200, halfW + 200, -330 + i * 72, 9 + i * 1.5, 520 + i * 90, i * 1.9));
      g.lineTo(halfW + 400, 400);
      g.lineTo(-halfW - 400, 400);
      g.fill();
    }
    // Flat halo rings around the sun.
    g.fillStyle = '#FFFBE6';
    for (const [r, k] of [[205, 0.28], [152, 0.38], [108, 0.55]] as const) {
      g.globalAlpha = k;
      g.beginPath();
      circle(g, SUN[0], SUN[1], r);
      g.fill();
    }
    // Sugar sparkles.
    const rnd = rng(4);
    g.fillStyle = '#FFFFFF';
    for (let i = 0; i < 46; i++) {
      const x = rnd(-halfW, halfW);
      const y = rnd(-390, -60);
      const r = rnd(2.5, 6.5);
      g.globalAlpha = rnd(0.4, 0.85);
      g.beginPath();
      if (i % 3) circle(g, x, y, r * 0.42);
      else { g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); }
      g.fill();
    }
  });
}

const SUN_INK = '#E3AE78';

export function bakeRays(scale: number): Sprite {
  return bake(-104, -104, 208, 208, scale, (g) => {
    const a = new Art(g, '#F1CB9A', 2);
    for (let i = 0; i < 14; i++) {
      a.at(0, 0, (i / 14) * Math.PI * 2, () => {
        const len = i % 2 ? 84 : 98;
        a.shape(i % 2 ? '#FFE6AE' : '#FFDAA6', () => { g.moveTo(-11, -60); g.quadraticCurveTo(-13, -len + 14, 0, -len); g.quadraticCurveTo(13, -len + 14, 11, -60); g.closePath(); });
      });
    }
  });
}

/** A baked mooncake with a contented face. */
export function bakeSun(scale: number): Sprite {
  return bake(-76, -76, 152, 152, scale, (g) => {
    const a = new Art(g, SUN_INK, 2.6);
    const ring = (r: number, n: number): P[] => Array.from({ length: n + 1 }, (_, i): P => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
    a.shape('#FFD48F', () => { puffs(g, ring(62, 12), 0.3); g.closePath(); });
    a.shape('#FFE4AE', () => circle(g, 0, 0, 53), 2);
    a.fill('#FFF1CC', () => circle(g, -3, -4, 45));
    // Pressed pattern around the rim of the crust.
    a.line('#F3C487', 3, () => {
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * Math.PI * 2;
        g.moveTo(Math.cos(t - 0.13) * 47, Math.sin(t - 0.13) * 47);
        g.quadraticCurveTo(Math.cos(t) * 37, Math.sin(t) * 37, Math.cos(t + 0.13) * 47, Math.sin(t + 0.13) * 47);
      }
    }, 0.8);
    const f = new Art(g, '#C98A62', 4);
    f.face(0, -4, 21, 'joy', '#FFB3A0');
  });
}

/** Full moon with Cuội napping under his banyan tree. Units like the sun; the halo reaches 118. */
export function bakeMoon(scale: number): Sprite {
  return bake(-120, -120, 240, 240, scale, (g) => {
    g.fillStyle = '#FFF6D0';
    for (const [r, k] of [[118, 0.1], [96, 0.13], [78, 0.2]] as const) { g.globalAlpha = k; g.beginPath(); circle(g, 0, 0, r); g.fill(); }
    g.globalAlpha = 1;
    const a = new Art(g, '#D9B77E', 2.4);
    const disc = (): void => circle(g, 0, 0, 62);
    a.shape('#FFF0BE', disc);
    a.clip(disc, () => {
      a.fill('#FFF9DF', () => circle(g, -6, -7, 55));
      a.fill('#F8E1A2', () => { ell(g, -36, -32, 11, 8, -0.5); ell(g, 6, -46, 7, 4.6); ell(g, -47, 12, 6, 8); ell(g, -20, 46, 12, 6, 0.3); circle(g, 42, -26, 5); });
      // Banyan tree and the sleeper, one flat shade darker than the moon.
      a.fill('#EFCF86', () => { puffs(g, [[17, 24], [15, 10], [28, 2], [42, 1], [55, 9], [60, 24], [17, 24]], 0.32); });
      a.fill('#EFCF86', () => { g.moveTo(35, 22); g.quadraticCurveTo(37, 40, 28, 52); g.lineTo(54, 52); g.quadraticCurveTo(44, 40, 45, 22); });
      a.line('#EFCF86', 2, () => { for (const x of [24, 30, 52]) { g.moveTo(x, 22); g.lineTo(x + 1, 40); } });
      a.fill('#EFCF86', () => { ell(g, 8, 52, 60, 9); circle(g, 20, 38, 4.6); ell(g, 17, 45, 9, 4.6, -0.3); });
    });
    new Art(g, '#B98A5E', 3.6).face(-8, -8, 20, 'zz', '#FFBFA0');
  });
}

// ---- drifting cream clouds ----

const CLOUD_INK = '#BCD6EA';

function dollop(a: Art, x: number, y: number, w: number, tiers: number): void {
  const g = a.g;
  for (let i = 0; i < tiers; i++) {
    const k = 1 - i / (tiers + 0.35);
    const ww = w * k;
    const yy = y - i * w * 0.27;
    a.shape('#FFFFFF', () => box(g, x - ww / 2 + i * 3, yy - w * 0.32, ww, w * 0.36, w * 0.18));
    a.fill('#EFF3FC', () => { g.moveTo(x - ww * 0.36 + i * 3, yy - w * 0.02); g.quadraticCurveTo(x + ww * 0.2, yy, x + ww * 0.42 + i * 3, yy - w * 0.2); g.quadraticCurveTo(x + ww * 0.5, yy + w * 0.03, x + i * 3, yy + w * 0.02); });
  }
  const t = y - tiers * w * 0.27;
  a.shape('#FFFFFF', () => { g.moveTo(x - w * 0.13 + tiers * 3, t + w * 0.02); g.bezierCurveTo(x - w * 0.12, t - w * 0.2, x + w * 0.1, t - w * 0.16, x + w * 0.02, t - w * 0.32); g.bezierCurveTo(x + w * 0.3, t - w * 0.22, x + w * 0.26, t - w * 0.02, x + w * 0.17 + tiers * 3, t + w * 0.02); g.closePath(); });
}

function cloudBody(a: Art, top: readonly P[], base: number, under: string): void {
  const g = a.g;
  const path = (): void => {
    puffs(g, top, 0.42);
    const [lx] = top[0]!;
    const [rx] = top[top.length - 1]!;
    const n = Math.round((rx - lx) / 58);
    const back: P[] = [];
    for (let i = 0; i <= n; i++) back.push([rx + ((lx - rx) * i) / n, base]);
    puffs(g, back, 0.2, false);
    g.closePath();
  };
  a.shape('#FFFFFF', path);
  a.clip(path, () => {
    a.fill(under, () => { puffs(g, top.map(([x, y]): P => [x * 0.98 + 6, y * 0.42 + base * 0.6]), 0.3); g.lineTo(400, base + 60); g.lineTo(-400, base + 60); }, 0.8);
  });
}

export function bakeClouds(scale: number): Sprite[] {
  const make = (w: number, h: number, draw: (a: Art) => void): Sprite =>
    bake(-w / 2, -h, w, h + 24, scale, (g) => draw(new Art(g, CLOUD_INK, 2.4)));
  return [
    // Tall soft-serve cloud, asleep.
    make(330, 226, (a) => {
      dollop(a, 14, -62, 132, 3);
      cloudBody(a, [[-140, 0], [-134, -34], [-96, -58], [-48, -72], [4, -78], [58, -74], [104, -54], [138, -30], [142, 0]], 0, '#EAF1FC');
      new Art(a.g, '#9DB9D9', 3).face(2, -36, 22, 'zz', '#FFD0DD');
    }),
    // Long tray of piped rosettes.
    make(380, 116, (a) => {
      for (const [x, w] of [[-112, 74], [-36, 96], [48, 86], [120, 68]] as const) dollop(a, x, -44, w, 1);
      cloudBody(a, [[-172, 0], [-160, -24], [-116, -36], [-62, -40], [-6, -42], [54, -40], [110, -36], [158, -24], [172, 0]], 0, '#FBEAF2');
    }),
    // Small puff.
    make(190, 100, (a) => cloudBody(a, [[-78, 0], [-74, -26], [-42, -54], [4, -62], [46, -46], [72, -22], [80, 0]], 0, '#EAF1FC')),
    // Cloud rabbit loafing on its belly.
    make(260, 170, (a) => {
      const g = a.g;
      for (const [x, r] of [[-66, -0.28], [-34, 0.1]] as const) a.at(x, -78, r, () => { a.shape('#FFFFFF', () => ell(g, 0, -34, 14, 38)); a.fill('#FFE3EC', () => ell(g, 0, -30, 6, 24)); });
      a.shape('#FFFFFF', () => circle(g, 96, -34, 20));
      cloudBody(a, [[-104, 0], [-106, -32], [-84, -72], [-46, -88], [-10, -72], [24, -62], [66, -56], [94, -30], [98, 0]], 0, '#EAF1FC');
      new Art(g, '#9DB9D9', 3).face(-52, -44, 17, 'joy', '#FFD0DD');
    }),
    // Cloud raining "cốm màu" sprinkles.
    make(260, 180, (a) => {
      const g = a.g;
      const rnd = rng(31);
      const tones = ['#FFC2D2', '#FFE6A6', '#BFE8B2', '#BFE3F5', '#DECBF7'];
      for (let i = 0; i < 26; i++) a.at(rnd(-84, 84), rnd(-72, -6), rnd(-0.5, 0.5), () => a.line(tones[i % 5]!, 6, () => lines(g, [[0, -4], [0, 4]])));
      g.translate(0, -84);
      cloudBody(a, [[-112, 0], [-106, -30], [-66, -56], [-20, -70], [30, -68], [72, -48], [106, -26], [110, 0]], 0, '#F1EAFB');
    }),
  ];
}

// ---- kites: sprites are drawn around the point where the string is tied ----

export interface Kite {
  body: Sprite;
  tail: Sprite;
  tailAt: P;
}

const HAZE = '#EAF6FB';
const KITE_INK = '#A9A6CF';

export function bakeKites(scale: number): Kite[] {
  const art = (x: number, y: number, w: number, h: number, draw: (a: Art) => void): Sprite =>
    bake(x, y, w, h, scale, (g) => draw(new Art(g, KITE_INK, 2.2, HAZE, 0.3)));
  const ribbon = (a: Art, x: number, len: number, w: number, color: string, phase: number): void => {
    const g = a.g;
    const c = (t: number): number => x + Math.sin(t * 5.4 + phase) * (4 + t * 9);
    a.shape(color, () => {
      const l: P[] = [];
      const r: P[] = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; const k = w * (1 - t * 0.6); l.push([c(t) - k, len * t]); r.unshift([c(t) + k, len * t]); }
      smooth(g, [...l, ...r], true);
    }, 1.8);
  };
  return [
    // "Diều sáo": crescent wings with bamboo flutes on its back.
    {
      body: art(-92, -58, 184, 98, (a) => {
        const g = a.g;
        for (const [y, w] of [[-38, 34], [-27, 46]] as const) { a.shape('#F6D9A0', () => box(g, -w / 2, y, w, 10, 5)); a.fill('#C99A62', () => { ell(g, -w / 2 + 5, y + 5, 2.4, 3.4); ell(g, w / 2 - 5, y + 5, 2.4, 3.4); }); }
        a.shape('#FFB46B', () => { g.moveTo(-86, 24); g.bezierCurveTo(-64, -34, 64, -34, 86, 24); g.bezierCurveTo(50, 2, -50, 2, -86, 24); g.closePath(); });
        a.fill('#FFE08A', () => { g.moveTo(-54, -4); g.bezierCurveTo(-30, -20, 30, -20, 54, -4); g.bezierCurveTo(30, -8, -30, -8, -54, -4); });
        a.shape('#FF8FA9', () => { g.moveTo(-86, 24); g.quadraticCurveTo(-76, 2, -60, -8); g.quadraticCurveTo(-60, 6, -58, 12); g.quadraticCurveTo(-72, 14, -86, 24); });
        a.shape('#FF8FA9', () => { g.moveTo(86, 24); g.quadraticCurveTo(76, 2, 60, -8); g.quadraticCurveTo(60, 6, 58, 12); g.quadraticCurveTo(72, 14, 86, 24); });
        a.shape('#FFF6E4', () => ell(g, 0, 6, 24, 21));
        a.face(0, 4, 10, 'joy');
      }),
      tail: art(-34, -4, 68, 96, (a) => { ribbon(a, -9, 74, 5, '#FFC98A', 0); ribbon(a, 9, 84, 5, '#FF9DBB', 1.4); }),
      tailAt: [0, 25],
    },
    // Carp kite, nose up.
    {
      body: art(-44, -66, 88, 122, (a) => {
        const g = a.g;
        a.shape('#FFD07A', () => { g.moveTo(-18, -16); g.quadraticCurveTo(-44, -10, -38, 16); g.quadraticCurveTo(-26, 4, -16, 8); });
        a.shape('#FFD07A', () => { g.moveTo(18, -16); g.quadraticCurveTo(44, -10, 38, 16); g.quadraticCurveTo(26, 4, 16, 8); });
        a.shape('#FF8E8E', () => { g.moveTo(0, -62); g.bezierCurveTo(30, -58, 28, 6, 6, 42); g.lineTo(-6, 42); g.bezierCurveTo(-28, 6, -30, -58, 0, -62); g.closePath(); });
        a.line('#FFE0D0', 2.6, () => { for (const [y, w] of [[-14, 18], [0, 17], [14, 13]] as const) { g.moveTo(-w, y); g.quadraticCurveTo(-w / 2, y + 10, 0, y); g.quadraticCurveTo(w / 2, y + 10, w, y); } });
        a.fill('#FFF6E4', () => ell(g, 0, -34, 17, 13));
        a.face(0, -38, 9, 'hi');
      }),
      tail: art(-36, -6, 72, 74, (a) => { const g = a.g; a.shape('#FFB0A0', () => { g.moveTo(-5, 0); g.bezierCurveTo(-10, 22, -34, 30, -30, 60); g.quadraticCurveTo(-14, 40, 0, 38); g.quadraticCurveTo(14, 40, 30, 60); g.bezierCurveTo(34, 30, 10, 22, 5, 0); g.closePath(); }); a.line('#FFE0D0', 2.4, () => { g.moveTo(-3, 12); g.quadraticCurveTo(-8, 30, -20, 42); g.moveTo(3, 12); g.quadraticCurveTo(8, 30, 20, 42); }); }),
      tailAt: [0, 40],
    },
    // Folk squid kite.
    {
      body: art(-42, -74, 84, 108, (a) => {
        const g = a.g;
        a.shape('#D9BDF7', () => { g.moveTo(0, -70); g.quadraticCurveTo(40, -44, 34, -24); g.lineTo(-34, -24); g.quadraticCurveTo(-40, -44, 0, -70); });
        a.shape('#C5A2EE', () => { g.moveTo(0, -70); g.bezierCurveTo(26, -44, 26, 0, 20, 26); g.lineTo(-20, 26); g.bezierCurveTo(-26, 0, -26, -44, 0, -70); g.closePath(); });
        a.fill('#E7D5FB', () => { ell(g, -8, -36, 4, 9, 0.2); circle(g, 6, -44, 3); circle(g, 9, -30, 2.4); });
        a.face(0, 2, 11, 'hi');
      }),
      tail: art(-42, -6, 84, 104, (a) => { ribbon(a, -15, 70, 4, '#C5A2EE', 0.3); ribbon(a, 15, 72, 4, '#C5A2EE', 2.4); ribbon(a, -5, 88, 4, '#D9BDF7', 1.2); ribbon(a, 6, 84, 4, '#E7D5FB', 3.2); }),
      tailAt: [0, 25],
    },
    // Schoolbook-paper kite with a chain tail.
    {
      body: art(-48, -58, 96, 112, (a) => {
        const g = a.g;
        const d = (): void => { g.moveTo(0, -54); g.lineTo(42, -4); g.lineTo(0, 48); g.lineTo(-42, -4); g.closePath(); };
        a.shape('#FFFDF6', d);
        a.clip(d, () => { a.line('#A9CDF0', 1.6, () => { for (let y = -50; y < 50; y += 9) { g.moveTo(-50, y); g.lineTo(50, y); } }); a.line('#FF9DBB', 1.8, () => lines(g, [[-20, -60], [-20, 60]])); a.fill('#A9DE94', () => { g.moveTo(0, -54); g.lineTo(44, -4); g.lineTo(0, -4); }, 0.8); a.fill('#FFE08A', () => { g.moveTo(0, 50); g.lineTo(-44, -4); g.lineTo(0, -4); }, 0.8); });
        a.line(null, 2.2, () => { d(); g.moveTo(0, -54); g.lineTo(0, 48); g.moveTo(-42, -4); g.lineTo(42, -4); });
        a.face(0, 6, 10, 'joy');
      }),
      tail: art(-24, -4, 48, 112, (a) => { const g = a.g; const c = ['#FF9DBB', '#FFE08A', '#A9DE94', '#A8DCF0', '#D3B8F5']; for (let i = 0; i < 9; i++) a.line(c[i % 5]!, 3.6, () => ell(g, Math.sin(i * 0.8) * 9, 7 + i * 10.5, 5.4, 6.6)); }),
      tailAt: [0, 47],
    },
  ];
}

// ---- small floating things ----

export function bakeFloaters(scale: number): Sprite[] {
  const art = (x: number, y: number, w: number, h: number, draw: (a: Art) => void): Sprite =>
    bake(x, y, w, h, scale, (g) => draw(new Art(g, '#ABA8D2', 2, HAZE, 0.32)));
  const string = (a: Art): void => a.line(null, 1.8, () => { a.g.moveTo(0, 26); a.g.bezierCurveTo(-9, 42, 9, 52, 0, 70); });
  const petal = (c: string, tip: string): Sprite => art(-12, -12, 24, 24, (a) => {
    a.shape(c, () => { const g = a.g; g.moveTo(0, 9); g.bezierCurveTo(-13, 0, -8, -10, -2, -8); g.lineTo(0, -5); g.lineTo(3, -8); g.bezierCurveTo(9, -10, 12, 1, 0, 9); g.closePath(); }, 1.6);
    a.line(tip, 1.8, () => { a.g.moveTo(0, 6); a.g.lineTo(0, 0); });
  });
  const sprinkle = (c: string): Sprite => art(-10, -10, 20, 20, (a) => a.tube(c, 7, () => lines(a.g, [[-4, 0], [4, 0]]), 1.6));
  return [
    // Lotus-bud balloon.
    art(-30, -34, 60, 108, (a) => {
      const g = a.g;
      string(a);
      a.shape('#FF9FC0', () => { g.moveTo(0, 26); g.bezierCurveTo(-36, 12, -30, -18, -14, -22); g.quadraticCurveTo(0, -6, 0, 26); g.bezierCurveTo(36, 12, 30, -18, 14, -22); g.quadraticCurveTo(0, -6, 0, 26); });
      a.shape('#FFBDD3', () => { g.moveTo(0, 26); g.bezierCurveTo(-22, 8, -18, -18, 0, -31); g.bezierCurveTo(18, -18, 22, 8, 0, 26); });
      a.fill('#FFFFFF', () => ell(g, -6, -8, 2.6, 7, 0.2), 0.85);
    }),
    // Star-fruit balloon.
    art(-32, -34, 64, 108, (a) => {
      const g = a.g;
      string(a);
      a.shape('#FFE07A', () => { const p: P[] = []; for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 17 : 29; p.push([Math.cos(t) * r, Math.sin(t) * r]); } smooth(g, p, true); });
      a.fill('#FFF3BF', () => ell(g, -7, -9, 4, 6, 0.6));
      a.face(0, 0, 8, 'joy');
    }),
    // Clay-toy fish balloon.
    art(-38, -34, 76, 108, (a) => {
      const g = a.g;
      string(a);
      a.shape('#8FD9D2', () => { g.moveTo(16, 0); g.quadraticCurveTo(36, -20, 34, 0); g.quadraticCurveTo(36, 20, 16, 0); });
      a.shape('#A8E6DF', () => ell(g, -4, 0, 27, 24));
      a.fill('#FFC98A', () => { ell(g, 6, 8, 7, 4, 0.5); });
      a.line('#FFFFFF', 2.2, () => { for (const x of [2, 11]) { g.moveTo(x, -11); g.quadraticCurveTo(x + 6, -4, x, 3); } });
      a.face(-14, -3, 7, 'hi');
    }),
    petal('#FFB5CC', '#FF8FB0'), petal('#FFE38F', '#F2B84B'), petal('#FFD3E0', '#FF9DBB'),
    sprinkle('#FF9DBB'), sprinkle('#8FD9D2'), sprinkle('#C9A6F0'),
  ];
}

