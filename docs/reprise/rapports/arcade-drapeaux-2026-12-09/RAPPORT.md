# RAPPORT — lot agent/arcade-drapeaux-20261209 (L5 drapeaux + L6 tableau de bord)

9 décembre 2026. Branche `agent/arcade-drapeaux-20261209`, base `ce5e6110` (runtime 0.2.451 en production).
Agent parallèle sur un lot borné : `src/course.js`, `src/jeu.js` (propriétaire unique de cette vague),
nouvelles suites `verifications/drapeaux.test.mjs`, `verifications/hud-tableau-bord.test.mjs`,
`verifications/jeu-podium.test.mjs`, ce dossier. Aucun autre fichier modifié.

## 1. La mission, vérifiée d'abord sur l'existant

Fiche LibreCorsa L5/L6 (`docs/reprise/LIBRECORSA-IDEES-2026-11-28.md`, idée reprise, code jamais copié —
source AGPL). Ce qui existait déjà et a été vérifié, pas réécrit :

- **écart en direct sur le meilleur tour** : `h-delta` lit `S.profilMeilleur` à distance égale
  (`majHud` de `src/jeu.js`) — déjà en place, conservé tel quel ;
- **écarts aux secteurs** : trois barres colorées (`h-secteurs`) et cartouche de passage avec l'écart au
  meilleur tour de la séance aux finaux de secteur et à la ligne (`majCartouche`, `src/chronometrage.js`) ;
- **placement des blocs** : la carte a ses quatre coins et trois tailles (`cartePosition`, `carteTaille`) ;
- **podium** : le championnat compte les podiums (`src/championnat.js`) ; l'écran de résultat d'une course,
  lui, ne les montrait pas ;
- **tour de décélération** : l'arrivée existante — après le drapeau à damier chaque voiture freine jusqu'à
  son point d'arrêt (`arretApresLigne`, correction fc3c5fe) ; rien à ajouter ;
- **drapeauayeul / drapeau à damier** : `course.drapeau` (heure de la première arrivée) et les messages
  « Drapeau à damier » — conservés.

Les vrais manques combler sont donc : drapeau jaune et voiture de sécurité virtuelle, drapeau bleu,
radar de proximité, palette daltonienne, repositionnement du nouveau bloc radar, podium au résultat.

## 2. Ce qui a été ajouté

### L5 — drapeaux (`src/course.js`, +152 lignes)

Machine à états `course.drapeaux` : `{ etat: 'vert' | 'jaune' | 'securite', jusquA, securiteFin,
epaveDepuis, arret[], bleu[] }`, tenue par `majDrapeaux(course, ev)` appelée par `pas()` après
`majClassement`. Aucune physique, aucun état de conduite écrit : seule la pédale et la vitesse visée de
l'IA sont bornées, comme le limiteur du départ lancé (`LANCE`).

- **détection du danger, mesurée** sur les trois courses témoins p62 avant de figer la règle
  (`verifications/helpers/determinisme-physx.mjs`, sonde dédiée) : val-brule-sec-12 n'a aucun accident ni
  casse (seulement un moteur en feu qui roule pendant dix secondes) ; port-sable-pluie-12 et
  baikal-neige-12 ont chacun 156 pas d'accident + récupération (la caisse remise en piste en 0,65 s,
  décision David du 16/11) et zéro casse. La règle en découle :
  - **épave** (casse franche ou réparation en cours) : drapeau jaune immédiat ; si l'épave tient trois
    secondes (`DRAPEAU.escalade`), la **voiture de sécurité virtuelle** sort d'emblée ou par escalade ;
  - **voiture en feu presque arrêtée** (moins de 1,5 m/s pendant 1,2 s, hystérésis : le chrono ne se vide
    qu'au-delà de 6 m/s pour qu'un choc dans la file ne le remette pas à zéro) : la sécurité sort
    d'emblée, c'est le danger le plus grave ;
  - **volontairement exclus** : accidents brefs (moins d'une seconde), moteurs en feu qui roulent,
    voitures qui rampent sans dégât — les témoins p62 restent bit à bit identiques (vérifié) ;
  - le jaune tient cinq secondes (`jauneGrace`) après le dernier danger dégagé ; la sécurité tient huit
    secondes (`securiteMin`) ;
  - **drapeau bleu** : une voiture surclassée d'au moins un tour par la plus proche qui la reprend
    (fenêtre 0,85–1,9 tour, hystérésis : la voiture déjà annoncée est gardée) reçoit
    `{ type: 'drapeau', etat: 'bleu', id, qui }` ; affiché, sans règle de conduite imposée.
- **allure imposée** : `allureDrapeau(course)` (110 km/h sous jaune, 90 km/h sous sécurité) — l'IA borne sa
  vitesse visée, coupe les duels engagés, refuse les nouveaux engagements, et sous sécurité tient une
  distance de sécurité (6 m + 0,8 × sa vitesse) derrière la voiture du couloir ; le joueur (et chaque
  voiture) passe par un limiteur de pédale dans `pas()`, frein doux au-delà de l'allure.
- **événements** `drapeau` pour l'affichage ; export `B.course.majDrapeaux`, `B.course.allureDrapeau`,
  `B.course.DRAPEAU`.

### L6 — tableau de bord (`src/jeu.js`, +194 lignes)

- **bandeau des drapeaux** `#h-drapeau`, créé par affichage (J1/J2/J3/J4 indépendants) : jaune clignotant
  « DRAPEAU JAUNE · allure ralentie, aucun dépassement », « VOITURE DE SÉCURITÉ · peloton contenu, aucun
  dépassement », bleu « DRAPEAU BLEU · <nom> vous reprend d'un tour ». Clignotement à l'heure réelle,
  texte seul, aucune image. Annonces une fois par changement dans `traiter`/`traiterDemo`
  (`annoncerDrapeau`), le bleu n'est annoncé qu'aux pilotes concernés (écran partagé compris).
- **radar de proximité** : toile créée par affichage, 15 Hz comme le plan, 160 m devant et 60 m de côté
  dans le repère de la piste (abscisse/décalage) : flèche du pilote suivi au centre, pastilles à la
  couleur de chaque voiture (palette daltonienne comprise), anneau jaune pour une voiture en danger
  (`B.course.horsService`), anneau blanc pour la tête. Masqué en chrono. Quatre coins réglables
  (`radarPosition`), retraits choisis pour ne pas poser le bloc sur la tour du classement, la boîte
  pneus/santé, la carte ou la vitesse.
- **palette daltonienne** (`reglages.daltonisme` : non, deuteranopie, protanopie, tritanopie) :
  `couleurCss` remplace la livrée par une teinte distincte indexée sur la voiture, teintes tirées de la
  palette sûre d'Okabe–Ito agrandie à douze (la tritanopie écarte le bleu clair du jaune). Elle peint
  classement, cartouches, plan, radar et pastilles du résultat. Approximation assumée : la distinction
  des douze livrées, pas la simulation de la vision.
- **réglages** : champ « Tableau de bord » (radar, place du radar, palette) créé en DOM par `src/jeu.js`
  (`creerReglagesTableauBord`), parce que `src/index.html` appartient à une autre vague de cette
  journée ; hook §6. Branché sur le gestionnaire de changement existant et `remplirReglages`.
- **podium** : la sous-titre du résultat de course porte « Podium : 1. … · 2. … · 3. … » quand trois
  voitures au moins classent ; le tableau détaillé reste inchangé.

## 3. Contrats tenus

- **physique p62 intacte** : `verifications/determinisme-simulation.test.mjs` (témoins intégraux, trois
  scénarios PhysX) repasse à l'identique après le lot — log et sortie en §4 ;
- **déterminisme** : aucun `Math.random`, aucun hasard dans les drapeaux (tout vient des états de
  dégâts) ; deux courses mêmes graine et même incident donnent le même classement et les mêmes
  événements (`drapeaux.test.mjs`) ;
- **HUD mobile et J1/J2 préservés** : ATH, cartes, emplacements gauche/droite inchangés ; radar et
  bandeau sont créés par affichage, chacun dans sa copie du HUD ;
- **textes en français, pas d'emojis, pas d'image ni de son ni de réseau** ;
- **tests jamais modifiés pour passer** : trois suites nouvelles ajoutées ; aucune suite existante
  retouchée ; les motifs d'extraction cassés ont été élargis côté production (la palette et
  `couleurCss` vivent dans la fenêtre que `minimap-zoom.test.mjs` extrait, sans `reglages`).

## 4. Preuves (résultats réels, pas promoteurs)

Suites (Node 24) :

- `verifications/drapeaux.test.mjs` — 8 vérifications passées (chrono et Route sans fin sans drapeaux ;
  piste libre muette ; épave : jaune puis sécurité puis vert ; accidents brefs et feu qui roule muets ;
  grâce du jaune ; bleu avec hystérésis ; course réelle : sécurité, peloton contenu à 90 km/h, aucun
  engagement neuf, puis vert ; déterminisme à graine égale) ;
- `verifications/hud-tableau-bord.test.mjs` — 7 vérifications passées (palette : livrée pure sans
  réglages, douze teintes distinctes par mode, valeur inconnue repliée ; radar : une toile par
  affichage, 15 Hz, désarmé et chrono muets, danger cerclé ; bandeau : jaune, sécurité, bleu, masqué ;
  placement des quatre coins) ;
- `verifications/jeu-podium.test.mjs` — 3 tests passés (trio au sous-titre, tableau inchangé, pas de
  podium à deux voitures, écran partagé nommé) ;
- **les 91 suites qui chargent `src/jeu.js`** : toutes vertes (`suites-jeu.log` joint, horodatage de la
  run finale) ; `decor.test.mjs` (seuil de temps, fichier hors lot) avait échoué sous charge puis
  repassé en relance seule, comme consigné ;
- `verifications/determinisme-simulation.test.mjs` : témoin p62 intégral, sortie 0 (voir §5 pour la
  run finale) ;
- `verifications/course.test.mjs`, `course-musclee.test.mjs`, `chronometrage.test.mjs`,
  `strategie-stands.test.mjs`, `resultats-course.test.mjs`, `minimap-zoom.test.mjs`,
  `hud-pneus.test.mjs` : vertes.

Captures (`captures/`, pilote `hud-cdp.mjs`, Chrome headless, WebGL2, qualité low, 960×540, graine
17017, circuit 0, départ 800 m, allure 75 — **aucune performance matérielle revendiquée**, poses
identiques seulement) :

- `captures/base/` — page de base 0.2.451 : HUD tel qu'il était (écart, secteurs, classement, carte),
  ni radar ni bandeau ;
- `captures/course/` — page du lot : bandeau « VOITURE DE SÉCURITÉ · peloton contenu, aucun
  dépassement », radar à droite au-dessus de la vitesse, écart en direct, secteurs, tour de classement ;
- `captures/bleu/` — page du lot : bandeau « DRAPEAU BLEU · Castagnet vous reprend d'un tour », message
  associé, radar, palette deuteranopie armée (pastilles du classement et du plan teintes distinctions),
  écart et secteurs.
- `preuve.json` dans chaque dossier : état lu dans la page (drapeaux, bleu, texte du bandeau, présence
  du radar, écart, couleurs des secteurs).

## 5. Limites, assumées

- **WebGPU SwiftShader cassé sur cette machine** : le banc `tools/controle-visuel.mjs` perd son
  périphérique (« Device was destroyed ») dès la première image, **même sur la page de base et avec
  l'outil nu** — environnemental, pas du lot. Les captures passent donc par le gabarit existant
  `?moteur=webgl2` (fourchette prévue par `src/jeu.js`), stable sous SwiftShader GL. Le HUD étant du
  DOM, les preuves restent valides ; aucune mesure de performance n'est faite ici ;
- **gel d'une voiture impossible sous PhysX** : le monde garde la vitesse des caisses, une caisse
  « gelée » repart. Pour la séance « course », l'état « voiture de sécurité » est **disposé par le
  crochet de capture** (état visuel, comme le prévoient les crochets versionnés de l'outil) ; la machine
  à états elle-même est prouvée en simulation réelle par `drapeaux.test.mjs` (épave, feu arrêté, grâce,
  escalade, contenu du peloton) ;
- **profil de meilleur tour synthétique** dans les captures : un tour complet en rendu logiciel headless
  dure trop longtemps ; l'écart en direct lit son chemin de production (`S.profilMeilleur`), la référence
  du tour est posée par le hook ;
- **les accidents brefs ne lèvent pas les drapeaux** : choix mesuré (§2), dictée par la décision du
  16/11 et les témoins p62. Un pilote qui attend devant un accident de 0,65 s verra donc un jaune, pas
  une sécurité ; seule une épave (casse, réparation) ou un feu arrêté lèvent la sécurité ;
- **palette daltonienne** : approximation par teintes distinctes (Okabe–Ito), pas une simulation de
  vision ni un test d'usage réel ;
- **radar** : repère piste (s, d) du pilote suivi, pas un radar géographique ; 160 m / 60 m ;
- **son** : aucun signal sonore ajouté pour les drapeaux (hook §6) ;
- **en ligne** : les drapeaux se dérivent localement de l'état simulé sur chaque machine (déterministe),
  rien n'ajoute au réseau.

## 6. Hooks (fichiers hors lot, non modifiés)

- `src/index.html` / `src/style.css` : le champ « Tableau de bord » (radar, place, palette) est créé en
  DOM par `src/jeu.js` ; l'intégrateur pourra le reprendre tel quel dans la page, à côté du champ
  « Carte du circuit », et lui donner un style dédié (`.reglage-tableau-bord`) ; les classes utilisées
  (fieldset, ligne-reglage, aide-reglage) existent déjà ;
- `construire.py` : inchangé — aucun module nouveau (drapeaux dans `course.js`, tableau de bord dans
  `jeu.js`), donc pas de raccord `MODULES` à faire ;
- `src/son.js` : hook possible — un signal de course tiendrait sur une seule hauteur (règle du
  12/11) ; non fait dans ce lot ;
- `verifications/determinisme-simulation.test.mjs` : aucun changement nécessaire ; les témoins passent.

## 7. Reproduction

```bash
node verifications/drapeaux.test.mjs
node verifications/hud-tableau-bord.test.mjs
node verifications/jeu-podium.test.mjs
node verifications/determinisme-simulation.test.mjs
for t in $(grep -l "jeu.js" verifications/*.test.mjs); do node "$t" | tail -1; done
# captures (Chrome headless, WebGL2) :
node captures/hud-cdp.mjs <page-base-0.2.451.html> captures base
node captures/hud-cdp.mjs dist/bitume.html captures course
node captures/hud-cdp.mjs dist/bitume.html captures bleu
```