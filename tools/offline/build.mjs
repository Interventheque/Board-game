// Lists the files of the game and writes sw.js and version.json at the root. Wrangler runs it
// before each deployment and each test (see wrangler.jsonc), so the list is never out of date.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { GAMES } from '../../js/games.js';
const root = new URL('../../', import.meta.url);
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 16);
const inside = folder => readdirSync(new URL(folder, root), { withFileTypes: true }).filter(f => !f.name.startsWith('.'))
  .flatMap(f => f.isDirectory() ? inside(`${folder}${f.name}/`) : [folder + f.name]);

// The home page and Conquête are at the root. The other games of js/games.js are kept too, each under the address of its folder. trains/ keeps its own files.
export function build() {
  const files = {}, folders = GAMES.map(g => `${g.id}/`);
  for (const page of ['', ...folders]) files[page] = hash(readFileSync(new URL(`${page}index.html`, root)));
  files['conquete.html'] = hash(readFileSync(new URL('conquete.html', root)));
  for (const path of ['manifest.json', 'conquete.json', ...['css/', 'fonts/', 'img/', 'js/', ...folders].flatMap(inside)].sort()) if (!/\.txt$|(^|\/)index\.html$/.test(path)) files[path] = hash(readFileSync(new URL(path, root)));
  const source = readFileSync(new URL('sw.js', import.meta.url), 'utf8'), version = hash(source + JSON.stringify(files));
  return { version, files, worker: source.replace('__VERSION__', version).replace('__FILES__', () => JSON.stringify(files, null, 1)) };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { version, files, worker } = build();
  writeFileSync(new URL('sw.js', root), worker); writeFileSync(new URL('version.json', root), JSON.stringify({ version }));
  console.log(`Hors ligne : ${Object.keys(files).length} fichiers, version ${version}`);
}
