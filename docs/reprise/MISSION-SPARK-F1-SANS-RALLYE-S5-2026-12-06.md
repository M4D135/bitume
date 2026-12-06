# Mission du Spark, 6 décembre 2026 (4) : F1 seule complète, sonde GPU S5 et suppression intégrale des raccourcis en terre

## Décisions de David à appliquer intégralement

1. 4 décembre : « vire les 205 et choix vehicule, c nase on reste sur des F1 ».
2. 6 décembre : « supprime les raccourcis en terre sur les circuit, si ça permet de consommer moins de ressources, vire tout ».
3. S5 (profil GPU) : `src/mesures.js` ne doit plus jamais appeler `rendu.profile()` (absent du moteur WebGPU FERRO) ; passer uniquement par `rendu.setProfiling` côté jeu, sans toucher à `src/ferro/`.

## Partie A — Achever « F1 seule » (zéro 205 restante dans le dépôt)

Tu pars d'un arbre contenant `main` récent (et les 6 premiers commits de `spark/f1-fin-20261205` si déjà appliqués — vérifie `git log -n 10` et relis-les d'abord).
1. **Retirer tout le code 205 restant** :
   - `src/conduite.js` : retirer `GTI`, `PARAMS_205` et les branches de traction avant propres à la 205. **La monoplace ne doit changer en RIEN** : mêmes constantes, mêmes équations, mêmes résultats au bit près sur les suites de conduite !
   - `src/physique.js` : retirer `PROFIL_205`, `ROUES_205` et toute sélection `'205'`. **Mêmes corps, roues et résultats PhysX pour la monoplace.**
   - `src/circuit.js` : retirer l'entrée `'205'` des lois de vitesse (`vitessesVehicule`), garder la monoplace intacte.
   - `src/course.js`, `src/echappement.js` (`PARAMS_205`), `src/voiture.js`, `src/main.js`, `src/saute-vent-webgpu.js` (`vitre205`), `src/equipe-stands.js` (sortie portière), `src/son.js` (4-cylindres 205 s'il existe encore) : retirer proprement toutes les branches `205`.
   - `src/jeu.js` : retirer `DEFAUT.vehicule`, `teinte205`, le suffixe 205 de `cleCircuit`, `PHYSIQUE_205`. **Attention compatibilité réseau et localStorage** : un ancien `localStorage` ou un pair réseau ancien qui envoie encore `vehicule: '205'` doit être ignoré sans erreur (retomber silencieusement sur la monoplace).
2. **Supprimer les fichiers et outils 205** :
   - `src/voiture-205.js`, `src/voiture-205-data.js` et leurs lignes dans `MODULES` de `construire.py` ;
   - `tools/preparer-205.mjs`, `tools/captures-205.mjs`, `tools/gant-205.mjs` (vérifie qu'aucun script/test restant ne les importe) ;
   - `modeles/peugeot-205-gti/` ;
   - les suites dédiées uniquement à la 205 (`verifications/conduite-205.test.mjs`, `verifications/physique-205.test.mjs`, `verifications/voiture-205.test.mjs`, `verifications/pilote-habitacle-205.test.mjs` — vérifie toutes les suites `*205*`) ;
   - `.github/workflows/qualification-205-gti.yml` et `.github/workflows/qualification-ciel-205.yml` (et nettoie toute référence 205 cassée dans `qualification-ordinateur.yml` si présente).

## Partie B — Supprimer intégralement les raccourcis en terre (`rallye` / `chemins`)

David demande de supprimer tous les raccourcis en terre sur les circuits et la Route sans fin pour économiser la mémoire, le CPU/chargement, le PhysX et les triangles GPU :
1. **Supprimer `src/rallye.js`** et sa ligne dans `MODULES` de `construire.py`.
2. **Retirer proprement la génération, la découpe terrain, le PhysX et le suivi des chemins de terre** dans tous les modules qui les appellent (`grep -rn "rallye\|nappesChemins\|terrassementChemins\|gardeCheminsTuiles\|raccorderTalus\|surChemin\|itineraireBis\|chemins" src/ verifications/ tools/`) :
   - `src/decor.js` : retirer `nappesChemins`, `raccorderTalus`, `terrassementChemins`, `gardeCheminsTuiles`, l'usage chemins de `degagerTerreOvale` (**attention** : garder intact le dégagement/croisement de la route basse de `ovale-des-forges` et du saut de `grand-huit` !), et `surChemin` dans `soutenementsLacets` ;
   - `src/bords.js`, `src/bosquets.js`, `src/forets.js`, `src/faune-colonies.js`, `src/lieux.js`, `src/marseille-decor.js`, `src/equipe-stands.js`, `src/destinations.js`, `src/trafic-civil.js` : retirer les ouvertures de glissières / exclusions d'arbres / ancrages propres aux chemins de rallye ;
   - `src/route-sans-fin-fenetre.js`, `src/route-sans-fin-flux.js` : ne plus générer ni transférer d'itinéraires bis de terre sur la Route sans fin ;
   - `src/conduite.js`, `src/course.js`, `src/physique.js`, `src/reseau.js`, `src/menu-arcade.js`, `src/jeu.js` : retirer le suivi hors-axe des raccourcis rallye (`c.rallye`, projection sur les chemins, etc.).
   - **Version de la physique (`PHYSIQUE` dans `src/jeu.js`)** : comme le retrait des ouvertures de glissières et des maillages de chemins change le monde PhysX des circuits, vérifie si les suites d'empreintes figées (`p61`, `temoin-physx` ou autres dans `verifications/`) demandent d'incrémenter `PHYSIQUE` (`p61` → `p62`) ou d'adapter les suites de rallye : supprime les suites dédiées exclusivement aux raccourcis rallye (`physique-rallye-cimes.test.mjs`, `physique-rallye.test.mjs`, `rallye-croisement.test.mjs`, `rallye-relief.test.mjs`, `rallye-traces.test.mjs` — **attention** : si `rallye-croisement.test.mjs` teste aussi le saut / croisement asphalte du Grand Huit, garde le contrôle du Grand Huit !), et vérifie toutes les suites PhysX existantes !

## Partie C — Sonde de profil GPU (S5) dans `src/mesures.js`

- Dans `src/mesures.js`, supprime tout appel à `rendu.profile()` (qui n'existe pas dans FERRO WebGPU) : passe exclusivement par `rendu.setProfiling` côté jeu (`pilotagesGPU`), ou si `setProfiling` est absent, `arretGpu()` propre sans jamais appeler `rendu.profile()`.
- Pas besoin d'un fichier séparé oublié hors de `construire.py` : tiens tout proprement dans `src/mesures.js` et ajoute un test dédié `verifications/mesures-profil-gpu.test.mjs` qui vérifie que `rendu.profile` n'est jamais appelé, que `setProfiling(true/false)` est bien piloté à l'ouverture/fermeture/réinitialisation, et que `mesures.test.mjs` et `monaco-mesures.test.mjs` passent.

## Pièges connus et portes de validation obligatoires

1. **Jamais modifier `src/ferro/`** (`python3 tools/check-ferro-lock.py` doit sortir 0).
2. **Piège des bacs à sable** : plusieurs suites extraient des fonctions de `src/jeu.js` par leur nom (`options-image`, `route-sans-fin-ancre`, `records-physique`, `resultats-course`, `demo-sac`, `retroviseurs-reflexion`, `verifications/raccordements/03-raccord.test.mjs`, `physique-cycle-seances`, etc.). Adapte-les proprement si une fonction ou constante 205/rallye retirée y était lue.
3. **Exécuter TOUTES les suites `verifications/*.test.mjs`** :
   `for f in verifications/*.test.mjs; do node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f"; done`
   **Zéro échec toléré.**
4. **Mesurer les gains obtenus** :
   - construis temporairement `python3 construire.py` : note la baisse de taille de `dist/bitume.html` (brute et compressée dans `SIZE.json`), la baisse de triangles/temps de construction `decor.construire` sur `route-des-cimes` et `grand-huit`, et vérifie par `node tools/page-essai.mjs dist/bitume.html verifications/demarrage-course.js --capture /tmp/f1-sans-rallye.png` qu'une course démarre sans aucune erreur console en WebGPU !
   - remets ensuite `VERSION.json`, `SIZE.json` et `dist/bitume.html` à leur état `HEAD` avant de committer (l'orchestrateur construira la version de mise en ligne).
5. **Rapport et commits propres** :
   - fais des commits clairs en français (par ex. 1 commit retrait 205, 1 commit suppression raccourcis terre, 1 commit S5 `mesures.js`, 1 commit rapport) ;
   - écris un rapport concis `docs/reprise/rapports/spark-f1-sans-rallye-2026-12-06/RAPPORT.md` avec tailles, gains de triangles/temps décor, suites supprimées/adaptées, et copie la capture de course vérifiée dans `preuves/` ;
   - ni `git push` ni `./deposer.sh`.
