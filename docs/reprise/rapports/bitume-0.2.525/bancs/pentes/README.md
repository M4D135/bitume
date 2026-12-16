# REGARD sur triangles inclinés · Apple M5, 16 décembre 2026

**Conserver la profondeur D32Float du rasteriseur pour REGARD.** Sur cette mire, les trois variantes qui reconstruisent la profondeur dans une couleur R32Float échouent à reproduire tous les échantillons. Le meilleur miroir laisse encore 80 045 blocs de visibilité différents. Les deux variantes qui gardent la véritable profondeur 4× donnent des résultats identiques, avec un coût variable. Garder la voie de référence pour l’instant.

## Ce que vérifie la mire

Le banc dessine 884 triangles inclinés en 26 × 17 paires superposées, à 3420 × 2146 en MSAA 4×. Les trois sommets ont des W différents. Un tiers des cases rassemble les profondeurs vers le plan lointain. Le test de profondeur est inférieur ou égal. La passe de géométrie laisse au rasteriseur la profondeur et la couverture. La mire couvre 16 921 248 échantillons et contient 157 839 pixels partiellement couverts. Le fond vaut 1.

La référence A conserve RGBA16Float et Depth32Float 4×. Elle résout la couleur avec la pondération HDR de FERRO `f0f1033` et la profondeur par le minimum. Un calcul indépendant lit le tampon D32 4× pour former REGARD. Dans chaque bloc de 4 × 4, les coordonnées (0,1), (2,0), (1,3), (3,2) correspondent aux échantillons 0 à 3. Le maximum est linéarisé entre 0,04 et 230 m. La dernière rangée occasionne 1 710 lectures ramenées au bord.

Le contrôle GPU/CPU compare bit à bit les sorties A et B sur les 7 339 320 pixels, les 29 357 280 profondeurs brutes, les 1 836 540 prises de REGARD et ses 459 135 valeurs finales. Il vérifie aussi le minimum de profondeur A en reprenant les quatre valeurs brutes. Aucune tolérance ni correction de profondeur. Tous les chemins ont donné des couleurs, une couverture et des minima identiques. Ce constat seul masquerait les erreurs ci-dessous.

## Miroirs rejetés

| Écriture du miroir dans B | Échantillons différents | Écart maximal en ULP | Blocs REGARD différents | Erreur maximale |
|---|---:|---:|---:|---:|
| [Position du fragment](centre.jsonl) | 16 921 248 | 150 274 | 242 494 | 7,9324 m |
| [Position avec sample_id](positionEchantillon.jsonl) | 16 921 248 | 150 274 | 242 494 | 7,9324 m |
| [Z/W interpolé par échantillon](interpolant.jsonl) | 6 102 932 | 6 | 80 045 | 0,317 mm |

Une ULP représente ici un pas entre nombres float32 positifs. Le compteur `miroir_distinct` porte sur les quatre échantillons de chaque pixel. L’attribut `sample_id` n’a changé aucune valeur dans cette implémentation. Les deux premières variantes ont émis 73 valeurs supérieures à 1. L’interpolant `sample_no_perspective` limite l’erreur absolue de profondeur à 1,79 × 10⁻⁷. Il reste 5 097 731 écarts d’une ULP et 123 255 écarts sur les bords. La précision requise est stricte. La moindre différence interrompt le test avant les mesures de temps.

## Deux voies exactes

`hybride` écrit la couleur HDR résolue directement dans une texture de sortie. `enPlace` réplique la couleur pondérée dans les quatre emplacements de la tuile avant résolution matérielle. Les deux voies stockent le D32 4× et délivrent aussi son minimum par `StoreAndMultisampleResolve`. REGARD continue à échantillonner le D32 matériel. La source HDR 4× reste locale à la tuile.

Chaque série alterne 32 paires AB et BA après contrôle et quatre paires de préchauffage. Les lectures de contrôle sont exclues des mesures. Les valeurs sont les médianes de A moins B pour chaque paire, en millisecondes GPU. Un gain positif favorise B.

| Mire | B | Première série | Deuxième série | Paires gagnées par B |
|---|---|---:|---:|---:|
| Aplats | enPlace | [−0,834](enPlace-1.jsonl) | [−0,882](enPlace-3.jsonl) | 1/64 |
| Aplats | hybride | [−0,807](hybride-2.jsonl) | [−0,808](hybride-4.jsonl) | 0/64 |
| HDR variable par pixel | enPlace | [+0,024](detail-enPlace-1.jsonl) | [+0,746](detail-enPlace-3.jsonl) | 38/64 |
| HDR variable par pixel | hybride | [+1,140](detail-hybride-2.jsonl) | [+0,748](detail-hybride-4.jsonl) | 36/64 |

Les aplats reproduisent la perte de temps du [premier essai hybride](hybride.jsonl). Les mesures HDR varient fortement, de −10,38 à +9,13 ms selon la paire. La charge concurrente et la fréquence du GPU ne sont pas contrôlées. Aucun avantage stable en course n’est démontré. Les deux mires conservent la même géométrie. Le HDR variable est une couleur procédurale par pixel, sans simulation du coût des matériaux du jeu. Reste à tester la scène réelle, le biais de profondeur, les découpes et les transparences.

## Reproduction

Exécuter depuis ce dossier sur Apple Silicon, macOS 15 ou ultérieur avec SDK macOS récent. L’exécutable temporaire est retiré après chaque commande. Les tests de miroir demandent le MSAA R32Float. Le code de sortie 3 signale une différence numérique prévue pour ces témoins négatifs, le code 2 une erreur du banc. Les 32 paires sont demandées, puis exécutées uniquement si tous les contrôles sont verts.

```sh
zsh mesurer.zsh 32 hybride plat
zsh mesurer.zsh 32 enPlace plat
zsh mesurer.zsh 32 hybride detail
zsh mesurer.zsh 32 enPlace detail
zsh mesurer.zsh 32 centre plat
zsh mesurer.zsh 32 positionEchantillon plat
zsh mesurer.zsh 32 interpolant plat
```
