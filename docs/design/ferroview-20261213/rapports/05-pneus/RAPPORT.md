# FerroView — pneus de Pause : matière, cadrage et sélection

13 décembre 2026. Reprise depuis `cc509c279ae07f57dfd5bb33953488ee8631e680`
sur la branche de test `agent/ferroview-menus-suite-7fa23c64`.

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
  Ce sont des mesures de géométrie, pas une validation du nouveau PNG.
- La sélection provient explicitement du vrai label radio (`stateSource`). Cette
  liaison est nécessaire dans la branche de reprise, dont la protection contre
  la sélection héritée des supports ignore autrement l'icône `aria-hidden`.
  Les radios, le focus et la demande de pneus au prochain arrêt restent natifs.
- Le matériau est le caoutchouc `7`, sans émission. La pose est mise en cache
  selon l'emplacement, le champ, les dimensions et la sélection, puis libérée
  avec la scène.

Les quatre pneus passent de **17 520 à 25 904 triangles**, soit 8 384 de plus.
Aucun nouveau modèle ni upload n'est ajouté. Cette augmentation concerne les
quatre objets de présentation ; aucune performance GPU matérielle n'en est déduite.

## Contrôles locaux

Les 16 contrôles géométriques et les 4 contrôles UI passent. Le nouveau contrôle
utilise les sommets des quatre vrais modèles, des champs de 70,02°, 93° et 110°,
deux tailles de vue, une caméra translatée et tournée, et le passage de Pluie à
Slicks. Il vérifie le cadre, l'absence de recouvrement du texte et des voisins,
le plan proche, l'échelle uniforme, la répétition exacte avec cache et l'absence
d'upload supplémentaire. Le test UI vérifie la sélection, le focus et la
désactivation transmis depuis les radios natives.

HTML 0.2.473 : **20 043 890 octets**, 5 453 079 compressés ; SHA-256
`75546e3409fa9269b6d739b0d4073e21a9e38aa5743c7b2b6d216b2a3fa419a0`.
Les 35 modules FERRO verrouillés sont vérifiés à la construction.

## Réception visuelle à effectuer

Les cinq PNG doivent encore être reçus. Le banc conserve Auto pour Accueil,
Circuit, Pilotage et Conditions, puis sélectionne Légère par la vraie UI pour
Course/Pause, avec définition Native partout. Les nouvelles images seront
comparées aux originaux intacts en 1672 × 941, DPR 1, RGB sans masque ni tolérance.
Une réussite des contrôles ne vaut pas fidélité des images.

Vérifier en particulier les sculptures des quatre pneus, leur flanc à droite,
l'assise sur le support et l'agrandissement de Pluie sélectionné. Conserver
« Échap · Retour » dans la sous-page Stratégie : ce texte décrit la vraie action,
même si la maquette illustre « Reprendre ». Le fond reste la vraie course figée.

Aucune fusion ni mise en production. Les autres branches et les travaux de
Claude restent séparés. La fidélité au pixel près demeure non acquise.
