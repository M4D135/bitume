# Mission du Spark, 10 décembre 2026 : X3, le pilote éjecté en piste (chocs fatals uniquement)

Mission cadrée par Claude Code (Mac) le 10/12. Les numéros de ligne sont ceux de `main` au commit `2a1e471`
(BITUME 0.2.457). Relis-les sur ton arbre à jour avant d'agir.

## Décisions de David à appliquer

1. **10 décembre** (MEGA-LISTE, « Réponses de David sur les points en attente ») : « pilote ejecté trop compliqué? »
   → lot lancé : éjection en piste pour les chocs **FATALS** uniquement. L'épave reste solide, le pilote abandonne
   et la scène de panique joue. Les chocs ordinaires gardent la remise en piste en moins d'une seconde.
2. **16 novembre** (AGENTS.md, « Construire, tester, vérifier ») : remise en piste en moins d'une seconde après un
   accident ordinaire. Cette règle ne change pas pour tout ce qui n'est pas fatal.
3. **29 novembre** (X3 au box, fait en 0.2.367) : « le pilote aussi sort du véhicule en feu s'il arrive, et si
   explosion il est projeté et prend feu, bref vraie scène de panique et réalisme ».

## Quand lancer, où travailler

- Après l'intégration des lots en cours `brume-retro` et `marseille-fin` : `brume-retro` touche `src/jeu.js`, comme
  ce lot. Intégration en série, comme pour les vagues 3 à 5.
- Worktree neuf depuis `origin/main` à jour (au moins `2a1e471`), branche `agent/x3-ejection-20261210`.
- Qualification GitHub : les workflows ne se déclenchent que sur les branches `codex/**`.

## Ce qui existe déjà (à réutiliser, pas à réécrire)

- **Explosion des gros chocs** : `src/course.js` l. 1254-1259. Sur un événement `casse`,
  `B.feuMoteur.enflammer(etat, force)` renvoie vrai à partir de `chocExplosion: 36` m/s (`src/feu-moteur.js` l. 42 ;
  le feu commence à `chocFeu: 30`), puis l'événement `explosion` `{ choc: true }` part. Aujourd'hui, la caisse est
  ensuite immobilisée et remise en piste après `reparationDuree: .65` s (`src/conduite.js` : l. 101, puis
  `immobiliser` l. 792, `replacer` l. 799, `recuperer` l. 806, appel dans `pas` l. 949).
- **Modèle d'épave déjà en place sur la Route sans fin** : `src/course.js` l. 1127-1132 (`v.abandon`, cause `feu`) et
  l. 1205-1209 (commande d'épave : gaz 0, frein 1).
- **Sortie du pilote, projection, roulé au sol, panique : tout existe au box**. `src/equipe-stands.js` l. 1173 et
  suivantes : `SORTIE`, `creerPilote`, `prevoirSortie`, `dessinerPilote`, `eq.piloteDehors`. `src/jeu.js` les lit en
  deux endroits : l. 4634 (`pilote.dehors` : la voiture est dessinée sans son pilote) et l. 4911 (les vues de bord
  passent dehors avec `S.vueDehors` et la transition de caméra).
- **Abandon du joueur en course** : l'écran « Voiture détruite » et la ligne « Abandon · voiture détruite » existent
  (`src/jeu.js` l. 7782 et 7819). La condition d'affichage des résultats (l. 8749) lit `j.tAbandon`, que **rien
  n'écrit** aujourd'hui : il faut l'écrire.
- **L'IA évite déjà toute voiture arrêtée**, abandonnée comprise : boucle « Trafic » de `src/course.js` l. 390-401,
  sans filtre d'abandon ; suite `verifications/ia-epaves.test.mjs`.
- **Drapeaux** : `majDrapeaux` (`src/course.js` l. 828-870) saute `v.abandon` (l. 836). Une épave de course ne
  lèverait donc jamais le jaune. C'est à traiter (partie B).
- **Classement et championnat** : l'abandon est classé en dernier (`src/course.js` l. 779) et marque 0 point
  (`src/championnat.js` l. 100).

## Partie A : la règle fatale (`src/course.js`, `src/conduite.js`)

1. **Périmètre** : mode `course` seulement (course solo, championnat, écran partagé, démo). Le chrono et la Route sans
   fin gardent leur logique. **En ligne, hors périmètre** : dès qu'une voiture de la course est `distant`, le
   comportement actuel est conservé.
2. Quand `enflammer` rend vrai pour la voiture `w` : `v.abandon = true`, `v.tAbandon = course.horloge`,
   `v.causeAbandon = 'explosion'`, et un événement `{ type: 'abandon', id, cause: 'explosion' }`. La voiture ne passe
   **jamais** par `replacer`. Ajoute un état d'épave (par exemple `etat.epave = { t0 }`), traité dans
   `B.conduite.pas` avant `immobiliser` et `recuperer` : moteur coupé, frein à 1, aucun minuteur de remise en piste.
   L'épave glisse et s'arrête où PhysX la laisse.
3. **Le joueur** : un seul interrupteur, passé par `src/jeu.js` à la création de la course (par exemple
   `options.ejection = { ia: true, joueur: … }`). Proposition par défaut : le choc est fatal pour le joueur aussi,
   **sauf au niveau de réalisme `arcade`** (réglage `niveauRealisme`), où il garde la remise en piste en moins d'une
   seconde. Les rivaux : toujours fatal. **À confirmer par David** : si sa réponse diffère, seul cet interrupteur
   change.

## Partie B : épave solide, drapeaux, dégagement

1. **PhysX** (`src/physique.js`) : le maintien de la l. 360 dépend de `e.recuperation`. Vérifie que l'épave reste un
   corps dynamique freiné, ni retiré ni traversable, et que les autres voitures la percutent vraiment.
2. **Drapeaux** : dans `majDrapeaux`, une épave abandonnée compte comme une épave tant qu'elle est sur la chaussée
   (|d| < largeur / 2 + 1 m). Jaune, puis voiture de sécurité selon les règles `DRAPEAU` existantes.
3. **Dégagement** : après `degagement` s (proposition : 25 s, la scène du pilote finie), les commissaires poussent
   l'épave hors de la chaussée, vers le côté le plus proche. Glissement cinématique lent (au plus 1,5 m/s) jusqu'à
   |d| = largeur / 2 + 4 m, borné par la limite et le rail. Les drapeaux retombent ensuite par la grâce existante.
   Pas de figures de commissaires dans ce lot. L'épave fume encore (feu moteur) et n'est jamais réparée.
4. **IA** : ajoute à `ia-epaves.test.mjs` le cas d'une épave abandonnée en travers de la trajectoire. Elle doit être
   évitée à 65 m/s, sans contact, comme le cas `casse` existant.

## Partie C : la scène du pilote en piste

1. **Nouveau module** `src/pilote-piste.js` (et sa ligne dans `MODULES` de `construire.py`). Déroulé : l'explosion
   projette le pilote hors du cockpit (vol d'environ 0,75 s, flèche de 0,8 à 1,2 m). Il retombe en feu, se roule au
   sol (la combinaison ignifugée étouffe les flammes), reste couché, se relève, titube, puis trottine vers le
   bas-côté du côté de l'épave. Il s'arrête à 3 ou 4 m au-delà du bord de l'asphalte et 4 à 8 m devant la voiture,
   puis regarde, les mains sur le casque, jusqu'à la fin. Son trajet ne coupe jamais la trajectoire. Si ce côté est
   fermé (rail, relief), il prend l'autre. Tous les tirages sont fixés par `course.graine` et l'id de la voiture.
2. **Réutiliser la figure, la livrée (combinaison, casque) et les gestes** de `src/equipe-stands.js`. Extrais les
   parties communes (`creerPilote`, `habiller`, `vetirPilote`, `dessinerPilote`, la frise des temps) dans un
   assistant paramétré par un repère : origine, axes, hauteur du sol. Le box garde **exactement** le même
   comportement : `pilote-en-feu`, `mecaniciens-en-feu`, `degagement-equipe-stands`, `physique-stands` et
   `batiments-stands` doivent rester verts, avec les mêmes bits.
3. **Hauteur du sol** : sur la chaussée, `B.circuit.echantillon(c, s)`. Au-delà, la hauteur du terrain du décor
   (à trouver dans `decor` et `bords`). Le pilote ne doit ni flotter ni s'enfoncer : mesure-le.
4. **Rendu** : généralise `pilote.dehors` (`src/jeu.js` l. 4634) à « sorti au box OU sorti en piste ». Les flammes du
   pilote reprennent celles des mécaniciens en feu.
5. **Budget** : deux scènes simultanées au plus. Au-delà, l'épave reste, mais sans scène. Au palier bas, figure
   simplifiée. Aucune allocation par image après l'habillage.

## Partie D : le joueur, les caméras, la démo

1. **Choc fatal du joueur** : message « Explosion · abandon ». Les vues de bord passent dehors (généralise la
   condition `S.vueDehors` de `src/jeu.js` l. 4911) et suivent le pilote. Les résultats s'ouvrent quand il atteint
   le bas-côté, ou 6 s au plus tard ; une touche permet de passer. `j.tAbandon` est écrit. En écran partagé, seul
   l'écran touché passe dehors ; l'autre continue la course.
2. **Démo (facultatif, à faire en dernier)** : sur une explosion fatale près de la tête, le réalisateur
   (`src/realisateur.js`) peut couper 4 s sur la caméra TV la plus proche.

## Partie E : la version de la physique

`PHYSIQUE = 'p64'` (`src/jeu.js` l. 134). Si les témoins scellés ou les suites de déterminisme changent
(`determinisme-p64`, `solides-physx`, archive de rejeu), passe à `p65` selon la règle d'or d'AGENTS.md (records et
fantômes repartent à zéro). Scelle alors le nouveau témoin comme p64 (REPRISE du 9 décembre, archive
`replay-physx-*.json.gz`). Sinon, garde `p64`. Dis lequel dans le rapport, preuve à l'appui.

## Partie F : tests et preuves obligatoires

1. **Nouvelle suite** `verifications/x3-ejection-piste.test.mjs` :
   - à 36 m/s, abandon, aucun `replacer` après 2 s, et l'épave reste à moins de 3 m de son point d'arrêt ;
   - à 31 m/s (feu sans explosion), remise en piste ordinaire inchangée, en moins d'une seconde ;
   - chrono, Route sans fin et course en ligne inchangés ;
   - joueur en `arcade` : remise en piste (si l'interrupteur est retenu) ;
   - `tAbandon` écrit ;
   - jaune levé, puis retombé après le dégagement ;
   - 0 point en championnat.
2. **Suites à étendre** : `ia-epaves`, `drapeaux`, `pilote-en-feu` (box inchangé), `cameras-course` (vue dehors en
   piste).
3. **Toutes les suites** : `for f in verifications/*.test.mjs; do node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f"; done`.
   Zéro échec. Puis `python3 tools/check-ferro-lock.py`.
4. **Preuves visuelles** avec `tools/page-essai.mjs` : épave, pilote projeté, pilote au bas-côté. En vue cockpit du
   joueur et en caméra TV, sur un circuit de jour et un circuit de nuit. Aucune erreur dans la console. Images par
   seconde sur le Mac (palier Moyenne) à ±5 % de l'avant.

## Pièges connus

- Ne jamais modifier `src/ferro/` (`FERRO.lock.json`).
- Plusieurs suites extraient des fonctions de `src/jeu.js` par leur nom (bacs à sable). Adapte-les si une fonction
  change de forme.
- Déterminisme : pas de `Math.random`. Les tirages viennent de `course.graine`.
- Ne touche pas `VERSION.json` à la main. Remets `VERSION.json`, `SIZE.json` et `dist/` à `HEAD` avant de committer ;
  la construction de mise en ligne monte la version.

## Rapport

`docs/reprise/rapports/x3-ejection-piste-20261210/RAPPORT.md` : choix faits (interrupteur du joueur, dégagement,
version de physique), mesures, suites, captures dans `preuves/`. Commits clairs en français. Intégration et mise en
ligne comme pour les vagues 3 à 5, consignées dans REPRISE.md.
