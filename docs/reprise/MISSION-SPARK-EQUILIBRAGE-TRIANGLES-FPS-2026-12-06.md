# Mission du Spark, 6 décembre 2026 (5) : Qualité FINE ×10 SUR TOUS LES CIRCUITS (RTX 5060–5090, ~30 FPS sur Mac), Mac en MOYENNE, équilibrage des triangles et photoréalisme anti-cartoon (étalonné d'abord sur le Circuit des Longues Ombres puis étendu à tous les circuits)

## Demandes exactes de David (6 décembre 2026)

1. « Fine ×10 sur tous les circuits !!!! » — tout ce qui concerne `Fine` ×10, l'équilibrage des triangles, le zéro-pop de l'herbe, le sol accordé à la couleur de l'herbe et les matières photoréalistes doit s'appliquer **systématiquement à TOUS les circuits du jeu (et à la Route sans fin)** ! On commence le profilage et le réglage fin sur le **Circuit des Longues Ombres** (`id: 'forets-du-pacifique'`, circuit n°1), puis on vérifie et applique les thèmes/matières/budgets sur **tous les circuits**.
2. « on a aussi un gros travail sur les textures, il faut du photoréalisme, là ça fait trop cartoon ».
3. « il faut savoir peser le poids de ce qu'on affiche a l'ecran à chaque endroit de la map il faut equilibrer les triangles à calculer » ; « eviter les chutes de fps ».
4. « avec cette config, le mac devrait etre à 30fps, pas à 60 fps, il faut ajouter des elements pour les hautes config comme la rtx5060 à 5090, beaucoup plus d'effets, de triangles details de modelisations, distance de vue, quantité de faune de flore de public de détails , il faut vraiment multiplier tout ça par 10 minimum pour une grosse config, il faut la faire cracher, go envoyer top qualité pour la qualité fine, le mac devrait tourner en moyenne config limite. et à 30 fps tellement le jeu doit être beaucoup plus ambitieux ».

Contrainte absolue : **aucune image externe importée (100 % procédural)**, **ne jamais modifier `src/ferro/`** (`python3 tools/check-ferro-lock.py`), budgets CPU `decor.construire` par défaut ≤ 150 ms.

## Chantier 1 — Photoréalisme procédural anti-cartoon sur le « Circuit des Longues Ombres » (`forets-du-pacifique`)

Diagnostic visuel des captures actuelles (pourquoi ça fait « cartoon ») et corrections à apporter dans `src/` :
1. **Fini les grands aplats bruns/verts uniformes sur les accotements et talus (`src/decor.js`, `THEMES.foret` et `THEMES.pacifique`)** :
   - Aujourd'hui, `n.surfaceType === 'accotement'` échappe en partie aux recettes procédurales riches (`matSol = 25.125` `organicSoil` / roche `23`) et affiche de grands polygones lisses couleur terre/kaki uniforme !
   - Applique sur les accotements, fossés, talus et terrains **de TOUS les thèmes (`THEMES` de `src/decor.js`, et décors dédiés `marseille-decor.js`, `larche-vinadio-decor.js`, `route-des-cimes-decor.js`, `ovale-forges-decor.js`)** les vraies matières procédurales micro-texturées (`25.125` humus/terre/prairie, `23` roche stratifiée + mousse/lichen sur les pentes raides et falaises) + **variation organique multi-échelles des teintes de sommets** (gravier de bord de piste, aiguilles de pin, humidité sombre dans les creux, occlusion sombre au pied des glissières, murs et troncs).
2. **Asphalte, trajectoire gommée et vibreurs patinés (`src/decor.js`, `src/chaussee.js`)** :
   - Enrichis le ruban routier : **assombrissement et légère brillance spéculaire sur la trajectoire idéale (`c.trajectoire`)** par dépôt de gomme de pneus, bords de piste légèrement poussiéreux/granuleux, raccords d'usure longitudinaux subtils ;
   - Désature et patine les **vibreurs** (traces de pneus noires sur les crêtes, couleurs minérales usées plutôt que rouge/blanc jouet saturé) et les **glissières** (acier galvanisé mat patiné, poteaux ancrés avec assombrissement au pied).
3. **Herbe sans AUCUN pop devant le nez + sol exactement de la couleur de l'herbe jusqu'au loin (`src/herbe-gpu.js`, `src/prairie-proche.js`, `src/decor.js`)** :
   - **Bug critique identifié dans `src/herbe-gpu.js` (lignes 175 et 360–376)** : `map.visibles` parcourt les tuiles `for (z...) for (x...)` dans l'ordre du monde (sud → nord) **sans les trier par distance `d2` à `v.oeil`**, puis la boucle ligne 372 coupe brutalement à `ec < maxTuiles` (`188` / `148`) ! Quand on roule dans la mauvaise direction, les tuiles lointaines consomment tout `maxTuiles` et **les tuiles à 0–15 m devant le museau de la voiture sont supprimées sur une ligne horizontale nette** (visible sur la capture de David : « l'herbe pop encore trop devant le nez ») !
     → **Correction obligatoire** : trier les tuiles visibles de **la plus proche de l'œil à la plus lointaine (`d2` croissant)** avant tout plafond `maxTuiles`, augmenter `maxTuiles` et la portée du clipmap en `FINE` (au moins `90–120 m` avec fondu progressif doux de la hauteur/largeur sur les derniers 35 %), et garantir à 100 % que les 0–35 m devant la caméra ne manquent JAMAIS une seule tuile !
   - **Deuxième cause de pop dans `src/prairie-proche.js`** : `budget = [3, 5, 3]` et `portee = 10 m / 32 m` font surgir seulement 3 à 5 gros carrés de 10–20 m devant la voiture. Élargir la portée, augmenter le budget en `FINE` et adoucir la transition pour qu'aucun carré d'herbe ne surgisse devant le nez.
   - **Sol de la même couleur que l'herbe jusqu'à l'horizon (`src/decor.js`, demande explicite de David : « met au moins un sol de la meme couleur que l'herbe pour faire illusion au loin aussi »)** :
     - Aujourd'hui l'accotement `type === 'herbe'` et le terrain herbeux ont une couleur **brun-kaki terreuse** alors que les brins d'herbe sont **verts**, ce qui crée une cassure violente dès que les brins 3D s'arrêtent !
     - Accorder exactement la teinte de base, la luminance et les variations nuancées (vert prairie/forêt naturel avec micro-nuances d'ombre, mousse et herbe sèche) des sommets `herbe` d'accotement et du terrain herbeux avec la radiance moyenne des brins de `herbe-gpu.js` / `prairie-proche.js` : ainsi, au-delà du fondu des brins 3D et jusqu'à l'horizon (6 000 m), **le sol fait parfaitement illusion d'herbe continue** sans aucune démarcation marron !
   - **Aspect photoréaliste des brins (`src/herbe-gpu.js`)** : affiner les brins (effilement fin vers la pointe, courbure naturelle), casser la grille régulière, ajouter une ombre douce au pied (root AO subtil accordé au sol vert sombre) et désaturer aussi les **panneaux publicitaires** trop criards (violet/rose/jaune fluo cartoon → teintes peintures/affiches course réalistes fin 70 / début 80 patinées).
4. **Bâtiments, tour de contrôle, tribunes et rochers (`src/batiments.js`, `src/decor.js`)** :
   - Remplacer les blancs/gris plastiques uniformes (ex. tour de contrôle toute blanche !) par des matériaux patinés crédibles (béton brut grisé, bardage bois sombre du Pacifique, métal brossé sombre, vitrages sombres réfléchissants, assombrissement d'occlusion au sol et sous les toits).
   - Palette et atmosphère de `THEMES.foret` / `THEMES.pacifique` : éclairage directionnel franc (« Longues Ombres » !), ombres profondes sous les séquoias/sapins, brume forestière réaliste sans voile laiteux terne.

## Chantier 2 — Recalibrer la détection (`src/banc-configuration.js` + `src/autoconfig.js`)

1. Monte `REVISION` (`7` → `8`) dans `src/autoconfig.js`.
2. Recalibre `src/banc-configuration.js` (et `recommander()`) pour que :
   - Mobile / Xbox / rendu logiciel CI (`vulkan-mesa`, `swiftshader`) → `low` (`LÉGÈRE`) ;
   - **MacBook Air M5** → **`medium` (`MOYENNE`)** (jamais `high` ni `extreme` !) ;
   - Cartes dédiées desktop **RTX 5060–5070** → `high` (`FINE`) ; **RTX 5080–5090** → `extreme` (`Extra puissante`).

## Chantier 3 — Décupler `FINE` (×10 minimum pour RTX 5060–5090) et équilibrer les triangles SUR TOUS LES CIRCUITS (étalonné en premier sur le Circuit des Longues Ombres)

1. Écris `tools/qualification/profil-triangles-carte.mjs` et profile **24 poses sur le Circuit des Longues Ombres (`forets-du-pacifique`) puis sur les autres circuits du catalogue** en `MOYENNE` et en `FINE` (triangles vue principale + glaces, drawCalls, flore, faune, public, arbres maillage/imposteurs, ms GPU WebGPU sur Mac M5).
2. En **`FINE`** (`qualite === 'high'`, options sur `SELON QUALITÉ`) — **global pour TOUS les circuits** :
   - **Définition Native 4K / Retina** débridée + **Étendue Complet sans coupe** + recul massif de la bascule maillage → imposteurs (`360–450 m` hors surcharge) + rétroviseurs longue portée ;
   - **×10 minimum sur TOUS les circuits** en densité GPU de **flore** (tapis d'herbe fine dense, fougères, sous-bois, lisières, fleurs selon biome), **faune** (animaux/oiseaux/vie sauvage propres à chaque biome visibles tout le long du tracé), **public animé & détails de bord de piste** (tribunes combles, spectateurs aux belvédères/virages, commissaires, postes, mobilier patiné), et finesse géométrique.
3. **Gouverneur spatial d'équilibrage des triangles (`src/budget-triangles.js`) actif sur TOUS les circuits** :
   - Pèse en continu le budget de triangles soumis à chaque endroit de chaque carte (vue principale + rétroviseurs séparés, hystérésis douce sans aucun pop) : enrichit les secteurs creux et lisse les pics (stands + tribunes + forêt dense) pour que la courbe de triangles et de ms GPU soit **plate et équilibrée sur tous les circuits** !
   - **Cibles vérifiées sur le Mac M5 (d'abord sur `Circuit des Longues Ombres`, puis contrôlées sur les autres circuits)** :
     - En **`MOYENNE`** : ~**60 FPS stables** (`≤ 16,7 ms` p95, zéro chute brutale sur tout le tour) ;
     - En **`FINE`** (réglages de la capture de David : `FINE` + `SELON QUALITÉ` + `ANTICRÉNELAGE DÉSACTIVÉ`) : charge ambitieuse équilibrée autour de **~28–35 FPS (~28–35 ms GPU sur Mac M5)** sur tout le tour !

## Portes de validation et preuves avant/après

1. **Intégrité bundle & PhysX** :
   - Tout nouveau module `src/*.js` (dont `src/budget-triangles.js`) **doit** figurer au bon rang dans `MODULES` de `construire.py` (`python3 construire.py` testé localement avant remise à `HEAD` de `VERSION.json`/`SIZE.json`/`dist/bitume.html`).
   - `python3 tools/check-ferro-lock.py` OK (35 modules verrouillés intacts).
   - **Zéro impact PhysX (`p62` intact)** : `determinisme-simulation.test.mjs` rejoue `B.decor.construire(c, { qualite: 'low', matieres: true, vegetation: false, saison })` et hache `geometrieDecor(decor)` (`positions`, `indices`, `surfacesPhysX` hors `surfaceType === 'soutenement'`, primitives `collision`/`solidePhysX`, `decor.obstacles`). Ne modifie JAMAIS les positions XYZ, indices, surfaces PhysX ni obstacles des nappes/solides (touche uniquement les couleurs de sommets `[3..8]`, attributs matière/rugosité `[9..12]`, objets purement visuels sans `collision`/`solidePhysX`, herbe GPU, public GPU, faune, imposteurs et gouverneur) afin que `node verifications/determinisme-simulation.test.mjs` reste **100 % vert sur `p62`** !
   - Budgets CPU `decor*.test.mjs` en configuration de test par défaut ≤ 150 ms (les multiplicateurs CPU lourds ne s'activent qu'en `qualite === 'high'` / `'extreme'` ou via instanciation GPU légère côté CPU) ; **100 % des suites `verifications/*.test.mjs` vertes** + nouvelle suite `verifications/longues-ombres-photorealisme-budget.test.mjs` (couvrant `REVISION === 8`, classification Mac M5 en `medium`, RTX 5060–5090 en `high`/`extreme`, tri `d2` de `herbe-gpu.js` sans troncature proche quelle que soit l'orientation caméra, accord colorimétrique sol/herbe, multiplicateurs `Fine ×10` sur tous les circuits et gouverneur `budget-triangles.js`).
2. **Captures WebGPU avant/après à la même pose exacte** (enregistrées en `.webp`/`.jpg` dans `docs/reprise/rapports/spark-longues-ombres-2026-12-06/preuves/` pour revue visuelle directe + métriques RGB chiffrées d'écart sol/herbe et de saturation) :
   - **4 paires sur `Circuit des Longues Ombres` (`forets-du-pacifique`)** : grille/stands + tour de contrôle, sous-bois Val-Brûlé avec herbe/accotement jusqu'au loin, falaises Cap-Séquoia, vue cockpit course en `FINE` ;
   - **2 paires sur d'autres circuits** (dont la pose cockpit à contre-axe `-z` sur `grand-huit-des-pins` au crépuscule reproduisant la capture de David où l'herbe coupait devant le nez et les panneaux étaient violet/jaune fluo, + 1 pose alpine/côtière) prouvant que `Fine ×10`, le zéro-pop de l'herbe, le sol couleur herbe jusqu'à l'horizon et l'anti-cartoon s'appliquent bien à **tous les circuits**.
3. Rapport complet `docs/reprise/rapports/spark-longues-ombres-2026-12-06/RAPPORT.md` + `preuves/` (< 5 Mo au total), `VERSION.json`/`SIZE.json`/`dist/bitume.html` remis à `HEAD`, commits français propres, sans push ni déploiement.
