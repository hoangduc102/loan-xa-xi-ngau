// Real connections between browsers, without a server of our own.
//
// Trystero (MIT) introduces the browsers to each other through public Nostr relays; the
// introduction is encrypted with the room code, which only people with the link know. After
// that the machines talk directly. Loaded only when somebody plays online.

import type { Link, LinkEvents } from './link.ts';

const APP = 'loan-xa-xi-ngau-1';
const FAST = 200; // id of our own channel, far from the ones Trystero numbers itself
// Public address finders. They see that somebody connects, never what is sent.
const ICE: RTCIceServer[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // nothing that looks like something else

/** Eight letters, about a trillion possibilities: enough that nobody walks in by guessing. */
export function newCode(): string {
  let code = '';
  while (code.length < 8) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      // Skip the uneven rest, so that every letter is equally likely.
      if (b < 248 && code.length < 8) code += LETTERS[b % LETTERS.length];
    }
  }
  return code;
}

/** What people type or paste: a code in any spelling, or a whole invite link. Null if neither. */
export function readCode(text: string): string | null {
  const tail = text.includes('phong=') ? text.slice(text.indexOf('phong=') + 6) : text;
  const code = tail.toUpperCase().replace(/[\s-]/g, '').slice(0, 8);
  return code.length === 8 && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

/**
 * The name under which the relays know the room. Computed slowly on purpose: a plain hash of
 * such a short code could be undone by trying them all.
 */
async function relayName(code: string): Promise<string> {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes.encode(`${APP} room`), iterations: 400_000 }, key, 128,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function connect(code: string, on: LinkEvents): Promise<Link> {
  const [{ joinRoom }, name] = await Promise.all([import('trystero'), relayName(code)]);
  const room = joinRoom({
    appId: APP,
    password: code,
    identity: 'none', // a throwaway identity: nothing about the player is stored or recognisable later
    rtcConfig: { iceServers: ICE },
    maxReceiveBytes: 300_000,
  }, name);

  const talk = room.makeAction<string>('m');
  const channels = new Map<string, RTCDataChannel>();
  let closed = false;

  talk.onMessage((text, { peerId }) => {
    if (closed || typeof text !== 'string') return;
    let msg: unknown;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    on.message(peerId, msg);
  });

  room.onPeerJoin(({ peerId }) => {
    if (closed) return;
    const pc = room.getPeers()[peerId]?.connection;
    if (pc) {
      // Both ends open the same channel by number, so no further negotiation is needed.
      // Unordered and without retries: for button presses, late is worse than lost.
      const ch = pc.createDataChannel('fast', { negotiated: true, id: FAST, ordered: false, maxRetransmits: 0 });
      ch.binaryType = 'arraybuffer';
      ch.onmessage = (e) => {
        if (!closed && e.data instanceof ArrayBuffer && e.data.byteLength < 4096) on.fast(peerId, e.data);
      };
      channels.set(peerId, ch);
    }
    on.join(peerId);
  });

  room.onPeerLeave(({ peerId }) => {
    channels.delete(peerId);
    if (!closed) on.leave(peerId);
  });

  room.onError((e) => {
    if (import.meta.env?.DEV) console.info('room', e.code, e.message, e.cause);
    if (!closed && e.code === 'peer-connect-failed') on.blocked();
  });

  return {
    send(peer, msg) {
      talk.send(JSON.stringify(msg), { target: peer }).catch(() => {}); // gone: onPeerLeave tells
    },
    fast(peer, data) {
      const ch = channels.get(peer);
      // A stuffed channel means the line cannot keep up; the next packet repeats this one anyway.
      if (ch?.readyState === 'open' && ch.bufferedAmount < 16_384) ch.send(data as Uint8Array<ArrayBuffer>);
    },
    close() {
      if (closed) return;
      closed = true;
      // Leave a moment for the goodbye to get out.
      setTimeout(() => void room.leave().catch(() => {}), 250);
    },
  };
}
