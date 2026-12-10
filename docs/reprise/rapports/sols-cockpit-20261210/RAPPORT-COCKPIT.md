# Rapport — mission Spark SOLS-COCKPIT 10/12/2026, partie B (cockpit)

Branche `agent/cockpit-b-20261210`, base `main` 6b5d2fa7 (BITUME 0.2.458, physique p64 scellée).
Mandat : terminer la partie cockpit de la mission Spark SOLS-COCKPIT (avant-bras élastique, os trop
courts, volant trop loin) — géométrie et caméra seulement, aucune conduite ni physique touchée.
Propriété de ce lot : `src/voiture.js`, `src/jeu.js`, `verifications/voiture*`, `cockpit*`, `hud*`,
`mains*`, `bras*`, nouveaux tests, ce dossier et `cockpit-captures/`. Le reste en lecture seule ;
`src/main.js` n'a pas eu besoin d'être changé (mesure §3.5).

## 1. Constats vérifiés dans le code (avant correction)

Les trois constats de la mission sont confirmés à la lecture et à la mesure :

1. **Avant-bras élastique** — `majVolant` (src/voiture.js) calculait les six points `ICI` avec une
   courbe de Bézier cubique `for (let n = 1; n <= 6; n++)` : points de contrôle `P2` (8 % de
   l'écchelle hors de la manchette, dans l'axe de la main) et `P1` (milieu coude–manchette, plus le
   creux `creuxManche`), plus un second bloc qui repoussait ces points de contrôle de la grille du
   levier. La manche quittait donc le poignet dans l'axe de la manchette puis courbait vers le coude :
   visible sur la capture avant, pose épingle (tube gauche en arc de cercle épais).
2. **Os trop courts** — `articulationPilote` : `haut = .27, avant = .29` (27 cm le bras, 29 cm
   l'avant-bras) au lieu des ≈ 33/27 cm humains.
3. **Volant trop loin** — `champCockpit` (src/jeu.js) : `reglages.champ` par défaut à 70° vertical
   (≈ 102° horizontal en 16/9), clamp du curseur 60–105, repli `|| 70` ; `boostFov` additionnait
   accélération (3,8) + vitesse (3,2) + choc de rapport (2,6) + turbo (3,5), soit jusqu'à +13,1° ;
   œil `OEIL` [.595, .886, 0] contre volant [1.10, .655, 0] : 55 cm. Mesuré : jante = 21,855 % de la
   largeur d'écran en 16:9 au défaut.

## 2. Corrections

### src/voiture.js

- **Avant-bras droit** : les six points `ICI` suivent désormais le segment droit
  `DEPART → coude`, avec `DEPART = BOUT + axe de la manchette × 0,017` (l'entrée de 1,7 cm dans la
  manchette, conservée). Le pli de manche reste un creux doux centré sur le segment —
  `creuxManche × sin(π t)`, nul aux deux extrémités — et le maillage `MANCHE_PLI` garde ses plis
  obliques. Les dégagements du levier **point par point** (n = 2…5, main droite) sont conservés tels
  quels ; le bloc qui repoussait les points de contrôle de la Bézier est supprimé : il n'avait plus de
  courbe à modeler, et son rôle (garde haut/intérieur de la grille) est tenu par le repoussement
  par point, mesuré §3.4 (marge minimum 2,3 cm avec le pommeau sur tout le passage).
- **Os** : `haut = .33, avant = .27` dans `articulationPilote` (bras 33 cm, avant-bras 27 cm).
- **`PILOTE_LEVIER` exporté** (additif) : sert aux tests à reproduire exactement la boîte de garde
  du levier ; aucune valeur ne change.
- `PILOTE_EPAULES` **n'a pas bougé** : la distance épaule–poignet mesurée reste sous 0,58 m (§3.2).

### src/jeu.js

- **Défaut 58°** : `DEFAUT.champ` passe de 70 à 58 ; `champCockpit` replie `|| 58` et son garde
  s'élargit de 60–105 à 55–105 (le défaut 58 doit passer le garde, sans retirer le garde) ;
  le curseur `v-champ` accepte 55–105.
- **Migration des anciens défauts** (`champRevu`) : `< 3` ; les valeurs 69, 70 et 80 — successivement
  défauts avant le 14/11, le 21/11 et aujourd'hui — reviennent **une fois** au défaut courant ; toute
  autre valeur mémorisée est gardée (décision David du 14/11/2026). Un 70° posé par le pilote après
  la migration (champRevu à 3) reste gardé.
- **Œil avancé de 3 cm** : dans `cameraCockpit`, le regard du siège est posé à `OE[0] + .03`.
  `OEIL` reste l'ancre anatomique des yeux mesurés du visage (les gardes « caméra au milieu des
  vrais yeux » de cockpit-visibilite et habitacle-monde restent vraies) ; seule la caméra avance.
- **Boost plafonné à +4°** : `boostFov = Math.min(4, (...))`. Le terme de base à la vitesse (5 %,
  décision du 16/11) est conservé tel quel.
- **Garantie rétros préservée** : le bloc qui garantit les deux glaces entièrement au cadre en
  paysage n'est pas modifié. Il borne le défaut effectif (§3.3).

### Le changement de défaut 70° → 58°, documenté

Le 70° venait de la décision du 21/11/2026 (« le champ demandé est 70° par défaut »), qui suivait
le 60° du 14/11/2026. La mission Spark du 10/12/2026 (David : « on est ptet aussi trop loin du
volant ») est **plus récente** et demande 58° par défaut. La décision du 14/11 (« un pilote qui a
monté son curseur le garde ») est respectée par le mécanisme `champRevu` déjà en place pour le
passage 69/80 → 70 : seules les valeurs qui **étaient** des défauts successifs (69, 70, 80) sont
ramenées une fois au nouveau défaut ; tout choix du pilote (60, 65, 83, 95, 105, ou 70 posé après
migration) est conservé. Conséquence assumée et documentée : un pilote qui avait volontairement
réglé exactement 70° au tempo du défaut du 21/11 voit son champ revenir à 58° une fois — même
compromis que celui déjà accepté au passage 69/80 → 70.

## 3. Mesures (tests déterministes, pas au jugé)

Nouvelles suites : `verifications/cockpit-bras.test.mjs` (6 contrôles) et
`verifications/cockpit-cadrage.test.mjs` (5 contrôles). Chiffres mesurés :

### 3.1 Os
Bras 0,330 m et avant-bras 0,270 m **exacts** (écart < 1e-9) aux 21 braquages (−1 à +1 par 0,1) des
deux mains, en vue cockpit comme en vue extérieure (mêmes articulations partagées).

### 3.2 Distance épaule–poignet
- Braquage pur (41 positions de −1 à +1, deux mains) : maximum **0,5405 m** (volant −1,00).
- Passage au levier (t de 0 à 1, volants −1/0/+1, main droite) : maximum **0,5492 m**.
- Les deux restent **sous 0,58 m** : `PILOTE_EPAULES` n'a pas eu besoin d'avancer. Le coude reste
  fléchi sur tout le braquage (allure totale 0,60 m > 0,5405 m).

### 3.3 Caméra (16:9, 960×540, état arrêté, graine 17017)
| Grandeur | Avant (0.2.458) | Après (ce lot) |
|---|---|---|
| Défaut mémorisé | 70° | 58° |
| Champ effectif landscape au défaut | 70,000° | **61,545°** (58° réglés + garantie rétros 21/11) |
| Largeur de la jante | 21,855 % | **27,29 %** (repère F1 25 : ≈ un tiers) |
| Boost maximal mesuré | +13,1° possible | **+4,000° exact** au plafond (v 40 m/s, turbo, secousses 1) |
| Œil du siège | [.595, .886, 0] | [.625, .886, 0] (OEIL anatomique inchangé) |
| Champ réglé par le joueur | gardé | gardé (70 → 70,000° ; 83 → 83,000°) |
| Portrait 400×800 tactile | adaptation dédiée | inchangée (79,33° au défaut) |

La garantie rétros du 21/11 (les deux glaces entièrement au cadre en paysage, marge 10 %) est
**préservée** : elle exige 58,56° avec l'ancien œil et 61,55° avec l'œil avancé ; c'est elle qui
relève le défaut landscape de 58° à 61,545°. En portrait, le 58° s'applique tel quel. Ne pas retirer
cette garde ni déplacer les rétros (ancrage réel du 21/11) : le « tiers de largeur » exact (33 %)
exigerait l'une ou l'autre ; 27,3 % est le meilleur cadrage compatible avec les gardes existantes.

### 3.4 Avant-bras et levier
- Segments droits confirmés aux 5 braquages testés (−1, −0,5, 0, +0,5, +1) des deux mains : points
  intérieurs sur le segment à 1e-9 près ; la dernière boule est le coude articulé ; l'entrée de
  manchette mesure 1,7 cm (construction) dans l'axe de la manchette (colonne `rep.m` du premier tube).
- Repoussements du levier (main droite) : mesurés et bornés (< 0,13 m, toujours vers l'extérieur de
  la boîte du levier) ; hors boîte, le segment est strict. La main gauche (sans dégagement de levier)
  est strictement droite partout.
- Dégagement du pommeau sur tout le passage (63 phases × 6 tronçons × 9 échantillons) : marge
  minimale **2,303 cm** — aucune traversée.
- Pli de manche : maillage `MANCHE_PLI` conservé aux 12 tubes ; creux de 1,9 cm (construction) au
  centre du segment, nul aux deux extrémités, mesuré main gauche sur un geste « majeur » (doigts
  ouverts, sans interférence de levier).

### 3.5 Prise des mains sur la jante (braquage ±91,7°, course 1,6 rad)
Le poignet (manchette) reste à **0,1731 m** du centre de la jante, **constant aux 21 braquages** des
deux mains (écart < 1e-9) : la prise est rigidement attachée au repère de la jante, les mains ne
lâchent jamais (repère F1 25 « mains jamais lâchées »). Le ruban jaune de 12 h reste sur le cercle
de la jante, dans son plan, à tout braquage. **src/main.js n'a pas eu besoin d'être changé** : la
correction des mains exigée par la mission n'existe pas — la prise est structurellement rigide et
les gants restent à 9 h/3 h sur les branches (décision du 12/11, conservée ; le repère « 9 h 15 » de
F1 25 est noté, non demandé). Les suites gants/branches de `voiture.test.mjs` restent vertes.

## 4. Suites

Ciblées (toutes vertes) : cockpit-bras (6), cockpit-cadrage (5), cockpit-visibilite, cockpit-
mecanique, cockpit-matieres, voiture (35), voiture-permanents (12), voiture-identite (6), hud-pneus
(14), hud-tableau-bord (9), menu-sans-voiture, captures-mains-realisme (10), cameras-course,
options-image (13), integration-parallele.

Toutes les suites chargeant `jeu.js` (99 fichiers, `grep -l "jeu.js" verifications/*.test.mjs`) :
**99/99 vertes**. `voiture-identite` était rouge sous charge de 4 processus parallèles (seuil de
machine) ; relancé seul : rouge pour de bon — c'est l'empreinte de pose, pas la machine : le lot
change volontairement l'image des bras. Régénérée avec son mécanisme prévu `BITUME_FIGER=1`
(`verifications/fixtures/voiture-identite-0396.json`) : 108/134 groupes par configuration changent
(ceux qui contiennent le pilote), nombres d'objets et d'appels identiques, aucune empreinte de roue
touchée ; les cotes restent tenues par `voiture.test.mjs`. Changement d'image voulu, dit ici et dans
le commit, conformément à l'en-tête de la suite.

Contrats existants élargis (jamais assourdis), documentés :
- `cockpit-visibilite` : os 27/29 → 33/27 (même tolérance 1e-9) ;
- `cameras-course` et `integration-parallele` : position de caméra = OEIL → OEIL + 3 cm (même
  tolérance) ;
- `options-image` : défaut 70 → 58, migration 69/70/80 → 58, choix mémorisés conservés ;
- garde « caméra au milieu des vrais yeux neutres » (cockpit-visibilite, habitacle-monde) : **inchangée
  et vraie** — OEIL n'a pas bougé, seule la caméra avance.

`node --check src/jeu.js src/voiture.js` : OK. Aucune assertion retirée ; aucune suite complète
lancée (suites ciblées + celles chargeant jeu.js, comme mandaté).

## 5. Captures avant/après à mêmes poses

`cockpit-captures/` : script `capturer-cockpit.mjs` + `avant/` et `apres/`, deux poses chacun :
`ligne-droite` (volant 0) et `epingle-braquage-maximal` (volant +1, braquage maximal). Conditions
identiques des deux côtés : Chrome headless **WebGL2** (aucun drapeau WebGPU ; le périphérique
WebGPU SwiftShader meurt en headless sur cet hôte ; `tools/controle-visuel.mjs` l'exige et n'est
donc pas utilisable ici — pilote CDP maison, pattern du lot brume-retro), horloge rAF commandée
(graine 17017), simulation gelée (`S.acc = -1`), état prescrit par `preparerHabitacle`
(abscisse 280 du circuit 0, 35 m/s, secousses 0), même horloge de séance (12,417 s) aux deux builds,
`Page.captureScreenshot` (l'export de toile est écarté : en WebGL2 sans `preserveDrawingBuffer`,
`toDataURL` rend une image noire après composition). Rapport par pose (`rapport.json`) : backend,
champ mémorisé, état du joueur, erreurs de page (aucune).

Lecture visuelle faite sur les quatre `page.png` :
- avant, ligne droite : jante petite et basse (21,9 %), manches courbées ;
- après, ligne droite : jante plus proche (27,3 %), avant-bras droits descendant vers les coins bas,
  gants à 9 h/3 h, deux rétros entiers au cadre ;
- avant, épingle : tube gauche en arc épais (l'élastique de David) ;
- après, épingle : manche gauche droite du gant vers le coin bas, les mains restent sur la jante tournée.

Le badge « 60 FPS » visible sur les captures est le compteur du jeu sous rendu headless : **aucune
performance matérielle n'est revendiquée** par ce lot (rappel : décision AGENTS.md du 18/11).

## 6. Limites

- **Champ effectif landscape 61,545° au défaut**, et non 58° : la garantie rétros du 21/11 (préservée)
  exige 61,55° avec l'œil avancé pour garder les deux glaces au cadre. Le 58° s'applique tel quel en
  portrait et dès que le joueur règle son champ. C'est le prix de ne retirer aucune garde.
- **Jante à 27,3 %** de la largeur, « près d'un tiers » mais pas 33 % : y aller imposerait de retirer
  la garantie rétros ou de déplacer les rétros (ancrage réel du 21/11) — hors mandat.
- **index.html n'est pas à moi** : le curseur `v-champ` garde `min="60"` (et son `<output>` initial
  « 70° », écrasé au rendu par jeu.js). Changement exact à poser par l'intégration :
  `min="60"` → `min="55"` sur `#v-champ` (le garde côté jeu.js accepte déjà 55–105 ; sans ce
  changement le défaut 58° reste hors d'atteinte du curseur une fois celui-ci bougé). Côté jeu.js,
  rien ne bloque : la valeur mémorisée 58 traverse clamp et projection.
- **Vue extérieure** : les os 33/27 changent la silhouette extérieure (même modèle articulé, décision
  du 20/11 « même modèle en vue intérieure et extérieure ») ; les captures de ce lot sont cockpit.
- **Passage au levier** : la trajectoire de la main droite n'est pas modifiée ; le creux de manche
  est mesuré sur la main gauche via un geste (la main droite du passage porte les dégagements de
  levier, qui déforment le segment près du levier — c'est le dégagement mandaté).
- Aucun changement de conduite ni de physique (p64 scellée) ; aucun push, aucun déploiement, aucun
  merge ; artefacts de build (`VERSION.json`, `SIZE.json`, `dist/`) régénérés pour les captures puis
  restaurés avant commit ; groupe de processus propre (les Chrome survivants de la machine appartiennent
  à l'agent sols, profil `bitume-visuel-sols-`, non touchés).

## 7. Commits

- « Agent cockpit-b : avant-bras en os droit (33/27), défaut cockpit 58°, boost +4°, œil +3 cm »
  — sources, tests mis à jour et régénérés, nouvelles mesures.
- « Agent cockpit-b : captures avant/après à mêmes poses et rapport cockpit » — ce dossier.
