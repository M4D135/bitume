# Décors FERRO sur macOS

## Production

La compilation complète de `compiler.zsh` appelle `node decor.cjs "$bundle/Resources"`. Cette étape est nécessaire après une modification des tracés, du catalogue, des modules de décor, du public ou du format des archives. Régénérer ensemble les dix fichiers `.btd` et les neuf fichiers `.saisons` avant la signature de l’application.

- `decor.cjs` utilise le catalogue de `src/jeu.js`, les raccords et reliefs de `src/circuit.js`, les sauts et les limites physiques. Les nappes et les objets de chaque piste viennent de `BITUME.decor.construire`. Le ruban inclut la voie des stands ainsi que les bordures, les éventuels tremplins et les galeries.
- `formes.btd` contient les primitives indexées du registre FERRO et les maillages du public. La scène de chaque circuit référence ces formes par plages. Les neuf pistes partagent le même registre. Le rendu Metal conserve en mémoire ce registre et le décor du tracé actif.
- L’automne sert de référence pour le terrain. L’export vérifie la correspondance des maillages du printemps, de l’été et de l’hiver avant de compresser leurs pigments dans une archive `.saisons` par circuit. Le changement de saison conserve les positions et les indices.
- Les archives sont en Deflate brut. Les positions restent en simple précision. Chaque normale utilise trois composantes signées sur 10 bits et chaque pigment trois composantes sur 8 bits avec une échelle en racine carrée. La géométrie porte aussi un identifiant de matière au huitième près. `Decor.hpp` vérifie les tailles et les plages avant d’utiliser les données.
- Sur la route sans fin, chaque arbre sélectionne sa couche du tableau commun à partir de son essence et de sa graine. Les glaces et les ombres suivent cette sélection, y compris aux changements de biome. La route sans fin garde son générateur local, ses propres barrières et des semis indexés par distance absolue. Le rendu d’un circuit sans archive spécifique utilise le générateur local. Le registre de formes commun reste nécessaire.

## Prairie et vérifications

Depuis la racine du dépôt avec `BUILD` fixé au répertoire de compilation existant, exécuter `zsh natif/macos/tests/prairie-ferro.zsh "$BUILD"`. Un deuxième argument facultatif indique un répertoire de ressources alternatif. Cette vérification Objective-C++ décompresse les archives avec Foundation. Elle n’ouvre ni fenêtre ni appareil Metal.

Le test de `tests/prairie-native.cpp` fonctionne aussi en C++ seul sur les accotements du générateur local. Le mode FERRO ajoute le contrôle des vraies paires de triangles des bandes enherbables. Pour chaque brin, il compare l’expression Metal à une interpolation barycentrique sur les sommets du sol. La tolérance est de 1 mm avant l’enfoncement de 19 mm appliqué à la base. Il vérifie ensuite la sélection des lots, la continuité du fondu et les arrêts selon le protocole de [tests/prairie.md](tests/prairie.md). Le contrôle porte sur la géométrie avant projection. La comparaison de pixels requiert un test Metal distinct.

## Limites du rendu

Les matières, les reflets d’eau et la lumière ambiante ont un traitement Metal spécifique. La végétation native prend appui sur le relief FERRO. Les quatre essences de `Canopee.hpp` alimentent les couronnes texturées et les miniatures. Chaque dessin est produit en mémoire. Les teintes du terrain sont exportées en automne, avec des variations en cours de jeu sur le feuillage et les brins. La couverture d’un tunnel agit sur la pluie et les projections depuis la position de la voiture suivie.

Les places et les tailles du public proviennent de `src/public.js`. `foule.cjs` prépare deux poses, assise et debout, pour les maillages intermédiaires et lointains du jeu. Les spectateurs proches ont un mouvement de tête. Les réactions collectives, accessoires météorologiques et détails du visage du niveau le plus fin restent à porter.


## Faune et tribunes en 0.2.2

L’export de chaque circuit produit un compagnon `.faune` avec les poses, clefs d’articulation et trajectoires issues des générateurs Web. Les indices communs restent dans `formes.btd`. Le rendu sélectionne les groupes visibles, la saison et le niveau de détail à partir de leur taille projetée. Les gradins utilisent trois maillages. Le fragment des animaux est séparé du paysage opaque.

Pour une image donnée, les douze voitures alimentent une seule réaction du groupe, réutilisée par les glaces et le reflet. La fuite au sol est limitée à trois mètres selon le terrain. Les oiseaux suivent des cycles et les insectes se concentrent près de la prairie. La présentation de la voiture reste sans déclencheur de fuite. Le test `tests/faune.mm` lit les neuf circuits, les quatre saisons, les poses, les cycles et les retours au repos sans sortie vidéo.


## Arbres de bord de piste

Depuis la 0.2.8, les archives portent la signature BTD2. Le dernier lot de type 8 contient les poses des arbres qui peuvent être heurtés. Il ne contient aucun triangle. L’exporteur regroupe le tronc, la bande et le feuillage par position exacte, contrôle le prisme associé et garde les collisions d’origine. Le jeu place le nouveau tronc au même pied et dessine la bande ivoire à 1,10 m. Le contrôle des anciens décors porte sur les six circuits équipés de ces obstacles. Les palmiers 3D de l’ovale, les oasis et les fougères restent des objets propres au paysage.
