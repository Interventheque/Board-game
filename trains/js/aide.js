// Les boîtes de dialogue et les textes des règles, pour l'iPad et le téléphone.
import { petitSymbole } from './dessins.js';
import { nomCarte } from './plateau.js';
const dlg = document.getElementById('dlg');
let choix = null, verrou = false;
export function ouvrir(html, quand = null, { verrouille = false, classe = '' } = {}) { dlg.className = classe; dlg.innerHTML = html; choix = quand; verrou = verrouille; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
export const fermer = () => { if (dlg.open) dlg.close(); };
export const ouverte = () => dlg.open;
dlg.addEventListener('cancel', e => { if (verrou) e.preventDefault(); });
dlg.addEventListener('click', e => {
  if (e.target === dlg && !verrou) return dlg.close();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'fermer') return dlg.close();
  choix?.(b.dataset, b);
});
export const FERMER = '<div class="rang"><button class="or" data-a="fermer">Fermer</button></div>';

const couleurs = [0, 1, 2, 3, 4, 5, 6, 7].map(c => petitSymbole(nomCarte(c), 26)).join('');
const regles = solo => `<h2>Les règles</h2>
<p><b>Le but :</b> avoir le plus de points à la fin. Tu en gagnes en construisant des voies et en reliant les villes de tes trajets secrets.</p>
<h3>Ton tour : une seule de ces actions</h3>
<ol class="liste">
<li><b>Piger 2 cartes.</b> Parmi les 5 visibles ou dans le paquet${solo ? '. Touche une carte, puis touche-la encore pour la prendre' : ', sur l’iPad ou ton téléphone'}. Une locomotive visible compte pour 2 cartes : tu prends seulement celle-là.</li>
<li><b>Construire une voie.</b> ${solo ? 'Touche-la sur la carte, puis confirme à côté.' : 'Touche-la sur l’iPad, puis confirme sur ton téléphone.'} Il faut autant de cartes de sa couleur que de cases. Une voie grise se paie avec une seule couleur, au choix. Une locomotive remplace n’importe quelle couleur.</li>
<li><b>Prendre des trajets.</b> Tu en reçois 3 et tu en gardes au moins 1.</li>
</ol>
<div class="couleurs">${couleurs}</div>
<h3>Les points d’une voie</h3>
<table class="points"><tr><th>Cases</th><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>Points</th><td>1</td><td>2</td><td>4</td><td>7</td><td>10</td><td>15</td></tr></table>
<h3>Les voies doubles</h3><p>À 2 joueurs, un seul côté sert. À 3 ou 4, deux joueurs différents peuvent prendre chacun le leur.</p>
<h3>Les trajets</h3><p>Au départ, tu en reçois 4 et tu en gardes au moins 2. Un trajet réussi donne ses points à la fin. Un trajet raté les enlève. Peu importe le chemin, s’il est fait de tes voies.</p>
<h3>La fin</h3><p>Chacun a 40 wagons, ou 34 à quatre joueurs. Quand il en reste 2 ou moins à quelqu’un, chaque joueur joue encore une fois, cette personne aussi. La plus longue ligne continue donne 10 points de plus.</p>
<p>À égalité, le plus de trajets réussis l’emporte, puis la plus longue ligne.</p>${FERMER}`;
export const montrerRegles = (solo = false) => ouvrir(regles(solo));
export const MESSAGES = {
  pasTonTour: 'Ce n’est pas ton tour.', attendre: 'Un instant.', voiePrise: 'Cette voie n’est plus libre.', pasWagons: 'Tu n’as plus assez de wagons.', pasCartes: 'Il te manque des cartes.',
  paquetVide: 'Le paquet est vide.', locoSeconde: 'Une locomotive visible compte pour 2 cartes.', pasCarte: 'Cette carte n’est plus là.', finirPige: 'Prends d’abord ta deuxième carte.', tropPeu: 'Garde un peu plus de trajets.',
  plusTrajets: 'Il n’y a plus de trajets.', choisirTrajets: 'Choisis d’abord tes trajets.', dernierJoueur: 'Il faut au moins un joueur à la table.', pasPasser: 'Tu peux encore jouer.',
};
