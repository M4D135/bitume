# BITUME 0.2.526 et Mac Metal 0.1.0

Le [reçu de production](PRODUCTION.json) distingue la page web en ligne du binaire Mac local. Les deux utilisent les mêmes tracés et la même source de géométrie des monoplaces. Les moteurs physiques, les effets de rendu et les chronomètres diffèrent.

## Prairie WebGPU

Le [banc de continuité](../../../../tools/qualification/prairie/README.md) lit les largeurs produites par le GPU. Les dossiers `prairie/final525` et `prairie/final526` gardent les poses et les statistiques par image. Pour reconstruire le bilan depuis ce répertoire, exécuter la commande suivante.

```sh
node ../../../../tools/qualification/prairie/comparer.cjs prairie/final525 prairie/final526 | cmp - prairie/comparaison.json
```

Sous déluge, le banc `deluge.cjs` mesure la course à douze sans cette instrumentation. Les pièces `deluge-a.json` à `deluge-d.json` documentent quatre exécutions. A coïncide avec d’autres essais et la voiture recule pendant une partie du passage. B est une seconde mesure de contrôle. Les passages isolés C et D donnent 15,07 et 15,20 i/s en Max. La caméra suit la voiture, chaque trajectoire peut différer.

## Metal

Suivre le [guide de compilation et de contrôle](../../../../natif/macos/README.md). Les mesures de ce dossier sont faites sur M5. Le programme utilise un pilote automatique et un pas de simulation fixe. Le rendu hors écran attend la fin de chaque soumission GPU. En jeu interactif, deux commandes peuvent être en vol. L’écran était inactif pendant l’essai de présentation. Les cinquante images soumises par le test de fenêtre valident la boucle, sans renseigner la cadence présentée.

| Fichier dans `metal/` | Contenu |
|---|---|
| `suites.log` | 36 courses en peloton, 27 chronos, son hors ligne, prairie par géométrie CPU et manette simulée |
| `rendu.log` | Seize contrôles d’image Metal avec comparaison d’un rejeu déterministe |
| `pluie-1.jsonl` à `pluie-9.jsonl` | 240 images par tracé, de 6 à 10 s en cockpit |
| `endurance.jsonl`, `poursuite.jsonl` | 600 images à partir de 24 s en cockpit et 180 à partir de 9 s en poursuite |
| `tour.jsonl.gz` | Tour intégral au départ arrêté, 14 528 images sur les Longues Ombres. Les 41 dépassements de 16,67 ms sont inclus |
| `temoin-*.jsonl` | Quatre passages distincts de 44 images autour des pics du tour. Aucun dépassement reproduit. La cause reste incertaine |
| `fenetre.jsonl`, `presentation.jsonl` | Test de fenêtre et constat de veille |
| `accueil.jsonl`, `chrono.jsonl`, `cockpit.jsonl`, `exterieur.jsonl`, `piste.jsonl` | Paramètres et empreintes des captures 3 420 × 2 146 |

Le premier enregistrement de chaque chronométrage décrit la scène et la cible. Les temps par image sont en millisecondes. Le dernier enregistrement récapitule la mesure. La commande `gzip -dc metal/tour.jsonl.gz | tail -1` affiche le bilan du tour.

Les contrôles des deux prairies couvrent la géométrie avant projection et occultation. Ils ne mesurent pas la couverture des pixels. Le jeu natif a encore besoin des modes, des environnements, des réglages et de la physique du jeu web pour comparer les performances à qualité équivalente.
