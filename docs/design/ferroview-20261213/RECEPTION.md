# Réception des corrections FerroView — 13 décembre 2026

Branche isolée : `agent/ferroview-menus-corrections-20261213`. La production n’a pas été modifiée. Les cinq PNG approuvés et le comparateur RGB strict sont inchangés.

## Preuves acquises

| Passe | Source / rendu | Résultat |
|---|---|---|
| [49140414274](https://github.com/M4D135/bitume/actions/runs/49140414274) | `d313e73` / `e60fdfc` | Accueil et Circuit valides. Suivant visible seul, Départ masqué. Arrêt sur un contrôle Pilotage encore masqué pendant la transition UI. |
| [49140739257](https://github.com/M4D135/bitume/actions/runs/49140739257) | `809f827` / `b54499a` | Accueil, Circuit, Pilotage et Conditions valides. Relief et arbres visibles. Arrêt pendant la préparation de course après 120 s ; Pause absente. |
| [49142869010](https://github.com/M4D135/bitume/actions/runs/49142869010) | `9e025aa` / `71ae16f` | Quatre vues valides en Fine fixe. Île recentrée, rubans continus, couronnes du fond visibles. Départ encore bloqué : la chauffe du rendu reste en cours après 200,45 s ; attente totale Course de 240 s dépassée. |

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

## Troisième passe : blocage désormais localisé

Le commit matérialisé `71ae16ffc454276f8a1350054d8d1b6581951cba` possède l’arbre complet attendu `f097d56a14e4c80bd8164867d3469ab221ac08d3`. Le HTML capturé et l’instantané ont le SHA-256 `e0d8e742153a93a0e342b38e95ec422a53a5b62a53512334ec798782cf62b13f`.

Les quatre vues contrôlent `qualite: high`, profil Fine et définition Native. Le départ termine le décor (28,825 s), les rétroviseurs (8,321 s), la création de séance et des effets. Il reste ensuite sur **Rendu / Chauffe de l’image**, progression 70 %, après 200,451 s dans cette étape. La session existe, la physique reste à zéro, aucune erreur de page ou de device n’est signalée. La capture diagnostique confirme ce voile et ne remplace pas Pause.

Artefact `16689031546`, archive de 20 693 066 octets, SHA-256 vérifié `c9792beef6d3a87286cc9f077dbf63f7e78011e1e41d515e600839717969b033`. Durée du parcours : 496,040 s ; son plafond global de 900 s n’est pas atteint. Le comparateur refuse toujours la fidélité ; les différences des quatre vues dépassent 99,995 % des pixels, et Pause manque.

La préparation suivante cible cette attente dans l’application : reconnaître l’adaptateur logiciel avant toute chauffe et y différer les images spéculatives, tout en conservant la vraie première image et l’attente de sa file GPU. Le banc ne fabrique pas la course ou la pause. Cette modification est distincte de la présentation des boutons : contour sélectionné/action principale à 3 px, émission 3,5 et maintien de la préférence de halo du joueur. Le bouton Reprendre n’est pas accentué en permanence, conformément à la référence Pause.

Le correctif applicatif est contrôlé par 16 tests de chargement. Sur l’adaptateur logiciel, `chaufferRendu` rapporte `saute: adaptateur-logiciel`, la chauffe du code conserve sa simulation jetable CPU et ne soumet plus d’image spéculative par son fallback de caméra. La vraie première image de la séance reste attendue. Une exception de ce dessin ou un rejet de sa file déclenche le véritable écran d’erreur et son nettoyage ; la course n’est pas ouverte. Les chemins matériels existants et les modules verrouillés ne changent pas. Une nouvelle passe navigateur doit encore confirmer ce comportement et produire Pause.

## Coût et limites

La miniature conserve la source métrique et construit séparément sa présentation. Longues Ombres contient 83 arbres medium, soit 947 777 triangles d’arbres soumis avant les autres objets et passes. La hauteur projetée de leur axe racine-cime est calculée entre 9,8 et 34,6 pixels dans le cadrage de référence. Ces comptes ne sont pas des mesures de FPS ; le coût matériel reste à qualifier.

Les captures valident le parcours clavier seulement. Le pointeur, le toucher, la manette et le format compact demandent encore leurs propres contrôles. Les 35 modules verrouillés de FERRO, la physique et les données de course restent inchangés.
