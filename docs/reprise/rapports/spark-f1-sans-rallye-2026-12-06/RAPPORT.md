# Rapport — mission du Spark du 6 décembre 2026 : F1 seule, sans rallye, sonde GPU S5

Branche `spark/f1-sans-rallye-20261206`, base de `416048f`. Quatre commits, sans `git push` ni
`./deposer.sh`, conformément à la mission.

## Décisions appliquées

1. 4 décembre : « vire les 205 et choix véhicule, on reste sur des F1 » — retrait intégral.
2. 6 décembre : « supprime les raccourcis en terre sur les circuits, si ça permet de consommer
   moins de ressources, vire tout » — retrait intégral de `rallye` et des chemins de terre.
3. S5 : `src/mesures.js` n'appelle plus jamais `rendu.profile()` ; seul `rendu.setProfiling`
   pilote le profil GPU. `src/ferro/` intact : `python3 tools/check-ferro-lock.py` sort 0
   (FERRO 0.3.52, 35 modules de référence vérifiés).

## Tailles (construction temporaire, puis remise à l'état HEAD)

|                     | HEAD 0.2.449 | construite 0.2.450 | baisse              |
|---------------------|--------------|--------------------|---------------------|
| brute (octets)      | 20 913 805   | 19 319 591         | −1 594 214 (−7,6 %) |
| compressée (gzip)   | 6 121 349    | 5 255 666          | −865 683 (−14,1 %)  |

Retirés de la page : `src/voiture-205-data.js` (1 478 607 o), `src/voiture-205.js` (26 463 o),
`src/rallye.js` (19 801 o) et leurs branches dans les modules. La construction a porté sur
`9a090ce798a4cf9c…` ; `VERSION.json`, `SIZE.json` et `dist/bitume.html` ont été remis à l'état
HEAD avant de committer — la version de mise en ligne sera construite par l'orchestrateur.

## Décor : triangles et temps de `decor.construire` (qualité high, été, mesurés sur HEAD et sur l'arbre modifié)

- **route-des-cimes** : 532 → 479 ms ; triangles des nappes 185 972 → 164 324 (−21 648, −11,6 %) ;
  objets 57 229 → 55 085 ; points de formes instanciées −275 136 ; solides 1 806 (inchangés).
- **grand-huit** : 250 → 242 ms ; triangles des nappes 32 862 → 26 370 (−6 492, −19,8 %) ;
  objets 27 128 → 26 268 ; solides 1 363 → 1 388 (glissières continues, plus d'ouvertures de
  chemins) ; points instanciés +237 082 (le placements des arbres n'exclut plus les chemins).

La baisse nette porte sur les nappes (chaussée, accotements, talus de chemins supprimés) ; le
léger gain de points instanciés sur le Grand Huit vient d'un réaménagement de végétation, mesuré
telle quelle.

## Physique p61 → p62

Le retrait des ouvertures de glissières et des maillages PhysX des chemins change le monde :
`PHYSIQUE = 'p62'` dans `src/jeu.js`, `VERSION_PHYSIQUE = 'p62'` dans `src/records.js`. Les
records et fantômes p61 restent séparés.

Nouvelle fixture `verifications/fixtures/determinisme-p62.json` (générée puis relue) : trois
courses natives (Val-Brûlé sec, Port-Sable pluie, Baïkal neige), 12 voitures, 18 s, 54 empreintes
exactes, aucune fixture historique modifiée. Sans chemins de terre, une course naturelle ne
produit plus aucun contact natif (Baïkal tombe même à zéro) : le contact roue contre roue imposé au
départ du cas p56 est étendu à p62 dans le harnais. Contacts mesurés : 3 888 / 36 359 / 50 930
(p61 : 3 905 / 36 359 / 50 930).

La conduite de la monoplace est inchangée : mêmes constantes, mêmes équations ; les suites de
conduite et de PhysX de la monoplace restent vertes, empreintes bit à bit comparées.

## Preuve WebGPU

`node tools/page-essai.mjs dist/bitume.html verifications/demarrage-course.js --capture` :
écran « course », 12 voitures, backend `webgpu` (adaptateur `apple metal-3`), 3 573 126
triangles, **aucune erreur console** (`erreurs: []`). Capture : `preuves/f1-sans-rallye.png`.

## Suites

**294/294** suites `verifications/*.test.mjs` vertes, y compris `determinisme-simulation` avec la
fixture p62 (mode vérification).

Supprimées : `conduite-205`, `physique-205`, `voiture-205`, `pilote-habitacle-205`,
`physique-rallye`, `physique-rallye-cimes`, `rallye-croisement`, `rallye-relief`,
`rallye-traces`, `helpers/couloir-rallye`, `tools/{preparer,captures,gant}-205`,
`tools/qualification/{capturer-saut-terre-arbres,filmer-raccords}`, workflows
`qualification-205-gti` et `qualification-ciel-205`. Le saut et le croisement du Grand Huit
restent qualifiés par `grand-huit-ancrages.test.mjs` (deux sauts PhysX à deux allures, voie basse
libre, géométrie cuite).

Adaptées (principales) : `prets-enligne` (un pair ancien ou un `localStorage` qui annonce encore
« 205 » retombe sans erreur sur la monoplace), `records-physique` et `resultats-course` (clé de
circuit unique, plus de suffixe 205), `commandes-volant` (boîte H à six rapports), `course`
(fantôme sans interpolation `terre`), `regard-arriere` (ancre unique de la monoplace),
`route-sans-fin-course`, `echappement`, `pilote-en-feu` (`sansPilote` réduit à son état vivant),
`pilote-habitacle-import` et `pilote-poignets-monoplace` (réécrites sur le harnais
`preparerBanc`), plus les suites PhysX, décor, faune et Route sans fin raccordées au retrait des
chemins. Nettoyage accessoire : paramètres morts `gardeTuiles`/`limiter` retirés de
`larche-vinadio-decor.js` et `marseille-decor.js`.

Nouveau test S5 : `verifications/mesures-profil-gpu.test.mjs` (5 vérifications) — `rendu.profile`
n'est jamais appelé, `setProfiling(true/false)` est piloté à l'ouverture, la fermeture et la
réinitialisation ; `mesures.test.mjs` (22) et `monaco-mesures.test.mjs` (12) passent.

## Commits

- `3cca34c` Spark : F1 seule — finir le retrait de la 205 GTI : modèle, modules, outils, workflows, suites.
- `964d7d0` Spark : raccourcis en terre — tout supprimer : rallye, chemins, découpes terrain et maillages PhysX (p62).
- `db29729` Spark : S5 — mesures.js n'appelle plus rendu.profile(), seul setProfiling pilote le profil GPU.
- suivant : Spark : rapport — tailles, triangles, preuves de la mission F1 seule sans rallye.