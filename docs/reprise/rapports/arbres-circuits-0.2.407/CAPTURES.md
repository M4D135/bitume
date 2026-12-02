# Rétroviseurs et vues principales de BITUME 0.2.407

Les scènes photographiées reprennent le cockpit de la F1 en plein jour, l’été, en qualité Fine. Les deux glaces de chaque voiture reçoivent une image du moteur à leur position propre. La planche juxtapose les textures natives des glaces (468 × 142), avant et après le correctif. Dans le cockpit, elles sont projetées sur une surface plus petite. [Comparer les quatre reflets](reflets.jpg) · [Cockpit au Grand Huit](glaces-407/grand-huit-cockpit.jpg) · [Cockpit aux Longues Ombres](glaces-407/forets-du-pacifique-cockpit.jpg)

Chaque scène a produit 33 rendus des rétroviseurs en WebGL2 sur Apple M5. Les voitures derrière la F1, les rails, les tribunes et le relief restent visibles. Le maillage simplifié dessine des bouquets plus anguleux dans les arbres du Grand Huit et au bord de la piste des Longues Ombres. Les positions des concurrents et des ouvrages concordent entre les deux séries. [Toiles et mesures 0.2.406](glaces-406/rapport.json) · [Toiles et mesures 0.2.407](glaces-407/rapport.json)

Les deux essais préliminaires sur GPU natif, rétros activés, ont donné des p95 entre images de 27,6 puis 26,8 ms. Ils correspondent à des passages isolés de variantes de travail. [Premier essai](essais/essai-a.json) · [Deuxième essai](essais/essai-b.json)

## Identité des 36 vues principales

Les 36 tampons couleur complets du moteur principal sont identiques octet pour octet entre les HTML `6b150ba16bd4c73b42643f6ad3a65d1e202e58af5a7c82f3466a9b20e915a3a7` (0.2.406) et `c48fbd1544ea9c5f3006e10c7176593f9f014f41951161173323bdbeda0cc81a` (0.2.407). Les 36 poses, nombres de triangles et nombres d’appels de rendu concordent aussi avec le rapport 406 archivé. Après composition HTML, 29 photographies JPEG sont identiques. Les sept autres, toutes en cockpit, présentent au maximum 6 niveaux d’écart sur 255 sur un canal. Les trois angles du mélèze sont inclus dans le contrôle. [Empreintes et écarts par vue](identite-36-vues.json)

## Reproduire les images

Le banc des arbres reprend les poses d’origine et peut enregistrer une empreinte de tous les octets RGBA du rendu principal, juste avant que Chrome ajoute les éléments HTML. Pour comparer une série, passer ses photographies archivées, sa reprise avec empreinte et les prises de la nouvelle version au vérificateur. Le second jeu d’arguments ajoute les trois vues du mélèze. Le script de comparaison demande Python 3.10+ et Pillow.

```sh
export BITUME_EMPREINTE_IMAGE=oui
node tools/qualification/reflets-arbres.mjs dist/bitume.html /tmp/reflets
node tools/qualification/arbres-circuits.mjs dist/bitume.html /tmp/arbres-407 docs/reprise/rapports/arbres-circuits-0.2.406/avant/rapport.json
node tools/qualification/arbres-circuits.mjs dist/bitume.html /tmp/meleze-407 docs/reprise/rapports/arbres-circuits-0.2.406/meleze-avant/rapport.json larche
# Rejouer les deux dernières commandes sur le HTML 406 archivé avec les sorties /tmp/arbres-406 et /tmp/meleze-406.
python3 tools/qualification/comparer-images-arbres.py /tmp/identite.json \
  --serie docs/reprise/rapports/arbres-circuits-0.2.406/apres /tmp/arbres-406 /tmp/arbres-407 \
  --serie docs/reprise/rapports/arbres-circuits-0.2.406/meleze-apres /tmp/meleze-406 /tmp/meleze-407
```

## Temps sur GPU matériel

Le Grand Huit a été parcouru sous Chrome WebGPU natif sur MacBook Air M5 à 10 cœurs GPU. La F1 est en pilotage IA, dans le cockpit, à 1280 × 800, en été et par temps ensoleillé, en qualité Fine. Huit passages de 12 s après 3 s de chauffe alternent témoin et candidate. L’ordre de chaque paire est inversé à sa répétition. Les plages représentent les deux valeurs mesurées pour chaque couple version/rétroviseurs. Le temps GPU couvre la vue principale. Les intervalles entre images et la boucle CPU incluent les rétroviseurs. [Données et huit passages](chronos/comparaison-m5.json)

| HTML | Rétros | Image p50, ms | Image p95, ms | Pire intervalle, ms | CPU boucle p95, ms | GPU principal p95, ms | Intervalles >50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.2.405 | Sans | 16,7–17,1 | 27,2–32,7 | 42,5–52,1 | 14,3–15 | 19,79–21,5 | 1 |
| 0.2.405 | Avec | 21–23,7 | 30,6–33,3 | 57,8–64,2 | 23–24,1 | 19,53–21,95 | 8 |
| 0.2.407 | Sans | 16,9–17,1 | 31,1–35,5 | 51–53,4 | 15,3–16,6 | 21,5–22,41 | 3 |
| 0.2.407 | Avec | 19,7–20,7 | 26,4–28,1 | 42,1–55,2 | 17–18,1 | 18,68–20,38 | 1 |

Avec les rétroviseurs actifs, la vue miroir de la candidate soumet 470 à 478 milliers de triangles en moyenne, contre 1,283 à 1,299 million dans le témoin. Le nombre d’appels reste proche, 199 à 201 dans la candidate contre 201 à 205. Les deux passages de la candidate présentent des p95 entre images plus courts et leur pire intervalle est de 55,2 ms. Sans rétros, les p95 de la candidate sont plus élevés dans cette série, avec des médianes de 16,9 à 17,1 ms. Les résultats GPU de chaque passage portent sur 358 à 574 mesures valides ; 101 à 171 requêtes d’horodatage par passage ont été écartées. Le Mac était sur batterie (20 % en fin de série), sans alerte thermique ni de performances enregistrée. [Mesures de la 0.2.406 dans la série précédente](../arbres-circuits-0.2.406/CAPTURES.md)

```sh
python3 tools/qualification/chronometrer-grand-huit.py dist/bitume.html /tmp/chronos-arbres arbres --temoin /chemin/bitume-0.2.405.html
```
