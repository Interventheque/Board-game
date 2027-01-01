# Trains du Canada

Le deuxième jeu de « Jeux de société », dans son propre dossier : `trains/`. De 2 à 4 places, joueurs ou robots, en mode table. Ses règles, sa carte, ses dessins et ses textes ne touchent pas à ceux de Conquête.

## Jouer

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
| `trains/server/` | Les places et les messages. `server/worker.js` leur passe la main quand la partie est de ce jeu. |

Les voies et les joueurs n'ont aucune couleur en commun : rouge, noir, blanc et fuchsia sont réservés aux trains.

## Vérifier

`npm test` vérifie aussi ce jeu. `node tests/trains-server-check.mjs` joue des parties complètes contre `npm run online`. `node tools/trains-tournoi.mjs 400` mesure les robots entre eux.
