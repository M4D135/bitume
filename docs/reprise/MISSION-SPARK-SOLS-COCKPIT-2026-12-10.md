# Mission Spark — sols photoréalistes (FERRO 0.3.53) et cockpit — 10/12/2026

Demandes de David (10/12/2026) : « fais du sable de la terre des textures relief etc du photo realisme comme
j'ai demandé 99999 fois », « la terre, le sol fait des reflets, pas normal », « les montagnes aussi c très moche »,
« les bras aussi en vue cockpit, on dirait des élastiques […] regarde f1 2026 », « on est ptet aussi trop loin du
volant », puis « go full spark ». Complète X10 (MISSION-SPARK-PHOTOREALISME-VRAI-X10-2026-12-06.md).

Ordre : finir le lot en cours, puis cette mission, **avant** X3 (MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md).
Ne rien mettre en ligne : David décide de chaque déploiement.

## A. FERRO 0.3.53 — finir la branche `claude/ferro-sols-20261210` (M4D135/FERRO)

Base : origin/main 6cb49bc (0.3.52). Commits a8f593d puis d03167a (Claude). Compilé par Naga, **ni qualifié ni vu
en jeu**.

Déjà fait :
- `src/ferro/wgsl/boot_bake.wgsl` : entrée `ground_base`, six couches 512 × 512 périodiques (0 sable, 1 terre,
  2 roche, 3 prairie, 4 gravier, 5 neige) ; couleur sRGB + hauteur en alpha, normale xy + rugosité + occlusion ; mips.
- `src/ferro/webgpu-renderer.js` : cuisson toujours lancée, `uGroundAlbedo` (sRGB), `uGroundDetail`, `uGroundReady`,
  repli 2d-array du blanc si la cuisson manque ; échantillonneur 'pbr' (répétition, anisotropie 8).
- `src/ferro/renderer.js` (fragment monde) : `groundFetch` (deux lectures décalées anti-répétition), bloc
  `groundLibrary` sur les nappes de terrain (smoothTerrainTint et 25.125 / 23 / 8.125) : couches choisies par la
  teinte de l'hôte, éboulis et roche par la pente, roche dessus/côté à 4 m et 40 m, détail ×4,7 à moins de 14 m,
  macro-variation à 30 m et 200 m. `naturalGround` : plus d'éclat solaire (glint), de SSR ni de ciel renforcé sur
  terre, sable, herbe, roche (seules les flaques gardent leur miroir). Perspective aérienne (hauteur d'échelle
  1 200 m, halo vers le soleil).
- Le code sol est entre `#ifdef FERRO_GROUND_LIBRARY`, défini **seulement** par `tools/webgpu-shaders.py` pour
  world et worldPhoto : WebGL2 garde ses appels GL historiques. `src/ferro/webgpu-shaders.js` est régénéré.

**Le Spark n'a pas cargo** : ne pas modifier le GLSL ni le WGSL sans me le demander (régénération Naga sur le Mac).
Tout le reste ci-dessous se fait sans compilateur.

À faire :
1. Tests de référence (6 rouges, attendus) :
   - `tests/ferro/renderer-bootbake-webgpu.test.mjs` : ENTRIES + `ground_base`, WORKGROUPS `ground_base:[16,16,1]` ;
     dispatches attendus + `['ground_base',32,32,6]`, `...chain('mip_srgb',512,10,6)`,
     `...chain('mip_average',512,10,6)` (après la chaîne des motifs) ; vérification des mips limitée aux 31
     anciennes, plus une pour les sols ; copies + 10 niveaux sols (cuisson → 'FERRO sols couleur') ; stats :
     `dispatches` 53 avec banque, 28 sans, `bytes.ground` 16777200, `ground:'gpu'` ; essais sans banque et banque
     d'hôte : pipelines + `ground_base`, `mip_srgb` ; échec de création : textures 'FERRO sols …' détruites.
   - `tests/ferro/renderer-ombres-photo.test.mjs` : comme `vent0352 → vent0351`, retirer des sources compilées
     exactement les ajouts 0.3.53 (blocs `#ifdef FERRO_GROUND_LIBRARY … #endif`, ligne `naturalGround`, ligne
     `if(groundLibrary&&recipe<4.5)light*=cavity;`, facteurs `naturalGround`, bloc perspective aérienne) pour
     retrouver les empreintes historiques **sans les changer**. Les traces GL ne doivent pas bouger.
   - dist : `python3 tools/build.py`.
2. Version `FERRO.json` 0.3.53, verrou régénéré, `node --test tests/ferro/*.test.mjs tests/recipes.test.cjs` vert,
   essai navigateur WebGPU de la cuisson (`tests/ferro/boot-bake-webgpu.js`).
3. Propager dans Bitume (`tools/install-ferro.py`), `python3 tools/check-ferro-lock.py`, suites Bitume vertes.
4. Contrôle visuel obligatoire, mêmes poses avant/après : plaine (prairie), route des cimes (roche, neige,
   montagnes lointaines), Marseille (sable, terre), soleil de face (plus de reflet sur la terre). Fps Mac en
   Moyenne. Si le sol tranche trop avec l'ancien rendu, ne régler que la part de teinte d'hôte (`.25`) et la
   macro-variation (`.80+.40*macro`). Rapport et captures : `docs/reprise/rapports/sols-cockpit-20261210/`.

## B. Cockpit (`src/voiture.js`, `src/jeu.js`)

Constat :
- Avant-bras = courbe de Bézier en 6 tronçons de la manchette (BOUT) au coude (`majVolant`, boucle
  `for (let n = 1; n <= 6; n++)` qui calcule ICI) : il plie comme un élastique.
- Os de 27 cm (bras) et 29 cm (avant-bras) dans `articulationPilote` : bras trop court (humain ≈ 33 / 27 cm).
- `champCockpit` : `reglages.champ` vaut 70° **vertical** par défaut (≈ 102° horizontal en 16/9) et `boostFov`
  ajoute jusqu'à +13° en vitesse : le volant paraît loin. Œil `OEIL` [.595,.886,0], volant [1.10,.655,0] : 55 cm,
  distance réaliste ; c'est le champ qui éloigne.

À faire :
1. Avant-bras droit : points ICI sur le segment (manchette + 1,7 cm) → coude, en gardant les dégagements du levier
   et les plis de manche ; os 0,33 / 0,27 ; sur tout le braquage, distance épaule–poignet < 0,58 m (sinon avancer
   `PILOTE_EPAULES` de quelques centimètres).
2. Caméra : défaut 58° vertical, boost plafonné à +4°, œil avancé de 3 cm ; ne pas écraser un champ déjà réglé
   par le joueur. Repère F1 25 : jante ≈ un tiers de la largeur d'écran, avant-bras droits jusqu'aux coins bas,
   gants à 9 h 15, mains jamais lâchées (braquage ≈ ±90 à 110°).
3. Captures avant/après mêmes poses (ligne droite, épingle à braquage maximal) pour le choix de David ; suites
   hud et voiture vertes.

## C. Ensuite (à proposer à David, ne pas lancer sans son accord)

- LOD des arbres : fondu tramé et hystérésis (`render-shared.js` l. 153, bascule franche aujourd'hui), biais
  périphérique de `detail-peripherique.js` adouci.
- Fovéal moins visible : seuils 0.42 / 0.48 / 0.65 / 0.72 et élargissement ×3,6 du filtre en périphérie.
- PhysX (CPU WASM, aucun GPU dans le navigateur) : déjà voitures, décor statique, rayons de roues, contacts
  voiture-voiture, débris. À exploiter : mobilier dynamique (cônes, piles de pneus, panneaux, barrières
  plastique), bac à graviers (traînée, enfoncement), roues détachées ; budget de corps actifs mesuré.
- Lancer de rayons faisable en WebGPU : ombres et occlusion du relief sur la carte de hauteurs, GI/AO d'écran ;
  suréchantillonnage temporel maison (type FSR2/TSR). DLSS (5 compris) est impossible dans un navigateur et sur Mac.
