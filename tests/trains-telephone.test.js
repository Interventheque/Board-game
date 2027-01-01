// Le téléphone d'un joueur, sans navigateur : ce qui est écrit à l'écran pendant une partie complète.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const noeud = () => ({ innerHTML: '', setAttribute() {}, textContent: '', dataset: {}, style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, E: {}, addEventListener(t, f) { this.E[t] = f; }, querySelector: () => null, enfants: [], append(x) { this.enfants.push(x); x.parent = this; }, remove() { if (this.parent) this.parent.enfants = this.parent.enfants.filter(x => x !== this); } });
const dlg = Object.assign(noeud(), { open: false, showModal() { this.open = true; }, close() { this.open = false; } }), F = {}, D = {};
Object.assign(globalThis, { addEventListener: (t, f) => { F[t] = f; }, removeEventListener() {}, location: { search: '', origin: 'http://x', pathname: '/trains/' }, localStorage: { getItem: () => null, setItem() {} },
  document: { visibilityState: 'visible', body: noeud(), documentElement: noeud(), querySelector: () => null, getElementById: () => dlg, createElement: noeud, addEventListener: (t, f) => { D[t] = f; }, removeEventListener() {} } });
const { Telephone } = await import('../trains/js/telephone.js'), S = await import('../trains/js/salle.js'), G = await import('../trains/js/regles.js'), { decider } = await import('../trains/js/robots.js'), { resumer } = await import('../trains/js/nouvelles.js');
const hasard = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const nom = t => `${G.NOM[G.TRAJETS[t].a]} – ${G.NOM[G.TRAJETS[t].b]}`, VOIES = new Set(G.LIAISONS.map(l => `${G.NOM[l.a]} – ${G.NOM[l.b]}`));

function table(nb, graine, tenus = [0]) {
  const r = hasard(graine), salle = S.creer('ABCDEFGH', { places: Array(nb).fill('joueur'), duree: 'courte' }); for (let j = 0; j < nb; j++) S.rejoindre(salle, 'Jay' + j); S.asseoir(salle, null);
  const racine = noeud(), tel = new Telephone(racine, () => {}), dits = []; let side = tenus[0];
  const etat = () => tel.recevoir(structuredClone(S.instantane(salle, side))), faire = E => { if (E.length) tel.recevoir(structuredClone({ t: 'coups', steps: E.map(e => S.etapePour(e, side)) })); };
  tel.liaison = { avec: tenus.slice(1).map(k => ({ side: k })), dire: m => { dits.push(m); return true; }, jouer: a => { faire(S.coup(salle, side, a, r)); return true; }, changer: k => { tel.liaison.avec = [...tel.liaison.avec.filter(x => x.side !== k), { side }]; side = k; etat(); } };
  tel.enLigne = true; S.commencer(salle, r); etat();
  const ecran = () => racine.enfants.map(x => x.innerHTML).join('') + (dlg.open ? dlg.innerHTML : '');
  // Rien à l'écran ne doit trahir un trajet de la personne, ni ce qu'elle a réussi.
  const secret = (quoi = '') => { const h = ecran(); for (const k of tenus) for (const t of [...salle.etat.J[k].t, ...salle.etat.J[k].offre]) { if (!VOIES.has(nom(t))) assert.ok(!h.includes(nom(t)), `${quoi} : ${nom(t)}`); assert.ok(!h.includes(`data-t="${t}"`), `${quoi} : trajet ${t}`); } const M = /réussi|Réussit|class="mini"|class="trajet |class="main"/i.exec(h); assert.ok(!M, quoi + ' : ' + h.slice(M?.index - 80, M?.index + 80)); assert.ok(!/réussi|Réussit|class="mini"|class="trajet |class="main"/i.test(h), quoi + ' : un indice'); };
  const tenir = quoi => racine.E.pointerdown({ target: { closest: () => ({ dataset: { quoi } }) } });
  return { salle, tel, r, racine, dits, ecran, secret, tenir, faire, qui: () => side };
}
test('téléphone : « Connexion… » quitte l’écran quand le jeu s’ouvre', () => {
  const racine = noeud(); racine.innerHTML = '<p class="connexion">Connexion…</p>'; new Telephone(racine, () => {}); assert.equal(racine.innerHTML, '');
});
test('téléphone : les trajets restent cachés pendant toute la partie, sauf le doigt sur le bouton', () => {
  const vus = new Set();
  for (let g = 0; g < 6; g++) {
    const T = table(3, 40 + g), { salle, tel, r } = T; T.secret('au départ');
    tel.action({ a: 'voirOffre' }); for (const t of salle.etat.J[0].offre) assert.ok(T.ecran().includes(`data-t="${t}"`)); assert.match(T.ecran(), /Tenez le téléphone vers vous/);
    document.visibilityState = 'hidden'; D.visibilitychange(); T.secret('l’écran s’éteint'); document.visibilityState = 'visible'; tel.action({ a: 'voirOffre' });
    let fini = false;
    for (let n = 0; !fini && n < 2000; n++) {
      const s = salle.etat; if (s.phase === 'fin') { fini = true; break; } const j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour, a = decider(G.vue(s, j), j, 'moyen', r);
      if (j) { T.faire(S.coup(salle, j, a, r)); if (salle.etat.phase === 'jeu' && !salle.etat.J[0].offre.length) T.secret('tour des autres'); continue; }
      if (a.type === 'garder') { if (s.phase === 'choix') { tel.action({ a: 'voirOffre' }); } a.trajets.forEach(t => tel.action({ a: 'cocher', t })); tel.action({ a: 'garder' }); if (salle.etat.phase !== 'fin') T.secret('après le choix'); continue; }
      T.secret('mon tour'); assert.ok(!/class="main"/.test(T.ecran()), 'la main attend qu’on relève le téléphone');
      if (a.type === 'piger') {
        if (r() < .5 && !s.pige) tel.recevoir({ t: 'touche', i: -1, k: 0, carte: a.k }); else { if (!s.pige) tel.action({ a: 'piger' }); assert.match(T.ecran(), s.pige ? /Prenez votre deuxième carte[^]*Vous avez pigé/ : /Prenez une carte/); if (s.pige) vus.add('deuxième'); if (s.pige && s.table.includes(G.LOCO)) { const k = s.table.indexOf(G.LOCO); assert.match(T.ecran(), new RegExp(`data-k="${k}" disabled`)); vus.add('locomotive'); } }
        T.secret('pige'); tel.action({ a: 'prendre', k: a.k }); if (salle.etat.tour === 0 && salle.etat.pige) assert.match(T.ecran(), /Prenez votre deuxième carte/); else if (salle.etat.phase === 'jeu') { assert.match(T.ecran(), /Vos deux cartes|Votre carte/); T.secret('les cartes reçues'); T.tenir('main'); assert.match(T.ecran(), /class="plus">\+[12]/); F.pointerup(); if (r() < .5) { tel.action({ a: 'continuer' }); assert.match(T.ecran(), /C’est à Jay/); } }
      } else if (a.type === 'construire') {
        tel.recevoir({ t: 'touche', i: a.i, k: a.k, carte: null }); T.secret('construire'); const reussit = s.J[0].t.some(t => !G.reussi(s.J[0], t) && G.relie([...s.J[0].voies, a.i], G.TRAJETS[t].a, G.TRAJETS[t].b));
        T.tenir('trajets'); if (reussit) { assert.match(T.ecran(), /Réussi avec cette voie/); vus.add('indice'); } F.pointerup(); T.secret('doigt levé');
        tel.voie.p = tel.paiements().findIndex(p => p.q === a.q && p.l === a.l); tel.action({ a: 'construire' });
      } else if (a.type === 'offre') { tel.action({ a: 'offre' }); T.secret('avant les 3 trajets'); tel.action({ a: 'offreOui' }); } else tel.action({ a: 'passer' });
      if (n % 5 === 0 && salle.etat.phase === 'jeu' && !salle.etat.J[0].offre.length) { T.tenir('main'); for (const t of salle.etat.J[0].t) assert.ok(T.ecran().includes(nom(t))); for (const f of [F.pointerup, F.pointercancel, F.touchend, F.blur, F.pagehide, D.visibilitychange]) { f(); T.secret('recaché'); T.tenir('main'); } F.pointerup(); T.tenir('trajets'); tel.recevoir({ t: 'presents', seats: S.places(salle).map((x, k) => ({ ...x, relais: k ? null : x.relais })) }); F.pointerup(); }
    }
    assert.ok(fini); assert.match(T.ecran(), /Vos trajets secrets/); tel.detruire();
  }
  assert.deepEqual([...vus].sort(), ['deuxième', 'indice', 'locomotive']);
});
test('téléphone partagé : il demande de passer à l’autre, sans rien montrer', () => {
  const T = table(3, 7, [0, 2]), { salle, tel, r } = T; let passes = 0, fini = false;
  for (let n = 0; n < 2000; n++) {
    const s = salle.etat; if (s.phase === 'fin') { fini = true; break; } const j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour;
    if (j === 1) { T.faire(S.coup(salle, 1, decider(G.vue(s, 1), 1, 'moyen', r), r)); continue; }
    if (/data-a="continuer"/.test(T.ecran())) { if (!tel.voit) T.secret('les cartes reçues'); tel.action({ a: 'continuer' }); }
    if (T.qui() !== j) { assert.match(T.ecran(), new RegExp(`Passez le téléphone à Jay${j}`)); assert.ok(!/class="main"|class="billet"/.test(T.ecran())); T.secret('à passer'); passes++; tel.action({ a: 'passe' }); assert.equal(T.qui(), j); T.secret('repris en main'); }
    T.faire(S.coup(salle, j, decider(G.vue(s, j), j, 'moyen', r), r));
  }
  assert.ok(fini); assert.ok(passes > 20);
});
test('depuis votre dernier tour : ce que les autres ont fait, sans leurs cartes du paquet', () => {
  const r = hasard(3), x = S.creer('ABCDEFGH', { places: ['joueur', 'joueur', 'joueur'] }); while (S.rejoindre(x, 'Jay')); S.asseoir(x, null); S.commencer(x, r); let vu = 0;
  const attendu = [[], [], []];
  while (x.etat.phase !== 'fin') {
    const s = x.etat, j = s.phase === 'choix' ? s.J.findIndex(y => y.offre.length) : s.tour, avant = s.phase, [e] = S.coup(x, j, decider(G.vue(s, j), j, 'moyen', r), r);
    if (avant === 'jeu' && x.etat.phase === 'jeu') { for (const k of [0, 1, 2]) if (k !== j) attendu[k].push(...e.ev.filter(f => ['pige', 'voie', 'garde'].includes(f.t)).map(f => f.t)); if (x.etat.tour !== j) attendu[j] = []; for (const k of [0, 1, 2]) { assert.deepEqual(x.recents[k].map(f => f.t), attendu[k]); for (const f of x.recents[k]) { assert.ok(!('trajets' in f)); assert.notEqual(f.j, k); } } }
    for (const f of e.ev) if (f.t === 'pige' && f.k < 0) { const l = x.recents[(j + 1) % 3].findLast(y => y.t === 'pige'); if (l) { assert.equal(l.c, null); vu++; } }
  }
  assert.ok(vu > 10); assert.deepEqual(resumer([{ t: 'pige', j: 1, c: null }, { t: 'pige', j: 1, c: null }, { t: 'pige', j: 2, c: 8 }]).map(y => y.texte), ['a pris 2 cartes au hasard', 'a pris une locomotive']);
});

// ---------- l'inclinaison, avec un capteur simulé
const { Inclinaison, CRANS } = await import('../trains/js/inclinaison.js');
class Capteur {} ; const R = Math.PI / 180;
function capteur({ iphone = false, reponse = 'granted', sans = false } = {}) {
  if (sans) delete globalThis.DeviceMotionEvent; else { globalThis.DeviceMotionEvent = class extends Capteur {}; if (iphone) globalThis.DeviceMotionEvent.requestPermission = async () => { if (reponse === 'erreur') throw Error('NotAllowed'); return reponse; }; }
  let t = 1000; const H = { heure: () => t, changements: 0 }, signe = iphone ? -1 : 1; F.devicemotion = null;
  // angle : entre l'écran et la table. tourne : de quel côté on tient l'appareil (0 debout, 90 couché sur le côté...).
  H.tenir = (I, angle, ms = 600, { tourne = 0, bruit = () => 0 } = {}) => { for (const fin = t + ms; t < fin;) { t += 16; const a = (angle + bruit(t)) * R, h = Math.sin(a) * 9.81; F.devicemotion?.({ accelerationIncludingGravity: { x: signe * h * Math.sin(tourne * R), y: signe * h * Math.cos(tourne * R), z: signe * Math.cos(a) * 9.81 } }); } };
  H.passer = ms => { t += ms; }; return H;
}
const neuf = H => new Inclinaison(() => { H.changements++; }, H.heure);
test('inclinaison : relevé on voit, à plat ou écran vers la table on cache, sur iPhone comme sur Android', async () => {
  for (const iphone of [false, true]) for (const tourne of [0, 90, 180, 270, 37]) {
    const H = capteur({ iphone }), I = neuf(H); if (iphone) { assert.equal(I.etat, 'demander'); await I.permission(); } H.tenir(I, 4, 400, { tourne }); assert.equal(I.etat, 'ok'); assert.ok(!I.voit);
    H.tenir(I, 65, 700, { tourne }); assert.ok(I.voit, `relevé, tourné de ${tourne}`); H.tenir(I, 120, 500, { tourne }); assert.ok(I.voit, 'au-dessus de soi, couché');
    H.tenir(I, 10, 250, { tourne }); assert.ok(!I.voit, 'reposé : caché en moins d’un quart de seconde'); H.tenir(I, 176, 900, { tourne }); assert.ok(!I.voit, 'écran vers la table'); H.tenir(I, 65, 700); H.tenir(I, 178, 300); assert.ok(!I.voit); I.detruire();
  }
});
test('inclinaison : un téléphone qui tremble ne clignote pas, et montrer attend un instant', () => {
  for (const cran of [0, 1, 2]) { const H = capteur(), I = neuf(H); I.regler('cran', cran); const { montre, cache } = CRANS[cran]; assert.ok(montre - cache >= 9);
    H.tenir(I, 5, 300); H.tenir(I, 80, 150); assert.ok(!I.voit, 'un geste trop bref ne montre rien'); H.tenir(I, 5, 400); H.changements = 0;
    H.tenir(I, montre, 4000, { bruit: t => 4 * Math.sin(t / 9) + 3 * Math.sin(t / 47) }); assert.ok(H.changements <= 1, `${H.changements} changements au seuil`); H.tenir(I, montre + 12, 600); assert.ok(I.voit); H.changements = 0; H.tenir(I, montre, 4000, { bruit: t => 5 * Math.sin(t / 11) }); assert.equal(H.changements, 0); I.detruire(); }
});
test('inclinaison : baisser un peu le téléphone cache tout de suite, même encore bien relevé', () => {
  for (const pose of [50, 65, 80]) { const H = capteur(), I = neuf(H), bouge = t => 3 * Math.sin(t / 300) + 2 * Math.sin(t / 40);
    H.tenir(I, pose, 5000, { bruit: bouge }); assert.ok(I.voit); H.changements = 0; H.tenir(I, pose, 20000, { bruit: bouge }); assert.equal(H.changements, 0, 'une main qui bouge un peu garde ses cartes');
    H.tenir(I, pose - 20, 300); assert.ok(!I.voit, `baissé de ${pose} à ${pose - 20}°`); H.tenir(I, pose - 20, 5000, { bruit: t => 2 * Math.sin(t / 40) }); assert.ok(!I.voit, 'reste caché tant qu’on ne le relève pas');
    H.tenir(I, pose, 700); assert.ok(I.voit, 'relevé comme avant');
    for (let a = pose; a > pose - 22; a--) H.tenir(I, a, 100); assert.ok(!I.voit, 'baissé doucement, en deux secondes'); I.detruire(); }
  const H = capteur(), I = neuf(H); H.tenir(I, 85, 250); H.tenir(I, 65, 1500); assert.ok(I.voit); H.changements = 0; for (let a = 65; a > 47; a--) H.tenir(I, a, 1500); assert.ok(I.voit, 'une posture qui change très lentement ne cache rien');
  H.tenir(I, 130, 1500); H.tenir(I, 88, 1500); assert.ok(I.voit, 'couché puis rassis'); I.detruire();
});
test('inclinaison : refus, pas de capteur ou capteur muet, tout reste caché', async () => {
  for (const reponse of ['denied', 'erreur']) { const H = capteur({ iphone: true, reponse }), I = neuf(H); await I.permission(); assert.equal(I.etat, reponse === 'denied' ? 'refuse' : 'demander'); H.tenir(I, 80, 800); assert.ok(!I.voit); I.detruire(); }
  { const H = capteur({ sans: true }), I = neuf(H); assert.equal(I.etat, 'absent'); assert.ok(!I.voit); I.detruire(); }
  { const H = capteur(), I = neuf(H); for (const a of [null, { x: null, y: null, z: null }, undefined]) F.devicemotion({ accelerationIncludingGravity: a }); assert.equal(I.etat, 'attente'); H.tenir(I, 70, 700); assert.ok(I.voit); H.passer(2000); I.verifier(); assert.ok(!I.voit, 'le capteur se tait'); H.tenir(I, 70, 700); assert.ok(I.voit); I.cacher(); assert.ok(!I.voit); I.regler('actif', false); H.tenir(I, 70, 900); assert.ok(!I.voit, 'désactivé'); I.detruire(); }
});
test('téléphone : relevé, la main et les trajets paraissent; reposé, tout disparaît, aussi quand on le partage', () => {
  const H = capteur(), T = table(3, 21, [0, 2]), { salle, tel, r } = T; tel.penche.heure = H.heure; let vues = 0;
  H.tenir(null, 5, 200); T.secret('à plat au départ'); H.tenir(null, 70); for (const t of salle.etat.J[0].offre) assert.ok(T.ecran().includes(`data-t="${t}"`)); H.tenir(null, 5); T.secret('reposé');
  for (let n = 0; salle.etat.phase !== 'fin' && n < 2000; n++) {
    const s = salle.etat, j = s.phase === 'choix' ? s.J.findIndex(x => x.offre.length) : s.tour; H.tenir(null, n % 2 ? 72 : 6);
    if (j === 1) { T.faire(S.coup(salle, 1, decider(G.vue(s, 1), 1, 'moyen', r), r)); continue; }
    if (/data-a="continuer"/.test(T.ecran())) { if (!tel.voit) T.secret('les cartes reçues'); tel.action({ a: 'continuer' }); }
    if (T.qui() !== j) { assert.match(T.ecran(), /Passez le téléphone/); T.secret('à passer, même relevé'); tel.action({ a: 'passe' }); }
    if (s.phase === 'jeu' && !s.J[j].offre.length) { H.tenir(null, 72); assert.match(T.ecran(), /class="main"/); if (!s.pige) for (const t of s.J[j].t) assert.ok(T.ecran().includes(nom(t))); vues++; H.tenir(null, 6); T.secret('reposé pendant son tour'); assert.match(T.ecran(), /data-a="piger"|data-a="prendre"|data-a="passer"/); }
    const a = decider(G.vue(s, j), j, 'moyen', r); if (a.type === 'piger' && !s.pige) { tel.action({ a: 'piger' }); T.secret('piger à plat'); tel.action({ a: 'prendre', k: a.k }); T.secret('carte prise à plat'); if (a.k < 0 && salle.etat.pige) assert.match(T.ecran(), /Vous avez pigé<.small><b>une carte au hasard/); } else if (a.type === 'construire') { tel.recevoir({ t: 'touche', i: a.i, k: a.k, carte: null }); T.secret('construire à plat'); assert.ok(!/class="paie"/.test(T.ecran())); H.tenir(null, 75); assert.match(T.ecran(), /class="paie"/); tel.action({ a: 'construire' }); } else T.faire(S.coup(salle, j, a, r));
  }
  assert.equal(salle.etat.phase, 'fin'); assert.ok(vues > 15); tel.detruire();
});
test('les couches de la carte sont superposées : aucune règle de style ne décale les voies des villes', () => {
  const css = readFileSync(new URL('../trains/css/trains.css', import.meta.url), 'utf8');
  assert.match(css, /\.plan > svg, \.plan > canvas \{ margin: 0; padding: 0; position: absolute; left: 0; top: 0;/);
  for (const c of ['fond', 'bas', 'locos']) assert.doesNotMatch(css, new RegExp(`(^|[\\s},])\\.${c} \\{[^}]*(margin|padding|top|transform|translate|display)`, 'm'), c);
});
