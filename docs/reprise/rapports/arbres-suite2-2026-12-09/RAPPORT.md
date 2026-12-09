# Lot arbres-suite2 — mélèze au baïkal, palmiers au corail, atlas cuit décorrélé — 9 décembre 2026

Agent parallèle `arbres-suite2`, branche `agent/arbres-suite2-20261209`, base main `ce5e6110`
(runtime 0.2.451 en production ; le lot T4 bouleau + teinte par sujet vient d'être fusionné).
Mandat : les deux manques notés par le lot T4 (corail sans palmiers, baikal sans mélèze) et la
répétition texture de l'atlas des imposteurs cuits en forêt dense à mi-distance, sans régression GPU.

Ce rapport est tenu à jour : ce qui est prouvé, ce qui ne l'est pas, ce qui reste.

## 1. État des lieux vérifié avant de coder

- **Corail** : le thème `corail` n'est pas un circuit du catalogue — c'est le tronçon
  **Baie-du-Corail** de « karst-et-lagon » (Boucle des Eaux Dormantes), plus la fenêtre de la
  Route sans fin (groupe plage). Avant le lot, ses parcelles forestières plantaient du feuillu
  9 m (`MILIEUX.corail=[0,9]`). Les palmiers à folioles et le sous-bois tropical de 0.2.406
  existent bien, mais uniquement dans le **décor de l'ovale** (`src/ovale-forges-decor.js` :
  tribunes et bosquets de l'Autodrome des Alizés) — jamais dans les parcelles. Les formes
  `palmierFormes()` étaient privées au module.
- **Baïkal** : le thème `baikal` est porté par le **Circuit de la Glace Vive** (`baikal`,
  graine 179). Le mélèze caduc existe en géométrie depuis la Stura (`src/coniferes-alpins.js`,
  quatre détails proche/moyen/léger/loin, trois variantes, squelette nu compris) mais le
  pipeline des parcelles (`src/forets.js`) ne savait planter que les quatre essences botaniques ;
  le baïkal recevait du sapin (`MILIEUX.baikal=[2,11]`). La Passe du Beau Temps est le thème
  `fjord` (épicéa, conforme) — rien à y changer.
- **Atlas cuit (lot T3, réserve du rapport t4-arbres)** : le décalage par arbre existait déjà
  (séisme de feuilles, teinte élargie et écart de teinte par canal du lot T4) ; restait
  la répétition de la couronne cuite elle-même entre deux voisins de même variante.

## 2. Ce que fait ce lot

### 2.1 Palmiers au corail (thème `corail`, `MILIEUX.corail=[5,9]`)

- `src/ovale-forges-decor.js` : `palmes`, `stipe` et `arbuste` deviennent paramétriques
  (niveau de couronne 2 riche / 1 simple / 0 mince, variante de phase 0-2). **La variante 0 est
  identique au bit près à la géométrie qualifiée de l'ovale** (les six formes `alizes-*` sont
  comparées avant/après : hachage sha256 égal). Le module expose `palmierFormes()` (idempotent)
  et `palmierGeometrie()`, et déclenche l'enregistrement des formes de parcelle **au chargement**
  (voir §5, bug caught par les captures).
- `src/forets.js` : cinquième type de parcelle `palmier`. Formes dérivées des `alizes-*` :
  adulte proche (stipe riche × 9 % de largeur, couronne riche aplatie à 40 % et posée au sommet
  du fût), lisière (stipe simple + couronne simple), lointain (base de tronc commune + couronne
  mince 6 frondes), jeunesses (stipe simple / tige fine + couronne mince), silhouettes de glaces
  (fût haut et mince, grappes retombées dans le haut). Trois variantes de phase réelles.
- **Sous-bois tropical** : quatre arbustes `alizes-arbuste` par cellule de palmier, au seul
  premier plan (chemin lointain, ombres et glaces gardent leur budget).
- Persistant : jamais nu en hiver (le thème corail suit le profil « côte », sans neige).

### 2.2 Mélèze au baïkal (thème `baikal`, `MILIEUX.baikal=[4,11]`)

- Sixième type de parcelle `meleze`, sources de `src/coniferes-alpins.js` (aucune géométrie
  dupliquée) : lisière = la couronne lointaine alpine entière (440 lames), lointain = 40 lames
  échantillonnées (98 faces avec le bois, même emprise que les autres essences), adultes
  proches = les détails alpins moyen (ou léger au palier économique), jeunesses = port conique
  serré à éventails d'aiguilles fines (branche `meleze` de `jeune()`), bois lisiere = le bois
  alpin d'un segment, silhouettes de glaces coniques.
- **Caduc au sens des saisons** : `feuillage-caduque` (automne orangé du profil baïkal, qui a
  déjà `feuilles`), **nu en hiver** comme le bouleau et le feuillu (`nu` pour le type 4).
  C'est le mélèze que 0.2.406 appelait de vœux pour le baïkal ; la Stura (`larche`) conserve
  ses résineux alpins décor existants, inchangés.
- Aucun volume de collision touché : les parcelles ne portent aucun solide (§4).

### 2.3 Répétition de l'atlas cuit (`src/forets-octa.js`, réserve T3)

Trois leviers sans géométrie ni couche ajoutée, sur les scènes existantes :

1. **Rotation par instance de la lecture de l'atlas** autour de l'axe du billboard : angle tiré
   de la même graine de position que le séisme de feuilles (statique par arbre, donc sans
   scintillement). Le quadrilatère, la position monde, le balancement et les compteurs sont en
   place ; seule la lecture tourne, le recalage par profondeur suit. Deux voisins de même
   variante ne montrent plus la même couronne cuite, silhouette comprise.
2. **Marbrure par arbre** : bruit basse fréquence (une octave sous le séisme, phase décalée)
   de la graine de position, amplitude ±8 % multiplicative de moyenne nulle sur la couleur de
   base — casse les taches uniformes entre voisins sans dériver la luminance moyenne.
3. **Couches d'atlas fusionnées pour mélèze et palmier** : une seule couche par variante au
   lieu de deux, cuite depuis la forme « lisiere » la plus riche. Le baïkal passe de six
   couches à trois (mémoire d'atlas divisée par deux pour ce décor) ; les essences historiques
   gardent exactement leur mise en couche.

Plus de variantes profondes dans l'atlas (plusieurs houppiers cuits par essence) : **non fait**,
chaque couche supplémentaire coûte 3,5 Mio par atlas — le mandat exigeait « sans régression
mémoire » ; la rotation et la marbrure décorrent sans y toucher.

## 3. Budgets par palier des essences ajoutées (faces, cube unité)

| Essence | pousse | jeune | lisière (bois+feuilles) | lointain (bois+feuilles) | adulte proche |
|---|---|---|---|---|---|
| mélèze (v0) | 111 | 215 | 529 (89+440) | 98 (18+80) | alpin moyen 6 282 (1 002+5 280) / léger 2 377 |
| palmier (v0) | 84 (12+72) | 144 (72+72) | 424 (72+352) | 90 (18+72) | 1 732 (280+1 452) |

Les jeunesses restent sous le plafond de 250 faces des autres essences, le lointain sous 100,
la lisière entre quatre fois le lointain et le tiers du modèle adulte — mêmes règles que le lot T4. Géométrie finie,
normales unitaires, cube tenu dans la tolérance historique du dépôt (les jeunes plants
débordaient déjà de 0,001 à 0,05 sur main avant ce lot ; mélèze et palmier y restent, adultes
strictement dans le cube). Hasard mulberry32/bruit de valeur à graine, comme le reste du
pipeline ; les semis, répartitions et teintes par sujet sont ceux du lot T4, inchangés.

## 4. Preuves de non-régression

### 4.1 Géométrie PhysX et peuplements (`compter-forets`, sources, qualité high, été)

`node tools/qualification/compter-forets.mjs sources high --physique`, avant (base `ce5e6110`)
et après (build final) : `preuves/compter-forets-avant.json`, `preuves/compter-forets-apres.json`.
Les empreintes `statiques`/`terrain`/`mobiles` sont **identiques sur les onze scènes** (dix du
catalogue plus la Route sans fin) et les comptages parcelles/adultes/jeunes ne bougent pas :
seules les essences des parcelles du corail et du baïkal changent, aux mêmes positions.
`verifications/solides-physx-geometrie.test.mjs` : 54/54 vert (état final).

### 4.2 Captures à poses identiques (SwiftShader, 960×600, été, jour, Grand Huit)

Trois builds : témoin `d52c46aa…` (base `ce5e6110`), intermédiaire `956c1a9c…` (correctif
§5), final `8d03aaa1…` (état commité, corrections de commentaires seulement). Les deux
derniers rendent le Grand Huit **pixel identique** (0 pixel changé sur les trois poses,
`preuves/comparaison-builds-final.json`) : la campagne vegetation de l'intermédiaire se
transfère au final, et les compteurs du final sont ceux du témoin (§4.2-bis).

- `tools/qualification/lumiere-bords-captures.mjs … vegetation` : 21 poses lisière (105–165 m,
  modes octa/maillage/octa-sans-ombres × 7 écarts) ;
- `outils/captures-foret.mjs` (copie de l'outillage T4) : 3 poses forêt dense (140 m mi-distance,
  270 m lointain, 420 m survol à 24°).

Résultats (`outils/comparer-images.mjs`, enrichi du canal maximum ; JSON dans `preuves/`) :

| Mesure | Lisière (21 poses) | Dense (3 poses) |
|---|---|---|
| Triangles | identiques (Δ0 sur 21) | identiques (Δ0 sur 3) |
| Appels de dessin | identiques (Δ0) | identiques (Δ0) |
| Imposteurs T3 par pose | identiques | identiques (5 070 / 4 067 / 3 629) |
| Mémoire d'atlas | 21 233 664 octets, 6 couches — identiques | idem |
| Dérive de luminance moyenne | ≤ 0,0001/1 | ≤ 0,0001/1 |
| Pixels changés ≥ 1/255 | 3,6 % en moyenne | 5,4–7,8 % |
| Pixels ≥ 8/255 | — | 1,9–2,8 % |
| Histogramme des écarts | 64+ : ≈ 0,00 %, 32–63 : 0,1 % | idem, bord de silhouette |

Les grands écarts (canal max 81–103/255) portent les **bords de silhouette** : la couronne cuite
tourne, son contour alpha bouge de quelques pixels — c'est précisément la décorréloration
demandée ; l'analyse par histogramme montre que le reste de la couronne ne bouge que de 1 à 31/255.
Aucun pixel du ciel ni du sol ne change (la luminance moyenne reste à 1e-4 près).

**4.2-bis** : compteurs du build final sur les trois poses denses — triangles 6 856 946 /
13 078 329 / 4 067 679, appels 1 181 / 1 377 / 1 529, atlas 21 233 664 octets et 6 couches :
égaux aux compteurs du témoin (mêmes nombres que dans `comparaison-foret-dense-final.json`).

### 4.3 Les nouvelles essences en circuit (captures ancrées sur les lots)

`outils/captures-essences.mjs` (nouveau) : poses 140/270/420 m ancrées sur le lot du thème
demandé. Karst-et-lagon (tronçon corail) : avant, parcelles de feuillu (6 couches d'atlas) ;
après, **parcelles de palmiers** (sujet `typeForet: 5` relevé en page), atlas du décor à
**9 couches / 31 850 496 octets** = feuillu de Brume-de-Jade (6) + palmier fusionné (3).
Baïkal : voir §4.4. Ces poses ne sont pas des paires avant/après comparables (les lots
ancrés changent d'essence et de position) ; ce sont des captures de présence, chiffrées par
`compter-forets` et les suites Node.

### 4.4 Mémoire d'atlas par décor (mesure en page, observer des captures)

| Décor | Avant | Après |
|---|---|---|
| Grand Huit (forêt) | 6 couches, 21 233 664 o | identique |
| karst-et-lagon (asie + corail) | 6 couches, 21 233 664 o | 9 couches, 31 850 496 o (+10,6 Mio : les 3 couches palmier, essence ajoutée à une scène qui n'en avait qu'une) |
| baikal (glace vive) | 6 couches, 21 233 664 o | **3 couches, 10 616 832 o (−10,6 Mio)** : le sapin cède sa place au mélèze, dont les couches sont fusionnées |

Les rayons d'imposteurs du baïkal passent de [0,574…0,599] (sapin) à [0,662, 0,658, 0,63]
(mélèze) : la couronne alpine remplit davantage le cube unité ; les quadrilatères cuits suivent
la couronne cuite. Triangles et appels de dessin du baïkal : 2 553 614 → 2 566 071 (+0,5 %) et
1 068 → 1 125 (+5 %) à la pose mi-distance — ce ne sont pas des paires à poses identiques
(essence changée), et la non-régression stricte du shader se prouve sur le Grand Huit (§4.2).

## 5. Le bug que les captures ont attrapé (consigne « honnêteté totale »)

La première version enregistrait les formes `futaie-palmier-*` **différent** (au premier
`construireEtapes`). En page, l'index GPU des formes est figé à `FRender.create` : la course
sur karst-et-lagon levait `Forme WebGPU inconnue : futaie-palmier-0-lisiere-bois`
(`webgpu-renderer.js:325`), attrapé par la campagne de captures corail. Correction :
`ovale-forges-decor.js` déclenche l'enregistrement **à son chargement** (il se charge avant
`FRender.create`, dans la page comme dans le flux worker de la Route sans fin, dont la liste
de modules contient déjà les deux fichiers dans le bon ordre) ; `construireEtapes` le
rappelera par sécurité (idempotent). Coût accessoire assumé : les formes palmier entrent dans
l'index GPU de toutes les scènes (quelques milliers de faces de buffers, jamais soumises sans parcelle de
palmier) — sur le Grand Huit, rendu prouvé pixel identique (§4.2).

## 6. Suites ciblées (Node, sans dépendance), état final du code

| Suite | Résultat |
|---|---|
| `verifications/arbres-corail-baikal.test.mjs` (nouvelle) | 9 contrôles verts |
| `verifications/forets-parcelles.test.mjs` | verte |
| `verifications/forets-octa-matieres.test.mjs`, `forets-octa-transition.test.mjs` | vertes |
| `verifications/botanique.test.mjs` (9), `botanique-bouleau.test.mjs` (10), `botanique-couronne.test.mjs` | vertes |
| `verifications/arbres-lots.test.mjs` (13), `arbres-feuilles-integration.test.mjs` (6) | vertes |
| `verifications/pacifique.test.mjs` (11), `vent-arbres-marseille.test.mjs` | vertes |
| `verifications/baikal-decor.test.mjs` (8) | vert |
| `verifications/solides-physx-geometrie.test.mjs` (54) | vert |

La suite complète (295) n'a pas été lancée, conformément à la consigne (machine chargée par
les agents parallèles, load average 17–27). Aucun seuil n'a été contourné ni assoupli :
les suites chronométrées hors liste (`decor`, `nappes-decor`) n'ont pas été lancées.

## 7. Limites honnêtes

- **SwiftShader uniquement** : aucune mesure GPU matérielle ni FPS revendiqués. Les captures
  comparent des poses identiques entre deux builds ; les compteurs de triangles/appels/couches
  sont des compteurs du moteur, valides en rendu logiciel.
- **Jugement artistique à faire sur Mac** : la rotation déplace les contours de couronnes
  (canal max 103/255 sur les bords). En conditions réelles (contre-jour, crépuscule), l'éclairage
  des couronnes tournées doit être regardé en image ; les chiffres prouvent l'absence de dérive,
  pas la beauté.
- Le **miroir** (glaces) des parcelles de palmier ne porte pas le sous-bois (budget) ; les
  arbustes n'existent qu'au premier plan de la vue principale.
- La **répétition n'est pas supprimée, elle est décorrélée** : deux arbres très proches
  gardent la même couronne cuite sous rotation ; une variante d'atlas profonde reste un lot T3
  distinct à qualifier sur matériel (coût mémoire par couche : 3,5 Mio).
- Le palmier des parcelles du corail est un palmier « ovale » (mêmes formes) : pas d'espèce
  botanique distincte (cocotier, palmier-dattier…) — variétés par phase et par âge seulement.
- sous le thème corail, la Route sans fin (fenêtre plage) plante désormais aussi des palmiers :
  comptages et empreintes identiques (§4.1), non capturé en course.
- Les captures corail/baïkal ne sont pas des paires à poses identiques (§4.3) ; la preuve
  stricte avant/après porte sur le Grand Huit (shader) et sur PhysX/comptages (essences).

## 8. Hooooks (raccordements hors périmètre)

- **Aucun hookie nécessaire** : tout tient dans les fichiers propriété de l'agent
  (`src/forets.js`, `src/forets-octa.js`, `src/ovale-forges-decor.js`). Aucun nouveau module :
  la liste `MODULES` de `construire.py` et la liste du flux worker de `src/route-sans-fin-flux.js`
  sont inchangées et chargeaient déjà les deux modules dans le bon ordre.
- Signalé pour information : `src/coniferes-alpins.js` n'a pas eu besoin d'être modifié — son
  mélèze sert tel quel aux parcelles via `construire()`/`nom()` déjà exportés.

## 9. Fichiers modifiés

- `src/forets.js` (types mélèze et palmier, jeunesses, sous-bois, branches adultes, saisons),
  `src/forets-octa.js` (rotation + marbrure + couches fusionnées), `src/ovale-forges-decor.js`
  (géométrie paramétrique, exports, enregistrement au chargement).
- `verifications/arbres-corail-baikal.test.mjs` (nouvelle, 9 contrôles).
- `docs/reprise/rapports/arbres-suite2-2026-12-09/` : ce rapport, `outils/captures-essences.mjs`
  (nouveau), `outils/captures-foret.mjs` et `outils/comparer-images.mjs` (copie T4, comparateur
  enrichi du canal maximum), `preuves/` (JSON de comparaison, empreintes PhysX avant/après,
  PNG clés). Les séries brutes (24 + 6 + 9 poses par build) restent sur le disque de travail
  (`/tmp/opencode/captures-*`), non versionnées pour leur taille.