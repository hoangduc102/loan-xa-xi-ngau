// Building a landscape takes a moment, on a phone a long one. So it is cut into slices: every
// builder is a generator that stops now and then, and whoever draws the picture lets it carry
// on for a few milliseconds per frame. Nothing on screen ever has to wait for it.

/**
 * Something being built, a slice at a time. `yield` where the next picture may come in between,
 * `yield 'wait'` where there is nothing to do but wait for the graphics card.
 */
export type Slow<T> = Generator<'wait' | undefined, T, undefined>;

/** Builds the rest in one go. */
export function finish<T>(work: Slow<T>): T {
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
  }
}

/** Numbers for the graphics card. They are kept as such from the start, so nothing needs converting in the end. */
export class Floats {
  a = new Float32Array(1024);
  n = 0;

  /** Makes room for `k` more. */
  room(k: number): void {
    if (this.n + k <= this.a.length) return;
    const wider = new Float32Array(Math.max(this.a.length * 2, this.n + k));
    wider.set(this.a);
    this.a = wider;
  }

  add2(x: number, y: number): void {
    this.a[this.n++] = x;
    this.a[this.n++] = y;
  }

  add3(x: number, y: number, z: number): void {
    this.a[this.n++] = x;
    this.a[this.n++] = y;
    this.a[this.n++] = z;
  }

  done(): Float32Array<ArrayBuffer> {
    return this.a.slice(0, this.n);
  }
}

/** Corners of triangles. */
export class Corners {
  a = new Uint32Array(1024);
  n = 0;
  private top = 0;

  room(k: number): void {
    if (this.n + k <= this.a.length) return;
    const wider = new Uint32Array(Math.max(this.a.length * 2, this.n + k));
    wider.set(this.a);
    this.a = wider;
  }

  add(i: number, j: number, k: number): void {
    this.a[this.n++] = i;
    this.a[this.n++] = j;
    this.a[this.n++] = k;
    this.top = Math.max(this.top, i, j, k);
  }

  /** Half the memory where the numbers allow it. */
  done(): Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> {
    return this.top < 65535 ? Uint16Array.from(this.a.subarray(0, this.n)) : this.a.slice(0, this.n);
  }
}
