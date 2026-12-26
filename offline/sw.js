// Keeps the game at hand: whoever has opened it once can open it again without a network, or on
// a bad one. The build (see `offline` in vite.config.ts) fills in what belongs to this version.
//
// With a network everybody still gets the newest game: the page itself is always asked for first.
// Rooms with friends go around all this, straight from browser to browser.

const VERSION = '__VERSION__';
const FILES = __FILES__; // everything but the page; names in assets/ change with their contents
const MAIN = '__MAIN__'; // the script the page of this version starts
const PAGE = './';
const CACHE = `loan-xa-${VERSION}`;
const PATIENCE = 3000; // ms for the network before the page at hand is shown

const at = (name) => new URL(name, self.registration.scope).href;
const ours = async (name) => (await caches.open(CACHE)).match(at(name), { ignoreVary: true });
const anyones = (name) => caches.match(at(name), { ignoreVary: true });

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch(at(PAGE), { cache: 'no-cache' });
    // Page and scripts have to be of one version, or nothing at all is kept.
    if (!page.ok || !(await page.clone().text()).includes(MAIN)) throw new Error('another version');
    await Promise.all(FILES.map(async (name) => {
      const known = name.startsWith('./assets/') && await anyones(name);
      const file = known || await fetch(at(name));
      if (!file.ok) throw new Error(name);
      await cache.put(at(name), file);
    }));
    await cache.put(at(PAGE), page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Somebody may still be playing the version before this one, so that stays as well.
    const old = (await caches.keys()).filter((name) => name.startsWith('loan-xa-') && name !== CACHE);
    await Promise.all(old.slice(0, -1).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function page(request) {
  const kept = await ours(PAGE);
  if (!kept) return fetch(request);
  const fresh = fetch(request).then((r) => (r.status >= 500 ? kept : r), () => kept);
  return Promise.race([fresh, new Promise((done) => setTimeout(done, PATIENCE, kept))]);
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') return e.respondWith(page(request));
  const name = './' + request.url.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (!FILES.includes(name) && !name.startsWith('./assets/')) return;
  e.respondWith((async () => await ours(name) || await anyones(name) || fetch(request))());
});
