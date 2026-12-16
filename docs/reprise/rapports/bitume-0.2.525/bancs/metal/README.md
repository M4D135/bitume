# Résolution HDR et profondeur sur Mac Apple Silicon

Ce prototype isolé compare deux façons de résoudre quatre échantillons par pixel à **3420 × 2146**, soit 7 339 320 pixels. La mire synthétique reprend la pondération de couleur de `RESOLVE_PHOTO` dans `FERRO/src/ferro/webgpu-renderer.js` au commit `f0f1033`. Elle sert à vérifier une piste de portage sur M5. Elle ne contient aucune scène du jeu.

## Résultat sur Apple M5 le 16 décembre 2026

Sur [32 paires de mesures](m5.jsonl), **la voie en tuile a gagné 1,792 ms par image en médiane**. Elle a été plus rapide dans les 32 paires, avec un gain compris entre 1,253 et 3,426 ms. Le gain est calculé dans chaque paire avant de prendre la médiane.

| Durée GPU sur la mire | A, deux passes | B, en tuile |
|---|---:|---:|
| Médiane | 3,528 ms | 1,557 ms |
| 95ᵉ percentile | 3,997 ms | 1,951 ms |

Le pilote a compilé les programmes Metal. Les 7 339 320 pixels, dont 917 416 partiellement couverts, ont donné les mêmes couleurs et profondeurs bit pour bit. Tous respectent la tolérance de la référence CPU. Cette mesure justifie d’essayer la résolution en tuile sur une scène de course.

## Utilisation

Sur macOS 15 ou ultérieur avec Apple Silicon et un SDK macOS récent, fermer les tâches GPU concurrentes. Depuis ce dossier, lancer le script avec un nombre pair de paires de mesures.

```sh
zsh mesurer.zsh 32 > nouvelle-mesure.jsonl
```

Le script compile l’hôte C++20 avec ARC et les frameworks système Foundation et Metal, puis efface son exécutable temporaire. Le pilote compile `resolution.metal` en mémoire au démarrage. Aucun téléchargement ni bibliothèque tierce. Pour un essai court, passer `2` et conserver une sortie distincte. Un code de retour non nul invalide le résultat.

Pour contrôler uniquement la syntaxe de l’hôte sans lancer Metal, employer

```sh
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 \
  -fobjc-arc -Wall -Wextra -Werror -fsyntax-only resolution.mm
```

## Comparaison

| Voie | Travail GPU chronométré par image |
|---|---|
| A, deux passes | Dessiner la mire en RGBA16Float et Depth32Float MSAA 4× privés. Stocker ces cibles, relire quatre couleurs et quatre profondeurs par pixel, produire la couleur pondérée et la profondeur minimale. |
| B, une passe | Dessiner la même mire sur des cibles MSAA en mémoire de tuile. Calculer la même pondération par échantillon, répliquer le résultat sur les quatre emplacements, puis sortir couleur et profondeur résolues avec le filtre de profondeur `Min`. |

Le principe du noyau en tuile suit [l’exemple MSAA d’Apple](https://developer.apple.com/documentation/metal/improving-edge-rendering-quality-with-multisample-antialiasing-msaa). La pondération propre à FERRO est `1 / (1 + 2 × max(R,G,B))`. Les deux voies utilisent des accumulateurs float, dans le même ordre de lecture, avant l’arrondi en demi-précision. Les profondeurs de la mire sont 0,25 et 1. Certaines franges ne couvrent que le quatrième échantillon pour détecter un filtre qui conserverait le premier.

Le programme contrôle chaque pixel avant les chronométrages. Les compteurs `couleurs_distinctes` et `profondeurs_distinctes` doivent valoir zéro, bit pour bit. `hors_reference_cpu` doit aussi valoir zéro. Le calcul CPU indépendant emploie la couverture théorique et des poids en double précision, avec une tolérance relative de 0,00051 pour le passage en RGBA16Float et une égalité stricte en profondeur. Le nombre de pixels partiels doit être positif. Un échec arrête le banc avant toute comparaison de temps.

Après quatre paires de préchauffage, le programme alterne AB et BA, avec une commande terminée avant la suivante. Les temps proviennent des horodatages GPU de chaque commande. Les lectures de contrôle et la compilation sont exclues. La dernière ligne indique les médianes et p95 en millisecondes. Une valeur positive pour `gain_paire_p50_ms` indique un avantage de B. Répéter à froid et à chaud pour évaluer la dispersion.

## Limites

- Les cibles MSAA intermédiaires représentent 352 287 360 octets bruts. Une écriture puis une relecture correspondent à 704,6 Mo par image, environ 42,3 Go/s à 60 images/s. Les caches, les compressions et le pilote déterminent les transferts réels. Le banc ne mesure aucun octet de trafic physique.
- Les deux voies partagent la même mire. Une différence de temps inclut la seconde passe et le choix du filtre de profondeur. Le gain ne s’extrapole pas à la cadence d’une course. La mire laisse notamment de côté les ombres, la pluie, le coût des matériaux et le rendu des rétroviseurs.
- Dans FERRO, `REGARD` relit quatre profondeurs MSAA distinctes par bloc de 4 × 4 pixels. Pour passer au stockage local, il faudra aussi conserver ces valeurs ou leur maximum exact avant de libérer la tuile. La profondeur minimale par pixel ne suffit pas. Valider ensuite visibilité, herbe et stabilité des images dans le jeu.
