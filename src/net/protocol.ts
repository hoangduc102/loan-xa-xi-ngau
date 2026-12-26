// Messages between host and guests, and the checks on everything that arrives.
//
// Reliable JSON messages carry the lobby. The match itself is only button presses in small
// binary packets on an unreliable channel; each packet repeats whatever the other side has
// not confirmed yet, so a lost packet costs nothing.

import type { Level } from '../game/bot.ts';
import { CHAR_IDS } from '../game/data.ts';
import { MAPS, YARD } from '../game/maps.ts';
import { INPUT_MASK, type CharId, type Rules, type Slot, type State } from '../game/types.ts';
import { tidy, type Yard } from '../game/yard.ts';
import { MODES, readOptions, type Chosen, type Mode, type Options } from './types.ts';

declare const __BUILD__: string;
/** Changes whenever the rules change: two different builds cannot play the same match. */
export const BUILD = typeof __BUILD__ === 'undefined' ? 'dev' : __BUILD__;

export interface WireSeat { human: boolean; name: string; char: Chosen; hat: number; host: boolean; online: boolean }
export interface WireSetup { slots: Slot[]; names: string[]; humans: boolean[]; hats: number[]; masks: boolean[]; seed: number; map: number; yard: Yard | null; rules: Rules }

export type ToHost =
  | { t: 'hi'; v: string; id: string; name: string; char: Chosen; hat: number }
  | { t: 'me'; name: string; char: Chosen; hat: number }
  | { t: 'sit'; seat: number }
  | { t: 'sync' } // lost the thread: send the whole state
  | { t: 'bye' };

export type ToGuest =
  | { t: 'room'; mode: Mode; level: Level; options: Options; seats: WireSeat[]; you: number; playing: boolean }
  | { t: 'no'; why: 'full' | 'version' | 'kicked' }
  | { t: 'start'; id: number; setup: WireSetup; you: number }
  | { t: 'state'; id: number; state: State }
  | { t: 'bye' };

// ---------------------------------------------------------------- checks

export const NAME_MAX = 14;

/** Names come from strangers' keyboards: printable text only, short, one line. */
export function cleanName(v: unknown): string {
  const text = typeof v === 'string' ? v : '';
  const plain = text.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  return [...plain].slice(0, NAME_MAX).join('').trim() || 'Khách';
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const isChar = (v: unknown): v is CharId => CHAR_IDS.includes(v as CharId);
const isChosen = (v: unknown): v is Chosen => v === null || isChar(v);
/** Accessories are only pictures: anything unknown simply is not drawn. */
const hatOf = (v: unknown): number => (isInt(v, 0, 255) ? v : 0);

export function readToHost(v: unknown): ToHost | null {
  if (!isObject(v)) return null;
  switch (v['t']) {
    case 'hi':
      if (!isChosen(v['char']) || typeof v['id'] !== 'string' || !/^[\w-]{8,40}$/.test(v['id'])) return null;
      return { t: 'hi', v: String(v['v']).slice(0, 40), id: v['id'], name: cleanName(v['name']), char: v['char'], hat: hatOf(v['hat']) };
    case 'me': return isChosen(v['char']) ? { t: 'me', name: cleanName(v['name']), char: v['char'], hat: hatOf(v['hat']) } : null;
    case 'sit': return isInt(v['seat'], 0, 3) ? { t: 'sit', seat: v['seat'] } : null;
    case 'sync': return { t: 'sync' };
    case 'bye': return { t: 'bye' };
    default: return null;
  }
}

function readSetup(v: unknown): WireSetup | null {
  if (!isObject(v) || !Array.isArray(v['slots']) || !Array.isArray(v['names']) || !Array.isArray(v['humans'])) return null;
  const n = v['slots'].length;
  if (n < 2 || n > 4 || !isInt(v['seed'], 0, 2 ** 32 - 1) || !isInt(v['map'], 0, YARD)) return null;
  const yard = tidy(v['yard']);
  if (v['map'] === YARD && !yard) return null;
  const r = v['rules'];
  if (!isObject(r) || !isInt(r['lives'], 1, 9) || !isInt(r['crates'], 0, 2)) return null;
  const slots: Slot[] = [];
  for (const s of v['slots'] as unknown[]) {
    if (!isObject(s) || !isChar(s['char']) || !isInt(s['team'], 0, 3)) return null;
    slots.push({ char: s['char'], team: s['team'], ...(s['boss'] === true ? { boss: true } : {}) });
  }
  return {
    slots, seed: v['seed'], map: v['map'], yard,
    names: slots.map((_, i) => cleanName((v['names'] as unknown[])[i])),
    humans: slots.map((_, i) => (v['humans'] as unknown[])[i] === true),
    hats: slots.map((_, i) => hatOf(Array.isArray(v['hats']) ? (v['hats'] as unknown[])[i] : 0)),
    masks: slots.map((_, i) => Array.isArray(v['masks']) && (v['masks'] as unknown[])[i] === true),
    rules: { lives: r['lives'], crates: r['crates'], events: r['events'] === true, endless: false },
  };
}

export function readToGuest(v: unknown): ToGuest | null {
  if (!isObject(v)) return null;
  switch (v['t']) {
    case 'room': {
      if (!MODES.includes(v['mode'] as Mode) || !isInt(v['level'], 0, 2) || !Array.isArray(v['seats']) || !isInt(v['you'], -1, 3)) return null;
      const seats: WireSeat[] = [];
      for (const s of (v['seats'] as unknown[]).slice(0, 4)) {
        if (!isObject(s) || !isChosen(s['char'])) return null;
        seats.push({ human: s['human'] === true, name: cleanName(s['name']), char: s['char'], hat: hatOf(s['hat']), host: s['host'] === true, online: s['online'] === true });
      }
      return { t: 'room', mode: v['mode'] as Mode, level: v['level'] as Level, options: readOptions(v['options']), seats, you: v['you'], playing: v['playing'] === true };
    }
    case 'no': return v['why'] === 'full' || v['why'] === 'version' || v['why'] === 'kicked' ? { t: 'no', why: v['why'] } : null;
    case 'start': {
      const setup = readSetup(v['setup']);
      return setup && isInt(v['id'], 0, 255) && isInt(v['you'], 0, setup.slots.length - 1) ? { t: 'start', id: v['id'], setup, you: v['you'] } : null;
    }
    case 'state': return isInt(v['id'], 0, 255) && isState(v['state']) ? { t: 'state', id: v['id'], state: v['state'] } : null;
    case 'bye': return { t: 'bye' };
    default: return null;
  }
}

/** Everything on the ground is looked up by number, so the numbers have to be there. */
function groundFits(v: Record<string, unknown>): boolean {
  const yard = v['yard'] === null ? null : tidy(v['yard']);
  if (v['yard'] !== null && JSON.stringify(yard) !== JSON.stringify(v['yard'])) return false;
  const top = yard ? YARD : MAPS.length - 1;
  if (!isInt(v['map'], 0, top) || !isInt(v['mapFrom'], 0, top)) return false;
  const here = v['map'] !== v['mapFrom'] && (v['mapK'] as number) < 0.5 ? v['mapFrom'] : v['map'];
  return (v['plats'] as unknown[]).length === (here === YARD ? yard!.plats.length : 9)
    && Array.isArray(v['trapT']) && v['trapT'].length === (yard?.traps.length ?? 0);
}

/** Shape check only: a host who lies about the numbers can spoil nothing but their own match. */
function isState(v: unknown): v is State {
  return isObject(v) && isInt(v['tick'], 0, 1e9)
    && ['fighters', 'plats', 'shots', 'crates', 'items'].every((k) => Array.isArray(v[k]) && (v[k] as unknown[]).length < 400)
    && (v['fighters'] as unknown[]).length >= 2 && (v['fighters'] as unknown[]).length <= 4 && groundFits(v)
    && (v['fighters'] as unknown[]).every((f) => isObject(f) && isChar(f['char']));
}

// ---------------------------------------------------------------- binary packets

/** Guest to host: my buttons for a run of ticks, and how far I have received yours. */
export interface InputPacket { id: number; stamp: number; ack: number; first: number; inputs: number[] }

/** Host to guest: everybody's buttons for a run of ticks, now part of history. */
export interface TickPacket {
  id: number;
  echo: number; // the guest's latest stamp ...
  held: number; // ... and how long the host sat on it, in ms
  got: number; // newest tick of the guest's input received
  now: number; // the host's current tick
  hashTick: number;
  hash: number;
  first: number;
  rows: number[][];
}

const INPUT = 1;
const TICKS = 2;
const MAX_RUN = 120;

export function writeInputs(p: InputPacket): Uint8Array {
  const n = Math.min(p.inputs.length, MAX_RUN);
  const v = new DataView(new ArrayBuffer(13 + n * 2));
  v.setUint8(0, INPUT);
  v.setUint8(1, p.id);
  v.setUint16(2, p.stamp & 0xffff);
  v.setUint32(4, p.ack);
  v.setUint32(8, p.first);
  v.setUint8(12, n);
  for (let i = 0; i < n; i++) v.setUint16(13 + i * 2, p.inputs[i]!);
  return new Uint8Array(v.buffer);
}

export function readInputs(b: ArrayBuffer): InputPacket | null {
  if (b.byteLength < 13) return null;
  const v = new DataView(b);
  const n = v.getUint8(12);
  if (v.getUint8(0) !== INPUT || b.byteLength !== 13 + n * 2 || n > MAX_RUN) return null;
  return {
    id: v.getUint8(1), stamp: v.getUint16(2), ack: v.getUint32(4), first: v.getUint32(8),
    inputs: Array.from({ length: n }, (_, i) => v.getUint16(13 + i * 2) & INPUT_MASK),
  };
}

export function writeTicks(p: TickPacket): Uint8Array {
  const n = Math.min(p.rows.length, MAX_RUN);
  const players = p.rows[0]?.length ?? 0;
  const v = new DataView(new ArrayBuffer(28 + n * players * 2));
  v.setUint8(0, TICKS);
  v.setUint8(1, p.id);
  v.setUint16(2, p.echo);
  v.setUint16(4, Math.min(65535, Math.round(p.held)));
  v.setUint32(6, p.got);
  v.setUint32(10, p.now);
  v.setUint32(14, p.hashTick);
  v.setUint32(18, p.hash);
  v.setUint32(22, p.first);
  v.setUint8(26, n);
  v.setUint8(27, players);
  let at = 28;
  for (let i = 0; i < n; i++) for (const b of p.rows[i]!) { v.setUint16(at, b); at += 2; }
  return new Uint8Array(v.buffer);
}

export function readTicks(b: ArrayBuffer): TickPacket | null {
  if (b.byteLength < 28) return null;
  const v = new DataView(b);
  const n = v.getUint8(26);
  const players = v.getUint8(27);
  if (v.getUint8(0) !== TICKS || n > MAX_RUN || players > 4 || b.byteLength !== 28 + n * players * 2) return null;
  const rows: number[][] = [];
  for (let i = 0; i < n; i++) {
    rows.push(Array.from({ length: players }, (_, k) => v.getUint16(28 + (i * players + k) * 2) & INPUT_MASK));
  }
  return {
    id: v.getUint8(1), echo: v.getUint16(2), held: v.getUint16(4), got: v.getUint32(6), now: v.getUint32(10),
    hashTick: v.getUint32(14), hash: v.getUint32(18), first: v.getUint32(22), rows,
  };
}

/** Fingerprint of a state, to notice if two machines ever disagree. */
export function hashState(s: State): number {
  const text = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
