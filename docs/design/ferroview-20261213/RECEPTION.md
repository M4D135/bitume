# Réception des corrections FerroView — 13 décembre 2026

Branche isolée : `agent/ferroview-menus-corrections-20261213`. La production n’a pas été modifiée. Les cinq PNG approuvés et le comparateur RGB strict sont inchangés.

**Résultat courant : cinq captures réelles et 73 contrôles du parcours réussis ; fidélité refusée sur les cinq images.** Le départ, la pause, la stratégie de pneus et la reprise sont maintenant exercés. La CI reste rouge sur la comparaison stricte uniquement. Le rendu ne reproduit pas encore les maquettes approuvées.

## Preuves acquises

| Passe | Source / rendu | Résultat |
|---|---|---|
| [49140414274](https://github.com/M4D135/bitume/actions/runs/49140414274) | `d313e73` / `e60fdfc` | Accueil et Circuit valides. Suivant visible seul, Départ masqué. Arrêt sur un contrôle Pilotage encore masqué pendant la transition UI. |
| [49140739257](https://github.com/M4D135/bitume/actions/runs/49140739257) | `809f827` / `b54499a` | Accueil, Circuit, Pilotage et Conditions valides. Relief et arbres visibles. Arrêt pendant la préparation de course après 120 s ; Pause absente. |
| [49142869010](https://github.com/M4D135/bitume/actions/runs/49142869010) | `9e025aa` / `71ae16f` | Quatre vues valides en Fine fixe. Île recentrée, rubans continus, couronnes du fond visibles. Départ encore bloqué : la chauffe du rendu reste en cours après 200,45 s ; attente totale Course de 240 s dépassée. |
| [49145446977](https://github.com/M4D135/bitume/actions/runs/49145446977) | `a85cc43` / `a3cc9fe` | Cinq vues valides en Fine/Native, 73 contrôles réussis, vraie course, Pause et Reprendre vérifiés. Capture verte ; comparaison stricte rouge, cinq différences RGB et aucune erreur d'entrée. |

### Historique de la deuxième passe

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

La quatrième passe fournit les cinq images : elles diffèrent toutes des originaux. Le comparateur n'a plus d'entrée manquante et refuse leur identité RGB. Le seuil n’a pas été assoupli : aucun masque, aucune tolérance, aucune remise à l’échelle, aucune référence utilisée dans le runtime.

## Corrections de présentation désormais capturées

- Support continu derrière les quatre onglets, pied Circuit abaissé au centre, restauration du bornage historique aux autres étapes.
- Invalidation des tampons de présentation au remplacement du renderer et au retour A → B en préparation → A.
- Cadrage sur les vrais sommets dédupliqués du terrain, la route et les boîtes individuelles des arbres. L’ancienne boîte globale projetait des coins absents du maillage : elle annonçait 1 053,8 pixels de largeur alors que le terrain visible n’en occupait que 881,6 et était décalé d’environ 60 pixels vers la droite.
- Repositionnement des 96 arbres du fond pour cadrer les couronnes dans Accueil et Circuit. Détail choisi selon la taille projetée : 66 low, 29 medium, un high ; 422 098 triangles d’arbres, soit +5,1 % sur la scène précédente, sous un plafond explicite de 700 000.
- Qualité Fine fixe et définition Native dans la seule session de capture ; observation et contrôle du profil résolu. Ce choix ne corrige ni ne qualifie le démarrage Auto.
- Lecture seule des étapes natives de chargement, avec durées et transitions horodatées.
- Budget CI explicite : 240 s par attente, 900 s au total, pour réserver du temps à la vraie course puis à Pause. Aucun contournement du départ ni injection de scène.

La troisième passe a confirmé ces changements sur les quatre premiers écrans ; la quatrième complète le parcours jusqu'à Pause. Une construction et des contrôles de logique ne prouvent pas la fidélité visuelle.

## Troisième passe : blocage désormais localisé

Le commit matérialisé `71ae16ffc454276f8a1350054d8d1b6581951cba` possède l’arbre complet attendu `f097d56a14e4c80bd8164867d3469ab221ac08d3`. Le HTML capturé et l’instantané ont le SHA-256 `e0d8e742153a93a0e342b38e95ec422a53a5b62a53512334ec798782cf62b13f`.

Les quatre vues contrôlent `qualite: high`, profil Fine et définition Native. Le départ termine le décor (28,825 s), les rétroviseurs (8,321 s), la création de séance et des effets. Il reste ensuite sur **Rendu / Chauffe de l’image**, progression 70 %, après 200,451 s dans cette étape. La session existe, la physique reste à zéro, aucune erreur de page ou de device n’est signalée. La capture diagnostique confirme ce voile et ne remplace pas Pause.

Artefact `16689031546`, archive de 20 693 066 octets, SHA-256 vérifié `c9792beef6d3a87286cc9f077dbf63f7e78011e1e41d515e600839717969b033`. Durée du parcours : 496,040 s ; son plafond global de 900 s n’est pas atteint. Le comparateur refuse toujours la fidélité ; les différences des quatre vues dépassent 99,995 % des pixels, et Pause manque.

La préparation suivante cible cette attente dans l’application : reconnaître l’adaptateur logiciel avant toute chauffe et y différer les images spéculatives, tout en conservant la vraie première image et l’attente de sa file GPU. Le banc ne fabrique pas la course ou la pause. Cette modification est distincte de la présentation des boutons : contour sélectionné/action principale à 3 px, émission 3,5 et maintien de la préférence de halo du joueur. Le bouton Reprendre n’est pas accentué en permanence, conformément à la référence Pause.

Le correctif applicatif est contrôlé par 16 tests de chargement. Sur l’adaptateur logiciel, `chaufferRendu` rapporte `saute: adaptateur-logiciel`, la chauffe du code conserve sa simulation jetable CPU et ne soumet plus d’image spéculative par son fallback de caméra. La vraie première image de la séance reste attendue. Une exception de ce dessin ou un rejet de sa file déclenche le véritable écran d’erreur et son nettoyage ; la course n’est pas ouverte. Les chemins matériels existants et les modules verrouillés ne changent pas. La quatrième passe ci-dessous confirme ce comportement et produit Pause.

## Quatrième passe : parcours complet, comparaison refusée

Exécution le 13 décembre 2026, de 18:15:00 à 18:21:09 UTC (19:15 à 19:21, heure de Paris). Durée du parcours : **369,138 s**. Chrome 158.0.8127.88 sous Xvfb ; adaptateur effectivement observé `google swiftshader`, `isFallbackAdapter: true`.

### Provenance

- Source : `a85cc43207027d2b647c17e2260c8b50c90d34ab`.
- Commit de rendu : [`a3cc9fec54b3ef164161f316858f1208ad311575`](https://github.com/M4D135/bitume/commit/a3cc9fec54b3ef164161f316858f1208ad311575).
- Arbre du commit de rendu, avant ajout du présent reçu documentaire : `f9e7e6ee7cb94e9d4810ba4092753aced5e34f97`.
- HTML de 20 043 635 octets, SHA-256 source, instantané et vérification finale identiques : `3f1f0464a1d780f27f0472a4f519e21d8b994d601c32606fd3cde0097fc44610`.
- Artefact GitHub : [`16689352214`](https://github.com/M4D135/bitume/actions/runs/49145446977/artifacts/16689352214).
- Archive de 25 772 674 octets, SHA-256 vérifié : `949babe7e0abfce52aba59e3f8a6edb6e2c0cb5485588aba81d75f3627a97950`.

### Ce que le navigateur a réellement vérifié

Les cinq PNG bruts font 1672 × 941 pixels, DPR 1 ; leurs empreintes correspondent à `captures.json`. Tous portent `etat_valide: true`. Qualité Fine (`high`), profil résolu et définition Native sont contrôlés avant et après chaque image. Le rapport donne `complet: true`, `code_sortie: 0`, aucun écran manquant, aucune erreur JavaScript de page, aucune perte ou destruction de device et aucune erreur GPU.

Les **73 contrôles sur 73** comprennent la navigation au clavier, les états des réglages, l'exclusivité Suivant/Départ, l'île préparée puis dessinée, le départ réel, Pause et Reprendre. La phase de préparation se termine en 64 775,5 ms : chauffe du rendu différée en 0,5 ms, chauffe du code en 13 007,2 ms et première vraie image en 21 904,9 ms. Le voile est ensuite levé et la simulation avance d'un pas. La capture ne force pas l'ouverture de la course.

En Pause, l'horloge et l'état physique restent identiques pendant le contrôle initial de 350 ms, puis encore avant/après le PNG sur 20 436,7 ms observées. Le choix Pluie concerne le prochain arrêt ; les pneus Intermédiaires montés sont conservés. Le vrai bouton Reprendre est actionné au clavier, l'horloge repart, puis Échap ouvre de nouveau Pause. Ce parcours ne constitue pas un essai de conduite prolongée.

Construction, vérification des 35 modules verrouillés et tests de code réussis : géométrie 13, île 9, UI 5, chargement 16, navigation 22, menu arcade 14, conservation du menu F1 et 7 autotests du comparateur. Ces derniers vérifient le comparateur, sans préjuger des pixels du jeu.

### Résultat des cinq comparaisons

Les cinq entrées sont valides et aucune erreur de fichier n'est signalée. Le verdict est `different_rgb`, code 1. Tous les écarts portent sur l'image complète ; aucune capture n'est identique à son original.

| Vue | Pixels différents / 1 573 352 | Proportion différente | Erreur absolue moyenne par canal / 255 |
|---|---:|---:|---:|
| Accueil | 1 573 322 | 99,9981 % | 54,0715 |
| Circuit | 1 573 349 | 99,9998 % | 53,4922 |
| Pilotage | 1 573 346 | 99,9996 % | 40,8543 |
| Conditions | 1 573 307 | 99,9971 % | 45,4195 |
| Pause | 1 573 317 | 99,9978 % | 44,7649 |

La proportion compte tout pixel différent dans au moins un canal, même d'une seule unité. Elle n'est pas une note de qualité perceptuelle. Les superpositions à 50 % et différences amplifiées ×8 restent des diagnostics et n'interviennent pas dans le verdict. Le terrain anguleux, la forêt peu dense, l'éclairage, les matières, les contours, la voiture et la typographie expliquent des écarts visuels encore majeurs. Les tests fonctionnels réussis ne constituent donc pas l'acceptation demandée au pixel près.

### Écarts majeurs constatés à l'examen des PNG

1. Le terrain reste ouvert, les arbres espacés et le ciel beige ou gris. Les références encadrent la route par une forêt dense, des contrejours chauds et des rayons. Conditions manque notamment de reflets de chaussée mouillée ; Pause montre la grille et les stands au lieu de la route forestière humide de la maquette.
2. La voiture d'Accueil, Pilotage et Conditions est trop grande dans le cadre : son nez et son aileron débordent à droite et en bas. Sa pose, son angle et sa finition diffèrent aussi.
3. L'île Circuit présente de grandes facettes vertes et des arbres encore petits et espacés. Les talus rocheux détaillés, la densité végétale et les deux miniatures latérales des circuits voisins de la référence restent absents.
4. Les rubans ont des extrémités polygonales et une matière peu détaillée. Leur lueur beige et diffuse diffère du filet orange net demandé. Accueil n'a pas encore le support continu derrière Course/Championnat/Chrono/Route sans fin ; certaines surfaces de Conditions sont trop lumineuses. « Moment de la course » occupe trois lignes et approche la séparation Météo, contre deux lignes dans la référence.
5. Les pneus de Pause présentent surtout leur trou et leur flanc ; leurs sculptures sont moins lisibles que dans la référence. L'anneau lumineux sous la monte Pluie manque.

Ces observations visuelles fixent les écarts restant à traiter. Elles ne changent ni les références approuvées ni le verdict strict.

## Coût et limites

La miniature conserve la source métrique et construit séparément sa présentation. Longues Ombres contient 83 arbres medium, soit 947 777 triangles d’arbres soumis avant les autres objets et passes. La hauteur projetée de leur axe racine-cime est calculée entre 9,8 et 34,6 pixels dans le cadrage de référence. Ces comptes ne sont pas des mesures de FPS ; le coût matériel reste à qualifier.

Les captures valident le parcours clavier seulement. Le pointeur, le toucher, la manette et le format compact demandent encore leurs propres contrôles. Les 35 modules verrouillés de FERRO, la physique et les données de course restent inchangés.
