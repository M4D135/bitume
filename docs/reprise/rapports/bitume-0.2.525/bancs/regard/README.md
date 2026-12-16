# REGARD en mémoire de tuile sur Apple M5

**16 décembre 2026.** Les deux variantes Metal de cette mire reproduisent bit pour bit la couleur HDR résolue, la profondeur minimale et la carte de visibilité de la voie à passes séparées. La variante directe économise **1,738 ms en médiane sur 32 paires** dans le contrôle où chacun des quatre échantillons porte une profondeur différente. Ce temps concerne la mire complète et inclut le calcul de visibilité. Il ne s’ajoute pas au gain du [banc précédent](../metal/README.md).

## Protocole

La référence est `FERRO/src/ferro/webgpu-renderer.js` au commit `f0f1033`, fonctions `RESOLVE_PHOTO`, `REGARD` et `retenirRegard`. L’exécutable compare deux chemins Metal natifs à 3420 × 2146, MSAA 4×. Il compile le MSL à l’ouverture, puis vérifie la sortie sur toute l’image avant quatre paires de préchauffage et les mesures alternées AB puis BA.

- **A** stocke les cibles RGBA16Float et Depth32Float 4×, les résout dans une deuxième passe, puis relit la profondeur 4× dans un calcul séparé pour REGARD.
- **B** garde les échantillons en mémoire de tuile 16 × 16. La mire écrit explicitement la même profondeur dans la cible de profondeur et dans une couleur R32Float auxiliaire locale. La résolution HDR reprend les quatre échantillons dans le même ordre. Le filtre matériel de profondeur conserve le minimum. REGARD lit les valeurs individuelles du miroir avant sa disparition.
- **B direct** écrit la couleur résolue dans une texture séparée. Un fil par carré lit les quatre coordonnées voulues dans le bloc de la tuile. Les couleurs du bloc restent intactes pendant ces lectures. **B partage** dépose les quatre valeurs par carré en mémoire partagée, 256 octets par tuile. Une barrière synchronise les lecteurs. La couleur est résolue sur place.

Les temps GPU proviennent de chaque commande complète, sans transferts de contrôle vers le CPU. La sortie courante est une texture R32Float de 855 × 537. La copie supplémentaire des quatre échantillons est active uniquement pendant le contrôle.

## Résultats

Chaque ligne porte sur 32 paires. Le gain correspond à la médiane des différences A − B calculées paire par paire. La fréquence du GPU et la charge concurrente n’ont pas été isolées. Les durées de A varient sensiblement entre les séries.

| Écriture de la mire | B | Médiane A | Médiane B | Gain | Paires gagnées |
|---|---|---:|---:|---:|---:|
| Par pixel | [direct 1](serie-1-direct.jsonl) | 4,679 ms | 1,881 ms | 2,788 ms | 32 |
| Par pixel | [partage 2](serie-2-partage.jsonl) | 4,978 ms | 3,464 ms | 1,536 ms | 32 |
| Par pixel | [partage 3](serie-3-partage.jsonl) | 4,552 ms | 2,005 ms | 2,542 ms | 32 |
| Par pixel | [direct 4](serie-4-direct.jsonl) | 5,986 ms | 3,469 ms | 2,628 ms | 31 |
| Par échantillon | [direct](serie-variation-direct.jsonl) | 4,093 ms | 2,340 ms | 1,738 ms | 32 |
| Par échantillon | [partage](serie-variation-partage.jsonl) | 4,096 ms | 2,384 ms | 1,641 ms | 32 |

Les [deux](m5.jsonl) [premières séries](m5suite.jsonl) de mise au point, avec mémoire partagée et écriture par pixel, donnaient 0,624 et 1,934 ms de gain médian. Il faudra répéter les contrôles avec une scène réelle avant de choisir une variante.

## Complétude

Les 7 339 320 pixels, dont 917 415 partiellement couverts, passent les comparaisons. Les 459 135 blocs fournissent 1 836 540 profondeurs brutes. Les échantillons 0, 1, 2 et 3 sont lus respectivement en (0,1), (2,0), (1,3) et (3,2) dans leur carré de 4 × 4. La dernière rangée de blocs contient deux lignes. Les 1 710 lectures au-delà du bord sont ramenées à la dernière ligne valide. Les deux voies prennent le maximum et linéarisent avec les mêmes plans de 0,04 m et 230 m.

Les sorties brutes et finales concordent bit pour bit entre les deux chemins. Le contrôle CPU indépendant exige la profondeur brute et minimale exacte, puis une erreur relative maximale de 0,00051 sur la couleur en demi-précision et 0,000002 sur la distance en float. Remplacer les prises individuelles par la profondeur minimale de chaque pixel changerait **43 044 blocs** dans la mire par pixel et **112 244** dans celle par échantillon.

## Rejouer

Dans ce dossier, sur Apple Silicon avec MSAA 32 bits par composante, macOS 15 ou ultérieur et un SDK macOS récent, lancer les commandes suivantes. Le script retire l’exécutable temporaire à sa sortie. Aucun composant externe n’est téléchargé.

```sh
zsh mesurer.zsh 32 direct pixel > nouvelle-directe.jsonl
zsh mesurer.zsh 32 partage pixel > nouvelle-partagee.jsonl
zsh mesurer.zsh 32 direct echantillon > nouvelle-directe-4x.jsonl
zsh mesurer.zsh 32 partage echantillon > nouvelle-partagee-4x.jsonl
```

Le code de sortie doit être zéro. Un écart numérique bloque la mesure. Chaque fichier contient l’identité du GPU, les contrôles, la durée de chaque paire, les médianes et le 95ᵉ percentile.

## Limite à traiter dans le jeu

Le miroir R32Float local est fidèle ici parce que le fragment fournit explicitement sa profondeur. Dans le jeu, les triangles inclinés, les biais de profondeur, les découpes et les transparences peuvent écrire la profondeur autrement. Une copie de la profondeur au centre du pixel ne restitue pas les valeurs MSAA du rasteriseur. Le mode par échantillon est un témoin de précision. Appliqué à tous les matériaux, il pourrait multiplier le coût d’éclairage et annuler le gain.

Avant intégration, mesurer un véritable tronçon avec feuillage, ciel, cockpit, transparences et pluie. Contrôler à la fois les zones où la profondeur change sans couleur et celles où seule la couleur change. Comparer les échantillons au tampon de profondeur matériel, puis vérifier sur plusieurs images la visibilité de l’herbe. Aucune cadence de jeu n’est déduite de ce prototype.
