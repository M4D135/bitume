# Temps d’image mesurés sur le Grand Huit

## Réception de la 0.2.405

La comparaison finale sur le MacBook Air M5 alterne le témoin 0.2.402 (`568a12e4`) et le HTML livré 0.2.405 (`e523253a`). Pour chaque réglage, la seconde paire inverse l’ordre des versions. Aucune autre capture et aucun banc Node de cette session ne tournent pendant la série. Chaque plage ci-dessous donne les deux valeurs observées sur le même trajet de 12 secondes.

| HTML | Rétros | Image p50, ms | Image p95, ms | Pire intervalle, ms | CPU boucle p95, ms | GPU principal p95, ms | Images >50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.2.402 | Sans | 16,7–16,8 | 18,4–24,1 | 28,8–39,8 | 11,3–12,4 | 16,38–18,94 | 0 |
| 0.2.402 | Avec | 17–17,2 | 25,2–26,9 | 31,9–32 | 16,2–16,3 | 16,12–17,5 | 0 |
| 0.2.405 | Sans | 16,7–16,8 | 22,1–23,4 | 29–35,3 | 13,6–13,7 | 17,3–18,22 | 0 |
| 0.2.405 | Avec | 19,2–19,5 | 26,4–28,4 | 29,6–51,5 | 20,5–21,8 | 17,76–18,81 | 2 |

L’ordre, les huit passages, les événements de la course, les appels de rendu, les vues effectivement rendues dans les miroirs et les requêtes GPU perdues sont conservés avec les deux SHA complets. [Reçu du comparatif 402–405](LIVRAISON-402-405.json)

Entre les passages avec et sans rétros, l’écart moyen de p95 CPU monte de 4,40 à 7,50 ms. Les vues des miroirs soumettent moins de triangles en 0.2.405 et leur nombre d’appels augmente. Ce calcul a été confié à un agent Antigravity sur le Mac et vérifié sur les huit relevés. [Comparaison par vue de rétroviseur](RETROVISEURS.md).

Depuis la racine du dépôt, sur un poste équipé de Chrome et d’un GPU WebGPU natif, avec une copie du HTML 0.2.402 au chemin fourni à `--temoin`.

```sh
python3 tools/qualification/chronometrer-grand-huit.py dist/bitume.html /tmp/chronos-bitume livraison --temoin /chemin/bitume-0.2.402.html
```

## Essais préparatoires

Sur le MacBook Air M5 à 10 cœurs GPU, le passage avec rétroviseurs du HTML `ddf8ad62` coûte davantage que celui de la 0.2.402. L’intervalle entre deux images au 95e centile atteint 27,5–31,1 ms, contre 20,4–20,9 ms en 0.2.402. La plus longue image atteint 56,7 ms. Les chiffres ci-dessous décrivent deux répétitions de chaque réglage.

| HTML | Rétros | Image p95, ms | Pire intervalle, ms | CPU boucle p95, ms | GPU principal p95, ms |
| --- | --- | ---: | ---: | ---: | ---: |
| 0.2.402, `568a12e4` | Sans | 17,5–18,8 | 18,4–36,1 | 3,3–7,5 | 14,88–17,96 |
| 0.2.402 | Avec | 20,4–20,9 | 22,4–24,1 | 7,9–9,5 | 14,48–15,07 |
| 0.2.403, `259d214d` | Sans | 18,1–18,3 | 19,5–20,8 | 4,8 | 13,89–14,42 |
| 0.2.403 | Avec | 18,1–18,5 | 19,0–35,9 | 4,5–4,6 | 12,52–12,98 |
| 0.2.404 intermédiaire, `5a861419` | Sans | 18,3–18,4 | 18,9–20,1 | 3,6–4,1 | 14,55–15,27 |
| 0.2.404 intermédiaire | Avec | 19,7–19,8 | 22,1–23,7 | 5,0–5,5 | 14,62–14,81 |
| 0.2.404, `ddf8ad62` | Sans | 21,1–26,2 | 44,7–51,0 | 4,5–5,8 | 19,99–20,19 |
| 0.2.404, `ddf8ad62` | Avec | 27,5–31,1 | 48,0–56,7 | 16,8–17,2 | 18,22–21,76 |

Les chronométrages GPU portent sur la vue principale. Les temps CPU de boucle et les intervalles comprennent le travail des rétroviseurs. Dans les deux séries avec rétros de `ddf8ad62`, on compte 684 et 782 vues de rétro depuis le début de la chauffe. Les requêtes d’horodatage GPU n’aboutissent pas à chaque image. Les deux passages avec rétros ont livré 389 et 525 valeurs GPU et perdu 133 et 101 requêtes. Les plages courtes, les heures différentes et la charge du Mac limitent l’interprétation du coût d’un composant isolé. [Mesures, environnement et seize reçus de passage](MESURES-M5.json)

Une deuxième série alterne immédiatement les deux candidates avec rétroviseurs. Dans l’ordre `5a861419`, `ddf8ad62`, `5a861419`, les intervalles p95 mesurent 19,9, 20,5 et 22,4 ms. Les temps CPU p95 sont de 4,9, 5,2 et 12,0 ms. Le pic CPU de la première série ne se reproduit pas à code identique. Ce contre-essai situe `ddf8ad62` entre les deux passages de la candidate précédente. Les contre-essais conservent le même réglage, les mêmes 3 s de chauffe et les mêmes 12 s de mesure. [Trois contre-essais et reçus](CONTRE-ESSAI.json)

Une variante à parcelles d’herbe regroupées uniquement dans les rétros (`df8b73f3`) a été encadrée de deux passages 0.2.402. L’intervalle p95 passe de 22,8 à 24,9 puis 23,4 ms et le GPU principal de 15,60 à 17,24 puis 15,47 ms. Le coût CPU de cette variante se situe entre les deux témoins. Aucun des trois passages ne dépasse 50 ms. [Mesures de la variante](VARIANTE-RETROS.json)

Chrome 158.0.8127.37 utilise WebGPU natif sur Metal. Le document est visible, Chrome fonctionne en mode headless et l’horloge est réelle. Pour chaque HTML, l’ordre est sans, avec, avec, sans. Chaque passage chauffe 3 s puis mesure 12 s. F1 en pilotage IA, Grand Huit, graine du circuit 359, graine de séance 18496, soleil d’été, qualité Fine, cockpit 1280 × 800 à DPR 1, départ à l’abscisse 160 m et à 44 m/s. Un contrôle exige que les miroirs aient effectivement rendu des images. L’alimentation relevée en fin de dernière série est la batterie, à 88 %.

```sh
python3 tools/qualification/chronometrer-grand-huit.py dist/bitume.html /tmp/bitume-chronos local
```

Ces séries préparatoires portent sur l’empreinte complète `ddf8ad62951bb639153e33540e6fde1f802b8751b69ebba2e4d816c71b214532`. Le protocole peut être relancé sur un autre build pour vérifier son coût.
