# Feuillu et raccord terre-asphalte · 0.2.403

Le 2 décembre 2026, sur la base 0.2.402 (`5d20464`), le feuillu Fine gagne des fourches visibles, des pousses asymétriques et de la profondeur dans la couronne. Les limbes exposés sont plus clairs. Le bois reste visible à travers les trouées jusque dans le modèle lointain. Les trois variantes répartissent 2 880 feuilles sur 225 branches, contre 3 132 feuilles et 144 branches auparavant. La variante de référence descend de 18 261 à 15 232 triangles proches ; les deux autres en ont 15 356 et 15 488. Le modèle lointain descend de 1 635 à 1 203 triangles. Les formes sont procédurales. Les cylindres des troncs restent dans la physique.

## Comparaison dans BITUME

Grand Huit, graine du tracé 359, séance 31, F1 en été, ciel sec de jour, Fine, rétros coupés. Chrome WebGL2 natif Apple M5, 1 280 × 800. Les trois vues emploient la même pose et l'horloge commandée. Les compteurs incluent les passes de rendu.

| Vue | Triangles 0.2.402 | Triangles 0.2.403 | Appels dans chaque version | Captures |
|---|---:|---:|---:|---|
| Feuillage à 7 m | 3 271 585 | 2 844 917 | 823 | [Avant](402-feuillu-detail.jpg) · [Après](403-feuillu-detail.jpg) |
| Arbre entier à 20,76 m | 4 401 670 | 3 807 889 | 988 | [Avant](402-feuillu-ensemble.jpg) · [Après](403-feuillu-ensemble.jpg) |
| Cockpit à s = 163 m | 5 089 242 | 4 296 192 | 1 250 | [Avant](402-feuillu-cockpit.jpg) · [Après](403-feuillu-cockpit.jpg) |

Les poses, le pilote matériel et les compteurs par capture figurent dans les [mesures 402](captures-402.json) et les [mesures 403](captures-403.json). Les références de David ont guidé le port, la profondeur et la répartition des limbes. Les premières variantes avaient soit une couronne trop creuse, soit des bouquets trop réguliers. Le contrôle géométrique a également détecté des normales inversées sur des branches, corrigées avant réception. [Contrôles du modèle](controles/botanique-final.log).

Les références consultables montrent le port des arbres et la ramification visible une fois le feuillage tombé. Le jeu produit son bois et ses feuilles à partir de la graine. [Galerie Meshy](https://www.meshy.ai/fr/tags/tree) · [Arbre avec herbe](https://www.turbosquid.com/3d-models/arbre-realiste-herbe-3d-model-2110275) · [Arbre nu](https://www.turbosquid.com/3d-models/bare-tree-3d-2583944).

Sur le MacBook Air M5, GPU 10 cœurs, Chrome 158 sur Metal WebGPU, la F1 roule depuis s = 160 m à 44 m/s. Deux passages de 12 secondes par réglage suivent chacun trois secondes de chauffe. Avec les rétros, le p95 entre images passe de 20,4–20,9 à 18,1–18,5 ms et le p95 GPU principal de 14,48–15,07 à 12,52–12,98 ms. Une pointe isolée monte à 35,9 ms en 403. Sans rétros, l'intervalle entre images varie peu. Les horloges de ce banc sont réelles. [Résultats de chaque passage et couverture des requêtes GPU](MESURES-M5.json).

## Chemins des Cimes

Au débouché du chemin, la recherche de la couleur du terrain pouvait sélectionner un sommet de la peinture de piste. Des pointes de couleur se propageaient à la rive. La recherche écarte désormais ces marquages. Les reliefs, les profils roulants et les dix empreintes des maillages PhysX restent identiques, soit 4 090 maillages et 1 760 302 triangles. [Avant](sol-402.json) · [Après](sol-candidat.json).

| Raccord | 0.2.402 | 0.2.403 |
|---|---|---|
| Entrée | [Vue en hauteur](402-raccord-entree-survol.jpg) | [Vue en hauteur](403-raccord-entree-survol.jpg) |
| Sortie | [Au volant](402-raccord-sortie.jpg) | [Au volant](403-raccord-sortie.jpg) |

La F1 sèche parcourt 1 814 m en 311,86 s, la 205 sèche en 180,67 s et la 205 sur boue avec pneus pluie en 308,73 s. Elles retrouvent toutes l'asphalte avec leurs appuis, sans replacement. Les rayons du Grand Huit et la continuité des fenêtres passent également. [Trajets enregistrés](controles/physique-rallye-cimes.log) · [Raccords](controles/rallye-relief.log).

## Reproduction et livraison

Construire avec `python3 construire.py`. Pour retrouver les trois vues, lancer `node tools/qualification/capturer-saut-terre-arbres.mjs HTML SORTIE feuillu webgl2 RAPPORT_402`. Le jeu livré porte le SHA-256 `259d214ded1c129054da22b862a74b9766a640ff0db019e99d334e4ed134db52`. La physique reste p60, la 205 reste 205-g2, FERRO reste 0.3.51.

Le commit `b6b9ea7e9dbbc235b955dd3ea100b6a0b07c2603` a été qualifié sur sa branche puis sur main. Les 286 suites Node, les huit contrôles Python, la reconstruction à l'identique et le départ WebGPU sont verts. [Qualification GitHub de main](https://github.com/M4D135/bitume/actions/runs/46858670616) · [Reçu du dépôt](GITHUB.json).
