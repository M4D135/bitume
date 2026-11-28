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
| M1 | **Pluie à trois niveaux bien distincts, dont un déluge** : averse, forte pluie, déluge (rafales, rideaux de pluie, ciel noir, brouillard, éclairs, tonnerre de synthèse) | le réglage garde ses valeurs enregistrées ; le déluge mouille la piste plus vite |
| S1 | **Climat selon la saison** : giboulées au printemps, orages et grêle l'été, pluie et vent l'automne, neige l'hiver ; la météo aléatoire tire selon la saison | `conditions-course.js` |
| M2 | **Grêle** : grêlons dans l'air (chute rapide, rebonds), au sol (passe à profondeur testée comme l'herbe), tapis qui s'épaissit puis fond en eau (`mouille`), adhérence | lot le plus lourd |
| S2 | **Automne** : tapis de feuilles au sol, envol au passage des voitures et au vent, feuilles qui tombent des arbres, palette plus monotone | branche le sillage des voitures sur les feuilles |
| S3 | **Printemps** : fleurs partout au sol, arbres en fleurs, couleurs vives | densité des fleurs selon la saison |
| S4 | **Hiver** : décor enneigé, bonhommes de neige, sapins de Noël à guirlandes lumineuses (qui brillent la nuit) | maillages procéduraux |
| S5 | **Été** : public en t-shirt, short et lunettes de soleil, guirlandes de fanions façon fête d'été, brume de chaleur au-dessus du bitume | la brume de chaleur demande une passe d'image (étude) |

Tout reste procédural : aucun modèle, son ou texture importé.
