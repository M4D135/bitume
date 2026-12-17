# BITUME sur macOS

Cette première application jouable nécessite un Mac Apple Silicon, macOS 15 ou ultérieur et Metal avec MSAA 4×. Elle contient les neuf tracés issus du jeu, le cockpit, la monoplace extérieure et les onze concurrents. Le jeu fonctionne hors ligne avec AppKit et MetalKit. Les couleurs, les modèles, les sons et les textures sont calculés localement. Les polices sont celles du système.

## Construire et lancer

Depuis la racine du dépôt, avec Node.js 24 et les outils de développement Apple. Réutiliser le même répertoire pour tous les essais. L’export lit les modules JavaScript de ce dépôt pour écrire les données dans les ressources de l’application. Le jeu installé se lance sans Node.js.

```sh
BUILD="$HOME/Library/Caches/BITUME/build"
zsh natif/macos/compiler.zsh "$BUILD"
open "$BUILD/BITUME.app"
```

Le script `compiler.zsh` accepte `--sans-export` en deuxième argument si seules les sources natives ont changé et si les ressources du même format sont déjà présentes. Il fabrique une application locale arm64 avec signature ad hoc. La signature Developer ID et la notarisation Apple restent à préparer.

## Jouer

Choisir le circuit, le mode, la météo et la vue, puis appuyer sur Entrée. La souris agit aussi sur les cartes, les chevrons et les rubans du menu. Les boucles se disputent sur un, trois ou cinq tours. La Corniche est une épreuve de point à point. La perte du focus met la course en pause.

Le mode Course réunit douze voitures. En Chrono, le pilote part seul au centre de la piste. Le jeu enregistre le meilleur tour de la série à l’arrivée, séparément par tracé et par météo. Changer la météo en cours de tentative, même pendant une pause, exclut la série des records personnels. Les essais automatiques n’accèdent pas aux records.

| Action | Clavier | Manette avec profil étendu |
|---|---|---|
| Choisir un parcours | Flèches ou 1 à 9 | Croix directionnelle |
| Course ou chrono au menu | T | Bouton supérieur gauche |
| Nombre de tours | N | Bouton supérieur droit |
| Partir, reprendre, rejouer | Entrée | A |
| Braquer | ← et → | Stick gauche |
| Accélérer | ↑ | Gâchette droite |
| Freiner | ↓ ou espace | Gâchette gauche |
| Cockpit ou poursuite | V | X |
| Pluie ou sec | M | Y |
| Pause et reprise | P | Menu |
| Pause puis choix du circuit | Échap | B |
| Redémarrer la course | R | |
| Plein écran | F | |
| Quitter | ⌘Q | |

Le paramètre `--muet` désactive la sortie audio. Le synthétiseur AudioToolbox produit les sons de moteur, de gomme, de vent et de pluie.

## Vérifier

```sh
zsh natif/macos/tests/verifier.sh "$BUILD"
node natif/macos/tests/rendu.cjs "$BUILD"
JEU="$BUILD/BITUME.app/Contents/MacOS/BITUME"
"$JEU" --test-fenetre
```

Le premier script contrôle les données, la simulation, la prairie, le son hors ligne et la manette par entrées simulées. Le [protocole de la prairie](tests/prairie.md) détaille les pas et les bornes. Le second script exécute le programme natif hors écran et vérifie seize captures 3 420 × 2 146, dont deux images strictement identiques d’un même instant sur le même GPU. Les PNG temporaires sont retirés après le contrôle. Le test de fenêtre ouvre une vue muette, injecte les commandes au niveau du jeu, demande cinquante images via une minuterie puis quitte. Il faut vérifier dans la ligne JSON la valeur 50, une vitesse positive et la vue 1. Ce test n’établit pas la cadence du compositeur.

## Capturer et mesurer

```sh
"$JEU" --menu --capture "$BUILD/choix.png"
"$JEU" --chrono --tours 1 --capture "$BUILD/chrono.png"
"$JEU" --circuit 1 --temps 6 --capture "$BUILD/cockpit.png"
"$JEU" --circuit 5 --poursuite --sec --temps 8 --capture "$BUILD/poursuite.png"
"$JEU" --circuit 1 --temps 12 --banc 240 > "$BUILD/hors-ecran.jsonl"
"$JEU" --circuit 1 --tours 1 --banc 16000 > "$BUILD/tour.jsonl"
"$JEU" --circuit 1 --presentation 240 > "$BUILD/presentation.jsonl"
```

- **Capture**. Le pilote automatique avance à pas fixes de 1/120 s jusqu’à l’instant demandé. Le PNG présente directement les pixels de la cible Metal résolue après l’interface. L’empreinte SHA-256 couvre les octets BGRA bruts de chaque ligne, sans le remplissage mémoire. Elle peut différer sur une autre puce ou version du système.
- **Hors écran**. Le programme charge la course complète à douze de cette version native. Par défaut, il utilise le cockpit, la pluie et le circuit des Longues Ombres à 3 420 × 2 146 avec MSAA 4×. Après la première image et dix images de chauffe, chaque image mesurée avance de deux pas physiques. Le temps GPU couvre les commandes Metal. Le temps écoulé inclut la simulation, le tableau de bord, l’encodage et l’attente de fin GPU. L’enregistrement PNG est exclu. À l’arrivée, le banc s’arrête pour exclure le classement fixe de la moyenne. Pour le tour complet, vérifier que le dernier enregistrement comporte `"terminee":true`. Le nombre de dessins réellement mesurés est indiqué par `mesurees`. Éviter les essais simultanés sur le GPU.
- **Présentation**. Une fenêtre sans activation exécute la simulation en temps réel avec un pilote automatique. La feuille de résultats distingue les dimensions réelles du drawable de celles de la fenêtre. La cadence est calculée depuis les dates positives de `CAMetalDrawable.presentedTime`. Vérifier les compteurs d’images soumises, présentées et absentes, ainsi que l’expiration. Une valeur nulle signale une image sans présentation et −1 un rappel manquant. Si l’écran principal est éteint ou inactif, le programme quitte avec le code 2 sans le réveiller. Seule une mesure sur écran actif renseigne la cadence affichée.
- Les options `--largeur` et `--hauteur` fixent la définition de rendu pour ces essais. En utilisation interactive ordinaire, MetalKit suit la taille physique de la vue.

## Périmètre du portage

Les géométries proviennent de `export.cjs`. Les fichiers de tracé contiennent des points au format `Point` précédés de leur nombre sur 32 bits. Les consignes de trajectoire et de vitesse sont deux flottants par point. Les modèles sont exportés sous forme de triangles `Sommet`. Au chargement, le moteur indexe les sommets strictement identiques sur les 48 octets de chaque enregistrement. Chaque monoplace extérieure du peloton et du menu conserve ses 139 107 triangles, avec une vue embarquée de 141 794 triangles pour le joueur. Les champs sont décrits dans [Types.hpp](Types.hpp). Seuls les fichiers sources et scripts doivent être versionnés.

La simulation C++ suit le ruban en tenant compte du relief, des dévers, des pneus et des contacts. PhysX p65, les détails des neuf environnements, les effets de météo et les matériaux du moteur WebGPU ne sont que partiellement ou pas encore portés. Le rendu utilise un reflet planaire de chaussée, deux vues arrière en cockpit, une carte d’ombres filtrée et deux couches de feuillage par arbre. Sous la pluie, les rainures suivent la rotation et le braquage des roues. Les pneus arrière soulèvent des embruns à partir de 3 m/s. L’implantation de la prairie reste constante pour tout le circuit. Les brins gardent leur hauteur et leur largeur s’atténue entre 42 et 145 m. Les résultats de ce portage restent distincts du profil Max du jeu web.

La version 0.1.0 couvre la monoplace en Course et Chrono hors ligne. Le championnat, le multijoueur, les autres véhicules et les réglages détaillés du jeu web manquent encore. Les essais hors écran du GPU ne prouvent pas la cadence du jeu complet à l’écran.
