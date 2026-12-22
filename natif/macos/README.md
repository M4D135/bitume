# BITUME sur macOS 0.2.15

L’application exige un Mac Apple Silicon, macOS 15 ou ultérieur et Metal avec MSAA 4×. AppKit héberge la fenêtre, MetalKit rend chaque vue et AudioToolbox synthétise le son. Les courses reprennent les modules JavaScript de BITUME et le moteur PhysX p65 en WebAssembly via JavaScriptCore, sans navigateur. L’application fonctionne hors ligne, sauf pour le salon de jeu en ligne, activé par le joueur, et la recherche de mises à jour, qui peut être coupée.

## Construire et lancer

Depuis la racine du dépôt avec Node.js 24 et les outils de développement Apple, réutiliser le même répertoire pour tous les essais. L’export lit le jeu et prépare les modèles, les neuf tracés, les [décors FERRO](DECOR.md) et les modules de simulation. Le jeu installé se lance sans Node.js.

```sh
BUILD="$HOME/Library/Caches/BITUME/build"
zsh natif/macos/compiler.zsh "$BUILD"
open "$BUILD/BITUME.app"
```

Pour passer à la 0.2.15, exécuter une fois la commande complète ci-dessus : `cockpit.bin` distingue désormais l’index des autres doigts de la main droite, pour le geste de la boîte. Depuis la 0.2.14, les quinze lentilles du feu stop font partie de `voiture.bin`. À chaque pas de 1/120 s, `physique-p65.js` transmet le freinage de chacune des douze monoplaces. La commande de frein doit dépasser 1 %. En marche arrière sans boîte en H, la pédale qui ralentit la voiture est celle des gaz.

Pour revoir les branches et les ombres sous le même angle, lancer un chrono sec sur le premier circuit en automne. Les poses à 13 et 19 secondes montrent les arbres à droite de la piste. La lumière se diffuse dans le feuillage lorsque les rayons longent la couronne. Les ombres projetées sur la piste gardent leur contraste.

Le [maillage des sorties hautes](Echappements.cjs) place les deux axes à 295 mm de part et d’autre du centre de la monoplace. Il relie les collecteurs aux brides sous le capot et modélise le conduit intérieur en retrait. Le [contrôle géométrique](tests/echappements.cjs) mesure le dégagement de la carrosserie et vérifie que les jets restent centrés dans les embouchures. La commande exporte les quatre embouchures de la monoplace dans `echappements.bin` et ajoute [la logique d’échappement du jeu Web](../../src/echappement.js) au module `physique-p65.js`. Les deux fichiers doivent accompagner le nouvel exécutable.

Pour voir et entendre les détonations, démarrer un chrono, sélectionner la caméra de poursuite et accélérer à fond en boîte automatique. En cockpit, les flammes des voitures de devant restent visibles. Le pilote entend ses propres détonations à travers un filtre à 2,6 kHz. Le curseur **Moteurs** règle également les échappements.

[Les impulsions](physique/pots.js) suivent le pas de simulation de 120 Hz. Le passage de rapport et les ratés du rupteur coupent le V12 du joueur pendant 40 ms. Le [mélangeur](Claquements.hpp) prépare treize timbres au démarrage et diffuse jusqu’à six voix en stéréo, avec atténuation selon la distance. Si plusieurs événements de la même voiture se produisent entre deux lectures audio, seul le dernier est transmis. Metal regroupe les sorties actives en un dessin par vue. La longueur des jets suit la vitesse et le mouvement de la fumée est approximé.

À chaque rapport, la main droite lâche la jante vers le levier, sous le cadre, puis la reprend. Le geste dure 0,36 s. La main glisse vers le dehors de la jante, descend entre elle et le flanc de la cuve, et le poignet suit l’avant-bras. La prise se desserre et le pouce se lève ; l’index garde sa forme. Il avance avec la simulation. Il se fige donc en pause et se rejoue à l’identique dans la relecture. Les groupes 5,5, 5,625 et 5,6875 de `cockpit.bin` séparent la main droite, ses doigts et son index du reste du volant.

Depuis la 0.2.10, l’export reconstruit les gants et les deux maillages de la monoplace. [Prise.cjs](Prise.cjs) ajuste la courbe des doigts, les coutures et les jointures avant le regroupement des matériaux. L’ombre de contact est calculée à l’export, puisque les gants et la jante tournent ensemble. Le [contrôle de la prise](tests/prise.cjs) vérifie que les doigts contournent le boudin, les doigts voisins et les branches du volant.

En course, les quatre débattements de PhysX en mètres s’appliquent après rotation de la roue. Les groupes 15 à 18 de l’export désignent les trains avant gauche, avant droit, arrière gauche et arrière droit. La partie fractionnaire vaut la moitié du poids du sommet. Les ancrages sur la caisse restent fixes, les moyeux suivent la roue et les ressorts se déforment le long de leur axe. Le fantôme de record ne stocke pas ces mesures et conserve une pose neutre.

L’export calcule aussi l’ombre de contact des voitures. [Abri.cjs](Abri.cjs) lance soixante-quatre rayons depuis chaque sommet opaque et mesure la part de ciel que les pièces voisines lui cachent, jusqu’à 55 cm. Cette part est rangée au-dessus de l’opacité, qui vaut 1 pour une pièce opaque : le modèle garde sa taille et le GPU ne fait aucune lecture de plus. Les roues s’abritent seules et les pièces mobiles restent neutres. Le [contrôle de l’abri](tests/abri.cjs) compare le calcul à des formes dont la réponse est connue, puis relit les modèles exportés.

Une tôle tournée de plus de sept degrés à l’opposé du soleil ne lit pas la carte d’ombres. Sur une tôle que le soleil frôle à moins de vingt degrés, la comparaison de profondeur est progressive. La normale décale le point lu de ce que le biais ne couvre pas : les pontons et les capots ne portent plus de raies.

L’éclairage direct se fond progressivement dans la lumière du lointain avant les bords et les plans de profondeur de la carte d’ombres. Les [tests graphiques](tests/graphismes.mm) sondent le contraste sur trois axes et isolent les deux compressions avant dans une même vue cockpit.

La position de conduite est définie en mètres dans le repère du véhicule. L’export descend le casque de 97 mm et l’avance de 10 mm. Son sommet atteint 938 mm sous un arceau de 1 061 mm. La visière s’étend entre 742 et 816 mm et son centre coïncide en hauteur avec la caméra au repos. Ces cotes appartiennent au modèle du jeu. L’accueil, les vues extérieures, les concurrents et leurs ombres utilisent le même maillage. Le cockpit conserve sa géométrie et son champ de vision.

À chaque export, [pilote.cjs](tests/pilote.cjs) vérifie les dimensions des pièces et leurs intersections sur les triangles binaires. Le contrôle CPU vérifie les groupes 13 et 14 de la visière et de la coque. Le test graphique mesure la hauteur de l’œil et vérifie que l’azimut du soleil reste stable quand la voiture tourne.

Le script accepte `--sans-export` en deuxième argument après une modification des seules sources natives ou de Piste.metal et Composition.metal. Relancer la construction complète si un module JS ou le format des ressources a changé. La signature locale ad hoc autorise le JIT pour JavaScriptCore. Les licences du runtime PhysX et les sources des données géographiques accompagnent le programme. La signature Developer ID et la notarisation Apple restent à préparer.

## Jouer

Les menus utilisent toute la fenêtre du 4:3 au 16:9. En dehors de cet intervalle, les commandes restent centrées et les dégradés couvrent le reste de la fenêtre. Un même repère sert aux graphismes, aux clics et au glissement des curseurs. Les contrôles automatisés vérifient les bords des flèches du carrousel et les onglets à 1 920 × 1 080 et 3 392 × 1 908. Le rendu de la course reste indépendant du cadrage des menus.

Choisir le mode sur le ruban supérieur, ouvrir **Solo** pour sélectionner le circuit puis les conditions. La touche **D** lance directement la configuration courante. Sur les boucles, choisir un, deux, trois ou cinq tours. La Corniche se dispute de point à point. En course locale, la perte du focus met le jeu en pause.

- **Course** réunit le joueur et onze concurrents. Le menu de pause permet de demander les gommes du prochain arrêt. Entrer dans la voie des stands et s’immobiliser au box pour effectuer le service. Une voiture trop abîmée prend feu : il faut rejoindre le stand, ou la station de la Route sans fin, avant qu’elle explose. Un choc très violent la fait exploser tout de suite. L’explosion met fin à la course du pilote ; en Arcade, en chrono et en ligne, la voiture revient en piste à neuf. **Entrée** passe l’explosion et ouvre les résultats.
- **Championnat** propose Europe, Monde et Intégral. La sauvegarde contient les manches validées et le classement. Quitter une manche en pause conserve la progression antérieure. L’abandon classé valide la manche.
- **Chrono** enregistre le meilleur tour de la série à l’arrivée sur le Mac. Les records sont séparés par tracé, météo, intensité de pluie et niveau de réalisme. Le fantôme ne participe ni aux collisions ni au classement. Une météo variable ou modifiée exclut la série des records personnels. Les bancs et captures ne lisent ni n’écrivent les records.
- **Route sans fin** utilise la génération continue, le trafic à double sens, un départ lancé et des contrôles tous les 1 500 m. Chaque contrôle ajoute du temps. La monoplace utilise le moteur PhysX p65 des circuits. Chaque station est annoncée avec sa distance et son côté. Prenez la voie signalée, alignez la voiture sur le box et freinez jusqu’à l’arrêt. Attendez la fin du service avant de repartir. L’ordinateur roule sans consommer pendant les bancs automatiques. Le record de distance p65 est séparé du précédent.
- **Multijoueur local** partage l’écran entre deux à quatre pilotes. Les commandes sont les flèches pour J1, les positions ZQSD sur clavier français pour J2, IJKL pour J3 et 8, 4, 5, 6 du pavé numérique pour J4. Les manettes sont affectées dans l’ordre des contrôleurs disponibles.
- **En ligne** utilise le relais WebSocket du jeu. L’hôte crée un salon et communique le code à quatre lettres. Les invités le saisissent dans Rejoindre. Chaque machine gère un ou deux joueurs locaux, avec quatre pilotes au total. Après la proposition de l’hôte, les participants valident leur disponibilité. Échap quitte la partie en ligne. Elle ne s’arrête pas quand une fenêtre perd le focus.

| Action | Clavier | Manette avec profil étendu (par défaut, réglable) |
|---|---|---|
| Choisir un parcours ou une entrée d’accueil | Flèches ou 1 à 9 à l’accueil | Croix ou stick gauche (avec répétition) |
| Changer de mode à l’accueil | Tab, T pour alterner Course et Chrono | LB ou RB |
| Changer d’onglet / de rubrique dans Réglages | Tab / A et E | LB et RB (ou X) / Y |
| Régler une valeur | ← et → | Croix, stick gauche, LB ou RB |
| Valider, reprendre, rejouer | Entrée | A |
| Braquer | ← et → | Stick gauche |
| Accélérer | ↑ | RT (gâchette droite) |
| Freiner | ↓ ou espace | LT (gâchette gauche) |
| Rapport supérieur ou inférieur | E ou A sur clavier français | RB ou LB |
| Dérive | Maj | L3 (appui sur le stick gauche) |
| Replacer sur la piste | B | View / Options |
| Klaxon en course | G ou 1, 2, 3 pour le timbre | A |
| Changer de caméra | V, puis F2 à F4 pour les autres pilotes | X |
| Pluie ou sec | M | Y |
| Pause et reprise (la course se suspend aussi quand le jeu passe à l’arrière-plan) | P | Menu |
| Pause puis retour | Échap | B |
| Redémarrer la course | R | Depuis la pause |
| Revoir les 30 dernières secondes, en pause ou à l’arrivée | L, puis espace, ← et → | X (en pause/arrivée), puis A/Menu, ← et →, X, B |
| Saisir un code de salon | Lettres, Entrée | ↑ ↓ lettre, ← → position, A valider, B retour |
| Changer de station en Route sans fin, en conduite ou en pause | F8 | |
| Afficher la cadence, le 95ᵉ percentile des intervalles et la définition | F9 ou ⌘I | |
| Alterner 60 Hz et la fréquence de l’écran jusqu’à 120 Hz | F10 | |
| Plein écran | F | |
| Quitter | ⌘Q | |

## Régler le jeu

Dans **Réglages**, Tab change d’onglet. A et E ou Fn + ↑ et ↓ changent de rubrique. Les flèches déplacent la sélection et ajustent les valeurs. Sur les curseurs avancés, Début et Fin rejoignent les bornes. La souris garde le point de prise et enregistre la valeur au relâchement. À la manette, X ouvre les options ou change d’onglet et Y avance d’une rubrique.

- **Image** propose les profils Léger, Moyen, Auto, Fin et Max. En Max le moteur conserve la définition native, le MSAA 4×, les pénombres PCSS, le reflet planaire complété par les rayons en espace écran sur les surfaces humides, le halo et la pluie dense. Le profil désactive la réduction dynamique de définition et le biais périphérique. Les glaces et la cadence restent réglables séparément. Le menu fixe cesse de redessiner entre deux actions. L’accueil laissé seul cinq secondes lance une démonstration, que **Démo sur l’accueil** désactive.
- **Décor et éclairage** séparent portée, détail, densité, faune, tribunes, ombres, pluie, reflets et glaces. La portée maximale de la projection est de 3,6 km, avec des distances propres aux objets et aux semis. Le rejet par rayon écarte les sphères entièrement hors des angles du champ. Il ne modifie pas les lots d’herbe. Le réglage fovéal module la finesse des matières en périphérie. Ces deux algorithmes diffèrent du masque de relief et de la direction du regard sur le Web.
- **Bâti de Marseille** : les emprises BD TOPO ont leur propre archive `marseille.bati` (murs à coordonnées de façade, toits à croupes, à deux pans ou plats à acrotère épais, saillies du premier rang, repères lointains, arbres), décrite dans [DECOR.md](DECOR.md). Trois anneaux : volumes jusqu’à 1 500 m en détail maximal, saillies jusqu’à 220 m dans la vue du pilote, repères jusqu’à l’horizon. Le fragment `facade` dessine le reste par calcul, filtré sur l’empreinte du pixel : baies et embrasures, volets, balcons, devantures et enseignes sans marque, modénature, tuiles, salissures, vitres éclairées la nuit. Aucune image importée.
- **Finesse, textures et matières** ajustent les cibles de rendu, le filtrage de 1× à 16×, le budget et la résolution du grain entre 64 et 8 192 pixels. Max et les autres profils ont deux catalogues mémorisés. Les 47 entrées héritent de sept familles. Chacune peut fixer une période de motif et deux biais de mip selon la distance. La résolution par matière plafonne les niveaux utilisables dans une source commune. Le budget porte sur cette source et les atlas de feuillage, hors géométrie et cibles de rendu. Le mode libre reste soumis aux capacités de Metal et à la mémoire physique.
- **Pilotage et instruments** séparent réalisme, boîte et aide au volant. Le champ du cockpit, mesuré en largeur, va de 45° à 105° avec 58° par défaut. Celui du jeu Web se mesure en hauteur. Les vues des quatre pilotes, les secousses, les gouttes, les annonces des virages et la position de la carte se règlent indépendamment. Le menu **Multijoueur** permet le partage côte à côte ou haut et bas à deux.
- **Son et commandes** règlent le volume général, les moteurs, les effets, les aigus, la musique d’accueil, la radio de la Route, la zone morte, les vibrations (en course uniquement, jamais dans les menus ; moteur fort/faible et gâchettes sur les manettes compatibles) et les boutons ou axes de chaque pilote (J1 à J4) dans les rubriques **Manettes**, **Conduite** et **Actions**. La touche F8 parcourt les trois stations et le silence. La synthèse reprend les notes et les rythmes de `src/son.js`. Les timbres, le bruit et le limiteur sont propres à la version native. `--muet` désactive la sortie audio.

### Démonstration de l’accueil

Une course à douze voitures part sur un circuit tiré au hasard, va jusqu’au drapeau, puis laisse la place à la suivante. La Route sans fin fait exception : une seule voiture dans la circulation, pendant trois minutes au plus. Les neuf circuits et la Route passent tous avant qu’un seul revienne. La simulation est celle du jeu, avec sa propre course : ni les records, ni la coupe, ni la sélection du joueur ne changent. [Realisateur.hpp](Realisateur.hpp), partagé avec Windows, choisit la voiture filmée et la caméra d’après la course : duels, freinages annoncés, dépassements, sprint et drapeau. Les postes de bord de piste évitent le terrain, les murs et les arbres. Une touche, un clic ou la manette ramène à l’accueil ; un simple mouvement de souris ne l’interrompt pas. Une fenêtre couverte ou un écran en veille y ramènent aussi. La démonstration n’empêche pas la mise en veille.

### Rendu et cadence

Le contre-jour des menus utilise la profondeur et la carte des ombres de la scène. Vingt-quatre points entre la caméra et la première surface visible permettent à la lumière du sous-bois de suivre le relief et les arbres. Cette passe de composition est réservée à la présentation de jour avec halos et ombres actifs. Les cadrans, les textes et les commandes restent au premier plan. La monoplace de l’accueil et celle en course partagent le rendu du vernis, du métal brossé, du caoutchouc et du cuir.

Sur la route mouillée, l’image réfléchie s’étale vers la caméra selon la pente du regard et la profondeur de l’eau. Elle est lue dans ses niveaux réduits, calculés après la passe du reflet. Le grain du bitume se file dans le sens de la marche avec la vitesse. Ce filé emploie quatre à huit lectures pour le grain fin, seize au plus pour les granulats ; à l’arrêt, dans les rétroviseurs et dans le reflet, la lecture ordinaire suffit. Les rayons en espace écran ne servent plus que sur les pentes et les dévers, où l’image planaire se décale. Les flaques, le vernis et les gouttes sur la carrosserie suivent le même éclairage.

À 75, 90 ou 144 Hz, les voitures affichées avancent de la fraction de pas encore due, sans toucher à la simulation. En ligne, chaque image suit l’écran et se recale d’un pas au plus sur l’horloge commune, en avance comme en retard. L’écran reste allumé pendant la course, même à la manette. Cette demande est rendue à la pause et dès que la fenêtre est réduite ou masquée.

Le TAA, en option, décale la projection sur huit images, reprojette le décor à partir de la profondeur et limite le mélange aux couleurs du voisinage. Les instruments sont composés après le traitement. Les glaces et l’historique temporel appartiennent à chaque pilote. Le mode Auto de cadence observe les présentations, peut passer de 120 à 60 puis 30 Hz et tente de remonter après vingt secondes régulières. La cadence fixe de 60 Hz reste la valeur initiale. Un objectif de cadence ne garantit pas la présentation de chaque image.

Les commandes de mesure ignorent les préférences personnelles. `--profil 0..4` sélectionne le profil dans l’ordre du menu, `--definition 0..4` le profil, 720p, 1080p, 1440p ou la définition de la cible. `--aa 0..3` sélectionne le profil, sans anticrénelage, MSAA 4× ou TAA. `--reflets 0..2` choisit sans reflet, planaire ou hybride. `--optimisations 0..3` active les deux optimisations, les rayons seuls, le biais périphérique seul ou aucune. `--hz` accepte 30, 60 ou 120.

## Mise à jour

À partir de la 0.2.15, le jeu cherche une nouvelle version au lancement, si **Rechercher au lancement** est actif, et l’annonce sur l’accueil. La touche **U** sur l’accueil ou **Réglages › Mise à jour** ouvre la page : **Télécharger** prépare la nouvelle version pendant la partie, puis **Relancer le jeu** l’installe. Aucune donnée du joueur n’est envoyée.

Le jeu lit `https://bitume.estrasse.fr/versions.txt`, puis le paquet choisi. La confiance repose sur HTTPS et sur l’empreinte SHA-256 de `versions.txt`. [MiseAJour.hpp](MiseAJour.hpp), commun à macOS et Windows, décrit le format et gère la liste, le choix, le téléchargement et les états. [MiseAJourMac.hpp](MiseAJourMac.hpp) vérifie la version et la signature de l’application reçue, puis l’échange d’un seul geste avec celle en place (`renamex_np`, `RENAME_SWAP`). La nouvelle version démarre avec `--maj-prete` et prévient l’ancienne à sa première image. Jusque-là, quitter l’ancienne attend sa réponse. Si la nouvelle s’arrête ou reste muette 90 s, l’ancienne se remet en place et l’annonce. `BITUME_VERSIONS=<adresse>` désigne un autre site, pour les essais ; `tests/miseajour.cpp` et `tests/miseajour-mac.mm` passent dans `verifier.sh`, et `tests/manifeste.cpp` relit un `versions.txt` avant publication.

## Vérifier

```sh
zsh natif/macos/tests/verifier.sh "$BUILD"
zsh natif/macos/tests/integration.zsh "$BUILD"
zsh natif/macos/tests/prairie-ferro.zsh "$BUILD"
zsh natif/macos/tests/pixels.zsh "$BUILD" > prairie.tsv
zsh natif/macos/tests/pixels.zsh "$BUILD" --limites > limites.tsv
node natif/macos/tests/rendu.cjs "$BUILD"
node natif/macos/tests/matieres.cjs --decor
zsh natif/macos/tests/reflet.zsh "$BUILD" --complet > reflets.tsv
JEU="$BUILD/BITUME.app/Contents/MacOS/BITUME"
"$JEU" --test-fenetre
```

Les tests d’intégration couvrent la démo, les changements de profil en course, les historiques par pilote, les boucles musicales, les réactions de la faune, le championnat, la route, la simulation à 120 Hz, le serveur de salon en mémoire avec trois clients natifs et un client Web, avec alternance de l’hôte et reconnexion, la conduite à plusieurs, le son et les transitions de l’interface. Ils n’ouvrent aucun salon distant. Fournir un deuxième argument à `integration.zsh` pour enregistrer les écrans de la séance dans un répertoire. Les tests de prairie couvrent le sol natif et les [bandes triangulées de FERRO](DECOR.md). Le [protocole](tests/prairie.md) détaille les pas et les bornes. Le test de rendu exécute le programme natif hors écran et vérifie seize captures 3 420 × 2 146, dont deux images strictement identiques d’un même instant sur le même GPU. Les PNG temporaires sont retirés après le contrôle. Le test de fenêtre ouvre une vue muette, lance la démonstration de l’accueil, en sort par une touche, injecte les commandes au niveau du jeu, demande cinquante images via une minuterie puis quitte. Vérifier la vitesse positive et la vue 1 en plus du nombre de dessins.

## Capturer et mesurer

```sh
"$JEU" --menu --capture "$BUILD/choix.png"
"$JEU" --parcours --circuit 3 --capture "$BUILD/parcours.png"
"$JEU" --conditions --capture "$BUILD/conditions.png"
"$JEU" --garage --capture "$BUILD/garage.png"
"$JEU" --reglages --capture "$BUILD/reglages.png"
"$JEU" --partage 4 --temps 9 --debit 600 > "$BUILD/debit.jsonl"
"$JEU" --chrono --tours 1 --capture "$BUILD/chrono.png"
"$JEU" --circuit 1 --temps 6 --capture "$BUILD/cockpit.png"
"$JEU" --circuit 5 --poursuite --sec --temps 8 --capture "$BUILD/poursuite.png"
"$JEU" --circuit 1 --temps 12 --banc 240 > "$BUILD/hors-ecran.jsonl"
"$JEU" --circuit 1 --tours 1 --banc 16000 > "$BUILD/tour.jsonl"
"$JEU" --circuit 1 --presentation 240 > "$BUILD/presentation.jsonl"
"$JEU" --circuit 1 --tours 1 --hz 60 --ecran-natif --chronologie --presentation 12000 > "$BUILD/ecran.jsonl"
```

- **Capture**. Le pilote automatique avance à pas fixes de 1/120 s jusqu’à l’instant demandé. Le PNG présente directement les pixels de la cible Metal résolue après l’interface. L’empreinte SHA-256 couvre les octets BGRA bruts de chaque ligne, sans le remplissage mémoire. Elle peut différer sur une autre puce ou version du système.
- **Hors écran**. Le programme charge la course complète à douze de cette version native. Par défaut, il utilise le cockpit, la pluie et le circuit des Longues Ombres à 3 420 × 2 146 avec MSAA 4×. Après la première image et dix images de chauffe, chaque image mesurée avance de deux pas physiques. Le temps GPU couvre les commandes Metal. Le temps écoulé inclut la simulation, le tableau de bord, l’encodage et l’attente de fin GPU. L’enregistrement PNG est exclu. À l’arrivée, le banc s’arrête pour exclure le classement fixe de la moyenne. Pour le tour complet, vérifier que le dernier enregistrement comporte `"terminee":true`, `"abandon":false` et un `temps_classe` positif. Le nombre de dessins réellement mesurés est indiqué par `mesurees`. Éviter les essais simultanés sur le GPU.
- **Débit hors écran**. `--debit` autorise deux commandes Metal en cours, comme dans la fenêtre. Chaque image utilise deux pas de simulation et une cible complète. La durée inclut la vidange de la file. Les intervalles entre retours des commandes CPU et les durées GPU qui peuvent se chevaucher ne mesurent pas la cadence affichée.
- **Présentation**. Un pilote automatique exécute la simulation en temps réel. La petite fenêtre reste en arrière-plan. La feuille de résultats distingue les dimensions réelles du drawable de celles de la fenêtre. La cadence est calculée depuis les dates positives de `CAMetalDrawable.presentedTime`. Vérifier les compteurs d’images soumises, présentées et absentes, ainsi que l’expiration. Une valeur nulle signale une image sans présentation et −1 un rappel manquant. Si l’écran principal est éteint ou inactif, le programme quitte avec le code 2 sans le réveiller. Le compteur en course calcule la cadence glissante sur deux secondes avec les mêmes horodatages. Le jeu et le banc suivent le même lien de rafraîchissement. Sur les écrans compatibles, `--hz 120` demande une fréquence supérieure aux 60 Hz par défaut. Seule une mesure sur écran actif renseigne la cadence affichée.
- Les options `--largeur` et `--hauteur` fixent la définition de rendu pour ces essais. En utilisation interactive ordinaire, MetalKit suit la taille physique de la vue.

Pour une mesure à l’échelle 1:1, garder le bureau déverrouillé et choisir `--ecran-natif` avec `--presentation`. Le jeu occupe l’écran principal au premier plan et détecte la taille en pixels de la surface AppKit, barre des menus comprise. Chaque dimension fournie avec `--largeur` ou `--hauteur` devient une contrainte. Une discordance entre l’écran, la vue et la surface Metal interrompt le test avec le code 2. Échap permet d’arrêter le tour. Le lanceur [Mesurer.command](Mesurer.command), placé à côté de BITUME.app ou lancé après installation dans `~/Applications`, vérifie aussi le profil Max, les douze pilotes et les dates du compositeur. En fenêtre réduite, la définition de calcul reste indépendante de la surface affichée. Les champs `vue_largeur` et `vue_hauteur` permettent de comparer celle-ci au drawable.

L’option `--chronologie` détaille chaque soumission. Le journal sépare le temps de simulation, l’attente de la file, l’acquisition du drawable et l’encodage. La marge peut être négative si l’échéance est passée. Les champs du GPU apparaissent seulement après réception de sa notification de fin. Les durées de commandes qui se chevauchent ne s’additionnent pas. Sur circuit local, la simulation à 120 Hz avance pendant la fin des deux commandes précédentes. L’attente conserve son échéance et les ressources de rendu restent protégées par le sémaphore.

Le test de reflet rend deux fois chaque vue. La première conserve la texture entière et l’ordre des arbres du tracé pour la carte d’ombres. La seconde dessine les ombres des arbres proches du soleil en premier, écarte les lanceurs dont l’ombre ne se voit pas, ignore les lignes que la route mouillée ne peut pas lire et applique le masque de l’habitacle. Tout ce qui n’est pas dessiné dans le reflet reste magenta pour révéler les erreurs. Chaque comparaison porte sur les quatre canaux de chaque pixel, avec le reflet à 100, 75 et 50 % de l’image. Quand d’autres programmes occupent le GPU, quelques pixels varient entre deux rendus identiques : le test reprend alors la vue et ne retient que les pixels qui diffèrent à chaque fois. Le calcul conservateur englobe les vibreurs et la voie des stands, le déplacement de la surface de l’eau, le décalage temporel, le filtrage et les bords MSAA. Si un triangle en hauteur traverse le plan proche, ou si le ruban est généré en continu, la texture reste entière. La Route sans fin, avec ses côtes et ses dévers, est rendue toutes les deux secondes de course. Le test compare aussi les contours du masque aux triangles de `cockpit.bin`, pour quatre champs et 216 poses de braquage et de suspension.

Pour les essais de présentation, la simulation suit l’horodatage cible du lien de rafraîchissement. Les rappels tardifs restent associés à leur numéro de commande. Le bilan distingue les images non soumises, les rappels absents et les présentations nulles. Il cesse de soumettre des images à l’arrivée, même si le nombre demandé dépassait la durée de la course.

La fenêtre garde au plus deux commandes en vol. Quand les deux sont occupées, elle peut attendre une place jusqu’à la date cible du balayage, dans la limite de trois quarts de période (12,5 ms à 60 Hz). La simulation reste calée sur la date cible. Le journal enregistre celle-ci dans `cible_affichage_s` et le cumul des refus dans `file_pleine_cumul`. Le compteur `file_rattrapee` mesure les places obtenues après attente, avant l’acquisition du drawable.

Les absences au début, à l’intérieur et à la fin de la série ont des compteurs distincts. L’intervalle maximal et les intervalles au-delà de 1,5 période sont calculés entre dates de présentation positives. Pour chaque intervalle long, `vblanks_manques` additionne le nombre estimé de périodes perdues, arrondi à la période la plus proche. Ces intervalles et les refus de file peuvent décrire le même retard. Une moyenne arrondie à 60 ne suffit donc pas à valider un tour sans à-coups.

## Profondeur, végétation et pilote

La caméra principale, les rétroviseurs et le reflet emploient une profondeur inversée en virgule flottante. Les objets éloignés se départagent près de zéro. Les reflets hybrides, la stabilisation temporelle et le contre-jour reconstruisent la distance avec la même projection. La carte solaire garde sa profondeur orthographique.

La piste, la route sans fin et les miniatures partagent quatre silhouettes calculées par le jeu à partir de graines fixes. Les branches du chêne et du hêtre se divisent en bouquets de feuilles, l’épicéa couvre les versants et le noisetier forme le sous-bois. Une seule surface courbe par pied reçoit le vent et la lumière. Les couleurs prémultipliées limitent les liserés sur les branches fines. Chaque niveau de végétation utilise quatre couches de 512, 1 024 ou 2 048 pixels de côté, avec leurs niveaux de détail. Les miniatures conservent seize variantes d’éclairage en mémoire.

Sur circuit et en route sans fin, chaque objectif trie les lots d’arbres du premier plan au fond. Le masque solaire trie les arbres individuellement dans la direction de la lumière. Une tranche de 3 840 octets transmet les positions à Metal sans créer un tampon par vue. Les lisières mixtes de la Route sans fin utilisent un seul tableau de textures. Le champ du reflet exclut les lots de végétation entièrement au-dessus de la zone lue par le sol mouillé.

La carte d’ombres ne reçoit que les objets dont l’ombre peut se voir dans la vue principale, le reflet ou les glaces de la même image. [Ombrage.hpp](Ombrage.hpp) prolonge chaque objet dans la direction du soleil avant de le comparer aux champs de ces vues. Dans l’habitacle, la coque et le haut des pneus avant cachent environ un cinquième de l’image. La passe du reflet commence par y fermer la profondeur, et rien n’y est dessiné. [MasqueReflet.hpp](MasqueReflet.hpp) tient ces contours à l’intérieur de la silhouette, en retrait de l’étendue d’une lecture du reflet. Les pneus en sortent au-delà de onze degrés de braquage, quand le jour passe entre la jante et le pneu. Windows emploie les deux mêmes fichiers.

Les rives et les brins partagent les mêmes pigments saisonniers. La [qualification de la prairie](tests/prairie.md) détaille les comparaisons avec toutes les parcelles. Les gants et les manches reçoivent à l’export une patine calculée sur la courbure réelle des plis. Après articulation, le bord du gant projette une pénombre locale sur la manche.

## Textures et sélection des circuits

Les textures de bruit, de feuillage et de matière sont privées au GPU. Une commande de transfert copie les texels depuis un tampon partagé, calcule toute la pyramide de mipmaps et optimise la lecture. Cette commande précède le dessin sur la même file Metal. Les réglages de taille, de filtre et de distance sont inchangés.

Le sélecteur dessine les neuf tracés à partir des points et altitudes de la course. La lumière des arbres traverse les ouvertures de leur ramure. Une grille de dégagement empêche les houppiers de masquer les virages. Les vibreurs passent sous la couche d’asphalte dans les épingles.

L’accueil prépare le tracé courant en arrière-plan pour la course et le chrono. Dans le sélecteur, une file série anticipe aussi les deux voisins. Un clic sur une carte prête réutilise sa texture. Un clic très rapide peut encore attendre la fin du dessin. Les deux cartes latérales sont libérées à la sortie du sélecteur. Un changement de taille ou de périphérique invalide les trois cartes. À 3 420 × 2 146, les deux surfaces supplémentaires représentent environ 56 Mio en BGRA8.

## Résolution et partage des ombres

Les caméras proches partagent la carte d’ombre quand le soleil est identique et que tous les véhicules sont encore en piste. En Max son côté passe de 3 072 à 3 840 texels pour couvrir 170 m au lieu de 136 m. La finesse du détail est conservée. Le fondu est centré sur chaque vue. Au-delà de 16 m entre les centres ou au début d’une nouvelle image, le jeu redessine la carte.

## Périmètre du portage

Les géométries proviennent de `export.cjs`. Les fichiers de tracé contiennent des points au format `Point` précédés de leur nombre sur 32 bits. Les consignes de trajectoire et de vitesse sont deux flottants par point. Les modèles sont exportés sous forme de triangles `Sommet`. Au chargement, le moteur indexe les sommets strictement identiques sur les 48 octets de chaque enregistrement. Chaque monoplace extérieure du peloton et du menu conserve ses 140 547 triangles, avec une vue embarquée de 141 794 triangles pour le joueur. Les champs sont décrits dans [Types.hpp](Types.hpp). Seuls les fichiers sources et scripts doivent être versionnés.


Le client natif ne couvre pas encore toutes les options et tous les effets du jeu web. Les neuf circuits et la Route sans fin en solo utilisent PhysX p65. Les graphismes et le son ont leur propre implémentation. Les parties réseau utilisent le relais, sans canal direct WebRTC. La fidélité à la photographie reste à améliorer. Les mesures sur écran actif dépendent du Mac et de la scène.
