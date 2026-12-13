# FerroView — état local et preuves reçues

**Dossier de réception figé :** la branche `agent/ferroview-reception-7fa23c64`
conserve les preuves de 0.2.471 à 0.2.473. Son code reste exactement celui du HTML
capturé `c7f7c66`. La branche de développement `agent/ferroview-menus-suite-7fa23c64`
continue séparément ; ses candidats ultérieurs ne sont pas qualifiés par ces images.

**Réception courante : 0.2.473, cinq vues valides et 85 contrôles fonctionnels réussis ; fidélité RGB refusée.** Le [run 49148680785](https://github.com/M4D135/bitume/actions/runs/49148680785) a capturé le HTML [`c7f7c663fabba14c6c205198cb0e25016d284050`](https://github.com/M4D135/bitume/commit/c7f7c663fabba14c6c205198cb0e25016d284050), issu des sources `2737674`, en 307,110 s. Le [rapport courant](rapports/05-pneus/RAPPORT.md) et la [réception vérifiée](rapports/05-pneus/reception-c7f7c66.json) portent ces preuves. Le correctif conserve la matière caoutchouc, le cadrage des vrais sommets et la sélection déléguée aux labels ; 16 contrôles géométriques et 4 UI passent.

Date : 13 décembre 2026. Branche de reprise : `agent/ferroview-menus-suite-7fa23c64`, depuis `d88d117`. L'historique ci-dessous conserve les premières tentatives et les réceptions précédentes. Aucune fusion ni mise en production ; les essais SwiftShader ne qualifient ni le Mac ni les GPU matériels.

## Critère de réception

La demande est une reproduction des cinq maquettes approuvées au pixel près. Le contrôle conserve la totalité de chaque image à **1672 × 941, DPR 1, RGB sans tolérance**. Il ne redimensionne pas, ne masque pas le décor et ne remplace pas les références. Toute différence reste un échec de ce critère.

## Résultats courants — 0.2.473

Auto est conservé pour les quatre menus ; Légère est choisie par la vraie UI avant le départ et Pause, avec la définition Native partout. Le départ termine en 51,859 s sur SwiftShader. La physique est figée pendant **24,9272 s et deux nouveaux dessins d'overlay**. Le choix des pneus pour le prochain arrêt conserve la monte actuelle et la reprise de la simulation est confirmée 9,185 s après la commande.

Le verdict strict est `different_rgb`, code 1 ; aucune des cinq vues n'est identique à sa référence. Les pneus sont larges et Pluie agrandi, mais sombres avec des sculptures peu contrastées. Accueil, Circuit et Pilotage sont identiques à l'octet près aux PNG de la version précédente ; Conditions diffère sur sept pixels seulement.

La baisse de l'erreur moyenne de Pause reste un constat local sur l'image complète. L'instant physique capturé diffère : **0,05 s / six pas** dans cette réception, contre **0,025 s / trois pas** en 0.2.472. Elle ne peut pas être attribuée exclusivement au correctif des pneus.

| Vue | Erreur RGB moyenne 0.2.472 / 255 | Erreur RGB moyenne 0.2.473 / 255 |
|---|---:|---:|
| Accueil | 50,631682 | 50,631682 |
| Circuit | 47,468555 | 47,468555 |
| Pilotage | 39,211945 | 39,211945 |
| Conditions | 44,550677 | 44,550676 |
| Pause | 44,106208 | 43,645832 |

Le cadrage des pneus n'a pas résolu les rubans trop détachés, l'arche derrière le sous-titre Conditions ni les écarts majeurs de forêt, lumière et matières. Les PNG de `references/` restent les originaux approuvés, jamais des captures de la branche ni des ressources du jeu.

## Réceptions antérieures — 0.2.471 et 0.2.472

La 0.2.471, capturée sur `ec8242d` au [run 49146008325](https://github.com/M4D135/bitume/actions/runs/49146008325), a été la première à obtenir les cinq vues et 85 contrôles fonctionnels réussis. Sa fidélité restait refusée.

La 0.2.472 a été capturée sur le HTML [`cc509c279ae07f57dfd5bb33953488ee8631e680`](https://github.com/M4D135/bitume/commit/cc509c279ae07f57dfd5bb33953488ee8631e680), issu des sources [`280d10d71982bd0a3fcd713c071ee974ad6548cc`](https://github.com/M4D135/bitume/commit/280d10d71982bd0a3fcd713c071ee974ad6548cc), au [run 49147910719](https://github.com/M4D135/bitume/actions/runs/49147910719). Cinq vues et 85 contrôles réussis, Auto pour quatre menus puis Légère pour départ/Pause et Native partout ; physique figée 39,2884 s pendant deux nouveaux overlays, Intermédiaires montés, Pluie au prochain arrêt et reprise valide. `different_rgb`, code 1 : la CI était rouge uniquement pour la fidélité.

Cette étape a rendu les pneus plus lisibles et la voiture d'exposition sans occupant, mais quatre erreurs RGB moyennes ont augmenté face à la 0.2.471 ; seule Pause a légèrement diminué. Aucun gain global n'est revendiqué. Le [rapport historique](rapports/04-suite/RAPPORT.md) et la [réception 0.2.472](rapports/04-suite/reception-cc509c2.json) conservent ces preuves.

## Implémentation préparée

- Trois modules distincts : géométrie procédurale, disposition des véritables commandes, scène FERRO. Le canvas du jeu rend les volumes ; le DOM conserve texte, saisie, focus et événements.
- Essai activé uniquement par `?menus=ferroview`. Le chargement normal n'enregistre aucune forme FerroView et ne crée aucun renderer supplémentaire.
- Cinq compositions : accueil/Solo, circuit, réglages Pilotage, conditions et pause/stratégie des pneus.
- Référence de composition à 1672 × 941 ; format compact conservant les commandes existantes. Le format compact n'est pas couvert par les cinq maquettes.
- Les nouveaux volumes utilisent le registre existant de FERRO. Les 35 modules verrouillés du moteur restent inchangés ; les tracés et la physique p64 ne sont pas modifiés.
- Le choix du circuit représente les vrais XYZ du catalogue avec une seule échelle métrique. Son tracé peut donc différer du dessin illustratif de la maquette ; cette différence sera comptée.
- Le vrai bouton « Figer le tracé » commande la miniature 3D ; son ancienne passe 2D est suspendue lorsqu'elle est remplacée. Le mouvement réduit conserve une pose fixe. Saison, moment et météo suivent les choix déjà résolus du jeu.

La miniature de circuit contient la chaussée, les bordures et une île issue du vrai relief du décor. Sa préparation se fait dans un Worker local, avec annulation et cache de trois circuits. Les budgets sont de 8 192 triangles de sol, 1 024 triangles de tranche et 128 arbres issus du décor. La réduction peut découper le terrain qui masquerait la chaussée, sans déplacer cette dernière. L'eau, les bâtiments et le détail photoréaliste de la maquette restent absents. Les compositions, la typographie et la lumière ont été transcrites dans le code ; les captures reçues montrent encore des différences. Cette branche reste une base de travail pour cette comparaison, pas une livraison visuelle acceptée.

## Contrôles locaux des premières étapes — historique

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

## Blocages initiaux — historique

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

Reprendre le contraste des sculptures de pneus, les rubans, l'arche Conditions et le décor à partir des captures reçues. Conserver les preuves fonctionnelles et la comparaison RGB stricte à chaque candidat. Ne pas promouvoir l'essai ni annoncer une correspondance au pixel tant que les preuves ne la démontrent pas.

## Suite du 13 décembre — réception de 0.2.470

Le run `49143496942` a produit les quatre PNG des menus à 1672 × 941. Pause manque :
la limite globale est atteinte 43 s après le passage réel en Légère. Le diagnostic et
les correctifs de `agent/ferroview-menus-suite-7fa23c64` sont consignés dans
[`rapports/04-suite/RAPPORT.md`](rapports/04-suite/RAPPORT.md). La fidélité reste refusée.
