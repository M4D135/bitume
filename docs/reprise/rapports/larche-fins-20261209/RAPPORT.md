# Lot larche-fins — clochers et borne ancrés au minimum du pourtour, garde de triangulation du faîtage

9 décembre 2026, branche `agent/larche-fins-20261209`, base `433c818f` (runtime 0.2.453,
physique p63 scellée, lots vinadio-place et larche-ilotfix fusionnés). Deux correctifs de
rendu, aucun changement de physique, aucun solide PhysX ajouté, aucune donnée gelée modifiée.

## 1. Périmètre et méthode

- Fichiers propriétaires : `src/larche-vinadio-decor.js`, `src/pietraporzio.js`, nouvelles
  suites `verifications/larche-clochers.test.mjs` et `verifications/larche-faitage.test.mjs`,
  ce rapport et `mesures/`. Tout le reste en lecture seule ; `src/argentera.js` n'existe pas
  (seulement `src/argentera-data.js`, gelé, intact).
- Terrain réellement joué : `BITUME.larcheDecor.terrain(BITUME.larche.creer(210)).sol`, même
  méthode que le rapport larche-ilotfix. Les 16 points du bord au rayon 0,75 m sont ceux du
  §6 dudit rapport ; un échantillonnage dense (64 bords + 16 intérieurs + centre) sert au
  minimum du pourtour.
- Scripts et sorties brutes : `mesures/` (ancre-clochers, aiguilles-faitage, scan-ancrages,
  comparer-faitage, capture-clochers). Aucun `Math.random` : tout est déterministe, graine 210.
  Les JSON du faîtage committés sont allégés (résumé par maillage, liste des aiguilles, poses) ;
  le déchargé triangle par triangle (2 × 2 Mo) se régénère avec `FAITAGE_COMPLET=1 node
  mesures/aiguilles-faitage.mjs <sortie>` et se relit avec `comparer-faitage.mjs`.

## 2. Clochers de Bersezio et Sambuco (`src/larche-vinadio-decor.js`)

Avant : cylindre 1,5 × 10 × 1,5 posé au `sol` de son centre (`cy + 5`). Le bord aval pouvait
se détacher du sol — le rapport larche-ilotfix §6 mesurait 0,051 m à Bersezio et 0,424 m à
Sambuco. Mesures reproduites à l'identique avant correctif (`mesures/clochers-avant.json`) :

| Clocher | Centre (x ; z) | Pied avant | Sommet avant | Jour max bord 16 | Étendue bord 16 | Flottaison |
|---|---|---|---|---|---|---|
| Bersezio | 5382,11 ; 5185,44 | 733,664 | sol + 10,000 | 0,051 | 0,103 | 0,051 |
| Sambuco | 13945,54 ; 10680,38 | 211,687 | sol + 10,000 | 0,424 | 0,849 | 0,424 |

Après (`mesures/clochers-apres.json`) : le pied est ancré au minimum du pourtour dense moins
1 cm de marge ; le sommet et la flèche gardent leur hauteur historique (sol du centre + 10 m
et + 12 m) ; la base descend dans la pente comme le soubassement des maisons (mur de h + 2,4 m
centré sur h/2 − 1,2, pied my − 2,4 — rapport §6). La hauteur du cylindre devient 10 + chute.

| Clocher | Pied après | Sommet après | Flèche après | Hauteur | Flottaison bord 16 | Enfouissement max |
|---|---|---|---|---|---|---|
| Bersezio | 733,602 | 743,664 (inchangé) | sol + 12,000 (inchangée) | 10,061 | 0,000 | 0,113 |
| Sambuco | 211,248 | 221,687 (inchangé) | sol + 12,000 (inchangée) | 10,439 | 0,000 | 0,863 |

- Aucun clocher ne flotte (jour ≤ −0,010 m aux 16 points) ; aucun ne s'enfonce excessivement :
  0,863 m sur le bord amont de Sambuco, contre 2,4 m de pied enterré pour les maisons et
  jusqu'à 3,81 m pour les murs instanciés (`mesures/scan-ancrages-apres.json`).
- Marge de 1 cm : l'ondulière du terrain entre échantillons mesurée sur 2048 points contre 64
  vaut 0,05 mm à Bersezio et 0,43 mm à Sambuco — la marge couvre le reste sans être visible.
- Le solide existant (`marquerSolide(clocher, 'cylinder', 2)`) suit la pose corrigée : aucun
  solide ajouté, aucun retiré ; la physique p63 reste scellée (les empreintes de circuits ne
  couvrent pas la scène Larche, vérifié par les suites).
- Garde : `verifications/larche-clochers.test.mjs` (4 tests) — présence aux deux centres,
  sommet et flèche à leur hauteur historique, pied ≥ 1 cm sous le sol aux 16 points,
  enfouissement ≤ 1,0 m, extraction déterministe, et ancrage de la borne du col (§3).

## 3. Borne du col de Larche (`src/larche-vinadio-decor.js`, même motif)

Scan d'ancrage du reste du décor (`mesures/scan-ancrages.mjs`) : la bovie de 0,8 × 1,6 × 0,8
posée à `p.y + 0,8` (le y de la route, 14 m hors de l'axe) flottait de **0,916 m** — enfouissement
0. Elle suit maintenant le même ancrage : pied au minimum du pourtour (16 points du carré au
rayon circonscrit + centre) moins 1 cm, sommet conservé au y de la route + 1,6 m. Après :
flottaison 0, enfouissement 0,037 m. Le solide existant suit la pose, rien ajouté.

## 4. Garde de triangulation du faîtage (`src/pietraporzio.js`)

Diagnostic (`mesures/aiguilles-faitage.mjs`, poses fixes sur terrain plat comme
`verifications/pietraporzio-bdtre.test.mjs`) : la coupe du faîtage pose un point d'intersection
(`interp`) à quelques dixièmes de millimètre jusqu'à 7 cm d'un sommet du contour ; les triangles
du ventil des pans et des quads de pignons qui l'utilisent sont des aiguilles dont la normale
est fixée par le bruit numérique — le défaut décrit au §9.1 du rapport larche-ilotfix (bâtiment
`11e7beea`, deux sommets à 7 cm). Inventaire avant correctif : 186 triangles signalés (hauteur
< 5 mm ou arête < 5 mm) sur les familles gardées et non gardées, dont 108 sous 2 mm.

Garde : dans `construire`, toute aiguille de hauteur 2·aire/plus grande arête < 2 mm, mesurée
en mètres monde (largeur × montee × profondeur), n'est pas émise — pans et pignons seulement,
les murs n'ont pas de coupe. Déterministe (arithmétique pure sur données gelées), sans fusion
de sommets : la fente que couvrait une aiguille de 2 mm est invisible, donc la silhouette ne
bouge pas de plus de 2 mm — loin du centimètre imposé.

Comparaison avant/après aux mêmes poses (`mesures/comparer-faitage.mjs`,
`faitage-avant.json` / `faitage-apres.json`) :

- poses identiques d'une exécution à l'autre (forme, p, s) ;
- 78 triangles supprimés, tous dans les familles gardées : 46 `stura-ilot-` (îlots de couronne
  et d'Argentera) + 32 `pietraporzio-` (premier rang) ; hauteur maximale des supprimés
  1,97 mm ;
- 0 triangle ajouté, 0 triangle déplacé (les conservés sont identiques sommet par sommet) ;
- boîtes englobantes par maillage : écart 0 ;
- silhouette : variation ≤ 1,97 mm par fente supprimée, < 1 cm ;
- après : plus aucune aiguille sous 2 mm dans les familles gardées (test : seuil 1,9 mm) ;
  les 30 aiguilles sous 2 mm restantes sont toutes dans des fichiers non propriétaires (§6).

`verifications/larche-faitage.test.mjs` (2 tests) : maillages gardés non vides à normales
unitaires ; aucune aiguille sous 1,9 mm dans `pietraporzio-` et `stura-ilot-`.

Effet attendu sur la suite `pietraporzio-bdtre` : inchangée verte (4/4) — sa sélection « plus
grande aire » du §9.1 était un contournement ; la garde supprime maintenant les aiguilles à la
source, et le raycast PhysX porte sur les mêmes triangles levants de plus grande aire.

## 5. Scan du reste du décor Larche (`mesures/scan-ancrages.mjs`, avant/après)

Pied confronté au terrain aux 16 points du pourtour de chaque empreinte (rectangle tourné,
convention `decor.js` : r = [0, −a, 0] aligne le x local sur la tangente) :

| Classe | Objets | Flottaison max | Enfouissement | Verdict |
|---|---|---|---|---|
| Borne du col | 1 | 0,916 → **0** | 0,037 | corrigée (§3) |
| Refuge/douane du col (8 × 6) | 1 | 0 | 1,58 | bon : le soubassement de 1,4 m tient les coins |
| Piliers portique d'altitude (0,85) | 2 | 0 | 1,509 | bon (pied min(route, sol) − 1,5) |
| Piliers portique d'arrivée (0,7) | 2 | 0 | 1,514–1,518 | bon (même motif) |
| Piles des ponts (cylindre 1,1) | 44 | 0 | 2,017–2,331 | bon (botte sous le tablier) |
| Ponton du lac | 1 | 8,096 vs fond du lac | — | normal : posé sur le niveau d'eau, pas sur le terrain |
| Maisons stura (mur) | 20 | 0 | 2,463–3,809 | bon (pied my − 2,4, conforme §6) |

Hors de ce scan, vérifiés par lecture et suites : arbres ancrés au minimum de 5 points ± 4 m
avec garde de pente 0,65 (`larche-coniferes-alpins` vert), rochers au minimum de 5 points ± 5 m,
galets du lac noyés à moitié par construction (roche organique), couronnes de neige suivant les
rochers, charpentes des maisons (`stura-couverture`, `stura-pignons`, `stura-cadre`) sans coupe
donc sans aiguille (0 signalée au scan d'aiguilles).

Une erreur de méthode interceptée en cours de lot : une première version du scan échantillonnait
le pourtour avec une convention de rotation fausse, ce qui faisait « flotter » le refuge de
0,399 m. Corrigée selon `decor.js`, le refuge tombe à 0 flottaison — aucune correction n'a été
apportée au refuge, qui est bon.

## 6. Vinadio (fichiers en lecture seule) — décrits, non corrigés

- Ancrages : `src/vinadio-place.js` ancre bâti, église et fort sur des sols médians/minimums
  gelés (`solCm`/`yCm`), avec la garde du lot vinadio-place (`vinadio-place.test.mjs`, 7/7 vert) ;
  remparts au minimum des deux extrémités − 0,6 m ; colonnes de station et mobilier au sol de
  chaque point (rayons ≤ 7 cm sur place et rue planes). Rien à signaler côté ancrage.
- Arêtes dégénérées : `batimentLocal` (`src/vinadio-place.js:55`) reprend la même coupe du
  faîtage que `pietraporzio.js` (mêmes `interp`, mêmes ventil et quads). Le scan d'aiguilles
  mesure sur ces maillages : 58 triangles signalés sous 5 mm (îlots Vinadio : 24 façades,
  23 toits ; église : 2 corps, 5 toiture ; fort : 4), dont **30 sous 2 mm** — la même classe de
  défaut que §4. Fichier non propriétaire de ce lot : **décrit, non fait**. Correction minimale
  pour son propriétaire : appliquer à `batimentLocal` et `construireEglise` le même garde
  `aiguille` (hauteur < 2 mm en mètres monde, mêmes échelles largeur/montee/profondeur) ;
  aucune donnée gelée n'aurait à changer.
- Aucun autre objet ancré au centre plutôt qu'au minimum du pourtour n'a été trouvé dans ce
  fichier (dalles drapées sur `yCm` gelé, mobilier au point, auvents en saillie au-dessus du sol).

## 7. Physique, données, builds

- Aucun solide PhysX ajouté ni retiré ; les solides existants portés par le corrigé (cylindre
  du clocher, boîte de la borne) suivent la pose corrigée ; les maillages PhysX du bâti
  (bati-bdtre) perdent 78 aiguilles sous 2 mm — géométrie de collision inchangée en volume
  utile. Physique p63 non touchée : aucune suite d'empreintes de circuits concernée (les 12
  suites ciblées, dont `pietraporzio-bdtre`, sont vertes).
- Aucune donnée gelée modifiée : `src/pietraporzio-data.js`, `src/argentera-data.js`,
  `src/vinadio-place-data.js` intacts (`git status` vérifié) ; aucun régénérateur relancé.
- `construire.py` lancé une fois localement pour produire la page « après » des captures ;
  `dist/bitume.html`, `SIZE.json` et `VERSION.json` remis en l'état ensuite : aucun artefact
  de build committé, la version du dépôt reste 0.2.453.

## 8. Suites ciblées — résultats réels (9 décembre, branche du lot)

| Suite | Résultat |
|---|---|
| `verifications/larche-clochers.test.mjs` (nouvelle) | **4 pass, 0 fail** |
| `verifications/larche-faitage.test.mjs` (nouvelle) | **2 pass, 0 fail** |
| `verifications/larche-ilots-ancrage.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-maisons-stura.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-chaussee-terrain.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-arrivee-place.test.mjs` | 4 pass, 0 fail |
| `verifications/larche-coniferes-alpins.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-corridor-herbier.test.mjs` | 1 pass, 0 fail |
| `verifications/larche-vinadio-sources.test.mjs` | 3 pass, 0 fail |
| `verifications/vinadio-place.test.mjs` | 7 pass, 0 fail |
| `verifications/parcours-ouvert.test.mjs` | 8 pass, 0 fail |
| `verifications/pietraporzio-bdtre.test.mjs` (jouée en plus) | 4 pass, 0 fail |

`node --check` : OK sur `src/larche-vinadio-decor.js`, `src/pietraporzio.js`, les deux nouvelles
suites et les scripts de `mesures/`. Suite complète non lancée (consigne du lot) ; aucune relance
sous charge nécessaire (tout est vert à la première passe).

## 9. Captures avant/après (`captures/`, poses identiques)

Chrome headless du poste (SwiftShader — aucune mesure de FPS matériel), CDP nu comme les outils
de captures du dépôt, profil jetable, Chrome tué par groupe de processus ; script
`mesures/capture-clochers.mjs`. Page « avant » = `dist/bitume.html` de la base `433c818f`
(0.2.453) ; page « après » = reconstruction locale du worktree (0.2.454, non committée).
Poses calculées depuis le circuit et le terrain joués, identiques pour les deux pages.

- `avant/apres-clocher-bersezio.jpg` : le jour de 5 cm du avant est presque invisible à 14 m —
  cohérent avec la mesure ; les deux poses montrent le même sommet.
- `avant/apres-clocher-sambuco.jpg` : dans l'après, la base du cylindre est assise dans la
  pente là où le avant la laissait détachée du bord aval (42 cm mesurés).
- `avant/apres-borne-col.jpg` : dans l'après, la base de la bovie descend dans le sol, sommet
  identique ; le jour de 92 cm du avant est difficile à isoler visuellement à cette distance —
  la mesure du scan reste la preuve.
- Pas de capture du faîtage : les aiguilles corrigées mesurent ≤ 2 mm, invisibles par
  construction ; la preuve est la comparaison de maillages (§4).

## 10. Limites assumées

- Les 30 aiguilles sous 2 mm de `src/vinadio-place.js` sont décrites (§6), pas corrigées :
  fichier en lecture seule pour ce lot.
- Le refuge du col n'a pas été corrigé : bon après mesure à la bonne convention (§5).
- Les solides existants du clocher et de la borne suivent la pose corrigée ; si David veut ce
  décor strictement hors collisions, c'est une décision séparée (`src/decor.js` en lecture
  seule, et la physique est scellée).
- Pas de capture 3D du faîtage (§9) ; captures SwiftShader, sans valeur de performance.
- Version du runtime non montée, page non reconstruite dans le dépôt (§7) ; l'intégration
  montera la version et reconstruira.