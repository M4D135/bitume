# Prairie .524 — limite de variation par image

## Preuve

La largeur relative observée sur un brin parfaitement semé (densité ≥0,32, hors fondu des bords au premier plan) vaut 0 hors de sa portée et 1 à pleine largeur. Une séquence de n pas entre ces deux états satisfait la somme télescopique `Σ(Lᵢ − Lᵢ₋₁) = 1`. Une hausse au moins atteint donc 1/n. Ni une courbe d’accélération, ni un filtre temporel ne permettent de contourner cette borne tant que les deux états imposés demeurent inchangés.

En ligne droite avec un pas maximal d, si la portée de l’état initial est E et la distance à pleine largeur P, il faut nécessairement `E − P > 4d` pour garantir 20 points sur un rayon. Une rampe uniforme exige `E − P ≥ 5d`. Il faut aussi contrôler le déplacement des bornes du fondu elles-mêmes lors des changements de cadence. Le premier seuil est une condition nécessaire. Le second décrit uniquement une rampe fixe sans multiplication par un autre masque.

## Valeurs du jeu

La première lame de la bande 4 a une taille de 226. Sa portée de référence est de 226 × 0,215 = 48,59 m. Le début de pleine largeur peut atteindre près de 0,60 × 48,59 = 29,154 m. La portée maximale d’apparition est de 65,154 m à froid et 77,154 m à réserve maximale. Ces deux chiffres sont des majorants, avant le léger décalage d’entrée propre au brin.

Sur terrain plat, une position relative (x, z) est donnée en mètres devant l’œil et à droite de l’axe, hauteur de caméra 1,15 m. La distance après n pas vaut `hypot(x − nd, z, 1,15)`.

| Cas | x | z | Pas | Distance initiale | Distance finale | Hausse inévitable au moins une fois |
|---|---:|---:|---:|---:|---:|---:|
| À froid, tous les brins pleins avant 22 m | 64,9 | 6,4 | 4 × 11 m | 65,22 m | 21,89 m | 25 points |
| À froid, brin de la bande 4 plein à 28 m | 65,2 | 8 | 3 × 90/7 m | 65,70 m | 27,83 m | 33,33 points |
| Réserve maximale, même plage de brins | 77,2 | 8 | 4 × 90/7 m | 77,62 m | 27,01 m | 25 points |

Le second et le troisième cas sont valables à 324 km/h et 7 i/s pour les brins dont l’aléa de portée vaut au moins 0,61. Ce sont des contre-exemples géométriques, pas des captures de pixels. Ils ne nécessitent aucune variation des tuiles ni saturation.

## Ordres de grandeur pour la suite

À d = 13 m, il faut un fondu de plus de 52 m pour éviter la borne à quatre pas. Une rampe uniforme de 65 m respectant les distances maximales actuelles de pleine largeur ferait passer les portées visées des bandes 0, 1, 3 et 4 à environ 131,05, 98,02, 95,44 et 94,15 m. Le rapport des sommes des carrés de ces rayons à celles du régime de 48 m (114,05, 81,02, 78,44 et 77,15 m) est de 1,413. C’est une estimation de surface par secteur sans coupe ni masque, pas une mesure de temps GPU. Le rayon actif de la carte vaut 240 × 0,45 = 108 m sur un axe, avec 18 m de fondu en bordure. Cette seule extension théorique ne suffirait donc pas.

La solution compatible avec les portées actuelles consiste à stabiliser les temps de rendu. Le pas de 6,6 m déjà qualifié impose au plus 73,3 ms entre deux images à 324 km/h et 116,5 ms à 204 km/h, indépendamment de la moyenne des images par seconde. La condition porte sur l’œil de la caméra réellement rendu et suppose que le régime de faible charge est actif. Pour les pointes résiduelles, il vaut mieux suivre séparément le maximum par lame, la variation moyenne par tranche et les apparitions nettes plutôt que prétendre garantir 20 points à toutes les cadences.
