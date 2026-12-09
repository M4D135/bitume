# Rapport de smoke d'intégration — BITUME 0.2.454

Date : 9 décembre 2026. Agent : smoke-02454 (vérification d'intégration, aucun code jeu modifié).
Page fumée : `dist/bitume.html`, sha256 `108e997ca7153b032e95df582c140c645485b9dfb7bd8ce4a550de00a16b5f1d`,
version affichée `V0.2.454`. Branche : `agent/smoke-02454-20261209` (base main `3468ce69`).

## 1. Mandat et procédure

Fumer la page construite dans la boucle de rendu réelle du navigateur (les couverts Node ne la traversent
pas), par les chemins publics : `BITUME_JEU.reference / avancer / preparer / defis / replay`, touches
réelles (`Input.dispatchKeyEvent`), clics DOM des menus. Aucun code jeu modifié ; aucun correctif posé.

Outils écrits pour ce lot (jetables, versionnés avec le rapport) :

- `tools/smoke-integration-02454.mjs` — smoke complet (titre, brume, grêle, tunnel, Revoir, Défis,
  noterDefis, bascules), collectes console/pageerror/Log avec phase et état de page horodatés ;
- `tools/sonde-smoke-02454.mjs` — sonde focale (compte des lots, direction du plantage, grêle en détail,
  panel Défis, noterDefis sur circuit unique) ;
- `tools/sonde2-smoke-02454.mjs` — instrumentation `B.grele.avancer/dessiner`, fonte en temps de jeu long,
  diagnostic de la pagination des réglages ;
- `tools/sonde3-smoke-02454.mjs` — grêle à qualité légère (horloge moins bridée) : tapis et fonte, et
  panel « Défis » par le chemin public titre → Réglages → onglet Pilotage → pagination.

Mécanique Chrome : `--headless=new`, groupe de processus détaché tué par PID de groupe
(`process.kill(-pid)`), jamais par motif de commande ; profil jetable ; CDP sans dépendance
(Node 24, WebSocket global), calqué sur `tools/banc-navigateur.mjs` et
`tools/qualification/brume-captures.mjs`. Captures : export de toile (`#scene.toDataURL` dans la frame du
jeu, variance de pixels vérifiée) ; repli `Page.captureScreenshot` seulement quand l'export de toile est
illisible (écrans de menu et résultats, où le canvas 3D n'est pas redessiné — le repli photographie la
page compositée, y compris l'habillage). Aucune mesure de performance revendiquée : rendu logiciel.

## 2. Environnement

- Chrome 158.0.8127.36 (`/usr/bin/google-chrome`), headless=new, fenêtre 960×540.
- Moteur : **WebGL2 forcé** (`?moteur=webgl2`). WebGPU SwiftShader meurt « Device was destroyed » sur cet
  hôte ; la détection graphique au premier lancement tombe donc sur son repli (`motif rendu_webgl2`,
  méthode passive) — comportement attendu du repli, pas une erreur.
- Backends/rendu relevés : `backend: webgl2`, `WebGL 2.0 (OpenGL ES 3.0 Chromium) | ANGLE (Google,
  Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0)), SwiftShader driver)` ; `gpuModeste: false` ;
  palier global `medium` (gouverneur), séances de référence filmées au palier `high`.
- PhysX prêt (`FPhysX.isReady()` vrai) ; modules présents : `brumeChaleur`, `grele`, `replay`, `defis`,
  `chaussee`.
- **Horloge de jeu très lente sur cet hôte** : cadence à images longues (rendu logiciel), horloge de course
  mesurée à 0,029× le temps réel en qualité `high` (2 542 pas abandonnés, ~1,3 s CPU par image rendue),
  0,294× en qualité `low`. Toutes les constantes physiques vites en temps de jeu (chute des grêlons,
  `DELAI_FONTE` = 20 s de temps de jeu) demandent donc plusieurs minutes réelles. C'est une limite de
  l'hôte, pas un défaut du jeu ; elle est rappelée aux endroits concernés.

## 3. Chemins fumés (boucle de rendu réelle)

### 3.1 Écran titre et démarrage

Chargement, détection graphique passée par son repli WebGL2, écran titre atteint, capture `01-titre`.
`BITUME_JEU` exposé après PhysX. Zéro erreur pendant tout le démarrage.

### 3.2 BRUME DE CHALEUR (lot S5) — fumé, porte ouverte et porte fermée

Séance `reference` route-des-cimes, été / jour / sec, qualité high, cockpit, rétroviseurs oui, 25 s de
simulation puis frames rendues (`etats.json`, phase `brume-ete`) :

- `session.nature.brumeChaleur.stats` = `{ force: 0.9059, voiles: 16, dessines: 12, ancrages: 2 }` —
  des cartes d'air chaud sont poussées à la passe (budget `high` : 16 cartes) ;
- entrées de la porte relevées : saison été, `soleilY` = 0.309 (≥ seuil 0.18), nuit 0, pluie 0, mouille 0,
  nuage 0.12, pas sous voûte ;
- témoin hiver, même circuit et mêmes conditions sinon : `stats` = `{ force: 0, voiles: 0, dessines: 0,
  ancrages: 0 }` — la porte de saison ferme bien le module ;
- captures `02-brume-ete-cimes.png`, `03-brume-hiver-temoin.png` (export de toile, variance 2207 et 2722).

Aucune erreur console ni pageError pendant ces deux séances.

### 3.3 GRÊLE (lots M2 + grele-suite) — fumé en partie, limites d'hôte documentées

Séance été / pluie / force forte (route-des-cimes), qualité high :

- météo de séance relevée : `{ pluie: 0.75, grele: 0.6, mouille: 0.776, nuage: 0.85 }`,
  `B.grele.intensite(meteo)` = 0.6 — le climat été+pluie porte bien la grêle ;
- grêlons en l'air : `stats.air` 32 à 53, objets poussés à la passe (sonde instrumentée : 244 à 524
  pousses air sur les séances) — **fumé** ;
- `B.grele.avancer` bien appelé à côté de `majMeteo` dans la boucle (sonde : un appel par image rendue,
  `ctx.dt` = `dtImage`) ; `B.chaussee.lierGrele(S.grele)` sans erreur à la création, `lierGrele(null)`
  sans erreur aux fermetures et bascules ; lectures `B.chaussee.lireGrele` fonctionnelles (0 quand aucun
  tapis sous les roues — aucune couverture n'était sous la voiture dans nos fenêtres) ;
- dépôt au sol : cellules du tapis déposées dans la Map (`cellules` 16 à 58 selon la séance) — **fumé** ;
- **tapis dessiné : non observé** (0 poussée `tapis`). Raisonnement exact : la passe ne dessine que les
  cellules à 46 m de la caméra (`DESSIN`), or sur cet hôte l'horloge de jeu avance 30 à 100 fois moins
  vite que le temps réel : les cellules déposées restent derrière la voiture hors de portée pendant toute
  nos fenêtres d'observation (`cellulesDans46m` = 0 relevé en sonde 3). Le hook lui-même est prouvé
  vivant (pousses air, cellules déposées, `stats` mis à jour) ; c'est la géométrie dépôt/portée sur horloge
  bridée qui n'a pas coïncidé. À reconfirmer sur machine temps réel ;
- **fonte : non observée en qualité high, observée en qualité low**. High : 60 s de sondes réelles =
  ~2 s de temps de grêle, `ageMax` loin des 20 s de `DELAI_FONTE`. Low (sonde 3) : horloge 0,294×,
  après coupure de la pluie et de la grêle (`pluie = 0`, `pluieFixe = 0`, `grele = 0`), `ageMax` 20.6 s >
  `DELAI_FONTE` 20 s et `stats.fonteEau` > 0 (2,9×10⁻⁸ à la première observation, rampe
  `lisse(20, 40, âge)` qui vient de s'ouvrir) — **fonte fumée dans la boucle réelle** ; `mouille` séchée
  pendant l'attente (0,856 → 0,694), l'apport de fonte étant trop ténu pour se voir à cette échelle ;
- captures `04-grele-air-tapis.png`, `05-grele-fonte.png`, `13/14-grele-sonde*`, `17/18-grele-*`,
  `20-grele-legere-pluie.png`, `21-grele-legere-fonte.png`.

Zéro erreur pendant toutes les séances grêle.

### 3.4 TUNNEL et OEIL DES GLACES (lot A4) — fumé

Route-des-cimes (identité historique Haut-Col, thème montagne → `c.tunnel` = 4276.6–4581.3 m), départ
40 m avant la voûte (`depart: 'tunnel'`), cockpit + rétroviseurs actifs, traversée pas à pas :

- trajectoire relevée : `dansTunnel` vrai à s = 4515 (et second passage couvert à s ≈ 6579), œil
  principal `lumiere` 1.141 sous la voûte puis 1.043 → 1.001 à la sortie (adaptation de l'œil dans les
  deux sens) ; lampes de tunnel retenues 3 à 4 pendant le passage, 0 en extérieur ;
- `oeilGlace` (src/jeu.js:3891) est appelé par chaque glace rendue (`majGlaces`, src/jeu.js:4490) à
  chaque image avec la caméra propre de la glace : rétroviseurs actifs pendant toute la traversée,
  **zéro erreur console ni pageError** — l'adaptation de luminance des glaces traverse sans hooook ;
- captures `06-tunnel-dedans.png` (voûte, lampes, portail, glaces sombres sous la voûte),
  `07-tunnel-sortie.png`.

### 3.5 REVOIR (lot L7) — fumé aux touches réelles

Pendant une course en cours (`type: 'course'`, hors ligne), touches envoyées par `Input.dispatchKeyEvent` :

- `V` → `BITUME_JEU.replay` = `{ actif: true, t: 61.58, debut: 31.61, fin: 71.58, vitesse: 0.25,
  vue: 'tv', ecrits: 1200, capacite: 1200, duree: 39.97 }` — anneau plein, caméra TV d'ouverture ;
- `↓ ↓` → allure 0.1 (ralenti) ; `→` → saut de +5 s (t 61.58 → 66.70) ; `C` → vue cyclée
  (`tv` → `aileron-avant`) ; `Espace` → pause (`vitesse: 0`) puis reprise ;
- sous-message affiché : « ↑ ↓ allure · ← → saut · Espace pause · C vue · V ou Échap pour sortir » ;
- `V` → relecture refermée (`actif: false`), horloge de course restaurée à sa valeur de sauvegarde
  (71.82 s après fermeture contre 71.80 s lue à l'ouverture ; les 0.35 s d'écart avant ouverture sont les
  frames réelles entre la relève et la touche) ;
- télémétrie : `B.replay.telemetrie` exposé et caméra TV active à l'ouverture ; la couche de télémétrie
  n'a pas été relevée chiffre par chiffre (voir §6) ;
- capture `08-replay-tv.png`.

Zéro erreur pendant toute la séquence Revoir.

### 3.6 DÉFIS (lot L8) — panel fumé, noterDefis fumé

- Panel : chemin public titre → « Réglages » → onglet **Pilotage** → pagination « RT › » jusqu'à la
  page 3/5 : fieldset `#reglages-defis` visible (`offsetParent` non nul), contenus exacts :
  « Épreuve de la semaine 2026-W50 : Circuit des Longues Ombres · 4 tours · rivaux faciles · printemps ·
  jour · variable », « Carrière : Novice · 0 points · 0 course … », fiche du pilote, bouton
  « Rider la Défi de la semaine ». Capture `22-defis-onglet-pilotage.png`. (Le panel vit dans l'onglet
  Pilotage, après le fieldset « Niveaux de réalisme » ; il n'est pas sur la première page de l'onglet
  Image — premier relevé trompeur, corrigé en sonde 3.)
- API : `BITUME_JEU.defis` = `{ tirage: { cle: '2026-W50', circuitId: 'forets-du-pacifique', tours: 4 },
  carriere: { courses: 0, … }, seances: [] }` avant course ;
- `noterDefis` : séance réelle d'un tour (`preparer`, route-des-cimes — circuit unique, voir §4 pour le
  plantage de bascule), course menée à son terme par `avancer(n, true)` puis session rendue non-essai
  (`session.essai = false`, manipulation console documentée, la garde d'essai étant précisément ce que
  l'on fume) : écran `resultats`, « Arrivée · 6e », 12 lignes, et **carrière notée** :
  `{ courses: 1, victoires: 0, podiums: 0, maj: '2026-12-09' }`, tableau persisté dans `localStorage`
  (`semaines: 0` car la course n'est pas sur le circuit de l'épreuve de la semaine — comportement correct
  de `noterDefis`). Capture `16-resultats-noterdefis.png`.

Aucune erreur sur ce chemin (la garde `typeof noterDefis` et le try/catch interne n'ont jamais eu à
s'exprimer en erreur).

### 3.7 PHYSIQUE p64 — piste vivante

Dépôt de caoutchouc au pas : cellules Map monde relevées vivantes pendant les séances
(`B.chaussee.etatPiste().cellules.size` : 68 à 1 391 selon circuit et distance roulée, y compris après
bascule : 198 → 867 cellules sur le nouveau circuit). **Aucune erreur ne vient des Map monde** pendant
aucune séance, y compris pendant les frames où le rendu était déjà tué par le plantage du §4 (la
simulation, elle, vivait : l'horloge avançait, le caoutchouc se déposait).

### 3.8 Bascules de circuit et de conditions

- cimes → cimes (saisons/météo différentes) : propre, zéro erreur ;
- grand-huit → cimes (peu de lots → beaucoup) : propre quand le curseur de maintien est dans l'intervalle
  (sonde 1 : 0 erreur) ;
- cimes → grand-huit (1 324 lots → 568 lots) : **plantage du §4** (rendu tué, simulation vivante) ;
- la bascule des fenêtres de la Route sans fin (`B.grele.adopter`) n'a pas été fumée (§6).

## 4. Erreurs observées, diagnostic et correctif décrit (non posé)

### 4.1 Liste

Smoke principal (`etats.json`) : **712 erreurs**, toutes identiques, toutes un `pageerror` sauf une
console-error de préparation :

```
TypeError: Cannot read properties of undefined (reading 'foret')
    at rendreImage (file:///…/dist/bitume.html?moteur=webgl2:122042:79)
    at image (file:///…/dist/bitume.html?moteur=webgl2:125996:45)
```

- 1 console-error en phase `noter-defis` : « BITUME : préparation de la séance TypeError: Cannot read
  properties of undefined (reading 'foret') » (le `preparer` de grand-huit la retourne dans son compte
  rendu, `erreur` non nul) ;
- 259 pageErrors en phase `noter-defis`, 6 en `bascule-grêle`, 386 en `bascule-sec`, 60 en `fin`.

État de la page au moment (sonde d'état attachée aux évènements) : juste après une bascule vers un
circuit à **moins de lots** que le précédent (route-des-cimes 1 324 lots → grand-huit 568 lots) ;
`rendreImage` lève à chaque frame (la boucle rAF continue, le rendu est mort) ; la simulation vit
(horloge, classement, caoutchouc) ; `S.grele` et `S.nature.brumeChaleur` ne sont jamais créés (les hooks
grêle/brume sont plus bas dans `rendreImage`, après le point de plantage) ; l'écran reste `course` et les
résultats ne s'affichent jamais (c'est ce qui a bloqué `noterDefis` sur grand-huit, re-fumé sur
route-des-cimes au §3.6).

Avertissements (12, tous « BITUME : public indisponible / public des rétroviseurs indisponible —
Error: Public : périphérique WebGPU indisponible ») : attendus dans le repli WebGL2 (le public des
tribunes exige un périphérique WebGPU) ; ce sont des avertissements, pas des erreurs.

### 4.2 Localisation du hooook fautif

`src/jeu.js:4733` (et même défaut en miroir `src/jeu.js:4737`) :

```js
4728  let curseurMaintien = 0, curseurMaintienRetro = 0;
4729  function rendreImage(S, alpha, dtImage) {
4731    if (scene?.decor?.lots?.length && rendu?.preparerLot) {
4732      const nL = scene.decor.lots.length, pasL = Math.min(cadenceDouce ? 6 : 32, nL);
4733      for (let k = 0; k < pasL; k++) { if (!scene.decor.lots[curseurMaintien].foret) rendu.preparerLot(curseurMaintien, false); curseurMaintien = (curseurMaintien + 1) % nL; }
```

Les curseurs `curseurMaintien` / `curseurMaintienRetro` sont globaux au module et **ne sont jamais
remis à zéro ni bornés au changement de scène** (aucune autre occurrence dans le fichier). La lecture
`scene.decor.lots[curseurMaintien]` précède l'application du modulo : dès que la scène précédente avait
plus de lots que la nouvelle (curseur ≥ `nL`), le premier indice lu est hors tableau, la lecture de
`.foret` porte sur `undefined`, et l'exception tue chaque frame du rendu. Le modulo n'arrive qu'après la
lecture — le curseur ne se réaligne jamais. Direction confirmée par les relevés : grand → petit plante,
petit → grand ne plante pas, même circuit ne plante jamais ; l'ampleur dépend de la position du curseur
à la bascule (d'où 0 erreur sur une bascule grand-huit de sonde 1, 712 sur celle du smoke principal).

Généalogie : la lecture non gardée `.foret` a été introduite par `db1dfd05` (« Densifier la nature par
vue et dégager le couloir des stands », 0.2.404, p61) ; les curseurs eux-mêmes datent de 0.2.346/0.2.356.
**Ce n'est pas un raccord de la vague 5 (0.2.454)** — mais c'est un défaut réel, atteignable par les
chemins publics de menu (toute bascule d'un circuit à beaucoup de lots vers un circuit à moins de lots),
et il bloque deux fumeuses de ce lot (noterDefis sur grand-huit, bascule grêle → sec).

### 4.3 Correctif décrit (non posé — pas ma propriété)

Deux formes exactes, au choix du propriétaire du code :

1. Bornée au point de lecture, `src/jeu.js:4733` et `4737` : lire par un indice replié sur la scène
   courante, par exemple
   `const k = curseurMaintien % nL; if (scene.decor.lots[k] && !scene.decor.lots[k].foret) rendu.preparerLot(k, false);`
   (idem `curseurMaintienRetro % nR` sur `retro.lots`) ; ou, plus simplement, replier le curseur avant la
   boucle : `if (curseurMaintien >= nL) curseurMaintien = 0;` (et pareil pour le rétro).
2. Mieux : remettre les deux curseurs à 0 à l'endroit où la scène est remplacée (affectation de `scene` /
   reconstruction du décor, au lancement d'une séance), pour que le maintien ne hérite jamais d'un indice
   d'une autre scène. La forme 1 suffit à faire cesser le plantage ; la forme 2 supprime la cause.

Vérification proposée au correctif : fumer de nouveau cimes → grand-huit → cimes (les deux directions)
dans Chrome headless WebGL2 ; plus les suites Node existantes (rien ici n'a été modifié).

## 5. Ce qui n'a PAS pu être fumé, et pourquoi

- **WebGPU** : « Device was destroyed » sur cet hôte (SwiftShader WebGPU) ; repli WebGL2 obligatoire ici.
  Le rendu WebGPU de la 0.2.454 n'est pas fumé par ce lot.
- **Tapis de grêle dessiné** (objets au sol dans la passe) et **fonte continue en qualité high** : horloge
  de jeu 0,029× (high) / 0,294× (low) du temps réel sur cet hôte ; la fonte a été observée en low
  (§3.3), le dessin du tapis jamais (géométrie dépôt/portée 46 m sur horloge bridée). Chiffres au §3.3 ;
  à reconfirmer sur machine temps réel.
- **Bascule des fenêtres de la Route sans fin** (`B.grele.adopter`, caoutchouc et tapis en coordonnées
  absolues) : non fumée — parcours temps réel avec flux worker, durée hors périmètre smoke.
- **Télémétrie du Revoir** : exposée (`B.replay.telemetrie`, caméra TV) mais pas relevée chiffre par
  chiffre ; les commandes, l'allure, les sauts, les vues, la pause et la restauration d'état le sont.
- **Manettes physiques, audio (aucun geste réel), jeu en ligne/WebRTC, écran partagé à deux** : hors
  périmètre de ce smoke.
- **Aucun FPS matériel n'est revendiqué** : rendu logiciel SwiftShader ; les intervalles d'images de cet
  hôte ne qualifient rien.

## 6. Captures

`docs/reprise/rapports/smoke-02454-20261209/captures/` — 22 fichiers :

| Fichier | État | Mode |
|---|---|---|
| 01-titre.png | écran titre, V0.2.454 | repli (canvas 3D non dessiné au titre) |
| 02-brume-ete-cimes.png | brume active, été/jour/sec | toile (variance 2207.5) |
| 03-brume-hiver-temoin.png | témoin hiver, aucune carte | toile (2721.9) |
| 04-grele-air-tapis.png | grêle pluie forte, high | toile (1852.5) |
| 05-grele-fonte.png | après coupure pluie/grêle | toile (2362.7) |
| 06-tunnel-dedans.png | sous la voûte, lampes, glaces | toile (506.1) |
| 07-tunnel-sortie.png | sortie du tunnel | toile (2439.9) |
| 08-replay-tv.png | relecture (vue cyclée après TV) | toile (2305.3) |
| 09-defis-panel.png | réglages, onglet Image page 1 (panel en Pilotage) | repli |
| 10-resultats-defis.png | grand-huit, rendu tué par le plantage §4 | repli |
| 11-bascule-avant-grele.png | séance grêle avant bascule | toile (2102.6) |
| 12-bascule-grand-huit-sec.png | après bascule, rendu tué | repli |
| 13-grele-sonde.png / 14-grele-fonte-sonde.png | sondes grêle high | toile |
| 15-defis-panel-visible.png | (réplique 09, avant diagnostic pagination) | repli |
| 16-resultats-noterdefis.png | arrivée 6e, noterDefis noté | repli (habillage composité) |
| 17-grele-instrumentee.png / 18-grele-fonte-longue.png | instrumentation high | toile |
| 19-defis-pagine.png | diagnostic pagination | repli |
| 20-grele-legere-pluie.png | grêle qualité low, pluie | toile |
| 21-grele-legere-fonte.png | fonte observée (low) | toile |
| 22-defis-onglet-pilotage.png | panel Défis visible, onglet Pilotage 3/5 | repli |

Les « replis » correspondent aux écrans où le canvas 3D n'est pas redessiné (menus, résultats, rendu tué) :
l'export de toile y est illisible (variance nulle), le repli photographie la page compositée. En WebGL2 ce
repli est légal ; l'interdiction visait WebGPU.

Fichiers de relevés : `etats.json` (smoke principal : journal, erreurs horodatées par phase, anneau
d'états), `sonde.json`, `sonde2.json`, `sonde3.json`.

## 7. Verdict honnête

**La vague 5 intégrée (0.2.454) fume propre dans la boucle de rendu réelle sur les six raccords demandés**
— brume de chaleur (porte ouverte et témoin hiver), grêle (grêlons en l'air, dépôt au sol, fonte observée
en qualité low ; dessin du tapis non observé sur cet hôte, chiffres au §3.3), oeil des glaces du tunnel
(zéro erreur, adaptation de l'œil et lampes relevées), Revoir aux touches réelles (ralenti, saut, vues,
pause, restauration), panel Défis et `noterDefis` (carrière notée, tableau persisté), piste vivante p64
(Map monde sans erreur) — **avec un seul défaut bloquant, préexistant à la vague 5** : le plantage
`TypeError: Cannot read properties of undefined (reading 'foret')` de `src/jeu.js:4733`/`4737` (curseurs
de maintien de lots non bornés au changement de scène, introduit en 0.2.404/p61), qui tue le rendu à
toute bascule d'un circuit à beaucoup de lots vers un circuit à moins de lots (712 erreurs relevées,
simulation épargnée). Correctif décrit au §4.3, non posé. Aucune autre erreur console ni pageError sur
l'ensemble des chemins fumés ; 12 avertissements « public indisponible » attendus dans le repli WebGL2.