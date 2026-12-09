# Lot T4 « Les autres espèces, par biome » + « rideau vert aplati » — 9 décembre 2026

Agent parallèle `t4-arbres`, branche `agent/t4-arbres-20261209`, base main `56c2d0f1` (runtime 0.2.451 en
production). Mandat : inventaire des espèces par biome, ajout des espèces manquantes dans le style
procédural existant, et amélioration de la qualité perçue des houppiers mi-lointains et des imposteurs
T3 (réserve « rideau vert aplati » du rapport `spark-lumiere-bords-2026-12-05`), sans régression GPU.

Ce rapport est tenu à jour : ce qui est prouvé, ce qui ne l'est pas, ce qui reste.

## 1. Inventaire des espèces existantes (état au 9 décembre 2026, main 0.2.451)

### Modules d'espèces

| Module | Espèces | Usage |
|---|---|---|
| `src/botanique.js` | `feuillu`, `pin`, `conifere` — 3 variantes × 3 qualités (low/medium/high) × 2 distances (proche/loin), bois 26 + feuillage 27 | Arbres du décor (allées, isolés, plantations) et adultes/jeunes des parcelles forestières |
| `src/forets.js` | Les mêmes trois essences en parcelles : 128 sujets/triangle de plantation (5 dominants + 123 jeunes), modèles `futaie-*` (pousse, jeune, lisiere, loin), silhouettes de glaces | Parcelles forestières des 18 thèmes (`MILIEUX`) |
| `src/coniferes-alpins.js` | `meleze` (mélèze caduc) en 4 détails (proche/moyen/leger/loin) + `sapin` via botanique | Vallée de la Stura (Larche), résineux alpins du décor |
| `src/decor.js` (lecture seule) | Platanes de Marseille (Promenade du Prado), arbres de bord | Décor des circuits |
| `src/ovale-forges-decor.js` (lecture seule) | Palmiers de l'ovale | Décor de l'ovale |
| `src/bosquets.js` (lecture seule) | Bosquets « rond », « sapin », « lande » | Sous-bois et lisières |

### Thèmes/biomes des circuits et état avant le lot

| Thème | Circuits / tronçons | Espèce avant | Végétation réelle attendue | Verdict avant |
|---|---|---|---|---|
| `foret` | Grand Huit, Val-Brûlé | feuillu 11 m | chêne/hêtre | conforme |
| `pacifique` | Cap-Séquoia | conifère 18 m | séquoia/douglas | conforme |
| `cote`, `marseille` | Marseille, Port-Sable | pin 7–8 m | pin d'Alep + platanes (décor) | conforme |
| `asie` | Brume-de-Jade | feuillu 10 m | forêt karstique | conforme |
| `corail` | Baie-du-Corail | feuillu 9 m | tropical, palmiers | **manque** (voir §5) |
| `sierra` | Second Écho | pin 5 m | conifères de montagne secs | conforme |
| `fjord` | Fjord-d'Argent | conifère 10 m | épicéa de Norvège | conforme |
| `islande` | Lande-Noire, variante Route sans fin | feuillu 3,8 m | **bouleau nain** d'Islande | **manque comblé par ce lot** |
| `montagne`, `cimes`, `larche` | Aiglière, Larche | conifère 8–11 m + résineux alpins (Stura) | sapin/mélèze alpins | conforme |
| `baikal` | Glace Vive | conifère 11 m | **mélèze de Baïkal** | **manque partiel** (voir §5) |
| `ovale` | Ovale des forges | feuillu 8 m + palmiers (décor) | tropical | conforme |
| `ecosse` | variante Route sans fin | feuillu 5 m | **bouleau/bornage écossais** | **manque comblé par ce lot** |
| `carpates` | variante Route sans fin | conifère 12 m | épicéa des Carpates | conforme |
| `andes` | variante Route sans fin | feuillu 5 m | feuillus andins | conforme |
| `desert` | thème décor | pin 3,8 m | conifères clairsemés | conforme (peu d'arbres par nature) |

## 2. Ce que fait ce lot

### T4 — le bouleau, espèce des biomes islande et écosse

- `src/botanique.js` : quatrième essence `bouleau` (hors liste `ESSENCES` du décor, donc hors budget de
  l'installateur par défaut) : fût mince presque dressé, charpentières courtes et montantes, couronne
  ovale étroite, limbes ovales plus petits (facteur .80/.85), budgets allégés par qualité
  (low 1 658 / medium 6 534 / high 6 645 triangles proches par arbre, contre 15 466 au feuillu high) ;
  squelette hivernal `nomFormeNue`/`formeNue` paramétré par essence (défaut `feuillu`, comportement
  historique inchangé) ; `modeles` traite le bouleau comme caduc.
- `src/forets.js` : type 4 des parcelles (`TYPES`/`ESSENCES`), écorce claire `[.58,.56,.50]`, palette
  jaune-vert `[.185,.30,.095]`, épaisseur .74 ; `MILIEUX.islande` et `MILIEUX.ecosse` passent au type 3 ;
  jeunesses (`jeune`) à port étroit et montant ; caduc au sens des saisons (`feuillage-caduque`) et nu
  en hiver comme le feuillu ; enregistrement des formes botaniques low/medium par les parcelles seules.
- `src/forets-octa.js` : couche d'atlas T3 `futaie-bouleau-*` (imposteurs du bouleau cuits comme les
  autres essences).
- Aucun volume de collision touché : les parcelles ne portent aucun solide (« Aucun solide ne dépend du
  semis », `src/forets.js`) ; les empreintes PhysX sont mesurées identiques (§4).

### Rideau vert aplati — variation par arbre des houppiers

- `src/forets.js` : la teinte par sujet passe de `[.84,1.13]` à `[.72,1.25]` (moyenne inchangée, .985)
  et chaque sujet porte un écart de teinte par canal (rouge ±13 %, vert ±17 %, bleu ±11 %, moyenne
  exactement 1 par canal), appliqué de la même façon dans : le détail proche (feuillage/clair), le
  maillage mi-distance et lointain, le miroir (`lotMiroir`) et les imposteurs T3 (couleur d'instance →
  `v.pigment.rgb`). La luminance moyenne de la forêt ne dérive pas par construction ; les captures le
  confirment (§4).
- Shaders T3 inchangés : aucun coût GPU ajouté, aucun triangle ni appel de dessin ajouté. Le grain
  (« séisme de feuilles », 0.2.448) et la profondeur (recalage par profondeur, sommet de houppier,
  ombre cuite) restent ceux qualifiés alors ; ce lot ajoute la teinte et le contraste par arbre.
- Itération mesurée : une première amplitude (±5/7/4,5 %) ne rendait que 3/255 d'écart maximal entre
  les deux builds à poses identiques — trop peu pour séparer l'œil deux houppiers voisins. Les
  amplitudes ci-dessus sont le résultat de cette mesure.

## 3. Tests

Suites ciblées lancées (Node, sans dépendance), toutes vertes au dernier état du code :

| Suite | Résultat |
|---|---|
| `verifications/botanique-bouleau.test.mjs` (nouvelle) | 10 contrôles verts |
| `verifications/forets-parcelles.test.mjs` (étendue : 4 types, islande/écosse, nuances par sujet) | verte |
| `verifications/botanique.test.mjs`, `botanique-couronne.test.mjs` | vertes (9 et 2 contrôles) |
| `verifications/forets-octa-matieres.test.mjs`, `forets-octa-transition.test.mjs` | vertes |
| `verifications/arbres-lots.test.mjs` (13), `arbres-feuilles-integration.test.mjs` (6), `pacifique.test.mjs` (11), `vent-arbres-marseille.test.mjs` | vertes |
| `verifications/saisons-circuits.test.mjs`, `bords.test.mjs`, `nature-preparation.test.mjs`, `herbier-identite.test.mjs`, `herbier-saisons.test.mjs` | vertes |
| `verifications/decor.test.mjs` | rouge au premier passage (Haut-Col médiane 174,1 ms > 150, machine sous charge), **verte en relance** (129,2 ms) ; seuil inchangé |
| `verifications/nappes-decor.test.mjs` | rouge sous charge **aussi sur la base saine** : contrôle par `git stash` des modifications de ce lot, Val-Brûlé médiane 157,3 ms > 150 sans aucune modification — instabilité préexistante ; seuils jamais assouplis |
| `verifications/longues-ombres-photorealisme-budget.test.mjs` | verte |

La suite complète des 295 tests n'a pas été lancée (contention CPU avec les agents parallèles), conformément à la consigne.

## 4. Preuves de non-régression

### Géométrie PhysX et peuplements (compter-forets, sources, qualité high)

`node tools/qualification/compter-forets.mjs sources high --physique`, avant (base 56c2d0f1) et après :
les empreintes `statiques`/`terrain`/`mobiles` sont **identiques sur les onze circuits** (dix du catalogue
plus la Route sans fin), et les comptages de parcelles/adultes/jeunes ne bougent pas : les parcelles
forestières ne portent aucun solide. Le bouleau apparaît où attendu : nord-atlantique passe de
`{sapin: 7120, feuillu: 6569}` à `{sapin: 7120, bouleau: 6569}` (secteur islande), les autres circuits
sont inchangés. Preuves : `preuves/compter-forets-avant.json`, `preuves/compter-forets-apres.json`.

### Captures à poses identiques (SwiftShader, 960×600, été, jour, Grand Huit)

Deux campagnes, même outillage et mêmes poses pour les deux builds (témoin `af2110f0…` 0.2.451,
candidat `cffcfb0d…` 0.2.452 local) :

- `tools/qualification/lumiere-bords-captures.mjs … vegetation` : 21 poses (lisière à 105–165 m,
  modes octa/maillage/octa-sans-ombres-ferro × 7 écarts) ;
- `outils/captures-foret.mjs` (de ce dossier) : 3 poses forêt dense (140 m mi-distance, 270 m lointain,
  420 m survol à 24°).

Résultats mesurés (`outils/comparer-images.mjs`, JSON dans `preuves/`) :

- **Triangles et appels de dessin identiques sur les 24 images** des deux campagnes ; nombre d'imposteurs
  T3 identique par pose (5 070 / 4 067 / 3 629 aux trois poses denses). Aucune régression GPU possible
  par construction : shaders T3 inchangés, aucune géométrie ajoutée.
- **Dérive de luminance moyenne ≤ 0,0001/1 sur les 24 images** : l'écart de teinte par canal a bien une
  moyenne de 1, la luminance globale de la forêt ne bouge pas.
- Écart par pixel entre builds : 4,3 à 10,4 % de pixels changés d'au moins 1/255 ; maximum de canal
  7/255 en lisière, **11/255 au pose forêt dense mi-distance** (82 pixels ≥ 8/255, aucun ≥ 16).
  C'est le contraste entre houppiers voisins que ce lot ajoute.
- Itérations d'amplitude, mesurées puis gardées : ±5/7/4,5 % → maximum 3/255 ; ±10/13/9 % → 5/255 ;
  ±13/17/11 % avec teinte [.72,1.25] → 7/255 en lisière, 11/255 en dense. Au-delà, le risque de
  tachetures unnaturalées domine sans matériel pour juger : borne retenue, jugement artistique à faire
  sur Mac.
- Captures clés : `preuves/vegetation-0003-{avant,apres}.png` (octa, seuil de bascule),
  `preuves/vegetation-0010-{avant,apres}.png` (maillage, mi-distance),
  `preuves/dense-mi-{avant,apres}.png` (forêt dense à 140 m). Les séries brutes (42 + 6 PNG par build)
  restent sur le disque de travail, non versionnées pour leur taille.

Note d'outillage : sans serveur X, Chrome headless de `lumiere-bords-captures` échoue (« Missing X
server ») ; la campagne doit être préfixée par `xvfb-run -a`, comme l'indique l'en-tête de l'outil.

## 5. Manques par biome non comblés ici (hooooks et lots distincts)

- `corail` (Baie-du-Corail) : les palmiers existent dans `src/ovale-forges-decor.js` (lecture seule pour
  ce lot). Hookie : exposer les formes de palmier de l'ovale derrière un accès partagé
  (`B.ovaleForgesDecor.palmierFormes()` ou équivalent) pour que les parcelles de `corail` puissent les
  planter. Non fait ici : fichier hors périmètre.
- `baikal` : le mélèze de Baïkal existe en géométrie (`src/coniferes-alpins.js`, détail Stura) mais le
  pipeline des parcelles forestières (`src/forets.js`) ne sait pas custer un mélèze : il faudrait
  enregistrer des formes `futaie-meleze-*` à partir de `construire('proche'/'loin')` et ajouter une
  couche d'atlas T3. Lot distinct avec captures par circuit ; pas de hookie nécessaire, tout est dans
  mes fichiers, mais le volume dépasse le lot borné.
- `desert`/`sierra` : peu d'arbres par nature ; le pin clairsemé existant reste conforme.

## 6. Limites honnêtes

- Machine Spark chargée (load average jusqu'à 27 pendant le lot) : les seuils temps `decor` et
  `nappes-decor` ont roulé au premier passage ; `decor` est repassé vert en relance ; `nappes-decor`
  est resté rouge **aussi sur la base saine** (contrôle par `git stash` : Val-Brûlé 157,3 ms > 150 sans
  aucune modification de ce lot) — instabilité préexistante sous charge, seuils jamais assouplis.
- SwiftShader uniquement : aucune mesure GPU matérielle ni FPS revendiqués. Les captures comparent des
  poses identiques entre deux builds ; les triangles et appels de dessin relevés dans les rapports sont
  des compteurs du moteur, valides en rendu logiciel.
- La répétition texturale de l'atlas cuit (même houppier cuit par essence/variante) n'est pas traitée :
  le décalage par arbre existe déjà (séisme de feuilles, inversion de signe du bruit) et la teinte par
  arbre ajouté ici casse l'uniformité de masse ; une variante d'atlas profonde (plusieurs houppiers cuits
  par essence) reste un lot T3 distinct à qualifier sur matériel.
- Jugement visuel final (crépuscule, forêt dense) à faire sur Mac : les captures Spark servent de
  comparaison chiffrée, pas de qualification artistique.

## 7. Fichiers modifiés

- `src/botanique.js`, `src/forets.js`, `src/forets-octa.js`
- `verifications/botanique-bouleau.test.mjs` (nouveau), `verifications/forets-parcelles.test.mjs`
- `docs/reprise/rapports/t4-arbres-2026-12-09/` : ce rapport, `outils/captures-foret.mjs` et
  `outils/comparer-images.mjs` (captures et comparaisons à poses identiques), `preuves/` (JSON de
  comparaison, empreintes PhysX avant/après, six PNG clés).

Aucun hookie nécessaire dans un fichier hors périmètre pour ce lot : tout tient dans les fichiers
propriété de l'agent. Les deux manques de biome restants (§5) appellent des raccordements décrits là.