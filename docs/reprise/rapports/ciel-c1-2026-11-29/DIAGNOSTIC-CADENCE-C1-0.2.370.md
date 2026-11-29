# C1 — diagnostic de cadence de la candidate 0.2.370

Date : 29 novembre 2026. **Aucun nouveau banc, aucun correctif runtime et aucun seuil modifié.**

La relecture des dix-huit rapports natifs ne permet pas d’attribuer une régression précise à C1.
Elle montre cependant que les lenteurs de Forêts et de Sierra ne se limitent pas au démarrage.
La qualification de cadence reste négative sur la VM Mac utilisée ; celle du Mac de David reste à faire.

## Données et portée

Source : [campagne 46258815796](https://github.com/M4D135/bitume/actions/runs/46258815796),
commit `a4e8c2eb4b2205490a9d9765c339a2e499d67720`, artefact `15310240048`.
Les [dix-huit rapports bruts](BANC-MACOS-0.2.369-0.2.370.zip) sont conservés dans le dépôt :
149 900 octets, SHA256 `c4b5336f0f3193c8c186de829c480664ef00706ab2091d7cd1c4cb9ad1e6747e`.

Le protocole demeure 20 secondes natives après une seconde de chauffe, en 1280 × 720.
Les neuf paires ont le même profil complet : high effectif modeste, MSAA 0, ombres actives,
échelle de carte d’ombre 1, sans PCSS ni reflets. Il n’y a qu’une passe par variante et circuit,
toujours avant puis après. La contention de la VM est inconnue.

Les calculs ont été réalisés avant la perte de l’exécuteur Linux. Cette synthèse reprend leurs
résultats vérifiés ; elle ne prétend pas reproduire octet pour octet un fichier local devenu
inaccessible. Les archives sources déjà publiées restent la référence.

## Trois durées à distinguer

`preparationMs` va de 2 051,1 à 6 651,4 ms, avant la fenêtre du banc.
Le pire intervalle de toute la séance va de 2 233,2 à 6 335,1 ms : il débute à 0,0083 s dans
16 rapports sur 18, puis à 2,224 s et 2,626 s dans les deux rapports Ovale. Ce compteur n’est
ni une durée de préparation, ni le maximum de la seule fenêtre chronométrée.

Dans les vingt secondes du banc, après la chauffe, les pires intervalles restent compris
entre **83,3 et 1 420,8 ms**. Leurs deux bornes sont dans la fenêtre mesurée.
Les écarter au titre d’un démarrage déjà exclu de la mesure serait incorrect.

Les rapports recensent 5 à 11 créations de ressources pendant une séance, sans horodatage ni
durée de création. Ce compteur ne suffit pas à conclure qu’une compilation provoque les pauses.
Le banc lance sa référence directement ; le parcours normal appelle aussi les phases de
préchargement et de chauffe. Cette différence existe avant C1.

## La fin de séance

Les deux colonnes de droite portent sur les dernières 240 observations du journal de séance.
Elles couvrent des durées et portions de route différentes selon la vitesse de rendu :
elles décrivent une persistance éventuelle, sans constituer une seconde comparaison contrôlée.

| Circuit | Dessins/s, banc entier | p95 rAF du banc, ms | p95 rAF, 240 dernières, ms | p95 CPU, 240 dernières, ms |
|---|---:|---:|---:|---:|
| 0 · Forêts du Pacifique | 44,56 → 35,47 | 35 → 83 | 33 → 54 | 24 → 43,2 |
| 1 · Marseille | 59,3 → 54,8 | 18,8 → 28,8 | 18,9 → 19,5 | 15,8 → 17,7 |
| 2 · Karst et lagon | 50,3 → 50,75 | 31,7 → 33,2 | 19,2 → 18,9 | 15,2 → 13,1 |
| 3 · Sierra | 50,25 → 47,26 | 32,5 → 37,9 | 18,8 → 35 | 11,4 → 27,7 |
| 4 · Nord Atlantique | 47,75 → 53,11 | 34,3 → 19,2 | 18,9 → 18,7 | 13,3 → 13,8 |
| 5 · Route des Cimes | 51,15 → 54,12 | 33,3 → 19,7 | 19 → 18,7 | 13,9 → 12,9 |
| 6 · Larche | 57,4 → 57,15 | 19 → 19 | 19 → 18,8 | 9,8 → 7,3 |
| 7 · Baïkal | 46,41 → 54,25 | 35,3 → 19,2 | 31,3 → 18,9 | 17 → 11,5 |
| 8 · Ovale des Forges | 49,05 → 51,36 | 32,8 → 19,5 | 19 → 18,7 | 14,6 → 11,3 |

Forêts passe de 24 à 43,2 ms de p95 CPU dans cette fin de séance ; Sierra de 11,4 à 27,7 ms.
À Sierra, la moyenne CPU augmente de 56,6 %, alors que les appels de dessin principaux
augmentent de 3,6 % et les triangles de 1,5 %. La simulation moyenne passe aussi de 2,72 à
4,28 ms. La différence n’isole donc pas une cause propre aux ombres ou au rendu.

## Ce que le changement C1 permet de conclure

C1 n’ajoute pas de shader, de passage de rendu, de texture, de densité, de nombre d’objets
ou de calcul trigonométrique exécuté à chaque image. Il change la direction du soleil et
la profondeur de couverture des ombres. Leur demi-largeur XY reste 68 m ; la profondeur
passe d’environ 164–241 m à 434–479 m. Une sélection différente des objets contribuant
aux ombres reste une hypothèse plausible à mesurer, pas une cause démontrée.

Le remplacement du plancher de sinus 0,25 par 1e-6 a **exactement zéro effet dans ces neuf
bancs de jour** : à 18–20°, le sinus reste au-dessus de 0,25. Le retirer ne corrigerait pas
les mesures présentes et réintroduirait le défaut de couverture au lever/coucher.

Aucune modification runtime supplémentaire n’est retenue à partir de ces seuls résultats.
La chauffe d’une seconde et les critères p95 ≤ 16,7 ms / pire ≤ 29 ms restent inchangés.
Un diagnostic matériel ultérieur devra horodater passivement les phases et ressources sur
le même matériel et la même scène. Ce travail distinct n’a pas été présenté comme exécuté.

[Données structurées](DIAGNOSTIC-CADENCE-C1-0.2.370.json) ·
[réception du banc](RECEPTION-BANC-MAC-0.2.370.json) ·
[tableau des dessins](TABLEAU-DESSINS-MACOS.md).
