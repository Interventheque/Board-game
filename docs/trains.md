# Trains du Canada

Le deuxième jeu de « Jeux de société », dans son propre dossier : `trains/`. De 2 à 4 places, joueurs ou robots, en mode table, ou en solo contre 1 à 3 robots sur un seul iPad, même sans Internet. Ses règles, sa carte, ses dessins et ses textes ne touchent pas à ceux de Conquête.

## Jouer en solo

**Solo sur cet iPad**, le nombre de robots et leur niveau, puis **Commencer**. La main est sous la carte, les robots et les trajets à côté. La partie est gardée sur l'iPad après chaque coup.

## Jouer en mode table

1. Sur l'iPad posé à plat : **Trains du Canada**, choisir qui joue, puis **Préparer la table**.
2. Chaque joueur vise le code QR avec son téléphone et entre son nom.
3. Sur l'iPad, chacun touche sa place autour de la table. La partie commence.

On touche une carte ou une voie sur l'iPad. Une voie se confirme sur le téléphone; une carte se prend en la touchant une deuxième fois, ou sur le téléphone. Si un téléphone se perd : **Menu**, **Joueurs**, **Code pour revenir**.

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `trains/js/regles.js` | Les règles, sans affichage. `vue()` décide ce que chaque place peut savoir. |
| `trains/js/robots.js` | Les trois niveaux de robots. Ils reçoivent la même vue qu'un joueur. |
| `trains/js/reseau.js`, `trace.js` | Les villes, les liaisons, les trajets, et où les dessiner. |
| `trains/js/plateau.js`, `wagons.js`, `table.js` | L'écran de l'iPad. |
| `trains/js/telephone.js` | L'écran de chaque joueur. |
| `trains/js/salle.js` | Les places et les tours, pour le serveur comme pour le solo. |
| `trains/js/solo.js`, `local.js` | L'écran du solo, et la partie tenue par l'iPad, sans serveur. |
| `trains/sw.js`, `js/horsligne.js` | La copie hors ligne. |
| `trains/server/` | Les messages du mode table. `server/worker.js` leur passe la main quand la partie est de ce jeu. |

Les voies et les joueurs n'ont aucune couleur en commun : rouge, noir, blanc et fuchsia sont réservés aux trains.

## Hors ligne

`trains/sw.js` garde tout le jeu sur l'iPad, polices et `js/qr.js` compris. Sa portée est `/trains/` et ses caches s'appellent `trains-…` : il ne touche à rien d'autre, et les autres jeux ne doivent pas effacer ces caches. L'adresse `/api/` passe toujours tout droit.

**Après chaque changement dans `trains/` ou dans `js/qr.js` : `node tools/trains-horsligne.mjs`.** Cette commande met à jour la liste et les empreintes dans `trains/sw.js`; `npm test` échoue si on l'oublie. Une nouvelle version se télécharge à part, au complet, puis prend la place de l'ancienne quand l'iPad est sur l'accueil du jeu, jamais pendant une partie.

Sur iPad, une icône de l'écran d'accueil a son propre stockage : il faut l'ouvrir une fois avec Internet, jusqu'à « Prêt hors ligne ».

## Vérifier

`npm test` vérifie aussi ce jeu. `node tests/trains-server-check.mjs` joue des parties complètes contre `npm run online`. `node tools/trains-tournoi.mjs 400` mesure les robots entre eux.
