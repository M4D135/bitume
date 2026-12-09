# RAPPORT — agent defis-commandes, 9 décembre 2026

Branche `agent/defis-commandes-20261209` (base main `433c818f`, runtime 0.2.453, physique p63 scellée).
Lots L8 « Défis » et L9 « Commandes » des idées LibreCorsa du 28/11/2026 (`docs/reprise/LIBRECORSA-IDEES-2026-11-28.md`),
réécrites dans nos modules. Français, pas d'emojis ; aucun réseau dans le code du jeu ; aucun fichier image/son/police ;
la simulation reste déterministe au pas fixe de 1/120 s ; `PHYSIQUE` reste `p63` et aucune clé de `src/records.js` n'est
touchée (ce fichier est en lecture seule dans ce lot).

## Sous-lot 1 — L8 « Défis » (`src/defis.js` neuf, `src/jeu.js`, `construire.py`)

### Ce qui a été fait

- `src/defis.js` (module neuf, s'exécute aussi dans Node, aucune dépendance) :
  - **semaine ISO** : `semaineISO(date)` conforme au calendrier (comparé au calcul Python : 2026-12-09 → 2026-W50,
    2027-01-01 → 2026-W53, 2024-12-30 → 2025-W01, 2020-12-28 → 2020-W53) ;
  - **graine de la semaine** : `graine(date)` mélange entier du numéro ISO (`Math.imul`, jamais `Math.random`) ;
    `mulberry32` est le même générateur que la simulation (`src/course.js`, `src/grele.js`) ;
  - **tirage** : `tirer(catalogue, date)` donne circuit, tours (3 à 7), difficulté et conditions (saison, moment,
    météo, force de pluie — valeurs des radios existantes de la page) ; même semaine ISO, même épreuve sur
    toutes les machines, sans aucun appel réseau : la date locale suffit ;
  - **classement borné** : `noterSeance` / `seances` — dix séances par semaine et par circuit, triées par temps
    croissant, quatre semaines gardées puis les plus vieilles taillées ; table relue et normalisée (les séances
    corrompues sont rejetées, le stockage absent ou plein donne une table neuve, jamais d'exception) ;
  - **échelles de carrière** : `noterCarriere` (courses, victoires, podiums — des résultats existants, rien
    d'autre) et `niveau` (Novice, Amateur, Confirmé, Expert, Légende ; score = courses + 2 × podiums +
    4 × victoires + circuits avec record)；
  - **fiche du pilote** : `fiche(catalogue, tableau, tableRecords, mètresRouteSansFin)` — courses, victoires,
    podiums, records, meilleurs temps par circuit (parcours en lecture seule de la table de `src/records.js`,
    clés `bitume:<id>:…`), distance en Route sans fin. `src/records.js` n'est ni écrit ni changé.
- Hooooks dans `src/jeu.js` (propriétaire unique cette vague) :
  - panel « Défis » injecté par `creerReglagesDefis()` dans les réglages (même pattern que le « Tableau de
    bord » et les « Niveaux de réalisme » de la vague 3 — `src/index.html` n'est pas touché) : épreuve de la
    semaine, meilleures séances de la semaine, carrière, fiche du pilote, bouton « Rider la Défi de la
    semaine » ;
  - le bouton applique l'épreuve par les chemins de réglage existants (circuit, tours, difficulté, saison,
    moment, météo en Manuel) puis va à la préparation — rien n'est contourné ;
  - `noterDefis(S)` est appelé par `montrerResultats` (garde `typeof` pour les bancs d'essai qui extraient la
    fonction seule) : une séance non d'essai compte une fois — carrière, et classement de la semaine quand le
    circuit est celui de l'épreuve (temps de course avec rang, ou meilleur tour du chrono) ; les séances
    d'essai n'entrent nulle part, comme les records ;
  - `BITUME_JEU.defis` : épreuve, carrière et séances de la semaine, pour les essais et les captures.
- **Hook hors propriété, consigné pour l'intégrateur** : `construire.py`, une ligne dans `MODULES`
  (`'defis.js'`, après `niveaux-realisme.js`, avant `jeu.js`) — sans elle le module ne serait pas dans la
  page. Même motif que les deux lignes `replay.js` / `niveaux-realisme.js` du lot jeu-replay.

### Preuves

- `node --check` : `src/defis.js`, `src/jeu.js` ; `construire.py` parse.
- `verifications/defis.test.mjs` : **12/12** — semaine ISO, graine sans `Math.random` (hors commentaires),
  mulberry32 identique à la simulation, tirage déterministe et borné aux valeurs du jeu, classement à dix
  séances triées, quatre semaines taillées, table corrompue rejetée, carrière, fiche en lecture seule des
  records (instantané JSON identique après appel), hooooks de `jeu.js`.
- Build local : `python3 construire.py` OK (0.2.454, `defis.js` présent dans la page deux fois : MODULES et
  code). Les artefacts (`VERSION.json`, `SIZE.json`, `dist/`) ont été **restaurés** : aucun artefact de build
  n'est commité ; la version sera montée à l'intégration.

## Sous-lot 2 — L9 « Commandes » (`src/commandes-volant.js`, `src/jeu.js`)

### Volant par inclinaison du téléphone

- Additions **pures** dans `src/commandes-volant.js` : `B.commandesVolant.inclinaison` (les clés existantes
  `noms, appareil, affecter, capture, observer, lire` sont conservées, le module reste figé) :
  `disponible()`, `permissionRequise()` (iOS), `creer()`, `calibrer(calibre, signal)`, `valeur(calibre,
  signal, instant, ageMax)` et `normaliser`. Le neutre est la position tenue du téléphone (gamma, axe de
  roulage) ; zone morte de 3°, volant à fond à 28°, borné à ±1 ; signal de plus de 2,5 s sans évènement ou
  gamma non fini → `null`.
- `src/jeu.js` :
  - réglage **par joueur** (`reglages.inclinaison`, quatre radios « Volant par inclinaison (téléphone) »
    dans le bloc de commandes de chaque joueur, plus « Calibrer le neutre ») ; normalisé à `oui`/`non`,
    absent ou mal écrit → `non` ;
  - permission iOS demandée **dans le geste du réglage** ; un refus ou une absence d'API revient à `non`,
    tout au repli ;
  - un seul capteur par machine (`deviceorientation`, écouté seulement quand un joueur a activé le choix,
    retiré sinon) ; chaque pilote a sa propre calibration ;
  - branchement dans `commandesJoueur`, `commandesJoueur2` et `commandesJoueurN` sous garde
    `typeof volantInclinaison === 'function'` : la valeur ne remplace aucune affectation — elle ne prend la
    main que si elle dépasse les autres sources en amplitude, comme la manette ou la souris. Clavier,
    manette, souris, tactile, indépendance J1/J2, mode Auto qui privilégie la manette : inchangés ;
  - API absente, capteur mort ou signal perdu : `volantInclinaison` rend `null`, les commandes existantes
    restent seules — **jamais de blocage** ; l'état du réglage le dit (« Signal perdu ou endormi : les
    commandes existantes reprennent la main. »).

### Gâchettes adaptatives

- La détection de capacité existe déjà dans `src/vibrations.js` (fichier **hors propriété, lu seul**) :
  `vibrationActuator.effects` incluant `trigger-rumble` → route gâchettes ; sinon `dual-rumble` ; sinon
  actionneurs `pulse` ; sinon rien. `not-supported` ou `NotSupportedError` fait passer à la route suivante
  en silence. Ce lot ne change donc pas ce fichier : il le **vérifie**.
- `verifications/gachettes-adaptatives.test.mjs` : **9/9** — trigger-rumble offert : les gâchettes portent
  blocage et patinage (`leftTrigger`/`rightTrigger`) ; pas de trigger-rumble : repli dual-rumble sans champs
  gâchette ; actuateur ancien sans `effects` ni `type` : dual-rumble ; type inconnu : rien de joué, sans
  exception ; pulse seuls ; manette sans haptique aucune : silence complet, arrêts sans effet ; deux
  manettes : détection indépendante ; `not-supported` et `NotSupportedError` : repli automatique silencieux.

### Preuves

- `verifications/volant-inclinaison.test.mjs` : **7/7** — clés existantes conservées, pas de capteur en
  Node (repli), calibration, zone morte, bornes ±1 à 28°, signal perdu → `null`, normalisation, hooooks de
  `jeu.js` (réglage par joueur, permission, gardes `typeof` dans les trois fonctions de commandes, état du
  repli, affectations existantes préservées).
- Suites voisines rejouées vertes : `commandes-volant`, `commandes-manette` (18/18),
  `commandes-manette-integration` (16/16), `commandes-partage` (62/62), `manette` (44/44),
  `regard-arriere` (26), `vibrations` (25), `vibrations-signatures`, `records-physique`, `niveaux-realisme`
  (6), `replay` (8), `championnat-saison`.

## Vérifications transversales

- Les 95 suites chargeant `jeu.js` (`grep -l "jeu.js" verifications/*.test.mjs`) : **93 vertes**. Deux
  rouges, aucune causée par ce lot :
  - `perte-rendu-webgpu.test.mjs` : **rouge à la base** `433c818f` (13 échecs identiques dans les deux
    worktrees, `lierGrele` undefined — reliquat de l'intégration grêle de la vague 3) ;
  - `decor.test.mjs` : budget de temps du décor (médiane de trois mesures, seuil 150 ms) — **instable dans
    les deux worktrees** sous la charge de la machine (base : 2 vertes / 1 rouge à 158,4 ms ; ce lot : 3
    rouges entre 141 et 155 ms sur Haut-Col ou Val-Brûlé). Ce test ne charge aucun code de `jeu.js` (la
    mention est un commentaire) et `src/decor.js` / `src/circuit.js` ne sont pas touchés par ce lot. Seuil
    non assoupli, relance seule ; à requalifier sur machine calme.
- Deux casses provoquées par ce lot ont été corrigées avant commit (aucune assertion assouplie, aucun test
  d'un autre lot modifié) :
  - les nouveaux `document.addEventListener('change'/'click', e => {` décalait les marqueurs `indexOf` de
    `options-image`, `qualite`, `choix-pneus-integration` et `prets-enligne` : paramètre d'évènement renommé
    (`event`) dans mes trois écouteurs, les marqueurs retombent sur les écouteurs d'origine ;
  - `resultats-course` et `vitre-integration` extraient `montrerResultats` / `remplirReglages` seuls :
    appels de `noterDefis`, `majReglagesDefis` et `majEtatInclinaison` sous garde `typeof`.
- `cadence.test.mjs` (budget d'allocation par échantillonnage) : rouge en rafale, **verte en relance seule**
  (38/38) — seuil non assoupli.
- Fichiers lus seuls et non touchés (vérifié par `git status`) : `src/records.js`, `src/course.js`,
  `src/conduite.js`, `src/chaussee.js`, `src/traces.js`, `src/decor.js`, `src/vibrations.js`,
  `src/index.html`, `src/larche-*`, `src/pietraporzio.js`, `src/marseille-decor.js`, `src/ferro/`, `tools/`.
  La constante `PHYSIQUE` de `src/jeu.js` est inchangée (`p63`).

## Limites

- **Pas d'essai sur vrai téléphone** : `DeviceOrientationEvent` n'existe pas en Node ni dans le navigateur
  headless de ce conteneur. La logique (calibration, zone morte, bornes, repli, signal perdu) est prouvée
  par les suites sur de faux signaux ; le parcours réel (permission iOS, tenu du téléphone, calibration)
  reste à essayer sur l'appareil de David. En l'etat, activer le réglage sans capteur affiche « Capteur
  d'orientation absent : les commandes existantes restent. » et ne change rien au jeu.
- **Pas de capture navigateur** : ni panel ni HUD ne sont capturés ici (le dispositif WebGPU headless est
  connu cassé — voir le rapport jeu-replay — et rien dans ce lot ne touche au rendu 3D). Les panel et états
  sont dans le DOM, lus par les suites sur le source ; `BITUME_JEU.defis` les exposera à l'intégration.
- **Gâchettes adaptatives** : vérifiées sur de faux gamepads (capacités, replis, silences). Le matériel
  réel (DualSense, Xbox) reste à sentir ; le jeu n'écrit dans `src/vibrations.js` (hors propriété) que par
  l'API existante, déjà branchée par la vague 3.
- Le classement de la semaine ne se rangera qu'à partir de la première séance jouée après intégration ;
  les quatre semaines gardées ne commencent à l'intégration. La Route sans fin n'entre pas au classement de
  l'épreuve (hors catalogue) ; sa fiche lit le record existant `bitume-sans-fin-record`.
- En écran partagé, chaque case a son radios d'inclinaison ; un seul capteur par machine : les deux
  pilotes partagent le même téléphone s'ils l'activent tous les deux (calibrations indépendantes).

## Fichiers modifiés

- `src/defis.js` — neuf : semaine ISO, graine, tirage, classement borné, carrière, fiche (lecture seule).
- `src/commandes-volant.js` — additions pures : `inclinaison` (calibration, valeur, replis).
- `src/jeu.js` — panel Défis injecté, `noterDefis` aux résultats, bouton de l'épreuve, `BITUME_JEU.defis` ;
  réglage par joueur du volant par inclinaison, capteur, calibration, intégration sous garde dans les trois
  fonctions de commandes.
- `construire.py` — une ligne `MODULES` pour `defis.js` (**hook hors propriété, consigné ci-dessus**).
- `verifications/defis.test.mjs`, `verifications/volant-inclinaison.test.mjs`,
  `verifications/gachettes-adaptatives.test.mjs` — neufs.
- `docs/reprise/rapports/defis-commandes-20261209/` — ce rapport.