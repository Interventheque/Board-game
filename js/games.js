// The games of the platform, in the order of the home page (index.html). One line gives a game its card there.
//   page      where its card leads: the screen that creates a game
//   picture   the picture of the card (1200 × 900, its middle always shows)
//   folder    a game kept on the device by the shared offline copy: the folder holds its index.html, css, js and img
// Conquête is conquete.html, with js/, css/ and img/ at the root. trains/ keeps its own offline copy.
export const ALL = [
  { id: 'block-s', name: 'Block-S', text: 'Pièces à placer · 1 à 4 joueurs', page: 'block-s/', picture: 'block-s/img/carte.webp', folder: true },
  { id: 'corridor', name: 'Corridor', text: 'Murs et chemins · 1 ou 2 joueurs', page: 'corridor/', picture: 'corridor/img/carte.webp', folder: true },
  { id: 'quatre-en-ligne', name: '4 en ligne', text: 'Jetons à aligner · 1 ou 2 joueurs', page: 'quatre-en-ligne/', picture: 'quatre-en-ligne/img/carte.webp', folder: true },
  { id: 'pivot', name: 'Pivot', text: 'Billes et quarts qui tournent · 1 ou 2 joueurs', page: 'pivot/', picture: 'pivot/img/carte.webp', folder: true },
  { id: 'crokinole', name: 'Crokinole', text: 'Jetons à lancer · 1 à 4 joueurs', page: 'crokinole/', picture: 'crokinole/img/carte.webp', folder: true },
  { id: 'memoire', name: 'Mémoire', text: 'Paires à trouver · 1 à 4 joueurs', page: 'memoire/', picture: 'memoire/img/carte.webp', folder: true },
  { id: 'sept', name: 'Siete', text: 'Cartes à retourner · 3 à 6 joueurs', page: 'sept/', picture: 'sept/img/carte.webp', folder: true },
  { id: 'douze', name: 'Doce', text: 'Cartes de 1 à 12 · 1 à 4 joueurs', page: 'douze/', picture: 'douze/img/carte.webp', folder: true },
  { id: 'quatre', name: 'Cuatro', text: 'Couleurs et nombres · 1 à 4 joueurs', page: 'quatre/', picture: 'quatre/img/carte.webp', folder: true },
  { id: 'menteur', name: 'Menteur', text: 'Dés cachés et mises · 1 à 6 joueurs', page: 'menteur/', picture: 'menteur/img/carte.webp', folder: true },
  { id: 'dessine', name: 'Dessine et devine', text: 'Mots à dessiner · 2 joueurs et plus', page: 'dessine/', picture: 'dessine/img/carte.webp', folder: true },
  { id: 'devine-le-mot', name: 'Devine le mot', text: 'Mots à faire deviner · 3 joueurs et plus', page: 'devine-le-mot/', picture: 'devine-le-mot/img/carte.webp', folder: true },
  { id: 'imposteur', name: 'L’imposteur', text: 'Mots secrets · 3 à 8 joueurs', page: 'imposteur/', picture: 'imposteur/img/carte.webp', folder: true },
  { id: 'longueur-d-onde', name: 'Longueur d’onde', text: 'Indices et cible cachée · 2 joueurs et plus', page: 'longueur-d-onde/', picture: 'longueur-d-onde/img/carte.webp', folder: true },
  { id: 'bonne-annee', name: 'La bonne année', text: 'Dates à deviner · 2 à 8 joueurs', page: 'bonne-annee/', picture: 'bonne-annee/img/carte.webp', folder: true },
  { id: 'bataille-navale', name: 'Bataille navale', text: 'Flottes secrètes · 1 ou 2 joueurs', page: 'bataille-navale/', picture: 'bataille-navale/img/carte.webp', folder: true },
  { id: 'conquete', name: 'Conquête', text: 'SPQR ou Dynastie · 1 à 4 joueurs', page: 'conquete.html', picture: 'img/carte-conquete.webp' },
  { id: 'trains', name: 'Trains du Canada', text: 'D’un océan à l’autre · 1 à 4 joueurs', page: 'trains/', picture: 'img/carte-trains.webp' },
];
export const GAMES = ALL.filter(g => g.folder);
