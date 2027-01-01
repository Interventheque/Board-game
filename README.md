# Jeux de société : Conquête SPQR et Conquête Dynastie

Jeu de conquête au tour par tour sur la carte du monde romain ou celle des Trois Royaumes de Chine, pour un à quatre joueurs sur le même iPad. Les règles suivent celles du Risk classique. Chaque camp peut être un joueur ou un robot, et le troisième peut aussi être une armée neutre qui ne fait que se défendre. Un quatrième camp est au choix ; il n’y a alors pas de neutres.

**Jouer : https://interventheque.github.io/Board-game/**

Pour jouer en plein écran sur iPad : ouvrir le lien dans Safari, toucher Partager, puis « Sur l'écran d'accueil ».

## Fichiers

- `js/rules.js` : les règles, sans affichage. Elles pourront tourner sur un serveur pour la version en ligne.
- `js/bot.js` : le robot, avec les niveaux facile et normal. Il suit des règles fixes, sans service extérieur.
- `js/bot-hard.js` : le niveau difficile, qui prépare plusieurs conquêtes d’avance.
- `js/news.js` : ce qui s’est passé depuis le dernier tour de chaque joueur.
- `js/zoom.js` : le zoom et le déplacement de la carte. `img/around.jpg` est le tour de la carte, visible en dézoomant.
- `js/tutorial.js` : les cinq écrans « Apprendre à jouer ».
- `js/map-data.js` : régions, provinces, frontières et routes maritimes.
- `js/map-shapes.js` et `img/relief.jpg` : le dessin de la carte.
- `js/scene.js` : les animations de combat. Les pièces (`img/*.webp`), en 8 directions, sont sculptées avec Blender par `tools/rome/` (`run.sh`, puis `sheets.py`).
- `js/places.js` : l'endroit d'où tire chaque catapulte (sur la terre) et chaque galère de siège (dans l'eau), sans cacher les deux chiffres.
- `js/sound.js` : les sons, fabriqués par le navigateur, sauf les épées, la catapulte et la galère.
- `js/recordings.js` : les sons enregistrés, tous CC0. Épées : [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) de StarNinjas. Catapulte : montage de sons de [Kenney](https://kenney.nl) et du SFX Kit de Wyzowl.
- `js/maps.js`, `js/china/`, `img/china/` : les deux cartes du jeu, et celle des Trois Royaumes.
- `js/world.js` : l'aspect de chaque carte. Les couleurs des camps, les écussons, les noms et les pièces se changent ici.
- `tools/dynastie/` : sculpte les pièces de la carte Dynastie avec Blender (`run.sh`, puis `sheets.py`). `tools/figurines_china.py` : les montagnes, avec les outils de `tools/figurines.py`, qui dessinait les premières pièces. `tools/turned.mjs` : place les noms quand la carte est tournée.
- `js/stats.js` : les comptes de la partie pour l'écran de victoire.
- `js/online.js` : le jeu en ligne côté iPad (créer, rejoindre, revenir). Caché quand il n'y a pas de serveur, comme sur GitHub Pages.
- `server/room.js` : une partie en ligne, avec les places, les coups permis et ce que chacun peut voir.
- `server/worker.js`, `wrangler.jsonc`, `.assetsignore` : le serveur pour Cloudflare. Voir [docs/cloudflare.md](docs/cloudflare.md).
- `index.html`, `js/home.js`, `css/home.css`, `js/games.js` : l'accueil, avec une carte par jeu. Les anciens liens et les invitations passent par là et vont droit au jeu. Les images des cartes : `tools/home/`.
- `js/app.js`, `css/style.css`, `conquete.html` : l'écran de jeu de Conquête.
- `js/offline.js`, `tools/offline/` : le jeu hors ligne. Wrangler lance `build.mjs` avant chaque mise en ligne : il écrit `sw.js`, qui garde tous les fichiers sur l'appareil, et `version.json`. Rien à tenir à jour à la main. Sur un ordinateur, ajouter `?hors-ligne` à l'adresse pour l'essayer.
- `js/games.js` : la liste des autres jeux du menu. Une ligne y suffit pour qu'un jeu ait sa carte et sa copie hors ligne.
- `block-s/` : Block-S, le jeu de pièces qui se touchent par les coins (règles, robots, écran). Sons montés par `tools/block-s-sounds.py` : un [verre qui glisse](https://freesound.org/s/762356/) de FOSSarts et un jeton posé de [Kenney](https://kenney.nl/assets/casino-audio) (Casino Audio), tous deux CC0. À 3 ou 4, les joueurs des longs côtés prennent leur téléphone (`table.js`, `phone.js`) : l'iPad mène la partie et `server/relay.js` ne fait que passer les messages.
- `quatre-en-ligne/` : 4 en ligne, quatre jetons à aligner dans une grille, à deux sur une tablette ou contre un robot (`regles.js`, `robot.js`, `dessin.js`, `app.js`). Dans le style de Block-S (`js/glass.js`, `css/board.css`), avec le même son de jeton posé. Victoire : quatre notes d'un piano enregistré de [VSCO 2 CE](https://versilian-studios.com/vsco-community/) (CC0), montées par `tools/quatre-en-ligne-sons.py`.
- `crokinole/` : Crokinole. `physique.js` (glisse, chocs, poteaux, trou), `geste.js` (le doigt qui lance), `regles.js`, `robot.js`. Images : `tools/crokinole/bois.py`, puis `carte.py`. Sons : « Impact Sounds » de [Kenney](https://kenney.nl/assets/impact-sounds), CC0.
- `memoire/` : Mémoire, des paires de cartes à retrouver, de 1 à 4 sur une tablette (`regles.js`, `app.js`, `son.js`). Les images viennent des autres jeux et sont montées par `tools/memoire/images.py`. Sons de cartes : ceux de Trains du Canada, de [Kenney](https://kenney.nl/assets/casino-audio) (Casino Audio), CC0.
- `sept/` : Siete, des cartes à retourner sans tomber deux fois sur le même nombre, de 3 à 6 personnes ou robots autour d'une tablette (`regles.js`, `robot.js`, `places.js` : où va chaque rangée, `app.js`, `son.js`). Les cartes de papier sont dessinées par `css/cards.css` et `js/cards.js`. Sons : la carte de Mémoire, le piano de 4 en ligne, et un verre qui casse monté par `tools/sept/sons.py` à partir des « Impact Sounds » de [Kenney](https://kenney.nl/assets/impact-sounds), CC0. `carte.webp` et `icone.png` : `tools/sept/images.html`.
- `devine-le-mot/` : Devine le mot, des mots à faire deviner en parlant, avec un seul mot, puis par des bruits ou des mimes, en équipes ou chacun pour soi (`mots.js` : la liste de mots, `regles.js`, `app.js`, `son.js`). Dans le style de Block-S (`js/glass.js`, `css/board.css`), avec des sons des autres jeux. `carte.webp` : `tools/devine-le-mot/carte.html` ; `icone.png` : `tools/devine-le-mot/images.cjs`.
- `imposteur/` : L’imposteur, un mot secret par personne et un mot différent pour l'imposteur, de 3 à 8 sur une tablette qu'on se passe une fois (`mots.js` : les paires de mots, `regles.js`, `app.js`, `son.js`). Le style de Devine le mot (`devine-le-mot/css/devine.css`) et des sons des autres jeux. `carte.webp` et `icone.png` : `tools/imposteur/images.cjs`.
- `corridor/js/son.js` : les bruits de bois de Corridor, montés par `tools/corridor/sons.py` à partir de vrais enregistrements CC0 : le SFX Kit de Wyzowl (paquet npm `@fastmotion/sfx`) et les « Impact Sounds » de [Kenney](https://kenney.nl/assets/impact-sounds).
- `pivot/` : Pivot, cinq billes à aligner sur un plateau dont les quatre quarts tournent, à deux sur une tablette ou contre un robot (`regles.js`, `robot.js`, `app.js`). Le bois et les espaces de Corridor (`corridor/css/corridor.css`). Images : `tools/pivot/bois.py` ; `carte.webp` et `icone.png` sont des photos du plateau. Sons : deux chocs de bois des « Impact Sounds » de [Kenney](https://kenney.nl/assets/impact-sounds) (CC0), et le piano de 4 en ligne.
- `longueur-d-onde/` : Longueur d’onde, un indice à donner pour faire trouver une cible cachée sur un cadran entre deux mots contraires, suggérés ou inventés, tous ensemble ou en deux équipes (`paires.js` : les cartes, `cadran.js` : le dessin, `regles.js`, `app.js`, `son.js`). Dans le style de Block-S, avec des styles de Devine le mot et des sons des autres jeux. `carte.webp` et `icone.png` : `tools/longueur-d-onde/images.cjs`.
- `bonne-annee/` : La bonne année, un événement lu à voix haute dont chacun devine l’année, en trois niveaux, avec des thèmes à cocher (`evenements.js` : les événements et leurs années, `regles.js`, `app.js`, `son.js` : les sons et la voix de l’appareil). Avec des styles de Devine le mot et de L’imposteur, et des sons des autres jeux. `carte.webp` et `icone.png` : `tools/bonne-annee/images.cjs`.
- `dessine/` : Dessine et devine, un mot secret à dessiner sur une tablette qu'on se passe, chacun pour soi ou en équipes (`mots.js` : les listes de mots, `regles.js`, `feuille.js` : le dessin au doigt et à l'Apple Pencil, `app.js`). Dans le style de Block-S, avec des sons des autres jeux. `carte.webp` et `icone.png` sont faites par `tools/dessine/images.cjs`, qui dessine dans le vrai jeu.
- `js/tap.js` : des boutons qui répondent toujours au doigt et à l'Apple Pencil, même quand la main touche déjà l'écran.
- `js/fullscreen.js` : le bouton « Plein écran » à côté du menu, caché quand il ne sert à rien.
- `js/no-zoom.js` : empêche le navigateur de zoomer (double toucher, pincement) dans toutes les pages.
- `js/glass.js`, `js/drag.js`, `js/seats.js`, `css/board.css` : ce que partagent les petits jeux de plateau. Les pièces de verre, le glissement du doigt, et le panneau qui va du côté de la personne qui joue sans que le plateau bouge.
- `fonts/`, `css/fonts.css` : les polices, sous licence SIL OFL.
- `bataille-navale/` : Bataille navale. Sons mixés par `tools/bataille-navale/sons.py` à partir d'enregistrements CC0 de Kenney, d'OpenGameArt (paquet npm `game-sound-effects`) et du SFX Kit de Wyzowl ; les vagues sont celles de Conquête.
- `douze/` : Doce, quatre piles communes à monter de 1 à 12 et une pile à vider, de 1 à 4 avec ou sans robots (`rules.js`, `bot.js`, `layout.js` : les places à l'écran, `app.js`, `sound.js`). Chaque main est sur le téléphone de la personne (`table.js`, `phone.js`), ou sur l'iPad à son tour quand on joue sans téléphone. `server/relay.js` ne remet une main qu'au téléphone de sa joueuse ou de son joueur. Le bruit de carte est celui de Mémoire.
- `quatre/` : Cuatro, des cartes de quatre couleurs à poser avant les autres, de 1 à 4 avec ou sans robots, en quatre versions : classique, règles maison, mortelle et équipes (`rules.js` : toutes les versions, `bot.js`, `layout.js`, `look.js` : le dessin des cartes, `words.js`, `app.js` : l'iPad, `phone.js` : la main sur le téléphone). Les téléphones et le bruit de carte sont ceux de Doce. `carte.webp` et `icone.png` : `tools/quatre/banc-art.html`.
- `menteur/` : Menteur, des dés cachés et des mises à croire ou non, de 1 à 6 avec ou sans robots (`rules.js`, `bot.js`, `layout.js` : les places à l'écran, `app.js`, `throw.js` : les dés de `js/dice.js` qui roulent, vus de dessus, `sound.js`). Les dés sont sur le téléphone de chaque personne (`table.js`, `phone.js`), ou sur l'iPad à son tour quand on joue sans téléphone. Table, gobelet et dés : `tools/menteur/images.py`. Sons : `tools/menteur/sons.py`, à partir de ceux de Block-S et de Corridor ([Kenney](https://kenney.nl), CC0), et le piano de 4 en ligne.
- `js/cards.js`, `css/cards.css` : les cartes de papier de Doce, de Siete et de Cuatro. `js/card-backs.js` : leurs dos. Images de l'accueil : `tools/sept/images.html` et `tools/douze/images.html`.
- `tests/` : vérification des règles et du robot, avec `npm test`.

## Sources de la carte

Côtes : Natural Earth (domaine public). Relief : [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) de Mapzen sur AWS, d'après SRTM, GMTED2010 et ETOPO1. Même origine pour la carte de Chine ; ses provinces sont simplifiées pour le jeu.
