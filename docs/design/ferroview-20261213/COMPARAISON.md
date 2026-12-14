# Capturer et comparer les menus FerroView

Les cinq PNG approuvés restent les originaux. Le contrat est **1672 × 941, DPR 1, RGB, aucune remise à l’échelle, aucun masque, tolérance zéro**. Une différence d’un seul canal d’un seul pixel invalide la fidélité. Le banc de captures et le comparateur rendent deux verdicts séparés : les interactions réussies ne prouvent pas la fidélité, et des pixels identiques ne prouvent pas l’origine d’une image ni le fonctionnement du jeu.

## Captures réelles du HTML assemblé

Utiliser Node, Playwright et un véritable exécutable Chromium. `CODEX_PRIMARY_RUNTIME_NODE_MODULES` sert de recherche de secours pour le module Playwright. `--chrome` doit désigner le binaire installé ; un lanceur `/usr/bin/chromium` sans binaire associé ne suffit pas.

```sh
node tools/qualification/ferroview-captures.mjs \
  --html /chemin/bitume/dist/bitume.html \
  --sortie /tmp/ferroview-captures-001 \
  --chrome /chemin/vers/chromium \
  --backend swiftshader
```

Pour examiner les détails en 4K, préfixer cette commande par `FV_4K=1 FV_QUALITE_PAUSE=high` et ajouter `--echelle 2` avec `--backend native`. Ce diagnostic emploie la qualité Fine dès le démarrage et produit des PNG de 3840 × 2160 dans une fenêtre logique de 1920 × 1080. Conserver cette série séparément. La comparaison stricte se fait à 1672 × 941, sans redimensionnement. Le cadrage complet du compositeur est explicite et les dimensions du PNG sont vérifiées avant son enregistrement.

Le dossier de sortie doit être vide. Une copie privée temporaire du HTML est figée, hashée et ouverte par `file://` ; son empreinte est vérifiée après le parcours puis elle est supprimée. Chromium est lancé avec DevTools sur tubes, sans port d’écoute. Le navigateur reçoit `?menus=ferroview`, un contexte neuf, le viewport natif, DPR 1 et la préférence de mouvement réduit. `--reduced-motion no-preference` permet de documenter une autre exécution. Les requêtes externes sont bloquées ; les références documentaires ne sont jamais servies au navigateur. Aucun profil utilisateur n’est ouvert.

Le stockage de cette session neuve contient les vraies préférences `demo: non`, `definition: native`, `saison: automne`, `moment: jour`, `meteo: soleil`, avec `saisonMode`, `momentMode` et `meteoMode` sur `manuel`. Cela rend l’accueil reproductible sans la pluie aléatoire observée lors du premier essai CI. `definition: native` correspond au vrai choix **Image → Définition maximale → Native 4K / Retina** ; les dimensions internes de rendu doivent être 1672 × 941 avant et après chaque capture. Le viewport reste 1672 × 941 avec DPR 1, sans remise à l’échelle d’image. Quand le bouton Passer apparaît, le banc envoie la touche Échap avant la publication de `BITUME_JEU`. Le jeu conserve alors la préférence Auto. Le contrôle échoue si la détection a déjà appliqué un autre réglage. Les valeurs des maquettes sont ensuite choisies par les vrais boutons, radios et touches des curseurs ; la scène, la caméra et la physique ne sont pas injectées. Le sélecteur visible `#fv-pluie-intensite` est utilisé sur grand écran et la sélection de la vraie radio `forcePluie` est vérifiée. Les valeurs effectivement résolues sont conservées dans le rapport.

| Fichier brut | État contrôlé |
| --- | --- |
| `01-accueil.png` | Solo déployé, Course sélectionné, Multijoueur et Réglages visibles |
| `02-circuit.png` | Étape 01, Circuit des Longues Ombres, catalogue refermé, île réelle `prete` et `dessinee` |
| `03-pilotage.png` | Pilotage, Sport, boîte auto, aide légère, champ 70°, secousses 100 %, gouttes 1,0 × |
| `04-conditions.png` | Étape 02, 3 tours, rivaux normaux, automne, crépuscule, pluie modérée, trois sources Manuel |
| `05-pause.png` | Vraie course mise en pause, stratégie de stand déployée, Pluie choisi pour le prochain arrêt, Reprendre accessible, physique figée |

L’activation exige `#jeu[data-fv-ui="oui"][data-fv-rendu="pret"]`, `BITUME_JEU.ferroview.actif`, un compteur de dessin positif et des backends effectivement WebGPU. La présence du paramètre URL ne suffit pas. Les retours clavier, choix et reprise de simulation sont vérifiés séparément. Un état non conforme peut avoir une capture brute utile au diagnostic, mais reste marqué non conforme.

`captures.json` conserve SHA-256 du HTML servi, de l’outil et des captures, commit et modifications des deux dépôts, version Chromium, adaptateur réellement utilisé par FERRO, perte de device, erreurs, états avant/après, contrôles, options et éventuels écrans manquants. Les PNG proviennent directement de `Page.captureScreenshot`, après achèvement des commandes GPU déjà soumises, sans recomposition ni retouche. Le parcours emploie les vraies touches Entrée/Espace sur les commandes visibles et actives ; le rapport distingue cette qualification clavier du pointeur, non qualifié par ce banc. Les rectangles et la visibilité exclusive des boutons Suivant/Départ sont contrôlés. Un échec produit un rapport ; une éventuelle `echec-diagnostic.png` n’est pas une capture approuvée.

`--screens accueil,circuit` limite la collecte, dont le verdict reste partiel. `--timeout 120000` fixe le délai maximal des chargements, actions UI et captures, y compris la capture de diagnostic. **SwiftShader est logiciel** : les résultats ne qualifient ni un GPU matériel, ni macOS, ni les performances du matériel de l’utilisateur. Un adaptateur non identifié reste non identifié.

Les contrats CLI du commit concurrent `9072a1b` sont conservés : `--headless true|false` et `--gpu-watchdog true|false`, tous deux `true` par défaut. `--presentation native|vulkan-mesa-blit|swiftshader-standard|swiftshader-vulkan-blit` remplace les flags de `--backend` en réutilisant le module de présentation existant ; aucun changement automatique de configuration n’est effectué. Le mode `--headless false` exige un affichage, par exemple Xvfb. `--gpu-watchdog false` ajoute explicitement `--disable-gpu-watchdog` pour les essais logiciels concernés ; cela ne prouve pas que le watchdog est la cause d’une panne et ne neutralise aucune erreur WebGPU. Le backend effectivement choisi reste consigné. `--max-duration 600000` borne l’ensemble du banc à dix minutes et force l’arrêt du navigateur au-delà ; le maximum accepté est vingt minutes.

Avant d’ouvrir Solo, une sonde de 1,5 seconde compte les callbacks RAF, échantillonne le rectangle du vrai bouton toutes les 100 ms et observe, sans l’attendre, la promesse native `device.queue.onSubmittedWorkDone()`. Le côté Node cesse d’attendre cette sonde après quatre secondes et consigne son indisponibilité. Ce diagnostic distingue la progression JavaScript, la stabilité géométrique et l’état de la file GPU ; aucune commande de dessin ni aucun clic forcé n’est injecté. La capture 02 attend ensuite explicitement `BITUME_JEU.ferroview.ile.statut === 'prete'` et `.dessinee === true`, sans assimiler la fin du calcul à une image effectivement dessinée.

`chromium.log` conserve le journal natif demandé par `--log-file` ; les arguments, l’empreinte et les derniers 64 K caractères sont documentés dans `captures.json`. Le PID du navigateur est observé par CDP pour borner l’arrêt au processus créé par ce banc. `diagnostic-evenements.jsonl` est écrit au fil des événements, avant toute capture : création d’un device, appels JavaScript à `destroy()` avec pile, résolution de `device.lost`, erreurs WebGPU non capturées, crash de page, déconnexion et arrêt du processus. Les wrappers appellent les méthodes natives avec le même receveur et les mêmes arguments, rendent leur résultat ou leur promesse d’origine et ne bloquent aucune destruction. L’identifiant du device utilisé par FERRO relie ces événements au backend observé. Les événements de fermeture volontaire du banc sont distingués des arrêts inattendus. Ces traces ajoutent de l’observation et ne servent pas de benchmark de performance.

Codes : **0** = écrans demandés et contrôles réussis, fidélité non évaluée ; **1** = capture ou contrôle non qualifié ; **2** = arguments, entrées ou préparation de l’outil invalides. L’absence de navigateur ne constitue aucune preuve GPU.

## Profil logiciel de la pause et diagnostic de chargement

La reprise `agent/ferroview-menus-validation-20261213` conserve **Auto** pour les quatre
premières vues. Après Conditions, le banc passe par Garage et pilotes → Régler le pilotage
→ Image et choisit **Légère** au clavier. Il vérifie que seule la qualité a changé, revient
à la préparation et démarre la vraie course. La définition Native reste sélectionnée.
La cinquième vue qualifie donc le fonctionnement de Pause sur un profil logiciel fixe ;
elle ne démontre pas le comportement de la chauffe Auto ni les performances matérielles.
La comparaison stricte garde tous les pixels de cette vue, sans exception ni masque.

Ce choix répond à l'échec du run `49140739257` : quatre vues capturées, puis départ bloqué
après création de la grille. Sous Auto, la préparation peut chauffer quatre profils ;
Légère en fixe un seul. La cause n'est pas déclarée résolue avant une nouvelle capture.
`captures.json` conserve désormais l'étape de chargement, les étapes achevées, les variantes
déjà chaudes et le profil graphique résolu. Les trajets des curseurs emploient la valeur
courante, Home ou End selon le plus court chemin, avec lecture finale de chaque valeur.

## Comparaison intégrale

### Délais et preuve de Pause dans la suite du 13 décembre

Le run `49143496942` a obtenu les quatre PNG Auto en 556 s ; la limite globale de
600 s l'a interrompu seulement 43 s après le choix Légère. La CI de la branche
`agent/ferroview-menus-suite-7fa23c64` passe donc explicitement
`--timeout 180000 --max-duration 1200000` ; le job entier reste borné à 30 minutes.
Le banc exige un chargement de course terminé sans erreur ni annulation et au moins
deux nouveaux dessins de l'overlay Pause pendant une observation de gel d'au moins
350 ms. Les compteurs, la durée effectivement observée et les états physiques sont
conservés dans `gel_pause`. L'état physique est également comparé autour du PNG.
Ces contrôles renforcent la preuve fonctionnelle sans modifier le verdict RGB.

```sh
python3 tools/qualification/ferroview-comparer.py \
  --references docs/design/ferroview-20261213/references.json \
  --captures /tmp/ferroview-captures-001 \
  --sortie /tmp/ferroview-comparaison-001
```

Dans un worktree où les originaux ne sont pas matérialisés, passer le chemin absolu du manifeste dans le checkout qui les contient. Le comparateur vérifie les SHA-256 originaux inscrits à la fois dans le manifeste et dans son contrat figé ; remplacer le manifeste pour accepter une autre image échoue aussi. Une image absente, non PNG, non RGB ou d’une autre taille est refusée. Les fichiers d’entrée restent intacts.

Le rapport `comparaison.json` donne, pour chaque image, le nombre et la proportion de pixels différents, l’erreur absolue moyenne par canal RGB (0 à 255), l’erreur maximale et le rectangle englobant les différences. Les images `*-superposition-50.png` et `*-difference-x8.png` sont des diagnostics dérivés ; l’amplification et la superposition n’interviennent jamais dans le verdict. Les décor, voiture, végétation, lumière, typographie et éléments de jeu font tous partie de la comparaison. Une approximation perceptuelle ne remplace pas le verdict strict.

Codes : **0** = cinq images identiques en RGB ; **1** = au moins une différence ; **2** = entrée invalide. Le rapport de captures est référencé et hashé s’il existe ; son verdict reste distinct. Une identité RGB sans provenance runtime ne prouve pas que ces images viennent du jeu.

## Contrôles négatifs du comparateur

```sh
python3 tools/qualification/ferroview-comparer.py --self-test \
  --references docs/design/ferroview-20261213/references.json
```

Cet autotest crée des **copies synthétiques temporaires**, sans ouvrir le jeu : identiques acceptées ; variation de 1 dans un canal d’un pixel, largeur diminuée de 1, capture manquante, original altéré et manifeste falsifié refusés. Ce résultat valide la logique du comparateur, **pas le rendu runtime**. Les copies synthétiques ne doivent jamais être présentées comme des captures du jeu.
