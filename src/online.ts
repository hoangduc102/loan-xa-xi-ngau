// Opening, joining and leaving rooms. Turns what happens on the network into the few calls
// the game cares about.

import type { Level } from './game/bot.ts';
import type { CharId } from './game/types.ts';
import { GuestRoom } from './net/guest.ts';
import { HostRoom } from './net/host.ts';
import type { Link, LinkEvents } from './net/link.ts';
import { startMetronome } from './net/metronome.ts';
import { connect, newCode, readCode } from './net/trystero.ts';
import type { MatchSetup, Mode, Options, RoomTrouble, RoomView } from './net/types.ts';
import { GuestPlay, HostPlay, type Play } from './play.ts';

export interface OnlineEvents {
  lobby(view: RoomView, link: string): void;
  start(play: Play, setup: MatchSetup): void;
  trouble(what: RoomTrouble | null): void;
  toast(text: string): void;
  /** Comes about every 8 ms while a room is open, also when the browser has stopped drawing. */
  beat(): void;
}

const STORE = 'loan-xa-xi-ngau-room';

interface Ticket { code: string; id: string; name: string; char: CharId; hat?: number }

/** The seat this tab holds, so that a reload brings the player back to it. */
function readTicket(): Ticket | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as Ticket | null;
  } catch {
    return null;
  }
}

function writeTicket(t: Ticket | null): void {
  try {
    if (t) sessionStorage.setItem(STORE, JSON.stringify(t));
    else sessionStorage.removeItem(STORE);
  } catch { /* no storage: a reload simply takes a new seat */ }
}

export const linkOf = (code: string): string => `${location.origin}${location.pathname}#phong=${code}`;

export class Online {
  host: HostRoom | null = null;
  guest: GuestRoom | null = null;
  view: RoomView | null = null;
  private readonly on: OnlineEvents;
  private stopBeat: (() => void) | null = null;
  private attempt = 0; // answers to an older attempt are ignored

  constructor(on: OnlineEvents) {
    this.on = on;
    // A guest just drops out, without a goodbye: after a reload their seat is still theirs.
    addEventListener('pagehide', () => this.host?.close());
  }

  get active(): boolean {
    return !!this.host || !!this.guest;
  }

  /** Code of an invite link this page was opened with. */
  static invited(): string | null {
    return location.hash.includes('phong=') ? readCode(location.hash) : null;
  }

  /** Left in the middle of something and reloaded: go straight back. */
  returning(): Ticket | null {
    const t = readTicket();
    return t && t.code === Online.invited() ? t : null;
  }

  private show(): void {
    if (this.view) this.on.lobby(this.view, linkOf(this.view.code));
  }

  private async open(code: string, events: LinkEvents): Promise<Link | null> {
    const mine = ++this.attempt;
    this.on.trouble('connecting');
    try {
      const link = await connect(code, events);
      if (mine === this.attempt) return link;
      link.close();
    } catch (e) {
      console.warn('online', e);
      if (mine === this.attempt) this.on.trouble('blocked');
    }
    return null;
  }

  async create(name: string, char: CharId, hat: number, mode: Mode, level: Level, options: Options): Promise<void> {
    this.leave();
    const code = newCode();
    let room: HostRoom | null = null;
    const link = await this.open(code, {
      join: () => {}, // guests introduce themselves
      leave: (p) => room?.onLeave(p),
      message: (p, m) => room?.onMessage(p, m),
      fast: (p, d) => room?.onFast(p, d),
      blocked: () => this.on.toast('Có người muốn vào nhưng mạng không cho nối thẳng'),
    });
    if (!link) return;
    room = this.host = new HostRoom(link, code, name, char, hat, mode, level, {
      changed: () => {
        this.view = this.host!.view();
        this.show();
      },
      toast: (t) => this.on.toast(t),
    });
    room.options = options;
    this.stopBeat = startMetronome(() => this.on.beat());
    this.view = room.view();
    this.on.trouble(null);
    this.show();
  }

  async join(code: string, name: string, char: CharId, hat: number): Promise<void> {
    const known = readTicket();
    this.leave();
    const id = known?.code === code ? known.id : crypto.randomUUID();
    writeTicket({ code, id, name, char, hat });
    history.replaceState(null, '', `#phong=${code}`);
    // Peers may show up before the library call returns; keep them until the room exists.
    let room: GuestRoom | null = null;
    const early: string[] = [];
    const link = await this.open(code, {
      join: (p) => (room ? room.onJoin(p) : void early.push(p)),
      leave: (p) => room?.onLeave(p),
      message: (p, m) => room?.onMessage(p, m),
      fast: (p, d) => room?.onFast(p, d),
      blocked: () => room?.onBlocked(),
    });
    if (!link) return;
    room = this.guest = new GuestRoom(link, code, id, name, char, hat, {
      room: (v) => {
        this.view = v;
        this.show();
      },
      start: (setup) => this.on.start(new GuestPlay(this.guest!, setup), setup),
      trouble: (what) => {
        // Final answers end the attempt; "lost" keeps trying.
        if (what && what !== 'connecting' && what !== 'lost') {
          this.stopBeat?.();
          this.stopBeat = null;
          this.guest = null;
          this.view = null;
          if (what !== 'blocked' && what !== 'not-found') this.forget();
        }
        this.on.trouble(what);
      },
    });
    this.stopBeat = startMetronome(() => this.on.beat());
    for (const p of early) room.onJoin(p);
  }

  startMatch(): void {
    if (!this.host) return;
    const setup = this.host.start();
    this.on.start(new HostPlay(this.host, setup), setup);
  }

  setMe(name: string, char: CharId, hat: number): void {
    this.host?.setMe(name, char, hat);
    this.guest?.setMe(name, char, hat);
    const t = readTicket();
    if (this.guest && t) writeTicket({ ...t, name, char, hat });
  }

  setRoom(mode: Mode, level: Level, options: Options): void {
    this.host?.setRoom(mode, level, options);
  }

  sit(seat: number): void {
    this.host?.sit(seat);
    this.guest?.sit(seat);
  }

  kick(seat: number): void {
    this.host?.kick(seat);
  }

  /** The finished match is over for good; the lobby comes back. */
  backToRoom(): void {
    this.host?.endMatch();
    this.show();
  }

  private forget(): void {
    writeTicket(null);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }

  leave(): void {
    this.attempt++;
    this.stopBeat?.();
    this.stopBeat = null;
    this.host?.close();
    this.guest?.close();
    this.host = this.guest = this.view = null;
    this.forget();
  }
}
