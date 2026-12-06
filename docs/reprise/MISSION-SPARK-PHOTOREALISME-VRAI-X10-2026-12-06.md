# Mission du Spark, 6 décembre 2026 (5bis) : Correction visuelle après revue multimodale des captures + Vraie charge FINE ×10 Retina (~30 FPS sur Mac) sur TOUS les circuits

## Constat de la revue visuelle multimodale d'Antigravity sur les 6 captures de la passe 5

La passe 5 a posé de très bonnes bases (`src/herbe-gpu.js` tore 512 + tri `d2`, `src/budget-triangles.js`, `src/autoconfig.js` `REVISION = 8` + `plafondPour` Mac en `medium` / RTX 5060–5090 en `high`/`extreme`, `pubFanee`, gomme `c.ligne`). **Mais l'examen visuel direct des captures révèle 5 défauts majeurs que tu ne pouvais pas voir sans vision d'image et qu'il faut impérativement corriger avant la mise en ligne de `0.2.451` :**

### 1. Fini l'effet « champ de maïs en rangs diagonaux » (`src/prairie-proche.js`, `src/graphismes.js`, `src/jeu.js`)
- Sur `apres-val-brule.jpg`, `apres-cap-sequoia.jpg` et `apres-grille-stands.jpg`, l'herbe proche ressemble à d'**énormes feuilles d'agave/maïs rigides larges de 15 cm alignées en rangs diagonaux réguliers**, qui coupent net à 30–40 m !
- **Causes exactes dans le code** :
  1. Dans `src/prairie-proche.js` ligne 58 : `const A = local(a, 7), D = local(b, 7)` multiplie la largeur de base des brins par **7×** sur une grille régulière `DIVISIONS = 10` ! Et ligne 27 : `dx = (b[0]-a[0])*2.2` élargit déjà 2,2× les grosses touffes `prairie-val-4096-a`.
  2. Dans `src/jeu.js` lignes 4840–4847 : quand `herbeGPU` tourne (`Fine` / `Extra`), `couverture` active **quand même** `prairieCombinee` (`density: [11, 28, .2]`) ET `prairieProche.masque` ouvre `type === 0` et `type === 1` (`prairie-parcelle-*`), superposant ces énormes feuilles d'agave en grille par-dessus les brins fins de `herbeGPU` !
  3. Dans les captures `tools/controle-visuel.mjs` (image `0005.png`), `scene.enrichi` n'avait pas encore basculé ou `herbeGPU` n'était pas encore plein, donc on ne voyait QUE la vieille couche grossière !
- **Corrections obligatoires** :
  - Dans `src/prairie-proche.js` : réduis drastiquement la largeur des brins (`2.2` → `1.15` ligne 27, `epaisseur` `7` → `2.0` ligne 58) et **brise la grille régulière** des sous-parcelles (`u`, `v` ligne 49 décalés par un jitter déterministe par `(i, j)` au lieu d'un damier parfait).
  - Dans `src/jeu.js` : quand `herbeGPU` est actif (`prairie` dessinée), coupe les brins d'herbe maillés redondants (`couverture = { density: [0, 1, 0], distance: [0, 1] }`) et ne laisse `prairieProche` ouvrir **que** `type === 2` (`taillis-val`, `fougeres-val`, `fleurs-val` — fougères, fleurs et sous-bois irréguliers), pour que **seul le tapis dense et fin de `herbeGPU` (jusqu'à 110 m, fondu doux dans le sol vert `25.125`)** dessine les brins d'herbe en `Fine` !
  - Monte le budget `herbeGPU` en `Fine` (`maxTuiles` à `4200` en `high`, `5600` en `ultra`, `CAPACITE` adaptée à `8192`) et densifie à 3 sous-brins/pied dès `high` (`parPied = (q === 'high' || q === 'ultra') ? 3 : 2`) : cela donne un vrai tapis d'herbe fine photoréaliste **×10** (~1,1 M de brins courbes en `Fine`) régulé en douceur par `budgetTriangles.facteur()` !

### 2. Activer les vraies recettes procédurales FERRO (`21.125`, `22`, `23`, `24`, `25.125`) sur TOUS les circuits et ouvrages (zéro plastique lisse)
Sur `apres-route-des-cimes.jpg`, `apres-grille-stands.jpg` et `apres-cockpit-fine.jpg`, le grand viaduc en pierre, les rochers, les murets de stands, les panneaux `150`/`100`/`50` et les terrains de Marseille/Larche étaient encore en plastique lisse sans grain !
Sans toucher à `src/ferro/` ni aux positions/indices/surfaces PhysX (`geometrieDecor` ne lit que `positions`, `indices`, `surfacesPhysX`, jamais `sommets[j*13 + 9]` hors la valeur sentinelle `12` de trou !) :
1. **Terrains dédiés `src/larche-vinadio-decor.js` (l. 490) et `src/marseille-decor.js` (l. 341)** : remplace `sommets[off + 9] = 25` par `25.125` (quand `options.matieres !== false`) pour activer `smoothTerrainTint` + `terrainUV` + `soilBlades` de FERRO ! Vérifie aussi `src/ovale-forges-decor.js` et `src/route-des-cimes-decor.js`.
2. **Accord colorimétrique sol = herbe sur TOUS les thèmes herbeux (`src/decor.js`, `THEMES`)** : dans `renderer.js`, `organicSoil` (`25.125`) n'active `soilBlades` que si `tint.g > max(tint.r * 0.90, tint.b * 1.10)`. Assure-toi qu'en mode `organique` (hors désert/sierra aride/volcanique/neige), la teinte de base `herbe` / `herbeClaire` des accotements et prairies respecte franchement `g > r * 1.08` et `g > b * 1.25` (vert prairie/forêt naturel accordé aux brins `herbeGPU`, jamais kaki-marron !).
3. **Ouvrages en pierre et rochers (`mat: 9` → `mat: 23` `weatheredStone`, strates géologiques + lichen + relief)** :
   - `src/route-des-cimes-decor.js` (Pont de la Gorge `tympan-cimes` l. 88, piles/arches, `socle-refuge` l. 145) : passe `mat: 9` → `23` (en mode `matieres` / `organique` ou directement sur ces objets purement visuels) ;
   - `src/bords.js` (rochers l. 379 `mat: 9` → `23`), `src/lieux.js` et `src/decor.js` (tous les rochers, falaises, piles de ponts en pierre, tunnels rocheux encore en `mat: 9` → `23`).
4. **Béton patiné (`mat: 22` `weatheredConcrete`, coulures de pluie + mousse au pied + granulat)** :
   - Murets des stands, murs de béton, bâtiments de stands/contrôle (`src/batiments.js`, `src/decor.js`) : utilise `22` au lieu d'aplats blancs/gris lisses (`3` / `5`).
5. **Tôle et panneaux peints patinés (`mat: 24` `weatheredPaint`, éclats d'arêtes + matité)** :
   - `src/signalisation-course.js` (panneaux de freinage `150`/`100`/`50` l. 165) : passe `mat: 16` → `24` et remplace le blanc aveuglant par un ivoire patiné `[.78, .77, .72]` ;
   - `src/bords.js` (bornes et chevrons l. 308, 396, 404, 407) et panneaux publicitaires de `src/decor.js` : utilise `24` et adoucis les blancs `[.95, .95, .92]` → `[.78, .77, .71]`.

### 3. Vraie ambition `FINE ×10` sur TOUS les circuits (~28–35 FPS sur Mac Retina, plein régime RTX 5060–5090)
David a été formel : *« avec cette config [Fine + Selon qualité], le mac devrait etre à 30fps, pas à 60 fps, il faut vraiment multiplier tout ça par 10 minimum pour une grosse config, il faut la faire cracher »*.
1. Dans `src/graphismes.js` :
   - En `Fine` (`options.ombres === 'profil'` et `p.palier === 'high'`), active **PCSS (`pcss: true`)** pour des ombres douces de contact (« Longues Ombres » !) ;
   - Recule `high.lod.bascule` de `760` à `1250` m (et `ECHELLE_HORIZON.complet` à `1.8`).
2. Sur **TOUS les circuits** uniquement quand `qualite === 'high'` (pour que les tests Node en `low`/`medium` gardent `decor.construire` < 150 ms !) :
   - Densifie franchement la **flore de sous-bois / fougères / buissons / lisières** (`src/vegetation.js`, `src/bosquets.js`), la **faune** (`src/faune.js`, `src/faune-colonies.js`, `src/animaux.js`, `src/aeriens.js` : ×10 oiseaux/troupeaux/vie sauvage visibles le long de tous les tracés), et le **public** (`src/public.js`, `src/decor.js` `planGradins` : enceintes de spectateurs aux virages panoramiques en `high`).
3. Dans `tools/qualification/profil-triangles-carte.mjs` :
   - Ajoute `--largeur 3024 --hauteur 1964 --dpr 2` (définition Retina réelle du MacBook de David, et non un minuscule `1280×720` DPR 1 !) et compte **tous** les triangles réellement soumis au GPU (`rendu.stats.triangles` + triangles `herbeGPU` + triangles `public` + triangles `foretsOcta` + les 2 glaces rétroviseurs !) ;
   - Vérifie sur le Mac M5 en définition Retina (`3024×1964` / `Native 4K / Retina`) :
     - **`Moyenne`** (`resolution: 1`) : **~55–60 FPS fluides** sans chute ;
     - **`Fine`** (`resolution: 2`, MSAA 4×, PCSS, `herbeGPU` 4200 tuiles × 3 sous-brins, relais arbres 420 m, foule + faune + flore ×10) : **~26–36 FPS (~28–38 ms équilibrés par `budget-triangles.js`)** avec **> 8 à 15 millions de triangles totaux par image** !

### 4. Captures WebGPU avant/après propres (scène enrichie chargée, voiture sur la piste !)
- Dans la capture 5 précédente (`grand-huit-crepuscule`), la voiture avait explosé dans le mur (`EXPLOSION - EN FEU`) et `controle-visuel.mjs` capturait l'image 5 **avant** la fin de `enrichirDecor` (donc `herbeGPU` et `foretsOcta` n'étaient même pas actifs sur les captures !).
- Écris un petit script de capture WebGPU réel (basé sur `page-essai.mjs` / CDP Chrome Metal WebGPU en `1920×1080`, attendant `scene.enrichi === true` et au moins 45 images de chauffe du clipmap `herbeGPU`, voiture bien posée sur l'axe de la chaussée sans collision !) et génère dans `docs/reprise/rapports/spark-longues-ombres-2026-12-06/preuves/` (< 5 Mo au total en JPEG qualité 78) **6 vraies paires avant (`0.2.450` `dist/bitume.html`) / après (`dist/artefact.html`) à la même pose exacte** :
  1. `Circuit des Longues Ombres` — grille / stands / public / muret béton patiné ;
  2. `Circuit des Longues Ombres` — Val-Brûlé sous-bois + tapis `herbeGPU` dense continu jusqu'à 110 m fondu dans le sol vert sans rangs de maïs ;
  3. `Circuit des Longues Ombres` — falaises rocheuses `23` de Cap-Séquoia + faune ;
  4. `Circuit des Longues Ombres` — vue cockpit en `FINE` ;
  5. `Grand Huit des Pins` au crépuscule (vue cockpit sur la piste, reproduisant l'angle de la capture de David : zéro ligne de coupe d'herbe devant le museau, sol vert accordé au loin, panneaux patinés non fluo) ;
  6. `Route des Cimes` — Pont de la Gorge en vraie pierre stratifiée `23` + versants alpins texturés + vibreurs patinés.

### 5. Portes finales
- `python3 tools/check-ferro-lock.py` OK ;
- `node verifications/determinisme-simulation.test.mjs` 100 % vert sur `p62` (zéro changement `geometrieDecor`) ;
- 100 % des suites `verifications/*.test.mjs` vertes (avec budgets `decor*.test.mjs` ≤ 150 ms en config de test) ;
- Mise à jour de `docs/reprise/rapports/spark-longues-ombres-2026-12-06/RAPPORT.md`, remise à `HEAD` de `VERSION.json`/`SIZE.json`/`dist/bitume.html` (+ `rm -f dist/artefact.html`), commits français propres sur `spark/fine-x10-20261206`, sans `git push` ni `./deposer.sh`.
