// Buttons held this tick, packed in one integer so a tick of input stays tiny
// (that is what an online mode will send over the wire).

import type { Yard } from './yard.ts';

export const LEFT = 1;
export const RIGHT = 2;
export const UP = 4;
export const DOWN = 8;
export const JUMP = 16;
export const ATK = 32;
export const SPC = 64;
export const DODGE = 128;
export const SKILL = 256;
export const ULT = 512;

// Fighter.act
export const FREE = 0;
export const ATTACK = 1;
export const STUN = 2;
export const DODGING = 3;
export const DEAD = 4; // waiting to respawn
export const OUT = 5; // no lives left

// State.phase
export const READY = 0;
export const FIGHT = 1;
export const OVER = 2;

// Item.kind
export const HAMMER = 0;
export const TEA = 1;
export const CHILI = 2;
export const BUN = 3;
export const DURIAN = 4;
export const MIX = 5; // the picker's buttons are scrambled
export const MASK = 6; // trade characters with an opponent for the rest of the match
export const BOMB = 7; // sticks to the picker, jumps to whoever they hit, then explodes
export const KNIFE = 8; // cuts the main slab in two
export const TICKET = 9; // rearranges the map
export const LIXI = 10; // rains crates
export const BAND = 11; // ties two fighters together
export const LEMON = 12; // shrinks the opponents
export const SPEAKER = 13; // makes the opponents dance
export const OIL = 14; // slippery floors for everyone
export const MAGNET = 15; // drags the opponents closer
export const TAPE = 16; // changes the song, everybody speeds up
export const VINYL = 17; // the song drags, the opponents slow down
export const ROOSTER = 18; // crows: the opponents jump out of their skin
export const MIRROR = 19; // sends projectiles back
export const MARBLES = 20; // a hail of glass marbles
export const PAN = 21; // weapon: quick, clangs projectiles away
export const ROD = 22; // weapon: fishing rod, hooks from afar
export const GUN = 23; // weapon: water pistol
export const BALLOON = 24; // floats
export const ICECREAM = 25; // freezes the nearest opponent
export const CHARM = 26; // the next fall costs no life
export const CRACKER = 27; // a string of firecrackers trails behind
export const ENERGY = 28; // ultimate ready at once
export const SWITCH = 29; // trade places with the nearest opponent
export const MORPH = 30; // turn into another character

export type CharId = 'li' | 'na' | 'meo' | 'vit' | 'mon' | 'bot' | 'ma' | 'mi'
  | 'ngo' | 'coc' | 'rong' | 'cua' | 'roi' | 'ship' | 'phin' | 'chuon' | 'hoang';
export type ShotKind = 'luffa' | 'egg' | 'slipper' | 'star' | 'paddle' | 'wisp' | 'chili'
  // skills
  | 'orbit' | 'mine' | 'duckling' | 'hair' | 'geyser' | 'goo' | 'leaf'
  // ultimates
  | 'bigslip' | 'firework' | 'bigluffa' | 'duck' | 'meteor' | 'beam' | 'spirit' | 'bigbread'
  // items and events
  | 'marble' | 'buffalo' | 'water' | 'cracker'
  // more specials, skills and ultimates (see chars/*.ts)
  | 'lantern' | 'hat' | 'dropegg' | 'quake' | 'crust' | 'tear' | 'butter'
  | 'gust' | 'shout' | 'mud' | 'raincloud' | 'thunder' | 'fireball' | 'smoke' | 'pearl' | 'dragon'
  | 'bubble' | 'megaclaw' | 'puppethead' | 'dummy' | 'string' | 'carp' | 'parcel' | 'scooter'
  | 'puddle' | 'icecube' | 'flood' | 'dart' | 'twister' | 'minifly' | 'storm'
  | 'spit' | 'stink' | 'tail' | 'booger' | 'stinkbomb'
  // the giant xí ngầu of a double ultimate; `n` is its throw, 0 to 5
  | 'bigdice';

export interface Fighter {
  char: CharId;
  team: number;
  x: number; // feet, centre
  y: number;
  vx: number;
  vy: number;
  face: number; // 1 right, -1 left
  on: number; // platform index, -1 in the air
  jumps: number; // air jumps left
  coyote: number;
  hop: number; // 1 while a jump can still be cut short
  fast: number;
  drop: number; // ticks left ignoring soft platforms
  downT: number;
  rec: number; // rising special used since last landing
  airDodge: number;
  act: number;
  af: number; // ticks in the current act
  move: number;
  mask: number; // targets the current move already hit
  stun: number;
  combo: number;
  stop: number; // hit freeze
  inv: number;
  dodgeCd: number;
  prev: number; // input of the previous tick
  buf: number;
  bufT: number;
  dmg: number;
  lives: number;
  weapon: number; // 0 lollipop hammer, 1 frying pan, 2 fishing rod, 3 water pistol
  hammer: number; // uses of the weapon left
  charge: number; // ticks the current move has been held back
  burnT: number;
  rootT: number; // feet stuck
  iceT: number; // frozen solid
  guardT: number; // half damage, hard to move
  balloonT: number;
  crackT: number;
  charm: number; // 1 = saved from the next fall
  boss: number; // 1 = giant
  emote: number; // 1..6 while emoteT runs
  emoteT: number;
  chiliT: number;
  bunT: number;
  energy: number; // 0..100, full = ultimate ready
  callT: number; // asking a teammate for a double ultimate
  skillCd: number;
  mixT: number;
  mixK: number; // how the buttons are shuffled
  bombT: number;
  danceT: number;
  tinyT: number;
  slowT: number;
  magnetT: number;
  mirrorT: number;
  last: number; // last fighter who hit us
  lastT: number;
  kos: number;
  dealt: number;
  opened: number;
}

export interface Shot {
  id: number;
  kind: ShotKind;
  owner: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  pw: number; // strength of a charged shot, 1 = normal
  age: number; // negative while waiting for its turn in a volley
  n: number; // place in the volley
  next: number[]; // per fighter: age at which this shot may hit them again
}

export interface Plat {
  x0: number;
  x1: number;
  y: number;
  h: number;
  vx: number; // moved by this much during the current tick
  vy: number;
}

export interface Crate {
  id: number;
  kind: number; // 0 ordinary, 1 golden (three items), 2 runs away on its own legs (two items)
  x: number;
  y: number;
  vy: number;
  on: number;
  age: number;
}

export interface Item {
  id: number;
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  on: number;
  age: number;
}

export interface State {
  tick: number;
  rng: number;
  nextId: number;
  phase: number;
  phaseT: number;
  winner: number; // team, -1 for a draw
  plats: Plat[]; // 0 and 8 are the halves of the main slab, 1-7 as in PLATS
  map: number; // as in MAPS, or YARD
  yard: Yard | null; // the home-made arena of this match
  trapT: number[]; // per gadget of it: ticks since touched, counting down
  mapFrom: number;
  mapK: number; // 0..1 on the way from mapFrom to map
  split: number; // 0..1 how far the slab halves are apart
  splitT: number;
  swapT: number; // only for show: souls are flying between these two
  swapA: number;
  swapB: number;
  bandT: number;
  bandA: number;
  bandB: number;
  oilT: number;
  partyT: number; // cassette: fast song, fast feet
  dragT: number; // scratched record: slow song
  ultT: number; // the world holds its breath while an ultimate starts
  ultBy: number;
  duo: number; // teammate who joined this ultimate, -1 for nobody
  pips: number; // what their two xí ngầu show: 6 * first + second, each 0 to 5
  eventT: number; // ticks until the next surprise
  die: number; // the xí ngầu of the house: what it shows, 0 to 5
  dieT: number; // it is in the air above DIE_SHOWN, then lies there for all to read
  windT: number;
  windX: number; // 1 blows to the right, -1 to the left
  darkT: number; // power cut
  rules: Rules;
  crateT: number;
  fighters: Fighter[];
  shots: Shot[];
  crates: Crate[];
  items: Item[];
}

/** What the faces of the house xí ngầu mean, one to six. */
export const SURPRISES = ['buffalo', 'wind', 'dark', 'oil', 'gifts', 'rage'] as const;
export type Surprise = (typeof SURPRISES)[number];

// What happened during a tick, for sound and effects. Never read by the rules.
export type Ev =
  | { t: 'hit'; x: number; y: number; k: number; dx: number; dy: number; by: number; to: number }
  | { t: 'swing'; x: number; y: number; who: number; heavy: boolean }
  | { t: 'jump' | 'airjump' | 'dodge' | 'respawn' | 'shoot'; x: number; y: number; who: number }
  | { t: 'land' | 'slam' | 'bounce'; x: number; y: number; who: number }
  | { t: 'ko'; x: number; y: number; who: number; by: number }
  | { t: 'crate' | 'crateland' | 'poof' | 'splat'; x: number; y: number }
  | { t: 'boom'; x: number; y: number; cake: boolean } // the time bomb, or else the durian
  | { t: 'pick'; x: number; y: number; who: number; kind: number }
  | { t: 'skill' | 'ult'; x: number; y: number; who: number; char: CharId }
  | { t: 'burst'; x: number; y: number; r: number; kind: ShotKind }
  | { t: 'tick' | 'pass'; x: number; y: number; who: number } // the bomb counts, the bomb changes owner
  | { t: 'duo'; x: number; y: number; who: number; with: number; pips: number } // `with` joins the ultimate of `who`
  | { t: 'call' | 'spring'; x: number; y: number; who: number } // wants a double ultimate; stepped on a spring
  | { t: 'jar'; x: number; y: number; who: number; tx: number; ty: number } // into one jar, out of another
  | { t: 'sling'; x: number; y: number }
  | { t: 'map'; to: number }
  | { t: 'roll'; face: number } // the house throws its xí ngầu
  | { t: 'warn'; what: Surprise; dir: number } // it has landed: this is coming, moving towards dir
  | { t: 'crow' | 'reflect' | 'counter' | 'morph' | 'charm' | 'freeze' | 'thaw' | 'emote' | 'switch' | 'heal'; x: number; y: number; who: number }
  | { t: 'cut' | 'join' | 'swap' | 'go' | 'over' | 'arrive' }; // arrive: everybody was just put down in another arena

export interface Slot {
  char: CharId;
  team: number;
  boss?: boolean; // giant, for the boss fight and the top of the tower
  lives?: number; // instead of what the rules say
}

export interface Rules {
  lives: number;
  crates: number; // 0 none, 1 normal, 2 a lot
  events: boolean; // buffalo, wind, power cut ...
  endless: boolean; // training: nobody loses lives
}

/** Emotes travel with the buttons: a number 1..6 above the ten button bits. */
export const EMOTE_SHIFT = 10;
export const INPUT_MASK = (1 << 13) - 1;
