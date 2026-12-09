# Rapport grele-s1 — 9 décembre 2026

Lot M2 (grêle) + S1 (climat selon la saison), branche `agent/grele-s1-20261209`, base main `56c2d0f1`
(runtime 0.2.451 en production, physique p62 scellée).

Demandes tenues (David, 28/11) : « de la grele avec grelons visibles en l'air et au sol. fonte aussi en
eau au bout d'un certain temps » et « oui tu fais genre les 4 saisons avec un climat différent selon
saison etc ».

## Ce qui a été fait

### S1 — climat selon la saison

- `src/conditions-course.js` : table `CLIMATS_SAISON` (giboulées au printemps : variable dominante ;
  orages et grêle l'été : pluie 60 %, averse 20 %, chaleur 20 % ; pluie et vent l'automne ; neige l'hiver)
  et `climatDe(saison, meteo, forcePluie)` — la grêle naît de la pluie d'été et suit sa force
  (`GRELES_PLUIE` de .3 à 1), le vent renforce automne (.8) et hiver (.35). En mode Aléatoire, `resoudre`
  tire la météo dans la table de la saison tirée (toujours un seul appel au hasard par champ, même ordre —
  le contrat des suites existantes tient) et ajoute `resultat.climat`. Si la saison est réelle, la météo
  est redessinée après correction de la saison. Manuel et Réel inchangés, aucun climat imposé.
- `src/meteo.js` : `initial(graine, saison)` tire le climat de la course à mulberry32 (même graine, même
  climat) : printemps en cycle variable (giboulées) ; été en orage fixe à grêle (`.3`–`1`, éclairs),
  passe d'averse ou vague de chaleur ; automne en pluie fixe ou cycle avec vent renforcé ; hiver en pluie
  fixe sous ciel couvert (le profil de chaussée hivernal en fait de la neige, sauf Port-Sable — inchangé).
  Sans saison ou saison inconnue, `initial(graine)` d'origine, bit pour bit.
- `src/meteo.js` : `ventJeu(t, furie, sortie, bonus)` — bonus facultatif (1 + bonus, borné à 5) portant
  tout le vent, rafales comprises ; absent ou nul, formules d'origine à bit près et intégrale exacte
  conservées (les suites déluge et météo le vérifient). `avancer` et la projection de pluie passent
  `m.vent`.
- `src/jeu.js` (hooook) : `meteoPourConditions` appelle `B.meteo.initial(graine, k.saison)` et reporte
  `k.climat` (grêle, vent) dans l'état ; `nomMeteoCourse` annonce « et grêle » quand la grêle est tirée.

### M2 — grêle

- Nouveau `src/grele.js` (module au pattern `(function (B) {...})(globalThis.BITUME || {})`, hasards
  mulberry32 à graine, aucun `Math.random`) :
  - grêlons dans l'air : chute rapide (7–13 m/s, terminale bornée à 20), dérive au vent, rebonds sur la
    chaussée et le sol (restitution propre à chaque grêle, 3 rebonds maximum puis dépôt) ;
  - tapis de grêle au sol : cellules de 6 m (hauteur de sol : masque de route du circuit puis `decor.sol`,
    jamais sous une voûte ni sur l'eau), épaisseur bornée 1.4, objets FERRO (`shape: 'octa'`,
    `surface: 'object'`, fiche reprise d'`effets-saison.js`) dans la passe à profondeur testée de la scène —
    modèle : la passe de `herbe-gpu.js` (non modifié) ;
  - fonte : le tapis tient 30 s sans dépôt neuf, puis fond (glyssée lissée sur 20 s) ; l'eau fondue nourrit
    la variable `mouille` existante de `meteo.js` (conversion `FONT_EAU = .025`, à régler d'œil) — c'est le
    lien physique prévu, la fonte passe par l'eau existante, aucune nouvelle physique de conduite ;
  - budgets de compte par palier comme la neige : off/low/medium/high/ultra = 0/36/80/150/240 grêlons et
    0/90/200/340/520 nappe ; pool d'objets réutilisés (240 + 520 max), cellules bornées à 520 avec
    éviction des plus anciennes ;
  - `preparer`/`creer` séparés (préparation statique de la scène partageable, comme effets-saison).
- `src/jeu.js` (hooooks, additifs et bornés) : création + avancée de la grêle à côté de la ligne déléguée
  `function majMeteo(S, dt) { return B.meteo.avancer(S, dt); }` (jamais dedans : le contrat de
  `verifications/meteo.test.mjs` est intact, ligne exacte vérifiée par la nouvelle suite) ; dessin dans
  les vues lourdes à côté du bloc effets-saison (les deux vues, J2 par héritage `Object.create`).
  Pas de grêle sur la Route sans fin (décor glissant).

## Preuves (suites réellement lancées)

Nouvelles suites, toutes vertes :

- `verifications/grele.test.mjs` — 8 contrôles : chute/rebonds/dépôt, cycle tapis → fonte → `mouille`
  (y compris assèchement complet), budgets par palier croissants et arrêt effectif, pas de grêle au sec
  ni en flocons, voûte et eau interdites, déterminisme même graine (Math.random interdit pendant le test),
  contrat source de jeu.js, vrais décors (foret et montagne : grêle sur la chaussée, rien sous la voûte,
  rien sous abri).
- `verifications/conditions-course-saison.test.mjs` — 5 contrôles : `climatDe`, tirage aléatoire par
  saison (contrat historique des 3 appels au hasard tenu), déterminisme à RNG fixé, Manuel/Réel préservés,
  saison réelle + météo aléatoire recouche.
- `verifications/meteo-saison.test.mjs` — 5 contrôles : `initial(graine, saison)` déterministe par saison,
  `initial(graine)` d'origine intact, climat qui tient la course, `ventJeu` bonus (bit pour bit sans bonus,
  intégrale exacte avec), avancée et pause exactes.

Suites existantes relancées (toutes vertes) : `meteo` (111 contrôles, ligne `majMeteo` exacte),
`conditions-course` (15), `conditions-integration` (14), `deluge` (9), `effets-saison` (10),
`chaussee`/`adherence-chaussee`, `meteo-reelle`, `meteo-toile`, `meteo-couverts-traits`,
`route-sans-fin-meteo`, `vitre-meteo` par ricochet, plus les 95 suites chargeant `src/jeu.js` et les
suites PhysX (`solides-physx-geometrie`, `solides-physx-transport`, `solides-physx-wasm`, `physx-circuits`,
`physx-stands`, etc. — empreintes p62 inchangées : aucun fichier de conduite, physique ou contacts n'est
modifié par ce lot).

Une suite rouge, sans lien avec le lot : `decor.test.mjs` (seuil de temps 150 ms sur la construction du
décor). Elle ne charge que `carene`, `circuit` et `decor` — aucun fichier modifié ici — et fluctue avec
la charge de la machine (médianes observées 105 à 174 ms sous load average 22, agents parallèles sur la
même hôte). Relancée seule, elle reste borderline ; le seuil n'a pas été assoupli, comme il ne faut pas.

## Limites et ouvertures

1. **Adhérence directe sur grêlons DIFFÉRÉE**, comme mandaté : elle incomberait à une nouvelle version
   physique (contacts sous les roues). La grêle de ce lot est visuelle et son eau passe par `mouille`,
   donc par l'adhérence sur chaussée mouillée existante.
2. **`construire.py` n'est pas dans mon périmètre** (lecture seule) : sans la ligne `'grele.js'` dans
   `MODULES` (après `'effets-saison.js'`, avant `jeu.js`), le module ne sera pas assemblé dans la page et
   les hooooks de `jeu.js` resteront inertes (`B.grele` absent → rien ne change au bit près). C'est le
   seul raccord manquant, une ligne, à poser par le propriétaire des builds.
3. **Jeu en ligne** : `conditionsCommunes` est verrouillé par les clés exactes que teste
   `conditions-integration.test.mjs` ; le champ `climat` n'y voyage donc pas. En Aléatoire, chaque machine
   tire comunque son climat avec `initial(graine, saison)` (même graine de course) ; seule la grêle/vent
   issue de la résolution de l'hôte ne serait pas partagée.
4. **Cadence** : l'avancement suit `dtImage` (comme la météo). La fonte et `mouille` convergent
   quelle que soit la cadence (intégration linéaire), mais l'ordre exact des naissances de grêlons dépend
   de la découpe des images ; la déterminisme prouvé est celui à séquence de `dt` fixée (même graine,
   même pas → même grêle, testé).
5. **Pas de captures** : la page n'est pas assemblée (point 2) et pas de Chrome WebGPU sur cet hôte
   sous charge ; la validation visuelle (grelons visibles en l'air et au sol, tapis qui fond) reste à
   faire au navigateur. Les réglages `DELAI_FONTE` (30 s) et `FONT_EAU` (.025) sont à ajuster d'œil.
6. Pas de grêle sur la Route sans fin (décor glissant) ; sous une voûte, la grêle tombe sur le terrain
   extérieur que la paroi masque à la profondeur, et rien n'est dessiné sous `abri`.

## Fichiers modifiés

- `src/grele.js` (nouveau) — module grêle : air, rebonds, tapis, fonte → `mouille`, dessin FERRO.
- `src/meteo.js` — `initial(graine, saison)` + mulberry32, `ventJeu` avec bonus de climat.
- `src/conditions-course.js` — `CLIMATS_SAISON`, `GRELES_PLUIE`, `climatDe`, tirage aléatoire par saison.
- `src/jeu.js` — 4 hooooks minimaux : météo de préparation (saison + climat), annonce « et grêle »,
  avancée de la grêle à côté de `majMeteo`, dessin de la grêle dans les vues lourdes.
- `verifications/grele.test.mjs`, `verifications/conditions-course-saison.test.mjs`,
  `verifications/meteo-saison.test.mjs` (nouvelles).
- `docs/reprise/rapports/grele-s1-2026-12-09/RAPPORT.md` (ce fichier).

Aucun artefact de build commité (aucune construction lancée) ; `src/saisons.js`, `src/herbe-gpu.js`,
`src/effets-saison.js`, `src/conduite.js`, `src/physique.js`, `src/contacts.js`, `src/ferro/`,
`construire.py` et `tools/` non touchés.