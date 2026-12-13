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

## Réception réelle des candidats 0.2.470 et 0.2.471

Les runs [49143582170](https://github.com/M4D135/bitume/actions/runs/49143582170)
et [49144821634](https://github.com/M4D135/bitume/actions/runs/49144821634)
ont tous deux obtenu les cinq captures du vrai runtime en définition Native
1672 × 941, DPR 1. Chacun passe les **220 contrôles** du parcours : commandes,
navigation, cockpit, Pause, stratégie de stand, demande de pneus au prochain
arrêt, monte actuelle conservée et reprise effective de l'horloge de course.
Aucune erreur de page ou perte GPU n'est rapportée. Les deux exécutions se sont
terminées sans annulation.

Les étapes de capture réussissent ; les jobs restent rouges uniquement à la
comparaison stricte, avec cinq entrées valides et le verdict `different_rgb`.
Les valeurs suivantes sont des erreurs RGB moyennes par canal sur 255,
**pas des pourcentages de fidélité**.

| Écran | 0.2.470 | 0.2.471 |
|---|---:|---:|
| Accueil | 47,082839 | 46,658513 |
| Circuit | 41,932734 | 41,643769 |
| Pilotage | 35,582016 | 35,582016 |
| Conditions | 45,735155 | 45,735155 |
| Pause | 45,238008 | 45,273220 |

La première attente de course termine en 405,869 s puis 259,641 s sur les
deux runners SwiftShader ; la chauffe du rendu représente respectivement
371,619 s et 237,182 s. Cette variation ne démontre pas une amélioration de
performance du code. Le délai précédent de 240 s était insuffisant.

Les images Pilotage et Conditions sont identiques octet pour octet entre ces
deux versions. La vraie course est figée après un pas physique en 0.2.470 et
quatre en 0.2.471 : la différence de Pause ne constitue donc pas une mesure
d'une retouche de son interface. Dans chaque run, la simulation reste stable
avant et après son PNG.

L'inspection des images confirme les corrections de cadrage et de lisibilité,
mais reste défavorable à la fidélité globale : forêt ajourée, lumière grise,
carrosserie différente, miniature sans ombres portées propres, rubans et
typographie éloignés. Les pneus de Pause montrent surtout leur flanc et
emploient un matériau brillant au lieu du caoutchouc du jeu. Le fond de Pause
est le vrai départ du circuit, et non le virage forestier du concept.

## Candidat 0.2.472 : pneus et éclairage de présentation

Les quatre pneus de Pause utilisent les formes arrière détaillées du jeu
(`ROUES_FORMES.ar[type][0]`), le caoutchouc MAT7 et une émission nulle. Le calcul
de pose présente la bande de roulement en trois quarts et cadre les vrais
sommets à échelle uniforme. Il compense le rayon de vue de chaque emplacement
et reste en cache tant que cadre, champ et sélection sont identiques. À
1672 × 941, le bas des quatre pneus rejoint y318 ; Pluie sélectionné occupe
y103,38–318, les autres y129,66–318. Leurs quatre instances passent de
17 520 à 25 904 triangles, sans nouvelle forme ni upload.

Les 28 arbres proches restent en `medium.proche`. Les 68 arbres lointains du
fond passent de `low.proche` à `high.loin`, sans déplacement ou changement de
taille. Ce sont les couronnes géométriques existantes, pas des images. Leur
budget total passe de 401 451 à 382 919 triangles par passe, et de 288 à
220 instances. Cette baisse géométrique n'est pas une mesure de vitesse.

Le crépuscule fixe remplaçait la palette initiale de présentation par une
palette bleutée, ensuite assombrie par la météo. Le candidat reprend la palette
native `orSoir` à son repère public (115 s actuellement), exclusivement pour
le crépuscule de présentation : direction basse conservée, brume ×0,55, aucune
seconde diffusion colorimétrique des nuages. La vraie météo reste transmise
au renderer, avec pluie, mouillage et atténuation lumineuse. Les choix de
course sont conservés ; les chemins Jour, Nuit et Cycle restent identiques.
Le fond de Pause garde l'éclairage de la vraie course.

Les statistiques exposent maintenant l'atmosphère réellement fournie au
renderer des menus, sa palette et sa météo. Ce diagnostic copie les vecteurs
et devient nul quand la présentation libère le renderer. Les 15 contrôles
FerroView passent, dont la conservation des réglages et le retour exact au
Jour, la Nuit, le Cycle et le monde de Pause. La réception de ce candidat
exige de nouveaux PNG ; aucune amélioration visuelle n'est déduite du seul code.

Construction **0.2.472** : 20 031 110 octets, 5 449 690 octets compressés ; SHA-256
`b88c5e3c9b58505fdf04946724e5ae62a5da6e860d298fa59c0d9ce444596a42`.
Verrou des 35 modules FERRO vérifié, navigation 22/22, menu arcade 14/14,
F1 seule réussi, FerroView 15/15 et comparateur 7/7. Les contrôles de géométrie
et du comparateur ne remplacent pas les nouvelles captures du vrai navigateur.

## Réception 0.2.472 et reprise des rubans

Le [run 49147351521](https://github.com/M4D135/bitume/actions/runs/49147351521)
capture le commit assemblé `974c66276a6843c442d337dcbbab809e5ddc4349` (source
`088591479f2612d98784ea5ffc513741f29d199c`), arbre complet
`eb8a7532e17725ff65150493ec1f4cbe73dbfb30` exactement attendu. Artefact
`16690514170`. Les cinq PNG sont présents, les 220 contrôles réussissent,
aucune perte GPU n'est rapportée. Pause et reprise réelles sont contrôlées.
Attente de course : 314,469 s, dont 285,624 s de chauffe du rendu ; script
complet : 13 min 18,895 s. Le diagnostic confirme `orSoir`, brume ×0,55 et
densité 0,0033 dans les menus, puis une atmosphère de présentation nulle en Pause.

Le comparateur retourne encore `different_rgb` sur les cinq vues. Erreurs RGB
moyennes par canal : Accueil 46,548403 ; Circuit 43,906476 ; Pilotage 35,796450 ;
Conditions 44,998446 ; Pause 44,418055. Ces valeurs n'établissent aucune
acceptation visuelle ni amélioration uniforme.

L'inspection des cinq images voit la lumière plus chaude et les couronnes
lointaines plus fournies. Elle constate encore un feuillage anguleux, une
lumière uniforme, une miniature sombre et peu accidentée, une voiture et un
cockpit différents. La pose des pneus montre maintenant leur bande de
roulement, mais la gomme est trop sombre pour rendre les sculptures lisibles.

Le lot suivant reprend seulement les modules FerroView : silhouettes des
onglets selon leur place dans l'arc, raccords continus, pente des textes de
Pause et des onglets, surface de ruban réellement bombée et tranches visibles.
Le choix ne change ni les références ni les modules FERRO verrouillés.

## Candidat 0.2.473 : surfaces et contours des rubans

Les onglets d'Accueil, Circuit, Conditions et Pilotage prennent chacun une
silhouette adaptée à leur position dans l'arc. Les supports supérieurs sont
raccordés par des contours continus. Pause reçoit trois profils distincts ;
ses textes sont remontés de 18/22/21 px et inclinés de −4°/−4°/−5,5°.
Les enveloppes de texte préservent les vrais nœuds, numéros ARIA et libellés
natifs ; elles sont retirées en compact et à la libération. Les rectangles
des commandes sont conservés. La signature reprend « FERRO · CONCEPT ».

Le bombement repose maintenant sur des sommets intérieurs, avec une seule
subdivision. Les panneaux ont 950 triangles au lieu de 572, soit +756 pour
leurs deux instances face/liseré : +6 804 pour les neuf panneaux d'Accueil.
Les 80 réserves comptent 5 472 000 octets de sommets hors indices, contre
3 294 720. Le nombre de formes et d'instances n'augmente pas.

Les rubans passent de 20 à 28 px effectifs ; les autres panneaux restent à
12 px. Le biseau et la tranche restent à l'intérieur de la silhouette, avec
retrait réduit aux cols concaves. La correction de perspective aligne le bord
sur le contour du pointeur ; les normales suivent la renormalisation et
l'échelle anisotrope. L'espacement des couches tient compte du champ du
cockpit ; supports, commandes et poignées conservent leurs profondeurs.

Les 15 contrôles géométriques passent, dont fermeture, normales, projection
et absence d'upload en image stable ou au survol. La revue UI vérifie
25 contours finis, simples et triangulables, les centres de 19 commandes et
la conservation des nœuds après trois passages large/compact. Ces contrôles
CPU ne valent pas réception visuelle : de nouveaux PNG restent nécessaires.
Pneus, éclairage, forêt, modèle partagé, caméras de course, moteur et physique
gardent le candidat 0.2.472.

Construction **0.2.473** : 20 043 525 octets, 5 453 393 octets compressés ; SHA-256
`84f56c0d7f938c20740f70dae41625c8ac523d6b9b1596fa3d4675010195dc74`.
Verrou des 35 modules FERRO vérifié, navigation 22/22, FerroView 15/15,
syntaxe et contrôle du diff réussis. La CI rejoue le parcours complet du
navigateur et le comparateur strict sur ce nouveau HTML.

## Réception 0.2.473 : candidat régressif

Le [run 49149893514](https://github.com/M4D135/bitume/actions/runs/49149893514)
capture le commit assemblé `b4ff328d84b8247e4887fdb7d8fb416e129cabfa`, source
`ee97ee496d316b5edc66605e8be394ec470107e5`, arbre
`dce23b9aedc0bdb3b4dd5ddbd414e7c0383ad019` exactement attendu. Les cinq PNG
sont présents, 220 contrôles passent, aucune erreur de page ni perte GPU.
Artefact `16691741622`. L'attente de course vaut 311,271 s, dont 282,466 s de
chauffe du rendu ; le script dure 12 min 57,380 s. La session Pause et les
données d'atmosphère sont identiques à .472.

Les cinq images échouent encore au comparateur strict. Erreurs RGB moyennes :
Accueil 47,382172 ; Circuit 43,997175 ; Pilotage 38,874829 ; Conditions
55,617211 ; Pause 44,124167. Quatre erreurs sur cinq augmentent.

L'inspection découvre trois intitulés effacés dans Circuit et Conditions :
Conditions, Garage et pilotes, Départ. Le code natif renumérote le premier
`span` et rencontre l'enveloppe `.fv-ruban-texte` ajoutée par .473 ; il efface
ainsi tout l'intitulé. Les contrôles CPU de conservation des nœuds ne
couvraient pas cette interaction. Le correctif garde la puce native en
utilisant une enveloppe non-span, avec reprise de la vraie boucle de
renumérotation en normal/sans-fin et passages large/compact/dispose.

Conditions présente aussi des tranches presque entièrement lumineuses et
des halos fusionnés. Accueil et Pilotage ont des bords excessifs. Le doublon
émissif du nouveau volume passe devant une partie de la tranche opaque.
La correction suivante se limite à ces deux régressions et ajoute huit
contrôles de numéro/intitulé dans le vrai parcours navigateur. Aucun acquis
de fidélité n'est revendiqué pour .473.

## Candidat 0.2.474 : correction des deux régressions

L'enveloppe de texte devient un `i` à police héritée ; le premier `span`
reste ainsi la puce native. Un contrôle ciblé reproduit la régression avec
l'ancien code puis passe dix cas de renumérotation normale/sans-fin,
large/compact et déballage de `dispose()`. Le banc de capture ajoute quatre
contrôles de numéro et intitulé à Circuit et quatre à Conditions, après les
vraies mises à jour de préparation.

Le liseré conserve sa forme, sa couleur et son émission. Son homothétie de
recul devient `(1 + 0,52 q) / (1 - 0,5 q)`, avec `q` égal au rapport
épaisseur/profondeur. Toute la copie reste derrière le dos opaque. Le pas
entre couches tient compte de ce volume complet et du survol ; la marge
minimale contrôlée vaut 0,5 mm en Pause et 5 mm dans les menus. Les six
couches, chaque survol, les champs 35/70/93°, les pneus et le plan proche
sont vérifiés. Aucun triangle, forme, instance ou upload n'est ajouté.

Construction **0.2.474** : 20 043 875 octets, 5 453 544 compressés ; SHA-256
`59153afd4c361d6e0a30f75ed1e3e48dfbe6244518f1509139d4a4d29ba73768`.
Verrou des 35 modules FERRO vérifié ; navigation 22/22, menu arcade 14/14,
F1 seule, FerroView 15/15, comparateur 7/7, syntaxes et diff réussis.
Ces preuves CPU ne remplacent pas les nouvelles images du navigateur.

## Réception 0.2.474 : corrections confirmées, fidélité non acquise

Le [run 49152725673](https://github.com/M4D135/bitume/actions/runs/49152725673)
capture le bot `750afea572241ceba430617966ebffcd27b7c391`, fils de la source
`10a7669780f0ccb9771315f765b9171a8019d355`. Arbre complet
`002eb70047bfee1d83140196c3d04396b5ffd6aa`, exactement attendu ; HTML et SHA-256
conformes à la construction ci-dessus. Artefact `16692734349`, archive brute
26 044 856 octets, SHA-256
`d7f1d0af13ef21ff2abfd15312fa37629f1531b0a7579558f2db815119fe352f`.

Les cinq PNG sont présents, 228/228 contrôles passent et aucune erreur de
page ou perte GPU n'est rapportée. Les huit contrôles supplémentaires
retrouvent tous les numéros et intitulés. La Pause est figée après un pas
physique puis la reprise est contrôlée. Attente de course : 307,916 s, dont
279,583 s de chauffe ; script : 12 min 51,274 s.

L'inspection des cinq PNG confirme le retour des intitulés et la disparition
des grandes tranches blanches saturées. Les arcs, textes inclinés et volumes
restent présents. Aucun nouveau défaut manifeste de texte manquant, rogné
ou superposé n'est observé. Les bords restent lumineux et certains panneaux
massifs ; le focus rectangulaire de Course demeure.

Les cinq images échouent au critère strict : Accueil 46,251654 ; Circuit
43,731757 ; Pilotage 36,487379 ; Conditions 44,952142 ; Pause 43,638350
d'erreur moyenne RGB par canal sur 255. Les cinq valeurs baissent depuis
.473, sans constituer une acceptation ou un pourcentage de fidélité. Les
écarts de forêt, lumière, voiture, miniature, pneus et cockpit restent
majeurs. Voir [RECEPTION.md](RECEPTION.md) pour le bilan et les limites.

Les changements suivant ce reçu portent seulement sur la documentation.
Le HTML capturé reste identifié par son empreinte ; aucune fusion, mise en
production ou qualification Mac n'est réalisée dans ce lot.

## Suite

Examiner les véritables captures, corriger les écarts visibles de cadrage, forme,
typographie, lumière et décor, puis conserver le résultat intégral du comparateur.
Toute image manquante ou différente reste un échec du critère de fidélité.
