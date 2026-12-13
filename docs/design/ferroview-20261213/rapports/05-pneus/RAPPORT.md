# FerroView — pneus de Pause : matière, cadrage, sélection et contraste

13 décembre 2026. Reprise depuis `cc509c279ae07f57dfd5bb33953488ee8631e680`
sur la branche de test `agent/ferroview-menus-suite-7fa23c64`.

**Dernière réception : 0.2.475, HTML `4d2dbd9`.** Les cinq captures sont reçues,
les 85 contrôles du parcours passent et les quatre pneus sont orientés, cadrés
et différenciables. Les plages polygonales de Slicks sont corrigées. La fidélité
stricte reste refusée sur les cinq écrans ; ce lot ne vaut pas acceptation globale.

## Défauts traités

Le candidat 0.2.472 tourne correctement les quatre pneus vers leur rayon de vue,
mais leur taille forfaitaire ne borne pas tous les sommets en perspective : le
pneu Neige déborde de son label avec un champ de 93°, et plusieurs pneus à 110°.
Le matériau opaque `16.25` utilisé est une peinture laquée ; le matériau
caoutchouc du vrai modèle de voiture est `7`. Le numéro `16.25` de caoutchouc
dans la passe d'effets distincte ne s'applique pas à ces objets opaques.

L'autre branche FerroView a déjà préparé une correction au commit
`088591479f2612d98784ea5ffc513741f29d199c`. Seuls ses modèles et son calcul de
présentation des pneus sont repris ici. Les supports, la miniature, la lumière,
la forêt et le protocole de la branche de reprise restent ceux de `cc509c2`.

## Changements de 0.2.473

- Les quatre formes arrière détaillées déjà présentes dans la voiture remplacent
  les formes avant intermédiaires de la présentation. Leur largeur est de 0,46 m
  pour 0,67 m de diamètre, contre 0,28 m pour 0,58 m auparavant. La voiture de
  course garde ses propres roues et ses réglages.
- La pose présente la bande de roulement et le flanc à droite, en tenant compte
  du rayon de vue de chaque emplacement. Les quatre plans du cadre bornent les
  vrais sommets et conservent une seule échelle sur les trois axes.
- Les pneus reposent sur une même ligne projetée ; le pneu sélectionné grandit
  vers le haut. À la composition nominale et au champ de la capture précédente,
  la hauteur calculée est de 188,34 pixels, ou 214,62 pixels pour la sélection.
  Ce sont des mesures de géométrie ; la réception du PNG ci-dessous confirme
  l'assise et l'agrandissement, sans établir la fidélité exacte au concept.
- La sélection provient explicitement du vrai label radio (`stateSource`). Cette
  liaison est nécessaire dans la branche de reprise, dont la protection contre
  la sélection héritée des supports ignore autrement l'icône `aria-hidden`.
  Les radios, le focus et la demande de pneus au prochain arrêt restent natifs.
- Le matériau est le caoutchouc `7`, sans émission. La pose est mise en cache
  selon l'emplacement, le champ, les dimensions et la sélection, puis libérée
  avec la scène.

Les quatre pneus passent de **17 520 à 25 904 triangles**, soit 8 384 de plus.
Aucun nouveau modèle ni nouvel envoi de maillage n'est ajouté. Cette augmentation concerne les
quatre objets de présentation ; aucune performance GPU matérielle n'en est déduite.

## Contrôles locaux

Les 16 contrôles géométriques et les 4 contrôles UI passent. Le nouveau contrôle
utilise les sommets des quatre vrais modèles, des champs de 70,02°, 93° et 110°,
deux tailles de vue, une caméra translatée et tournée, et le passage de Pluie à
Slicks. Il vérifie le cadre, l'absence de recouvrement du texte et des voisins,
le plan proche, l'échelle uniforme, la répétition exacte avec cache et l'absence
d'appel supplémentaire à `updateShape`. L'absence de nouvelle forme enregistrée
est établie par lecture du code. Le test UI vérifie la sélection, le focus et la
désactivation transmis depuis les radios natives.

HTML 0.2.473 : **20 043 890 octets**, 5 453 079 compressés ; SHA-256
`75546e3409fa9269b6d739b0d4073e21a9e38aa5743c7b2b6d216b2a3fa419a0`.
Les 35 modules FERRO verrouillés sont vérifiés à la construction.

## Réception de 0.2.472 et contraste encore insuffisant

Le [run 49147910719](https://github.com/M4D135/bitume/actions/runs/49147910719)
a livré les cinq images de `cc509c2` : 85 contrôles réussis, intégrité des fichiers
vérifiée, Pause en Légère figée pendant 39,2884 s. Les quatre pneus montrent bien
leur bande de roulement ; leur base reste trop haute et Pluie ne grandit pas.
La comparaison stricte refuse toujours les cinq vues. Rapport brut :
`reception-0.2.472.json`.

Le [run concurrent 49147351521](https://github.com/M4D135/bitume/actions/runs/49147351521),
HTML `974c66276a6843c442d337dcbbab809e5ddc4349`, montre la pose AR reprise dans
0.2.473. La largeur, l'assise et l'agrandissement de Pluie sont visiblement plus
proches de la référence. En revanche, les pneus sont presque noirs et les trois
sculptures restent difficiles à distinguer. Ce run utilise Auto pour les cinq
vues : ses pixels ne sont pas présentés comme ceux de notre candidat en Légère.

La géométrie possède réellement des sculptures de 4, 7 et 9 mm. Aucun triangle
dégénéré ni normale inversée ou non finie n'a été relevé. La teinte uniforme des sommets et des fonds,
dans une passe overlay sans auto-ombrage des rainures, contribue au faible
contraste. Le grain du matériau dépend aussi de l'échelle physique de ces petites
formes proches de l'œil ; sa fidélité à la maquette n'est pas acquise.

## Réception de 0.2.473 : pose correcte, sculptures encore trop sombres

Le [run 49148680785](https://github.com/M4D135/bitume/actions/runs/49148680785)
a livré les cinq PNG du commit HTML
`c7f7c663fabba14c6c205198cb0e25016d284050`, issu de `2737674`. Son arbre
`9edb333db1891f4b8031be8068ee087c6cae2402` est identique à l'arbre construit
localement. Les empreintes des cinq captures et références sont vérifiées et
les métriques RGB recalculées concordent avec le comparateur.

Les **85 contrôles du parcours passent**, sans erreur de page ou de parcours.
Pause utilise Légère, la physique reste figée pendant 24,9272 s et deux nouveaux
dessins d'overlay sont observés. La demande Pluie au prochain arrêt et la reprise
de la simulation sont valides. Rapport brut : `reception-0.2.473.json`.

Sur l'image réelle, les bandes de roulement sont plus larges que dans 0.2.472,
les bases sont alignées près de y = 315 et Pluie est plus haut. Les ouvertures
restent à droite pour les quatre positions, sans recouvrement des voisins ou
des libellés. En revanche, seule la surface lisse de Slicks est immédiatement
reconnaissable : les rainures des trois autres modèles sont encore trop sombres
pour distinguer leurs dessins de façon fiable sans lire les étiquettes.

L'erreur RGB moyenne de Pause passe de 44,106208 à 43,645832 sur 255. Cette
amélioration globale ne démontre pas la lisibilité des sculptures. Les cinq
vues restent refusées par la comparaison stricte ; cette étape seule fait
échouer la CI.

## Candidat 0.2.474 : teintes des surfaces existantes

Les formes de surfaces déjà enregistrées dans `B.voiture.FORMES` remplacent le
pneu entier dans la liste de dessin : quatre groupes pour Slicks, cinq pour les
trois pneus sculptés. Ce sont les partitions exactes du modèle AR : flancs et
parois, trois zones de roulement, puis fonds des rainures. Les sommets, les
normales, le repère et la pose restent identiques ; aucune seconde peau ni
surépaisseur n'est ajoutée.

La présentation applique des gris neutres : 0,06 sur les flancs/parois,
0,15/0,175/0,20 sur les trois zones de roulement, 0,012 au fond des rainures.
Ces valeurs sont des teintes de présentation choisies pour la lisibilité,
pas une mesure d'albédo d'un pneu réel. Le matériau reste `7`, émission nulle.
L'éclairage de la course et les couleurs des roues de course restent inchangés.

Le budget reste **25 904 triangles**, avec **19 instances au lieu de 4**. Les modèles
étant déjà enregistrés, aucun nouveau maillage ni transfert de sommets ou d'indices
n'est ajouté. Les données d'instances passent de 256 à 1 216 octets, soit 960
octets supplémentaires par téléversement du lot d'instances de l'overlay
contenant ces pneus, et les groupes de dessin
passent de 4 à 19. Ces nombres concernent les pneus, pas l'ensemble de la frame.
Le maintien du nombre de triangles ne prouve pas un coût GPU nul ; le coût sur
matériel reste à mesurer. Le test
géométrique vérifie l'union exacte des indices, sans triangle manquant ou répété,
l'identité des normales et des transformations, l'empreinte intacte des modèles
de course et le repli vers un pneu entier si une partition manque.

Les 16 contrôles géométriques passent. Deux constructions successives donnent
le même HTML, VERSION.json et SIZE.json. HTML 0.2.474 : **20 044 841 octets**,
5 453 454 compressés ; SHA-256
`35f3a4fb993e57abdb1a0b12d6b7bb1312fccc2001ff076732a254614bb72cac`.
Les 35 modules FERRO verrouillés sont vérifiés. Le test des partitions ne prouve
pas à lui seul le contraste ; la réception suivante porte le verdict visuel.

## Réception de 0.2.474 et correction ciblée de Slicks

Le [run 49150050322](https://github.com/M4D135/bitume/actions/runs/49150050322)
a livré les cinq captures du commit HTML
`64004d908db901eb8cb79ac439b8a41826bd15e6`, source `365c4e1`, arbre
`398c40c8e10d4cddbc395aba6c48f2daafaf2753` identique au local. Intégrité valide,
85 contrôles réussis sur 85, gel de Pause pendant 13,9172 s avec deux nouveaux
dessins de l'overlay, demande de pneus et reprise vérifiées. Le rapport indépendant
est `reception-0.2.474.json`. Les quatre premiers PNG sont identiques octet pour
octet à ceux de 0.2.473 ; seule Pause change.

À l'échelle native, les quatre bandes se distinguent désormais : Slicks lisse,
Intermédiaires aux découpes espacées, Pluie aux blocs et rainures larges, Neige
aux découpes plus serrées et petites lamelles. Orientation, assise et
agrandissement de Pluie restent corrects, sans débordement. En revanche, les
trois teintes révèlent de grandes plages polygonales sur Slicks. Ce patchwork
est une régression de matière, pas le grain fin de la référence.

La version **0.2.475** unifie donc les trois groupes du roulement de Slicks à
0,175. Elle conserve le flanc plus sombre, les trois pneus sculptés, les poses,
la sélection et les budgets de géométrie et d'instances. Aucun nouveau test de
constante n'est ajouté : la nouvelle capture doit vérifier la disparition des
plages ; les contrôles existants du parcours et de géométrie restent requis.

Deux constructions de 0.2.475 sont identiques : HTML **20 045 046 octets**,
5 453 539 compressés ; SHA-256
`914262a544b0d1b7d153c0be1145c52c3f6e0bd47bc8732c69097c37a60e3350`.
Les 35 modules FERRO verrouillés sont vérifiés.

La comparaison stricte de 0.2.474 refuse les cinq vues. L'erreur moyenne de Pause
est de 43,148383 sur 255, contre 43,645832 en 0.2.473. Cette mesure globale inclut
une petite variation du fond : Pause est déclenchée après un pas physique,
contre six précédemment. Elle ne mesure donc pas le seul effet des pigments.

## Réception finale de 0.2.475

Le [run 49151049516](https://github.com/M4D135/bitume/actions/runs/49151049516)
est terminé. La source `1511a9b336738c0c294646a033ab98849f920b23` a produit le
commit HTML **`4d2dbd9caf603fdc35da04b2cacf985a90b54df0`**, arbre
`53d9f76970533fd9fafa8de2d4f502c1a445afde`, identique à l'arbre construit localement.
Le blob HTML de ce commit a aussi été relu depuis Git : ses 20 045 046 octets
sont identiques au fichier local et son SHA-256 est celui attendu ci-dessus.

Artefact CI `16691947593` : 26 855 739 octets ; SHA-256
`5d6c37015d75f9daa20c27d850b4a5ba8328ddb335417c4bec7babfca83ffdc7`.
La réception indépendante `reception-0.2.475.json` vérifie les empreintes des
cinq PNG et des références, les états capturés et les métriques RGB recalculées.
Son champ `octets_html_relus: false` décrit la vérification du ZIP, qui ne contient
pas le HTML ; la relecture Git distincte ci-dessus complète cette preuve.

Les **85 contrôles du parcours passent**, avec cinq états valides et aucune
erreur de parcours ou de page. Les **16 contrôles géométriques et 4 contrôles UI**
passent également dans ce run ; ces derniers utilisent un DOM simulé.
Le banc conserve Auto pour les quatre menus, puis sélectionne Légère par la vraie
UI pour Course/Pause, en définition Native partout. Backend : WebGPU SwiftShader
logiciel, sans qualification de performance Mac ou GPU matériel.

Pause est physiquement figée durant **35,8086 secondes**, avec deux nouveaux
dessins de l'overlay. Les états avant et après le PNG confirment le gel. La monte
Intermédiaire est conservée pendant que Pluie est demandée pour le prochain
arrêt ; le vrai bouton Reprendre relance ensuite la simulation.

### Observation à taille native

| Modèle ou critère | Résultat observé sur le PNG |
|---|---|
| Slicks | Bande continue, dégradé doux ; les grandes plages polygonales de 0.2.474 ont disparu |
| Intermédiaires | Découpes espacées visibles, distinctes des deux autres sculptures |
| Pluie | Blocs et rainures larges visibles ; pneu sélectionné plus haut et plus grand |
| Neige | Découpe plus dense et petites lamelles visibles |
| Orientation | Bande de roulement exposée et ouverture à droite pour chacun des quatre emplacements |
| Cadrage | Bases alignées, aucun recouvrement des voisins ou des textes |

Les quatre premiers PNG sont **identiques octet pour octet à 0.2.474**. Seule
Pause change. Le défaut ciblé d'orientation et de différenciation des pneus est
corrigé sur ce PNG. La suppression du patchwork de Slicks conserve la lisibilité
des trois autres modèles.

### Fidélité stricte et limites

Les cinq images entières sont comparées aux originaux intacts en **1672 × 941,
DPR 1, RGB sans masque ni tolérance, sans redimensionnement**.

| Vue | Erreur RGB absolue moyenne sur 255 | Verdict |
|---|---:|---|
| Accueil | 50,631682 | `different_rgb` |
| Circuit | 47,468555 | `different_rgb` |
| Pilotage | 39,211945 | `different_rgb` |
| Conditions | 44,550676 | `different_rgb` |
| Pause | 43,190468 | `different_rgb` |

La CI reste en échec sur sa seule étape « Comparer sans masque ni tolérance ».
La métrique de Pause ne mesure pas seulement Slicks : cette capture intervient
après trois pas physiques, contre un en 0.2.474, avec une légère variation du fond.
Sa petite hausse globale n'invalide pas la disparition visible des plages ; elle
ne permet pas non plus de conclure à une amélioration esthétique de toute l'image.

La matière reste simplifiée : grain fin absent, profils encore cylindriques,
motifs réguliers différents des rainures longitudinales, chevrons courbes et
crampons arrondis du concept. Les supports bruns, les halos, l'éclairage et le
décor de course ne correspondent pas encore à la référence. Le fond est la vraie
course figée. « Échap · Retour » reste correct dans la sous-page Stratégie,
puisque cette touche remonte au menu de Pause.

Les planches comparatives utilisent des extraits natifs avec leurs titres hors
image. Elles servent à la lecture, jamais au calcul du verdict strict. Les cinq
PNG complets, originaux, superpositions, différences, journaux et réceptions
restent joints au dossier de preuves.

Aucune fusion ni mise en production. Les autres branches et les travaux de
Claude restent séparés. La fidélité au pixel près demeure non acquise.
