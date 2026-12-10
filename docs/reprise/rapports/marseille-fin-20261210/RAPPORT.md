# Rapport — lot marseille-fin « terminer Marseille » (10 décembre 2026)

Branche `agent/marseille-fin-20261210`, base `main` 6def5938 (runtime 0.2.455 en production,
physique p64 scellée). Agent parallèle sur un lot borné ; propriété de fichiers disjointe.

Mandat de David du 10 décembre : « oui termine bien marseille ». Le lot V1
(`marseille-reel-2026-12-09`, fusionné dans la 0.2.453/0.2.455) laissait deux points ouverts :
Sainte-Croix (non situé le long du parcours — à trancher) et la bande grise du fort
Saint-Nicolas (diagnostiquée le 9 décembre : fort à l'ombre, matière 23 — capacité FERRO, lot
moteur distinct, interdiction de toucher le fort ni sa matière).

## 1. Verdict en un paragraphe

Enquête web fondée (six familles de sources : Nominatim/OSM bornée à toute l'agglomération,
DuckDuckGo, Wikipédia, base Mérimée/POP, sites marseille-tourisme et marseille.fr, données
locales OSM/BDTOT/EMPRISE du dépôt) : **aucun lieu réel nommé « Sainte-Croix » — église, lieu-dit,
boulevard ou fortification — ne borde le parcours de la Spéciale Marseille**. Les cinq entités
OSM de ce nom dans l'agglomération sont à 4,6–16,4 km (mont viewpoint de 319 m près de
Saint-Tronc/Les Prud'hommes 10e, ensemble HLM et chemin à Saint-Loup, avenue à Cassis, rue à
Cabriès) ; aucune chapelle n'existe au mont (OSM, web, Mérimée) ; la description du lot V1
(« chapelle », « 6 km au nord », « 13500 ») est corrigée ici. Le point est **clos par absence
documentée ; rien n'est placé** — une absence prouvée est une fin propre, une fabrication ne
l'est pas. La revue de complétude du lot V1 (« là rien à voir ») ne relève aucun « à faire »
côté jeu restant, sinon des assises : l'audit d'ancrage (nouvelle suite
`verifications/marseille-ancrages.test.mjs`) a mesuré **sept flottaisons préexistantes** dans
`src/marseille-decor.js` (hôtel de ville −4,05 m, barre Joliette 4 −0,50 m, NDAAccoules −0,54 m,
Pharo −0,49 m, clocher des Accoules −0,37 m, place des Cinq-Avenues −0,10 m, trois pilotis de
l'ombrière jusqu'à −2,97 m) ; toutes sont corrigées au minimum du sol sous l'empreinte
(convention bâtiment du dépôt −2,6 m, Joliette −3 m, pilotis −0,6 m à leur pied) — après : 0
flottaison sur 26 repères audités. Le fort Saint-Nicolas est **mesuré (−2,47 m d'arête au nord)
et laissé tel quel** : hors périmètre du mandat (lot moteur). La bande grise n'est ni aggravée
ni masquée : captures à poses identiques identiques au bit près sur sa zone (écart 0,001/255),
suite `marseille-bande-grise` verte, aucun fichier du fort modifié. Aucun solide PhysX ajouté
(p64 scellée, 54 empreintes inchangées), aucun asset, aucun réseau, déterminisme mulberry32
conservé, effectif d'objets inchangé (21 885).

## 2. Sainte-Croix — enquête et verdict (détail dans SOURCES.md)

La citation qui a ouvert le lot V1 : « la map marseille on peut enormément mieux faire avec
google map streetview etc pour voir les lieux , là rien à voir.. ». Le nom « Sainte-Croix »
n'apparaît dans aucune demande littérale de David au dépôt ; il entre dans le rapport V1 comme
lieu à situer. Enquête du 10 décembre 2026 (SOURCES.md, requêtes et OSM ID cités) :

1. **OpenStreetMap / Nominatim** — recherche bornée au rectangle 5,20–5,55 E / 43,15–43,45 N
   (tout le corridor élargi et l'agglomération) : cinq entités nommées « Sainte-Croix », toutes
   hors corridor (tableau SOURCES.md) ; recherche « chapelle » autour du mont Sainte-Croix :
   0 résultat ; reverse géocodages de contrôle du repère métrique au mètre (NDG, MuCEM, fort
   Saint-Nicolas, Saint-Victor) avant toute conversion.
2. **DuckDuckGo** — le mont Sainte-Croix est un pic/viewpoint de 319 m près des quartiers
   Les Prud'hommes et Saint-Tronc (AllTrails, Mapcarta), promenade de 3 km au départ de
   Saint-Tronc (Decathlon Outdoor) ; aucune chapelle marseillaise de ce nom ; aucune toponymie
   historique (« rue disparue », cadastre, calvaire) le long du corridor.
3. **Wikipédia FR** — aucun article d'église ou chapelle marseillaise « Sainte-Croix » ;
   « Chapelle de la Sainte-Croix » = Turku (Finlande).
4. **POP / base Mérimée** — aucune notice marseillaise de ce nom.
5. **marseille-tourisme.fr, marseille.fr** — aucun résultat « Sainte-Croix ».
6. **Données locales du parcours** — `coeur.json` (119 repères + 10 lointains + 1 177 rues +
   5 274 emprises), `emprise-marseille.js` (EMPRISE 0,6,8), BDTOPO `bdtopo-quais` : aucun
   « Sainte-Croix » ; seule « Rue de la Croix » (Saint-Victor, à 153 m du tracé en s ≈ 260) —
   une voie, pas un lieu dit, jamais dessinée comme objet par ce décor, et nommée autrement.

Distances mesurées contre la polyligne jouée (1 499 points, pas 4 m) : mont 5 207 m ; HLM
4 675 m ; chemin 5 666 m ; avenue de Cassis 14 702 m ; rue de Cabriès 16 424 m ; quartier
Saint-Tronc 4 019–4 518 m. **Verdict : absence réelle et documentée ; point clos ; rien placé.**
Corrections au relevé V1 consignées dans SOURCES.md (chapelle retirée ; direction est et non
nord ; code postal 13010 et non 13500).

## 3. Revue de complétude du lot V1 (« là rien à voir »)

Tableau §2 du rapport V1 (douze lieux) : les onze corrections y sont livrées et vérifiées par
`marseille-lieux` (vert, 21 885 objets, avant comme après ce lot) ; la douzième ligne
(Sainte-Croix) est close par l'enquête §2. Sections §4 (stylisations assumées) et §6 (limites)
du rapport V1, relues une à une :

| Point du rapport V1 | État à ce lot |
|---|---|
| Vélodrome compressé côté terre (position réelle hors tuiles) | documenté, assumé — rien à faire |
| Cinq-Avenues derrière le départ (visible des rétroviseurs/vue libre) | documenté, assumé — rien à faire |
| Joliette rangée compressée au nord du Panier | documenté, assumé — ancrages corrigés ce lot (§4) |
| Buttes du Panier synthétiques (cœur OSM plat, fiche 15) | documenté, assumé |
| Résille MuCEM approximée 8/5 m | documenté, assumé |
| Bande grise s ≈ 860 | lot moteur distinct (marseille-grise §6) — hors périmètre ; voir §5 |
| Vélodrome en bandeau au-dessus des arbres de la Promenade | couloir d'arbres essayé puis retiré par V1 (régression de la preuve qualifiée 0.2.409 : 288 platanes au lieu de 313) — laissée tel quel ; ce lot ne y touche pas |
| Sainte-Croix | clos par absence documentée (§2) |

Aucun autre « à faire » côté jeu n'existe dans les rapports marseille-reel, marseille-grise,
MEGA-LISTE (ligne 12 du tableau d'ordre de travail) ni REPRISE (point 2 « à trancher »). Le
seul travail de fond restant dans les fichiers de ce lot était les assises (§4).

## 4. Ancrages — mesures avant/après (audit `audit-ancrages.mjs`, suite `marseille-ancrages.test.mjs`)

Critère : pas de flottaison — enfouissement = min(sol sous l'empreinte, 9 sondes : 4 coins,
4 milieux d'arête, centre) − bas de l'objet, ≥ 0 partout. Conventions du dépôt reprises :
bâtiments min des coins −2,6 m (`batimentDonne`), rangée Joliette −3 m (sa convention V1),
pilotisélards −0,6 m à leur propre pied. Le fort Saint-Nicolas est mesuré et **exclu de
correctif** (mandat). Mesures complètes : `mesures/audit-avant.txt` et `mesures/audit-apres.txt`
(même script, même run ; avant : 7 flottaisons hors fort, après : 0).

| Repère | Avant (enfouissement) | Après | Correction |
|---|---|---|---|
| hôtel de ville (56 × 22) | −4,05 m (face sud flottante sur la pente) | +2,60 m | assise au min des coins −2,6 m |
| clocher des Accoules (8,5 × 8,5) | −0,37 m | +2,60 m | idem |
| Notre-Dame-des-Accoules (nef 20 × 13) | −0,54 m | +2,60 m | idem |
| palais du Pharo (corps central 44 × 18) | −0,49 m | +2,60 m | idem (tout le complexe suit py) |
| rangée Joliette (6 barres) | barre 4 : −0,50 m ; autres ancrées | +3,00 m partout | jy au min des coins −3 m |
| place des Cinq-Avenues (34 × 34) | −0,10 m | +0,40 m | dalle étendue 0,5 m sous le sol, haut affleurant inchangé |
| ombrière — 8 pilotis | 3 pieds flottants, pire −2,97 m | 0 flottant, tous ≥ 0,55 m | chaque pilotis descend à son pied −0,6 m ; plafond reste à 6 m (cote réelle) |
| MuCEM, fort Saint-Jean, place du Vélodrome, NDG, esplanade du David, quartier du Vélodrome (8 immeubles), 5 barres Joliette restantes | ancrés (0,00 à +7,36 m) | inchangés | rien à faire |
| fort Saint-Nicolas (losange 46 × 46) | −2,47 m (arête nord, face au chenal) | −2,47 m | **hors périmètre** (lot moteur marseille-grise) — mesuré, consigné, non corrigé |

Aucun objet ajouté ni retiré (effectif 21 885 avant/après), aucune tuile ni terrain modifié,
aucun solide PhysX ajouté (`solides-physx-geometrie` : 54 contrôles, empreintes identiques),
déterminisme vérifié (deux constructions, mêmes assises).

## 5. Bande grise du fort Saint-Nicolas — hors périmètre, vérifiée non aggravée

- Aucun fichier du fort ni de la matière 23 modifié par ce lot (diff : seul
  `src/marseille-decor.js`, et les blocs du fort n'y sont pas touchés — l'audit les retrouve à
  l'identique : bas 18,07 m, teintes roses, losange tourné 45°).
- Capture de sa zone de référence (`fort-saint-nicolas`, s 860, d −35, pose V1) à poses
  identiques avant/après : écart moyen 0,001/255, 0,003 % de pixels > 8 — la bande (fort à
  l'ombre, défaut moteur) est **identique**, ni aggravée ni masquée ; elle reste visible sur la
  capture après (`captures/apres/marseille-fort-saint-nicolas.png`).
- `verifications/marseille-bande-grise.test.mjs` vert après correctifs : corridor du regard
  sans vide, boîtes du fort au relevé (≥ 8 objets matière 23, teintes roses r > g > b, y entre
  14 et 32 m), déterminisme — le témoin du lot moteur passe sans changement.
- L'arête flottante mesurée au nord du fort (−2,47 m) est consignée pour le lot moteur ; elle
  n'a aucun lien avec la perte de teinte à l'ombre (géométrie et teinte justes au crépuscule,
  rapport marseille-grise capture 10).

## 6. Preuves

### Suites ciblées (Node ; charges machine consignées dans `mesures/suites-*/load.txt`)

| Suite | Avant (load 2,6–3,4) | Après (load 6,3–8,9) |
|---|---|---|
| `verifications/marseille-ancrages.test.mjs` (nouvelle) | — (écrit ce lot) | verte |
| `verifications/marseille-lieux.test.mjs` | verte (21 885 objets ; budget médian 446,3 ms) | verte (21 885 objets ; budget médian 428,9 ms ; plafond de non-régression 700 ms) |
| `verifications/marseille-et-stands.test.mjs` | verte (ALL 5) | verte (ALL 5) |
| `verifications/marseille-metadonnees/sources/voirie` | vertes | vertes |
| `verifications/marseille-bande-grise.test.mjs` | verte | verte |
| `verifications/vent-arbres-marseille.test.mjs` | verte (313 platanes été/hiver) | verte (313 platanes — pas de régression) |
| `verifications/decor-identite.test.mjs` | verte | verte |
| `verifications/solides-physx-geometrie.test.mjs` | verte (54 contrôles, marseille 5 425 acteurs / 1 693 obstacles historiques / 3 560 compléments) | verte (mêmes comptes — aucun solide ajouté, p64 scellée) |

La suite complète n'a pas été lancée (mandat : suites ciblées). Les seuils de budget (150 ms
des suites `decor*`/`nappes-decor`) ne concernent pas Marseille (hors de ces suites) ; le
plafond de non-régression de Marseille posé par le lot V1 (700 ms) est respecté (428,9 ms après).

### Captures avant/après à poses identiques (`captures-marseille-fin.mjs`, exports de toile)

Chrome headless (`/opt/google/chrome/chrome`), profil jetable, CDP, arrêt par PID du groupe de
processus (jamais par motif) ; image = export de toile `#scene.toDataURL` dans la frame du jeu
(variance vérifiée > 2, six essais) — jamais `Page.captureScreenshot` (périphérique WebGPU/
WebGL2). Pages : avant = build 0.2.455 sha256 `0797ac0f9ab41f86…` (identique au commit de
production) ; après = build 0.2.456 sha256 `070b932899524645…` (sources du lot). Sept vues,
poses strictement identiques aux deux passages (six de référence V1 + ombrière en pose fixe
monde) ; diffs au pixel dans `mesures/diff-captures.txt` :

| Vue | Zone | Écart moyen /255 | Pixels > 8 |
|---|---|---|---|
| port-panorama (s 250) | rive nord, rangée du quai, Joliette | 0,035 | 0,134 % |
| panier (s 250) | clocher, NDAAccoules, buttes | 0,056 | 0,179 % |
| hotel-ville (s 300, fov 40) | hôtel de ville de près | 0,087 | 0,300 % |
| pharo (s 1150) | palais du Pharo | 0,678 | 3,432 % |
| cours-julien (s 60) | place des Cinq-Avenues | 0,031 | 0,110 % |
| fort-saint-nicolas (s 860) | zone de la bande grise | 0,001 | 0,003 % (identique) |
| ombriere (pose fixe (60 ; 330) → (60 ; 173)) | pilotis de l'ombrière | 0,015 | 0,067 % |

Rendu SwiftShader (aucun GPU matériel sur cette machine) : aucune mesure de FPS revendiquée ;
les images jugent la géométrie et les assises, pas la cadence. Le changement du Pharo est le
plus visible (palais descendu de 3,09 m) ; les autres sont discrets à 300–500 m — d'où
l'audit numérique comme preuve principale des ancrages.

### Chargement machine et Chrome

Load average 2,6–22,7 pendant le lot (agent parallèle brume-retro actif sur la même machine).
Les Chrome de ce lot ont été arrêtés par PID de groupe et leurs profils supprimés (vérifié :
aucun profil `bitume-marseille-fin-*` résiduel, aucun processus orphelin de ce lot) ; le groupe
Chrome restant sur la machine appartient à l'agent parallèle (profil `bitume-brume-retro-*`)
et n'a pas été touché.

## 7. Limites (honnêteté totale)

- **Fort Saint-Nicolas** : arête nord flottante de 2,47 m mesurée et laissée en l'état
  (interdiction du mandat, lot moteur marseille-grise en approche) ; son assise reste au sol
  du centre — un lot moteur pourra la reprendre avec la capacité matière 23.
- **Changements visuels discrets** : à 300–500 m, les assises corrigées modifient ≤ 0,3 % des
  pixels) ; la preuve principale est l'audit numérique, les captures documentent l'absence de
  régression visuelle.
- **Cabanons du Vallon des Auffes** : posés « au ras de l'eau » dans la crique par conception
  V1 (bas à −0,25 m, niveau de mer −0,35 m) — placement d'office au bord de l'eau, non une
  flottaison ; laissés tel quel.
- **Mur de quai** (z = 40) : bas à −1,0 m sous un sol de raccord 0,27 à −0,08 m le long de sa
  longueur — ancré par conception (vère de quai bordant l'eau), vérifié à la main, hors audit.
- Rendu SwiftShader, machine partagée avec un agent parallèle : aucune cadence revendiquée ;
  les budgets mesurés (428,9 ms médian) sont ceux d'une machine en load 6–9.
- Sainte-Croix : absence documentée — si David voulait un lieu réel autre que les cinq
  candidats OSM (par exemple un souvenir de Street View), il faudra son indication ; rien n'a
  été inventé en attendant.

## 8. Hookie

**Aucun.** Tout tient dans `src/marseille-decor.js` (déjà dans `MODULES` de `construire.py`),
la nouvelle suite `verifications/marseille-ancrages.test.mjs` et ce dossier de rapport. Aucun
fichier partagé modifié (`src/jeu.js`, `src/decor.js`, `src/circuit.js`, `src/ferro/`,
`src/moteur/`, `construire.py`, `tools/` intacts).

## 9. Fichiers du lot

- `src/marseille-decor.js` (+44 / −9) : sept ancrages corrigés (hôtel de ville, clocher,
  NDAAccoules, Pharo, rangée Joliette, place des Cinq-Avenues, pilotis de l'ombrière).
- `verifications/marseille-ancrages.test.mjs` (nouvelle) : témoins d'ancrage et de déterminisme.
- `docs/reprise/rapports/marseille-fin-20261210/` : ce rapport, `SOURCES.md` (enquête
  Sainte-Croix), `captures-marseille-fin.mjs` (outils de capture), `audit-ancrages.mjs`
  (outil d'audit), `mesures/` (audits avant/après, diffs de captures, journaux de suites et
  charges), `captures/avant/` et `captures/apres/` (7 vues × 2, poses identiques, `captures.json`
  de chaque passage).
- Aucun artefact de build commité : `dist/bitume.html`, `SIZE.json` et `VERSION.json` restaurés
  à l'état de la base avant le commit (pages construites localement pour les captures).