# PhysX p65 dans BITUME pour macOS

Le compilateur lance `node physique/export.cjs DOSSIER_RESSOURCES` depuis
`natif/macos`. Il assemble les modules de BITUME et de FERRO ainsi que le
WebAssembly de PhysX dans `physique-p65.js`. L’exécutable ouvre ce fichier
local avec JavaScriptCore, initialise un monde PhysX et le réutilise pour
la durée de chaque course. Il ne lance aucun serveur ni processus Node.

L’application signée avec les droits de `jit.plist` peut compiler à la volée
le code WebAssembly. Ce droit compte aussi pour mesurer les temps de calcul
d’un test signé. Une divergence de profil physique, de longueur de tracé ou
de nombre de voitures interrompt le chargement.

## Échange avec le moteur natif

`Physique.hpp` et `course.js` partagent une table de doubles. Les 48 premières
valeurs décrivent la séance, les quatre commandes locales et la voie des
stands. Douze lignes de 40 valeurs suivent, puis neuf mesures pour le son
du premier pilote local. Le pointeur est repris après chaque appel dans la
machine virtuelle. Le circuit donné à `depart` doit vivre jusqu’à la fin de
la séance. `pas` avance de 1/120 s. `finirClassement` traite les retardataires
par tranches en préservant le temps du joueur. En Route sans fin,
le générateur prépare la fenêtre suivante dans un autre contexte. Les coordonnées
de conduite en double précision et les triangles de la scène Metal passent à
la VM PhysX de la séance. Elle monte la prochaine scène par petits lots, puis
transfère la pose et les vitesses de la monoplace au raccord. La station suit
la position du pilote. Le compteur d’essence conserve l’estimation de consommation
sur les derniers 600 m en abscisse absolue.

Le mélange stéréo de `Son.hpp` se place au niveau du premier pilote local.
Il utilise les appuis des roues, les angles de dérive, le patinage, le
blocage, les chocs et la quantité d’eau lue sur la piste. La distance et
la vitesse relative des trois concurrents proches sont estimées dans le
repère du ruban. Le son reste synthétique.

## Salon

`salon.js` réemploie le protocole de `src/reseau.js` et les fonctions de
`src/jeu.js` extraites à la construction. Le client macOS transmet les
messages par le relais WebSocket du jeu, via `NSURLSessionWebSocketTask`.
Une connexion ne s’ouvre que sur demande explicite de création ou de
participation à un salon. Le salon reçoit un ou deux pilotes par appareil
et jusqu’à quatre pilotes au total. Le client natif utilise le relais WSS
pour chaque paire. Il n’embarque pas de bibliothèque WebRTC.

Un invité valide le départ après synchronisation sur l’horloge de l’hôte.
Le salon affiche son temps aller-retour en millisecondes. Une rupture
avant le départ entraîne jusqu’à trois tentatives de reconnexion au code
saisi, après 0,5 s, 1 s et 2 s. Le serveur attribue un nouvel identifiant à
chaque arrivée. L’invité doit donc confirmer sa présence à nouveau.
L’hôte crée un nouveau salon s’il perd le précédent.

Après le départ, chaque appareil déconnecté continue localement avec des
adversaires pilotés par l’ordinateur. Le protocole public ne permet pas
de récupérer en cours de manche l’autorité de l’ancien identifiant. Le
départ d’un invité transfère ses voitures à l’hôte. L’annonce de la course,
les montes, les horloges, la synchronisation PhysX et la météo variable
réemploient les modules web. Les intensités de pluie fixes annoncées par
un hôte macOS utilisent les valeurs du jeu web.

## Contrôles locaux

Depuis `natif/macos`, après compilation de l’application, définir
`BUILD` avec le chemin absolu de son répertoire de construction.

```sh
zsh tests/integration.zsh "$BUILD"
```

- `tests/physique.mm` charge les neuf tracés à douze voitures sous la pluie,
  contrôle aussi une arrivée, un chrono, la télémétrie sonore, les quatre
  jeux de commandes, la boîte, les pneus, la demande d’arrêt et les feux.
- `tests/physique-salon.mm` relie deux contextes JavaScriptCore à travers
  un transport en mémoire. Il contrôle les horloges, les états, les pneus,
  le départ d’un invité et la fermeture. Aucune connexion au serveur public
  ni mesure de latence Internet n’est effectuée.
- `tests/physique-relais.mm` utilise le banc Node `physique/serveur-test.cjs`.
  Il exécute le traitement des trames et des salons de `serveur/salon.mjs`
  en substituant à HTTP des sockets en mémoire, sans appel à `listen`.
  Trois clients PhysX natifs et le module `src/reseau.js` vérifient les
  retraits pendant la confirmation de départ, les échanges à quatre,
  les commandes, la reconnexion, puis le départ de
  l’hôte. Un second cas donne le rôle d’hôte au module web et vérifie le
  départ et le cycle météo. Le module web reçoit des commandes synthétiques,
  sans navigateur, serveur public ni connexion TLS.
- `tests/son.cpp` produit et mesure des blocs stéréo en mémoire sans ouvrir
  la sortie audio. Le coût affiché concerne le mélangeur sur le processeur.
