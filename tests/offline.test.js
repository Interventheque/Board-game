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
test('the home page shows the games, and the way to each is kept', () => {
  assert.deepEqual(ALL.map(g => g.name), ['Block-S', 'Corridor', '4 en ligne', 'Pivot', 'Crokinole', 'Mémoire', 'Siete', 'Doce', 'Cuatro', 'Menteur', 'Dessine et devine', 'Devine le mot', 'L’imposteur', 'Longueur d’onde', 'La bonne année', 'Bataille navale', 'Conquête', 'Trains du Canada']);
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
});
// Each game can also have an icon of its own: it opens on the menu of the game, and the way back to the home page stays full screen.
test('the icon of each game opens that game, with its own name and picture', () => {
  const seen = new Set();
  for (const g of ALL) {
    const html = read(g.page.endsWith('/') ? `${g.page}index.html` : g.page), at = new URL(g.page, 'https://x/'), link = rel => new URL(new RegExp(`rel="${rel}" href="([^"]+)"`).exec(html)[1], at), path = u => u.pathname.slice(1), from = link('manifest');
    const m = JSON.parse(read(path(from))), icon = new URL(m.icons[0].src, from).href;
    assert.equal(new URL(m.start_url, from).href, at.href, g.id); assert.ok(['fullscreen', 'standalone'].includes(m.display), g.id);
    assert.equal(link('apple-touch-icon').href, icon, g.id); assert.ok(html.includes(`name="apple-mobile-web-app-title" content="${g.name}"`) && html.includes('name="apple-mobile-web-app-capable" content="yes"'), g.id);
    assert.ok(!seen.has(icon) && !seen.has(m.name), g.id); seen.add(icon); seen.add(m.name);
    assert.equal(new URL(m.scope, from).href, 'https://x/', g.id);
    if (g.id !== 'trains') { assert.ok(path(from) in files && path(new URL(icon)) in files, g.id); }
  }
});
// Jay: the browser must not zoom in any game. Each page reaches js/no-zoom.js through its own code.
test('every page keeps the browser from zooming', () => {
  for (const page of ['index.html', ...ALL.map(g => g.page.endsWith('/') ? `${g.page}index.html` : g.page)]) {
    const html = read(page), seen = new Set(), todo = [new URL(/type="module" src="([^"]+)"/.exec(html)[1], `https://x/${page}`).pathname.slice(1)];
    while (todo.length) { const f = todo.pop(); if (seen.has(f)) continue; seen.add(f); for (const [, p] of read(f).matchAll(/(?:from |import |import\()'(\.[^']+)'/g)) todo.push(new URL(p, `https://x/${f}`).pathname.slice(1)); }
    assert.ok(seen.has('js/no-zoom.js') && /user-scalable=no/.test(html), page);
  }
});
