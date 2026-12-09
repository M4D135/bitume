# Lot larche-ilotfix — réancrage des îlots BDTRE de Pietraporzio et Argentera

9 décembre 2026, branche `agent/larche-ilotfix-20261209`, base `237b8426` (runtime 0.2.453).

## 1. Constat corrigé (rapport vinadio-place §10)

Le rapport du lot vinadio-place du 9 décembre (§10, « constat hors lot ») mesurait que les
îlots de couronne BDTRE de Pietraporzio et Argentera flottaient de 166 à 205 m au-dessus du
terrain réellement joué : leurs sols gelés (`solCm` de `src/pietraporzio-data.js` et
`src/argentera-data.js`, grabonnés le 22/11 par `f5e0e864` et `24229a81`) portaient des
hauteurs dérivées du profil de terrain d'alors ; le profil a changé depuis (`05297ebb`,
0.2.349, 28/11, « altitude placée à l'abscisse » et séparation des branches d'épingles).
Recommandation du rapport : relancer `tools/preparer-pietraporzio.py` et requalifier.

## 2. Ce qui a été fait

- Relance de `tools/preparer-pietraporzio.py` sur les deux villages, **sans correction de
  l'outil** : il a produit exactement le résultat attendu (hauteurs re-dérivées sur le terrain
  joué, garde-fous d'alignement et de façade tenus).
- Régénération des deux fichiers gelés : `src/pietraporzio-data.js` (8 bâtiments du premier
  rang, 9 îlots de couronne) et `src/argentera-data.js` (17 bâtiments). Format gelé conservé
  (en-têtes de provenance identiques, mêmes clés, même sérialisation) ; seule la partie
  hauteurs/alignement a bougé (§4 et §5).
- Reproductibilité prouvée : `--check` OK sur les deux villages après régénération (même
  entrée → même sortie, fichier embarqué identique à la régénération).
- Nouvelle garde anti-dérive : `verifications/larche-ilots-ancrage.test.mjs` (3 tests, voir
  §9), sur le modèle de la garde du lot vinadio-place.
- Aucun solide PhysX ajouté ni retiré (§8). Aucune source BDTRE/OSM modifiée (§7).

## 3. Écarts mesurés avant/après, par îlot

Méthode : terrain réellement joué = `BITUME.larcheDecor.terrain(BITUME.larche.creer(210)).sol`
au commit joué (`237b8426`). « AVANT » : `solCm` gelés du 22/11 confrontés à ce terrain.
« APRÈS : solCm médian » : médiane des sommets re-dérivée par l'outil. « pied enterré » :
distance du pied du bâti (`solCm[0]/100 − 0,45`, base posée par `src/pietraporzio.js`) au
point de terrain le plus bas de l'emprise, mesurée sur grille dense (bord 0,5 m + intérieur
2 m) — positive = enterré. « flottement » : pied au-dessus du sol le plus bas (négatif =
enterré, donc pas de flottement). Scripts et sorties brutes : `mesures/`.

| Village | Îlot | s (m) | h (m) | AVANT solCm médian (m) | Terrain joué (m) | AVANT dérive (m) | APRÈS solCm médian (m) | Pied enterré (m) | Flottement (m) |
|---|---|---|---|---|---|---|---|---|---|
| Pietraporzio | 70a23f5f | 17928 | 6 | 570.53 | 366.11 | +204.42 | ÉCARTÉ par le garde-fou façade (voir rapport) | — | — |
| Pietraporzio | 9166d37f | 18024 | 3 | 569.11 | 358.57 | +210.54 | 358.87 | 0.44 | -0.44 |
| Pietraporzio | 77b35632 | 18108 | 6 | 572.86 | 359.40 | +213.46 | 360.10 | 0.45 | -0.45 |
| Pietraporzio | e1a9f77f | 18120 | 7 | 572.37 | 359.62 | +212.75 | 359.23 | 0.45 | -0.45 |
| Pietraporzio | 0c96a8c5 | 18124 | 5 | 570.63 | 357.15 | +213.48 | 357.15 | 0.45 | -0.45 |
| Pietraporzio | bb875674 | 18160 | 9 | 568.60 | 354.57 | +214.03 | 354.56 | 0.45 | -0.45 |
| Pietraporzio | b7b5ce8d | 18168 | 9 | 570.06 | 354.83 | +215.23 | 356.13 | 0.45 | -0.45 |
| Pietraporzio | dd9e8003 | 18180 | 9 | 570.19 | 356.06 | +214.13 | 356.37 | 0.44 | -0.44 |
| Pietraporzio | edee0709 | 18240 | 7 | 564.83 | 352.21 | +212.62 | 352.20 | 0.44 | -0.44 |
| Pietraporzio | 3ce9d4fa | 18252 | 8 | 563.72 | 352.25 | +211.47 | 352.42 | 0.45 | -0.45 |
| Argentera | 8bf877c3 | 6296 | 7 | 983.41 | 817.56 | +165.85 | 817.68 | 0.45 | -0.45 |
| Argentera | 3f1d2ba3 | 6312 | 7 | 983.19 | 816.61 | +166.58 | 816.28 | 0.45 | -0.45 |
| Argentera | da290e24 | 6332 | 7 | 983.13 | 815.43 | +167.70 | 815.66 | 0.45 | -0.45 |
| Argentera | ac9ab119 | 6332 | 5 | 983.23 | 815.46 | +167.77 | 815.56 | 0.45 | -0.45 |
| Argentera | 2a8d01ad | 6336 | 8 | 982.92 | 815.20 | +167.72 | 814.79 | 0.44 | -0.44 |
| Argentera | cd0c6d86 | 6344 | 7 | 982.75 | 814.13 | +168.62 | 814.32 | 0.42 | -0.42 |
| Argentera | 4a2f6b4a | 6356 | 5 | 982.72 | 813.57 | +169.15 | 813.56 | 0.45 | -0.45 |
| Argentera | 1f68e3f3 | 6368 | 7 | 982.45 | 813.05 | +169.40 | 812.67 | 0.45 | -0.45 |
| Argentera | fc9fbb0b | 6372 | 7 | 982.47 | 812.57 | +169.90 | 812.58 | 0.45 | -0.45 |
| Argentera | f0a4a428 | 6460 | 6 | 981.48 | 806.61 | +174.87 | 806.39 | 0.45 | -0.45 |
| Argentera | 09eb08fd | 6460 | 6 | 981.72 | 806.74 | +174.98 | 806.69 | 0.45 | -0.45 |
| Argentera | 434aea79 | 6476 | 6 | 981.57 | 805.44 | +176.13 | 805.48 | 0.45 | -0.45 |
| Argentera | a002a2c1 | 6476 | 3 | 981.63 | 805.91 | +175.72 | 805.85 | 0.45 | -0.45 |
| Argentera | 07517d6d | 6496 | 3 | 981.23 | 804.43 | +176.80 | 804.50 | 0.45 | -0.45 |
| Argentera | 0b00235f | 6500 | 3 | 981.12 | 804.20 | +176.92 | 804.20 | 0.45 | -0.45 |
| Argentera | 2751b18f | 6528 | 5 | 980.85 | 803.37 | +177.48 | 803.35 | 0.45 | -0.45 |
| Argentera | d8830cee | 6564 | 8 | 979.36 | 801.61 | +177.75 | 801.55 | 0.45 | -0.45 |

Lecture : avant, les 27 îlots flottaient de 165,85 à 215,23 m (médiane du sol gelée contre
le terrain joué) et leurs 27 pieds étaient au-dessus du sol le plus bas de leur emprise.
Après, les 26 îlots restants sont réancrés : 0/26 en flottement, pieds enterrés de 0,42 à
0,45 m partout, et la
médiane re-dérivée tombe au droit du terrain (les écarts résiduels de médiane de l'ordre
du mètre dans `mesures/apres.json` viennent de la comparaison avec une grille dense
indépendante, pas de la dérive : le critère d'ancrage est le pied enterré, exact à 0,45 m).

Les chiffres du rapport vinadio (§10 : Argentera ≈ 983,3 contre ≈ 817,6 ; Pietraporzio
≈ 569–571 contre ≈ 358–366) sont retrouvés à la mesure près (voir lignes `8bf877c3` et
`9166d37f` du tableau).

## 4. L'îlot écarté : 70a23f5f (Pietraporzio, s 17 928)

Un îlot de la couronne a disparu de la régénération : `70a23f5f-1348-46b2-b858-453b619046b4`
(résidentiel, h 6 m, axe 41,06 m). Ce n'est pas une perte de donnée subie : c'est le
garde-fou propre à l'outil (« refuser une façade aval démesurée ou un égout noyé côté
amont ») qui s'appliqué au vrai terrain. Mesure sur son emprise (mêmes échantillons que
l'outil) : terrain minimum 364,28 m, médiane 365,46 m, maximum 368,47 m — étendue 4,18 m
contre un seuil de 3,90 m (0,65 m par mètre de hauteur, 65 × 6 m). L'ancien profil ne
donnait que 2,66 m d'étendue : l'îlot tenait dans les seuils sur un terrain qui n'est plus
celui qui est joué. Le bâti de 6 m ne peut pas y être posé honnêtement (la base aurait
fallu descendre de plus de 4 m sous le point le plus bas de l'emprise) ; l'outil le refuse
et le décor perd un îlot de plus. Les 25 autres îlots ont tous passé le même garde-fou :
étendue maximale 5,07 m pour 5,85 m de seuil (îlot `dd9e8003`, h 9 m), marge la plus juste
0,30 m (îlot `0c96a8c5`, h 5 m).

Il en résulte : la couronne Pietraporzio passe de 10 à 9 îlots ; le groupe de maillage
`stura-ilot-179-*` (qui ne contenait que cet îlot) disparaît. Aucun témoin de suite n'épingle
ce compte (vérifié : aucune suite ne référence `pietraporzioCouronne`, `argenteraBdtre` ni
`poserCouronne` en dehors de la nouvelle garde).

## 5. Alignement re-mesuré (translation)

L'axe réellement joué a été retravaillé depuis le 22/11 (notamment la séparation des branches
d'épingles du 28/11, `05297ebb`). L'outil re-mesure la translation BDTRE → jeu sur les
contrôles OSM du secteur ; les valeurs diffèrent de quelques millimètres de celles du 22/11 :

- Pietraporzio : translation (−19,047236 ; +521,544194) m contre (−19,043123 ; +521,544968)
  au 22/11 — 4,1 mm en X, 0,8 mm en Z. RMS 0,804 m, max 1,551 m sur 24 contrôles (garde-fou
  établi : 2 m). Axe régional BDTRE : médiane 2,708 m, P90 6,555 m, max 7,801 m sur 151 sondes.
- Argentera : translation (−63,785794 ; +377,173932) m contre (−63,782 ; +377,170) au 22/11 —
  3,8 mm en X, 3,9 mm en Z. RMS 0,254 m, max 0,702 m sur 25 contrôles. Axe régional :
  médiane 1,778 m, P90 2,597 m, max 3,885 m sur 186 sondes.

Effet visible dans les fichiers gelés : les origines `x`/`z` des bâtiments et leurs contours
`cm` ont bougé d'au plus 1 cm (arrondi au centimètre) ; la géométrie monde reste à 2 cm près
identique. C'est ce recadrage au centimètre qui a exposé la fragilité de la suite
`pietraporzio-bdtre` (§9.1).

Les documents de provenance `docs/references/larche-vinadio-2026/PIETRAPORZIO-BDTRE.md` et
`ARGENTERA-BDTRE.md` portaient les translations du 22/11 ; ils ne sont pas dans le périmètre
propriétaire de ce lot et restent en l'état. Leurs valeurs sont exactes à au plus 4,1 mm près
de l'état actuel ; son propriétaire pourra les mettre à jour depuis cette section.

## 6. Scan des autres sites dérivés du même profil — verdicts mesurés

Tous mesurés sur le terrain réellement joué du commit (scripts et sorties : `mesures/`).

- **Premier rang de Pietraporzio** (`pietraporzioData`, 8 bâtiments, ancrage runtime) :
  **bon**. Posés via `terrain.sol` au rendu (`src/pietraporzio.js`, `poser`) : pied enterré
  de 0,45 m mesuré aux 8 bâtiments (minima d'emprise 347,86–358,84 m monde). Rien de gelé,
  donc rien de dérivé : confirmé conforme au §10 du rapport vinadio.
- **Bersezio, Pontebernardo, Sambuco, Pianche** (maisons synthétiques, 5 par village en
  qualité haute) : **bons**. Aucune hauteur gelée : `my = terr.sol(mx, mz)` au rendu
  (`src/larche-vinadio-decor.js`). Mesure : 20 maisons, pied enterré de exactement 2,40 m
  partout (mur de hauteur h + 2,4 m centré sur `my`).
- **Observation (hors lot, code en lecture seule)** — clochers de Bersezio et Sambuco :
  ancrés au `sol` de leur centre, pas au minimum de leur pourtour. Mesure sur 16 points du
  bord (rayon 0,75 m) : jour de 0,051 m à Bersezio (5382,11 ; 5185,44) et 0,424 m à Sambuco
  (13945,54 ; 10680,38) — le bord aval du cylindre peut se détacher du sol jusqu'à 42 cm sur ce
  dernier. Ce n'est pas une dérive du profil ancien (ancrage runtime, terrain actuel) et
  c'est antérieur à ce lot ; la correction serait d'enterrer la base au minimum du pourtour
  (comme les maisons, 2,4 m) dans `src/larche-vinadio-decor.js` — fichier non propriétaire,
  **décrit, non fait**.
- **Place de Vinadio** (`src/vinadio-place-data.js`, gelé le 9/12 par le lot vinadio-place) :
  **bon**. 62 bâtiments : écart médian `solCm` contre terrain au plus 0,362 m (garde du lot : 0,5 m) ;
  52 sommets de dalles (place et parkings) : écart au plus 0,005 m (garde : 0,3 m). La garde
  anti-dérive propre au lot (`verifications/vinadio-place.test.mjs`, test « ancrage sur le
  terrain réellement joué ») est verte. Ces données ont été générées le 9/12 sur le profil
  actuel : elles n'ont jamais porté le profil du 22/11.

Aucun autre jeu de données dérivé du profil du 22/11 n'a été trouvé : les seules hauteurs
gelées du domaine Larche/Vinadio sont `solCm` des îlots (corrigées ici), `yCm`/`solCm` de la
place de Vinadio (bons, gardés) et le profil de route lui-même (`src/larche-vinadio-data.js`,
source de vérité du terrain, pas dérivé).

## 7. Provenance conservée

- Licences inchangées et rappelées dans les en-têtes des fichiers gelés : géométrie BDTRE de
  Regione Piemonte / CSI Piemonte / ARPA Piemonte, **CC BY 4.0** ; contrôles d'alignement OSM
  (**ODbL 1.0**) via `docs/references/larche-vinadio-2026/trace-l1.json`.
- Sources versionnées **non modifiées** (vérifié par `git status` sur `docs/references/`) ;
  SHA-256 constatés ce jour :
  - `sources/bdtre-pietraporzio.json` : `4a4b1532fe298926210e01152428d6a06b32d19f6cf6dff163bed00f01f7a3cb`
  - `sources/bdtre-argentera.json` : `2984f0740d1145f9a364cc2437c51c129c29515d43b5df8386`
  - `trace-l1.json` : `c319fddb6b84d94d3e0baca302cafdd390c60f476bd70aeb22323adc6c17098b`
  (les SHA-256 des réponses WFS complètes restent consignés dans les fiches
  `PIETRAPORZIO-BDTRE.md` / `ARGENTERA-BDTRE.md`, inchangées).
- Format gelé conservé : mêmes en-têtes commentaires, mêmes clés (`id`, `volume`, `usage`,
  `h`, `s`, `axe`, `x`, `z`, `cm`, `tri`, `solCm`, `versRue` pour Argentera), mêmes
  origines de lot au centimètre, triangulations conservées.
- Aucun appel réseau au runtime : les données régénérées sont des constantes procédurales ;
  la relance de l'outil est hors ligne (sources versionnées).

## 8. Physique : aucun solide ajouté

- Aucun `marquerSolide` ajouté ni retouché : le marquage existant des bâti (`bati-bdtre`)
  vient du rendu (`src/pietraporzio.js`, `src/decor.js`), fichiers en lecture seule, inchangés.
- La physique `p62` reste scellée : ce lot ne change ni conduite, ni collisions, ni
  empreintes de circuits. Les îlots portaient déjà leurs solides (comportement antérieur au
  22/11) ; leurs maillages suivent les `solCm` corrigés — c'est la correction elle-même, pas
  un ajout.
- Vérifié : aucune suite ne hashe les solides des îlots (ni `stura-ilot-*`, ni `bati-bdtre`,
  ni `argenteraBdtre` hors des deux fichiers de données) ; les témoins PhysX existants
  (`determinisme-p62.json`, `replay-physx-*`) couvrent les circuits via `B.circuit.creer`,
  pas la scène Larche. Le lot physique en cours (p63) pourra qualifier les collisions des
  îlots réancrés sur les mêmes emprises (`tri` des données).

## 9. Suites ciblées — résultats réels

Commandées une par une sur la branche, ce 9 décembre (pas de suite complète) :

| Suite | Résultat |
|---|---|
| `verifications/larche-ilots-ancrage.test.mjs` (nouvelle) | **3 pass, 0 fail** |
| `verifications/larche-arrivee-place.test.mjs` | 4 pass, 0 fail |
| `verifications/larche-coniferes-alpins.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-corridor-herbier.test.mjs` | 1 pass, 0 fail |
| `verifications/larche-maisons-stura.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-vinadio-sources.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-chaussee-terrain.test.mjs` | 3 pass, 0 fail |
| `verifications/parcours-ouvert.test.mjs` | 8 pass, 0 fail |
| `verifications/vinadio-place.test.mjs` | 7 pass, 0 fail |
| `verifications/pietraporzio-bdtre.test.mjs` (hors liste exigée, jouée en plus) | **3 pass, 1 fail — voir ci-dessous** |

`node --check` : OK sur `src/pietraporzio-data.js`, `src/argentera-data.js` et la nouvelle
suite. Générateur : `--check` OK sur les deux villages (reproductible).

### 9.1 Le test rouge de `pietraporzio-bdtre` — diagnostic honnête

Le test « PhysX WASM touche les façades et les toits triangulés » échoue après la
régénération (il passait avec les données du 22/11). Diagnostic complet, fait ce jour :

- Cause : le test choisit « le premier triangle à normale orientée vers le haut »
  (`find(t=>t[3][1]>.2)`) de la couverture du bâtiment `11e7beea` et lance son raycast depuis
  le centroïde des sommets de ce triangle. Après le recadrage au centimètre (§5), la coupe
  du faîtage par le rendu produit une **arête dégénérée** en tête de liste : deux sommets à
  7 cm l'un de l'autre, normale orientée par bruit numérique. Le centroïde des sommets d'une
  telle aiguille tombe hors du triangle : le raycast vertical ne touche rien (`top.hit` faux).
- Preuve que les données sont bonnes : une variante diagnostique du test (sélection du
  triangle levant **de plus grande aire**, centroïde strictement intérieur, tolérance portée
  à 8 cm) passe **4/4** avec les données régénérées — les 24 solides sont installés, les
  raycasts touchent façades et toits, et le contrôle « une voiture passe sur chaque bord de
  la SS21 » (inchangé) reste vert.
- Ce fichier n'est pas dans le périmètre propriétaire de ce lot (la liste couvre
  `verifications/larche*`, `vinadio*`, `maisons-stura`, `chaussee-terrain` et les nouveaux
  tests) et il n'était pas dans la liste des suites ciblées exigées : **la suite est restée
  en l'état, rouge pour cette cause documentée**.
- Correction minimale décrite (non appliquée, pour son propriétaire) : dans ce test, remplacer
  la sélection `find(t=>t[3][1]>.2)` par la sélection du triangle levant de plus grande aire
  (aire au sens du plan horizontal ou vraie aire, l'ordre importe peu), en conservant le même
  raycast et la même tolérance — ou, si la tolérance de 3 cm devient trop juste pour le
  triangle choisi, la porter à 8 cm comme dans la variante diagnostique. Le défaut sous-jacent
  (arête dégénérée possible dans la coupe du faîtage de `src/pietraporzio.js`) est visuellement
  négligeable (quelques centimètres carrés) mais mériterait un garde de triangulation dans le
  rendu — fichier en lecture seule pour ce lot, **décrit, non fait**.

### 9.2 La nouvelle garde `larche-ilots-ancrage`

Trois tests, sur le modèle de la garde du lot vinadio-place :

1. les données des îlots existent (couronne de Pietraporzio et bâti d'Argentera non vides) ;
2. les médianes gelées (`solCm[1]`, recalculée avec le même échantillonnage que l'outil :
   sommets) restent à moins de 0,5 m du terrain joué — c'est la détection de dérive ;
3. critère double des soutènements : pied (`solCm[0]/100 − 0,45`) enterré d'au moins 0,39 m
   sous le point de terrain le plus bas de l'emprise (sommets, milieux d'arêtes, centroïdes) —
   c'est la détection de flottement.

Elle échouera (et demandera de relancer `tools/preparer-pietraporzio.py`) si le relief joué
change de nouveau, comme celui du 28/11 l'avait fait pour les données du 22/11.

## 10. Limites assumées

- Pas de capture 3D depuis cet environnement : l'ancrage est prouvé par les mesures
  (`mesures/`) et les suites, pas par l'image.
- L'îlot `70a23f5f` est perdu du décor (garde-fou façade sur le vrai terrain). Si David veut
  le revoir, il faudra soit l'ancrer sur un terrain plat voisin (choix de place, hors lot),
  soit abaisser le seuil de l'outil en assumant une façade de 4 m sous un bâti de 6 m.
- Les clochers de Bersezio et Sambuco gardent leur jour de bord mesuré (§6) : observation
  transmise, code non propriétaire.
- Les fiches `PIETRAPORZIO-BDTRE.md` / `ARGENTERA-BDTRE.md` portent encore les translations
  du 22/11 (écart ≤ 4,1 mm) : documents non propriétaires, §5 les documente.
- La suite `pietraporzio-bdtre` reste rouge pour la cause documentée §9.1 ; elle attend son
  propriétaire (ou une décision de David d'étendre le périmètre de ce lot).
- La version du runtime n'a pas été montée ni la page reconstruite (aucun artefact de build
  committé ; `construire.py` non lancé).