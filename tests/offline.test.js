// The list of files kept on the device: everything the page asks for is there, and trains/ is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../tools/offline/build.mjs';

const { files, worker, version } = build(), read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every file the page, the styles and the code ask for is kept', () => {
  const asked = [...read('index.html').matchAll(/(?:href|src)="([^"#]+)"/g)].map(m => m[1]), from = (base, path) => new URL(path, `https://x/${base}`).pathname.slice(1);
  for (const css of ['css/style.css', 'css/fonts.css']) asked.push(...[...read(css).matchAll(/url\((\.\.[^)]+)\)/g)].map(m => from(css, m[1])).filter(p => !p.startsWith('trains/')));
  for (const js of Object.keys(files).filter(p => p.endsWith('.js'))) asked.push(...[...read(js).matchAll(/(?:from|import) '(\.[^']+)'/g)].map(m => from(js, m[1])));
  assert.ok(asked.length > 30); for (const path of asked) assert.ok(path in files, path);
});
test('nothing comes from another site', () => assert.ok(![read('index.html'), read('css/style.css'), read('css/fonts.css')].some(t => /(?:href="|url\(|@import )https?:/.test(t))));
test('the other game, the server and the tools stay out', () => assert.ok(!Object.keys(files).some(p => /^(trains|server|tools|tests|docs)\//.test(p))));
test('the worker is complete', () => { new Function(worker); assert.ok(worker.includes(version) && !/__[A-Z]+__/.test(worker)); });
