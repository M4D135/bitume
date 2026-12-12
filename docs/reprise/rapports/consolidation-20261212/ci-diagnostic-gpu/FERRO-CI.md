# FERRO PR #5 — bilan exact de la CI du 12 décembre 2026

**Qualification FERRO réussie : 275/275 tests, zéro échec, zéro ignoré, zéro TODO.** Le build,
le contrôle des fichiers suivis et la reproductibilité du ZIP passent également. Ce run
ne constitue pas un essai du compute WebGPU sur GPU matériel.

## Provenance

- [PR FERRO #5](https://github.com/M4D135/FERRO/pull/5), tête
  `ffca25755228443462672fd8c9b5e8fad962431f`, branche `agent/chatgpt-qualification-20261212`.
- [Run 48960168113](https://github.com/M4D135/FERRO/actions/runs/48960168113), tentative 1,
  événement `pull_request`, état `completed`, conclusion `success`.
- [Job 150587292994](https://github.com/M4D135/FERRO/actions/runs/48960168113/job/150587292994),
  du 12 décembre à 09:53:53–09:54:40 UTC, soit 10:53:53–10:54:40 à Paris.
- Base : `claude/ferro-sols-20261210`, `e90ded63001fc01b97e848de2d6043417603a3b2`.
  Le checkout exécuté est le **merge de test GitHub**
  `e38a38f47af8eaada737aec58f7dc9f7c1e3d40c`. Ce n’est pas une fusion de la PR.
  L’API Git confirme que son arbre et celui de la tête sont identiques :
  `6950c7a44fbc35ef6b43fa0f83973789b1ea8d90`.

Ces valeurs viennent des API run/jobs/Git et du journal complet, conservés dans
`ferro-ci-run.json`, `ferro-ci-jobs.json`, `ferro-ci-commits.json` et `ferro-ci-job.log`.
Runner : Ubuntu 26.04.1 LTS, image `ubuntu-26.04` version `20261129.15.1`, Node **24.22.3**.

## Ce qui a réussi

| Étape du workflow | Preuve observée |
|---|---|
| Construire la distribution | FERRO **0.3.55**, **35 modules canoniques vérifiés**, runtime et éditeur construits. |
| Vérifier les contrats canoniques | `node --test tests/ferro/*.test.mjs tests/recipes.test.cjs` : **275 réussis sur 275**, une suite, zéro échec/annulation/ignoré/TODO. |
| Vérifier sources, verrou et distribution suivis | `git diff --exit-code -- src/ferro FERRO.lock.json dist` réussi. |
| Vérifier la reproductibilité | Deux builds donnent le même SHA-256 du ZIP. |

Archive : `FERRO-0.3.55.zip`, **44 fichiers**, **6 750 045 octets**, SHA-256 :

```text
04268444b818541c24501d0c6741cf1f5469c32a5eeca56cbb1e19774ac87d99
```

Le nouveau point d’entrée EMPRISE est bien exécuté dans cette suite. Son diagnostic confirme
le cœur installé et **six contrats actuels de rendu réussis, aucun ignoré**. Le runner parent
compte leur enveloppe comme **un des 275 tests** ; les six contrôles internes ne doivent pas
être ajoutés une deuxième fois au total.

## GPU : portée exacte

Les **sept tests de `renderer-bootbake-webgpu.test.mjs` passent**, mais utilisent un
**GPUDevice simulé dans Node**. Ils vérifient les sources embarquées, allocations, vues,
répartitions de compute, mips et libérations ; leurs fonctions de soumission et leurs valeurs
de timestamp sont instrumentées. La source l’indique explicitement. Le banc natif
`tests/ferro/boot-bake-webgpu.py` **n’est pas appelé** par ce workflow. Il n’y a donc ici ni
cuisson WebGPU matérielle, ni cuisson WebGPU SwiftShader, ni nouvelle mesure matérielle du
budget de cuisson. [Source du contrat à la tête qualifiée](https://github.com/M4D135/FERRO/blob/ffca25755228443462672fd8c9b5e8fad962431f/tests/ferro/renderer-bootbake-webgpu.test.mjs).

Un vrai essai navigateur passe : `renderer-camera-relative.test.mjs` ouvre **WebGL2** avec
Chrome headless et l’argument **`--use-angle=swiftshader`**. Il vérifie la compilation et les
pixels des projections de cockpit, l’occlusion, les reflets et la présentation MSAA. Il
exécute les shaders WebGL2 ; il ne valide pas les shaders WebGPU ni les performances du GPU
matériel. Le nom effectif de l’adaptateur n’est pas journalisé par ce test.
[Source de l’essai navigateur](https://github.com/M4D135/FERRO/blob/ffca25755228443462672fd8c9b5e8fad962431f/tests/ferro/renderer-camera-relative.test.mjs).

Le workflow ne relance pas non plus Naga : il contrôle les sources générées déjà présentes.
Les noms de tests mentionnant Naga ou le GPU ne constituent pas une mesure matérielle.

## Artefacts et limites

L’[API des artefacts de ce run](https://api.github.com/repos/M4D135/FERRO/actions/runs/48960168113/artifacts)
renvoie **`total_count: 0`**. Le workflow ne comporte aucune étape d’upload. Le ZIP est construit
et vérifié dans le job, mais aucun ZIP ni capture n’est publié comme artefact Actions par ce run.
Les preuves conservées ici sont les réponses API, le journal du job, le workflow exact et les
extraits de sources nécessaires pour interpréter le mode GPU.

La CI verte est celle de `qualification.yml`. Elle n’exécute pas le workflow spécialisé
`qualification-opacity.yml` ni sa comparaison historique EMPRISE 0.3.15 → 0.3.55. Le verdict
rouge de cette comparaison locale demeure documenté dans FERRO et n’est pas annulé par ce run.
Ni une course Bitume complète, ni le gameplay EMPRISE complet, ni les performances sur le Mac
ne sont qualifiés par cette CI. Aucun commit, publication, relancement ou nouvelle exécution
CI n’a été effectué pour récupérer ce bilan.
