// L'entrée du jeu : jouer seul sur l'iPad, y préparer une table, ou prendre une place avec un téléphone.
import './anciens.js';
import { Table } from './table.js';
import { teindre } from './teinte.js';
import { Telephone } from './telephone.js';
import { Liaison, appeler, cles, garderCle, oublier, garderAdresse, viderAdresse, lireLien, ENNUIS, eveille } from './liaison.js';
import { ouvrir, fermer, ouverte, montrerRegles, FERMER } from './aide.js';
import { badge, echappe, petiteIcone } from './dessins.js';
import { Solo } from './solo.js';
import { Local, gardee, preparer } from './local.js';
import { ROBOTS, finie } from './salle.js';
import { DUREES } from './regles.js';
import { montrerGuide } from './guide.js';
import { copie, suivreCopie, rafraichir, garderStockage } from './horsligne.js';
import { reveiller } from './sons.js';
import { onChange } from '../../js/fullscreen.js';

const racine = document.getElementById('ecran'), NOMS = ['Rouge', 'Noir', 'Blanc', 'Fuchsia'], NIVEAUX = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' };
const lire = (k, sinon, bon) => { try { const r = JSON.parse(localStorage.getItem(k)); return bon(r) ? r : sinon; } catch { return sinon; } }, noter = (k, x) => { try { localStorage.setItem(k, x); } catch {} };
let ecran = null, liaison = null, nom = '', enLigne = navigator.onLine !== false;
onChange(() => ecran?.pleinChange());
const reglages = lire('trains-reglages', { places: ['joueur', 'joueur', 'joueur', 'vide'], niveaux: ['moyen', 'moyen', 'moyen', 'moyen'] }, r => r?.places?.length === 4 && r?.niveaux?.length === 4);
let duree = lire('trains-duree', 'normale', r => Object.hasOwn(DUREES, r ?? ''));
const seul = lire('trains-solo-reglages', { mode: 'table', n: 2, niveaux: ['facile', 'moyen', 'difficile'] }, r => r?.n > 0 && r.n < 4 && r?.niveaux?.length === 3);
try { nom = localStorage.getItem('trains-nom') ?? ''; } catch {}
const petit = () => Math.min(innerWidth, innerHeight) < 600, installe = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

const segment = (j, liste, attr) => `<div class="seg">${liste.map(([k, t, oui, non]) => `<button data-j="${j}" data-${attr}="${k}" aria-pressed="${oui}" ${non ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
function accueil() {
  liaison?.fermer(); ecran?.detruire(); liaison = ecran = null; fermer(); viderAdresse(); document.body.className = ''; teindre('#93b4ba'); delete document.body.dataset.joueur;
  const tel = petit(), ici = cles()[0], solo = !tel && seul.mode === 'solo';
  const code = `<h3>${tel ? 'Rejoindre une table' : 'Rejoindre une autre table avec cet appareil'}</h3><p>Visez le code affiché sur l’iPad de la table, ou écrivez-le ici.</p><form class="code-champ"><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code à 8 caractères" aria-label="Code de la table"><button data-a="rejoindre">Rejoindre</button></form>`;
  const revenir = ici && !solo ? `<button class="or plein" data-a="revenir">${ici.token && ici.table ? 'Reprendre la table' : 'Revenir à ma partie'} ${ici.code.slice(0, 4)} ${ici.code.slice(4)}</button>` : '';
  const modes = `<div class="modes"><button data-mode="solo" aria-pressed="${solo}"><b>Solo sur cet iPad</b><span>Vous contre 1 à 3 robots. Sans téléphone, même sans Internet.</span></button><button data-mode="table" aria-pressed="${!solo}"><b>Mode table</b><span>L’iPad au milieu, chaque joueur avec son téléphone. Avec Internet.</span></button></div>`;
  racine.className = 'accueil';
  racine.innerHTML = `<div class="feuille"><a class="retour" href="../" data-a="menu">← Jeux de société</a><img class="loco" src="img/wagon-locomotive.webp" alt=""><h1>Trains du Canada</h1><p>Construisez des voies d’un océan à l’autre et reliez les villes de vos trajets secrets.</p>
    ${tel ? revenir + code + '<section><h3>Préparer une table</h3><p>Une table se prépare sur un iPad posé à plat. Chaque joueur prend ensuite son téléphone.</p></section>' : modes + (solo ? enSolo() : enLigne ? revenir + aTable() + code : SANS_RESEAU)}<p class="bas-page"><button data-a="guide">Voir comment jouer</button><button data-a="regles">Règles du jeu</button></p></div>`;
  racine.onsubmit = e => { e.preventDefault(); rejoindre(); };
  racine.onclick = async e => {
    const b = e.target.closest('button, .retour'); if (!b) return; const d = b.dataset, redessiner = () => { const y = racine.scrollTop; accueil(); racine.scrollTop = y; };
    if (d.mode || d.combien || d.nsolo) {
      if (d.mode) seul.mode = d.mode; if (d.combien) seul.n = +d.combien; if (d.nsolo) seul.niveaux[+d.j] = d.nsolo;
      noter('trains-solo-reglages', JSON.stringify(seul)); return redessiner();
    }
    if (d.duree) { duree = d.duree; noter('trains-duree', JSON.stringify(duree)); return redessiner(); }
    if (d.genre || d.niveau) {
      const j = +d.j; if (d.niveau) reglages.niveaux[j] = d.niveau; else { reglages.places[j] = d.genre; if (j === 3 && d.genre !== 'vide' && reglages.places[2] === 'vide') reglages.places[2] = 'robot'; }
      noter('trains-reglages', JSON.stringify(reglages)); return redessiner();
    }
    // Sans réseau, le menu des jeux s'ouvre seulement si son propre mode hors ligne l'a gardé.
    if (d.a === 'menu') { if (navigator.onLine !== false) return; e.preventDefault(); if (await globalThis.caches?.match(new URL('../', location.href).href, { ignoreSearch: true }).catch(() => null)) location.href = '../'; else ouvrir(`<h2>Pas de connexion</h2><p>Le menu des autres jeux a besoin d’Internet. Le solo de Trains du Canada se joue d’ici.</p>${FERMER}`); return; }
    if (d.a === 'regles') return montrerRegles(solo);
    if (d.a === 'guide') return montrerGuide(solo ? 'solo' : 'table');
    if (d.a === 'reessayer') { b.disabled = true; await sonder(); return redessiner(); }
    if (d.a === 'revenir') return entrer(ici.code, ici.token, ici.table, ici.avec);
    if (d.a === 'rejoindre') { e.preventDefault(); return rejoindre(); }
    if (d.a === 'solo-reprendre') { reveiller(); return jouerSeul(gardee()); }
    if (d.a === 'solo') {
      reveiller(); const g = gardee(), go = () => { fermer(); garderStockage(); jouerSeul(preparer(seul.niveaux.slice(0, seul.n), duree)); }; if (!g || finie(g)) return go();
      return ouvrir('<h2>Commencer une nouvelle partie ?</h2><p>Elle remplace la partie solo en cours.</p><div class="rang"><button data-x="1">Nouvelle partie</button><button class="or" data-a="fermer">Garder l’autre</button></div>', go);
    }
    if (d.a === 'preparer') {
      reveiller(); eveille(); b.disabled = true; const places = reglages.places.filter(x => x !== 'vide'), r = await appeler('parties', { jeu: 'trains', places, niveaux: reglages.niveaux, duree });
      r.error ? ennui(r.error) : entrer(r.code, r.token, true);
    }
  };
  signer(); nouvelleVersion();
}
const SANS_RESEAU = '<section><h3>Il faut Internet pour le mode table</h3><p>Les téléphones et l’iPad se parlent par le serveur, et il ne répond pas. Vérifiez la connexion, ou jouez en solo.</p><button class="plein" data-a="reessayer">Réessayer</button></section>';
const durees = (n, m = 'minutes') => `<h3>Durée de la partie</h3><div class="seg durees">${Object.entries(DUREES).map(([k, x]) => `<button data-duree="${k}" aria-pressed="${k === duree}"><b>${{ courte: 'Courte', normale: 'Normale', longue: 'Longue' }[k]}</b><small>${x.w} wagons, environ ${x[m][n]} min</small></button>`).join('')}</div>`;
function aTable() {
  const P = reglages.places, n = P.filter(x => x !== 'vide').length, gens = P.filter(x => x === 'joueur').length;
  return `<section><h3>Qui joue ?</h3><p>Posez cet iPad à plat au milieu de la table. Il montre la carte, et chaque joueur prend son téléphone.</p>
    <ul class="qui">${P.map((x, j) => `<li class="${x}">${badge(j, 44)}<div>${segment(j, [['joueur', 'Joueur', x === 'joueur'], ['robot', 'Robot', x === 'robot', x === 'joueur' && gens === 1], ...(j > 1 ? [['vide', 'Personne', x === 'vide', x === 'joueur' && gens === 1 || j === 2 && P[3] !== 'vide']] : [])], 'genre')}${x === 'robot' ? segment(j, Object.entries(NIVEAUX).map(([k, t]) => [k, t, reglages.niveaux[j] === k]), 'niveau') : ''}</div></li>`).join('')}</ul>
    ${durees(n)}<p class="resume">${gens} joueur${gens > 1 ? 's' : ''}${n - gens ? ` et ${n - gens} robot${n - gens > 1 ? 's' : ''}` : ''}, ${DUREES[duree].w} wagons chacun, environ ${DUREES[duree].minutes[n]} minutes</p><button class="or plein" data-a="preparer">Préparer la table</button></section>`;
}
function enSolo() {
  const g = gardee();
  return `${g ? `<button class="or plein" data-a="solo-reprendre">${finie(g) ? 'Voir la fin de ma partie' : 'Reprendre ma partie solo'}</button>` : ''}<section><h3>Contre combien de robots ?</h3>${segment(0, [1, 2, 3].map(k => [k, k, seul.n === k]), 'combien')}
    <ul class="qui robots-solo">${seul.niveaux.slice(0, seul.n).map((x, j) => `<li>${badge(j + 1, 44)}<div><b>${ROBOTS[j + 1]}</b>${segment(j, Object.entries(NIVEAUX).map(([k, t]) => [k, t, x === k]), 'nsolo')}</div></li>`).join('')}</ul>
    ${durees(seul.n + 1, 'solo')}<p class="resume">Vous avez les trains rouges et ${DUREES[duree].w} wagons, comme chaque robot.</p><button class="${g ? '' : 'or '}plein" data-a="solo">${g ? 'Nouvelle partie' : 'Commencer'}</button><p class="signe" role="status"></p></section>`;
}
// « Prêt hors ligne » seulement quand la copie est complète et vérifiée.
function signer() {
  const e = racine.querySelector('.signe'); if (!e) return; const { etat, part } = copie;
  e.className = 'signe ' + etat; e.innerHTML = etat === 'pret' ? `${petiteIcone('ok', 18)}<span><b>Prêt hors ligne</b>${installe() ? '' : ' Pour l’avoir comme une app : touchez Partager, puis « Sur l’écran d’accueil ». Ouvrez ensuite cette icône une fois avec Internet.'}</span>` : etat === 'copie' ? `<span><b>Copie pour jouer hors ligne : ${part} %</b> Gardez cette page ouverte.</span>` : etat === 'rate' ? '<span><b>Pas encore prêt hors ligne.</b> La copie reprendra avec Internet.</span>' : '';
}
function jouerSeul(salle) {
  if (!salle) return accueil(); liaison?.fermer(); ecran?.detruire(); racine.onclick = racine.onsubmit = null; eveille();
  ecran = new Solo(racine, accueil); liaison = new Local(salle, m => ecran?.recevoir(m)); ecran.liaison = liaison; window.trains = ecran; liaison.ouvrir();
}
const rejoindre = () => { const l = lireLien(document.getElementById('code').value); l ? suivre(l) : ennui('code'); };
function ennui(code) { ouvrir(`<h2>Un petit problème</h2><p>${ENNUIS[code] ?? ENNUIS.network}</p><div class="rang"><button class="or" data-x="1">Retour</button></div>`, () => { fermer(); if (!liaison) accueil(); }, { verrouille: true }); }
function entrer(code, token, table = cles().find(x => x.code === code)?.table, avec = []) {
  liaison?.fermer(); ecran?.detruire(); liaison = ecran = null; garderCle(code, token, table, avec, cles().find(x => x.code === code && x.token === token)?.side); garderAdresse(code); racine.onclick = racine.onsubmit = null; racine.className = ''; racine.innerHTML = '<p class="connexion">Connexion…</p>'; fermer(); eveille();
  const l = liaison = new Liaison(code, token, m => {
    if (l !== liaison) return;
    if (m.t === 'inconnu' || m.t === 'repris') { l.fermer(); oublier(code); liaison = null; accueil(); return ouvrir(`<h2>${m.t === 'repris' ? 'Votre place est sur un autre appareil' : 'Partie terminée'}</h2><p>${m.t === 'repris' ? 'Quelqu’un a visé le code de retour de votre place. Si ce n’est pas vous, demandez un nouveau code sur l’iPad.' : ENNUIS.unknown}</p><div class="rang"><button class="or" data-a="fermer">Compris</button></div>`); }
    if (m.t === 'etat' && !ecran) { ecran = m.side === 9 ? new Table(racine, accueil) : new Telephone(racine, accueil); ecran.liaison = l; ecran.connexion(true); window.trains = ecran; }
    ecran?.recevoir(m);
  }, oui => ecran?.connexion(oui), avec);
}
// Un lien ou un code : ma place si j'en ai déjà une ici, un billet de retour, ou une place libre.
async function suivre({ code, cle }) {
  const mienne = cles().find(x => x.code === code);
  if (cle) {
    const r = await appeler(`parties/${code}/place`, { key: cle }); viderAdresse(); if (r.error) return ennui(r.error);
    // Ce téléphone joue déjà à cette table : il garde sa place et tient aussi celle-ci.
    return mienne && !mienne.table && mienne.side >= 0 && mienne.side !== r.side ? entrer(code, mienne.token, false, [...(mienne.avec ?? []).filter(x => x.side !== r.side), { side: r.side, token: r.token }]) : entrer(code, r.token, false);
  }
  if (mienne) return entrer(code, mienne.token, mienne.table, mienne.avec);
  const r = await appeler(`parties/${code}`); if (r.error) return ennui(r.error);
  if (r.jeu !== 'trains') { location.href = `../?partie=${code}`; return; }
  const libres = r.seats.map((x, j) => x.prise ? -1 : j).filter(j => j >= 0); if (!libres.length) return ennui('full');
  racine.className = 'accueil'; racine.innerHTML = `<div class="feuille"><img class="loco" src="img/wagon-locomotive.webp" alt=""><h1>Trains du Canada</h1><p>Prenez place à la table. La carte est sur l’iPad. Ce téléphone montre votre main et vos trajets, à vous seulement.</p><form class="nom"><label for="nom">Votre nom</label><input id="nom" maxlength="12" autocomplete="off" value="${echappe(nom)}"><div class="place">${libres.map(j => badge(j, 44)).join('')}<span>${libres.length > 1 ? `${libres.length} places libres` : `Trains <b>${NOMS[libres[0]].toLowerCase()}s</b>`}</span></div><button class="or plein">Prendre ma place</button></form></div>`;
  racine.onclick = null; racine.onsubmit = async e => {
    e.preventDefault(); nom = document.getElementById('nom').value.trim(); noter('trains-nom', nom); e.target.querySelector('button').disabled = true; eveille();
    const x = await appeler(`parties/${code}/rejoindre`, { name: nom }); x.error ? ennui(x.error) : entrer(code, x.token);
  };
}
const lien = lireLien(location.search.includes('partie=') || location.search.includes('place=') ? location.search : '');
// Le serveur répond-il ? La réponse arrive après l'accueil, qui n'attend pas le réseau pour s'afficher.
async function sonder() { const r = await Promise.race([appeler('etat'), new Promise(ok => setTimeout(ok, 6000, {}))]); enLigne = r.online === true; }
const verifier = async () => { const avant = enLigne; await sonder(); if (avant !== enLigne && !liaison && racine.querySelector('.modes') && !ouverte()) accueil(); };
if (!petit()) { suivreCopie(signer); addEventListener('online', verifier); addEventListener('offline', verifier); }
if (lien) suivre(lien); else { accueil(); verifier(); }
function nouvelleVersion() { if (!liaison) rafraichir(() => !liaison && !!racine.querySelector('.modes')); }
