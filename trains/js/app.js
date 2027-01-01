// L'entrée du jeu : préparer une table sur l'iPad, ou prendre une place avec un téléphone.
import { Table } from './table.js';
import { Telephone } from './telephone.js';
import { Liaison, appeler, cles, garderCle, oublier, garderAdresse, viderAdresse, lireLien, ENNUIS, eveille } from './liaison.js';
import { ouvrir, fermer, montrerRegles } from './aide.js';
import { badge, echappe } from './dessins.js';
import { reveiller } from './sons.js';

const racine = document.getElementById('ecran'), NOMS = ['Rouge', 'Noir', 'Blanc', 'Fuchsia'], NIVEAUX = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' };
let ecran = null, liaison = null, nom = '', reglages = { places: ['joueur', 'joueur', 'joueur', 'vide'], niveaux: ['moyen', 'moyen', 'moyen', 'moyen'] };
try { nom = localStorage.getItem('trains-nom') ?? ''; const r = JSON.parse(localStorage.getItem('trains-reglages')); if (r?.places?.length === 4 && r?.niveaux?.length === 4) reglages = r; } catch {}
const noter = (k, x) => { try { localStorage.setItem(k, x); } catch {} };

function accueil() {
  liaison?.fermer(); ecran?.detruire(); liaison = ecran = null; fermer(); viderAdresse(); document.body.className = ''; delete document.body.dataset.joueur;
  const petit = Math.min(innerWidth, innerHeight) < 600, ici = cles()[0], P = reglages.places, n = P.filter(x => x !== 'vide').length, gens = P.filter(x => x === 'joueur').length;
  const seg = (j, liste, attr) => `<div class="seg">${liste.map(([k, t, oui, non]) => `<button data-j="${j}" data-${attr}="${k}" aria-pressed="${oui}" ${non ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
  const code = `<h3>${petit ? 'Rejoindre une table' : 'Ce téléphone ou cet iPad est à toi ?'}</h3><p>Vise le code affiché sur l’iPad de la table, ou écris-le ici.</p><form class="code-champ"><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code à 8 caractères" aria-label="Code de la table"><button data-a="rejoindre">Rejoindre</button></form>`;
  racine.className = 'accueil';
  racine.innerHTML = `<div class="feuille"><a class="retour" href="../">← Jeux de société</a><img class="loco" src="img/wagon-locomotive.webp" alt=""><h1>Trains du Canada</h1><p>Construis des voies d’un océan à l’autre et relie les villes de tes trajets secrets.</p>
    ${ici ? `<button class="or plein" data-a="revenir">${ici.token && ici.table ? 'Reprendre la table' : 'Revenir à ma partie'} ${ici.code.slice(0, 4)} ${ici.code.slice(4)}</button>` : ''}${petit ? code : ''}
    <section><h3>${petit ? 'Préparer une table' : 'Qui joue ?'}</h3><p>${petit ? 'Une table se prépare sur un iPad posé à plat. Chaque joueur prend ensuite son téléphone.' : 'Pose cet iPad à plat au milieu de la table. Il montre la carte, et chaque joueur prend son téléphone.'}</p>
    ${petit ? '' : `<ul class="qui">${P.map((x, j) => `<li class="${x}">${badge(j, 44)}<div>${seg(j, [['joueur', 'Joueur', x === 'joueur'], ['robot', 'Robot', x === 'robot', x === 'joueur' && gens === 1], ...(j > 1 ? [['vide', 'Personne', x === 'vide', x === 'joueur' && gens === 1 || j === 2 && P[3] !== 'vide']] : [])], 'genre')}${x === 'robot' ? seg(j, Object.entries(NIVEAUX).map(([k, t]) => [k, t, reglages.niveaux[j] === k]), 'niveau') : ''}</div></li>`).join('')}</ul>
    <p class="resume">${gens} joueur${gens > 1 ? 's' : ''}${n - gens ? ` et ${n - gens} robot${n - gens > 1 ? 's' : ''}` : ''}${n === 4 ? ', 34 wagons chacun' : ', 40 wagons chacun'}</p><button class="or plein" data-a="preparer">Préparer la table</button>`}</section>${petit ? '' : code}<p class="bas"><button data-a="regles">Règles du jeu</button></p></div>`;
  racine.onsubmit = e => { e.preventDefault(); rejoindre(); };
  racine.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.genre || d.niveau) {
      const j = +d.j; if (d.niveau) reglages.niveaux[j] = d.niveau; else { reglages.places[j] = d.genre; if (j === 3 && d.genre !== 'vide' && reglages.places[2] === 'vide') reglages.places[2] = 'robot'; }
      noter('trains-reglages', JSON.stringify(reglages)); const y = racine.scrollTop; accueil(); racine.scrollTop = y; return;
    }
    if (d.a === 'regles') return montrerRegles();
    if (d.a === 'revenir') return entrer(ici.code, ici.token);
    if (d.a === 'rejoindre') { e.preventDefault(); return rejoindre(); }
    if (d.a === 'preparer') {
      reveiller(); eveille(); b.disabled = true; const places = reglages.places.filter(x => x !== 'vide'), r = await appeler('parties', { jeu: 'trains', places, niveaux: reglages.niveaux });
      r.error ? ennui(r.error) : entrer(r.code, r.token, true);
    }
  };
}
const rejoindre = () => { const l = lireLien(document.getElementById('code').value); l ? suivre(l) : ennui('code'); };
function ennui(code) { ouvrir(`<h2>Un petit problème</h2><p>${ENNUIS[code] ?? ENNUIS.network}</p><div class="rang"><button class="or" data-x="1">Retour</button></div>`, () => { fermer(); if (!liaison) accueil(); }, { verrouille: true }); }
function entrer(code, token, table = cles().find(x => x.code === code)?.table) {
  liaison?.fermer(); ecran?.detruire(); liaison = ecran = null; garderCle(code, token, table); garderAdresse(code); racine.onclick = racine.onsubmit = null; racine.className = ''; racine.innerHTML = '<p class="connexion">Connexion…</p>'; fermer(); eveille();
  const l = liaison = new Liaison(code, token, m => {
    if (l !== liaison) return;
    if (m.t === 'inconnu' || m.t === 'repris') { l.fermer(); oublier(code); liaison = null; accueil(); return ouvrir(`<h2>${m.t === 'repris' ? 'Ta place est sur un autre appareil' : 'Partie terminée'}</h2><p>${m.t === 'repris' ? 'Quelqu’un a visé le code de retour de ta place. Si ce n’est pas toi, demande un nouveau code sur l’iPad.' : ENNUIS.unknown}</p><div class="rang"><button class="or" data-a="fermer">Compris</button></div>`); }
    if (m.t === 'etat' && !ecran) { ecran = m.side === 9 ? new Table(racine, accueil) : new Telephone(racine, accueil); ecran.liaison = l; ecran.connexion(true); window.trains = ecran; }
    ecran?.recevoir(m);
  }, oui => ecran?.connexion(oui));
}
// Un lien ou un code : ma place si j'en ai déjà une ici, un billet de retour, ou une place libre.
async function suivre({ code, cle }) {
  if (cle) { const r = await appeler(`parties/${code}/place`, { key: cle }); viderAdresse(); return r.error ? ennui(r.error) : entrer(code, r.token); }
  const mienne = cles().find(x => x.code === code); if (mienne) return entrer(code, mienne.token);
  const r = await appeler(`parties/${code}`); if (r.error) return ennui(r.error);
  if (r.jeu !== 'trains') { location.href = `../?partie=${code}`; return; }
  const libres = r.seats.map((x, j) => x.prise ? -1 : j).filter(j => j >= 0); if (!libres.length) return ennui('full');
  racine.className = 'accueil'; racine.innerHTML = `<div class="feuille"><img class="loco" src="img/wagon-locomotive.webp" alt=""><h1>Trains du Canada</h1><p>Prends place à la table. La carte est sur l’iPad. Ce téléphone montre ta main et tes trajets, à toi seulement.</p><form class="nom"><label for="nom">Ton nom</label><input id="nom" maxlength="12" autocomplete="off" value="${echappe(nom)}"><div class="place">${libres.map(j => badge(j, 44)).join('')}<span>${libres.length > 1 ? `${libres.length} places libres` : `Trains <b>${NOMS[libres[0]].toLowerCase()}s</b>`}</span></div><button class="or plein">Prendre ma place</button></form></div>`;
  racine.onclick = null; racine.onsubmit = async e => {
    e.preventDefault(); nom = document.getElementById('nom').value.trim(); noter('trains-nom', nom); e.target.querySelector('button').disabled = true; eveille();
    const x = await appeler(`parties/${code}/rejoindre`, { name: nom }); x.error ? ennui(x.error) : entrer(code, x.token);
  };
}
const lien = lireLien(location.search.includes('partie=') || location.search.includes('place=') ? location.search : '');
accueilOuLien();
async function accueilOuLien() {
  const s = await appeler('etat');
  if (s.online !== true) { racine.className = 'accueil'; racine.innerHTML = '<div class="feuille"><a class="retour" href="../">← Jeux de société</a><h1>Trains du Canada</h1><p>Ce jeu a besoin du serveur en ligne. Vérifie la connexion, puis recharge la page.</p></div>'; return; }
  lien ? suivre(lien) : accueil();
}
