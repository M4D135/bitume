# BITUME Windows x64

Le paquet contient BITUME.exe, les programmes Direct3D 11 dans CSO, les données natives et le moteur de simulation dans Ressources. Extraire le dossier entier et ouvrir BITUME.exe sous Windows 10 ou 11 x64. La version d’essai n’est pas signée. Les réglages, les records et le journal de session vont dans %LOCALAPPDATA%\BITUME.

[Commandes et modes de jeu](COMMANDES.md)

## Construire

Depuis PowerShell à la racine d’une copie complète du dépôt, exécuter `./natif/windows/compiler.ps1 -Tests`. Le script récupère les outils épinglés, vérifie leurs empreintes, assemble les ressources et produit le dossier jeu. Pour réutiliser les outils déjà en cache, ajouter `-HorsLigne`. Une exportation macOS de la **même révision Web** peut être fournie avec `-Export` suivi du chemin de son dossier Resources.

Le rendu emploie les sources de Piste.metal et Composition.metal traduites en HLSL à la construction. Le modèle de conduite PhysX p65 et les modules de circuit sont partagés avec le Mac. Sous Windows, le processus Node fourni dans le paquet exécute la simulation et communique par tubes anonymes. Le jeu local fonctionne hors connexion. Le salon ouvre son transport après une action explicite du joueur.

## Contrôler une distribution

Exécuter depuis un répertoire de travail accessible en écriture. Les fichiers de contrôle y sont créés. Les options de test ne modifient pas les préférences du joueur.

| Commande | Contrôle |
|---|---|
| `BITUME.exe --validation --muet` | Captures hors écran, menus, neuf décors, pluie, partage et Route |
| `BITUME.exe --parcours` | Fenêtre réelle, touches envoyées à l’application, conduite automatique, changement de caméra, pause et reprise |
| `BITUME.exe --mesure 90` | Plein écran, douze pilotes, cockpit, pluie maximale, trois secondes de chauffe et 90 secondes de mesure |
| `BITUME.exe --mesure 20 --circuit 3 --joueurs 2` | Même test en écran partagé, circuits numérotés de 0 à 8 |

Le rapport distingue les intervalles entre présentations, les compteurs de rafraîchissement DXGI lorsqu’ils sont disponibles et les temps GPU des passes 3D. Ne pas comparer une capture hors écran à une cadence réellement présentée.

Le build 7 de la version 0.2.13 a été compilé avec LLVM-MinGW sur Mac et les 35 shaders ont été compilés avec D3DCompiler sur Windows. Le PC de référence utilise Windows 11 Pro, un Core Ultra 5 325 et Intel Graphics. En 1920 × 1200, MSAA 4×, ombres 4096 et rétroviseurs à pleine cadence, DXGI a compté 5 401 présentations sur 5 402 rafraîchissements en 90,01 s. Le P95 atteint 16,92 ms et le maximum 33,39 ms. Une partie réseau réelle entre deux machines, les manettes physiques et d’autres GPU restent à contrôler.
