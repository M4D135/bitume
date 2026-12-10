# Rapport — mission X3, partie C : la scène du pilote en piste (10 décembre 2026)

Branche `agent/x3-pilote-20261210`, base `main` 1f5f859a (BITUME 0.2.461). Agent « pilote » : propriété
`src/pilote-piste.js` (nouveau), `src/equipe-stands.js`, la ligne MODULES de `construire.py` pour pilote-piste.js,
`verifications/x3-pilote-figure.test.mjs` (nouvelle), `verifications/pilote-en-feu.test.mjs`, ce dossier et
`preuves-pilote/`. Le cœur (course.js/conduite.js/physique.js) et le joueur (jeu.js/realisateur.js) : lecture seule —
leurs code n'est pas dans cet arbre, la scène se passe donc de lui avec des états scriptés du contrat.
Aucun commit d'artefacts de build, aucun push, aucun merge ; `src/ferro/` non touché ; `VERSION.json`, `SIZE.json` et
`dist/` remis à HEAD avant de committer.

## 1. Ce qui a été fait

1. **`src/pilote-piste.js`** (nouveau module) : la scène du pilote projeté par une explosion fatale. Contrat du cœur
   consommé par état (polling, pas par événement) : `v.abandon`, `v.causeAbandon === 'explosion'`, `v.tAbandon`,
   `v.etat.epave = { t0 }`. Déroulé : vol hors du cockpit (0,75 s, flèche tirée entre 0,8 et 1,2 m), chute EN FEU,
   roulé au sol (la combinaison ignifugée étouffe les flammes en 1,6 s), couché (0,8 s), relevé (1 s), titube
   (0,6 s), trottine (2,8 m/s) vers le bas-côté du côté de l'épave, arrêt à 3-4 m au-delà du bord de l'asphalte et
   4-8 m devant la voiture (dans le sens de la route), puis regard, mains sur le casque, jusqu'à la fin de la séance.
   Tous les tirages : mulberry32-semé par `course.graine` + `id` de voiture (jamais Math.random) : flèche, portée du
   vol, décapage, avant. Le côté de l'épave est d'abord essayé ; il cède devant l'autre si (a) la limite du côté est
   plus proche que la place d'arrêt (rail, parapet, muret, fossé : `src/bords.js` resserre `limiteG/limiteD`) ou
   (b) le trajet y couperait la trajectoire de course `c.ligne` ; à deux défauts, le côté le plus dégagé. Le trajet
   (droit en s, d) ne change jamais de signe de (d − ligne) : il ne coupe jamais le fil idéal des voitures.
2. **Assistant `figure` extrait de `src/equipe-stands.js`** : `creerPilote`, `habiller`, `vetirPilote`, `dessinerFigure`
   (assemblage : angles à zéro, pose du corps, rotation du corps, feu, pièces rendues), `frise` (frise des temps),
   `placerSol`/`capRepere` (placement paramétré par un repère : origine, axes, hauteur du sol), gestes (`brasEnFeu`,
   `mainsSurCasque`, `mainsAttente`, `pencheAttente`), feu (`flammesCorps`, `fumeeCorps`, `lampeCorps`), `GESTE`.
   Le box appelle le même assistant : `solVoiture`/`capVoiture` délèguent à `figure.placerSol`/`figure.capRepere` avec
   le repère `eq.rep` (mis à jour une fois par image par `cadrerCar`, aucune allocation) ; `dessinerPilote` pose
   (inchangé) puis assemble par `figure.dessinerFigure` ; `fumeeCorps` gagne un garde `eq.sansToit` (la piste n'a pas
   de toit d'atelier ; le box ne le pose pas : mêmes bits). **Le box est inchangé au bit près** : quatre empreintes
   SHA-256 d'arrêts en feu rejoués à 120 images par seconde, capturées AVANT extraction
   (`preuves-pilote/outils/reference-bits-box.mjs`), sont vérifiées par `verifications/pilote-en-feu.test.mjs`
   (« box inchangé : les mêmes bits après extraction de l'assistant du pilote »).
3. **`construire.py`** : une seule ligne ajoutée, `'pilote-piste.js',` après `'equipe-stands.js',` (l'assistant vit
   dans equipe-stands, chargé avant).
4. **Suites** : `verifications/x3-pilote-figure.test.mjs` (nouvelle, 5 tests) et `verifications/pilote-en-feu.test.mjs`
   (étendue du test « box inchangé », 9 tests au lieu de 8).

## 2. API exposée à `src/jeu.js` (l'agent joueur la branche)

```js
B.pilotePiste.SCENE            // constantes figées (durées, distances, maxScenes = 2, portee = 190 m)
B.pilotePiste.creer(circuit)   // une fois par séance (à côté de B.equipeStands.creer) ; prépare deux scènes habillées
B.pilotePiste.suivre(mgr, t, ctx)     // chaque image, AVANT animer : ouvre/clôut les scènes, tient mgr.piloteDehors
B.pilotePiste.animer(mgr, t, ctx, sortie)  // chaque image : pose et pousse dans sortie les pièces, flammes,
                                          // braises et fumée des pilotes dehors (mêmes matériaux que les mécaniciens en feu)
B.pilotePiste.lumieres(mgr, t, sortie)     // lampes des pilotes en feu ; même format que B.equipeStands.lumieres
B.pilotePiste.terminer(mgr)               // fin de séance : ferme toutes les scènes
B.pilotePiste.mulberry32(a), B.pilotePiste.graineScene(course, v), B.pilotePiste.hauteurSol(sc, s, e, d)  // outils testés
```

- `ctx = { course, sol?, cameraPos?, visible?, detail? }` :
  - `course` : la course (`course.voitures` indexées par id, `course.graine`) ;
  - `sol` : `(x, z) => hauteur` du terrain du décor — passer `scene.decor.sol` (déjà fourni par `src/decor.js`) ;
    absent, la scène retombe sur la jupe du décor (2 cm par mètre au-delà de l'accotement, comme `src/bords.js`) ;
  - `cameraPos`, `visible` : comme pour `B.equipeStands.animer` (recul et détail) ;
  - `detail` : `false` impose la figure simplifiée (palier bas) ; absent : détail selon la distance caméra (62 m),
    comme au box. Au-delà de `SCENE.portee` (190 m), la scène continue sans être dessinée.
- **`pilote.dehors` généralisé** (`src/jeu.js` l. 4634 de 2a1e471) :
  `pilote.dehors = (!!S.equipeStands && S.equipeStands.piloteDehors === k) || (!!S.pilotePiste && S.pilotePiste.piloteDehors === k);`
  `mgr.piloteDehors` est l'id de la voiture dont le pilote est dehors en piste (−1 : aucune), tenu par `suivre` ;
  il ne revient jamais au box (l'épave n'est pas réparée), donc dehors jusqu'à la fin de la scène.
- **Branchement dans la boucle d'image** (à côté de `B.equipeStands.animer`, l. 5139-5145 de 2a1e471) : créer le
  gestionnaire à la préparation de la séance (`S.pilotePiste = B.pilotePiste.creer(c, null)`), puis chaque image,
  avant le rendu : `B.pilotePiste.suivre(S.pilotePiste, S.tRendu, ctxPiste)` puis
  `B.pilotePiste.animer(S.pilotePiste, S.tRendu, ctxPiste, sortie)` et
  `B.pilotePiste.lumieres(S.pilotePiste, S.tRendu, L)` à côté de `B.equipeStands.lumieres` (l. 3980).
  `t` est l'horloge de l'image (comme pour equipe-stands) ; `epave.t0` doit être dans la même horloge (celle que le
  cœur pose, `course.horloge`, arrive avec un retard d'image sous `S.tRendu` : la scène borne tau ≥ 0).
- **Les flammes du pilote reprennent celles des mécaniciens en feu** : la scène pousse, dans `sortie`, les mêmes
  objets que `src/equipe-stands.js` (langues `fxFire`, braises `fxSpark`, fumée `fxSmoke`, lampe) produits par
  `figure.flammesCorps`/`figure.fumeeCorps`/`figure.lampeCorps` — mêmes matériaux, même format, rien de nouveau côté
  moteur. La fumée du pilote s'étale sans toit (`sansToit`), comme en plein air.
- **Ordre** : `suivre` puis `animer` sur la même image ; `suivre` seul suffit à tenir `piloteDehors` (pour le masquage
  du pilote dans la caisse et les caméras) même si `animer` est sauté (caméra loin).

## 3. Mesures

### 3.1 Sol (ni flottant ni enfoncé) — `x3-pilote-figure.test.mjs`, test « sol »

Hauteur mesurée de deux façons, sur trois épaves scriptées, avec et sans `ctx.sol` (terrain synthétique incliné de
3 %, indépendant de la jupe du décor) :
1. `PP.hauteurSol` sur une grille de ~126 positions (s, d) autour de l'épave (±12 m dans le sens de la route,
   ±11 m en travers) : écart à l'oracle indépendant (plan de chaussée `e.y − d·tan(devers)` borné aux demi-largeurs ;
   au-delà, `sol(x, z)` fourni ou jupe `−2 cm/m`) : **< 1e-9 partout** ;
2. les pieds de la figure (`m.y`) aux instants debout du déroulé (titube, trot, regard — > 100 positions mesurées par
   configuration) : **écart < 1e-9** au sol attendu ;
3. chute et fin du roulé : hanches à 30 cm du sol (±5 cm).

### 3.2 Budget — test « budget »

- Deux emplacements de scène préparés une fois (`creer`) ; trois épaves scriptées : deux scènes actives, la troisième
  reste sans scène ; voiture retirée de la course : la place libérée revient à la suivante ;
- palier bas (`detail: false`) : figure simplifiée — 13 pièces contre 19 (les 6 pièces de détail écartées), mesuré
  sur les deux scènes actives ;
- **aucune allocation par image après l'habillage** : le graphe d'objets atteint depuis le gestionnaire (scènes,
  figures, pièces, brule, langues, braises, fumees, tampons, opts, plans) est collecté avant puis après 240 images
  complètes (suivre + animer + lumieres) : **même ensemble d'objets, aucune insertion** (méthode : parcours d'identités
  ; les allocations passagères non atteignables ne sont pas visibles de cette méthode — le chemin chaud est relu :
  tampons `p0`, `p1`, `e`, `points`, `angles`, `squat`, `appuis`, `q`, `mains`, `opts`, `bornes` tous préalloués) ;
- durée de scène active : pire cas mesuré sur les balayages de trajectoire **< 12 s** (le dégagement des commissaires
  arrive à 25 s) ; la scène finit donc avant, comme demandé.

### 3.3 Déterminisme — test « déterminisme »

Quatre couples (graine, id) : même graine + même id → plan bit à bit (`Object.is` sur chaque champ, bornes comprises)
et images bit à bit entre 120 et 30 images par seconde aux instants communs (≥ 250 images comparées par cas, chaque
coordonnée de chaque pièce) ; une graine voisine ne donne pas le même tirage. La pose ne dépend que du temps depuis
`t0` (frise + gestes purs) : rien n'est gardé d'une image à l'autre.

### 3.4 Trajectoire — test « trajectoire »

Trois circuits (forêt, côte, montagne) × ~30 abscisses × 5 décalages : le vol et le trot ne coupent jamais
`c.ligne` (signe de (d − ligne) constant le long de chaque trajet) ; la place d'arrêt est à `depage` ∈ [3, 4] m au-delà
des demi-largeurs et `avant` ∈ [4, 8] m devant la voiture. Côté fermé : avec `B.bords.planifier` + `limites` posés
(fosse, muret, vide resserrent la limite), chaque côté fermé rencontré et dont l'autre côté est libre voit le pilote
prendre l'autre côté (au moins un cas par circuit, tous vérifiés).

### 3.5 Box inchangé

- Empreintes SHA-256 (section 1) : quatre arrêts en feu (avec et sans retour de flamme, monoplace et 205) rejoués à
  120 images par seconde, chaque image hashant l'id dehors, les lampes et toutes les pièces de `animer` (forme,
  positions, rotations, tailles, couleurs, alpha, emissif, drapeaux) : **identiques avant/après extraction** ;
- suites ciblées, toutes vertes après extraction : `pilote-en-feu` (9/9), `mecaniciens-en-feu` (8/8),
  `degagement-equipe-stands` (4 × 821 contrôles de séparation), `physique-stands` (5/5), `batiments-stands`
  (31 contrôles), plus la nouvelle `x3-pilote-figure` (5/5). Pas de suite complète (consigne de la mission).

## 4. Preuves visuelles (`preuves-pilote/captures/`)

Méthode : harnais CDP autonome (`preuves-pilote/outils/capturer-pilote.mjs`), calqué sur
`tools/qualification/visuel-sols-captures.mjs` — Chrome logiciel (`VK_DRIVER_FILES=lvp_icd.json`, xvfb-run, drapeaux
ANGLE Vulkan), page construite, état du contrat scripté sur une rivale, scène branchée par une enveloppe de
`B.equipeStands.animer` (en attendant que `src/jeu.js` la branche proprement), caméra libre sur le couple
épave-pilote. Sur cet hôte le composite headless/Xvfb ne présente pas la toile WebGPU et `#scene.toDataURL` lit
blanc (constaté et consigné dans le rapport sols-cockpit) ; l'image est donc lue dans la page par copie de la texture
courante du swap chain (`copyTextureToBuffer` dans la tâche de `rendu.draw`), comme le harness sols. Rendu logiciel :
images valables, cadence non — aucune mesure de FPS matériel ici.

- `pilote-projete-jour.png`, `pilote-projete-nuit.png` : pilote en vol/roulé, en feu, au sol près de l'épave ;
- `pilote-bas-cote-jour.png`, `pilote-bas-cote-nuit.png` : pilote debout au bas-côté, mains sur le casque, regardant
  l'épave ; la combinaison et le casque portent la livrée de la voiture (ici : combinaison claire de la rivale,
  casque tan) ;
- `rapport.json` : mesures par capture (tau, plan tiré, côté, taille de la sortie de la dernière image — toute la
  scène comprise, pas seulement la scène du pilote, lecture 1024×576, erreurs console : aucune).

Lecture honnête des captures : la scène tourne dans le vrai rendu (figure posée, geste de regard, position au
bas-côté, livrée de la voiture). Sous ce rendu logiciel quelques observations restent à repasser sur matériel :
les langues de flamme du pilote et la fumée paraissent pâles (matériaux feu/fumée d'EMPRISE sous ANGLE logiciel), et
le rendu est à 1024×576 (swapchain du palier bas). Ces points relèvent de la qualification visuelle, pas de la scène.

## 5. Limites et choix consignés

- **Repère figé à l'ouverture de la scène** : la pose de l'épave au moment de la détection (contrat du cœur : l'épave
  glisse de moins de 3 m avant de s'arrêter). Le point d'arrêt « 4-8 m devant la voiture » est donc mesuré depuis
  cette pose, pas depuis l'arrêt final : jusqu'à 3 m d'écart possible. Choix assumé : la scène reste une fonction du
  seul temps (mêmes images à 30/60/120 images par seconde), exigence des suites.
- **« Devant la voiture »** = dans le sens de la route en l'épave (pas selon le cap de la caisse, qui peut être
  inversé après un tonneau) : le pilote regarde l'épave de face-route, jamais en contre-sens.
- **La scène sonde `v.abandon`/`v.causeAbandon`/`v.etat.epave`** (contrat), pas la file d'événements de `course.pas` :
  un abandon non explosif (cause `feu`, Route sans fin) et une épave sans état n'ouvrent aucune scène (test
  « périmètre »).
- **Deux scènes au plus** : au-delà, l'épave reste sans scène (le pilote reste dans la caisse) ; une place libérée
  (voiture retirée de la course) ouvre la scène suivante.
- **Sans `ctx.sol`** : la jupe du décor (−2 cm/m au-delà de l'accotement) remplace le terrain réel ; `src/jeu.js`
  doit passer `scene.decor.sol` pour la hauteur exacte (l'API le prévoit).
- **Tunnel** : plan de chaussée prolongé sous le tunnel (pas de terrain) — un choc fatal y envoie le pilote sur le
  plan de la route, jamais dans le décor.
- **Version de physique** : aucune conduite ni physique touchée par ce lot (scène visuelle et tests) ; `PHYSIQUE`
  reste `p64`, les témoins scellés et les suites de déterminisme inchangés (partie E : rien à sceller ici).
- **Captures** : branchées par enveloppe d'`equipeStands.animer` faute de `jeu.js` branché (propriété de l'agent
  joueur) ; le masquage du pilote dans la caisse y est forcé par `eq.piloteDehors` (comme le ferait la
  généralisation de `pilote.dehors`).

## 6. Fichiers

| Fichier | Rôle |
|---|---|
| `src/pilote-piste.js` | la scène en piste (nouveau module, ligne MODULES de construire.py) |
| `src/equipe-stands.js` | assistant `figure` extrait ; box inchangé au bit près |
| `construire.py` | la ligne `'pilote-piste.js',` (rien d'autre) |
| `verifications/x3-pilote-figure.test.mjs` | déterminisme, sol, trajectoire, budget, périmètre |
| `verifications/pilote-en-feu.test.mjs` | étendue : « box inchangé » aux empreintes SHA-256 |
| `preuves-pilote/outils/capturer-pilote.mjs` | harnais de captures (CDP + lecture GPU de la toile) |
| `preuves-pilote/outils/reference-bits-box.mjs` | capture des empreintes de référence du box, avant extraction |
| `preuves-pilote/captures/` | quatre captures jour/nuit × projeté/bas-côté + rapport.json |