# Peugeot 205 GTI 1.9 — modèle autonome

**Révision 6 — 29 novembre 2026.** Reconstitution visuelle procédurale originale d’une **Peugeot 205 GTI 1.9, référence 1989 / phase 1.5, conduite à gauche**, avec habitacle Ramier et six couleurs de carrosserie. La géométrie comprend carrosserie, vitrages, jantes à huit ouvertures, pneus, feux, badges et intérieur complet. Le rouge Vallelunga est la teinte par défaut.

Aucun modèle tiers ni aucune photographie n’est intégré à l’asset. Les exports n’emploient aucune texture image. Le fichier Blender ajoute un grain de surface calculé par ses nœuds de matériaux ; les formats d’échange conservent les matériaux PBR et les recettes de ce grain, dont l’application dans un autre moteur demande une adaptation de shader.

**Ce dossier conserve la livraison autonome r6.** Son commit de publication livrait le modèle séparément du jeu. L’intégration a ensuite avancé : l’[état de Bitume 0.2.369](#état-de-lintégration--bitume-02369) ci-dessous distingue les données autonomes et celles préparées pour le jeu. Les roues, le volant et les six aiguilles ont leurs propres pivots. Deux niveaux de détail, un volume de collision et un clip de démonstration complètent le contrat décrit dans [INTEGRATION.md](INTEGRATION.md). Il s’agit d’une interprétation modélisée d’après références, pas d’un scan ni d’un modèle CAO constructeur.

**Révision 6 finalisée : exports, 16 vues et cinq planches contrôlés.** La [réception complète](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/README.md) réunit la concordance Blender/GLB/FERRO, les six couleurs, les LOD, la collision et les six instruments. Le [journal](../../docs/reprise/205-GTI-PROGRESSION-2026-11-28.json) enregistre le commit de publication et le résultat de sa qualification GitHub.

![Vue avant du GLB exporté](apercus/avant.png)

## Révision 6 : surfaces, matières et préparation de l’intégration

Les reflets irréguliers des flancs provenaient de la pondération des triangles autour des passages de roues. Leurs normales sont maintenant calculées sur la surface continue, en conservant les positions des sommets. Le nettoyage et l’export préservent ces normales. Les jupes avant et arrière partagent leurs subdivisions aux raccords ; la suppression des stations presque doublées élimine les plis de reflet et les petites discontinuités entre cellules.

Le cuir, le plastique de planche et les commandes reçoivent des réglages PBR moins brillants. Les fils du tissu suivent les cellules réelles de leur support, afin de supprimer les bandes vides laissées par les anciennes cordes traversant une surface courbe. Les deux directions du tissage restent de la géométrie avec leurs matériaux, présentes dans le GLB et FERRO. Les sièges, bourrelets, supports de tissu, tableau de bord, aérateurs et ancrages conservent leur implantation.

Les six aiguilles sont séparées avant le regroupement des pièces fixes. Leurs axes, pivots et graduations sont documentés ; le clip de six secondes est fourni dans un GLB distinct, tandis que les fichiers principaux restent en pose de repos. Les deux LOD conservent les pivots et les six couleurs ; moulures, liserés GTI, plaques et badges sont protégés pendant la simplification. Le volume de collision séparé est une approximation convexe de la caisse peinte accompagnée de quatre cylindres de roues.

La comparaison FERRO/GLB contrôle désormais chaque coin de triangle, l’ordre des sommets et les normales transformées, en plus des dimensions, groupes et matériaux. Le [workflow dédié](../../.github/workflows/qualification-205-gti.yml) exécute les quatre validateurs, contrôle les deux LOD et relie les captures à leurs sources par SHA-256. Il a [réussi sur le commit de publication r6](https://github.com/M4D135/bitume/actions/runs/46205815222). Les rendus enregistrent leur manifeste après chaque image pour permettre une reprise précise en cas d’interruption.

### Captures de la révision 6

Les captures proviennent des GLB réellement livrés, réimportés dans Blender : 16 vues à 1 600 px et 80 échantillons. Le grain de matériau propre à Blender n’est pas appliqué aux aperçus des GLB. La réception et le manifeste enregistrent les empreintes avant et après débruitage OIDN.

![Poste de conduite et aérateur gauche r6](apercus/cockpit-aerateur.png)

![Six couleurs r6](apercus/six-couleurs.png)

![Comparatif r5 et r6 à paramètres identiques](apercus/comparaison-r5-r6.png)

Les [preuves des LOD et des trois positions d’aiguilles](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/visuels-integration/) complètent ces vues. Le LOD 2 autonome est destiné à l’extérieur lointain : ses reflets et optiques sont plus facettés en gros plan. Dans ce package, le modèle détaillé est la référence pour le cockpit ; Bitume utilise ses propres niveaux optimisés, décrits plus bas.

## Historique r5 — 29 novembre 2026 : aérateur conducteur et planche de bord

La grille gauche empiétait sur la porte et la coiffe du combiné. Elle est désormais portée par une **vraie joue de tableau de bord**, avec une surface pleine sous la grille et un retour latéral. L’ouverture est creusée dans la coque ; le cadre reste presque affleurant, les lamelles horizontales passent devant les volets verticaux placés en profondeur. Les aérateurs centraux et passager reçoivent le même dessin.

Le combiné, sa coiffe et ses inscriptions ont été réduits ensemble avec un facteur uniforme de **0,82**, puis recentrés pour dégager la joue. Les cadrans restent circulaires. Le bout avant des garnitures de porte a été raccordé à la planche. Les sièges, le volant, sa colonne et la caméra conducteur conservent leur implantation précédente.

Le côté passager possède maintenant un **vide-poche ouvert, creusé dans une planche continue**. Un premier candidat trop saillant a été rejeté après comparaison avec la référence principale. Le couvercle ajouté lors de la révision 3 est remplacé par cette cavité. Une garniture intérieure termine également le bas du pare-brise et recouvre le revers peint de son entourage.

Les contrôles portent sur les maillages Blender évalués avant leur regroupement par matériau : aucune intersection de triangles entre aérateur, porte et coiffe, ni entre la coque de planche et les portes. Les séparations conservatrices sont d’au moins **10 mm entre aérateur et porte**, **6,7 mm entre aérateur et coiffe**, et **6 mm entre coque et porte conducteur**. Ces valeurs sont des dégagements mesurés sur notre reconstruction, pas des cotes Peugeot.

À l’extérieur, les moulures, nervures et liserés rouges s’interrompent aux joints de porte, calculés sur le contour de l’ouvrant existant. L’intervalle est de **3,2 mm**. La serrure ronde du hayon est remplacée par un écusson métallique vertical légèrement galbé, avec joint et barillet. Ses proportions sont estimées d’après la photographie arrière retenue ; les feux, roues et dimensions générales sont conservés.

![Aérateur conducteur intégré à la joue du tableau de bord](apercus/aerateur.png)

![Comparatif historique du cockpit r4/r5, à caméra et réglages identiques](apercus/comparaison-cockpit-r4-r5.png)

Ce comparatif historique montre exclusivement les révisions 4 et 5 ; il est conservé comme preuve de la correction du tableau de bord. Il conserve caméra, résolution, exposition et éclairage de studio. La [preuve des paramètres](../../docs/reprise/rapports/205-GTI-R5-2026-11-28/comparison-camera.json) et le [rapport de captures r5](../../docs/reprise/rapports/205-GTI-R5-2026-11-28/render-delivery.json) accompagnent ces images, rendues depuis les GLB de leur révision et débruitées avec OIDN. Le manifeste courant `apercus/rendus.json` décrit la campagne r6.

Le [prompt maître](../../docs/reprise/205-GTI-PROMPT-MAITRE-2026-11-28.md), le [journal de progression](../../docs/reprise/205-GTI-PROGRESSION-2026-11-28.json) et le [catalogue des références utilisateur](../../docs/references/peugeot-205-gti-2026-11-28/README.md) permettent de reprendre les décisions et les contrôles. `modele.json` enregistre les SHA-256 des sources utilisées pour construire les exports ; `integration.json` identifie aussi les outils du package dérivé.

## Historique r4 — 28 novembre 2026 : nez plus bas et volumes plus arrondis

La nouvelle comparaison avec les photographies de profil, de trois-quarts avant et arrière fournies par l’utilisateur montre que la hauteur totale et les roues n’étaient pas la principale cause de l’aspect trop haut : le nez, les moulures latérales et les deux façades étaient placés trop haut sur la caisse. Cette révision corrige ces pièces séparément, en conservant l’empattement, le diamètre des roues, le sommet du toit et le poste de conduite.

Le nez d’aile passe de **0,843 à 0,778 m**. La base du pare-brise reste à **0,896 m** : le capot descend désormais de **118 mm** jusqu’au nez, contre 53 mm auparavant. Les phares et la calandre suivent ce déplacement sans écrasement des optiques. Les bandeaux et boucliers descendent de **70 mm** ; le hayon rejoint maintenant la façade arrière à **0,755 m**, avec ses feux et son applique déplacés en cohérence. Ces valeurs sont des choix de reconstruction issus de la comparaison visuelle, pas des mesures constructeur.

La plage arrière et les doublures du pare-brise sont raccordées à cette coque, en conservant les sièges et le poste de conduite. Le capot reçoit un bombé plus progressif et deux plis emboutis discrets. Les épaules des flancs s’étendent sur **105 mm** au lieu de 80 mm ; les coins de boucliers suivent une courbe tangente à leur face. Le raccord entre les montants avant et le pavillon, les épaules du toit et les contours de vitrage ont été adoucis pour supprimer les changements de pente trop brusques.

Les vues extérieures sont également prises plus bas, proches du niveau des optiques. La vue de profil orthographique conserve son cadrage et permet de comparer les formes sans effet de perspective. Les photographies servent à observer les formes ; les nouvelles références utilisateur sont conservées dans le dossier documentaire du dépôt et ne sont pas intégrées au modèle.

## Historique r3 — 28 novembre 2026 : silhouette, roues et habitacle

La comparaison avec les vues réelles a conduit à reprendre l’arrière : **le pavillon se prolonge de 16,5 cm**, sa terminaison se rapproche de l’essieu arrière, le hayon devient plus redressé et sa vitre descend vers la traverse des feux. Le raccord de l’aile arrière suit cette nouvelle ligne. Ces changements corrigent le profil trop fuyant de la révision précédente, tout en conservant longueur, empattement et hauteur nominale. La plage arrière et le ciel de toit ont été raccordés à cette coque.

Les extensions d’ailes ont une large face plane, avec de petits retours moulés. Les liserés rouges, les badges latéraux à lettres détourées, les rétroviseurs et les faces avant/arrière ont été détaillés. Les jantes possèdent désormais une **face creusée**, des transitions galbées vers le moyeu, huit ouvertures et leur profondeur réelle ; les ouvertures sont construites directement dans le maillage. L’aspect des optiques et les réglages de peinture, de plastique, de verre et d’alliage ont été repris.

Le contrôle rapproché des phares a conduit à remplacer la vitre presque lisse par une **surface continue à 84 nervures optiques**, avec un réflecteur embouti aux sections intérieures arrondies. Les stries sont de la géométrie, conservée dans le GLB et l’échange FERRO ; aucun effet de réfraction propre à Blender n’est requis pour les voir. Le matériau reste une approximation PBR du verre moulé d’époque.

Le gros plan sur la voiture complète a aussi révélé une tôle d’appui de façade qui traversait légèrement le galbe des ailes avant. Sa largeur suit désormais l’intérieur du flanc, ce qui supprime les marques triangulaires sans modifier la silhouette extérieure.

L’habitacle suit la présentation de 1989 : **sellerie Ramier** à deux champs gris séparés par un liseré rouge, bourrelets en cuir et coutures, moquette rouge et planche anthracite. Le combiné comprend six instruments : vitesse, compte-tours, pression d’huile, carburant, température d’huile et température d’eau. Graduations, chiffres, aiguilles orange, odomètre et colonne centrale de voyants sont de la géométrie. La planche possède une ouverture réelle derrière la visière du combiné.

Le volant à trois branches comporte un moyeu triangulaire, l’inscription GTI et sa couture intérieure. La console reçoit les aérateurs à ailettes, trois commandes de chauffage rondes, trois poussoirs, montre, cendrier et radio cassette. Le pommeau conserve le schéma de boîte BE1 avec marche arrière à gauche de la première. Les contre-portes, poignées, poches, ceintures, tapis, pédales, ciel de toit, pare-soleil et rétroviseur central complètent la vue intérieure. **Le même habitacle est présent dans les vues extérieures et depuis le siège conducteur.**

Cette revue avait corrigé les coutures rouges des dossiers, qui suivent le galbe réel des bourrelets au lieu de flotter devant leurs sommets. Le couvercle supérieur passager de cette ancienne révision est remplacé par le vide-poche ouvert en révision 5.

Ces formes restent une reconstruction d’après photographies et brochure. Les détails et cotes de surface sont des estimations visuelles ; cette révision améliore la fidélité et les matières sans constituer un scan ni une certification de photoréalisme.

### Historique conservé

La révision 2, publiée le 28 novembre 2026 au commit [`644824b`](https://github.com/M4D135/bitume/commit/644824bb881174be96c67c64977bc7cdc3f250a5), comportait **203 547 triangles**, 44 maillages distincts et 39 matériaux. Elle avait introduit le toit à double courbure, les ouvertures réelles de vitrage, les flancs bombés, les boucliers enveloppants et les pivots indépendants. La révision 4 est conservée au commit [`8bca3e8`](https://github.com/M4D135/bitume/commit/8bca3e87d0a8a1033c06d346d694562a913c3826). La révision 5, publiée le 29 novembre au commit [`8c7bd8b`](https://github.com/M4D135/bitume/commit/8c7bd8ba1454eecf65f81205ae9550fe14b2780b), comptait **399 707 triangles** ; ses preuves restent dans le [dossier r5](../../docs/reprise/rapports/205-GTI-R5-2026-11-28/README.md). Les mesures de chaque livraison restent attachées à son commit ; les rapports courants du modèle décrivent la révision 6.

## Fichiers

| Fichier | Usage |
|---|---|
| `peugeot-205-gti.blend` | Scène Blender éditable, géométrie et grain procédural natif. |
| `peugeot-205-gti.glb` | Export glTF 2.0 autonome, hiérarchie, PBR et six variantes `KHR_materials_variants`. |
| `couleurs/*.glb` | Six GLB autonomes, chacun avec sa couleur déjà sélectionnée. |
| `peugeot-205-gti.ferro.json.gz` | Échange géométrique autonome : triangles, matériaux, recettes et transformations ; source lue par `tools/preparer-205.mjs` pour le jeu. |
| `generer.py` | Construction principale, roues, exports et rendus du GLB réimporté. |
| `carrosserie.py` | Flancs, ailes, élargisseurs, capot, moulures et ouvrants inférieurs. |
| `pavillon.py` | Pavillon, montants, vitrages, hayon, badges latéraux et soubassement. |
| `facades.py` | Boucliers, jupes, calandre, optiques et face arrière. |
| `retroviseurs.py` | Coques, supports et glaces des rétroviseurs extérieurs. |
| `interieur.py` | Habitacle Ramier, instrumentation, commandes, garnitures et volant. |
| `couleurs.py` / `couleurs.json` | Palette, export des variantes, valeurs PBR et empreintes des six GLB. |
| `finitions.py` / `materiaux.json` | Recettes du grain de peinture, plastique, cuir, tissu, caoutchouc et alliage. |
| `modele.json` | Révision, empreintes des sources, repères, dimensions, pivots, œil conducteur et statistiques. |
| `INTEGRATION.md` / `integration.json` | Contrat des aiguilles, LOD et collision, mesures et empreintes des fichiers dérivés. |
| `integration.py` | Préparation des pivots, calcul des poses d’instruments et clip de démonstration. |
| `preparer_integration.py` | Construction des deux LOD et du volume de collision depuis le GLB principal. |
| `lod/*.glb` | Deux modèles simplifiés, avec pivots et six variantes de couleur. |
| `collision/*.glb` / `collision/*.json` | Proxy de collision séparé et son descripteur métrique. |
| `integration/peugeot-205-gti-instruments-demo.glb` | Clip des six aiguilles, sans animation ajoutée au modèle principal. |
| `valide_integration.py` / `validation-integration.json` | Contrôle des pointes d’aiguilles, des poses, LOD, matériaux, pivots et volumes de collision. |
| `valide_glb.py` / `validation.json` | Contrôle structurel et géométrique du GLB et rapport de la livraison. |
| `valide_ferro.py` / `validation-ferro.json` | Concordance FERRO/GLB, transformations et empreintes SHA-256. |
| `valide_couleurs.py` / `validation-couleurs.json` | Contrôle indépendant des variantes, PBR, buffers et invariants des six livrées. |
| `finir_apercus.py` | Planches de présentation et débruitage OIDN optionnel des images rendues. |
| `compacter_ferro.py` | Compression gzip supplémentaire, optionnelle et sans perte, du même JSON FERRO. |
| `apercus/` | Vues extérieures, cockpit, tableau, sellerie, compteurs, jante et couleurs. |
| `apercus/rendus.json` | Paramètres des rendus, GLB sources et empreintes correspondant aux captures. |

## Les six couleurs

La palette reprend six noms indiqués pour 1989 dans le nuancier GTiPowers, source secondaire citée ci-dessous. **Les valeurs numériques sont des approximations visuelles**, sans échantillon de peinture d’époque mesuré ni étalonnage spectral. Les différences de vernis et de finition métallique font partie des réglages PBR.

| Couleur | Identifiant | GLB autonome |
|---|---|---|
| Rouge Vallelunga | `rouge-vallelunga` | [peugeot-205-gti-rouge-vallelunga.glb](couleurs/peugeot-205-gti-rouge-vallelunga.glb) |
| Blanc Meije | `blanc-meije` | [peugeot-205-gti-blanc-meije.glb](couleurs/peugeot-205-gti-blanc-meije.glb) |
| Noir | `noir` | [peugeot-205-gti-noir.glb](couleurs/peugeot-205-gti-noir.glb) |
| Gris Graphite | `gris-graphite` | [peugeot-205-gti-gris-graphite.glb](couleurs/peugeot-205-gti-gris-graphite.glb) |
| Gris Futura | `gris-futura` | [peugeot-205-gti-gris-futura.glb](couleurs/peugeot-205-gti-gris-futura.glb) |
| Bleu Topaze | `bleu-topaze` | [peugeot-205-gti-bleu-topaze.glb](couleurs/peugeot-205-gti-bleu-topaze.glb) |

Le GLB principal transporte les six variantes via **`KHR_materials_variants`** : un lecteur compatible peut changer de couleur en réutilisant le même maillage. Pour un lecteur sans sélecteur de variantes, ouvrir directement le GLB de la couleur voulue dans `couleurs/` ; son matériau de carrosserie par défaut est déjà réglé. Les six fichiers autonomes contiennent chacun le modèle complet.

Seul `Carrosserie_peinture` change. La géométrie, les pivots, l’habitacle, les optiques et les liserés rouges GTI sont identiques. `couleurs.json` donne les valeurs sRGB indicatives, les composantes linéaires `baseColor`, la rugosité, la métallicité et le vernis. Pour l’échange FERRO, appliquer le préréglage uniquement au matériau `materials.Carrosserie_peinture`, sans modifier `GTI_red_inlay` ni les autres matériaux.

## Matériaux et grain procédural

Les surfaces partagent des réglages PBR de couleur, rugosité, métallicité et vernis. Les détails construits en géométrie — coutures, trame des sièges, inscriptions, ailettes, stries et sculptures — se retrouvent dans les exports.

`finitions.py` ajoute au **fichier `.blend` seulement** un microrelief calculé par `Noise Texture → Bump → Principled BSDF Normal`. Les recettes sont consignées dans `materiaux.json` : plastique moulé, cuir fin, fibres tissées, caoutchouc, alliage et très légère peau d’orange de peinture. Aucun fichier de texture n’est créé.

Le **GLB conserve le PBR standard** et la recette dans `extras.procedural_finish`. Le réseau de nœuds Blender n’est pas un shader glTF portable : un lecteur glTF ne reproduit donc pas automatiquement ce microrelief. L’export FERRO transporte aussi la recette comme métadonnée. Le [préparateur de Bitume](../../tools/preparer-205.mjs) associe les matériaux à des recettes du jeu ; il ne transpose pas ce réseau de nœuds Blender. La restitution du grain et du vernis doit être évaluée dans le chantier de matériaux du jeu.

Les captures de `apercus/` sont des rendus du **GLB réellement exporté puis réimporté dans une scène vide**, avec son PBR standard. Le grain natif du `.blend` n’est pas réappliqué à ces captures. Elles permettent ainsi de juger la géométrie et les matériaux présents dans l’asset d’échange. Le manifeste `rendus.json` consigne les sources, caméras, exposition et réglages de rendu ; un éventuel débruitage des images réduit le bruit d’échantillonnage sans ajouter de détails au modèle.

## Ouvrir le modèle

Dans **Blender 4.3 ou ultérieur**, ouvrir `peugeot-205-gti.blend`, sélectionner `peugeot_205_gti` et ses descendants, puis cadrer avec la touche du pavé numérique `.`. Utiliser *Material Preview* pour inspecter les matériaux.

Pour vérifier l’asset d’échange dans une scène neuve : **File → Import → glTF 2.0**, puis sélectionner `peugeot-205-gti.glb`. Les matériaux sont embarqués ; il n’y a aucun fichier de texture à rechercher. La transparence et les reflets dépendent du moteur de rendu utilisé.

## Repères et dimensions

**Une unité vaut un mètre.** L’origine se situe au sol, au milieu de l’empattement.

| Repère | Avant | Haut | Gauche | Droite |
|---|---|---|---|---|
| Blender | `+X` | `+Z` | `+Y` | `−Y` |
| glTF / export FERRO / Bitume | `+X` | `+Y` | `−Z` | `+Z` |

Le changement de base Blender → glTF/FERRO est `(x, y, z) → (x, z, −y)`. Il est déjà effectué dans les exports : ne pas l’appliquer une seconde fois.

| Cote de construction | Valeur nominale |
|---|---:|
| Longueur | 3,705 m |
| Enveloppe de largeur GTI de référence FIA, hors rétroviseurs | 1,589 m |
| Hauteur de pavillon, hors antenne | 1,355 m |
| Empattement | 2,420 m |
| Rayon nominal du pneu | 0,2875 m |
| Extrémité arrière / avant dans le repère longitudinal | −1,815 m / +1,890 m |

Les dimensions nominales de caisse ne sont pas la boîte englobante de tous les détails. L’antenne augmente la hauteur et les rétroviseurs augmentent la largeur. Les sculptures des pneus s’étendent légèrement autour de leur rayon nominal.

**Groupes et pivots.** `FL`, `FR`, `RL`, `RR` signifient avant gauche, avant droite, arrière gauche, arrière droite, vus depuis le poste de conduite.

| Groupe | Parent | Pivot en glTF / FERRO : `[X, Y, Z]` | Mouvement prévu par le contrat |
|---|---|---|---|
| `peugeot_205_gti` | Aucun | `[0, 0, 0]` | Pose globale du véhicule. |
| `steer_FL` | `peugeot_205_gti` | `[1.21, 0.2875, -0.68]` | Braquage autour de l’axe local `Y`. |
| `steer_FR` | `peugeot_205_gti` | `[1.21, 0.2875, 0.68]` | Braquage autour de l’axe local `Y`. |
| `wheel_FL` | `steer_FL` | `[1.21, 0.2875, -0.68]` en position de repos | Roulement autour de l’axe local `Z`. |
| `wheel_FR` | `steer_FR` | `[1.21, 0.2875, 0.68]` en position de repos | Roulement autour de l’axe local `Z`. |
| `wheel_RL` | `peugeot_205_gti` | `[-1.21, 0.2875, -0.68]` | Roulement autour de l’axe local `Z`. |
| `wheel_RR` | `peugeot_205_gti` | `[-1.21, 0.2875, 0.68]` | Roulement autour de l’axe local `Z`. |
| `steering_wheel` | `interior` | `[0.26, 0.84, -0.34]` | Rotation autour de son axe local `Y` en glTF, `Z` en Blender. |

Les coordonnées de ce tableau sont les pivots dans le repère du modèle en position de repos. Les translations **locales** des roues avant sont nulles : leur déplacement vient de `steer_FL` et `steer_FR`.

`body`, `glazing` et `interior` regroupent les pièces fixes. Le volant possède une orientation locale inclinée : conserver cette orientation et lui composer une rotation autour de son axe local. Le clip autonome fourni concerne les six aiguilles ; chaque moteur pilote les autres mouvements à partir de sa simulation. Dans Bitume 0.2.369, le braquage, le roulement, le volant et les aiguilles sont déjà raccordés par [le modèle de rendu 205](../../src/voiture-205.js), avec une conduite et un corps physique propres à la voiture. Le proxy de collision livré dans ce dossier n’est pas utilisé par ce corps physique. Pour le roulement idéal, l’angle parcouru vaut la distance divisée par le rayon nominal ; le signe dépend de la convention de rotation du moteur.

### Vue conducteur

Les deux repères suivants sont consignés dans `modele.json`, dans le repère local du véhicule posé au repos. Appliquer la transformation du véhicule pour obtenir leur position dans le monde.

| Repère | Blender `[X, Y, Z]` | glTF / FERRO `[X, Y, Z]` |
|---|---|---|
| Œil conducteur | `[-0.44, 0.34, 1.165]` | `[-0.44, 1.165, -0.34]` |
| Cible du regard | `[1.6, 0.34, 1.04]` | `[1.6, 1.04, -0.34]` |

Le rendu `cockpit.png` emploie une focale Blender de 25 mm. Ce cadrage constitue un point de départ ; la conversion en champ de vision dépend du capteur et du rapport de l’image choisis par le moteur. Aucun modèle d’intérieur séparé n’est substitué à la voiture pour cette vue. Les aiguilles du fichier principal sont au repos ; leurs pivots et leur contrôleur sont prêts et documentés dans [INTEGRATION.md](INTEGRATION.md).

## Contrat de l’export FERRO

Après décompression gzip, le JSON porte le format `bitume-procedural-mesh-1`. Il contient `groups`, `materials` et `shapes`. Ce format d’échange autonome est lu hors exécution par [tools/preparer-205.mjs](../../tools/preparer-205.mjs), qui produit [src/voiture-205-data.js](../../src/voiture-205-data.js). Le jeu charge ces données préparées ; il ne décompresse pas directement cet export JSON pendant une partie.

Chaque groupe contient un `name`, un `parent` et une `matrix` à 16 nombres, **rangée colonne par colonne** (*column-major*), relative au parent. Les translations sont aux indices `12`, `13`, `14`.

La transformation monde se compose : `W(groupe) = W(parent) × matrix(groupe)`.

La racine utilise directement sa propre matrice. Le champ `pivot_world` est une **indication de contrôle pour la pose de repos**. Il ne faut ni l’ajouter à la translation de `matrix`, ni l’utiliser comme une nouvelle transformation enfant.

Chaque forme désigne son groupe et son matériau, puis fournit `centre`, `taille` et `triangles`. Un triangle est exactement `[p0, p1, p2, n0, n1, n2]`.

Chaque `p` ou `n` est un vecteur de trois nombres. Les positions sont normalisées dans le cube **[−0,5 ; +0,5]**. Les normales correspondent à ce volume normalisé, conformément au contrat des formes libres FERRO.

Pour reconstruire un sommet dans le repère local du groupe, composante par composante :

```text
p_groupe[k] = centre[k] + taille[k] × p_normalisee[k]
n_groupe = normalize(n_normalisee / taille)
p_monde = W(groupe) × [p_groupe, 1]
```

La division de la normale se fait composante par composante. Une normale monde se transforme ensuite par l’inverse transposée de la partie 3×3 de `W(groupe)`, puis se renormalise. Préserver l’ordre des trois sommets de chaque triangle.

Pour une adaptation directe au moteur, `FRender.forme(nom, triangles)` reçoit les triangles normalisés ; l’instance utilise la vraie `taille` et la position transformée de `centre`. Les formes doivent être enregistrées avant la création du renderer. Le shader FERRO applique déjà la correction de normale par la taille : ne pas la précalculer une seconde fois dans les triangles enregistrés. Le chemin actuel de Bitume passe d’abord par la réduction et la quantification du [préparateur](../../tools/preparer-205.mjs), puis par la reconstruction des formes dans [voiture-205.js](../../src/voiture-205.js). Les matériaux y sont associés aux recettes FERRO ; cette association ne reproduit pas automatiquement tous les paramètres PBR du GLB, notamment le vernis encore suivi dans G6.

## Reconstruire

Depuis la racine du dépôt, avec **Blender 4.3 ou ultérieur** accessible dans `PATH` :

```bash
cd modeles/peugeot-205-gti
blender -b --python generer.py -- --output .
```

Cette commande recrée le `.blend`, le GLB principal, l’échange FERRO, les six GLB de couleur et leurs manifestes. Le choix par défaut est rouge Vallelunga. Pour choisir une autre couleur dans la scène Blender et comme présentation initiale du GLB principal, ajouter par exemple `--colour bleu-topaze` ; les six variantes restent produites.

Construire ensuite les LOD, la collision et le clip séparé à partir de ce même export :

```bash
blender -b --factory-startup -t 3 --python preparer_integration.py -- --asset-dir .
```

Pour reconstruire également les dix vues de détail et les six aperçus de couleur :

```bash
blender -b --python generer.py -- --output . --render --samples 80 --resolution 1600 \
  --views avant,arriere,profil,cockpit,aerateur,tableau,sellerie,compteurs,jante,optique --render-colours
```

`--views` sélectionne les cadrages dans une liste séparée par des virgules. La vue `face` est également disponible. Les couleurs sont rendues avec le même cadrage de trois-quarts avant, depuis leurs GLB autonomes. Les rendus utilisent Cycles et AgX ; la durée dépend du matériel et du nombre d’échantillons. Le script active le débruitage intégré uniquement lorsque la distribution de Blender le permet.

Les scripts Python de ce dossier doivent rester ensemble, notamment `integration.py`, désormais utilisé par le générateur pour préparer les instruments. Le générateur recrée la scène du processus Blender lancé et remplace les exports dans le dossier de sortie ; utiliser un autre `--output` pour conserver des retouches manuelles. La construction des modèles ne nécessite aucun téléchargement ni module Python externe à Blender.

### Compression gzip de la livraison

L’archive FERRO livrée utilise une compression gzip supplémentaire avec Zopfli. Elle contient **exactement les mêmes octets JSON** que l’export du générateur : aucun sommet, triangle, nombre ou chiffre de précision n’est retiré. Cette étape reste facultative ; tout décompresseur gzip habituel peut ouvrir le résultat.

```bash
python3 -m pip install zopfli==0.4.3
python3 compacter_ferro.py peugeot-205-gti.ferro.json.gz
```

L’outil vérifie l’identité des octets après décompression avant de remplacer le fichier. `--output` permet d’écrire une copie et `--report` d’enregistrer les empreintes. Régénérer ensuite `validation-ferro.json` avec la commande de la section **Vérifier**, car l’empreinte du gzip change.

### Planches et débruitage optionnel

`finir_apercus.py` crée trois planches à partir des captures : `six-couleurs.png`, `habitacle.png` et `exterieur.png`. La commande suivante requiert Pillow et compose seulement les planches :

```bash
python finir_apercus.py apercus
```

Pour une installation sans OIDN intégré à Blender, le débruitage externe utilise en plus NumPy et `oidn==0.2.1`. Exemple, depuis le dossier du modèle :

```bash
python -m pip install pillow numpy oidn==0.2.1
python finir_apercus.py apercus --denoise --backup-originals /chemin/temporaire/rendus-bruts
```

Remplacer le dernier chemin par le dossier où conserver les rendus bruts. L’option `--denoise` applique Intel Open Image Denoise aux images ; elle ne modifie ni le modèle, ni ses matériaux, ni ses éclairages. Le script ignore ce filtre externe lorsque le manifeste indique que Blender a déjà utilisé son débruitage natif. Les empreintes des images brutes et débruitées sont consignées dans `apercus/rendus.json`, avec les empreintes des GLB sources. Ces dépendances sont réservées à la finition des aperçus et ne sont pas nécessaires à la génération ou à la validation des modèles.

## Vérifier

Les quatre validateurs utilisent uniquement Python standard. Depuis `modeles/peugeot-205-gti` :

```bash
python3 valide_glb.py --output validation.json peugeot-205-gti.glb
python3 valide_ferro.py --output validation-ferro.json peugeot-205-gti.ferro.json.gz peugeot-205-gti.glb
python3 valide_couleurs.py . --output validation-couleurs.json
python3 valide_integration.py . --output validation-integration.json
python3 valide_glb.py lod/peugeot-205-gti-lod1.glb --output lod/validation-lod1.json
python3 valide_glb.py lod/peugeot-205-gti-lod2.glb --output lod/validation-lod2.json
```

Le code retour est `0` si les contrôles passent, `1` en cas de défaut. Le premier contrôle les buffers embarqués, les indices, coordonnées, normales, triangles, hiérarchie et pivots. Le deuxième recompose indépendamment les matrices, dénormalise les formes et compare les exports globalement, puis par pièce et par matériau, jusqu’aux positions et normales de chaque coin de triangle : les deux matériaux d’un même phare sont ainsi vérifiés séparément. Le troisième lit les fichiers sans importer le générateur de couleurs : il contrôle la correspondance des six variantes, leurs valeurs PBR, l’identité des buffers géométriques, les pivots et la conservation des matériaux qui ne sont pas la peinture. Le quatrième contrôle le package dérivé et la géométrie réelle des aiguilles en mouvement. Les deux LOD passent également le premier validateur.

### Mesures de la livraison r6 qualifiée — 29 novembre 2026

Les rapports [GLB](validation.json), [FERRO](validation-ferro.json) et [intégration](validation-integration.json) sont valides, sans erreur ni avertissement. Le contrôle des [six couleurs](validation-couleurs.json) porte le statut `passed`. Les deux fichiers allégés ont également leurs rapports [LOD 1](lod/validation-lod1.json) et [LOD 2](lod/validation-lod2.json).

| Mesure | Résultat |
|---|---:|
| Triangles instanciés, GLB et FERRO | **432 198** |
| Triangles des maillages uniques dans le GLB | 310 308 |
| Maillages distincts / matériaux / images dans le GLB | 68 / 55 / 0 |
| Nœuds actifs dans le GLB | 106 |
| Groupes / formes dans l’échange FERRO | 17 / 90 |
| Triangles de l’habitacle fixe / du volant | 100 102 / 6 588 |
| Groupes d’aiguilles indépendants / triangles par groupe | 6 / 25 |
| Triangles dégénérés détectés | **0** |
| Boîte englobante totale X × Y × Z, glTF | 3,7040 × 1,6016 × 1,8457 m |
| Écart maximal entre les AABB de chaque pièce GLB/FERRO | < 0,00000009 m |
| Écart maximal de position des coins de triangle GLB/FERRO | 0,0000002533 m |
| Écart maximal de direction des normales GLB/FERRO | 0,00591° |
| Taille du fichier Blender | 7 269 386 octets |
| Taille du GLB principal | 7 772 220 octets |
| Taille de l’échange FERRO gzip | 13 095 469 octets |
| Taille du JSON FERRO décompressé | 88 853 579 octets |
| LOD 1 : triangles / taille du GLB | 149 807 / 3 934 004 octets |
| LOD 2 : triangles / taille du GLB | 50 614 / 1 498 332 octets |
| Collision : triangles / parties / taille du GLB | 496 / 5 / 28 400 octets |
| Clip des instruments : durée / pistes / taille du GLB | 6 s / 6 / 7 775 536 octets |
| Variantes / GLB autonomes contrôlés | 6 / 6 |
| Buffers géométriques des six couleurs | Identiques au GLB principal |
| Liserés rouges et pivots dans les six couleurs | Conservés |

Le GLB partage certains maillages entre les quatre roues. Les nombres de triangles uniques et instanciés sont donc différents ; le nombre de formes FERRO n’a pas à être égal au nombre de maillages distincts GLB. Les 55 matériaux du GLB incluent les six matériaux de variante. La boîte englobante totale comprend l’antenne, les rétroviseurs et les sculptures des pneus ; elle ne remplace pas les dimensions nominales de caisse.

La [synthèse de qualification r6](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/synthese-validation.json) relie les exports, les neuf sources de construction et les contrôles de dégagement. Le [réexport du fichier Blender](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/concordance-blend-glb.json) produit exactement le même buffer géométrique et la même scène que le GLB principal, hors métadonnées de sélection des couleurs ; les six couleurs partagent également ce buffer. La [compression FERRO](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/compression-ferro.json) conserve exactement les octets JSON avant compression. Les [366 paires de maillages de l’habitacle contrôlées](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/degagements-interieur.json) ne présentent aucune intersection.

Le [rapport d’intégration](validation-integration.json) vérifie les six aiguilles sur leur géométrie réelle, les variantes et pivots des deux LOD, ainsi que le volume de collision. Les nombres de triangles ci-dessus sont ceux des fichiers exportés, distincts des cibles de simplification. La [réception finale des captures](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/render-delivery.json) est terminée et le [workflow du commit r6 publié](https://github.com/M4D135/bitume/actions/runs/46205815222) a réussi. Ces preuves portent sur les exports autonomes r6.

Les rapports et empreintes SHA-256 constituent la référence après chaque régénération. Ces contrôles valident la structure des assets et leur concordance, pas leur cadence en jeu ni une fidélité dimensionnelle issue d’un relevé physique.

### État de l’intégration — Bitume 0.2.369

**État constaté le 29 novembre 2026 sur [`d45f7e3`](https://github.com/M4D135/bitume/commit/d45f7e3782911bcfcfeaedcecdc9de305f842b03).** Le [suivi G1 à G7](../../docs/reprise/205-GTI-LOTS-2026-11-28.md) décrit le travail du jeu réalisé après la publication autonome. La 205 est proposée dans le choix du véhicule, avec six teintes et un plateau composé de GTI. G4 a ajouté sa conduite de traction, son corps PhysX et son son de quatre-cylindres. Cette reprise documentaire ne modifie ni la géométrie ni le code du jeu.

Le [préparateur](../../tools/preparer-205.mjs) réduit l’échange FERRO r6 dans [voiture-205-data.js](../../src/voiture-205-data.js), puis [voiture-205.js](../../src/voiture-205.js) construit le modèle de rendu, les roues, le volant et les six aiguilles. Les données préparées comptent **49 043 triangles de près, 19 784 à distance moyenne, 1 628 au loin et 31 503 pour la vue du siège**, quatre roues comprises selon leur manifeste ; les faces ouvertes sont doublées au chargement. Ces niveaux du jeu sont distincts des GLB autonomes à **432 198, 149 807 et 50 614 triangles** qualifiés dans ce dossier. Le proxy de collision de 496 triangles est livré, mais le jeu ne le lit pas encore.

Les travaux restant dans le chantier du jeu comprennent l’aperçu tournant du menu (G1), les mécaniciens et montes au stand (suite G4), le conducteur, l’image du rétroviseur intérieur et le contrôle de visibilité cockpit (G5), ainsi que le vernis (G6). Pour G7, **le feu moteur est déjà raccordé aux foyers du capot depuis 0.2.364** : [voiture-205.js](../../src/voiture-205.js) fournit `foyersFeu`, [jeu.js](../../src/jeu.js) les transmet à la voiture de course et [feu-moteur.js](../../src/feu-moteur.js) les utilise. Les flammes d’échappement restent désactivées pour la 205 et demandent une adaptation distincte. Ce constat du code ne constitue pas une nouvelle réception visuelle du jeu.

Le [contrat d’intégration](INTEGRATION.md) conserve les repères, pivots et mesures des exports autonomes. Leur qualification ne vaut pas mesure des performances des niveaux optimisés ni validation globale de la conduite en jeu.

## Références de construction

- [Photographies fournies par l’utilisateur le 28 novembre 2026](../../docs/references/peugeot-205-gti-2026-11-28/README.md) : dix fichiers uniques conservés sans retouche, avec manifeste SHA-256. La vue Ramier `01` est la référence intérieure principale et la vue arrière `09` guide les retouches extérieures de r5. Le catalogue distingue les phases, les selleries et les images secondaires ; aucune photographie ne devient une texture du modèle.
- [Peugeot — brochure française 205 GTI, millésime 1989](https://www.notice-utilisation-voiture.fr/brochures/peugeot/205/peugeot-205-1982/1-FRA-1989-GTI/) : brochure constructeur numérisée, cinq pages, utilisée pour la sellerie Ramier de la 1.9, le volant, la console et le schéma de boîte BE1. Le scan est une référence documentaire ; il n’est pas inclus dans l’asset.
- [GTiPowers — nuancier et types mines 205 GTI](https://gtipowers.com/wp-content/uploads/2019/05/type-mine-Nuancier-GTI-Powers.pdf), page 1 : source secondaire, citant le *Guide de la 205 GTI* d’ETAI, pour la disponibilité des noms de couleurs par millésime. Les valeurs numériques de notre palette sont des choix de rendu, pas des valeurs colorimétriques extraites de ce document.
- [News d’Anciennes — « Au volant d’une Peugeot 205 GTI 1.9, évidence et polyvalence »](https://newsdanciennes.com/au-volant-dune-peugeot-205-gti-1-9-evidence-et-polyvalence/) : reportage photographique original sur une GTI 1.9 de 1989 ; vues de profil, faces, détails et habitacle utilisées pour la reprise des volumes. Les photographies servent de références d’observation et ne sont pas incluses dans le dépôt.

- [Peugeot / Stellantis — « 10 reasons why the Peugeot 205 GTI is the greatest hot hatch ever »](https://www.media.stellantis.com/uk-en/peugeot/press/10-reasons-why-the-peugeot-205-gti-is-the-greatest-hot-hatch-ever) : empattement de 2 420 mm, jantes Speedline de 15 pouces propres à la 1.9 et éléments d’identité visuelle GTI.
- [FIA — fiche d’homologation A-5301](https://historicdb.fia.com/sites/default/files/car_attachment/1601059801/homologation_form_number_5301_group_a.pdf), page 2 : référence de caisse 205 GTI 1.6, longueur 3 705 mm, largeur 1 589 mm, empattement 2 420 mm, porte-à-faux avant 680 mm et arrière 605 mm. Cette fiche de caisse commune a servi de référence dimensionnelle ; elle ne certifie pas chaque détail de notre interprétation 1.9.
- [FIA — fiche d’homologation A-5325, 205 GTI 1.9](https://historicdb.fia.com/sites/default/files/car_attachment/1600902901/homologation_form_number_5325_group_a.pdf) : référence complémentaire spécifique à la motorisation 1.9.
- [Auto Motor und Sport — données techniques de la 205 GTI de 1990](https://www.auto-motor-und-sport.de/test/kosten-realverbrauch-peugeot-205-gti-von-1990/technische-daten/) : source secondaire pour la hauteur nominale de 1,355 m.

La largeur de 1,589 m est reprise comme enveloppe GTI de référence FIA. La hauteur de pavillon et certains détails de surface restent des choix de reconstruction visuelle. Les noms Peugeot, 205 GTI et Speedline identifient le véhicule et ses références ; ce modèle original n’est pas présenté comme un asset constructeur officiel.

## Aperçus du modèle exporté

![Vue arrière du GLB exporté](apercus/arriere.png)

![Profil du GLB exporté](apercus/profil.png)

![Vue conducteur du GLB exporté](apercus/cockpit.png)

![Tableau de bord du GLB exporté](apercus/tableau.png)

![Sellerie Ramier du GLB exporté](apercus/sellerie.png)

Les vues [compteurs](apercus/compteurs.png), [jante](apercus/jante.png) et [optique](apercus/optique.png) permettent une inspection rapprochée.

![Les six couleurs sur les GLB exportés](apercus/six-couleurs.png)

Planches complémentaires : [extérieur](apercus/exterieur.png) et [habitacle](apercus/habitacle.png).
