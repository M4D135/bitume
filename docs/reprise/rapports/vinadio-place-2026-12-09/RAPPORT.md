# RAPPORT — lot vinadio-place, 9 décembre 2026

Agent parallèle sur lot borné, branche `agent/vinadio-place-20261209`, base `ce5e6110`
(runtime 0.2.451 en production). Mandat : terminer le backlog Larche–Vinadio « en
autonomie » avec l'arrivée **sur la place du village de Vinadio**, sans rebouclage,
habillée avec les vrais lieux relevés sur le web.

Fichiers propriétaires du lot : `src/larche-vinadio-data.js`, `src/larche-relief.js`
(non touché), nouveaux `src/vinadio-place-data.js` et `src/vinadio-place.js`,
`verifications/larche-arrivee-place.test.mjs`, `verifications/vinadio-place.test.mjs`,
ce dossier. Tout le reste est en lecture seule ; les branchements dans les fichiers
partagés sont **décrits ci-dessus (§7)**, pas modifiés (sauf application locale temporaire
pour les preuves, puis `git restore`).

## 1. État de l'arrivée avant le lot (mission, point 1)

Vérifié dans le code et les données, pas supposé :

- le parcours `larche` est bien **ouvert** : `topologie: 'ouvert'`, `depart: 0`,
  bornage `[0, longueur]` sans retour modulo (`src/larche-vinadio.js` `creer()`,
  `src/course.js` gère `c.ouvert` : grille ordonnée, franchissement unique de la ligne,
  décélération après la ligne, non-régression bit-à-bit des circuits fermés —
  `verifications/parcours-ouvert.test.mjs`, 8/8). **Il n'y a aucun rebouclage.**
- mais la ligne d'arrivée était à **s = 32 249,33 m** (nœud OSM `4295216268`, « sortie
  de Via Roma / centre de Vinadio », altitude 889,46 m), avec une zone de décélération
  de 567,48 m jusqu'à s = 32 816,81 m. Or la place du village — la **Piazza Vittorio
  Veneto** relevée sur OpenStreetMap — est longée par la chaussée entre s ≈ 31 810 et
  s ≈ 31 873 : l'ancienne arrivée passait donc **400 m après** la place, à la sortie est
  du village. La demande de David (« surtout arrivé vinadio, il fait arriver sur la place
  du village », 29/11 : « Larche–Vinadio jusqu'à la place de Vinadio ») n'était pas tenue.

## 2. Nouvelle arrivée sur la place (mission, point 1)

- **s = 31 851,80 m** : projection continue sur l'axe joué du centre de la place, centre
  obtenu comme moyenne des sommets des six ways OSM qui la bordent (`40684195`,
  `40684223`, `430247378`, `430247379`, `1540330119`, `1540331321`). Le **Caffè Piazza**
  (nœud OSM `2956114126`, façade sur la place, `addr:street` « Piazza Vittorio Veneto »)
  est à s = 31 853,6 m, 23,6 m de l'axe : la ligne se tient devant le café.
- **altitude de chaussée 901,20 m** (interpolation du profil `trace-l1.json` à la nouvelle
  abscisse ; la fiche Wikipedia donne 904 m au bourg, la place est à 901 m).
- Modifications de `src/larche-vinadio-data.js` (fichier propriétaire du lot) :
  `longueurCourseM` 32 249,33 → 31 851,8 ; `altitudeArriveeM` 889,46 → 901,2 ;
  note `provenance.arriveePlace` (lot, date, justification, renvoi à ce rapport) ;
  en-tête commenté. Le générateur `tools/generer-larche-runtime.py` doit reprendre ces
  valeurs (hook §7-d) ; en l'état, une regénération les ferait revenir en arrière — d'où le hook.
- Conséquences vérifiées : `c.arrivee` = 31 851,8 ; `B.larche.valider(c)` = [] ;
  `zoneDeceleration` = [31 851,8 ; 32 816] (965 m de décélération dans le village et
  jusqu'à la sortie est) ; l'ancienne arrivée 32 249,33 tombe désormais **dans** la zone
  de décélération ; dévers, vibreurs et bornes de vitesse suivent `c.arrivee` sans
  changement de code ; le portique d'arrivée de `larche-vinadio-decor.js` se déplace seul.
- Preuves : `verifications/larche-arrivee-place.test.mjs` (4/4) : données et moteur
  d'accord, parcours ouvert à franchissement unique sans rebouclage, ligne à moins de
  90 m du centre de la place et au chaînage du Caffè Piazza, déterminisme au bit près.

## 3. Les vrais lieux ajoutés (mission, point 2)

Tout est procédural (aucune image, aucun son, aucun appel réseau au runtime) ; les
maillages reprennent le vocabulaire des bâtis existants (`box`, `cylinder`, `octa`,
formes librement enregistrées au chargement comme `pietraporzio.js` et
`larche-vinadio-decor.js`). Chaînages et décalages mesurés sur l'axe **joué** (après
séparation des épingles), côté G = gauche en roulant vers Vinadio.

| Lieu | s (m) | Axe (m) | Côté | Source |
|---|---:|---:|:--:|---|
| Piazza Vittorio Veneto (dalle drapée, 44 sommets) | 31 851,8 | 62,9 | G | OSM ways 40684195/40684223/430247378/430247379/1540330119/1540331321 |
| Parking de la place (dalle) | 31 855,9 | 56,3 | G | OSM way 164546765 |
| Caffè Piazza | 31 853,6 | 23,6 | G | OSM node 2956114126 |
| Bar Genzianella | 31 872,3 | 29,6 | G | OSM node 7791842543 |
| Station-service IP (auvent BDTRE, colonnes, pompes) | 31 846,7 | 13,7 | G | BDTRE `edifc_uso` « rifornimenti carburanti » + OSM node 1432534371 |
| Office de tourisme (Ufficio turistico) | 31 841,2 | 92,9 | G | OSM node 494155085 |
| Poste Italiane | 31 834,8 | 60,1 | G | OSM node 1387482529 |
| Farmacia Sant'Anna | 31 832,6 | 73,5 | G | OSM node 7791842538 |
| Mairie (Municipio di VINADIO, BDTRE h = 10 m) | 31 913,4 | 33,1 | G | BDTRE uuid edi… (voir données) + OSM node 7791842540 |
| Hotel Italia | 31 903,5 | 12,2 | G | OSM node 2956114127 |
| Trattoria Pizzeria Bar La locanda di Vinadio | 31 882,8 | 17,9 | D | OSM node 1387482514 |
| La Leonada di Vinadio (emprise OSM) | 31 944 | 19,6 | G | OSM way 381931249 |
| Hotel Ligure | 32 029,9 | 55,1 | G | OSM node 3851303038 |
| Trattoria La Grotta | 32 163,8 | 8,1 | D | OSM node 810385270 |
| Omni Sport | 32 190,6 | 3,8 | D | OSM node 1761662889 |
| Parking Piazza Umberto I (dalle) | 32 100,5 | 20,6 | G | OSM way 430247394 |
| Parking est (derrière La Grotta, dalle) | 32 101,1 | 14,8 | G | OSM way 1341065787 |
| Parking ouest (pont, dalle) | 31 668,2 | 23,9 | G | OSM way 67079264 |
| Église San Fiorenzo (paroissiale, BDTRE h = 10 m + campanile à guglia) | 31 689,5 | 200,1 | G | BDTRE uuid + OSM way 244913537 + Wikipedia it (campanile base quadrata, guglia) |
| Forte Albertino / Forte di Vinadio (masse BDTRE, h interprétée 9 m) | 31 701,2 | 117,9 | G | BDTRE uuid « Forte Albertino di Vinadio » + OSM node 810385256 + Wikipedia it/fr (1834–1847, Carlo Savoie) |
| Remparts ouest (43 segments) | 31 820,7 | 72,6 | — | OSM way 244913531 (historic=fort) |
| Cinte nord (55 segments) | 31 853,6 | 37,0 | — | OSM way 166475439 (historic=citywalls) |
| Cinte sud (17 segments) | 31 976,0 | 93,1 | — | OSM way 1227303887 (historic=citywalls) |
| Monument « Giants » (hommage procédural, non reproduction) | 31 752,0 | 8,3 | D | OSM node 1873187263 + Wikidata Q23301808 (œuvre de David Mach, 2012) |
| Stèle « Ai prodi vinadiesi », buste « Giuseppe Peano » | 31 909,9 / 32 072,4 | 42,3 / 29,2 | G / D | OSM nodes 7791842539, 13116808309 |
| 62 bâtiments le long de la SS21 (42 BDTRE + 20 OSM), s 31 552–32 542 | — | 9,6–63,8 | G/D | BDTRE edifc+un_vol appariés ; repli OSM là où la BDTRE n'a pas d'unité volumétrique |

Bâti : les 42 emprises BDTRE conservent leur polygone cadastral, leur usage et leur
hauteur d'extrusion régionale (`UN_VOL_AV`), les ouvertures (vitrages, volets) se placent
sur la façade qui regarde la route pour le premier rang (≤ 35 m), comme à Pietraporzio.
Les 20 emprises OSM de repli (bande est, s 32 068–32 542, où la BDTRE n'apparié aucune
unité) gardent leur contour et une hauteur interprétée (`building:levels` sinon 7 m).
Église : corps BDTRE à 10 m + campanile carré et guglia piramidale interprétés d'après la
fiche Wikipedia (la cella à bifora n'est pas modélisée, distance trop grande). Fort :
masse prismatique unique ancrée sur la médiane du terrain — le fort de 1 200 m sur trois
niveaux n'est pas intégralement modélisé (limite §11) ; les remparts deviennent des murs
de 5 m sur 1,2 m d'épaisseur (interprétation) suivant les lignes OSM, posés segment par
segment sur le terrain.

## 4. Méthode et données (mission, point 3)

- **Alignement** sur l'axe réellement joué (après séparation des épingles), même méthode
  que `tools/preparer-pietraporzio.py` : translation seule, 53 contrôles OSM entre
  s = 31 300 et 32 830, translation mesurée **(−23,258 ; +521,836) m**, RMS **1,046 m**,
  max **1,517 m** — sous le garde-fou établi de 2 m. Un ajusté rigide complet (rotation
  −0,075°) a été essayé en exploratoire : sans gain significatif, la translation seule est
  retenue pour rester identique aux lots Pietraporzio/Argentera.
- **BDTRE** (Regione Piemonte / CSI Piemonte, CC BY 4.0) : requêtes WFS `edifc` et
  `un_vol`, BBOX 353850,4906950,354450,4907950 (EPSG:32632), collectées le 9 décembre
  2026, archivées dans `sources/` avec leurs SHA-256. Appariement emprise↔volume unique,
  secteur s 31 400–32 600, rayon 65 m, 1,20 m au-delà des glissières : 42 bâtiments ;
  269 écartés « loin », 144 « pas d'unité volumétrique unique », 10 « glissière »,
  3 « emprise » — tous comptés dans `provenance.exclusions`.
- **OSM** (ODbL 1.0) : flux `api/0.6/map?bbox=7.166,44.302,7.192,44.316` du 9 décembre
  2026 ; extrait filtré archivé (`sources/osm-vinadio-extrait.json`, SHA-256 du flux
  complet consigné). Repli bâti : axe ≤ 45 m, à plus de 12 m de tout bâti BDTRE retenu,
  anneau ouvert avant triangulation (le premier jet fermait l'anneau et rejetait 20
  emprises valides — corrigé).
- **Drapage** : place et parkings sont des dalles dont chaque sommet porte l'altitude du
  **terrain réellement joué** (échantillonnée hors ligne par le générateur via
  `larcheDecor.terrain(...).sol`, comme `solCm` des îlots) ; les îlots de bâti sont
  ancrés base = min − 0,45 m, rive = médiane + h − montée.
- **Garde anti-dérive** : `verifications/vinadio-place.test.mjs` re-échantillonne le
  terrain à la construction de la suite et exige que les sols médians embarqués restent
  à moins de 0,5 m du terrain joué (0,3 m pour la place). Ce test existe parce que le lot
  a trouvé des données de sols **déjà dérivées** dans le dépôt (§10).
- Hasard : mulberry32 à la graine du circuit (`210`), aucun `Math.random` (test).
  Déterminisme prouvé : deux poses successives rendent le même JSON au bit près.
- **Physique** : aucun solide PhysX ajouté (p62 scellée) ; aucun appel à
  `marquerSolide` ; test dédié qui échoue si un objet porte `solidePhysX`. Le décor est
  hors collisions, comme les soutènements (limite §11).

## 5. Corrections des données du parcours (mission, point 3)

- Arrivée : voir §2 (chaînage et altitude).
- Virages (21 épingles), ouvrages (16 ponts, 6 tunnels/paravalanches), lac et repères :
  **non modifiés** — la chaîne OSM SS21 figée du 21/11 est restée valide
  (`verifications/larche-vinadio-sources.test.mjs` 3/3 inchangé, `parcours-ouvert` 8/8).
  Rien dans les relevés du 9 décembre (place, église, fort, bâti) ne contredit le profil
  altimétrique : les altitudes des lieux relevés sont cohérentes avec le DTM (place
  901 m, bourg 904 m d'après Wikipedia).
- Le repère `Vinadio` de `reperes` (s = 32 249,3) est conservé tel quel : c'est une
  position géographique du bourg, pas la ligne d'arrivée ; le placement des stands
  (`circuit.js`, marge 550 m autour des lieux) ne change pas de comportement.

## 6. Modules ajoutés

- `src/vinadio-place-data.js` (52 Ko) : données gelées — 62 bâtiments, église, fort,
  place, 4 parkings, 3 remparts, auvent de station, 22 POI, arrivée, provenance complète
  (licences, SHA-256, alignement, exclusions, interprétations). Généré par
  `outils/generer-vinadio-place.py` (reproductible hors ligne, `--check`).
- `src/vinadio-place.js` : module de rendu — îlots du bâti par secteur de 100 m
  (façades/toitures/ouvertures fusionnées, une forme par îlot et par partie), dalles
  drapées, église (corps + toiture), fort, remparts segmentés, station, bornes,
  lampadaires, auvents des bars/hôtels/restaurants, monuments, marqueurs de démo
  (Place de Vinadio, Église San Fiorenzo, Forte Albertino, Mairie). Contract de pose
  identique à `larcheDecor.poser` : `poser(c, outils)` rend `{ objets, marqueurs,
  lotsDetail }` et ajoute chaque objet via `outils.ajouter`.

## 7. Hooks décrits, non appliqués (fichiers partagés en lecture seule)

a. **`construire.py`**, liste `MODULES` : insérer après la ligne `'larche-vinadio-decor.js',`
   ```python
   'vinadio-place-data.js',
   'vinadio-place.js',
   ```
   (après le décor de Larche pour que les formes `stura-*` soient déjà enregistrées ;
   avant `jeu.js` pour l'enregistrement au chargement).

b. **`src/larche-vinadio-decor.js`**, fonction `poser(c, outils)`, avant
   `return { objets, marqueurs, lotsDetail };` :
   ```js
   // Lot vinadio-place : les vrais lieux de Vinadio (place, église, fort, bâti le long de la
   // SS21, parkings, station, mobilier) — même contrat, aucun solide PhysX ajouté.
   if (B.vinadioPlace) {
     const vinadio = B.vinadioPlace.poser(c, { terrain: terr, limites, qualite, saison, ajouter });
     if (vinadio) {
       objets.push(...vinadio.objets);
       marqueurs.push(...vinadio.marqueurs);
       lotsDetail.push(...vinadio.lotsDetail);
     }
   }
   ```
   et, dans la section « 5. Vinadio & Fort Albertino », **retirer** le bloc du faux fort
   (`const sFort = 32250;` … créneaux, lignes 1010–1039 de `ce5e6110`) ainsi que le
   marqueur `'Fort Albertino de Vinadio'` (ligne 1151, avec `posFort`) : le vrai fort est
   désormais modélisé à s ≈ 31 701 par `vinadio-place.js`, et laisser le faux fort en
   s = 32 250 mettrait deux forteresses dans le décor. **Garder** le portique d'arrivée :
   il suit `c.arrivee` tout seul. Aucune suite ne vérifie le faux fort (vérifié par grep
   dans `verifications/`).

c. **`src/jeu.js`**, ligne 33 (`CATALOGUE`) : `distanceCourse: 32249.33` →
   `distanceCourse: 31851.8`. Nécessaire et suffisant pour
   `verifications/menu-arcade.test.mjs` (contrôle « Larche et Marseille : les cartes et
   leurs distances s'arrêtent sur la ligne de course ») : prouvé sur cette branche —
   suite rouge sans le hook (1 échec), verte avec (1/1), puis `git restore src/jeu.js`.

d. **`tools/generer-larche-runtime.py`** : reprendre la nouvelle arrivée pour que la
   regénération du runtime ne l'annule pas — `longueurCourseM` 31 851,8,
   `altitudeArriveeM` 901,2 et la note `provenance.arriveePlace` (valeurs tenues dans
   `src/larche-vinadio-data.js` et dans `vinadio-place-data.js` `arrivee`).

Les hooks a, b (avec le retrait du faux fort) et c ont été appliqués **localement** pour
la construction d'essai et les tentatives de capture, puis restaurés
(`git checkout -- construire.py src/larche-vinadio-decor.js src/jeu.js VERSION.json
SIZE.json dist/`) : aucun artefact de build ni fichier partagé n'est commité.

## 8. Suites et résultats réels

| Suite | Résultat sur la branche |
|---|---|
| `verifications/vinadio-place.test.mjs` (nouvelle) | 7/7 vert |
| `verifications/larche-arrivee-place.test.mjs` (nouvelle) | 4/4 vert |
| `verifications/larche-vinadio-sources.test.mjs` | 3/3 vert |
| `verifications/parcours-ouvert.test.mjs` | 8/8 vert |
| `verifications/larche-maisons-stura.test.mjs` | 3/3 vert |
| `verifications/larche-chaussee-terrain.test.mjs` | 3/3 vert |
| `verifications/larche-coniferes-alpins.test.mjs` | 3/3 vert |
| `verifications/larche-corridor-herbier.test.mjs` | 1/1 vert |
| `verifications/ia-pont-larche.test.mjs` | 1/1 vert |
| `verifications/relief-vallee.test.mjs` | 5/5 vert |
| `verifications/menu-arcade.test.mjs` | **rouge sur la branche** en l'absence du hook c ; vert (1/1) avec le hook appliqué localement, puis restauré |

La suite complète n'a pas été lancée (mandat). Aucun seuil n'a été assoupli.

## 9. Captures avant/après : limite d'environnement, preuve alternative

Demande : « captures avant/après à poses identiques de l'arrivée ». Tentatives sur cette
machine (Linux, sans GPU), avec les outils existants uniquement :

1. `tools/banc-navigateur.mjs --angle swiftshader` (défaut) : le périphérique WebGPU est
   créé, **une** image rendue (1 875 264 triangles en qualité high ; 60 313 en low), puis
   détruit — écran « LE PÉRIPHÉRIQUE GRAPHIQUE A ÉTÉ INTERROMPU — Device was destroyed »,
   fatal `page : OperationError: A valid external Instance reference no longer exists`.
   Reproduit sur trois runs (high et low), donc déterministe.
2. `?moteur=webgl2` : le jeu sait basculer (`src/jeu.js` lit `new
   URLSearchParams(location.search).get('moteur')`), mais le gate du banc
   (`environnementWebGPU`, `tools/diagnostic-webgpu.mjs`) exige le backend `webgpu` hors
   du mode `regularite`, qui n'a pas de caméra libre : capture impossible.
3. `--angle native` : pas de WebGPU sur cette machine (« FERRO WebGPU requis »).

Les captures récentes du dépôt ont été faites sur Mac (Chrome 158 HeadlessChrome,
adaptateur « apple metal-3 », voir `docs/reprise/rapports/spark-longues-ombres-2026-12-06/`).
**Aucune capture 3D n'est donc livrée depuis cet environnement** ; la commande exacte, à
poses identiques (le tracé joué est inchangé par le lot, seule la caméra et le décor
changent), est prête pour une machine à WebGPU :

```sh
# AVANT : build de ce5e6110 dans un worktree temporaire
node tools/banc-navigateur.mjs --url file:///…/ce5e6110/dist/bitume.html \
  --circuit 6 --camera 31700 --qualite high --taille 960,540 --secondes 10 \
  --capture captures/avant-approches-31700.png
node tools/banc-navigateur.mjs --url file:///…/ce5e6110/dist/bitume.html \
  --circuit 6 --camera 31800 --qualite high --taille 960,540 --secondes 10 \
  --capture captures/avant-arrivee-31800.png
# APRÈS : même commande sur la build hookée (hooks a, b, c appliqués)
node tools/banc-navigateur.mjs --url file:///…/dist/bitume.html \
  --circuit 6 --camera 31700 … --capture captures/apres-approches-31700.png
node tools/banc-navigateur.mjs --url file:///…/dist/bitume.html \
  --circuit 6 --camera 31800 … --capture captures/apres-arrivee-31800.png
```

Pose 1 (s = 31 700) : approche du village — fort Albertino à gauche, monument « Giants »
à droite, pont Via Roma. Pose 2 (s = 31 800) : ligne d'arrivée et place à gauche.
En remplacement, preuve de placement générée depuis les données :
**`plan-arrivee-vinadio.svg`** (vue de dessus du secteur s 31,40–32,65 km : chaussée
jouée, place, parkings, bâti BDTRE/OSM, église, fort, remparts, POI, arrivées neuve et
ancienne, chaînages), produit par `outils/plan-arrivee-vinadio.mjs`.

## 10. Constat hors lot : îlots BDTRE désancrés du terrain (Pietraporzio, Argentera)

En vérifiant l'ancrage de mes propres données, la suite a mesuré un écart entre les
`solCm` embarqués et le terrain réellement joué — pour les **îlots de couronne
existant** (pas pour Vinadio) :

- Argentera (`src/argentera-data.js`, généré le 22/11 par `f5e0e864`) : `solCm` médian
  ≈ 983,3 m monde ; terrain joué mesuré ce jour : ≈ 817,6 m → **≈ 166 m de dérive**.
- Pietraporzio (`src/pietraporzio-data.js`, couronne) : `solCm` ≈ 569–571 m ; terrain
  joué ≈ 358–366 m → **≈ 205 m de dérive**.

Cause probable : le profil altimétrique a changé après la saisie (`05297ebb`, 0.2.349,
28/11, « altitude placée à l'abscisse »), les sols ayant été grabonnés avant. Les
îlots de couronne sont posés à leur `p` mondiaux (`decor.js` `borner` lit `o.p`) : ils
flottent au-dessus de la vallée dans l'état actuel. Les bâtiments du premier rang
(Pietraporzio, ancrage runtime) ne sont pas concernés. **Hors périmètre de ce lot**
(fichiers non propriétaires) ; recommandé : relancer
`python3 tools/preparer-pietraporzio.py --village pietraporzio` puis `--village argentera`
et requalifier. Ce lot ajoute de son côté le garde anti-dérive (§4) sur ses propres
données, pour ne pas reproduire le défaut.

## 11. Limites assumées

- Aucune capture 3D depuis cet environnement (§9) ; le placement est prouvé par les
  suites et le plan SVG, pas par l'image.
- Aucun solide PhysX : les voitures traversent les bâti de Vinadio (règle p62 scellée,
  comme les soutènements). Un lot suivant pourrait qualifier les collisions via
  `solides-physx.js` en reprenant les mêmes emprises (`tri` des données).
- Forte Albertino : une seule masse interprétée (9 m) sur le rocher ; le complexe de
  1 200 m sur trois niveaux et 10 km de galeries n'est pas modélisé. Les remparts sont
  des murs interprétés (5 m × 1,2 m) suivant les lignes OSM.
- Campanile de l'église : volume et guglia interprétés ; la cella à bifora n'est pas
  détaillée. Monument « Giants » : hommage procédural, pas la reproduction de l'œuvre de
  David Mach (2012).
- Auvents, bornes, lampadaires, pompes, stèles : mobiliers interprétés (teintes tirées
  au hasard mulberry32 à graine), posés au droit des entrées OSM.
- Bande est du village (s 32 068–32 542) : la BDTRE n'apparié aucune unité volumétrique ;
  repli OSM avec hauteurs interprétées.
- Le repli OSM et la place utilisent un drapé sur le terrain de ce commit ; toute
  évolution du relief exigera de relancer le générateur (garde-fou de suite en place).

## 12. Reproduction et sources archivées

```sh
python3 docs/reprise/rapports/vinadio-place-2026-12-09/outils/generer-vinadio-place.py         # regénère src/vinadio-place-data.js
python3 …/generer-vinadio-place.py --check                                                      # identique au fichier embarqué
node docs/reprise/rapports/vinadio-place-2026-12-09/outils/plan-arrivee-vinadio.mjs             # regénère le plan SVG
node --test verifications/vinadio-place.test.mjs verifications/larche-arrivee-place.test.mjs
```

Sources (collectées le 9 décembre 2026) :

- OpenStreetMap, flux `https://www.openstreetmap.org/api/0.6/map?bbox=7.166,44.302,7.192,44.316`
  (ODbL 1.0, © OpenStreetMap contributors) ; extrait filtré `sources/osm-vinadio-extrait.json`.
- BDTRE Regione Piemonte / CSI Piemonte, WFS `geoservices.csi.it/ms/wfs/bdtre/rp-01/bdtrewfs/bdtre_imm`
  (`edifc`, `un_vol`, EPSG:32632) ; CC BY 4.0 ; réponses `sources/bdtre-vinadio-edifc.json`
  (SHA-256 `41adcf78…`) et `sources/bdtre-vinadio-unvol.json` (SHA-256 `998d60f6…`) ;
  fiche géonetwork `r_piemon:60d6c1da-d68c-44f4-ba0f-350ea3bdeb41`.
- Chaîne routière : `docs/references/larche-vinadio-2026/trace-l1.json` (axe OSM SS21 figé,
  1 042 nœuds, 1:1) et son manifeste.
- Wikipedia it : `Vinadio`, `Forte di Vinadio` (1834–1847, Carlo Alberto de Savoie,
  1 200 m de murs, trois niveaux), `Chiesa di San Fiorenzo (Vinadio)` (paroissiale,
  campanile carré à guglia piramidale) ; Wikipedia fr : `Vinadio` (fortifications à
  l'ouest, église romane) ; Wikidata `Q23301808` (Giants, David Mach) ; Nominatim
  (nœud village `63626512`) ; site du fort `https://www.fortedivinadio.com` (indiqué par
  le nœud OSM `810385256`).
- Licences des données dérivées conservées dans `provenance` de
  `src/vinadio-place-data.js` (CC BY 4.0 BDTRE, ODbL 1.0 OSM) ; le runtime reste
  procédural, aucun appel réseau.