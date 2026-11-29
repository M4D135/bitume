# C1 — dessins effectifs, banc macOS comparable

Source : [run 46258815796](https://github.com/M4D135/bitume/actions/runs/46258815796), job `141333531896`, artefact `15310240048`, commit `a4e8c2eb4b2205490a9d9765c339a2e499d67720`.

Avant : 0.2.369 ; après : 0.2.370. Neuf paires comparables, 18 mesures recevables. VM macOS 15.8.2 arm64, Chrome 158.0.8127.37, WebGPU matériel Apple. Vue poursuite, jour, été, graine 31 ; qualité demandée `high`, image 1280 × 720 ; 20 secondes réelles après 1 seconde de chauffe. Profil rendu identique sur les 18 mesures : `gpuModeste=true`, MSAA 0, carte d’ombres échelle 1, ombres actives sans PCSS, reflets désactivés, rétroviseurs 2 glaces à 30 Hz.

Les valeurs ci-dessous proviennent exclusivement de `banc.renduPrincipal` : le nombre de dessins, leurs intervalles et les images effectivement dessinées par seconde. Les temps sont en millisecondes ; les IPS sont des dessins par seconde.

| Circuit | IPS avant | IPS après | Δ IPS | p95 avant | p95 après | Δ p95 | Pire avant | Pire après | Δ pire |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 · Circuit des Longues Ombres | 44,56 | 35,47 | -9,09 | 35,00 | 83,00 | +48,00 | 1251,40 | 816,50 | -434,90 |
| 1 · Promenade de la Corniche | 59,30 | 54,80 | -4,50 | 18,80 | 28,80 | +10,00 | 83,30 | 233,00 | +149,70 |
| 2 · Boucle des Eaux Dormantes | 50,30 | 50,75 | +0,45 | 31,70 | 33,20 | +1,50 | 719,50 | 908,20 | +188,70 |
| 3 · Circuit du Second Écho | 50,25 | 47,26 | -2,99 | 32,50 | 37,90 | +5,40 | 968,60 | 587,80 | -380,80 |
| 4 · Passe du Beau Temps | 47,75 | 53,11 | +5,36 | 34,30 | 19,20 | -15,10 | 1370,30 | 1382,90 | +12,60 |
| 5 · Lacets de l’Aiglière | 51,15 | 54,12 | +2,97 | 33,30 | 19,70 | -13,60 | 637,50 | 719,00 | +81,50 |
| 6 · Descente des Freins Chauds | 57,40 | 57,15 | -0,25 | 19,00 | 19,00 | +0,00 | 180,70 | 235,40 | +54,70 |
| 7 · Circuit de la Glace Vive | 46,41 | 54,25 | +7,84 | 35,30 | 19,20 | -16,10 | 867,70 | 1168,90 | +301,20 |
| 8 · Autodrome des Alizés | 49,05 | 51,36 | +2,31 | 32,80 | 19,50 | -13,30 | 1388,60 | 1420,80 | +32,20 |

**Critères p95 ≤ 16,7 ms et pire ≤ 29 ms : 0/9 circuits conformes avant et 0/9 après.** Chaque p95 et chaque pire intervalle dépassent leur seuil, dans les deux variantes.

Le circuit 5 avant comporte 1 024 callbacks et 1 023 dessins effectifs ; les 17 autres mesures ont autant de dessins que de callbacks. Les valeurs p95/pire sont identiques entre les deux séries dans cette campagne, mais leurs compteurs et leur définition restent distincts. Les IPS calculées depuis le nombre de callbacks et la durée arrondie du rapport peuvent également différer de 0,01 des IPS effectives enregistrées.

Une seule passe par version et circuit, dans un ordre avant puis après sur la même VM. Δ signifie après moins avant et décrit cette observation ; ces écarts ne sont pas attribuables causalement à C1 sans répétitions. Les durées de simulation peuvent varier à cause du plafonnement des longs intervalles. La qualification du Mac utilisateur à 1390 × 1295 reste distincte.
