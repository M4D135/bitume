# Rapport de l'agent « joueur » — mission X3, éjection en piste (chocs fatals uniquement)

10 décembre 2026, worktree `/home/m4d135/work/bitume-agents/x3-joueur`, branche `agent/x3-joueur-20261210`
(base `1f5f859a` = BITUME 0.2.461). Fiche : `docs/reprise/MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md`,
partie D (le joueur, les caméras, la démo) et le rendu C.4. Propriété STRICTEMENT disjointe des agents
« cœur » (course.js/conduite.js/physique.js) et « pilote » (src/pilote-piste.js + equipe-stands.js) :
leurs code n'est pas dans cet arbre, j'ai codé contre le contrat de la mission et documenté mes hooks.

## 1. Fichiers modifiés (ma propriété)

| Fichier | Change |
|---|---|
| `src/jeu.js` | partie D complète + rendu C.4 (détail §2) |
| `src/realisateur.js` | démo (facultative, faite en dernier) : coupe TV 4 s sur explosion fatale près de la tête (§3) |
| `verifications/cameras-course.test.mjs` | étendue : vue dehors en piste, suivi du pilote, écran partagé, retour aux résultats (§5) |
| `verifications/x3-joueur-abandon.test.mjs` | nouvelle : message, j.tAbandon, résultats, touche, branchement |
| `verifications/x3-joueur-ejection.test.mjs` | nouvelle : interrupteur `options.ejection` (arcade → remise en piste, sinon fatal) |
| `verifications/x3-joueur-demo-tv.test.mjs` | nouvelle : coupe TV 4 s de la démo, déterminisme |
| 6 suites adapitées (piège « bacs à sable ») | `pilote-en-feu`, `chargement`, `cinema-raccords`, `commandes-partage`, `physique-cycle-seances`, `regard-arriere` (§5) |
| `docs/reprise/rapports/x3-ejection-piste-20261210/preuves-joueur/` | script de captures + images + rapports (§6) |

Rien d'autre : `src/ferro/` verrouillé non touché ; course.js/conduite.js/equipe-stands.js/pilote-piste.js
non touchés (inexistants ou lecture seule) ; `construire.py` (la ligne MODULES de src/pilote-piste.js
revient à l'agent pilote) ; VERSION.json/SIZE.json/dist remis à HEAD avant commit.

## 2. Ce que fait src/jeu.js (partie D + C.4)

### 2.1 Interrupteur d'éjection câblé (contrat du cœur, partie A.3)

- `optionsEjection()` (src/jeu.js:300) : `{ ia: true, joueur: niveauRealisme !== 'arcade' }`, via
  `B.niveauxRealisme.normaliser` quand le module est là. Défaut mission : le joueur aussi en cas fatal,
  SAUF niveau de réalisme arcade (réglage `niveauRealisme`, y compris « personnalisé » = null → fatal).
- Passé à `B.course.creer` au lancement (src/jeu.js:959) : `ejection: enl || type === 'chrono' ? undefined
  : optionsEjection()` — pas en ligne (hors périmètre), pas au chrono (garde sa logique), pas sur la Route
  sans fin (bloc séparé, interrupteur absent). La course jetable de chauffe (src/jeu.js:8210) le passe aussi.
- Le cœur le CONSOMME dans course.js ; jeu.js ne le relit pas (la bascule visible vient de `v.abandon` et
  `v.causeAbandon` écrits par le cœur).

### 2.2 Choc fatal du joueur : annonce, état, scène

- Événement `{ type: 'abandon', id, cause: 'explosion' }` du cœur : `case 'abandon'` dans `traiter`
  (src/jeu.js:2551) → `annoncerAbandon(S, e)` (src/jeu.js:2443) :
  - écrit le contrat si le pas ne l'a pas posé : `v.abandon = true`, `v.tAbandon = co.horloge` (jamais
    écrasé s'il est fini — l'heure du cœur prime), `v.causeAbandon = e.cause` ;
  - fait naître la scène du pilote (`creerScenePilotePiste`, src/jeu.js:2433) ;
  - annonce **« Explosion · abandon »** (rouge) au pilote local touché (écran concerné en partagé, `qui` =
    indice du local), sous-message « Entrée · passer aux résultats » ; le rival sans annonce (son et secousse
    déjà portés par l'événement « explosion »).
- Dans la démo (`traiterDemo`, src/jeu.js:2397) : la scène naît, pas d'annonce (le réalisateur coupe, §3).
- `annoncerRecuperation` (src/jeu.js:2421) : un abandon fatal n'est plus annoncé « En feu · extincteurs au
  stand » ni « Retour en piste » — la caisse est abandonnée, jamais réparée. Garde lue sur l'ÉTAT
  (`v.abandon && v.causeAbandon === 'explosion'`), donc insensible à l'ordre des événements du même pas
  (« casse », « explosion », « abandon » : le cœur écrit l'état avant d'émettre).
- Titre des résultats (src/jeu.js:7983) : « Explosion · abandon » quand `j.causeAbandon === 'explosion'`,
  « Abandon · voiture détruite » sinon (inchangé).
- **j.tAbandon EST ÉCRIT** : par le cœur (`v.tAbandon = horloge`) ; jeu.js le réécrit si absent (repli,
  même valeur dans le même pas). La condition de résultats le lit (src/jeu.js:8912).

### 2.3 Les vues de bord passent dehors et suivent le pilote (C.4 + D.1)

- `vueDehorsVoulue(S, vue, id)` (src/jeu.js:4990) : généralise l'ancienne condition (l. 4911 de 2a1e471) —
  vue de bord (cockpit ou ancrage arceau/nez/aileron-avant) ET pilote sorti **au box OU en piste**. Le box
  garde exactement son comportement (`S.equipeStands.piloteDehors === id` en premier).
- `remplirPilote` (src/jeu.js:4714) : `pilote.dehors` généralisé de même — « sorti au box OU sorti en
  piste » — la voiture se pose sans son pilote, glaces comprises (voiture.js `sansPilote`, inchangé).
- Suivi : `posePilote(S, id)` (src/jeu.js:5000) lit `B.pilotePiste.position/cap` ; la caméra de poursuite
  (framing `poursuite-proche`) vise le pilote au lieu de la voiture (src/jeu.js:5086), tampon `PS_PILOTE`,
  état figé `ETAT_SUIVI_PILOTE`. Sans module, sans scène ou sans position : la caméra reste sur la voiture
  (repli = comportement d'avant la scène du pilote).
- Transition de caméra : le passage dehors reprend celui du changement de vue (`cameraTransition`,
  src/jeu.js:5058-5069), y compris l'annulation instantanée à secousses nulles.
- **Écran partagé** : `S.vueDehors` est l'état de CHAQUE vue (les vues J2..J4 héritent de la séance par
  prototype, comme `creerVue`) : seul l'écran de la voiture éjectée passe dehors, l'autre continue la
  course. Testé dans cameras-course (un seul écran dehors).
- Scène du pilote : créée au premier abandon fatal vu (`creerScenePilotePiste` — par l'événement, et en
  garde paresseuse dans `rendreVue`, src/jeu.js:5041, comme les équipes de stands et les aériens ; posée
  sur la séance, lue par héritage par les vues secondaires) ; animée par vue après les équipes de stands
  (src/jeu.js:5279) avec un contexte au même format (`{ course, poses, nuit, cameraPos, visible }`).
  Création tardive comptée sous son nom (`pilotePiste`) : une par séance fatals, jamais zéro en course
  ordinaire.
- **Flammes du pilote (C.4)** : dessinées par le module `src/pilote-piste.js` (agent pilote), qui reprend
  celles des mécaniciens en feu (`flammesCorps` d'equipe-stands.js, matériau feu `fxFire` de FERRO comme
  `src/feu-moteur.js` — lu, non modifié). Jeu.js n'ajoute aucune flamme : il pose `pilote.dehors` (voiture
  sans pilote) et anime la scène.

### 2.4 HUD : plus de consigne de réparation sur l'épave

`majHud` (src/jeu.js:6748-6749) : la consigne « Rentrez au stand pour réparer » (moteur en feu ou
intégrité abaissée) mentirait à un pilote abandonné — la caisse ne repart jamais. Garde `abandonne`
(abandon fatal) : la consigne se tait ; la santé « EN FEU » reste affichée, l'annonce « Explosion ·
abandon » tient le message.

### 2.5 Résultats : bas-côté, 6 s au plus tard, Entrée pour passer

- `delaiResultatsAbandon(S, j)` (src/jeu.js:5013), lu par la boucle d'image (src/jeu.js:8915) :
  - `causeAbandon === 'explosion'` : ouverts dès que le pilote atteint le bas-côté
    (`B.pilotePiste.auBasCote`), sinon **6 s au plus tard** après `j.tAbandon`, sinon plus tôt si Entrée
    a été pressée (`S.passerResultats`) ;
  - autres causes : 3 s comme avant (aucun changement).
- `touchePasserResultats(S, e)` (src/jeu.js:5024), branchée dans le keydown (src/jeu.js:1305) : **Entrée**
  (pas NumpadEnter — touche « vue » de J2) pendant la scène du joueur, hors relecture, hors résultats,
  en course/duo. Manette : pas de geste de passage (limite §7).

## 3. Démo (facultative, faite en dernier) : src/realisateur.js

- `signaler` : l'événement `{ type: 'abandon', cause: 'explosion' }` d'une voiture à moins de
  `PRES_TETE = 150` m (exposé) de la tête de course pèse plus qu'un choc (force 40 > 30 de l'explosion
  seule) : `R.action = { id, force, t, abandon: true }`.
- `tenir` : une action `abandon` coupe **4 s sur la caméra TV** (`vue: 'tele'`, sujet = l'épave, motif
  `'abandon'`). « La caméra TV la plus proche » : `cameraTele` de jeu.js replace le poste près de la
  voiture suivie — le sujet étant l'épave, c'est la plus proche du choc. Garde élargie : pas de nouvelle
  coupe pendant un plan déjà `'abandon'` (pas de rafale).
- L'ancien chemin « action » (chec fort, 4,2 s, tele/sol) est inchangé ; `realisateur.test.mjs` (vraie
  course de douze voitures) reste vert — sans éjection dans cet arbre, aucun événement « abandon » n'y
  arrive.

## 4. Contrats attendus des autres agents (à recompiler à l'intégration)

### 4.1 Du cœur (agent cœur) — contrat déjà posé, consommé ici

1. `options.ejection = { ia: true, joueur: boolean }` passé à `B.course.creer` (mode course seul). Absent
   (`undefined`) en ligne, au chrono et sur la Route sans fin : le cœur doit y garder le comportement
   actuel. Défaut du cœur à l'absence d'objet : non fatal (l'ancien monde) — c'est jeu.js qui décide.
2. Par voiture éjectée : `v.abandon = true`, `v.tAbandon = course.horloge`, `v.causeAbandon = 'explosion'`,
   événement `{ type: 'abandon', id, cause: 'explosion' }`, `etat.epave = { t0 }` (l'épave, jamais par
   `replacer`). Jeu.js relit l'état (pas les événements) pour ses gardes : ordre des événements du même pas
   libre. Les replis de jeu.js (réécriture abandon/heure/cause si absents) deviennent redondants mais
   sans effet si le cœur écrit d'abord (même horloge, même pas).
3. Dégagement commissaires après 25 s (partie B) : sans impact sur mes hooks.

### 4.2 Du pilote (agent pilote) — contrat de mes hooks dans jeu.js

`src/pilote-piste.js` (ligne MODULES de construire.py : à ajouter par l'agent pilote). API attendue,
défensive côté jeu.js (chaque hook est testé par `typeof`/`Number.isFinite`, absence = repli propre) :

| Hook | Appel par jeu.js | Contrat |
|---|---|---|
| `B.pilotePiste.creer(course, decor)` | `creerScenePilotePiste` (src/jeu.js:2433), au premier abandon fatal | rend `pp` ; une scène par séance (gère toutes les voitures éjectées) |
| `pp.piloteDehors` | `pilotePisteDehors` (src/jeu.js:4983), à chaque image AVANT `animer` | id de la voiture dont le pilote est sorti (−1 sinon) ; tenu à jour par `animer` (une image de retard au premier instant, la transition de caméra le absorbe) |
| `B.pilotePiste.position(pp, id)` | `posePilote` (src/jeu.js:5000), à chaque image, AVANT `animer` | `[x, y, z]` monde du pilote, ou null (pas encore sorti / scène finie) ; fonction PURE de `pp.course.horloge` et de l'état posé par le cœur |
| `B.pilotePiste.cap(pp, id)` | idem (facultatif) | cap du pilote (tangente (cos, sin) dans (x, z)) ; absent/infini : le cap précédent est gardé |
| `B.pilotePiste.auBasCote(pp, id)` | `delaiResultatsAbandon` (src/jeu.js:5013), à chaque image | boolean : le pilote est au bas-côté (les résultats s'ouvrent) |
| `B.pilotePiste.animer(pp, tRendu, ctx, sortie)` | src/jeu.js:5282, par vue, après les équipes de stands | anime la scène et pousse la figure ET SES FLAMMES dans `sortie` (celles des mécaniciens en feu — `flammesCorps`, matériau `fxFire`) ; idempotent pour un même `tRendu` (appelé deux fois à deux, comme equipe-stands) ; `ctx = { course, poses, nuit, cameraPos, visible }` |

Budget (partie C.5) : deux scènes simultanées au plus — c'est l'agent pilote qui le tient ; jeu.js anime
sa scène par vue sans pool propre (comme equipe-stands).

### 4.3 Points à recompiler à l'intégration

- **realisateur.test.mjs** : l'assertion « jamais deux fois la même caméra de suite » (sauf motif
  `arrivee`) peut être heurtée après intégration si une démo avec éjection enchaîne `tele` → `tele`
  (ma coupe fatale est toujours `tele`). Non relâchée ici : décision d'intégration (exception motif
  `abandon` comme `arrivee`, ou repli `sol`), documentée, pas prise par moi.
- **Suite x3-ejection-piste.test.mjs** (partie F.1, agent cœur) : `j.tAbandon` écrit — mes replis de
  jeu.js rendent le test vert même si le cœur oublie d'écrire, mais le contrat reste celui du cœur.
- **cameras-course / pilote-en-feu** : mes adaptations (§5) assortissent de nouveaux motifs ; si l'agent
  pilote généralise à son tour une de ces lignes, recouper avec les siennes.
- **PHYSIQUE** (partie E) : inchangée (`p64`) — je n'ai touché ni conduite ni physique ; c'est le cœur
  qui tranchera s'il la monte.

## 5. Suites

### 5.1 Nouvelles (x3-joueur-*)

- `x3-joueur-abandon.test.mjs` (9 tests) : annonce « Explosion · abandon » solo et par écran en partagé ;
  rival sans annonce ; écriture de `v.abandon`/`v.tAbandon`/`v.causeAbandon` (repli si absent, heure du
  cœur si posée) ; scène du pilote créée une fois, comptée `pilotePiste`, absente sans module ; délais de
  résultats (bas-côté, 5,99/6 s, Entrée, 3 s de l'ancien monde, pas de module) ; touche de passage
  consommée seulement pendant la scène du joueur ; titre des résultats (vm sur la vraie
  `montrerResultats`) ; annonce de récupération muette sur fatal, inchangée sur feu ordinaire ;
  branchement source (traiter, traiterDemo, keydown, boucle, garde du rendu).
- `x3-joueur-ejection.test.mjs` (4 tests) : `{ ia: true, joueur: false }` en arcade, `joueur: true`
  ailleurs (sport, simulation, null, undefined, inconnu, module absent) ; câblage du lancement et de la
  course jetable ; Route sans fin sans interrupteur ; en ligne/chrono exclus.
- `x3-joueur-demo-tv.test.mjs` (5 tests) : coupe TV 4 s motif `abandon` sujet l'épave près de la tête ;
  la tête elle-même ; loin de la tête : pas de coupe ; abandon > explosion seule, causes autres ignorées ;
  choc ordinaire 4,2 s inchangé, pas de rafale pendant un plan d'abandon ; déterminisme (même graine, même
  séquence, mulberry32 — jamais Math.random).

### 5.2 cameras-course.test.mjs étendue (14 tests au total, 4 nouveaux)

- vue dehors en piste : cockpit ET supports (arceau, nez, aileron-avant) dehors, vues extérieures non,
  autre voiture dedans ; `posePilote` lit le module, null sans position ;
- suivi : la poursuite proche reste derrière le pilote (4,65 m, hauteur 1,65 m, champ borné, yaw sur son cap) ;
- écran partagé : un seul écran dehors (héritage de séance comme `creerVue`), box conservé ;
- résultats : bas-côté / 6 s au plus tard / Entrée / 3 s par ailleurs.

### 5.3 Suites adaptées (piège « bacs à sable » — fonctions que J'ai changées de forme)

- `pilote-en-feu.test.mjs` : le test « branchement » assortissait les lignes exactes de `remplirPilote` et
  du `dehors` de `rendreVue` ; motifs élargis au nouveau form (le garde du box est réasserté DANS
  `vueDehorsVoulue`, la piste ajoutée) — aucune assertion relâchée.
- `chargement.test.mjs`, `physique-cycle-seances.test.mjs` : bacs à sandbox de `courseJetable`/`lancer` —
  `optionsEjection` + `reglages` ajoutés au contexte.
- `cinema-raccords.test.mjs`, `regard-arriere.test.mjs` : bacs à sandbox de `rendreVue` — gardes X3
  (`vueDehorsVoulue`, `pilotePisteDehors`, `posePilote`, `PS_PILOTE`, `ETAT_SUIVI_PILOTE`) ajoutés ; la
  garde paresseuse court-circuite sans module (B.pilotePiste absent), comportement inchangé.
- `commandes-partage.test.mjs` : `touchePasserResultats` ajoutée au bac (le keydown l'appelle) ; les deux
  contrôles KO sont revenus verts, sans aucun geste simulé.

### 5.4 Résultats réels

- Arbre avant changements : la baseline « toutes les suites chargeant jeu.js » était verte (aucun échec).
- Après les changements (passes complètes, en série, machine au repos) : **zéro échec** sur les ~100
  suites chargeant jeu.js + les trois nouvelles x3-joueur-* (10 + 4 + 5 tests).
- `decor.test.mjs` (budget 150 ms, hors jeu.js) : médiane bruitée par la charge machine entre 148 et
  163 ms ; relance seule verte à trois reprises. Modules décor/circuit non touchés par ce lot ; consigné
  ici pour honnêteté (voir §7.8).
- Après le garde du HUD (`moteurAReparer`, §2.4) : passes ciblées vertes (`hud-tableau-bord`,
  `hud-pneus`, `resultats-course`, `aide-recuperation`, `chargement`), puis passe complète finale (§8).
- `python3 tools/check-ferro-lock.py` : 35 modules de référence FERRO vérifiés (verrou intact).

## 6. Preuves visuelles (preuves-joueur/)

Méthode : `capturer-x3-joueur.mjs` (à côté de ce rapport), modèle `capturer-cockpit.mjs` de la mission
sols-cockpit : Chrome headless SANS drapeaux WebGPU (WebGL2 sur cet hôte — le WebGPU SwiftShader meurt en
headless ici ; la pile Vulkan logicielle lvp exige la lecture GPU copyTextureToBuffer, réservée aux
comparaisons de sols). Horloge rAF commandée (`horlogeCapture`, graine 17017), simulation gelée
(`S.acc = -1`), état prescrit, séance de référence `BITUME_JEU.reference` (circuit 0, jour, été, sec,
départ 280, 36 m/s). Le cœur et `src/pilote-piste.js` hors de l'arbre : un FAUX module de capture, injecté
en page, tient le contrat du §4.2 (il sera remplacé par le module du pilote à l'intégration). Aucune
performance matérielle n'est revendiquée ; arrêt de Chrome par PID du groupe, jamais par motif.

Captures (PNG pleine page + rapport.json par pose, `rapport-x3-joueur.json` global) : six poses, toutes
réussies, backend `webgl2`, **zéro erreur console** sur les six poses, Chrome arrêté par PID du groupe et
profils jetables supprimés :

| pose | ce qu'elle prouve | observation relevée |
|---|---|---|
| `cockpit-choc` (âge 0,1 s) | vue cockpit au moment du choc : boule de feu FERRO, feu moteur, miroirs en feu, tour « VOUS ABANDON », santé « EN FEU » | `vueDehors false` (le cockpit tient tant que le pilote n'est pas sorti) |
| `dehors-roule` (âge 0,9 s) | vue dehors : l'épave sans son pilote (`pilote.dehors`), le pilote roule au sol à côté, flammes vives | `vueDehors true`, `piloteDehors 0` |
| `dehors-suit-pilote` (âge 5,5 s) | les vues de bord dehors SUIVENT le pilote au trot vers le bas-côté | `vueDehors true`, `piloteDehors 0` |
| `partage-ejection` (écran partagé, âge 5,5 s) | seul l'écran touché passe dehors : à gauche J1 dehors suivant son pilote (ABANDON, EN FEU) ; à droite J2 au cockpit qui continue la course, l'épave en feu devant lui | `vueDehors true` + `vueJ2 false` |
| `resultats-explosion` (âge 6,5 s) | résultats ouverts au plus 6 s : titre « Explosion · abandon », ligne « Vous — Abandon » | `ecran resultats`, titre relevé |
| `resultats-entree` (âge 1 s + Entrée) | la touche de passage : `passerResultats true`, résultats ouverts, même titre | `entree.passerResultats true` |

Durée : chaque pose ouvre sa session Chrome (démarrage, chauffe, prescription) ; les poses lentes sont les
deux vues logicielles de l'écran partagé et les boucles d'âge — l'âge de la scène est une fonction pure de
`course.horloge`, donc moins d'images intermédiaires suffiraient à reproduire les mêmes pixels (le script
commande une image par trentième de seconde : conservateur, reproductible).

## 7. Limites et choix documentés

1. **Écran partagé, abandon de J2** (pas `co.joueur` = `locaux[0]`) : son écran passe dehors et suit son
   pilote, mais les résultats de la séance ne s'ouvrent pas sur son seul abandon — la course continue pour
   l'autre (« l'autre continue la course »), les résultats ouvrent à la fin commune (comportement existant
   de la boucle, inchangé). L'annonce « Explosion · abandon » va bien à l'écran de J2.
2. **Touche de passage** : Entrée uniquement (clavier). Pas de geste manette (J2 utilise NumpadEnter pour
   sa vue ; pas d'affectation libre évidente). Le sous-message le dit.
3. **Regard arrière** pendant la scène : le stick maintenu vers le bas reste lu (comportement existant du
   dehors au box) — la caméra peut regarder derrière l'épave. Non modifié (élargir un motif cassé, pas
   retirer un garde : rien n'est cassé, c'est un choix du joueur).
4. **Création tardive** : la scène du pilote naît en cours de séance (premier abandon fatal) et compte
   sous son nom (`pilotePiste`, `contextePilotePiste`) — le but « créations tardives : zéro en course »
   porte sur le jeu ordinaire ; un abandon fatal est l'exception qui naît, une fois.
5. **Sans le module pilote** (arbre courant) : aucune scène, pas de suivi (caméra sur la voiture), vues de
   bord dehors quand même si `pp.piloteDehors` est posé par un module tiers, résultats à 6 s. Tout se tient.
6. **Vitrine, chrono, Route sans fin, en ligne** : hors périmètre (interrupteur non passé, aucun hook
   déclenché).
7. **Flammes du pilote** : dessinées par le module pilote (contrat §4.2) ; jeu.js n'y met rien. La reprise
   des flammes des mécaniciens en feu (`flammesCorps`, `fxFire`) est sa responsabilité, pas la mienne.
8. `decor.test.mjs` (budget 150 ms) : médiane bruitée par la charge machine (148-163 ms observés) ; modules
   décor/circuit non touchés par moi ; relance seule verte — consigné ici pour honnêteté, pas dans ma
   propriété.

## 8. Mesures et résultats finaux

- Suites : voir §5.4 — zéro échec sur la passe complète finale (suites chargeant jeu.js + x3-joueur-*),
  verrou FERRO vérifié.
- Captures : voir §6 — six poses, zéro erreur console, observations relevées conformes au contrat
  (`vueDehors` par écran, `piloteDehors`, titre des résultats, touche de passage).
- Déterminisme : les trois nouvelles suites tirent au mulberry32 à graine (la démo rejoue deux fois la
  même séquence de plans à graine égale) ; aucune `Math.random` ajoutée. Les horloges de capture sont
  commandées (`horlogeCapture`, graine 17017).
- PHYSIQUE : `p64` inchangée (partie E) — ni conduite ni physique touchées dans ce lot.
- Taille : pas de commit d'artefacts de build — `VERSION.json`, `SIZE.json` et `dist/` remis à HEAD
  (0.2.461) avant commit ; la page construite pour les captures (0.2.462, sha256 6ee3f9ecd4bedc7f) restait
  locale et non versionnée.