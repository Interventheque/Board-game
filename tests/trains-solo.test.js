// Le mode solo de « Trains du Canada » et sa copie hors ligne, sans navigateur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { decider } from '../trains/js/robots.js';
import { finie } from '../trains/js/salle.js';
import { bloc, lire } from '../tools/trains-horsligne.mjs';

const memoire = new Map();
globalThis.localStorage = { getItem: k => memoire.get(k) ?? null, setItem: (k, x) => memoire.set(k, String(x)), removeItem: k => memoire.delete(k) };
const { Local, gardee, preparer } = await import('../trains/js/local.js');
const attendre = ms => new Promise(ok => setTimeout(ok, ms));

// Joue avec les seules données que l'écran reçoit. Toutes les dix décisions, l'app se ferme et la partie gardée reprend.
async function partie(niveaux) {
  let v = null, seq = -1, n = 0, reprises = 0, l; const recus = [], recevoir = m => { assert.notEqual(m.t, 'refus', m.code); recus.push(m); if (m.t === 'etat') { v = m.state; seq = m.seq; } if (m.t === 'coups') for (const e of m.steps) { assert.equal(e.seq, seq + 1); seq = e.seq; v = e.state; } };
  const ouvrir = salle => { l = new Local(salle, recevoir); l.ouvrir(); };
  ouvrir(preparer(niveaux));
  for (let garde = 0; v.phase !== 'fin'; garde++) {
    assert.ok(garde < 60000, 'la partie avance');
    if (!(v.phase === 'choix' && v.J[0].offre.length) && !(v.phase === 'jeu' && v.tour === 0)) { await attendre(2); continue; }
    if (++n % 10 === 0) { l.fermer(); const s = gardee(); assert.ok(s, 'une partie gardée'); ouvrir(s); reprises++; continue; }
    assert.ok(l.jouer(decider(v, 0, 'difficile', Math.random)));
  }
  await attendre(60); l.fermer(); return { v, recus, l, reprises };
}
test('solo : des parties complètes contre 1, 2 et 3 robots, avec des reprises', async () => {
  for (const niveaux of [['facile'], ['moyen', 'difficile'], ['facile', 'moyen', 'difficile']]) {
    memoire.clear(); const { v, recus, l, reprises } = await partie(niveaux);
    assert.equal(v.nb, niveaux.length + 1); assert.equal(v.score.J.length, v.nb); assert.ok(reprises > 2);
    for (const m of recus) for (const s of m.t === 'etat' ? [m.state] : m.steps.map(e => e.state)) s.J.forEach((x, j) => j && assert.ok(!('m' in x) && !('offre' in x), 'la main d’un robot reste cachée'));
    for (const m of recus) if (m.t === 'coups') for (const e of m.steps) for (const x of e.ev) if (x.t === 'pige' && x.k < 0 && x.j) assert.equal(x.c, null);
    assert.ok(finie(gardee()), 'la partie finie attend qu’on voie son résultat'); l.dire({ t: 'vu' }); assert.equal(gardee(), null);
  }
});
test('solo : un coup interdit est refusé sans rien changer, et une partie abîmée est ignorée', () => {
  memoire.clear(); const M = [], s = preparer(['moyen']), l = new Local(s, m => M.push(m)), avant = JSON.stringify(s.etat);
  assert.equal(l.jouer({ type: 'piger', k: 0 }), false); assert.equal(M[0].t, 'refus'); assert.equal(JSON.stringify(s.etat), avant); l.fermer();
  memoire.set('trains-solo', '{"jeu":"trains"'); assert.equal(gardee(), null); memoire.set('trains-solo', '{"jeu":"trains","version":1}'); assert.equal(gardee(), null);
});

// ---------- hors ligne
test('hors ligne : la liste des fichiers est à jour (sinon : node tools/trains-horsligne.mjs)', () => assert.ok(lire().includes(bloc())));
test('hors ligne : tout ce que le jeu charge est dans la liste', () => {
  const liste = new Set(Object.keys(JSON.parse(/FICHIERS = ([^]*?);/.exec(lire())[1]))), T = new URL('../trains/', import.meta.url), lis = f => readFileSync(new URL(f === './' ? 'index.html' : f, T), 'utf8');
  const voulu = (de, f) => { const u = new URL(f, new URL(de === './' ? './' : de, 'http://x/trains/')).pathname, n = u.startsWith('/trains/') ? u.slice(8) : '..' + u; assert.ok(liste.has(n), `${de} demande ${f}`); };
  for (const f of liste) {
    if (/\.js$/.test(f)) for (const m of lis(f).matchAll(/from '([^']+)'/g)) voulu(f, m[1]);
    if (/\.css$/.test(f)) for (const m of lis(f).matchAll(/url\(([^)]+)\)/g)) voulu(f, m[1]);
    if (f === './') for (const m of lis(f).matchAll(/(?:href|src)="([^"]+)"/g)) voulu(f, m[1]);
    if (/\.(js|css)$|\.\/$/.test(f)) assert.ok(!/(?:src|href)="https?:|url\(https?:|@import/.test(lis(f)), f + ' ne charge rien d’un autre site');
  }
  for (const j of [0, 1, 2, 3]) for (const q of [0, 1, 2, 3]) assert.ok(liste.has(`img/trains-${j}-${q}.webp`));
});
// Un faux navigateur, juste assez pour faire tourner sw.js : des caches, un réseau qu'on coupe, et le passage d'une version à l'autre.
function appareil() {
  const caches = new Map(), R = { site: null, coupe: false, demandes: [] }, messages = [];
  const api = { async open(n) { if (!caches.has(n)) caches.set(n, new Map()); const c = caches.get(n); return { match: async u => c.get(String(u))?.clone(), put: async (u, r) => { c.set(String(u), r); } }; }, keys: async () => [...caches.keys()], delete: async n => caches.delete(n) };
  const fetch = async u => { u = String(u.url ?? u); R.demandes.push(u); if (R.coupe) throw new TypeError('réseau coupé'); const f = R.site(new URL(u).pathname); return f === null ? new Response('', { status: 404 }) : new Response(f, { headers: { 'content-type': 'x/y' } }); };
  const lancer = code => { const E = {}, self = { location: { href: 'https://jeu.test/trains/sw.js' }, addEventListener: (t, f) => { E[t] = f; }, clients: { matchAll: async () => [{ postMessage: m => messages.push(m) }], claim: async () => {} }, skipWaiting: () => { self.passe = true; } };
    vm.runInNewContext(code, { self, caches: api, fetch, crypto, URL, Response, Uint8Array, Promise, Set, Object, Math, Error });
    const attendre = async (t, d = {}) => { let p; E[t]({ ...d, waitUntil: x => { p = x; } }); await p; };
    return { installer: () => attendre('install'), activer: () => attendre('activate'), dire: m => attendre('message', { data: m }), self,
      demander: async (url, mode = 'cors', method = 'GET') => { let r = 'réseau'; E.fetch({ request: { url, mode, method }, respondWith: p => { r = p; } }); return await r; } }; };
  return { R, caches, messages, lancer };
}
const disque = chemin => { const f = chemin === '/trains/' ? '/trains/index.html' : chemin; try { return readFileSync(new URL('..' + f, import.meta.url)); } catch { return null; } };
test('hors ligne : réseau coupé, le jeu au complet vient de la copie', async () => {
  const a = appareil(); a.R.site = disque; a.caches.set('conquete-1', new Map()); const sw = a.lancer(lire()); await sw.installer(); await sw.activer(); a.R.coupe = true; const n = a.R.demandes.length;
  const page = await sw.demander('https://jeu.test/trains/?x=1', 'navigate'); assert.match(await page.text(), /Trains du Canada/);
  for (const f of ['js/app.js', 'css/trains.css', 'img/trains-3-0.webp', 'fonts/josefin-sans-700.woff2', '../js/qr.js']) assert.equal((await sw.demander(new URL(f, 'https://jeu.test/trains/').href)).status, 200, f);
  assert.equal(a.R.demandes.length, n, 'aucune demande au réseau');
  for (const [u, mode, m] of [['https://jeu.test/api/etat'], ['https://jeu.test/', 'navigate'], ['https://jeu.test/js/app.js'], ['https://jeu.test/api/parties', 'cors', 'POST']]) assert.equal(await sw.demander(u, mode, m), 'réseau', u);
  await sw.dire({ t: 'verifier' }); assert.equal(a.messages.at(-1).t, 'pret'); assert.ok(a.caches.has('conquete-1'), 'les caches des autres jeux restent');
});
test('hors ligne : une nouvelle version remplace l’ancienne en entier, ou pas du tout', async () => {
  const a = appareil(); a.R.site = disque; const v1 = a.lancer(lire()); await v1.installer(); await v1.activer();
  const { createHash } = await import('node:crypto'), neuf = Buffer.from('export const neuf = 1;'), h = createHash('sha256').update(neuf).digest('hex').slice(0, 16);
  const code2 = lire().replace(/("js\/sons\.js": ")[0-9a-f]+/, `$1${h}`).replace(/VERSION = '[^']+'/, "VERSION = 'deux'");
  // Le site sert encore l'ancien fichier : la nouvelle copie est refusée et l'ancienne continue.
  const rate = a.lancer(code2); await assert.rejects(rate.installer()); assert.match(await (await v1.demander('https://jeu.test/trains/js/sons.js')).text(), /sifflet/);
  // Le site est à jour : un seul fichier est téléchargé, et la partie ouverte garde l'ancienne version jusqu'à l'accueil.
  a.R.site = c => c === '/trains/js/sons.js' ? neuf : disque(c); a.R.demandes.length = 0; const v2 = a.lancer(code2); await v2.installer(); assert.deepEqual(a.R.demandes, ['https://jeu.test/trains/js/sons.js']);
  assert.match(await (await v1.demander('https://jeu.test/trains/js/sons.js')).text(), /sifflet/); assert.ok(!v2.self.passe); await v2.dire({ t: 'prendre' }); assert.ok(v2.self.passe);
  await v2.activer(); assert.equal(await (await v2.demander('https://jeu.test/trains/js/sons.js')).text(), String(neuf)); assert.deepEqual([...a.caches.keys()], ['trains-deux']);
});
test('hors ligne : une copie interrompue reprend où elle en était', async () => {
  const a = appareil(); let n = 0; a.R.site = c => ++n > 20 ? null : disque(c); const sw = a.lancer(lire()); await assert.rejects(sw.installer()); await attendre(50); const faits = [...a.caches.values()][0].size; assert.ok(faits > 5);
  a.R.site = disque; a.R.demandes.length = 0; await sw.installer(); assert.equal(a.R.demandes.length + faits, Object.keys(JSON.parse(/FICHIERS = ([^]*?);/.exec(lire())[1])).length);
});
