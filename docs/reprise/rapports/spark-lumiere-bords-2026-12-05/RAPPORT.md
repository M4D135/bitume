# Spark, 5 décembre 2026 : lumière de la végétation et bords des circuits

Mission : `docs/reprise/MISSION-SPARK-LUMIERE-BORDS-2026-12-05.md`. Directive de vérification :
`CHATGPT.md` (cinq étapes). Branche `spark/lumiere-bords-20261205`, partie de `main` (0.2.446).
Ce rapport est tenu à jour : ce qui est prouvé, ce qui ne l'est pas, ce qui reste.

## Verdict général

Le correctif de ChatGPT (`chatgpt/lumiere-bords-20261205`, `7f2827e`, PR #60) **n'échoue pas** : les deux
bugs sont traités, le budget GPU tient (écart 0,00 % au cockpit du Grand Huit, au plus 5 % demandé). Je ne
propose donc pas de correctif concurrent. Deux réserves honnêtes demeurent : le gain visuel du relais sur
le Grand Huit est **marginal** (la bascule était déjà subtile en luminance), et le « rideau vert aplati » de
la forêt dense est une **qualité texture des imposteurs T3**, que le relais n'adresse pas. Détails ci-dessous.

## État des pages

- Témoin (`main`) : `dist/bitume.html`, version 0.2.446, sha256 `2b669a4c8632e96a`.
- Correctif : `../bitume-chatgpt-60/dist/bitume.html`, version 0.2.447, sha256 `4d9851f534bdc06b`, construit
  par `python3 construire.py` dans la copie détachée sur `7f2827e` ; verrou FERRO (35 modules) vérifié.
- `CHATGPT.md` : présent (il était noté absent dans la première version de ce rapport).
- Machine : Mac, Apple Metal-3, WebGPU matériel (`logiciel: false`), Chrome 158. Charge de travail plus
  faible que lors de T3 (qui tournait sous charge 5,5 à 9,8) : les valeurs absolues sont donc plus basses
  que le repère 10,75 ms, mais la comparaison témoin/correctif à conditions identiques reste valable.
- Captures : la suite brute (dolleys rasants, masks de houppiers, cartes de différence, 283 Mo) reste sur
  le disque de travail et n'est pas versionnée (taille). Les images clés du verdict sont recopiées dans
  `preuves/` ; les données numériques du budget GPU sont dans `captures/banc/t3-temoin/` et
  `captures/banc/t3-fix/` (`ab.json`, `ab.md`) ; les mesures de luminance dans `captures/mesures-*.json`.
  Les chemins `captures/...` cités plus bas désignent donc des fichiers sur disque, non versionnés.

## Bug A — la lumière de la végétation « saute » à la bascule (imposteurs T3)

### Diagnostic témoin (mesures indépendantes, conservées comme preuve)

Suite de captures d'approche rasante (`--pente oeil`, dolly 220 → 90 m vers une lisière du Grand Huit) :
`captures/oeil-octa`, `captures/oeil-maillage`, `captures/oeil-sans-couronnes`, plus la forêt dense au
crépuscule `captures/dense2-crep-octa`, `captures/dense2-crep-maillage`. Masks de houppiers, luminances et
différences image à image (`scripts/mesurer-suite.mjs`, `scripts/recadrer.mjs`) :

- **Luminance concordante** : différence d'image entière de 0,05 à 0,18/255 entre imposteur et maillage
  (lisière et dense, jour et crépuscule) ; à l'intérieur des houppiers les cartes de différence sont
  identiques. La bascule ne saute pas en luminance.
- **Ce qui saute, c'est le détail et la silhouette** : à hauteur d'œil, la couronne imposteur est en moyenne
  +4 à +6/255 plus claire que le maillage, mais l'écart est concentré sur les **contours** (les diff maps
  montrent des interiors identiques) ; l'imposteur est plus flou, plus plat, plus répétitif.
- **Aucun pic de pop à 143 m** dans les dolleys témoins (différences successives : 4,88 à 150>140 en
  lisière, 6,59 en dense) : la bascule dure est déjà peu visible sur le Grand Huit.
- `voir.py` : lisière OCTA vs MAILLAGE 4/10 (même luminance, contours plus flous) ; dense crépuscule 2/10
  (« rideau vert aplati et répétitif », ligne de transition horizontale visible).
- Hypothèse « prairie » écartée : la bascule prairie est à 1,8/12 m (`src/prairie-proche.js:196`), pas à
  143 m ; elle n'explique pas le saut de la végétation lointaine.

### Correctif de ChatGPT

Relais déterministe arbre par arbre sur une bande de 24 m autour des seuils T3 (`src/forets-octa.js`,
`preparer()` lignes 345-435) : les couronnes d'une parcelle passent du maillage à l'imposteur par vues
intermédiaires (`nombreOcta` partiel + paquet `lotsTransition`), au lieu d'un remplacement brutal. Shaders T3
et format GPU inchangés. Câblage dans `src/jeu.js:4902` : `lots: S.foulePublic?.lotsTransition`.

### Vérification du correctif

- **Dolly rasant sur les deux pages** (`captures/fix-oeil-octa` vs `captures/oeil-octa`, même dolly) :
  `lotsTransition`/`arbresTransition` présents et non nuls (arbres 0 à 42 selon la pose). Témoin vs
  correctif à pose égale = 605 px >2 seulement (0,06 %) à la pose 7 ; différences successives identiques.
  `voir.py` sur paires successives : lisière témoin 1/10, correctif 0/10 — « lisse et imperceptible » des
  deux côtés.
- **Outil dédié de ChatGPT** (`tools/qualification/lumiere-bords-captures.mjs`, mode `vegetation`,
  `PILOTE_WEBGPU=native`) : `captures/qual-veg-temoin` vs `captures/qual-veg-fix`. Le correctif change
  66 à 808 px >8, pic à l'écart 0 (808 px, max 86) ; la carte de différence amplifiée
  (`preuves/bugA-ecart-houppiers.png`, original `captures/qual-veg-fix/ecart-temoin-fix-0003.png`) montre
  le changement **sur les houppiers, éparpillé** = échelonnement par couronne, conforme au diagnostic.
- **Budget GPU** : voir la section dédiée. Le relais est actif (37 arbres en transition à la pose figée) et
  son coût est sous la résolution de mesure.

### Verdict Bug A

Le relais **fonctionne** : il échelonne réellement les couronnes à la bascule (difféchanges sur les
houppiers, `arbresTransition` non nul) sans coût GPU mesurable. Mais sur le Grand Huit la bascule était
déjà subtile en luminance (0,05 à 0,18/255) ; le gain visuel du relais y est donc **marginal** (~800 px,
0,14 % au seuil). Le « rideau vert aplati » de la forêt dense au crépuscule persists : c'est le **détail
texturel des imposteurs T3** (atlas cuits, plus flous et répétitifs), que le relais par arbre ne change pas.
ChatGPT l'indique lui-même : ce n'est pas un fondu au pixel et une couronne isolée peut encore changer de
ton. Cette réserve de qualité texture relève d'un lot T3 distinct, pas de la bascule.

## Bug B — « on voit le dessous du circuit, pas de mur »

### Capture de David et localisation

Capture de David : `../spark-mega-sorties/capture-david-2026-12-04-dessous-circuit.webp` (nuit,
2000×1295, « virages 9 et 10 d'un circuit à 20 virages »), convertie en PNG pour référence
(`captures/david-dessous-circuit.png`, non versionnée). Localisation retenue (ChatGPT, `BORDS.md`) :
circuit « Lacets de l'Aiglière » (`route-des-cimes`), secteur n:3 « Les Lacets ». Vides mesurés sous une
branche supérieure : s=3631,823 berge gauche `[1323,340 ; 204,725 ; -2183,510]` (12,565 m) et s=3963,807
berge droite (12,375 m). Les jupes fixes de 2,6 m laissent ce vide.

Réserve honnête : je n'ai pas pu re-voir la frame exacte de David dans cette session (lecture d'image
indisponible ici) ; la localisation s'appuie sur la mesure géométrique de ChatGPT et la description de la
mission. Les parois sont vérifiées aux deux poses les plus proches des vides.

### Correctif de ChatGPT

Parois de pierre (`soutenement`) sous les arêtes des jupes du secteur Les Lacets, jusqu'au terrain
(`src/decor.js`) ; surface `soutenement` exclue de PhysX (`src/solides-physx.js`) ; physique extraite
identique (pas de changement de conduite).

### Vérification du correctif

Outil dédié (`lumiere-bords-captures.mjs`, mode `bords`, nuit, `route-des-cimes`, poses
versant/sous-chaussee/virage-9/virage-10) : `captures/qual-bords-temoin` vs `captures/qual-bords-fix`.

- `soutenements` : témoin 0 → correctif **6** ; triangles +229 à +552.
- Différences de pixels témoin vs correctif : versant 2,34 moyen / **14,77 %** px>8 ; sous-chaussee 5,05 /
  **29,98 %** ; virage-9 0,31 / 1,66 % ; virage-10 0,13 / 0,82 %.
- Images clés (`preuves/`, originals dans `captures/qual-bords-temoin/` et `captures/qual-bords-fix/`) :
  versant témoin vs correctif (`bugB-versant-temoin.png`, `bugB-versant-fix.png`) et sous-chaussee témoin
  vs correctif (`bugB-sous-chaussee-temoin.png`, `bugB-sous-chaussee-fix.png`).
- `voir.py` : aux poses proches (versant, sous-chaussee) la paroi **remplit le vide et rejoint le terrain** ;
  depuis les poses lointaines (virage-9, virage-10) le changement est **subtil** (paroi sur des branches
  supérieures éloignées).

### Verdict Bug B

Le correctif **fonctionne** aux poses proches du vide : les parois de pierre comblent le vide mesuré
(14,77 % et 29,98 % de pixels changés, `voir.py` confirme que le mur rejoint le terrain). Depuis les
virages 9/10 (tels que décrits par David), l'effet est plus subtil : la paroi est là mais vue de loin, sur
des branches supérieures. La physique ne change pas (surface exclue de PhysX), conforme à la mission.

## Budget GPU au cockpit du Grand Huit (étape 4)

Méthode T3 reproduite : `tools/qualification/t3-ab-page.mjs`, même page, même pose, simulation figée,
12 tours × 40 images par mode, ordre mélangé, 2 images en vol (`T3_FLUX=2`), timestamp WebGPU du rendu
principal, 1280×800, qualité haute, été, circuit `grand-huit`, rétroviseurs oui. Modes `maillage,octa`.
Rapports : `captures/banc/t3-temoin/ab.md`, `captures/banc/t3-fix/ab.md`.

| Mode | Page | GPU médian | GPU p95 | Triangles | Appels |
|---|---|---:|---:|---:|---:|
| octa | témoin 0.2.446 | 9,3716 ms | 9,6993 | 4 895 035 | 1 371 |
| octa | correctif 0.2.447 | 9,3716 ms | 9,6338 | 4 902 623 | 1 379 |
| maillage | témoin 0.2.446 | 10,5513 ms | 10,8724 | 5 398 855 | 1 441 |
| maillage | correctif 0.2.447 | 10,6168 ms | 10,8790 | 5 398 855 | 1 441 |

- **octa (mode de jeu, où vit le relais)** : médian **9,3716 ms des deux côtés, écart 0,0000 ms (0,00 %)**.
  Le relais est bien actif côté correctif (`octa.mesure` : `lotsTransition: 5`, `arbresTransition: 37`,
  triangles +7 588 = +0,16 %, appels +8), mais son coût GPU est **sous la résolution des timestamps**.
- **Budget** : +5 % de 9,3716 = 9,84 ms ; correctif 9,3716 ms → **OK, avec une marge large**.
- **Gain T3 préservé** : octa est 1,18 à 1,23 ms plus rapide que maillage sur les deux pages (repère T3 :
  −1,25 ms) ; triangles maillage identiques (5 398 855), donc les parois du Bug B ne touchent pas le Grand
  Huit. L'écart maillage à geometric identique (+0,0655 ms) est dans le bruit d'une seule course.
- Les valeurs absolues (9,37 ms) sont basses parce que la machine est moins chargée que lors de T3
  (10,75 ms sous charge 5,5 à 9,8) ; la comparaison relative à conditions identiques est la valide.

## Mesures témoins (résumé, conservées comme preuve indépendante)

- Luminance imposteur ≈ maillage : diff image entière 0,05 à 0,18/255 ; interiors de houppiers identiques.
- Couronne imposteur à hauteur d'œil +4 à +6/255, concentrée sur les contours (silhouette), pas l'intérieur.
- Pas de pic de pop à la bascule dure dans les dolleys témoins (différences successives 4,88 / 6,59).
- `voir.py` : lisière 4/10, dense crépuscule 2/10 (rideau aplati), paires successives lisières 1/10 vs 0/10.

## Limites et ouvertures

- **Lecture d'image indisponible** dans cette session : la frame exacte de David n'a pas pu être re-vue ;
  localisation du Bug B par la mesure géométrique de ChatGPT + description de la mission.
- **Banc en fenêtre visible impossible** (`--fenetre oui` échoue : pas de session GUI active, « fenêtre du
  banc masquée »). Mesure GPU par timestamp WebGPU (indépendante de l'affichage), en headless ; les
  intervalles d'images restent calés à 60 fps (vsync), donc le médian GPU est la seule métrique valable.
- **Gain visuel du relais marginal sur le Grand Huit** : la bascule était déjà subtile ; le bénéfice réel
  du relais se jugera sur les circuits où la bascule dure saute davantage, ou sur une qualité texture T3
  supérieure (lot distinct).
- **Rideau vert aplati de la forêt dense** : qualité texture des imposteurs T3, non adressée par le relais ;
  à traiter dans un lot T3 (atlas, grain, variétés), pas ici.
- Une seule course par page pour le budget GPU (12 tours) ; l'écart maillage (+0,62 %) est dans le bruit.
  Une seconde mesure confirmerait, mais l'écart octa de 0,00 % est déjà concluant.