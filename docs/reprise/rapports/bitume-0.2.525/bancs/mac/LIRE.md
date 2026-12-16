# BITUME p65 sur Mac Apple Silicon

Avec Node 24.18.0, depuis ce dossier externe, remplacer le chemin par celui du dépôt p65. Le banc utilise PhysX 5.12.0 WASM embarqué. Aucun paquet, réseau, GPU ou outil de compilation à installer.

```sh
DEPOT="/chemin/vers/bitume"
node p65.mjs "$DEPOT" > controle.jsonl
cmp passages.jsonl controle.jsonl
node p65.mjs "$DEPOT" --complet > pas.jsonl
```

La sonde observe en mémoire le processus de `verifications/determinisme-simulation.test.mjs --physx-worker`. Elle ne produit le JSONL qu’après vérification du SHA-256 de `determinisme-p65.json` et comparaison stricte du banc avec les 54 empreintes, couches, scènes et bilans. La sortie standard est réservée aux données. Les diagnostics vont sur stderr.

**Horloge.** La première ligne décrit les séries 0 à 2, Val-Brûlé sec, Port-Sable pluie et Baïkal neige. Chaque série commence sur la grille au pas 0. Le champ `pas` indique le numéro n de la commande et du résultat à n/120 seconde, départ arrêté compris. Le vert arrive aux pas 755, 748 et 749. La retenue cesse au pas suivant. Sur le sec uniquement, injecter le feu moteur à 8 s, avant le pas 961, avec `chocFeu = 30 m/s`. À ce pas, la consigne de gaz vaut 1 et la commande transmise vaut 0,8423295454545454.

**Relecture.** `passages.jsonl` contient 99 états clés. `--complet` fournit les 6 480 pas et les 3 grilles, avec `commandes` par identifiant pour les 12 voitures. Comparer `entree` du joueur à l’entrée de course et `conduite` à l’entrée de conduite après limitations. Ne pas appliquer les limitations deux fois. Gaz et frein sont normalisés de 0 à 1, volant de −1 à +1. Certains rivaux ont une commande neutre sans aide pendant leur réaction au départ.

**Repères.** La grille contient [id, x, y, z, qx, qy, qz, qw]. Position et vitesses du joueur sont en axes monde, Y vers le haut. Repère local +X avant, +Z droite. Les suffixes indiquent les unités SI ou tr/min. `s_m` est l’abscisse curviligne, `d_m` l’écart latéral positif à droite, `v_m_s` la vitesse signée dans le plan de la voiture. `charges_N` suit l’ordre avant gauche, avant droite, arrière gauche, arrière droite. `contacts` compte les points PhysX de toute la scène sur ce pas. Une valeur moteur absente est notée null.

Ces mesures contrôlent le moteur actuel. Les trajectoires servent à localiser le premier écart du futur port natif.

## Comparer deux simulations complètes

```sh
node comparer.mjs pas.jsonl natif.jsonl
```

Le premier fichier est la référence créée avec `--complet`. Le second suit le même schéma. Les 3 grilles et les 6 480 pas doivent se suivre à 120 Hz. Les métadonnées moteur peuvent différer et sont alors affichées. Les paramètres de course, les événements ordonnés, les commandes des 12 voitures, les états du joueur et le nombre de points de contact sont comparés. Les coordonnées individuelles des contacts ne figurent pas dans l’export.

Le premier écart donne la série, le pas, le champ et les deux valeurs. Le comparateur donne aussi les maxima absolus par grandeur, la distance euclidienne des vecteurs et l’angle entre orientations en radians. Les indices commencent à zéro. Les composantes de quaternion sont comparées au signe global près, y compris sur la grille. Aucune tolérance ni aucun arrondi ne sont appliqués.

Le code de sortie vaut 0 en cas d’accord, 1 si des valeurs divergent et 2 en cas de comparaison impossible ou interrompue, notamment sur un fichier tronqué, un pas sauté ou une fréquence différente. En cas d’arrêt, les maxima portent sur les seuls états déjà lus.
