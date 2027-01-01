// Joue des parties complètes de « Trains du Canada » contre un vrai serveur, avec un iPad et des téléphones :
//   npm run online            (dans une autre fenêtre)
//   node tests/trains-server-check.mjs [adresse]
import assert from 'node:assert/strict';
import { decider } from '../trains/js/robots.js';
const base = process.argv[2] ?? 'http://localhost:8787';
const post = async (chemin, d) => { const r = await fetch(base + chemin, { method: 'POST', body: JSON.stringify(d) }); return { status: r.status, ...await r.json() }; };
class Appareil {
  constructor(code, token, coupures = 0) { Object.assign(this, { code, token, coupures, coups: 0, retours: 0, recu: [] }); this.fini = new Promise((ok, no) => { this.ok = ok; this.no = no; }); this.ouvrir(); }
  ouvrir() {
    const ws = this.ws = new WebSocket(`${base.replace('http', 'ws')}/api/parties/${this.code}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'bonjour', token: this.token })); ws.onerror = () => ws === this.ws && this.no(new Error('connexion'));
    ws.onmessage = e => { if (ws === this.ws) try { this.recevoir(JSON.parse(e.data)); } catch (x) { this.no(x); } };
  }
  dire(m) { this.ws.send(JSON.stringify(m)); }
  recevoir(m) {
    this.recu.push(m.t); if (m.t === 'refus') throw new Error('refusé : ' + m.code);
    if (m.t === 'etat') { this.side = m.side; this.choisi = false; }
    const d = m.t === 'coups' ? m.steps.at(-1) : m; if (!d.state) return;
    // Aucun message ne doit contenir la main ou les trajets d'une autre place.
    for (const e of m.t === 'coups' ? m.steps : [m]) { e.state.J.forEach((J, j) => { assert.ok(j === this.side || !('m' in J) && !('offre' in J) && (e.state.phase === 'fin' || !('t' in J)), 'une main a fui'); }); assert.equal(typeof e.state.pioche, 'number'); for (const x of e.ev ?? []) if (x.t === 'pige' && x.k === -1) assert.equal(x.c === null, x.j !== this.side, 'une carte du paquet a fui'); else if (x.t === 'voie') assert.deepEqual(Object.keys(x).sort(), ['i', 'j', 'k', 'l', 'n', 'pts', 'q', 't'], 'seules les cartes payées se montrent'); }
    if (m.t === 'coups' && this.seq !== undefined) assert.equal(m.steps[0].seq, this.seq + 1, 'aucun coup ne manque');
    this.seq = d.seq; const s = this.etat = d.state; if (s.phase === 'fin') return this.ok();
    if (this.side === 9) return;
    const moi = s.J[this.side], choisir = s.phase === 'choix' && moi.offre.length; if (!choisir && (s.phase !== 'jeu' || s.tour !== this.side)) return;
    if (choisir) { if (this.choisi) return; this.choisi = true; }   // sa réponse est en route
    if (this.coupures && ++this.coups % this.coupures === 0) { this.retours++; this.seq = undefined; this.ws.close(); return this.ouvrir(); }
    this.dire({ t: 'coup', seq: this.seq, action: decider(s, this.side, 'moyen', Math.random) });
  }
}
const tables = [['joueur', 'robot'], ['joueur', 'joueur'], ['joueur', 'joueur', 'joueur'], ['joueur', 'robot', 'robot'], ['joueur', 'joueur', 'joueur', 'joueur'], ['joueur', 'robot', 'joueur', 'robot']];
await Promise.all(tables.map(async (places, n) => {
  const { code, ...ipad } = await post('/api/parties', { jeu: 'trains', places, niveaux: ['facile', 'moyen', 'difficile', 'facile'] }); assert.equal(ipad.side, 9);
  const table = new Appareil(code, ipad.token), gens = [];
  for (const _ of places.filter(x => x === 'joueur')) { const r = await post(`/api/parties/${code}/rejoindre`, { name: 'Jay' + gens.length }); assert.equal(r.status, 200); gens.push(new Appareil(code, r.token, n % 2 ? 9 : 0)); }
  assert.equal((await post(`/api/parties/${code}/rejoindre`, {})).status, 409);
  await new Promise(ok => setTimeout(ok, 300)); assert.ok(!table.etat, 'la partie attend que chacun touche sa place'); table.dire({ t: 'assis', cotes: [0, 1, 3, 2].slice(0, places.length) });
  await Promise.all([table, ...gens].map(x => x.fini)); for (const g of gens) { assert.deepEqual(g.etat.score, table.etat.score); assert.deepEqual(g.etat.voie, table.etat.voie); }
  console.log(`${places.join(', ')} : finie après ${table.etat.coups} tours, ${table.etat.score.J.map(x => x.total).join(' / ')}, ${gens.reduce((t, g) => t + g.retours, 0)} reconnexions`);
  // Le code de retour : un nouveau téléphone prend la place, l'ancien la perd.
  if (n === 2) { const attend = new Promise(ok => { const avant = table.recevoir.bind(table); table.recevoir = m => m.t === 'place' && m.key ? ok(m.key) : avant(m); }); table.dire({ t: 'place', side: 1 }); const r = await post(`/api/parties/${code}/place`, { key: await attend }); assert.equal(r.side, 1); assert.equal((await post(`/api/parties/${code}/place`, { key: 'x' })).status, 404); }
  for (const x of [table, ...gens]) x.ws.close();
}));
// Un téléphone pour deux : il passe d'une place à l'autre, et ne reçoit que la main de celle qui joue.
{
  const { code, ...ipad } = await post('/api/parties', { jeu: 'trains', places: ['joueur', 'joueur', 'joueur'], duree: 'courte' }), P = []; for (const nom of ['Un', 'Deux', 'Trois']) P.push(await post(`/api/parties/${code}/rejoindre`, { name: nom }));
  const table = new Appareil(code, ipad.token), seul = new Appareil(code, P[1].token), ws = new WebSocket(`${base.replace('http', 'ws')}/api/parties/${code}/ws`), lus = []; let side = 0, passes = 0, lache = 0, attend = 0; const gardes = new Set();
  const saluer = k => { attend = k; ws.send(JSON.stringify({ t: 'bonjour', token: P[k].token, avec: [P[2 - k].token] })); };
  const fini = new Promise((ok, no) => { ws.onmessage = e => { try {
    const m = JSON.parse(e.data); lus.push(m.t); if (m.t === 'refus') throw Error(m.code); if (m.t === 'lache') { lache++; return; } const d = m.t === 'coups' ? m.steps.at(-1) : m; if (!d.state) return; if (m.t === 'etat') { side = m.side; if (m.held) assert.deepEqual(m.held, [2 - side]); }
    d.state.J.forEach((J, j) => assert.ok(j === side || !('m' in J), 'la main de l’autre joueur du téléphone a fui')); const s = d.state; if (s.phase === 'fin') return ok(); if (side !== attend || s.phase === 'choix' && gardes.has(side) && s.J[side].offre.length) return;
    const j = s.phase === 'choix' ? [side, 2 - side].find(k => s.J[k].offre?.length || s.J[k].no) : s.tour; if (j === undefined || j === 1) return; if (j !== side) { passes++; return saluer(j); }
    if (s.phase === 'choix') gardes.add(side); ws.send(JSON.stringify({ t: 'coup', seq: d.seq ?? m.seq, action: decider(s, side, 'moyen', Math.random) }));
  } catch (x) { no(x); } }; });
  await new Promise(ok => { ws.onopen = ok; }); saluer(0); await new Promise(ok => setTimeout(ok, 200)); table.dire({ t: 'assis', cotes: [0, 1, 3] }); await Promise.all([table.fini, seul.fini, fini]);
  assert.ok(passes > 10); assert.equal(table.etat.J[0].w <= 24, true);
  // Le joueur reprend sa place sur son propre téléphone : le téléphone partagé la rend.
  const neuf = new Appareil(code, P[2 - side].token); await new Promise(ok => setTimeout(ok, 300)); assert.equal(lache, 1); for (const x of [table, seul, neuf, { ws }]) x.ws.close();
  console.log(`un téléphone pour deux : ${passes} passages`);
}
for (const c of ['/trains/server/partie.js', '/tests/trains.test.js', '/tools/trains-tournoi.mjs']) assert.equal((await fetch(base + c)).status, 404, c);
for (const c of ['/trains/', '/trains/js/app.js', '/trains/img/fond.webp', '/js/qr.js']) assert.equal((await fetch(base + c)).status, 200, c);
console.log('ok'); process.exit(0);
