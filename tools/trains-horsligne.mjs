// Écrit dans trains/sw.js la liste des fichiers à garder pour jouer hors ligne, avec l'empreinte de chacun.
// node tools/trains-horsligne.mjs   (à relancer après chaque changement dans trains/, ou de js/fullscreen.js, js/no-zoom.js, js/qr.js et js/music.js)
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const ICI = new URL('../trains/', import.meta.url), hache = b => createHash('sha256').update(b).digest('hex').slice(0, 16);
export function bloc() {
  const noms = readdirSync(ICI, { recursive: true, withFileTypes: true }).filter(x => x.isFile()).map(x => `${x.parentPath ?? x.path}/${x.name}`.replaceAll('\\', '/').split('/trains/').at(-1).replace(/^\/+/, '').replace('//', '/'))
    .filter(f => f !== 'sw.js' && !f.startsWith('server/') && !f.endsWith('.txt') && !f.split('/').some(x => x.startsWith('.'))).concat('../js/fullscreen.js', '../js/no-zoom.js', '../js/qr.js', '../js/music.js', '../js/volume.js').sort();
  const liste = Object.fromEntries(noms.map(f => [f === 'index.html' ? './' : f, hache(readFileSync(new URL(f, ICI)))]));
  return `/* liste */\nconst FICHIERS = ${JSON.stringify(liste, null, 1)};\nconst VERSION = '${hache(JSON.stringify(liste))}';\n/* fin */`;
}
export const lire = () => readFileSync(new URL('sw.js', ICI), 'utf8');
if (process.argv[1]?.endsWith('trains-horsligne.mjs')) writeFileSync(new URL('sw.js', ICI), lire().replace(/\/\* liste \*\/[^]*?\/\* fin \*\//, bloc));
