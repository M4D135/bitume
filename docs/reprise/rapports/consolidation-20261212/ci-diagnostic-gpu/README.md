# Preuves de diagnostic GPU et de qualification FERRO — 12 décembre 2026

Deux périmètres indépendants sont conservés ici :

- [Diagnostic du cycle WebGPU Bitume](RAPPORT-GPU.md) : **41/41** contrats existants et
  **5/5** témoins ciblés en lecture seule. La cause du message headless « Device was destroyed. »
  reste inconnue ; aucun correctif runtime n’est proposé sans preuve.
- [Bilan du run FERRO 48960168113](FERRO-CI.md) : **275/275**, build et reproductibilité verts.
  Les contrats de cuisson WebGPU sont simulés ; le vrai essai navigateur est WebGL2 avec
  SwiftShader demandé. Aucun artefact Actions et aucune mesure matérielle de cuisson.

`gpu-resultats.json` donne les références et empreintes de la revue Bitume ; `gpu-temoin.log`
et `gpu-contrats-existants.log` en conservent les résultats. `gpu-review.test.mjs` et
`gpu-fixtures.mjs` permettent de rejouer le témoin sans modifier les sources du jeu.

`ferro-ci.json` résume le résultat distant. Les autres fichiers `ferro-ci-*` conservent les
réponses des API GitHub, le journal intégral et les extraits de contrats ;
`ferro-workflow.yml.txt` est le workflow exact de la tête qualifiée. Ces preuves concernent
des exécutions différentes ; leurs nombres de tests ne constituent pas un total commun.
