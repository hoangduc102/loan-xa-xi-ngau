// The weapons found in crates, as held in the hand: 0 lollipop hammer, 1 pan, 2 fishing rod, 3 water pistol.
// The same drawings lie on the ground as items (see items-new.ts).

import { C, INK_W, STICKER_W, type Pen } from './contracts.ts';
import { dots, drawHammer, line, oval, put, sprite } from './props.ts';

type G = CanvasRenderingContext2D;
type Pt = readonly [number, number];

const PLUM = '#5B3A73';
const MINT = '#5CC9B5';

function fill(g: G, color: string, path: (g: G) => void): void {
  g.fillStyle = color;
  g.beginPath();
  path(g);
  g.fill();
}

const face = (g: G, x: number, y: number, gap: number, r: number): void => {
  dots(g, C.ink, [[x - gap, y, r], [x + gap, y, r]]);
  dots(g, '#fff', [[x - gap + r * 0.3, y - r * 0.35, r * 0.4], [x + gap + r * 0.3, y - r * 0.35, r * 0.4]]);
};

// ---------------------------------------------------------------- frying pan

/**
 * Grip at (0, 0), pan up. Non-stick, says the box. `turn` keeps the egg upright when the pan
 * lies on its side, `end` is where the handle stops.
 */
export function pan(p: Pen, turn = 0, thin = 3, end = 15): void {
  p.shape(C.orange, (g) => {
    g.moveTo(-5, -30);
    g.lineTo(5, -30);
    g.lineTo(7, end - 7);
    g.quadraticCurveTo(7, end, 0, end);
    g.quadraticCurveTo(-7, end, -7, end - 7);
    g.closePath();
  });
  p.detail((g) => {
    dots(g, C.ink, [[0, end - 6.6, 2.6]]);
    line(g, '#FFC38F', 2.4, (h) => {
      h.moveTo(-2.4, -23);
      h.lineTo(-3.2, end - 17);
    });
  });
  p.shape(MINT, (g) => {
    // A little lip on each side for pouring.
    g.arc(0, -56, 26, -2.7, -0.44);
    g.quadraticCurveTo(29, -64, 29, -56);
    g.quadraticCurveTo(28, -50, 23.6, -45);
    g.arc(0, -56, 26, 0.44, 2.7);
    g.quadraticCurveTo(-28, -50, -29, -56);
    g.quadraticCurveTo(-29, -64, -23.6, -67);
    g.closePath();
  });
  p.shape(PLUM, oval(0, -56, 20), thin);
  p.detail((g) => {
    line(g, '#A7EBDD', 2.6, (h) => h.arc(0, -56, 22.8, -2.6, -1.7));
    line(g, '#8A64AD', 2.6, (h) => h.arc(0, -56, 15.6, -0.9, 0.1));
  });
  p.at(0, -56, turn, () => {
    p.shape('#FFFDF6', (g) => {
      g.moveTo(-15, -3);
      g.bezierCurveTo(-17, -14, -6, -13, -2, -14.5);
      g.bezierCurveTo(6, -17.5, 14, -13, 13.4, -5);
      g.bezierCurveTo(13, 1, 19, 1, 17.4, 8);
      // It has crept over the rim and will not come off.
      g.bezierCurveTo(17, 12, 19.6, 20, 18, 26);
      g.bezierCurveTo(16.6, 31, 10.4, 30, 10.6, 25);
      g.bezierCurveTo(11, 20, 9, 14.4, 4, 13.6);
      g.bezierCurveTo(-4, 15.6, -13, 13, -12, 6);
      g.bezierCurveTo(-11.6, 3, -14.4, 1, -15, -3);
      g.closePath();
    }, thin);
    p.shape(C.mung, oval(-0.6, -1.4, 9.6), thin * 0.85);
    p.detail((g) => {
      face(g, -0.6, -2.4, 3.8, 2);
      line(g, C.ink, 1.9, (h) => h.arc(-0.6, -0.4, 2.5, 0.25, Math.PI - 0.25));
      g.fillStyle = '#FF9E6B';
      g.beginPath();
      g.ellipse(-6.6, 0.8, 1.9, 1.3, 0, 0, 7);
      g.ellipse(5.4, 0.8, 1.9, 1.3, 0, 0, 7);
      g.fill();
    });
  });
}

const panSprite = sprite(-42, -98, 42, 26, (p) => pan(p), { ink: INK_W, border: STICKER_W });

// ---------------------------------------------------------------- fishing rod

const TIP: Pt = [15, -88];
const bend = (u: number): Pt => {
  const w = 1 - u;
  return [-3 * w * w - 14 * u * w + TIP[0] * u * u, 16 * w * w - 80 * u * w + TIP[1] * u * u];
};

/** Bamboo, grip at (0, 0), tip up at TIP. */
export function bamboo(p: Pen, thin = 3): void {
  const N = 12;
  const side = (g: G, s: number, i: number) => {
    const [x, y] = bend(i / N);
    const [ax, ay] = bend(Math.max(0, i / N - 0.02));
    const [bx, by] = bend(Math.min(1, i / N + 0.02));
    const d = Math.hypot(bx - ax, by - ay);
    const r = (5.4 - 3 * (i / N)) * s;
    g.lineTo(x - ((by - ay) / d) * r, y + ((bx - ax) / d) * r);
  };
  // One fresh leaf: this was a hedge a minute ago.
  p.shape(C.pandan, (g) => {
    g.moveTo(-3, -50);
    g.quadraticCurveTo(-10, -66, -25, -64);
    g.quadraticCurveTo(-20, -51, -3, -50);
    g.closePath();
  }, thin);
  p.shape('#F2C65A', (g) => {
    for (let i = 0; i <= N; i++) side(g, 1, i);
    for (let i = N; i >= 0; i--) side(g, -1, i);
    g.closePath();
  });
  p.detail((g) => {
    for (const u of [0.42, 0.6, 0.77]) {
      const [x, y] = bend(u);
      line(g, C.brown, 2.6, (h) => {
        h.moveTo(x - 4.4 + u * 2, y);
        h.lineTo(x + 4.4 - u * 2, y - 0.6);
      });
    }
    line(g, '#FFE9A8', 1.8, (h) => {
      const [x, y] = bend(0.44);
      const [x1, y1] = bend(0.56);
      h.moveTo(x - 1.4, y);
      h.lineTo(x1 - 1.2, y1);
    });
  });
  p.shape(C.pink, (g) => g.roundRect(-9.4, -8, 13, 24, 5), thin * 1.15);
  p.detail((g) => line(g, '#FFC1D4', 2.4, (h) => {
    for (const y of [-2, 4, 10]) {
      h.moveTo(-6.4, y + 2);
      h.lineTo(0.8, y - 1);
    }
  }));
  p.shape(C.red, oval(7, -17, 8), thin * 1.15);
  p.shape(C.cream, oval(7, -17, 3), thin * 0.7);
  p.tube(PLUM, 4.4, [[7, -17], [15.6, -13]], thin * 0.8);
}

/** Float, hook and a worm that is having a nice day. The line ends at (0, 0). */
export function bait(p: Pen, thin = 3): void {
  p.shape(C.cream, oval(0, 4, 6), thin);
  p.detail((g) => fill(g, C.red, (h) => h.arc(0, 4, 5.2, 0, Math.PI)));
  p.detail((g) => line(g, C.ink, 1.8, (h) => {
    h.moveTo(-5, 4);
    h.lineTo(5, 4);
  }));
  p.tube('#DCE9F4', 6.6, [[0, 12], [0, 26], [-0.6, 29], [-3, 32], [-7, 32.6], [-11, 30], [-12, 26], [-12, 22]], thin);
  p.tube('#FF93B4', 9.6, [[-12, 27], [-19, 32], [-19, 20]], thin);
  p.shape('#FF93B4', oval(-18.4, 17, 7), thin);
  p.detail((g) => {
    fill(g, '#FF93B4', oval(-18.4, 21, 3.4, 4));
    face(g, -18.8, 15.6, 2.9, 1.7);
    line(g, C.ink, 1.7, (h) => h.arc(-18.8, 17.4, 2, 0.2, Math.PI - 0.2));
  });
}

const rodSprite = sprite(-36, -100, 30, 30, (p) => bamboo(p), { ink: INK_W, border: STICKER_W });
const baitSprite = sprite(-36, -12, 16, 46, (p) => bait(p), { ink: 3.6, border: 10 });

/**
 * The line obeys the real up and down, which are read back from how far the caller has turned
 * the rod: it dangles while the rod is up and flies out to where the hook bites during the strike.
 */
function drawRod(g: G, t: number): void {
  const m = g.getTransform();
  const mirrored = m.a * m.d - m.b * m.c < 0 ? -1 : 1;
  const lean = Math.atan2(-m.c * mirrored, m.d); // 0 upright, 1.57 pointing forwards
  const cast = Math.max(0, Math.min(1, (lean - 0.9) / 0.9));
  g.save();
  g.rotate(-cast * 1.1); // the fist goes down to the floor, the rod must not
  const a = lean - cast * 1.1 + (1 - cast) * Math.sin(t * 2.7) * 0.16 + cast * 1.5;
  const long = 24 + cast * 26;
  const x = TIP[0] + Math.sin(a) * long;
  const y = TIP[1] + Math.cos(a) * long;
  const arch = cast * 16;
  for (const [color, width] of [[C.cream, 7], [C.ink, 2.6]] as const) {
    line(g, color, width, (h) => {
      h.moveTo(TIP[0], TIP[1]);
      h.quadraticCurveTo((TIP[0] + x) / 2 + Math.cos(a) * arch, (TIP[1] + y) / 2 - Math.sin(a) * arch, x, y);
    });
  }
  put(g, rodSprite(), 0, 0);
  put(g, baitSprite(), x, y, -a);
  g.restore();
}

// ---------------------------------------------------------------- water pistol

/** Lies flat: grip at (0, 0), muzzle to the right. A goldfish lives in the tank. */
export function pistol(p: Pen, thin = 3): void {
  // Nozzle, grip and trigger go under the body.
  p.shape(C.mung, (g) => g.roundRect(34, -25, 17, 11, 3));
  p.shape(C.red, (g) => g.roundRect(46, -27.6, 8, 16, 3), thin * 1.15);
  p.tube(C.orange, 5.6, [[8, -8], [20, 8], [24, -10]], thin);
  p.shape(C.red, (g) => {
    g.moveTo(-10, -14);
    g.lineTo(8, -14);
    g.quadraticCurveTo(4, 0, 4, 10);
    g.quadraticCurveTo(4, 15, -2, 15);
    g.lineTo(-10, 14);
    g.quadraticCurveTo(-15, 13, -14, 8);
    g.closePath();
  });
  const tank = oval(6, -38, 19, 14);
  p.shape('#E4F8FF', tank, 0);
  p.detail((g) => {
    g.beginPath();
    tank(g);
    g.clip();
    fill(g, '#7FD0F2', (h) => {
      h.moveTo(-16, -43);
      h.quadraticCurveTo(-8, -47, 0, -43);
      h.quadraticCurveTo(10, -39, 28, -44);
      h.lineTo(28, -20);
      h.lineTo(-16, -20);
    });
    // Goldfish.
    fill(g, C.ink, (h) => {
      h.ellipse(8, -36, 10, 7.4, 0, 0, 7);
      h.fill(new Path2D('M3-36L-9-44L-7-36L-9-28Z'));
    });
    fill(g, '#FF8A3D', (h) => {
      h.ellipse(8, -36, 8, 5.4, 0, 0, 7);
      h.fill(new Path2D('M2-36L-6.400-41L-5-36L-6.400-31Z'));
    });
    dots(g, '#fff', [[11.6, -37.4, 2.6]]);
    dots(g, C.ink, [[12.2, -37.2, 1.5]]);
    dots(g, '#fff', [[21, -40, 1.6], [19, -34.6, 1.1]]);
    line(g, '#fff', 2.8, (h) => h.ellipse(6, -38, 15, 10.4, 0, -2.7, -1.9));
  });
  p.shape('transparent', tank);
  const body = (g: G) => {
    g.moveTo(-18, -26);
    g.lineTo(32, -26);
    g.quadraticCurveTo(39, -26, 39, -19);
    g.quadraticCurveTo(39, -11, 32, -11);
    g.lineTo(-12, -9);
    g.quadraticCurveTo(-24, -9, -24, -18);
    g.quadraticCurveTo(-24, -26, -18, -26);
    g.closePath();
  };
  p.shape(C.orange, body, 0);
  p.detail((g) => {
    g.beginPath();
    body(g);
    g.clip();
    fill(g, C.mung, (h) => h.fill(new Path2D('M14-28L21-28L13-6L6-6ZM25-28L32-28L24-6L17-6Z')));
    line(g, '#FFC38F', 2.6, (h) => {
      h.moveTo(-17, -21.4);
      h.lineTo(0, -21.4);
    });
  });
  p.shape('transparent', body);
}

const pistolSprite = sprite(-64, -68, 26, 34, (p) => p.at(0, 0, -Math.PI / 2, () => pistol(p)), { ink: INK_W, border: STICKER_W });

// ---------------------------------------------------------------- in the hand

/** Origin: the fist. The weapon points up (negative y) and is turned by the caller. */
export function drawWeapon(g: G, kind: number, t: number): void {
  if (kind === 1) put(g, panSprite(), 0, 0, Math.sin(t * 5) * 0.02);
  else if (kind === 2) drawRod(g, t);
  else if (kind === 3) put(g, pistolSprite(), 8, 0); // so that the water leaves through the muzzle
  else drawHammer(g, t);
}

const INK = `stroke="${C.ink}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

/** For the chip in the HUD, one per kind: the inside of a 48x48 svg, like ICONS in ui/dom.ts. */
export const WEAPON_ICONS: readonly string[] = [
  `<path d="M22 24L36 43" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
    <path d="M22 24L36 43" fill="none" stroke="${C.cream}" stroke-width="3.500" stroke-linecap="round"/>
    <circle cx="19" cy="18" r="14" fill="${C.pink}" ${INK}/>
    <path d="M19 18c0-3 4.500-3 4.500 1c0 5-9.500 5-9.500-1.500c0-7 13-8 14.500 0" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>`,
  `<path d="M28 28L41 41" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <path d="M28 28L41 41" fill="none" stroke="${C.orange}" stroke-width="4.500" stroke-linecap="round"/>
    <circle cx="19" cy="19" r="15.500" fill="${MINT}" ${INK}/><circle cx="19" cy="19" r="10.500" fill="${PLUM}"/>
    <path d="M11 18c0-6 5-8 9-7c6 0 8 4 7 8c1 5-2 8-7 7c-5 2-10-2-9-8Z" fill="#fff"/><circle cx="19" cy="19" r="4.600" fill="${C.mung}"/>`,
  `<path d="M7 42C14 30 24 16 35 7" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/>
    <path d="M7 42C14 30 24 16 35 7" fill="none" stroke="#F2C65A" stroke-width="3" stroke-linecap="round"/>
    <path d="M35 7C40 10 40 16 40 21" fill="none" stroke="${C.ink}" stroke-width="2.500" stroke-linecap="round"/>
    <circle cx="40" cy="23" r="4" fill="${C.red}" stroke="${C.ink}" stroke-width="3"/>
    <path d="M40 28v6c0 7-10 8-11 0" fill="none" ${INK}/>
    <circle cx="16" cy="36" r="5" fill="${C.pink}" stroke="${C.ink}" stroke-width="3.500"/>`,
  `<path d="M9 25H22L19 38c-.500 3-2 4-4.500 4H11c-3 0-4-2-3.500-5Z" fill="${C.red}" ${INK}/>
    <ellipse cx="19" cy="14" rx="11.500" ry="8" fill="#7FD0F2" ${INK}/><path d="M12.500 13c1-2.500 3-3.500 5-3.500" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <path d="M8 19H33V22H40V29H33H10c-6 0-7-10-2-10Z" fill="${C.orange}" ${INK}/>
    <circle cx="44" cy="37" r="2.600" fill="${C.blue}" stroke="${C.ink}" stroke-width="2"/>`,
];
