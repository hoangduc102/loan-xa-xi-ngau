// Nobody knows who this is yet: whoever leaves the choice to chance hides under a lồng bàn, the
// net dome that keeps flies off the dinner table, until the match begins.

import type { Mood } from './contracts.ts';

/** A match opens with the dome on. It comes off at this tick of the ready-steady. */
export const LIFT = 58;
/** For so many ticks it can be seen flying away. */
export const FLIGHT = 34;

const INK = '#4A2A57';
type G = CanvasRenderingContext2D;

const shape = (d: string): Path2D => new Path2D(d);
let made: ReturnType<typeof build> | null = null;
function build() {
  return {
    dome: shape('M-47 -40C-50 -78 -28 -101 0 -101S50 -78 47 -40q-5.900 9 -11.750 0q-5.900 9 -11.750 0q-5.900 9 -11.750 0q-5.900 9 -11.750 0q-5.900 9 -11.750 0q-5.900 9 -11.750 0q-5.900 9 -11.750 0q-5.900 9 -11.750 0Z'),
    net: shape('M-46 -58Q0 -44 46 -58M-41 -76Q0 -62 41 -76M-28 -92Q0 -82 28 -92M-22 -36Q-24 -76 -6 -100M22 -36Q24 -76 6 -100M-37 -38Q-40 -70 -20 -94M37 -38Q40 -70 20 -94'),
    band: shape('M-47 -40C-47.500 -44 -47.400 -47 -47 -51Q0 -37 47 -51C47.400 -47 47.500 -44 47 -40Q0 -27 -47 -40Z'),
    knob: shape('M-8 -101a8 8 0 1 1 16 0Z'),
    dark: shape('M-37 -52V-22Q-37 -7 -20 -7H20Q37 -7 37 -22V-52Z'),
    feet: shape('M-24 -9q-9 1 -9 9h23v-9ZM24 -9q9 1 9 9h-23v-9Z'),
    ask: shape('M-9 -76c0 -13 19 -13 19 -1 0 8 -9 7 -9 15M1 -53v.5'),
    shine: shape('M-34 -70q4 -14 14 -20'),
  };
}

/** The dome by itself, its rim around (0, -40). */
function lid(g: G, rim: boolean): void {
  const s = made ??= build();
  g.lineJoin = g.lineCap = 'round';
  if (rim) {
    g.strokeStyle = '#FFF9EF';
    g.lineWidth = 15;
    g.stroke(s.dome);
    g.stroke(s.knob);
    return;
  }
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.fillStyle = '#FFD966';
  g.stroke(s.knob);
  g.fill(s.knob);
  g.stroke(s.dome);
  g.fillStyle = '#FF9EC0';
  g.fill(s.dome);
  g.save();
  g.clip(s.dome);
  g.strokeStyle = '#FFC9DC';
  g.lineWidth = 2.2;
  g.stroke(s.net);
  g.fillStyle = '#F4709C';
  g.fill(s.band);
  g.restore();
  g.strokeStyle = '#fff';
  g.lineWidth = 4;
  g.globalAlpha *= 0.8;
  g.stroke(s.shine);
  g.globalAlpha /= 0.8;
  g.strokeStyle = '#A92B62';
  g.lineWidth = 13;
  g.stroke(s.ask);
  g.strokeStyle = '#FFFDF8';
  g.lineWidth = 7;
  g.stroke(s.ask);
}

/** Standing with the feet at (0, 0), about as tall as a fighter. `t` in seconds. */
export function drawMystery(g: G, t: number, mood: Mood = 'idle'): void {
  const s = made ??= build();
  const glad = mood === 'win';
  const up = glad ? 7 + 5 * Math.abs(Math.sin(t * 6)) : 1.6 + 1.6 * Math.sin(t * 3.1);
  const tilt = glad ? Math.sin(t * 6) * 0.1 : Math.sin(t * 1.55) * 0.03;
  const blink = mood === 'blink' || (t * 0.37) % 1 < 0.05;
  const cover = (rim: boolean) => {
    g.save();
    g.translate(0, -up);
    g.rotate(tilt);
    lid(g, rim);
    g.restore();
  };
  g.save();
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = '#FFF9EF';
  g.lineWidth = 15;
  g.stroke(s.dark);
  g.stroke(s.feet);
  cover(true);
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.stroke(s.feet);
  g.fillStyle = '#FFD966';
  g.fill(s.feet);
  g.stroke(s.dark);
  g.fillStyle = '#5E3A6E';
  g.fill(s.dark);
  // Two eyes looking about in the dark.
  const look = mood === 'sad' ? 0 : Math.round(Math.sin(t * 0.9)) * 2.4;
  for (const x of [-14, 14]) {
    if (blink) {
      g.strokeStyle = '#FFFDF8';
      g.lineWidth = 3.6;
      g.beginPath();
      g.moveTo(x - 6, -23);
      g.quadraticCurveTo(x, -19, x + 6, -23);
      g.stroke();
      continue;
    }
    g.fillStyle = '#FFFDF8';
    g.beginPath();
    g.ellipse(x, -23, 8.6, 9.6, 0, 0, 7);
    g.fill();
    g.fillStyle = '#33203F';
    g.beginPath();
    g.ellipse(x + look, -22.5, 5.4, 6.6, 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x + look + 1.8, -25.5, 2.1, 0, 7);
    g.fill();
  }
  g.fillStyle = 'rgba(255, 158, 192, .75)';
  for (const x of [-27, 27]) {
    g.beginPath();
    g.ellipse(x, -15.5, 5, 3, 0, 0, 7);
    g.fill();
  }
  cover(false);
  g.restore();
}

/** The dome on its way out of the picture, `k` from 0 to 1. */
export function drawLid(g: G, k: number): void {
  g.save();
  g.globalAlpha *= 1 - Math.max(0, k - 0.55) / 0.45;
  g.translate(70 * k, -60 * k - 190 * k * (1.4 - k));
  g.translate(0, -60);
  g.rotate(k * 3.4);
  g.translate(0, 60);
  lid(g, true);
  lid(g, false);
  g.restore();
}

/** The same as drawPortrait() for somebody who is not known yet. */
export function mysteryPortrait(canvas: HTMLCanvasElement, mood: Mood, t: number): void {
  const g = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  const hop = mood === 'win' ? Math.abs(Math.sin(t * 6)) * 8 : 0;
  const k = Math.min(h / 146, w / 116);
  g.translate(w / 2, h - 10 * k - hop * k);
  g.scale(k, k);
  drawMystery(g, t, mood);
}
