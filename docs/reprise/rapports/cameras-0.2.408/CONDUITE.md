# Caméras et portée des miroirs

## Conditions de prise de vue

Une course normale du Grand Huit est ouverte dans Chrome natif sur Mac, sur GPU Apple M5, en WebGL2. La F1 puis la 205 se placent dans le même secteur de piste. Après la pose du peloton, les six choix sont parcourus avec le bouton nord d’une manette standard simulée dans l’API Gamepad de Chrome. Le stick droit est tenu vers le bas puis relâché sur chacune des six vues. Les gestionnaires d’entrée et les caméras sont ceux du jeu. Les prises incluent le HUD en 1120 × 700 et enregistrent les positions, directions et champs au retour du rendu.

## Témoin 0.2.407

Les deux séries avant modification couvrent chacune les six vues et leurs six regards arrière. Depuis le cockpit de la F1, le dos du siège et l’arceau occupent une large portion de l’image. Dans la 205, l’appui-tête masque presque toute la route. Depuis les vues de poursuite, les deux voitures apparaissent de face. Les vues de nez et d’aileron regardaient vers l’arrière à leur hauteur d’origine. [Prises et poses 407](avant/rapport.json)

Le premier essai 408 a placé tous les regards arrière à un point commun par voiture. Le maillage de la voiture suivie disparaissait au maintien du stick. La caméra capot de la 205 conservait cependant les essuie-glaces et le sommet du tableau de bord dans son champ. La sonde de rendu F1 identifiait aussi une boîte d’ombre de contact active pour la voiture cachée. [Prises de l’essai](essais/6fb9.jpg) · [Sonde de l’ombre de contact](essais/6fb9-sonde.json)

Les essais F1 suivants ont été écartés après inspection en jeu. La pose [1,10 ; 0,61 ; 0] donnait sur l’instrumentation. Avec [1,54 ; 0,52 ; 0], la coque rouge occupait toute l’image. Les captures des deux voitures permettent de comparer avec le capot de la 205 au même endroit du circuit. [Instrumentation devant la F1](essais/6c2b-nez.jpg) · [Coque devant la F1](essais/15e7-nez.jpg) · [Huit positions essayées en atelier](essais/grille-localisation.jpg) · [Empreintes et poses des deux essais](essais/rejets-capot.json)

## Version contrôlée

Le HTML 0.2.408 porte l’empreinte `d43c3c3f79a8c3fb935a7e3694f73bb94b41ef0d16d8bd94403ec3ad2d5f858c`. La F1 et la 205 reviennent à leur vue initiale après six pressions distinctes sur le bouton de caméra. Le maintien puis le relâchement du stick a été vérifié dans chacune des douze positions de départ. [Six vues des deux voitures](six-vues.jpg) · [Comparaison du regard arrière](regard-arriere.jpg) · [Relevés du rendu principal](apres/rapport.json)

La F1 retrouve le même point de regard arrière depuis les six vues. Son œil est à 0,2 m sur l’axe longitudinal et 1,2 m au-dessus de l’origine du modèle, sur l’axe central. Au relâchement, l’écart maximal de position locale par rapport à la vue de départ est inférieur à 0,001 mm. Aucun morceau de carrosserie propre, main, calque d’habitacle, boîte d’ombre de contact propre ni tuile d’ombre propre n’est soumis dans ce regard arrière.

La 205 retrouve le même point de regard arrière depuis les six vues. Son œil est à -1,9 m sur l’axe longitudinal et 1,39 m au-dessus de l’origine du modèle, sur l’axe central. Au relâchement, l’écart maximal de position locale par rapport à la vue de départ est inférieur à 0,001 mm. Aucun morceau de carrosserie propre, main, calque d’habitacle, boîte d’ombre de contact propre ni tuile d’ombre propre n’est soumis dans ce regard arrière.

Les deux capots sont centrés en bas du cadre. La route et l’horizon restent visibles, le cockpit de la 205 garde son poste de conduite et la vue derrière le pilote reprend l’intérieur de l’habitacle. La vue derrière le pilote de la F1 montre le haut du casque et les roues. Sur la même ligne droite ensoleillée, 62,4 % de la bande centrale haute du capot F1 est constituée de pixels bleu clair, et 61,2 % pour la 205. Les deux essais F1 rejetés donnaient respectivement 4,4 % puis 0 %. Ce contrôle optique complète l’inspection des photos dans les conditions fixées du banc. [Contrôle des deux capots](cadrage-capots.json) · [Dernières poses corrigées](points-de-vue.jpg)

## Concurrents dans les miroirs

La sonde observe les quatre dernières images des deux glaces et identifie les pièces des voitures par référence dans les listes données au second moteur de rendu. Les quatre concurrents occupent des positions de piste espacées de 28, 165, 196 et 245 mètres derrière le joueur, sur la même ligne droite. [Textures natives comparées](portee.jpg) · [Soumissions 407](miroirs-407/rapport.json) · [Soumissions 408](miroirs-408/rapport.json)

| Mode | HTML | Portée | 28 m | 165 m | 196 m | 245 m |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| oui | 407 | 210 m | 52 | 17 | 17 | 0 |
| oui | 408 | 180 m | 52 | 17 | 0 | 0 |
| eco | 407 | 150 m | 52 | 0 | 0 | 0 |
| eco | 408 | 150 m | 52 | 0 | 0 | 0 |
| ultra | 407 | 360 m | 52 | 17 | 17 | 17 |
| ultra | 408 | 180 m | 52 | 17 | 0 | 0 |

Les nombres dans les quatre dernières colonnes indiquent les pièces de la voiture réellement transmises au moteur de la glace.

## Grand Huit avec rétroviseurs

Quatre passages entrelacés dans l’ordre 407, 408, 408, 407, utilisent la F1 en cockpit, en qualité Fine sur Chrome WebGPU natif et GPU Apple M5, à 1280 × 800. Chaque parcours compte 3 s de chauffe et 12 s de mesure. Chaque plage ci-dessous couvre les deux répétitions de la même version. Les temps GPU correspondent aux horodatages disponibles pour le rendu principal. Les temps CPU et entre images comprennent les rétroviseurs. [Quatre reçus et conditions](chronos/comparaison.json)

| HTML | Image p50 (ms) | Image p95 (ms) | Pire intervalle (ms) | CPU p95 (ms) | GPU principal p95 (ms) | Intervalles >50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| V0.2.407 | 18,9–19,7 | 27,5–28,3 | 47,9–116 | 23,5–25,1 | 18,088–19,202 | 4 |
| V0.2.408 | 19,8–20,2 | 25,8–26,9 | 30,6–35,1 | 20,4–20,5 | 19,595–20,316 | 0 |

Sur ces deux répétitions par version, la médiane de la 408 dépasse légèrement celle de la 407 et son p95 entre images est plus court. La 407 a connu un intervalle de 116 ms pendant un passage. Les mesures GPU concernent 419 à 458 échantillons valides par passage. Le MacBook Air fonctionnait sur batterie (10 % en fin de série), avec l’économie d’énergie désactivée et sans alerte thermique enregistrée.

## Reproduire les contrôles

```sh
BITUME_ARRIERE_UNIFIE=oui node tools/qualification/cameras-en-course.mjs dist/bitume.html /tmp/cameras
python3 tools/qualification/cadrage-capot.py /tmp/cameras /tmp/cadrage.json
node tools/qualification/reflets-arbres.mjs dist/bitume.html /tmp/portee --portee
python3 tools/qualification/chronometrer-grand-huit.py dist/bitume.html /tmp/temps cameras --temoin /chemin/bitume-0.2.407.html --retro oui
```
