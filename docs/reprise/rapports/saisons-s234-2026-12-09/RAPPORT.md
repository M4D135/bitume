# Rapport — saisons S2 (automne), S3 (printemps), S4 (hiver) et fanions d'été

Agent parallèle `agent/saisons-s234-20261209`, base main `56c2d0f1` (runtime 0.2.451 en production,
physique p62 scellée). Mandat : terminer les lots S2, S3, S4 et les fanions d'été de la fiche
`docs/reprise/SAISONS-METEO-2026-11-28.md`, en tout autonomie, sur un lot borné de fichiers.

Date du rapport : 9 décembre 2026. Builds et captures : Chrome headless (SwiftShader via la
présentation `swiftshader-vulkan-blit` validée par la mire `tools/qualification/webgpu-presentation.mjs`),
rAF commandé — aucune conclusion de performance matérielle n'est tirée de ces captures.

## 1. Ce qui a été fait

### S2 automne — feuilles au sol, envol au vent et au passage des voitures, palette monotone

- `src/effets-saison.js` : troisième pool « sol » (feuilles couchées), par palier
  (`BUDGETS.sol` : 24 / 80 / 200 / 384, hors palier `off`). Le tapis se sème sous et autour des arbres
  automnaux (`decor.sourcesFeuilles`, graine stable mulberry32 par slot), jamais sur la chaussée ni sous
  un toit ; quatre feuilles sur dix rejoignent une **frange le long de l'accotement** près de l'arbre
  (à 8,5 à 14 m de l'axe), parce que le balayage d'une voiture (sillage élargi à rayon + 8 m ≈ 14 m)
  n'atteint pas les arbres de la forêt basse, posés à 19 m et plus de l'axe.
- Envol : au repos, le vent fort (au-delà de 6,5 m/s, lissés comme le reste de l'effet) fait danser et
  sauter le tapis ; une voiture qui passe soulève les feuilles à portée avec une vitesse héritée de la
  sienne plus une composante ascendante. Les feuilles en vol retombent ensuite (pesanteur légère,
  traînée, vent, flottement) et reprennent leur place au sol.
- Positions des voitures : **lecture seule** du sillage que le jeu met déjà à jour chaque image
  (`B.sillage`, exposé par `BITUME_JEU.session.sillage` : positions, vitesses, forces). Aucun fichier du
  jeu n'est modifié pour autant — en Node, sans `BITUME_JEU`, le tapis ne bouge qu'avec le vent ; les
  suites le prouvent (déterminisme sans hasard partagé).
- Les feuilles qui tombent des arbres existaient déjà (pool `feuille`) : conservées telles quelles.
- `src/saisons.js` : palette automne **monotone** — une même gamme cuite (`AUTOMNE = [.68, .30, .075]`)
  pour tout le paysage caduc, la nuance ne variant que la luminosité (± 8 %), au lieu du triple tirage
  cuivre/orange/or par bruit ; le sol automnal devient plus sec et plus régulier.

### S3 printemps — fleurs partout au sol, arbres en fleurs, couleurs vives

- `src/vegetation.js` : la densité des fleurs suit maintenant la saison **en mode organique** (le mode du
  jeu) : printemps ×2 avec une bande plus profonde (jusqu'à 16 m hors de l'axe au lieu de 5,4), été ×1,
  automne ×½. Sans saison explicite ni organique, la densité historique fixe est bit pour bit la même
  (contrôle dans `verifications/saisons-decor.test.mjs`).
- `src/saisons.js` : les caducs florissent blanc et rose dans **tous** les biomes arborés (forêt, Asie,
  montagne, Baïkal…, pas seulement forêt et Asie) et les fleurs du sol passent d'une teinte rose de 14 %
  à 42 % : « printemps plein de fleurs partout sol et arbres, couleurs vives ».

### S4 hiver — décor enneigé enrichi, bonhommes, sapins illuminés

- `src/decor.js` : section `lotsSaison` additive et bornée (jamais sans saison explicite, jamais en
  collision, jamais dans PhysX ni dans l'herbier) :
  - **bonhommes de neige** : trois boules (primitives `sphere`), nez en cylindre orienté vers la piste,
    deux bras de bois, écharpe, bonnet, deux boutons ; maillages procéduraux aux primitives FERRO
    existantes, comme le reste du décor ;
  - **sapins de Noël** : tronc, trois étages de houppier, deux guirlandes (`ring`) et douze ampoules
    (`octa`, matière 5, `emissive` 1,5) plus une étoile (`emissive` 2,2) — **elles brillent la nuit**
    (émission constante, lue par le moteur comme les lampes du tunnel) ;
  - comptes par palier : bonhommes 3/5/7, sapins 3/4/6 (low/medium/high), fanions 3/4/5 travées ;
  - pose : sondes de sol plat, hors eau, hors tunnel, hors stands, hors emprises des obstacles existants
    (tribunes, arbres, glissières), jamais sur la chaussée ;
  - garde saison : hivernaux seulement si `saison.neige` — **Port-Sable et le Sud restent sans décor
    hivernal**, comme la neige du décor.
- Été : **guirlandes de fanions de fête** (David, 28/11) le long de la ligne droite bordée de tribunes :
  perches, câble en caténaire à sept creux, pans triangulaires (`wedge`, palette de six couleurs de
  fête), mêmes garde et bornes que ci-dessus.

### Public d'été — vérification seule

`src/public.js` n'est pas modifié : `habiller` donne déjà, en été, 66 % de manches courtes, 18 à 30 % de
shorts et 30 % de lunettes de soleil. `verifications/public.test.mjs` ajoute un contrôle propre sur les
shorts (`tr & 1 << 12`) : présents en été (10 à 40 %), jamais en hiver.

### Exclus, noté comme ouverture

- **Brume de chaleur (déformation du bitume)** : exclue par le mandat ; elle demande une passe d'image
  (déformation d'écran ou repli de la scène), pas un objet du décor. Ouverture consignée en §5.

## 2. Fichiers modifiés

| Fichier | Rôle dans le lot |
|---|---|
| `src/saisons.js` | palette automne monotone ; floraison du printemps étendue à tous les biomes arborés ; fleurs du printemps plus vives |
| `src/vegetation.js` | densité des fleurs selon la saison (mode organique), bande printanière plus profonde |
| `src/decor.js` | section `lotsSaison` additive : bonhommes, sapins à guirlandes emissives, fanions d'été |
| `src/effets-saison.js` | pool « sol » (tapis de feuilles), frange de l'accotement, envol au vent et au passage des voitures (sillage en lecture seule), budgets par palier |
| `verifications/saisons-decor.test.mjs` | **nouvelle** suite : présence par saison, déterminisme à graine égale, comptes par palier, aucune collision, densité des fleurs, palettes |
| `verifications/effets-saison.test.mjs` | budgets du pool sol, déterminisme, vent, voiture (sillage factice), tapis vrai décor hors chaussée et frange présente |
| `verifications/saisons.test.mjs` | contrat « recoloration seulement » élargi : lots historiques identiques, lot de saison borné et sans collision |
| `verifications/saisons-circuits.test.mjs` | comptages historiques hors lot de saison ; lot de saison borné, sans collision, propre à sa saison |
| `verifications/public.test.mjs` | contrôle des shorts d'été (habiller déjà fait, vérifié) |

`src/public.js`, `src/jeu.js`, `src/traces.js`, `src/meteo.js`, `src/forets*.js`, `src/botanique.js`,
`src/physique.js`, `src/conduite.js`, `src/solides-physx.js`, `src/ferro/`, `tools/`, `construire.py` :
**non modifiés** (lecture seule). Aucun solide PhysX ajouté : les décorations de saison n'ont ni
`collision` ni `solidePhysX`, et le digest des obstacles est identique d'une saison à l'autre (contrôles
`saisons.test.mjs` et `saisons-circuits.test.mjs`) ; les empreintes p62 sont donc intactes.

## 3. Preuves

### Suites cibles (Node), exécutées le 9 décembre 2026

| Suite | Résultat |
|---|---|
| `verifications/saisons.test.mjs` | 3 vérifications + mesures JSON — vert |
| `verifications/saisons-cache.test.mjs` | vert |
| `verifications/saisons-circuits.test.mjs` | 32 pass / 0 fail |
| `verifications/saisons-decor.test.mjs` (nouvelle) | 6 contrôles passés |
| `verifications/vegetation.test.mjs` | vert |
| `verifications/effets-saison.test.mjs` | 13 contrôles passés |
| `verifications/public.test.mjs` | vert (shorts d'été contrôlés) |
| `verifications/decor.test.mjs` | budgets médians 51,3 / 37,2 / 45,9 ms — seuil 150 ms tenu |
| `verifications/nappes-decor.test.mjs` | budgets médians 73,3 / 46,4 / 64,8 / 72,7 ms — seuil 150 ms tenu |
| `verifications/decor-identite.test.mjs` | neuf empreintes historiques strictement égales |
| `verifications/herbier-saisons.test.mjs` | 6 circuits contrôlés |
| `verifications/decor-cinema-et-neige.test.mjs` | vert |
| `verifications/arbres-feuilles-integration.test.mjs` | vert (PhysX et transport inchangés) |

### Budget de construction du décor (seuil 150 ms, médiane de trois)

Première passe, machine sous charge forte (load average 24,9 sur 20 cœurs, agents parallèles) :
`decor.test.mjs` échouait **déjà sur la base non modifiée** (médiane 186,8 ms Val-Brûlé, 247,9 ms
nappes-decor) — les suites « rougent sans cause » sous charge, comme l'avertit le mandat. Relancées seules
une fois la charge retombée (load 2,9) : toutes vertes, médianes ci-dessus. Le lot de saison est de plus
gated par `typeof options.saison === 'string'` : les oracles et les bancs de budget, qui n'appellent pas
de saison, ne le voient jamais. Mesure isolée de la section (horloge autour de l'appel, builds à froid
sous charge) : **médiane 0,69 ms, pire 10,9 ms** par construction.

### Captures avant/après (`captures/`, mêmes poses par saison)

Chrome headless + SwiftShader (présentation `swiftshader-vulkan-blit` validée par la mire), rAF commandé,
960×540, qualité high, circuit des Longues Ombres (indice 0 du catalogue, 9 708 m). Chaque dossier
contient `rapport.json` (paramètres, horloge commandée, build sha256) et les PNG. L'avant est le build de
base `56c2d0f1`, l'après le build de ce lot ; les poses des cadrages caméra libre (`BITUME_JEU.camera`,
vue libre déjà exposée par le jeu — aucun hook ajouté) sont calculées sur le circuit réel du catalogue
(raccords, relief adouci, sauts, bords) et sur un build aux options du jeu.

Piste, même pose par saison :
- `avant-automne-foret` / `apres-automne-foret` : s = 1100, jour — canopées automnales monotones ;
- `avant-printemps-foret` / `apres-printemps-foret` : s = 1100, jour — fleurs et floraison ;
- `avant-hiver-foret-jour` / `apres-hiver-foret-jour`, `avant-hiver-foret-nuit` / `apres-hiver-foret-nuit` :
  neige existante seule avant, décor de saison après ;
- `avant-ete-depart` / `apres-ete-depart` : ligne droite, public d'été.

Feuilles et frange automnales :
- `avant-automne-vitesse` / `apres-automne-vitesse` : voiture à 30 m/s à s = 1450 — au passage, les
  feuilles de la frange de l'accotement s'envolent ;
- `avant-automne-frange` / `apres-automne-frange` : caméra sur l'accotement à s = 1450, regardant la
  bande et la piste.

Fleurs de printemps : `avant-printemps-fleurs` / `apres-printemps-fleurs` — caméra sur l'épaule à
s = 1100, bande fleurie et arbres en fleurs.

Hiver, décor de saison :
- `avant-hiver-sapin-cadrage-nuit` / `apres-hiver-sapin-cadrage-nuit` : sapin à 6 m, nuit — guirlandes et
  étoile émettrices ; avant : neige vide ;
- `avant-hiver-bonhomme-cadrage-jour` / `apres-hiver-bonhomme-cadrage-jour` et
  `avant-hiver-bonhomme-piste-jour` / `apres-hiver-bonhomme-piste-jour` : bonhomme à 4,5 m puis en vue de
  piste ; `apres-hiver-bonhomme-large-jour` : le bonhomme entier (bonnet, écharpe, bras) ;
- `avant-hiver-sapin-piste-nuit` / `apres-hiver-sapin-piste-nuit` : sapin dans le champ, nuit.

Été, fanions :
- `avant-ete-fanions` / `apres-ete-fanions` : caméra libre de côté à la hauteur du câble — pans
  triangulaires de fête tendus sur la travée ;
- `apres-ete-ligne-droite` : vue haute de la ligne droite (tribunes pleines, fanions le long de l'épaule) ;
- `apres-ete-public` : gros plan sur la tribune — manches courtes, shorts et lunettes déjà en place.

Un cadrage « tapis couché sous l'arbre » a été abandonné : sous l'herbe organique des paliers hauts, des
feuilles au sol y sont masquées (cf. limites) ; c'est l'envol au passage des voitures, prouvé par les
suites et par `automne-vitesse`, qui porte la preuve visuelle du tapis. Une sonde DevTools sur la scène
réelle (build des captures) confirme la présence de chaque pièce du bonhomme et du sapin dans le lot de
saison : boules, nez, bras, écharpe, bonnet, boutons ; tronc, étages, deux guirlandes, ampoules, étoile.

## 4. Limites assumées

- **Tapis au repos masqué par l'herbe drue** : sous l'herbe organique des paliers hauts (brins de 30 à
  80 cm), des feuilles de 8 à 18 cm couchées au sol restent masquées de loin. Le payoff visible du lot
  est l'**envol** au passage des voitures et au vent fort — la frange de l'accotement est précisément là
  où le balayage des voitures atteint le tapis. Un tapis « nu » (sol sans herbe) demanderait un trou dans
  l'herbier, hors du périmètre additif de ce lot.
- **Guirlandes emissives constantes** : le décor est statique ; les ampoules émettent en permanence
  (comme les lampes du tunnel) et se lisent la nuit grâce au bloom, mais ne s'allument pas dynamiquement
  au crépuscule. Une modulation par la nuit demanderait un objet vivant — possible dans `effets-saison`,
  non fait ici.
- **Envol dépendant du sillage du jeu** : hors navigateur (Node, tests), `BITUME_JEU` absent, le tapis ne
  réagit qu'au vent ; dans le jeu, la lecture est seule et bornée (16 sources, 60 m).
- Les captures SwiftShader ne qualifient aucune performance matérielle (rAF commandé).
- Sous charge, les suites de budget rougent ; relancées seules, elles sont vertes (chiffres ci-dessus).
- Les fanions et le décor hivernal sont posés le long de la piste mais hors des tribunes et des stands :
  sur les portions très bâties (Marseille, ovale), quelques travées ou sapins manquent par refus de
  pose — bornes assumées plutôt que sur-emplacements.

## 5. Ouvertures

- **Brume de chaleur sur le bitume** (été) : demande une passe d'image (déformation réfraction de la scène
  ou du ciel près du bitume, à caler dans le renderer ou comme objet fx) — exclue du mandat, à planifier.
- Modulation nocturne des guirlandes (allumage progressif au crépuscule) via un objet vivant.
- Tapis de feuilles visible au repos : clairsemage local de l'herbier sous les arbres automnaux, ou
  feuilles posées sur les nus minéraux (roche, sable) là où l'herbe est absente.
- `src/jeu.js` : aucun « hooook » n'est nécessaire à ce lot ; les positions des voitures arrivent déjà
  par le sillage mis à jour chaque image. Si un jour il faut un hook dédié (pose interpolée des voitures
  hors sillage), le point d'ancrage serait l'appel `B.effetsSaison.dessiner` de `jeu.js` (ligne ~4690),
  qui reçoit déjà `contexte.pose` et le tableau `sortie`.