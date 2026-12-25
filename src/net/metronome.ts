/**
 * Browsers stop drawing hidden tabs and slow their timers down, but not those of workers.
 * The host uses this to keep the match running for everybody while its tab is in the back.
 */
export function startMetronome(beat: () => void): () => void {
  const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 8)'], { type: 'text/javascript' }));
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  worker.onmessage = beat;
  return () => worker.terminate();
}
