# Bug A — raccord de lumière de la végétation

Base examinée : `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2`, BITUME 0.2.446. Demande de David : « trop de clipping sur la lumière de la vegetation, on la voit arriver ».

## Causes classées

1. **Bascule instantanée de toute une parcelle : défaut confirmé dans le code.** Dans la base, `src/forets-octa.js:341–347` remplace toutes les couronnes d'un lot en une image lorsque la distance à sa sphère englobante dépasse le seuil. À 60° et 800 pixels de hauteur, ce seuil vaut 135, 143 ou 151 m selon la variante. Ce n'est pas la distance au centre de chaque arbre. Le maillage disparaît du masque couleur et l'imposteur apparaît sans état intermédiaire.
2. **Recettes d'ombrage différentes : différence confirmée, contribution visuelle à mesurer.** La base `src/forets-octa.js:139–149` reconstruit seulement l'ombre propre du houppier depuis sa vue cuite. Le maillage lit les ombres FERRO ; l'imposteur ne lit ni leur atlas solaire ni leur carte statique lointaine. Le rapport T3 0.2.445 documente déjà cette limite. Une bonne luminance moyenne dans une pose fixe ne prouve pas l'absence de saut pendant le déplacement.
3. **Frontière des ombres solaires : piste secondaire.** `src/jeu.js:308` fixe une demi-étendue de 68 m et un centre avancé de 48 m ; les lignes 418 et 577 passent à 96 m en Ultra. `src/ombres.js:33–34,199–207` demande aussi une carte lointaine de 2048² pour le décor. La portée de **60 m** aux lignes 11–14 concerne uniquement les contacts des voitures : l'augmenter n'étendrait pas les ombres des arbres. Aucune modification de portée n'est proposée sans une reproduction isolant cet effet.
4. **Prairie proche : piste distincte.** `src/prairie-proche.js:144–154` emploie des portées de 10, 22 et 32 m ; la ligne 196 choisit les bascules de détail 1,8 et 12 m. Les lignes 225–250 appliquent distance et budget par sélection binaire. Cela peut expliquer un ajout de brins proche de la voiture, mais pas directement un changement des couronnes à environ 140 m. Aucun seuil arbitraire de 143 m ni modification de budget n'est ajouté.

## Correctif du candidat

`src/forets-octa.js:10–13,359–373` remplace la bascule par une bande de 24 m centrée sur l'ancien seuil. Le mélange suit `t² × (3 − 2t)`, donc ses deux extrémités ont une pente nulle. À 60° et 800 pixels, les bandes sont 123–147, 131–155 et 139–163 m. Le facteur de projection original reste appliqué. Un lot dont le niveau détaillé se termine plus tard commence son fondu à cette limite, pour éviter de sauter la bande.

Dans la bande seulement, le flux public `fx.lots` dessine les maillages de matière 27 avec leur vraie recette FERRO et une opacité décroissante. L'imposteur reçoit la même fraction et rejette le complément du grain d'opacité natif, ancré au point local reconstruit (`src/forets-octa.js:127–134`). L'intégration est une option supplémentaire dans `src/jeu.js:4902` : `lots: S.foulePublic?.lotsTransition`.

Les objets source ne sont jamais modifiés. Le bois, les glaces, les sources de la carte lointaine et les arbres nus restent sur leur chemin existant. Les ombres des lots source sont toujours dessinées à pleine opacité. La soumission supplémentaire des mêmes triangles partiellement opaques dans la bande ne peut pas ajouter une silhouette au-delà de ces triangles source, mais elle représente du travail GPU à mesurer.

Le paquet du maillage n'est préparé qu'à la première entrée effective d'un lot dans la bande (`src/forets-octa.js:369–372`), puis conservé sous forme de tableaux typés. Les buffers et les groupes du flux de raccord sont réutilisés ; leur capacité ne croît qu'au besoin (`389–409`). Une vue a son propre flux. L'hiver, les diagnostics, l'occlusion et la sortie de portée le vident immédiatement. L'imposteur utilise maintenant 64 octets par instance au lieu de 48, dont 16 octets portent la fraction et les dimensions nécessaires au grain.

## Vérifications locales reçues

- `node --check src/forets-octa.js` : réussi.
- `git diff --check` sur les fichiers du lot : réussi.
- `python3 tools/check-ferro-lock.py` : **35 modules FERRO 0.3.52 identiques au verrou**.
- Sept fichiers de vérification exécutés ensemble : `forets-octa-matieres`, `forets-octa-transition`, `forets-parcelles`, `prairie-proche`, `botanique`, `botanique-couronne`, `vent-arbres-marseille` ; bilan Node **11 tests, 11 réussites, 0 échec** (certains scripts regroupent leurs contrôles internes).

Les cinq nouveaux tests de `verifications/forets-octa-transition.test.mjs` exercent réellement `preparer`, le calcul de visibilité et le packer FERRO. Ils vérifient les trois bandes dans les deux sens, l'absence de modification des matières/objets source, les fractions aux extrémités, la remise à jour et la réutilisation des buffers, les modes de diagnostic, l'hiver, l'occlusion, la portée, le champ, la définition, les vues indépendantes et les descriptions de pipeline MSAA 1/4. Le périphérique GPU de ce test est un enregistreur : ces contrôles ne remplacent pas une compilation WGSL réelle ni une validation d'image.

## Limites et réception visuelle à compléter

Le grain est complémentaire **pour un même point local**, mais la surface reconstruite par l'atlas approche celle du maillage : le complément n'est pas garanti pixel à pixel. Il faut juger un éventuel creux de densité, une superposition ou un scintillement au milieu de la bande, particulièrement au soleil rasant et en MSAA 1. Les captures doivent prendre les mêmes poses avant/après, avec des pas fins aux deux extrémités et au centre ; les modes maillage et sans ombres permettent de distinguer géométrie et éclairage.

Ce correctif étale le changement de représentation. Il ne rend pas les recettes d'ombrage identiques et ne fait pas recevoir à l'imposteur les ombres du relief et de ses voisins. L'atlas proche public serait accessible par `crowdView.ombre`, mais le brancher seul déplacerait la discontinuité à sa frontière ; la carte statique lointaine n'est pas exposée par cette interface. Aucun contournement du moteur verrouillé n'est introduit.

Le budget M5 de 10,75 ms augmenté d'au plus 5 % n'est **pas mesuré sur cette machine Linux**. Les compteurs `lotsTransition` et `arbresTransition` permettent de quantifier le travail supplémentaire dans chaque pose. Une PR de candidat ne vaut pas réception visuelle ou autorisation de déploiement.
