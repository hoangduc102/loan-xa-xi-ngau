// Everything about the picture: camera, the order things are drawn in, and how much detail
// this machine can afford. Knows nothing about menus, keys or the network.

import { SHOTS } from './game/data.ts';
import { isUp, scaleOf } from './game/sim.ts';
import { ATTACK, DURIAN, OVER, READY, type Ev, type Fighter, type State } from './game/types.ts';
import { TICK, type Play } from './play.ts';
import { cast } from './render/cast.ts';
import { drawLid, drawMystery, FLIGHT, LIFT } from './render/mystery.ts';
import { C } from './render/contracts.ts';
import type { Camera, FxLayer, Stage } from './render/contracts.ts';
import { createEffects, drawBuffs } from './render/effects.ts';
import { drawFighter } from './render/fighter.ts';
import { createDuoFx } from './render/duo-fx.ts';
import { createHouseDie } from './render/house-die.ts';
import { createItemFx, slides } from './render/item-fx.ts';
import { drawNewItem, warmItems } from './render/items-new.ts';
import { drawCrate, drawItem, drawShot } from './render/props.ts';
import { createShotFxA } from './render/shots/a.ts';
import { createShotFxB } from './render/shots/b.ts';
import { BEHIND, drawNewShot } from './render/shots/index.ts';
import { createSkillFx, warmSkills } from './render/skill-fx.ts';
import { drawSkillShot } from './render/skill-shots.ts';
import { createStage } from './render/stage.ts';
import { createStatusFx, drawStatus } from './render/status.ts';
import type { World } from './render/three/world.ts';
import { createTrapFx, drawTraps } from './render/traps.ts';
import { drawWeapon } from './render/weapons.ts';
import { usingTouch } from './touch.ts';

const VIEW_H = 720; // world units visible vertically at zoom 1
const HAND_W = 1900; // on a phone the picture never shows less of the arena than this many units across
const HAND_W_TALL = 1240; // the same for a phone held upright

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const g = canvas.getContext('2d')!;
let worldCanvas = document.querySelector<HTMLCanvasElement>('#world')!;
// One of the two, once buildStage() has run; until then there is only the pink of the table behind the menu.
let world: World | null = null;
let stage: Stage | null = null;
const effects = createEffects();
const layers: FxLayer[] = [createItemFx(), createSkillFx(), createShotFxA(), createShotFxB(), createTrapFx(), createDuoFx(), createHouseDie(), createStatusFx()];

export const cam: Camera = { x: 0, y: -170, zoom: 1 };
const view: Camera = { x: 0, y: 0, zoom: 1 };
let scale = 1; // device pixels per world unit at zoom 1
let play: Play;
let state: State;

/** Phones: less memory, smaller pictures. */
const small = matchMedia('(max-width: 950px), (max-height: 520px)');

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** A new match: forget the effects of the old one. */
export function showMatch(p: Play): void {
  play = p;
  state = p.state;
  effects.clear();
  for (const l of layers) l.clear();
}

/**
 * Gets the scenery going once the menu is on screen; `build` then makes it a little at a time.
 * The sprites of skills and items are baked while the player is still choosing.
 */
export async function buildStage(): Promise<void> {
  // ?2d forces the flat stage, which is also the fallback where WebGL is missing or too slow.
  if (!new URLSearchParams(location.search).has('2d')) {
    try {
      // One dropped request should not cost the whole session its scenery.
      const load = () => import('./render/three/world.ts');
      const { createWorld } = await load().catch(() => new Promise((r) => setTimeout(r, 1500)).then(load));
      world = createWorld(worldCanvas, small.matches);
    } catch (e) {
      console.warn('3d', e);
    }
  }
  if (!world) stage = createStage();
  resize();
  setTimeout(warmItems, 300);
  setTimeout(warmSkills, 600);
  setTimeout(() => world?.load(), 1200); // small files, and a ticket may ask for any arena soon
}

let rhythm = TICK; // time between two pictures lately
let building = false; // the last picture had to share its time with that
let lostFor = 0; // how long the graphics card has been gone while somebody was looking

/** While a ticket is being shown nothing else can be seen. */
const covered = (): boolean => state.mapK > 0.34 && state.mapK < 0.65 && !slides(state);

/**
 * Carries on with the scenery, for a share of the time between two pictures: most of it while
 * nobody can see anything else, little of it in the middle of a fight. `busy`: a match is on screen.
 */
export function build(dt: number, busy: boolean): void {
  if (!world) return;
  if (world.lost) return rescue(dt);
  lostFor = 0;
  rhythm += (clamp(dt, 4, 34) - rhythm) * 0.1;
  const opening = !busy || state.phase === READY; // nobody is fighting yet
  const due = opening ? 0.75 : covered() ? 0.85 : world.ready(state) ? 0.3 : 0.5;
  const done = world.build(state, clamp(rhythm * due, opening ? 9 : 3, opening ? 22 : 16), !busy);
  building = done !== 'nothing';
  if (done === 'wiped') stale = true;
}

/**
 * Phones take the graphics memory away from pages in the background and usually give it back in
 * a moment. If not, the world moves to a canvas of its own, or else to the flat stage.
 */
function rescue(dt: number): void {
  lostFor += Math.min(dt, 100);
  if (lostFor < 1500) return;
  lostFor = -2500; // before trying once more
  const fresh = worldCanvas.cloneNode() as HTMLCanvasElement;
  worldCanvas.replaceWith(fresh);
  worldCanvas = fresh;
  if (!world!.revive(fresh)) flatten();
  resize();
}

function flatten(): void {
  world = null;
  worldCanvas.remove();
  stage = createStage();
}

/** Feeds what happened and moves the effects and the camera on. `ticks` may be fractional. */
export function animate(ev: readonly Ev[], ticks: number, dt: number, cover: number, foot: number): void {
  state = play.state;
  if (ev.length) {
    effects.add(ev, state);
    for (const l of layers) l.add(ev, state);
  }
  effects.update(ticks, state);
  for (const l of layers) l.update(ticks, state);
  updateCamera(dt / TICK, cover, foot);
}

// ---------------------------------------------------------------- camera

/** Somebody else directs the camera: the workshop, which also draws on top, and the menus. Sizes in CSS pixels. */
export interface Guide {
  readonly high?: boolean; // the picture starts at the very top of the page
  camera(w: number, h: number): Camera;
  overlay(g: CanvasRenderingContext2D, px: number): void;
}
let guide: Guide | null = null;
let last: Guide | null = null;
let tallness = 1; // height of the picture in CSS pixels, and where it starts
let ceiling = 0;
export const direct = (by: Guide | null): void => {
  const move = !!guide?.high !== !!by?.high;
  guide = by;
  canvas.style.opacity = by?.high ? '.78' : ''; // whoever fights behind a menu stays in the background
  if (move) resize();
};
const pixel = (): number => VIEW_H / tallness / cam.zoom;
/** The spot of the arena under a point of the page, and how many units a CSS pixel is there. */
export const toWorld = (x: number, y: number): { x: number; y: number; px: number } =>
  ({ x: cam.x + (x - innerWidth / 2) * pixel(), y: cam.y + (y - ceiling - tallness / 2) * pixel(), px: pixel() });

/**
 * Shares of the screen that are taken: `cover` by a panel on the left, `foot` by thumbs at the
 * bottom, or by the cards at the top when it is negative. The fight is framed in the rest.
 */
function updateCamera(dt: number, cover: number, foot: number): void {
  if (guide) {
    const to = guide.camera(innerWidth, tallness);
    const k = guide === last ? 1 - Math.pow(0.8, dt) : 1;
    last = guide;
    cam.x += (to.x - cam.x) * k;
    cam.y += (to.y - cam.y) * k;
    cam.zoom += (to.zoom - cam.zoom) * k;
    return;
  }
  last = null;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  const include = (x: number, y: number, pad: number) => {
    x0 = Math.min(x0, x - pad);
    x1 = Math.max(x1, x + pad);
    y0 = Math.min(y0, y - pad);
    y1 = Math.max(y1, y + pad * 0.6);
  };
  for (const f of state.fighters) {
    if (!isUp(f)) continue;
    include(clamp(f.x + f.vx * 8, -1180, 1180), clamp(f.y - 45, -760, 330), 210);
  }
  if (x0 === Infinity) include(0, -140, 420);

  // Step back for an ultimate, so all of it fits.
  const grand = state.ultT > 0 || state.shots.some((o) => SHOTS[o.kind].ult);
  const viewW = canvas.width / scale;
  // Small screens frame the whole arena instead of the two faces: overview beats detail there.
  const near = usingTouch() ? viewW / (viewW > VIEW_H * 1.3 ? HAND_W : HAND_W_TALL) : grand ? 0.92 : 1.3;
  const fit = Math.min((viewW * (1 - cover)) / (x1 - x0), (VIEW_H * (1 - Math.abs(foot))) / (y1 - y0 + 40));
  const zoom = clamp(fit, Math.min(0.56, near), Math.min(near, grand ? 0.92 : 1.3));
  const tx = clamp((x0 + x1) / 2, -620, 620) - (viewW * cover) / 2 / zoom;
  // A tall picture would fill up with water: keep the floor low in it.
  const lift = viewW < VIEW_H ? (VIEW_H * 0.17) / zoom : 0;
  const ty = clamp((y0 + y1) / 2 - 20 + (VIEW_H * foot) / 2 / zoom, -430, 110) - lift;
  const k = 1 - Math.pow(0.94, dt);
  // The picture rests until something really moves: a camera that follows every hop is tiring.
  const [restX, restY] = [54 / zoom, 40 / zoom];
  const rest = zoom / cam.zoom > 0.97 && zoom / cam.zoom < 1.12;
  if (!rest) cam.zoom += (zoom - cam.zoom) * (zoom < cam.zoom ? k * 1.5 : k * 0.4);
  cam.x += (tx - cam.x - clamp(tx - cam.x, -restX, restX)) * k;
  cam.y += (ty - cam.y - clamp(ty - cam.y, -restY, restY)) * k;
}

// ---------------------------------------------------------------- drawing

/** Draws the current match; `t` is the animation clock in seconds. */
/** `far`: the arena too. Behind a menu the camera rests, so its last picture stays good for a while. */
export function draw(t: number, far = true): void {
  stale = false;
  frameNo++;
  state = play.state;
  const w = canvas.width;
  const h = canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  // The stage thinks in 720-unit-high screens scaled to device pixels.
  const still = guide?.high ? 0 : 1; // the character in front of a menu does not shake either
  view.x = cam.x + effects.shakeX * still;
  view.y = cam.y + effects.shakeY * still;
  view.zoom = cam.zoom * scale;
  // Behind a menu the arena comes in one piece; a match starts on plain blocks if it has to.
  const there = !!world && !world.lost && (!guide?.high || world.ready(state));
  const plain = !!world?.lost;
  if (world) {
    worldCanvas.style.opacity = there ? '1' : '0';
    g.clearRect(0, 0, w, h);
    if (there && far && !covered()) world.render(view, state, t);
    if (!there && guide?.high) return;
  } else if (stage) stage.back(g, view, t, state);
  else return g.clearRect(0, 0, w, h);

  const z = view.zoom;
  g.setTransform(z, 0, 0, z, w / 2 - view.x * z, h / 2 - view.y * z);
  stage?.platforms(g, t, state);
  if (plain) drawGround();
  drawTraps(g, state, t);
  for (const f of state.fighters) drawShadow(f);
  effects.under(g);
  for (const l of layers) l.under(g, state, t);
  if (!world || plain) for (const c of state.crates) drawCrate(g, c, t);
  for (const it of state.items) (it.kind <= DURIAN ? drawItem : drawNewItem)(g, it, t);

  drawShots(true, t);

  // The most recent attacker is drawn on top.
  const f = state.fighters;
  const first = f.length === 2 && f[0]!.act === ATTACK && f[1]!.act !== ATTACK ? 1 : 0;
  for (let n = 0; n < f.length; n++) drawOne(f[(n + first) % f.length]!, (n + first) % f.length, t);

  drawShots(false, t);
  for (const l of layers) l.over(g, state, t);
  effects.over(g);
  guide?.overlay(g, pixel());
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  stage?.front(g, view, t);
  // Banners and hints would only clutter the menu.
  if (play.me >= 0) for (const l of layers) l.screen(g, w, h, state, t);
}

/** Big columns and beams go behind the fighters, or nobody inside them could be seen. */
function drawShots(behind: boolean, t: number): void {
  for (const o of state.shots) {
    if (o.age < 0 || BEHIND.has(o.kind) !== behind) continue;
    drawShot(g, o, t);
    drawSkillShot(g, o, t, state);
    drawNewShot(g, o, t, state);
  }
}

/** Something to stand on while the graphics card is away. */
function drawGround(): void {
  g.lineWidth = 6;
  g.strokeStyle = C.ink;
  for (const p of state.plats) {
    g.beginPath();
    g.roundRect(p.x0, p.y, p.x1 - p.x0, p.h || 26, 12);
    g.fillStyle = p.h ? '#C9A6F0' : '#FFDD6B';
    g.fill();
    g.stroke();
  }
}

/** Flat shadow on the platform below, so a jump reads as height. */
function drawShadow(f: Fighter): void {
  if (!isUp(f)) return;
  let top = Infinity;
  for (const p of state.plats) if (f.x > p.x0 && f.x < p.x1 && p.y >= f.y - 2 && p.y < top) top = p.y;
  if (top === Infinity) return;
  const k = Math.max(0.3, 1 - (top - f.y) / 420);
  g.fillStyle = `rgba(74, 42, 87, ${0.26 * k})`;
  g.beginPath();
  g.ellipse(f.x, top + 1, 34 * k * scaleOf(f), 7 * k, 0, 0, 7);
  g.fill();
}

/** The fighter with everything that hangs on them. */
function dress(on: CanvasRenderingContext2D, f: Fighter, x: number, y: number, t: number): void {
  for (const front of [false, true]) {
    if (front) drawFighter(on, f, x, y, look);
    on.save();
    on.translate(x, y);
    drawBuffs(on, f, t, front);
    drawStatus(on, f, t, front);
    on.restore();
  }
}

// A fighter is some two hundred strokes. Where that is too much for every frame, each of them is
// drawn on every other frame only, into a picture of their own that follows them at full speed.
const CELL = { x: 300, y: 330, w: 600, h: 450 };
interface Cell { g: CanvasRenderingContext2D; zoom: number; act: number; frame: number }
const cells: Cell[] = [];
let frameNo = 0;

const thrifty = (): boolean => rung > 0 || (small.matches && state.fighters.length > 2);

function stamp(f: Fighter, i: number, x: number, y: number, t: number): void {
  const cell = (cells[i] ??= { g: document.createElement('canvas').getContext('2d')!, zoom: 0, act: -1, frame: -9 });
  const zoom = Math.min(1.6, Math.ceil(view.zoom * 8) / 8); // steps, or every zoom would need a new canvas
  const kind = f.act * 32 + f.move;
  if (cell.zoom !== zoom || cell.act !== kind || frameNo - cell.frame > 1) {
    const c = cell.g;
    if (cell.zoom !== zoom) {
      c.canvas.width = Math.ceil(CELL.w * zoom);
      c.canvas.height = Math.ceil(CELL.h * zoom);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(zoom, 0, 0, zoom, CELL.x * zoom, CELL.y * zoom);
    c.globalAlpha = 1;
    dress(c, f, 0, 0, t);
    // Not all on the same frame.
    Object.assign(cell, { zoom, act: kind, frame: cell.act === kind ? frameNo : frameNo - (i % 2) });
  }
  g.drawImage(cell.g.canvas, x - CELL.x, y - CELL.y, CELL.w, CELL.h);
}

const look = { t: 0, sub: 0, won: false, hat: 0, rim: C.cream as string, weapon: drawWeapon };

function drawOne(f: Fighter, i: number, t: number): void {
  if (!isUp(f)) return;
  const alpha = play.alpha;
  const [bx, by] = [play.beforeX[i]!, play.beforeY[i]!];
  const x = bx + (f.x - bx) * alpha + (play.slipX?.[i] ?? 0);
  const y = by + (f.y - by) * alpha + (play.slipY?.[i] ?? 0);
  const since = state.phase === READY && cast.masks[i] ? state.phaseT - LIFT : FLIGHT;
  if (since < 0) {
    g.save();
    g.translate(x, y);
    drawMystery(g, t + i);
    g.restore();
    return;
  }
  look.t = t;
  look.sub = alpha - 1;
  look.hat = cast.hats[i] ?? 0;
  look.rim = play.me < 0 ? C.cream : cast.tints[i] ?? C.cream;
  look.won = state.phase === OVER && f.team === state.winner;
  if (thrifty() && !f.boss) stamp(f, i, x, y, t);
  else dress(g, f, x, y, t);
  if (since < FLIGHT) {
    g.save();
    g.translate(x, y);
    drawLid(g, since / FLIGHT);
    g.restore();
  }
  if (play.me < 0) return;
  const top = y - 40 - 88 * scaleOf(f);
  if (i === play.me && play.pal < 0) drawMarker(x, top, t, cast.tints[i]!);
  else if (cast.tags) drawTag(i, x, top - 6);
}

/** Small arrow over the player's own fighter. */
function drawMarker(x: number, y: number, t: number, color: string): void {
  const by = y + Math.sin(t * 5) * 3;
  g.beginPath();
  g.moveTo(x - 11, by - 10);
  g.lineTo(x + 11, by - 10);
  g.lineTo(x, by + 4);
  g.closePath();
  g.lineJoin = 'round';
  g.strokeStyle = '#FFF9EF';
  g.lineWidth = 11;
  g.stroke();
  g.strokeStyle = '#4A2A57';
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

/** Name over another player's or computer's head. */
function drawTag(i: number, x: number, y: number): void {
  const name = cast.names[i]!;
  g.font = '800 16px "Baloo 2", sans-serif';
  g.textAlign = 'center';
  const half = g.measureText(name).width / 2 + 9;
  g.lineJoin = 'round';
  g.beginPath();
  g.roundRect(x - half, y - 12, half * 2, 21, 10);
  g.strokeStyle = '#FFF9EF';
  g.lineWidth = 7;
  g.stroke();
  g.strokeStyle = '#4A2A57';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = cast.tints[i]!;
  g.fill();
  g.fillStyle = '#4A2A57';
  g.fillText(name, x, y + 4);
}

// ---------------------------------------------------------------- detail

/** The picture has been wiped: draw again before anybody sees that. */
export let stale = true;

export function resize(): void {
  stale = true;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  // A tall window would show a thin slice of a wide arena: keep the picture landscape.
  // An upright phone gets a taller one, with the thumbs below it.
  const hand = usingTouch() && innerHeight > innerWidth;
  const upright = innerHeight > innerWidth || innerWidth <= 860; // where the menus have their table at the bottom
  const tall = Math.min(innerHeight, Math.round(guide?.high ? (upright ? Math.max(innerWidth * 1.25, innerHeight * 0.74) : innerHeight)
    : hand && guide ? innerHeight - 214 // down to the tray of the workshop
    : hand ? Math.min(innerWidth * 1.25 + Math.max(0, innerHeight - innerWidth * 1.25 - 230) * 0.4, innerHeight - 196) : innerWidth / 1.3));
  const top = guide?.high || hand ? 0 : Math.round((innerHeight - tall) * 0.4);
  document.documentElement.style.setProperty('--pic', `${top + tall}px`); // where the picture ends
  tallness = tall;
  ceiling = top;
  for (const c of [worldCanvas, canvas]) {
    c.style.height = `${tall}px`;
    c.style.top = `${top}px`;
  }
  const [most, most3d] = QUALITY[rung]!;
  const cap = Math.min(1, Math.sqrt(most / (innerWidth * tall * ratio * ratio)));
  canvas.width = Math.max(1, Math.round(innerWidth * ratio * cap));
  canvas.height = Math.max(1, Math.round(tall * ratio * cap));
  scale = canvas.height / VIEW_H;
  world?.resize(canvas.width, canvas.height, Math.min(1, Math.sqrt(most3d / (canvas.width * canvas.height))));
  stage?.resize(canvas.width, canvas.height);
}

/**
 * Largest canvases, in pixels, per quality step: the sticker layer, then the 3D layer, which
 * is soft and pale and hides a lower resolution well. The first step down only draws the fighters
 * less often (see stamp). After the last step comes the flat stage.
 */
const QUALITY = [[3_700_000, 1_600_000], [3_700_000, 1_600_000], [2_100_000, 1_100_000], [1_300_000, 700_000]] as const;
let rung = 0;
let pace = TICK; // smoothed frame time
let slowFor = -4000; // loading is always bumpy: do not judge the first seconds

/** Steps down when the machine cannot hold 60 fps. */
export function adapt(dt: number): void {
  pace += (Math.min(dt, 50) - pace) * 0.05;
  // Without focus the browser may throttle us, which says nothing about the machine.
  if (document.hidden || !document.hasFocus() || building) return;
  slowFor = slowFor < 0 || pace > 20.5 ? slowFor + dt : 0;
  if (slowFor < 3000) return;
  slowFor = -2000; // let the new setting settle before judging it
  if (rung < QUALITY.length - 1) rung++;
  else if (world) flatten();
  else return;
  resize();
}

/** For checking the running game from the console. */
export const inspect = {
  get pace() { return pace; },
  get rung() { return rung; },
  get ready() { return !!world?.ready(state); },
  forceRung(n: number) { rung = n; resize(); },
};
