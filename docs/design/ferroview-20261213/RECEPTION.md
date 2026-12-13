# Réception des corrections FerroView — 13 décembre 2026

Branche isolée : `agent/ferroview-menus-corrections-20261213`. La production n’a pas été modifiée. Les cinq PNG approuvés et le comparateur RGB strict sont inchangés.

## Preuves acquises

| Passe | Source / rendu | Résultat |
|---|---|---|
| [49140414274](https://github.com/M4D135/bitume/actions/runs/49140414274) | `d313e73` / `e60fdfc` | Accueil et Circuit valides. Suivant visible seul, Départ masqué. Arrêt sur un contrôle Pilotage encore masqué pendant la transition UI. |
| [49140739257](https://github.com/M4D135/bitume/actions/runs/49140739257) | `809f827` / `b54499a` | Accueil, Circuit, Pilotage et Conditions valides. Relief et arbres visibles. Arrêt pendant la préparation de course après 120 s ; Pause absente. |

Deuxième passe : quatre PNG bruts de 1672 × 941, DPR 1, état valide avant/après et aucun changement de fichier HTML pendant le parcours. Les quatre captures sont obtenues après 159,4 s ; l’attente de course échoue à 279,6 s. Une tentative de capture de diagnostic échoue aussi par dépassement de délai. La durée totale est de 429,8 s.

Le départ a réellement créé une session en phase grille. La physique est encore à zéro et l’écran reste Préparation, étape 3 : le bouton a donc été traité, mais la préparation n’est pas terminée. Ces anciens rapports n’observaient pas encore `BITUME_JEU.chargement` ; ils ne permettent pas d’attribuer l’attente à une sous-étape précise.

### Provenance de la deuxième passe

- Commit de rendu complet : `b54499a1ef6478de25e2cd33094324c2eb744140`.
- Arbre complet vérifié égal à l’index local : `b31676bcc2e0675630f02e23deff36fd6ce95919`.
- SHA-256 du HTML attendu : `d04908fb48af8a90847ffc2c02188f5f7b7ff5791f884179a9b291336951dc17`.
- Artefact GitHub : `16687377821`, `bitume-ferroview-b54499a1ef6478de25e2cd33094324c2eb744140-fenetre`.
- ZIP récupéré et vérifié : 20 683 665 octets, SHA-256 `575e47b0730985cc59395040be53f58d50b3165159d27ff1a9c15641d01c14d3`.
- Backend : Chromium sous Xvfb, WebGPU SwiftShader logiciel. Aucune qualification matérielle ou Mac n’en découle.

## Constats visuels

La superposition de l’action de progression est corrigée. L’île ne ressemble plus à une plaque plate : son relief, sa chaussée et ses arbres sont visibles. Son terrain reste anguleux et les arbres clairsemés. Les matériaux, la lumière, la forêt du fond, la voiture et les rubans sont encore éloignés des références.

Les quatre images diffèrent des originaux ; Pause manque. Le comparateur signale donc des entrées incomplètes et aucune identité visuelle. Le seuil n’a pas été assoupli : aucun masque, aucune tolérance, aucune remise à l’échelle, aucune référence utilisée dans le runtime.

## Correctifs préparés après ces preuves

- Support continu derrière les quatre onglets, pied Circuit abaissé au centre, restauration du bornage historique aux autres étapes.
- Invalidation des tampons de présentation au remplacement du renderer et au retour A → B en préparation → A.
- Cadrage sur les vrais sommets dédupliqués du terrain, la route et les boîtes individuelles des arbres. L’ancienne boîte globale projetait des coins absents du maillage : elle annonçait 1 053,8 pixels de largeur alors que le terrain visible n’en occupait que 881,6 et était décalé d’environ 60 pixels vers la droite.
- Repositionnement des 96 arbres du fond pour cadrer les couronnes dans Accueil et Circuit. Détail choisi selon la taille projetée : 66 low, 29 medium, un high ; 422 098 triangles d’arbres, soit +5,1 % sur la scène précédente, sous un plafond explicite de 700 000.
- Qualité Fine fixe et définition Native dans la seule session de capture ; observation et contrôle du profil résolu. Ce choix ne corrige ni ne qualifie le démarrage Auto.
- Lecture seule des étapes natives de chargement, avec durées et transitions horodatées.
- Budget CI explicite : 240 s par attente, 900 s au total, pour réserver du temps à la vraie course puis à Pause. Aucun contournement du départ ni injection de scène.

Ces changements nécessitent leur propre passe réelle. Une construction et des contrôles de logique ne prouvent pas la réception visuelle.

## Coût et limites

La miniature conserve la source métrique et construit séparément sa présentation. Longues Ombres contient 83 arbres medium, soit 947 777 triangles d’arbres soumis avant les autres objets et passes. La hauteur projetée de leur axe racine-cime est calculée entre 9,8 et 34,6 pixels dans le cadrage de référence. Ces comptes ne sont pas des mesures de FPS ; le coût matériel reste à qualifier.

Les captures valident le parcours clavier seulement. Le pointeur, le toucher, la manette et le format compact demandent encore leurs propres contrôles. Les 35 modules verrouillés de FERRO, la physique et les données de course restent inchangés.
