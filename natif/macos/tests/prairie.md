# Prairie Metal sur macOS

## Exécution

Depuis la racine du dépôt, utiliser le dossier de compilation existant de BITUME. Le fichier `index.txt` et les neuf tracés doivent être présents dans les ressources de l’application. Le banc ne crée ni fenêtre ni contexte GPU.

La suite native inclut la prairie.

```sh
natif/macos/tests/verifier.sh "$BUILD"
```

Pour isoler ce contrôle et enregistrer les résultats tabulés, exécuter les commandes suivantes.

```sh
export TMPDIR="$BUILD"
MAC=natif/macos
xcrun clang++ -O3 -std=c++20 -Wall -Wextra -Werror -I "$MAC" \
  "$MAC/tests/prairie-native.cpp" -o "$BUILD/prairie-native"
"$BUILD/prairie-native" "$BUILD/BITUME.app/Contents/Resources" "$MAC" > prairie.tsv
```

Le code de sortie 0 indique une réussite. Le code 1 signale un échec de couverture ou de continuité. Le code 2 signale un problème de données, de géométrie ou une divergence entre la source du moteur et le calcul vérifié. Réexaminer les expressions du banc quand les formules de dessin changent.

## Contrôles

Le banc recrée le monde avec `Monde.hpp`, vérifie les deux accotements de chaque segment, puis recalcule chaque racine avec l’indice absolu du semis et le numéro de lame. Les sept circuits herbeux produisent quatre lignes chacun. Les deux biomes de Sierra et du Baïkal doivent rester sans prairie.

Pour chaque lot, toutes les racines doivent être contenues dans la sphère de rayon `rayonHerbe`. L’inégalité triangulaire garantit que le test de dessin à `145 + rayonHerbe` conserve le lot dès qu’une de ses racines se trouve à moins de 145 m de l’œil.

La caméra suit l’axe de la piste en vue cockpit, avec le dévers et le relief, sans déplacement latéral ni choc. Trois séries traversent chaque parcours complet, en virage comme en ligne droite, à 90/7 m (324 km/h à 7 images par seconde), 11 m et 13 m d’abscisse par image. Une quatrième série couvre le départ, l’accélération, le freinage, l’arrêt et la reprise. La distance tridimensionnelle parcourue par l’œil peut différer du pas longitudinal.

Le fondu vaut 1 jusqu’à 42 m et 0 dès 145 m. La largeur seule varie. La pointe et le centre de la base restent fixes. L’aire géométrique est donc proportionnelle au fondu. Le contrôle reconstruit localement les triangles de 512 graines pour sept facteurs de largeur. Il vérifie une aire nulle à largeur nulle et la stabilité de la racine.

Pour un déplacement de l’œil de longueur `d`, la distance à une racine fixe varie d’au plus `d`. La plus forte variation de `smoothstep` sur cet intervalle se produit autour de son point d’inflexion. Avec `q = min(1, d / 103)`, la borne est `q × (1,5 − 0,5 × q²)`.

## Lecture du TSV

| Colonnes | Interprétation |
| --- | --- |
| `lames`, `marge` | Nombre de racines du circuit et marge minimale en mètres dans leur sphère. Les quatre séries réutilisent les mêmes racines. |
| `images`, `comparaisons` | Nombre de pas évalués et nombre de comparaisons des mêmes lames dans les deux champs de vision. |
| `proches`, `trous`, `absents` | Nombre d’observations à 42 m ou moins, déficits au premier plan et racines omises par la sélection des lots. Les deux derniers compteurs doivent être nuls. |
| `pasMax`, `angleMaxRad` | Déplacement maximal de l’œil en mètres et changement maximal de direction en radians. |
| `borne`, `hausse`, `hausse42`, `arret` | Maximum théorique de la série, variation positive maximale mesurée par lame, valeur au premier plan et variation absolue à l’arrêt. Une valeur de 0,20 vaut 20 points. |
| `sauts20`, `entrees35` | Hausses supérieures à 20 points et passages de moins de 5 % à au moins 35 %. Les deux compteurs doivent être nuls. |
| `ecartBorne` | Plus grand excès positif sur la borne du pas. Tolérance de calcul en simple précision de 0,00002. |

Les mesures portent sur les triangles avant projection, occultation et éclairage. Elles ne quantifient ni la surface couverte en pixels ni le temps de rendu Metal. Le banc contrôle les expressions de `Piste.metal` et de `Rendu.hpp` utilisées par son calcul CPU. La validation visuelle de l’application reste distincte.

## Éclairage des brins et projection CPU

Le banc FERRO vérifie aussi la correspondance des quatre palettes de chaque semis avec la rive d’origine. Pour isoler le contrôle de projection et de couleur, exécuter `node natif/macos/tests/prairie-radiance.cjs "$BUILD/BITUME.app/Contents/Resources"`.

Le modèle projette 234 lames d’une parcelle plane à 3 420 × 2 146, à 324 km/h, pour des champs horizontaux de 45°, 65° et 105°, par pas de 1/7 et 1/60 s. Une grille de quatre échantillons montre les pixels où le centre extrapolerait la hauteur hors de la lame. L’échantillon couvert reste dans le triangle. Les positions exactes des échantillons et le choix du centroïde sur GPU peuvent différer.

Le même test vérifie les pigments saisonniers sur les deux triangles des rives. Il intègre la rampe de luminosité à partir de la hauteur émergée des brins, avec une humidité moyenne du terrain sec puis mouillé. À partir de 42 m, l’écart relatif au fond doit rester inférieur à 0,2 % dans ce modèle. Cette borne porte sur la moyenne avant textures, occultation, ombres, courbe de rendu et brouillard. Entre 3 et 42 m, un terme de lumière transmise par les pointes rejoint progressivement zéro. Une mesure de scintillement à l’écran demande une séquence rendue.

## Contrôle Metal en pleine résolution

`zsh natif/macos/tests/pixels.zsh "$BUILD"` compare la scène à 3 420 × 2 146 en MSAA 4× avec les lots retenus et la même scène avec tous les lots. Une troisième image sans prairie confirme qu’elle était visible. Le test exige zéro pixel différent entre les deux premières images et un témoin sensible pour chacune des 504 poses. Il couvre les sept tracés enherbés, les deux bords, le cockpit et la poursuite, avec des déplacements jusqu’à 13 m par image, arrêt et reprise.

Chaque objectif filtre ses propres parcelles. Les cinq plans proviennent de la projection Metal, avec un rayon calculé sur les quatre coins du terrain et un mètre de marge. Les plages d’instances conservent leurs bornes, y compris lorsque deux parcelles voisines sont visibles en même temps. Le test compare la sélection et la référence à un instant donné. Il ne garantit pas la fluidité de la présentation.

Avec `--limites` après le répertoire de compilation, le même test vérifie 588 poses supplémentaires sur les sept tracés enherbés. Il passe la ligne de bouclage à 324 km/h par pas de 1/7 s, ou parcourt un secteur intérieur sur le tracé ouvert. Les sept caméras sont testées depuis les deux bords, avec le champ à 45° puis à 105° pour le cockpit. Le seuil reste de zéro pixel différent. Chaque témoin sans herbe doit différer.
