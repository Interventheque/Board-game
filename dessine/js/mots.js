// Les mots à dessiner, en français du Québec. Une liste par niveau, séparée par des virgules ; il suffit d'en ajouter ici.
const liste = t => t.split(',').map(m => m.trim()).filter(Boolean);
export const MOTS = {
  facile: liste(`maison, soleil, chat, chien, arbre, fleur, poisson, auto, bateau, avion, lune, étoile, nuage, pomme, banane, fraise, carotte, citrouille, pizza, hamburger,
    cornet de crème glacée, gâteau de fête, œuf, biberon, tasse, fourchette, cuillère, couteau, assiette, chaise, table, lit, lampe, porte, fenêtre, clé, livre, crayon, ciseaux, ballon,
    chapeau, tuque, mitaine, botte, bas, chandail, pantalon, lunettes, parapluie, sac à dos, montre, téléphone, télévision, vélo, train, autobus, camion, tracteur, hélicoptère, fusée,
    bonhomme de neige, flocon de neige, traîneau, cœur, main, pied, nez, oreille, œil, dent, serpent, escargot, papillon, araignée, abeille, tortue, lapin, souris, vache, cochon,
    mouton, canard, poule, hibou, éléphant, girafe, lion, singe, pingouin, baleine, crabe, pieuvre, feu de camp, tente, échelle, marteau, balai, seau, pont, drapeau,
    cadeau, bougie, guitare, tambour, cloche, dé à jouer, cerf-volant, balançoire, glissade, champignon, cactus, sapin de Noël, feuille d’érable, arc-en-ciel, pluie, éclair, île, montagne, volcan, robot`),
  moyen: liste(`cabane à sucre, motoneige, souffleuse à neige, patin à glace, bâton de hockey, gardien de but, raquettes, ski alpin, planche à neige, canot, kayak, chaloupe, quai, canne à pêche, phare, traversier,
    orignal, castor, raton laveur, moufette, écureuil, ours noir, loup, renard, coq, chauve-souris, homard, requin, méduse, moustique, coccinelle, chenille, nid d’oiseau, niche, aquarium, toile d’araignée,
    poutine, hot-dog, spaghetti, crêpe, sirop d’érable, blé d’Inde, bleuet, ananas, melon d’eau, sandwich, maïs soufflé, grille-pain, réfrigérateur, cafetière, laveuse, aspirateur, tondeuse, barbecue, poubelle, bac de recyclage,
    feu de circulation, cône orange, arrêt d’autobus, borne-fontaine, camion de pompier, ambulance, auto de police, dépanneuse, pelle mécanique, grue, bétonnière, moto, trottinette, planche à roulettes, autoroute, tunnel, rond-point, station d’essence, lave-auto, pneu,
    brosse à dents, dentifrice, séchoir à cheveux, miroir, bain, douche, toilette, papier de toilette, oreiller, réveille-matin, escalier, ascenseur, cheminée, garage, clôture, boîte aux lettres, piscine, trampoline, hamac, parasol,
    coiffeur, dentiste, médecin, facteur, pompier, policier, cuisinier, pêcheur, clown, magicien, roi, pirate, bébé, grand-père, mariée, squelette, moustache, tatouage, queue de cheval, plâtre,
    boussole, lampe de poche, appareil photo, microscope, télescope, haltère, trophée, médaille, sifflet, sac de golf, quille, raquette de tennis, panier de basketball, filet de soccer, casse-tête, jeu de cartes, échiquier, piano, trompette, violon,
    château de sable, palmier, grande roue, montagnes russes, feu d’artifice, cirque, cinéma, épicerie, école, hôpital, ferme, moulin à vent, igloo, chute d’eau, tornade, coucher de soleil, prison, statue, pyramide, tour Eiffel`),
  difficile: liste(`nid-de-poule, embouteillage, covoiturage, panne d’essence, permis de conduire, contravention, ceinture de sécurité, passager, limite de vitesse, sortie d’autoroute, déménagement, vente de garage, file d’attente, rendez-vous, heure de pointe, service au volant,
    tempête de neige, verglas, canicule, marée basse, éclipse, tremblement de terre, inondation, aurore boréale, réchauffement, gravité, ombre, écho, printemps, hiver, minuit, hier,
    insomnie, ronflement, cauchemar, rhume, mal de tête, coup de soleil, allergie, hoquet, vertige, chatouille, éternuement, régime, rire, jalousie, colère, surprise, amour, secret, mensonge, patience,
    anniversaire, mariage, vacances, retraite, récréation, examen, devoirs, réunion, grève, élection, entrevue, télétravail, pourboire, facture, loterie, héritage, économies, publicité, météo, journal télévisé,
    mot de passe, courriel, égoportrait, batterie faible, mise à jour, jeu vidéo, télécommande, réseau sans fil, imprimante, traduction, musée, bibliothèque, orchestre, karaoké, spectacle d’humour, générique de film,
    prolongation, tir au but, arbitre, mi-temps, marathon, plongeon, saut à l’élastique, escalade, yoga, arts martiaux, nage synchronisée, entraîneur, spectateur, cachette, course à relais, pique-nique, camping, cueillette de pommes, pêche sur la glace, fondue au fromage,
    décalage horaire, valise perdue, passeport, douane, hôtel, croisière, chasse au trésor, labyrinthe, sous-sol, voisin, jumeaux, famille, arbre généalogique, gardienne, adolescent, détective, avocat, architecte, astronaute,
    Québec, Montréal, rocher Percé, Stade olympique, Niagara, Canada, Paris, Afrique, pôle Nord, désert, équateur, frontière, recyclage, énergie solaire, barrage, pollution`),
};
export const NIVEAUX = ['facile', 'moyen', 'difficile'];
