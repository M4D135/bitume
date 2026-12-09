# Rapport — lot « bande grise de Marseille » (9 décembre 2026)

Branche `agent/marseille-grise-20261209`, base `main` 433c818f (physique p63 scellée, lot
`marseille-reel` fusionné — Marseille a ses vrais lieux). Agent parallèle sur un lot borné :
diagnostic puis correctif d'un artefact visuel, propriété de fichiers disjointe.

Mandat : « termine tout le backlog en toute autonomie » — lot de diagnostic + correctif de la
« bande grise en vue intérieure côté terre à s ≈ 860 », signalée par le lot marseille-reel comme
« artefact du moteur de terrain préexistant » (son RAPPORT §6), bissectée par lui « ni tuiles ni
objets du lot ».

## 1. Verdict en un paragraphe

L'artefact est reproduit à l'identique puis bissecté : la bande gris-bleu n'est **aucune surface
de terrain** — ni tuile non activée, ni jupe manquante, ni relief non couvert, ni nappe d'eau.
C'est **le fort Saint-Nicolas lui-même** (boîtes du lot V1, matière 23, posées au relevé
(−898 ; 567)) vu de son **face à l'ombre** depuis la pose intérieure côté terre : sous le moment
« jour » (soleil haut, derrière le fort pour ce regard), ces faces verticales ne reçoivent que
l'ambience, et l'albédo rose désaturé du calcaire y integrate en un gris-bleu froid uniforme,
sans strate ni lichen visibles à 108 m ; la silhouette du fort (≈ 79 m de large à 108 m, soit
≈ 70 % du cadre en champ 60) couvre exactement le corridor mi-distance que la base (ce5e6110)
montrait boisé, d'où la « bande » et sa « marche » (arêtes de silhouette entre sommet du corps de
garde et sommets des bastions). La donnée côté jeu est juste : la même pose au crépuscule rend la
pierre rose (capture 10). Le défaut est donc côté **moteur** (perte de teinte et de détail de
l'albédo de l'instance sur les faces à l'ombre) : **aucun correctif côté jeu n'est appliqué** —
celui qui aurait été testé (teinte saturée, changement de matière) n'est pas prouvé et masquerait
le défaut ; la capacité exacte est décrite au §6 pour un lot moteur ultérieur. Le lot
marseille-grise ne modifie **aucun fichier src/**.

## 2. Reproduction (poses et outil)

Outil : `tools/qualification/bande-grise-captures.mjs` — une session Chrome headless par coupe,
profil jetable, CDP, arrêt par PID du groupe (jamais par motif) ; `Page.captureScreenshot` n'a pas
détruit le périphérique sur cette machine, le repli par export de toile n'a pas eu lieu à
construire. Aucune mesure de performance ; les images jugent la géométrie et les teintes.

- `debug-fort-proche` : caméra `B.circuit.point(c, 860, −35, 7)`, cible (−898, 24, 567), champ 60 —
  reproduction de la pose de debug du lot marseille-reel ; capture `01` identique à
  `captures/debug/apres-fort-proche.jpg` du lot précédent (bande, marche au sommet).
- `fort-saint-nicolas` (champ 50, vue de référence du lot), `fort-gros-plan` (champ 12),
  `fort-trois-cents`, `fort-saint-jean`, `bande-gauche`, `bande-droite`.
- Vues en jeu à s ≈ 860 : `cockpit-760`, `cockpit-800`, `interieure-860` (vue intérieure) et
  `exterieure-860`, `poursuite-780` (vue extérieure), caméra du jeu posée sur la voiture.

## 3. Bissection (coupes à poses identiques, captures 01 à 10)

| Coupe | Patch dans la page avant `reference` | Observé | Conclusion |
|---|---|---|---|
| `intact` (01) | aucun | bande gris-bleu, marche au sommet | artefact reproduit |
| `sans-objets-lot` (02) | `marseilleDecor.poser` → {objets: [], marqueurs: []} | **bande disparue**, mi-distance boisée comme la base | la bande est un **objet du lot** |
| `sans-mer` (03) | nappes `surfaceType: 'eau'` filtrées | bande présente | la nappe d'eau est innocente |
| `sans-terrain` (04) | nappes `surfaceType: 'terrain'` filtrées | bande présente, dalles flottantes au-dessus de la mer | les dalles sont des objets, pas du terrain |
| `sans-foret` (05) | `ajouterArbre` neutralisé | bande présente | les arbres sont innocents |
| `sans-loin` (09, gros plan) | objets retirés du lot lointain (`ajouter(..., [], ...)`) | bande présente | c'est le lot **proche**, pas un proxy lointain |
| `fort-rouge` (06) | teinte des boîtes du fort → [1, 0, 0] | dalles en brique rouge | le canal couleur de l'instance est actif |
| `fort-mat22` (07) | matière 22 + même rose | dalles striées mais rosé perdu | la matière 22 perd aussi le rose sous cette lumière |
| `fort-rose-saturee` (08) | rose saturé [0.82, 0.55, 0.40] | dalles gris-mauve, slab toujours là | correctif côté jeu **non prouvé**, rejeté |
| `intact` au crépuscule (10) | aucun, moment `crepuscule` | **même géométrie, même teinte → pierre rose** | preuve que la lumière à l'ombre cause le gris |

Analyse numérique (sans navigateur) : `tools/qualification/bande-grise-analyse.mjs`
(`captures/analyse-rayon.txt`) dresse le profil du regard sur 0 → 4 000 m : tuiles de terrain
activées en continu (260 tuiles, maille 24 m, tuiles de 192 m), **aucun vide** dans le corridor,
la mer (134 tuiles de 512 m, niveau −0,35) innocente ; le regard reste au-dessus du sol jusqu'à
≈ 180–300 m puis rencontre la pente. `tools/qualification/bande-grise-objets.mjs`
(`captures/analyse-objets.txt`) projette les objets du lot dans le cadre : boîtes du fort à
t = 58–135 m, 10 à 31 % du demi-cadre de haut chacune, ensemble ≈ 70 % de la largeur en champ 60.

## 4. Chaîne de cause complète

1. Pose intérieure/libre côté terre à s ≈ 860 (`point(c, 860, −35, 7)`), regard vers le fort
   Saint-Nicolas à 108 m — pose de debug du lot marseille-reel.
2. Moment « jour » : soleil haut situé derrière le fort pour ce regard (les ombres portées des
   arbres du premier plan le confirment). Les faces du fort tournées vers la caméra sont à
   l'ombre : elles ne reçoivent que l'ambience, dominante bleue.
3. L'albédo du fort est un rose très désaturé ([0.80, 0.68, 0.57], chroma ≈ 0,23). Multiplié par
   une ambience froide, il integrate en un gris-bleu uniforme (dalle ≈ sRGB (125, 138, 153)) ; la
   recette « roche stratifiée + lichen » (matière 23) ne montre ni strate ni lichen sur ces faces
   à 108 m, alors que la matière 22 montre ses coulures (capture 07) et que les toitures (23) et
   les façades (13,2) éclairées gardent leur teinte (capture `marseille-panier` du lot V1).
4. La silhouette du fort — corps de garde losange 46 × 46 × 12 m tourné de 45°, quatre bastions,
   bas fort et queue d'hirondelle — fait ≈ 79 m de large à 108 m, soit ≈ 70 % du cadre en champ
   60, et ≈ 12 m de haut : elle couvre exactement le corridor mi-distance (pente boisée visible
   dans la base ce5e6110). La « marche » au sommet de la bande est la différence d'arête entre
   sommet du corps de garde (≈ 28–29 m) et sommets des bastions (≈ 25–26 m), pas une arête de
   tuile.
5. Rien à voir avec la grille de tuiles de 192 m, son activation, les jupes ou le relief : le
   corridor est couvert en continu (analyse-rayon.txt), la mer est innocente (coupe 03), le lot
   lointain est innocent (coupe 09), les arbres innocents (coupe 05). La bissection du lot
   marseille-reel (« ni tuiles ni objets du lot », « moteur de terrain préexistant ») est
   contredite par la coupe `sans-objets-lot` : sans les objets du lot, la bande disparaît.
6. En jeu, les vues avant (intérieure cockpit et extérieure poursuite) à s ≈ 860 ne montrent pas
   la bande (captures 11 à 14) : le fort est perpendiculaire à la piste ; l'artefact n'existe que
   dans le regard face au fort (pose de debug, views latérales au passage, rétroviseurs à l'angle
   étroit). Le lot marseille-reel appelait « vue intérieure » sa pose libre face au fort.

## 5. Correctif côté jeu : aucun, et pourquoi

- La cause prouvée n'est pas côté jeu : géométrie, position relevée, teinte et matière du lot V1
  sont justes (capture 10 : même pose au crépuscule = pierre rose).
- Leviers côté jeu testés et **rejetés faute de preuve** : rose saturé (08) ne rend qu'un
  gris-mauve, la dalle plate reste ; matière 22 (07) rend des coulures mais perd le rosé. Les
  poser serait un correctif non prouvé qui masque le défaut — le mandat préfère un artefact
  diagnostiqué avec preuve.
- Aucun fichier `src/` n'est modifié par ce lot (git : uniquement `tools/qualification/`,
  `verifications/`, `docs/`). `src/decor.js`, `src/jeu.js`, `src/circuit.js`, `src/ferro/`,
  `src/moteur/` sont intouchés ; aucun solide PhysX ajouté (p63 scellée ; suites
  `solides-physx-*` vertes, 54 + 28 contrôles).

## 6. Capacité exacte nécessaire au lot moteur ultérieur

Pour la maçonnerie hôte en matière 23 (« weatheredStone », famille 9, recette « roche stratifiée
+ lichen ») dans `src/ferro/` (référence verrouillée, à propager par le verrou) puis, le cas
échéant, `src/moteur/renderer.js` (marque « BITUME » + ligne `PROVENANCE.md`) :

1. faire en sorte que les strates et le lichen de la recette 23 restent lisibles à 100–150 m sur
   les faces verticales : aujourd'hui la face est uniformément grise à 108 m alors que la matière
   22 montre ses coulures à la même distance ;
2. préserver la teinte de l'albédo de l'instance sur les faces à l'ombre : rebond ambiant chaud
   venant du sol, ou ambience liée à l'albédo, afin qu'un albédo désaturé lise pierre rose à
   l'ombre comme au soleil ; à défaut, exposer au jeu une ambience minimale non bleutée pour les
   faces verticales.

Preuves hôte fournies : poses identiques, même géométrie, même teinte — à « jour » la face est
gris-bleu froid (01, 04, 09), à « crépuscule » elle est rose (10) ; teinte forcée au rouge : la
dalle devient rouge (06), le canal couleur est donc actif ; toitures 23 et façades 13,2 éclairées
gardent leur teinte (`captures/apres/marseille-panier.jpg` du lot marseille-reel). La branche
exacte du shader responsable de la lecture plate n'est pas établie par la seule lecture du code
(§8) : le lot moteur tranchera entre le mappage famille/recette et l'ambience des faces à
l'ombre.

## 7. Vérifications (suites ciblées, machine chargée, load average 17–19 pendant les mesures)

| Suite | Résultat réel |
|---|---|
| `verifications/marseille-bande-grise.test.mjs` (nouvelle) | verte en 0,7 s — corridor du regard sans vide sur 3 000 m, fort au relevé (≥ 8 objets mat 23, teintes roses r > g > b), déterminisme des boîtes, grille d'habillage 24 m |
| `marseille-lieux`, `marseille-et-stands`, `marseille-metadonnees`, `marseille-sources`, `marseille-voirie` | vertes (preuves du lot V1 intactes) |
| `vent-arbres-marseille` | verte — 313 platanes été/hiver, vent FERRO 0.3.52 |
| `cache-relief` (relief ciblée) | verte |
| `solides-physx-geometrie` / `-transport` / `-wasm` | vertes — 54 + 28 contrôles, empreintes PhysX inchangées (aucun solide ajouté) |
| `decor-allocation`, `nappes-decor`, `decor` | **rouges sous charge, seuils inchangés** : médianes 161,4 ms (decor-allocation, trois mesures 151,7/161,4/213,7) et 206,6 ms (nappes-decor, Val-Brûlé) > 150 ms ; une relance seule chacune suivant la règle : `decor` verte en relance (« forêt : 18 vérifications passées »), les deux autres encore rouges sous load 18–19. Même rouge documentée dès la base par le lot marseille-reel (152,5 ms sous load 16–19) ; ce lot ne modifie aucun src : aucune régression imputable ; seuils non assouplis |
| Budget décor Marseille (trois constructions, load 18–19) | médiane 708,2 ms (676,6 / 708,2 / 1273,9) — référence du lot marseille-reel : 437,4 ms sous load 16–19 et 313,4 ms sous charge retombée ; la mesure varie avec la charge machine ; aucun fichier src changé ici, budget structurellement inchangé ; relevé à froid à refaire machine au repos |

Captures avant/après à poses identiques : sans objet, faute de correctif côté jeu — les captures
01 à 14 documentent l'artefact, la bissection, les preuves et les vues en jeu ; les poses sont
strictement identiques entre coupes (même `point(c, s, d, h)`, même cible, même champ). Rendu
SwiftShader (aucun GPU matériel sur cet hôte) : aucune mesure de FPS revendiquée.

## 8. Limites (honnêteté totale)

- La branche exacte du shader qui produit la lecture plate de la matière 23 à l'ombre n'est pas
  établie par la seule lecture : le mappage lu dans `src/moteur/renderer.js` (vMaterial 23 →
  recette 3 → strates + lichen, teinte respectée) contredit le contrôle rouge (couleur active) et
  l'absence de strates observée ; deux mécanismes candidats restent (mappage famille/recette côté
  moteur, ambience des faces à l'ombre). Ce qui est prouvé : la surface est bien les boîtes du
  fort, son canal couleur est actif, sa teinte se perd à l'ombre, son détail recette est invisible
  à 108 m, et sa géométrie est juste (crépuscule).
- La conclusion de bissection du lot marseille-reel (§6) est corrigée ici ; ses captures
  `captures/debug/` restent comme histoire (avant, après, bisect-c, aérien) : sa coupe « objets du
  lot » n'avait visiblement pas retiré les boîtes du fort.
- Les vues avant en jeu (cockpit, poursuite) à s ≈ 860 ne montrent pas l'artefact (captures 11 à
  14) : le « bande grise en vue intérieure » du lot marseille-reel était sa pose libre face au
  fort. Aucun impact course réel constaté dans ces deux vues.
- Machine très chargée (load 17–19) pendant toutes les mesures de ce lot : les rouges de budget
  décor sont des rouges de charge, pas de code ; aucune mesure matérielle de FPS possible ici.
- La coupe `sans-foret` neutralise les arbres posés par le lot (`ajouterArbre`) ; les arbres
  génériques du décor ne sont pas coupés — inutile à la cause (bande présente), dit pour
  exhaustivité.

## 9. Hookie

**Aucun.** Aucun module nouveau, aucun fichier partagé modifié (`construire.py`, `src/decor.js`,
`src/jeu.js`, `src/ferro/`, `src/moteur/` intacts). Si le lot moteur ultérieur veut un témoin
hôte : `verifications/marseille-bande-grise.test.mjs` fixe le corridor du regard, l'état des
boîtes du fort (teintes, positions, déterminisme) et la grille d'habillage — il passera dès que
la capacité du §6 sera implémentée côté moteur sans changer ce test.

## 10. Fichiers du lot

- `tools/qualification/bande-grise-analyse.mjs` (nouveau) : profil numérique du regard et carte
  du corridor (tuiles/mer/vide).
- `tools/qualification/bande-grise-objets.mjs` (nouveau) : projection des objets du lot dans le
  cadre de la pose de debug.
- `tools/qualification/bande-grise-captures.mjs` (nouveau) : captures headless avec coupes de
  bissection et options `--coupe`, `--pose`, `--moment`, `--vue`.
- `verifications/marseille-bande-grise.test.mjs` (nouvelle) : témoin du diagnostic.
- `docs/reprise/rapports/marseille-grise-20261209/` : ce rapport, `captures/` (01 à 14,
  analyses texte, journaux de suites dans `captures/suites/`).
- Aucun artefact de build commité : `dist/bitume.html`, `SIZE.json` et `VERSION.json` restaurés à
  l'état de la base avant le commit (la page a été construite localement pour les captures,
  version 0.2.454, sha256 `d66326d533db0c64`).