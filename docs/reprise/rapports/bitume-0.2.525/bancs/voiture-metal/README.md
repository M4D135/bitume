# Monoplace BITUME 0.2.525 sur Metal

**Conserver les deux passes pour ce cas.** Sur Apple M5, la couleur en mémoire de tuile coûte environ 0,60 ms de plus sur cette vue extérieure. Les deux variantes préservent les bits de la couleur HDR et des profondeurs. La mesure porte uniquement sur le maillage projeté, sa résolution MSAA et la carte REGARD. Les matériaux complets, le décor, la météo et le jeu en mouvement restent à mesurer séparément.

## Reproduire sur Mac Apple Silicon

macOS 15 ou ultérieur avec les outils de développement Apple et le fichier de données `triangles.bin` décrit dans [EXPORT.md](EXPORT.md). Le script compile un exécutable temporaire, charge le code Metal à l’exécution et retire l’exécutable en sortie. Utiliser un nombre pair de paires entre 2 et 500.

```sh
zsh mesurer.zsh 32 hybride triangles.bin nouvelle.png > nouvelle-hybride.jsonl
zsh mesurer.zsh 32 enPlace > nouvelle-enPlace.jsonl
```

Le programme lit directement les 420 969 sommets dans un tampon Metal partagé. Il écarte les faces arrière, avec faces avant antihoraires, pour séparer la peinture de la doublure du nez. Les 138 147 triangles opaques écrivent la profondeur. Les 2 176 triangles translucides sont ensuite mélangés avec leur alpha, sans écrire la profondeur. Les couleurs linéaires proviennent de l’éclairage simplifié par sommet.

## Comparaison à 3 420 × 2 146 en MSAA 4×

- **A** écrit la couleur RGBA16Float et la profondeur D32 en textures privées. Une seconde passe pondère les quatre couleurs comme RESOLVE_PHOTO et prend la profondeur minimale.
- **B** pondère les mêmes couleurs dans une tuile de 16 × 16. La variante `hybride` écrit directement une texture de sortie. La variante `enPlace` réplique la couleur résolue sur les quatre emplacements avant résolution matérielle. Metal produit le minimum D32 et garde les quatre profondeurs matérielles grâce à `StoreAndMultisampleResolve`.
- Les deux voies exécutent le même calcul REGARD sur les profondeurs originales. Il prend quatre échantillons distincts par bloc de 4 × 4 pixels et convertit le plus lointain en mètres, entre 1 et 24 m.

Avant le chronométrage, le programme compare tous les pixels et refuse une différence. Sur les quatre séries, aucun écart entre A et B pour 7 339 320 pixels, 29 357 280 échantillons de profondeur et 459 135 blocs, avec 1 710 lectures bornées au bord. La silhouette écrivant la profondeur occupe 1 895 320 pixels, dont 9 374 partiellement couverts. Les ombres translucides débordent de cette emprise.

[voiture.png](voiture.png) provient de la sortie B de [validation.jsonl](validation.jsonl). Seule la présentation passe par AgX à exposition 1, adapté de `src/ferro/wgsl/post.wgsl` puis codé en PNG sRGB 8 bits par ImageIO, hors mesure. SHA-256 du tampon RGBA16Float avant cette conversion, identique sur les deux variantes `8d240dba4f41f6be7c364d8a48f61b744ec5d2e7d62324202f4c861375e3b02f`.

## Résultats M5 du 16 décembre 2026

Après quatre paires de chauffe par série, chaque commande GPU est chronométrée de `GPUStartTime` à `GPUEndTime` sur 32 paires d’ordre alterné AB, BA. Les lectures de contrôle et la capture sont exclues. Le surcoût est la médiane des différences B − A par paire, soit le signe opposé à `gain_paire_p50_ms`.

| Série | B | Médiane A en ms | Médiane B en ms | Surcoût en ms |
|---|---|---:|---:|---:|
| 1 | hybride | 1,678 | 2,294 | +0,605 |
| 2 | enPlace | 1,679 | 2,268 | +0,592 |
| 3 | enPlace | 1,679 | 2,268 | +0,597 |
| 4 | hybride | 1,683 | 2,285 | +0,597 |

B prend plus de temps dans 127 des 128 paires des fichiers `serie-*.jsonl`. Ce résultat ne permet ni d’isoler le coût des transferts mémoire ni de prévoir la cadence de la course sous la pluie.
