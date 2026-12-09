# Lot vinadio-aiguilles — garde de triangulation du faîtage à Vinadio (bâti SS21 et église)

9 décembre 2026, branche `agent/vinadio-aiguilles-20261209`, base `b4245d59` (runtime 0.2.453,
physique p64 scellée ; lots vinadio-place, larche-ilotfix et larche-fins fusionnés). Un
correctif de rendu et le scan des autres coupes de bâtiments du dépôt. Aucun changement de
physique, aucun solide PhysX ajouté, aucune donnée gelée modifiée.

## 1. Périmètre et méthode

- Fichiers propriétaires : `src/vinadio-place.js`, la nouvelle suite
  `verifications/vinadio-faitage.test.mjs`, ce rapport et `mesures/`. Tout le reste en lecture
  seule : `src/pietraporzio.js` (la garde du lot larche-fins, lue comme modèle),
  `src/larche-vinadio-decor.js` (référence), `src/vinadio-place-data.js` (gelé, intact).
- Poses fixes sur terrain plat (`terrain.sol = () => 100`), même méthode que le scan du lot
  larche-fins et `verifications/pietraporzio-bdtre.test.mjs` : les maillages et les poses p/s
  ne dépendent pas du relief, la comparaison avant/après se fait aux mêmes poses. Déterministe,
  graine 210, aucun `Math.random`.
- Scripts et sorties : `mesures/aiguilles-vinadio.mjs` (scan des maillages de Vinadio, modèle
  de `mesures/aiguilles-faitage.mjs` du lot larche-fins) et `mesures/comparer-vinadio.mjs`
  (comparaison de maillages, modèle de `comparer-faitage.mjs`). Les déchargés triangle par
  triangle (2 × 1,3 Mo) se régénèrent avec `VINADIO_COMPLET=1 node
  mesures/aiguilles-vinadio.mjs <sortie>` et se relisent avec le comparateur ; les JSON
  committés sont allégés (résumé par maillage) plus le résultat de la comparaison
  (`comparaison.json`).

## 2. La garde (`src/vinadio-place.js`, `batimentLocal`)

Défaut (rapport larche-ilotfix §9.1) : la coupe du faîtage pose un point d'intersection
(`interp`) à quelques dixièmes de millimètre jusqu'à plusieurs centimètres d'un sommet du
contour ; les triangles du ventil des pans et des quads de pignons qui l'utilisent sont des
aiguilles dont la normale est fixée par le bruit numérique. `batimentLocal` reprend la même
coupe que `src/pietraporzio.js` (mêmes `interp`, mêmes ventil et quads) — le scan du lot
larche-fins §6 y mesurait 58 triangles sous 5 mm dont 30 sous 2 mm, « décrit, non fait » car
fichier non propriétaire de ce lot.

Correctif : la garde `aiguille` de `src/pietraporzio.js` (lot larche-fins, fusionné) est
reprise à l'identique dans `batimentLocal` — mêmes constantes, même logique déterministe
(arithmétique pure sur données gelées), même contrat : toute aiguille de hauteur
2·aire/plus grande arête < 2 mm, mesurée en mètres monde (largeur × montee × profondeur),
n'est pas émise ; pans et pignons seulement, les murs (sans coupe) ne sont pas gardés ; pas
de fusion de sommets. `batimentLocal` est la seule coupe de faîtage du fichier : elle couvre
le bâti SS21 (`construireIlots`) et l'église San Fiorenzo (`construireEglise`), y compris la
partie corps. Aucun solide PhysX ajouté (`vinadio-place.js` n'en pose aucun — ce décor est
hors collisions) ; la physique p64 est scellée.

## 3. Mesures avant/après

Scan des 45 formes de Vinadio posées (4 194 triangles avant, 4 152 après) :

| Famille | Aiguilles < 5 mm avant | dont < 2 mm avant | < 5 mm après | dont < 2 mm après |
|---|---|---|---|---|
| îlots bâti SS21 — façades | 24 | 14 | 0 | 0 |
| îlots bâti SS21 — toits | 23 | 10 | 13 | 0 |
| église — corps | 2 | 1 | 0 | 0 |
| église — toiture | 5 | 2 | 3 | 0 |
| fort | 4 | 3 | 4 | 3 |
| **total** | **58** | **30** | **20** | **3** |

L'avant reproduit exactement le comptage du rapport larche-fins §6 (24 façades, 23 toits,
2 corps, 5 toiture, 4 fort sous 5 mm ; 30 sous 2 mm).

**Les 30 aiguilles < 2 mm du rapport larche-fins §6 : 27 supprimées** (14 façades + 10 toits
des îlots, 1 corps + 2 toiture de l'église), vérifié triangle par triangle (toute aiguille
sous 2 mm de l'avant dans une famille gardée a disparu — `comparaison.json`, problème 0).
**Les 3 restantes sont les triangles gelés du fort** (§4), pas une coupe de faîtage.

Comparaison de maillages aux mêmes poses (`mesures/comparer-vinadio.mjs`,
`avant-complet.json` / `apres-complet.json`, résultat committé `comparaison.json`) :

- poses identiques d'une exécution à l'autre (forme, p, s) ;
- 42 triangles supprimés (38 `vinadio-ilot-`, 4 `vinadio-eglise-`), tous dans les familles
  gardées ; 0 triangle ajouté, 0 triangle déplacé (les conservés sont identiques sommet par
  sommet) ;
- boîtes englobantes par maillage : écart 0 ;
- **12 pans supprimés** (9 `vinadio-ilot-318-toits`, 1 `vinadio-ilot-319-toits`, 2
  `vinadio-eglise-toit`) : hauteur maximale 1,74 mm à l'échelle de pose — la garde mesure à
  la même échelle (rive + montee) pour les pans. Fentes réelles mais invisibles : silhouette
  ≤ 2 mm (1,74 mm au pire) ;
- **30 pignons supprimés** (12 `vinadio-ilot-318-facades`, 4 `…-319-`, 2 `…-321-`, 6
  `…-323-`, 4 `…-324-`, 2 `vinadio-eglise-corps`) : 15 mesurent < 2 mm à l'échelle de pose —
  ce sont exactement les 15 aiguilles de façades < 2 mm de larche-fins §6 ; les 15 autres
  mesurent 2,13 à 11,82 mm à l'échelle de pose. Écart d'échelle documenté : Vinadio pose les
  pignons étirés dans la bande des murs (base → rive) alors que Pietraporzio les pose à
  l'échelle de la montee ; la garde (contrat larche-fins) mesure à l'échelle locale
  (largeur × montee × profondeur) et les classe toutes sous 2 mm. Ces triangles sont
  coplanaires aux quads des murs du même maillage et contenus dans leur emprise : la paroi
  derrière les recouvre entièrement, la surface rendue ne change pas — **variation de
  silhouette nulle**, vérifiée numériquement (30/30 couverts : les 3 sommets et le centroïde
  de chaque triangle supprimé sont dans un triangle conservé coplanaire du même maillage,
  barycentriques ≥ −10⁻⁶) ;
- après : plus aucune aiguille sous 2 mm dans les familles gardées — hauteur minimale mesurée
  2,09 mm (contre 0,12 mm avant), la suite teste le seuil 1,9 mm ; les 3 aiguilles sous 2 mm
  restantes sont toutes les triangulations gelées du fort.

**Verdict silhouette : le changé visible est ≤ 2 mm — en réalité 0 mm sur les façades
(pignons recouverts par les murs coplanaires) et ≤ 1,74 mm sur les toitures (fentes
invisibles).** La comparaison est faite par maillages, pas par l'œil.

## 4. Scan des autres coupes de bâtiments (mission, point 3)

- `src/vinadio-place.js` : `batimentLocal` est la **seule** coupe de faîtage du fichier —
  gardée par le présent lot.
  - **Fort** (Forte Albertino) : pas de coupe — le plat supérieur est fait des triangles
    gelés `f.tri` drapés à la hauteur, les murs sont des quads. Les 3 aiguilles < 2 mm
    restantes
    (0,48 ; 0,94 ; 1,66 mm ; arêtes minimales 0,89 à 1,05 m) viennent de cette triangulation
    gelée (`src/vinadio-place-data.js`, lecture seule). Pas de PhysX sur ce décor ; filtrer
    ces triangles laisserait des fentes en amande de quelques cm² sur un sommet de pierre et
    toucherait l'interprétation des données gelées — **décrit, non fait**, conformément à la
    correction minimale prescrite par larche-fins §6 (garde sur `batimentLocal` et
    `construireEglise` seulement, « aucune donnée gelée n'aurait à changer »).
  - **Dalles** (place Vittorio Veneto et les 3 parkings) : triangles gelés drapés, pas de
    coupe — 0 aiguille < 5 mm au scan.
  - **Guglia du campanile** (pyramide faite main dans `construireEglise`) et **lampadaires**
    (boîtes) : 0 aiguille.
- `src/larche-vinadio-decor.js` (lecture seule) : **aucune coupe de faîtage** — les charpentes
  des maisons stura sont des quads fixes du cube unité (`formesMaisons` : pans, tranches,
  dessous, bouts, chants — pas d'`interp`, 0 aiguille au scan larche-fins), le toit du hameau
  est une primitive `bevel` (ligne 873), les clochers sont des cylindres, la borne du col une
  boîte. **Aucune garde n'y est nécessaire** : rien à corriger, aucun hook à décrire.
- `src/pietraporzio.js` (lecture seule, modèle) : déjà gardé par le lot larche-fins (fusionné).
- Hors périmètre, vérifié quand même : `src/baikal.js` (hameaux du Baïkal) — que des boîtes,
  pas de coupe.
- **Conclusion du scan : la classe « coupe de faîtage » n'existe que dans `src/pietraporzio.js`
  et `src/vinadio-place.js` dans tout le dépôt ; les deux sont maintenant gardées** (2 mm,
  mètres monde, pans et pignons). Toute coupe de faîtage future devra porter la même garde.

## 5. Physique, données, builds

- Aucun solide PhysX ajouté ni retiré ; `vinadio-place.js` n'en pose aucun (décor hors
  collisions, `marquerSolide` absent du fichier). Physique p64 non touchée : aucune suite
  d'empreintes de circuits concernée (les 12 suites ciblées sont vertes).
- Aucune donnée gelée modifiée : `src/vinadio-place-data.js` intact (`git status` vérifié) ;
  aucun régénérateur relancé.
- `construire.py` non lancé ; aucun artefact de build committé ; la version du dépôt reste
  0.2.453.

## 6. Suites ciblées — résultats réels (9 décembre, branche du lot)

| Suite | Résultat |
|---|---|
| `verifications/vinadio-faitage.test.mjs` (nouvelle) | **2 pass, 0 fail** |
| `verifications/vinadio-place.test.mjs` (les 7 contrôles) | **7 pass, 0 fail** |
| `verifications/larche-arrivee-place.test.mjs` | 4 pass, 0 fail |
| `verifications/larche-chaussee-terrain.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-clochers.test.mjs` | 4 pass, 0 fail |
| `verifications/larche-coniferes-alpins.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-corridor-herbier.test.mjs` | 1 pass, 0 fail |
| `verifications/larche-faitage.test.mjs` | 2 pass, 0 fail |
| `verifications/larche-ilots-ancrage.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-maisons-stura.test.mjs` | 3 pass, 0 fail |
| `verifications/larche-vinadio-sources.test.mjs` | 3 pass, 0 fail |
| `verifications/parcours-ouvert.test.mjs` | 8 pass, 0 fail |

`node --check` : OK sur `src/vinadio-place.js`, la nouvelle suite et les deux scripts de
`mesures/`. Suite complète non lancée (consigne du lot) ; aucune relance sous charge
nécessaire (tout est vert à la première passe, seuils non assouplis).

## 7. Limites assumées

- Les 3 aiguilles < 2 mm du fort restent (§4) : triangulation gelée, pas de coupe de faîtage ;
  les corriger imposerait de filtrer des données gelées au rendu — décision séparée.
- 16 aiguilles entre 2 et 5 mm restent dans les familles gardées (13 toits, 3 toiture de
  l'église) : le contrat ne supprime que les < 2 mm, comme dans le lot larche-fins.
- Échelle des pignons (§3) : l'affirmation « 0 mm » sur les façades repose sur la couverture
  numérique par les murs coplanaires (30/30 vérifiés), pas sur le critère < 2 mm à l'échelle
  de pose — le contrat de garde (échelle de la montee, celui de Pietraporzio) est inchangé.
  Vouloir une garde à l'échelle de pose pour les pignons de Vinadio serait un changement de
  contrat à demander à David.
- Pas de capture 3D : preuve par comparaison de maillages ; les aiguilles corrigées sont
  invisibles par construction (même raison que larche-fins §9).
- Version du runtime non montée, page non reconstruite dans le dépôt (§5) ; l'intégration
  montera la version et reconstruira.