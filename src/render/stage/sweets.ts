// The seven small platforms. Each one is drawn with x centred and the walking line at y = 0.

import { C, INK_W } from '../contracts.ts';
import { Art, bakeSticker, box, circle, ell, lines, puffs, rng, type P, type Sprite } from './kit.ts';

const T = INK_W / 2; // the ink starts exactly at the walking line

// ---- 1, 2: whipped-cream clouds, 210 wide ----

function cream(a: Art, lobes: readonly P[], shells: readonly (readonly [number, number, number])[]): void {
  const g = a.g;
  const body = (): void => {
    g.moveTo(-97, T);
    g.lineTo(97, T);
    puffs(g, lobes, 0.46, false);
    g.closePath();
  };
  // Draw the under-lobes first so the shade peeks out below the body.
  a.shape('#DCE9FA', body);
  a.clip(body, () => {
    a.fill('#FFFFFF', () => { box(g, -120, 0, 240, 25); for (const [x, y, r] of shells) circle(g, x, y - 5, r); });
    a.fill('#F6ECFA', () => { for (const [x, y, r] of shells) ell(g, x + r * 0.2, y + r * 0.34, r * 0.62, r * 0.42); }, 0.9);
    a.fill('#FFFFFF', () => { for (const [x, y, r] of shells) circle(g, x - r * 0.08, y - r * 0.12, r * 0.66); });
  });
  // Piping swirls.
  a.line('#B9CDEB', 3, () => {
    for (const [x, y, r] of shells) {
      g.moveTo(x - r * 0.62, y + r * 0.1);
      g.bezierCurveTo(x - r * 0.4, y + r * 0.72, x + r * 0.6, y + r * 0.6, x + r * 0.5, y - r * 0.06);
      g.bezierCurveTo(x + r * 0.42, y - r * 0.5, x - r * 0.2, y - r * 0.4, x - r * 0.12, y);
    }
  });
  a.line(null, INK_W, body);
}

export function bakeCloudLeft(scale: number): Sprite {
  return bakeSticker(-130, -16, 260, 96, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    cream(
      a,
      [[97, T], [100, 23], [80, 41], [40, 51], [-6, 54], [-48, 49], [-82, 37], [-101, 21], [-97, T]],
      [[-80, 24, 19], [-44, 37, 20], [44, 37, 20], [82, 24, 19]],
    );
    a.face(0, 27, 20, 'zz');
    const rnd = rng(5);
    const tones = [C.pink, C.mung, C.pandan, C.blue, C.lilac];
    for (let i = 0; i < 17; i++) {
      const x = -86 + i * 10.8 + rnd(-2, 2);
      a.at(x, rnd(9, 13), rnd(-1.2, 1.2), () => a.tube(tones[i % 5]!, 6, () => lines(g, [[-3.4, 0], [3.4, 0]]), 2));
    }
    // Pandan sprig tucked in at the side.
    for (const [r, c] of [[-0.5, '#6CBF66'], [0.35, '#8FD06A']] as const) {
      a.at(-98, 34, Math.PI * 0.86 + r, () => {
        a.shape(c, () => { g.moveTo(0, 0); g.quadraticCurveTo(12, -11, 27, 0); g.quadraticCurveTo(12, 9, 0, 0); }, 3);
        a.line('#3F9553', 1.6, () => lines(g, [[4, 0], [19, 0]]));
      });
    }
  });
}

export function bakeCloudRight(scale: number): Sprite {
  return bakeSticker(-130, -16, 260, 100, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    cream(
      a,
      [[97, T], [102, 19], [90, 38], [62, 47], [22, 55], [-22, 55], [-60, 49], [-93, 37], [-101, 20], [-97, T]],
      [[-84, 23, 18], [-58, 38, 17], [54, 35, 21], [86, 24, 17]],
    );
    // Strawberry sauce running over the lip.
    const sauce = (): void => {
      g.moveTo(-82, T + 1);
      g.lineTo(84, T + 1);
      smooth2(g, [[84, 3], [90, 10], [78, 13], [70, 26], [60, 14], [44, 12], [34, 15], [26, 12], [8, 11], [-8, 12], [-22, 11], [-34, 14], [-42, 24], [-50, 13], [-64, 12], [-74, 17], [-86, 10], [-82, 3]]);
    };
    a.shape('#FF7DA0', sauce, 3);
    a.line('#FFC3D3', 3, () => { g.moveTo(-76, 7); g.lineTo(-20, 7); g.moveTo(-10, 7); g.lineTo(2, 7); g.moveTo(50, 7); g.lineTo(78, 7); });
    a.face(-2, 32, 19, 'hi');
    a.at(97, 38, 0.5, () => { // half a strawberry
      a.shape(C.red, () => { g.moveTo(0, 17); g.bezierCurveTo(-20, 3, -15, -14, 0, -11); g.bezierCurveTo(15, -14, 20, 3, 0, 17); }, 3.4);
      a.fill('#FFB9C2', () => { g.moveTo(0, 11); g.bezierCurveTo(-11, 2, -9, -8, 0, -5); g.bezierCurveTo(9, -8, 11, 2, 0, 11); });
      a.shape('#7CCB74', () => { g.moveTo(-10, -13); g.quadraticCurveTo(-3, -8, 0, -19); g.quadraticCurveTo(4, -8, 10, -13); g.quadraticCurveTo(7, -5, 0, -7); g.quadraticCurveTo(-7, -5, -10, -13); }, 2.4);
    });
  });
}

const smooth2 = (g: CanvasRenderingContext2D, pts: readonly P[]): void => {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const mx = (x0 + x1) / 2;
    if (i === 1) g.lineTo(x0, y0);
    g.quadraticCurveTo(x0, y0, mx, (y0 + y1) / 2);
  }
  g.closePath();
};

// ---- 3: "bánh quế" wafer rolls tied with a pandan leaf, 230 wide ----

function wafer(a: Art, x0: number, x1: number, y: number, h: number, base: string, stripe: string, fill: string): void {
  const g = a.g;
  const body = (): void => box(g, x0, y, x1 - x0, h, [5, h * 0.42, h * 0.42, 5]);
  a.fill(base, body);
  a.clip(body, () => {
    a.line(stripe, 4.6, () => {
      for (let x = x0 - 30; x < x1 + 20; x += 21) { g.moveTo(x, y + h + 4); g.quadraticCurveTo(x + 7, y + h * 0.45, x + 24, y - 4); }
    });
    a.line('#FFF3CF', 1.8, () => {
      for (let x = x0 - 30; x < x1 + 20; x += 21) { g.moveTo(x + 5, y + h + 4); g.quadraticCurveTo(x + 12, y + h * 0.45, x + 29, y - 4); }
    }, 0.7);
    a.fill('#FFFFFF', () => box(g, x0, y + 3.5, x1 - x0, 4, 2), 0.6);
    a.fill('#A35F35', () => box(g, x0, y + h - 6, x1 - x0, 8), 0.28);
  });
  a.line(null, INK_W, body);
  // Rolled end with its filling.
  const cx = x1 - h * 0.3;
  a.shape('#FFE2A6', () => ell(g, cx, y + h / 2, h * 0.3, h / 2), 3.4);
  a.fill(fill, () => ell(g, cx + 0.5, y + h / 2, h * 0.19, h * 0.34));
  a.line('#B9764A', 2, () => { g.moveTo(cx + h * 0.12, y + h * 0.4); g.bezierCurveTo(cx, y + h * 0.1, cx - h * 0.16, y + h * 0.6, cx, y + h * 0.72); g.quadraticCurveTo(cx + h * 0.1, y + h * 0.66, cx + 0.5, y + h * 0.46); });
}

export function bakeWafers(scale: number): Sprite {
  return bakeSticker(-140, -14, 280, 100, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    wafer(a, -92, 8, 20, 21, '#EDB565', '#C27E3E', '#8FD06A');
    wafer(a, 6, 101, 20, 20, '#F2C57A', '#C9864A', '#FF9DBB');
    wafer(a, -115, 115, T, 25, '#F7C873', '#D08C46', '#FFF6E4');
    // Pandan leaf tie.
    a.clip(() => box(g, -80, T, 60, 41), () => {
      for (const [x, c] of [[-60, '#6CBF66'], [-46, '#8FD06A']] as const) {
        a.shape(c, () => { g.moveTo(x, -6); g.quadraticCurveTo(x + 5, 20, x, 48); g.lineTo(x + 13, 48); g.quadraticCurveTo(x + 18, 20, x + 13, -6); g.closePath(); }, 3.4);
      }
    });
    a.at(-45, 24, 0, () => {
      a.shape('#6CBF66', () => { g.moveTo(0, 0); g.quadraticCurveTo(-26, 12, -29, 44); g.lineTo(-19, 38); g.quadraticCurveTo(-12, 18, 3, 6); g.closePath(); }, 3.4);
      a.shape('#8FD06A', () => { g.moveTo(0, 0); g.quadraticCurveTo(20, 14, 20, 48); g.lineTo(11, 40); g.quadraticCurveTo(8, 20, -3, 6); g.closePath(); }, 3.4);
      for (const d of [-1, 1]) {
        a.shape(d < 0 ? '#8FD06A' : '#7CCB74', () => { g.moveTo(0, 0); g.bezierCurveTo(d * 8, -20, d * 34, -18, d * 30, -1); g.bezierCurveTo(d * 28, 14, d * 10, 10, 0, 0); }, 3.4);
        a.line('#3F9553', 2, () => { g.moveTo(d * 7, -1); g.quadraticCurveTo(d * 16, -7, d * 24, -3); });
      }
      a.shape('#A6E08C', () => ell(g, 0, 0, 7, 8), 3.4);
    });
  });
}

// ---- 4: three-flavour ice bar on two sticks, 230 wide ----

export function bakeIceBar(scale: number): Sprite {
  return bakeSticker(-134, -14, 268, 106, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    for (const [x, r] of [[-58, 0.05], [58, -0.05]] as const) {
      a.at(x, 34, r, () => {
        a.shape('#F9D9A0', () => box(g, -9, -4, 18, 42, 9));
        a.fill('#E3B06C', () => box(g, 2, 0, 4, 28, 2));
        a.line('#C98F4E', 2, () => { g.moveTo(-3, 22); g.lineTo(-3, 28); g.moveTo(-3, 13); g.lineTo(-3, 16); });
      });
    }
    const body = (): void => {
      g.moveTo(-104, T);
      g.lineTo(104, T);
      g.quadraticCurveTo(115, T, 115, 14);
      g.quadraticCurveTo(116, 40, 96, 39);
      g.lineTo(84, 39);
      g.quadraticCurveTo(80, 39, 79, 45); g.quadraticCurveTo(75, 58, 70, 45); g.quadraticCurveTo(69, 39, 62, 39);
      g.lineTo(-20, 39);
      g.quadraticCurveTo(-24, 39, -25, 44); g.quadraticCurveTo(-30, 53, -35, 44); g.quadraticCurveTo(-36, 39, -42, 39);
      g.lineTo(-98, 39);
      g.quadraticCurveTo(-116, 39, -115, 14);
      g.quadraticCurveTo(-115, T, -104, T);
      g.closePath();
    };
    a.fill('#FFF3DA', body);
    a.clip(body, () => {
      a.fill('#B8E59A', () => { g.moveTo(-130, -5); g.lineTo(-36, -5); g.lineTo(-52, 70); g.lineTo(-130, 70); });
      a.fill('#C9A6F0', () => { g.moveTo(44, -5); g.lineTo(130, -5); g.lineTo(130, 70); g.lineTo(28, 70); });
      a.line('#FFFFFF', 4, () => { g.moveTo(-36, -5); g.lineTo(-52, 70); g.moveTo(44, -5); g.lineTo(28, 70); }, 0.9);
      // Moulded grooves.
      for (const [x0, x1, dark] of [[-100, -56, '#84C95F'], [-33, 26, '#F3CF97'], [52, 100, '#A47FD6']] as const) {
        a.line(dark, 3.4, () => { g.moveTo(x0, 23); g.lineTo(x1 - 6, 23); g.moveTo(x0 + 4, 31); g.lineTo(x1 - 9, 31); }, 0.75);
      }
      a.fill('#E9657F', () => { for (const [x, y] of [[-14, 28], [2, 21], [16, 32], [-22, 20]] as const) ell(g, x, y, 5, 3.6, 0.4); });
      a.fill('#FFC1CC', () => { for (const [x, y] of [[-15, 27], [1, 20], [15, 31], [-23, 19]] as const) ell(g, x, y, 1.8, 1.2, 0.4); });
      // Chocolate dip with peanuts.
      const dip = (): void => { g.moveTo(-130, -6); g.lineTo(130, -6); g.lineTo(130, 12); smooth3(g, [[130, 12], [104, 15], [92, 11], [74, 17], [60, 12], [38, 14], [20, 11], [2, 16], [-18, 12], [-40, 15], [-60, 11], [-78, 18], [-94, 12], [-130, 14]]); g.closePath(); };
      a.shape('#9A5B4B', dip, 3);
      a.fill('#C58670', () => { box(g, -98, 5.4, 74, 3.4, 2); box(g, -16, 5.4, 12, 3.4, 2); box(g, 62, 5.4, 34, 3.4, 2); });
      a.fill('#FFFFFF', () => { box(g, -109, 17, 4.6, 14, 2.3); box(g, 104, 17, 4.6, 9, 2.3); }, 0.8);
    });
    a.line(null, INK_W, body);
    const rnd = rng(9);
    for (let x = -92; x < 98; x += rnd(13, 22)) a.at(x, rnd(9, 13), rnd(-1, 1), () => a.shape('#FFE0A0', () => ell(g, 0, 0, 4.4, 3), 2));
  });
}

const smooth3 = (g: CanvasRenderingContext2D, pts: readonly P[]): void => {
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    g.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  g.lineTo(pts[pts.length - 1]![0], pts[pts.length - 1]![1]);
};

// ---- 5: "bánh pía" cut open, taro filling and three salted yolks, 300 wide ----

export function bakePia(scale: number): Sprite {
  return bakeSticker(-170, -14, 340, 78, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    const body = (): void => {
      g.moveTo(-134, T);
      g.lineTo(134, T);
      g.bezierCurveTo(150, T, 153, 14, 148, 25);
      g.bezierCurveTo(142, 41, 124, 46, 100, 46);
      g.lineTo(-100, 46);
      g.bezierCurveTo(-124, 46, -142, 41, -148, 25);
      g.bezierCurveTo(-153, 14, -150, T, -134, T);
      g.closePath();
    };
    a.fill('#FBD58E', body);
    a.clip(body, () => {
      // Flaky crust: thin overlapping sheets.
      a.fill('#FFE9BC', () => box(g, -160, 0, 320, 8));
      a.line('#E5A65A', 2, () => {
        for (const d of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const x = d * (143 - i * 6.5);
            g.moveTo(x, 9 + i);
            g.quadraticCurveTo(x + d * 2, 26, x - d * (16 - i), 41 - i);
          }
        }
        for (const [x, w] of [[-112, 40], [-52, 54], [22, 44], [84, 36]] as const) { g.moveTo(x, 9.5); g.quadraticCurveTo(x + w / 2, 12, x + w, 9); }
      });
      const filling = (): void => {
        g.moveTo(-112, 13);
        g.quadraticCurveTo(0, 9, 112, 13);
        g.quadraticCurveTo(122, 27, 104, 38);
        g.quadraticCurveTo(0, 42, -104, 38);
        g.quadraticCurveTo(-122, 27, -112, 13);
        g.closePath();
      };
      a.shape('#BE97E6', filling, 3);
      a.clip(filling, () => {
        a.fill('#D6B8F4', () => { g.moveTo(-130, 8); g.lineTo(130, 8); g.lineTo(130, 17); g.quadraticCurveTo(0, 13, -130, 17); });
        a.fill('#A277D2', () => { const r = rng(21); for (let i = 0; i < 26; i++) ell(g, r(-108, 108), r(19, 37), r(1.4, 2.6), 1.4, r(-1, 1)); }, 0.7);
        a.fill('#FFF6E4', () => { for (const [x, y, r] of [[-93, 27, -0.5], [-44, 32, 0.6], [44, 21, -0.4], [95, 25, 0.5]] as const) ell(g, x, y, 6.5, 3.4, r); });
      });
      a.line('#D98F47', 5, () => { g.moveTo(-120, 47); g.lineTo(120, 47); }, 0.4);
    });
    for (const [x, r] of [[-68, 11], [0, 15.5], [68, 11]] as const) {
      a.shape('#FFA53F', () => ell(g, x, 26, r * 1.18, r), 3.4);
      a.fill('#FFC76B', () => ell(g, x - r * 0.2, 26 - r * 0.24, r * 0.78, r * 0.56));
      a.fill('#FFF0C4', () => ell(g, x - r * 0.55, 26 - r * 0.45, r * 0.2, r * 0.14, -0.5));
    }
    a.face(0, 25, 8.4, 'joy', '#FF7F6B');
    a.line(null, INK_W, body);
  });
}

// ---- 6: layered coconut and butterfly-pea jelly, 170 wide ----

export function bakeJelly(scale: number): Sprite {
  return bakeSticker(-104, -14, 208, 80, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    const body = (): void => {
      g.moveTo(-76, T);
      g.lineTo(76, T);
      g.quadraticCurveTo(85, T, 85, 12);
      g.quadraticCurveTo(80, 24, 87, 34);
      // Fluted foot from the mould.
      puffs(g, [[87, 34], [70, 42], [46, 44], [23, 45], [0, 45], [-23, 45], [-46, 44], [-70, 42], [-87, 34]], 0.3, false);
      g.quadraticCurveTo(-80, 24, -85, 12);
      g.quadraticCurveTo(-85, T, -76, T);
      g.closePath();
    };
    a.fill('#8EA8F2', body);
    a.clip(body, () => {
      a.fill('#A9C3FA', () => { for (let x = -92; x < 92; x += 23) ell(g, x + 10, 40, 6, 12); });
      a.fill('#FFFDF6', () => { g.moveTo(-100, 16); g.lineTo(100, 16); g.lineTo(100, 27); g.quadraticCurveTo(0, 31, -100, 27); });
      a.fill('#FFA9C4', () => { g.moveTo(-100, 0); g.lineTo(100, 0); g.lineTo(100, 17); g.quadraticCurveTo(0, 20.5, -100, 17); });
      a.fill('#FFD3E0', () => box(g, -100, 0, 200, 8));
      a.line('#7288DE', 2.4, () => { g.moveTo(-100, 28); g.quadraticCurveTo(0, 32, 100, 28); }, 0.6);
      a.line('#F27FA5', 2.2, () => { g.moveTo(-100, 17); g.quadraticCurveTo(0, 20.5, 100, 17); }, 0.7);
    });
    // Jelly flowers set in the middle.
    for (const [x, y, r, c, k] of [[-48, 23, 11, '#FFFFFF', '#FFDD6B'], [47, 24, 12, '#FFFFFF', '#FF9A4D']] as const) {
      a.at(x, y, x * 0.01, () => {
        a.shape(c, () => {
          for (let i = 0; i < 5; i++) {
            const t = (i / 5) * Math.PI * 2 - Math.PI / 2;
            if (!i) g.moveTo(Math.cos(t - 0.63) * r * 0.5, Math.sin(t - 0.63) * r * 0.5);
            g.quadraticCurveTo(Math.cos(t - 0.5) * r * 1.5, Math.sin(t - 0.5) * r * 1.5, Math.cos(t) * r, Math.sin(t) * r);
            g.quadraticCurveTo(Math.cos(t + 0.5) * r * 1.5, Math.sin(t + 0.5) * r * 1.5, Math.cos(t + 0.63) * r * 0.5, Math.sin(t + 0.63) * r * 0.5);
          }
        }, 2.8);
        a.fill(k, () => circle(g, 0, 0, r * 0.34));
      });
    }
    a.face(0, 25, 10.5, 'joy');
    a.fill('#FFFFFF', () => { box(g, -78, 8, 5, 22, 2.5); circle(g, -75.5, 36, 2.6); box(g, 74, 9, 4, 12, 2); }, 0.85);
    a.line(null, INK_W, body);
  });
}

// ---- 7: tin toy boat with painted eyes, 170 wide ----

export function bakeBoat(scale: number): Sprite {
  return bakeSticker(-122, -16, 240, 92, scale, 6.5, C.cream, (g) => {
    const a = new Art(g, C.ink, INK_W);
    // Wind-up key and propeller at the stern.
    a.tube('#C9D3E6', 8, () => lines(g, [[-76, 21], [-93, 21]]), 3.4);
    a.shape('#FFDD6B', () => { ell(g, -100, 14, 7, 7); }, 3.4);
    a.shape('#FFDD6B', () => { ell(g, -100, 28, 7, 7); }, 3.4);
    a.fill('#FFF6E4', () => { circle(g, -100, 14, 2.4); circle(g, -100, 28, 2.4); });
    const hull = (): void => {
      g.moveTo(-82, T);
      g.lineTo(82, T);
      g.quadraticCurveTo(87, T, 85, 10);
      g.quadraticCurveTo(76, 34, 56, 44);
      g.lineTo(-58, 44);
      g.quadraticCurveTo(-78, 40, -80, 10);
      g.lineTo(-85, 8);
      g.quadraticCurveTo(-87, T, -82, T);
      g.closePath();
    };
    a.fill('#5CC7BE', hull);
    a.clip(hull, () => {
      a.fill('#8CE0D6', () => box(g, -90, 12, 180, 6));
      a.fill('#F2506B', () => { g.moveTo(-100, 32); g.quadraticCurveTo(0, 35, 100, 28); g.lineTo(100, 60); g.lineTo(-100, 60); });
      a.line('#FFF6E4', 4, () => { g.moveTo(-100, 32); g.quadraticCurveTo(0, 35, 100, 28); });
      a.fill('#FFE08A', () => box(g, -90, 0, 180, 11));
      a.fill('#FFF3C4', () => box(g, -90, 0, 180, 5.6));
      a.line(null, 3, () => lines(g, [[-90, 11.6], [90, 11.6]]));
      a.line('#E7A94D', 2, () => { for (let x = -66; x < 80; x += 22) { g.moveTo(x, 6); g.lineTo(x, 10); } });
      a.fill('#2F9C95', () => { for (let x = -72; x < 70; x += 12) circle(g, x, 28 + (x > 40 ? -1.5 : 0), 1.2); });
    });
    a.line(null, INK_W, hull);
    // Portholes.
    for (const x of [-52, -27, -2]) {
      a.shape('#FFDD6B', () => circle(g, x, 22, 8), 3);
      a.fill('#BFEBFA', () => circle(g, x, 22, 5));
      a.fill('#FFFFFF', () => ell(g, x - 1.6, 20.4, 2, 1.3, -0.6));
    }
    a.at(23, 23, 0, () => star(a, 9));
    // Vietnamese fishing boats have eyes painted on the bow.
    a.shape('#FFFFFF', () => { g.moveTo(41, 25); g.quadraticCurveTo(51, 11, 71, 17); g.quadraticCurveTo(64, 32, 41, 25); g.closePath(); }, 3);
    a.fill(C.ink, () => circle(g, 58, 20.5, 4.2));
    a.fill('#FFFFFF', () => circle(g, 56.6, 19, 1.4));
    // Splash of whipped cream it is sailing on.
    const foam: P[] = [[-88, 53], [-74, 41], [-54, 45], [-34, 39], [-12, 44], [10, 39], [31, 44], [50, 38], [70, 43], [84, 53]];
    a.shape('#FFFFFF', () => { puffs(g, foam, 0.34); puffs(g, [[84, 53], [50, 60], [12, 62], [-26, 62], [-60, 60], [-88, 53]], 0.2, false); g.closePath(); }, INK_W);
    a.line('#B9CDEB', 2.8, () => { for (const x of [-62, -22, 20, 60]) { g.moveTo(x - 9, 53); g.quadraticCurveTo(x, 59, x + 7, 52); g.quadraticCurveTo(x + 5, 46, x - 1, 50); } });
  });
}

function star(a: Art, r: number): void {
  a.shape('#FFDD6B', () => {
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const q = i % 2 ? r * 0.5 : r;
      if (i) a.g.lineTo(Math.cos(t) * q, Math.sin(t) * q);
      else a.g.moveTo(Math.cos(t) * q, Math.sin(t) * q);
    }
    a.g.closePath();
  }, 3);
}
