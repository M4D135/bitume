# Bug A — raccord de lumière de la végétation

Base examinée : `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2`, BITUME 0.2.446. Demande de David : « trop de clipping sur la lumière de la vegetation, on la voit arriver ».

## Réception Mac reçue après ce diagnostic

Le [Spark, commit `72804d2`](https://github.com/M4D135/bitume/blob/72804d2/docs/reprise/rapports/spark-lumiere-bords-2026-12-05/RAPPORT.md), a comparé `main` et `7f2827e` sur Apple Metal-3 : écart global de luminance maillage/imposteur de 0,05 à 0,18/255, bénéfice visuel marginal du relais au Grand Huit et persistance du motif répété et aplati. Le relais fonctionne mais ne corrige pas la qualité de l'atlas. La variation par arbre est traitée séparément sur la branche Spark.

À sa pose cockpit, le rendu octa médian est de 9,3716 ms des deux côtés, avec cinq lots et 37 arbres en transition. Le surcoût GPU est donc sous la résolution de mesure de ce protocole. Les réserves de coût Linux ci-dessous décrivent l'état avant cette réception ; aucune généralisation à tous les circuits ni aux coûts CPU/mémoire n'en découle.

## Causes initialement classées

1. **Bascule instantanée de toute une parcelle : défaut confirmé dans le code.** Dans la base, `src/forets-octa.js:341–347` remplace toutes les couronnes d'un lot en une image lorsque la distance à sa sphère englobante dépasse le seuil. À 60° et 800 pixels de hauteur, ce seuil vaut 135, 143 ou 151 m selon la variante. Ce n'est pas la distance au centre de chaque arbre. Le maillage disparaît du masque couleur et l'imposteur apparaît sans état intermédiaire.
2. **Recettes d'ombrage différentes : différence confirmée, contribution visuelle à mesurer.** La base `src/forets-octa.js:139–149` reconstruit seulement l'ombre propre du houppier depuis sa vue cuite. Le maillage lit les ombres FERRO ; l'imposteur ne lit ni leur atlas solaire ni leur carte statique lointaine. Le rapport T3 0.2.445 documente déjà cette limite. Une bonne luminance moyenne dans une pose fixe ne prouve pas l'absence de saut pendant le déplacement.
3. **Frontière des ombres solaires : piste secondaire.** `src/jeu.js:308` fixe une demi-étendue de 68 m et un centre avancé de 48 m ; les lignes 418 et 577 passent à 96 m en Ultra. `src/ombres.js:33–34,199–207` demande aussi une carte lointaine de 2048² pour le décor. La portée de **60 m** aux lignes 11–14 concerne uniquement les contacts des voitures : l'augmenter n'étendrait pas les ombres des arbres. Aucune modification de portée n'est proposée sans une reproduction isolant cet effet.
4. **Prairie proche : piste distincte.** `src/prairie-proche.js:144–154` emploie des portées de 10, 22 et 32 m ; la ligne 196 choisit les bascules de détail 1,8 et 12 m. Les lignes 225–250 appliquent distance et budget par sélection binaire. Cela peut expliquer un ajout de brins proche de la voiture, mais pas directement un changement des couronnes à environ 140 m. Aucun seuil arbitraire de 143 m ni modification de budget n'est ajouté.

## Correctif du candidat : relais déterministe par arbre entier

`src/forets-octa.js:11–13,375–390` remplace la bascule simultanée de la parcelle par une bande de 24 m centrée sur l'ancien seuil. À 60° et 800 pixels, les bandes sont 123–147, 131–155 et 139–163 m. Le facteur de projection original reste appliqué. Un lot dont le niveau détaillé se termine plus tard commence sa bande à cette limite ; les 24 m ne sont pas tronqués.

Les lignes 265–281 construisent une permutation permanente des arbres d'après leur position et la couche de forêt, puis répartissent leurs seuils régulièrement dans la bande. Une phase propre à la parcelle évite de synchroniser toutes les parcelles. Le temps et le déplacement passé de la caméra n'interviennent pas : à une même distance, les mêmes arbres sont relayés, y compris au retour.

Chaque arbre possède **une seule représentation couleur entière**. Avant son seuil, il conserve son maillage de matière 27 et sa vraie recette FERRO. Après son seuil, il utilise son imposteur T3. Dès le premier relais, le masque retire toute la couronne source de la passe couleur ; le flux public `fx.lots` contient uniquement les arbres de cette couronne qui n'ont pas encore été relayés. Les lignes 401–431 produisent deux ensembles disjoints dont l'union est la couronne complète. Aucun arbre n'est omis ni dessiné deux fois dans la couleur. L'intégration dans `src/jeu.js:4902` reste `lots: S.foulePublic?.lotsTransition`.

Le paquet natif provient du vrai `FRender.shared.pack`, sans modification de ses 16 flottants par instance ni de l'opacité. Les lignes 283–294 rattachent les indices du packer aux arbres d'origine malgré son regroupement par forme. Ce paquet n'est créé que lorsqu'un lot a réellement des arbres dans chacune des deux représentations, puis conservé en tableaux typés. Les buffers et groupes du flux de relais sont réutilisés et ne grandissent qu'au besoin. Chaque vue possède son propre flux ; l'hiver, les diagnostics, l'occlusion et la sortie de portée le vident immédiatement.

Les objets source ne sont jamais modifiés. Le bois, les glaces, les sources de la carte lointaine et les arbres nus conservent leur chemin existant. Les lots source projettent toujours les ombres complètes de tous leurs arbres, quelle que soit la partition couleur. L'API `fx.lots` peut soumettre une seconde fois les mêmes triangles natifs à la passe d'ombre proche : cela ajoute du travail GPU, mais pas de nouvelle silhouette au-delà de celle des triangles source identiques. L'absence de doublon revendiquée concerne la représentation **couleur**.

**Les shaders et le format GPU T3 restent inchangés.** L'imposteur conserve ses 12 flottants, soit **48 octets par instance**. La comparaison littérale avec `a8bc9d4` confirme l'identité de toutes les sources WGSL et de toute la fonction de création du matériel et des pipelines, y compris le mélange alpha et MSAA. Aucun grain de transition ni nouvel échantillonnage des ombres n'est ajouté au shader.

Le premier brouillon de ce correctif utilisait deux opacités complémentaires. Il a été retiré avant cette réception : la surface de l'atlas approche celle du maillage, donc des grains locaux complémentaires ne garantissaient pas une couverture complémentaire à l'écran. Le relais retenu évite ce risque en conservant chaque arbre entier. Il s'agit d'une succession de changements individuels, pas d'un fondu continu.

## Vérifications locales reçues

- `node --check src/forets-octa.js` : réussi.
- `git diff --check` sur les fichiers du lot : réussi.
- `python3 tools/check-ferro-lock.py` : **35 modules FERRO 0.3.52 identiques au verrou**.
- Sept fichiers de vérification exécutés ensemble : `forets-octa-matieres`, `forets-octa-transition`, `forets-parcelles`, `prairie-proche`, `botanique`, `botanique-couronne`, `vent-arbres-marseille` ; bilan Node **12 tests, 12 réussites, 0 échec** (certains scripts regroupent leurs contrôles internes).
- Sources WGSL complètes identiques à la base : SHA256 `3ead64898d969b1fd8b000082820bc798745d402573d2dc1df05d9700e3ceeba` ; fonction `materiel(gpu)` identique : SHA256 `f486628da45187261d42564aebf2fcd0967d58f2f907b3e2a24d64f58ea779bd`.

Les six nouveaux tests de `verifications/forets-octa-transition.test.mjs` exercent réellement `preparer`, le calcul de visibilité et le packer FERRO. Une parcelle de 16 arbres et deux formes intercalées est observée à 53 distances, aller et retour, pour les trois variantes. Chaque observation vérifie l'union complète, l'intersection vide, l'absence de doublon, le masque du lot source, les compteurs et l'identité des instances natives avec le packer de référence. Les tests couvrent aussi les offsets et noms de groupes, l'inversion de l'ordre des objets, la parcelle à arbre unique, la réutilisation des buffers, les diagnostics, l'hiver, l'occlusion, la portée, le champ, la définition et les vues indépendantes en MSAA 1/4.

Le périphérique GPU de ces tests est un enregistreur : les données et le contrat de soumission sont vérifiés, mais cela ne remplace pas une validation d'image. Une relecture indépendante du contrat réel du packer et du chemin des masques confirme la partition et le retour depuis un lot entièrement octaédrique. La réception globale, les deux reconstructions et le banc navigateur sont consignés dans les autres pièces du présent rapport.

## Limites et réception visuelle à compléter

L'invariant d'un arbre entier par représentation est établi sur les données soumises. Il ne prouve pas une identité de silhouette ni de luminance entre maillage et imposteur. Le changement de lumière peut encore se voir sur un arbre isolé à son seuil, et une parcelle à arbre unique ne bénéficie pas de l'étalement entre arbres. Une oscillation de caméra autour d'un seuil peut faire revenir cet arbre à son autre représentation. Le résultat visuel doit donc être jugé en déplacement, particulièrement au soleil rasant et en MSAA 1, avec les mêmes poses avant et après.

Ce correctif retire la bascule simultanée de toute la parcelle. Il ne rend pas les recettes d'ombrage identiques et ne fait pas recevoir à l'imposteur les ombres du relief et de ses voisins. L'atlas proche public serait accessible par `crowdView.ombre`, mais le brancher seul déplacerait la discontinuité à sa frontière ; la carte statique lointaine n'est pas exposée par cette interface. Aucun contournement du moteur verrouillé n'est introduit. `src/ombres.js` et `src/prairie-proche.js` restent inchangés.

Le budget M5 de 10,75 ms augmenté d'au plus 5 % n'est **pas mesuré sur cette machine Linux**. Les compteurs `lotsTransition` et `arbresTransition` donnent respectivement les lots partagés et les arbres natifs restant dans leur flux complémentaire. Le maillage peut rester jusqu'à 12 m après l'ancienne limite et commencer à être relayé 12 m avant elle. Le coût CPU de partition, les paquets natifs conservés en cache et la soumission d'ombre supplémentaire doivent aussi être mesurés. Une PR de candidat ne vaut pas réception visuelle ou autorisation de déploiement.
