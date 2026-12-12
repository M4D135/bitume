# Comparaison des cinq préréglages nature — préparation du 12 décembre 2026

## État

Les outils et la préqualification sont prêts : **32 tests réussis, zéro échec et zéro ignoré**. Les images réelles de ce lot restent à produire par le workflow ciblé. Aucun navigateur, banc matériel, commit ou déploiement n’a été lancé par ce lot.

Le travail porte sur les outils et leurs vérifications ; aucun fichier du runtime, de FERRO, de la physique p64 ou des lots Spark A/B/C n’a été modifié. Les preuves détaillées et les empreintes des six fichiers sont dans [PREUVES.json](PREUVES.json).

## Protocole ciblé

Le parcours existant est réutilisé : `forets-du-pacifique` (Longues Ombres), F1, graine de référence 17017, graine de circuit 11, été, jour, sec, poursuite, qualité `high`, 960 × 540. Les départs sont **2300 m** (raccord Val-Brûlé / Cap-Séquoia) et **5200 m** (biome pacifique). Quatre pas de chauffe, puis trois images par départ, pas de 0,05 s, vitesse initiale 44 m/s : les véhicules avancent, les variantes comparent les mêmes trajectoires et les mêmes instants.

Les cinq recettes sont `origine`, `clairieres`, `sous-bois`, `prairie-fleurie` et `longues-ombres`. Le témoin est `origine`, sur le **même HTML** que les quatre variantes. La comparaison nature refuse deux empreintes HTML différentes.

Le profil explicite `--profil-capture fenetre-blit` utilise le chemin `swiftshader-vulkan-blit` existant, une fenêtre sous Xvfb et la sonde WebGPU. Il est réservé à `--mode visuel`, exige des options compatibles et active la preuve du canvas pour chaque image. Le profil de capture standard reste inchangé.

## Une preuve pour chacune des trente images

Le collecteur conserve trois fichiers par pas : capture de contexte avec HUD, export brut du canvas, présentation du même canvas avec HUD temporairement masqué. **Trente images artistiques comparées, soixante pièces de preuve, trente captures de contexte : 90 PNG.** Aucun pas supplémentaire n’est ajouté et une preuve finale ne peut remplacer les trente preuves individuelles.

Le parcours refuse une preuve absente, invalide, réutilisée sur une autre image ou issue d’un autre pas. Il exige index, temps, fichiers distincts, SHA-256 des octets PNG complets et tailles. L’agrégateur relit les soixante pièces, vérifie ces SHA et tailles puis recalcule les mesures du canvas et de sa présentation. Un PNG réencodé avec les mêmes pixels est donc refusé si ses octets ne correspondent plus à la preuve. Les captures noires, pertes GPU, erreurs, variantes incomplètes ou témoin absent restent des échecs.

Les différences artistiques sont calculées sur les présentations sans HUD attestées. Elles ne jugent ni la beauté ni la fidélité artistique ; la galerie exige une revue humaine. Aucune cadence matérielle n’est qualifiée.

## Préqualification réelle high / été

La suite `direction-nature.test.mjs` construit les cinq décors complets depuis la fabrique du vrai catalogue. Elle emploie le profil graphique high, horizon complet, végétation high, sols procéduraux, modules de végétation et de forêts, herbier WASM et préparation progressive des lots non forestiers comme dans `installer()`. Aucun plafond `arbres: 220` du cas historique medium/printemps n’est réutilisé.

Les cinq recettes conservent exactement **1952 arbres physiques**, les obstacles, les mobiles PhysX, les limites, la géométrie des sols (positions, normales, matières, indices) et celle du circuit. La direction est attestée dans les champs forêt et pacifique. Les seules variations comptées ici sont décoratives :

| Préréglage | Instances de bosquets décoratifs |
|---|---:|
| origine | 6464 |
| clairieres | 5262 |
| sous-bois | 6424 |
| prairie-fleurie | 5546 |
| longues-ombres | 6056 |

Ces nombres ne sont ni un budget GPU ni une promesse de densité locale monotone : l’échelle des motifs change aussi leur disposition. Les couleurs de sol et les bosquets sont volontairement exclus de l’identité visuelle globale ; les solides restent comparés exactement.

Le premier passage du nouveau test a refusé les bosquets encore différés avant préparation. Le test appelle désormais leur préparation réelle avant ses assertions, sans diminuer les réglages ni les exigences. Le cas medium/printemps historique et ses assertions de cache restent également verts.

## Commandes ciblées

Préqualification exécutée localement, en série :

```bash
node --test --test-concurrency=1 verifications/parcours-reference.test.mjs verifications/comparer-nature.test.mjs
node --test --test-concurrency=1 verifications/direction-nature.test.mjs
```

Résultats : 26/26, puis 6/6. Node v24.24.0. Les durées de tests sont archivées seulement comme trace d’exécution, sans interprétation en performances matérielles.

Invocation de chaque job de la matrice, avec `NATURE` fixé à l’une des cinq recettes :

```bash
xvfb-run -a node tools/qualification/parcours-reference.mjs \
  --html qualification/build/dist/bitume.html \
  --sortie "qualification/nature/$NATURE" \
  --chrome /usr/bin/google-chrome --mode visuel \
  --profil-capture fenetre-blit --qualite high --taille 960,540 \
  --departs 2300,5200 --conditions sec-poursuite \
  --images 3 --pas 0.05 --chauffe-images 4 \
  --nature "$NATURE" --attendre 180000
```

Après collecte des cinq dossiers :

```bash
node tools/qualification/comparer-nature.mjs \
  --entree qualification/nature --sortie qualification/comparaison-nature
```

Le workflow racine `qualification-nature-dirigee.yml` construit un HTML commun, conserve le log de préqualification et vérifie le SHA à chaque réception. L’agrégateur n’exécute aucun navigateur ; il écrit `rapport.json` et une galerie en cinq colonnes, avec les deux départs et trois instants, puis rend un code non nul si une garantie manque.
