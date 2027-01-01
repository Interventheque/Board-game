// The list of files kept on the device: everything the page asks for is there, and trains/ is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL, GAMES } from '../js/games.js';
import { build } from '../tools/offline/build.mjs';

const { files, worker, version } = build(), read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every file the page, the styles and the code ask for is kept', () => {
  const asked = [...read('index.html').matchAll(/(?:href|src)="([^"#]+)"/g), ...read('conquete.html').matchAll(/(?:href|src)="([^"#]+)"/g)].map(m => m[1]), from = (base, path) => new URL(path, `https://x/${base}`).pathname.slice(1);
  for (const css of ['css/style.css', 'css/fonts.css']) asked.push(...[...read(css).matchAll(/url\((\.\.[^)]+)\)/g)].map(m => from(css, m[1])).filter(p => !p.startsWith('trains/')));
  for (const js of Object.keys(files).filter(p => p.endsWith('.js'))) asked.push(...[...read(js).matchAll(/(?:from|import) '(\.[^']+)'/g)].map(m => from(js, m[1])));
  assert.ok(asked.length > 30); for (const path of asked) assert.ok(path in files, path);
});
test('each game of the list has its page and its picture, and everything they ask for is kept', () => {
  for (const { id } of GAMES) {
    assert.ok(`${id}/` in files && `${id}/img/carte.webp` in files && !(`${id}/index.html` in files), id);
    for (const [, path] of read(`${id}/index.html`).matchAll(/(?:href|src)="([^"#]+)"/g)) assert.ok(new URL(path, `https://x/${id}/`).pathname.slice(1) in files, `${id}: ${path}`);
  }
});
test('the home page shows the seven games, and the way to each is kept', () => {
  assert.deepEqual(ALL.map(g => g.name), ['Block-S', 'Corridor', '4 en ligne', 'Pivot', 'Bataille navale', 'Conquête', 'Trains du Canada']);
  for (const g of ALL) { assert.ok(g.picture in files, g.picture); assert.ok(g.id === 'trains' || g.page in files, g.page); }
});
test('nothing comes from another site', () => assert.ok(![read('index.html'), read('conquete.html'), read('css/home.css'), read('css/style.css'), read('css/fonts.css')].some(t => /(?:href="|url\(|@import )https?:/.test(t))));
test('the other game, the server and the tools stay out', () => assert.ok(!Object.keys(files).some(p => /^(trains|server|tools|tests|docs)\//.test(p))));
test('the worker is complete', () => { new Function(worker); assert.ok(worker.includes(version) && !/__[A-Z]+__/.test(worker)); });
// An icon added to the Home Screen opens the home page and keeps every game inside it, full screen: its scope is the folder of start_url.
test('one Home Screen icon covers the home page and every game', () => {
  const m = JSON.parse(read('manifest.json')), at = 'https://x/manifest.json', start = new URL(m.start_url, at), scope = new URL(m.scope ?? '.', start).href;
  assert.equal(start.href, 'https://x/'); assert.ok(['fullscreen', 'standalone'].includes(m.display));
  for (const g of ALL) assert.ok(new URL(g.page, at).href.startsWith(scope), g.page);
  for (const page of ['index.html', 'conquete.html', 'block-s/index.html', 'corridor/index.html']) assert.equal(new URL(/rel="manifest" href="([^"]+)"/.exec(read(page))[1], `https://x/${page}`).href, at, page);
});
// These games can also have an icon of their own: it opens on the game, and the way back to the home page stays full screen.
for (const id of ['bataille-navale', 'quatre-en-ligne', 'pivot']) test(`the icon of ${id} opens the game and still covers the home page`, () => {
  assert.ok(read(`${id}/index.html`).includes('rel="manifest" href="manifest.json"')); const m = JSON.parse(read(`${id}/manifest.json`)), at = `https://x/${id}/manifest.json`;
  assert.equal(new URL(m.start_url, at).href, `https://x/${id}/`); assert.equal(new URL(m.scope, at).href, 'https://x/'); assert.ok(`${id}/img/icone.png` in files && `${id}/manifest.json` in files);
});
