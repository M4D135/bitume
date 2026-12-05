# Mission du Spark, 5 décembre 2026 : lumière de la végétation et bords des circuits

David, 5 décembre : « fais bosser 100% le spark ». Tu travailles seul, dans ce worktree, sur la branche `spark/lumiere-bords-20261205`, partie de `main` (0.2.446, en ligne). Lis d'abord `AGENTS.md` (mots exacts de David). Ne t'arrête pas pour demander : décide, mesure, note.

## Bug A, le plus important

David, 4 décembre : « trop de clipping sur la lumière de la vegetation, on la voit arriver ». Depuis 0.2.445 (lot T3), au-delà de 135 à 151 m, le feuillage des arbres dominants devient un imposteur octaédrique cuit sur le GPU au chargement (`src/forets-octa.js` ; rapport `docs/reprise/rapports/t3-imposteurs-0.2.445/RECEPTION.md`). Pistes à départager par la mesure : lumière ou ombre différente entre l'imposteur et le maillage à la bascule ; fin de la portée des ombres (`src/ombres.js`) dans la même zone ; bascule de la prairie (`src/prairie-proche.js`).

1. Reproduire : une suite de captures en avançant vers une lisière (par exemple de 220 m à 90 m, tous les 10 m, caméra à hauteur et direction fixes), sur la page de `main`. Repérer la distance où la lumière saute : différence entre images successives, puis `voir.py`.
2. Isoler la cause : refaire la suite en forçant tout en maillage, tout en imposteur, puis sans ombres.
3. Corriger pour que la bascule ne se voie plus, sans perdre le gain de T3 (cockpit du Grand Huit : 10,75 ms GPU sur le Mac M5 ; au plus 5 % de plus). Captures avant et après, à la même place.

## Bug B

David, 4 décembre : « on voit le dessous du circuit pas de mur ». Sa capture : `../spark-mega-sorties/capture-david-2026-12-04-dessous-circuit.webp` (de nuit, virages 9 et 10 d'un circuit à 20 virages). Trouver le circuit et l'endroit, reproduire par une capture, trouver la cause (bord de chaussée, terrain sous la route, glissières ou murs manquants : `src/circuit.js`, `src/decor.js`, `src/obstacles.js`), corriger. La physique ne change pas : suites de conduite et de physique identiques.

## Brouillons rejetés, à ne pas refaire

Branche `spark/mega-20261204`, lot S2 : un appel JavaScript inséré dans le code WGSL de `src/forets-octa.js` (le shader ne compilerait plus), des règles que rien n'appelle, une coupe nette de la prairie à 143 m. Les idées du lot S3 (terrain 5 cm sous la chaussée, recouvrement aux raccords, glissières de 4 m) ne sont pas prouvées : ne les reprendre qu'avec des captures.

## Outils

- Construire : `python3 construire.py` (écrit `dist/bitume.html`).
- Regarder : `node tools/page-essai.mjs dist/bitume.html essai.js --capture image.png [--taille 1440,900]` évalue `essai.js` dans la page, en WebGPU réel ; `BITUME_JEU` donne accès au jeu (voir `verifications/demarrage-course.js` pour lancer une course et placer la caméra).
- Faire voir une image : `python3 /Users/david/Projects/voile/outils/spark/voir.py "question" image1.png [image2.png]`.
- Suites : `for f in verifications/*.test.mjs; do node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f"; done` ; elles passent toutes sur `main`.

## Règles

- Ne modifie jamais `src/ferro/` (moteur verrouillé) ; `python3 tools/check-ferro-lock.py` avant chaque commit.
- Committe sur cette branche, messages en français commençant par « Spark : », en n'ajoutant que `src`, `verifications` et `docs` (`git add src verifications docs`) : jamais `dist/`, `VERSION.json` ni `SIZE.json`.
- Ni push, ni mise en ligne, ni ssh : la branche est poussée à la fin ; Claude ou David relisent avant toute mise en ligne.
- Captures et mesures dans `docs/reprise/rapports/spark-lumiere-bords-2026-12-05/` (PNG de moins de 300 Ko), avec un `RAPPORT.md` tenu à jour à chaque étape : ce qui est prouvé, ce qui ne l'est pas, ce qui reste.
- Si `docs/reprise/rapports/spark-lumiere-bords-2026-12-05/CHATGPT.md` apparaît (analyse de ChatGPT), lis-le avant l'étape suivante.
