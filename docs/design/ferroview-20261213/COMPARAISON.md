# Capturer et comparer les menus FerroView

Les cinq PNG approuvés restent les originaux. Le contrat est **1672 × 941, DPR 1, RGB, aucune remise à l’échelle, aucun masque, tolérance zéro**. Une différence d’un seul canal d’un seul pixel invalide la fidélité. Le banc de captures et le comparateur rendent deux verdicts séparés : les interactions réussies ne prouvent pas la fidélité, et des pixels identiques ne prouvent pas l’origine d’une image ni le fonctionnement du jeu.

## Captures réelles du HTML assemblé

Utiliser Node, Playwright et un véritable exécutable Chromium. `CODEX_PRIMARY_RUNTIME_NODE_MODULES` sert de recherche de secours pour le module Playwright. `--chrome` doit désigner le binaire installé ; un lanceur `/usr/bin/chromium` sans binaire associé ne suffit pas.

```sh
node tools/qualification/ferroview-captures.mjs \
  --html /chemin/bitume/dist/bitume.html \
  --sortie /tmp/ferroview-captures-001 \
  --chrome /chemin/vers/chromium \
  --backend swiftshader --headless false --gpu-watchdog false \
  --presentation swiftshader-vulkan-blit --timeout 240000
```

Sur le runner Linux sans écran, lancer cette commande sous `xvfb-run -a`. Ce profil
logiciel conserve la page composite complète. Le lancement headless standard reste
disponible pour diagnostic, mais Chrome 158 a échoué à créer sa surface partagée
lors du run `49137156702`. Sur un poste avec GPU réel, choisir le backend et la
présentation natifs, puis vérifier l'adaptateur effectivement enregistré.

Le dossier de sortie doit être vide. Le serveur écoute une adresse loopback et sert seulement les octets de ce HTML, figés et hashés. Le navigateur reçoit `?menus=ferroview`, un contexte neuf, le viewport natif, DPR 1 et la préférence de mouvement réduit. `--reduced-motion no-preference` permet de documenter une autre exécution. Les requêtes externes sont bloquées ; les références documentaires ne sont jamais servies au navigateur. Aucun profil utilisateur n’est ouvert.

Seule la démo automatique est désactivée dans le stockage de cette session neuve. La détection automatique peut être annulée par son bouton réel. Les valeurs des maquettes sont ensuite choisies par les vrais boutons, radios et touches des curseurs ; la scène, la caméra et la physique ne sont pas injectées. Le parcours Réglages → Image → Définition Native → Retour précède la première capture. Il exige un canvas et un rendu FerroView à 1672 × 941, une résolution de profil de 1 et aucun plafond de pixels, en conservant tous les autres réglages observés. Les dimensions sont vérifiées avant et après chaque capture. Le run 49139887140, antérieur à cette correction, avait des PNG de 1672 × 941 mais un rendu interne de 1600 × 900 ; ses images restent conservées telles quelles.

Avant Accueil, Circuit et Pilotage, le parcours Course → Conditions choisit été, crépuscule et soleil, avec les trois sources Manuel, puis revient au titre par Circuit et Échap. Ces trois captures exigent aussi une scène présentée sèche. Conditions et Pause passent ensuite à automne, crépuscule et pluie modérée. Le sélecteur visible `#fv-pluie-intensite` est utilisé sur grand écran et la sélection de la vraie radio `forcePluie` est vérifiée. Les curseurs suivent le chemin clavier le plus court ; une valeur déjà correcte subit un aller-retour vérifiant le vrai gestionnaire dans le DOM et les réglages. Les valeurs effectivement résolues et les étapes de préparation sont conservées dans le rapport.

L'onglet est présenté au premier plan. La visibilité, le focus et la séquence bornée
`GPUQueue.onSubmittedWorkDone()` → deux rAF → fin de la nouvelle file GPU sont
consignés avant les interactions de menu et captures. Les changements d'écran sont
séparés ; les attentes d'état DOM ne dépendent pas des rAF. Échap reste immédiat
pendant une course pour arrêter la simulation. Des minuteurs Node bornent aussi les
évaluations dans la page, et les rapports conservent les durées et compteurs d'images.
Le test de recouvrement Solo/Multijoueur utilise `elementFromPoint` puis un vrai clic
sur la partie visible de Solo qui appartient aussi au rectangle de Multijoueur.
Les polygones des zones de clic suivent les contours du maillage ; les textes et
indicateurs de focus restent visibles.

Depuis le correctif 0.2.474, Circuit et Conditions vérifient chacun les quatre
numéros et intitulés du bandeau après les mises à jour natives : Circuit,
Conditions, Garage et pilotes, Départ. Le rapport conserve le texte effectivement
lu et l'état d'affichage dans `libelles_etapes`. Ces huit contrôles répondent à
la régression .473, dont les 220 contrôles précédents ne détectaient pas trois
intitulés effacés. Ils complètent la relecture des PNG sans la remplacer.

| Fichier brut | État contrôlé |
| --- | --- |
| `01-accueil.png` | Solo déployé, Course sélectionné, Multijoueur et Réglages visibles |
| `02-circuit.png` | Étape 01, Circuit des Longues Ombres, scène de menu réellement dessinée |
| `03-pilotage.png` | Pilotage, Sport, boîte auto, aide légère, champ 70°, secousses 100 %, gouttes 1,0 × |
| `04-conditions.png` | Étape 02, 3 tours, rivaux normaux, automne, crépuscule, pluie modérée, trois sources Manuel |
| `05-pause.png` | Vraie course en vue cockpit mise en pause, stratégie de stand déployée, Pluie choisi pour le prochain arrêt, Reprendre accessible, physique figée |

L’activation exige `#jeu[data-fv-ui="oui"][data-fv-rendu="pret"]`, `BITUME_JEU.ferroview.actif`, un compteur de dessin positif et des backends effectivement WebGPU. La présence du paramètre URL ne suffit pas. Les retours clavier, choix et reprise de simulation sont vérifiés séparément. Un état non conforme peut avoir une capture brute utile au diagnostic, mais reste marqué non conforme.

`captures.json` conserve SHA-256 du HTML servi, de l’outil et des captures, commit et modifications des deux dépôts, version Chromium, adaptateur réellement utilisé par FERRO, perte de device, erreurs, états avant/après, contrôles, options et éventuels écrans manquants. Les PNG proviennent directement de `page.screenshot`, sans recomposition ni retouche. Un échec produit un rapport ; une éventuelle `echec-diagnostic.png` n’est pas une capture approuvée.

`--screens accueil,circuit` limite la collecte, dont le verdict reste partiel. `--timeout 120000` fixe le délai maximal par action, attente GPU/rAF et capture. Seul le passage en course après le premier Départ dispose de 600 s : l'écran est vérifié toutes les 100 ms, avec un relevé de chargement initial puis environ toutes les 10 s. `progression_course` et `attente_course` conservent les étapes, durées, caches de chauffe, voile DOM et statistiques. Une lecture de diagnostic est bornée à 5 s et ne retarde pas l'arrivée en course ni Échap. Erreur visible ou perte du device interrompent l'attente. Les statistiques restaurées par `prewarm` ne prouvent pas une immobilité GPU. **SwiftShader est logiciel** : les résultats ne qualifient ni un GPU matériel, ni macOS, ni les performances du matériel de l’utilisateur. Un adaptateur non identifié reste non identifié.

Codes : **0** = écrans demandés et contrôles réussis, fidélité non évaluée ; **1** = capture ou contrôle non qualifié ; **2** = arguments, entrées ou préparation de l’outil invalides. L’absence de navigateur ne constitue aucune preuve GPU.

## Comparaison intégrale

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
