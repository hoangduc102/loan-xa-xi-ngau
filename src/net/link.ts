/** The pipe between the machines of a room. trystero.ts is the real one; tests use a fake. */
export interface Link {
  /** Reliable, ordered, JSON. */
  send(peer: string, msg: unknown): void;
  /** Fast and possibly lost, binary. */
  fast(peer: string, data: Uint8Array): void;
  close(): void;
}

export interface LinkEvents {
  join(peer: string): void;
  leave(peer: string): void;
  message(peer: string, msg: unknown): void;
  fast(peer: string, data: ArrayBuffer): void;
  /** Found a peer but the networks refuse a direct connection. */
  blocked(): void;
}
