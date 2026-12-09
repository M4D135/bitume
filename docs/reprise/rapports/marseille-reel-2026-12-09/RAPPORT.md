# Rapport — lot V1 « Marseille d'après les vrais lieux » (9 décembre 2026)

Branche `agent/marseille-reel-20261209`, base `main` ce5e6110 (runtime 0.2.451 en production).
Agent parallèle sur un lot borné ; les autres fichiers du dépôt sont en lecture seule.

Demande de David (Méga-liste du 29 novembre, ligne 12 du tableau d'ordre de travail) :
« la map marseille on peut enorment mieux faire avec google map streetview etc pour voir les lieux , là rien à voir.. »

## 1. Méthode

1. **Recherche web** (9 décembre 2026) : chaque lieu de la liste du lot a été relevé sur une
   source citée dans `SOURCES.md` (Wikipédia FR, office de tourisme) — silhouette, cotes,
   matériaux, teintes, position relative.
2. **Confrontation avec la carte source** : le tracé de la Spéciale Marseille sort de
   `docs/references/marseille-2026/coeur.json` (OSM/ODbL via le projet emprise), dans le même
   repère métrique que le circuit (x Est, z Sud, origine 43,2962 N / 5,3734 E). Ce fichier donne
   les positions exactes de 119 repères et 10 repères lointains, et 5 274 emprises bâties avec
   hauteur pour 1 080 d'entre elles. Les emprises de la rangée du quai nord (46 retenues) et du
   Panier (56 retenues, tirage régulier pour couvrir les trois buttes) sont embarquées en
   constantes relevées dans `src/marseille-decor.js` — aucun appel réseau pendant la partie, aucun
   fichier image, tout le reste est calculé par le code.
3. **Implémentation** : tout tient dans `src/marseille-decor.js` (module déjà dans `MODULES` de
   `construire.py`) : champ de hauteur `_H` (rive nord, buttes, promontoire élargi, éperon de La
   Joute, plateau du Vélodrome, butte des Cinq-Avenues), activation de tuiles pour les zones
   nouvelles, et lots d'objets dans `poser()`. **Aucun module nouveau n'a été créé** : aucun
   hookie dans `construire.py` n'est nécessaire (voir §7). Aucun solide PhysX ajouté (p62 scellée) :
   tout le décor du lot est hors collisions, comme les soutènements.

## 2. Écarts relevés (« là rien à voir ») et corrections

| Lieux | État avant le lot | Réalité relevée (source) | Correction |
|---|---|---|---|
| Rive nord du Vieux-Port | rien : l'eau seule jusqu'à l'horizon au nord de la piste | quai du Port, rangée continue d'immeubles, hôtel de ville, buttes du Panier, Joliette moderne (Wikipédia « Vieux-Port », « Le Panier », « La Joliette ») | bande terrestre en coordonnées monde (z ≤ +20) + mur de quai + 46 emprises relevées + hôtel de ville + 3 buttes gaussiennes + 6 barres Joliette |
| MuCEM | absent | parallélépipède 72 m × 18 m, résille de béton clair, rampes extérieures, passerelle de 130 m sur la darse (Wikipédia MuCEM) | corps sombre + résille (40 montants, 12 linteaux, 4 faces) + 10 segments de rampes + passerelle, position relevée (-1004 ; -59) |
| Fort Saint-Nicolas | boîte 56 × 13 × 24 + deux cylindres, côté mer à s = 960 | losange à quatre bastions, bas fort, queue d'hirondelle, chapelle ; calcaire rose de La Couronne ; position réelle (-898 ; 567), côté terre à s ≈ 800 (Wikipédia fort Saint-Nicolas) | losange + 4 bastions + bas fort + queue d'hirondelle + chapelle coiffée, teinte rose de La Couronne, à la position réelle |
| Fort Saint-Jean + tour du Roi René | absent | éperon au bord de la passe, calcaire rose, tour du Roi René (Wikipédia fort Saint-Jean) | éperon dédié dans `_H` (7,5 m, garde absD) + trace bastionnée + tour carrée 11 × 22 m, position (-856 ; 167) |
| Palais du Pharo | boîte 42 × 11 × 16 à s = 1160, d = +44 | corps central à mansarte + deux ailes-abris du mistral + terrasse vers la passe ; position réelle (-1222 ; 226) (Wikipédia Pharo) | promontoire élargi dans `_H` (plateau à yRoute − 2,2 m, raccord fond marin 280-420 m) + corps central/pavillon/ailes/terrasse à la position réelle |
| Ombrière | canopy 28 × 13 m posé en eau à s = 24, d = +20 | 22 × 48 m (1 000 m²) à 6 m, 120 panneaux d'inox, huit pilotis ; position réelle (60 ; 173), coin terrestre à l'est du bassin (Wikipédia ombrière) | quai de la Fraternité dédié dans `_H` + canopy 48 × 22 m à 6 m sur huit pilotis à la position réelle |
| Le Panier | absent | trois buttes (Saint-Laurent, Moulins, Carmes), ruelles, clocher des Accoules seul vestige, NDAAccoules du XIXe (Wikipédia Le Panier) | 56 emprises relevées en terrasses sur les buttes + clocher 18 m + église à dôme aux positions relevées |
| Hôtel de ville | absent | 1653-1673, deux ailes à frontons, balcon central (Wikipédia hôtel de ville) | corps 56 × 20 m + deux frontons + balcon + toit, position (-276 ; -90) |
| Stade Vélodrome | absent | ovalaire 67 394 places, toit rétabli en 2016 (Wikipédia Vélodrome) | ovalaire 214 × 160 m : 28 segments de façade béton + bandeau de verre + voilerie de toit claire + gradins sombres + place + 8 immeubles du quartier ; plateau dédié à 6,5 m dans `_H` ; position compressée documentée (§4) |
| Cinq-Avenues / cours Julien | absent | pastels du « Delhi » sur la butte ; position réelle (804 ; 297) (Wikipédia Cours Julien) | butte dédiée (+16 m, gaussienne σ 210) + tuiles activées + place + 7 immeubles pastels en couronne |
| Notre-Dame de la Garde | clocher 6 assises (~31 m), statue abstraite de 12 m | clocher carré 41 m, tourelle-piédestal 12,5 m, statue 11,2 m cuivre doré (Vierge à l'Enfant au bouquet), assises sombres justifiées par la pierre verte florentine (Wikipédia NDG) | 8 assises de 5,125 m (41 m) + tourelle 12,5 m + statue figurée 11,2 m (robe, épaules, tête, Enfant, bras-bouquet) |
| Statue de David | statue 5,8 m sur piédestal monumental (~12,7 m au total) | copie du David de Michel-Ange, 4 m, socle bas, rond-point 1949 (Wikipédia/tourisme) | statue ~4,2 m sur socle bas 3,6 × 1,6 m ; esplanade et bassin conservés |
| Sainte-Croix | absent | aucun lieu dit « Sainte-Croix » le long du parcours : les homonymes (mont et chapelle, 310-319 m, Saint-Tronc) sont à ~6 km au nord | **rien ajouté** — point à confirmer avec David (§4) |

## 3. Ce qui est conservé (preuves qualifiées)

- Vent hiérarchique des branches (FERRO 0.3.52, 0.2.409) et alignement de platanes du Prado :
  `verifications/vent-arbres-marseille.test.mjs` vert — **313 platanes** été/hiver, même pied exact,
  écorce claire provençale, ramure nue hivernale. Le lot n'a volontairement **aucun couloir
  d'arbres** vers le Vélodrome : les obstruants de cette vue sont des arbres de l'alignement
  qualifié, les rogné aurait régressé la preuve 0.2.409 (voir §6).
- Terrains dédiés et chaussée : `marseille-et-stands.test.mjs` vert (5 contrôles) dont « 0 bosse
  terrain sur chaussée » sur les 1 499 points du tracé et la crique creusée sous le viaduc ;
  `solides-physx-*` vert (54 contrôles, transport et WASM) : p62 intacte, aucun solide ajouté.
- Marqueurs : 4 marqueurs Marseille inchangés (contrôle du lot 15 conservé).

## 4. Positions documentées (stylisation assumée)

- **Stade Vélodrome** : position réelle (1823 ; 2935) à 2 km de l'arrivée, hors tuiles du terrain ;
  implanté compressé côté terre de la Promenade à (450 ; 3520), sur plateau dédié, visible de
  l'arrivée et de la Promenade. L'axe long east-west et la cote (~30 m) sont des estimations
  d'après les photos aériennes ; la capacité et le toit sont relevés.
- **Cinq-Avenues / cours Julien** : position réelle (804 ; 297) conservée (derrière le départ,
  visible des rétroviseurs et de la vue libre) ; butte modeste (+16 m) faute de MNT dans le cœur
  (cœur plat, fiche 15) ; tuiles activées (`nx 3..5, nz 0..2`).
- **La Joliette** : position réelle (bassin de la Joliette) hors carte ; rangée de 6 barres
  modernes compressée au nord du Panier (z −420..−540), teintes blanc/gris du centre d'affaires.
- **Sainte-Croix** : non situé le long du parcours (voir SOURCES.md) ; rien ajouté, à trancher
  avec David (un lot séparé pourrait poser la colline et la chapelle de Saint-Tronc en décor
  lointain si David le demande).
- **Buttes du Panier** : gaussiennes synthétiques (+18/+26/+22 m, σ 160/200/220) — le cœur OSM
  est plat (pas de MNT), le relief suit la fiche 15 (relief synthétique cohérent).
- **MuCEM** : la résille réelle est plus fine ; approximatée par montants tous les 8 m et
  linteaux tous les 5 m (40 + 12 objets) — silhouette lisible à 500 m, budget borné.

## 5. Preuves

### Suites ciblées (9 décembre 2026, Spark, load 8-19 pendant la mesure)

| Suite | Résultat |
|---|---|
| `verifications/marseille-lieux.test.mjs` (nouvelle, lot V1) | verte — rive nord, buttes, forts, Pharo, MuCEM, ombrière, Panier, clocher, Joliette, Vélodrome, Cinq-Avenues, NDG au relevé, David à 4 m, 0 bosse chaussée, déterminisme, budget |
| `verifications/marseille-et-stands.test.mjs` | verte — ALL 5 (tracé OSM, décor, 0 intrusion route, PhysX 4 appuis + traversée du viaduc) |
| `verifications/vent-arbres-marseille.test.mjs` | verte — 313 platanes, vent FERRO 0.3.52 |
| `verifications/marseille-metadonnees.test.mjs`, `marseille-sources.test.mjs`, `marseille-voirie.test.mjs` | vertes (données documentaires intactes) |
| `verifications/decor-identite.test.mjs`, `decor-obstacles.test.mjs` | vertes |
| `verifications/solides-physx-geometrie.test.mjs`, `solides-physx-transport.test.mjs`, `solides-physx-wasm.test.mjs` | vertes (exit 0 ; 54 et 28 contrôles ; empreintes PhysX inchangées, décor hors collisions) |
| `verifications/decor.test.mjs`, `decor-allocation.test.mjs`, `nappes-decor.test.mjs` | **rouges sous charge, dès la base** (médiane 152,5 ms > 150 ms mesurée avant toute modification, load 16-19) ; ces trois suites construisent val-brule/port-sable/haut-col/route-des-cimes, qui n'appellent aucun code de ce lot (`marseilleDecor.terrain/poser` rentrent null hors circuit `marseille`) — instabilité préexistante documentée au REPRISE (lot T4), seuils non assouplis |

### Budget décor (médiane de trois constructions, `qualite: high`, organique)

- Avant le lot (base ce5e6110, même machine, même charge) : **437,4 ms** (434,2 / 437,4 / 543,4).
- Après le lot : **447,4 ms** (relevé final, charge retombée : 313,4 ms) ; premier relevé après
  corrections : 494,1 ms sous load 16-19. Plafond de non-régression posé par la suite du lot : 700 ms.
- Objets : 19 963 → 21 885 ; nappes : 373 → 425 (tuiles de la rive nord et des Cinq-Avenues).
- Le seuil historique de 150 ms vise les quatre circuits de `decor-allocation`/`nappes-decor` ;
  Marseille n'y figure pas et son budget historique (437 ms) est conservé comme référence du lot.

### Captures avant/après (poses identiques)

`captures-marseille-lieux.mjs` (même pattern que `tools/lieux-captures.mjs` : une session Chrome
headless, profil jetable, CDP, arrêt par PID du groupe, jamais par motif ; aucune mesure de
performance) ; `BITUME_JEU.reference` sur le circuit marseille, `BITUME_JEU.avancer(1.5, true)`,
neuf vues fixes en coordonnées monde. Dossier `captures/avant/` (base ce5e6110 rebuildée) et
`captures/apres/` (code final du lot, sha256 du build `1fc991b8642e8f91`, identique aux deux
passages) :

- `port-panorama` (s 250) : avant, eau seule au nord ; après, rangée du quai + ville + buttes.
- `mucem-forts` (s 760) : avant, rien ; après, MuCEM à résille, fort Saint-Jean, tour du Roi René, darse et passerelle.
- `fort-saint-nicolas` (s 860, côté terre) : avant, colline nue ; après, fort losange rose à la position réelle.
- `pharo` (s 1150) : avant, rien ; après, palais à ailes et mansarte sur le promontoire élargi.
- `ndg` (s 3600) : avant/après, basilique au sommet (clocher allongé au relevé après).
- `velodrome-arrivee` (s 5900) : avant, rien ; après, ovalaire + quartier (bandeau au-dessus des arbres, voir §6).
- `cours-julien` (s 60) : avant, rien ; après, couronne de pastels sur la butte.
- `panier` (s 250) : avant, eau seule ; après, rive nord peuplée.
- `david` (s 5870) : avant, statue monumentale 5,8 m ; après, David réel de 4 m sur socle bas.

Rendu SwiftShader (aucun GPU matériel sur cette machine) : aucune mesure de FPS revendiquée ;
les images servent à juger la géométrie et les teintes, pas la cadence.

## 6. Limites et artefacts connus (honnêteté totale)

- **Bande grise en vue intérieure** : depuis le côté terre à s ≈ 860 (pose de debug
  `debug-fort-proche`), une bande gris-bleu apparaît au-dessus des collines mi-distance.
  Bissection faite : ni l'activation des tuiles (désactivée : la bande reste), ni les objets du
  lot dans ce corridor ; surface plane au-delà de la limite d'activation des tuiles de terrain
  (tuiles de 192 m, marche visible au sommet de la bande) avec nappe d'eau au-dessous — artefact
  du moteur de terrain préexistant, rendu visible par la pose de debug du lot. Les neuf vues de
  référence du lot ne le montrent pas (sauf `fort-saint-nicolas`, où il reste derrière le fort).
  À reprendre dans un lot terrain distinct (bornes d'activation ou raccord des bords de tuiles) ;
  aucun solide ni PhysX concerné. Preuves de la bissection dans `captures/debug/`
  (`avant-fort-proche.jpg` base sans bande, `apres-fort-proche.jpg` avec bande,
  `bisect-c-fort-proche.jpg` activation des tuiles désactivée : bande toujours là,
  `apres-aerien.jpg` vue aérienne du même lieu).
- **Vélodrome depuis l'arrivée** : l'enceinte se lit en bandeau clair au-dessus de la rangée
  d'arbres de la Promenade (arbres à 19-136 m de l'axe, ovalaire à ~490 m). Un couloir d'arbres
  a été essayé puis **retiré** : les obstruants sont des platanes de l'alignement qualifié 0.2.409
  (288 platanes au lieu de 313) — régression de preuve refusée par le mandat. Amélioration
  possible dans un lot séparé (réglage de l'alignement côté terre uniquement, à valider).
- **Cinq-Avenues** : position réelle mais derrière le départ (le sens de course ne la longe pas) ;
  visible des rétroviseurs, de la vue libre et du survol, pas de la course elle-même.
- **Sainte-Croix** : rien ajouté (lieu non situé le long du parcours) — en attente de David.
- **MuCEM, résille** : approximation orthogonal 8 m / 5 m (résille réelle plus fine et diagonale
  par endroits) ; **buttes** : synthétiques (cœur OSM plat) ; **emprises embarquées** : 46 + 56
  tirages réguliers des 102 + 893 emprises de la zone (coverage, pas exhaustivité).
- **Charge machine** : les rouges `decor*`/`nappes-decor` sont préexistantes sous load (mesure
  base 152,5 ms > 150 ms avant toute modification) ; relance seule faite deux fois, seuils
  inchangés, aucune suite du lot relancée pour contourner.

## 7. Hookie

**Aucun.** Tout le lot tient dans `src/marseille-decor.js`, déjà dans `MODULES` de
`construire.py` ; aucun fichier partagé (`src/decor.js`, `src/circuit.js`, `src/jeu.js`,
`src/batiments.js`, `src/forets*`, `src/ferro/`, `src/meteo.js`, `tools/`, `construire.py`)
n'a été modifié. Si un jour le lot veut son module dédié `src/marseille-lieux.js`, le hookie
serait : ajouter `'marseille-lieux.js'` après `'marseille-decor.js'` dans `MODULES` de
`construire.py` — non fait, non nécessaire.

## 8. Fichiers du lot

- `src/marseille-decor.js` (+394 / −59) : rive nord, buttes, promontoire, éperon, plateaux,
  tuiles, lots d'objets relevés, NDG et David au relevé, palettes.
- `verifications/marseille-lieux.test.mjs` (nouvelle) : contrôles du lot.
- `docs/reprise/rapports/marseille-reel-2026-12-09/` : ce rapport, `SOURCES.md`,
  `captures-marseille-lieux.mjs`, `captures/avant/` et `captures/apres/` (9 vues × 2, poses
  identiques) et `captures.json` de chaque passage.
- Aucun artefact de build commité (`dist/`, `SIZE.json`, `VERSION.json` restaurés à l'état de la base).