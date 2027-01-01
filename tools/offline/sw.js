// Keeps the home page, both Conquête games and the folders of js/games.js on the device, to play without Internet.
// tools/offline/build.mjs fills in the two lines below and writes the result as sw.js, before each deployment.
// Online, the newest version is always the one played. Offline, the last version that was kept whole.
const VERSION = '__VERSION__';
const FILES = __FILES__;   // path: fingerprint of its content
const CACHE = 'conquete';  // trains/ has a service worker and a cache of its own: never touch them
const ROOT = new URL('./', self.location).href;
// A file is kept under its fingerprint, so files of two versions never mix and a file that did not change is not fetched again.
const keyOf = path => `${ROOT}${path}?v=${FILES[path]}`;

let fromNetwork = false;   // the page being opened is newer than the copy: all its files come from the site

const tell = async message => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(message); };
async function keep(cache, path) {
  if (await cache.match(keyOf(path))) return false;
  const r = await fetch(ROOT + path, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${path}: ${r.status}`);
  const data = await r.arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('');
  // Another version is already being put online: this one would be a mixture. The next opening tries again.
  if (!sum.startsWith(FILES[path])) throw new Error(`${path}: not this version`);
  await cache.put(keyOf(path), new Response(data, { headers: { 'content-type': r.headers.get('content-type') ?? '' } }));
  return true;
}
async function keepAll() {
  const cache = await caches.open(CACHE), list = Object.keys(FILES), total = list.length; let done = 0, fetched = false;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let path; (path = list.shift()) !== undefined;) { fetched = await keep(cache, path) || fetched; done++; if (fetched && done % 5 === 0) tell({ conquete: 'progress', part: done / total }); }
  }));
}
self.addEventListener('install', e => e.waitUntil(keepAll().then(() => { self.skipWaiting(); })));
// Each page asks whether the copy is whole. Nothing is fetched when it is.
self.addEventListener('message', e => { if (e.data?.conquete === 'keep') e.waitUntil(keepAll().then(() => tell({ conquete: 'kept' }), () => tell({ conquete: 'failed' }))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), mine = new Set(Object.keys(FILES).map(keyOf));
  for (const r of await cache.keys()) if (!mine.has(r.url)) await cache.delete(r);
  await self.clients.claim(); await tell({ conquete: 'kept' });
})()));

const kept = path => caches.match(keyOf(path), { cacheName: CACHE });
// The version on the site, or null when it does not answer quickly (no network, or Wi-Fi without Internet).
async function published() {
  if (!navigator.onLine) return null;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 2500);
  try { return (await (await fetch(ROOT + 'version.json', { cache: 'no-store', signal: stop.signal })).json()).version ?? null; } catch { return null; } finally { clearTimeout(timer); }
}
async function openPage(e, path) {
  const latest = await published();
  fromNetwork = latest !== null && latest !== VERSION;
  // The browser looks for the new worker by itself after each opening. Waiting for it here would keep this one busy and block it.
  if (fromNetwork) try { return await fetch(e.request); } catch { fromNetwork = false; }
  return await kept(path) ?? fetch(e.request);
}
async function file(request, path) {
  if (fromNetwork) try { return await fetch(request); } catch (x) { if (!/(^|\/)img\//.test(path)) throw x; }   // never old code in a new page
  return await kept(path) ?? fetch(request);
}
self.addEventListener('fetch', e => {
  const { request } = e, url = request.url.split(/[?#]/)[0];
  if (request.method !== 'GET' || !url.startsWith(ROOT)) return;
  const path = url.slice(ROOT.length).replace(/(^|\/)index\.html$/, '$1').replace(/^conquete$/, 'conquete.html');   // Cloudflare shows conquete.html as /conquete
  if (!(path in FILES)) return;   // api/, trains/ and the rest go straight to the site
  e.respondWith(request.mode === 'navigate' && /^$|\/$|\.html$/.test(path) ? openPage(e, path) : file(request, path));
});
