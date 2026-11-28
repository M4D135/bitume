# Saisons et météo : demandes du 28/11/2026 au soir

## Les demandes de David, mot pour mot

Météo :

> « pluie plus intense il faut au moins 3 niveauw de pluie dont un vraiment enervé et aussi de la grele avec grelons
> visibles en l'air et au sol . fonte aussi en eau au bout d'un certain temps, s'appliquer sur le climat lenjour nuit
> les saisons et vegetation faune flore, environnement impressionant et massifs, effet wahou a chaque circuit »

> « oui tu fais genre les 4 saisons avec un climat différent selon saison etc »

Saisons :

> « aussi pour la saison automne je veux des feuilles au sol qui s'envolent au passage de la voiture avec le vent, des
> feuilles qui tombent des arbres, couleur monotones etc , printemps plein de fleurs partout sol et arbres, couleurs
> vives , hiver decors eneigé arbres etc des bonhommes de neiges en decor, des sapins de noel guirlandes lumineuses
> etc , été publi en tshirt short lunettes de soleil, vagues de chaleur deformation au niveau bitume etc »

> « eté guirlande en mode fete d'eté avec les triangles etc là »

Visière (28/11, pendant M1) :

> « ça fait trop quadrillage regulier les gouttes sur ecran, faudra rendre ça plus realiste random »

## Ce qui existe déjà (relevé du 28/11)

| Sujet | Où | État |
|---|---|---|
| Quatre saisons visuelles, neige en hiver hors côte, feuilles en automne en forêt, montagne, Asie, Baïkal | `src/saisons.js` | soleil et teinte par saison ; pas de climat propre |
| Feuilles qui tombent et neige près de la caméra | `src/effets-saison.js` | objets FERRO, budgets par palier (neige jusqu'à 480) |
| Tenues du public selon la saison | `src/public.js`, `habiller` | été : 66 % de manches courtes, 18 à 30 % de shorts, 30 % de lunettes |
| Fleurs dans la végétation | `src/vegetation.js` | couleurs par thème, densité fixe, sans saison |
| Pluie projetée et gouttes sur la lentille | `src/meteo.js`, `src/pluie-webgpu.js`, `src/vitre.js` | quatre forces : fine, modérée, forte, très forte |
| Herbe sur le processeur graphique, passe à profondeur testée | `src/herbe-gpu.js` | modèle pour poser des grêlons ou des feuilles au sol |

Rien encore pour : grêle, déluge, tonnerre, climat tiré selon la saison, feuilles au sol qui s'envolent, arbres en
fleurs, bonhommes de neige, sapins illuminés, guirlandes de fanions, brume de chaleur sur le bitume.

## Lots, dans l'ordre

| Lot | Contenu | Remarques |
|---|---|---|
| M1 | **Pluie à trois niveaux bien distincts, dont un déluge** : averse, forte pluie, déluge (rafales, rideaux de pluie, ciel noir, brouillard, éclairs, tonnerre de synthèse) | **fait en 0.2.357** (voir plus bas) |
| S1 | **Climat selon la saison** : giboulées au printemps, orages et grêle l'été, pluie et vent l'automne, neige l'hiver ; la météo aléatoire tire selon la saison | `conditions-course.js` |
| M2 | **Grêle** : grêlons dans l'air (chute rapide, rebonds), au sol (passe à profondeur testée comme l'herbe), tapis qui s'épaissit puis fond en eau (`mouille`), adhérence | lot le plus lourd |
| S2 | **Automne** : tapis de feuilles au sol, envol au passage des voitures et au vent, feuilles qui tombent des arbres, palette plus monotone | branche le sillage des voitures sur les feuilles |
| S3 | **Printemps** : fleurs partout au sol, arbres en fleurs, couleurs vives | densité des fleurs selon la saison |
| S4 | **Hiver** : décor enneigé, bonhommes de neige, sapins de Noël à guirlandes lumineuses (qui brillent la nuit) | maillages procéduraux |
| S5 | **Été** : public en t-shirt, short et lunettes de soleil, guirlandes de fanions façon fête d'été, brume de chaleur au-dessus du bitume | la brume de chaleur demande une passe d'image (étude) |

Tout reste procédural : aucun modèle, son ou texture importé.

## Fait en 0.2.357 (28/11 au soir)

- **Déluge**, cinquième force du réglage « Pluie » (fine, modérée, forte, très forte, déluge). Les valeurs enregistrées
  restent valides. `FURIES_PLUIE` de `src/conditions-course.js` vaut 1 pour le déluge, 0 ailleurs ; sans furie, rien ne
  change au bit près (`verifications/deluge.test.mjs`).
  - Ciel : orage fixe toute la course, ciel noir et brouillard.
  - Vent : rafales jusqu'à 13 m/s ; la dérive reste l'intégrale exacte du vent.
  - Piste : noyée plus vite.
  - Éclairs : de 7 à 22 par minute.
  - Son : tonnerre de synthèse après chaque éclair, son de pluie dosé par sa force et étouffé sous un toit ou dans un
    tunnel.
  - Pluie projetée (caméras TV, abris, gouttes de lentille coupées) : deux fois plus de gouttes, plus longues et plus
    couchées.
- **En conduite, la visière montre le déluge** : une seule couche à l'écran depuis le 22/11, donc pas de pluie qui tombe
  devant la lentille. Elle reçoit plus d'eau et un film plus épais, que l'air chasse moins bien. Elle porte deux fois
  plus de gouttes mobiles, plus grosses, dans la limite des 32 du tampon, et davantage de gouttes ruissellent.
- **Flux de lentille du lot E2** : il lit le vent comme un déplacement d'écran. Il garde donc le plafond des vents
  d'avant le déluge (3,35 m/s), sinon une rafale ou un vent réel fort vidait la visière en un dixième de seconde.
  Défaut relevé et non corrigé : `contexte.fluxVentUp` reçoit `flux.fluxVentUp`, qui n'existe pas (`fluxUp`).
- **Perles de la visière sans quadrillage** (`perlesGeneration` de `src/visiere-optique.js`). Chaque cellule porte au
  plus une goutte, posée n'importe où dans la cellule. Chaque point lit les quatre cellules voisines, et une goutte
  déborde de la sienne sans être rognée. Taille, présence et vie sont tirées à part. Un bruit lent fait des amas et des
  éclaircies sans changer la quantité d'eau. Chaque génération tourne sa grille d'un angle propre.
  - Mesure sur la visière seule, à l'arrêt : pic d'autocorrélation 0,02 contre 0,18 avant. La trame de 4,7 px alignée
    sur l'écran disparaît.
  - Même quantité d'eau : opacité moyenne 82,7 contre 80,7 sous la pluie, 11,8 contre 11,6 en Légère.
  - 60 images/s en jeu, très forte comme déluge.
  - Nouvelle référence de `tools/qualifier-visiere-webgpu.mjs` : `verifications/fixtures/visiere-0357.json`, écrite par
    `--referencer`. L'ancienne (0.2.283) ne passait déjà plus sur les embruns.

