# Rapport cœur — mission X3, éjection en piste (chocs fatals uniquement)

Agent « cœur » de la mission X3 du 10 décembre 2026. Worktree `x3-coeur`, branche
`agent/x3-coeur-20261210`, base `main` 1f5f859a (BITUME 0.2.461). Fiche mission lue :
`docs/reprise/MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md` (parties A, B, E, F), numéros de
ligne relus sur cet arbre. Propriété respectée : `src/course.js`, `src/conduite.js`,
`src/physique.js`, `verifications/x3-ejection-piste.test.mjs` (nouvelle),
`verifications/ia-epaves.test.mjs`, `verifications/drapeaux.test.mjs`, ce rapport et
`preuves-coeur/`. Tout le reste en lecture seule.

## 1. Contrats exacts exposés aux autres agents

### 1.1 Éjection (src/course.js) — consommés et produits par le cœur

Interrupteur passé par `src/jeu.js` à la création de la course :

```js
B.course.creer(c, { ..., ejection: { ia: true, joueur: true } })
```

- `options.ejection` absent : **aucun abandon fatal, comportement actuel conservé bit à bit**
  (c'est le cas des témoins de déterminisme, des essais et de tout caller historique).
- `ejection.ia` (rivaux) : vaut `true` dès que l'objet est présent (« rivaux toujours fatals ») ;
  `ia: false` les exempte.
- `ejection.joueur` (voitures humaines conduites ici) : vaut `false` par défaut (conservateur) ;
  `src/jeu.js` le passe à `true` **sauf au niveau de réalisme arcade** (`reglages.niveauRealisme`),
  où le joueur garde la remise en piste en moins d'une seconde. Défaut mission : le joueur est fatal
  hors arcade. David confirmera plus tard ; **seul cet interrupteur changera**.
- Périmètre : `mode === 'course'` seul (solo, championnat, écran partagé, démo). Chrono et
  Route sans fin gardent leur logique. **En ligne, hors périmètre** : la course en ligne
  (`course.enLigne`) ne connaît aucune éjection, et dès qu'une voiture de la course est `distant`,
  comportement actuel conservé — y compris quand une voiture confiée à l'ordinateur (`reprise`)
  n'est plus distante : la course en ligne reste hors périmètre.

Quand `B.feuMoteur.enflammer(w)` rend vrai (choc ≥ `chocExplosion` = 36 m/s) en mode course, pour
la voiture `w` autorisée par l'interrupteur :

- `w.abandon = true` ;
- `w.tAbandon = course.horloge` (écrit — la condition de résultats de `src/jeu.js` l. 8782,
  `S.course.horloge - j.tAbandon >= 3`, fonctionne) ;
- `w.causeAbandon = 'explosion'` ;
- `w.etat.epave = { t0, poussee }` — `t0` = horloge de l'explosion, `poussee` = côté de la poussée
  des commissaires (0 : aucune) ;
- événements, dans l'ordre du pas : `{ type: 'explosion', id, choc: true, force }` puis
  `{ type: 'abandon', id, cause: 'explosion' }` ;
- la voiture ne passe **jamais** par replacer : `B.course.replacer` la refuse (rend `[]`),
  `B.physique.replacerVoiture` l'écarte, aucun minuteur de récupération ne court pour elle. Les
  secours « voiture coincée / hors piste » de `src/jeu.js` (R, horsPiste, bloque) sont donc sans
  effet sur une épave — c'est voulu.

État d'épave traité dans `B.conduite.pas` **avant** `immobiliser` et `recuperer` : moteur coupé
(gaz 0, turbo coupé, rapport 1), frein à 1, `recuperation`/`accident`/`reparation`/`saut` effacés,
aucun minuteur de remise en piste. La caisse glisse freinée et s'arrête où la physique la laisse.
Elle fume encore (`e.feu` conservé, `bruler` non appelé : `v.abandon`) et n'est jamais réparée
(stands refusés, casse permanente). En PhysX, un corps retourné ne déclenche plus d'accident
(garde dans `src/physique.js`).

### 1.2 Dégagement des commissaires (src/course.js, `B.course.DEGAGEMENT`)

`DEGAGEMENT = { delai: 25, vitesse: 1.5, portee: 4 }` (exporté). Après 25 s depuis `epave.t0`
(la scène du pilote est finie — repère pour l'agent pilote-piste), les commissaires poussent l'épave
hors de la chaussée vers le côté le plus proche (`signe(e.d)`) :

- glissement lent, au plus 1,5 m/s, jusqu'à `|d| = largeur/2 + 4 m` ;
- cible bornée par la limite et le rail : `min(demi + 4, limiteCote − 1,11)` (demi-largeur de caisse
  + 0,1 m) ; une caisse en travers s'arrête d'elle-même contre le rail ;
- sous PhysX, `src/physique.js` impose la vitesse au corps **dynamique** (`pousserEpave` : seule la
  vitesse est imposée, jamais la pose ; le corps reste heurté et heurtant) ; sans PhysX, le décalage
  `e.d` est glissé ;
- cible atteinte : `epave.poussee = 0`, l'épave s'arrête (freinée si ses roues touchent le sol) ;
- pas de figures, l'épave fume encore, jamais réparée.

### 1.3 Drapeaux (src/course.js, `majDrapeaux`)

Une épave abandonnée (`v.abandon` avec `e.epave`) compte comme danger tant qu'elle occupe la
chaussée, `|d| < largeur/2 + 1 m` : jaune, puis voiture de sécurité selon les règles `DRAPEAU`
existantes (escalade 3 s ; arrêté en feu depuis 1,2 s → sécurité d'emblée — une épave qui explose
et s'arrête en feu lève donc le jaune, puis la sécurité). Une fois poussée hors de la chaussée,
elle ne compte plus et les drapeaux retombent par la grâce et la durée minimum existantes. Un
abandon sans épave (autre cause) garde l'ancien écartement : jamais un danger.

### 1.4 IA sous drapeau (élargissement du motif, src/course.js `commandesIA`)

Sous jaune ou sécurité, **aucun dépassement-engagement** (duel) — mais le contournement d'une
voiture hors service (épave abandonnée, caisse immobilisée), déjà marqué `ia.attaque = false`,
reste permis et tenu jusqu'au bout : la piste se fraye toujours. Les duels restent coupés
(`statsIa.attaques` inchangé sous drapeau, test drapeaux existant vert). Sans épave ni drapeau,
les bits sont ceux d'avant.

### 1.5 Ce que les agents voisins doivent câbler (rappels, hors de ma propriété)

- Agent joueur (`src/jeu.js`) : passer `ejection` à la création (`joueur: niveauRealisme !==
  'arcade'` par défaut mission) ; écouter `{ type: 'abandon', id, cause: 'explosion' }` et
  `{ type: 'explosion', id, choc: true, force }` ; `j.tAbandon` est désormais écrit.
- Agent pilote-piste (`src/pilote-piste.js`, `src/equipe-stands.js`) : `v.etat.epave.t0` est
  l'horloge de l'explosion ; la scène du pilote doit tenir 25 s (`DEGAGEMENT.delai`), c'est le
  repère du dégagement.

## 2. Parties traitées

- **A — la règle fatale** : implémentée (contrats ci-dessus). Fichiers : `src/course.js`
  (création, boucle `feuMoteur` de `pas`, `majEpave`, `majDrapeaux`, garde `replacer`),
  `src/conduite.js` (branche épave de `pas`), `src/physique.js` (garde accident retourné, garde
  `replacerVoiture`).
- **B — épave solide, drapeaux, dégagement** : `majDrapeaux` compte l'épave sur la chaussée ;
  dégagement à 25 s, glissement ≤ 1,5 m/s borné par limite et rail ; PhysX vérifié en vrai WASM
  (sonde ci-dessous) : corps dynamique, jamais retiré, non traversable, percuté vraiment.
- **E — version de physique** : **p64 conservée**, preuve ci-dessous.
- **F — tests** : `verifications/x3-ejection-piste.test.mjs` (8 vérifications),
  `verifications/ia-epaves.test.mjs` étendue (cas épave abandonnée en travers, évitée à 65 m/s sans
  contact, sans replacer), `verifications/drapeaux.test.mjs` étendue (épave abandonnée : compte sur
  la chaussée, plus une fois dégagée ; abandon sans épave : jamais un danger).

## 3. Partie E — p64 conservée (preuve à l'appui)

**Décision : `PHYSIQUE` reste `'p64'` (src/jeu.js, l. 134 — non touché par ce lot).**

Preuves :

1. **Les scenarios des témoins ne contiennent aucun choc ≥ 36 m/s — mesuré.** La fixture
   `verifications/fixtures/determinisme-p64.json` dresse le compte d'événements de chaque cas témoin
   (18 s, 12 voitures, PhysX réel) :
   - `val-brule-sec-12` : `{ contact: 5, feu: 5, rapport: 60, rupteur: 659, vert: 1 }` ;
   - `port-sable-pluie-12` : `{ contact: 6, feu: 5, rapport: 48, retour: 2, rupteur: 589, vert: 1 }` ;
   - `baikal-neige-12` : `{ contact: 11, feu: 5, rapport: 30, retour: 2, rupteur: 540, vert: 1 }`.
   Aucun événement `casse` (seuil 30 m/s, src/degats.js) ni `explosion` (seuil 36 m/s,
   src/feu-moteur.js) : pas même un choc ≥ 30 m/s, a fortiori ≥ 36. Les `retour: 2` sont des
   accidents brefs (remise en piste ordinaire), pas des casses. Les `vitesseMax` (57,0 / 58,4 /
   63,4 m/s) sont des allures de voitures, pas des forces de choc. (« feu: 5 » = les feux de départ ;
   le feu moteur du cas val-brule est armé à 30 m/s par le harnais, sans explosion.)
2. **Double protection** : les courses témoins sont créées sans `options.ejection` — l'éjection est
   inactive par contrat sans l'interrupteur. Et les champs neufs (`tAbandon`, `causeAbandon`,
   `etat.epave`, `course.ejection`) sont absents ou hors empreinte : `ejection` n'entre pas dans
   `etatCourse`, les champs de voiture ne sont posés qu'à l'abandon.
3. **Les suites de déterminisme sont vertes avec ce code** (exécutées le 10 décembre, arm64/linux,
   Node v24.18.0) :
   - `verifications/determinisme-simulation.test.mjs` : « ok replay indépendant p64 : 54 empreintes
     identiques sur linux/arm64 » (le témoin archivé du commit `ccb386ffc219e95a588f388f89c4a39bde77e5b9`
     rejoué depuis ses sources archivées, comparé bit à bit au replay des sources modifiées),
     « ok référence native intégrale », « ok déterminisme p64 : 3 cas PhysX réels, 54 empreintes,
     aucune fixture historique modifiée » — exit 0 ;
   - `verifications/determinisme-scenes.test.mjs` : OK ;
   - `verifications/solides-physx-geometrie.test.mjs`, `solides-physx-transport.test.mjs`,
     `solides-physx-wasm.test.mjs` : OK.

Aucun témoin ni suite de déterminisme n'ayant changé, la règle d'or (records et fantômes à zéro)
n'est pas déclenchée : **pas de p65, aucun nouveau témoin à scelleer, aucune archive de rejeu à
créer**. Les fixtures `determinisme-p64.json` et `replay-physx-ccb386f.json.gz` restent intactes.

## 4. Mesures

### 4.1 Chocs réels en simulation Frenet (suites Node)

- À 38 m/s au rail : force de casse mesurée 37,7 m/s → explosion, abandon, `tAbandon` = horloge du
  choc, `epave.t0` identique. Après 4 s : `repositionnements = 0`, aucun événement `retour`,
  `recuperation` effacée, l'épave arrêtée à son point d'impact (dérive mesurée 0,000 m < 3 m),
  `replacer` manuel refusé (`[]`, pose inchangée), `feu = 1` conservé, casse permanente.
- À 31 m/s au rail : force mesurée 30,87 m/s → casse franche et feu moteur (feu 0,444), **pas**
  d'explosion, pas d'abandon ; remise en piste ordinaire en 0,65 s (< 1 s), `repositionnements = 1`.
- Chrono, Route sans fin, course en ligne avec voiture distante, joueur arcade : comportement
  actuel vérifié inchangé (pas d'abandon, remise en piste < 1 s) ; rivaux fatals même en arcade.
- Dégagement (sans PhysX) : épave posée à `d = 2` sur chaussée de largeur 12 — jaune levé, sécurité
  à l'escalade, poussée à 1,5 m/s mesurés (pas par pas ≤ 1,5/120 m), hors chaussée à `|d| ≥ 7`,
  cible 10 (largeur/2 + 4), `poussee` retombée à 0, vert après dégagement, `repositionnements = 0`.
- IA : épave abandonnée en travers (casse 36 m/s, `epave`), voiture rivale à 65 m/s : contournée
  sans contact (`lat` final −4,02 m), vitesse sous jaune respectée, aucun replacer de l'épave.

### 4.2 Sonde PhysX vraie (`preuves-coeur/sonde-physx-epave.mjs`, WASM PhysX 5.12.0)

Deux variantes, épave percutée par une voiture à 25 m/s, puis dégagement à 25 s (36 s simulées) :

| variante | corps | choc réel | vitesse corps max | trace projetée | \|d\| final |
|---|---|---|---|---|---|
| casse, roues intactes | dynamique, jamais retirée | contact natif A/B | 1,50 m/s | 1,55 m/s | 11,09 m |
| casse franche 36 m/s, 4 roues arrachées | dynamique, jamais retirée | contact natif A/B | 1,46 m/s | 1,46 m/s | 11,13 m |

Contrats vérifiés aux deux variantes : corps dynamique du début à la fin, jamais retiré du monde,
la voiture qui percute ne passe jamais devant (non traversable), gaz 0 et frein 1 imposés à chaque
pas, `repositionnements = 0` (jamais de replacer), feu conservé, casse permanente, aucun minuteur
de remise en piste, glissement des commissaires ≤ 1,5 m/s (vitesse réelle du corps ; la trace
projetée porte le lacet propre du corps — artefact de projection, consigné), épave poussée hors de
la chaussée et bornée à largeur/2 + 4 m (glissement passif d'arrêt +0,09 et +0,13 m : « où PhysX
la laisse »). Sortie complète : `preuves-coeur/sonde-physx-epave.json`.

### 4.3 Verrou FERRO

`python3 tools/check-ferro-lock.py` : « FERRO 0.3.53: 35 reference modules verified » — vert.

## 5. Suites et résultats réels

- Mes suites : `x3-ejection-piste.test.mjs` 8/8, `drapeaux.test.mjs` 9/9 (une vérification de plus),
  `ia-epaves.test.mjs` 5/5 (1 nouveau cas) — vertes.
- Suites que mes fichiers touchent (`grep -l "course.js\|conduite.js\|physique.js"
  verifications/*.test.mjs`, 60 fichiers dont la nouvelle suite) : course complète relancée sur
  code gelé — résultat définitif consigné en §6.
- Suites de déterminisme et PhysX nommées en partie E : vertes (§3).
- `python3 tools/check-ferro-lock.py` : vert (§4.3).
- Pas de suite complète (orchestrateur), pas de Chrome, pas de capture visuelle (hors périmètre
  Node de ce lot ; les preuves visuelles de la mission appartiennent au rapporteur d'intégration).

## 6. Résultat définitif des suites (course gelée)

Course complète des 60 suites que `grep -l "course.js\|conduite.js\|physique.js"
verifications/*.test.mjs` désigne (dont la nouvelle `x3-ejection-piste.test.mjs`), sur code gelé,
le 10 décembre 2026 : **60 OK, 0 échec** (log complet : `preuves-coeur/suites-final.log`,
terminé à 23:13:05 CET). Les suites de déterminisme et PhysX nommées en partie E ont été relancées
séparément sur le code final : vertes (§3, `preuves-coeur/determinisme-p64.log`).
`python3 tools/check-ferro-lock.py` : vert (« FERRO 0.3.53: 35 reference modules verified »).
`VERSION.json`, `SIZE.json`, `dist/` et `construire.py` sont à HEAD (aucun artefact de build commité).

## 7. Limites (honnêteté totale)

1. **Sans PhysX (suites Node)** : l'épave s'arrête à son point d'impact — `immobiliser` (déclenché
   par la casse dans le même pas que l'explosion) remet `v` à 0 avant que la branche épave ne
   reprenne la main. En PhysX (le jeu), le corps conserve sa vitesse et glisse freiné : c'est
   « où PhysX la laisse » qui régit. Les deux se tiennent au contrat « jamais de replacer ».
2. **Épave aux roues arrachées** (casse franche réelle à 36 m/s : quatre roues emportées) : plus de
   contact pneu, donc plus de freins ni de maintien statique par les pneus — la caisse glisse sur
   son plancher (frottement 0,15) et s'arrête plus lentement, là où PhysX la laisse. Mesuré :
   +0,13 m de glissement passif après le dégagement. Un corps **retourné** (cap inversé) est dans
   la même situation (plus de contacts roues) ; il ne déclenche plus d'accident (garde), mais son
   arrêt long n'a pas été sondé séparément — consigné ici, pas mesuré.
3. **Virages serrés** : la cible de dégagement est bornée par `limiteCote − 1,11`. Sur les circuits
   générés, la limite vaut au moins `largeur/2 + 3,2` → la cible atteint toujours `> largeur/2 + 1`
   et l'épave dégagée fait retomber les drapeaux. Sur un tracé minimal dont le rail serait plus
   près (test : `limite = 6` pour `largeur = 12`), l'épave poussée s'arrête contre le rail encore
   « sur la chaussée » au sens des drapeaux : le jaune tient. C'est la conséquence honnête de
   « borné par la limite et le rail » ; nul circuit du catalogue ne présente ce cas.
4. **Interrupteur joueur** : le défaut mission (joueur fatal, sauf arcade) est exprimé par
   `src/jeu.js` qui passe `joueur: niveauRealisme !== 'arcade'`. `src/course.js` vaut `joueur`
   faux par défaut (conservateur) : sans câblage, personne n'est éjecté. Si David tranche
   autrement, seul `options.ejection.joueur` change.
5. **Secours jeu.js sans effet sur l'épave** : `B.course.replacer` rend `[]` pour une épave ; les
   secours « coincée / hors piste » de `src/jeu.js` ne la remplacent pas. L'agent joueur doit
   traiter l'abandon de sa voiture (écran « Voiture détruite », résultats) sans compter sur un
   replacement.
6. **Suites hors propriété** : la mission demande aussi d'étendre `pilote-en-feu` (box inchangé)
   et `cameras-course` (vue dehors en piste) — ces fichiers ne sont pas dans la propriété du cœur
   (agent pilote-piste / agent joueur) ; non touchés ici.
7. **Déterminisme** : aucun tirage nouveau — `DEGAGEMENT` et la cible du dégagement sont des
   constantes et des lectures d'état ; le côté de poussée vient du signe de `d` (déterministe).
   `Math.random` n'apparaît nulle part dans le lot. Les témoins p64 étant inchangés (§3), records
   et fantômes existants restent valides.

## 8. Fichiers du lot

- `src/course.js` — interrupteur `ejection`, `ejectionPour`, `DEGAGEMENT` + `majEpave`, branchement
  de l'abandon fatal dans la boucle `feuMoteur` de `pas`, `majDrapeaux` (épave abandonnée sur la
  chaussée), garde `replacer`, élargissement IA (contournement hors service sous drapeau), exports.
- `src/conduite.js` — branche épave de `pas` (avant `immobiliser`/`recuperer`) : moteur coupé,
  frein à 1, aucun minuteur, glissement freiné.
- `src/physique.js` — `pousserEpave` (glissement cinématique du corps dynamique), garde de
  l'accident « retourné », garde `replacerVoiture`.
- `verifications/x3-ejection-piste.test.mjs` — nouvelle suite, 8 vérifications (partie F).
- `verifications/ia-epaves.test.mjs` — cas épave abandonnée en travers, évitée à 65 m/s.
- `verifications/drapeaux.test.mjs` — vérification de l'épave abandonnée (compte, dégagement,
  abandon sans épave).
- `docs/reprise/rapports/x3-ejection-piste-20261210/preuves-coeur/sonde-physx-epave.mjs` et
  `.json` — sonde PhysX (partie B.1) et sa sortie.
- `docs/reprise/rapports/x3-ejection-piste-20261210/RAPPORT-COEUR.md` — ce rapport.