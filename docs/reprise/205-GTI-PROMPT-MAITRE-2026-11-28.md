# 205 GTI — prompt maître de reprise et d’amélioration

> Point de reprise au 29 novembre 2026 : la révision 5 est publiée et vérifiée au commit `8c7bd8b`, avec 16 rendus et cinq planches. Les lots P1/P2 décrits ci-dessous sont reçus ; les exports, captures et preuves P4 sont livrés. Le journal de progression indique le commit réellement publié et prime sur les étapes initiales conservées dans ce prompt.

## Mission

Tu reprends la modélisation originale de la Peugeot 205 GTI 1.9 de Bitume. Le propriétaire veut un modèle beaucoup plus fidèle à la voiture réelle, extérieur et intérieur, plusieurs couleurs, et des captures vérifiables. Il vient de signaler un défaut précis : en vue conducteur, l’aérateur gauche paraît encastré dans la porte. Il a fourni des photographies du véritable habitacle et de la carrosserie. Il demande maintenant de poursuivre l’amélioration, de commencer par ce prompt maître et de journaliser chaque étape afin qu’une autre conversation puisse reprendre sans reconstruire l’historique.

Ta mission est de corriger le véritable modèle 3D, ses sources et ses exports. Les images de présentation doivent être produites à partir des fichiers exportés. L’objectif est la fidélité des volumes et des pièces, puis celle des matières. Un rendu flatteur ne compense pas une forme incorrecte.

## Lecture de reprise obligatoire

1. Lire `AGENTS.md`, le début de `REPRISE.md` et la section `modele_205_gti` de `docs/reprise/ETAT.json`.
2. Lire `docs/reprise/205-GTI-PROGRESSION-2026-11-28.json`. Son prochain pas et ses blocages décrivent l’état courant, pas une intention ancienne.
3. Lire ce prompt, puis `modeles/peugeot-205-gti/README.md`.
4. Lire le catalogue de références dans `docs/references/peugeot-205-gti-2026-11-28/README.md` et son manifeste. Ouvrir les photographies pertinentes avant toute retouche visuelle.
5. Vérifier `git status`, le commit courant et `origin/main`. Ne jamais écraser les changements concurrents du jeu. Ouvrir uniquement les sources utiles au lot actif.

Au démarrage de cette passe, le modèle livré est la **révision 4**, commit `8bca3e87d0a8a1033c06d346d694562a913c3826`. Bitume a ensuite avancé vers **0.2.358**, commit `2beed0b` : retrouver le SHA complet et vérifier l’état distant avant publication. Le modèle compte 395 292 triangles de scène et 77 formes FERRO. Ce sont les mesures de départ, à remplacer par les mesures réellement obtenues après les retouches.

## Périmètre et décisions à conserver

- Modèle autonome dans `modeles/peugeot-205-gti/`, destiné à une intégration ultérieure. Cette mission ne branche pas une nouvelle voiture dans le jeu et ne modifie pas sa conduite, son rendu, son catalogue, sa version ou son déploiement.
- Cible cohérente : **205 GTI 1.9, référence 1989 / phase 1.5, conduite à gauche, sellerie Ramier, moquette rouge et volant GTI à trois branches**.
- Un seul habitacle physique pour la vue extérieure et la vue conducteur. La caméra change ; la voiture ne se transforme pas selon la vue.
- Conserver les six teintes : Rouge Vallelunga, Blanc Meije, Noir, Gris Graphite, Gris Futura, Bleu Topaze. Seule la peinture change entre variantes ; liserés GTI, sellerie, optiques, géométrie et pivots restent identiques.
- Conserver l’échelle métrique, l’empattement, les centres de roues et les ancrages déjà documentés, sauf erreur démontrée. Toute nouvelle cote de reconstruction est présentée comme estimation visuelle, jamais comme mesure constructeur.
- Conserver les pivots indépendants des roues, du braquage avant et du volant. Ne pas décaler le pilote ni élargir la voiture pour faire rentrer une pièce mal placée.
- Aucun modèle 3D tiers importé. Les photographies servent de références d’observation et de contrôle. Elles ne deviennent ni textures ni images embarquées dans le modèle.
- Les sources restent reproductibles, les exports autonomes et les matières utilisables en PBR standard. Les recettes Blender supplémentaires sont documentées avec leurs limites de portabilité.

## Références et choix de phase

La photographie utilisateur `image(10).png`, identique à la grande vue de l’habitacle `image(9).png`, constitue la référence intérieure principale : porte conducteur ouverte, moquette rouge, sellerie Ramier, volant GTI, combiné complet, chauffage à trois molettes. Elle montre précisément la joue de planche portant l’aérateur gauche et le vide-poche supérieur passager.

La vue frontale `image(3).png` et la vue oblique `image(7).png` servent de contrôles complémentaires. `image(6).png` montre une autre sellerie et des éléments modifiés : elle est utile pour les volumes de la planche, pas pour copier ces équipements. `image(4).png` montre une version non GTI ; ne pas reprendre son volant ni son instrumentation. `image(5).png` montre une ancienne présentation avec chauffage à glissières : ne pas fusionner les deux générations.

Les nouvelles photographies extérieures de trois-quarts arrière servent à contrôler hayon, vitrage, custode, ailes, moulures, boucliers, roues et badges. L’illustration de profil et la petite image de brochure sont secondaires : elles aident à lire la silhouette mais ne justifient pas des mesures précises. Ne pas mélanger les feux de phases différentes parce que plusieurs véhicules figurent dans le dossier.

Conserver les fichiers sources des références intacts, leurs filigranes et leur provenance déclarée. Dédupliquer les copies identiques par empreinte. Le catalogue doit préciser quelles images fondent chaque choix et lesquelles sont secondaires.

## Diagnostic déjà établi : aérateur conducteur

Repère Blender : X vers l’avant, Y vers la gauche, Z vers le haut.

- La planche actuelle s’arrête à Y = 0,655 m.
- La coiffe du combiné, centrée à Y = 0,350 m et large de 0,530 m, va jusqu’à Y = 0,615 m.
- L’aérateur gauche actuel est centré à Y = 0,626 / Z = 0,886 m ; ouverture de 70 × 86 mm.
- Son cadre occupe Y = 0,5835 à 0,6685 m et Z = 0,8355 à 0,9365 m. Il dépasse donc la planche de 13,5 mm et chevauche la largeur de la coiffe.
- Le bourrelet supérieur de porte occupe approximativement Y = 0,614 à 0,662 m et Z = 0,793 à 0,871 m. Il existe aussi un chevauchement de cette enveloppe.
- La grille ressemble à un quadrillage posé en relief, sans vraie joue de tableau de bord continue derrière elle.

Ce défaut ne se résout pas par un recadrage de caméra ni par un petit déplacement isolé. Il faut répartir correctement combiné, joue et aérateur.

## Lot P1 — reconstruire la planche et son raccord gauche

### P1.1 Implantation et joue conducteur

Construire un vrai volume de planche : surface frontale légèrement inclinée, matière continue autour de la grille, panneau plein en dessous et retour latéral arrondi vers le joint de porte. Le support doit se lire comme partie du tableau de bord depuis la caméra conducteur et depuis une vue oblique comparable à la référence.

Réserver à la joue une largeur suffisante. Comme point de départ à vérifier visuellement, envisager un combiné d’environ 440 mm de largeur, centré près de Y = 0,315 m, et une joue entre Y ≈ 0,53 et 0,64 m. Ces valeurs ne sont pas des mesures constructeur. Ajuster selon les images, en conservant volant, colonne, sièges et caméra.

Si le combiné est resserré, recalibrer ensemble coiffe, logement et instruments. Ne pas écraser les cadrans circulaires en ellipses par une forte compression sur un seul axe. Une transformation uniforme autour d’un centre explicite est acceptable si la lisibilité et les proportions sont contrôlées.

### P1.2 Aérateur réellement encastré

Créer une vraie ouverture, un fond sombre et une profondeur lisible. Le cadre est fin et presque affleurant. Les lamelles horizontales dominent ; les éléments verticaux d’orientation sont placés plus profondément. Reproduire une petite commande plausible, pas un bouton énorme ajouté au milieu.

Revoir la proportion largeur/hauteur d’après la référence frontale ; l’actuel rectangle étroit et haut ne convient pas. Garder des marges de matière au-dessus, au-dessous et sur les côtés. Vérifier l’absence d’intersection avec la porte et la coiffe sur les véritables maillages, pas seulement leurs silhouettes.

Le panneau sous la grille et le retour latéral doivent rejoindre le dessous de planche sans former une boîte flottante. Le bout avant du bourrelet de porte doit se terminer proprement devant cette joue : ne pas simplement superposer deux volumes.

### P1.3 Cohérence du reste de la planche

Comparer les aérateurs centraux et passager, leur dessin de lamelles, les surfaces autour du combiné et le vide-poche supérieur passager avec la référence de même génération. Corriger les différences manifestes de volume ou d’encastrement dans un sous-lot identifiable. Garder les commandes de chauffage à trois molettes, l’autoradio et les équipements cohérents avec la cible. Ne pas recopier les modifications présentes sur les voitures secondaires.

Conserver les instruments, leurs graduations et les pivots utiles. Les aiguilles peuvent rester statiques à ce stade ; ne pas annoncer une animation inexistante.

### Réception P1

- Même caméra conducteur qu’en r4 pour le comparatif.
- Vue oblique intérieure supplémentaire montrant la joue, l’aérateur, le combiné et le joint de porte ensemble.
- Aérateur visiblement porté par la planche, cadre affleurant, lamelles lisibles.
- Aucun passage à travers la porte ou le combiné.
- Aucun déplacement de siège, de volant ou de caméra utilisé pour cacher un défaut.

## Lot P2 — fidélité extérieure, corrections documentées

Comparer les captures orthographiques et de trois-quarts aux nouvelles références. Examiner en priorité les rapports entre hauteur du nez, base du pare-brise, toit, custode, chute du hayon, ligne de caisse et diamètre des roues.

Pour chaque correction, écrire le défaut observé, la photographie utilisée, le paramètre modifié et l’effet attendu. Privilégier quelques corrections fiables à une transformation globale arbitraire. Conserver les acquis de r4 : nez abaissé, capot progressif, épaules et pavillon adoucis, hayon raccordé.

Contrôler notamment :

- Épaisseur et continuité des moulures noires et de leur liseré rouge ; raccords au passage des roues et aux boucliers.
- Courbure des coins de bouclier, formes de la jupe avant et logements d’antibrouillards.
- Géométrie du hayon, limites du vitrage, applique arrière et disposition des feux propres à la phase choisie.
- Forme des custodes, montants, contours des fenêtres et petits détails de fixation.
- Jantes à huit ouvertures, profondeur de face, épaisseur des lèvres et proportion du pneu.
- Poignées, badges et rétroviseurs : proportions et intégration, sans agrandir les détails pour les rendre artificiellement visibles.

Pas de changement de cotes nominales ou de génération du véhicule sans justification. Tout écart encore incertain reste noté plutôt que « corrigé » au hasard.

## Lot P3 — matières et petits détails visibles

Après validation des volumes, améliorer les surfaces à partir de la bonne référence : plastique moulé, cuir, textile Ramier, caoutchouc, peinture vernie, alliage et verre strié. Éviter le plastique uniformément brillant, les coutures flottantes, le tissu en grosses rayures régulières et les arrêtes excessivement dures.

Les détails doivent rester attachés au vrai support. Filtrer le microdétail pour éviter le moiré et le bruit. Ne pas gonfler inutilement la géométrie : le modèle de détail est déjà lourd pour une grille de voitures. Les LOD restent un lot futur explicitement identifié si aucun LOD n’est produit.

Distinguer ce qui est réellement visible dans le GLB standard et ce qui repose sur les nœuds propres à Blender. Les captures d’échange ne doivent pas réappliquer en secret un shader absent du fichier livré.

## Lot P4 — exports, captures et contrôles

Une fois les corrections visuellement reçues, incrémenter `asset_revision` dans `generer.py` et régénérer l’ensemble à partir des mêmes sources :

- `peugeot-205-gti.blend` ;
- `peugeot-205-gti.glb`, avec les six variantes de matériaux ;
- les six GLB autonomes de `couleurs/` ;
- `peugeot-205-gti.ferro.json.gz` ;
- `modele.json`, `materiaux.json`, `couleurs.json` ;
- les rapports GLB, FERRO et couleurs ;
- toutes les captures finales et leurs planches.

Ne jamais livrer des couleurs ou captures de la révision précédente à côté du nouveau modèle. Vérifier les empreintes du GLB source enregistrées dans `apercus/rendus.json`.

Commandes de base depuis le dossier du modèle :

```bash
blender -b --factory-startup -t 8 --python-exit-code 1 --python generer.py --   --output /chemin/candidat --render --samples 32 --resolution 1280   --views cockpit,tableau
```

Pour une passe finale complète, utiliser les neuf vues `avant,arriere,profil,cockpit,tableau,sellerie,compteurs,jante,optique`, 1 600 pixels, 80 échantillons et `--render-colours`. Ajouter une vue ciblée du raccord gauche si elle est nécessaire à la preuve. Les rendus importent les GLB dans une scène vide.

Le générateur crée les six couleurs automatiquement, même pendant une passe de rendu ciblée. `--render-colours` doit accompagner `--render`. Un rendu ciblé réécrit le manifeste : ne pas l’exécuter par-dessus le dossier final déjà consolidé.

Quand les sources sont stables, réutiliser les exports pour les rendus au lieu de régénérer la géométrie à chaque vue. Les rendus parallèles doivent avoir des destinations et manifestes distincts, puis être rassemblés avec vérification de provenance ; ne jamais laisser deux processus écrire le même `rendus.json`.

Débruiter uniquement le bruit d’échantillonnage avec `finir_apercus.py --denoise` lorsque Blender ne dispose pas d’OIDN intégré. Conserver les empreintes avant/après. Aucun dessin ou détail inventé ne doit être ajouté aux captures.

La compression facultative `compacter_ferro.py` doit conserver exactement les octets JSON après décompression. Exécuter la validation FERRO après compression, car le SHA du gzip change.

```bash
python3 valide_glb.py --output validation.json peugeot-205-gti.glb
python3 valide_ferro.py --output validation-ferro.json peugeot-205-gti.ferro.json.gz peugeot-205-gti.glb
python3 valide_couleurs.py . --output validation-couleurs.json
```

Contrôler aussi la syntaxe des sources, la cohérence du `.blend` avec un réexport, les pivots, les dépendances externes et les dégagements de la zone corrigée. Les validations structurelles ne remplacent jamais la réception visuelle.

## Publication et conservation des travaux concurrents

Faire un commit documentaire initial de ce prompt et de son suivi. Publier ensuite les sous-lots qualifiés en conservant les fichiers de la tâche et les changements distants récents. Ne pas forcer `main` et ne pas réinitialiser les travaux d’une autre conversation.

Avant publication : actualiser `origin/main`, examiner les modifications concurrentes, fusionner seulement les paragraphes de suivi nécessaires, contrôler le diff et les fichiers exclus du périmètre. Les sources du jeu, son build, sa version et le verrou FERRO doivent rester identiques au parent courant si aucune intégration runtime n’est demandée.

L’accès Git direct permet ici de lire le dépôt mais le push peut manquer d’identifiants. La connexion GitHub autorisée fournit les opérations blobs/arbre/commit/ref. Si cette voie est utilisée, comparer le SHA de l’arbre construit à celui du candidat local, puis déplacer `main` avec une attente explicite sur son SHA précédent. Ne jamais inventer une publication à partir d’un commit local seulement.

État CI connu au démarrage : la qualification générale échouait avant les tests sur les commits r4 et son parent, à cause d’un gitlink de worktree sans entrée `.gitmodules`. Ce défaut est distinct du modèle ; vérifier l’état actuel au lieu de recopier cette conclusion. Ne pas annoncer le runtime testé si le checkout échoue. Ne pas étendre silencieusement cette tâche à une réparation du jeu.

## Journal obligatoire à chaque jalon

Maintenir `docs/reprise/205-GTI-PROGRESSION-2026-11-28.json` avec :

- date/heure et état réel du lot ;
- dernier commit publié et base distante observée ;
- fichiers possédés par chaque intervenant pour éviter les conflits ;
- corrections effectuées et hypothèses ;
- commandes réellement lancées, résultats et emplacement des preuves ;
- chemins des candidats temporaires utiles ;
- blocages ou incertitudes ;
- prochaine commande ou action précise.

Actualiser le point court dans `REPRISE.md` et la section du modèle dans `ETAT.json` aux jalons. Ne pas recopier les anciens journaux en entier et ne pas qualifier de terminé ce qui est seulement prévu.

Avant une interruption ou une fin de conversation, enregistrer un checkpoint lisible contenant au minimum : branche, statut Git, fichiers modifiés non publiés, candidat actuel, captures examinées, état des exports, prochain pas. Publier le checkpoint documentaire lorsque cela préserve utilement une reprise. Les preuves coûteuses à reproduire doivent être conservées avec le projet ou identifiées dans un stockage durable.

## Résultat attendu pour l’utilisateur

Donner le commit réellement publié, décrire les corrections visibles et afficher les nouvelles captures directement dans la conversation. Pour le défaut initial, montrer la vue conducteur et une vue oblique du raccord gauche, idéalement avec un avant/après à caméra identique. Présenter les limites restantes de manière précise : fidélité encore à affiner, shader spécifique, LOD ou animations non réalisés. Ne pas annoncer un photoréalisme atteint sans que les images le justifient.

## Premier pas de la passe initiale, conservé pour contexte

Au démarrage du 28 novembre, le lot actif était **P1**. Cette correction est désormais reçue en révision 5. Pour toute nouvelle reprise, suivre le journal de progression avant de relancer ce travail. La consigne initiale était : Corriger d’abord la place réelle du combiné, reconstruire la joue conducteur et encastrer correctement l’aérateur. Produire un candidat 1 280 px à la caméra conducteur inchangée et une vue oblique de contrôle. Vérifier le résultat avant d’engager les rendus complets. P2 peut être étudié en parallèle en lecture seule ou dans des sources extérieures attribuées à un autre intervenant.
