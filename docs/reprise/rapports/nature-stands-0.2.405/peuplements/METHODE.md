# Forêts et végétation basse de BITUME 0.2.405

Les fichiers de comptage portent le numéro 0.2.404. Les modules qui déterminent les plantations et leurs poses sont identiques dans le HTML livré en 0.2.405. [Empreintes des modules et portée des 44 comparaisons](IDENTITE-405.json).

Le recensement couvre les dix tracés du catalogue et la première fenêtre de Route sans fin à graine 18496, tronçons 0 et 1. Les rapports JSON donnent la graine et les options de chaque relevé. Toutes les mesures utilisent l’été et le décor organique cinématographique en mode progressif. Les deux éditions utilisent les mêmes profils, y compris les portées d’horizon.

| Végétation | Profil de terrain | Horizon | Plus petit facteur arbres | Parcours |
|---|---|---|---:|---|
| Léger | low | couloir | ×619,28 | route-des-cimes |
| Moyen | medium | etendu | ×214,77 | route-des-cimes |
| Fin | high | complet | ×119,45 | route-des-cimes |
| Ultra | high | complet | ×106,53 | route-des-cimes |

## Profil Fin, par circuit

| Circuit | Arbres 0.2.402 | Arbres 0.2.404 | Facteur | Brins 0.2.402 | Brins 0.2.404 |
|---|---:|---:|---:|---:|---:|
| forets-du-pacifique | 11 280 | 2 417 424 | ×214,31 | 4 007 286 | 404 735 886 |
| marseille | 2 110 | 1 074 238 | ×509,12 | 3 127 184 | 315 845 584 |
| karst-et-lagon | 9 043 | 2 148 435 | ×237,58 | 3 422 736 | 345 696 336 |
| sierra | 4 798 | 1 294 142 | ×269,73 | 2 004 757 | 202 480 457 |
| nord-atlantique | 8 692 | 1 709 300 | ×196,65 | 3 781 327 | 381 914 027 |
| route-des-cimes | 3 445 | 411 509 | ×119,45 | 4 404 959 | 444 900 859 |
| larche | 28 574 | 4 602 910 | ×161,09 | 4 638 392 | 468 477 592 |
| baikal | 5 644 | 1 235 596 | ×218,92 | 3 180 047 | 321 184 747 |
| ovale-des-forges | 1 745 | 379 473 | ×217,46 | 1 590 356 | 160 625 956 |
| grand-huit | 2 003 | 480 339 | ×239,81 | 1 621 766 | 163 798 366 |
| sans-fin | 2 391 | 299 095 | ×125,09 | 4 792 156 | 484 007 756 |

## Dénominateurs et niveaux de détail

Les pieds historiques comprennent les troncs de bord, les arbres alpins et cinq sujets par bosquet historique. Chaque nouvelle parcelle de terrain reçoit cinq arbres adultes et 123 jeunes arbres de hauteurs différentes. Chaque sujet possède ses propres coordonnées de pied, sa tige et sa couronne. Les vues rapprochée et éloignée réutilisent les mêmes adultes. Les colonnes `adultes` et `jeunes` détaillent les ajouts. Un arbre qui apparaît également dans le rétroviseur ou dans la carte d’ombre compte une seule fois.

La population décrit les individus implantés sur le parcours entier ou dans la fenêtre ouverte. Le terrain détermine les emplacements et les profils déterminent la portée. FERRO utilise les limites spatiales des lots et le champ propre à chaque caméra pour choisir les parcelles. Les lots éloignés représentent les cinq dominants. À proximité, ils comprennent les 128 sujets. Les limites de portée sont de 330 m en Léger et de 620 m dans les autres profils, mesurées depuis la surface de la sphère du lot. Les seuils de détail correspondants sont de 12 et 38 m, ajustés au champ de vision et à la résolution de la vue. La couverture des parcelles est plus dense en Ultra.

La végétation basse compte les brins, les fougères, les fleurs et les taillis séparément. Le compteur initial du décor est identique à celui du témoin pour chacun des quatre profils. Les cent sous-parcelles de chaque zone ajoutent cent fois la population initiale. La proximité, le champ de vision, les masques et le profil déterminent combien de ces individus sont dessinés dans une image. En Léger, la prairie initiale de Marseille et de Larche compte zéro brin. Ces deux parcours conservent cette particularité dans ce profil. Les compteurs de population des quatre familles proviennent du décor construit.

Les parcelles boisées occupent les triangles de terrain plantables, en tenant compte des routes, bâtiments, plans d’eau et chemins de rallye. À Larche, la couverture forestière utilise en plus la carte de la vallée. Les feuillus perdent leurs feuilles en hiver. Les circuits composés suivent le biome au point le plus proche de chaque cellule de 100 m. En Route sans fin, le biome est repéré par la frontière absolue du tronçon. Les pays de forêt, côte, plaines, montagnes et leurs variantes s’appuient sur les feuillus, pins et conifères du jeu avec des hauteurs locales.

## Ombres de la prairie proche

Les brins, jeunes fougères, fleurs et taillis sont soumis comme des lots statiques qui reçoivent la lumière et les ombres et ne projettent pas d’ombre solaire. Chaque secteur conserve son ancrage et son cisaillement sur le terrain. Le moteur dessine une sélection bornée propre à chaque caméra. Les racines du niveau proche et de la parcelle intermédiaire sont communes. L’index de visibilité des obstacles et l’ordre des lots du décor d’origine sont conservés, y compris au retour d’une fenêtre de la Route sans fin. Le regroupement se fait à partir des lots de végétation effectivement reçus par le jeu, aussi bien après le transfert depuis le worker qu’après une construction locale.

Sur la vue du clocher en WebGL2, les longues lignes projetées depuis la prairie ont disparu tandis que le clocher et l’arbre ont gardé leurs ombres. Le diagnostic intermédiaire comptait 4 481 496 triangles et 1 127 appels avant correction, puis 4 580 724 triangles et 1 124 appels avec les lots statiques regroupés. Les limites de certaines poches de terrain restent visibles, notamment sur le talus de gauche. Les valeurs sont des mesures d’une image. Les relevés des temps CPU/GPU et les captures de la version finale figurent dans le rapport général. Les deux HTML intermédiaires sont identifiés dans `PRAIRIE-OMBRES.json`.

## Raccords, miroirs et reproduction

Le test construit le vrai circuit fermé des Longues Ombres à graine 31 et contrôle ses deux habitats. Sur Route sans fin à graine 4242, il compare les poses et les teintes des parcelles à 150 m du conducteur dans chaque fenêtre successive jusqu’à 8 km, lors des extensions comme des retraits. 306 observations de parcelles sont identiques au raccord. Un galet décoratif de montagne a reçu une graine propre par bloc et par tronçon pour stabiliser son emprise. Deux vues opposées des Longues Ombres sélectionnent respectivement 18 et 15 lots dans le test. Un lot vu uniquement dans la glace reste disponible alors que la vue avant l’a laissé en attente. Le test vérifie aussi le transfert et la réhydratation, les racines sur un triangle incliné, les emprises de route, d’eau et de bâtiment, et le feuillu d’hiver.

Depuis le dépôt, exécuter `node verifications/forets-parcelles.test.mjs`, puis `node verifications/prairie-proche.test.mjs`. Pour reproduire le recensement, exécuter `node tools/qualification/compter-forets.mjs dist/bitume.html high` et remplacer `high` par `low`, `medium` ou `ultra` pour les autres profils. Le dernier argument facultatif est l’identifiant du circuit ou `sans-fin`. Pour comparer, passer en premier argument le HTML témoin. Les huit fichiers JSON portent les SHA-256 des HTML réellement mesurés. Les rapports `temoin-402-*.json` correspondent au témoin `568a12e41587fe9fb36b20fc173fc9eb9a711292f0277c7178d1fad4391725c6`. Les rapports `bitume-404-*.json` correspondent à la version finale `ddf8ad62951bb639153e33540e6fde1f802b8751b69ebba2e4d816c71b214532`. Les 44 relevés de cette version finale correspondent aussi aux recensements des modules source.
