# BITUME sur macOS · Premier jalon natif

**But proposé** — Conduire la monoplace sur le Circuit des Longues Ombres, douze pilotes, cockpit, rétroviseurs et pluie. Garder la définition physique, les ombres, le niveau de détail et le MSAA 4× de la version Web. Une image à 60 images/s dispose de 16,67 ms.

Le kit contient les mesures, le code des prototypes et des trajectoires de référence. L’application de course macOS reste à construire.

## Versions de référence

Le jeu Web [BITUME 0.2.525](https://github.com/M4D135/bitume/commit/2470d12ca489b936db5ac66b74cb14ed9b2356db) réunit [FERRO 0.3.102](https://github.com/M4D135/FERRO/commit/f0f10338a869993b16058879c999d4f7ee65dc6f), World 0.4.0 et PhysX 5.12.0, physique p65. Les archives sous `docs/reprise/rapports/N0-MAC-20261122/` dans le dépôt contiennent les premiers essais de rendu Metal, SDL GPU et PhysX sur processeur Apple M5.

La cible proposée est Apple Silicon arm64. La simulation utilise C++20 et PhysX CPU. SDL3 traite la fenêtre, les périphériques et le son. Metal assure le rendu. Ces choix restent à valider avec une course jouable et des essais de manettes.

## Ce qui a été exécuté sur M5

### Physique à 120 Hz

Le dossier `mac/` fournit le relevé de référence du moteur actuel, un relevé court de 99 états et les outils de vérification. Il inclut Val-Brûlé sur le sec, Port-Sable sous la pluie et le Baïkal sous la neige. Les trois séries totalisent 6 480 pas de calcul et les commandes des douze voitures. Les 54 empreintes, une par seconde, correspondent au témoin de la version Web exécutée sur macOS arm64 avec Node 24.18.0. Pour régénérer les données complètes dans `mac/`, exécuter `node p65.mjs "$(git rev-parse --show-toplevel)" --complet > complet.jsonl` sur macOS arm64 avec Node 24.18.0.

Une comparaison binaire entre plateformes peut diverger avant même le portage. La même version historique de la simulation donne des résultats distincts sur macOS et Linux ARM. D’abord comparer les deux exécutions sur le même Mac, puis relever la première divergence en commandant les douze voitures avec les mêmes entrées. Mesurer les écarts de trajectoire et de chronométrage avant de rendre les fantômes et records compatibles.

### Couleur et profondeur

Le dossier `metal/` compare deux passes de rendu à une résolution des échantillons directement en mémoire de tuile. Sur une mire de 3 420 × 2 146 avec quatre échantillons par pixel, les deux voies donnent les mêmes couleurs et profondeurs sur 7 339 320 pixels. Le gain médian par paire est de 1,79 ms sur 32 paires.

Le dossier `regard/` inclut les quatre valeurs de profondeur utilisées pour la visibilité du décor par bloc de 4 × 4 pixels. Les remplacer par leur minimum change 43 044 blocs sur la mire. La variante directe préserve les 1 836 540 profondeurs brutes et les 459 135 valeurs agrégées. Sur deux séries de 32 paires, les gains médians sont de 2,79 et 2,63 ms.

Sur une seconde mire avec quatre profondeurs distinctes dans chaque pixel, le gain médian atteint **1,74 ms sur 32 paires**. Garder uniquement le minimum aurait altéré 112 244 des 459 135 blocs.

Les deux essais couvrent des opérations qui se recoupent. Leurs gains ne se cumulent pas. Ces mires écrivent explicitement les profondeurs.

### Triangles inclinés

Le banc `pentes/` confie au matériel la couverture et la profondeur de 884 triangles inclinés. Les trois tentatives de recalcul de profondeur échouent au contrôle bit à bit. Même la meilleure change 80 045 des 459 135 blocs utilisés pour la visibilité. Le plus grand écart de cette variante est de 0,317 mm. Une différence aussi faible peut encore changer une décision d’occultation.

Garder le tampon de profondeur D32Float du GPU préserve les 29 357 280 échantillons, les 7 339 320 pixels et les 459 135 blocs. Sur les aplats de la mire, les deux variantes qui effectuent la résolution HDR en mémoire de tuile coûtent environ 0,8 ms de plus. Sur le motif HDR détaillé, les gains varient de 0,024 à 1,140 ms. Conserver la voie de référence tant que le gain n’est pas régulier sur les scènes du jeu.

### Monoplace du joueur sur Metal

Le banc `voiture-metal/` réutilise la voiture de la 0.2.525. Le modèle compte 145 instances, 140 323 triangles et 420 969 sommets. La pose est fixe. La projection et l’éclairage simplifié sont préparés par Node. Metal dessine les surfaces opaques avec le même sens de face que le jeu, puis traite les surfaces translucides. La capture `voiture-metal/voiture.png` permet d’inspecter le maillage. Elle n’emploie pas les matériaux complets du jeu.

La résolution conserve à l’identique les couleurs, la profondeur et la carte de visibilité. Sur quatre séries de 32 paires, 127 comparaisons favorisent le rendu de référence en deux passes. Le temps médian de référence se situe entre 1,678 et 1,683 ms. Les variantes en mémoire de tuile ajoutent entre 0,592 et 0,605 ms en médiane par paire. La conclusion est limitée à la voiture isolée. Garder les deux passes et mesurer ensuite la scène entière.

Dans cette copie du dépôt, régénérer le fichier projeté en exécutant les commandes suivantes à partir du dossier `bancs/`.

```sh
cd voiture-metal
node export.cjs "$(git rev-parse --show-toplevel)"
zsh mesurer.zsh 32 hybride
zsh mesurer.zsh 32 enPlace
```

### Mesure du jeu actuel

En Max natif sur M5, la 0.2.525 tourne à 13,73 et 15,02 images/s sur deux départs sous pluie modérée. Les deux départs en mode Déluge donnent 14,08 et 13,91 images/s. Le dossier `mesures/` conserve les résultats bruts. Sur la 0.2.524, un essai avec horodatage GPU relève 25 images détaillées sur 120. Les médianes de la scène et de la carte d’ombres sont respectivement de 2,64 et 1,84 millions de triangles soumis. Les intervalles GPU de plusieurs passes se recouvrent. Les additionner donnerait un budget erroné.

### Reproduire les relevés WebGPU

Depuis `mesures/`, avec Playwright disponible dans Node et Google Chrome installé dans Applications, choisir le chemin de la page autonome. Un passage avec la sonde ajoute des requêtes d’occultation et ne sert pas au calcul de la cadence de référence.

```sh
PAGE="/chemin/BITUME-0.2.525.html"
N=156 node averse.cjs "$PAGE" moderee
N=156 AJOUT=prairie-capture.js node averse.cjs "$PAGE" prairie
N=210 node deluge524.cjs "$PAGE" temoin
N=210 AJOUT=visibilite.js node deluge524.cjs "$PAGE" observation
python3 resultats.py temoin
python3 calcul-visibilite.py observation
```

Les dossiers d’origine sont enregistrés sous forme de fichiers JSON dans le kit. Les scripts lisent les dossiers créés par une nouvelle exécution. Le test ouvre le fichier local hors ligne, sélectionne Max et vérifie l’étendue physique ainsi que le nombre de voitures. Sur la 0.2.524, les appels directs qui n’ont laissé passer aucun échantillon regroupent 24,2 à 24,4 % des triangles soumis dans la scène principale. Les lots d’arbres en représentent 77,6 à 79,4 %. Les deux captures instrumentées contiennent 65 relevés au total. Ces pourcentages ne mesurent pas la fraction du temps GPU économisable.

## Première course native à qualifier

1. **Rendu fixe.** Transférer une image réelle avec ses instances, les matrices et les données de matériaux vers le prototype Metal. Reproduire les deux voies de résolution sur cette image. Comparer les échantillons en bordure, les occultations derrière une pente et la carte de visibilité des brins. Conserver les buffers réutilisables et compiler les shaders avant le départ.
2. **Conduite.** Rejouer les trois séries de commandes à 120 Hz. Vérifier la première divergence éventuelle de pose, contacts, pneumatiques, vitesse, trajectoire et classement. Mesurer séparément la simulation, la préparation des objets, la commande de rendu, le GPU et la présentation de l’image.
3. **Tour lancé.** Capturer aux mêmes positions un tour complet sec et un tour sous pluie soutenue, forêt et ligne de départ comprises. Comparer les versions Web et native sur la même machine. Relever les temps médians, les 95e et 99e centiles, les intervalles au-dessus de 16,67 ms et les variations d’herbe à courte distance.
4. **Application.** Ajouter les écrans FerroView, le mélange sonore, clavier, volant, pédalier et manettes. Vérifier l’écran partagé, les sauvegardes, les retours répétés au menu et la mémoire résidente. Contrôler ensuite le jeu en réseau et préparer une application signée, testée hors ligne.
