# Marseille — sources préparatoires des lots 15A/15B

**19 novembre 2026. Données conservées et cohérence interne contrôlée.** Ce dossier prépare la Spéciale Marseille depuis EMPRISE ; il ne clôt ni le choix du corridor 15A, ni la qualification du relief 15B. Aucun parcours de course, profil de chaussée, module du jeu ou build n’est produit.

## Contenu réutilisable

| Fichier | Rôle |
|---|---|
| [sources.json](sources.json) | Commit, blobs Git, SHA-256, dates connues ou manquantes, licences et limites. |
| [sources/](sources/) | Neuf acquisitions et notices conservées à l’octet : cœur EMPRISE, trois notices, grille IGN, requête, reçu, descriptif de ressource et diagnostic distinct. |
| [coeur.json](coeur.json) | Toutes les données décodées du cœur et de son horizon ; tableaux typés remplacés par des tableaux JSON, valeurs inchangées. |
| [inventaire.json](inventaire.json) | Liste complète des voies, empreintes bâties et repères métriques ; renvoi de chaque objet à son indice source. |
| [grille.json](grille.json) | 4 225 altitudes API avec coordonnées géographiques, coordonnées métriques et incertitudes séparées. |
| [qualification.json](qualification.json) | Comptes, emprises, pas, valeurs négatives, niveaux et réserves calculés. |

Le fichier urbain vient d’[EMPRISE au commit `cc004826a506e6979eaaec217748fe85d5cd6ac5`](https://github.com/M4D135/emprise/blob/cc004826a506e6979eaaec217748fe85d5cd6ac5/src/pdr/villes/marseille.js), version 0.6.8, blob `3ae57a817b1426cc969ea2de6e363dd083231355`. Le décodeur vérifie aussi son empreinte interne FNV-1a `1651787597`. Son décodage frais a été comparé intégralement à l’acquisition JSON préexistante avant conversion des tableaux.

## Inventaire et emprise

| Élément du cœur | Quantité | Interprétation |
|---|---:|---|
| Polylignes de voies | 1 177 | Dont chemins, pontons et rails ; ce compte n’atteste pas des routes roulables. |
| Tronçons nommés | 662 | 278 noms distincts ; un nom peut couvrir plusieurs segments disjoints. |
| Empreintes ou parties de bâtiments | 5 274 | Ne pas les compter comme autant d’immeubles cadastraux uniques. |
| Indicateur de hauteur `connue` | 1 080 | Hauteur renseignée par le fournisseur ; aucune vérification de terrain. |
| Eau / espaces / mobilier | 5 / 166 / 1 008 | Géométrie de plan, sans altitude exploitable du sol. |
| Repères nommés | 119 | Coordonnées X/Z exactes de l’extraction, aucune altitude ajoutée. |
| Tronçons marqués pont / couche 1 | 4 / 8 | Informations source conservées, connexions et niveaux non qualifiés. |

Le carré de jeu source mesure 1 100 m de côté ; sa marge de 60 m donne une emprise documentaire de **1 220 × 1 220 m**. Origine : **43,2962° N, 5,3734° E** ; **X vers l’est, Z vers le sud**, mètres. Les coordonnées sont quantifiées au décimètre puis décodées en Float32. Cette finesse de stockage ne mesure pas l’exactitude de la cartographie OpenFreeMap/OpenMapTiles au zoom 14, snapshot `20261101_080013_pt`.

Quelques repères permettent de se situer sans inventer de tracé :

| Indice `reperes` du cœur | Repère | X (m) | Z (m) |
|---|---|---:|---:|
| 2 | Musée des Arts Africains, Océaniens, Amérindiens | −428,9 | −534,3 |
| 7 | Musée d’Archéologie Méditerranéenne | −415,4 | −487,0 |
| 48 | Hôtel de ville | −288,8 | −37,2 |
| 50 | Vieux-Port | −334,0 | 180,1 |
| 115 | Musée Cantini | 390,3 | 443,4 |

`coeur:rues:0042` désigne l’indice 42 de la liste source, **pas un identifiant OpenStreetMap**. Les objets gardent leur ordre et leurs points. Les longueurs de l’inventaire sont celles des polylignes 2D extraites ; elles ne constituent ni une longueur de course ni une distance topographique certifiée. Les bâtiments n’ont pas de noms dans cette source : le dossier ne leur attribue pas ceux de points d’intérêt voisins.

L’horizon déjà présent dans le fichier source est également conservé : 10 repères, 201 empreintes détaillées, 3 898 boîtes de simplification, 314 voies et un sommet annoté. Ces simplifications restent des données historiques, sans création de nouveaux volumes de rendu. Elles ne remplacent pas la ville complète d’EMPRISE. Notre-Dame-de-la-Garde est hors de la grille altimétrique archivée ; l’annotation source de son sommet à 144 m conserve un datum non confirmé et ne devient pas un point de contrôle du MNT.

### Hauteurs et couches qui ne sont pas des altitudes

`hauteur` et `base` du bâti sont les attributs relatifs `render_height` et `render_min_height` d’OpenMapTiles. Ils ne représentent pas le niveau absolu du pied du bâtiment. Les 4 194 empreintes sans indicateur `connue` gardent leurs valeurs de fournisseur ; le paquet ne les transforme pas en mesures. Les cinq objets `contour` sont également conservés comme tels.

Le complément **`src/core-heights.js` n’est pas inclus** dans ce cœur (ses hauteurs sont archivées à part depuis le 18 décembre 2026, voir « Tour du Vieux-Port » plus bas). C’est pourquoi les 4 122 hauteurs renseignées mentionnées dans la notice [WORLD.md](sources/emprise-WORLD.md), après enrichissement IGN d’EMPRISE, ne sont pas le compte du cœur brut ici archivé. Les cellules de toute la ville et les générateurs de côte, de relief synthétique ou de bâtiments ne sont pas copiés.

Les voies du fichier source excluent les tunnels et souterrains. Un `pont=false` ou une couche zéro ne suffit pas à établir une connexion sûre entre deux chaussées. Les deux espaces de type quai, l’espace de type pont et les huit jetées sont indexés séparément, avec altitude et raccords inconnus. Largeurs utiles, profils longitudinaux/transversaux, dévers, tabliers, escaliers et continuité roulable restent à mesurer ou à sourcer.

## Grille IGN : échantillonnage et limites

La réponse archivée a été acquise le **19 novembre 2026 à 20:27:06 UTC**, ressource `ign_lidar_hd_mnt_mono_wld` du [service altimétrique de la Géoplateforme](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-altimetrique/). La date d’acquisition du fichier n’est pas la date du vol LiDAR.

| Propriété | Valeur observée ou statut |
|---|---|
| Dimensions | 65 × 65 = 4 225 points |
| Coordonnées | Longitude 5,3658 à 5,3810° ; latitude 43,2906 à 43,3018° |
| Pas de la requête | 0,0002375° en longitude ; 0,000175° en latitude |
| Pas dans le repère local | **19,272696 m est ; 19,442239 m nord** |
| Pas annoncé de la ressource amont | **0,50 m**, distinct du pas de notre acquisition |
| Altitudes API | −3,77 à 41,74 m ; 14 valeurs négatives conservées |
| Valeur absente API | −99 999 ; aucune occurrence dans cette réponse |
| Champ `acc` de la grille | `Average value` sur les 4 225 points ; aucune erreur numérique fournie |
| Date du vol, dalle, précision verticale locale | Inconnues |
| Datum individuel confirmé dans la réponse | Inconnu |

Les points sont ordonnés du sud au nord, et d’ouest en est dans chaque ligne. Le script contrôle cette correspondance avec les paramètres de requête archivés. Il conserve l’altitude API sans offset, lissage ou interpolation supplémentaire. `altitude_api_m` est distinct du champ horizontal `z`. Une future valeur absente serait représentée par `null`, jamais transformée en niveau zéro.

Le changement de repère horizontal utilise les rayons de courbure de l’ellipsoïde WGS84 à l’origine commune : `x = (lon−lon0) × kx`, `z = −(lat−lat0) × kz`. Les facteurs exacts employés sont livrés dans `grille.json`. L’emprise obtenue est environ ±616,726 m en X et ±622,152 m en Z. Les axes, l’origine et l’échelle locale suivent la déclaration de la source EMPRISE ; aucun calage sur des points topographiques indépendants n’a été effectué.

Le [descriptif IGN, révision juillet 2026](https://data.geopf.fr/annexes/ressources/documentation/DC_LiDAR_HD_1-0.pdf), page 7, donne **IGN 1969, altitude normale, EPSG:5720** pour les produits continentaux. C’est le datum attendu du produit ; la réponse API ne le certifie pas individuellement. Pages 36–37, le document explique que le MNT dérive de points sélectionnés et d’une interpolation triangulaire. Une altitude MNT n’est donc pas un retour laser direct, et ce terrain ne fournit pas automatiquement un tablier de pont. L’empreinte du PDF consulté est consignée dans `sources.json` ; le PDF n’est pas recopié.

**Incohérence de couverture à résoudre :** le descriptif de ressource acquis annonce une limite sud à 45,8767° N, au nord de Marseille. Les 4 225 valeurs reçues sont donc hors de sa bbox annoncée. La cause n’est pas établie. Les réponses sont conservées et utilisables pour la reconnaissance, mais cette contradiction empêche de présenter la couverture et la provenance locale comme pleinement qualifiées. Il faut vérifier les dalles, leur date et leur référence avant de clore 15B.

Le diagnostic de trois points avec `measures=true` reste séparé de la grille, demandée avec `measures=false`. Son libellé « Pas de 50 cm » ne prouve ni une précision verticale de 50 cm, ni la provenance détaillée de chaque point de la grille. L’arrondi au centimètre de l’API n’est pas non plus une précision de mesure. Les valeurs négatives ne sont interprétées ni comme une bathymétrie ni comme le niveau de la mer.

## Reproduction et contrôles

Depuis la racine du dépôt, avec Node sans dépendance supplémentaire :

```sh
node tools/preparer-marseille-15ab.mjs --check
node verifications/marseille-sources.test.mjs
```

Pour régénérer les quatre JSON dérivés :

```sh
node tools/preparer-marseille-15ab.mjs
```

Le script ne fait aucun accès réseau et ne modifie jamais les acquisitions. Il vérifie tailles, SHA-256 et blobs Git, puis exécute le décodeur exact dans un contexte sans API disque/réseau. `--check` compare les sorties à l’octet. Les tests confrontent l’ensemble des géométries à un décodage indépendant, contrôlent anneaux/trous, points et ordre de requête, rejettent une altération, maintiennent les altitudes négatives et vérifient les inconnues des niveaux urbains.

Qualification locale de ce paquet le 19 novembre 2026 : **7 tests réussis sur 7**, Node 24.22.3 ; les quatre fichiers régénérés sont identiques à l’octet. Cette vérification documentaire n’exécute ni build du jeu ni validation visuelle ou physique d’un parcours.

La requête API reste disponible pour une acquisition ultérieure volontaire. Son mode HTTP d’origine n’a pas été enregistré ; le manifeste propose une répétition POST compatible avec la documentation, sans prétendre reconstituer ce détail absent ni garantir une réponse future identique.

## Bâti BD TOPO et quai réel (lot marseille-bati, 13 décembre 2026)

`sources/bdtopo-bati-couloir-20261212.json` : 6 264 bâtiments de la classe `BDTOPO_V3:batiment` (WFS 2.0.0 de la
Géoplateforme, téléchargé le 12/12/2026 ; requête, pages et empreintes SHA-256 dans le fichier), filtrés à 260 m de
l’axe joué (plus, au lot marseille-relief, 23 bâtiments de la presqu’île de Malmousque jusqu’à 620 m côté mer, pris
dans les mêmes pages) et convertis dans le repère du circuit (plan tangent, rayons WGS84, comme EMPRISE). `tools/preparer-marseille-bati.mjs`
en tire `src/marseille-bati-data.js` : couloir de 250 m (200 m au lot marseille-bati ; 600 m côté mer de la
presqu’île de Malmousque et d’Endoume, vue à travers les anses), dégagement de 9,5 m de l’axe, monuments faits main contournés,
sol échantillonné sur le terrain réellement joué, façades vues de la route. Le départ suit désormais l’axe OSM réel du
Quai de Rive-Neuve (rues 1016 et 1017 de `voirie-corridor-p05.json`), au lieu de quatre sommets inventés 29 à 55 m plus
au sud. Au lot marseille-bati, 463 bâtiments tombaient dans la mer procédurale (Malmousque et Endoume) ; depuis le relief
RGE ALTI ci-dessous, 5 seulement restent rejetés « mer » et 4 677 bâtiments sont posés.

**Bâti :** © IGN, BD TOPO®, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).

## Relief et trait de côte RGE ALTI (lot marseille-relief, 13 décembre 2026)

`sources/rge-alti-4m-20261213.bil.gz` : RGE ALTI® de l’IGN rééchantillonné à 4 m par le WMS-R de la Géoplateforme
(couche `ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES`, BIL float32, 852 × 1 389 pixels, du Panier au Prado ; requête,
date et empreintes du brut et de l’archive dans `sources/rge-alti-4m-20261213.json`), complété à l’ouest par
`sources/rge-alti-4m-20261213-ouest.bil.gz` (92 colonnes sur la même grille, téléchargées le même jour : pointe de
Malmousque, rocher des Pendus, îles d’Endoume ; couture contrôlée dans `sources/rge-alti-4m-20261213-ouest.json`).
`tools/preparer-marseille-relief.mjs` en tire, hors réseau :

- `src/marseille-relief-data.js` : grille de 8 m dans le repère du circuit (471 × 693 nœuds dès x = −2 584 m,
  57 % de terre), en décimètres codés en différences et varints (439 ko). La terre garde l’altitude mesurée (noyau 1-2-1 sur les seuls
  pixels terrestres : une falaise ne s’adoucit pas vers la mer) ; la mer (altitude 0 ou −0,1 dans le MNT) reçoit un fond
  à 0,6 m sous le niveau du jeu au ras de la côte réelle, puis une pente de 5 % (plages, quais) à 25 % (falaises).
- `PROFIL_ALT` de `src/marseille.js` : altitude de la chaussée tous les 24 m, 6e décile des mesures terrestres sur
  ±6 m en travers, médiane sur ±20 m, fermeture sur ±56 m (le MNT passe sous les deux ponts maçonnés décrits plus bas),
  tablier du Vallon des Auffes droit de culée à culée. La Corniche était 6 à 13 m trop haute ; la
  longueur du circuit ne change pas (6 004 m).

Dans le jeu (`src/marseille-decor.js`) : hors d’un bandeau de 28 m autour de la chaussée, le sol est la grille mesurée
(fondu de 48 m au bord de la grille, relief procédural d’origine au-delà) ; le bandeau peut descendre vers le quai, la
plage ou la falaise mesurés, jamais monter au-dessus de la chaussée. Maille du terrain : 12 m au lieu de 24. Une
seule assise reste aplanie : le môle du MuCEM (2,4 m). Le Stade Vélodrome du lot V1, posé à (450 ; 3520), à
1,6 km de sa vraie place (1823 ; 2935), est retiré avec son plateau et ses huit immeubles inventés. Recalages
imposés par le relief mesuré : viaduc du Vallon des Auffes centré sur l’eau réelle de la calanque (88 m au lieu de 144,
40 m plus au sud-ouest), fort Saint-Jean sur son rocher de 18 à 24 m (−940 ; 70) et non plus à la pointe du môle, sur
l’eau. Les buttes procédurales (Panier, Joute, Pharo, Cinq-Avenues, Roucas-Blanc) ne servent plus que hors grille.
Couleur du sol sur le relief réel : calcaire clair sur 16 à 26 m le long de la vraie côte, sable aux seules plages
(Catalans, Prophète, Prado), sol minéral clair autour du bâti relevé.

Ponts maçonnés de la Corniche (`sources/bdtopo-ponts-20261213.json` : constructions « Pont » de la BD TOPO et
toponyme de l’anse, WFS du 13/12/2026, requêtes et empreintes dans le fichier) : le pont de la Fausse-Monnaie
(s = 2 844,5 à 2 892 m, trois arches en plein cintre de 10 m sur piles de 2,5 m, relevées dans Google Earth 3D) et un pont à une arche de
6 m sans nom dans la BD TOPO (s = 3 115 à 3 145,5 m ; à ne pas confondre avec l’anse de Maldormé, de l’autre côté
de Malmousque). Le terrain y est creusé jusqu’à l’eau mesurée comme sous le viaduc ; la maçonnerie (arches tranchées
tous les 50 cm, piles, culées prolongées de 6 m dans le mur de soutènement voisin, archivoltes) porte la chaussée,
les trottoirs, les lampadaires et deux parapets solides. Les soutènements génériques ne s’y posent pas.

Contrôles : `verifications/marseille-relief.test.mjs` (provenance des deux archives, générateur à jour, sol égal
au relief mesuré, Malmousque, sa pointe et les îles d’Endoume en terre ferme, profil en long),
`verifications/marseille-ponts.test.mjs` (emprises IGN, eau et ouvertures sous les arches, piles, parapets) ; vues aériennes comparées à Google Earth 3D (Malmousque, passe du
Vieux-Port, Corniche vers Notre-Dame de la Garde, Prado).

**Relief :** © IGN, RGE ALTI®, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).

## Archipel du Frioul et île d’If (lot marseille-frioul, 13 décembre 2026)

Le lot V1 posait trois rochers inventés à 2,9–3,5 km de l’origine (Château d’If à (−2 920 ; 1 680), soit 1 km trop près
de la Corniche ; Ratonneau et Pomègues réduits à 360 m sur 180). Ils sont remplacés par les îles relevées :

- `sources/rge-alti-8m-frioul-20261213.bil.gz` : RGE ALTI® de l’IGN rééchantillonné à 8 m par le même WMS-R
  (548 × 625 pixels, 43,255–43,300 N, 5,278–5,332 E ; requête, date et empreintes dans `sources/rge-alti-8m-frioul-20261213.json`) ;
- `sources/bdtopo-frioul-20261213.json` : les 162 bâtiments et 178 constructions linéaires BD TOPO® de la même emprise
  (WFS du 13/12/2026 ; requêtes et empreintes dans le fichier), dont le Château d’If (emprise de 154 sommets, 16,6 m),
  les forts de Ratonneau et de Pomègues, l’hôpital Caroline, Port-Frioul et l’enceinte de l’île d’If.

`tools/preparer-marseille-frioul.mjs` en tire `src/marseille-frioul-data.js` (126 ko) : relief des îles en grille de
16 m (219 × 191 nœuds, île d’If à 8 m), mer à −5 m ; empreintes triangulées ; murs « Mur » et « Mur de soutènement »,
crête à l’altitude relevée et pied au haut de la falaise. `src/marseille-frioul.js` pose le calcaire et la garrigue rase
en nappes hors physique, le bâti et les murs en formes enregistrées au chargement. La mer du circuit est prolongée
jusqu’à Tiboulen (x = −7 680 m). Contrôles : `verifications/marseille-frioul.test.mjs`.

Limites : les îles sont à 2,1 km (If) et 2,2 à 7 km (Ratonneau, Pomègues) de la Corniche, au bord de la portée de vue
du moteur (3,6 km en horizon complet) et dans sa brume, réglée pour cacher le bord du monde ; elles s’y lisent
comme des silhouettes pâles. La mer du moteur FERRO reflète le bas du ciel et paraît laiteuse aux incidences rasantes,
quelle que soit la teinte des sommets : la teinte turquoise des anses n’y changeait rien et n’a pas été retenue.

**Relief et bâti du Frioul :** © IGN, RGE ALTI® et BD TOPO®, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).

## Tour du Vieux-Port (lot natif, 18 décembre 2026)

Le bâti BD TOPO archivé s’arrête à 260 m de l’axe joué : la rive nord du port, en face de la grille, n’y est pas. Les
versions macOS et Windows la relèvent dans des données déjà présentes dans le dépôt, sans téléchargement :

- `coeur.json` : emprises **OpenStreetMap** du cœur et des monuments de l’horizon d’EMPRISE ;
- `sources/emprise-hauteurs-ign.json` : 3 042 hauteurs **BD TOPO®** appariées à ces emprises par EMPRISE
  (`src/core-heights.js`, commit `cc004826a506e6979eaaec217748fe85d5cd6ac5`, empreinte dans le fichier) ;
- `sources/bdtopo-bati-couloir-20261212.json` : palais du Pharo, forts Ganteaume et d’Entrecasteaux, que le bâti du
  couloir contournait. Il gardait la porte et la caserne du fort Ganteaume comme bâtiments ordinaires : l’ouvrage relevé
  les remplace à l’image (`remplace`), leurs collisions restent celles du Web ;
- relief RGE ALTI® joué : pied des murs et escarpes du fort Saint-Nicolas.

`tools/preparer-marseille-rive-nord.mjs` en tire `natif/macos/rive-nord-data.json` (137 ko, trois à cinq minutes,
déterministe ; `--check` compare à l’octet) : 629 emprises sur 3 363, celles dont un œil posé sur la piste entre la
grille et s = 1 400 m voit un pixel au moins par-dessus les autres. Ce sont 580 immeubles, 48 ouvrages de pierre et le
palais du Pharo.

Une hauteur inconnue prend la médiane de ses voisines relevées à moins de 45 m, moins 8 %, ou moins 40 % sous 60 m²
d’emprise. Sans voisine relevée, la base est de 13 m. Elle ne dépasse jamais 24 m, le maximum de neuf immeubles relevés
sur dix, ni 12 m pour une bande de moins de 5 m de large. Une tour voisine n’en crée donc pas une autre.

- **Relevé** : l’emprise de 562 immeubles, la hauteur de 502, le plan de 42 ouvrages et le palais du Pharo.
- **Simplifié ou estimé** : 18 immeubles de La Tourette sont des rectangles d’EMPRISE, orientés et à leurs dimensions : un îlot
  à cour y devient un bloc plein. Des 78 hauteurs sans relevé, 55 suivent la règle ci-dessus et 23 sont fixées dans le code.
- **Interprété**, faute de donnée : altitudes de crête des forts, forme des coupoles et des flèches, ordonnance des
  façades, couleurs, clocher des Accoules, échauguettes et escarpes du fort Saint-Nicolas. Le mur qui longe le boulevard
  Charles-Livon est posé au pied du saut de relief du jeu.

Aucune photo de Marseille n’existe dans le dépôt ni dans ce dossier : la ressemblance a été jugée sur la géographie,
pas sur image.

**Emprises :** © les contributeurs d’OpenStreetMap, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Le fichier dérivé
et l’archive `marseille.bati` des versions natives restent sous cette licence. **Hauteurs :** OpenStreetMap
pour 222 immeubles, sinon BD TOPO®. **Relief :** RGE ALTI®. BD TOPO® et RGE ALTI® : © IGN,
[Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).

## Attributions et suite

**Géographie :** © les contributeurs d’OpenStreetMap, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) ; tuiles OpenFreeMap, schéma OpenMapTiles. Conserver cette attribution et les obligations de la licence lors de la redistribution de la base ou de ses dérivés. La notice d’origine reste dans le fichier source et dans les données décodées.

**Altimétrie :** © IGN, MNT LiDAR HD et service de la Géoplateforme, acquisition du 19 novembre 2026 ; [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/), confirmée par la [fiche IGN du produit](https://www.data.gouv.fr/datasets/mnt-lidar-hd). Mentionner la source et la date d’acquisition ; ne pas attribuer à l’IGN une validation du parcours ou des transformations ultérieures.

Le code de préparation appartient au projet BITUME ; les notices et le décodeur copiés gardent leur provenance EMPRISE. Aucun code de triangulation Earcut, image, modèle ou texture n’est ajouté ici.

Avant un circuit jouable : sélectionner un corridor continu sur les voies réellement présentes, établir ses largeurs et niveaux, résoudre les références locales du MNT, densifier près des chaussées et qualifier les ruptures de quais/ponts. Ensuite seulement pourront être construits le profil, les fondations, les surfaces visibles et les surfaces physiques communes. Ce dossier conserve les sources nécessaires sans anticiper ces validations.
