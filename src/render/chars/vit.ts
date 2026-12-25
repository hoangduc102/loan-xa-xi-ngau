// Vịt Nón: a pear-shaped duckling under a woven conical hat, with a checked kerchief.

import { C, type CharArt, type Mood, type Pen, type Rig, type XY } from '../contracts.ts';
import { TAU, blob, clamp, crescent, frame, line, phase, shutEyes, tear } from './meo.ts';

type G = CanvasRenderingContext2D;

const DOWN = '#FFD84A';
const PALE = '#FFF0AE';
const SHADE = '#F0B52E';
const BILL = '#FF8E3C';
const STRAW = '#F8E8C0';
const WEAVE = '#CDA05A';
const WATER = '#8FDCF7';

// What some move indexes mean here (see src/game/chars/vit.ts).
const PECK = 0, SLIDE = 1, HAT = 2, SPLASH = 3, EGG = 4, TOSS = 5, FLAP = 6, LAY = 7, CALL = 9, HERD = 10, FAN = 11, SIT = 14;
/** The hat is away from the moment it is thrown until the move ends. */
const bareheaded = (r: Rig): boolean => r.move === HAT && r.wind >= 1;

const bodyPath = (g: G, x: number, y: number, inset = 0): void => {
  const q = 1 - inset / 26;
  g.moveTo(x, y - 24 * q);
  g.bezierCurveTo(x + 17 * q, y - 24 * q, x + 29 * q, y - 6 * q, x + 28 * q, y + 7 * q);
  g.bezierCurveTo(x + 27 * q, y + 18 * q, x + 13 * q, y + 20 * q, x, y + 20 * q);
  g.bezierCurveTo(x - 13 * q, y + 20 * q, x - 27 * q, y + 18 * q, x - 28 * q, y + 7 * q);
  g.bezierCurveTo(x - 29 * q, y - 6 * q, x - 17 * q, y - 24 * q, x, y - 24 * q);
};

const headPath = (g: G, inset = 0): void => {
  const w = 32 - inset;
  const h = 26 - inset;
  g.moveTo(0, -h);
  g.bezierCurveTo(w * 0.62, -h, w, -h * 0.5, w, h * 0.16);
  g.bezierCurveTo(w, h * 0.74, w * 0.6, h, 0, h);
  g.bezierCurveTo(-w * 0.6, h, -w, h * 0.74, -w, h * 0.16);
  g.bezierCurveTo(-w, -h * 0.5, -w * 0.62, -h, 0, -h);
};

function foot(p: Pen, hx: number, hy: number, f: XY, lift: number): void {
  p.tube(BILL, 9, [[hx, hy], [f[0], f[1] - 3]]);
  p.at(f[0], f[1] + 2, lift, () => {
    p.shape(BILL, (g) => {
      g.moveTo(-8, 0);
      g.quadraticCurveTo(-6, -8, 2, -8);
      g.quadraticCurveTo(11, -8, 16, -2);
      g.quadraticCurveTo(17, 2, 12, 1);
      g.quadraticCurveTo(9, -1, 7, 1.6);
      g.quadraticCurveTo(4, 3.4, 1, 1);
      g.quadraticCurveTo(-3, 3, -8, 0);
    }, 4);
  });
}

/** A stubby wing that points from the shoulder to the hand. */
function wing(p: Pen, sx: number, sy: number, hx: number, hy: number, side: number, long: boolean): void {
  const d = Math.hypot(hx - sx, hy - sy);
  const len = clamp(d + 6, 24, long ? 90 : 46);
  p.at(sx, sy, Math.atan2(hy - sy, hx - sx), () => {
    const w = 10.5;
    p.shape(DOWN, (g) => {
      g.moveTo(-5, -7);
      g.quadraticCurveTo(len * 0.55, -w * 1.5, len, -2 * side);
      g.quadraticCurveTo(len + 1, 5 * side, len * 0.8, 5 * side);
      g.quadraticCurveTo(len * 0.35, w * 1.5, -5, 7);
      g.quadraticCurveTo(-9, 0, -5, -7);
    });
    p.detail((g) => {
      line(g, SHADE, 2.6, () => {
        for (const u of [0.5, 0.72]) {
          g.moveTo(len * u, 5.5 * side);
          g.quadraticCurveTo(len * (u + 0.05), 1.5 * side, len * (u - 0.06), -1.5 * side);
        }
      });
    });
  });
}

function eye(g: G, x: number, y: number, w: number, mood: Mood, t: number): void {
  const inner = x < 6 ? 1 : -1;
  blob(g, C.ink, x, y, 6.6 * w, 8.4);
  blob(g, '#8D5AA0', x, y + 4.4, 4 * w, 2.6);
  blob(g, '#fff', x - 1.8, y - 3, 2.8);
  blob(g, '#fff', x + 2.3, y + 2.6, 1.4);
  if (mood === 'atk') {
    g.fillStyle = DOWN;
    g.beginPath();
    g.moveTo(x - 9 * inner, y - 12);
    g.lineTo(x - 9 * inner, y - 7);
    g.lineTo(x + 8 * inner, y - 1.5);
    g.lineTo(x + 8 * inner, y - 12);
    g.fill();
    line(g, C.ink, 4.4, () => {
      g.moveTo(x - 7.5 * inner, y - 7);
      g.lineTo(x + 7 * inner, y - 1.8);
    });
  } else if (mood === 'sad') {
    blob(g, '#BFEBFA', x, y + 5.4, 4.6 * w, 2.6 + Math.sin(t * 9) * 0.4);
    line(g, C.ink, 3, () => {
      g.moveTo(x - 6 * inner, y - 9.5);
      g.lineTo(x + 4 * inner, y - 13);
    });
  }
}

function bill(p: Pen, r: Rig): void {
  const { mood, t } = r;
  // A bite is wide open on the way in and shut while it holds on; pecks snap three times.
  const held = r.move === TOSS && r.hit > 0.08 && r.hit < 0.74;
  const snap = r.move === PECK && r.hit > 0 ? Math.abs(Math.cos(r.hit * Math.PI * 3)) : 1;
  const open = held ? 0.06 : mood === 'win' ? 1 : mood === 'atk' ? 0.85 * snap : mood === 'hurt' ? 0.55 : 0;
  const peck = r.move === PECK ? clamp((r.wind - 0.5) * 3) * (1.2 - snap * 0.5) : r.move === TOSS && (r.wind < 1 || held) ? clamp((r.wind - 0.5) * 3) * 1.3 : 0;
  p.at(11 + peck * 7, 9, 0, () => {
    if (open > 0) {
      const d = 6 + open * 11;
      p.shape(BILL, (g) => {
        g.moveTo(-14, 1);
        g.quadraticCurveTo(-13, d + 2, 0, d + 2);
        g.quadraticCurveTo(13, d + 2, 14, 1);
        g.closePath();
      }, 3.6);
      p.detail((g) => {
        g.beginPath();
        g.moveTo(-11, 2);
        g.quadraticCurveTo(-10, d - 1.5, 0, d - 1.5);
        g.quadraticCurveTo(10, d - 1.5, 11, 2);
        g.fillStyle = '#A5304F';
        g.fill();
        g.clip();
        blob(g, C.pink, 0, d, 7, 5.5);
      });
    }
    const wob = mood === 'dizzy' || mood === 'sad' ? Math.sin(t * 14) * 0.9 : 0;
    const droop = mood === 'sad' ? 4 : mood === 'dizzy' ? 2 : 0;
    p.shape(BILL, (g) => {
      g.moveTo(-16, 1 + droop + wob);
      g.quadraticCurveTo(-15, -4, -7, -4);
      g.quadraticCurveTo(-3, -8, 0, -7);
      g.quadraticCurveTo(3, -8, 7, -4);
      g.quadraticCurveTo(15, -4, 16, 1 + droop - wob);
      g.quadraticCurveTo(15, 6 + droop * 0.4, 9, 5 - droop * 0.4);
      g.quadraticCurveTo(0, 7 - droop * 1.6, -9, 5 - droop * 0.4);
      g.quadraticCurveTo(-15, 6 + droop * 0.4, -16, 1 + droop + wob);
    }, 3.6);
    p.detail((g) => {
      blob(g, '#FFC07E', -5, -1.6, 4.4, 1.7, -0.2);
      blob(g, '#B5502A', -2.6, -4, 1.2);
      blob(g, '#B5502A', 2.8, -4, 1.2);
    });
  }, 1 + peck * 0.3);
}

function hat(p: Pen, r: Rig): void {
  const v = clamp(r.vy / 12, -1, 1);
  const hop = v > 0 ? -v * 8 : -v * 1.5;
  const lean = -0.13 + Math.sin(r.t * 2.4) * 0.02 + v * -0.1 + Math.sin(r.t * 14) * 0.04 * r.run
    + (r.mood === 'dizzy' || r.mood === 'hurt' ? -0.2 : 0);
  // Lifted off by the wing that throws it.
  const lift = r.move === HAT ? clamp((r.wind - 0.7) / 0.3) : 0;
  p.at(-1 + lift * 8, -15 + hop + Math.sin(r.t * 3.1) * 0.6 - lift * 34, lean + lift * 0.3, () => {
    p.shape(STRAW, (g) => {
      g.moveTo(-39, 1);
      g.quadraticCurveTo(-20, -14, -3.5, -30);
      g.quadraticCurveTo(0, -33, 3.5, -30);
      g.quadraticCurveTo(20, -14, 39, 1);
      g.quadraticCurveTo(38, 5, 32, 5.5);
      g.quadraticCurveTo(0, 12, -32, 5.5);
      g.quadraticCurveTo(-38, 5, -39, 1);
    });
    p.detail((g) => {
      // Shadow side, then rings and ribs.
      g.fillStyle = '#EBD199';
      g.beginPath();
      g.moveTo(-1, -29);
      g.quadraticCurveTo(-19, -13, -36, 1.5);
      g.quadraticCurveTo(-26, 5, -13, 6.4);
      g.quadraticCurveTo(-10, -10, -1, -29);
      g.fill();
      line(g, WEAVE, 1.8, () => {
        for (const u of [0.38, 0.66]) {
          g.moveTo(-37 * u, -30 + 31 * u);
          g.quadraticCurveTo(0, -30 + 44 * u, 37 * u, -30 + 31 * u);
        }
        for (const x of [-13, 4, 20]) {
          g.moveTo(x * 0.1, -27);
          g.lineTo(x, 6);
        }
      });
      line(g, WEAVE, 3, () => {
        g.moveTo(-34, 2.4);
        g.quadraticCurveTo(0, 9.4, 34, 2.4);
      });
    });
  });
}

/** Three thin curls: what the hat has been hiding. */
function tuft(p: Pen, r: Rig): void {
  const wob = Math.sin(r.t * 16) * 0.12;
  for (const [x, a, s] of [[-6, -2.1, 0.85], [6, -1.0, 0.85], [0, -1.55, 1.1]] as const) {
    p.at(x, -24, a + wob, () => p.shape(DOWN, (g) => {
      g.moveTo(-3, -3.6);
      g.quadraticCurveTo(9, -6, 15, -1);
      g.quadraticCurveTo(19, 5, 13, 7);
      g.quadraticCurveTo(12, 3, -3, 3.6);
      g.closePath();
    }, 3.4), s);
  }
}

function head(p: Pen, r: Rig): void {
  const { mood, t } = r;
  const bald = bareheaded(r);
  p.detail((g) => {
    headPath(g, 2.1);
    g.fillStyle = DOWN;
    g.fill();
  });
  p.detail((g) => {
    const hot = mood === 'win' || mood === 'atk';
    blob(g, hot ? '#FF8A8A' : '#FFA27E', -17, 10, 6, 4.2);
    blob(g, hot ? '#FF8A8A' : '#FFA27E', 28, 8, 3.4, 4.2);
    // Chin ribbon.
    const strap = (): void => {
      g.moveTo(-25, -8);
      g.quadraticCurveTo(-27, 14, -9, 24);
      g.moveTo(30, -8);
      g.quadraticCurveTo(31, 10, 24, 19);
    };
    if (!bald) {
      line(g, C.ink, 5.6, strap);
      line(g, C.pink, 2.8, strap);
    }
    if (!shutEyes(g, mood, t, -6, 21, 0.5, 7)) {
      eye(g, -6, 0.5, 1, mood, t);
      eye(g, 21, 0.5, 0.92, mood, t);
    }
    if (mood === 'sad') {
      tear(g, -11, 11 + ((t * 0.7) % 1) * 5, 3.2);
      tear(g, 27, 11 + ((t * 0.7 + 0.5) % 1) * 5, 3.2);
    }
  });
  bill(p, r);
  if (!bald) hat(p, r);
}

function kerchief(p: Pen, r: Rig, x: number, y: number): void {
  const v = clamp(r.vy / 12, -1, 1);
  const flap = Math.sin(r.t * (3 + r.run * 12)) * (0.1 + r.run * 0.16);
  for (const i of [0, 1]) {
    p.at(x - 24, y - 13, Math.PI - 0.35 + i * 0.75 * (1 - r.run * 0.4) * -1 + 0.4 + v * 0.7 + r.run * 0.25 + flap * (i ? 1 : -1), () =>
      p.shape(C.blue, (g) => {
        g.moveTo(-3, -3);
        g.quadraticCurveTo(8, -7, 17, -4);
        g.quadraticCurveTo(14, 0, 15, 4);
        g.quadraticCurveTo(7, 4, -3, 3);
        g.closePath();
      }, 3.6));
  }
  const path = (g: G): void => {
    g.moveTo(x - 27, y - 17);
    g.quadraticCurveTo(x + 1, y - 2, x + 28, y - 17);
    g.quadraticCurveTo(x + 30, y - 11, x + 25, y - 7);
    g.quadraticCurveTo(x + 18, y + 4, x + 8, y + 10);
    g.quadraticCurveTo(x + 4, y + 11, x, y + 9);
    g.quadraticCurveTo(x - 14, y + 2, x - 25, y - 7);
    g.quadraticCurveTo(x - 30, y - 11, x - 27, y - 17);
  };
  p.shape(C.blue, path, 4);
  p.detail((g) => {
    // Gingham: two crossing sets of pale bands.
    line(g, 'rgba(255,255,255,0.62)', 3.6, () => {
      for (const [x0, y0, x1, y1] of [
        [-20, -10, 6, 7], [-9, -7.5, 11, 5.5], [3, -6.5, 17, 1.5],
        [20, -10, -5, 5], [8, -7, -12, 1],
      ] as const) {
        g.moveTo(x + x0, y + y0);
        g.lineTo(x + x1, y + y1);
      }
    });
  });
}

function egg(p: Pen, x: number, y: number, s = 1, warm = 0): void {
  if (s < 0.1) return;
  p.at(x, y, -0.3, () => {
    // The longer it is held, the more the salted yolk shows through.
    p.shape(warm > 0.8 ? '#FFDFA8' : '#F4F8F2', (g) => g.ellipse(0, 0, 9, 11, 0, 0, TAU), 3.8);
    p.detail((g) => {
      if (warm > 0.15) blob(g, C.orange, 0, 1.4, 5.6 * Math.min(1, warm * 1.2));
      else blob(g, '#C9DAD8', 2.6, 3, 3.6, 5, 0.4);
      blob(g, '#fff', -3, -4.4, 2, 2.8, 0.5);
    });
  }, s);
}

/** The duck herder's pole: bamboo with a red rag, held at (x, y). */
function pole(p: Pen, x: number, y: number, t: number): void {
  const wave = Math.sin(t * 11);
  p.at(x, y, 0.22 + wave * 0.16, () => {
    p.shape(C.red, (g) => {
      g.moveTo(0, -62);
      g.quadraticCurveTo(13, -70 + wave * 3, 24, -61);
      g.quadraticCurveTo(31, -57, 38, -61 - wave * 4);
      g.quadraticCurveTo(34, -50, 37, -41 - wave * 3);
      g.quadraticCurveTo(28, -38, 21, -42);
      g.quadraticCurveTo(10, -48 + wave * 2, 0, -41);
      g.closePath();
    }, 4);
    p.tube('#E4C268', 7, [[0, 16], [0, -66]]);
    p.detail((g) => line(g, '#A97F34', 2.4, () => {
      for (const yy of [6, -14, -32, -50]) { g.moveTo(-1.6, yy); g.lineTo(1.6, yy); }
    }));
  });
}

function draw(p: Pen, r: Rig): void {
  const { move, wind, hit } = r;
  if (move === SLIDE) {
    // Flat on the belly, wings back, like a duckling on a wet dyke.
    const k = clamp((-34 - r.pf[1]) / 42);
    const paddle = Math.sin(r.t * 30) * 5 * k;
    p.at(-4 * k, -36 + 3 * k, 0.32 * k, () => p.at(0, 36, 0, () => duck(p, {
      ...r, headRot: r.headRot - 0.3 * k,
      pf: [r.pf[0] + (22 - r.pf[0]) * k, r.pf[1] + (-10 - r.pf[1]) * k],
      pb: [r.pb[0] + (-22 - r.pb[0]) * k, r.pb[1] + (-10 - r.pb[1]) * k],
      ff: [r.ff[0] + 12 * k, r.ff[1] + paddle], fb: [r.fb[0], r.fb[1] - paddle],
    })));
  } else if (move === TOSS && wind >= 1) {
    // Hangs on from tick 9, then bends over backwards at 24.
    const k = hit > 0 ? clamp((9 + hit * 20 - 22) / 4) : 1 - clamp((43 - r.pf[0]) / 23);
    p.at(0, -8, -0.85 * k, () => p.at(0, 8, 0, () => duck(p, r)));
  } else if (move === LAY) {
    // Straining, then very relieved.
    const strain = wind < 1;
    const push = strain ? wind : 0;
    p.at(Math.sin(r.t * 44) * 1.6 * push, 0, 0, () => {
      if (strain) egg(p, -33, -8 + push * 2, push * 0.95);
      duck(p, { ...r, mood: strain ? 'hurt' : 'win' });
    });
  } else if (move === SIT && wind > 0.5) {
    // Bottom first, feet up in front.
    const k = wind < 1 ? (wind - 0.5) * 2 : hit > 0 ? 1 : 1 - clamp((r.pf[1] + 58) / 33);
    p.at(0, -20 + 5 * k, -0.3 * k, () => p.at(0, 20, 0, () => duck(p, {
      ...r, ff: [r.ff[0] + 13 * k, r.ff[1] - 10 * k], fb: [r.fb[0] + 26 * k, r.fb[1] - 6 * k],
    })));
  } else duck(p, r);
}

function duck(p: Pen, r: Rig): void {
  const [bx, by] = r.body;
  const waggle = Math.sin(r.t * (4 + r.run * 12)) * 0.14;

  // Tail tuft.
  p.at(bx - 23, by + 8, waggle, () => p.shape(DOWN, (g) => {
    g.moveTo(4, -8);
    g.quadraticCurveTo(-8, -7, -15, -15);
    g.quadraticCurveTo(-19, -14, -17, -7);
    g.quadraticCurveTo(-13, 6, 4, 8);
  }));

  // Wings: flying beats both of them, four strokes to the move.
  const flap = r.move === FLAP ? (r.wind < 1 ? r.wind : r.hit > 0 ? 1 : 0) : 0;
  const beat = r.hit > 0 ? Math.cos(r.hit * TAU * 4) : 1;
  const out = (y: number): number => 9 + clamp((-32 - y) / 26) * 7;
  const wy = (y: number): number => y + (-44 - 36 * beat - y) * flap;
  const by0 = wy(r.pb[1]);
  const bx0 = r.pb[0] - (r.pb[0] < 0 ? out(by0) : 0) - flap * (14 - 6 * Math.abs(beat));
  wing(p, bx - 20, by - 9, bx0, by0, -1, false);

  const kick = r.pose === 'sweep' ? clamp((r.ff[0] - 10) / 14) * 0.35 : r.air ? 0.35 : 0;
  foot(p, bx - 10, by + 14, r.fb, kick);
  p.shape(DOWN, (g) => bodyPath(g, bx, by));
  foot(p, bx + 10, by + 14, r.ff, -kick * 0.6);

  // A held-back egg stays up behind the hat, where it can be seen growing.
  const cocked = r.move === EGG && r.charge > 0 && r.wind < 1;
  const back = cocked ? 1 : r.pose === 'throw' ? clamp(-r.pf[0] / 24) : 0;
  const herd = r.move === HERD && !r.armed ? r.wind : 0;
  let fy = wy(r.pf[1]) - back * 14 + herd * 16;
  let fx = r.pf[0] + (r.armed || r.pf[0] < 0 ? 0 : out(r.pf[1])) - back * 18 + flap * (14 - 6 * Math.abs(beat)) + herd * 6;
  if (cocked) {
    fx = -44;
    fy = -72;
  }
  if (r.move === CALL && !r.armed) {
    // A wing cupped behind the bill, to be heard across the field.
    fx += (43 - fx) * r.wind;
    fy += (-34 - fy) * r.wind;
  }
  const front = (): void => {
    if (r.move === EGG && r.wind < 1 && !r.armed) {
      const q = 1 + r.charge * 0.75;
      egg(p, fx - 2 + Math.sin(r.t * 60) * r.charge * 1.6, fy - 2 - 7 * q, q, r.charge);
    }
    if (herd > 0) pole(p, fx, fy, r.t);
    wing(p, bx + 19 - back * 14, by - 9, fx, fy, 1, r.armed || back > 0);
  };
  if (back > 0) front();

  if (bareheaded(r)) p.at(r.head[0], r.head[1], r.headRot, () => tuft(p, r));
  p.at(r.head[0], r.head[1], r.headRot, () => p.shape(DOWN, (g) => headPath(g)));
  // Paint over the seam so that head and body melt into one pear.
  p.detail((g) => {
    bodyPath(g, bx, by, 2.1);
    g.fillStyle = DOWN;
    g.fill();
    blob(g, PALE, bx + 6, by + 9, 15, 9);
  });
  p.at(r.head[0], r.head[1], r.headRot, () => head(p, r));
  kerchief(p, r, bx + (r.head[0] - 2) * 0.4, by + (r.head[1] + 58) * 0.4);
  if (back <= 0) front();
  if (r.move === CALL && r.wind >= 1) {
    // Quack!
    const q = (r.t * 3) % 1;
    for (const i of [0, 1]) {
      const d = 24 + i * 14 + q * 5;
      p.tube(i ? C.mung : '#fff', 7, [
        [r.head[0] + 24 + d * 0.64, r.head[1] + 6 - d * 0.55], [r.head[0] + 24 + d * 1.18, r.head[1] + 6], [r.head[0] + 24 + d * 0.64, r.head[1] + 6 + d * 0.55],
      ], 3);
    }
  }
}

// ---------------------------------------------------------------- strikes

function feather(g: G, x: number, y: number, rot: number, s: number, fill: string = DOWN): void {
  frame(g, x, y, rot, () => {
    g.scale(s, s);
    g.beginPath();
    g.moveTo(-11, 1);
    g.quadraticCurveTo(-4, -8, 9, -5);
    g.quadraticCurveTo(14, -1, 9, 3);
    g.quadraticCurveTo(-2, 7, -11, 1);
    g.lineWidth = 6;
    g.strokeStyle = C.ink;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
    line(g, SHADE, 2, () => {
      g.moveTo(-8, 1);
      g.lineTo(5, -1);
    });
  });
}

/** Feathers thrown out around (x, y), between radius d0 and d1. */
function puff(g: G, x: number, y: number, n: number, d: number, from: number, to: number, k: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / Math.max(1, n - 1);
    const q = d * (0.8 + 0.2 * Math.cos(i * 2.4));
    feather(g, x + Math.cos(a) * q, y + Math.sin(a) * q, a + k * 1.6 + i, s, i % 2 ? '#FFF4C2' : DOWN);
  }
}

function drop(g: G, x: number, y: number, rot: number, s: number): void {
  frame(g, x, y, rot, () => {
    g.beginPath();
    g.moveTo(0, -s * 1.8);
    g.quadraticCurveTo(s * 1.1, -s * 0.3, s, s * 0.2);
    g.arc(0, s * 0.2, s, 0, Math.PI);
    g.quadraticCurveTo(-s * 1.1, -s * 0.3, 0, -s * 1.8);
    g.lineWidth = 6;
    g.strokeStyle = C.ink;
    g.stroke();
    g.fillStyle = WATER;
    g.fill();
  });
}

/** A wave with two crests rolling away from (x, y), `side` 1 to the right. */
function wave(g: G, x: number, y: number, side: number, s: number, fade: number): void {
  g.save();
  g.translate(x, y);
  g.scale(side, 1);
  g.beginPath();
  g.moveTo(s * 0.3, 0);
  g.quadraticCurveTo(s * 0.55, -s * 0.12, s * 0.55, -s * 0.5 * fade);
  g.quadraticCurveTo(s * 0.68, -s * 0.34, s * 0.72, -s * 0.2);
  g.quadraticCurveTo(s * 0.84, -s * 0.3, s * 0.95, -s * 0.44 * fade);
  g.quadraticCurveTo(s * 1.02, -s * 0.1, s * 0.9, 0);
  g.closePath();
  g.lineWidth = 7;
  g.strokeStyle = C.ink;
  g.stroke();
  g.fillStyle = WATER;
  g.fill();
  line(g, '#fff', 3, () => {
    g.moveTo(s * 0.5, -3);
    g.quadraticCurveTo(s * 0.7, -8, s * 0.84, -4);
  });
  g.restore();
}

/** Upper and lower bill closing around (x, y). `gape` 0 shut. */
function bite(g: G, x: number, y: number, s: number, gape: number, w: number): void {
  for (const side of [-1, 1]) {
    frame(g, x - s * 0.1, y + side * s * (0.16 + gape * 0.5), side * -gape * 0.6, () => {
      g.scale(1, -side);
      crescent(g, BILL, s * 0.88, s * 0.2, w);
    });
  }
}

/** A gust that rolls up at its end: from (0, 0) towards +x. */
function gust(g: G, x: number, y: number, side: number, s: number, w: number, fill: string): void {
  if (w < 1) return;
  g.save();
  g.translate(x, y);
  g.scale(side * s, s);
  const path = (): void => {
    g.moveTo(-15, 7);
    g.quadraticCurveTo(2, 9, 14, 3);
    g.bezierCurveTo(30, -4, 24, -22, 11, -17);
    g.quadraticCurveTo(4, -13, 9, -7);
  };
  line(g, C.ink, (w + 6.6) / s, path);
  line(g, fill, w / s, path);
  g.restore();
}

const strike: CharArt['strike'] = (g, r, h, m) => {
  const k = phase(r, h, m);
  const e = 1 - (1 - k) * (1 - k);
  const fade = 1 - k * k * 0.65;
  const n = h.g ?? 0;
  const lastOne = n === m.hits.length - 1;
  switch (r.move) {
    case PECK: {
      // Three pecks at three heights, each with its own little "cốc".
      const y = h.y + [-9, 8, 0][n % 3]!;
      const s = h.r * (lastOne ? 1.15 : 0.95);
      bite(g, h.x, y, s, (1 - Math.min(1, k * 2.4)) * 0.6, s * 0.24 * fade + 1);
      for (const a of lastOne ? [-0.8, -0.27, 0.27, 0.8] : [-0.5, 0, 0.5]) {
        const d = s * (1.05 + 0.25 * e);
        frame(g, h.x + Math.cos(a) * d, y + Math.sin(a) * d, a, () => {
          g.beginPath();
          g.moveTo(0, -4.4 * fade);
          g.lineTo(13 * fade, 0);
          g.lineTo(0, 4.4 * fade);
          g.closePath();
          g.lineWidth = 6;
          g.strokeStyle = C.ink;
          g.stroke();
          g.fillStyle = C.mung;
          g.fill();
        });
      }
      if (lastOne) puff(g, h.x, h.y, 2, h.r * (0.9 + 0.4 * e), -2.2, 2.1, k, 0.75 * fade);
      return;
    }
    case SLIDE: {
      // A bow wave in front, spray over the back.
      for (const [y, l, c] of [[4, 88, '#fff'], [-7, 62, WATER]] as const) {
        frame(g, -46, h.y + 18 + y, Math.PI, () => crescent(g, c, l * 0.62, 1, 5));
      }
      wave(g, h.x - h.r * 0.9, 4, 1, h.r * (1.65 + 0.1 * Math.sin(r.t * 40)), 0.95);
      for (let i = 0; i < 5; i++) {
        const q = (r.t * 4 + i * 0.2) % 1;
        drop(g, h.x - 44 - q * 70, -14 - Math.sin(q * Math.PI) * (22 + (i % 3) * 10), -0.9 - q, 6 * (1 - q * 0.6));
      }
      return;
    }
    case SPLASH: {
      const s = h.r * (0.55 + 0.45 * Math.min(1, k * 2));
      for (const side of [-1, 1]) {
        wave(g, h.x, h.y + 10, side, s, fade);
        drop(g, h.x + side * s * 0.5, h.y - s * (0.5 + k * 0.15), side * 0.4, 5 * fade);
        drop(g, h.x + side * s * 0.82, h.y - s * (0.4 + k * 0.1), side * 0.8, 3.6 * fade);
      }
      return;
    }
    case TOSS:
      if (h.hold) {
        bite(g, h.x - 2, h.y, h.r * 0.95, (1 - Math.min(1, k * 2.4)) * 0.6, h.r * 0.24);
        return;
      }
      // Over his own back.
      for (const [q, w, c] of [[1, 12, DOWN], [0.74, 7, '#fff']] as const) {
        const a = -0.7 - e * 1.7;
        const d = h.r * q;
        frame(g, h.x - 8 + Math.cos(a) * d * 0.72, h.y + 14 + Math.sin(a) * d, a + Math.PI / 2, () => crescent(g, c, d * 0.72, d * 0.2, w * fade));
      }
      puff(g, h.x - 14, h.y + 6, 5, h.r * (0.95 + 0.25 * e), -3.3, -1.5, k, 0.95 * fade);
      return;
    case FLAP:
      // Every stroke pushes a cushion of air down past the feet.
      for (const side of [-1, 1]) {
        frame(g, h.x + side * h.r * 0.72, h.y + 14 + e * 34, side * 0.35 + Math.PI, () => crescent(g, n % 2 ? '#fff' : PALE, h.r * 0.52, h.r * 0.16, 8 * fade));
        frame(g, h.x + side * h.r * 0.6, h.y + 30 + e * 40, side * 0.35 + Math.PI, () => crescent(g, WATER, h.r * 0.34, h.r * 0.1, 5.5 * fade));
        feather(g, h.x + side * h.r * (1 + 0.2 * e), h.y - 10 + e * 40, side * (0.7 + k), 0.85 * fade, n % 2 ? DOWN : '#FFF4C2');
      }
      return;
    case FAN:
      for (const side of [-1, 1]) {
        const x = h.x + side * h.r * (0.72 + 0.4 * e);
        gust(g, x, h.y - 16, side, 1.05, 8 * fade, '#fff');
        gust(g, x - side * 8, h.y + 18, side, 0.8, 7 * fade, WATER);
        feather(g, x + side * 16, h.y + 1 - k * 8, side * k * 2, 0.9 * fade);
      }
      return;
    case SIT: {
      if (h.g === 0) {
        for (const i of [-1, 0, 1]) frame(g, h.x + i * 26, h.y - 74 - (i ? 0 : 14), Math.PI / 2, () => crescent(g, i ? DOWN : '#fff', 17, 0, 5));
        return;
      }
      const d = h.r * (0.5 + 0.35 * e);
      for (const side of [-1, 1]) {
        frame(g, h.x + side * d, h.y - 4, side * 1.25, () => crescent(g, DOWN, h.r * 0.28, h.r * 0.12, 8 * fade));
        frame(g, h.x + side * (d - 20), h.y + 2, side * 1.25, () => crescent(g, '#fff', h.r * 0.19, h.r * 0.08, 5.5 * fade));
      }
      puff(g, h.x, h.y, 6, h.r * (0.6 + 0.45 * e), -2.85, -0.3, k, 1.05 * fade);
      return;
    }
    default:
      frame(g, h.x + h.r * 0.25, h.y, Math.PI / 2 + 0.2, () => crescent(g, DOWN, h.r * 0.85, h.r * 0.24, 8 * fade));
      puff(g, h.x, h.y, 3, h.r * (0.5 + 0.4 * k), -1.5, 1.2, k, 0.8 * fade);
  }
};

export const vit: CharArt = { main: DOWN, accent: C.blue, draw, strike };
