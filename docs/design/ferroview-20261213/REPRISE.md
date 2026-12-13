# FerroView — reprise du 13 décembre 2026

## Périmètre

Branche exclusivement réservée à cet essai : `agent/ferroview-menus-20261213`.
Activation : `?menus=ferroview`. Aucun changement aux autres branches, aucune fusion
ni mise en production. Les modules FERRO verrouillés, la physique p64 et les
coordonnées des circuits sont conservés. Les PNG de référence restent documentaires.

L'objectif de réception reste l'image complète à 1672 × 941, DPR 1, sans masque,
redimensionnement ni tolérance RGB. **La conformité visuelle n'est pas acquise.**

## Premier essai distant

Le [run 49136487386](https://github.com/M4D135/bitume/actions/runs/49136487386)
porte sur le commit `7765ad1d8ed13a5b2c347abb2243ffd0728abe27`.
L'arbre publié `32c0c2ed94f8282323abf92e160672ac46258ba3` reproduit l'arbre local
préparé. HTML : `fe9736a8d9ed821ebfc454e0cc05c05f7a9fb3640ef3cf23b911a7fabf8fc632`.

- Assemblage reproductible et contrôles de navigation, F1, géométrie et comparateur : réussis.
- Chrome 158, WebGPU SwiftShader, deux soumissions FerroView observées.
- Après le passage de la détection graphique, le jeu signale « Device was destroyed. ».
- Aucune des cinq captures n'a été produite ; le comparateur refuse les entrées absentes.

Cet essai ne permet pas d'attribuer la perte du périphérique au bouton Passer.
Le banc de détection ne détruit pas le GPU : il libère ses propres buffers et sa texture.

## Diagnostic de la présentation

Le commit `9072a1b84d3bfac771807db0771a1fc079778b7e` ajoute au banc l'observation
des demandes de périphérique, notifications `device.lost`, erreurs non capturées et
appels explicites à `GPUDevice.destroy` avec pile. Les méthodes natives gardent leurs
arguments, valeurs de retour et promesses. Les événements sont conservés dans le
rapport et relayés vers le journal avant une éventuelle perte de la page.

Le [run 49137156702](https://github.com/M4D135/bitume/actions/runs/49137156702)
compare le lancement headless initial et la pile `swiftshader-vulkan-blit` en fenêtre
sous Xvfb. Cette seconde pile utilise les arguments déjà employés par la qualification
lumière/bords et une mire indépendante. Les PNG du jeu restent des captures de page
complète, sans copie de texture GPU ni recomposition. Ces essais sont logiciels et ne
qualifient pas un Mac ou une carte graphique matérielle.

Résultats de cette comparaison de configurations :

- Headless : Chrome ne trouve pas de `SharedImageBackingFactory` pour la surface
  WebGPU 1600 × 900, puis le device est perdu. Aucun appel JavaScript à `destroy`
  n'est observé. Une capture du panneau d'erreur est conservée pour diagnostic.
- Fenêtre blit : mire réussie en 9 996 ms, device conservé, aucune erreur WebGPU
  enregistrée. Le titre atteint une soumission FerroView ; le premier clic Solo
  expire pendant l'attente de stabilité de Playwright et la capture diagnostique
  expire aussi. Ce n'est pas encore une preuve qu'une image du menu est présentée.

Le banc conserve désormais la fenêtre blit et attend explicitement la fin des
commandes GPU avant les interactions et captures. Il relève aussi l'état de
visibilité de la fenêtre. Les délais sont bornés ; une attente non terminée reste
un échec et ne produit pas une validation visuelle.

## Première image réelle obtenue

Le [run 49138283825](https://github.com/M4D135/bitume/actions/runs/49138283825)
teste le commit `02c12ae53632d8ff86d5e3334da4e74008142ae3`, version 0.2.468,
arbre `522f5aa55ca68d2f279c3aa1a58bf423735d67a9` vérifié contre le candidat local.
HTML : `7257a74409cbe68e3bdfe76997fcfa93a4da2695b5e3143c970b785572bca9fd`.

- Mire fenêtrée réussie ; aucune perte ni destruction du device observée.
- Première file GPU terminée en 32 165 ms ; page visible, active et au premier plan.
- Ouverture Multijoueur, picking Solo dans la zone de recouvrement et vrai clic
  Solo réussis. Le focus natif est conservé.
- Entrée en préparation réussie, puis délai de clic Conditions dépassé à 30 s.
- **Une capture diagnostique du vrai menu Circuit est obtenue.** Elle précède les
  réglages météo du protocole et ne remplace donc pas `02-circuit.png`.
- Les cinq captures de réception manquent encore ; le comparateur conserve
  `entrees_invalides`, sans verdict de fidélité.

Cette image montre le chevauchement des commandes Départ/Conditions, une miniature
trop petite, des arbres réduits à quelques pixels et un pied de menu trop haut.
Les correctifs suivants découlent de cette inspection : commande Départ réservée
à l'étape finale sur grand écran, bandeau continu et pied redessinés, contours
arrondis plus denses, largeur du logo et des libellés corrigée, cadrage perspective
de la miniature calculé directement sur ses points. La route miniature reçoit
une largeur cartographique et les arbres une taille de présentation explicites ;
la ligne centrale et les altitudes XYZ restent inchangées. Ces correctifs doivent
encore être reçus sur de nouvelles images réelles.

Le banc attend désormais GPU → deux rAF bornés → GPU avant les actions de menu.
Les changements d'écran sont des actions séparées. Le délai d'action suit
`--timeout` au lieu d'un plafond de 30 s ; les attentes d'état DOM utilisent un
polling indépendant des rAF. Un minuteur Node borne aussi les lectures de page.
Il n'y a ni clic forcé, ni injection de scène, ni appel au renderer par le banc.

## Île miniature

La sélection de circuit possède désormais un terrain de présentation, des flancs
rocheux, une base métallique, un liseré et une végétation procédurale. La route garde
ses coordonnées et son échelle XYZ commune. Le terrain de l'île est interpolé depuis
les altitudes de cette route : **ce n'est pas une extraction du terrain de course**.

La géométrie supplémentaire du socle compte 2 816 triangles, avec une topologie
constante pour les mises à jour FERRO. Les anneaux des flancs partagent leurs sommets ;
les arêtes du terrain, des roches et de la base sont vérifiées par paires orientées.
Le peuplement est borné à 96 arbres, déterministe, avec racines sur les facettes et
houppiers hors de l'emprise routière. Les sept formes de la miniature sont expédiées
une seule fois lors d'un changement de circuit ; le circuit courant reste en cache.

Contrôles géométriques du premier candidat : 14 réussis. Vérification complémentaire des dix
circuits : budgets constants et coordonnées finies ; aucune hauteur routière modifiée.
Avec les modèles botaniques réels, la miniature présente 295 instances. Ces chiffres
ne constituent ni une mesure de FPS ni une preuve de ressemblance avec la maquette.

## Quatre captures réelles du candidat 0.2.469

Le [run 49139887140](https://github.com/M4D135/bitume/actions/runs/49139887140)
part du commit source `b532ffe372db0f90dec706741a8eae7f519546cd`. Le commit assemblé
est `2efd57c3a99aa585885c36ec7aa61a25d231bbd0`, arbre
`e6ec16b76e4302d931502db8362cfc10b20e8728`, identique à l'arbre local préparé.
HTML : 20 020 436 octets, SHA-256
`9129cde68307c02f6a4ef89e98a23d1e54dcf9a712fc295503bd53471dad4f39`.
Artefact GitHub `16688081527`, ZIP de 20 141 004 octets, SHA-256
`19789a2b77d42f43abf054588de5909965a48b2109b93db818338d99f407b3ba`.

Les vrais PNG Accueil, Circuit, Pilotage et Conditions sont obtenus ; leurs
contrôles d'état réussissent. Le picking Solo/Multijoueur réussit également.
Les images mesurent 1672 × 941, mais le canvas interne est encore limité à
1600 × 900. Le candidat suivant sélectionne donc Native par les commandes UI.

| Image | Pixels RGB différents sur 1 573 352 | Erreur absolue moyenne par canal / 255 |
|---|---:|---:|
| Accueil | 1 573 333 | 49,1052 |
| Circuit | 1 573 337 | 47,3705 |
| Pilotage | 1 573 305 | 36,5855 |
| Conditions | 1 573 268 | 42,7303 |
| Pause | Absente | Non calculable |

Ces nombres ne sont pas des scores perceptuels. L'inspection visuelle confirme
des écarts substantiels : voiture trop grande et coupée sur Accueil/Conditions,
rubans trop bruns et peu éclairés, forêt et miniature très ajourées, soleil mal
placé, pictogrammes perdus après mise à jour météo et libellés de Conditions qui
se chevauchent. **Aucun des quatre écrans n'est fidèle au pixel.** L'entrée Pause
manquante conserve le verdict global `entrees_invalides`.

Le clic Départ réussit. L'attente du vrai écran course expire ensuite à 240 s,
avec un périphérique vivant et une séance encore en grille, sans pas physique.
La chauffe du rendu précède `aller('course')` ; ses statistiques peuvent rester
figées pendant la file GPU. Il n'est donc pas établi que le chargement soit
bloqué définitivement. Le banc complet dure 18 min 44,599 s ; les attentes GPU
cumulent 572,5 s et la plus longue 50,43 s. Aucune erreur de page ni perte de
device n'est observée dans ce run.

## Corrections préparées après ces images

- Caméras calculées sur les 43 148 sommets réellement posés de la voiture :
  enveloppe Accueil x640–1595/y360–725 ; Conditions x998–1648/y392–662.
- Soleil bas dans la bonne direction, route de présentation courbée vers le
  fond droit et paramètres d'ombres transmis depuis le profil du jeu.
- Normales de la face des rubans lissées, graphite moins brun, liseré de
  sélection renforcé et focus plus large/clair suivant le vrai contour.
- Carène continue sous la branche Solo, pied distinct pour Conditions,
  légende Moment sur deux lignes et retour des pictogrammes après `textContent`.
- Libellé Garage et pilotes et action manuelle Actualiser ; les textes et
  visibilités natifs courants sont rétablis en compact et à la libération.
- Miniature : essai des bouquets botaniques `high.loin`, toujours géométriques,
  à la place de `low.proche`. Les arbres du fond ne sont pas modifiés.
- Banc : vraie définition Native, trajets clavier raccourcis mais vérifiés,
  vue cockpit exigée pour Pause, attente Départ bornée à 600 s avec progression.

Les contrôles géométriques locaux sont portés à 15. Ces changements attendent
leurs nouveaux PNG : ils ne requalifient aucune capture du candidat 0.2.469.

Construction du candidat suivant : **0.2.470**, 20 025 461 octets ; SHA-256 HTML
`0cfd6dfa12157730b259cbd60270b0ce86532be0dbbb67ba6b76bb4e3bf2c501`.
Verrou des 35 modules FERRO vérifié. Navigation : 22 contrôles réussis ; menu
arcade : 14 ; F1 seule : réussi ; FerroView : 15. Sur le vrai Longues Ombres, les
96 arbres comptent désormais 119 556 triangles et 192 instances, soit 199 avec
les sept pièces de l'île. Tous leurs sommets projetés restent dans le cadrage,
avec une marge de 14 px et une profondeur d'au moins 2,05. Le focus DOM immédiat
est conservé en complément du liseré 3D, pour rester visible durant une image
logicielle lente.

## Candidat suivant : rotation et repères de composition

La relecture pendant la CI 0.2.470 révèle que l'ordre des rotations faisait
varier l'inclinaison de l'île et pouvait en présenter le dessous à un demi-tour.
Le candidat suivant applique d'abord la rotation autour de son axe vertical,
puis l'inclinaison fixe de présentation. Le contrôle existant parcourt plus
d'un tour complet : face supérieure visible, cadrage et profondeur conservés,
sans réexpédier les formes. Le soleil et les ombres de 0.2.470 restent inchangés.

Les libellés d'Accueil sont inclinés sans tourner les boutons ni le picking ;
les proportions du logo sont rapprochées de la référence. Le sous-titre Circuit
présente la vraie famille, lue dans le texte natif existant, sans modifier le
lieu utilisé en compact. Les deux noms voisins suivent désormais le même
`ORDRE_CIRCUITS` que les flèches du jeu, transmis à l'installation de l'UI.

La concurrence de la qualification est isolée par commit, afin que ces deux
candidats soient examinés indépendamment sans annuler leurs preuves. Chaque
job de capture lit son commit assemblé exact. Les deux gardes de tête et le
push sans force du job d'assemblage sont maintenus. Il n'y a aucune publication
sur main ni mise en production. Les images de 0.2.470 ne prouvent pas le résultat
des changements ultérieurs.

Construction de ce candidat : **0.2.471**, 20 027 364 octets ; SHA-256 HTML
`e91baefb8fc304e0846057789e7b6f78c2c4715c323816288fbb119f250efeac`.
Verrou des 35 modules FERRO vérifié ; syntaxe des raccords UI/jeu et contrôle
géométrique du tour complet réussis. La réception sur PNG reste à faire.

## Suite

Examiner les véritables captures, corriger les écarts visibles de cadrage, forme,
typographie, lumière et décor, puis conserver le résultat intégral du comparateur.
Toute image manquante ou différente reste un échec du critère de fidélité.
