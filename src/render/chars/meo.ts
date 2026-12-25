// Mèo Mướp: a tabby ("mèo mướp") who wears a loofah flower ("hoa mướp") and a loofah vine.

import type { Hit, Move } from '../../game/moves.ts';
import { C, type CharArt, type Mood, type Pen, type Rig, type XY } from '../contracts.ts';

type G = CanvasRenderingContext2D;

// ---------------------------------------------------------------- helpers shared with vit.ts

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);

export function line(g: G, color: string, width: number, draw: () => void): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  draw();
  g.stroke();
}

export function blob(g: G, color: string, x: number, y: number, rx: number, ry = rx, rot = 0): void {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
}

export function tear(g: G, x: number, y: number, s: number): void {
  g.beginPath();
  g.moveTo(x, y - s * 1.5);
  g.bezierCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.3, x + s, y + s * 0.2);
  g.arc(x, y + s * 0.2, s, 0, Math.PI);
  g.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.4, y - s * 0.7, x, y - s * 1.5);
  g.fillStyle = '#7FD4F5';
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 1.8;
  g.stroke();
}

/** Eyes that are not open: blink, > <, swirls, ^ ^. Returns false when the mood needs open eyes. */
export function shutEyes(g: G, mood: Mood, t: number, xl: number, xr: number, y: number, s: number): boolean {
  if (mood === 'idle' || mood === 'atk' || mood === 'sad') return false;
  for (const x of [xl, xr]) {
    const side = x === xl ? 1 : -1;
    if (mood === 'dizzy') {
      blob(g, C.ink, x, y, s + 2.4);
      blob(g, '#fff', x, y, s);
      line(g, C.ink, 2.5, () => {
        for (let i = 0; i <= 18; i++) {
          const a = i * 0.62 * side - t * 9 * side;
          const q = 0.6 + (i / 18) * (s - 2);
          g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        }
      });
    } else {
      line(g, C.ink, 4, () => {
        if (mood === 'hurt') {
          g.moveTo(x - s * 0.8 * side, y - s * 0.75);
          g.lineTo(x + s * 0.7 * side, y);
          g.lineTo(x - s * 0.8 * side, y + s * 0.75);
        } else {
          const bend = mood === 'win' ? -s * 1.7 : s * 0.95;
          g.moveTo(x - s * 0.95, y - bend * 0.3);
          g.quadraticCurveTo(x, y + bend * 0.9, x + s * 0.95, y - bend * 0.3);
        }
      });
    }
  }
  return true;
}

/** Tapered, ink-outlined swoosh from (-len, 0) to (len, 0) that bulges towards -y by `bend`. */
export function crescent(g: G, fill: string, len: number, bend: number, w: number, ink = 3.6): void {
  g.beginPath();
  g.moveTo(-len, 0);
  g.quadraticCurveTo(0, -bend * 2 - w, len, 0);
  g.quadraticCurveTo(0, -bend * 2 + w, -len, 0);
  g.closePath();
  g.lineWidth = ink * 2;
  g.strokeStyle = C.ink;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}

/** Runs `draw` in a translated and rotated frame. */
export function frame(g: G, x: number, y: number, rot: number, draw: () => void): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  draw();
  g.restore();
}

/** Progress 0..1 through one hit alone; `r.hit` runs over all hits of a move and is 0 after the last. */
export function phase(r: Rig, h: Hit, m: Move): number {
  if (r.hit <= 0) return 1;
  const first = m.hits[0]!.a;
  const last = m.hits[m.hits.length - 1]!.b;
  return clamp((first + r.hit * (last - first + 1) - h.a) / (h.b - h.a + 1));
}

// ---------------------------------------------------------------- the cat

// What some move indexes mean here (see src/game/chars/meo.ts).
const POUNCE = 1, SWEEP = 3, LUFFA = 4, DASH_THROUGH = 5, TWIST = 6, AMBUSH = 7, SKILL = 9, ROLL = 11, MOUSE = 14, MORE = 19, FINISH = 20, REVENGE = 21;

const FUR = '#E8B98A';
const STRIPE = '#96644F';
const CREAM = '#FFF2DC';
const PINK = '#FF9DB4';
const PETAL = '#FFD433';
const VINE = '#63B84E';

const headPath = (g: G): void => {
  g.moveTo(0, -26);
  g.bezierCurveTo(20, -27, 32, -17, 34, 1);
  g.quadraticCurveTo(35, 8, 40, 12);
  g.quadraticCurveTo(35, 16, 30, 16);
  g.bezierCurveTo(22, 25, 11, 26, 0, 26);
  g.bezierCurveTo(-11, 26, -22, 25, -30, 16);
  g.quadraticCurveTo(-35, 16, -40, 12);
  g.quadraticCurveTo(-35, 8, -34, 1);
  g.bezierCurveTo(-32, -17, -20, -27, 0, -26);
};

const leafPath = (g: G): void => {
  g.moveTo(0, 0);
  g.quadraticCurveTo(3, -9, 14, -7);
  g.quadraticCurveTo(13, 4, 0, 0);
};

function petals(g: G, q: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - 1.3;
    const at = (d: number, off: number): XY => [Math.cos(a + off) * d * q, Math.sin(a + off) * d * q];
    const [x0, y0] = at(6, -0.63);
    const [x1, y1] = at(19, -0.62);
    const [x2, y2] = at(19, 0.62);
    const [x3, y3] = at(6, 0.63);
    if (i === 0) g.moveTo(x0, y0);
    g.bezierCurveTo(x1, y1, x2, y2, x3, y3);
  }
  g.closePath();
}

const tailPts: XY[] = Array.from({ length: 12 }, (): XY => [0, 0]);

/** `sw` 0..1 whips the tail from behind the cat to the front, along the ground. */
function tail(p: Pen, r: Rig, sw: number): void {
  const n = tailPts.length - 1;
  const fall = clamp(r.vy / 12, -1, 1);
  const pace = r.move === AMBUSH ? 11 : 2.4 + r.run * 7; // cats give themselves away
  let x = -10;
  let y = -14;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const k = clamp(sw * 1.5 - s * 0.5);
    const pt = tailPts[i]!;
    pt[0] = x + (4 + s * 54 - x) * k;
    pt[1] = y + (-15 + Math.sin(s * 3.4) * 8 - y) * k + Math.sin(k * Math.PI) * 5;
    const a = Math.PI * (1.04 + 0.6 * Math.sin(s * 2.75) * (1 - r.run * 0.6)
      + (0.05 + 0.1 * s) * Math.sin(r.t * pace - s * 3.2) + fall * 0.34 * s);
    x += Math.cos(a) * 6.8;
    y += Math.sin(a) * 6.8;
  }
  p.tube(FUR, 13, tailPts);
  p.detail((g) => {
    line(g, STRIPE, 8.5, () => {
      for (let i = n - 2; i <= n; i++) g.lineTo(tailPts[i]![0], tailPts[i]![1]);
    });
    for (let i = 2; i <= n - 2; i += 2) {
      const [ax, ay] = tailPts[i - 1]!;
      const [bx, by] = tailPts[i + 1]!;
      const [cx, cy] = tailPts[i]!;
      const d = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / d;
      const uy = (by - ay) / d;
      const cross = (): void => {
        g.moveTo(cx - uy * 6.5 - ux * 4, cy + ux * 6.5 - uy * 4);
        g.lineTo(cx + uy * 6.5 + ux * 4, cy - ux * 6.5 + uy * 4);
      };
      line(g, C.ink, 6.5, cross);
      line(g, VINE, 3.6, cross);
    }
  });
  for (const [i, side] of [[4, -1], [8, 1]] as const) {
    const [cx, cy] = tailPts[i]!;
    const [bx, by] = tailPts[i + 1]!;
    const a = Math.atan2(by - cy, bx - cx) + side * 1.3 + Math.sin(r.t * 3 + i) * 0.12;
    p.at(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, a, () => p.shape(VINE, leafPath, 3));
  }
}

function arm(p: Pen, sx: number, sy: number, hx: number, hy: number, side: number, claws: boolean): void {
  // A raised arm bows outwards so that it goes around the big head, not through the face.
  const up = clamp((-48 - hy) / 45);
  const mx = (sx + hx) / 2 + side * (2 + up * 40);
  const my = (sy + hy) / 2 + 4;
  p.tube(FUR, 13, [[sx, sy], [mx, my], [hx, hy]]);
  const a = Math.atan2(hy - my, hx - mx);
  p.at(hx, hy, a, () => {
    if (claws) {
      p.shape('#fff', (g) => {
        for (const c of [-5, 0, 5]) {
          g.moveTo(4, c - 2.6);
          g.lineTo(13 - Math.abs(c) * 0.4, c * 1.25);
          g.lineTo(4, c + 2.6);
        }
      }, 2.6);
    }
    p.shape(CREAM, (g) => g.ellipse(0, 0, 8, 7.6, 0, 0, TAU), 4);
  });
}

function leg(p: Pen, hx: number, hy: number, f: XY): void {
  p.tube(FUR, 13, [[hx, hy], [f[0], f[1] - 4]]);
  p.shape(CREAM, (g) => g.ellipse(f[0] + 2, f[1] - 2, 8.6, 5.4, 0, 0, TAU), 4);
}

function eye(g: G, x: number, y: number, w: number, mood: Mood, t: number, wide: boolean): void {
  const inner = x < 6 ? 1 : -1; // direction of the nose
  blob(g, C.ink, x, y, 8.8 * w, 10.4);
  blob(g, '#C6DB3E', x, y + 0.6, 6.7 * w, 8.4);
  blob(g, C.ink, x + 0.6, y + 0.2, (wide ? 5.6 : mood === 'atk' ? 3.4 : 4.7) * w, wide ? 7.6 : 7);
  if (mood === 'sad') {
    const wob = Math.sin(t * 9) * 0.5;
    blob(g, '#BFEBFA', x, y + 6.2, 5.4 * w, 3 + wob * 0.4);
    blob(g, '#fff', x + 2.2, y + 1 + wob, 1.9);
  }
  blob(g, '#fff', x - 2.3, y - 3.8, 3.1);
  blob(g, '#fff', x + 2.8, y + 3.4, 1.5);
  if (mood === 'atk') {
    // Angry lid: fur over the top of the eye, closed by a thick slanted lash.
    g.fillStyle = FUR;
    g.beginPath();
    g.moveTo(x - 11 * inner, y - 13);
    g.lineTo(x - 11 * inner, y - 8);
    g.lineTo(x + 10 * inner, y - 1.5);
    g.lineTo(x + 10 * inner, y - 13);
    g.fill();
    line(g, C.ink, 4.4, () => {
      g.moveTo(x - 9.5 * inner, y - 8.5);
      g.lineTo(x + 8.5 * inner, y - 2);
    });
  } else if (mood === 'sad') {
    line(g, STRIPE, 3.6, () => {
      g.moveTo(x - 7 * inner, y - 11.5);
      g.lineTo(x + 4.5 * inner, y - 16);
    });
  }
}

function face(g: G, r: Rig): void {
  const { mood, t } = r;
  // Muzzle, cheeks, stripes.
  blob(g, CREAM, 7, 14, 15, 9.5);
  const hot = mood === 'atk' || mood === 'win';
  blob(g, hot ? '#FF8FA6' : '#F9A09F', -17.5, 13, 6, 4);
  blob(g, hot ? '#FF8FA6' : '#F9A09F', 28, 12.5, 4.6, 4);
  g.fillStyle = STRIPE;
  g.beginPath();
  for (const [x, w, y1, lean] of [[-6, 3.4, -13, 2], [4, 4, -9.5, 0], [14, 3.4, -13, -2]] as const) {
    g.moveTo(x - w, -23.6);
    g.lineTo(x + w, -23.6);
    g.quadraticCurveTo(x + w, y1, x + lean, y1);
    g.quadraticCurveTo(x - w, y1, x - w, -23.6);
  }
  for (const [x, y, d] of [[-32.4, -3, 8], [-32.6, 5, 7], [32.2, -5, -5]] as const) {
    g.moveTo(x, y - 2.6);
    g.quadraticCurveTo(x + d, y - 1.4, x + d * 1.2, y + 1);
    g.quadraticCurveTo(x + d * 0.6, y + 3, x, y + 2.6);
  }
  g.fill();

  if (!shutEyes(g, mood, t, -8, 21, 1, 8)) {
    eye(g, -8, 1, 1, mood, t, r.move === AMBUSH);
    eye(g, 21, 1, 0.92, mood, t, r.move === AMBUSH);
  }

  // Nose and mouth.
  const x = 7;
  g.fillStyle = C.pink;
  g.beginPath();
  g.moveTo(x - 3.4, 7.4);
  g.quadraticCurveTo(x, 6, x + 3.4, 7.4);
  g.quadraticCurveTo(x + 1.6, 11, x, 11);
  g.quadraticCurveTo(x - 1.6, 11, x - 3.4, 7.4);
  g.fill();

  const fang = (fx: number, fy: number, s = 1): void => {
    g.beginPath();
    g.moveTo(fx - 2.1 * s, fy);
    g.lineTo(fx, fy + 5 * s);
    g.lineTo(fx + 2.1 * s, fy);
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 1.5;
    g.stroke();
  };

  if (mood === 'idle' || mood === 'blink') {
    fang(x + 4, 14.6);
    line(g, C.ink, 2.6, () => {
      g.moveTo(x - 7, 12.6);
      g.quadraticCurveTo(x - 3.6, 18, x, 12.4);
      g.quadraticCurveTo(x + 3.6, 18, x + 7, 12.6);
    });
  } else if (mood === 'atk' || mood === 'win') {
    const w = mood === 'win' ? 10 : 9;
    const d = mood === 'win' ? 23.5 : 22;
    const open = (): void => {
      g.beginPath();
      g.moveTo(x - w, 12);
      g.quadraticCurveTo(x, mood === 'win' ? 13.4 : 10, x + w, 12);
      g.quadraticCurveTo(x + w - 0.5, d, x, d);
      g.quadraticCurveTo(x - w + 0.5, d, x - w, 12);
    };
    open();
    g.fillStyle = '#A5304F';
    g.fill();
    g.save();
    g.clip();
    blob(g, C.pink, x, d + 0.5, 6.5, 5.5);
    g.restore();
    fang(x + 4.6, 12, 1.05);
    if (mood === 'atk') fang(x - 4.6, 12, 1.05);
    line(g, C.ink, 2.6, () => undefined);
    open();
    g.stroke();
  } else if (mood === 'hurt') {
    g.beginPath();
    g.ellipse(x, 17, 5, 5.4, 0, 0, TAU);
    g.fillStyle = '#A5304F';
    g.fill();
    line(g, C.ink, 2.6, () => g.ellipse(x, 17, 5, 5.4, 0, 0, TAU));
    fang(x + 1.6, 12.6, 0.8);
  } else {
    // Wobbly mouth; dizzy also lets the tongue hang out.
    const sad = mood === 'sad';
    if (mood === 'dizzy') {
      g.beginPath();
      g.ellipse(x + 3, 18.5, 3.4, 4.6, -0.2, 0, TAU);
      g.fillStyle = C.pink;
      g.fill();
      g.strokeStyle = C.ink;
      g.lineWidth = 2;
      g.stroke();
    }
    line(g, C.ink, 2.7, () => {
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const arch = sad ? -Math.sin(u * Math.PI) * 4 : 0;
        g.lineTo(x - 8 + u * 16, 17 + arch + Math.sin(u * 12 + t * (sad ? 16 : 9)) * 1.3);
      }
    });
    if (sad) {
      tear(g, -14, 13 + ((t * 0.7) % 1) * 5, 3.4);
      tear(g, 27, 13 + ((t * 0.7 + 0.5) % 1) * 5, 3.4);
    }
  }
}

function head(p: Pen, r: Rig): void {
  const { mood, t } = r;
  const flick = Math.max(0, Math.sin(t * 1.9)) ** 24 * 0.2;
  const low = mood === 'atk' ? 0.32 : mood === 'sad' || mood === 'hurt' ? 0.5 : mood === 'dizzy' ? 0.35 : 0;
  const sway = clamp(r.vy / 12, -1, 1) * -0.18 + r.run * Math.sin(t * 15) * 0.06 + low;

  // Upright ear.
  p.at(-19, -17, -0.26 - sway - flick, () => {
    p.shape(FUR, (g) => {
      g.moveTo(-12, 8);
      g.quadraticCurveTo(-12, -12, -4, -23);
      g.quadraticCurveTo(0, -28, 4, -23);
      g.quadraticCurveTo(13, -11, 13, 6);
      g.closePath();
    });
    p.detail((g) => {
      g.fillStyle = PINK;
      g.beginPath();
      g.moveTo(-5.5, 2);
      g.quadraticCurveTo(-5.5, -10, 0, -18);
      g.quadraticCurveTo(7, -9, 7, 0);
      g.fill();
    });
  });
  // Folded ear: a stub with the tip flopped forward.
  p.at(22, -15, 0.3 + sway, () => {
    p.shape(FUR, (g) => {
      g.moveTo(-12, 7);
      g.quadraticCurveTo(-12, -10, -5, -18);
      g.lineTo(11, -10);
      g.quadraticCurveTo(13, -4, 11, 8);
      g.closePath();
    });
    p.detail((g) => {
      g.fillStyle = PINK;
      g.beginPath();
      g.moveTo(-6, 4);
      g.quadraticCurveTo(-6, -6, -2, -10);
      g.lineTo(6, 0);
      g.fill();
    });
    p.shape(STRIPE, (g) => {
      g.moveTo(-7, -17);
      g.quadraticCurveTo(4, -25, 13, -14);
      g.quadraticCurveTo(19, -6, 16, 3);
      g.quadraticCurveTo(4, 0, -7, -17);
    }, 4);
  });

  p.shape(FUR, headPath);
  p.detail((g) => face(g, r));

  // Loofah flower tucked by the upright ear.
  p.at(-27, -18, Math.sin(t * 2.2) * 0.07 - clamp(r.vy / 12, -1, 1) * 0.15, () => {
    p.at(-7, 5, 2.5, () => p.shape(VINE, leafPath, 3));
    p.shape(PETAL, (g) => petals(g, 1), 3.6);
    p.detail((g) => {
      line(g, '#F2A324', 2, () => {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU - 1.3;
          g.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
          g.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 10.5);
        }
      });
      blob(g, '#F2902F', 0, 0, 4.2);
      blob(g, '#FFF0A8', -1, -1.2, 1.6);
    });
  });
}

function luffa(p: Pen, x: number, y: number, rot: number): void {
  p.at(x, y, rot, () => {
    p.shape('#8CCB5A', (g) => g.ellipse(0, 0, 18, 9, 0, 0, TAU), 3.8);
    p.detail((g) => line(g, C.leaf, 2.4, () => {
      for (const c of [-4, 0, 4]) {
        g.moveTo(-13, c * 0.8);
        g.quadraticCurveTo(0, c * 1.6, 13, c * 0.8);
      }
    }));
  });
}

/** Loofah leaves to hide behind while lying in wait. */
function bush(p: Pen, s: number, t: number): void {
  if (s < 0.05) return;
  const rustle = Math.sin(t * 13) * 0.05;
  for (const [x, a, q, fill] of [[-24, -1.95, 1.5, C.leaf], [32, -1.0, 1.5, C.leaf], [-8, -1.75, 1.7, VINE], [18, -1.3, 1.75, VINE]] as const) {
    p.at(x, 4, a + rustle * (x > 0 ? 1 : -1), () => {
      p.shape(fill, (g) => {
        g.moveTo(-4, -2);
        g.quadraticCurveTo(-1, -11, 7, -9);
        g.quadraticCurveTo(9, -13, 14, -8);
        g.quadraticCurveTo(20, -7, 24, 0);
        g.quadraticCurveTo(20, 7, 14, 8);
        g.quadraticCurveTo(9, 13, 7, 9);
        g.quadraticCurveTo(-1, 11, -4, 2);
        g.closePath();
      }, 3);
      p.detail((g) => line(g, '#B6E388', 1.7, () => {
        g.moveTo(0, 0);
        g.lineTo(18, 0);
        for (const side of [-1, 1]) { g.moveTo(6, 0); g.lineTo(10, 5 * side); }
      }));
    }, q * s);
  }
}

function draw(p: Pen, r: Rig): void {
  if (r.move === MOUSE && r.wind > 0.65) {
    // Both paws on the mouse.
    const k = (r.wind - 0.65) / 0.35;
    const q = r.wind < 1 ? k : r.hit > 0 ? 1 : clamp((r.pf[0] - 20) / 8);
    cat(p, { ...r, pb: [r.pb[0] + (12 - r.pb[0]) * q, r.pb[1] + (-12 - r.pb[1]) * q] });
  } else if (r.move === AMBUSH) {
    const wiggle = r.wind >= 0.6 && r.hit <= 0 ? 0 : 1;
    p.at(Math.sin(r.t * 26) * 1.8 * wiggle, 0, 0, () => cat(p, r));
    // The guard ends at tick 27 of 40; the leaves drop then.
    const back = r.wind < 1 || r.hit > 0 ? 0 : clamp((r.pf[1] + 14) / -11);
    bush(p, Math.min(clamp(r.wind * 2.2), clamp((0.86 - back) / 0.1)), r.t);
  } else cat(p, r);
}

function cat(p: Pen, r: Rig): void {
  const [bx, by] = r.body;
  const sweeping = r.pose === 'sweep';
  // The front foot slides out exactly while the sweep is out, so it times the tail whip.
  const sw = sweeping ? clamp((r.ff[0] - 10) / 14) : 0;
  const tuck = 1 - sw * 0.45;

  if (sw < 0.4) tail(p, r, sw);

  const raiseB = clamp((-32 - r.pb[1]) / 26);
  arm(p, bx - 11, by - 10, r.pb[0] * tuck - (r.pb[0] < 0 ? raiseB * 13 : 0), r.pb[1], -1, r.pose === 'cross' || r.pose === 'roll' || r.pose === 'stomp' || r.pose === 'dash');
  leg(p, bx - 8, by + 9, r.fb);

  p.shape(FUR, (g) => {
    g.moveTo(bx, by - 19);
    g.bezierCurveTo(bx + 12, by - 19, bx + 19, by - 4, bx + 18, by + 7);
    g.bezierCurveTo(bx + 17, by + 17, bx + 8, by + 18, bx, by + 18);
    g.bezierCurveTo(bx - 8, by + 18, bx - 17, by + 17, bx - 18, by + 7);
    g.bezierCurveTo(bx - 19, by - 4, bx - 12, by - 19, bx, by - 19);
  });
  p.detail((g) => {
    blob(g, CREAM, bx + 5, by + 5, 10, 10.5);
    g.fillStyle = STRIPE;
    g.beginPath();
    for (const y of [-1, 7]) {
      g.moveTo(bx - 15.8, by + y - 2.8);
      g.quadraticCurveTo(bx - 8, by + y - 1.5, bx - 7, by + y + 1);
      g.quadraticCurveTo(bx - 10, by + y + 3.2, bx - 15.8, by + y + 2.8);
    }
    g.fill();
  });
  leg(p, bx + 8, by + 9, r.ff);

  // Front arm. A throw is wound up behind the head, everything else passes in front of it.
  const back = r.pose === 'throw' ? clamp(-r.pf[0] / 24) : 0;
  const raise = r.armed || r.pf[0] < 0 ? 0 : clamp((-32 - r.pf[1]) / 26);
  const hx = r.pf[0] * tuck + raise * 9 - back * 16;
  const hy = r.pf[1] - back * 16;
  const claws = r.pose === 'jab' || r.pose === 'dash' || r.pose === 'upper' || r.pose === 'roll' || r.pose === 'stomp' || r.pose === 'glide';
  const front = (): void => {
    if (r.move === LUFFA && r.wind < 1 && !r.armed) luffa(p, hx - 2, hy - 8, -0.6 + back);
    arm(p, bx + 11, by - 10, hx, hy, 1, claws);
    p.detail((g) => blob(g, FUR, bx + 9, by - 9, 6));
  };
  if (back > 0) front();
  p.at(r.head[0], r.head[1], r.headRot, () => head(p, r));
  if (back <= 0) front();
  if (sw >= 0.4) tail(p, r, sw);
}

// ---------------------------------------------------------------- strikes

function flying(g: G, what: 'leaf' | 'petal', x: number, y: number, rot: number, s: number): void {
  frame(g, x, y, rot, () => {
    g.scale(s, s);
    g.beginPath();
    if (what === 'leaf') leafPath(g);
    else g.ellipse(0, 0, 8, 5.4, 0, 0, TAU);
    g.lineWidth = 6;
    g.strokeStyle = C.ink;
    g.stroke();
    g.fillStyle = what === 'leaf' ? VINE : PETAL;
    g.fill();
  });
}

/** Three parallel claw marks around the origin, cutting towards +x. */
function scratches(g: G, r: number, k: number, edge: string = PETAL): void {
  const w = (1 - k * k * 0.75) * r * 0.2;
  for (const i of [-1, 0, 1]) {
    const len = r * (i === 0 ? 0.92 : 0.74) * (0.55 + 0.45 * Math.min(1, k * 2.5));
    frame(g, (k - 0.4) * r * 0.3, i * r * 0.44, 0, () => crescent(g, i === 0 ? '#fff' : edge, len, r * 0.13, w));
  }
}

/** A paw coming down with its claws out, towards +x. */
function pawStamp(g: G, x: number, y: number, rot: number, s: number): void {
  if (s < 0.1) return;
  frame(g, x, y, rot, () => {
    g.scale(s, s);
    g.lineWidth = 7;
    g.strokeStyle = C.ink;
    for (const [a, d] of [[-0.95, 17], [-0.33, 21], [0.33, 21], [0.95, 17]] as const) {
      frame(g, Math.cos(a) * d, Math.sin(a) * d, a * 0.7, () => {
        g.beginPath();
        g.moveTo(3, -4.4);
        g.quadraticCurveTo(14, -3, 19, 1.4);
        g.quadraticCurveTo(11, 4.6, 3, 4.4);
        g.closePath();
        g.stroke();
        g.fillStyle = '#fff';
        g.fill();
        g.beginPath();
        g.arc(0, 0, 8, 0, TAU);
        g.stroke();
        g.fillStyle = CREAM;
        g.fill();
        blob(g, PINK, 0.8, 0, 4.2);
      });
    }
    g.beginPath();
    g.ellipse(0, 0, 15, 17, 0, 0, TAU);
    g.stroke();
    g.fillStyle = CREAM;
    g.fill();
    g.beginPath();
    g.moveTo(7, 0);
    g.bezierCurveTo(8, -9, -2, -12, -6, -7);
    g.quadraticCurveTo(-9, 0, -6, 7);
    g.bezierCurveTo(-2, 12, 8, 9, 7, 0);
    g.fillStyle = PINK;
    g.fill();
  });
}

/** A straight streak of speed that ends at (x, y), pointing along `rot`. */
function streak(g: G, x: number, y: number, rot: number, len: number, w: number, fill: string): void {
  if (w < 0.8) return;
  frame(g, x, y, rot, () => {
    g.beginPath();
    g.moveTo(-len, 0);
    g.quadraticCurveTo(-len * 0.3, -w * 1.3, 0, 0);
    g.quadraticCurveTo(-len * 0.3, w * 1.3, -len, 0);
    g.closePath();
    g.lineWidth = 6.6;
    g.strokeStyle = C.ink;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  });
}

/** Leaves or petals thrown out in a ring around (x, y). */
function scatter(g: G, what: 'leaf' | 'petal', x: number, y: number, d: number, n: number, from: number, to: number, k: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / Math.max(1, n - 1);
    const q = d * (0.85 + 0.2 * Math.sin(i * 2.6));
    flying(g, what, x + Math.cos(a) * q, y + Math.sin(a) * q, a + k * 2.4 + i, s);
  }
}

const strike: CharArt['strike'] = (g, r, h, m) => {
  const k = phase(r, h, m);
  const e = 1 - (1 - k) * (1 - k);
  const fade = 1 - k * k * 0.7;
  const n = h.g ?? 0;
  const lastOne = n === m.hits.length - 1;
  switch (r.move) {
    case POUNCE:
      for (const i of [-1, 1]) streak(g, h.x - 4, h.y + i * 15, 0.3, h.r * 1.5, 7 * fade, i < 0 ? PETAL : '#fff');
      pawStamp(g, h.x + h.r * (0.2 + 0.3 * e), h.y + 2 + e * 5, 0.35, (h.r / 36) * (0.75 + 0.35 * Math.min(1, k * 3)));
      return;
    case SWEEP:
      frame(g, h.x + 4, h.y + 5, Math.PI, () => crescent(g, '#B6E388', h.r * 0.9, h.r * 0.15, 8 * fade));
      frame(g, h.x + 8, h.y - 2, Math.PI, () => crescent(g, '#fff', h.r * 0.6, h.r * 0.1, 4.5 * fade, 3));
      for (let i = 0; i < 4; i++) {
        const q = -0.95 + i * 0.6 + k * 0.25;
        flying(g, 'leaf', h.x + q * h.r * 0.85, h.y - 6 - Math.sin((i * 1.7 + k * 2)) * 9 - k * 10, i * 2 + k * 3, 0.85 * fade + 0.15);
      }
      return;
    case DASH_THROUGH: {
      // Straight through: long lines from where he was, a nick at the front, petals blown aside.
      for (const [y, l, w, c] of [[-26, 1.9, 7, '#fff'], [-6, 2.7, 10, PETAL], [15, 2.2, 7, '#fff'], [31, 1.5, 5, VINE]] as const) {
        streak(g, h.x + h.r * 0.5, h.y + y, 0, h.r * l * (0.6 + 0.4 * e), w * fade, c);
      }
      frame(g, h.x + h.r * 0.86, h.y, Math.PI / 2, () => crescent(g, '#fff', h.r * 0.8, h.r * 0.22, 8 * fade));
      for (let i = 0; i < 4; i++) flying(g, 'petal', h.x - h.r * (0.5 + i * 0.5) * (0.6 + e), h.y + (i % 2 ? 1 : -1) * (24 + 14 * e), i * 1.9 + k * 5, 0.9 * fade);
      return;
    }
    case TWIST: {
      // His tail as a vine climbing round and round.
      const turn = (n + k) * 0.5;
      for (let i = 2; i >= 0; i--) {
        const q = (i / 3 + turn) % 1;
        const w = Math.sin(q * Math.PI);
        frame(g, h.x + Math.sin(q * 9) * 4, h.y + h.r * (0.95 - q * 1.75), Math.PI - 0.16, () => crescent(g, i % 2 ? PETAL : VINE, h.r * (0.75 + 0.3 * w), h.r * 0.2, 8 * w + 1));
      }
      for (let i = 0; i < 4; i++) {
        const a = turn * 9 + (i * TAU) / 4;
        flying(g, i % 2 ? 'petal' : 'leaf', h.x + Math.cos(a) * h.r * 1.05, h.y + (i - 1.5) * 24 + Math.sin(a) * 9, a, 0.9);
      }
      if (lastOne) for (const i of [-1, 1]) streak(g, h.x + i * 20, h.y - h.r * 1.15, -Math.PI / 2 + i * 0.25, h.r * 0.8, 6 * fade, i > 0 ? '#fff' : PETAL);
      return;
    }
    case ROLL: {
      // A ball of claws: pairs of cuts running round the rim.
      const a = r.hit * 11;
      for (let i = 0; i < 4; i++) {
        const b = a + (i / 4) * TAU;
        for (const d of [1.02, 0.78]) {
          frame(g, h.x + Math.cos(b) * h.r * d, h.y + Math.sin(b) * h.r * d, b + Math.PI / 2, () =>
            crescent(g, d > 1 ? (i % 2 ? PETAL : '#fff') : FUR, h.r * 0.36 * d, h.r * 0.1, 5.6 * fade, 3.2));
        }
      }
      return;
    }
    case MOUSE: {
      const s = (h.r / 40) * (0.8 + 0.2 * Math.min(1, k * 4));
      for (const [x, y, l] of [[-6, -26, 1.3], [16, -34, 1.6], [-26, -10, 1.1]] as const) streak(g, h.x + x, h.y + y, 0.88, h.r * l, 7 * fade + 1, x > 0 ? '#fff' : PETAL);
      pawStamp(g, h.x - 8, h.y + 8, 0.95, s);
      pawStamp(g, h.x + 18, h.y - 8, 0.8, s);
      return;
    }
    case FINISH:
    case SKILL:
      if (r.move === FINISH || lastOne) {
        // Signed with a cross.
        frame(g, h.x, h.y, -0.85, () => scratches(g, h.r, Math.min(1, k * 1.3)));
        frame(g, h.x, h.y, 0.85, () => scratches(g, h.r, Math.max(0, k * 1.3 - 0.3), '#FF9DB4'));
        scatter(g, 'petal', h.x, h.y, h.r * (0.8 + 0.5 * e), 5, -2.4, 1.6, k, 0.95 * fade);
        return;
      }
      frame(g, h.x + 6, h.y + (n % 2 ? 8 : -8), n % 2 ? -0.6 : 0.7, () => scratches(g, h.r * 0.9, k));
      flying(g, 'petal', h.x - h.r * (0.6 + e), h.y - 20 + n * 9, n * 2 + k * 4, 0.8 * fade);
      return;
    case REVENGE:
      // Out of the leaves, with everything he has.
      scatter(g, 'leaf', h.x - 26, h.y, h.r * (0.8 + 0.8 * e), 7, -2.9, 2.6, k, 1.25 * fade);
      frame(g, h.x + 4, h.y, 0.4, () => scratches(g, h.r * 1.12, k, C.red));
      return;
    case 2:
      frame(g, h.x, h.y, -1.35, () => scratches(g, h.r, k));
      for (const i of [-1, 1]) streak(g, h.x + i * 24, h.y + h.r * 1.1, -Math.PI / 2, h.r * 0.9, 5.5 * fade, i > 0 ? PETAL : '#fff');
      return;
    default: {
      // Cào lia lịa and Cào nữa: left, right, left ...
      const back = (n + (r.move === MORE ? 1 : 0)) % 2 === 1;
      frame(g, h.x + n * 2, h.y + (back ? 7 : -5), back ? -0.72 : 0.75, () => scratches(g, h.r, k, r.move === MORE ? '#FF9DB4' : PETAL));
      if (lastOne) flying(g, 'petal', h.x + h.r * (0.6 + 0.5 * e), h.y - h.r * 0.6, k * 4, 0.8 * fade);
    }
  }
};

export const meo: CharArt = { main: '#E8A968', accent: PETAL, draw, strike };
