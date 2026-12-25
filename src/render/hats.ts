// Accessories players unlock and wear, whatever character they play.

import type { CharId } from '../game/types.ts';
import { clamp, curve, dot, inked, mix, phase, readPhase, starPath } from './chars/li.ts';
import { wearing } from './chars/hoang.ts';
import { C, type Pen, type Rig } from './contracts.ts';

type G = CanvasRenderingContext2D;
type Place = 'top' | 'eyes' | 'lip' | 'ears' | 'waist';

export interface Hat {
  name: string;
  /** Which anchor of the wearer it hangs on (see FIT). */
  at?: Place;
  /** Drawn in character units around the anchor of the character wearing it. */
  draw(p: Pen, r: Rig, f: Fit): void;
}

const TAU = Math.PI * 2;
const GOLD = '#FFD23F';
const AMBER = '#EFA52F';
const TIN = '#D3DCEA';
const TIN_LOW = '#A9B4CC';
const STRAW = '#F8E8C0';
const STRAW_LOW = '#E6CB90';
const WEAVE = '#CDA05A';

// ---- who wears it where ------------------------------------------------------------------------

/**
 * Anchors in the frame of the head: 0,0 is `r.head`, turned with it. The waist is relative to
 * `r.body`. Hats are drawn for a head 56 wide at the brim, faces for eyes 28 apart.
 */
interface Fit {
  top: readonly [x: number, y: number, scale: number, tilt: number]; // where a brim rests
  eyes: readonly [x: number, y: number, scale: number]; // between the eyes
  lip: readonly [x: number, y: number, scale: number]; // under the nose
  ears: readonly [x: number, y: number, half: number, top: number]; // middle, half the width, height of the crown
  waist: readonly [x: number, y: number, half: number];
}

const FIT: Record<CharId, Fit> = {
  li: { top: [-3, -35, 1.24, -0.04], eyes: [6, 4, 0.95], lip: [11, 13, 0.8], ears: [-1, 3, 43, -56], waist: [-1, 4, 25] },
  na: { top: [-1, -27, 1.02, 0], eyes: [7, 4, 0.93], lip: [7, 11.5, 0.72], ears: [1, 5, 38, -42], waist: [0, 2, 25] },
  meo: { top: [3, -22, 0.96, 0], eyes: [7.5, 2, 1.1], lip: [7, 11.5, 0.9], ears: [3, 1, 37, -31], waist: [0, 5, 23] },
  vit: { top: [-4, -31, 0.62, -0.13], eyes: [7.5, 1, 0.97], lip: [11, 5.5, 0.85], ears: [0, 4, 33, -42], waist: [0, 7, 31] },
  mon: { top: [1, -34, 1.12, -0.03], eyes: [9.3, 5.8, 1.12], lip: [9.5, 16.5, 0.95], ears: [2, 6, 47, -50], waist: [0, 9, 43] },
  bot: { top: [1, -34, 1.02, 0], eyes: [6.5, -6.5, 1.02], lip: [6.5, 8, 0.8], ears: [2, -5, 41, -46], waist: [0, 3, 27] },
  ma: { top: [1, -34, 0.98, 0.05], eyes: [6, -7, 1], lip: [6, 1, 0.7], ears: [2, -3, 40, -46], waist: [0, 6, 28] },
  mi: { top: [3, -27, 0.84, 0.03], eyes: [4, -3, 0.9], lip: [7, 7, 0.72], ears: [1, -2, 28, -36], waist: [0, 4, 28] },
  ngo: { top: [4, -28, 1.12, 0.1], eyes: [7, 7, 1.04], lip: [7, 17, 0.74], ears: [1, 6, 38, -40], waist: [0, 2, 27] },
  coc: { top: [2, -24, 1.06, 0], eyes: [3, -12, 1.36], lip: [10, 15, 1.1], ears: [2, 4, 46, -32], waist: [0, 6, 44] },
  rong: { top: [-1, -26, 0.86, -0.04], eyes: [6, -6, 1], lip: [19, 13.5, 0.75], ears: [-1, -2, 36, -36], waist: [0, 6, 26] },
  cua: { top: [1, -29, 0.98, 0], eyes: [1, -20, 1.16], lip: [8, 12.5, 0.95], ears: [-4, 4, 46, -36], waist: [-2, 9, 41] },
  roi: { top: [3, -25, 0.96, 0.02], eyes: [6, 0, 1], lip: [7, 8.5, 0.78], ears: [1, 3, 36, -36], waist: [0, 3, 24] },
  ship: { top: [2, -33, 1.05, 0], eyes: [6.5, 1.5, 0.97], lip: [8, 11.5, 0.72], ears: [1, 4, 38, -46], waist: [0, 4, 25] },
  phin: { top: [-1, -38, 0.76, 0], eyes: [4, 12, 1], lip: [6, 21, 0.72], ears: [-1, 6, 40, -48], waist: [0, 7, 30] },
  chuon: { top: [1, -16, 0.9, -0.1], eyes: [4.5, -2, 1.05], lip: [7, 14, 0.62], ears: [1, 2, 31, -26], waist: [-6, -5, 17] }, // measured from his own skull, see wear()
  hoang: { top: [3, -35, 0.86, 0.02], eyes: [5.8, -25, 0.84], lip: [27, 7, 0.8], ears: [-1, -10, 33, -42], waist: [0, 0, 26] },
};

/** Head x, y and angle, body x and y of the dragonfly's own body plans, per move (see chuon.ts). */
const PLAN_REST = [9, -64, 0.1, -6, -32] as const;
const PLANS: Partial<Record<number, readonly [number, number, number, number, number]>> = {
  0: [33, -43, 0, 4, -43], 19: [33, -43, 0, 4, -43], 1: [22, -44, 0, -7, -44], 5: [22, -44, 0, -7, -44], 2: [7, -58, -0.05, -6, -28],
  10: [7, -58, -0.05, -6, -28], 3: [0, -47, 1.5, -4, -75], 6: [2, -74, -1.3, -5, -45], 14: [4, -30, 1.35, -3, -58],
};
/** Front hand at the blow for the moves of the delivery man that are ridden (see ship.ts). */
const RIDES: Partial<Record<number, readonly [number, number]>> = { 1: [44, -34], 3: [34, -40], 5: [22, -14], 6: [20, -12], 7: [44, -58], 14: [27, -58] };

const way = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);
const smooth = (k: number): number => k * k * (3 - 2 * k);
const turned = (p: Pen, turn: number, draw: () => void, dy = 0): void => p.at(0, dy - 36, turn, () => p.at(0, 36, 0, draw));

/**
 * Some characters turn their whole body back upright inside a shared pose, or carry the head
 * somewhere else. What they wear has to come along, so this follows their own files.
 */
function wear(p: Pen, char: CharId, r: Rig, head: boolean, draw: () => void): void {
  const [hx, hy] = r.head;
  const [bx, by] = r.body;
  const dx = hx - bx;
  const dy = hy - by;
  const plain = (): void => (head ? p.at(hx, hy, r.headRot, draw) : draw());
  readPhase(r);
  const s = phase.s;
  switch (char) {
    case 'hoang': return wearing(p, r, head, draw);
    case 'na': return r.move === 6 ? turned(p, -1.02 * s, plain) : plain();
    case 'ngo': return r.move === 1 || r.move === 6 ? turned(p, (r.move === 1 ? -0.36 : -1.25) * s, plain) : plain();
    case 'bot': {
      const k = r.pose === 'dash' ? clamp((r.pb[0] + 18) / 52, 0, 1) : 0;
      return k ? turned(p, -0.4 * k, plain, -3 * k) : plain();
    }
    case 'mon': {
      // Head and body are one ball.
      const ball = (): void => (head ? p.at(bx + dx * 0.85, by + dy * 0.86, Math.atan2(dx - 2, -dy) * 0.5 + r.headRot, () => p.at(0.3, -4.8, 0, draw)) : draw());
      const k = r.pose === 'dash' ? clamp((r.pb[0] + 18) / 52, 0, 1) : 0;
      return k ? turned(p, -0.62 * k, ball, -2 * k) : ball();
    }
    case 'coc': {
      const tall = clamp(-dy / 34, 0.85, 1.15);
      const sy = 0.55 + tall * 0.45;
      const blob = (): void => (head
        ? p.at(bx + dx * 0.8, -35.5 + (dy + 34) * 0.7 - (sy - 1) * 26, clamp(dx * 0.012 - 0.024, -0.12, 0.14) + r.headRot * 0.6,
          () => p.at(0.4, -22.5, 0, draw), 1.35 - tall * 0.35, sy)
        : draw());
      return r.move === 19 ? turned(p, -0.4 * s, blob) : blob();
    }
    case 'phin': {
      const k = r.move === 1 ? clamp((-r.pb[1] - 28) / 54, 0, 1) : 0;
      const pour = r.move === 3 ? clamp((r.pb[0] + 18) / -22, 0, 1) : 0;
      const lid = r.move === 2 ? clamp((-25 - r.pf[1]) / 73, 0, 1) : 0;
      const cup = (): void => {
        if (!head) return draw();
        if (lid > 0) return p.at(mix(r.pf[0], 47, lid) + 2, mix(r.pf[1], -104, lid) + 9, 0.25 * lid, () => p.at(1, 1, 0, draw)); // lifts his own lid
        const x = mix(hx, 1, k) - bx;
        const y = mix(hy, -57, k) - by;
        const tall = clamp(-y / 34, 0.85, 1.12);
        const sy = 0.5 + tall * 0.5;
        p.at(bx + x * 0.5 + pour * 12, -13 - 28 * sy + pour * 3, Math.atan2(x - 2, -y) * 0.7 + r.headRot * (1 - k) * 0.6 + pour * 0.78,
          () => p.at(1, -17, 0, draw), 1.5 - tall * 0.5, sy);
      };
      return k ? turned(p, -1.05 * k, () => p.at(0, -11 * k, -0.24 * k, cup)) : cup();
    }
    case 'rong': {
      const fly = r.move === 6 ? clamp((-34 - r.pf[1]) / 42, 0, 1) : 0;
      return fly ? turned(p, -0.62 * fly, plain) : plain();
    }
    case 'roi': {
      if (r.move === 4 && r.wind >= 1 && head) return; // he has just thrown his head
      if ((r.move === 5 && r.wind < 1 && s === 0) || (r.move === 7 && r.wind > 0.8)) return; // a heap of wood, or a puff of smoke
      return plain();
    }
    case 'cua': {
      const crab = (): void => (head ? p.at(bx + (dx - 2) * 0.55, by - 14 + (hy + 58) * 0.6, r.headRot * 0.4, () => p.at(2, -20, 0, draw)) : draw());
      if (r.pose === 'dash') return turned(p, -0.44 * way(r.pb[0], -18, 34), crab);
      if (r.move === 14 && r.wind > 0.7 && s > 0.5) return; // only the shell comes down
      if (r.move === 3 && r.wind > 0) {
        const af = r.wind * 32;
        const under = r.wind < 1 ? way(af, 3, 8) * (1 - way(af, 29, 32)) : 0;
        if (under > 0.4) return; // dug in, hat and all
        return p.at(0, under * 49 - (r.hit > 0 ? 22 * Math.sin(Math.min(1, r.hit * 1.2) * Math.PI) : 0), 0, crab);
      }
      return crab();
    }
    case 'chuon': {
      const to = PLANS[r.move];
      const k = r.move === 0 || r.move === 19 ? way(r.ff[0], 10, -8) : r.move === 2 || r.move === 10 ? 1 : s;
      const at = (i: 0 | 1 | 2 | 3 | 4): number => mix(PLAN_REST[i], to ? to[i] : PLAN_REST[i], k);
      const calm = r.move < 0;
      const undo = r.move === 0 || r.move === 19 ? 0.72 * k : r.move === 1 ? 1.05 * way(r.pb[1], -28, -82) : 0;
      const hover = r.move === 3 ? -6 : -8 + Math.sin(r.t * 2.6) * (calm ? 2.6 : 0);
      return p.at(0, -36, -undo, () => p.at(0, 36 + hover, 0, () => {
        if (head) p.at(at(0) + (calm ? hx - 2 : 0), at(1) + (calm ? hy + 58 : 0), at(2) + (calm ? r.headRot : 0), draw);
        else p.at(at(3) + 6, at(4) + 32, 0, draw);
      }));
    }
    case 'ship': {
      const blow = RIDES[r.move];
      if (!blow) return plain();
      const after = r.wind >= 1 && r.hit === 0;
      const back = 1 - Math.hypot(r.pf[0] - 20, r.pf[1] + 25) / Math.hypot(blow[0] - 20, blow[1] + 25);
      const on = after ? 1 - smooth(way(back, 0.6, 0.97)) : smooth(way(r.wind, 0.08, 0.45));
      const go = after ? on * clamp(1 - back * 1.4, 0, 1) : r.wind < 1 ? way(r.wind, 0.7, 1) : 1;
      let tilt = 0, px = 0;
      if (r.move === 1) tilt = -0.3 * go + Math.sin(r.hit * 11) * 0.16;
      else if (r.move === 5) { tilt = go > 0 ? -0.26 * go : -0.05 - r.charge * 0.09; px = -26; }
      else if (r.move === 6) { tilt = -0.72 * go; px = -26; }
      else if (r.move === 7) { tilt = 0.24 * go; px = 31; }
      else if (r.move === 14) tilt = 0.16 * go;
      const py = r.move === 1 || r.move === 14 ? -36 : 0;
      return p.at(px, py, tilt, () => p.at(-px, -py, 0, () => {
        if (head) p.at(mix(hx, -7, on), mix(hy, -84, on), r.headRot * (1 - on * 0.6), draw);
        else p.at(-12 * on, -24 * on, 0, draw);
      }));
    }
    default: return plain();
  }
}

// ---- pieces ------------------------------------------------------------------------------------

/** Five round petals. */
function blossomPath(g: G, x: number, y: number, s: number, turn: number): void {
  for (let i = 0; i <= 5; i++) {
    const a = turn + ((i - 0.5) / 5) * TAU;
    const vx = x + Math.cos(a) * s * 0.58;
    const vy = y + Math.sin(a) * s * 0.58;
    if (i === 0) { g.moveTo(vx, vy); continue; }
    const m = a - TAU / 10;
    const k = TAU / 10.4;
    g.bezierCurveTo(
      x + Math.cos(m - k) * s * 1.3, y + Math.sin(m - k) * s * 1.3,
      x + Math.cos(m + k) * s * 1.3, y + Math.sin(m + k) * s * 1.3, vx, vy);
  }
  g.closePath();
}

function mai(p: Pen, x: number, y: number, s: number, turn: number): void {
  p.shape(C.mung, (g) => blossomPath(g, x, y, s, turn), 3.2);
  p.detail((g) => {
    dot(g, '#F0913A', x, y, s * 0.34);
    dot(g, '#FFF3B8', x - s * 0.1, y - s * 0.1, s * 0.14);
  });
}

/** Bends from the brim's left end over the front to its right end. */
const brim = (g: G, w: number, y: number, sag: number): void => {
  g.moveTo(-w, y);
  g.quadraticCurveTo(0, y + sag * 2, w, y);
};

function note(g: G, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(0.2);
  g.scale(s, s);
  g.lineCap = g.lineJoin = 'round';
  for (const [w, color] of [[7, C.ink], [3, C.mung]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(3, 5);
    g.lineTo(3, -7);
    g.lineTo(9, -4);
    g.stroke();
    dot(g, color, 0, 5.5, w === 7 ? 6 : 4, w === 7 ? 5 : 3);
  }
  g.restore();
}

function hen(p: Pen, r: Rig): void {
  const { t } = r;
  const cluck = (t * 0.35) % 1 > 0.86 ? Math.abs(Math.sin(t * 24)) : 0;
  const flap = r.air || r.mood === 'hurt' || r.mood === 'dizzy' || r.mood === 'win' ? Math.sin(t * 34) : 0;
  // Tail, comb and head first, so that the plump body covers their feet
  p.shape('#8E5B43', (g) => {
    g.moveTo(-12, -12);
    g.quadraticCurveTo(-27, -16, -30, -34);
    g.quadraticCurveTo(-22, -34, -20, -29);
    g.quadraticCurveTo(-18, -38, -10, -36);
    g.quadraticCurveTo(-10, -24, -4, -20);
    g.closePath();
  }, 3.8);
  p.at(12, -31 + cluck * 3, cluck * 0.35 + Math.sin(t * 2.2) * 0.06, () => {
    p.shape(C.red, (g) => {
      g.moveTo(-7, -8);
      g.arc(-5, -11, 3.8, 2.6, 5.6);
      g.arc(1, -13.5, 4.2, 3.2, 5.9);
      g.arc(6, -10, 3.4, 4.2, 7);
      g.closePath();
    }, 3.4);
    p.shape(AMBER, (g) => { g.moveTo(8, -4); g.quadraticCurveTo(18, -3, 18, 1); g.quadraticCurveTo(13, 5 + cluck * 3, 7, 4); g.closePath(); }, 3.4);
    p.shape('#FFF6E6', (g) => { g.ellipse(0, 1, 10.4, 11, 0, 0, TAU); }, 3.8);
    p.detail((g) => {
      dot(g, C.red, 9, 8, 2.6, 3.8);
      if ((t * 0.27) % 1 < 0.06) curve(g, C.ink, 2.4, 1, -1, 3.6, 1.6, 6, -1);
      else { dot(g, C.ink, 3.6, -1.4, 2.6, 3); dot(g, '#fff', 2.8, -2.6, 1); }
    });
  });
  p.shape('#FFF6E6', (g) => {
    g.moveTo(-21, -12);
    g.bezierCurveTo(-20, -28, -4, -26, 4, -30);
    g.bezierCurveTo(16, -32, 23, -22, 22, -10);
    g.bezierCurveTo(21, 2, -20, 3, -21, -12);
  }, 3.8);
  p.detail((g) => {
    g.fillStyle = '#FFF6E6';
    g.beginPath();
    g.ellipse(12, -25, 8.4, 6, 0, 0, TAU);
    g.fill();
  });
  p.at(-2, -15, -0.1 - flap * 0.5, () => {
    p.shape('#F3C9A0', (g) => {
      g.moveTo(7, -6);
      g.quadraticCurveTo(-8, -10, -17, -3);
      g.quadraticCurveTo(-13, -1, -14, 2);
      g.quadraticCurveTo(-9, 2, -8, 6);
      g.quadraticCurveTo(6, 8, 7, -6);
    }, 3.2);
  });
  // The nest: straw everywhere
  p.shape(STRAW_LOW, (g) => {
    g.moveTo(-27, -7);
    g.lineTo(-33, -10);
    g.lineTo(-28, -1);
    g.quadraticCurveTo(-24, 9, 0, 9);
    g.quadraticCurveTo(24, 9, 28, -1);
    g.lineTo(34, -9);
    g.lineTo(27, -7);
    g.quadraticCurveTo(0, 1, -27, -7);
  }, 3.8);
  p.detail((g) => {
    for (const [a, b, c, d] of [[-24, -2, -10, 4], [-14, 5, 6, 2], [2, 6, 22, 0], [-20, 3, -2, 7]] as const) curve(g, WEAVE, 2, a, b, (a + c) / 2, (b + d) / 2 + 2, c, d);
  });
}

function ring(p: Pen, half: number, t: number): void {
  // Only the front half: the wearer stands in the hole.
  const w = half + 5;
  p.at(-w + 1, -5, -0.5, () => p.shape(GOLD, (g) => { g.moveTo(5, 4); g.quadraticCurveTo(-6, 4, -9, -7); g.quadraticCurveTo(1, -9, 6, -4); g.closePath(); }, 3.6));
  p.tube(GOLD, 15, [[-w, -3], [0, 13], [w, -3]], 4);
  p.detail((g) => {
    g.lineCap = 'butt';
    for (const u of [0.22, 0.5, 0.74]) {
      const x = mix(-w, w, u);
      const y = -3 + 32 * u * (1 - u);
      const a = Math.atan2(32 * (1 - 2 * u), 2 * w) + Math.PI / 2;
      g.strokeStyle = '#fff';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(x - Math.cos(a) * 5.4, y - Math.sin(a) * 5.4);
      g.lineTo(x + Math.cos(a) * 5.4, y + Math.sin(a) * 5.4);
      g.stroke();
    }
  });
  p.at(w - 1, -9 + Math.sin(t * 4) * 1.2, Math.sin(t * 2.6) * 0.1, () => {
    p.shape(C.orange, (g) => { g.moveTo(6, -5); g.quadraticCurveTo(20, -5, 19, 0); g.quadraticCurveTo(14, 5, 5, 3); g.closePath(); }, 3.4);
    p.shape(GOLD, (g) => g.arc(0, -3, 11, 0, TAU), 4);
    p.detail((g) => {
      dot(g, C.ink, 4, -5, 2.5, 3);
      dot(g, '#fff', 3.3, -6.2, 1);
      dot(g, '#FF9DA8', -1.4, 1, 2.8, 2);
      dot(g, '#FFF0A8', -4.6, -8, 3, 1.8, -0.6);
    });
  });
}

function wing(p: Pen, x: number, y: number, side: number, t: number): void {
  p.at(x, y, side * (0.12 + Math.sin(t * 7) * 0.18), () => {
    p.shape('#fff', (g) => {
      g.moveTo(-2, 5);
      g.bezierCurveTo(-2, -10, 12, -20, 25, -20);
      g.quadraticCurveTo(26, -13, 21, -9);
      g.quadraticCurveTo(24, -5, 17, -1);
      g.quadraticCurveTo(18, 4, 10, 5);
      g.quadraticCurveTo(4, 9, -2, 5);
    }, 3.6);
    p.detail((g) => {
      curve(g, '#BFD9F2', 2.2, 5, 0, 10, -8, 19, -13);
      curve(g, '#BFD9F2', 2.2, 7, 3, 11, -2, 16, -5);
    });
  }, side, 1);
}

// ---- the collection ------------------------------------------------------------------------------

/** Index 0 is "nothing". The order is stored and sent online, and progress.ts hands them out by it: only ever append. */
export const HATS: readonly Hat[] = [
  { name: 'Không đeo gì', draw() {} },

  {
    name: 'Nón sinh nhật',
    draw(p, r) {
      p.at(0, 0, -0.1, () => {
        const cone = (g: G): void => { g.moveTo(-19, 1); g.quadraticCurveTo(0, 9, 19, 1); g.lineTo(3, -39); g.quadraticCurveTo(0, -43, -3, -39); g.closePath(); };
        p.shape(C.pink, cone, 4);
        p.detail((g) => {
          g.beginPath();
          cone(g);
          g.clip();
          g.lineCap = 'butt';
          for (const y of [-32, -15, 2]) curve(g, C.mung, 6.5, -24, y + 7, 0, y + 6, 24, y - 9);
          for (const [x, y] of [[-3, -16.5], [6, -4], [-10, 0]] as const) dot(g, '#fff', x, y, 2);
          g.beginPath();
          cone(g);
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          g.stroke();
        });
        p.at(0, -42, r.t * 0.6 + r.vy * 0.06, () => {
          p.shape(C.sky, (g) => starPath(g, 0, 0, 11, 6.4, 0, 9), 3.4);
          p.detail((g) => dot(g, '#fff', -1.5, -1.5, 3));
        });
      });
    },
  },

  {
    name: 'Nón lá quai hồng',
    draw(p, r) {
      const lean = Math.sin(r.t * 2.4) * 0.02 - r.run * 0.05;
      // The strap flies behind
      const blow = r.run * 12 + Math.sin(r.t * 5) * 2;
      p.tube(C.pink, 6.5, [[-30, 4], [-37 - blow * 0.4, 14 - clamp(r.vy, -6, 10) * 0.5], [-33 - blow, 25 - r.run * 9 - clamp(r.vy, -6, 10)]], 3.6);
      p.at(0, 2, lean, () => {
        const cone = (g: G): void => {
          g.moveTo(-41, 2);
          g.quadraticCurveTo(-20, -14, -3.5, -31);
          g.quadraticCurveTo(0, -34, 3.5, -31);
          g.quadraticCurveTo(20, -14, 41, 2);
          g.quadraticCurveTo(40, 6, 33, 7);
          g.quadraticCurveTo(0, 14, -33, 7);
          g.quadraticCurveTo(-40, 6, -41, 2);
        };
        p.shape(STRAW, cone);
        p.detail((g) => {
          g.fillStyle = STRAW_LOW;
          g.beginPath();
          g.moveTo(-1, -30);
          g.quadraticCurveTo(-19, -12, -38, 3);
          g.quadraticCurveTo(-28, 7, -14, 8.4);
          g.quadraticCurveTo(-10, -10, -1, -30);
          g.fill();
          for (const u of [0.36, 0.64]) curve(g, WEAVE, 1.8, -39 * u, -31 + 33 * u, 0, -31 + 47 * u, 39 * u, -31 + 33 * u);
          curve(g, WEAVE, 3, -36, 4, 0, 11, 36, 4);
          // A lotus painted on the front
          g.lineJoin = 'round';
          for (const [a, s] of [[-0.9, 1], [0.9, 1], [0, 1.15]] as const) {
            g.save();
            g.translate(10, 0);
            g.rotate(a);
            g.beginPath();
            g.moveTo(0, 2);
            g.quadraticCurveTo(-6 * s, -5, 0, -12 * s);
            g.quadraticCurveTo(6 * s, -5, 0, 2);
            g.fillStyle = a ? '#FFB3CB' : C.pink;
            g.fill();
            g.restore();
          }
        });
      });
    },
  },

  {
    name: 'Nồi nhôm úp đầu',
    draw(p, r) {
      const rattle = r.run * Math.sin(r.t * 40) * 0.03 + (r.mood === 'hurt' ? Math.sin(r.t * 70) * 0.06 : 0);
      p.at(0, 0, 0.05 + rattle, () => {
        for (const s of [-1, 1]) p.tube('#6D5A80', 7, [[s * 26, -14], [s * 40, -12], [s * 28, -4]], 4);
        p.shape(TIN, (g) => {
          g.moveTo(-25, -30);
          g.quadraticCurveTo(0, -35, 25, -30);
          g.quadraticCurveTo(28, -26, 28, 1);
          g.quadraticCurveTo(0, 10, -28, 1);
          g.quadraticCurveTo(-28, -26, -25, -30);
        });
        p.detail((g) => {
          // Soot on the bottom, which is now the top
          g.beginPath();
          g.moveTo(-24, -28.5);
          g.quadraticCurveTo(0, -33, 24, -28.5);
          g.quadraticCurveTo(25, -23, 19, -23);
          g.quadraticCurveTo(12, -18, 5, -22.5);
          g.quadraticCurveTo(-5, -17, -12, -22);
          g.quadraticCurveTo(-20, -18, -24, -28.5);
          g.fillStyle = '#7F6C93';
          g.fill();
          g.beginPath();
          g.moveTo(14, -19);
          g.lineTo(23, -21);
          g.quadraticCurveTo(25, -10, 25, -1);
          g.lineTo(16, 1);
          g.closePath();
          g.fillStyle = TIN_LOW;
          g.fill();
          g.lineCap = 'round';
          curve(g, '#fff', 4, -19, -15, -20, -9, -19, -5);
          // Somebody did not finish the rice
          for (const [x, y, a] of [[-4, -8, 0.5], [2, -12, -0.4], [4, -5, 1]] as const) { g.beginPath(); g.ellipse(x, y, 3.4, 2, a, 0, TAU); inked(g, '#fff', 1.8); }
        });
        p.tube(TIN, 7.5, [[-28, -0.5], [0, 8], [28, -0.5]], 4);
      });
    },
  },

  {
    name: 'Kính râm mạ vàng',
    at: 'eyes',
    draw(p) {
      p.tube(GOLD, 6, [[-22, -4], [-32, -7], [-38, -3]], 3.4);
      const lens = (g: G, x: number, w: number): void => {
        g.moveTo(x - w, -8);
        g.quadraticCurveTo(x, -11, x + w, -8);
        g.quadraticCurveTo(x + w * 1.05, 3, x + w * 0.45, 8.5);
        g.quadraticCurveTo(x, 10.5, x - w * 0.45, 8.5);
        g.quadraticCurveTo(x - w * 1.05, 3, x - w, -8);
      };
      p.tube(GOLD, 7, [[-24, -7], [0, -9.5], [23, -7]], 4);
      for (const [x, w] of [[-14, 12.4], [13.5, 11.4]] as const) {
        p.shape(GOLD, (g) => lens(g, x, w), 4);
        p.detail((g) => {
          g.save();
          g.translate(x, 0);
          g.scale(0.76, 0.76);
          g.beginPath();
          lens(g, 0, w);
          g.fillStyle = '#4A3470';
          g.fill();
          g.clip();
          g.lineCap = 'butt';
          curve(g, '#8F78C4', 5, -9, 12, -2, 0, 5, -12);
          curve(g, '#8F78C4', 2.4, -2, 13, 5, 1, 12, -11);
          g.restore();
        });
      }
      p.detail((g) => dot(g, '#FFF3B8', -20, -8, 3, 1.3, -0.1));
    },
  },

  {
    name: 'Mũ chong chóng',
    draw(p, r) {
      const dome = (g: G): void => { g.moveTo(-27, 1); g.bezierCurveTo(-28, -33, 28, -33, 27, 1); g.quadraticCurveTo(0, 11, -27, 1); g.closePath(); };
      const spin = r.t * (r.air || r.move >= 0 ? 34 : 9 + r.run * 20);
      p.tube(C.ink, 3, [[0, -24], [0, -36]], 3);
      for (const [turn, color] of [[0, C.mung], [Math.PI, C.sky]] as const) {
        const l = Math.cos(spin + turn) * 20;
        if (Math.abs(l) > 3) p.shape(color, (g) => { g.moveTo(0, -36); g.bezierCurveTo(l * 0.4, -45, l, -43, l, -36); g.bezierCurveTo(l, -31, l * 0.4, -33, 0, -36); g.closePath(); }, 3.4);
      }
      p.shape(C.red, dome, 4.2);
      p.detail((g) => {
        g.beginPath();
        dome(g);
        g.clip();
        const wedge = (x0: number, x1: number, color: string): void => {
          g.beginPath();
          g.moveTo(0, -25);
          g.quadraticCurveTo(x0 * 1.05, -16, x0, 10);
          g.lineTo(x1, 10);
          g.quadraticCurveTo(x1 * 1.05, -16, 0, -25);
          g.fillStyle = color;
          g.fill();
        };
        wedge(-30, -14, C.blue);
        wedge(-14, 3, C.mung);
        wedge(17, 30, C.pandan);
        dot(g, '#ffffffaa', -14, -15, 5, 2.4, -0.7);
        g.beginPath();
        dome(g);
        g.strokeStyle = C.ink;
        g.lineWidth = 4.2;
        g.stroke();
      });
      p.shape(C.red, (g) => g.ellipse(0, -36, 4.4, 4, 0, 0, TAU), 3.2);
      p.shape(C.blue, (g) => { brim(g, 27, -1, 4); g.quadraticCurveTo(37, 4, 33, 8); g.quadraticCurveTo(10, 17, -8, 10); g.quadraticCurveTo(-24, 6, -27, -1); }, 4);
    },
  },

  {
    name: 'Mũ ngủ nướng',
    draw(p, r) {
      const { t } = r;
      const fall = clamp(r.vy, -9, 11);
      const x = -40 - r.run * 9 + Math.sin(t * 2.2) * 2;
      const y = 6 - fall * 1.9 - r.run * 12 + Math.abs(Math.sin(t * 13)) * r.run * 4;
      const cap = (g: G): void => {
        g.moveTo(26, 0);
        g.bezierCurveTo(27, -22, 8, -38, -12, -36);
        g.bezierCurveTo(-32, -34, x - 3, mix(-24, y, 0.35), x - 5, y - 3);
        g.lineTo(x + 5, y);
        g.bezierCurveTo(-32, mix(-10, y, 0.3), -28, -16, -26, 0);
        g.quadraticCurveTo(0, 8, 26, 0);
      };
      p.shape(C.blue, cap);
      p.detail((g) => {
        g.beginPath();
        cap(g);
        g.clip();
        g.fillStyle = '#FFF0A8';
        for (const [a, b, s] of [[-3, -23, 6], [14, -14, 4.4], [-23, -25, 4.2], [-14, -8, 3.6]] as const) { g.beginPath(); starPath(g, a, b, s, s * 0.45, a); g.fill(); }
        g.beginPath();
        cap(g);
        g.strokeStyle = C.ink;
        g.lineWidth = 4.5;
        g.stroke();
      });
      p.shape('#fff', (g) => starPath(g, x, y + 5, 10, 7.4, t * 0.4, 8), 3.6);
      p.tube('#fff', 13, [[-26, -1], [0, 8], [26, -1]], 4);
      p.detail((g) => { for (const a of [-20, -8, 5, 17]) curve(g, '#CFE3F2', 2.2, a, -1, a + 2, 2, a + 1, 6 - Math.abs(a) * 0.12); });
    },
  },

  {
    name: 'Vòng hoa mai',
    draw(p, r) {
      const sway = Math.sin(r.t * 2.6) * 0.12;
      p.tube(C.leaf, 6.5, [[-29, -1], [0, 11], [29, -1]], 3.6);
      for (const [x, y, a] of [[-23, 6, 2.2], [-6, 9, 1.3], [13, 9, 1.7], [27, 4, 0.7], [20, -5, -0.9], [-19, -6, -2.3]] as const) {
        p.at(x, y, a + sway, () => p.shape(C.pandan, (g) => { g.moveTo(-1, -3); g.quadraticCurveTo(7, -6, 12, 0); g.quadraticCurveTo(7, 5, -1, 3); g.closePath(); }, 3));
      }
      mai(p, -27, -3, 7.6, 0.4);
      mai(p, 27, -3, 7, 0.9);
      mai(p, -14, 3, 9, -0.2 + sway);
      mai(p, 15, 3, 8.6, 0.6 - sway);
      mai(p, 0, 3, 11, 0.95 + sway);
      // A petal comes loose now and then
      const q = (r.t * 0.4) % 1;
      if (q < 0.7) p.detail((g) => { g.save(); g.translate(-26 - q * 22, 2 + q * 34); g.rotate(q * 9); g.beginPath(); g.ellipse(0, 0, 4.4, 2.8, 0, 0, TAU); inked(g, C.mung, 2.2); g.restore(); });
    },
  },

  {
    name: 'Râu kẽm',
    at: 'lip',
    draw(p, r) {
      const twitch = Math.sin(r.t * (r.mood === 'atk' ? 30 : 3)) * (r.mood === 'atk' ? 0.1 : 0.05);
      for (const s of [-1, 1]) {
        p.at(0, 0, s * twitch, () => {
          p.shape('#6E4534', (g) => {
            g.moveTo(-1.5, -4);
            g.bezierCurveTo(6, -8.5, 13, -6, 17, -1.5);
            g.bezierCurveTo(20, 1, 24, -2, 23, -8);
            g.bezierCurveTo(30, -3, 28, 7.5, 18, 8);
            g.bezierCurveTo(9, 8.6, 3, 6, -1.5, 3.5);
            g.closePath();
          }, 3.6);
          p.detail((g) => curve(g, '#A8745A', 2.2, 4, -2.6, 11, -3, 16, 2.6));
        }, s, 1);
      }
      p.detail((g) => dot(g, '#6E4534', 0, 0, 2.6, 3));
    },
  },

  {
    name: 'Vương miện vỏ lon',
    draw(p, r) {
      // The far side of the rim, seen over the near one
      p.shape(AMBER, (g) => {
        g.moveTo(-25, -4);
        for (const [x, y] of [[-20, -22], [-8, -12], [0, -28], [8, -12], [20, -22], [25, -4]] as const) g.lineTo(x, y);
        g.closePath();
      }, 3.8);
      const front = (g: G): void => {
        g.moveTo(-26, 2);
        for (const [x, y] of [[-32, -21], [-18.5, -9], [-13, -29], [0, -11], [13, -29], [18.5, -9], [32, -21], [26, 2]] as const) g.lineTo(x, y);
        g.quadraticCurveTo(0, 12, -26, 2);
      };
      for (const [x, y] of [[-32, -22], [-13, -30], [13, -30], [32, -22]] as const) p.shape(C.red, (g) => g.arc(x, y, 4.6, 0, TAU), 3.4);
      p.shape(GOLD, front);
      p.detail((g) => {
        // What the drink used to be called
        g.lineCap = 'butt';
        curve(g, C.red, 7, -25.5, -3.5, 0, 5, 25.5, -3.5);
        curve(g, '#FFF3B8', 2, -25, -8.5, 0, 0, 25, -8.5);
        g.lineCap = 'round';
        curve(g, '#FFF3B8', 3, -26, -13, -25, -10, -24.4, -8);
        // Bottle caps for jewels
        for (const [x, y, s, color] of [[0, -1, 7.4, C.sky], [-15.5, -4, 5, C.pandan], [15.5, -4, 5, C.pandan]] as const) {
          g.beginPath();
          starPath(g, x, y, s, s * 0.84, r.t * 0.2, 11);
          inked(g, color, 2.4);
          dot(g, '#fff', x - s * 0.25, y - s * 0.3, s * 0.28);
        }
      });
      // A twinkle that wanders from tip to tip
      const q = (r.t * 0.9) % 1;
      const i = Math.floor(r.t * 0.9) % 4;
      const z = Math.sin(q * Math.PI) * 11;
      if (z > 6) p.at([-32, 13, -13, 32][i]!, [-22, -30, -30, -22][i]!, q, () => p.shape('#fff', (g) => starPath(g, 0, 0, z, z * 0.42, 0, 4), 2.4));
    },
  },

  {
    name: 'Sừng trùm cuối',
    draw(p, r) {
      const { t } = r;
      // Three tongues of fire between the horns
      const heat = r.mood === 'atk' ? 1.3 : 1;
      for (const [x, h, o] of [[-9, 18, 0], [9, 19, 2], [0, 29, 4]] as const) {
        const tip = Math.sin(t * 9 + o) * 4 - r.run * 7;
        const y = -h * heat - Math.sin(t * 13 + o) * 3;
        const flame = (g: G, k: number): void => {
          g.moveTo(x - 8 * k, 2);
          g.bezierCurveTo(x - 11 * k, y * 0.5 * k, x + tip * k - 1, y * 0.6 * k, x + tip * k, y * k);
          g.bezierCurveTo(x + tip * k + 4 * k, y * 0.6 * k, x + 11 * k, y * 0.45 * k, x + 8 * k, 2);
          g.closePath();
        };
        p.shape(C.orange, (g) => flame(g, 1), 3.8);
        p.detail((g) => { g.beginPath(); flame(g, 0.56); g.fillStyle = GOLD; g.fill(); });
      }
      for (const s of [-1, 1]) {
        p.at(s * 20, 2, 0, () => {
          p.shape(C.red, (g) => {
            g.moveTo(-9, 3);
            g.bezierCurveTo(-2, -4, 4, -10, 6, -14);
            g.bezierCurveTo(9, -22, 7, -30, 0, -38);
            g.bezierCurveTo(17, -34, 25, -20, 20, -8);
            g.bezierCurveTo(17, 1, 10, 6, 2, 8);
            g.quadraticCurveTo(-6, 9, -9, 3);
          });
          p.detail((g) => {
            g.beginPath();
            g.moveTo(1.6, -36);
            g.quadraticCurveTo(13, -32, 18, -20);
            g.quadraticCurveTo(13, -24, 8, -22);
            g.quadraticCurveTo(7.4, -29, 1.6, -36);
            g.fillStyle = '#FFE9C9';
            g.fill();
            g.lineCap = 'round';
            curve(g, '#A92C4E', 2.6, 6, -12, 12, -13, 18.6, -9);
            curve(g, '#A92C4E', 2.6, 0, -5, 7, -4, 13, 1);
            curve(g, '#FF97A6', 2.4, 12, -8, 14, -13, 14, -17);
          });
        }, s, 1);
      }
    },
  },

  {
    name: 'Phao con vịt',
    at: 'waist',
    draw(p, r, f) { ring(p, f.waist[2], r.t); },
  },

  { name: 'Gà mái ấp trứng', draw: hen },

  {
    name: 'Tai nghe quẩy nhạc',
    at: 'ears',
    draw(p, r, f) {
      const [, y, w, top] = f.ears;
      const over = top - y;
      const band: [number, number][] = [];
      for (let i = 0; i <= 14; i++) band.push([-Math.cos((i / 14) * Math.PI) * (w - 1), -4 + Math.sin((i / 14) * Math.PI) * (over + 4)]);
      p.tube(C.lilac, 10, band, 4.4);
      p.detail((g) => curve(g, '#EADBFF', 2.8, -w * 0.78, over * 0.6, -w * 0.52, over * 0.96, -w * 0.06, over));
      const pump = 1 + Math.max(0, Math.sin(r.t * 12)) * 0.09;
      p.at(w - 2, 1, 0, () => p.shape(C.orange, (g) => g.roundRect(-5, -11, 11, 23, 5), 4), pump);
      p.at(-w, 1, 0, () => {
        p.shape('#fff', (g) => g.roundRect(1, -13, 10, 27, 5), 4);
        p.shape(C.orange, (g) => g.roundRect(-10, -14, 15, 29, 7), 4);
        p.detail((g) => { g.beginPath(); starPath(g, -2.6, 0.5, 5.6, 2.7, r.t * 2); g.fillStyle = '#fff'; g.fill(); });
      }, pump);
      p.detail((g) => {
        for (let i = 0; i < 2; i++) {
          const q = (r.t * 0.8 + i * 0.5) % 1;
          const s = Math.sin(q * Math.PI);
          if (s > 0.3) note(g, (i ? w + 12 : -w - 12) + Math.sin(q * 9) * 4, -14 - q * 32, s);
        }
      });
    },
  },

  {
    name: 'Hào quang thiên thần',
    at: 'ears',
    draw(p, r, f) {
      const { t } = r;
      const [, y, w, top] = f.ears;
      wing(p, -w - 1, 2, -1, t);
      wing(p, w - 1, 2, 1, t);
      const float = top - y - 15 + Math.sin(t * 2.6) * 2.4 - clamp(r.vy * 0.5, -3, 6);
      p.at(0, float, Math.sin(t * 1.7) * 0.07, () => {
        const stars = (front: boolean): void => {
          for (let i = 0; i < 3; i++) {
            const a = t * 2.2 + (i / 3) * TAU;
            if (Math.sin(a) > 0 !== front) continue;
            const z = 6.4 + Math.sin(a) * 1.8;
            p.at(Math.cos(a) * 30, Math.sin(a) * 10, t * 3, () => p.shape('#fff', (g) => starPath(g, 0, 0, z, z * 0.5, 0), 2.8));
          }
        };
        stars(false);
        p.shape(GOLD, (g) => {
          g.ellipse(0, 0, 27, 10, 0, 0, TAU);
          g.moveTo(17.5, 0);
          g.ellipse(0, 0, 17.5, 4.2, 0, 0, TAU, true);
        }, 3.8);
        p.detail((g) => { g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 0, 22.4, 7, 0, 2.6, 4.4); g.strokeStyle = '#FFF6C4'; g.lineWidth = 3; g.stroke(); });
        stars(true);
      });
    },
  },
];

/** Called inside the fighter's own frame, after the character, in both passes of the pen. */
export function drawHat(p: Pen, hat: number, char: CharId, r: Rig): void {
  const piece = HATS[hat];
  if (!piece || !hat) return;
  const f = FIT[char];
  const place = piece.at ?? 'top';
  wear(p, char, r, place !== 'waist', () => {
    const draw = (): void => piece.draw(p, r, f);
    if (place === 'top') {
      // Loose enough to lift off a little on the way down, and to slip when he gets hit
      const [x, y, k, tilt] = f.top;
      const slip = r.mood === 'hurt' || r.mood === 'dizzy' ? -0.16 : 0;
      p.at(x, y - clamp(r.vy * 0.4, 0, 5), tilt + slip, draw, k);
    } else if (place === 'waist') p.at(r.body[0] + f.waist[0], r.body[1] + f.waist[1], 0, draw);
    else if (place === 'ears') p.at(f.ears[0], f.ears[1], 0, draw);
    else p.at(f[place][0], f[place][1], 0, draw, f[place][2]);
  });
}
