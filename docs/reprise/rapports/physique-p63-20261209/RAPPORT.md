# Rapport physique-p63 — 9 décembre 2026

Lot « physique p63 », branche `agent/physique-p63-20261209`, base `main` 237b8426 (runtime 0.2.453
construit et poussé, production 0.2.451, vagues 1 et 2 fusionnées). Agent parallèle sur lot borné ;
`src/jeu.js` appartient à un autre agent cette vague : **je ne l'ai pas touché** (PHYSIQUE y reste
`p62`, hooooks décrits plus bas). `src/grele.js` est en lecture seule pour moi : **il n'a pas eu
besoin de changer** — ce que le lot M2/grele-suite exporte déjà (cellules, épaisseurs, `CELLULE`,
clé monde `cle`, `FONT_EAU`) suffit à l'option 1 retenue par le rapport grele-suite du 9 décembre.

Mandat tenu dans l'ordre : (1) adhérence grêle — **fait** ; (2) L10 vibreurs bombés/ondulés et
contact du pneu en plusieurs points — **fait** ; (3) L4 piste vivante — **non fait**, ouvertures
documentées en fin de rapport. Témoin p63 créé et vérifié. Aucune empreinte PhysX de décor changée
(54 contrôles `solides-physx-geometrie` verts, 5329 descripteurs `solides-physx-transport`
identiques). Aucun artefact de build commité, pas de push, pas de merge.

Fichiers possédés touchés : `src/chaussee.js`, `src/conduite.js`, `src/physique.js`,
`verifications/adherence-grele.test.mjs` (nouveau), `verifications/physique-vibreur.test.mjs`
(nouveau), `verifications/determinisme-simulation.test.mjs`, `verifications/helpers/determinisme-physx.mjs`,
`verifications/fixtures/determinisme-p63.json` (nouveau), ce dossier. `src/circuit.js` et
`src/traces.js` : inchangés (rien à y changer pour 1 et 2 ; L4 aurait touché traces.js).

## 1. Priorité 1 — adhérence directe sur grêlons (clôture M2, option 1 : champ scalaire)

### Ce qui a été fait

- **Accesseur scalaire** dans `src/chaussee.js` (pas de nouveau fichier : `construire.py` n'est pas
  à moi, un module neuf exigerait un hooook de liste MODULES à l'intégration ; tout tient dans
  chaussee.js, déjà dans la page) :
  - `lierGrele(e)` — la coque lie l'état de grêle de la séance une fois créé (hooook plus bas) ;
  - `couvertureGrele(x, z)` — épaisseur des quatre cellules de 6 m pondérée par la bilinéaire du
    point, normalisée par `SEUIL_COVERTURE = 0.30` m de tapis (un dépôt frais de course mesure
    ~0,05 d'épaisseur, un résidu d'orage arrêté dépasse 0,5 — sondes grele-suite) ; pure, sans
    allocation, ≤ 4 lectures de Map ;
  - `lireGrele(c, s, d)` — lecture au pas de simulation en coordonnées circuit : point monde de la
    chaussée, nulle sous un ouvrage (les cellules y sont de toute façon interdites côté grele.js).
- **Lecture au PAS de simulation, jamais une passe par image** : `conduite.lireChaussee` ajoute
  `out.grele` à la chaussée portée (contrat `{eau, neige, abri}` de `chaussee.lire` **inchangé** —
  les 14 contrôles chaussee et le deepEqual de couverts-multiples passent sans retouche). Une seule
  lecture par voiture et par pas (test), 120 Hz. Le rendu n'appelle jamais la couverture.
- **La conduite module comme de l'eau granulaire** (`src/conduite.js`) :
  - adhérence : perte granulaire multiplicative par monte, `GRELE_PENTE = {slicks: .17, inter: .10,
    pluie: .13, neige: .06}` à couverture pleine, × (1 − neige) ; sans tapis le facteur vaut 1 et
    **chaque bit reste celui de p62** (test : coefficients historiques égaux bit pour bit). Un
    tapis de grêlons ne s'évacue pas comme l'eau liquide et ne rend aucun avantage aux montées qui
    aiment l'eau : inters (compromis des milieux) les mieux tenants, slicks qui glissent sur le
    résidu broyé, pluie qui s'enfonce dans les grains, neige hors de son élément. Le conseil pneu
    (`pneusConseilles`) suit : sec → slicks, grêle pleine → inter (test).
  - usure : la grêle broyée au contact est abrasive — la distance de roulage qui usure compte
    majorée de `greleUsure = 0.6` × couverture (rouler et recul, deux branches PhysX et non-PhysX).
    `src/usure-pneus.js` n'est pas à moi : pas de nouveau paramètre, la distance portée est la bonne.
- **Déterminisme** : aucune tirade ; même orage, même lectures (test : deux orages à graine égale,
  1200 lectures identiques, `Math.random` interdit pendant l'orage). La fonte-grêle → « mouille »
  du lot M2 n'est pas touchée (test de non-régression : `FONT_EAU .008`, `DELAI_FONTE 20 s`).

### Mesures avant/après (`sondes/sonde-grele.mjs`, sortie `resultats-grele.json`)

Freinage 100–0 km/h, tapis **gelé** (les variantes roulent sur le même dépôt — A/B propre) :

| variante | couverture au départ | décél. max (g) | distance (m) | usure |
|---|---|---|---|---|
| sec (référence) | 0 | 1.936 | 27.41 | .00047 |
| orage-sans (**p62** : la grêle ne fait que mouiller) | 0 | 1.544 | 27.35 | .00075 |
| orage-avec (**p63** : + eau granulaire, pluie .8 de l'orage) | .5516 | 1.442 | 27.28 | .00136 |
| tapis-secs-sans (**p62** : tapis au sol, route sèche) | 0 | 1.936 | 27.41 | .00047 |
| tapis-secs-avec (**p63** : même tapis, liaison posée) | .5516 | 1.814 | 27.31 | .00102 |

Lecture : `tapis-secs-sans` est **strictement identique à sec** — la preuve que en p62 la grêle au
sol sur du sec ne coûtait rien, et que mon chemin « pas de liaison » est inertiellement le p62.
L'effet direct isolé (sec → tapis-secs-avec) : **−6,3 % de décélération à couverture .55**,
−17 % à couverture pleine (= `GRELE_PENTE.slicks`) ; l'usure du même freinage double (×2,2) :
freiner sous grêle allonge la glisse, la glisse use au carré (`surcroitGlisse`). Sous orage complet,
la pluie (.8) domine déjà l'eau : la granulaire ajoute −6,6 % par-dessus — « la grêle complète la
pluie », exactement le réglage visé par les sondes grele-suite.

Virage à la limite (R ≈ 83 m, 120 km/h, chaussée mouillée, tapis épais au bord d'entrée,
`virageTapis`) : g latéral max **1.205 g (p62) → 1.169 g (p63, couverture .68)** : −3,0 %, la perte
granulaire se lit en g quand la caisse est à la limite. Virage à 25 m/s sous orage mobile
(`virageR83`) : les deux variantes à 0.507 g — à vitesse de séance le tapis est **mince**
(couverture moyenne .0019, limite n°2 du rapport grele-suite confirmée) : l'effet direct y est sous
le bruit, c'est honnête et consigné. Séance roulante 60 s : abrasion mesurée au freinage et en
vitesse douce ; à 25 m/s la différence d'usure avec/sans liaison est de l'ordre du couplage de
trajectoire (±0,4 %), consigné comme tel.

Déterminisme de la sonde : le freinage « tapis-secs-avec » rejoué rend les mêmes nombres
(`determinisme.identique: true`).

### Hooook `src/jeu.js` (pour le propriétaire du fichier — rien n'est posé par ce lot)

1. Liaison de l'état de grêle au moment où la séance le crée (vers la ligne 4445) :

```diff
      if (!S.grele) S.grele = creationTardive('grele', B.grele.creer(co.c, scene.decor));
+     if (S.grele) B.chaussee.lierGrele(S.grele);
```

2. Libération à la fermeture de séance (vers la ligne 778, côté `B.traces.liberer(session.fx)`) :

```diff
      if (session && session.fx) B.traces.liberer(session.fx);
+     B.chaussee.lierGrele(null);
```

(et la même ligne dans le `catch` de préparation vers la ligne 932, chemin d'erreur). La Route sans
fin : l'adoption du lot grele-suite remplace le masque **sans remplacer l'objet d'état** — la
liaison survit aux bascules d'elle-même. Tant que le hooook n'est pas posé : aucun changement
comportemental (liaison nulle = p62, priqué tableau ci-dessus).

## 2. Priorité 2 — L10 : vibreurs bombés et ondulés + contact du pneu en plusieurs points

### Ce qui a été fait

- **Profil réel sous les roues** (`src/chaussee.js`, `hauteurVibreur(c, s, d)`) : rampe couronnée
  (smoothstep : entrée sans genou au bord de chaussée, courbe qui culmine vers le haut de bande)
  multipliée par une **ondule dans le sens de la marche** — une onde par ~2,4 m, nombre **entier**
  d'ondes par tour (`round(longueur/2,4)`) pour rester continue au raccord de la boucle ; amplitude
  ±10 % de la hauteur (0,05 m), largeur de bande 1,2 m (mêmes bornes que le décor).
- **Le maillage dessiné n'a pas bougé** : la rampe droite du décor (hautVibreur .05, bande 1,2 m)
  est conservée triangle par triangle ; c'est la **suspension** qui lit le profil analytique à la
  place de la rampe (correction de la distance ressort sous la roue, normale du maillage gardée,
  l'ondulation agissant par la charge). Les 54 empreintes PhysX du décor sont intacts
  (`solides-physx-geometrie` 54/54, `solides-physx-transport` 5329 descripteurs identiques).
- **Patch de contact en trois points par roue** (`src/physique.js`, `suspensions`) : chaque roue
  sonde son empreinte au sol en trois points répartis sur ± 30 % de la largeur de la bande (axes
  fixes — déterminisme strict, aucune tirade). Le ressort de roue est réparti en trois (mêmes
  raideur et amortissement totaux) ; charge, **centre de pression** et **normale** fusionnés par
  moyenne pondérée des charges ; la sonde centrale garde le rôle historique (débattement, hauteur
  de forme, `hit` lu par les traces). Six points mesurés par essieu, resultant appliqué au centre
  de pression — c'est la mécanique réelle d'une empreinte.
- **Chemin non-PhysX** (`conduite.poserAttitude`) : la caisse suit le même profil
  (`hauteurVibreur`) au lieu de la rampe droite historique, mêmes bornes.
- `src/circuit.js` inchangé (les drapeaux `vibreur` existants suffisent) ; `src/contacts.js`
  inchangé (contacts voiture-voiture sans lien avec le patch).

### Mesures avant/après (`sondes/sonde-vibreur.mjs`)

Même rampe dessinée (maillage identique), deux lectures, **deux binaires** : l'arbre p63 et un clone
de `main` 237b8426 (`resultats-vibreur-p62.json`, `binaire.hauteurVibreur: false` le prouve).
Section mesurée [300, 380], roues droites, 30 m/s :

| binaire | variante | rugosité de charge (N) | charge moyenne (N) | hauteur caisse | points/roue | ms/pas |
|---|---|---|---|---|---|---|
| p62 (avant) | rampe-seule | 0.06 | 1725.9 | écart 1.0 mm | 1 | 0.113 |
| p62 (avant) | « bombé-ondulé » (drapeau posé, ignoré) | 0.06 | 1722.1 | écart 0.1 mm | 1 | 0.148 |
| p63 (après) | rampe-seule | 0.06 | 1725.3 | écart 1.0 mm | 3 | 0.210 |
| p63 (après) | bombé-ondulé | **157.1** | 1698.5 (−1.6 %) | écart **1.8 mm** | 3 | 0.187 |

Lecture : en p62, poser le drapeau ne changeait rien (la caisse ne sentait que la rampe droite —
rugosité 0.06 N) ; en p63, la courbe réelle et son ondulation se lisent dans la réaction des
suspensions (**rugosité 157 N**, ±200 N d'écart, mini 1072 N/maxi 2600 N) et dans la caisse
(1,8 mm de débattement vertical mesuré, versus 1.0 mm sur la même rampe lue sans profil). La charge
moyenne est conservée (−1,6 % : la courbe bombé remplace la rampe, pas la hauteur). Le patch seul
(rampe-seule en p63) n'ajoute **aucune** rugosité parasite (0.06 N) : il ne change que la manière
de lire le contact.

**Budget** : +0,04 à +0,07 ms par pas et par voiture (3 raycasts au lieu d'un, profil analytique
seulement sous vibreur). Une séance de douze voitures à 120 Hz : l'ordre de +0,6 ms par pas sur les
rayons de suspension, reste du pas PhysX inchangé. Le banc de déterminisme p63 (3 courses × 12
voitures × 18 s) est passé dans la limite de 300 s par processus avec marge (total < 90 s pour les
deux replays et la vérification).

### Tests

`verifications/physique-vibreur.test.mjs` (4 contrôles) : contrat du profil (zéro hors bande,
monotone, ±ondule, continu au raccord de la boucle, ondule mesurée dans la marche) ; patch sur plat
(12 points au sol, charge totale ≈ poids à 2 %, centre de pression au centre du patch, normale
verticale) ; A/B bombé/ondulé (rugosité > ×3, charge moyenne conservée, surface lue, **déterminisme
bits pour bits sur deux séances**) ; budget de pas mesuré (plafond 8 ms, mesure ~0,19 ms).

## 3. Priorité 3 — L4 piste vivante : NON FAIT

Honnêtement : non livré. Les priorités 1 et 2 (code, tests, sondes, deux binaires) et la chaîne du
témoin p63 ont consommé le lot ; L4 est à son tour un chantier néant (dépose par zone alimentée
depuis `src/traces.js`, gommes mortes hors trajectoire, adhérence par zone lue par la conduite)
qui **ouvrirait un nouveau comportement physique et imposerait de refaire le témoin p63** — le
poser par-dessus invaliderait la fixture créée ici. Ouvertures consignées :

- dépose : compteur de gomme par zone (s, d) Quantifié, alimenté aux pas où `usurePneus` compte
  de la sollicitation (les roues qui patinent déposent plus) ;
- lecture : `chaussee.lireZone(c, s, d)` même contrat que `lireGrele` (au pas, jamais par image),
  adhérence majorée par la gomme vivante de la trajectoire, minorée par les gommes mortes
  (déposées hors ligne) — les constantes se règlent par sondes comme `GRELE_PENTE` ;
- traces.js (à moi) expose déjà les bandes 512 et leur fraîcheur : la dépose peut lire les mêmes
  passages que le dessin, sans structure nouvelle ;
- le témoin : créer `determinisme-p64` (ou rouvrir p63 avant intégration — à trancher à l'intégration).

## 4. Témoin p63 (référence de déterminisme)

- `verifications/fixtures/determinisme-p63.json` — protocole identique aux référentiels natifs :
  vrai WASM PhysX 5.12.0, trois courses réelles (val-brule sec 12 voitures, port-sable pluie,
  baïkal neige), 18 s × 120 Hz chacune, SHA-256 par seconde de l'état complet (voitures, course,
  événements) **et** de la couche native (poses, vitesses, suspensions, contacts ordonnés).
- **Création** : `node verifications/determinisme-simulation.test.mjs --ecrire` dans un arbre
  intermédiaire où `src/jeu.js` porte `PHYSIQUE = 'p63'` — le banc exige que la physique du jeu
  corresponde à la fixture (garde-fou non relâché). Cet arbre est un clone de cette branche avec le
  seul bump d'un caractère ; **mon worktree ne contient pas ce bump** (PHYSIQUE y reste p62, la
  constante appartient à un agent parallèle cette vague). Deux processus indépendants : 54
  empreintes identiques ; fixture réécrite puis relue et comparée : verte.
- **Archive p62 intacte en histoire** : le helper contrôle son empreinte
  `413feb77…f44906` (inchangée), et la chaîne p14/p15/p16/p56…p62 est conservée par p63.
- `verifications/determinisme-simulation.test.mjs` et `helpers/determinisme-physx.mjs` reconnaissent
  p63 (liste native, chaîne d'archives, feu-moteur, placement de grille et départ de feu comme p62).
- **État de la branche** : sur ma branche, `determinisme-simulation` est **rouge par construction** —
  le banc compare le comportement (désormais p63) à la fixture que `src/jeu.js` désigne (p62).
  C'est voulu : la verte viendra avec le bump d'intégration (prouvée dans l'arbre intermédiaire :
  « ok déterminisme p63 : 3 cas PhysX réels, 54 empreintes, aucune fixture historique modifiée »).
  Divergence p62/p63 dès la seconde 1 sur les trois cas : le témoin capte bien le changement.

## 5. Intégration — consigne PHYSIQUE (à faire par l'intégrateur, pas par moi)

**L'intégration doit passer `PHYSIQUE` de `p62` à `p63` dans `src/jeu.js` (ligne 130) ; records et
fantômes repartent à zéro** (nouvelle conduite : adhérence grêle, vibreurs bombés/ondulés, patch de
contact — la règle d'or d'AGENTS.md). Poser en même temps les deux hooooks `lierGrele` de la section 1
pour que la grêle lise sa couverture en séance. Après bump : `node verifications/determinisme-simulation.test.mjs`
doit être vert sur la fixture p63 commitée ici.

## 6. Suites réellement lancées (ciblées, mandat) — toutes vertes

Nouvelles : `adherence-grele` (9), `physique-vibreur` (4), `determinisme-simulation` sur l'arbre
intermédiaire bumpé p63 (54 empreintes, deux processus indépendants).

Relancées sur ma branche : `chaussee` (14), `chaussee-preparation` (8), `chaussee-visuelle` (12),
`adherence-chaussee` (13), `conduite` (18), `conduite-criteres` (46/46), `contacts` (44/44),
`circuit`, `usure-pneus` (18), `usure-integration` (9), `usure-visuelle` (8), `grele` (8),
`grele-reglages` (8), `pneus` (10), `choix-pneus-integration` (15), `strategie-stands` (25),
`physique-voitures` (16), `physique-cycle-seances` (4), `physique-stands` (5), `recul-physx`,
`aspiration-physx`, `physx-circuits` (20/20 scénarios `reussi: true`), `physx-monde` (6),
`physx-stands` (17), `physx-cycle-vie` (2), `physx-degagement`, `physx-reseau` (12),
`physx-autorite-reseau` (2), `solides-physx-geometrie` (54), `solides-physx-transport` (5329
descripteurs identiques), `solides-physx-wasm` (28), `collisions-orientees` (17/17),
`glissiere-etats` (8), `glissiere-rebond`, `traces` (25).

La suite complète n'a pas été lancée (mandat : ciblées). Aucun build reconstruit : aucun artefact
commité. Pas de capture navigateur sur cet hôte (pas de Chrome sous charge) : la validation visuelle
(vibreur qui ondule sous la caisse, grêle qui coûte en séance) reste à faire au navigateur, hooooks posés.

## 7. Limites et ouvertures

1. **Témoin sur branche** : rouge par construction tant que `src/jeu.js` porte p62 (voir section 4).
2. **Grêle à vitesse de séance** : le tapis suit un disque de 42 m qui se déplace ; à 250 km/h la
   couverture reste mince (~0,002 en moyenne mesurée) — l'effet direct est réel mais faible en
   vitesse, franc à l'arrêt et en vitesse douce. Un tapis épais en course demanderait de repenser
   l'économie de dépôt (ouverture déjà consignée par grele-suite, hors périmètre).
3. **Couplage trajectoire/tapis** en orage mobile : la trajectoire change dès que la liaison est
   posée, donc les naissances divergent entre variantes — c'est le couplage réel, consigné ;
   les A/B propres passent par le tapis gelé.
4. **Norme du vibreur** : la correction porte la charge (ressort), pas la normale (celle du maillage
   dessiné est gardée) ; la pente analytique de l'ondulation (~1,3 % de pente latente) n'est pas
   projetée dans la direction de l'effort. Effet de second ordre sur une bande de 5 cm, consigné.
5. **(s, d) de la roue** approchés depuis le centre de gravité projeté plus les offsets du moyeu
   (pas de reprojection par sonde) : exact en traction/lever de cap courants, approximatif en pleine
   glisse — borné par la bande de 1,2 m, consigné.
6. **L4 piste vivante** : non fait (section 3), ouvertures détaillées.
7. **`pneusConseilles` en séance** : le conseil pneu se prend à la préparation (météo prévue) ; un
   tapis de grêle qui naît en course ne re-conseille pas les pneus (comportement existant conservé).
   L'IA et la stratégie de stands lisent `chaussee.lire` (sans grêle) : l'anticipation IA de la grêle
   est une ouverture (course.js n'est pas à moi).

## 8. Fichiers modifiés

- `src/chaussee.js` — liaison grêle, `couvertureGrele`, `lireGrele`, `SEUIL_COVERTURE`,
  `hauteurVibreur` et ses constantes ; contrat `lire/exposee/preparer` inchangé.
- `src/conduite.js` — `lireChaussee` porte `grele` ; `GRELE_PENTE` (adhérence par monte) ;
  `greleUsure` (abrasion, rouler et recul) ; `poserAttitude` suit le profil de vibreur.
- `src/physique.js` — patch de contact trois points par roue (ressort réparti, centre de pression,
  normale fusionnée), correction vibreur analytique sous la roue, champs de sondes par roue.
- `verifications/adherence-grele.test.mjs`, `verifications/physique-vibreur.test.mjs` (nouveaux).
- `verifications/determinisme-simulation.test.mjs`, `verifications/helpers/determinisme-physx.mjs`
  — p63 reconnu, chaîne d'archives p62 épinglée.
- `verifications/fixtures/determinisme-p63.json` (nouveau témoin).
- `docs/reprise/rapports/physique-p63-20261209/` — ce rapport, sondes et sorties.

`src/jeu.js`, `src/grele.js`, `src/course.js`, `src/decor.js`, `src/traces.js`, `src/circuit.js`,
`src/ferro/`, `tools/`, `construire.py` : inchangés (lecture seule pour ce lot).