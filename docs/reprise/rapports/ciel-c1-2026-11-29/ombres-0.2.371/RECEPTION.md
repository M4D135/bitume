# Bitume 0.2.371 · ombres de l’Ovale et réception C1

Le filtre périphérique de FERRO 0.3.41 corrige le bord en marches sous la rivale jaune de l’Ovale des Forges. La candidate rend 60 images/s en moyenne sur chacun des neuf circuits. Elle satisfait les deux seuils de cadence sur 0 circuit sur neuf. Le runtime de référence sur `main` est 0.2.369.

![Même ombre en cockpit à 620 m, avant et après](ombre-ovale.png)

À 620 m, les deux HTML sont exécutés avec le même profil, la même caméra et la même lumière. Le moteur compare la profondeur de quatre texels avant de combiner leur visibilité. Une transition progressive rejoint le filtre central à neuf prises ou le PCSS. Sur 22 185 pixels de chaussée sous la rivale, l’écart moyen par composante au témoin de diagnostic à filtrage central passe de 4,69 à 1,11 sur 255. Les deux acquisitions indépendantes de la zone en 0.2.370 sont identiques. Les quatre paires cockpit/poursuite de jour et de nuit passent les contrôles de pose et de profil. [Diagnostic de référence](../local-m5/RECEPTION-MAC-M5.md)

## Cadence du rendu principal

Chrome sur Apple M5, WebGPU Metal, 1390 × 1295 pixels, vue poursuite, qualité haute et graine 31. Une seconde de chauffe puis vingt secondes de mesure par circuit dans une fenêtre visible. La référence 0.2.370 provient de la campagne précédente de la même soirée. Le témoin Chrome à vide donne 17,5 ms au p95. La recette demande au plus 16,7 ms au p95 et 29 ms au pire intervalle.

| Circuit | .370 images/s | .370 p95 ms | .370 max ms | .371 images/s | .371 p95 ms | .371 max ms |
|---|---:|---:|---:|---:|---:|---:|
| forets-du-pacifique | 60 | 17,6 | 17,7 | 60 | 17,4 | 17,7 |
| marseille | 60 | 17,3 | 17,7 | 60 | 17,5 | 17,8 |
| karst-et-lagon | 60 | 17,5 | 17,8 | 60 | 17,6 | 17,8 |
| sierra | 60 | 17,6 | 17,7 | 60 | 17,7 | 17,7 |
| nord-atlantique | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |
| route-des-cimes | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |
| larche | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |
| baikal | 60 | 17,6 | 17,8 | 60 | 17,5 | 17,7 |
| ovale-des-forges | 60 | 17,6 | 17,7 | 60 | 17,2 | 17,6 |

## Ciel et mouvement

Les neuf positions de la recette donnent 36 paires contrôlées à 1280 × 720. Les vignettes sont découpées dans les captures de page du jeu corrigé, HUD compris. Elles montrent le soleil et la lune dans les deux vues retenues. Dans 36 des 36 zones de 144 × 78 pixels autour des astres, la page présente exactement les mêmes octets RVB dans les deux versions.

![Soleil et lune dans les deux vues de chaque circuit](temoins-ciel.png)

Les films de douze secondes de l’Ovale sont reçus en 1390 × 1295. La scène de coucher franchit 134 s de simulation. Chaque ligne compare deux courses avancées indépendamment. La mesure de cadence vient du banc.

| Scène | .370 images distinctes | .370 écart max ms | .371 images distinctes | .371 écart max ms |
|---|---:|---:|---:|---:|
| Jour | 360 | 36 | 360 | 36 |
| Coucher | 360 | 35 | 360 | 36 |

Les six extraits lus à 1, 3, 5, 7, 9 et 11 s dans chaque film montrent la course, les ombres et le changement d’éclairage. Dès la première seconde de jour, le bord des ombres à gauche du peloton est plus doux en 0.2.371. La pose fixe donne la comparaison la plus précise. La stabilité des ombres sur un tour complet reste à qualifier.

## Construction et tests

- HTML de 20,577,459 octets, SHA-256 `7fc0c99a47700799ae68e071502a77264da96b647bc5e958b06b78536f712e47`. Deux constructions identiques. Les 35 modules passent le contrôle du verrou. [Sources Bitume](https://github.com/M4D135/bitume/commit/67c5b8c3d99cd7fab6baea5b707f76292354e243) · [Sources FERRO](https://github.com/M4D135/FERRO/commit/09fa26ce60231e07bebfcf9babe4052999e6ad31)
- Les 251 tests de FERRO et les 30 tests des outils de qualification C1 passent. Dans la copie isolée d’EMPRISE 0.6.8, les moteurs 0.3.40 et 0.3.41 dessinent la ville en WebGPU et WebGL2. Chaque essai comprend au moins 30 dessins de jeu et cinq secteurs résidents. Les sept journaux du banc de contrats EMPRISE sont identiques entre les versions, dont deux échecs historiques.
- Sur le Mac, 226 des 273 fichiers de tests Bitume passent. La liste des fichiers en échec et les signatures de leurs contrôles sont identiques à la 0.2.370.
- La candidate C1 reste sur sa branche. Le point de reprise est le dépassement du p95 déjà observé sur le témoin Chrome à vide. [Mesures et résultats détaillés](mesures.json)
