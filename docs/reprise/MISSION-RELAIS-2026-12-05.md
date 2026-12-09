# Relais du 5 décembre 2026 : le Spark et ChatGPT prennent la suite

David, 5 décembre : « go full spark et full chatgpt ». Le quota hebdomadaire de Claude est épuisé jusqu'au 9 décembre.

## État

- En ligne : 0.2.446 (`ead78fb`, 5 décembre, qualification GitHub verte) ; retour arrière vers 0.2.445 (`6bd57f7`) et 0.2.409 (`ec90fca`), gardées sur amiga.
- 0.2.446, branche `codex/f1-seule-0.2.446` fusionnée dans `main` : F1 seule côté joueur (page « Voiture » et choix de véhicule retirés, toute la grille en monoplace, garage et foyers de feu sans 205), budgets du décor à la médiane de trois mesures, vitrine du garage éteinte, appel orphelin `voitureMenu()` corrigé. Page 0.2.446 construite (sha256 `2b669a4c8632e96a…`). Vérifié sur le Mac : page Pilotes sans erreur de console, course qui démarre en WebGPU avec 12 voitures. Suites adaptées (démo, rétroviseurs, raccord du menu).
- Branche `spark/mega-20261204` : brouillons du Spark NON relus. S2 lumière de la végétation (5 commits ; agrandit la carte d'ombres : à mesurer au banc GPU), S3 bords des circuits (4 commits ; terrain sous la chaussée, recouvrement des nappes, glissières ajoutées : à juger sur image et à la physique), S5 sonde de profil GPU (3 commits). S1a, S1c et S4 sont déjà repris ici.

## À faire, dans l'ordre

1. 0.2.446 est en ligne depuis le 5 décembre. Mises en ligne suivantes, après une qualification GitHub verte (règle de David du 2 décembre) : depuis le Mac, `git push origin <commit>:main`, puis `./deposer.sh` dans un checkout propre de ce commit ; vérifier la page servie et `/salon/sante`. ChatGPT ne peut pas déployer : David lance ces deux commandes, ou Claude après le 9 décembre.
2. Finir « F1 seule » (David, 4 décembre : « vire les 205 et choix vehicule, c nase on reste sur des F1 ») : le Spark y travaille depuis le 5 décembre sur `spark/f1-fin-20261205`, où les suites et qualifications propres à la 205 sont déjà retirées (brouillons à relire). Le reste, en pull request vers `main`, sans fusionner :
   - retirer la conduite (`src/conduite.js` : `GTI`, `PARAMS_205`), la physique (`src/physique.js` : `PROFIL_205`, `ROUES_205`), la loi de vitesse (`src/circuit.js` : `vitessesVehicule(c, '205')`), les branches 205 de `src/course.js`, `src/voiture.js`, `src/echappement.js` (`PARAMS_205`), `src/saute-vent-webgpu.js` (`vitre205`), `src/equipe-stands.js` (sortie par la portière), et le reste de `src/jeu.js` (`DEFAUT.vehicule`, `teinte205`, `cleCircuit` et `PHYSIQUE_205`, champ `vehicule` du jeu en ligne) ;
   - supprimer `src/voiture-205.js`, `src/voiture-205-data.js` et leur ligne dans `MODULES` de `construire.py`, `tools/preparer-205.mjs`, `verifications/conduite-205.test.mjs`, `physique-205.test.mjs`, `voiture-205.test.mjs`, `.github/workflows/qualification-205-gti.yml`, `qualification-ciel-205.yml` et `modeles/peugeot-205-gti/` ;
   - la monoplace ne change en rien : mêmes paramètres, mêmes suites vertes.
3. Relire les brouillons S2 et S3 du Spark, commit par commit : garder ou jeter, en disant pourquoi. Rien ne fusionne qui change l'image sans captures avant et après, ni ce qui change la physique sans empreinte identique.
   **Clos le 9 décembre 2026** — revue faite commit par commit contre le main 0.2.451 : S2 et S3 jetés, tous remplacés par les lots qualifiés 0.2.445–0.2.451 ; rien ne fusionne. Détails et preuves : [REVENUE-S2-S3-2026-12-09.md](REVENUE-S2-S3-2026-12-09.md).

## Règles du dépôt

`src/ferro/` est verrouillé (copie du moteur FERRO) : ne jamais le modifier. Tests : `for f in verifications/*.test.mjs; do node "$f"; done` ; plusieurs suites extraient des fonctions de `src/jeu.js` dans des bacs à sable et doivent rester vertes. La version monte seule à la construction (`python3 construire.py`), qui réécrit `dist/bitume.html`, `VERSION.json` et `SIZE.json`. Textes et commentaires en français. Les mots exacts de David sont dans `AGENTS.md`. Travailler sur une branche `codex/…` (elle déclenche la qualification GitHub), jamais directement sur `main`.
