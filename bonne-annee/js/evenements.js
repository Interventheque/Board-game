// Les événements de La bonne année : « année|ce qui s'est passé », par thème et par niveau. Seulement des années sûres.
// Le sport reste dans son thème, même au Québec : le décocher doit l'enlever partout.
export const THEMES = { histoire: 'Histoire et actualité', sciences: 'Sciences et inventions', cinema: 'Cinéma et télé', musique: 'Musique', livres: 'Livres, arts et jeux', quebec: 'Québec et Canada', sport: 'Sport' };
export const NIVEAUX = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' };
const LISTE = `
# histoire facile
1939|Le début de la Seconde Guerre mondiale
1945|La fin de la Seconde Guerre mondiale
1914|Le début de la Première Guerre mondiale
1918|La fin de la Première Guerre mondiale
1989|La chute du mur de Berlin
1912|Le naufrage du Titanic
2001|Les attentats du 11 septembre à New York
1492|L’arrivée de Christophe Colomb en Amérique
1789|La prise de la Bastille, à Paris
1963|L’assassinat du président John F. Kennedy
1997|La mort de Lady Diana
2008|La première élection de Barack Obama comme président
2016|La première élection de Donald Trump comme président
2022|La mort de la reine Élisabeth II
2011|Le mariage du prince William et de Kate Middleton
1981|Le mariage du prince Charles et de Diana
2019|L’incendie de Notre-Dame de Paris
1889|L’inauguration de la tour Eiffel
1986|La catastrophe nucléaire de Tchernobyl
2002|L’arrivée des pièces et des billets en euros
2010|Le grand séisme en Haïti
2005|L’ouragan Katrina à La Nouvelle-Orléans
2011|L’accident nucléaire de Fukushima, au Japon
2013|L’élection du pape François
2016|Le vote des Britanniques pour quitter l’Union européenne
2021|L’assaut du Capitole, à Washington
2018|Le mariage du prince Harry et de Meghan Markle
2023|Le couronnement du roi Charles III
1941|L’attaque de Pearl Harbor
2012|Le naufrage du Costa Concordia
2021|Le blocage du canal de Suez par un immense bateau
# histoire moyen
1990|La libération de Nelson Mandela, après 27 ans de prison
1994|L’élection de Nelson Mandela comme président de l’Afrique du Sud
1991|La fin de l’Union soviétique
1929|Le grand krach de la Bourse de New York
1917|La révolution russe d’Octobre, menée par Lénine
1815|La défaite de Napoléon à Waterloo
1804|Le sacre de Napoléon comme empereur
1793|L’exécution du roi Louis XVI
1776|La déclaration d’indépendance des États-Unis
1865|L’assassinat du président Abraham Lincoln
1886|L’inauguration de la statue de la Liberté, à New York
1962|La mort de Marilyn Monroe
1962|La crise des missiles de Cuba
1963|Le discours « I have a dream » de Martin Luther King
1968|L’assassinat de Martin Luther King
1961|La construction du mur de Berlin
1974|La démission du président Richard Nixon
1979|L’arrivée au pouvoir de Margaret Thatcher
1994|L’inauguration du tunnel sous la Manche
1955|L’ouverture de Disneyland, en Californie
1971|L’ouverture du premier Starbucks, à Seattle
1944|Le débarquement de Normandie
1953|Le couronnement de la reine Élisabeth II
1981|La première élection de François Mitterrand comme président
1978|L’élection du pape Jean-Paul II
1947|L’indépendance de l’Inde
1948|L’assassinat de Gandhi
1821|La mort de Napoléon
1965|La mort de Winston Churchill
1937|La catastrophe du dirigeable Hindenburg
1997|La mort de Mère Teresa
# histoire difficile
79|L’éruption du Vésuve qui détruit Pompéi
476|La chute de l’Empire romain d’Occident
800|Le couronnement de Charlemagne comme empereur
1066|La bataille d’Hastings, gagnée par Guillaume le Conquérant
1215|La Grande Charte, signée en Angleterre
1431|La mort de Jeanne d’Arc
1453|La prise de Constantinople par les Ottomans
1515|La bataille de Marignan
1598|L’édit de Nantes, signé par Henri IV
1666|Le grand incendie de Londres
1715|La mort de Louis XIV
1755|Le grand séisme de Lisbonne
1773|Le Boston Tea Party
1804|L’indépendance d’Haïti
1848|L’abolition définitive de l’esclavage dans les colonies françaises
1867|La vente de l’Alaska par la Russie aux États-Unis
1869|L’inauguration du canal de Suez
1883|L’éruption du volcan Krakatoa
1906|Le grand séisme de San Francisco
1911|L’arrivée de Roald Amundsen au pôle Sud
1914|L’ouverture du canal de Panama
1922|La découverte de la tombe de Toutânkhamon
1931|L’inauguration de l’Empire State Building
1949|La création de la République populaire de Chine
1953|La première ascension réussie de l’Everest
1962|L’indépendance de l’Algérie
732|La bataille de Poitiers, gagnée par Charles Martel
1415|La bataille d’Azincourt
1588|La défaite de l’Invincible Armada
1805|La bataille d’Austerlitz
1805|La bataille de Trafalgar
# sciences facile
2007|La sortie du premier iPhone
2010|La sortie du premier iPad
2001|La sortie du premier iPod
1969|Les premiers pas sur la Lune
2004|La création de Facebook
2005|La création de YouTube
2006|La création de Twitter
1998|La fondation de Google
2010|La sortie d’Instagram
2022|Le lancement de ChatGPT
2001|La création de Wikipédia
1986|L’explosion de la navette Challenger
1996|La naissance de Dolly, la brebis clonée
2015|La sortie de la première Apple Watch
2011|La mort de Steve Jobs
2018|La mort du physicien Stephen Hawking
2009|La création de WhatsApp
2011|Le lancement de Snapchat
2021|Le lancement du télescope spatial James Webb
2006|La création de Spotify
# sciences moyen
1961|Le premier voyage d’un humain dans l’espace, Iouri Gagarine
1957|Le lancement de Spoutnik, le premier satellite artificiel
1976|La fondation d’Apple
1975|La fondation de Microsoft
1984|La sortie du premier Macintosh
1903|Le premier vol en avion des frères Wright
1927|La traversée de l’Atlantique en avion par Charles Lindbergh, seul et sans escale
1967|La première greffe du cœur chez un humain
1978|La naissance du premier bébé-éprouvette
2006|Le jour où Pluton n’est plus considérée comme une planète
2012|L’arrivée du robot Curiosity sur Mars
1990|Le lancement du télescope spatial Hubble
1994|La fondation d’Amazon
1973|Le premier appel fait avec un téléphone cellulaire portatif
1979|La sortie du premier Walkman de Sony
1908|La sortie de la Ford T
1997|La victoire de l’ordinateur Deep Blue contre le champion d’échecs Garry Kasparov
1876|Le brevet du téléphone d’Alexander Graham Bell
1955|La mort d’Albert Einstein
1970|Le lancement d’Apollo 13
1977|Le lancement de la sonde Voyager 1
1958|La création de la NASA
1981|Le premier vol d’une navette spatiale, Columbia
# sciences difficile
1543|La publication du livre de Copernic qui place le Soleil au centre
1610|La découverte des lunes de Jupiter par Galilée
1687|La publication de la loi de la gravitation par Isaac Newton
1781|La découverte de la planète Uranus
1846|La découverte de la planète Neptune
1930|La découverte de Pluton
1783|Le premier vol d’humains en montgolfière
1796|Le premier vaccin contre la variole, par Edward Jenner
1859|La publication de « L’Origine des espèces », de Charles Darwin
1869|Le tableau périodique de Mendeleïev
1885|Le premier vaccin contre la rage donné à un enfant par Louis Pasteur
1895|La découverte des rayons X
1898|La découverte du radium par Pierre et Marie Curie
1901|La remise des premiers prix Nobel
1905|La théorie de la relativité restreinte d’Albert Einstein
1921|La découverte de l’insuline, à Toronto
1928|La découverte de la pénicilline par Alexander Fleming
1947|Le premier vol qui dépasse la vitesse du son
1953|La découverte de la structure de l’ADN en double hélice
1974|La découverte du squelette de Lucy, en Éthiopie
1642|La mort de Galilée
1519|La mort de Léonard de Vinci
1801|La découverte de Cérès, entre Mars et Jupiter
1943|La mort de Nikola Tesla
1882|La mort de Charles Darwin
# cinema facile
1997|La sortie du film « Titanic »
1993|La sortie du premier film « Jurassic Park »
1994|La sortie du film animé « Le Roi lion »
2013|La sortie du film « La Reine des neiges »
1995|La sortie du premier film « Histoire de jouets »
1977|La sortie du premier film « Star Wars »
2009|La sortie du premier film « Avatar »
1990|La sortie du film « Maman, j’ai raté l’avion »
1982|La sortie du film « E.T. l’extraterrestre »
1985|La sortie du film « Retour vers le futur »
2001|La sortie du premier film « Harry Potter »
2001|La sortie du premier film « Shrek »
2003|La sortie du film « Trouver Nemo »
2023|La sortie du film « Barbie »
2012|La sortie du premier film « Avengers »
1999|La sortie du premier film « Matrix »
2021|La première saison de la série coréenne « Squid Game »
2016|La première saison de « Stranger Things »
2011|La première saison de « Game of Thrones »
1994|Le début de la série « Friends »
1989|Le début de la série « Les Simpson »
2019|La sortie du film « Avengers : Phase finale »
2002|La sortie du premier film « Spider-Man », avec Tobey Maguire
2003|La sortie du premier film « Pirates des Caraïbes »
2009|La sortie du film animé « Là-haut »
2019|La sortie du film « Joker », avec Joaquin Phoenix
2022|La sortie du film « Top Gun : Maverick »
# cinema moyen
1937|La première du film « Blanche-Neige et les sept nains »
1939|La sortie du film « Le Magicien d’Oz »
1939|La sortie du film « Autant en emporte le vent »
1928|La sortie de « Steamboat Willie », un des premiers films de Mickey
1972|La sortie du film « Le Parrain »
1975|La sortie du film « Les Dents de la mer »
1962|La sortie du premier film de James Bond
1966|La sortie du film « La Grande Vadrouille »
1976|La sortie du premier film « Rocky »
1978|La sortie du film « Grease »
1984|La sortie du premier film « SOS Fantômes »
1987|La sortie du film « Dirty Dancing »
1990|La sortie du film « Pretty Woman »
1991|La sortie du film « Le Silence des agneaux »
1994|La sortie du film « Forrest Gump »
1994|La sortie du film « Pulp Fiction »
2001|La sortie du film « Le Fabuleux Destin d’Amélie Poulain »
2003|La sortie du film « Les Invasions barbares »
2005|La sortie du film « C.R.A.Z.Y. »
2008|La sortie du film « Bienvenue chez les Ch’tis »
2011|La sortie du film « Intouchables »
2000|La sortie du film « Gladiator »
1964|La sortie du film « Mary Poppins »
1979|La sortie du premier film « Alien »
1981|La sortie du premier film « Indiana Jones »
1984|La sortie du premier film « Terminator »
1992|La sortie du film animé « Aladdin »
# cinema difficile
1895|La première projection publique payante des frères Lumière
1902|La sortie du film « Le Voyage dans la Lune », de Georges Méliès
1922|La sortie du film de vampire « Nosferatu »
1925|La sortie du film « Le Cuirassé Potemkine »
1927|La sortie du « Chanteur de jazz », le premier long film parlant
1929|La première cérémonie des Oscars
1931|La sortie du film « Les Lumières de la ville », de Charlie Chaplin
1933|La sortie du premier film « King Kong »
1936|La sortie du film « Les Temps modernes », de Charlie Chaplin
1940|La sortie du film « Le Dictateur », de Charlie Chaplin
1941|La sortie du film « Citizen Kane »
1946|Le premier Festival de Cannes qui a vraiment eu lieu
1954|La sortie du film « Les Sept Samouraïs »
1959|La sortie du film « Certains l’aiment chaud », avec Marilyn Monroe
1960|La sortie du film « Psychose », d’Alfred Hitchcock
1963|La sortie du film « Les Oiseaux », d’Alfred Hitchcock
1968|La sortie du film « 2001, l’Odyssée de l’espace »
1971|La sortie du film « Mon oncle Antoine », de Claude Jutra
1927|La sortie du film « Metropolis », de Fritz Lang
1942|La sortie du film animé « Bambi »
1950|La sortie du film animé « Cendrillon »
1959|La sortie du film « Ben-Hur », avec Charlton Heston
1952|La sortie du film « Chantons sous la pluie »
# musique facile
2009|La mort de Michael Jackson
1982|La sortie de l’album « Thriller », de Michael Jackson
1977|La mort d’Elvis Presley
1980|L’assassinat de John Lennon
2012|La sortie de la chanson « Gangnam Style »
2017|La sortie de la chanson « Despacito »
2015|La sortie de la chanson « Hello », d’Adele
2013|La sortie de la chanson « Papaoutai », de Stromae
2014|La sortie de la chanson « Shake It Off », de Taylor Swift
1998|La sortie de la chanson « ...Baby One More Time », de Britney Spears
1996|La sortie de la chanson « Wannabe », des Spice Girls
2010|La sortie de « Waka Waka », la chanson de Shakira pour la Coupe du monde
2010|La sortie de la chanson « Baby », de Justin Bieber
2009|La sortie de la chanson « I Gotta Feeling », des Black Eyed Peas
2019|La sortie de la chanson « Bad Guy », de Billie Eilish
2016|La mort de David Bowie
2023|La sortie de la chanson « Flowers », de Miley Cyrus
2017|La sortie de la chanson « Shape of You », d’Ed Sheeran
2007|La sortie de la chanson « Umbrella », de Rihanna
2002|La sortie de la chanson « Lose Yourself », d’Eminem
2018|La mort de Charles Aznavour
2017|La mort de Johnny Hallyday
# musique moyen
1969|Le festival de Woodstock
1970|La séparation des Beatles
1994|La mort de Kurt Cobain, le chanteur de Nirvana
1981|La mort de Bob Marley
1991|La mort de Freddie Mercury
2011|La mort d’Amy Winehouse
1975|La sortie de la chanson « Bohemian Rhapsody », de Queen
1988|La victoire de Céline Dion à l’Eurovision, pour la Suisse
1974|La victoire d’ABBA à l’Eurovision, avec « Waterloo »
1981|Le début de la chaîne MTV
1987|La sortie de l’album « Bad », de Michael Jackson
1984|La sortie de la chanson « Like a Virgin », de Madonna
1971|La sortie de la chanson « Imagine », de John Lennon
1985|Les concerts Live Aid, à Londres et à Philadelphie
1995|La sortie de la chanson « Pour que tu m’aimes encore », de Céline Dion
1967|La sortie de l’album « Sgt. Pepper », des Beatles
1991|La sortie de la chanson « Désenchantée », de Mylène Farmer
1998|La première de la comédie musicale « Notre-Dame de Paris »
1976|La sortie de la chanson « Dancing Queen », d’ABBA
1978|La sortie de la chanson « Y.M.C.A. », des Village People
1973|La sortie de l’album « The Dark Side of the Moon », de Pink Floyd
1980|La sortie de l’album « Back in Black », d’AC/DC
1987|La sortie de la chanson « Joe le taxi », de Vanessa Paradis
# musique difficile
1750|La mort de Jean-Sébastien Bach
1786|La première de l’opéra « Les Noces de Figaro », de Mozart
1791|La mort de Mozart
1792|La composition de « La Marseillaise »
1824|La première de la Neuvième Symphonie de Beethoven
1827|La mort de Beethoven
1849|La mort de Frédéric Chopin
1875|La première de l’opéra « Carmen », de Bizet
1877|La première du ballet « Le Lac des cygnes »
1880|La première interprétation du « Ô Canada », à Québec
1892|La première du ballet « Casse-Noisette »
1913|La première du « Sacre du printemps », de Stravinski
1928|La première du « Boléro » de Ravel
1956|La sortie de la chanson « Heartbreak Hotel », d’Elvis Presley
1963|La mort d’Édith Piaf
1970|La mort de Jimi Hendrix
1971|La mort de Jim Morrison, le chanteur des Doors
1978|La mort de Jacques Brel
1741|La mort d’Antonio Vivaldi
1853|La première de l’opéra « La Traviata », de Verdi
1904|La première de l’opéra « Madame Butterfly », de Puccini
1918|La mort de Claude Debussy
# livres facile
1997|La parution du premier livre « Harry Potter », en anglais
2007|La parution du dernier livre « Harry Potter », en anglais
2003|La parution du roman « Da Vinci Code »
2005|La parution du premier livre « Twilight »
2008|La parution du premier livre « Hunger Games »
2016|La sortie du jeu « Pokémon Go »
1996|La sortie des premiers jeux « Pokémon », au Japon
2017|La sortie du jeu « Fortnite »
2006|La sortie de la console Wii
2017|La sortie de la console Nintendo Switch
1985|La sortie du jeu « Super Mario Bros. »
1989|La sortie de la console Game Boy
1980|La sortie du jeu « Pac-Man »
1959|La sortie de la première poupée Barbie
2013|La sortie du jeu « Grand Theft Auto V »
2020|La sortie du jeu « Animal Crossing: New Horizons »
2018|La sortie du jeu « Among Us »
2012|La sortie du jeu « Candy Crush Saga »
2009|La sortie du jeu « Angry Birds »
2000|La sortie de la PlayStation 2
2011|La parution du premier livre « Divergence »
# livres moyen
1943|La parution du « Petit Prince »
1959|La première aventure d’Astérix, dans le journal « Pilote »
1929|La première aventure de Tintin
1958|La première apparition des Schtroumpfs
1935|La sortie du Monopoly chez Parker Brothers
1949|La sortie du jeu de société Clue, aussi appelé Cluedo
1974|L’invention du cube Rubik
1981|La sortie du jeu « Donkey Kong »
1994|La sortie de la première PlayStation, au Japon
1996|La sortie du premier Tamagotchi, au Japon
1995|La sortie du jeu de société « Catane »
2000|La sortie du premier jeu « Les Sims »
2001|La sortie de la première Xbox
1991|La sortie du premier jeu « Sonic »
1937|La création du tableau « Guernica », de Picasso
1954|La parution du premier tome du « Seigneur des anneaux »
1989|L’inauguration de la pyramide du Louvre
1977|L’ouverture du Centre Pompidou, à Paris
1986|La sortie du premier jeu « The Legend of Zelda »
1992|La sortie du premier jeu « Mario Kart »
1996|La sortie de la console Nintendo 64
1972|La sortie du jeu « Pong »
1937|La parution du roman « Le Hobbit »
# livres difficile
1605|La parution de la première partie de « Don Quichotte »
1616|La mort de William Shakespeare
1697|La parution des contes de Charles Perrault, avec « Le Petit Chaperon rouge »
1818|La parution du roman « Frankenstein »
1831|La parution du roman « Notre-Dame de Paris », de Victor Hugo
1843|La parution du « Chant de Noël » de Charles Dickens
1844|Le début des « Trois Mousquetaires », dans un journal
1851|La parution du roman « Moby Dick »
1862|La parution du roman « Les Misérables »
1865|La parution d’« Alice au pays des merveilles »
1887|La première aventure de Sherlock Holmes
1889|La création du tableau « La Nuit étoilée », de Van Gogh
1897|La parution du roman « Dracula »
1911|Le vol de « La Joconde », au Louvre
1926|La parution du premier livre de Winnie l’ourson
1934|La parution du « Crime de l’Orient-Express », d’Agatha Christie
1942|La parution de « L’Étranger », d’Albert Camus
1973|La mort de Pablo Picasso
1890|La mort de Vincent van Gogh
1564|La mort de Michel-Ange
1673|La mort de Molière
1885|La mort de Victor Hugo
1813|La parution du roman « Orgueil et Préjugés », de Jane Austen
# quebec facile
1608|La fondation de Québec par Samuel de Champlain
1642|La fondation de Montréal
1534|Le premier voyage de Jacques Cartier au Canada
1867|La naissance de la Confédération canadienne
1967|L’Exposition universelle de Montréal
1980|Le premier référendum sur la souveraineté du Québec
1995|Le deuxième référendum sur la souveraineté du Québec
1998|La crise du verglas
2020|Le premier confinement de la COVID-19 au Québec
1984|La fondation du Cirque du Soleil
1977|L’adoption de la loi 101
1970|La crise d’Octobre
1976|La première victoire du Parti québécois aux élections
2012|La grande grève étudiante du « printemps érable »
2015|La première élection de Justin Trudeau comme premier ministre
2018|La légalisation du cannabis au Canada
2018|La première élection de François Legault comme premier ministre
1966|L’ouverture du métro de Montréal
2016|La mort de Leonard Cohen
2016|La mort de René Angélil
2025|La première élection de Mark Carney comme premier ministre
2006|La première élection de Stephen Harper comme premier ministre
# quebec moyen
1759|La bataille des plaines d’Abraham
1940|Le droit de vote des femmes aux élections du Québec
1948|L’adoption du drapeau du Québec
1965|L’adoption du drapeau canadien avec la feuille d’érable
1959|La mort de Maurice Duplessis
1960|L’élection de Jean Lesage, au début de la Révolution tranquille
1982|Le rapatriement de la Constitution canadienne
1987|La mort de René Lévesque
1990|La crise d’Oka
1996|Le déluge du Saguenay
1999|La création du Nunavut
1964|L’ouverture du premier Tim Hortons
1952|Le début de la télévision de Radio-Canada
1967|L’ouverture des premiers cégeps
1968|La première de la pièce « Les Belles-Sœurs », de Michel Tremblay
1987|L’arrivée de la pièce de un dollar, avec le huard
1997|L’ouverture du pont de la Confédération, vers l’Île-du-Prince-Édouard
2000|La mort de Pierre Elliott Trudeau
2012|L’élection de Pauline Marois, première femme à diriger le Québec
1994|L’élection de Jacques Parizeau comme premier ministre du Québec
1970|La première élection de Robert Bourassa comme premier ministre
1984|La première élection de Brian Mulroney comme premier ministre
1988|La mort de Félix Leclerc
1981|La mort de Terry Fox
# quebec difficile
1634|La fondation de Trois-Rivières
1635|La mort de Samuel de Champlain
1670|La création de la Compagnie de la Baie d’Hudson
1701|La Grande Paix de Montréal
1755|Le début de la déportation des Acadiens
1763|Le traité de Paris, qui cède la Nouvelle-France
1774|L’Acte de Québec
1837|Le début de la rébellion des Patriotes
1852|Le grand incendie de Montréal
1873|La création de la police à cheval, aujourd’hui la GRC
1885|La fin du chemin de fer transcontinental canadien
1896|L’élection de Wilfrid Laurier comme premier ministre
1900|La fondation de la première caisse Desjardins
1907|Le premier effondrement du pont de Québec
1917|La grande explosion dans le port d’Halifax
1918|Le droit de vote de la plupart des femmes aux élections fédérales
1936|La création de Radio-Canada
1949|L’entrée de Terre-Neuve dans le Canada
1959|L’ouverture de la Voie maritime du Saint-Laurent
1557|La mort de Jacques Cartier
1871|La mort de Louis-Joseph Papineau
1885|La mort de Louis Riel
1941|La mort d’Émile Nelligan
1690|La bataille de Québec contre l’amiral Phips
# sport facile
1976|Les Jeux olympiques de Montréal
2010|Les Jeux olympiques de Vancouver
1988|Les Jeux olympiques de Calgary
2008|Les Jeux olympiques de Pékin, en été
2012|Les Jeux olympiques de Londres, les plus récents dans cette ville
2016|Les Jeux olympiques de Rio
2024|Les Jeux olympiques de Paris, les plus récents dans cette ville
1993|La 24e Coupe Stanley du Canadien de Montréal
1995|Le départ des Nordiques de Québec
2004|Le dernier match des Expos de Montréal
2000|La mort de Maurice Richard
2019|Le championnat des Raptors de Toronto
1998|La première victoire de la France à la Coupe du monde de soccer
2018|La deuxième victoire de la France à la Coupe du monde de soccer
2022|La victoire de l’Argentine de Lionel Messi à la Coupe du monde
2014|Les Jeux olympiques de Sotchi
2018|Les Jeux olympiques de PyeongChang
2022|Les Jeux olympiques d’hiver de Pékin
2004|Les Jeux olympiques d’Athènes, les plus récents dans cette ville
2014|La victoire de l’Allemagne à la Coupe du monde, au Brésil
# sport moyen
1988|L’échange de Wayne Gretzky à Los Angeles
1999|La retraite de Wayne Gretzky
1996|La médaille d’or de Donovan Bailey au 100 mètres
2009|Le record du monde d’Usain Bolt au 100 mètres, en 9,58 secondes
1955|L’émeute pour Maurice Richard, à Montréal
1972|La Série du siècle entre le Canada et l’Union soviétique
1992|Les Jeux olympiques de Barcelone
2006|Le coup de tête de Zinédine Zidane en finale de la Coupe du monde
1986|Le but de la « main de Dieu » de Diego Maradona
1997|Le titre de champion du monde de Formule 1 de Jacques Villeneuve
1982|La mort de Gilles Villeneuve
1994|La mort d’Ayrton Senna
1969|Le premier match des Expos de Montréal
2020|La mort de Kobe Bryant
2002|Les Jeux olympiques de Salt Lake City
2000|Les Jeux olympiques de Sydney
1998|Les Jeux olympiques de Nagano
1994|Les Jeux olympiques de Lillehammer
1974|Le combat de Mohamed Ali contre George Foreman, au Zaïre
# sport difficile
1877|Le premier tournoi de Wimbledon
1891|L’invention du basketball par James Naismith
1893|La première remise de la Coupe Stanley
1896|Les premiers Jeux olympiques modernes, à Athènes
1903|Le premier Tour de France à vélo
1904|La fondation de la FIFA
1909|La fondation du Canadien de Montréal
1917|La fondation de la Ligue nationale de hockey
1923|Les premières 24 Heures du Mans
1924|Les premiers Jeux olympiques d’hiver, à Chamonix
1930|La première Coupe du monde de soccer
1936|Les quatre médailles d’or de Jesse Owens, à Berlin
1947|Les débuts de Jackie Robinson avec les Dodgers de Brooklyn
1954|Le premier mille couru en moins de quatre minutes
1967|Le premier Super Bowl
1908|Les premiers Jeux olympiques de Londres
1900|Les premiers Jeux olympiques de Paris
1960|Les Jeux olympiques de Rome
1968|Les Jeux olympiques de Mexico
`;
// Les espaces insécables gardent les guillemets collés aux mots.
export const EVENEMENTS = []; let theme, niveau;
for (const l of LISTE.trim().split('\n')) { if (l[0] === '#') [, theme, niveau] = l.split(' '); else { const k = l.indexOf('|'); EVENEMENTS.push({ an: +l.slice(0, k), texte: l.slice(k + 1).replace(/« | (?=[»:?!])/g, x => x.trim() + '\u00a0'), theme, niveau }); } }
