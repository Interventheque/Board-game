# Mettre le jeu en ligne sur Cloudflare

Une fois ces étapes faites, le jeu a sa propre adresse, et chacun peut jouer sur son iPad avec un lien d'invitation. Le plan gratuit suffit. L'adresse GitHub Pages continue de marcher pour jouer sur un seul iPad.

## La première fois

1. Créer un compte gratuit sur https://dash.cloudflare.com et confirmer l'adresse courriel.
2. Ouvrir **Workers & Pages**, puis **Create application**.
3. Choisir **GitHub**, se connecter, et donner accès au dépôt `board-game` seulement.
4. Choisir `board-game`. Garder le nom **board-game** : il doit être le même que dans `wrangler.jsonc`, sinon l'installation échoue.
5. Ne rien changer d'autre, puis **Save and Deploy**.
6. Si Cloudflare affiche **No URLs enabled**, ouvrir l'onglet **Domains** du projet et activer l'adresse `workers.dev`. Au premier usage, il peut demander de choisir un nom pour le compte : il fera partie de l'adresse.
7. Ouvrir l'adresse en `workers.dev`. Le bouton **Jouer en ligne** apparaît sur l'écran de départ.

Ensuite, chaque changement ajouté à la branche `main` sur GitHub est mis en ligne tout seul.

## Jouer

- **Jouer en ligne**, puis **Créer une partie**, puis **Envoyer l'invitation**. La partie commence quand tout le monde est arrivé.
- On peut fermer le jeu et revenir : **Revenir à la partie en ligne** sur l'écran de départ.
- Un lien reçu s'ouvre dans Safari. Si le jeu est installé sur l'écran d'accueil, y entrer le code dans **Jouer en ligne**. Une place déjà prise dans Safari se déplace avec **Menu**, **Changer d'appareil**.
- Si un joueur est absent depuis 3 minutes et que c'est son tour, les autres peuvent toucher **Laisser un robot jouer**. Il reprend sa place dès qu'il revient.
- Une partie à laquelle personne ne touche pendant 30 jours est effacée.

### Mode table

Un iPad à plat sur la table montre la carte. Chaque joueur a son téléphone ou son iPad devant lui.

1. Sur l'iPad de la table, dans « Nouvelle partie » : choisir qui joue (une seule personne suffit, avec des robots), puis **Commencer en mode table**. Un code QR apparaît.
2. Chaque joueur ouvre l'appareil photo, vise le code et entre son nom. Deux joueurs peuvent partager un téléphone : **Ajouter un joueur sur ce téléphone**.
3. Sur l'iPad, chacun touche sa place autour de la table. La partie commence.

Dans le menu de l'iPad : changer les places, et choisir si les noms et les chiffres se tournent vers le joueur dont c'est le tour. **Tourner** tourne la carte d'un quart de tour. Si un téléphone se déconnecte, **Afficher le code QR** ramène ce joueur à sa place. Sur chaque téléphone, le menu contient le **Guide du mode table**, et des indices disent où toucher pendant le premier tour. **Joueurs** remplace un joueur par un robot, temporairement ou définitivement. Si une batterie meurt, **Partager ce téléphone** se trouve dans le menu d'un autre téléphone.

## Limites du plan gratuit

Par jour : 100 000 requêtes et 100 000 écritures. Un coup compte pour environ une écriture, et une partie complète pour quelques centaines. Au-delà, le jeu en ligne s'arrête jusqu'au lendemain, sans frais. Source : [tarifs de Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing).

## Essayer sur un ordinateur

`npm install`, puis `npm run online`, et ouvrir http://localhost:8787. `npm test` vérifie les règles, et `node tests/server-check.mjs` joue des parties complètes contre ce serveur.
