# BITUME Windows x64

Le paquet contient BITUME.exe, les programmes Direct3D 11 dans CSO, les données natives et le moteur de simulation dans Ressources. Extraire le dossier entier et ouvrir BITUME.exe sous Windows 10 ou 11 x64. La version d’essai n’est pas signée. Les réglages, les records et le journal de session vont dans %LOCALAPPDATA%\BITUME.

[Commandes et modes de jeu](COMMANDES.md)

## Moteur de simulation

La conduite PhysX p65, l’IA et les modules de circuit sont les mêmes fichiers JavaScript et WebAssembly que sur le Mac et dans la page. Sous Windows, ils tournent dans le composant **WebView2** du système. Windows 11 le contient. Microsoft l’a installé sur la plupart des PC sous Windows 10, mais il reste distinct du navigateur Edge, et un poste géré ou une édition LTSC peut en être privé. Le jeu l’ouvre sans fenêtre visible, hors connexion, et échange avec lui par mémoire partagée. Aucune page n’est affichée et rien n’est téléchargé.

Si `Ressources\node.exe` est présent, le jeu l’emploie à la place. Cette version autonome, construite avec `--node` ou `-AvecNode`, ajoute 92,7 Mo au dossier et 34,5 Mo au ZIP. Elle sert aux postes sans WebView2 et aux comparaisons. Sans l’un ni l’autre, le jeu affiche ce qui manque et se ferme. `--moteur web` et `--moteur node` imposent l’un ou l’autre. Le journal de session indique celui qui a servi.

Le jeu local fonctionne hors connexion. Le salon ouvre son transport après une action explicite du joueur.

## Construire

Sous Windows, depuis PowerShell à la racine d’une copie complète du dépôt, exécuter `./natif/windows/compiler.ps1 -Tests`. Le script récupère les outils épinglés, vérifie leurs empreintes, assemble les ressources et produit le dossier jeu. `-HorsLigne` réutilise les outils déjà en cache. `-AvecNode` ajoute node.exe au paquet.

Depuis un Mac, `natif/windows/croiser.zsh --tests` produit le même dossier et les programmes d’essai. Il reste alors à compiler les shaders sous Windows, car D3DCompiler n’existe que là. Copier le dossier produit sur le PC et y lancer la commande suivante. Elle range les shaders à côté de BITUME.exe.

```
shaders.exe Piste.hlsl jeu\CSO
```

À chaque modification poussée sur `main`, [qualification-natif-windows.yml](../../.github/workflows/qualification-natif-windows.yml) refait cette construction sur Windows Server 2025, compile les shaders, passe les essais et joue hors écran puis en fenêtre sur le rendu logiciel. Le dossier essayé se télécharge depuis l’exécution. C’est lui qui entre dans les ZIP publiés. La cadence, le son et les manettes se jugent sur un PC.

Une exportation macOS de la **même révision Web** peut être fournie avec `-Export` ou `--export` suivi du chemin de son dossier Resources.

Le rendu emploie les sources de Piste.metal et Composition.metal traduites en HLSL à la construction. Les tables de décor, de faune, de saisons et de bâti sont compressées sans perte et décodées au chargement du circuit. [modeles.cjs](modeles.cjs) range les voitures sans perte. Chaque sommet n’y figure qu’une fois, ce qui ramène les quatre modèles de 40,8 à 2,5 Mo. L’empaquetage relit chaque modèle et refuse le moindre octet différent de l’export.

Une surface dit au pixel ce qu’elle est, route, eau ou bâti, par un code écrit sur ses trois sommets. Les puces Apple et la puce Intel du PC d’essai rendent ce code exact. Direct3D ne le promet que pour un interpolant constant, et son rendu logiciel s’en écarte d’un arrondi. [Piste.metal](../macos/Piste.metal) compare donc ces codes à une tolérance près, par `est()` ou `round()`, et [shaders.cjs](tests/shaders.cjs) refuse l’égalité directe. Sans cela, jusqu’à un pixel de route sur sept prenait une autre matière.

## Voitures et distances

Au chargement, le jeu calcule douze versions allégées de la monoplace à partir du modèle complet. L’écart de chaque version avec l’original est mesuré en millimètres. L’ombre de contact calculée à l’export y reste à moins d’un dixième près, avec une tolérance qui suit cet écart. Une passe ne prend une version allégée que si cet écart tient en moins d’un demi-pixel à la distance de la voiture, un pixel dans le reflet de la route mouillée. Les feux stop restent entiers et la bande de roulement ne se creuse jamais de plus de 2 mm, car l’éclairage lit leur relief au millimètre. Le cockpit du joueur garde toujours son modèle complet. `--complet` désactive l’allègement pour comparer.

## Dessin évité

Le rendu partage avec macOS deux tris exacts. [Ombrage.hpp](../macos/Ombrage.hpp) écarte de la carte d’ombres les objets dont l’ombre ne se voit dans aucune vue de l’image. [MasqueReflet.hpp](../macos/MasqueReflet.hpp) ferme, dans le reflet de la route mouillée, la part que cachent la coque et les pneus avant. L’image affichée reste la même : `natif/macos/tests/reflet.zsh <build> --complet` compare les neuf circuits et la Route sans fin. Il n’admet aucun écart dans le reflet, et trois pixels isolés par image dans les ombres.

## Cadence

Chaque image avance la course d’un nombre entier de durées d’affichage, mesurées sur l’écran. À 60 Hz, cela fait deux pas de simulation par image. Une image manquée isolée ne provoque pas de saut. Quand le PC ne tient pas la cadence choisie, la course avance de la durée moyenne de ses quatre dernières images. Elle garde alors sa vitesse réelle, sans à-coups. Elle se recale sur l’écran dès que la cadence revient pendant une seconde. Sur un écran de 120 ou 240 Hz, le réglage de 60 images par seconde en donne 60. Sur 144 Hz, il en donne 72, la moitié de la cadence de l’écran.

À 75, 90, 100, 144 ou 165 Hz, une image ne contient pas un nombre entier de pas. Elle affiche alors les voitures avancées de la fraction de pas encore due, sans toucher à la simulation. En ligne, chaque image suit aussi l’écran et se recale d’un pas au plus sur l’horloge commune, en avance comme en retard.

L’écran reste allumé pendant la course, même à la manette. Cette demande est rendue à la pause et quand la fenêtre est réduite.

## Démonstration de l’accueil

L’accueil laissé seul cinq secondes lance une course à douze voitures, puis une autre. La Route sans fin fait exception : une seule voiture dans la circulation, pendant trois minutes au plus. La démonstration emploie le moteur de simulation du jeu avec sa propre course, sans toucher aux records, à la coupe ni à la sélection du joueur. [Realisateur.hpp](../macos/Realisateur.hpp), partagé avec macOS, choisit la voiture filmée et la caméra : duels, freinages, dépassements, drapeau, postes de bord de piste vérifiés contre le terrain et les arbres. [Demo.hpp](Demo.hpp) raccorde ce réalisateur à la boucle, au son et à l’habillage de Windows.

## Mise à jour

À partir de la 0.2.15, le jeu lit `https://bitume.estrasse.fr/versions.txt` au lancement si **Rechercher au lancement** est actif, puis télécharge le paquet choisi par le joueur. La confiance repose sur HTTPS et sur l’empreinte SHA-256 de `versions.txt` ; aucune donnée du joueur n’est envoyée. Le paquet autonome suit la ligne `windows-autonome`, l’autre la ligne `windows`. Le format est décrit dans [MiseAJour.hpp](../macos/MiseAJour.hpp), commun à macOS et Windows, qui gère aussi la liste, le choix et les états. [Archive.hpp](Archive.hpp) lit le ZIP. [Remplacement.hpp](Remplacement.hpp) échange les fichiers en tenant un journal, qui permet de tout remettre après une coupure. [MiseAJourWin.hpp](MiseAJourWin.hpp) télécharge et pose deux verrous dans `<jeu>\.maj`. La nouvelle version démarre avec `--maj-prete` et prévient l’ancienne à sa première image. Si elle s’arrête ou reste muette 90 s, l’ancienne remet ses fichiers et l’annonce. `BITUME_VERSIONS=<adresse>` désigne un autre site, pour les essais.

## Contrôler une distribution

Exécuter depuis un répertoire de travail accessible en écriture. Les fichiers de contrôle y sont créés. Les options de test ne modifient pas les préférences du joueur.

| Commande | Contrôle |
|---|---|
| `BITUME.exe --validation --muet` | Captures hors écran, menus, démonstration, neuf décors, pluie, partage et Route |
| `BITUME.exe --parcours` | Fenêtre réelle, démonstration après cinq secondes et retour sur une touche, conduite automatique, changement de caméra, pause et reprise |
| `BITUME.exe --boite --fenetre --muet --circuit 0` | Boîte automatique et manuelle au clavier, rapport affiché, geste de la main droite, avec trois captures |
| `BITUME.exe --mesure 90` | Plein écran, douze pilotes, cockpit, pluie maximale, trois secondes de chauffe et 90 secondes de mesure |
| `BITUME.exe --mesure 20 --circuit 3 --joueurs 2` | Même test en écran partagé, circuits numérotés de 0 à 8 |
| `BITUME.exe --capture image.png --circuit 1 --abscisse 2584 --sec` | Image hors écran au cadrage voulu, avec `--decalage`, `--lacet`, `--vitesse`, `--feu` (1 fumée, 2 feu, 3 explosion fatale, 4 explosion en Arcade), `--depuis` (secondes écoulées), `--temps`, `--serie`, `--vue`, `--pluie`, `--moment` et `--saison` |
| `test-moteur.exe jeu\Ressources 0 3600 1` | Aller-retour de la simulation avec Node et WebView2, puis comparaison des deux courses. À lancer dans le dossier qui contient `jeu`, construit avec `--node` ou `-AvecNode` |

`--chronologie` ajoute à une mesure les fichiers Images.csv et GPU.csv, image par image. `--donnees` range préférences, records et journal dans le dossier courant. `--son brut` et `--son winmm` imposent une sortie audio pour comparer à l’écoute.

Le rapport distingue les intervalles entre présentations, les compteurs de rafraîchissement DXGI lorsqu’ils sont disponibles, les pas de simulation par image et les temps GPU des passes 3D. Ne pas comparer une capture hors écran à une cadence réellement présentée.
