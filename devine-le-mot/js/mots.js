// Les mots à faire deviner : du français de tous les jours, connu de tout le monde. Une liste par niveau, séparée par des virgules ; il suffit d'en ajouter ici.
//   facile     des choses qu'on voit et qu'on décrit en une phrase
//   moyen      des métiers, des lieux, des activités, des objets plus précis : il faut deux ou trois indices
//   difficile  des idées, des émotions, des situations : des mots connus, mais difficiles à faire deviner
// Dessine et devine a sa propre liste, avec seulement des mots qu'on peut dessiner.
const liste = t => t.split(',').map(m => m.trim()).filter(Boolean);
export const MOTS = {
  facile: liste(`
chat, chien, poisson rouge, perroquet, cheval, cochon, mouton, poule, canard, lion, singe, éléphant, girafe, kangourou, crocodile, serpent, tortue, grenouille, ours polaire, loup, écureuil, pingouin, requin, baleine, dauphin,
pieuvre, crabe, araignée, fourmi, papillon, moustique, escargot, chauve-souris, dinosaure, pizza, frites, spaghetti, sushi, sandwich, soupe, crêpe, croissant, fromage, maïs soufflé, carotte, tomate, pomme de terre, citrouille,
banane, fraise, melon d’eau, noix de coco, gâteau de fête, crème glacée, chocolat, gomme à mâcher, barbe à papa, miel, ketchup, sel, glaçon, œuf, marteau, scie, clou, échelle, pinceau, corde, cadenas, clé, ampoule, lampe de poche,
bougie, aspirateur, balai, éponge, savon, fer à repasser, réfrigérateur, micro-ondes, grille-pain, casserole, couteau, bouteille, chaise, table, lit, oreiller, miroir, tapis, porte, fenêtre, escalier, ascenseur, cheminée,
sonnette, réveille-matin, montre, douche, toilettes, papier de toilette, brosse à dents, rasoir, chapeau, foulard, manteau, robe, pantalon, ceinture, chaussette, botte, pyjama, maillot de bain, lunettes, bague, parapluie, sac à
dos, valise, couronne, masque, téléphone, ordinateur, télévision, télécommande, appareil photo, robot, calculatrice, crayon, ciseaux, livre, calendrier, cadeau, ballon, argent, guitare, piano, tambour, trompette, cloche, sifflet,
poupée, cerf-volant, casse-tête, balançoire, trampoline, piscine, voiture, autobus, ambulance, tracteur, vélo, train, avion, hélicoptère, montgolfière, fusée, bateau, sous-marin, pont, feu de circulation, hockey, soccer, tennis,
boxe, ski, patins, médaille, soleil, lune, étoile, nuage, pluie, neige, arc-en-ciel, bonhomme de neige, montagne, volcan, mer, plage, désert, arbre, sapin, palmier, cactus, rose, feu de camp, tente, toile d’araignée, maison,
château, école, hôpital, cinéma, restaurant, zoo, médecin, dentiste, pompier, policier, coiffeur, clown, roi, pirate, bébé, grand-mère, père Noël, fantôme, sorcière, main, nez, oreille, dent, moustache, cheveux, squelette, cœur`),
  moyen: liste(`
orignal, castor, raton laveur, mouffette, porc-épic, paon, cygne, hippocampe, caméléon, scorpion, guêpe, mammouth, gorille, taupe, ruche, aquarium, vétérinaire, lasagne, fondue, brochette, mayonnaise, sirop d’érable, gingembre,
betterave, noisette, cornichon, caramel, chocolat chaud, champagne, paille, buffet, livre de recettes, tablier, rouleau à pâtisserie, ouvre-boîte, tire-bouchon, lave-vaisselle, corde à linge, perceuse, ruban à mesurer, prise
électrique, échafaudage, grue, tondeuse, arrosoir, épouvantail, grenier, balcon, clôture, berceau, poussette, biberon, hamac, parasol, nœud papillon, robe de mariée, fermeture éclair, aiguille, tricot, talons hauts, armure,
uniforme, vernis à ongles, séchoir à cheveux, crème solaire, tatouage, coup de soleil, boussole, télescope, microscope, satellite, drone, détecteur de fumée, extincteur, coffre-fort, guichet automatique, carte de crédit,
code-barres, pourboire, agrafeuse, globe terrestre, dictionnaire, carte postale, sablier, harmonica, harpe, orchestre, chef d’orchestre, karaoké, ancre, gondole, radeau, gilet de sauvetage, phare, caravane, téléphérique, passage à
niveau, soucoupe volante, ceinture de sécurité, klaxon, essuie-glace, rétroviseur, station-service, autoroute, rond-point, passage piéton, parcomètre, dépanneuse, chasse-neige, gardien de but, arbitre, carton rouge, podium,
marathon, haltère, trapèze, yoga, karaté, escrime, fléchettes, billard, curling, patinage artistique, surf, plongeon, kayak, escalade, jeu d’échecs, labyrinthe, cache-cache, chaises musicales, bras de fer, marionnette, château de
sable, montagnes russes, grande roue, maison hantée, feu d’artifice, tornade, avalanche, inondation, tremblement de terre, brouillard, grotte, cascade, jungle, iceberg, éolienne, trèfle à quatre feuilles, étoile filante, trou
noir, bibliothèque, pharmacie, aéroport, prison, musée, théâtre, cimetière, garderie, moulin à vent, statue, gratte-ciel, salle d’attente, chirurgien, professeur, boulanger, plombier, électricien, mécanicien, architecte, pilote,
astronaute, soldat, espion, détective, juge, voleur, photographe, journaliste, jongleur, mannequin, sauveteur, jardinier, serveur, archéologue, garde du corps, chevalier, momie, vampire, extraterrestre, ninja, cerveau, sourcil,
cicatrice, plâtre, béquilles, fauteuil roulant, pansement, seringue, éternuement, ronflement, hoquet, vaccin, Halloween, poisson d’avril, mariage, pique-nique, déménagement, sieste, embouteillage, panne d’électricité, chasse au
trésor, tapis volant, boule de cristal, câlin, grimace, clin d’œil`),
  difficile: liste(`
amitié, jalousie, colère, peur, honte, surprise, ennui, stress, courage, timidité, patience, curiosité, paresse, politesse, confiance, espoir, déception, regret, nostalgie, solitude, liberté, justice, égalité, respect, vengeance,
pardon, trahison, gourmandise, folie, imagination, maladresse, panique, coup de foudre, chagrin d’amour, fou rire, mauvaise humeur, trac, suspense, passé, avenir, hier, minuit, éternité, année bissextile, heure de pointe, décalage
horaire, retard, compte à rebours, dernière minute, habitude, souvenir, oubli, enfance, vieillesse, retraite, naissance, héritage, secret, mensonge, promesse, rumeur, excuse, compliment, insulte, conseil, dispute, compromis,
silence, malentendu, question piège, accent, traduction, majuscule, rime, signature, surnom, mot de passe, preuve, alibi, témoin, mystère, chance, hasard, destin, superstition, vendredi 13, miracle, cauchemar, insomnie,
somnambule, illusion, hypnose, sixième sens, horoscope, fin du monde, paradis, immortalité, voyage dans le temps, argent de poche, salaire, chômage, grève, démission, entrevue, réunion, vacances, budget, impôts, rabais, vente aux
enchères, faillite, loterie, gaspillage, pari, publicité, file d’attente, loi, punition, contravention, permis de conduire, limite de vitesse, permission, élection, démocratie, discours, manifestation, révolution, paix, frontière,
hymne national, évasion, chantage, cambriolage, gravité, équilibre, vitesse, ombre, reflet, écho, odeur, transparence, canicule, pollution, recyclage, énergie, vide, infini, moitié, symétrie, invention, évolution, hibernation,
camouflage, examen, récréation, diplôme, tricherie, alphabet, erreur, échec, progrès, effort, défi, match nul, record du monde, revanche, tirage au sort, esprit d’équipe, stratégie, mauvais perdant, allergie, contagion, régime,
vertige, mal de mer, fatigue, soif, mode, mauvaise haleine, chair de poule, arbre généalogique, adoption, divorce, demande en mariage, anniversaire surprise, voisin, inconnu, meilleur ami, célébrité, touriste, détour, raccourci,
covoiturage, valise perdue, danger, sauvetage, plan B, batterie faible, mise à jour, intelligence artificielle, influenceur, météo, sous-titres, film d’horreur, imitation, fausse note, berceuse, moment gênant, piège, bonne
résolution, tentation, récompense, doute, coïncidence, exagération, désordre, perfection`),
};
export const NIVEAUX = Object.keys(MOTS);
// Les mots d'un niveau, ou de tous (« melange »).
export const mots = niveau => MOTS[niveau] ?? NIVEAUX.flatMap(n => MOTS[n]);
