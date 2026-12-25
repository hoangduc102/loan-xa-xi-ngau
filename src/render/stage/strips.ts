// Scenery strips. Each one repeats sideways every `span` units, so it has no edges.

import { Art, bake, lines, puffs, rng, smooth, type P, type Sprite } from './kit.ts';
import { buffalo, coconut, floss, haystack, house, terrace, type House } from './village.ts';
import {
  bamboo, cheBaMau, coconutJelly, garland, lotus, lotusLeaf, lotusPad, ripple, steamer, suongSa, troiNuoc, wavePts,
} from './lake.ts';

export interface Strip {
  art: Sprite;
  span: number;
  /** Flat colour below the strip. */
  floor: string;
}

const OVERLAP = 3; // units shared by neighbouring copies, hides the seam

function strip(
  span: number, y: number, h: number, scale: number, floor: string,
  ink: string, lw: number, haze: string, amount: number, draw: (put: (x: number, y: number, k: number, f: (a: Art) => void) => void, a: Art) => void,
): Strip {
  const art = bake(-span / 2, y, span + OVERLAP, h, scale, (g) => {
    const a = new Art(g, ink, lw, haze, amount);
    // Everything near an end is drawn again on the other side.
    draw((x, py, k, f) => {
      for (const s of [-span, 0, span]) {
        if (Math.abs(x + s) > span / 2 + 520) continue;
        g.save();
        g.translate(x + s, py);
        g.scale(k, k);
        f(a);
        g.restore();
      }
    }, a);
  });
  return { art, span, floor };
}

const H = (w: number, floors: number, wall: string, trim: string, roof: House['roof'], win: House['win'], door: string): House =>
  ({ w, floors, wall, trim, roof, win, door });

const FAR_HOUSES: readonly (readonly [number, number, House])[] = [
  [-815, -34, H(17, 3, '#FFC9D8', '#FF9DBB', 'gable', 'arch', '#A8DCF0')],
  [-795, -36, H(15, 4, '#FFEFB8', '#F6C36F', 'tank', 'wide', '#A9DE94')],
  [-776, -35, H(18, 2, '#C9ECF5', '#8CC9E8', 'garden', 'shutter', '#FFB3C6')],
  [-318, -52, H(16, 4, '#DCCBF7', '#B596E8', 'arch', 'round', '#FFE08A')],
  [-300, -53, H(18, 3, '#CDEFC9', '#8FD39A', 'tin', 'arch', '#FFB3C6')],
  [262, -40, H(17, 3, '#FFDDBB', '#FFB27A', 'garden', 'wide', '#A8DCF0')],
  [281, -42, H(15, 5, '#FFC9D8', '#FF9DBB', 'tank', 'arch', '#C9A6F0')],
  [300, -41, H(18, 3, '#FFF6DC', '#F6C36F', 'gable', 'shutter', '#A9DE94')],
  [742, -56, H(16, 3, '#C9ECF5', '#8CC9E8', 'arch', 'round', '#FFB3C6')],
  [760, -57, H(17, 4, '#FFEFB8', '#FFB27A', 'tin', 'wide', '#C9A6F0')],
];

/** Candy-floss hills on the horizon. */
export function bakeFar(scale: number): Strip {
  const floor = '#E3EFF2';
  return strip(2000, -190, 390, scale, floor, '#C2CBE6', 1.7, '#E9F3F8', 0.42, (put, a) => {
    const hills: readonly (readonly [number, number, number, number, string, string])[] = [
      [-560, 60, 520, 190, '#E4DAF8', '#F5EFFF'], [60, 60, 640, 176, '#D9EAFB', '#F1F8FF'], [640, 60, 540, 206, '#E4DAF8', '#F5EFFF'],
      [-860, 70, 460, 130, '#FFD6E4', '#FFEEF4'], [-300, 74, 520, 142, '#FFD6E4', '#FFEEF4'], [300, 70, 500, 126, '#D4F1DD', '#EEFBF1'], [780, 74, 480, 146, '#FFD6E4', '#FFEEF4'],
    ];
    hills.forEach(([x, y, w, h, c, l], i) => {
      put(x, y, 1, (b) => floss(b, w, h, c, l, 40 + i));
      if (i !== 2) return;
      for (const [cx, cy, ch, lean] of [[-905, -48, 62, 14], [-120, -52, 66, -12], [420, -40, 58, 13], [905, -58, 60, -10]] as const) put(cx, cy, 1, (b) => coconut(b, ch, lean, cx));
    });
    for (const [x, y, h] of FAR_HOUSES) put(x, y + 3, 1, (b) => house(b, h));
    for (const [x, y, w, c] of [[-800, 14, 330, '#FFE6B8'], [-330, 10, 380, '#D4F1DD'], [280, 14, 360, '#FFD6E4'], [750, 8, 330, '#D4F1DD'], [0, 30, 420, '#FFEFCF'], [1000, 26, 380, '#E4DAF8'], [-560, 34, 360, '#E4DAF8'], [520, 34, 340, '#FFEFCF']] as const) {
      put(x, y, 1, (b) => floss(b, w, 62, c, '#FFFFFF', Math.round(x)));
    }
    a.fill('#DCECEF', () => a.g.rect(-1200, 60, 2400, 160));
  });
}

const NEAR_HOUSES: readonly (readonly [number, number, House])[] = [
  [-768, 40, H(34, 3, '#FFE8AE', '#F6B96B', 'garden', 'shutter', '#8CC9E8')],
  [-731, 38, H(31, 5, '#FFC4D6', '#FF92B4', 'tank', 'arch', '#A9DE94')],
  [-694, 38, H(35, 4, '#BFE9F4', '#79BFE6', 'gable', 'wide', '#FFB27A')],
  [-655, 40, H(33, 3, '#D8C5F6', '#AE8CE6', 'tin', 'round', '#FFE08A')],
  [430, 34, H(33, 4, '#C6EDC4', '#84CB90', 'arch', 'arch', '#FF9DBB')],
  [467, 33, H(35, 3, '#FFD5B0', '#FFA66B', 'garden', 'wide', '#8CC9E8')],
  [503, 35, H(30, 5, '#FFF4D6', '#F6B96B', 'tank', 'shutter', '#C9A6F0')],
  [1010, 40, H(34, 4, '#FFC4D6', '#FF92B4', 'arch', 'round', '#79BFE6')],
  [1048, 41, H(32, 3, '#BFE9F4', '#79BFE6', 'gable', 'shutter', '#F6B96B')],
];

/** Terraced fields, the street of tube houses and the buffalo. */
export function bakeNear(scale: number): Strip {
  const floor = '#D3ECDC';
  return strip(2200, -190, 460, scale, floor, '#B4B9DC', 2, '#E6F3F5', 0.4, (put, a) => {
    const mint = ['#BFE8BE', '#D3EFB9', '#F8EFB2', '#CDEFC9', '#FFE3EC'];
    const lemon = ['#CBEBB4', '#F8EFB2', '#D3EFB9', '#FFF3CF'];
    put(-1040, 90, 1, (b) => terrace(b, 560, 150, lemon, 3));
    put(-330, 90, 1, (b) => terrace(b, 620, 170, mint, 4));
    put(180, 96, 1, (b) => terrace(b, 480, 110, lemon, 6));
    put(790, 92, 1, (b) => terrace(b, 640, 176, mint, 9));
    for (const [x, y, h, lean] of [[-815, 46, 132, -26], [-612, 44, 112, 22], [-90, 40, 124, 28], [372, 44, 120, -24], [560, 44, 142, 26], [968, 48, 128, -22], [1095, 50, 108, 18]] as const) put(x, y, 1, (b) => coconut(b, h, lean, x));
    for (const [x, y, h] of NEAR_HOUSES) put(x, y + 8, 1, (b) => house(b, h));
    for (const [x, w, h, c] of [[-1100, 380, 66, '#D3EFB9'], [-710, 420, 60, '#BFE8BE'], [-300, 460, 74, '#D3EFB9'], [120, 440, 62, '#F8EFB2'], [490, 400, 62, '#BFE8BE'], [860, 460, 72, '#D3EFB9']] as const) {
      put(x, 92, 1, (b) => floss(b, w, h, c, '#F4FBE8', Math.round(x)));
    }
    put(160, 40, 1.15, (b) => haystack(b, 34));
    put(214, 46, 1.15, (b) => haystack(b, 24));
    put(-250, 30, 1.1, buffalo);
    put(830, 34, 1, (b) => haystack(b, 30));
    a.fill('#CFEBD6', () => a.g.rect(-1300, 92, 2600, 200));
  });
}

/** Coconut-milk lake with the giant desserts. */
export function bakeLake(scale: number): Strip {
  const floor = '#DDF1F0';
  return strip(2600, -270, 640, scale, floor, '#AEB2DA', 2.4, '#EAF5F8', 0.38, (put, a) => {
    const g = a.g;
    // Milk with a scalloped shore; the wavelengths divide the span so the ends meet.
    g.fillStyle = '#E9F6F3';
    g.beginPath();
    smooth(g, wavePts(-1500, 1500, 132, 5, 260, 0));
    g.lineTo(1500, 400);
    g.lineTo(-1500, 400);
    g.fill();
    a.line('#FFFFFF', 4, () => smooth(g, wavePts(-1500, 1500, 132, 5, 260, 0)));
    for (const [y, c, len] of [[196, '#E3F3F1', 325], [262, floor, 260]] as const) {
      g.fillStyle = c;
      g.beginPath();
      smooth(g, wavePts(-1500, 1500, y, 7, len, y));
      g.lineTo(1500, 400);
      g.lineTo(-1500, 400);
      g.fill();
    }
    g.fillStyle = floor;
    g.fillRect(-1500, 300, 3000, 100);

    put(-835, 160, 1, (b) => bamboo(b, [[-26, 330, -34], [30, 300, 30], [2, 384, 6]], 12));
    put(845, 160, 1, (b) => bamboo(b, [[-24, 372, -10], [28, 326, 34], [-52, 268, -40]], 15));
    a.at(0, 0, 0, () => {
      garland(a, -830, -214, -1150, -120, 34, 'flag');
      garland(a, -830, -214, -520, -150, 40, 'lantern');
      garland(a, 836, -204, 1190, -150, 40, 'lantern');
      garland(a, 836, -204, 560, -130, 34, 'flag');
    });

    const standing: readonly (readonly [number, number, number, number, (b: Art) => void])[] = [
      [-1130, 186, 0.8, 150, steamer],
      [-575, 188, 0.92, 112, cheBaMau],
      [-215, 178, 0.76, 104, troiNuoc],
      [245, 180, 0.78, 108, coconutJelly],
      [585, 188, 0.96, 92, suongSa],
      [1150, 186, 0.8, 100, sailboat],
    ];
    for (const [x, y, k, r, f] of standing) {
      put(x, y, 1, (b) => ripple(b, 0, 2, r));
      put(x, y, k, f);
    }
    for (const [x, y] of [[-835, 162], [845, 162]] as const) put(x, y, 1, (b) => ripple(b, 0, 2, 62));

    // Lotus groups, back to front.
    put(-965, 190, 1, (b) => { lotusLeaf(b, 96, -34, 46); lotus(b, 132, 14, 42); lotusLeaf(b, 58, 44, 38, '#B5E3B2'); });
    put(-395, 192, 1, (b) => { lotusLeaf(b, 122, 30, 50); lotus(b, 92, -28, 40); lotus(b, 150, 4, 28, false); });
    put(28, 194, 1, (b) => { lotus(b, 124, 20, 44); lotusLeaf(b, 80, -36, 46, '#B5E3B2'); });
    put(420, 192, 1, (b) => { lotusLeaf(b, 112, -24, 46); lotus(b, 84, 30, 38); lotus(b, 142, -2, 26, false); });
    put(1000, 194, 1, (b) => { lotusLeaf(b, 84, 40, 44); lotus(b, 128, -10, 42); lotusLeaf(b, 52, -42, 36, '#B5E3B2'); });
    for (const [x, y, r] of [[-1240, 226, 48], [-1010, 214, 56], [-900, 238, 40], [-690, 240, 50], [-430, 216, 58], [-330, 242, 42], [-60, 226, 50], [70, 216, 54], [150, 246, 38], [380, 220, 56], [480, 244, 44], [720, 230, 52], [930, 246, 44], [1040, 218, 58], [1250, 244, 40]] as const) put(x, y, 1, (b) => lotusPad(b, r, x % 20 ? '#A9DDB0' : '#BCE6B4'));
    const rnd = rng(17);
    a.line('#FFFFFF', 4, () => {
      for (let i = 0; i < 46; i++) { const x = rnd(-1240, 1200); const y = rnd(206, 300); const w = rnd(16, 40); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + 5, x + w, y); }
    }, 0.85);
  });
}

/** Pudding-cup sailboat. */
function sailboat(a: Art): void {
  const g = a.g;
  a.line(null, a.lw * 1.6, () => lines(g, [[0, -60], [0, -196]]));
  a.shape('#FFE08A', () => { g.moveTo(4, -190); g.quadraticCurveTo(82, -140, 88, -74); g.quadraticCurveTo(44, -86, 4, -72); g.closePath(); });
  a.shape('#FFB3C6', () => { g.moveTo(-4, -176); g.quadraticCurveTo(-58, -130, -62, -78); g.quadraticCurveTo(-32, -86, -4, -74); g.closePath(); });
  a.shape('#FFFFFF', () => { puffs(g, [[-84, -56], [-62, -82], [-20, -88], [26, -86], [66, -78], [88, -56]], 0.3); g.closePath(); });
  a.shape('#F6C79A', () => { g.moveTo(-122, -66); g.quadraticCurveTo(0, -34, 122, -66); g.quadraticCurveTo(92, 2, 58, 2); g.lineTo(-58, 2); g.quadraticCurveTo(-92, 2, -122, -66); g.closePath(); });
  a.line('#FFE9CF', 5, () => { g.moveTo(-104, -48); g.quadraticCurveTo(0, -18, 104, -48); });
  a.face(0, -22, 15, 'joy');
}

/** Whipped cream along the bottom of the screen, deep enough for the lowest camera. */
export function bakeFoam(scale: number): Strip {
  const floor = '#FFFBF8';
  return strip(1800, 230, 310, scale, floor, '#C6CBE8', 2.4, '#FFFFFF', 0.1, (put, a) => {
    const back: readonly (readonly [number, number, number, string])[] = [
      [-790, 230, 96, '#FCE9F1'], [-520, 300, 78, '#E8F1FC'], [-230, 250, 102, '#EFE8FB'], [70, 290, 80, '#FCE9F1'], [360, 250, 98, '#E8F1FC'], [640, 290, 76, '#EFE8FB'],
    ];
    const front: readonly (readonly [number, number, number])[] = [[-890, 280, 66], [-650, 240, 78], [-390, 300, 60], [-90, 270, 74], [210, 260, 62], [500, 300, 76], [770, 240, 64]];
    for (let row = 0; row < 3; row++) {
      const y = 370 + row * 78;
      back.forEach(([x, w, h, c], i) => put(x + row * 137, y, 1, (b) => mound(b, w, h * (row ? 0.7 : 1), c, 60 + i)));
      front.forEach(([x, w, h], i) => put(x - row * 91, y + 22, 1, (b) => mound(b, w, h * (row ? 0.8 : 1), '#FFFFFF', 80 + i)));
    }
    a.g.fillStyle = floor;
    a.g.fillRect(-1000, 536, 2000, 60);
  });
}

/** Dollop of soft cream with a swirl left by the spoon. */
function mound(a: Art, w: number, h: number, color: string, seed: number): void {
  const g = a.g;
  const rnd = rng(seed);
  const n = 6;
  const rim: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const mid = i > 0 && i < n;
    rim.push([w * (t - 0.5) + (mid ? rnd(-8, 8) : 0), mid ? -h * Math.sin(Math.PI * t) ** 0.7 + rnd(-4, 4) : 30]);
  }
  a.shape(color, () => { puffs(g, rim, 0.44); g.closePath(); });
  const s = h * 0.24;
  a.line('#D5DAEF', 5, () => {
    const [x, y] = rim[3]!;
    const cy = y + h * 0.34;
    g.moveTo(x - s * 1.7, cy + s * 0.5);
    g.bezierCurveTo(x - s, cy + s * 1.7, x + s * 1.5, cy + s * 1.4, x + s * 1.2, cy - s * 0.1);
    g.bezierCurveTo(x + s, cy - s * 1.1, x - s * 0.5, cy - s, x - s * 0.3, cy);
    for (const [i, d] of [[1, 1], [5, -1]] as const) {
      const [px, py] = rim[i]!;
      g.moveTo(px + d * 6, py + h * 0.3);
      g.quadraticCurveTo(px + d * 24, py + h * 0.52, px + d * 44, py + h * 0.36);
    }
  }, 0.8);
}
