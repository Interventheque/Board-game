// Plays without network in a real browser. Needs Playwright:  node tests/offline-check.mjs [folder for pictures]
// It serves a copy of the game, then cuts it, makes it hang and puts a second version online.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { ALL, GAMES } from '../js/games.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2], repo = new URL('../', import.meta.url).pathname, site = mkdtempSync(join(tmpdir(), 'conquete-'));
for (const f of ['index.html', 'conquete.html', 'conquete.json', 'manifest.json', 'css', 'fonts', 'img', 'js', 'tools', 'trains', ...GAMES.map(g => g.id)]) cpSync(join(repo, f), join(site, f), { recursive: true });
const publish = () => execFileSync('node', [join(site, 'tools/offline/build.mjs')]);
publish();

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let noTrains = true, mode = 'up', asked = [], stuck = [];
const server = createServer((q, r) => {
  const path = new URL(q.url, 'http://x').pathname;
  if (mode === 'cut') return q.socket.destroy();
  if (mode === 'hang') return stuck.push(q.socket);
  asked.push(path);
  if (path === '/api/etat') return r.writeHead(200, { 'content-type': 'application/json' }).end('{"online":true}');
  if (path === '/conquete.html') return r.writeHead(307, { location: '/conquete' + new URL(q.url, 'http://x').search }).end();   // as Cloudflare does
  if (noTrains && path.startsWith('/trains/')) return r.writeHead(404).end();
  try { const f = path === '/conquete' ? 'conquete.html' : path.endsWith('/') ? path + 'index.html' : path, d = readFileSync(join(site, f)); r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'text/plain', 'cache-control': 'public, max-age=0, must-revalidate' }).end(d); } catch { r.writeHead(404).end(); }
}).listen(0);
await new Promise(ok => server.once('listening', ok));
const home = `http://localhost:${server.address().port}/?hors-ligne`, base = home.replace('?', 'conquete.html?');
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 });
await context.addInitScript(() => location.protocol === 'http:' && localStorage.setItem('spqr-tutoriel', '1'));
const errors = []; context.on('weberror', e => errors.push(String(e.error())));
let page = await context.newPage();
const kept = text => page.waitForFunction(t => document.querySelector('#kept')?.textContent.includes(t), text, { timeout: 12000 });
const reopen = async () => { await page.close(); page = await context.newPage(); const t = Date.now(); await page.goto(base); await page.waitForSelector('.players'); return Date.now() - t; };
const shot = name => pictures && page.screenshot({ path: join(pictures, name) });
const step = text => console.log('ok  ' + text);

await page.goto(home); await page.waitForSelector('nav a'); assert.equal(await page.locator('nav a').count(), ALL.length); await kept('sauf les trains'); step('the home page says so when the trains could not be kept');
noTrains = false; await page.reload(); await kept('✓ Prêt'); assert.equal(await page.evaluate(() => localStorage.getItem('trains-pret')), 'oui'); await shot('accueil.png'); step('the home page keeps every game, the trains too');
await page.goto(base); if (!await page.$('.players')) await page.click('#dlg button:last-of-type'); await page.waitForSelector('.players');
await kept('Prêt'); await page.waitForSelector('[data-do=table]'); await shot('en-ligne.png'); step('first opening: the whole game is kept');
asked = []; await reopen(); await page.waitForSelector('[data-do=table]'); assert.ok(!asked.some(p => /^\/(js|img|css|fonts)\//.test(p)), asked.join()); step('same version: opened from the copy');

for (const how of ['cut', 'hang']) {
  mode = how; const ms = await reopen(); await page.waitForSelector('text=Demande Internet', { timeout: 12000 }); await kept('Prêt'); await shot(`${how}.png`); step(`${how}: opens in ${ms} ms, and the menu explains`);
}
mode = 'cut'; for (const s of stuck) s.destroy(); await context.setOffline(true); await reopen(); await page.waitForSelector('text=Demande Internet');
for (const id of ['rome', 'china']) {
  if (id === 'china') await reopen();
  await page.click(`[data-map=${id}]`);
  for (const k of [1, 2]) await page.click(`[data-seat="${k}"][data-kind=bot]`);
  await page.evaluate(() => document.fonts.ready); await page.click('[data-do=new]'); await page.waitForTimeout(5000);
  const broken = await page.evaluate(async () => { const all = [...document.querySelectorAll('image')].map(i => i.href.baseVal).filter(h => h && !h.startsWith('data:')); const bad = []; for (const h of new Set(all)) { const i = new Image(); i.src = h; await i.decode().catch(() => bad.push(h)); } return [all.length, bad]; });
  assert.ok(broken[0] > 0); assert.deepEqual(broken[1], []);
  assert.ok(await page.evaluate(async () => (await Promise.all(['700 20px Cinzel', '500 20px "Alegreya Sans"', '400 20px "Kaushan Script"'].map(f => document.fonts.load(f)))).every(l => l.length && l[0].status === 'loaded')));
  await shot(`partie-${id}.png`); step(`${id}: a game against two robots starts without network`);
}
await page.goto(home); await page.waitForSelector('nav a'); await kept('✓ Prêt'); await shot('accueil-coupe.png'); await page.click('[data-game=conquete]'); await page.waitForSelector('.players'); await page.click('.home'); await page.waitForSelector('nav a'); step('without network: home, Conquête and back');
await page.click('[data-game=trains]'); await page.click('[data-mode=solo]'); await page.click('[data-a=solo]'); await page.waitForSelector('[data-a=menu]'); await page.waitForTimeout(800); await shot('trains.png'); assert.equal(await page.evaluate(async () => (await caches.keys()).filter(n => n.startsWith('trains-')).length), 1); step('the trains, never opened with network before: a solo game starts without it');
for (const g of GAMES) {
  await page.goto(home.replace('?', `${g.id}/?`)); assert.equal(await page.title(), g.name); await page.waitForSelector('dialog[open] :is([data-do=new], [data-do=jouer])');
  await page.click(':is([data-do=new], [data-do=jouer])'); await page.waitForTimeout(600); await shot(`${g.id}.png`); step(`${g.name}: a game starts without network`);
}
await reopen();
// A new version while a game is under way.
const saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([, v]) => v.includes('"version":1'))));
const before = await saved(); assert.ok(before.length > 100);
const app = join(site, 'js/app.js'); writeFileSync(app, readFileSync(app, 'utf8') + '\ndocument.body.dataset.release = 2;\n'); publish();
mode = 'up'; await context.setOffline(false); await reopen();
assert.equal(await page.evaluate(() => document.body.dataset.release), '2'); step('a new version is played at its first opening');
assert.ok(await page.$('.resume')); assert.equal(await saved(), before); step('the game under way is still there');
const whole = async () => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(), c = await caches.open('conquete'), k = (await c.keys()).filter(x => new URL(x.url).pathname === '/js/app.js'); return !r.installing && !r.waiting && k.length === 1 && (await (await c.match(k[0])).text()).includes('release = 2'); });
for (let i = 0; !await whole(); i++) { assert.ok(i < 100, 'the new version was not kept'); await page.waitForTimeout(100); }
mode = 'cut'; await reopen(); assert.equal(await page.evaluate(() => document.body.dataset.release), '2'); step('and is the one kept for later, without a file of the old one');
// The browser cleared the files but not the worker.
mode = 'up'; await page.evaluate(() => caches.delete('conquete')); await reopen(); await page.waitForTimeout(500); await kept('Prêt'); mode = 'cut'; await reopen(); step('a cleared copy is made again');
// The connection comes back while the menu is open, and an invitation waits for it.
await page.waitForSelector('text=Demande Internet'); mode = 'up'; await page.evaluate(() => dispatchEvent(new Event('online'))); await page.waitForSelector('[data-do=table]'); step('the menu opens up when the connection is back');
mode = 'cut'; await page.goto(home.replace('?', '?partie=ABCDEFGH&')); await page.waitForSelector('text=Le serveur ne répond pas'); step('an invitation opened without network says why');
assert.deepEqual(errors, []);
await browser.close(); server.closeAllConnections(); server.close();
