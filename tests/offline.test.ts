import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const SCOPE = 'https://game.test/app/';
type Handler = (e: { request?: Request; waitUntil(p: Promise<unknown>): void; respondWith(p: Promise<Response>): void }) => void;

/** A browser's shelf of caches, shared by all versions of the worker. */
class Shelf {
  readonly all = new Map<string, Map<string, Response>>();
  async open(name: string) {
    const c = this.all.get(name) ?? new Map<string, Response>();
    this.all.set(name, c);
    return { match: async (url: string) => c.get(url)?.clone(), put: async (url: string, r: Response) => void c.set(url, r) };
  }
  async match(url: string) {
    for (const c of this.all.values()) if (c.has(url)) return c.get(url)!.clone();
    return undefined;
  }
  async keys() { return [...this.all.keys()]; }
  async delete(name: string) { return this.all.delete(name); }
}

/** One version of the worker on that shelf, with a network that can be anything. */
function worker(shelf: Shelf, version: string, net: (url: string) => Response | null) {
  const on: Record<string, Handler> = {};
  const asked: string[] = [];
  const source = readFileSync('offline/sw.js', 'utf8').replace('__VERSION__', version).replace('__MAIN__', `assets/index-${version}.js`)
    .replace('__FILES__', JSON.stringify([`./assets/index-${version}.js`, './assets/font.woff2', './icon.png'])).replace('PATIENCE = 3000', 'PATIENCE = 20');
  const self = {
    registration: { scope: SCOPE }, clients: { claim: async () => {} }, skipWaiting: async () => {},
    addEventListener: (type: string, f: Handler) => { on[type] = f; },
  };
  const fetch = async (what: string | { url: string }) => {
    const url = typeof what === 'string' ? what : what.url;
    asked.push(url.replace(SCOPE, './'));
    const r = net(url.replace(SCOPE, './'));
    if (!r) throw new TypeError('no network');
    return r;
  };
  new Function('self', 'caches', 'fetch', source)(self, shelf, fetch);
  const fire = async (type: string) => {
    let done: Promise<unknown> = Promise.resolve();
    on[type]!({ waitUntil: (p) => { done = p; }, respondWith: () => {} });
    await done;
  };
  const get = async (name: string, mode = 'cors'): Promise<string | null> => {
    let answer: Promise<Response> | null = null;
    on['fetch']!({ request: { method: 'GET', url: SCOPE + name, mode } as Request, waitUntil: () => {}, respondWith: (p) => { answer = p; } });
    return answer ? (await (answer as Promise<Response>)).text() : null; // null: the worker keeps out of it
  };
  return { asked, get, install: () => fire('install'), activate: () => fire('activate') };
}

const site = (version: string) => (url: string): Response => new Response(url === './' ? `page ${version} src="./assets/index-${version}.js"` : `${url} by ${version}`);

test('offline: what has been opened once opens again without a network', async () => {
  const shelf = new Shelf();
  let up = true;
  const w = worker(shelf, 'one', (url) => (up ? site('one')(url) : null));
  await w.install();
  await w.activate();
  up = false;
  assert.match((await w.get('', 'navigate'))!, /^page one/);
  assert.match((await w.get('?2d', 'navigate'))!, /^page one/);
  assert.equal(await w.get('assets/index-one.js'), './assets/index-one.js by one');
  assert.equal(await w.get('cover.jpg'), null);
});

test('offline: with a network everybody gets the newest page, and a stuck one is not waited for', async () => {
  const shelf = new Shelf();
  const w = worker(shelf, 'one', site('one'));
  await w.install();
  const later = worker(shelf, 'one', site('two')); // the same worker after a release
  assert.match((await later.get('', 'navigate'))!, /^page two/);
  assert.equal(await later.get('assets/index-two.js'), './assets/index-two.js by two');
  const ill = worker(shelf, 'one', () => new Response('oops', { status: 503 }));
  assert.match((await ill.get('', 'navigate'))!, /^page one/);
});

test('offline: a page and scripts of different versions are never kept together', async () => {
  const shelf = new Shelf();
  await assert.rejects(worker(shelf, 'two', site('one')).install());
  assert.equal([...(shelf.all.get('loan-xa-two') ?? new Map()).keys()].length, 0);
});

test('offline: a release fetches only what is new, and only the version before it stays', async () => {
  const shelf = new Shelf();
  for (const version of ['one', 'two', 'three']) {
    const w = worker(shelf, version, site(version));
    await w.install();
    await w.activate();
    assert.equal(w.asked.includes('./assets/font.woff2'), version === 'one');
    assert.ok(w.asked.includes('./icon.png'), 'its name says nothing about its contents');
  }
  assert.deepEqual(await shelf.keys(), ['loan-xa-two', 'loan-xa-three']);
});
