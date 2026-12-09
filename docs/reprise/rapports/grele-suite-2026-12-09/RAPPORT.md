# Rapport grele-suite — 9 décembre 2026

Lot suivant M2 (grêle) + S1 (climat saisonnier), branche `agent/grele-suite-20261209`, base main
`ce5e6110` (runtime 0.2.451 en production, physique p62 scellée). Agent parallèle sur lot borné ;
`src/jeu.js` appartient à un autre agent cette vague : mes hooooks se décrivent ici, je ne l'ai pas
touché. Fichiers possédés : `src/grele.js`, `src/route-sans-fin*.js`, `src/meteo.js`,
`src/conditions-course.js`, `verifications/grele*`, `verifications/route-sans-fin*`,
`verifications/meteo*`, `verifications/conditions-course*`, ce dossier.

Mandats tenus : grêle sur la Route sans fin (fenêtre glissante), réglages mesurés de DELAI_FONTE
et FONT_EAU par sondes node, cohérence des modes (solo, championnat, Route sans fin, en ligne),
adhérence directe sur grêlons laissée différée et documentée. Aucune nouvelle physique, conduite
et physique inchangées, aucun artefact de build commité, pas de push.

## 1. Grêle sur la Route sans fin

La fenêtre glissante (`route-sans-fin-fenetre.js`) rebâtit le circuit à chaque bascule : un objet
circuit neuf, mais des coordonnées monde absolues stables (les tronçons ne dépendent que de
(graine, index), `etatBord` accumulant depuis l'origine — la route garde sa place dans le monde).
Le décor de la fenêtre suit ces coordonnées absolues ; la grêle suit maintenant pareillement :

- `src/grele.js` exporte `adopter(e, c, decor)` : remplace le masque de chaussée et les cellules
  interdites (voûtes) depuis le nouveau circuit, et garde intacts le tapis déposé (cellules en
  coordonnées absolues, hauteurs mesurées au dépôt), les grêlons en l'air, l'horloge et le
  générateur mulberry32. Ni le hasard ni l'état ne repartent : même graine, même grêle, bascule ou non.
- `avancer(e, ctx)` accepte `ctx.circuit` et `ctx.decor` facultatifs : quand leur identité change
  (bascule de la fenêtre), l'adoption se fait toute seule. En mode circuit, l'appelant ne passe
  rien : aucun changement, comportement d'origine à bit près (les 8 contrôles de `grele.test.mjs`,
  dont le contrat de `jeu.js`, sont verts sans retouche de hooook).
- La naissance des grêlons suivait déjà la position absolue du joueur (pose monde de la voiture
  suivie dans `ctx.x/y/z`) ; c'est le masque qui était figé sur le vieux circuit. Vérifié sur vraies
  fenêtres (`grele-fenetre.test.mjs`, 100 m/s, 120 s simulées, 4 à 8 bascules) : avec adoption,
  naissances et dépôts continuent sur les nouveaux tronçons à la hauteur de la chaussée du
  masque courant ; sans adoption, la grêle meurt avec le vieux masque (plus un grêlon, plus aucun
  dépôt — les deux branches sont testées).
- Clés de cellules élargies : l'ancienne clé `(cx+32768)·65536 + cz+32768` entrait en collision
  au-delà de ±196 km — la Route sans fin n'a pas de borne (à 250 km/h, une séance d'une heure
  dépasse). Nouvelle clé `cx·2^23 + cz` sur les indices de cellule : injective jusqu'à 25 millions
  de kilomètres, entiers exacts sous 2^53. `cle` (coordonnées monde) est exportée pour les tests.
  Honnêteté : ma première version de cette clé divisait encore par CELLULE des indices que les
  appelants divisaient déjà — collisions (clé −1 partagée par des cellules éloignées) — attrapées
  par le contrôle de conservation du tapis à la bascule dans la suite fenêtre, corrigées dans le lot.
- Coût de l'adoption : reconstruction complète du masque (~7–9 000 points de fenêtre, quelques
  millisecondes), alignée sur les frames de bascule déjà lourdes (décor, PhysX). Une optimisation
  incrémentale par tronçon reste possible si une mesure montre un hoquet — non mesurée à ce jour.

Hooook `jeu.js` requis (pour le propriétaire du fichier, diff exact en section « hooooks ») :
retirer le garde `!co.sansFin` et passer `ctxGrele.circuit = co.c; ctxGrele.decor = scene.decor;`.
Le hooook de dessin (vue lourde) n'a rien à changer : il n'avait jamais de garde sans-fin.

## 2. Réglages mesurés : DELAI_FONTE et FONT_EAU

Sondes node (`sondes/sonde-apport.mjs`, sortie brute `sondes/resultats.json`, mode d'emploi
`sondes/README.md`). Tout en temps simulé : pas d'horloge murale, mesures reproductibles sous charge.

### Pluie de référence (meteo.js, pluie fixe)

| pluie | pente mouille à 30 s | t (mouille ≥ .5) | saturation (1.0) |
|---|---|---|---|
| .2  | .0038/s  | 131,6 s | 263,2 s |
| .45 | .01355/s | 36,9 s  | 73,8 s  |
| .75 | .02525/s | 19,8 s  | 39,6 s  |
| 1   | (saturation avant 30 s) | 14,3 s | 28,6 s |

### Ce que les sondes ont trouvé avant le lot (constantes M2 : délai 30 s, FONT_EAU .025)

1. **À vitesse de course, l'apport d'eau était exactement nul.** Le tapis suit la voiture ; à
   250 km/h en palier ultra, les cellules se renouvellent toutes les ~15 s (cap 520) : elles
   sont expulsées de la mémoire bien avant le délai de 30 s. Mesure : 1,49 d'épaisseur par seconde
   perdue par expulsion, 0 fonte, 0 eau — tout le budget eau de l'orage partait en éviction silencieuse.
2. **Le résidu à l'arrêt sature la chaussée.** Orage de 120 s à l'arrêt : 181 d'épaisseur de tapis,
   qui rend 4,63 d'eau en fondant (pic .0787/s, soit 3,1 × la pente de la pluie .75) — la mouille
   passait de .014 à 1,0. La grêle remplaçait la pluie au lieu de la compléter.
3. **Visibilité** (alpha ≥ .1 = épaisseur ≥ .091) : première cellule visible à 3,1–4,2 s selon la
   vitesse (ultra) ; à l'arrêt, épaisseur moyenne .53 à 60 s, saturation visuelle (~1,0) vers 90–120 s.
   En roulant 250 km/h ultra : épaisseur ~.05, 30 à 60 cellules visibles sur 520 — un fin dépôt
   frais, pas un tapis épais (cause et ouvertures en limites, point 2).

### Retouches dans mon périmètre (src/grele.js uniquement)

- **Les cellules expulsées restituent leur eau** (même conversion FONT_EAU, stat `perteEau`
  séparée de `fonteEau`). Elles sont évacuées loin derrière la voiture — au-delà de 200 m, hors
  de la portée de dessin de 46 m : rien ne disparaît à l'écran. Justification physique : au soleil
  d'été cette grêle fond quand même ; le budget eau de l'orage ne perd plus rien quand le tapis
  suit la voiture. Ce n'est pas une nouvelle physique : « mouille » est la variable existante de
  meteo.js, aucun contact, aucune force, aucune conduite — p62 scellée (empreintes PhysX revérifiées).
- Effet mesuré : le taux d'eau devient indépendant de la vitesse de la voiture (l'orage donne, pas
  la route) : .0110/s à 30 km/h, .0117 à 90, .0118 à 150, .0119 à 250 (ultra) — 8 % d'écart au
  maximum entre 30 et 250 km/h.

### Valeurs proposées et justifications chiffrées

- **DELAI_FONTE : 30 s → 20 s.**
  - Le résidu d'orage à l'arrêt fond toujours « au bout d'un certain temps » : demi-eau à 59,9 s,
    fonte complète à 123,6 s (contre 69,8/133,6 s à 30 s) — un rythme de deux minutes, lisible.
  - La première eau ne vient qu'après le délai : mesurée à 22,9 s sur une course à l'arrêt de 60 s ;
    le contrat historique « pas d'eau avant la fin du délai » de `grele.test.mjs` (orage de 20 s)
    tient avec 2,9 s de marge (âge maximal des cellules mesuré : 17,1 s).
  - Sous 40 km/h (renouvellement des cellules ~35 s à 30 km/h), la fonte redevient visible avant
    l'expulsion : 39 cellules fondues sur 200 s à 30 km/h, contre 0 à délai 30 s.
  - En dessous de 15 s, le contrat casse : à délai 15, l'orage arrêté de 20 s rend déjà de l'eau
    (âge maximal 17,1 s > 15 s). 20 s est le plus court qui préserve le contrat tel qu'il est testé.
- **FONT_EAU : .025 → .008.**
  - Cible : la grêle complète la pluie de l'orage sans la remplacer — apport visé 40 à 60 % de la
    pente de la pluie de référence à 250 km/h en palier ultra (la configuration Fine ×10 des gros postes).
  - Mesure à .008 : .0119/s = **47 %** de la pente .75 (.02525/s). Envelope d'orage : grêle 1 avec
    pluie 1 → .0174/s (~50 % de la référence pluie 1) ; grêle .3 → .0055/s (22 %).
  - Gradient par palier à 250 km/h (l'eau suit le budget de grêle, comme la neige suit sa qualité) :
    low .00145/s (5,7 % de la référence), medium .00321/s (12,7 %), high .0071/s (28,1 %),
    ultra .01191/s (47,2 %).
  - Résidu à l'arrêt (ultra) : 181 d'épaisseur → 1,48 d'eau (l'équivalent de 59 s de pluie .75)
    rendus sur 124 s, pic .025/s ≈ 1 × la pente de la pluie — la fonte mouille franchement sans
    saturer à elle seule la chaussée (contre 4,63 et saturation à .025).
- **VITESSE_FONTE (.015) laissée telle quelle** : aucune sonde ne montre de raison de la toucher
  (le rythme du résidu est bon à 20 s de délai).

Ces valeurs et propriétés sont verrouillées par `verifications/grele-reglages.test.mjs` (8
contrôles) : changer une constante oblige à la remesurer et à rouvrir le verrou.

## 3. Cohérence des modes

Audit d'abord : `climatDe(saison, meteo, forcePluie)` est une fonction **pure** — et
`conditionsCommunes` (six clés verrouillées par `conditions-integration.test.mjs`, non touchées)
porte exactement saison, meteo et forcePluie (plus moment, mReelle, horlogeReelle). Toute machine
d'une même course peut donc recaler le climat de l'hôte sans que le champ climat voyage.

- `src/conditions-course.js` : `climatDe` étiquette son résultat des conditions qui l'ont produit
  (`meteo`, `saison` normalisée) ; nouvelle exportation `climatCoherent(k)` : le climat résolu sert
  tel quel quand son étiquette correspond aux conditions courantes, sinon il est recalculé. Les trois
  parcours sont couverts : invité réseau (pas de climat → recalcul), championnat (`manche.meteo`
  écrasée → climat périmé détecté par l'étiquette → recalcul), hôte résolu (étiquette conforme →
  inchangé). `resoudre` n'a pas eu besoin d'être modifié : l'étiquette suit les deux tirages
  (y compris la saison réelle corrigée après tirage).
- Preuves (`verifications/conditions-course-climat.test.mjs`, 6 contrôles) : matrice complète
  4 saisons × 3 météos × 5 forces (60 combinaisons) où l'invité recalcule l'hôte ; trois tirages
  d'été (pluie/variable/soleil) avec accord hôte/invité ; saison réelle de décembre → hiver étiqueté ;
  climat périmé de manche recalculé dans les deux sens ; le mode réel reste la garde de l'appelant
  (`!k.mReelle`). Les suites S1 existantes (conditions-course 15, conditions-course-saison 5) et
  conditions-integration 14 sont vertes : `conditionsCommunes` inchangé.
- **Changement de comportement assumé, signalé à David** : une fois le hooook posé, la pluie
  manuelle d'été (fine → déluge) portera la grêle de sa force (GRELES_PLUIE), comme le tirage
  aléatoire. C'est inévitable pour la cohérence en ligne : l'invité ne peut pas savoir si l'hôte a
  tiré ou choisi (conditionsCommunes ne porte pas le mode de tirage, et l'ajouter casserait le
  verrou des tests). Si David veut « pas de climat imposé en Manuel », l'alternative est de ne pas
  poser le hooook climat — et l'incohérence en ligne (hôte grêlé, invité sec) demeure. Décision
  réservée à David ; les deux branches sont documentées et testées côté mécanisme.
- Course solo : le hooook M2 existant branche déjà la grêle (avancée + dessin) ; rien à changer.
- Championnat : les conditions d'une manche, étendues depuis `conditionsDuDepart()` avec
  `manche.meteo` écrasée — `climatCoherent` recalcule sur la météo effective (plus de climat
  périmé d'une manche à l'autre).
- Route sans fin : la grêle suit les conditions communes (section 1) ; la cible météo par biome
  (`meteoCible`) impose la neige en « grande montagne » (`precipitationsNeige`) → intensité 0,
  pas de grêle en flocons : cohérent avec la règle existante, rien à changer.
- En ligne : voir hooooks ci-dessous. Tant qu'il ne sont pas posés, rien ne casse : solo comme
  avant, invité sans grêle (écart hôte/invité limité à l'été aléatoire à grêle).

## 4. Adhérence directe sur grêlons — toujours différée

La grêle de ce lot est visuelle et son eau passe par « mouille », donc par l'adhérence sur
chaussée mouillée existante. Aucune version physique p63 n'a été ouverte : conduite, contacts et
physique non touchés (empreintes PhysX revérifiées, section preuves). Ce qu'une future version
physique demanderait :

- Un état « grêle sur la chaussée » sous les roues. Trois options, de la plus légère à la plus lourde :
  1. **Champ scalaire** : un accesseur `couvertureGrele(x, z)` lu par `chaussee.js` (épaisseur de
     cellule pondérée), que la conduite module comme de l'eau granulaire — quelques lectures de Map
     par roue et par pas à 120 Hz, aucun corps PhysX ;
  2. **Corps PhysX agrégés** : le tapis par tranches (comme la cuisson du flux Route sans fin),
     pas grêlon par grêlon (520 corps serait hors budget) ;
  3. **Contacts réels sous les roues** : écrasement/roulement sur grésil, vibration et son propre —
     le plus lourd, à ne pas engager sans banc mesuré.
- L'option 1 suffit au ressenti (adhérence modulée par l'épaisseur, comme la pluie) et s'appuie sur
  ce que `grele.js` expose déjà (cellules, épaisseurs, clés monde). La grêle modulerait aussi les
  pneus comme l'eau (chaussee.js : slick/inter/pluie) et l'usure ; la nouvelle physique ouvrirait
  p63 (records et fantômes repartent, comme à chaque version de conduite).
- Budgets à tenir : l'accessor ne doit pas ajouter de passe par image ; la lecture se fait au pas
  de simulation (120 Hz), pas au rendu.

## Preuves (suites réellement lancées, toutes vertes)

Nouvelles du lot :
- `verifications/grele-fenetre.test.mjs` — 4 contrôles : la grêle suit la position absolue sur
  vraies fenêtres glissantes (bascules mesurées, dépôts sur les nouveaux tronçons, hauteurs finies) ;
  sans adoption la grêle meurt avec le vieux masque (la bascule impose d'adopter) ; déterminisme
  même graine/séquence de positions/bascules, Math.random interdit ; `adopter` au mot (masque neuf,
  tapis et hasard intacts, cellules gardées à l'identique).
- `verifications/grele-reglages.test.mjs` — 8 contrôles : constantes des sondes verrouillées ;
  référence pluie .02525/s ; première eau après le délai ; visibilité à l'arrêt ; résidu (fonte
  complète ≤ 160 s, eau 1,2–1,8) ; apport 250 km/h ultra à 40–60 % de la référence avec expulsions
  comptabilisées ; indépendance de la vitesse (±10 % entre 90 et 250 km/h) ; gradient des paliers
  et de l'envelope d'orage strictement croissants.
- `verifications/conditions-course-climat.test.mjs` — 6 contrôles (section 3).

Relancées (toutes vertes) : `grele` (8, dont le contrat `majMeteo` exact et les hooooks de
`jeu.js` intacts), `meteo` (111), `meteo-saison` (5), `meteo-reelle` (3), `meteo-toile` (25),
`meteo-couverts-traits` (12), `meteo-couverts-physx` (7), `deluge` (9), `effets-saison` (13),
`conditions-course` (15), `conditions-course-saison` (5), `conditions-integration` (14,
conditionsCommunes verrouillé intact), les douze suites `route-sans-fin*`, `chaussee` (14),
`adherence-chaussee` (13), `chaussee-preparation` (8), `vitre-meteo` (19), `vitre-integration` (4),
`prets-enligne`, `integration-parallele`, `choix-pneus-integration`, `pneus-reseau-integration`,
`cameras-course`, `options-image` (13).

Physique (empreintes p62 inchangées, aucun fichier de conduite/physique/contacts modifié par ce lot) :
`solides-physx-geometrie` (54 contrôles, dix circuits), `solides-physx-transport` (5 329
descripteurs identiques après transfert), `solides-physx-wasm` (28), `physx-circuits` (20 scénarios,
tous `reussi: true`), `physx-stands`, `physx-monde` (6 tests), `physx-cycle-vie`.

La suite complète n'a pas été lancée (mandat : suites ciblées). Aucun build reconstruit : aucun
artefact commité. Pas de capture navigateur sur cet hôte (pas de Chrome WebGPU sous charge) : la
validation visuelle — grêlons visibles en l'air et au sol, tapis qui fond, grêle sur la Route sans
fin — reste à faire au navigateur, hooooks posés.

## Hooooks jeu.js (pour le propriétaire du fichier — rien n'a été posé par ce lot)

Avancement de la grêle (vers la ligne 4382) — retirer le garde Route sans fin, passer le circuit
et le décor courants :

```diff
-    if (B.grele && vueLourde(S) && !co.sansFin && scene && scene.decor) {
+    if (B.grele && vueLourde(S) && scene && scene.decor) {
       if (!S.grele) S.grele = creationTardive('grele', B.grele.creer(co.c, scene.decor));
       if (dtImage > 0) {
         const pGrele = poses[S.suivie || 0] || poses[0];
-        const ctxGrele = S.greleContexte || (S.greleContexte = creationTardive('contexteAvancementGrele', { meteo: null, dt: 0, palier: 'high', x: 0, y: 0, z: 0 }));
+        const ctxGrele = S.greleContexte || (S.greleContexte = creationTardive('contexteAvancementGrele', { meteo: null, dt: 0, palier: 'high', x: 0, y: 0, z: 0, circuit: null, decor: null }));
         ctxGrele.meteo = meteo; ctxGrele.dt = dtImage; ctxGrele.palier = P.palier;
+        ctxGrele.circuit = co.c; ctxGrele.decor = scene.decor;
         if (pGrele) { ctxGrele.x = pGrele.x; ctxGrele.y = pGrele.y; ctxGrele.z = pGrele.z; }
         B.grele.avancer(S.grele, ctxGrele);
       }
     }
```

(Le commentaire au-dessus — « pas de grêle sur la Route sans fin, dont le décor glissant
changerait sous le tapis » — devient faux : la fenêtre glissante est maintenant gérée par
l'adoption. Le hooook de dessin, ligne ~4714, n'a aucune garde sans-fin : rien à changer.)

Climat (vers les lignes 2335 et 2376) — le climat suit les conditions effectives :

```diff
-    const climat = k.climat;
+    const climat = B.conditionsCourse.climatCoherent(k);
```

et dans `nomMeteoCourse` : `k.climat && k.climat.grele > 0` → `B.conditionsCourse.climatCoherent(k).grele > 0`
(l'annonce « et grêle » doit suivre ce que `meteoPourConditions` applique). La garde `!k.mReelle`
demeure : le réel n'est jamais climatée.

À savoir si le hooook climat est posé : le test « quatre forces manuelles restent stables » de
`conditions-integration.test.mjs` verra l'annonce de la pluie manuelle d'été devenir « pluie fine
et grêle » — l'assertion `'pluie ' + nom` est à mettre à jour (fichier du propriétaire de
`jeu.js`, non touché par ce lot). C'est le prix affiché du changement de comportement manuel
signalé à David en section 3.

## Limites et ouvertures

1. **Pas de captures navigateur** sur cet hôte sous charge ; la validation visuelle reste à faire
   (air, sol, fonte, Route sans fin), hooooks posés.
2. **Tapis mince à vitesse de course** : mesuré ~.05 d'épaisseur (alpha ~.055) à 250 km/h ultra,
   30 à 60 cellules visibles sur 520 — un fin dépôt frais plutôt qu'un tapis épais. Cause : le dépôt suit un disque de 42 m qui se déplace (1,2 s de séjour par cellule à 250 km/h) sous
   un cap de 520 cellules (renouvellement ~14 s). L'eau n'est plus perdue (les expulsations la
   restituent), mais un tapis épais et visible en course demanderait de repenser l'économie de
   dépôt (cellules plus larges, épaisseur affranchie du séjour, ou champ de couverture) — hors
   périmètre « réglages mesurés » de ce lot, ouvertures pour un lot à venir.
3. **Expulsions invisibles par construction** : les cellules évacuées sont à plus de 200 m derrière
   la voiture (hors portée de dessin de 46 m) ; leur eau est comptabilisée, leur disparition jamais
   visible. À basse vitesse, les rétroviseurs peuvent encore montrer du tapis ; au-delà, il fond
   hors champ — comportement voulu (la grêle fond derrière soi).
4. **Adoption** : reconstruction complète du masque à chaque bascule (quelques millisecondes, sur
   des frames déjà lourdes) ; optimisation incrémentale possible si mesurée nécessaire.
5. **Déterminisme** prouvé à graine, séquence de pas et de positions fixées (bascules comprises,
   Math.random interdit en test). Comme au lot M2 : l'ordre exact des naissances dépend de la
   découpe des images (dtImage) ; la convergence (fonte, mouille, apport) est affine et ne dépend
   pas de la cadence.
6. **En ligne** : tant que les hooooks décrits ne sont pas posés, hôte (grêle tirée) et invité (sans
   grêle) divergent à l'été aléatoire à grêle. `conditionsCommunes` n'est pas touché (clés verrouillées).
7. **Manuel** : voir section 3 — la pluie d'été manuelle sera climatée si le hooook est posé ;
   décision signalée à David, les deux branches documentées.
8. **Adhérence directe sur grêlons** : différée (p63 future), ce qu'elle demanderait est documenté
   en section 4.
9. **Route sans fin, « grande montagne »** : la cible météo par biome y impose la neige → pas de
   grêle dans ces sections (règle « jamais en flocons ») ; ailleurs la grêle suit les conditions
   communes.

## Fichiers modifiés

- `src/grele.js` — adoption (Route sans fin), eau des cellules expulsées, clés élargies (collision
  ±196 km corrigée), DELAI_FONTE 20 s, FONT_EAU .008 (sondes), exportations `adopter`, `cle`,
  `FONT_EAU`, `VITESSE_FONTE`.
- `src/conditions-course.js` — `climatDe` étiqueté, `climatCoherent`, exportation.
- `verifications/grele.test.mjs` — clé de cellule lue via l'export `cle` (formule élargie).
- `verifications/grele-fenetre.test.mjs`, `verifications/grele-reglages.test.mjs`,
  `verifications/conditions-course-climat.test.mjs` (nouvelles).
- `docs/reprise/rapports/grele-suite-2026-12-09/` — ce rapport, sondes (`sonde-apport.mjs`,
  `resultats.json`, `README.md`).

`src/meteo.js`, `src/route-sans-fin*.js` : inchangés (rien à y changer — la fenêtre glissante et
la météo donnaient déjà tout ce qu'il fallait). Aucun artefact de build commité (aucune
construction lancée) ; `src/jeu.js`, `src/ferro/`, `src/decor.js`, `src/effets-saison.js`,
`src/herbe-gpu.js`, `src/conduite.js`, `src/physique.js`, `tools/`, `construire.py` non touchés.