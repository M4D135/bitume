# Arbres en situation dans BITUME

Le banc photographie onze parcours sur GPU Apple M5, en WebGL2 natif. La première vue prend place au volant de la F1. La deuxième cadre l’arbre entier. La troisième rapproche la caméra de son houppier. Les arbres retenus proviennent du décor installé par le jeu, avec les bâtiments, les montagnes, les ouvrages de piste et les autres végétaux à leur emplacement normal.

## Témoin 0.2.405

Le témoin HTML porte l’empreinte `e523253ab121d18870789fd8441fdec5130cc8451c08c7269c2c58017a91d6f9`. Les 33 images couvrent les dix circuits du catalogue et la première fenêtre de Route sans fin à 683 m. Du cockpit aux vues libres, les poses de l’arbre et de la voiture sont enregistrées avec la graine et les réglages réellement appliqués. [Planche des onze parcours](avant.jpg) · [Données et images témoins](avant/rapport.json)

Les JPEG ont une définition de 1120 × 700 et un rapport de pixels de 1. La météo est ensoleillée, de jour, en été. Le profil de rendu est Fine, les rétroviseurs sont désactivés et le public des tribunes est masqué dans les deux séries. L’horloge de rendu pilotée à 1/60 s fixe la position des sujets mobiles. Les compteurs de triangles et d’appels incluent les différentes passes de toute la scène.

## Essais de mise au point

Sur le premier assemblage, les extrémités du mélèze formaient de larges triangles. Le deuxième a remplacé ces triangles par des pousses plus fines, mais leur nombre laissait les branches estivales clairsemées. La troisième prise a permis de contrôler le retour d’une cime feuillée, le profil des aiguilles, les extrémités du pin de Marseille et les feuilles en Route sans fin. [Premier essai du mélèze](essais/8f26-meleze.jpg) · [Deuxième essai du mélèze](essais/5827-meleze.jpg) · [Onze circuits au deuxième essai](essais/5827-comparaison.jpg) · [Quatre reprises prioritaires](essais/f431-priorites.jpg) · [Vérification du niveau de végétation en Route sans fin](essais/niveaux-sans-fin.json)

## Reproduire les cadrages

Chrome et Playwright doivent être disponibles. `BITUME_CHROMIUM` ou `CHROME` désigne le navigateur, et `CODEX_PRIMARY_RUNTIME_NODE_MODULES` peut désigner les dépendances Node contenant Playwright. La deuxième commande reprend les caméras libres et l’abscisse du vrai cockpit depuis le premier rapport. Elle contrôle la graine du circuit, la fenêtre de route, la saison, le temps, le profil graphique et la présence de l’arbre à moins d’un mètre de son repère. La comparaison admet un écart maximal de 3 cm sur les coordonnées longitudinale et latérale de la voiture.

```sh
node tools/qualification/arbres-circuits.mjs /chemin/bitume-0.2.405.html /tmp/arbres-405
node tools/qualification/arbres-circuits.mjs dist/bitume.html /tmp/arbres-candidate /tmp/arbres-405/rapport.json
python3 tools/qualification/planche-arbres-circuits.py /tmp/arbres-candidate/rapport.json /tmp/planche.jpg
```

## Comparaison des deux versions

La candidate porte l’empreinte `6b150ba16bd4c73b42643f6ad3a65d1e202e58af5a7c82f3466a9b20e915a3a7`. Les trois vues de chacun des onze parcours sont rejouées au même pied, avec un cas supplémentaire consacré au mélèze alpin de Larche. Les compteurs de la dernière image comprennent la totalité des objets et des passes de la scène. Chaque cellule donne la variation des triangles en pourcentage puis celle des appels de rendu en nombre absolu. [Planche avant/après](comparaison.jpg) · [Planche de la candidate avec cockpits](apres.jpg) · [Données par pose](comparaison.json) · [Comparaison du mélèze](meleze.jpg)

| Parcours et famille | Cockpit | Ensemble | Détail |
| --- | ---: | ---: | ---: |
| Circuit des Longues Ombres · feuillu → conifere | +10,7 % / +56 | +6,4 % / +55 | +7,6 % / +70 |
| Promenade de la Corniche · pin | -60,0 % / +81 | -50,1 % / +113 | -37,0 % / +30 |
| Boucle des Eaux Dormantes · feuillu | +25,5 % / +50 | +25,7 % / +44 | +16,2 % / +20 |
| Circuit du Second Écho · feuillu | +12,3 % / +40 | +7,1 % / +40 | +0,3 % / +20 |
| Passe du Beau Temps · conifere | +2,4 % / +80 | +2,7 % / +56 | +1,2 % / +40 |
| Lacets de l’Aiglière · conifere | +0,0 % / +68 | +4,6 % / +42 | -0,7 % / +62 |
| Descente des Freins Chauds · alpin-sapin | -7,2 % / +466 | -13,1 % / +128 | -10,1 % / +156 |
| Circuit de la Glace Vive · conifere | -0,0 % / +48 | -8,0 % / +28 | -2,9 % / +30 |
| Autodrome des Alizés · palmes | +9,4 % / +30 | -0,4 % / +15 | -5,4 % / +7 |
| Le Grand Huit · feuillu | +4,1 % / +46 | +5,9 % / +40 | +8,6 % / +65 |
| Route sans fin · feuillu | -1,0 % / +11 | -9,7 % / +1 | -4,0 % / +5 |
| Descente des Freins Chauds · alpin-meleze | +22,9 % / +478 | +50,0 % / +167 | +37,4 % / +381 |

## Qualité effective par parcours

Les paramètres sont lus dans la séance en cours. Les onze parcours du témoin ont été rejoués pour contrôler aussi son palier de décor et sa végétation. Leurs 33 poses, leurs appels de rendu et leurs nombres de triangles correspondent au premier passage. Les libellés Fine et Moyen correspondent respectivement à `high` et `medium`. Le rendu de la scène, le réglage de végétation et le maillage présenté au même emplacement sont consignés séparément. La Route sans fin utilisait déjà le niveau Moyen pour la végétation avec la 0.2.405, mais son arbre photographié utilisait la forme Fine. La 0.2.406 lui applique la forme Moyen. Les Longues Ombres présentent un conifère à l’emplacement du feuillu témoin.

| Parcours | Rendu | Décor | Végétation demandée | Végétation appliquée | Forme témoin | Forme candidate |
| --- | --- | --- | --- | --- | --- | --- |
| Circuit des Longues Ombres | high | high | profil | high | `arbre-feuillu-proche-high-v2-bois` | `arbre-conifere-proche-high-v2-bois` |
| Promenade de la Corniche | high | high | profil | high | `arbre-pin-proche-high-v1-bois` | `arbre-pin-proche-high-v1-bois` |
| Boucle des Eaux Dormantes | high | high | profil | high | `arbre-feuillu-proche-high-v1-bois` | `arbre-feuillu-proche-high-v1-bois` |
| Circuit du Second Écho | high | high | profil | high | `arbre-feuillu-proche-high-v2-bois` | `arbre-feuillu-proche-high-v2-bois` |
| Passe du Beau Temps | high | high | profil | high | `arbre-conifere-proche-high-bois` | `arbre-conifere-proche-high-bois` |
| Lacets de l’Aiglière | high | high | profil | high | `arbre-conifere-proche-high-v2-bois` | `arbre-conifere-proche-high-v2-bois` |
| Descente des Freins Chauds | high | high | profil | high | `arbre-alpin-sapin-proche` | `arbre-conifere-proche-high-bois` |
| Circuit de la Glace Vive | high | high | profil | high | `arbre-conifere-proche-high-v1-bois` | `arbre-conifere-proche-high-v1-bois` |
| Autodrome des Alizés | high | high | profil | high | `alizes-palmes` | `alizes-palmes` |
| Le Grand Huit | high | high | profil | high | `arbre-feuillu-proche-high-v1-bois` | `arbre-feuillu-proche-high-v1-bois` |
| Route sans fin | high | high | medium | medium | `arbre-feuillu-proche-high-v2-bois` | `arbre-feuillu-proche-medium-v2-bois` |
| Descente des Freins Chauds | high | high | profil | high | `arbre-alpin-meleze-proche` | `arbre-alpin-meleze-proche-v2-bois` |

## Temps sur GPU matériel

Le Grand Huit a été parcouru sous Chrome WebGPU natif sur MacBook Air M5 à 10 cœurs GPU. La F1 est en pilotage IA, dans le cockpit, à 1280 × 800, en été et par temps ensoleillé, en qualité Fine. Huit passages de 12 s après 3 s de chauffe alternent témoin et candidate. L’ordre de chaque paire est inversé à sa répétition. Les plages représentent les deux valeurs mesurées pour chaque couple version/rétroviseurs. Le temps GPU couvre la vue principale. Les intervalles entre images et la boucle CPU incluent les rétroviseurs. [Données et huit passages](chronos/comparaison-m5.json)

| HTML | Rétros | Image p50, ms | Image p95, ms | Pire intervalle, ms | CPU boucle p95, ms | GPU principal p95, ms | Intervalles >50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.2.405 | Sans | 16,9–17,4 | 25,6–32,7 | 47,5–70,4 | 18,2–25 | 18,55–19,59 | 2 |
| 0.2.405 | Avec | 20,5–21,2 | 28,5–37,2 | 47,9–74,9 | 22,6–32,9 | 18,42–19,73 | 14 |
| 0.2.406 | Sans | 17,2–17,8 | 26,7–32,3 | 41,9–57,5 | 18,9–25 | 19–22,54 | 3 |
| 0.2.406 | Avec | 26,1–28,3 | 43,8–50 | 74–97,1 | 35,1–42,7 | 22,68–23,99 | 34 |

Avec les rétroviseurs, les deux répétitions de la 0.2.406 présentent des temps médians et des p95 plus élevés. En moyenne par vue rendue, la candidate soumet 6,51 à 6,61 millions de triangles dans la vue principale et 1,39 million dans la vue des rétroviseurs. Le témoin en soumet 6,16 à 6,20 millions et 1,29 à 1,30 million respectivement. Sans rétros, les plages de p95 entre images des deux versions se chevauchent. Le Mac fonctionnait sur batterie (26 % en fin de série), sans alerte thermique ni de performances enregistrée par macOS. Les huit trajets mesurés vont d’environ 278–281 m à 701–704 m, après la chauffe. Les valeurs sont sensibles à la charge de la machine.

```sh
python3 tools/qualification/chronometrer-grand-huit.py dist/bitume.html /tmp/chronos-arbres arbres --temoin /chemin/bitume-0.2.405.html
```
