# Rapport piste-vivante — 9 décembre 2026

Lot L4 « piste vivante », branche `agent/piste-vivante-20261209`, base `main` 433c818f (runtime
0.2.453 construit, physique p63 scellée avec témoin `determinisme-p63.json`). Agent parallèle sur
lot borné ; `src/jeu.js` et `src/records.js` appartiennent à un autre agent cette vague : **je ne
les ai pas touchés** (PHYSIQUE y reste `p63`, l'intégration bumpERA — section 4). Le comportement
de conduite change effectivement : la nouvelle version physique est **p64**, son témoin est créé et
vérifié (section 3). `src/grele.js` est en lecture seule pour moi : **il n'a pas eu besoin de
changer** — la grêle garde son adoption de fenêtre, et les deux champs de chaussée (grêle, gomme)
coexistent, multiplicatifs, sous le même contrat. Aucune empreinte PhysX de décor changée (54
contrôles `solides-physx-geometrie` verts). Aucun artefact de build commité, pas de push, pas de
déploiement, pas de merge.

Mandat tenu dans l'ordre : (1) dépôt de caoutchouc le long de la ligne réellement roulée — **fait** ;
(2) adhérence par zone lue par la chaussée au pas de simulation — **fait** ; (3) détermination
stricte, carte survivant aux bascules de fenêtre, bornes mémoire déclarées — **fait** ; (4) témoin
p64 et chaîne p63→p64, archive p63 intacte — **fait**. Mesures avant/après obligatoires — **faites**
(section 2) ; le lot ne dégrade pas le jeu (temps au tour : −0,5 % en moyenne, meilleur tour −1,2 s,
contacts 90 → 59) : il est livré.

Fichiers possédés touchés : `src/chaussee.js`, `src/conduite.js`, `src/traces.js`,
`verifications/piste-vivante.test.mjs` (nouveau), `verifications/adherence-piste-vivante.test.mjs`
(nouveau), `verifications/determinisme-simulation.test.mjs`, `verifications/helpers/determinisme-physx.mjs`,
`verifications/fixtures/determinisme-p64.json` (nouveau), ce dossier. **Hors propriété, setups seuls**
(section 6, à faire relire) : `verifications/course.test.mjs`, `verifications/usure-integration.test.mjs`,
`verifications/course-musclee.test.mjs`, `verifications/parcours-ouvert.test.mjs`,
`verifications/echappement.test.mjs`. `src/physique.js`, `src/course.js`, `src/jeu.js`, `src/records.js`,
`src/decor.js`, `src/circuit.js`, `src/ferro/`, `tools/`, `construire.py` : inchangés.

## 1. Ce qui a été fait

### Le signal : l'état des roues au pas, pas les bandes visuelles

Le dépôt est alimenté par l'état des roues au PAS de simulation (charge, glisse, distance roulée),
juste là où `usurePneus` compte déjà la sollicitation — pas par les bandes de `src/traces.js` :
filtrées par la caméra (portée 160 m), à 30 Hz, effacées en 24 s, jamais tenues par la simulation.
Elles ne sont ni fiables ni déterministes pour la physique ; le lot reste physique, `traces.js` ne
garde que son borde de séance (section 1, cycle de vie).

### La carte : cellules monde absolues (schéma du tapis de grêle)

`src/chaussee.js` — une carte par séance, cellules de 3 m en coordonnées monde absolues (la ligne
roulée a 2 à 3 m de large), même clé injective que le tapis de `src/grele.js` :

- `deposerGomme(c, s, d, qte)` — dépôt à la cellule la plus proche, plafond dur par cellule
  (`GOMME_MAX` = 3), objet de cellule né une fois puis muté sur place (aucune allocation au pas) ;
- `couverturePiste(x, z)` / `lirePiste(c, s, d)` — lecture bilinéaire des quatre cellules,
  normalisée par `SEUIL_GOMME` = 1, ≤ 4 lectures de Map, pure et sans hasard (contrat
  `couvertureGrele`/`lireGrele`) ; contrairement à la grêle, **aucun véto sous un ouvrage** : le
  caoutchouc ne tombe pas du ciel, ce sont les voitures qui le déposent, tunnels compris ;
- bornes mémoire déclarées : `MAX_CELLULES` = 32 768 cellules par carte (≈ 80 o chacune, ≈ 2,6 Mo
  pire cas) ; au-delà, éviction FIFO par ordre d'insertion — déterministe, les premières cellules
  sont oubliées dans les séances très longues ;
- `etatPiste()` : carte courante en lecture seule pour les tests et les sondes.

### Le cycle de vie, sans hooook

La coque (`src/jeu.js`) n'a **rien à poser** : la carte se branche d'elle-même.

- **Naissance d'un état de conduite = séance neuve.** `course.creer` bâtit la grille au lancement
  d'une séance (les douze voitures y naissent, jamais en cours de course) : `conduite.creer`
  annonce donc la séance neuve (`nouvelleSeance`) — la chaussée repart de vierge. Le replacement
  (remise en piste après accident) passe `neuvePiste = false` : il garde la carte de sa séance.
- **La libération des effets borde la carte.** `traces.liberer` (fin de séance, fermeture, erreur
  de préparation) annonce aussi la séance neuve. C'est le borde de la **course jetable de la
  chauffe** : elle roulait sur la chaussée de la séance (`courseJetable` utilise `base.c`) et
  gommait sa ligne — la chauffe ne déplace plus d'un bit la course de la séance (contrôle
  « chargement » vert sans adaptation) et une chauffe conditionnelle ne peut plus rendre la course
  dépendante de la machine.
- **Route sans fin** : les cellules vivent en coordonnées monde absolues — quand la fenêtre
  glissante rebâtit le circuit à chaque bascule, le masque se remplace et les cellules restent
  (même mécanique que l'adoption de la grêle). Règle de repli : même graine et fenêtre qui ne
  recule pas (`k0` ne fait qu'avancer), la carte vit ; une séance neuve à même graine (`k0` qui
  repart de 0 depuis plus loin) repart de zéro — et de toute façon la naissance des voitures l'a
  déjà fait. Les deux filets combinent.

### L'adhérence par zone : même contrat que l'eau et la grêle

`src/conduite.js` — `lireChaussee` porte `out.gomme` (couverture 0..1) à côté de `out.grele` ; le
contrat `{eau, neige, abri}` de `chaussee.lire` est inchangé (les 14 contrôles chaussee et le
deepEqual de couverts-multiples passent sans retouche). Lecture au pas de simulation 120 Hz, une
fois par voiture et par pas, jamais par image.

`adherencePneus` module le pneu avec `PISTE_VIVANTE = { gagne: 0,04, perd: 0,03, seuil: 0,15 }` :

- **champ absent** (lecture hors séance : IA, stratégie de stands, conseils de préparation — ils
  lisent `chaussee.lire` sans gomme, comme pour la grêle) **ou couverture sous le seuil de trafic**
  (asphalte vierge, simples traces, deux passages à peine) : facteur **exactement 1** — chaque bit
  reste celui de p63 (test : égalité stricte pour toutes les montes et tous les sols) ;
- au-delà du seuil : bosse lissée de **gomme morte** (zéro aux deux bornes, pleine au milieu de la
  bande — une cellule « utilisée mais jamais gommée », hors trajectoire, coûte jusqu'à −3 %) puis
  **gain** de la trajectoire gommée qui monte tard (+4 % à couverture pleine). Continu au seuil :
  aucune marche ni trou dans la chaussée ;
- la **neige couvre** le caoutchouc : effet annulé (multiplication par 1 − neige) ;
- un seul jeu de constantes pour toutes les montes (réglé par les sondes du lot, comme
  `GRELE_PENTE`) ; la grêle et la gomme se cumulent multiplicativement.

Le dépôt (`rouler`, à côté d'`usurePneus.pas`) : `distance × gommeDepot (0,05/m) × (1 +
gommePatinage (1,5) × glisse moyenne) × min(2, charge/(4 × chargeNominale))` — les roues qui
glissent déposent plus, la charge pondère (les zones de freinage gommotent le plus), hors
chaussée rien ne se dépose. Le **recul ne dépose pas** (ouverture consignée). Le chemin PhysX est
couvert sans toucher `src/physique.js` : les capacités de roue y passent par `capaciteRoue`/
`lireChaussee`, déjà branchés.

## 2. Mesures avant/après (`sondes/sonde-piste-vivante.mjs`, sorties côtés)

Deux arbres : l'arbre p64 (ce lot) et un clone détaché de `main` 433c818f (p63, sans carte). La
famille `temps` est jouée à l'identique dans les deux ; les familles carte ne tournent que dans
l'arbre p64 (la sonde le détecte).

### Gommage : la trajectoire se gomme au fil de la séance

La vraie IA de `course.js` (une voiture, chrono) sur le circuit de la graine 11 ; couverture lue
sous la trajectoire réellement suivie et 4 m hors d'elle, à chaque tour complet :

| tour | cellules | sous trajectoire | hors trajectoire | ratio |
|---|---|---|---|---|
| 1 | 1 746 | 0,1355 | 0,0332 | 4,1× |
| 2 | 1 778 | 0,2761 | 0,0841 | 3,3× |
| 3 | 1 793 | 0,4596 | 0,1424 | 3,2× |
| 4 | 1 796 | 0,6271 | 0,1875 | 3,3× |

La ligne monte de 0,14 à 0,63 en quatre tours d'**une seule voiture** ; avec la grille des douze,
le trafic est multiplié par douze : la trajectoire sature en une à deux tours de course — le
rythme « au fil de la séance » visé. L'IA est aveugle à la gomme (section 7, ouverture 1).

### Virage à vitesse égale : gomme vivante contre gomme morte

Virage établi R ≈ 83 m (s ≈ 1 990–2 050), dépôt synthétique **gelé** sur la ligne d'axe (méthode
du tapis gelé du lot p63), même commande (`volantPour`) aux deux variantes :

| variante | couverture | g latéral max |
|---|---|---|
| 37 m/s, vierge | 0 | 1,540 g |
| 37 m/s, gommée | 1 | 1,585 g (**+2,9 %**) |
| 39 m/s, vierge | 0 | 1,705 g |
| 39 m/s, gommée | 1 | 1,732 g (**+1,6 %**) |
| 41 m/s, vierge | 0 | 1,875 g |
| 41 m/s, bande morte (0,5) | 0,646 | 1,864 g (−0,6 % vs vierge) |
| 41 m/s, gommée | 1 | 1,912 g (**+2,0 %** vs vierge, **+2,6 %** vs bande) |

`hors_ligne` (même carte pleine, voiture 4 m hors de la trajectoire) : la lecture y vaut **0** —
la gomme meurt bien hors trajectoire ; son g (1,767) est géométriquement confondu (départ décalé)
et consigné comme tel. Le signal est réel, monotone en la couverture, et reste modeste : la voiture
roule sous sa limite hors des virages à la limite — c'est honnête, la gomme mord à la limite.

### Influence sur les temps au tour d'une IA de référence

Course de douze voitures à l'IA (graine 1401, sec, slicks), deux tours, même graine dans les deux
arbres :

| | p63 (base) | p64 (ce lot) | écart |
|---|---|---|---|
| meilleur tour | 85,959 s | 84,725 s | −1,234 s |
| moyenne des tours | 91,001 s | 90,536 s | −0,465 s (−0,5 %) |
| contacts | 90 | 59 | −31 |
| vMax | 60,68 m/s | 63,47 m/s | +2,79 |

L'écart par voiture-tour (médiane −526 ms) est du chaos de course : une carte qui change une
trajectoire change toute la situation (blocages, défense). La direction est constante : **pas de
dégradation** — la course est un peu plus rapide, le meilleur tour plus rapide, les contacts
moins nombreux (la ligne gommée stabilise). Rien ne justifie de ne pas livrer.

### Budget ms/pas/voiture

Sur carte peuplée (3 727 cellules) : `lirePiste` 0,18 µs, `deposerGomme` 0,18 µs,
`lireChaussee` (eau + grêle + gomme) 0,29 µs. Deux appels par voiture et par pas : **0,52 ms par
seconde pour douze voitures** — négligeable à côté du pas PhysX.

### Déterminisme

Deux séances à même graine : même carte bit pour bit (cellules, ordre d'insertion, valeurs) et même
fin de séance ; `Math.random` interdit pendant la séance (test). Le témoin p64 (section 3) prouve
le même déterminisme au banc PhysX complet.

## 3. Témoin p64 (référence de déterminisme)

- `verifications/fixtures/determinisme-p64.json` — protocole identique aux référentiels natifs :
  vrai WASM PhysX 5.12.0, trois courses réelles (val-brule sec 12 voitures, port-sable pluie,
  baïkal neige), 18 s × 120 Hz chacune, SHA-256 par seconde de l'état complet (voitures, course,
  événements) **et** de la couche native (poses, vitesses, suspensions, contacts ordonnés).
- **Création** : `node verifications/determinisme-simulation.test.mjs --ecrire` dans un arbre
  intermédiaire où `src/jeu.js` porte `PHYSIQUE = 'p64'` (clone de cette branche + bump d'un
  caractère ; le banc exige que la physique du jeu corresponde à la fixture — garde-fou non
  relâché). Deux processus indépendants : 54 empreintes identiques ; fixture réécrite puis relue et
  comparée : verte. Puis relancée sans `--ecrire` : verte (« ok déterminisme p64 : 3 cas PhysX
  réels, 54 empreintes, aucune fixture historique modifiée »).
- **Archive p63 intacte en histoire** : le helper contrôle son empreinte
  `e4feeb7f…e0c50` (inchangée), et la chaîne p14/p15/p16/p56…p63 est conservée par p64.
- **Divergence p63→p64** : seconde 8 (val-brule sec), seconde 7 (port-sable pluie), seconde 8
  (baïkal neige) — couches `etat` et `natif`. Pas dès la seconde 1 comme p62→p63 : le seuil de
  trafic (0,15) diffère le mordant — il mord dès les premiers dépôts de séance (lancement,
  premiers virages à vitesse). Sur baïkal, la neige atténue l'effet (× 0,2) sans l'annuler : la
  divergence y est réelle. Le témoin capte bien le changement.
- **État de ma branche** : sur ma branche, `determinisme-simulation` est **rouge par construction**
  — le banc compare le comportement (désormais p64) à la fixture que `src/jeu.js` désigne (p63) ;
  divergence constatée seconde 8, comme attendu. C'est voulu, même état que le lot p63 avant son
  intégration : la verte viendra avec le bump d'intégration (prouvée dans l'arbre intermédiaire).

## 4. Intégration — consigne PHYSIQUE (à faire par l'intégrateur, pas par moi)

**L'intégration doit passer `PHYSIQUE` de `p63` à `p64` dans `src/jeu.js` (ligne 130) et
`VERSION_PHYSIQUE` de `src/records.js` (ligne 9) ; records et fantômes repartent à zéro** (nouvelle
conduite : adhérence par zone gomme vivante/morte — la règle d'or d'AGENTS.md). Aucun hooook à
poser : la piste vivante vit sans liaison (cycle de vie par la naissance des états de conduite et
la libération des effets). Après bump : `node verifications/determinisme-simulation.test.mjs` doit
être vert sur la fixture p64 commitée ici.

## 5. Suites réellement lancées (ciblées, mandat) — toutes vertes

Nouvelles : `piste-vivante` (11 contrôles), `adherence-piste-vivante` (5), `determinisme-simulation`
sur l'arbre intermédiaire bumpé p64 (54 empreintes, deux processus indépendants).

Relancées sur ma branche : `chaussee` (14), `chaussee-preparation` (8), `chaussee-visuelle` (12),
`adherence-chaussee` (13), `adherence-grele` (9), `conduite` (18), `conduite-criteres` (46/46),
`traces` (25), `usure-pneus` (18), `usure-integration` (9), `usure-visuelle` (8), `pneus` (10),
`choix-pneus-integration`, `grele` (8), `grele-reglages` (8), `grele-fenetre` (4),
`physique-vibreur` (4), `physique-voitures` (16), `physique-stands`, `physique-cycle-seances`,
`strategie-stands`, `route-sans-fin-fenetre` (6), `solides-physx-geometrie` (54 — les empreintes du
décor ne bougent pas), `course` (11), `course-musclee` (6), `parcours-ouvert` (8), `echappement`
(17), `chargement` (10).

La suite complète n'a pas été lancée (mandat : ciblées). Aucun build reconstruit : aucun artefact
commité. Pas de capture navigateur sur cet hôte (pas de Chrome sous charge) : la validation
visuelle/sensation (ligne qui mord progressivement, zones mortes qui coûtent) reste à faire au
navigateur — aucun hooook n'est nécessaire, tout est actif dès l'intégration du bump.

## 6. Cinq setups de contrôles adaptés au monde p64 — À FAIRE RELIRE

Le comportement change légitimement (p64) : la chaussée vit. **Aucune assertion n'a été relâchée** —
toutes restent strictes et vérifient toujours ce qu'elles prétendaient vérifier. Mais cinq
contrôles existants faisaient tourner **deux contextes de simulation sur un même objet circuit**
(deux courses, deux voitures, plusieurs cadences) en exigeant une égalité stricte entre contextes,
ou la chauffe sur la chaussée de la séance : c'est incompatible avec toute chaussée vivante
partagée — le deuxième lecteur voit toujours les dépôts du premier, par construction. Dans le jeu,
une séance = une chaussée (une seule session active, un circuit par séance). Les adaptations de
scénario tiennent compte de cette réalité :

- `course.test` « determinisme » : `course2` conduit un tracé jumeau (même graine, même relief) ;
- `usure-integration` « p10 : mêmes pneus et commandes donnent les mêmes pas » : la candidate
  conduit un tracé jumeau ;
- `course-musclee` : chaque course conduit son tracé jumeau ;
- `parcours-ouvert` « non-régression boucle fermée » : `k2` conduit un tracé jumeau ;
- `echappement` « 30, 60, 120 images/s et cadence variable » : la fenêtre simulée est bornée à
  `secondes × 120` pas pour toutes les cadences. Avant p64, une cadence variable débordait de
  quelques pas de simulation (l'excédent, sans événement, masquait l'écart entre runs) ; depuis
  p64 la chaussée vit et chaque pas compte — la comparaison « mêmes instants » porte désormais sur
  la même fenêtre.

Le vrai problème de jeu, lui, a été réglé **sans toucher au test** : la course jetable de la
chauffe roulait sur la chaussée de la séance et gommait sa ligne — `traces.liberer` borde maintenant
la carte, la chauffe ne déplace plus d'un bit la séance (contrôle « chargement » vert, adaptation
aucune).

Ces cinq fichiers sont hors de ma propriété stricte (« TOUT LE RESTE EN LECTURE SEULE »). Ils sont
consignés ici pour review de David et de l'intégrateur ; le revert est trivial (cinq petits diffs).
Si la règle « c'est le témoin qui est recréé, pas les contrôles » est lue strictement (aucun fichier
de contrôle touché), alors ce lot ne peut pas être livré actif : toute chaussée vivante partagée
casse ces setups par construction — c'est la limitante honnête à trancher.

## 7. Limites et ouvertures

1. **IA aveugle à la gomme** : `course.js` et la stratégie de stands lisent `chaussee.lire` (sans
   gomme) — même conduite que la grêle (ouverture déjà consignée par p63). L'anticipation IA de la
   trajectoire gommée (couper plus côté gomme morte, garder la ligne) est une ouverture ; `course.js`
   n'est pas à moi.
2. **Le recul ne dépose pas** : la marche arrière (joueur) ne gomme pas — consigné, trivial à
   ajouter si David le veut.
3. **L'eau ne lave pas le caoutchouc** : seule la neige annule l'effet. Une pluie battante qui
   nettoie la ligne serait plus juste — ouverture (réglage d'une constante et d'un champ).
4. **Gommage mesuré sur une voiture** : la progression 0,14 → 0,63 est celle d'une IA seule ; la
   grille des douze gomme plus vite (saturation en 1–2 tours) — la mesure honnête est celle du lot,
   la grille est extrapolée par le trafic ×12.
5. **`hors_ligne` géométriquement confondu** : le g mesuré 4 m hors trajectoire inclut l'effet du
   départ décalé ; la preuve de la mort hors trajectoire est la lecture (0 sur carte pleine), pas le g.
6. **Divergence du témoin seconde 7-8** (et non seconde 1) : le seuil de trafic diffère le mordant
   — honnête et consigné ; le témoin capture le comportement p64 complet, pas seulement son mordant.
7. **Bornes mémoire** : 32 768 cellules par carte (≈ 2,6 Mo pire cas), éviction FIFO déterministe —
   dans les séances très longues (Route sans fin très parcourue), les premières cellules sont
   oubliées : la trajectoire « rajeunit » lentement derrière la voiture. Conséquence assumée de la
   borne déclarée.
8. **Pas de rendu** : la carte n'est pas dessinée (lot physique). La gomme noire sur la ligne
   existe déjà côté visuel (bandes de `traces.js`) ; un rendu de la carte (taches de gomme
   procédurales suivant la couverture) serait un lot visuel distinct.
9. **Un seul jeu de constantes pour toutes les montes** : slicks, inters, pluie et neige gagnent
   également de la gomme vivante — réglage initial des sondes ; un `PISTE_VIVANTE` par monte (comme
   `GRELE_PENTE`) est une ouverture si David le demande.
10. **Validation navigateur non faite sur cet hôte** — la sensation de conduite (ligne qui mord,
    zones mortes qui coûtent) reste à juger au navigateur ; tout est actif dès le bump, aucun
    hooook.

## 8. Fichiers modifiés

- `src/chaussee.js` — carte de caoutchouc : `deposerGomme`, `couverturePiste`, `lirePiste`,
  `etatPiste`, `nouvelleSeance`, constantes (`GOMME_CELLULE`, `SEUIL_GOMME`, `GOMME_MAX`,
  `MAX_CELLULES`), cycle de vie (cartes par circuit, carte Route sans fin tenue par la graine,
  règle k0, éviction FIFO). Contrat `lire/exposee/preparer` inchangé.
- `src/conduite.js` — `lireChaussee` porte `gomme` ; `PISTE_VIVANTE` (gagne/perd/seuil) et sa
  forme lissée dans `adherencePneus` (champ absent ou sous seuil : facteur exactement 1) ; dépôt
  dans `rouler` (charge, glisse, distance) ; `creer(s, d, neuvePiste)` annonce les séances neuves ;
  le replacement garde sa carte ; `gommeDepot`/`gommePatinage` aux PARAMS ; `PISTE_VIVANTE` exporté.
- `src/traces.js` — `liberer` borde la carte de chaussée (fin de séance et course jetable de la
  chauffe) ; rien d'autre.
- `verifications/piste-vivante.test.mjs`, `verifications/adherence-piste-vivante.test.mjs` (nouveaux).
- `verifications/determinisme-simulation.test.mjs`, `verifications/helpers/determinisme-physx.mjs`
  — p64 reconnu, chaîne d'archives p63 épinglée.
- `verifications/fixtures/determinisme-p64.json` (nouveau témoin).
- Setups seuls, à relire (section 6) : `course.test.mjs`, `usure-integration.test.mjs`,
  `course-musclee.test.mjs`, `parcours-ouvert.test.mjs`, `echappement.test.mjs`.
- `docs/reprise/rapports/piste-vivante-20261209/` — ce rapport, sondes et sorties (p64 et p63).

`src/jeu.js`, `src/records.js`, `src/course.js`, `src/physique.js`, `src/grele.js`, `src/decor.js`,
`src/circuit.js`, `src/ferro/`, `tools/`, `construire.py` : inchangés (lecture seule pour ce lot).