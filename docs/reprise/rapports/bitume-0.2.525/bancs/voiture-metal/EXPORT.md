# Monoplace joueur BITUME 0.2.525

Depuis ce dossier, sous macOS avec Node 24.18.0, exécuter une des deux commandes selon la source disponible. La lecture du ZIP utilise `/usr/bin/unzip` sans extraction sur disque.

```sh
node export.cjs /chemin/BITUME-0.2.525-sources.zip
node export.cjs /chemin/BITUME-0.2.525
```

Le dossier décompressé doit contenir `src/`. Le script charge le registre CPU de FERRO et les modules du jeu. Il reprend la livrée n° 1, le nez et les ailes partagés, le pilote au repos, les trains et les quatre slicks. Il appelle `voiture.modele` et `voiture.poser` en vue extérieure, détail complet et roues au niveau 0. Les 145 instances sont toutes développées avec leurs transformations et leurs normales. La lumière chaude, le ciel et les reflets sont approximés par sommet. Le décor, la météo, les textures et les passes de matériaux du jeu restent hors de ce banc.

Le fichier `triangles.bin` est créé à côté du script. Chaque triangle comporte trois sommets de huit Float32 little-endian, sans en-tête. Les quatre premiers donnent la position Metal homogène X, Y, Z, W, les suivants la couleur linéaire HDR et l’alpha non prémultiplié. Projection 3 420 × 2 146, Y vers le haut, Z entre 0 et W, plans à 1 et 24 m. Les faces avant tournent dans le sens antihoraire avant inversion écran. Masquer les faces arrière comme dans FERRO pour ne pas superposer la doublure sombre et la peinture. Les 6 528 sommets translucides du saute-vent et des ombres de contact ferment le flux.

**Contrôle.** Dépôt et archive ont produit 140 323 triangles, 420 969 sommets, 13 471 008 octets et le même SHA-256 `66e7309bc6671ec762c22a1e7095acc568f8dc691650076394203dc35bd01f45`. Aucun sommet hors du volume de projection.
