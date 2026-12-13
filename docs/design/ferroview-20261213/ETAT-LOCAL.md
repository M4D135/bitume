# FerroView — état local et qualification en attente

**Reprise courante : candidat Slicks 0.2.475 après la réception de 0.2.474, sur la branche
de test `agent/ferroview-menus-suite-7fa23c64`.** Matière caoutchouc, cadrage des vrais
sommets, sélection déléguée aux labels et teintes des partitions existantes ;
16 contrôles géométriques passent. Les captures de 0.2.474 confirment la lisibilité,
mais révèlent des plages polygonales sur Slicks. Le nouveau candidat les retire ;
ses images restent requises pour le confirmer.
Le rapport `rapports/05-pneus/RAPPORT.md` porte ce candidat et sa réception à venir.
Les états historiques ci-dessous restent datés par leurs commits.

Date : 13 décembre 2026. Branche de reprise : `agent/ferroview-menus-suite-7fa23c64`, depuis `d88d117`. Le texte historique ci-dessous décrit les premières tentatives ; le rapport `rapports/04-suite/RAPPORT.md` porte la réception actuelle. Aucune fusion ni mise en production.

## Critère de réception

La demande est une reproduction des cinq maquettes approuvées au pixel près. Le contrôle conserve la totalité de chaque image à **1672 × 941, DPR 1, RGB sans tolérance**. Il ne redimensionne pas, ne masque pas le décor et ne remplace pas les références. Toute différence reste un échec de ce critère.

**Les cinq captures de `ec8242d` (0.2.471) sont obtenues et les 85 contrôles fonctionnels passent. La fidélité stricte reste refusée sur les cinq vues.** Auto est conservé pour les quatre menus ; Pause utilise Légère choisie par la vraie UI, définition Native partout. Le candidat 0.2.472 affine ensuite les supports décoratifs, présente la voiture sans occupant et tourne les pneus de Pause pour montrer leur bande de roulement ; ses images sont encore attendues. Les PNG de `references/` sont les originaux approuvés, jamais des captures de la branche ni des ressources du jeu.

## Implémentation préparée

- Trois modules distincts : géométrie procédurale, disposition des véritables commandes, scène FERRO. Le canvas du jeu rend les volumes ; le DOM conserve texte, saisie, focus et événements.
- Essai activé uniquement par `?menus=ferroview`. Le chargement normal n'enregistre aucune forme FerroView et ne crée aucun renderer supplémentaire.
- Cinq compositions : accueil/Solo, circuit, réglages Pilotage, conditions et pause/stratégie des pneus.
- Référence de composition à 1672 × 941 ; format compact conservant les commandes existantes. Le format compact n'est pas couvert par les cinq maquettes.
- Les nouveaux volumes utilisent le registre existant de FERRO. Les 35 modules verrouillés du moteur restent inchangés ; les tracés et la physique p64 ne sont pas modifiés.
- Le choix du circuit représente les vrais XYZ du catalogue avec une seule échelle métrique. Son tracé peut donc différer du dessin illustratif de la maquette ; cette différence sera comptée.
- Le vrai bouton « Figer le tracé » commande la miniature 3D ; son ancienne passe 2D est suspendue lorsqu'elle est remplacée. Le mouvement réduit conserve une pose fixe. Saison, moment et météo suivent les choix déjà résolus du jeu.

La miniature de circuit contient la chaussée, les bordures et une île issue du vrai relief du décor. Sa préparation se fait dans un Worker local, avec annulation et cache de trois circuits. Les budgets sont de 8 192 triangles de sol, 1 024 triangles de tranche et 128 arbres issus du décor. La réduction peut découper le terrain qui masquerait la chaussée, sans déplacer cette dernière. L'eau, les bâtiments et le détail photoréaliste de la maquette restent absents. Les compositions, la typographie et la lumière ont été transcrites dans le code ; leur conformité nécessite les captures. Cette branche reste une base de travail pour cette comparaison, pas une livraison visuelle acceptée.

## Contrôles exécutés localement

| Contrôle | Résultat constaté | Portée |
|---|---|---|
| `python3 construire.py` | Construction réussie, verrou FERRO vérifié | Assemblage du HTML et conformité des modules verrouillés |
| `node verifications/navigation-menu.test.mjs` | 22 contrôles réussis | Logique de navigation existante, pas une interaction dans un vrai navigateur |
| `node verifications/menu-arcade.test.mjs` | 14 contrôles réussis | Tracés, cadrage et comportement du composant existant |
| `node verifications/menu-sans-voiture.test.mjs` | Réussi | Conservation du menu F1 |
| `node verifications/ferroview-geometrie.test.mjs` | 12 contrôles réussis | Géométrie, projection, activation, conditions, commande Figer et cycle de rendu simulé |
| `node verifications/ferroview-ile.test.mjs` | 6 contrôles réussis | Worker réel sur les dix circuits, 7 680 sondes de chaussée, budgets, absence de mutation, annulation, cache et repli |
| `python3 tools/qualification/ferroview-comparer.py --self-test` | 7 contrôles réussis | Comparateur uniquement : une différence d'un canal d'un seul pixel est refusée |
| Captures du vrai runtime FerroView | **Premier essai CI en échec : périphérique WebGPU interrompu** | Zéro capture produite, aucune mesure de fidélité |

Les tests de géométrie utilisent un renderer de contrôle. Ils ne prouvent pas que les shaders ont produit une image, ni que le résultat correspond aux maquettes. Les autotests du comparateur utilisent des copies synthétiques clairement identifiées, jamais présentées comme captures du jeu.

## Blocage constaté

Le lanceur `/usr/bin/chromium` est présent, mais son exécutable `/usr/lib/chromium/chromium` manque. Le téléchargement officiel du navigateur Playwright a été refusé en HTTP 403. Le préflight disponible concerne l'HTML antérieur à ces menus et a échoué avant toute capture ; il n'est pas une validation de cette branche.

Le workflow `.github/workflows/qualification-ferroview.yml` est préparé pour une exécution sur la branche de test. Il construit le HTML, vérifie sa reproductibilité, utilise Chrome avec WebGPU logiciel et parcourt les vraies commandes des cinq états. Il conserve les images brutes, les erreurs, les informations du backend, les superpositions, les différences et les rapports même si la comparaison échoue. Un succès sur ce backend ne constitue pas une qualification Mac ou GPU matériel.

Une première tentative de publication de la branche avait été rejetée par la validation automatique faute d'accord explicite. David a ensuite autorisé la publication de la branche de test et de ses cinq références, puis rappelé que Claude Code travaille simultanément sur le dépôt. La publication reste donc limitée à cette branche dédiée, sans fusion ni modification des autres branches.

Le terminal n'a pas d'identifiants GitHub ; la connexion GitHub disponible confirme les droits d'écriture. Son transport limite les requêtes à 16 Mio, alors que le HTML assemblé dépasse 20 Mo. Les sources et références sont transférées avec vérification des SHA Git. Le premier job de CI reconstruit le HTML depuis ces sources, exige que `VERSION.json` et `SIZE.json` restent identiques, puis matérialise uniquement `dist/bitume.html` sur la branche de test par un push sans force. Un déplacement concurrent de la branche provoque un échec. Le job de captures, en lecture seule, récupère ensuite ce commit exact. L'empreinte attendue du HTML reste celle de la construction locale approuvée.

La première exécution [49136487386](https://github.com/M4D135/bitume/actions/runs/49136487386) a réussi l'assemblage et les tests du code. Le commit matérialisé `7765ad1d8ed13a5b2c347abb2243ffd0728abe27` possède exactement l'arbre local attendu `32c0c2ed94f8282323abf92e160672ac46258ba3` : tous les fichiers, références et modes Git correspondent.

L'étape de capture a ensuite échoué : WebGPU a ouvert l'adaptateur logiciel `google swiftshader`, puis le jeu a affiché « Device was destroyed. ». L'état observé indique deux appels de dessin de menu revenus, mais **aucune capture PNG n'a été produite**. Le viewport était 1672 × 941, DPR 1 ; le canvas de rendu était 1600 × 900. La météo initiale était aléatoire et pluvieuse. Le comparateur retourne donc `entrees_invalides` pour les cinq fichiers absents, et non une mesure de ressemblance. La cause de l'interruption reste à diagnostiquer.

Les rapports bruts sont conservés dans `rapports/01-demarrage/`. Aucun résultat de cette première passe ne justifie une qualification visuelle.

## Diagnostic concurrent conservé

La première branche distante `agent/ferroview-menus-20261213` a reçu le commit `9072a1b84d3bfac771807db0771a1fc079778b7e` pendant le travail local. Il ajoute des événements GPU et deux modes de présentation au banc. Ce diagnostic est conservé comme base des essais suivants.

Une nouvelle publication concurrente, matérialisée par `02c12ae53632d8ff86d5e3334da4e74008142ae3`, modifie aussi les modules de menus et ajoute une autre miniature. Pour ne pas remplacer ce travail, cette session poursuit sur `agent/ferroview-menus-caaa7395`, issue du diagnostic `9072a1b`. Elle ne publie plus sur la première branche. Les deux versions restent isolées ; aucune fusion ni mise en production n'est effectuée.

Son exécution [49137156702](https://github.com/M4D135/bitume/actions/runs/49137156702) a produit les résultats suivants :

- `swiftshader-headless` : échec de création `SharedImageBackingFactory` pour la surface de 1600 × 900, puis perte du device sans appel JavaScript à `GPUDevice.destroy()` observé. Une image de l'écran d'erreur existe ; ce n'est pas une capture d'un des cinq menus.
- `swiftshader-vulkan-blit`, avec Xvfb : mire WebGPU indépendante entièrement présentée, device du jeu intact, mais un seul appel de dessin du titre et délai de stabilité du bouton Solo dépassé après 30 secondes. La capture d'échec dépasse ensuite 10 secondes. Aucune image des menus n'est disponible. La mire n'est jamais utilisée comme image de Bitume.

Les rapports et journaux utiles sont dans `rapports/02-presentations/`. L'essai suivant conserve les modes ajoutés par le commit concurrent, fixe de vraies préférences de session déclarées (météo sèche et définition native), allonge les délais d'action pour le rendu logiciel et ajoute des événements de processus persistés. Le contrôle des cinq images reste strict. La capture du circuit doit attendre une île préparée et effectivement soumise au dessin.

La CI de cette session emploie désormais seulement `swiftshader-vulkan-blit` avec Xvfb : répéter la création de surface sans fenêtre déjà en échec n'apporterait pas de preuve sur les menus. Le runner conserve les quatre modes explicites pour un diagnostic ultérieur. Il place la page au premier plan, borne chaque action à 120 secondes et l'ensemble du parcours à dix minutes.

Une image de diagnostic de la session concurrente ([exécution 49138283825](https://github.com/M4D135/bitume/actions/runs/49138283825), source `02c12ae`) montre la sélection de circuit mais n'est pas une capture qualifiée de cette branche. Elle a révélé la superposition de « Prendre le départ » et « Conditions » : l'ancien bouton de départ direct restait affiché à toutes les étapes. La présentation FerroView large le réserve maintenant au bilan. Le correctif concurrent des zones de clic (contours des volumes, texte et focus conservés) est repris séparément depuis `1a055b`. La nouvelle capture doit vérifier ces corrections.

## Étape suivante

Lancer les captures sur la branche autorisée, examiner les cinq images et les différences, corriger les écarts observables, conserver le verdict strict. Ne pas promouvoir l'essai ni annoncer une correspondance au pixel tant que les preuves ne la démontrent pas.
## Suite du 13 décembre — réception de 0.2.470

Le run `49143496942` a produit les quatre PNG des menus à 1672 × 941. Pause manque :
la limite globale est atteinte 43 s après le passage réel en Légère. Le diagnostic et
les correctifs de `agent/ferroview-menus-suite-7fa23c64` sont consignés dans
[`rapports/04-suite/RAPPORT.md`](rapports/04-suite/RAPPORT.md). La fidélité reste refusée.
