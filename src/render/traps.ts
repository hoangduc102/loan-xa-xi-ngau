// The six gadgets of home-made arenas, and what happens when somebody meets them (events
// `spring`, `jar`, `sling`). Where they are and what they are doing: trapAt() in sim.ts, beat() in yard.ts.
// Each is a little character of its own: at rest it dozes, and its face tells when it is about to bite.

import { YARD } from '../game/maps.ts';
import { arena, trapAt } from '../game/sim.ts';
import type { State } from '../game/types.ts';
import { beat, FAN, JAR, SLING, SPIKES, SPRING, STOVE } from '../game/yard.ts';
import { C, type FxLayer, type Pen } from './contracts.ts';
import { dots, line, oval, put, sprite, type Sprite } from './props.ts';
import { clamp01, cloud, fill, filled, outBack, outCubic, path } from './skill-shots.ts';

type G = CanvasRenderingContext2D;
type Phase = 'rest' | 'warn' | 'on';

const LOOK = { ink: 4, border: 11, res: 2 };
const BARE = { ink: 3.2, border: 0, res: 1.6 };

// ---------------------------------------------------------------- shared bits

/** Closed eyes, happy (up) or asleep (down). */
const shut = (g: G, y: number, gap: number, r: number, up: boolean, w = 2.6): void => line(g, C.ink, w, (h) => {
  for (const d of [-1, 1]) {
    h.moveTo(d * gap - r, y);
    h.quadraticCurveTo(d * gap, y + (up ? -r * 1.3 : r * 1.1), d * gap + r, y);
  }
});
const cheeks = (g: G, y: number, gap: number, r = 4, color = '#FF9DB5'): void => fill(g, color, (h) => {
  for (const d of [-1, 1]) {
    h.moveTo(d * gap + r, y);
    h.ellipse(d * gap, y, r, r * 0.66, 0, 0, 7);
  }
});

const puff = sprite(-20, -20, 20, 20, cloud('#FFFAF0', [[-6, 3, 8], [7, 4, 7], [1, -5, 8]]), { ...BARE, ink: 2.8 });
const smoke = sprite(-20, -20, 20, 20, cloud('#D9CFE6', [[-6, 3, 8], [7, 4, 7], [1, -5, 8]]), { ...BARE, ink: 2.8 });
const alarm = sprite(-20, -24, 20, 24, (p) => {
  p.shape(C.mung, path('M0 17L-6 8C-15 5 -15 -14 0 -14C15 -14 15 5 6 8Z'), 3.4);
  p.detail((g) => {
    line(g, C.ink, 4.4, path('M0 -9L0 -2'));
    dots(g, C.ink, [[0, 4, 2.5]]);
  });
}, { ink: 3.4, border: 9, res: 2 });

/** Flat patch that puts a thing on the ground. */
function ground(g: G, r: number): void {
  g.fillStyle = 'rgba(74, 42, 87, 0.16)';
  g.beginPath();
  g.ellipse(0, 2, r, r * 0.16, 0, 0, 7);
  g.fill();
}

/** The part of a sprite above y = 0, sunk by `deep`: things that come out of the ground. */
function rising(g: G, s: Sprite, x: number, deep: number): void {
  const k = clamp01((-s.y - deep) / s.h);
  if (k > 0) g.drawImage(s.c, s.sx, s.sy, s.sw, s.sh * k, x + s.x, s.y + deep, s.w, s.h * k);
}

// ---------------------------------------------------------------- 0: a cushion that loves to be sat on

const cushion = (joy: boolean) => sprite(-46, -34, 46, 14, (p) => {
  filled(p, '#FFB8CB', path('M-34 -4C-41 -21 -22 -22 0 -22C22 -22 41 -21 34 -4C34 5 -34 5 -34 -4Z'), (g) => {
    fill(g, '#FFD3DF', path('M-40 -30L40 -30L38 -13C20 -17 -20 -17 -38 -13Z'));
    fill(g, '#F593B0', path('M-40 0C-20 -4 20 -4 40 0L40 10L-40 10Z'));
  });
  p.detail((g) => {
    if (joy) shut(g, -8, 9, 4.2, true);
    else shut(g, -10, 9, 4.2, false);
    cheeks(g, -5.4, 17, 3.8, '#F26E93');
    if (joy) fill(g, '#B23A62', path('M-4.4 -7C-4 1 4 1 4.4 -7Z'));
    else line(g, C.ink, 2.2, path('M-2.6 -5.4Q0 -3 2.6 -5.4'));
    for (const d of [-1, 1]) dots(g, '#FFF3D6', [[d * 28, -9, 2.6]]);
  });
}, LOOK);
const calm = cushion(false);
const thrilled = cushion(true);
const board = sprite(-38, -16, 38, 12, (p) => {
  p.shape('#D9A777', path('M-27 -8L27 -8C31 -8 31 2 27 2L-27 2C-31 2 -31 -8 -27 -8Z'));
  p.detail((g) => line(g, '#F0CBA0', 2.6, path('M-23 -4.6L10 -4.6')));
}, LOOK);

function spring(g: G, hit: number): void {
  const k = 1 - hit / 30;
  // Squashed flat, then up it goes, and it trembles until it is quiet again.
  const high = hit <= 0 ? 32 : k < 0.12 ? 17 + 47 * outCubic(k / 0.12) : 32 + 32 * Math.cos((k - 0.12) * 17) * Math.exp((0.12 - k) * 5.4);
  const top = high - 18;
  ground(g, 34);
  const coil = (color: string, w: number) => line(g, color, w, (h) => {
    for (let i = 0; i < 3; i++) {
      const y = -7 - ((top - 7) * (i + 0.5)) / 3;
      const r = 19 - i * 2;
      h.moveTo(-r, y + 1.4);
      h.quadraticCurveTo(0, y + 8, r, y - 1.4);
    }
  });
  coil(C.cream, 14);
  put(g, board(), 0, 0);
  coil(C.ink, 9);
  coil('#A9D3F0', 4.6);
  put(g, (hit > 0 ? thrilled : calm)(), 0, -top, 0, 1 + (32 - high) * 0.004, 1);
}

// ---------------------------------------------------------------- 1: bamboo that thinks it is a crocodile

const HOLE = '#6F4A63';
const tray = sprite(-46, -18, 46, 14, (p) => {
  filled(p, '#E3BE74', path('M-34 -2C-34 -10 34 -10 34 -2C34 6 -34 6 -34 -2Z'), (g) => {
    line(g, '#C99A55', 2.4, path('M-30 -8L-24 6M-20 -9L-14 6M-8 -10L-4 6M4 -10L8 6M16 -9L20 6M26 -8L32 5'));
  });
  p.shape(HOLE, oval(0, -4.4, 27, 3.8), 2.6);
}, LOOK);
const trayFront = sprite(-46, -8, 46, 14, (p) => p.detail((g) => {
  // Only the front lip once more, so that the stakes stand inside.
  fill(g, '#EBCB88', path('M-29.6 -3.4C-22 1 22 1 29.6 -3.4L31.6 -2C30 4 -30 4 -31.6 -2Z'));
  line(g, '#C99A55', 2, path('M-20 -0.4L-18 2.6M-7 0.6L-6 3.4M7 0.6L8 3.4M20 -0.4L22 2.4'));
  line(g, C.ink, 2.6, path('M-27 -4.4C-20 0 20 0 27 -4.4'));
}), { ...LOOK, border: 0 });

const stakes = (cross: boolean) => sprite(-44, -48, 44, 4, (p) => {
  const stake = (x: number, h: number, w: number, tone: string, dark: string) => {
    filled(p, tone, path(`M${x - w} 6L${x - w} ${11 - h}L${x + w * 0.3} ${-h}L${x + w} ${9 - h}L${x + w} 6Z`), (g) => {
      fill(g, dark, path(`M${x + w * 0.35} -60L${x + w + 2} -60L${x + w + 2} 8L${x + w * 0.35} 8Z`));
      fill(g, '#FFF6DA', path(`M${x - w - 2} ${9 - h}L${x + w * 0.3} ${-h - 4}L${x + w + 2} ${6 - h}L${x + w + 2} ${8 - h}L${x - w - 2} ${11.6 - h}Z`));
    }, 3);
  };
  for (const d of [-1, 1]) stake(d * 21.5, 26, 4.6, '#A9DC78', '#8AC15E');
  for (const d of [-1, 1]) stake(d * 12, 31, 5, '#BEE88C', '#9CCE6C');
  stake(0, 34, 8, '#B4E37F', '#9CD169');
  p.detail((g) => {
    for (const d of [-1, 1]) {
      dots(g, '#FFFFFF', [[d * 3.8, -17, 3.3]]);
      dots(g, C.ink, [[d * 3.2, -16.6, 1.8]]);
      if (cross) line(g, C.ink, 2.4, path(`M${d * 7} -22.4L${d * 1.4} -19.4`));
    }
    fill(g, '#FFFFFF', path('M-5.6 -11L5.6 -11L4 -6L-4 -6Z'));
    line(g, C.ink, 1.8, path('M-5.6 -11L-3.4 -7L-1.2 -11L1 -7L3.2 -11L5.4 -7M-5.6 -11L5.6 -11'));
  });
}, LOOK);
const sharp = stakes(true);
const peeking = stakes(false);

function spikes(g: G, t: number, phase: Phase, k: number): void {
  ground(g, 36);
  put(g, tray(), 0, 0);
  // All of the biting time they stand at full height; they sink once it is over.
  let out = 0;
  if (phase === 'on') out = k < 0.07 ? outBack(k / 0.07) : 1;
  else if (phase === 'warn') out = 0.5 * outCubic(clamp01(k * 3)) + 0.05 * Math.sin(t * 34);
  else out = Math.max(0, 1 - k / 0.07);
  const shake = phase === 'warn' ? Math.sin(t * 60) * 1.7 : 0;
  // At rest only the tips can be seen, so that everybody knows what is down there.
  out = Math.max(out, 0.13);
  rising(g, (phase === 'warn' ? peeking : sharp)(), shake, 38 * (1 - out) - 2);
  put(g, trayFront(), 0, 0);
  if (phase === 'warn') put(g, alarm(), 0, -48 + Math.sin(t * 16) * 2.4);
}

// ---------------------------------------------------------------- 2: a stove that cannot hold it in

const stove = (mood: Phase) => sprite(-52, -66, 52, 14, (p) => {
  const hot = mood !== 'rest';
  const [clay, light, dark] = hot ? ['#F0805C', '#FF9F78', '#D2603F'] : ['#DD9470', '#EDB08C', '#C27853'];
  for (const d of [-1, 1]) p.shape(clay, path(`M${d * 26} -48C${d * 31} -58 ${d * 21} -60 ${d * 17} -50Z`));
  if (mood === 'warn') for (const d of [-1, 1]) p.shape(light, oval(d * 25, -16, 11, 12)); // full cheeks
  filled(p, clay, path('M-31 -46L31 -46C32 -32 25 -24 26 -8C26 0 22 2 17 2L-17 2C-22 2 -26 0 -26 -8C-25 -24 -32 -32 -31 -46Z'), (g) => {
    fill(g, light, path('M-34 -50L-14 -50C-20 -30 -14 -20 -17 4L-34 4Z'));
    fill(g, dark, path('M18 -50L36 -50L36 6L14 6C22 -8 14 -24 18 -50Z'));
    line(g, dark, 2.6, path('M-30 -33C-12 -28 12 -28 30 -33'));
  });
  p.shape(light, oval(0, -46, 31, 8));
  p.shape(hot ? '#A6333A' : '#5B3F5C', oval(0, -46.4, 24, 5.2), 2.8);
  p.detail((g) => {
    for (const [x, y, r] of [[-15, -47, 4], [-6, -45, 4.6], [4, -47.6, 4.4], [13, -45.6, 4.2]] as const) {
      dots(g, hot ? '#FF7A3C' : '#7C6480', [[x, y, r]]);
      dots(g, hot ? '#FFD86B' : '#F28C6A', [[x - 1, y - 0.6, r * (hot ? 0.56 : 0.3)]]);
    }
    if (mood === 'rest') {
      shut(g, -23, 10, 4.4, false);
      cheeks(g, -17, 18, 4, '#F2836E');
      fill(g, '#7A3F48', path('M-6 -13L6 -13C8 -13 8 -4 6 -4L-6 -4C-8 -4 -8 -13 -6 -13Z')); // the air hole
      fill(g, '#F2836E', oval(0, -5.6, 5, 1.6));
    } else if (mood === 'warn') {
      line(g, C.ink, 3, path('M-15 -27L-8 -23L-15 -19M15 -27L8 -23L15 -19'));
      cheeks(g, -15, 25, 6.4, '#F2506B');
      line(g, C.ink, 2.8, path('M-5 -9Q-2.5 -12 0 -9Q2.5 -12 5 -9'));
    } else {
      dots(g, '#FFFFFF', [[-10, -24, 6], [10, -24, 6]]);
      dots(g, C.ink, [[-9.4, -25.4, 2.6], [9.4, -25.4, 2.6]]);
      line(g, C.ink, 2.6, path('M-17 -32L-8 -33M17 -32L8 -33'));
      fill(g, '#7A2B3E', oval(0, -9.6, 9, 7.4));
      fill(g, '#FFB04D', oval(0, -7, 6.4, 4.2));
    }
  });
}, LOOK);
const STOVES = { rest: stove('rest'), warn: stove('warn'), on: stove('on') };

const flame = (outer: string, inner: string, core: string) => sprite(-40, -92, 40, 12, (p) => {
  filled(p, '#FF9147', path(outer), (g) => {
    fill(g, C.mung, path(inner));
    fill(g, '#FFFBE6', path(core));
  });
}, LOOK);
// Rooted in the coals at y = 0; 76 high, so the tip reaches exactly as far as it burns.
const FLAMES = [
  flame('M4 -76C6 -58 26 -52 26 -28C26 -8 14 2 0 2C-14 2 -26 -8 -26 -28C-26 -42 -16 -46 -17 -60C-9 -56 -3 -62 4 -76Z', 'M3 -52C5 -40 17 -36 16 -20C16 -6 9 0 0 0C-9 0 -16 -7 -16 -20C-16 -30 -9 -32 -9 -40C-4 -38 0 -42 3 -52Z', 'M1 -28C8 -20 8 -4 0 -3C-9 -4 -8 -18 1 -28Z'),
  flame('M-5 -76C-7 -60 -26 -54 -26 -30C-26 -8 -14 2 0 2C14 2 26 -8 26 -28C26 -44 14 -46 16 -63C8 -58 1 -62 -5 -76Z', 'M-3 -50C-5 -40 -17 -36 -16 -20C-16 -6 -9 0 0 0C9 0 16 -7 16 -20C16 -32 8 -32 9 -42C4 -39 0 -41 -3 -50Z', 'M-1 -26C-8 -20 -8 -4 0 -3C9 -4 8 -18 -1 -26Z'),
] as const;

function burner(g: G, t: number, phase: Phase, k: number): void {
  ground(g, 30);
  const big = phase === 'warn' ? 1 + 0.07 * k : 1;
  const shake = phase === 'warn' ? Math.sin(t * 52) * (0.6 + 1.6 * k) : 0;
  put(g, STOVES[phase](), shake, 0, 0, big, phase === 'warn' ? 1 + 0.05 * k : 1);
  if (phase === 'on') {
    const up = k < 0.07 ? 0.35 + 0.65 * outCubic(k / 0.07) : 0.965 + 0.035 * Math.sin(t * 40);
    put(g, FLAMES[Math.floor(t * 11) & 1]!(), 0, -42, 0, 0.96 + 0.04 * Math.sin(t * 27), up);
  }
  if (phase === 'on' || (phase === 'rest' && k > 0.12)) return;
  // Smoke: thick before the fire, one last cough after it.
  for (let i = 0; i < 3; i++) {
    const u = (t * 1.5 + i / 3) % 1;
    const s = (phase === 'warn' ? 0.35 + 0.5 * k : 0.6 * (1 - k / 0.12)) * Math.sin(Math.PI * Math.min(1, u * 1.1));
    if (s > 0.05) put(g, smoke(), Math.sin(u * 5 + i * 2) * 7 + (i - 1) * 9, -52 - u * 38, 0, s);
  }
  if (phase === 'warn') put(g, alarm(), 0, -100 + Math.sin(t * 16) * 2.4);
}

// ---------------------------------------------------------------- 3: grandmother's fan, blowing with all its heart

const MINT = '#9ED8CC';
const stand = sprite(-40, -78, 40, 14, (p) => {
  p.tube('#EEF4F8', 9, [[-2, -8], [-2, -54]]);
  p.shape('#7DBDB0', path('M-22 -76C-24 -76 -24 -52 -22 -52L-4 -52L-4 -76Z')); // the motor, behind the head
  filled(p, MINT, path('M-24 -4C-24 -14 -16 -17 0 -17C16 -17 24 -14 24 -4C24 3 -24 3 -24 -4Z'), (g) => fill(g, '#7DBDB0', path('M-28 -3C-10 1 10 1 28 -3L28 8L-28 8Z')));
  p.detail((g) => ['#FFFFFF', '#FFFFFF', '#F2607A'].forEach((c, i) => {
    fill(g, C.ink, path(`M${-13.4 + i * 10} -13.4L${-4.8 + i * 10} -13.4L${-4.8 + i * 10} -5.4L${-13.4 + i * 10} -5.4Z`));
    fill(g, c, path(`M${-12 + i * 10} -12.2L${-6.2 + i * 10} -12.2L${-6.2 + i * 10} -7L${-12 + i * 10} -7Z`));
  }));
}, LOOK);
const cage = sprite(-32, -40, 32, 40, (p) => p.shape('#E4F3FA', oval(0, 0, 20, 27)), LOOK);
const blades = sprite(-28, -28, 28, 28, (p) => p.detail((g) => {
  for (let i = 0; i < 3; i++) {
    g.rotate((Math.PI * 2) / 3);
    fill(g, '#8CC9EE', path('M0 0C-4 -10 -14 -14 -11 -22C-2 -26 10 -20 9 -12C8 -6 4 -3 0 0Z'));
    fill(g, '#B5DFF6', path('M-1 -5C-4 -12 -9 -15 -8 -20C-3 -22 1 -19 1 -14Z'));
  }
}), { ...LOOK, border: 0, res: 1.6 });
/** The grille is its face: eyes tight shut, and the hub is where it puffs. */
const grille = sprite(-32, -40, 32, 40, (p) => {
  p.detail((g) => {
    line(g, 'rgba(255, 255, 255, 0.9)', 2, (h) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        h.moveTo(Math.cos(a) * 5, Math.sin(a) * 7);
        h.lineTo(Math.cos(a) * 18, Math.sin(a) * 25);
      }
      h.moveTo(12, 0);
      h.ellipse(0, 0, 12, 16.5, 0, 0, 7);
    });
    line(g, '#7DBDB0', 3, oval(0, 0, 18.6, 25.6));
    shut(g, -7, 8, 3.8, true, 2.8);
    cheeks(g, 0, 12, 3.8);
  });
  p.shape('#FF9DB5', oval(1, 6, 4.4, 5), 2.8);
  p.detail((g) => fill(g, '#B23A62', oval(1.4, 6, 1.8, 2.4)));
}, { ...LOOK, border: 0 });

function wind(g: G, dir: number, t: number): void {
  // A few pale strokes that thin out towards the end of its reach.
  g.lineCap = 'round';
  g.strokeStyle = '#FFFFFF';
  for (let i = 0; i < 5; i++) {
    const u = (t * 0.62 + i * 0.2) % 1;
    const x = 40 + u * 360;
    const y = -26 - ((i * 37) % 100) + Math.sin(t * 2 + i) * 3;
    const l = 26 + 16 * Math.sin(Math.PI * u);
    g.globalAlpha = 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.7 * (1 - u * 0.5);
    g.lineWidth = 5 - u * 1.8;
    g.beginPath();
    g.moveTo(dir * (x - l), y);
    g.bezierCurveTo(dir * (x - l * 0.4), y - 7, dir * (x + l * 0.3), y + 7, dir * (x + l), y - 1);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function fan(g: G, t: number, dir: number): void {
  ground(g, 26);
  g.save();
  g.scale(dir, 1);
  put(g, stand(), 0, 0);
  g.translate(3, -62);
  g.rotate(Math.sin(t * 21) * 0.025);
  // Ribbons tied to the grille, as everybody does.
  for (const [y, c, p] of [[-15, '#F98BA4', 0], [13, '#FFD35C', 2]] as const) {
    const flap = (k: number) => Math.sin(t * 15 + p - k * 2) * (3 + k * 3);
    for (const [w, tone] of [[13, C.cream], [8, C.ink], [4.4, c]] as const) line(g, tone, w, (h) => {
      h.moveTo(15, y);
      h.bezierCurveTo(24, y + flap(0), 30, y - flap(1), 41, y + flap(2));
    });
  }
  put(g, cage(), 0, 0);
  g.save();
  g.scale(0.74, 1);
  put(g, blades(), 0, 0, t * 17, 0.98);
  g.restore();
  put(g, grille(), 0, 0);
  g.restore();
}

// ---------------------------------------------------------------- 4: a stump with a slingshot and a plan

const stump = sprite(-42, -84, 42, 14, (p) => {
  p.tube('#C08A5E', 11, [[3, -14], [4, -38]]);
  p.tube('#C08A5E', 9.4, [[4, -36], [-9, -44], [-7, -66]]);
  p.tube('#D09C6F', 9.4, [[4, -36], [19, -42], [18, -62]]);
  p.tube('#D09C6F', 6, [[4, -20], [4, -38]], 0);
  filled(p, '#BB8C66', path('M-22 -18C-20 -8 -30 -4 -28 1C-20 4 20 4 28 1C30 -4 20 -8 22 -18Z'), (g) => {
    line(g, '#9A6C4E', 2.6, path('M-20 -10L-24 0M19 -11L24 0'));
    fill(g, '#CFA27A', path('M-10 -20L10 -20L12 4L-12 4Z'));
  });
  p.shape('#F6DFB0', oval(0, -18, 22, 6.4));
  p.detail((g) => {
    line(g, '#D9B57F', 2, oval(1, -18, 13, 3.4));
    fill(g, '#A97650', oval(3, -17, 6.6, 2.4));
    // Taking aim: one eye shut, tongue out.
    line(g, C.ink, 2.6, path('M-11 -5Q-7 -8.6 -3 -5'));
    dots(g, C.ink, [[8, -5.4, 2.8]]);
    dots(g, '#FFFFFF', [[9, -6.4, 1.1]]);
    line(g, C.ink, 2.2, path('M-1 -1.4Q3 1.4 7 -1.6'));
    fill(g, '#F2607A', oval(6.4, 0.6, 2.6, 2.4));
  });
}, LOOK);
const pouch = sprite(-20, -18, 20, 18, (p) => p.shape('#A9745A', path('M-6 -10C-1 -12 3 -10 4 -8C-3 -4 -3 4 4 8C3 10 -1 12 -6 10C-13 7 -13 -7 -6 -10Z')), { ...LOOK, ink: 3.2, border: 0 });
const marble = sprite(-20, -20, 20, 20, (p) => filled(p, '#9BDCF6', oval(0, 0, 10.5), (g) => {
  fill(g, '#F98BA4', path('M-11 2C-4 -8 4 8 11 -3L11 3C4 12 -4 -2 -11 7Z'));
  fill(g, '#FFFFFF', oval(-4, -5, 3, 2));
}, 3.2), { ...LOOK, border: 0 });

function sling(g: G, t: number, dir: number, phase: Phase, k: number): void {
  ground(g, 30);
  g.save();
  g.scale(dir, 1);
  // The band: slack, pulled all the way back, or still humming after the shot.
  let [x, y] = [3, -53];
  if (phase === 'warn') {
    const pull = outCubic(clamp01(k * 1.25));
    x -= 40 * pull;
    y += 9 * pull;
    if (k > 0.55) {
      x += Math.sin(t * 70) * 1.5;
      y += Math.cos(t * 57) * 1.2;
    }
  } else if (phase === 'on') x += 26;
  else if (k < 0.16) x += 24 * Math.cos(k * 190) * (1 - k / 0.16) ** 2;
  const band = (tip: number, high: number) => {
    for (const [w, tone] of [[7, C.ink], [3.6, '#F98BA4']] as const) line(g, tone, w, (h) => {
      h.moveTo(tip, high);
      h.lineTo(x, y);
    });
  };
  for (const [r, at] of [[16, 0], [17, 5]] as const) fill(g, C.cream, oval(x + at, y, r));
  line(g, C.cream, 16, (h) => { h.moveTo(-7, -63); h.lineTo(x, y); h.lineTo(18, -59); });
  put(g, stump(), 0, 0);
  band(-7, -63);
  if (phase === 'warn') put(g, marble(), x + 6, y);
  put(g, pouch(), x, y);
  band(18, -59);
  g.restore();
}

// ---------------------------------------------------------------- 5: two jars, one lodger

const GLAZE = '#8A4F3A';
const jar = sprite(-52, -78, 52, 14, (p) => {
  p.shape('#A9674A', path('M-29 -66C-31 -56 -24 -56 -24 -52L24 -52C24 -56 31 -56 29 -66Z'));
  filled(p, '#BF7A55', path('M-22 -54C-36 -50 -40 -34 -38 -24C-36 -10 -30 -2 -24 2L24 2C30 -2 36 -10 38 -24C40 -34 36 -50 22 -54Z'), (g) => {
    // Dark glaze poured over the shoulders.
    fill(g, GLAZE, path('M-44 -60L44 -60L44 -30C38 -22 34 -36 27 -31C22 -27 22 -16 16 -18C11 -20 12 -32 4 -32C-4 -32 -4 -22 -10 -23C-16 -24 -16 -33 -23 -32C-31 -31 -36 -20 -44 -28Z'));
    fill(g, '#DDA27B', path('M-44 -6C-20 -1 20 -1 44 -6L44 8L-44 8Z'));
    line(g, '#D9A184', 4.6, path('M-29 -39C-32 -32 -32 -26 -31 -22'));
    line(g, '#D9A184', 4.6, path('M-25 -46L-24 -47'));
    line(g, '#A35F42', 2.6, path('M-30 -9C-22 -14 -18 -4 -10 -9C-2 -14 2 -4 10 -9C18 -14 22 -4 30 -9'));
  });
  // The same scarf on every jar: they are family.
  p.shape('#7FCBE3', path('M-26 -57C-10 -51 10 -51 26 -57L27 -49C10 -43 -10 -43 -27 -49Z'));
  p.shape('#7FCBE3', path('M12 -49C20 -44 22 -36 20 -28L8 -30C10 -38 8 -44 4 -47Z'));
  p.shape('#A6E0F0', oval(9, -48, 6, 5.4));
  p.detail((g) => {
    dots(g, '#FFFFFF', [[-14, -50, 1.8], [-4, -48.4, 1.8], [14, -35, 1.8]]);
    fill(g, C.ink, oval(0, -66, 29, 7.6));
    fill(g, '#C9835F', oval(0, -66.4, 26.4, 5.6));
    fill(g, '#4F2F52', oval(0, -65.4, 23, 4.4));
  });
}, LOOK);
const lid = sprite(-44, -26, 44, 14, (p) => {
  p.shape('#C99A66', path('M-5 -8L-4 -14L4 -14L5 -8Z'));
  p.shape('#EBC58E', path('M-30 -3C-30 -10 30 -10 30 -3C30 5 -30 5 -30 -3Z'));
  p.detail((g) => line(g, '#CFA268', 2.2, path('M-22 -3.6C-8 -6 8 -6 22 -3.6M-14 0.4C-5 1 5 1 14 0.4')));
}, LOOK);
/** Whoever lives in there. */
const lodger = sprite(-24, -14, 24, 14, (p) => {
  p.shape('#4F2F52', path('M-21 10C-21 -10 21 -10 21 10Z'), 0);
  p.detail((g) => {
    dots(g, '#FFFFFF', [[-7.4, 1, 5.4], [7.4, 1, 5.4]]);
    dots(g, C.ink, [[-6, 1.4, 2.8], [8.8, 1.4, 2.8]]);
    dots(g, '#FFFFFF', [[-5, 0.4, 1], [9.8, 0.4, 1]]);
  });
}, { ...LOOK, border: 0 });
/** The near side of the rim once more: things come out from behind it. */
const brim = sprite(-40, -72, 40, -40, (p) => p.detail((g) => {
  fill(g, '#A9674A', path('M-30.6 -65C-22 -56.6 22 -56.6 30.6 -65L27.4 -56.4C12 -51 -12 -51 -27.4 -56.4Z'));
  line(g, '#C9835F', 2.6, path('M-27 -61.4C-18 -56 18 -56 27 -61.4'));
  line(g, C.ink, 3, path('M-27.6 -65.4C-18 -58.6 18 -58.6 27.6 -65.4'));
}), { ...LOOK, border: 0 });
const splash = sprite(-48, -46, 48, 12, (p) => {
  filled(p, '#A6E3F4', path('M-24 4C-34 -6 -36 -20 -40 -26C-26 -22 -22 -14 -18 -10C-18 -24 -10 -30 -8 -40C-1 -30 0 -20 2 -12C6 -22 12 -28 20 -32C16 -20 18 -14 16 -8C22 -14 30 -18 38 -18C32 -10 28 0 24 4Z'), (g) => {
    fill(g, '#E6F9FF', path('M-14 6C-20 -4 -12 -12 -8 -24C-4 -12 -2 -6 0 -2C4 -8 8 -12 12 -18C10 -8 10 -2 10 6Z'));
  });
}, LOOK);

/** `turn`: the lodger is looking out of this one, 0..1. */
function crock(g: G, t: number, hit: number, turn: number): void {
  ground(g, 36);
  put(g, jar(), 0, 0);
  const u = hit > 0 ? 1 - hit / 40 : 1;
  if (hit > 0) {
    const s = Math.sin(Math.PI * clamp01(u * 1.7));
    if (s > 0.02) put(g, splash(), 0, -65, 0, 0.7 + 0.24 * s, s);
    put(g, brim(), 0, 0);
    const up = 58 * Math.sin(Math.PI * Math.min(1, u * 1.12));
    return put(g, lid(), 5 * Math.sin(Math.PI * u), -66 - up, Math.sin(u * 9) * 0.5 * (1 - u));
  }
  const peep = turn * (0.94 + 0.06 * Math.sin(t * 6));
  if (peep > 0.05) {
    put(g, lodger(), 0, -56 - 13 * peep);
    put(g, brim(), 0, 0);
  }
  put(g, lid(), 0, -66 - 19 * peep, -0.09 * peep);
}

// ---------------------------------------------------------------- all together

function draw(g: G, kind: number, dir: number, t: number, phase: Phase, k: number, hit: number, turn: number): void {
  g.lineJoin = 'round';
  if (kind === SPRING) spring(g, hit);
  else if (kind === SPIKES) spikes(g, t, phase, k);
  else if (kind === STOVE) burner(g, t, phase, k);
  else if (kind === FAN) fan(g, t, dir);
  else if (kind === SLING) sling(g, t, dir, phase, k);
  else crock(g, t, hit, turn);
}

/** World space, right after the platforms and before the fighters. */
export function drawTraps(g: CanvasRenderingContext2D, s: State, t: number): void {
  if (!s.yard || arena(s) !== YARD) return;
  const { traps } = s.yard;
  let jars = 0;
  for (const trap of traps) if (trap.kind === JAR) jars++;
  // It moves on to the next jar every few seconds; that is also where you would come out.
  const round = t / 2.6;
  const where = jars ? Math.floor(round) % jars : 0;
  const part = round % 1;
  const peep = clamp01(part * 7 - 0.6) * clamp01((0.86 - part) * 9);
  let jarNo = 0;
  for (let n = 0; n < traps.length; n++) {
    const trap = traps[n]!;
    if (!s.plats[trap.on]) continue;
    const { x, y } = trapAt(s, n);
    const { phase, k } = beat(trap, n, s.tick);
    const turn = trap.kind === JAR && jarNo++ === where ? peep : 0;
    g.save();
    g.translate(x, y);
    if (trap.kind === FAN) wind(g, trap.dir, t);
    draw(g, trap.kind, trap.dir, t, phase, k, s.trapT[n] ?? 0, turn);
    g.restore();
  }
}

/** One gadget on its own at rest, base at (0, 0), for the editor's palette. About 80 units high. */
export function drawTrapIcon(g: CanvasRenderingContext2D, kind: number, dir: number, t: number): void {
  g.save();
  // Hidden stakes would tell nobody what the thing is.
  draw(g, kind, dir, t, kind === SPIKES ? 'on' : 'rest', 0.5, 0, kind === JAR ? 1 : 0);
  g.restore();
}

// ---------------------------------------------------------------- short puffs

interface Bit { art: number; x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; size: number }
const drop = sprite(-12, -14, 12, 12, (p: Pen) => {
  p.shape('#A6E3F4', path('M0 -9C5 -3 7 0 7 3C7 9 -7 9 -7 3C-7 0 -5 -3 0 -9Z'));
  p.detail((g) => dots(g, '#FFFFFF', [[-2.4, 2, 1.8]]));
}, { ...BARE, ink: 2.8 });
const ARTS = [puff, drop];
const MOST = 40;

export function createTrapFx(): FxLayer {
  const bits: Bit[] = Array.from({ length: MOST }, () => ({ art: 0, x: 0, y: 0, vx: 0, vy: 0, g: 0, age: 1, life: 0, size: 1 }));
  let next = 0;
  const spray = (art: number, x: number, y: number, vx: number, vy: number, gravity: number, life: number, size: number) => {
    Object.assign(bits[next]!, { art, x, y, vx, vy, g: gravity, age: 0, life, size });
    next = (next + 1) % MOST;
  };
  const water = (x: number, y: number) => {
    for (let i = 0; i < 6; i++) spray(1, x + (i - 2.5) * 7, y - 66, (i - 2.5) * 1.1, -5.4 - (i % 3) * 1.5, 0.42, 26, 0.8 + (i % 2) * 0.35);
  };
  return {
    add(ev) {
      for (const e of ev) {
        if (e.t === 'spring') for (const d of [-1, 1]) for (let i = 0; i < 2; i++) spray(0, e.x + d * (24 + i * 8), e.y - 4 - i * 5, d * (2.6 - i), -0.5 - i * 0.7, 0, 15, 0.75 - i * 0.2);
        else if (e.t === 'jar') {
          water(e.x, e.y);
          water(e.tx, e.ty);
        } else if (e.t === 'sling') for (let i = 0; i < 3; i++) spray(0, e.x, e.y, (i - 1) * 0.8, (i - 1) * 1.5 - 0.4, 0, 12, 0.62);
      }
    },
    update(dt) {
      for (const b of bits) {
        if (b.age >= b.life) continue;
        b.age += dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += b.g * dt;
        if (!b.g) b.vx *= 0.9 ** dt;
      }
    },
    under() {},
    over(g) {
      for (const b of bits) {
        if (b.age >= b.life) continue;
        const k = b.age / b.life;
        put(g, ARTS[b.art]!(), b.x, b.y, b.g ? Math.atan2(b.vx, -b.vy) : 0, b.size * (b.g ? 1 - k * k * 0.6 : Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.75))));
      }
    },
    screen() {},
    clear() {
      for (const b of bits) b.age = b.life;
    },
  };
}
