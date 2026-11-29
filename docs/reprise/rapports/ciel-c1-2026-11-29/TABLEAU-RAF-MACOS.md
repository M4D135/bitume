# C1 — callbacks rAF, banc macOS comparable

Source : [run 46258815796](https://github.com/M4D135/bitume/actions/runs/46258815796), job `141333531896`, artefact `15310240048`, commit `a4e8c2eb4b2205490a9d9765c339a2e499d67720`.

Avant : 0.2.369 ; après : 0.2.370. Neuf paires comparables, 18 mesures recevables. VM macOS 15.8.2 arm64, Chrome 158.0.8127.37, WebGPU matériel Apple. Vue poursuite, jour, été, graine 31 ; qualité demandée `high`, image 1280 × 720 ; 20 secondes réelles après 1 seconde de chauffe. Profil rendu identique sur les 18 mesures : `gpuModeste=true`, MSAA 0, carte d’ombres échelle 1, ombres actives sans PCSS, reflets désactivés, rétroviseurs 2 glaces à 30 Hz.

Les p95 et pires intervalles ci-dessous proviennent exclusivement des callbacks rAF natifs (`banc.p95`, `banc.pire`). Ce tableau ne remplace pas celui des dessins effectifs. Tous les temps sont en millisecondes.

| Circuit | p95 avant | p95 après | Δ p95 | Pire avant | Pire après | Δ pire | Callbacks avant | Callbacks après |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 · Circuit des Longues Ombres | 35,00 | 83,00 | +48,00 | 1251,40 | 816,50 | -434,90 | 892 | 710 |
| 1 · Promenade de la Corniche | 18,80 | 28,80 | +10,00 | 83,30 | 233,00 | +149,70 | 1186 | 1096 |
| 2 · Boucle des Eaux Dormantes | 31,70 | 33,20 | +1,50 | 719,50 | 908,20 | +188,70 | 1006 | 1015 |
| 3 · Circuit du Second Écho | 32,50 | 37,90 | +5,40 | 968,60 | 587,80 | -380,80 | 1005 | 946 |
| 4 · Passe du Beau Temps | 34,30 | 19,20 | -15,10 | 1370,30 | 1382,90 | +12,60 | 955 | 1063 |
| 5 · Lacets de l’Aiglière | 33,30 | 19,70 | -13,60 | 637,50 | 719,00 | +81,50 | 1024 | 1083 |
| 6 · Descente des Freins Chauds | 19,00 | 19,00 | +0,00 | 180,70 | 235,40 | +54,70 | 1148 | 1143 |
| 7 · Circuit de la Glace Vive | 35,30 | 19,20 | -16,10 | 867,70 | 1168,90 | +301,20 | 929 | 1086 |
| 8 · Autodrome des Alizés | 32,80 | 19,50 | -13,30 | 1388,60 | 1420,80 | +32,20 | 981 | 1028 |

**Critères p95 ≤ 16,7 ms et pire ≤ 29 ms : 0/9 circuits conformes avant et 0/9 après.** Chaque p95 et chaque pire intervalle dépassent leur seuil, dans les deux variantes.

Une seule passe par version et circuit, dans un ordre avant puis après sur la même VM. Δ signifie après moins avant et décrit cette observation ; ces écarts ne sont pas attribuables causalement à C1 sans répétitions. Les durées de simulation peuvent varier à cause du plafonnement des longs intervalles. La qualification du Mac utilisateur à 1390 × 1295 reste distincte.
