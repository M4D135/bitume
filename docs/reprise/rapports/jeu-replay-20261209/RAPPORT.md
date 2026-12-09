# RAPPORT — agent jeu-replay, 9 décembre 2026

Branche `agent/jeu-replay-20261209` (base main `237b8426`). Trois sous-lots, dans l'ordre du mandat :
anti-coincage IA (L-rouge de Spark), « Revoir » (L7), niveaux de réalisme (L11). Français, pas d'emojis ;
la simulation reste déterministe au pas fixe de 1/120 s ; hasard mulberry32 à graine conservé.

## Sous-lot 1 — anti-coincage IA (`src/course.js`, commit `75bcf438`)

### Diagnostic confirmé sur place

`verifications/course.test.mjs` (course 2 tours, 12 voitures, graine 42) : le rival 11 sort de la piste
vers t ≈ 115 s (s ≈ 376 m, d ≈ −8,8 m) et **rampe** à 0,1–0,23 m/s pendant ~120 s (d dérive jusqu'à
−12,5 m), au lieu d'être arrêté. La course se termine à t = 301 s avec 10 voitures sur 12 : l'assertion
« rival fini » est rouge. Deux causes, mesurées pas à pas :

1. le plafond de trafic (`cible = od.v + max(0, gap − 3) × 0,9` dans le bloc « devant ») borne la vitesse
   visée de la voiture **en remise en piste** derrière la voiture du joueur, arrêtée hors piste dans son
   couloir (commande neutre du test) : cible ≈ 0,15 m/s ;
2. `ia.bloque` ne s'accumule jamais : `intention` exige `cible > 2` (ou `retourBloque`, cap à l'envers) ;
   avec cible ≈ 0,15, pas d'intention, pas de blocage, donc pas de secours après 15 s. La voiture n'est
   « pas volontairement à l'arrêt » : elle rampe.

### Correction (deux changements chirurgicaux dans `commandesIA`)

1. le plafond de trafic ne s'applique plus à une voiture en remise en piste **que la voiture du couloir a
   déjà arrêtée** : `if (!recuperer || od.v >= 1) cible = Math.min(cible, lim)`. En piste, et partout où la
   voiture du couloir roule encore, le plafond tient toujours ;
2. la rampe compte pour le blocage : `const rampe = recuperer && e.v < .5` ajoutée à `intention`. Hors
   piste, gaz tenu et vitesse quasi nulle, la voiture n'attend pas volontairement ; le secours de 15 s
   continues (accident, remise en piste en 0,65 s — décision David du 16/11) reste le dernier recours.
   L'attente volontaire (vitesse visée nulle en piste, `ia-reprise.test.mjs`) reste exclue.

### Preuves

- `verifications/course.test.mjs` : **11/11 vert**, sans assouplir une assertion (critère d'acceptation).
- Le rival 11 repart maintenant en ~8 s par reprise progressive (t ≈ 115 hors piste, t ≈ 125 de nouveau en
  piste), sans secours ni accident ; mesure sur le même scénario que le test.
- Les 45 suites chargeant `course.js` sont vertes : course, stands (18 vérifications), ia, ia-attaque,
  ia-epaves, ia-pont-larche, ia-reprise, obstacles-degagement, physx-degagement, course-musclee, drapeaux,
  depart-lance, simulation-sorties, determinisme-simulation, route-sans-fin ×3, strategie-stands ×3,
  physique-stands, physx-stands, conditions-course ×3, parcours-ouvert, chronometrage, adherence-chaussee,
  chaussee-preparation, conduite-criteres, echappement, effets-allocation, hud-pneus, hud-tableau-bord,
  minimap-zoom, options-image, physx-circuits, pneus, prets-enligne, relectures-phase2,
  signalisation-rubans, split-screen, traces, usure-integration, voiture.

### Limites et essai rejeté

- La version large du changement 1 (plafond relâché pour toute remise en piste) a été essayée puis
  **rejetée** : elle cassait `stands.test.mjs` (dans le scénario écran partagé, un rival relâché heurtait
  la voiture B arrêtée). La version étroite (`od.v >= 1`) la préserve.
- Le secours de 15 s n'a pas eu à se déclencher sur ce scénario ; il reste le filet pour les coincages
  hors piste sans voiture du couloir (repli contre un obstacle, poche fermée).

## Sous-lot 2 — L7 « Revoir » (`src/replay.js` neuf, `src/jeu.js`, `construire.py`)

### Architecture

La course étant déterministe au pas fixe, enregistrer suffit : pas de re-simulation.

- `src/replay.js` (module neuf, s'exécute aussi dans Node) : anneau borné en mémoire (`Float32Array`),
  l'ancien instantané écrasé en premier. Par instantané : horloge et temps de course, puis 13 valeurs par
  voiture (s, d, v, cap = psi + beta, rapport, frein, gaz, position, progression, tours, roule, braquage,
  états fini/abandon). 30 Hz (un instantané tous les 4 pas), capacité 1 200 instantanés = 40 s =
  **758 400 octets**, mesurés dans le navigateur. Relecture par interpolation : s et cap prennent le plus
  court chemin (traversée de la ligne et de ±π), les valeurs discrètes (rapport, place, tours, état)
  viennent de l'instantané gauche. Ralenti = horloge de relecture avancée d'une fraction du pas ; retour
  arrière = avance négative ; pauses et sauts bornés aux extrémités de l'anneau. Télémétrie : vitesse en
  km/h, cap en degrés, g longitudinal (dérivée de la vitesse) et latéral (v² × courbure), rapport, place.
  Aucun hasard, aucune écriture dans la course : lecture pure.
- Hooooks dans `src/jeu.js` (propriétaire unique cette vague) :
  - `pasSimulation` cède la main à `pasReplay` pendant la relecture (la course vivante est gelée, pas un
    pas de plus) ;
  - `B.replay.enregistrer(anneau, course)` à chaque pas d'une séance de course seule (anneau créé par
    séance ; jamais en ligne — les états distants ne font pas une relecture vraie — ni en démo, ni vitrine) ;
  - touche **V** ouvre et referme ; en relecture : ↑ ↓ allure (×0,1 à ×4), ← → saut de 5 s (retour
    arrière), Espace pause, **C** vue TV ↔ vue libre (les six vues du joueur), Échap/P/V sortent ;
  - caméras TV : le réalisateur existant (`src/realisateur.js`, lecture seule) tient la course relue
    (`B.realisateur.tenir(S.replay.real, co, null, null, …)`) — mêmes plans, mêmes coupes que la démo ;
    vue libre : caméras du joueur sur la voiture du joueur ;
  - HUD de télémétrie `#h-replay` (bandeau + données, 10 Hz comme le radar), créé par `jeu.js` et non par
    `src/index.html` (même pattern que le « Tableau de bord » de la vague 2) ;
  - overlay : la relecture écrit ses états interpolés dans la course gelée (poses par `remplirPoses`,
    `v.distant` pour contourner les corps PhysX), et `fermerReplay` restitue **tous** les champs
    enregistrés (états de caisse, roule, progression, tours, fini, abandon, position, distant, horloge,
    temps, classement) ;
  - `BITUME_JEU.replay` : ouverture/fermeture et état pour les captures et les essais.
- `construire.py` : deux lignes dans `MODULES` (`replay.js`, `niveaux-realisme.js`) — **hook hors
  propriété**, consigné ici pour l'intégrateur : sans elles les modules ne seraient pas dans la page.

### Preuves (captures/ et rapport.json, build `11a280f9380b4c14`)

- `00-course-vivante.png` / `01-relecture-libre-pose-H.png` : la course vivante puis la relecture gelée à
  la fin de l'anneau, même caméra poursuite — **même pose** : s, d, v, cap comparés bit à bit avec le
  dernier instantané de l'anneau (`poseIdentiqueInstantane: true` dans rapport.json) ;
- `02-relecture-tv.png` : caméra TV choisie par le réalisateur sur la course relue (plan `aileron`,
  sujet 10, motif `duel` — lu dans `S.planVu`) ;
- `03-relecture-ralenti.png` : ralenti ×0,25, 1,2 s avant la pose, même caméra TV ; bandeau lisible dans
  le DOM : « REPLAY · ×0,25 · 1 s / 2 s » + « 229 km/h · cap 354° · g 0,1 / −0,0 · rapport 6 · P2 / 12 » ;
- `04-retour-course.png` : retour à la course vivante après fermeture — horloge et états restitués à
  l'identique (`restitutionApresSortie: true`, horloge 7,925 s identique avant ouverture et après
  fermeture) ;
- anneau mesuré dans le navigateur : 58 instantanés écrits, capacité 1 200, 758 400 octets ;
- `verifications/replay.test.mjs` : **8/8** — anneau borné (mémoire constante, anciens écrasés), même
  enregistrement → même relecture bit à bit, ralenti et retour arrière bornés, interpolation sans saut de
  ligne, télémétrie, classement, course réelle (douze voitures, `B.course.pas`, aucun NaN), hooooks de
  `jeu.js`.

### Limites

- **Captures** : `Page.captureScreenshot` détruit le périphérique WebGPU en headless SwiftShader dans ce
  conteneur (« Device was destroyed ») — **même sur la build d'origine** (`ced644023887cc65`, prouvé) ; le
  dispositif WebGPU meurt d'ailleurs vers la sixième image rendue, avec ou sans capture. Les images
  viennent donc de la toile exportée dans la tâche qui soumet l'image (backend `?moteur=webgl2`, comme
  les captures CI d'arbres-circuits) ; le HUD (DOM) n'est pas dans le PNG — son contenu est lu dans le DOM
  et consigné dans rapport.json. Aucune mesure de FPS matérielle n'est déduite de ces images (horloge rAF
  commandée).
- La course vivante est gelée pendant la relecture : son, traces, animaux et drapeaux ne avancent pas ;
  la course reprend exactement au pas où elle avait été gelée.
- `e.beta` est replié dans le cap (`e.psi = cap`, `e.beta = 0`) : les lecteurs de psi seul voient le cap
  relatif ; la télémétrie et les caméras lisent psi + beta, inchangés.
- `co.horloge` pendant la relecture vaut l'horloge stockée en float32 (±3 × 10⁻⁸ s) — invisible.
- Relecture limitée à la course seule (`type === 'course'`) : pas en ligne, pas en duo, pas en démo, pas
  en chrono, pas Route sans fin — à étendre sur demande.
- Pas de commande manette/tactile dédiée pour la relecture (clavier uniquement).
- `braquage` est enregistré ; tangage et roulis sont recalculés au circuit pendant la relecture.

## Sous-lot 3 — L11 niveaux de réalisme (`src/niveaux-realisme.js` neuf, `src/jeu.js`)

### Ce qui a été fait

- `src/niveaux-realisme.js` : trois niveaux (arcade, sport, simulation) dont les préréglages sont les
  **valeurs existantes** de l'aide au volant — 0,7 / 0,35 / 0, soit les radios « Forte / Légère / Aucune »
  de la page — appliqués **par le chemin de réglage existant** (`reglages.aide`). L'antiblocage suit
  l'aide (décision David du 18/11 : « antiblocage absent sans aide, léger en Légère, complet en Forte »).
  Aucun changement au modèle de conduite : `src/conduite.js` n'est pas touché et ne contient aucune notion
  de réalisme (test).
- Sélection dans les réglages : champ « Niveaux de réalisme » injecté par `creerReglagesRealisme()` dans
  `src/jeu.js` (même pattern que le « Tableau de bord » de la vague 2), à côté de « Aide au volant » ;
  `src/index.html` n'est pas touché. Le niveau est mémorisé comme les autres réglages
  (`bitume.reglages`), normalisé aux valeurs connues ; un réglage manuel de l'aide qui s'écarte du
  préréglage passe le niveau en « personnalisé » (null) et décoche la radio.
- Sonde navigateur (build `4318a34fa70cb4a8`) : champ injecté ; « simulation » → aide 0 et radio d'aide
  synchronisée ; « arcade » → 0,7 ; réglage manuel → niveau null, stocké null ; « sport » → 0,35.

### Ce qui n'a pas pu l'être, et le besoin pour son propriétaire

- **Usure et dégâts** : aucun chemin de réglage existant. Leurs paramètres sont figés dans
  `src/usure-pneus.js` (`PARAMS.abrasionParMetre`) et `src/degats.js` (`PARAMS.chocRoue`, `chocCasse`,
  `adherPar`), deux fichiers hors de ce lot (lecture seule). Les niveaux les laissent donc à leur valeur
  courante. **Besoin consigné** : exposer un multiplicateur par niveau (option de `B.degats.creer` /
  `B.usurePneus.pas`, ou option de `B.course.creer` lu par `src/jeu.js`) ; `PRESETS` acceptera alors les
  champs `usure` et `degats` sans autre changement de forme.

### Limites

- `reglages.difficulte` (rivaux) n'est volontairement pas préréglé : la fiche L11 liste aides, usure et
  dégâts, pas la difficulté des rivaux ; le reste un réglage séparé.
- Pas de niveau par pilote ni par course : un choix global, comme les autres réglages.

## Vérifications transversales

- `node --check` : `src/jeu.js`, `src/course.js`, `src/replay.js`, `src/niveaux-realisme.js` ;
  `construire.py` parse.
- `verifications/course.test.mjs` : 11/11 (critère d'acceptation du sous-lot 1), rejoué après chaque lot.
- 45 suites chargeant `course.js` : vertes (liste au sous-lot 1).
- 93 suites chargeant `jeu.js` : vertes, **rejouées intégralement après la dernière correction de
  `jeu.js`** (synchronisation des radios d'aide) — dont aide-recuperation, cadence, manette, hud-pneus,
  hud-tableau-bord, determinisme-simulation, demo-sac, cameras-course.
- `verifications/replay.test.mjs` : 8/8 ; `verifications/niveaux-realisme.test.mjs` : 6/6.
- Build local : `python3 construire.py` OK (0.2.454). Les artefacts (`VERSION.json`, `SIZE.json`,
  `dist/`) ont été **restaurés** après les captures : aucun artefact de build n'est commité ; la version
  sera montée à l'intégration (lot p63).
- Fichiers lus seuls et non touchés (vérifié par `git status`) : `src/conduite.js`, `src/contacts.js`,
  `src/physique.js`, `src/circuit.js`, `src/chaussee.js`, `src/traces.js`, `src/grele.js`, `src/decor.js`,
  `src/ferro/`, `src/realisateur.js`, `src/cinema.js`, `src/voiture.js`, `src/index.html`, `tools/`,
  `src/degats.js`, `src/usure-pneus.js`. La constante `PHYSIQUE` de `src/jeu.js` est inchangée (`p62`).

## Fichiers modifiés

- `src/course.js` — sous-lot 1 (commit `75bcf438`).
- `src/jeu.js` — hooooks « Revoir » + niveaux de réalisme (UI, handlers, API).
- `src/replay.js` — neuf : anneau borné, relecture, télémétrie.
- `src/niveaux-realisme.js` — neuf : préréglages des aides existantes.
- `construire.py` — deux lignes `MODULES` (hook hors propriété, consigné).
- `verifications/replay.test.mjs`, `verifications/niveaux-realisme.test.mjs` — neufs.
- `docs/reprise/rapports/jeu-replay-20261209/` — ce rapport, `CAPTURES.md`, `captures/`.