# Mission du Spark, 5 décembre 2026 (2) : des forêts lointaines sans « rideau »

Ta vérification (`docs/reprise/rapports/spark-lumiere-bords-2026-12-05/RAPPORT.md`) a montré que la lumière concorde à la bascule T3, et que ce qui se voit arriver, c'est le « rideau vert aplati » des imposteurs : détail, silhouette, répétition. C'est ce que David voit : « trop de clipping sur la lumière de la vegetation, on la voit arriver ». Cette branche contient maintenant le correctif de ChatGPT (PR #60).

Objectif : la lisière lointaine ressemble aux arbres proches, et l'approche de 220 à 90 m ne montre plus de changement visible, au même coût.

Pistes à mesurer une par une, avec tes outils (approche rasante, masques des houppiers, différences, `voir.py`, banc GPU de T3) :

1. Qualité de l'atlas des imposteurs : définition, nombre de vues octaédriques, filtrage, niveaux de mip.
2. Variation par arbre (teinte, échelle, rotation) pour casser la répétition.
3. Éclairage de l'imposteur (normales, profondeur, transmission) au plus près du maillage.
4. Seuil de bascule plus loin, si le coût le permet.

Garde ce qui améliore l'image sans coûter plus de 5 % de GPU au cockpit du Grand Huit (A/B à conditions égales contre 0.2.446), ni plus de 10 % de temps de cuisson au chargement ou de mémoire GPU, ni casser une suite. Mêmes règles que la première mission : ne jamais modifier `src/ferro/`, `git add src verifications docs` seulement, ni push ni mise en ligne, rapport tenu à jour avec images avant/après dans `docs/reprise/rapports/spark-imposteurs-2026-12-05/`.
