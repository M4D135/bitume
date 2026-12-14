# Zones de détail autour du joueur — demande de David, 14 décembre 2026

David : « floute les éléments au loin pour dégrader les détails et les améliorer au fur et à mesure qu'on en approche », « pour
chaque élément du jeu, et en fonction de la vitesse, on fait en sorte que ça soit fluide niveau transition », « comme GTA 6, au
loin c'est flou et low resolution pour éviter de surcharger pour rien », « pour tous les éléments, selon la distance, comme une
zone autour du joueur : 100 m very high, 500 high, 1000 medium, 3000 low, 5000 very low », « ou moins selon la config, à toi
d'ajuster les distances ».

## Fait (0.2.490)

- `src/zones-detail.js` : cinq zones, rayons par qualité (`RAYONS`), `zone()`, `detail()` continu et `fondu()` allongé par la vitesse.
- Flou de distance en course (`optiqueCourse`, `src/jeu.js`) : net jusqu'aux six dixièmes de la zone la plus fine, puis de plus en
  plus flou ; plus tôt à grande vitesse. Qualités fine et extra, une seule vue. La passe pose aussi l'ombre de contact du moteur.
- Herbe proche (`src/prairie-proche.js`) : portées lues dans la zone la plus fine.

## Reste à brancher sur les zones, famille par famille

| Famille | Mécanisme actuel | Fichier |
|---|---|---|
| Arbres, haies | observation FERRO (`lot.observe`, niveaux et seuils) | `src/forets.js`, `src/bosquets.js`, `src/lisiere-route.js` |
| Voitures | `detailVoiture` (complet, moyen, simple) et plafond du peloton | `src/jeu.js` |
| Public | paliers de la foule | `src/public.js` |
| Décor posé (glissières, panneaux, tribunes) | `bascule` et `portee` des lots | `src/decor.js`, `src/bords.js` |
| Herbe du processeur graphique | bandes `RAYONS_BRINS`, fondu par brin | `src/herbe-gpu.js` |
| Relief lointain | nappes fixes | `src/decor.js` |

Chaque famille doit : lire ses seuils dans `B.zonesDetail.rayons(palier)`, passer d'un niveau au suivant par un fondu
(`B.zonesDetail.fondu`) et non d'un coup, et rester mesurable (triangles et appels par image au banc de course). Critère de
David : on ne doit plus voir un élément s'afficher en roulant.
