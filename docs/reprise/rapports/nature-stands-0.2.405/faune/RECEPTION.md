# Réception de la faune en 0.2.405

Le décor estival Élevé des dix circuits fixes passe de **2 545 à 263 183 vertébrés** (×103,41) et de **13 595 à 1 359 500 insectes** (×100). Les ajouts comprennent 8 683 brouteurs et 251 955 petits oiseaux. Chaque circuit atteint le seuil dans les deux populations. L'inventaire compte les individus implantés tout le long du parcours. Celui des insectes réunit les populations diurnes et les lucioles nocturnes.

| Circuit | Vertébrés 402 | Vertébrés 405 | Dont brouteurs ajoutés | Insectes 402 | Insectes 405 |
|---|---:|---:|---:|---:|---:|
| forets-du-pacifique | 324 | 34 322 | 1 922 | 1 284 | 128 400 |
| marseille | 197 | 19 700 | 0 | 349 | 34 900 |
| karst-et-lagon | 281 | 29 297 | 1 197 | 904 | 90 400 |
| sierra | 141 | 15 297 | 1 197 | 475 | 47 500 |
| nord-atlantique | 297 | 32 237 | 2 537 | 1 114 | 111 400 |
| route-des-cimes | 229 | 22 980 | 80 | 1 525 | 152 500 |
| larche | 823 | 83 650 | 1 350 | 7 171 | 717 100 |
| baikal | 183 | 18 624 | 324 | 528 | 52 800 |
| ovale-des-forges | 33 | 3 300 | 0 | 38 | 3 800 |
| grand-huit | 37 | 3 776 | 76 | 207 | 20 700 |
| sans-fin | 89 | 26 454 | 85 | 144 | 17 172 |

La ligne sans-fin correspond à la première fenêtre de la graine 18496. Un second passage couvre quatre graines à six abscisses, jusqu'à 32 km, y compris les fenêtres qui ont libéré leurs premiers segments. Sur ces 24 cas, le rapport entre tous les vertébrés et l'effectif 0.2.402 de la même fenêtre va de ×274,3 à ×356,3. Les insectes atteignent au moins ×119,08 dans ce même sondage. Dans la [mesure intermédiaire 0.2.404](fenetres-404.json), la graine 18496 avait perdu deux insectes de référence à 20 km et un à 32 km, pour des rapports de ×99,80 et ×99,81. En 0.2.405, un essaim supplémentaire par habitat et période actifs de la route sans fin compense cette variation du couvert. Sur les circuits fixes, 2 106 combinaisons d'habitat donnent exactement les mêmes placements d'essaims en 0.2.404 et 0.2.405. Les sources de géométrie, de sélection et d'animation des colonies sont identiques entre ces deux versions. [Équivalence des colonies sur circuit fixe](equivalence-404-405.json) Ce sondage porte sur ces graines et ces fenêtres. [Inventaire 402](population-402.json) · [Inventaire 405](population-405.json) · [Fenêtres 402](fenetres-402.json) · [Fenêtres 405](fenetres-405.json)

## Au volant et dans le pâturage

Le cockpit F1 de Nord Atlantique est celui du jeu, en course et avec ses deux rétroviseurs. À l'abscisse 5 752 m, la voiture roule à 63,9 km/h. Les chevaux islandais apparaissent dans le pâturage sur la droite du virage. La prise au sol montre les robes, la posture et les appuis du même troupeau. Les deux autres prises rapprochées montrent les ailes et les insectes du Grand Huit. Le banc reprend les mêmes réglages et cadrages sur le HTML témoin. Il utilise Chrome WebGL2 sur Apple M5, en 1 280 × 800, avec une horloge déterministe. Une mesure de débit exige une horloge réelle.

| Vue | 0.2.402 | 0.2.405 |
|---|---|---|
| Cockpit en course | ![Cockpit témoin](captures-402/cockpit.jpg) | ![Chevaux à droite du cockpit](captures-405/cockpit.jpg) |
| Même pâturage, à hauteur des animaux | ![Pâturage témoin](captures-402/pature.jpg) | ![Chevaux islandais](captures-405/pature.jpg) |
| Petits oiseaux | [Vue témoin](captures-402/bande.jpg) | [Bande en vol](captures-405/bande.jpg) |
| Prairie d'insectes | [Vue témoin](captures-402/prairie.jpg) | [Essaims](captures-405/prairie.jpg) |

## Visibilité, animation et conduite

Les implantations des troupeaux réutilisent les espèces et les squelettes du biome. Les abords de la piste, les chemins de terre, les obstacles, l'eau et la pente délimitent les cellules utilisables. Chaque pâturage place trois à six brouteurs au sol. Leur tête se redresse à l'approche des véhicules. Le jeu dessine les animaux supplémentaires en tant que décor animé, sans corps de collision. Les groupes historiques conservent leur simulation et leurs déplacements.

Les oiseaux volent en bandes de neuf et les insectes en essaims de 99. Une instance de rendu contient la géométrie des membres. Le budget porte sur les groupes acceptés dans le champ et assez grands à l'écran. Un membre du groupe peut rester masqué par le relief ou le bord de l'image. Le compteur « individus » du banc désigne donc la population soumise au rendu.

Le cockpit et ses glaces interrogent le même index spatial de cellules de 32 m. Leur résultat commun commande la préparation d'une seule pose par groupe sur la vue du joueur. Deux joueurs ont des réserves distinctes. Les brouteurs passent aussi un test de champ individuel avant le calcul des appuis et du squelette. Les bandes et les essaims disposent de quatre phases d'ailes décalées, trois formations, un niveau de détail pour le lointain et un fondu de portée. Les oiseaux se retirent de nuit et les essaims suivent les habitats de prairie et de lucioles.

| Profil | Bandes d'oiseaux | Essaims | Brouteurs supplémentaires |
|---|---:|---:|---:|
| Désactivé | 0 | 0 | 0 |
| Léger | 6 | 2 | 4 |
| Moyen | 18 | 6 | 12 |
| Élevé | 40 | 16 | 24 |
| Ultra | 64 | 32 | 40 |

Dans la capture cockpit, le moteur prépare 37 bandes (333 oiseaux), 24 brouteurs et 0 essaim pour le champ et les glaces. Le parcours du banc Node interroge 991 positions de cockpit, sans rétros, espacées de 95 m. Le p95 par tracé de la préparation CPU des trois ajouts va de 0,018 à 1,324 ms. Le maximum mesuré atteint 229 objets dynamiques et 35 568 triangles de faune supplémentaire sur une vue. Le chronomètre couvre la sélection, la pose et l'écriture des objets avant soumission au GPU. Le Mac exécutait aussi les contrôles d'intégration et le relevé des fenêtres. Cette mesure inclut la première préparation de chaque site rencontré. [Rapport des prises témoin](captures-402/rapport.json) · [Rapport des prises 405](captures-405/rapport.json)

## Reproduction

Le banc d'inventaire utilise les scripts intégrés dans chaque HTML, l'été, le profil Élevé, le décor enrichi, un champ vertical de 66° et une hauteur de 800 pixels. Il lit les individus de chaque habitat et soumet les groupes sélectionnés à la vraie fonction de dessin. Les nouveaux tests couvrent les domaines, la géométrie, les silhouettes par profil, les glaces, le duo, les cycles jour/nuit et les appuis des brouteurs. [Tests exécutés sur le Mac](tests-locaux.log)

```sh
node tools/qualification/compter-faune.mjs ../temoin-402.html > population-402.json
node tools/qualification/compter-faune.mjs dist/bitume.html > population-405.json
node tools/qualification/compter-faune.mjs ../temoin-402.html fenetres > fenetres-402.json
node tools/qualification/compter-faune.mjs dist/bitume.html fenetres > fenetres-405.json
node tools/qualification/capturer-colonies.mjs dist/bitume.html captures-405
node tools/qualification/capturer-colonies.mjs ../temoin-402.html captures-402 captures-405/rapport.json
node --test verifications/faune-colonies.test.mjs
```

Le HTML 0.2.405 mesuré a pour SHA-256 `e523253ab121d18870789fd8441fdec5130cc8451c08c7269c2c58017a91d6f9`, le témoin 0.2.402 `568a12e41587fe9fb36b20fc173fc9eb9a711292f0277c7178d1fad4391725c6`.

Le banc photo charge Playwright depuis Node ou depuis le dossier indiqué par `CODEX_PRIMARY_RUNTIME_NODE_MODULES`. La variable `BITUME_CHROMIUM` sélectionne le navigateur si nécessaire. Les deux rapports de prises consignent la caméra, le moteur, le point de départ, la vitesse, les éventuelles erreurs et le SHA-256 du HTML.
