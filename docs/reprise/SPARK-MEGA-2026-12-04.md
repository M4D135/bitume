# Méga projet du Spark — 4 décembre 2026

Ordonné par David : « go full spark pour le faire bosser en mode méga projet sur l'amélioration continue pendant le temps necessaire de notre projet bitume ». Base : `main` 0a7b4bb (0.2.445 en ligne). Branche locale `spark/mega-20261204`. Chaque lot est découpé en fiches par le Spark, codé et testé par `tools/spark/chaine.py`, puis relu et jugé sur image par Claude avant toute intégration. Les mots exacts de David sont dans `AGENTS.md` (4 décembre 2026).

## S1 · F1 seule : retirer la 205 et le choix de véhicule

« vire les 205 et choix vehicule, c nase on reste sur des F1 ». La monoplace ne change en rien : même conduite, même physique, mêmes empreintes de course. Un réglage `vehicule` enregistré à « 205 » retombe sans bruit sur la F1 ; `teinte205` disparaît ; les records et fantômes suffixés `.205-g1` sont ignorés. Ordre : d'abord l'entrée (menu, réglages, grille), puis le code mort des modules, enfin les modules, données, outils, suites et workflows propres à la 205 (`src/voiture-205.js`, `src/voiture-205-data.js` et leur place dans `MODULES` de `construire.py`, `tools/preparer-205.mjs`, `verifications/conduite-205.test.mjs`, `physique-205.test.mjs`, `voiture-205.test.mjs`, `.github/workflows/qualification-205-gti.yml`, `qualification-ciel-205.yml`, `modeles/peugeot-205-gti/`). Les bacs à sable de test qui extraient des fonctions de `src/jeu.js` (`options-image`, `route-sans-fin-ancre`, `records-physique`, `resultats-course`, `physique-cycle-seances`, `regard-arriere`, `hud-pneus`, `split-screen`, `autoconfig-integration`) doivent rester verts.

## S2 · Lumière de la végétation qui surgit

« trop de clipping sur la lumière de la vegetation, on la voit arriver ». Depuis 0.2.445, entre 135 et 151 m (`seuil` de `preparer` dans `src/forets-octa.js`, plus 8 m par variante), le feuillage des dominants passe du maillage FERRO (matière 27, cartes d'ombres du moteur) à l'imposteur (ombre propre cuite depuis la vue la plus proche du soleil, sans cartes d'ombres, teinte un peu moins verte, printemps plus sombre de 2 à 3,4/255). Chercher ce qui change à la bascule : portée des ombres du moteur (`src/ombres.js`, étendue `OMBRE`), ombre propre, teinte, et la bascule de la prairie (`src/prairie-proche.js`). Supprimer le saut : bascule placée là où l'éclairage des deux formes coïncide, fondu tramé sur une bande d'une vingtaine de mètres (l'alpha-to-coverage est actif sous MSAA), ou correction de teinte et d'ombre de l'imposteur. Toute règle de distance passe par une fonction pure testée. `src/ferro/` est verrouillé.

## S3 · Dessous du circuit visible et murs manquants

« de gros bugs de texture ici toujours, on voit le dessous du circuit pas de mur, bref un massacre ». Capture de David : nuit, vue cockpit, virages 9 et 10 d'un circuit à 20 virages ; devant, une étendue sombre sans bord ni glissière ; les rétroviseurs montrent une piste normale. Écrire un contrôle qui parcourt chaque circuit du catalogue (`src/circuit.js`, `src/decor.js`, `src/obstacles.js`) et relève, par abscisse et par côté : les tronçons sans glissière ni mur là où la piste borde un dénivelé ou un vide ; les endroits où le terrain passe sous le bord de chaussée de plus de 10 cm (le dessous de la chaussée se voit) ; les trous entre nappes de route. Puis corriger les causes trouvées sans changer le tracé ni la surface roulante.

## S4 · Budgets du décor stables sur GitHub

Les budgets de 150 ms de construction du décor échouent parfois sur les runners GitHub sans changement de code (155,6 ms Route-des-Cimes dans `nappes-decor`, 150,8 et 159,6 ms Val-Brûlé dans `decor-allocation`, 156 ms dans `decor`). Mesurer la médiane de trois constructions au lieu d'une seule, garder le seuil, imprimer les durées.

## S5 · Profil GPU sous WebGPU

`src/mesures.js` appelle `rendu.profile()` ; vérifier que le moteur WebGPU l'expose, sinon passer par `setProfiling` comme FERRO le prévoit, avec un test.
