# Rapport — lot « brume de chaleur » (S5), 9 décembre 2026

Branche `agent/brume-chaleur-20261209`, base `main` b4245d59 (physique p64, runtime 0.2.453 en
production). Agent parallèle sur un lot d'étude borné : la « brume de chaleur » du lot S5 des
saisons-météo (`docs/reprise/SAISONS-METEO-2026-11-28.md`), demande de David du 28/11 : « été
publi en tshirt short lunettes de soleil, vagues de chaleur deformation au niveau bitume etc ».
Les autres items du lot S5 (public en t-shirt/short/lunettes, guirlandes de fanions) sont déjà
livrés (vagues 1 à 4) ; celui-ci ne porte que la brume.

Propriété de fichiers du lot : `src/brume-chaleur.js`, `verifications/brume-chaleur.test.mjs`,
`tools/qualification/brume-captures.mjs`, ce dossier. Rien d'autre n'est modifié : `src/jeu.js`
(agent parallèle), `src/ferro/`, `src/moteur/`, `src/decor.js`, `src/chaussee.js` et
`construire.py` sont en lecture seule — le hook d'intégration est décrit au §5, jamais posé.

## 1. Verdict en un paragraphe

Le moteur FERRO verrouillé offre un crochet d'effets de surface côté jeu (`fx.surfaceGPU`,
`src/ferro/webgpu-renderer.js:869`) et une couleur de scène échantillonnable (`sceneCouleur`) —
mais cette couleur n'existe que dans la passe de superposition, et seulement quand les reflets
d'écran sont allumés ; or le jeu ne les allume que piste mouillée (`avecReflets`,
`src/jeu.js:3852`), jamais par temps sec d'été : la déformation réfractive exacte du bitume sec
est **hors de portée sans changement côté moteur**. Le backend WebGL2 n'a aucun crochet de surface
(zéro occurrence de `surfaceGPU` dans `src/moteur/renderer.js`). Le lot prend donc la voie sûre
et bornée explicitement permise par le mandat : **géométrie animée** — des cartes d'air chaud en
matière fumée de FERRO (`fxSmoke`), dressées sur la chaussée et tournées vers la caméra, poussées
dans la passe transparente à profondeur testée du moteur comme les gerbes d'eau de
`src/traces.js`. Identique en WebGPU et en WebGL2, aucune passe par image, aucune toile, aucun
asset, déterministe au mulberry32 et à l'horloge de course, budget par palier (rien en Légère).
La preuve : suite Node 16/16 et captures avant/après à poses identiques (été, jour, sec) sur le
build de base — la bande de brume occupe le bitume mi-distance (diff moyenne 47 à 79 sur la
bande, 0 au premier plan) et tombe à zéro en hiver (porte de saison prouvée en image). La
capacité FERRO manquante pour la réfraction vraie est décrite au §7 avec son cahier des charges.

## 2. État des capacités du moteur (relevé du 9 décembre 2026)

| Capacité | Où | État pour la brume |
|---|---|---|
| Crochet d'effets de surface côté jeu | `src/ferro/webgpu-renderer.js:869` (`fx.surfaceGPU` avec `dessiner` + `collecter`), 871-878 (les maillages `fx` collectés sortent du pipeline ordinaire), 842-847 (`renderSurface` passe à l'effet `vp`, œil, soleil, ciel, horizon, ambiance, brouillard, `format`, `depthFormat`, `samples`, `sceneCouleur`), 919 et 935 (appels monde puis superposition) | **existe**, WebGPU seulement |
| Couleur de scène (`sceneCouleur`) | `webgpu-renderer.js:935` : passée à l'effet de superposition, `keepWorld ? targets.pre.view : null` ; `keepWorld = hasOverlay && stats.reflections` (905) ; `stats.reflections = config.reflections && stats.bloom && fx.reflections !== 'off'` (884) | **conditionnée** : jamais dans la passe monde ; en superposition seulement si les reflets d'écran sont allumés |
| Allumage des reflets d'écran par le jeu | `src/jeu.js:3852-3860` (`avecReflets`) : `P.effets.reflets` **et** piste mouillée (`REFLET_PRISE = .2` sur `mouille`/`pluie`) | **piste sèche d'été = reflets éteints = pas de `sceneCouleur`** : la réfraction du bitume sec est hors de portée par ce crochet |
| Consommateur existant de `sceneCouleur` | `src/saute-vent-webgpu.js:231-244` (`verreRefractant` échantillonne la scène et dévie l'UV) ; repli non réfractant `verre` quand absente (299) | modèle de réfraction, mais même porte : verre sec = verre sans réfraction |
| Copie bornée de la scène côté jeu | `src/visiere-optique.js:661-686` (`copierScene` : `copyTextureToTexture`/`copyExternalImageToTexture`, réduction à `MAX_SOURCE_PIXELS` = 1 Mpx) puis composition réfractive plein écran (717-722) | **voie de réfraction côté jeu prouvée en production** — mais toile WebGPU dédiée, copie par image, masque écran sans profondeur monde |
| Post-process côté jeu | `post.wgsl` est interne au moteur (tonemap AgX/ferro, bloom, composition) ; le jeu n'envoie que `fx.flash`, `fx.damage`, `fx.pulse`, `fx.brightness` | **aucun crochet** de passe d'image pour le jeu, aucune déformation d'UV exposée |
| Matières procédurales | recettes du moteur (`src/ferro/recipes.js`, `materials.js`, matière 21.125 « asphalte gommé ») | un « bitume ondule » chaud relèverait d'un changement **FERRO canonique**, pas côté jeu |
| Passe transparente à profondeur testée | `render-shared.js:812-824` (`packEffects` : tri arrière-devant, filtre `alpha > .003`), pipeline `fx` en `depthCompare less-equal`, `depthWriteEnabled false` (`webgpu-renderer.js:204-209`) ; WebGL2 : `renderer.js:1354-1374` et 2188 (mêmes matières) | **voie retenue** : identique sur les deux backend |
| Matière fumée d'effet (15) | grain `fxNoise` animé par `uTime`, trous de `billow`, éclairage solaire si `lit` (WebGPU) ; **alpha de bord `pow(dot(normale, regard), .65)`** | utile (turbulence animée) mais le fondu de bord tue toute surface rasante : d'où la carte verticale (§3) |

Bissection faite sur cette hôte (WebGPU SwiftShader inutilisable, « Device was destroyed » ; le
jeu rend donc en WebGL2 ici) : voile couché + matière fumée = invisible (fondu de bord à
l'œil rasant) ; même voile recoloré rouge opaque sans `fxSmoke` = visible ; carte verticale
tournée vers la caméra + matière fumée = bande lisible. D'où les trois choix ci-dessous.

## 3. Voie retenue : cartes d'air chaud, géométrie animée

`src/brume-chaleur.js` pousse, dans la `sortie` du moteur, des cartes en ellipsoïdes aplatis
(`shape: 'sphere'`, `fxSmoke: true`, `lit: true`, `outdoor: true`, `fog: .5`) :

- **dressées** sur la chaussée (pied à 5 cm au-dessus de l'asphalte, haut ≈ 0,9 m) et **tournées
  vers la caméra** (lacet `−yaw` déduit du regard) : la face large regarde l'œil, donc le fondu
  de bord de la matière ne l'efface pas ; une vue de dessus la réduit à une arête, ce qui est
  juste. Un voile couché, vu du pilote à un ou deux degrés au-dessus de la route, n'aurait plus
  que quelques centièmes d'alpha.
- **ni `surface: 'object'` ni vent** : le bruit de la matière fumée se prend sur `vSurface`, qui
  vaut les coordonnées locales pour un objet marqué « objet » — la carte entière prendrait un
  seul tirage et deviendrait un panneau uni. Sans marqueur, `vSurface` suit le monde : grain et
  trous de billow se lisent à travers la carte.
- **tapis roulant déterministe** : ancres espacées de 7 m le long de la chaussée (repère Frenet :
  `B.circuit.echantillon`, `ramener`, `ecart`) ; une carte passée 22 m derrière la caméra est
  réamorcée devant et se laisse réapparaître en 1,2 s (jamais de saut) ; saut de référence
  supérieur à 250 m (bascule de fenêtre, séance, sonde) redispose tout le tapis.
- **ondes lentes bornées** : inclinaison ±0,045 rad, dérive en lacet ±0,03 rad, houle verticale
  ±5 cm, errance latérale ±35 cm, respiration d'alpha ±25 % — tout vient de l'horloge de course
  et de cinq phases tirées au mulberry32 de la graine par carte.
- **portes** : `intensite()` pur — saison été seule, soleil ≥ 0,18 (plein à 0,32 : la direction de
  midi du décor est basse, « circuit des Longues Ombres »), part de nuit nulle (la lune tient la
  place de midi du décor), rampe douce sur pluie (0,02→0,18) et mouille (0,05→0,30), nuage
  ×(1−0,65·nuage) ; cartes sous ouvrage couvert (`B.circuit.dansCouvert`) exclues une à une.
- **budget par palier** : Légère/off 0 carte ; Moyenne 10 cartes / 68 m ; Fine 16 / 110 m ;
  Ultra 24 / 160 m. Fondu proche (4→16 m) pour ne pas velarer le nez, fondu lointain dès 55 % de
  la portée, coupe derrière le plan de regard.
- **aucune allocation à la passe** : pool de 24 objets de rendu né à `creer`, objet d'échantillon
  de traction partagé, stats réécrites ; `liberer` ferme la passe.

Coût : zéro passe par image, zéro toile, zéro DOM ; 10 à 24 instances dans la passe fx existante,
triées et fondues par le moteur. Le draw appelle `B.brumeChaleur.dessiner` — une boucle de 24
itérations avec au plus un `echantillon` par carte.

## 4. Contrat d'appel du module

```js
B.brumeChaleur.creer(graine)            // état + pool (graine = graine de la course)
B.brumeChaleur.dessiner(etat, temps, contexte, sortie)
   // contexte : { c, s, pose, axe, qualite, saison, soleil, nuit, pluie, mouille, nuage, force? }
   //   c      : circuit (B.circuit complet attendu)
   //   s      : abscisse de la voiture suivie (repère du tapis)
   //   pose   : œil de la vue [x, y, z] ;  axe : regard unitaire [x, y, z]
   //   qualite : palier ('off'|'low'|'medium'|'high'|'ultra') ;  saison : profil ou id
   //   soleil : composante y de la direction du soleil ;  nuit : part de nuit 0..1
   //   force  : facultatif, impose l'intensité (sondes)
   // temps : horloge de course. Renvoie etat.stats {force, voiles, dessines, ancrages}.
B.brumeChaleur.intensite(entree)        // pur, 0..1 — testable sans circuit
B.brumeChaleur.liberer(etat)
```

Aucun effet hors de la passe fx : rien n'est posé dans le monde, aucune mutation de la séance,
aucune écriture hors de `sortie` et de `etat.stats`.

## 5. Hook d'intégration dans `src/jeu.js` (décrit, jamais posé par ce lot)

`src/jeu.js` appartient à un agent parallèle : le bloc ci-dessous est à poser **telle quelle**
juste après le bloc `effetsSaison` (vers la ligne 5127 de b4245d59), dans la même fonction de
rendu ; les symboles utilisés (`vueLourde`, `creationTardive`, `P`, `saisonLocale`, `c`, `cam`,
`meteo`, `sortie`, `horlogeReelle`, `AXE_VUE`, `axeCamera`, `session`) y sont tous déjà en
portée. Ajouter `brume-chaleur` à `MODULES` de `construire.py` **en même temps** que ce bloc
(ordre : après `traces`, avant `jeu`).

```js
    // Brume de chaleur (lot S5) : cartes d'air chaud au-dessus du bitume, matière fumée FERRO,
    // passe transparente à profondeur testée ; intensité été/soleil/sec, palier par palier.
    if (vueLourde(S) && S.nature && B.brumeChaleur && saisonLocale) {
      if (!S.nature.brumeChaleur) S.nature.brumeChaleur = creationTardive('brumeChaleur', B.brumeChaleur.creer(S.course.graine));
      const contexte = S.brumeVue || (S.brumeVue = creationTardive('contexteBrume', {
        c: null, s: 0, pose: null, axe: null, qualite: 'low', saison: null,
        soleil: 0, nuit: 0, pluie: 0, mouille: 0, nuage: 0 }));
      contexte.c = c; contexte.qualite = P.palier; contexte.saison = saisonLocale;
      contexte.pose = cam.pos; contexte.axe = axeCamera(cam, AXE_VUE);
      contexte.s = (S.course.voitures[S.suivie || 0] || S.course.joueur || {}).etat.s || 0;
      const soleil = S.nature.ambiance && (S.nature.ambiance.heure && S.nature.ambiance.heure.sunDirection || S.nature.ambiance.midi);
      contexte.soleil = soleil ? soleil[1] : 0;
      contexte.nuit = (S.nature.ambiance || {}).nuit || 0;
      contexte.pluie = meteo.pluie || 0; contexte.mouille = meteo.mouille || 0; contexte.nuage = meteo.nuage || 0;
      B.brumeChaleur.dessiner(S.nature.brumeChaleur, horlogeReelle, contexte, sortie);
    }
```

Libération : là où `S.fx = B.traces.liberer(...)` se fait (jeu.js 910, 1067), ajouter
`S.nature?.brumeChaleur && B.brumeChaleur.liberer(S.nature.brumeChaleur)`. Les rétroviseurs et
la vue J2 peuvent appeler le même bloc avec leur `cam`/`sortie` (même état par séance) ; sans
appel, les glaces restent nettes — choix assumé, à valider par David.

## 6. Preuves

- **Suite Node** : `node verifications/brume-chaleur.test.mjs` — 16 vérifications vertes (contrat,
  portes d'intensité été/soleil/nuit/pluie/mouille/nuage, pool et mulberry32, paliers, placement
  sur la chaussée et face vers le regard, portée, tunnel Haut-Col, tapis roulant et réamorcage,
  saut de référence, déterminisme même graine / graine autre, `force` imposé, `liberer`, entrées
  invalides).
- **Captures** (`tools/qualification/brume-captures.mjs`, build de base `dist/bitume.html` de
  b4245d59, module injecté dans la page + enveloppe de `B.traces.dessiner` — même point de pose
  qu'un hook, aucune modification de source) : trois coupes × quatre poses (cockpit-jeu,
  route-basse, route-haute, poursuite-libre), circuit 1 (`forets-du-pacifique`), `saison ete`,
  `moment jour`, `meteo sec`, scène épinglée (voitures immobilisées à chaque dessin), phase
  d'animation laissée libre (horloge propre à la sonde ; les horloges de la séance restent près de
  zéro dans cet état headless). Fichiers `captures/*.jpg` + `rapport-<coupe>.json` (debug :
  force, soleil, nuit, tours par appel).
  - `avant` : build seul — témoin.
  - `apres` : module injecté, force 0,922, 14-15 cartes poussées par appel de vue principale.
    Diff image avant/après : bande mi-distance y 280-320, moyenne 47 à 79 par pixel sur la bande ;
    premier plan (y ≥ 340) : 0 (fondu proche) ; ciel et arbres : bruit de compression seulement.
    La bande est lisible en poursuite-libre ; en cockpit-jeu et en WebGL2 elle reste douce (voir
    limites).
  - `controle-hiver` : module injecté mais saison hiver — force 0, 0 carte poussée, diff avant/
    hiver ≈ bruit (0,48 à 0,6 sur image entière) : la porte de saison est prouvée en image.
- **Aucune mesure de performance** : WebGPU SwiftShader meurt sur cet hôte ; jamais de FPS
  matériel annoncé. Le coût déclaré (instances fx dans une passe existante, aucune passe par
  image) reste à mesurer sur machine réelle via `tools/qualification/banc-fluidite.mjs`.

## 7. Limites et capacité FERRO manquante (cahier des charges pour un lot moteur)

Ce que le lot ne fait pas : la brume **éclaircit et troublesse** l'air au-dessus du bitume ;
elle ne déforme pas les silhouettes. La « déformation au niveau bitume » de David exige de
dévier l'image de la scène — il faut la couleur du monde **et** sa profondeur au-dessus de la
route, ce que le moteur verrouillé ne donne à aucun effet côté jeu par temps sec.

Deux voies, à trancher par David / lot moteur (règle AGENTS : le correctif appartient à FERRO
canonique, puis se propage par le verrou) :

1. **Côté moteur (recommandé)** : étendre `renderSurface` pour que la passe **monde** reçoive
   aussi une couleur de scène et la profondeur du monde quand un effet de surface est présent :
   copier la couleur monde dans une cible dédiée dès qu'un `worldSurface` est détecté
   (`webgpu-renderer.js:905-919`, `prepareFrameTargets:644`), et passer `targets.pre.view` + la
   vue de profondeur à `surface.dessiner`. Coût : une copie plein écran par image **uniquement**
   quand la brume (ou un futur effet monde) est active ; bénéfice : réfraction avec occultation
   correcte (profondeur), dans la passe monde, sur les deux passes existantes. Propagation :
   version qualifiée de FERRO, `FERRO.lock.json`.
2. **Côté jeu, sans changement moteur** : généraliser la copie bornée de `src/visiere-optique.js`
   (1 Mpx) vers une bande masquée « route » : le module projeterait le ruban de chaussée en
   espace écran (projection circuit + caméra) et composerait la copie déviée sur une toile
   dédiée. Limites : WebGPU seulement (pas de WebGL2), une copie par image, pas de profondeur
   monde (les voitures devant la bande onduleveraient avec), toile et DOM supplémentaires.

Limites assumées du prototype actuel :
- En WebGL2 (hôte de capture), la matière fumée d'effet n'a pas de terme solaire (`lit` non lu
  par le GLSL d'effet) : la bande y est plus douce qu'en WebGPU, où `lit` éclaire les cartes. Le
  jugement visuel final revient à une machine réelle (Mac/RTX).
- Les cartes sont des volumes lumineux : en très forte chaleur avec voitures à l'arrêt devant la
  bande, les voitures seront légèrement voilées par la carte qui les précède (pas d'occultation
  par profondeur) — visible seulement en vue très rasante.
- La brume est éteinte dès qu'il pleut ou que la piste mouille (physique : pas de mirage sur bitume
  mouillé) et la nuit (la lune tient la place de midi du décor : seule la part de nuit distingue).
- Les guirlandes de fanions et les tenues d'été du lot S5 ne sont pas de ce lot (déjà livrés).

## 8. Fichiers du lot

- `src/brume-chaleur.js` — module (contrat §4, hook §5).
- `verifications/brume-chaleur.test.mjs` — suite Node, 16 vérifications.
- `tools/qualification/brume-captures.mjs` — captures de preuves avant/après/contrôle.
- `docs/reprise/rapports/brume-chaleur-2026-12-09/` — ce rapport + `captures/`.