# Bitume 0.2.402 — saut, chemins et arbres

Cette version corrige les trois défauts signalés le 1er décembre 2026. Les mesures complètes, les limites et les empreintes du fichier livré figurent dans [QUALIFICATION.json](QUALIFICATION.json). Le commit source est `76e6c7c15e0d6817a9a21231a2f2e394c85d15e2`. Aucune mise en ligne du site n’est effectuée par ce lot.

## Grand Huit

Le poste proche du saut utilisait l’altitude de la branche haute alors que le terrain était 4,084 m plus bas à son emplacement. Le poste est déplacé hors du croisement et sa fondation est calculée sur le sol. Les fronts du tremplin sont fermés ; ses flancs descendent jusqu’aux triangles réels du terrain. Le profil roulant du saut est conservé et la branche basse reste dégagée.

358 rayons PhysX vérifient les raccords et les ouvrages. Les quatre essais de saut de la F1 et de la 205 à 80 et 105 km/h atteignent la réception.

| Avant : bâtiment suspendu et faces ouvertes | Après : zone dégagée et rampes fermées |
|---|---|
| ![Grand Huit avant](avant-saut-saut-dessous.png) | ![Grand Huit après](apres-saut-saut-dessous.png) |

## Chemins de terre

Les chemins reprenaient des hauteurs de la route principale, même lorsqu’ils traversaient un autre versant. Le terrassement forçait ensuite le terrain vers ces hauteurs. De plus, le rabattement de mailles entières au minimum des triangles pouvait former des tranchées en pente.

Les nouvelles hauteurs viennent du relief naturel avant terrassement. Les jonctions avec l’asphalte sont conservées, les profils sont lissés et les talus rejoignent les vrais triangles du sol. Leurs pigments sont interpolés depuis ce terrain après coloration saisonnière. La teinte des nappes est lissée pour supprimer les grands chevrons.

Le catalogue contrôlé reste sous 18 % de pente. Un premier candidat à 24 % bloquait la F1 sur le sec et la 205 dans la boue ; il a été remplacé après les essais réels de conduite.

| Traversée du premier chemin des Cimes | Temps simulé | Distance parcourue | Écart latéral maximal |
|---|---:|---:|---:|
| 205, sec | 180,67 s | 1 814,24 m | 6,6 cm |
| F1, sec | 311,86 s | 1 814,21 m | 9,5 cm |
| 205, boue, pneus pluie | 308,73 s | 1 814,24 m | 5,6 cm |

Chaque essai part sur l’asphalte 20 m avant l’entrée, traverse les vingt secteurs puis retrouve l’asphalte 20 m après la sortie. Aucun choc, replacement ou changement imposé de pose/vitesse après l’installation initiale. La F1 reste lente dans la grande montée.

Les 12 514 pieds de talus audités rejoignent les triangles du sol à moins de 0,22 mm du retrait prévu de 15 mm. Les talus ne disparaissent pas tous : le plus haut mesuré sur les chemins des Cimes reste à 4,59 m. Les 26 recouvrements de fenêtres de Route sans fin conservent les hauteurs et les traces précédentes.

| Avant : même portion du chemin | Après : chemin recalé sur le relief |
|---|---|
| ![Chemin avant](avant-terre-terre-roulage.png) | ![Chemin après](apres-terre-terre-roulage.png) |

La comparaison suit `u=.48` du même chemin. La caméra se replace à la hauteur de la chaussée : celle-ci remonte ici de 83,85 m, car son ancienne cote creusait artificiellement la montagne. Ce ne sont donc pas deux poses mondiales identiques. Les montagnes gardent leur modélisation à facettes.

## Arbres

Les volumes opaques de feuillage cèdent la place à des branches, des rameaux et des feuilles individuelles réparties dans l’espace. Le bois a des normales lissées et une teinte indépendante. Deux pigments donnent de la variation au feuillage proche ; les feuilles sont regroupées pour le rendu, sans objet ni appel de dessin par feuille.

| Essence, qualité Fine | Feuilles | Branches hors tronc | Triangles proches | Triangles lointains |
|---|---:|---:|---:|---:|
| Feuillu | 3 132 | 144 | 18 261 | 1 635 |
| Pin | 2 322 | 144 | 11 889 | 1 635 |
| Conifère | 4 428 | 378 | 22 986 | 2 337 |

Chaque essence possède trois variantes et des niveaux de détail adaptés à la distance. Les feuillus deviennent nus en hiver ; les pins et les conifères restent persistants. Les teintes du bouleau et du séquoia sont conservées.

Le lot arbres isolé conserve exactement les collisions de la 0.2.401 dans les seize cas audités. Les cylindres physiques restent présents dans les données de collision et ne sont plus dessinés au milieu du bois détaillé. Les corrections séparées du terrain et du saut changent bien la scène physique intégrée.

| Avant : volumes de feuillage | Après : rameaux et feuilles individuelles |
|---|---|
| ![Arbre avant](avant-arbres-arbres-ramure.png) | ![Arbre après](apres-arbres-arbres-ramure.png) |

![Même arbre en hiver](apres-arbres-hiver-arbres-ramure.png)

Les références Meshy et TurboSquid servent de direction visuelle. Les modèles du jeu restent procéduraux. Le résultat demeure stylisé ; la fidélité photographique des matières et le vent hiérarchique des branches restent à poursuivre.

## Contrôles et limites

Le fichier final a été reconstruit à l’identique : SHA-256 `568a12e41587fe9fb36b20fc173fc9eb9a711292f0277c7178d1fad4391725c6`. FERRO 0.3.51 et ses 35 modules verrouillés sont inchangés.

Les 286 suites Node et les 8 contrôles Python passent localement. Les résultats nominatifs sont dans [tests-locaux.json](tests-locaux.json). Les journaux, y compris les premières tentatives et leurs reprises, sont conservés dans [journaux-locaux.tar.gz](journaux-locaux.tar.gz). Les nouveaux records et fantômes utilisent p60 ; les générations précédentes sont conservées. Le témoin p60 archive les sources exactes du commit et compare 54 empreintes de vrais états PhysX, dans des processus indépendants.

Les huit vues finales proviennent de ce fichier HTML, en WebGL2, dans Chromium 158 avec SwiftShader. Elles ne comportent aucune erreur JavaScript ni perte du contexte. Leurs poses, conditions et compteurs sont archivés avec les images dans [captures.json](captures.json) et les rapports `avant-*.json` / `apres-*.json`. L’outil reproductible est `tools/qualification/capturer-saut-terre-arbres.mjs`.

L’horloge de capture est commandée : le « 60 FPS » du HUD ne mesure pas les performances d’une carte graphique. Les deux vues d’arbres soumettent de 2,37 à 2,53 fois plus de triangles, passes de rendu comprises. Les modèles lointains limitent ce coût, mais aucune mesure de débit matériel n’est revendiquée.

Le WebGPU local perdait déjà le périphérique lors du premier rendu haute qualité avec le HTML 0.2.401 de référence. Cette limite du navigateur logiciel est conservée dans le dossier ; la qualification GitHub vérifie séparément le démarrage WebGPU.

## Qualification GitHub

La [qualification du commit livré](https://github.com/M4D135/bitume/actions/runs/46760579355) est validée : 286 suites Node sur 286, huit contrôles Python, démarrage du jeu dans Chrome WebGPU et reconstruction du même HTML. [Reçu et étapes](GITHUB.json).

Le premier passage a donné 284 suites réussies et deux dépassements du budget de construction à froid de 150 ms : Val-Brûlé à 155 ms et les Cimes à 159,6 ms. Le lot concerné et son bilan ont été rejoués une seule fois, avec le même code et les mêmes seuils ; les deux contrôles passent alors. Les autres lots et WebGPU ont conservé leurs résultats. Les journaux des deux tentatives sont archivés.

La [comparaison locale des versions 0.2.401 et 0.2.402](decor-froid-comparaison-401-402.json) utilise cinq processus neufs par version. Elle ne reproduit pas les dépassements. Ses médianes passent de 76,3 à 77,3 ms sur Val-Brûlé et de 86,3 à 93,7 ms sur les Cimes, avec des plages qui se recouvrent. Le matériel diffère du runner GitHub ; cette mesure ne prouve pas l’absence de toute régression. Le script `tools/qualification/comparer-decor-froid.mjs` reproduit ce contrôle sur deux checkouts. Ces budgets historiques ne construisent ni les chemins de rallye ni les modèles botaniques détaillés.
