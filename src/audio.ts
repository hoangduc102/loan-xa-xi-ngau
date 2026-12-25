// Every sound of the game, synthesised on the fly. No audio files.
//
// Voice   one short sound: a handful of nodes that free themselves when they end
// SOUNDS  the sound design, one function per sound, written against Voice
// Mixer   turns game events into voices: merging, voice cap, panning
// SONGS   the music, as text, played one sixteenth note at a time
//
// Those only need a BaseAudioContext, so dev/audio.html can render and measure them offline.
// createAudio() adds what needs a real AudioContext: unlock, mute, pause, music clock.

import { BOMB_TICKS } from './game/data.ts';
import {
  BAND, BOMB, BUN, CHILI, HAMMER, KNIFE, LEMON, LIXI, MAGNET, MARBLES, MASK, MIRROR, MIX, OIL, ROOSTER, SPEAKER, TAPE,
  TEA, TICKET, VINYL, type CharId, type Ev, type ShotKind, type State,
} from './game/types.ts';

export interface GameAudio {
  readonly on: boolean;
  unlock(): void;
  toggle(): boolean;
  events(ev: readonly Ev[], s: State): void;
  ui(kind: 'move' | 'click' | 'start'): void;
  music(mode: 'menu' | 'fight' | 'none'): void;
  follow(s: State): void; // once per frame during a match: picks the song, runs the long rumbles
  pause(on: boolean): void;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

// ---------------------------------------------------------------- shared buffers

interface Str { buf: AudioBuffer; hz: number }
export interface Kit { noise: AudioBuffer; rumble: AudioBuffer; reed: PeriodicWave; strings: Str[] }

/** Built once per context, at unlock (a few milliseconds). */
export function buildKit(ctx: BaseAudioContext): Kit {
  const sr = ctx.sampleRate;
  const make = (sec: number, fill: (d: Float32Array) => void): AudioBuffer => {
    const b = ctx.createBuffer(1, Math.ceil(sr * sec), sr);
    fill(b.getChannelData(0));
    return b;
  };
  const noise = make(1.5, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });
  // Slow random drift, used to make a pitch unsteady.
  const rumble = make(1, (d) => {
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      y += (Math.random() * 2 - 1 - y) * (160 / sr);
      d[i] = clamp(y * 22, -1, 1);
    }
  });
  // Narrow pulse: nasal, good for kazoos, ducks and small boys.
  const im = new Float32Array(26);
  for (let n = 1; n < im.length; n++) im[n] = Math.sin(n * Math.PI * 0.2) / n;
  const reed = ctx.createPeriodicWave(new Float32Array(im.length), im);
  return { noise, rumble, reed, strings: [146.8, 293.7, 587.3].map((hz) => pluckedString(make, sr, hz)) };
}

/** Karplus-Strong string, played near the bridge like a đàn tranh. */
function pluckedString(make: (sec: number, fill: (d: Float32Array) => void) => AudioBuffer, sr: number, hz: number): Str {
  const n = Math.round(sr / hz - 0.5);
  const buf = make(1.5, (d) => {
    let seed = 7; // fixed, so the instrument sounds the same on every visit
    let soft = 0;
    let mean = 0;
    const burst = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647;
      soft += ((seed / 2147483647) * 2 - 1 - soft) * 0.55;
      burst[i] = soft;
      mean += soft / n;
    }
    const pick = Math.max(1, Math.round(n * 0.17));
    let peak = 0;
    for (let i = 0; i < d.length; i++) {
      d[i] = i < n
        ? burst[i]! - mean - 0.8 * (burst[(i - pick + n) % n]! - mean)
        : 0.4985 * (d[i - n]! + (i > n ? d[i - n - 1]! : 0));
      peak = Math.max(peak, Math.abs(d[i]!));
    }
    for (let i = 0; i < d.length; i++) d[i] = (d[i]! / peak) * Math.min(1, (d.length - i) / (sr * 0.1));
  });
  return { buf, hz: sr / (n + 0.5) };
}

// ---------------------------------------------------------------- one voice

/** A value, or [seconds, value] points joined by exponential glides (values must be above 0). */
type Curve = number | readonly (readonly [number, number])[];

interface Shape {
  g: number; // peak gain
  d: number; // seconds until silent
  a?: number; // attack
  hold?: number; // seconds at the peak before the decay
  at?: number; // start, seconds after the voice
  lp?: Curve; // low-pass
  bands?: readonly (readonly [f: Curve, q: number, g: number])[]; // parallel band-passes: vowels
  am?: readonly [hz: number, depth: number]; // tremolo, depth 0..1
}
interface Tone extends Shape {
  f: Curve;
  w?: OscillatorType | 'reed';
  fm?: readonly [hz: Curve, cents: Curve]; // vibrato
  rough?: number; // cents of random drift
}
interface Noise extends Shape { f: Curve; q?: number; type?: BiquadFilterType }
interface Pluck { f: number; g: number; d: number; at?: number; bend?: number; shake?: boolean }

function ride(p: AudioParam, c: Curve, t: number, mul = 1): void {
  if (typeof c === 'number') {
    p.setValueAtTime(c * mul, t);
    return;
  }
  c.forEach(([at, v], i) => {
    if (i) p.exponentialRampToValueAtTime(v * mul, t + at);
    else p.setValueAtTime(v * mul, t + at);
  });
}

export class Voice {
  readonly t: number;
  prio = 0;
  pitch = 1;
  onFree: ((v: Voice) => void) | null = null;
  private readonly ctx: BaseAudioContext;
  private readonly kit: Kit;
  private readonly out: GainNode;
  private readonly nodes: AudioNode[] = [];
  private readonly sources: AudioScheduledSourceNode[] = [];
  private live = 0;

  constructor(ctx: BaseAudioContext, kit: Kit, dest: AudioNode, t: number, gain: number, pan?: number) {
    this.ctx = ctx;
    this.kit = kit;
    this.t = t;
    this.out = this.add(ctx.createGain());
    this.out.gain.value = gain;
    if (pan === undefined) {
      this.out.connect(dest);
    } else {
      const p = this.add(ctx.createStereoPanner());
      p.pan.value = pan;
      this.out.connect(p).connect(dest);
    }
  }

  tone(o: Tone): void {
    const t = this.t + (o.at ?? 0);
    const osc = this.add(this.ctx.createOscillator());
    if (o.w === 'reed') osc.setPeriodicWave(this.kit.reed);
    else osc.type = o.w ?? 'sine';
    ride(osc.frequency, o.f, t, this.pitch);
    if (o.fm) this.lfo(osc.detune, o.fm[0], o.fm[1], t, o.d);
    if (o.rough) {
      const drift = this.loop(this.kit.rumble);
      const depth = this.add(this.ctx.createGain());
      depth.gain.value = o.rough;
      drift.connect(depth).connect(osc.detune);
      this.run(drift, t, o.d, Math.random());
    }
    this.shape(osc, o, t);
    this.run(osc, t, o.d);
  }

  noise(o: Noise): void {
    const t = this.t + (o.at ?? 0);
    const src = this.loop(this.kit.noise);
    const f = this.add(this.ctx.createBiquadFilter());
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 1;
    ride(f.frequency, o.f, t, this.pitch);
    src.connect(f);
    this.shape(f, o, t);
    this.run(src, t, o.d, Math.random());
  }

  pluck(o: Pluck): void {
    const t = this.t + (o.at ?? 0);
    const f = o.f * this.pitch;
    const str = this.kit.strings.reduce((a, b) => (Math.abs(Math.log(f / b.hz)) < Math.abs(Math.log(f / a.hz)) ? b : a));
    const src = this.add(this.ctx.createBufferSource());
    src.buffer = str.buf;
    const rate = f / str.hz;
    src.playbackRate.setValueAtTime(rate * (o.bend ?? 1), t);
    if (o.bend) {
      src.playbackRate.setValueAtTime(rate * o.bend, t + 0.045);
      src.playbackRate.linearRampToValueAtTime(rate, t + 0.11);
    }
    if (o.shake) this.lfo(src.playbackRate, 5.6, [[0, rate * 0.0005], [0.3, rate * 0.009]], t, o.d);
    const amp = this.add(this.ctx.createGain());
    amp.gain.setValueAtTime(o.g, t);
    amp.gain.setValueAtTime(o.g, t + o.d * 0.7);
    amp.gain.linearRampToValueAtTime(0, t + o.d);
    src.connect(amp).connect(this.out);
    this.run(src, t, o.d);
  }

  /** Fades out within a few milliseconds, to make room for another voice. */
  steal(now: number): void {
    this.out.gain.setTargetAtTime(0, now, 0.004);
    for (const s of this.sources) s.stop(now + 0.025);
  }

  private add<T extends AudioNode>(n: T): T {
    this.nodes.push(n);
    return n;
  }

  private loop(buf: AudioBuffer): AudioBufferSourceNode {
    const src = this.add(this.ctx.createBufferSource());
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  private lfo(target: AudioParam, hz: Curve, depth: Curve, t: number, d: number): void {
    const osc = this.add(this.ctx.createOscillator());
    const amt = this.add(this.ctx.createGain());
    ride(osc.frequency, hz, t);
    ride(amt.gain, depth, t);
    osc.connect(amt).connect(target);
    this.run(osc, t, d);
  }

  private shape(src: AudioNode, o: Shape, t: number): void {
    const { ctx } = this;
    const amp = this.add(ctx.createGain());
    const top = t + (o.a ?? 0.002);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(o.g, top);
    if (o.hold) amp.gain.setValueAtTime(o.g, top + o.hold);
    amp.gain.exponentialRampToValueAtTime(o.g * 0.002, t + o.d);
    amp.gain.linearRampToValueAtTime(0, t + o.d + 0.006);

    if (o.bands) {
      for (const [f, q, g] of o.bands) {
        const band = this.add(ctx.createBiquadFilter());
        band.type = 'bandpass';
        band.Q.value = q;
        ride(band.frequency, f, t);
        const mix = this.add(ctx.createGain());
        mix.gain.value = g;
        src.connect(band).connect(mix).connect(amp);
      }
    } else if (o.lp !== undefined) {
      const f = this.add(ctx.createBiquadFilter());
      f.type = 'lowpass';
      ride(f.frequency, o.lp, t);
      src.connect(f).connect(amp);
    } else {
      src.connect(amp);
    }

    if (o.am) {
      const trem = this.add(ctx.createGain());
      trem.gain.value = 1 - o.am[1] / 2;
      this.lfo(trem.gain, o.am[0], o.am[1] / 2, t, o.d);
      amp.connect(trem).connect(this.out);
    } else {
      amp.connect(this.out);
    }
  }

  private run(src: AudioScheduledSourceNode, t: number, d: number, offset?: number): void {
    this.live++;
    this.sources.push(src);
    src.onended = () => {
      src.onended = null;
      if (--this.live > 0) return;
      for (const n of this.nodes) n.disconnect();
      this.nodes.length = this.sources.length = 0;
      this.onFree?.(this);
    };
    if (offset === undefined) src.start(t);
    else (src as AudioBufferSourceNode).start(t, offset);
    src.stop(t + d + 0.01);
  }
}

// ---------------------------------------------------------------- building blocks

/** Vietnamese "bắc" scale on D: D E G A B. Degree 5 is the next octave. */
const SCALE = [0, 2, 5, 7, 9];
const degree = (n: number, root = 62, scale: readonly number[] = SCALE): number =>
  440 * 2 ** ((root + 12 * Math.floor(n / 5) + scale[((n % 5) + 5) % 5]! - 69) / 12);

// Lion-dance percussion: big drum, rim, small cymbals.
function tung(v: Voice, at: number, g: number): void {
  v.tone({ at, f: [[0, 175], [0.05, 98], [0.26, 78]], g, d: 0.27 });
  v.noise({ at, type: 'lowpass', f: 700, g: g * 0.45, d: 0.05 });
}
function cac(v: Voice, at: number, g: number): void {
  v.tone({ at, w: 'triangle', f: [[0, 1250], [0.03, 980]], g: g * 0.7, d: 0.045 });
  v.noise({ at, f: 2300, q: 1.5, g, d: 0.03 });
}
function xeng(v: Voice, at: number, g: number, d = 0.16): void {
  v.noise({ at, f: 6200, q: 1.1, g, d });
}

// Kitchen things.
function bell(v: Voice, at: number, f: number, g: number, d: number): void {
  v.tone({ at, f, g, d });
  v.tone({ at, f: f * 2.76, g: g * 0.35, d: d * 0.5 });
}
function clack(v: Voice, at: number, f: number, g: number): void {
  v.tone({ at, w: 'triangle', f: [[0, f], [0.025, f * 0.78]], g, d: 0.035 });
}
function lids(v: Voice, at: number, g: number, d: number): void {
  for (const [i, r] of [1, 1.47, 2.09].entries()) {
    v.tone({ at: at + i * 0.022, w: 'triangle', f: 415 * r, g: g * (1 - i * 0.22), d: d * (1 - i * 0.2), lp: 2400 });
  }
}
function boing(v: Voice, at: number, f: number, g: number, d: number): void {
  v.tone({
    at, w: 'triangle', lp: f * 4, f: [[0, f], [d, f * 1.4]], g, d, a: 0.005,
    fm: [[[0, 32], [d, 12]], [[0, 520], [d, 90]]],
  });
}
function pop(v: Voice, at: number, f: number, g: number): void {
  v.tone({ at, f: [[0, f], [0.035, f * 2.6]], g, d: 0.055 });
  v.noise({ at, f: f * 3, q: 1.2, g: g * 0.5, d: 0.02 });
}

function crackle(v: Voice, at: number, span: number, n: number, f: number, g: number): void {
  for (let i = 0; i < n; i++) {
    v.noise({ at: at + (span * (i + Math.random() * 0.7)) / n, f: f * (0.7 + Math.random() * 0.8), q: 2, g: g * (1 - (0.6 * i) / n), d: 0.022 });
  }
}
function quack(v: Voice, at: number, p: number, g: number, d = 0.17): void {
  v.tone({
    at, w: 'reed', g, d, a: 0.006, hold: d * 0.35, rough: 90,
    f: [[0, 235 * p], [0.04, 330 * p], [d, 215 * p]],
    bands: [[[[0, 760], [0.05, 1250], [d, 900]], 4.5, 1.5], [2700, 6, 0.9]],
    am: [58, 0.5],
  });
}
/** A sung or shouted syllable: pitch glide and two vowel formants. */
function vowel(v: Voice, at: number, d: number, g: number, f: Curve, f1: Curve, f2: Curve, w: Tone['w'] = 'reed'): void {
  v.tone({ at, w, g, d, a: 0.012, hold: d * 0.5, f, bands: [[f1, 3, 1], [f2, 6, 1.2]] });
}

// ---------------------------------------------------------------- character voices

/** Characters who still borrow somebody else's voice. */
const STAND_IN: Partial<Record<CharId, CharId>> = { ngo: 'na', coc: 'mon', rong: 'meo', cua: 'mon', roi: 'li', ship: 'li', phin: 'bot', chuon: 'vit', hoang: 'ma' };

/** Hit hard, or knocked out (longer and more dramatic). */
const YELPS: Partial<Record<CharId, (v: Voice, ko: boolean) => void>> = {
  // Boy: "u-i!", two vowels.
  li(v, ko) {
    const d = ko ? 0.72 : 0.32;
    v.tone({
      w: 'reed', g: 1.9, d, a: 0.012, hold: d * 0.4,
      f: ko ? [[0, 300], [0.1, 325], [0.24, 590], [d, 180]] : [[0, 290], [0.08, 305], [0.16, 540], [d, 420]],
      bands: [[[[0, 380], [0.08, 390], [0.16, 340]], 3, 1], [[[0, 780], [0.08, 860], [0.16, 2350]], 7, 1.3]],
    });
  },
  // Girl: squeeze-toy squeak.
  na(v, ko) {
    const d = ko ? 0.62 : 0.24;
    v.tone({
      w: 'triangle', g: 0.58, d, a: 0.008, hold: d * 0.45, lp: 5200,
      f: ko
        ? [[0, 820], [0.07, 1420], [0.2, 1150], [0.32, 1380], [d, 560]]
        : [[0, 800], [0.05, 1330], [0.1, 1120], [0.17, 1480], [d, 1250]],
      fm: [24, 45],
    });
    v.noise({ f: [[0, 2600], [d, 3400]], q: 5, g: 0.25, d: d * 0.6, a: 0.01 });
  },
  // Cat: m-i-a-o-u glide.
  meo(v, ko) {
    const k = ko ? 1.75 : 1;
    v.tone({
      w: 'sawtooth', g: 1.2, d: 0.42 * k, a: 0.03, hold: 0.2 * k,
      f: [[0, 470], [0.1 * k, 760], [0.22 * k, 690], [0.42 * k, ko ? 300 : 410]],
      bands: [
        [[[0, 320], [0.12 * k, 950], [0.24 * k, 800], [0.42 * k, 380]], 3.5, 1],
        [[[0, 2300], [0.12 * k, 1700], [0.42 * k, 800]], 6, 0.8],
      ],
      fm: ko ? [7, 60] : undefined,
    });
  },
  // Duck: quack, or a descending row of them.
  vit(v, ko) {
    for (let i = 0; i < (ko ? 4 : 1); i++) quack(v, i * 0.15, 1 - i * 0.09, 3 - i * 0.35);
  },
  // Monster: a burp from deep inside.
  mon(v, ko) {
    const d = ko ? 0.85 : 0.4;
    v.tone({
      w: 'sawtooth', g: 1.5, d, a: 0.02, hold: d * 0.5, rough: 420,
      f: [[0, 72], [d * 0.3, 104], [d, ko ? 48 : 66]],
      bands: [[[[0, 240], [d * 0.4, 520], [d, 260]], 2, 1.7], [[[0, 700], [d * 0.4, 1100], [d, 600]], 3, 1.3]],
      am: [ko ? 19 : 25, 0.65],
    });
  },
  // Rice cooker: beep, steam, "ting" when the rice is done.
  bot(v, ko) {
    const beeps = ko ? [1180, 940, 700] : [880, 1180];
    for (const [i, f] of beeps.entries()) v.tone({ at: i * 0.075, w: 'square', lp: 2600, f, g: 0.4, d: 0.07, hold: 0.045 });
    const at = beeps.length * 0.075;
    v.noise({ at: at - 0.03, type: 'highpass', f: ko ? [[0, 4200], [0.45, 2200]] : 3800, g: 0.25, a: 0.02, d: ko ? 0.45 : 0.16 });
    bell(v, at + (ko ? 0.34 : 0.07), 2093, 0.55, ko ? 0.7 : 0.4);
  },
  // Ghost: wobbly theremin "hu".
  ma(v, ko) {
    const d = ko ? 0.95 : 0.48;
    v.tone({
      g: 0.52, d, a: 0.05, hold: d * 0.45,
      f: ko ? [[0, 420], [0.2, 760], [0.5, 640], [d, 210]] : [[0, 430], [0.14, 690], [d, 500]],
      fm: [ko ? 6 : 8, [[0, 40], [d, ko ? 190 : 120]]],
    });
    v.noise({ f: [[0, 500], [d * 0.4, 850], [d, 450]], q: 5, g: 0.6, a: 0.05, d });
  },
  // Bánh mì: crust crunch and a tiny pip.
  mi(v, ko) {
    const n = ko ? 9 : 5;
    for (let i = 0; i < n; i++) {
      v.noise({ at: i * 0.021 + Math.random() * 0.008, f: 1700 + Math.random() * 2300, q: 1.6, g: 1.9 - i / n, d: 0.022 });
    }
    const at = n * 0.021;
    v.tone({ at, f: ko ? [[0, 2300], [0.05, 2700], [0.34, 900]] : [[0, 1500], [0.06, 2500]], g: 0.55, d: ko ? 0.34 : 0.1, hold: 0.03 });
  },
};

/** Battle cries over the 0.7 s freeze of an ultimate. */
const SHOUTS: Partial<Record<CharId, (v: Voice) => void>> = {
  li(v) { // "u-i, u-i, u-iiii!"
    for (const [i, at] of [0, 0.17, 0.34].entries()) {
      const d = i === 2 ? 0.55 : 0.16;
      const p = 1 + i * 0.16;
      vowel(v, at, d, 1.8, [[0, 300 * p], [0.05, 310 * p], [0.11, 520 * p], [d, 500 * p]], 360, [[0, 800], [0.05, 860], [0.11, 2350]]);
    }
  },
  na(v) { // "chíu chíu chíuuu"
    for (const [i, at] of [0, 0.16, 0.32].entries()) {
      const d = i === 2 ? 0.55 : 0.14;
      v.noise({ at, f: 4200, q: 1.5, g: 0.5, d: 0.035 });
      v.tone({ at: at + 0.02, w: 'triangle', lp: 5000, f: [[0, 1700], [0.05, 1450], [d, i === 2 ? 700 : 950]], g: 0.55, a: 0.006, hold: d * 0.5, d, fm: [22, i === 2 ? 70 : 20] });
    }
  },
  meo(v) { // growl, then "mrrrOOOW"
    v.tone({
      w: 'sawtooth', g: 1.2, d: 0.95, a: 0.04, hold: 0.6, rough: 60, am: [27, 0.45],
      f: [[0, 230], [0.3, 330], [0.5, 880], [0.72, 820], [0.95, 420]],
      bands: [[[[0, 300], [0.3, 380], [0.52, 1100], [0.95, 420]], 3, 1], [[[0, 1900], [0.5, 1750], [0.95, 850]], 5, 0.9]],
    });
  },
  vit(v) { // "quạc quạc quạc QUAAAC"
    for (let i = 0; i < 4; i++) quack(v, i * 0.12, 1 + i * 0.12, 1.8, 0.11);
    quack(v, 0.5, 1.7, 2.1, 0.45);
  },
  mon(v) { // stomach roar
    v.tone({
      w: 'sawtooth', g: 1.5, d: 1.05, a: 0.05, hold: 0.7, rough: 520, am: [21, 0.6],
      f: [[0, 58], [0.45, 96], [0.65, 150], [1.05, 62]],
      bands: [[[[0, 220], [0.65, 720], [1.05, 260]], 2, 1.7], [[[0, 700], [0.65, 1500], [1.05, 700]], 3, 1.3]],
    });
  },
  bot(v) { // boot jingle, lid rattling, done!
    for (const [i, f] of [587, 784, 988, 1175].entries()) v.tone({ at: i * 0.09, w: 'square', lp: 2600, f, g: 0.36, d: 0.085, hold: 0.05 });
    for (let i = 0; i < 6; i++) clack(v, 0.36 + i * 0.045, 1500 + (i % 2) * 500, 0.35);
    bell(v, 0.64, 2093, 0.55, 0.8);
  },
  ma(v) { // theremin giggle "hu hu hu huuu"
    for (let i = 0; i < 4; i++) {
      const p = 1 + i * 0.13;
      const d = i === 3 ? 0.6 : 0.12;
      v.tone({ at: i * 0.14, g: 0.55, a: 0.025, hold: d * 0.5, d, f: [[0, 430 * p], [0.06, 560 * p], [d, 470 * p]], fm: i === 3 ? [7, [[0, 30], [d, 170]]] : undefined });
      v.noise({ at: i * 0.14, f: 750 * p, q: 5, g: 0.6, a: 0.02, d });
    }
  },
  mi(v) { // crunch, crunch, and a very small war cry
    crackle(v, 0, 0.13, 5, 2600, 1.8);
    crackle(v, 0.2, 0.13, 5, 3000, 1.8);
    v.tone({ at: 0.36, f: [[0, 1500], [0.14, 2100], [0.5, 2500]], g: 0.4, a: 0.01, hold: 0.32, d: 0.52, fm: [15, 130] });
  },
};

/** The colour each character adds to the flourish of its skill. */
const SKILLS: Partial<Record<CharId, (v: Voice) => void>> = {
  li(v) { v.noise({ f: [[0, 700], [0.35, 1500]], q: 2, g: 2.6, a: 0.04, hold: 0.2, d: 0.42, am: [15, 0.9] }); }, // slippers spinning
  na(v) { for (const [i, n] of [10, 12, 14].entries()) bell(v, 0.05 + i * 0.05, degree(n), 0.4, 0.4); },
  meo(v) { for (let i = 0; i < 4; i++) v.noise({ at: i * 0.06, f: [[0, 1600], [0.05, 4200]], q: 2, g: 2.2, a: 0.01, d: 0.06 }); },
  vit(v) { for (let i = 0; i < 3; i++) quack(v, i * 0.1, 2.3 + i * 0.25, 2.8, 0.08); },
  mon(v) {
    v.noise({ type: 'highpass', f: [[0, 1800], [0.12, 4200]], g: 0.5, a: 0.03, d: 0.18 });
    v.tone({ w: 'sawtooth', lp: 700, f: [[0, 85], [0.12, 150], [0.28, 80]], g: 0.5, a: 0.02, hold: 0.1, d: 0.3, rough: 200 });
  },
  bot(v) {
    v.noise({ type: 'highpass', f: 2600, g: 0.24, a: 0.02, hold: 0.12, d: 0.34 });
    v.tone({ f: [[0, 900], [0.25, 1500]], g: 0.3, a: 0.05, hold: 0.1, d: 0.32, fm: [12, 40] });
  },
  ma(v) { v.tone({ w: 'triangle', lp: 1500, f: [[0, 620], [0.14, 210], [0.34, 420]], g: 0.48, a: 0.01, hold: 0.15, d: 0.36, fm: [17, 190] }); },
  mi(v) { crackle(v, 0, 0.3, 9, 4200, 2.4); },
};

// ---------------------------------------------------------------- sound design

interface Params {
  k?: number; // knockback
  char?: CharId;
  heavy?: boolean;
  kind?: number; // item
  late?: number; // seconds to wait
  shot?: ShotKind;
  left?: number; // bomb: 1 just picked up, 0 about to blow
  wind?: boolean;
}

const PICKS: Record<number, (v: Voice) => void> = {
  [TEA](v) { // slurp through a wide straw, two pearls
    v.noise({ f: [[0, 480], [0.3, 1900]], q: 6, g: 3.6, a: 0.04, hold: 0.18, d: 0.32, am: [27, 0.85] });
    v.tone({ f: [[0, 240], [0.3, 520]], g: 0.45, a: 0.04, hold: 0.15, d: 0.31, am: [27, 0.8] });
    pop(v, 0.33, 300, 1);
    pop(v, 0.43, 380, 0.9);
  },
  [CHILI](v) { // hot pan, kettle starting to whistle
    v.noise({ type: 'highpass', f: [[0, 2600], [0.5, 5200]], g: 0.32, a: 0.01, hold: 0.2, d: 0.55, am: [41, 0.6] });
    crackle(v, 0.03, 0.42, 6, 2900, 0.9);
    v.tone({ at: 0.12, f: [[0, 700], [0.38, 1650]], g: 0.36, a: 0.12, hold: 0.12, d: 0.42, fm: [17, 60] });
  },
  [BUN](v) { // three pumps of air, then stretched dough
    for (let i = 0; i < 3; i++) {
      const p = 1 + i * 0.32;
      v.noise({ at: i * 0.12, f: [[0, 500 * p], [0.09, 1100 * p]], q: 2, g: 0.8, a: 0.03, d: 0.11 });
      v.tone({ at: i * 0.12, w: 'triangle', lp: 1800, f: [[0, 170 * p], [0.1, 260 * p]], g: 0.6, a: 0.02, hold: 0.05, d: 0.12 });
    }
    v.tone({ at: 0.36, w: 'triangle', lp: 2200, f: [[0, 330], [0.16, 620], [0.24, 560]], g: 0.5, a: 0.02, hold: 0.1, d: 0.26, fm: [21, 60] });
  },
  [HAMMER](v) { // hard candy: clink, clink
    bell(v, 0, 1480, 0.5, 0.3);
    bell(v, 0.09, 1976, 0.5, 0.45);
    clack(v, 0, 900, 0.4);
  },
  [MIX](v) { // head spinning
    v.tone({ f: [[0, 420], [0.25, 900], [0.55, 330]], g: 0.3, a: 0.02, hold: 0.3, d: 0.58, fm: [7, 380] });
    v.tone({ f: [[0, 630], [0.25, 500], [0.55, 760]], g: 0.24, a: 0.02, hold: 0.3, d: 0.58, fm: [6, 420] });
    for (let i = 0; i < 4; i++) pop(v, i * 0.13, 300 + Math.random() * 500, 0.35);
  },
  [MASK](v) { // opera gong, sliding up
    v.tone({ f: [[0, 520], [0.18, 640]], g: 0.65, d: 0.5, fm: [5, 15] });
    v.tone({ f: [[0, 806], [0.18, 990]], g: 0.25, d: 0.35 });
    cac(v, 0, 0.4);
  },
  [BOMB](v) { // fuse, "uh-oh"
    v.noise({ type: 'highpass', f: 3800, g: 0.28, a: 0.02, hold: 0.35, d: 0.55, am: [33, 0.7] });
    vowel(v, 0.06, 0.14, 1.6, [[0, 420], [0.14, 400]], 480, 1000);
    vowel(v, 0.25, 0.26, 1.6, [[0, 330], [0.26, 285]], 450, 850);
  },
  [KNIFE](v) { clack(v, 0, 2100, 0.6); },
  [TICKET](v) { // punched: ka-chik
    clack(v, 0, 1200, 0.7);
    v.noise({ at: 0.07, f: 3600, q: 1.5, g: 0.9, d: 0.03 });
    clack(v, 0.075, 1900, 0.6);
  },
  [LIXI](v) { // envelope, then coins
    for (let i = 0; i < 3; i++) v.noise({ at: i * 0.05, f: 3000 + i * 700, q: 1, g: 0.55, a: 0.012, d: 0.06 });
    for (let i = 0; i < 6; i++) bell(v, 0.16 + i * 0.05 + Math.random() * 0.02, 2100 + Math.random() * 1300, 0.42, 0.22);
  },
  [BAND](v) { // stretch... twang
    v.tone({ w: 'triangle', lp: 1500, f: [[0, 160], [0.16, 420]], g: 0.5, a: 0.03, hold: 0.08, d: 0.18, fm: [38, 50] });
    v.pluck({ at: 0.18, f: 160, g: 0.8, d: 0.45 });
    boing(v, 0.18, 210, 0.5, 0.4);
  },
  [LEMON](v) { // squeeze, fizz, shrink
    v.noise({ f: [[0, 700], [0.12, 2600]], q: 3, g: 1.2, a: 0.02, d: 0.14 });
    v.noise({ at: 0.1, type: 'highpass', f: 4800, g: 0.3, a: 0.02, hold: 0.15, d: 0.42, am: [47, 0.7] });
    v.tone({ at: 0.1, f: [[0, 420], [0.3, 1900]], g: 0.34, a: 0.01, hold: 0.15, d: 0.32 });
  },
  [SPEAKER](v) { // feedback, "a-lô!"
    v.tone({ f: [[0, 1500], [0.2, 1720]], g: 0.22, a: 0.14, d: 0.24 });
    v.tone({ f: [[0, 150], [0.05, 80]], g: 0.7, d: 0.08 });
    vowel(v, 0.24, 0.12, 1.5, 300, 850, 1300);
    vowel(v, 0.38, 0.3, 1.7, [[0, 380], [0.3, 350]], [[0, 520], [0.3, 430]], [[0, 1000], [0.3, 800]]);
  },
  [OIL](v) { // drip, drop, into the pan
    pop(v, 0, 520, 1.1);
    pop(v, 0.11, 400, 1.1);
    pop(v, 0.23, 300, 1.2);
    v.noise({ at: 0.25, type: 'highpass', f: 3200, g: 0.28, a: 0.03, hold: 0.1, d: 0.35, am: [39, 0.6] });
  },
  [MAGNET](v) { // hum, then everything sticks to it
    v.tone({ w: 'sawtooth', lp: 700, f: [[0, 98], [0.3, 147]], g: 0.75, a: 0.05, hold: 0.22, d: 0.42, am: [30, 0.5] });
    for (let i = 0; i < 3; i++) bell(v, 0.2 + i * 0.06, 900 + i * 330, 0.3, 0.14);
  },
  [TAPE](v) { // cassette in, play pressed, motor
    clack(v, 0, 800, 0.8);
    v.noise({ at: 0.02, type: 'lowpass', f: 1500, g: 0.6, d: 0.04 });
    clack(v, 0.13, 1300, 0.9);
    v.tone({ at: 0.17, w: 'triangle', lp: 2400, f: [[0, 180], [0.25, 1100]], g: 0.52, a: 0.02, hold: 0.15, d: 0.28, fm: [30, 50] });
  },
  [VINYL](v) { // wicka-wicka
    const s: Curve = [[0, 500], [0.06, 2400], [0.13, 600], [0.19, 2900], [0.24, 900], [0.42, 260]];
    v.noise({ f: s, q: 3, g: 1.8, a: 0.01, hold: 0.24, d: 0.42 });
    v.tone({ w: 'sawtooth', lp: 1800, f: s.map(([t, f]) => [t, f * 0.28] as const), g: 0.35, a: 0.01, hold: 0.24, d: 0.42 });
  },
  [ROOSTER](v) { for (let i = 0; i < 4; i++) v.noise({ at: i * 0.05, f: 1100 + i * 150, q: 1.2, g: 1.6, a: 0.015, d: 0.05 }); }, // flapping
  [MIRROR](v) {
    for (const [i, n] of [10, 13, 15].entries()) bell(v, i * 0.07, degree(n), 0.4, 0.5);
    v.noise({ f: [[0, 3000], [0.25, 6500]], q: 3, g: 0.4, a: 0.08, d: 0.3 });
  },
  [MARBLES](v) { // spilled, faster and faster
    let at = 0;
    for (let i = 0; i < 9; i++) {
      v.tone({ at, f: 2100 + Math.random() * 1700, g: 0.8 - i * 0.04, d: 0.06 });
      at += 0.085 * 0.82 ** i;
    }
  },
};

/** A tape running at full speed: chirps rising (dir 1) or falling (-1), and a clunk to stop. */
function rewind(v: Voice, dir: number): void {
  const from = dir > 0 ? 420 : 2100;
  const to = dir > 0 ? 2100 : 420;
  v.tone({ w: 'triangle', lp: 4200, f: [[0, from], [0.42, to]], g: 0.45, a: 0.02, hold: 0.32, d: 0.45, fm: [19, 480], am: [38, 0.6] });
  v.noise({ f: [[0, from * 1.3], [0.42, to * 1.3]], q: 2.5, g: 1, a: 0.05, hold: 0.25, d: 0.45, am: [19, 0.6] });
  clack(v, 0.46, 900, 0.7);
}

/** Small characters shoot with a higher "thoop". */
const SHOOT_PITCH: Partial<Record<CharId, number>> = { li: 0.9, na: 1.35, meo: 1.1, vit: 0.8, mon: 0.6, bot: 0.7, ma: 1.2, mi: 1.5 };

const SOUNDS = {
  hit(v, { k = 0 }) {
    if (k <= 0) { // armour: a punched pillow
      v.tone({ f: [[0, 230], [0.07, 120]], g: 0.6, d: 0.1 });
      v.noise({ type: 'lowpass', f: 600, g: 0.5, d: 0.06 });
      return;
    }
    const u = clamp((k - 3.5) / 24, 0, 1);
    const f = 430 * 0.24 ** u;
    const d = lerp(0.11, 0.4, u);
    // Rubber: the pitch drops, then springs back a little.
    v.tone({ f: [[0, f * 2.4], [0.02 + 0.02 * u, f], [d * 0.5, f * 1.14], [d, f * 0.85]], g: lerp(0.6, 0.9, u), d });
    v.tone({ w: 'triangle', f: [[0, f * 3.4], [0.03, f * 2.3]], g: 0.28, d: 0.05 + 0.05 * u });
    v.noise({ f: [[0, 2600], [0.03, 900]], q: 1.2, g: 0.45, d: 0.035 + 0.03 * u });
    if (u > 0.28) boing(v, 0.035, f * 1.8, 0.4 * u, 0.22 + 0.3 * u);
    if (u > 0.6) {
      lids(v, 0.03, 0.16 * u, 0.4);
      v.noise({ at: 0.01, type: 'lowpass', f: [[0, 2200], [0.3, 250]], g: 0.4 * u, d: 0.32 });
    }
  },
  yelp(v, { char = 'li' }) { (YELPS[char] ?? YELPS[STAND_IN[char]!]!)(v, false); },
  shout(v, { char = 'li' }) { (SHOUTS[char] ?? SHOUTS[STAND_IN[char]!]!)(v); },
  wail(v, { char = 'li' }) { (YELPS[char] ?? YELPS[STAND_IN[char]!]!)(v, true); },
  swing(v, { heavy }) {
    if (heavy) {
      v.noise({ f: [[0, 260], [0.1, 950], [0.24, 320]], q: 1.5, g: 1, a: 0.05, d: 0.25 });
      v.tone({ f: [[0, 120], [0.1, 240], [0.22, 130]], g: 0.2, a: 0.04, d: 0.22 });
    } else {
      v.noise({ f: [[0, 750], [0.05, 1800], [0.12, 850]], q: 1.4, g: 1, a: 0.025, d: 0.13 });
    }
  },
  jump(v) {
    v.tone({ f: [[0, 250], [0.1, 560]], g: 0.6, d: 0.13, a: 0.004 });
  },
  airjump(v) {
    v.tone({ f: [[0, 380], [0.05, 640], [0.06, 520], [0.14, 960]], g: 0.5, d: 0.16, a: 0.004 });
    v.noise({ f: [[0, 900], [0.1, 420]], g: 0.4, d: 0.1 });
  },
  dodge(v) {
    v.noise({ f: [[0, 900], [0.05, 2600], [0.13, 1300]], q: 1.8, g: 1, a: 0.012, d: 0.14 });
    v.tone({ f: [[0, 1050], [0.09, 520]], g: 0.18, d: 0.1 });
  },
  land(v) {
    v.tone({ f: [[0, 190], [0.06, 95]], g: 0.7, d: 0.09 });
    v.noise({ type: 'lowpass', f: 900, g: 0.25, d: 0.04 });
  },
  slam(v) {
    v.tone({ f: [[0, 210], [0.06, 82], [0.36, 58]], g: 1, d: 0.38 });
    v.noise({ type: 'lowpass', f: [[0, 1500], [0.22, 220]], g: 0.8, d: 0.24 });
    lids(v, 0.05, 0.1, 0.3);
  },
  bounce(v) {
    v.tone({ f: [[0, 260], [0.03, 130]], g: 0.4, d: 0.06 });
    boing(v, 0.01, 230, 0.7, 0.42);
  },
  crateland(v) {
    v.tone({ w: 'triangle', f: [[0, 300], [0.05, 170]], g: 0.9, d: 0.12, lp: 1200 });
    v.noise({ type: 'lowpass', f: 1300, g: 0.5, d: 0.05 });
    clack(v, 0.07, 1500, 0.35);
    clack(v, 0.12, 1900, 0.22);
  },
  crate(v) {
    v.noise({ f: 1100, q: 1, g: 0.9, d: 0.05 });
    // Dice tumble, slowing down, then the tada.
    let at = 0.02;
    for (let i = 0; i < 8; i++) {
      clack(v, at, 1500 + Math.random() * 1500, 0.5 - i * 0.03);
      at += 0.02 + i * 0.006 + Math.random() * 0.01;
    }
    for (const [i, n] of [5, 7, 9, 10].entries()) {
      v.pluck({ at: at + i * 0.055, f: degree(n), g: 0.5, d: i === 3 ? 0.6 : 0.4 });
    }
    bell(v, at + 0.165, degree(15), 0.2, 0.55);
    xeng(v, at + 0.165, 0.25);
  },
  poof(v) {
    v.noise({ f: [[0, 1300], [0.24, 350]], q: 0.8, g: 0.9, a: 0.012, d: 0.26 });
    v.tone({ f: [[0, 620], [0.2, 220]], g: 0.25, d: 0.2 });
  },
  pick(v, { kind = -1 }) {
    const f = PICKS[kind];
    if (f) f(v);
    else pop(v, 0, 420, 0.7);
  },
  boom(v) {
    v.tone({ f: [[0, 230], [0.08, 80], [0.5, 46]], g: 1, d: 0.55 });
    v.noise({ type: 'lowpass', f: [[0, 3200], [0.12, 900], [0.45, 200]], g: 1, d: 0.5 });
    v.tone({ at: 0.03, f: [[0, 420], [0.12, 130], [0.2, 210]], g: 0.5, d: 0.24, fm: [26, 260] });
    for (let i = 0; i < 4; i++) { // bits of durian landing
      v.noise({ at: 0.16 + i * 0.075 + Math.random() * 0.03, f: [[0, 1500 - i * 220], [0.05, 500]], q: 2.2, g: 0.8 - i * 0.13, d: 0.06 });
    }
  },
  splat(v) {
    v.tone({ f: [[0, 560], [0.05, 190], [0.1, 270]], g: 0.6, d: 0.12 });
    v.noise({ f: [[0, 1900], [0.08, 500]], q: 1.3, g: 0.9, d: 0.1 });
  },
  shoot(v, { char = 'li' }) {
    const p = SHOOT_PITCH[char] ?? 1;
    v.tone({ f: [[0, 820 * p], [0.11, 290 * p]], g: 0.65, d: 0.14 });
    v.noise({ f: [[0, 1500 * p], [0.1, 600 * p]], q: 1.2, g: 0.6, d: 0.1 });
  },
  ko(v) {
    // Slide whistle, going down, down, pop.
    v.tone({ f: [[0, 1150], [0.07, 1480], [0.72, 270]], g: 0.65, a: 0.015, hold: 0.45, d: 0.76, fm: [9, [[0, 15], [0.7, 85]]] });
    v.noise({ f: [[0, 1480], [0.72, 400]], q: 7, g: 0.5, a: 0.02, hold: 0.4, d: 0.74 });
    pop(v, 0.77, 330, 1);
    v.tone({ at: 0.77, f: [[0, 210], [0.12, 85]], g: 0.8, d: 0.18 });
    xeng(v, 0.78, 0.25, 0.3);
  },
  respawn(v) {
    for (const [i, n] of [5, 7, 8, 10].entries()) bell(v, i * 0.06, degree(n), 0.35, 0.35);
    v.noise({ f: [[0, 1800], [0.3, 5200]], q: 2, g: 0.3, a: 0.1, d: 0.36 });
  },
  go(v) {
    tung(v, 0, 0.9);
    tung(v, 0.13, 0.9);
    cac(v, 0.195, 0.35);
    xeng(v, 0.26, 0.45, 0.4);
    tung(v, 0.26, 1);
    for (const [i, n] of [5, 8, 10].entries()) v.pluck({ at: 0.26 + i * 0.03, f: degree(n), g: 0.55, d: 0.7 });
  },
  over(v, { late = 0 }) {
    // Kazoo and toy piano: A B D, G, E G A~
    const tune: [at: number, n: number, d: number][] = [
      [0, 3, 0.11], [0.12, 4, 0.11], [0.24, 5, 0.17], [0.42, 7, 0.17], [0.6, 6, 0.11], [0.72, 7, 0.11], [0.84, 8, 0.75],
    ];
    for (const [at, n, d] of tune) {
      const f = degree(n);
      v.tone({
        at: late + at, w: 'reed', f, g: 0.55, a: 0.012, hold: d * 0.7, d: d + 0.05,
        bands: [[950, 1.5, 1], [2300, 2.5, 0.6]], fm: d > 0.5 ? [6.5, [[0, 8], [d, 45]]] : undefined,
      });
      v.pluck({ at: late + at, f: f * 2, g: 0.35, d: d + 0.3 });
    }
    v.pluck({ at: late + 0.84, f: degree(5), g: 0.4, d: 1 });
    for (const at of [0, 0.24, 0.42, 0.84]) tung(v, late + at, 0.7);
    for (const at of [0.6, 0.66, 0.72, 0.78]) cac(v, late + at, 0.3);
    xeng(v, late + 0.84, 0.4, 0.5);
  },
  skill(v, { char = 'li' }) {
    v.noise({ f: [[0, 600], [0.16, 2800]], q: 1.8, g: 0.7, a: 0.06, d: 0.2 });
    for (const [i, n] of [5, 8].entries()) v.pluck({ at: i * 0.06, f: degree(n), g: 0.5, d: 0.35 });
    (SKILLS[char] ?? SKILLS[STAND_IN[char]!]!)(v);
  },
  ult(v) { // everything holds its breath for 0.7 s, then lets go
    v.noise({ f: [[0, 260], [0.66, 4200]], q: 1.6, g: 1, a: 0.5, hold: 0.12, d: 0.72 });
    v.tone({ w: 'triangle', lp: 1800, f: [[0, 98], [0.66, 392]], g: 0.6, a: 0.45, hold: 0.18, d: 0.72, fm: [[[0, 5], [0.66, 19]], 90] });
    for (let i = 0; i < 7; i++) cac(v, 0.62 * (1 - (1 - i / 7) ** 1.7), 0.1 + i * 0.04);
    tung(v, 0, 0.8);
    tung(v, 0.7, 1);
    xeng(v, 0.7, 0.6, 0.6);
  },
  burst(v, { shot }) {
    if (shot === 'firework' || shot === 'mine') {
      const big = shot === 'firework';
      v.tone({ f: [[0, big ? 190 : 300], [0.07, big ? 75 : 120]], g: 0.9, d: big ? 0.28 : 0.16 });
      v.noise({ type: 'lowpass', f: [[0, 3000], [0.15, 500]], g: 0.7, d: 0.2 });
      crackle(v, 0.07, big ? 0.4 : 0.15, big ? 9 : 4, 4200, 0.9);
      for (let i = 0; i < (big ? 4 : 2); i++) bell(v, 0.04 + i * 0.06, degree(10 + Math.floor(Math.random() * 6)), 0.22, 0.35);
      return;
    }
    // Meteor and giant bread: the whole stage feels it.
    v.tone({ f: [[0, 190], [0.1, 62], [0.75, 38]], g: 1, d: 0.85 });
    v.tone({ w: 'triangle', f: [[0, 420], [0.09, 130]], g: 0.5, d: 0.16 });
    v.noise({ type: 'lowpass', f: [[0, 4200], [0.18, 1000], [0.7, 160]], g: 1, d: 0.8 });
    if (shot === 'bigbread') {
      crackle(v, 0, 0.5, 14, 2600, 1.7);
      v.tone({ at: 0.5, f: [[0, 1500], [0.08, 2500]], g: 0.25, d: 0.12 });
    } else {
      for (let i = 0; i < 6; i++) clack(v, 0.12 + i * 0.07 + Math.random() * 0.03, 500 + Math.random() * 500, 0.35 - i * 0.04);
      boing(v, 0.1, 120, 0.4, 0.5);
    }
  },
  tick(v, { left = 1 }) {
    const f = lerp(2300, 1050, left);
    v.tone({ w: 'triangle', f, g: 0.8, d: 0.05 });
    if (left < 0.36) v.tone({ at: 0.07, w: 'triangle', f: f * 1.26, g: 0.7, d: 0.05 });
  },
  pass(v) { // hot potato
    v.tone({ f: [[0, 330], [0.09, 900], [0.2, 420]], g: 0.6, a: 0.01, hold: 0.1, d: 0.22 });
    boing(v, 0.12, 300, 0.4, 0.22);
  },
  cut(v) { // steel, then sponge
    for (const [i, f] of [2350, 3170, 4420].entries()) v.tone({ f: [[0, f * 0.94], [0.1, f]], g: 0.3 - i * 0.07, a: 0.04, d: 0.55 - i * 0.1 });
    v.noise({ type: 'highpass', f: [[0, 2500], [0.12, 6000]], g: 0.4, a: 0.06, d: 0.18 });
    v.tone({ at: 0.13, f: [[0, 200], [0.08, 70]], g: 1, d: 0.3 });
    v.noise({ at: 0.13, type: 'lowpass', f: [[0, 1700], [0.2, 300]], g: 0.8, d: 0.24 });
  },
  join(v) {
    v.noise({ f: [[0, 350], [0.14, 1100], [0.3, 450]], q: 3, g: 1.8, a: 0.05, hold: 0.1, d: 0.32, am: [23, 0.7] });
    v.tone({ f: [[0, 130], [0.2, 260]], g: 0.6, a: 0.04, hold: 0.1, d: 0.24, am: [23, 0.6] });
    pop(v, 0.27, 260, 1);
  },
  map(v) {
    v.noise({ f: [[0, 400], [0.45, 5000], [1, 900]], q: 2, g: 0.9, a: 0.3, hold: 0.2, d: 1.05 });
    for (let i = 0; i < 8; i++) bell(v, 0.05 + i * 0.075, degree(5 + i + (i % 2) * 2), 0.26, 0.45);
  },
  swap(v) { rewind(v, 1); },
  warn(v, { wind }) {
    if (wind) {
      v.noise({ f: [[0, 260], [0.9, 950], [1.6, 500]], q: 2.2, g: 2, a: 0.8, hold: 0.25, d: 1.65, am: [2.7, 0.4] });
      v.tone({ at: 0.3, f: [[0, 480], [0.6, 830], [1.2, 560]], g: 0.14, a: 0.4, hold: 0.2, d: 1.25, fm: [4, 60] });
      return;
    }
    // "Ụm bò", far away, with the herd under it.
    v.tone({
      w: 'sawtooth', g: 1.5, a: 0.14, hold: 0.55, d: 1.15, rough: 40, f: [[0, 118], [0.3, 168], [0.7, 156], [1.15, 104]],
      bands: [[[[0, 260], [0.35, 560], [1.15, 320]], 2.5, 1.6], [[[0, 700], [0.35, 1050], [1.15, 750]], 4, 0.8]],
    });
    for (let i = 0; i < 9; i++) v.tone({ at: 0.35 + i * 0.125 + (i % 3) * 0.02, f: [[0, 120], [0.05, 58]], g: 0.25 + i * 0.05, d: 0.1 });
  },
  crow(v) { // "ò ó o oooo", cracking at the top
    const say = (at: number, d: number, f: Curve) => vowel(v, at, d, 1.7, f, [[0, 520], [d, 640]], [[0, 1050], [d, 1500]]);
    say(0, 0.13, [[0, 430], [0.13, 520]]);
    say(0.15, 0.13, [[0, 560], [0.13, 640]]);
    say(0.3, 0.17, [[0, 600], [0.08, 780], [0.17, 740]]);
    v.tone({
      at: 0.5, w: 'reed', g: 1.7, a: 0.015, hold: 0.42, d: 0.75, rough: 60, fm: [13, [[0, 15], [0.7, 110]]],
      f: [[0, 760], [0.08, 980], [0.35, 900], [0.75, 420]],
      bands: [[[[0, 800], [0.75, 560]], 3, 1], [[[0, 1800], [0.75, 1000]], 5, 1.2]],
    });
  },
  reflect(v) {
    bell(v, 0, 2637, 0.5, 0.4);
    bell(v, 0.03, 3520, 0.3, 0.3);
    v.tone({ f: [[0, 700], [0.08, 1700]], g: 0.3, d: 0.1 });
  },
  // Grains repeated for as long as a long attack lasts, see LAYERS.
  steam(v) {
    v.noise({ type: 'highpass', f: 2200, g: 0.32, a: 0.12, hold: 0.12, d: 0.42 });
    v.noise({ f: [[0, 500], [0.3, 800]], q: 1.2, g: 1, a: 0.12, hold: 0.12, d: 0.42 });
    v.tone({ w: 'triangle', lp: 900, f: 176 + Math.random() * 14, g: 0.35, a: 0.1, hold: 0.12, d: 0.4, fm: [27, 70] });
  },
  roll(v) {
    v.noise({ type: 'lowpass', f: 420, g: 1.4, a: 0.06, hold: 0.1, d: 0.3 });
    v.tone({ f: [[0, 66], [0.08, 88], [0.26, 60]], g: 0.8, a: 0.04, hold: 0.08, d: 0.28 });
    clack(v, 0.05, 420 + Math.random() * 160, 0.3);
  },
  flock(v) {
    quack(v, 0, 0.9 + Math.random() * 0.9, 2, 0.1 + Math.random() * 0.06);
    v.noise({ f: 1500, q: 1, g: 0.3, a: 0.01, d: 0.05 });
  },
  hooves(v) {
    for (const [i, at] of [0, 0.09, 0.2].entries()) {
      v.tone({ at, f: [[0, 190 - i * 20], [0.06, 72]], g: 0.9, d: 0.12 });
      v.noise({ at, f: 900, q: 1, g: 0.6, d: 0.035 });
    }
  },
  move(v) {
    clack(v, 0, 1050, 0.6);
  },
  click(v) {
    pop(v, 0, 380, 0.7);
    v.pluck({ at: 0.03, f: degree(8), g: 0.35, d: 0.25 });
  },
  start(v) {
    for (let i = 0; i < 6; i++) v.pluck({ at: i * 0.045, f: degree(5 + i), g: 0.4, d: 0.5 });
    tung(v, 0, 0.8);
    cac(v, 0.135, 0.3);
    tung(v, 0.27, 0.9);
    xeng(v, 0.27, 0.3, 0.3);
  },
} satisfies Record<string, (v: Voice, p: Params) => void>;

type SoundName = keyof typeof SOUNDS;

/** [gain, priority]. Gains were set from measured loudness: see dev/audio.html. */
const LEVELS: Record<SoundName, readonly [number, number]> = {
  hit: [0.6, 2], yelp: [0.4, 2], wail: [0.45, 3], swing: [0.5, 0], jump: [0.31, 0], airjump: [0.36, 0],
  dodge: [0.52, 0], land: [0.33, 0], slam: [0.56, 2], bounce: [0.4, 1], crateland: [0.53, 1], crate: [0.57, 2],
  poof: [0.44, 0], pick: [0.4, 2], boom: [0.58, 3], splat: [0.5, 1], shoot: [0.44, 1], ko: [0.37, 3],
  respawn: [0.37, 1], go: [0.5, 3], over: [0.64, 3], move: [0.57, 1], click: [0.58, 2], start: [0.5, 3],
  skill: [0.4, 2], ult: [0.4, 3], shout: [0.4, 3], burst: [0.46, 3], tick: [0.42, 2], pass: [0.28, 2], cut: [0.46, 3],
  join: [0.37, 2], map: [0.34, 3], swap: [0.4, 3], warn: [0.34, 3], crow: [0.4, 3], reflect: [0.32, 2],
  steam: [0.26, 1], roll: [0.26, 1], flock: [0.36, 1], hooves: [0.42, 1],
};

/** Attacks that last: while one is on stage its grain is repeated every so many seconds. */
const LAYERS: readonly (readonly [ShotKind, SoundName, number])[] = [
  ['beam', 'steam', 0.2], ['bigluffa', 'roll', 0.17], ['duck', 'flock', 0.11], ['buffalo', 'hooves', 0.33],
];

// ---------------------------------------------------------------- mixer

const MAX_VOICES = 24;
const HARD_HIT = 11; // knockback from which the victim cries out

export class Mixer {
  readonly voices: Voice[] = [];
  private readonly ctx: BaseAudioContext;
  private readonly kit: Kit;
  private readonly dest: AudioNode;
  private readonly last = new Map<string, number>();
  private readonly due = LAYERS.map(() => 0);

  constructor(ctx: BaseAudioContext, kit: Kit, dest: AudioNode) {
    this.ctx = ctx;
    this.kit = kit;
    this.dest = dest;
  }

  events(ev: readonly Ev[], s: State): void {
    const char = (i: number) => s.fighters[i]?.char;
    let top: Extract<Ev, { t: 'hit' }> | null = null;
    for (const e of ev) {
      switch (e.t) {
        case 'hit':
          if (!top || e.k > top.k) top = e;
          if (e.k >= HARD_HIT) this.play('yelp', e.x, { char: char(e.to) }, e.to, 0.35);
          break;
        case 'ko':
          this.play('ko', e.x);
          this.play('wail', e.x, { char: char(e.who) }, e.who);
          break;
        case 'swing': this.play('swing', e.x, { heavy: e.heavy }, e.who); break;
        case 'shoot': this.play('shoot', e.x, { char: char(e.who) }, e.who); break;
        case 'pick': this.play('pick', e.x, { kind: e.kind }); break;
        case 'go': this.play('go'); break;
        // The last KO falls in the same tick: let the whistle finish first.
        case 'over': this.play('over', 0, { late: ev.some((o) => o.t === 'ko') ? 0.75 : 0 }); break;
        case 'skill': this.play('skill', e.x, { char: e.char }, e.who); break;
        case 'ult':
          this.play('ult', e.x);
          this.play('shout', e.x, { char: e.char }, e.who);
          break;
        case 'burst': this.play('burst', e.x, { shot: e.kind }); break;
        case 'tick': this.play('tick', e.x, { left: (s.fighters[e.who]?.bombT ?? 0) / BOMB_TICKS }, e.who); break;
        case 'warn': this.play('warn', -700 * e.dir, { wind: e.what === 'wind' }); break;
        case 'map': case 'cut': case 'join': case 'swap': this.play(e.t); break;
        case 'counter': case 'morph': case 'charm': case 'freeze': case 'thaw': case 'emote': case 'switch': case 'heal': case 'arrive': break; // sounds to come
        default: this.play(e.t, e.x, {}, 'who' in e ? e.who : 0);
      }
    }
    if (top) this.play('hit', top.x, { k: top.k });
  }

  /** Called every frame: keeps the rumble of long attacks going. */
  layers(s: State): void {
    const t = this.ctx.currentTime;
    for (let i = 0; i < LAYERS.length; i++) {
      if (t < this.due[i]!) continue;
      const [kind, name, every] = LAYERS[i]!;
      for (let n = 0; n < s.shots.length; n++) {
        const o = s.shots[n]!;
        if (o.kind !== kind || o.age < 0) continue;
        this.due[i] = t + every * (0.92 + Math.random() * 0.16);
        this.play(name, o.x);
        break;
      }
    }
  }

  /** `id` separates sources that may sound together; the same sound and id within `gap` seconds is merged. */
  play(name: SoundName, x = 0, p: Params = {}, id = 0, gap = 0.03): void {
    const t = this.ctx.currentTime;
    const key = name + id;
    if (t - (this.last.get(key) ?? -9) < gap) return;
    const [gain, prio] = LEVELS[name];
    if (this.voices.length >= MAX_VOICES && !this.makeRoom(prio, t)) return;
    this.last.set(key, t);
    const v = new Voice(this.ctx, this.kit, this.dest, t, gain, clamp(x / 1000, -1, 1) * 0.55);
    v.prio = prio;
    v.pitch = 1 + (Math.random() - 0.5) * 0.07;
    v.onFree = this.drop;
    this.voices.push(v);
    SOUNDS[name](v, p);
  }

  private makeRoom(prio: number, now: number): boolean {
    // Least important first, then the oldest (voices are in order of age).
    let victim = this.voices[0]!;
    for (const v of this.voices) if (v.prio < victim.prio) victim = v;
    if (victim.prio > prio) return false;
    victim.steal(now);
    this.drop(victim);
    return true;
  }

  private readonly drop = (v: Voice): void => {
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
  };
}

/** Compressor, then a soft clipper that no peak can get past. Returns the input. */
export function buildMaster(ctx: BaseAudioContext, dest: AudioNode): GainNode {
  const input = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15;
  comp.knee.value = 10;
  comp.ratio.value = 5;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  const trim = ctx.createGain();
  trim.gain.value = 0.5; // the curve below covers inputs up to 2
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 512 - 1) * 2;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.65 ? a : 0.65 + 0.25 * Math.tanh((a - 0.65) / 0.25));
  }
  clip.curve = curve;
  input.connect(comp).connect(trim).connect(clip).connect(dest);
  return input;
}

// ---------------------------------------------------------------- music

type Lead = 'string' | 'flute' | 'bau' | 'box' | 'horn';
export interface Part {
  lead: string; // scale degrees in eighths, 0-9 a-f, '.' rests
  chords: string; // one letter per bar, see Song.harmony
  drum: string; // sixteenths, see DRUMS
  by?: Lead; // instrument, when it is not the song's own
}
export interface Song {
  bpm: number;
  scale: readonly number[]; // semitones above D
  groove: readonly number[]; // delay of each sixteenth of a beat, in sixteenths
  harmony: Readonly<Record<string, readonly [root: number, fifth: number, a: number, b: number]>>; // degrees
  lead: Lead;
  mix: readonly [lead: number, bass: number, comp: number, drum: number];
  bass: string; // eighths: root, fifth, octave
  long: boolean; // sustained bass and broken chords, or short ones
  comp: string; // eighths: chord hits
  parts: Part[]; // four bars of 4/4 each
}
export type SongName = 'menu' | 'fight' | 'sunset' | 'night' | 'party';

const DRUM_A = 'T..cT.c.t.T.c.c. T..cT.c.T.T.c... T..cT.c.t.T.c.c. T.T.c.ccT.T.x...';
const DRUM_B = 'T.....c.T.....c. T.....c.T..tT.c. T.....c.T.....c. T.c.T.c.T.T.cccc';
const DRUM_C = 'x..cc.c.T..cc.c. x..cc.c.T.T.c.c. x..cc.c.T..cc.c. T.TTc.c.T.TTx.cc';
const WARM_A = 't.b.w.b.t.bbw.b. t.b.w.b.t.t.w.b. t.b.w.b.t.bbw.b. t.b.w.bbt.t.w.ww';
const WARM_B = 'T.b.w.bbt.b.w.b. T.b.w.b.t.b.w.bb T.b.w.bbt.b.w.b. T.w.b.w.T.t.w.x.';
const MOON_A = 'k.h.c.h.k.khc.h. k.h.c.h.k.k.c.hh k.h.c.h.k.khc.h. k.h.c.hhk.k.c.w.';
const MOON_B = 'k..hk..hk.h.c.h. k..hk..hk.h.c.hh k..hk..hk.h.c.h. k.k.c.k.t.t.t.x.';
const QUAY_A = 'K.h.S.h.K.h.S.hh K.h.S.h.K.hhS.h. K.h.S.h.K.h.S.hh K.h.S.h.K.S.e...';
const QUAY_B = 'K.h.K.h.K.h.K.h. K.h.K.h.K.h.K.hh K.h.S.h.K.h.S.h. S.S.S.S.SSSSe...';

const BAC: Song['harmony'] = { D: [0, 3, 3, 5], E: [1, 4, 2, 4], G: [2, 5, 4, 5], A: [3, 6, 3, 6] };

export const SONGS: Record<SongName, Song> = {
  // Lion dance on a cake: điệu bắc, đàn tranh.
  fight: {
    bpm: 124, scale: SCALE, groove: [0, 0.16, 0, 0.16], harmony: BAC, lead: 'string', mix: [0.5, 0.34, 0.14, 0.62],
    bass: 'r..r.f.o', long: false, comp: '..h..hh.',
    parts: [
      { lead: '5.43.45. 7.65.53. 3.45.67. 6.5.3...', chords: 'DGDA', drum: DRUM_A },
      { lead: '5.43.45. 7.65.5.3 8.76.75. 6.4.5...', chords: 'DGAD', drum: DRUM_A },
      { lead: '0.23.2.. 3.45.4.. 5.67.65. 3.4.3...', chords: 'GEGA', drum: DRUM_B },
      { lead: '7.87.65. 6.76.53. 5.43.45. 6.4.5...', chords: 'GEDD', drum: DRUM_A },
      { lead: '..5..5.6 ..7..7.6 ..5..4.3 34567..8', chords: 'DGEA', drum: DRUM_C },
      { lead: '5...5.65 3......4 5...7.65 8.......', chords: 'DEGA', drum: DRUM_B },
      { lead: 'a.8.7.8. 9.87.6.. 7.65.67. 8.7.5...', chords: 'DGEA', drum: DRUM_A },
      { lead: '3.5.45.3 2.3.23.. 5.67.876 5.......', chords: 'AGAD', drum: DRUM_C },
    ],
  },
  menu: {
    bpm: 86, scale: SCALE, groove: [0, 0.1, 0, 0.1], harmony: BAC, lead: 'string', mix: [0.42, 0.3, 0.15, 0.5],
    bass: 'r.....f.', long: true, comp: '.h.h.hh.',
    parts: [
      { lead: '5...3.4. 5.6.5... 3...2.3. 0.......', chords: 'DGED', drum: '........c....... ........c....... ........c....... ........c...c.c.' },
      { lead: '2...3.5. 4...3... 5...7.6. 5.......', chords: 'GEGA', drum: '........c....... ........c....... t.......c....... t.....t.c.......' },
      { lead: '8...7.6. 7.6.5... 6...5.3. 4.......', chords: 'DGAE', drum: 't.......c....... t.......c....... t.......c....... t.....t.c...c.c.' },
      { lead: '3...5.6. 5...3... 2.3.4.3. 0.......', chords: 'AGGD', drum: 't.......c....... ........c....... ........c....... x...............' },
    ],
  },
  // Late sun on the river: điệu oán (D F# G A B), bamboo flute, lazy swing.
  sunset: {
    bpm: 106, scale: [0, 4, 5, 7, 9], groove: [0, 0.3, 0.55, 0.35],
    harmony: { D: [0, 3, 3, 6], G: [2, 5, 4, 5], A: [3, 5, 3, 5], B: [4, 6, 5, 6] },
    lead: 'flute', mix: [0.5, 0.36, 0.15, 0.6], bass: 'r..f.r.o', long: false, comp: '.h..h.h.',
    parts: [
      { lead: '8..65... 4.3.5... 3.45.6.5 3.......', chords: 'DBGA', drum: WARM_A },
      { lead: '8..65.6. 7.6.5.4. 5.4.3.1. 0...0.13', chords: 'DGAD', drum: WARM_A },
      { lead: '5...3... 4..3.1.. 2...4.5. 3.......', chords: 'BDGA', drum: WARM_B, by: 'bau' },
      { lead: '3.53.5.6 8.6.5.3. 4.54.5.7 6.5.3...', chords: 'DDGA', drum: WARM_B, by: 'string' },
      { lead: 'a...8.9. 8.6.5... 7.8.7.54 5.......', chords: 'BDGD', drum: WARM_A },
      { lead: '6...5... 3..5.6.. 7...6.4. 5.......', chords: 'DBGD', drum: WARM_B, by: 'bau' },
    ],
  },
  // Full moon, lanterns, cat burglars: minor pentatonic music box.
  night: {
    bpm: 118, scale: [0, 3, 5, 7, 10], groove: [0, 0.08, 0, 0.08],
    harmony: { D: [0, 3, 3, 6], F: [1, 4, 3, 4], G: [2, 5, 5, 7], A: [3, 5, 3, 4], C: [4, 7, 4, 7] },
    lead: 'box', mix: [0.5, 0.36, 0.12, 0.55], bass: 'r.rr.rf.', long: false, comp: '.h.h.h.h',
    parts: [
      { lead: '5.38.356 8.6.5... 7.57.578 a.8.6...', chords: 'DFGA', drum: MOON_A },
      { lead: '5.38.356 8.a.8.6. 7.6.5.3. 5.......', chords: 'DFCD', drum: MOON_A },
      { lead: '0.3.5.3. 1.4.6.4. 2.5.7.5. 3.4.3...', chords: 'DFGA', drum: MOON_B, by: 'string' },
      { lead: 'a..8..6. 7..6..5. 8..6..5. 3.4.5.6.', chords: 'DCFA', drum: MOON_A },
      { lead: '8.8.6.8. 9.8.6... 7.7.5.7. 8.6.5...', chords: 'FCGD', drum: MOON_B },
      { lead: '3..5..3. 4..6..4. 5..7..5. 6.5.4.3.', chords: 'DFGA', drum: MOON_A, by: 'string' },
    ],
  },
  // Quẩy! Four on the floor, bass between the kicks, a kazoo band out of breath.
  party: {
    bpm: 132, scale: [0, 2, 4, 7, 9], groove: [0, 0.12, 0, 0.12],
    harmony: { D: [0, 3, 5, 7], B: [4, 7, 5, 7], E: [1, 4, 4, 6], A: [3, 6, 3, 6] },
    lead: 'horn', mix: [0.42, 0.4, 0.13, 0.62], bass: '.r.r.r.o', long: false, comp: '..h..h.h',
    parts: [
      { lead: '5.55.7.5 3.33.5.3 4.44.6.4 3.4.5.6.', chords: 'DBEA', drum: QUAY_A },
      { lead: '5.55.7.5 8.88.7.5 6.66.4.6 5..5..5.', chords: 'DBED', drum: QUAY_A },
      { lead: '8..7..5. 8..7..5. 6.7.6.4. 3.......', chords: 'DBEA', drum: QUAY_B, by: 'string' },
      { lead: '..55..77 ..88..77 ..66..44 3.4.5...', chords: 'DBED', drum: QUAY_A },
      { lead: 'a.8.7.8. 5.7.8... 9.8.6.8. 7.6.5...', chords: 'DBED', drum: QUAY_B, by: 'box' },
    ],
  },
};

for (const song of Object.values(SONGS)) {
  for (const p of song.parts) {
    p.lead = p.lead.replaceAll(' ', '');
    p.drum = p.drum.replaceAll(' ', '');
  }
}

/** `gap`: eighths until the next note. `from`: pitch of the previous one, to slide from. */
const LEADS: Record<Lead, (v: Voice, f: number, d: number, gap: number, from: number) => void> = {
  // Long notes are pressed and shaken like on a đàn tranh; short ones stay plain.
  string(v, f, d, gap) {
    v.pluck({ f, g: 1, d, shake: gap > 2, bend: gap > 1 && Math.random() < 0.3 ? 0.891 : undefined });
    v.tone({ f: f * 4, g: 0.07, d: 0.09 }); // toy piano tine
  },
  flute(v, f, d, gap, from) {
    v.tone({ f: [[0, from], [0.06, f]], g: 0.4, a: 0.03, hold: d * 0.5, d, fm: gap > 2 ? [5.4, [[0, 2], [0.35, 34]]] : undefined });
    v.tone({ f: [[0, from * 2], [0.06, f * 2]], g: 0.1, a: 0.04, hold: d * 0.3, d: d * 0.8 });
    v.noise({ f: f * 2, q: 4, g: 0.4, a: 0.012, d: 0.12 });
  },
  // Monochord: one string, bent into the note.
  bau(v, f, d, gap) {
    const s = gap > 1 ? 0.75 : 0.94;
    v.tone({ w: 'triangle', lp: 2000, g: 0.5, a: 0.004, hold: d * 0.4, d: d + 0.15, f: [[0, f * s], [0.08, f * s], [0.2, f]], fm: gap > 2 ? [6, [[0, 3], [0.4, 48]]] : undefined });
  },
  box(v, f, d) {
    bell(v, 0, f * 2, 0.34, d + 0.35);
    v.pluck({ f, g: 0.3, d: 0.3 });
  },
  horn(v, f, d) {
    v.tone({ w: 'reed', lp: [[0, 2600], [d * 0.8, 1100]], f: [[0, f * 0.94], [0.03, f]], g: 0.75, a: 0.006, hold: d * 0.25, d: d * 0.85 });
    v.pluck({ f: f * 2, g: 0.2, d: 0.2 });
  },
};

const DRUMS: Record<string, (v: Voice) => void> = {
  T: (v) => tung(v, 0, 0.6), // big drum
  t: (v) => tung(v, 0, 0.32),
  c: (v) => cac(v, 0, 0.17), // rim
  x: (v) => xeng(v, 0, 0.2, 0.3), // small cymbals
  w: (v) => v.tone({ f: [[0, 820], [0.04, 720]], g: 0.2, d: 0.06 }), // wood block
  b: (v) => v.noise({ f: 5200, q: 1.2, g: 0.16, a: 0.03, d: 0.09 }), // brush
  h: (v) => v.noise({ type: 'highpass', f: 6500, g: 0.09, d: 0.035 }), // hat
  k: (v) => v.tone({ f: [[0, 130], [0.05, 58]], g: 0.55, d: 0.16 }), // soft kick
  K: kick,
  S(v) { // kick and claps
    kick(v);
    for (let i = 0; i < 3; i++) v.noise({ at: i * 0.011, f: 1500, q: 1.3, g: 0.4, d: i === 2 ? 0.1 : 0.02 });
  },
  e: (v) => vowel(v, 0, 0.2, 0.7, [[0, 340], [0.06, 420], [0.2, 380]], 480, 1900), // "ê!"
};
function kick(v: Voice): void {
  v.tone({ f: [[0, 190], [0.045, 62], [0.18, 48]], g: 0.75, d: 0.2 });
  v.noise({ f: 1800, q: 1, g: 0.1, d: 0.012 });
}

const PART_STEPS = 64;
export const songSteps = (song: Song): number => song.parts.length * PART_STEPS;
export const stepTime = (song: Song): number => 15 / song.bpm;

/**
 * Plays one sixteenth of the song. `step` keeps growing: every second round is ornamented.
 * `pitch` bends the whole band, for a record that runs out of power.
 */
export function playStep(
  ctx: BaseAudioContext, kit: Kit, dest: AudioNode, song: Song, step: number, time: number, pitch = 1,
): void {
  const len = stepTime(song);
  const at = step % PART_STEPS;
  const part = song.parts[Math.floor(step / PART_STEPS) % song.parts.length]!;
  const [lead, bass, comp, drum] = song.mix;
  const t = time + song.groove[step % 4]! * len;
  const [root, fifth, a, b] = song.harmony[part.chords[at >> 4]!]!;
  const note = (n: number, base = 62) => degree(n, base, song.scale);
  const voice = (g: number, pan?: number) => {
    const v = new Voice(ctx, kit, dest, t, g * (0.88 + Math.random() * 0.12), pan);
    v.pitch = pitch;
    return v;
  };

  if (!(step & 1)) {
    const i = at >> 1;
    const beat = i % 8;
    const n = parseInt(part.lead[i]!, 16);
    if (n >= 0) {
      let gap = 1;
      while (gap < 8 && part.lead[i + gap] === '.') gap++;
      let back = i - 1;
      while (back > 0 && part.lead[back] === '.') back--;
      const prev = back >= 0 ? parseInt(part.lead[back]!, 16) : n;
      const v = voice(lead, 0.12);
      LEADS[part.by ?? song.lead](v, note(n), Math.min(1.3, gap * 2 * len + 0.25), gap, note(prev >= 0 ? prev : n));
      if (gap > 1 && Math.floor(step / songSteps(song)) % 2) v.pluck({ at: 2 * len, f: note(n + 5), g: 0.22, d: 0.4 });
    }

    const o = song.bass[beat]!;
    if (o !== '.') {
      const f = note(o === 'r' ? root : o === 'f' ? fifth : root + 5, 38);
      voice(bass).tone({
        w: 'triangle', lp: 620, f: [[0, f * 1.02], [0.03, f]], g: 1, a: 0.006, hold: song.long ? 0.22 : 0.06, d: song.long ? 0.7 : 0.26,
      });
    }

    if (song.comp[beat] === 'h') {
      const v = voice(comp, -0.3);
      if (song.long) {
        v.pluck({ f: note((beat >> 1) % 2 ? b : a), g: 1, d: 0.8 });
      } else {
        v.pluck({ f: note(a), g: 0.8, d: 0.16 });
        v.pluck({ f: note(b), g: 0.8, d: 0.16 });
      }
    }
  }

  const hit = part.drum[at]!;
  if (hit !== '.') DRUMS[hit]!(voice(drum, hit === 'c' || hit === 'w' ? 0.25 : 0));
}

// ---------------------------------------------------------------- the real thing

const STORE = 'loan-xa.sound';
const LOOKAHEAD = 0.22;

const readOn = (): boolean => {
  try {
    return localStorage.getItem(STORE) !== '0';
  } catch {
    return true;
  }
};

interface Rig {
  ctx: AudioContext;
  kit: Kit;
  master: GainNode; // mute
  game: GainNode; // silent while paused
  tune: GainNode; // music, ducked under the big moments
  fx: Mixer;
  menu: Mixer; // buttons still click while the game is paused
}

// Levels measured with dev/audio.html: the tune must sit well under a light tap.
export const MUSIC_LEVEL = 0.24;
export const GAME_LEVEL = 1.6;

function buildRig(): Rig {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const kit = buildKit(ctx);
  const master = buildMaster(ctx, ctx.destination);
  const bus = () => {
    const g = ctx.createGain();
    g.connect(master);
    return g;
  };
  const game = bus();
  game.gain.value = GAME_LEVEL;
  const musicBus = bus();
  musicBus.gain.value = MUSIC_LEVEL;
  const tune = ctx.createGain(); // faded and ducked separately from its level
  tune.connect(musicBus);
  return { ctx, kit, master, game, tune, fx: new Mixer(ctx, kit, game), menu: new Mixer(ctx, kit, bus()) };
}

const MAP_SONGS: readonly SongName[] = ['fight', 'sunset', 'night']; // by State.map
const PARTY_MIN = 6000; // ms

export function createAudio(): GameAudio {
  let on = readOn();
  let rig: Rig | null = null;
  let broken = false;
  let paused = false;
  let mode: 'menu' | 'fight' | 'none' = 'none';
  let asked = -Infinity; // when we last asked the browser to start the context

  let want: SongName | null = null; // the song that should be playing
  // The song that is, with its own fader so that songs can cross-fade.
  let deck: { name: SongName; fader: GainNode } | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  const place: Record<SongName, number> = { menu: 0, fight: 0, sunset: 0, night: 0, party: 0 }; // sixteenth reached
  let next = 0; // when the next sixteenth is due
  let tempo = 1;
  let pitch = 1;
  let drag = false; // scratched record
  let rush = false; // cassette
  let partyUntil = 0;

  const hidden = () => typeof document !== 'undefined' && document.hidden;
  const fade = (p: AudioParam, to: number, sec: number) => p.setTargetAtTime(to, rig!.ctx.currentTime, sec / 3);

  function wake(): void {
    if (!rig || rig.ctx.state === 'running' || hidden()) return;
    asked = performance.now();
    rig.ctx.resume().catch(() => {});
  }

  function fadeDeck(t: number): void {
    if (!rig || !deck) return;
    const { fader } = deck;
    fader.gain.setTargetAtTime(0, t, 0.09);
    setTimeout(() => fader.disconnect(), (t - rig.ctx.currentTime) * 1000 + 700);
    deck = null;
  }

  function cue(name: SongName, t: number): void {
    if (!rig) return;
    fadeDeck(t);
    const fader = rig.ctx.createGain();
    fader.connect(rig.tune);
    // Pick up at the start of a bar; a party always starts from the top.
    place[name] = name === 'party' ? 0 : place[name] - (place[name] % 16);
    next = t;
    deck = { name, fader };
  }

  function pump(): void {
    if (!rig || !deck || !want) return;
    const now = rig.ctx.currentTime;
    // After a stall, carry on from here. Never play the missed notes at once.
    if (next < now) next = now + 0.04;
    while (next < now + LOOKAHEAD) {
      if (deck.name !== want && place[deck.name] % 4 === 0) cue(want, next);
      const song = SONGS[deck.name];
      const step = place[deck.name]++;
      tempo += ((drag ? 0.65 : rush ? 1.08 : 1) - tempo) * 0.13;
      pitch += ((drag ? 0.7 : 1) - pitch) * 0.13;
      playStep(rig.ctx, rig.kit, deck.fader, song, step, next, drag ? pitch * (1 + 0.015 * Math.sin(step * 0.9)) : pitch);
      next += stepTime(song) / tempo;
    }
  }

  /** Brings the context, faders and music clock in line with the flags. */
  function sync(): void {
    if (!rig) return;
    if (hidden()) rig.ctx.suspend().catch(() => {});
    else wake();
    fade(rig.master.gain, on ? 1 : 0, 0.05);
    fade(rig.game.gain, paused ? 0 : GAME_LEVEL, 0.05);

    if (on && !paused && !hidden() && want) {
      if (deck) return;
      cue(want, rig.ctx.currentTime + 0.06);
      timer = setInterval(pump, 60);
      pump();
    } else {
      clearInterval(timer);
      fadeDeck(rig.ctx.currentTime);
    }
  }

  function duck(to: number, sec: number): void {
    const p = rig!.tune.gain;
    const t = rig!.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(to, t, 0.03);
    p.setTargetAtTime(1, t + sec, 0.25);
  }

  const has = (ev: readonly Ev[], t: Ev['t']) => ev.some((e) => e.t === t);

  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', sync);

  return {
    get on() { return on; },

    unlock() {
      if (rig) {
        wake();
        return;
      }
      if (broken || typeof AudioContext === 'undefined') return;
      try {
        rig = buildRig();
      } catch {
        broken = true; // no output device or too many contexts: play silently
        return;
      }
      rig.master.gain.value = on ? 1 : 0;
      sync();
    },

    toggle() {
      on = !on;
      try {
        localStorage.setItem(STORE, on ? '1' : '0');
      } catch { /* private mode: the choice lasts for this visit */ }
      sync();
      return on;
    },

    events(ev, s) {
      // While the context sleeps its clock stands still, and sounds would pile up for later.
      if (!ev.length || !rig || !on || paused || rig.ctx.state !== 'running') return;
      try {
        rig.fx.events(ev, s);
        if (has(ev, 'over')) duck(0.12, 2.6);
        else if (has(ev, 'ult')) duck(0.25, 0.7);
        else if (has(ev, 'ko')) duck(0.35, 0.9);
        else if (has(ev, 'crow')) duck(0.35, 1);
      } catch (e) {
        console.warn('sound', e); // a missing sound must not stop the match
      }
    },

    ui(kind) {
      if (!rig || !on) return;
      // The very first click arrives just before the context is running: keep it.
      if (rig.ctx.state !== 'running' && performance.now() - asked > 400) return;
      rig.menu.play(kind);
    },

    music(m) {
      if (m === mode) return;
      mode = m;
      want = m === 'none' ? null : m;
      drag = rush = false;
      tempo = pitch = 1;
      partyUntil = 0;
      for (const name of Object.keys(place) as SongName[]) place[name] = 0;
      // Asked for by a button, so no waiting for the beat.
      if (rig) fadeDeck(rig.ctx.currentTime);
      clearInterval(timer);
      sync();
    },

    follow(s) {
      if (mode !== 'fight') return;
      const now = performance.now();
      let party = s.partyT > 0;
      for (let i = 0; i < s.fighters.length; i++) if (s.fighters[i]!.danceT > 0) party = true;
      if (party && want !== 'party') partyUntil = now + PARTY_MIN;
      want = party || now < partyUntil ? 'party' : MAP_SONGS[s.map] ?? 'fight';
      drag = s.dragT > 0;
      rush = s.partyT > 0;
      if (rig && on && !paused && rig.ctx.state === 'running') rig.fx.layers(s);
    },

    pause(p) {
      if (p === paused) return;
      paused = p;
      sync();
    },
  };
}
