# Rapport — mission cockpit-fix-bras, 10/12/2026

Branche `agent/cockpit-fix-bras-20261210`, base `main` 960fe9e7 (BITUME 0.2.460, lot cockpit partie B fusionné).
Mandat : classifier et traiter les 5 suites pilote-* rouges de la suite complète (329 suites), sans assouplir
aucune assertion ni retirer aucun garde. Propriété : `verifications/pilote-*.test.mjs`, `src/voiture.js`
(régressions réelles seulement), ce dossier, plus deux files hors périmètre déclaré, justifiées §6.
Aucun build, aucun push, aucun merge ; `src/jeu.js` non touché (rien des échecs ne relève de lui).

## 1. Classification des échecs

### 1.1 `verifications/pilote-poignets.test.mjs:23` — contrat obsolète

« les manchettes des gants partagés enveloppent le poignet et suivent le départ de la manche » échouait sur
`|distance(coude, poignet) − 0,29| < 1e-8`. Cette distance est exactement l'os avant-bras de `articulationPilote` :
le lot cockpit-b (RAPPORT-COCKPIT.md §2) l'a changé volontairement de 0,29 à 0,27 (os 33/27 cm, mission Spark
SOLS-COCKPIT partie B). Assertion mise à jour vers 0,27, tolérance 1e-8 inchangée. La garantie sémantique du test
(la manchette enveloppe le poignet, l'angle de raccord reste sous 18°/6°) est mesurée et vraie : angle decourse
maximum 0,0000015°, angle neutre 0°.

### 1.2 `verifications/pilote-expressions.test.mjs` — contrat obsolète

« poses partagées, os de 27/29 cm et retour exact au volant » échouait sur « humérus constant » : l'humérus vaut
désormais 0,33 (mesure : 0,330 exact < 1e-9 aux 21 braquages,cockpit-bras §3.1). Constantes mises à jour :
humérus 0,27 → 0,33, avant-bras 0,29 → 0,27 ; nom du test « os de 33/27 cm » ; tolérances 1e-12 inchangées.
Le reste du test (prises partagées, retour exact au volant, trois LOD, cache de rendu, 360 poses) est vert.

### 1.3 `verifications/pilote-exterieur.test.mjs` — contrat obsolète

« 630 poses : segments de 27/29 cm, coudes repliés dans la cuve et matrices finies » échouait sur
« 0.32999999999999996 != 0.27 » : même cause, l'humérus mesuré est 0,33 (écart 5,5e-17 à la construction, sous la
marge 1e-11 du `proche`). Constantes mises à jour comme §1.2, nom du test « segments de 33/27 cm », tolérance
inchangée. Les 630 poses, coudes dans la cuve et matrices finies sont verts — y compris avec la nouvelle géométrie
(de §2) : la garde coude reste sous les bornes de cuve (|z| + 0,0375 < 0,25).

### 1.4 `verifications/pilote-gestes-extremes.test.mjs` — deux échecs, contrat obsolète (oracle partagé)

a. « poing/salut extrêmes … » échouait sur « os constants de 27 et 29 cm » : l'erreur vient de l'oracle partagé
`tools/qualification/pilote-thorax.mjs` (ligne 101 : `osErreurMax` comparait 0,27/0,29). Constantes de l'oracle
mises à jour vers 0,33/0,27, tolérance 1e-8 inchangée, message du test « os constants de 33 et 27 cm ». Le test
est vert : 60 poses de surfaces, trois LOD, aucun contact hors attache.

b. « le pire intervalle de coude reste continu quand le pas d'intensité est divisé par deux » échouait sur la même
assertion d'os (« humérus constant », ligne 58) — la continuité n'était jamais évaluée. Après mise à jour, la
continuité du coude est mesurée et vraie avec la géométrie droite et le garde adaptatif de §2 : pas maximal
0,00157 m < 0,002 m, demi-pas 0,000786 m < 0,65 × pas, aux deux côtés. Remplacer la Bézier par le segment droit
n'a pas cassé la cinématique du coude : l'IK (pôle, cercle des deux os) est inchangé ; le seul ajout adaptatif
(§2.3) est proportionnel à la pénétration, donc nul au seuil et continu.

### 1.5 `verifications/pilote-habitacle.test.mjs` — régression réelle

« un rapport interrompt le geste sans téléporter les poignets ni traverser le cockpit » échouait sur
« avant-bras-1-3/pommeau : geste=majeur, côté=-1, volant=0, retour=39/120 ». Lecture du contrat : aux 45 pas
(1/120 s) du retour de passage de vitesses (passage ≈ 0,903 au pas 39, main droite qui revient vers la jante),
aucune pièce des membres (gant, épaule, bras, avant-bras, manche-joint, coude) ne doit traverser les maillages
réels du cockpit ni du pommeau. « volant=0 » : braquage neutre ; « retour=39/120 » : 39ᵉ pas du retour.

Analyse : ce n'est ni une tolérance ni une valeur codée pour l'ancienne Bézier — c'est une traversée réelle de
maillages. Balayage de diagnostic (triangles réels, même oracle `traversee` que la suite) sur 10 couples de
rapports × 5 volants × 41 phases × 13 rôles du bras droit contre le pommeau, en passages simples :
**106 traversées avec la géométrie du lot cockpit-b, 0 avec la géométrie d'avant le lot (fe0940ed, Bézier 27/29)**.
Le scénario du test lui-même donnait 24 traversées collectées. Cause : le lot cockpit-b a remplacé la courbe de
Bézier (façonnée globalement par le repoussement de ses points de contrôle, bloc supprimé) par le segment droit
manchette→coude + le repoussement point par point vers la garde de boîte. Or la garde ponctuelle ne garantit pas
les cordes : le pommeau siège à l'arête de la boîte, et une corde entre deux points repoussés peut couper le coin
de sa sphère. Deux familles mesurées : tubes avant-bras-1-3/-1-4 à volant 0 (pommeau sur la trajectoire de
descente), rotule de coude (coude-1, manche-joint-1-5, avant-bras-1-5) à volant −0,5 (les os 33/27 rapprochent le
coude du pommeau aux rapports 3↔4, 4↔5, 5↔6 : distances 0,050-0,053 m contre 0,0565 de contact nominal).

## 2. Correction de la géométrie (src/voiture.js)

Contrats du lot cockpit préservés et revérifiés : os 0,33/0,27 exacts ; segments droits (points sur le segment
ou repoussés, hors boîte le segment est strict) ; épaule–poignet 0,5405/0,5492 < 0,58 m ; prise rigide 0,1731 m
constante aux 21 braquages ; marges pommeau ≥ 2,3 cm (§3) ; plis MANCHE_PLI conservés ; mains gauches strictement
droites (aucun dégagement de levier, inchangé).

### 2.1 Repoussement à cinq rayons, prédicat complet

Déclenchement inchangé (idéal du point dans la garde de boîte, même rayon de tube suivant, même marge de 7 mm —
miroir exact du test 3 de cockpit-bras). La sortie de boîte existante devient le dernier recours ; avant elle,
cinq rayons candidats, chacun bissecté jusqu'au plus petit déplacement libre (plafond 12,5 cm, dans le budget de
13 cm) : (1) « bow » — perpendiculaire au segment DEPART→coude, du côté opposé au pommeau : un seul côté pour
toute la manche, les cordes contournent la sphère au lieu de la couper ; (2) bow + rayon de boîte (coin
haut-extérieur) ; (3) opposé au pommeau ; (4) rayon de boîte (historique, jamais vers +z) ; (5) vertical (la
manche sort par le haut, sous le jonc). Prédicat « libre » : point hors de la garde de boîte, point à plus de
rayon tube + rayon pommeau (+ 7 mm pour le point) de la sphère du pommeau, segment entrant (point précédent →
celui-ci) au seuil de contact rayons + rayon, et au dernier point intérieur segment sortant vers le coude (désactivé
si le coude lui-même est hors d'atteinte). Vérification finale au m retourné : en cas de non-monotonie, la sortie
de boîte historique est gardée.

Plafond cuve mesuré : paroi intérieure droite à z ≥ 0,24365 dans la zone des avant-bras (x 0,72-1,08, y 0,35-0,75,
maillage réel de la cuve posée) — le centre des points ne dépasse pas 0,24 − rayon, la surface du tube garde
≥ 3,6 mm sur la paroi. Le plafond ne borne que les composantes +z.

### 2.2 Ce que ça change

Quand aucun rayon borné ne suffit, la sortie de boîte historique est gardée (comportement du lot cockpit-b).
Sur le balayage brut (2870 poses : 10 couples × 5 volants × 41 phases), le repoussement droit maximal mesuré à
passage 1 (conditions du test 3 de cockpit-bras, plis nuls) est de 11,96 cm < 13 cm ; avec les doigts ouverts
(pli de 1,7 cm qui s'ajoute comme avant le lot), l'écart total au segment idéal atteint 13,86 cm — le budget de
13 cm du lot concernait le repoussement seul, mesuré à passage 1.

### 2.3 Garde adaptative du coude droit

L'abscisse du coude est verrouillée par les os exacts et la prise rigide (le cercle IK est presque perpendiculaire
à l'axe épaule→poignet) : aucune position de manche ne peut éloigner la rotule du pommeau à volant −0,5. Le levier
reste la cible z du cercle : quand la rotule (0,077, soit 0,0385 de rayon) entre dans 0,0635 m du centre du
pommeau (0,0385 + 0,018 + 7 mm), la cible z est relevée de deux fois la pénétration, plafonnée à z = 0,208 (la cuve
exige |z| + 0,0375 < 0,25 pour la rotule ; le coude z suit la cible au millimètre près, mesuré sur cibles
0,1898-0,2298). Les os restent exacts (le coude reste sur le cercle des deux longueurs) ; le relevage est nul au
seuil, donc continu (pas de saut : vérifié par les tests de continuité et le saut initial du test habitacle).
Activation mesurée : 40 poses sur 2870 (1,4 %) — les autres poses, y compris la conduite normale loin du levier,
gardent l'image du lot cockpit-b.

### 2.4 Préallocation

Tous les nombres des nouvelles fonctions passent par des Float64Array (`IK`, `PUS`), références seules en argument,
résultats en cases et booléens — aucun emballage par pose. Mesure « préallocation active » de pilote-exterieur :
**1,574 octets/pose < 4, 0 ramassages mineurs ≤ 2** sur 60 000 poses.

## 3. Mesures finales

- Balayage traversées réelles (maillages Float32, oracle `traversee` de la suite, 10 couples × 5 volants × 41
  phases × 13 rôles, LOD complet) : **106 → 0**. Ancienne géométrie (fe0940ed) : 0.
- Scénario du test habitacle (3 gestes × 2 côtés × 3 volants × 45 pas, passageVisuel compris) : 24 → 0 traversées,
  suite 12/12 verte dont saut initial < 1 mm au déclenchement et demi-pas < 0,65 × pas.
- cockpit-bras 6/6 : os exacts ; épaule–poignet 0,5405 (braquage) / 0,5492 (passage) < 0,58 ; segments droits et
  repoussements bornés ; plis conservés (creux 1,9 cm construction) ; prise 0,1731 m constante ; **marge polyligne↔
  pommeau minimale 2,954e-2 m** (2→3, 21 phases) — contrat « marges levier ≥ 2,3 cm » préservé et amélioré. Sur le
  balayage complet (2870 poses, 41 phases) : marge minimale 2,796e-2 m.
- Garde coude : distance minimale coude↔pommeau après garde = 0,05553 m (1→2, volant −1, t 0,750) — voir §5, doute.
- Continuité du coude aux extrêmes : pas 0,00157 m < 0,002 m, demi-pas 0,000786 m < 0,65 × pas.

## 4. Identité de pose (voiture-identite)

92 groupes sur 134 par configuration changent (24 `poser`, 64 `cockpit`, 3 `images`, 1 `entrelacement`) : ceux
dont au moins une pose contient le pilote dans la zone du nouveau repoussement ou du garde coude. Nombres d'objets
et d'appels **identiques partout** (0 changement de compte), fantôme et glaces inchangés, empreintes de roues
inchangées (les contrôles de roues de la suite sont verts). Régénérée avec le mécanisme prévu de la suite,
`BITUME_FIGER=1`, conformément à son en-tête (« seulement pour un changement d'image voulu, à dire dans le commit »)
et au précédent du lot cockpit-b (108/134 groupes). Changement d'image voulu : la manche droite contourne
maintenant le pommeau d'un seul côté (bow) au lieu de suivre la sortie de boîte historique près du levier.
La suite repasse à 6 vérifications. Aucune revue visuelle n'a été faite dans ce lot (pas de Chrome, mandat node).

## 5. Doutes et limites (honnêteté totale)

- **Une pose sur 2870** (1→2, volant −1, t 0,750) : après garde, la distance centre coude↔centre pommeau vaut
  0,05553 m, sous le seuil de contact nominal des sphères (  0,0565 m) mais au-dessus du contact réel des maillages
  facettés — le balayage de traversées réelles est à 0 partout, la suite habitacle est verte. Le plafond z = 0,208
  (garde cuve 0,2125) borne le relevage à cette pose ; pousser plus haut violerait la borne de cuve testée par
  pilote-exterieur. Non forcé : la marge facettaire est réelle mais faible (≈ 1 mm) ; à revoir si la géométrie du
  levier ou de la cuve change.
- **Image des bras modifiée au-delà de la zone des échecs** : près du levier, la manche suit désormais le bow
  (contournement cohérent) — empreintes régénérées (§4). Le jugement visuel reste à faire par l'intégration (captures).
- **`tools/qualification/pilote-thorax.mjs` modifié** (constantes 27/29 → 33/27, tolérance et oracle inchangés) :
  file hors du périmètre déclaré, mais oracle partagé des suites pilote-* (pilote-gestes-extremes l'utilise pour
  `osErreurMax`) — sans lui, l'échec 1.4a est inconfortable depuis les tests seuls. Même nature que les constantes
  des suites : contrat obsolète mis à jour vers la valeur mesurée du nouveau contrat.
- **`verifications/fixtures/voiture-identite-0396.json` régénéré** : donnée de test, mécanisme prévu de la suite,
  précédent cockpit-b ; dit ici et dans le commit.
- Le balayage de traversées couvre les passages bruts (41 phases par couple) ; la trajectoire `passageVisuel`
  (retour amorti du state d'expressions) n'est balayée que par le test habitacle lui-même (45 pas × 18 combinaisons,
  vert). Le balayage LOD complet ne couvre pas moyen/simple (les suites de ces LOD sont vertes sur leurs poses).
- Aucun FPS revendiqué ; aucune physique touchée ; `src/jeu.js` inchangé (aucun des échecs ne relève de lui :
  œil/champ non concernés par les 5 suites).

## 6. Qualification

- Les 5 suites en échec : vertes en isolé **et** sous charge (5 processus node parallèles) — pilote-poignets (1),
  pilote-expressions (6), pilote-gestes-extremes (2), pilote-habitacle (12), pilote-exterieur (14).
- Vertes aussi : pilote-commun (4), pilote-en-feu (8), pilote-habitacle-import (1), pilote-poignets-monoplace (1),
  pilote-surfaces (10 contrôles), pilote-thorax (4), cockpit-bras (6), cockpit-cadrage (5), cockpit-visibilite (7),
  cockpit-matieres (5), cockpit-mecanique (4), voiture (35), voiture-permanents (12), voiture-identite (6),
  hud-pneus (14), hud-tableau-bord (9), captures-mains-realisme (10), cameras-course (10), options-image (13),
  integration-parallele (19), main (7), main-articulations (8), habitacle-monde (8).
- `node --check src/voiture.js` : OK. Aucune suite complète relancée (listes ci-dessus, comme mandaté) ; aucun
  artefact de build touché (pas de dist/VERSION — l'intégration reconstructira) ; aucun push/déploiement/merge.

## 7. Commits

- « Agent cockpit-fix-bras : repoussement de manche à cinq rayons et garde coude/pommeau — régression droite
  (106 traversées → 0) et constantes d'os 33/27 des suites pilote-* » — src/voiture.js, 4 suites pilote-*,
  oracle partagé, empreinte d'identité régénérée.
- « Agent cockpit-fix-bras : rapport cockpit-fix-bras » — ce dossier.