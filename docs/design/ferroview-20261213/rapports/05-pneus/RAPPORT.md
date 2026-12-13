# FerroView — pneus de Pause : matière, cadrage et sélection

**Dossier de réception figé :** la branche `agent/ferroview-reception-7fa23c64`
conserve les preuves de 0.2.471 à 0.2.473. Son code reste exactement celui du HTML
capturé `c7f7c66`. La branche de développement `agent/ferroview-menus-suite-7fa23c64`
continue séparément ; ses candidats ultérieurs ne sont pas qualifiés par ces images.

**Réception de 0.2.473 : cinq captures et 85 contrôles fonctionnels réussis.
La fidélité stricte reste refusée sur les cinq vues.** Le cadrage et la silhouette
des pneus progressent localement ; les sculptures restent trop sombres et le
reste de la composition demeure éloigné des références. Cette réception porte
sur le commit HTML `c7f7c66`, sous WebGPU SwiftShader, sans fusion ni déploiement.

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

## Réception complète de 0.2.473

Le [run 49148680785](https://github.com/M4D135/bitume/actions/runs/49148680785)
part des sources `2737674eada38755500e4f78e4c32664994e68bf` et capture le HTML
matérialisé au commit `c7f7c663fabba14c6c205198cb0e25016d284050`.
L'[artefact 16691137581](https://github.com/M4D135/bitume/actions/runs/49148680785/artifacts/16691137581)
reçu fait **26 801 859 octets** ; SHA-256 du ZIP :
`0c412cfa70d5cbdb68aae5030b19426b35e47fb83e6b8bed60149ae293ef800f`.
L'empreinte HTML ci-dessus concorde avec le fichier local et avec les mesures
avant et après le parcours. La [réception indépendante](reception-c7f7c66.json)
vérifie les références originales, les empreintes des cinq PNG, les profils,
les états et le recalcul exact des métriques strictes.

### Fonctionnement et profils

Les **cinq états et les 85 contrôles du parcours réussissent**, sans erreur de
page ou GPU ni perte de device. Les PNG bruts restent RGB, **1672 × 941, DPR 1**,
avec un rendu interne de même taille. Chrome 158 utilise WebGPU SwiftShader.
La durée totale de cet essai est **307,110 s**, soit 5 min 7,110 s.

Auto est conservé pour Accueil, Circuit, Pilotage et Conditions, avec le palier
résolu `high`. Après Conditions, la vraie UI choisit **Légère** pour le départ
et Pause, palier `low`. La définition reste **Native** partout, résolution 1 et
sans plafond de pixels. Les profils sont identiques à ceux de 0.2.472 et stables
autour de chaque PNG. En Légère, MSAA, ombres, PCSS, halo, reflets et images des
rétros sont coupés ; le comparateur conserve ces absences dans son calcul.

Le départ aboutit en **51,859 s** entre les observations avant Départ et Course
atteinte. Neuf sondes de chargement répondent, sans arrêt pour lecture indisponible.
Le chargement est terminé, sans erreur ni annulation. La chauffe du rendu dure
13,2892 s, celle du code 8,4555 s et la première image 7,7761 s. Ces durées propres
au runner ne démontrent pas un gain causé par le correctif des pneus.

Pause est prise à **six pas physiques / 0,05 s**, en phase `grille`. Pendant
**24,9272 s**, le compteur d'overlay passe de 0 à 2 avec tous les champs physiques
observés identiques. Autour du PNG, il passe de 2 à 3 ; les observations sont
espacées de 663,9 ms et la physique reste figée. Les pneus montés restent
**Intermédiaires**, avec **Pluie** demandé pour le prochain arrêt. La progression
de l'horloge est confirmée 9,185 s après la fin de la commande Reprendre, puis le
retour en pause réussit. La nouvelle valeur absolue de l'horloge n'est pas conservée
par ce contrôle.

### Comparaison stricte et lecture des images

Le verdict reste **`different_rgb`, code 1** : cinq entrées comparables, aucune
identique. L'étape de capture passe ; seule la comparaison stricte échoue.
Tous les pixels RGB sont comparés aux originaux, sans masque, redimensionnement
ni tolérance. Les moyennes suivantes sont des distances d'image sur 255 ; elles
ne sont pas des pourcentages de fidélité.

| Vue | 0.2.471 | 0.2.472 | 0.2.473 | Verdict 0.2.473 |
| --- | ---: | ---: | ---: | --- |
| Accueil | 50,0749 | 50,6317 | 50,6317 | Différent |
| Circuit | 45,7894 | 47,4686 | 47,4686 | Différent |
| Pilotage | 39,2035 | 39,2119 | 39,2119 | Différent |
| Conditions | 42,4554 | 44,5507 | 44,5507 | Différent |
| Pause | 44,3911 | 44,1062 | 43,6458 | Différent |

Accueil, Circuit et Pilotage sont identiques à 0.2.472 à l'octet près. Conditions
ne change que sur sept pixels, avec une distance RGB moyenne entre candidats de
0,0000021186 / 255 ; cette variation ne constitue pas un gain visuel. Seule Pause
présente un changement visible. La scène y est figée à 0,05 s, contre 0,025 s
en 0.2.472 : son état initial diffère entre les deux essais. La baisse de MAE
Pause **44,1062 → 43,6458** n'isole donc pas exclusivement la modification des
pneus. Le rapport de [0.2.472](../04-suite/RAPPORT.md) conserve les quatre hausses
précédentes ; aucun progrès global par rapport à 0.2.471 n'est revendiqué.

La relecture montre une bande de roulement plus large, le flanc à droite pour les
quatre pneus et Pluie qui monte au-dessus des autres. Les bases rejoignent une
ligne commune sans couvrir les labels. Slicks se distingue bien des pneus
sculptés. En revanche, **Intermédiaires, Pluie et Neige restent trop sombres** pour
être reconnus immédiatement par leur dessin. Les rainures ressemblent encore à
un quadrillage peu contrasté ; l'absence d'ombre de contact marquée aplatit leur
assise. Le matériau corrigé et le cadrage ne suffisent pas à reproduire le relief
et l'éclairage de la référence.

Les défauts d'arche de 0.2.472 restent présents : liaison insuffisante avec les
onglets et passage derrière la fin du sous-titre Conditions. Le décor forestier,
la lumière, les matières, la silhouette de la voiture et la miniature conservent
des écarts majeurs. « Échap · Retour » reste le vrai libellé de la sous-page
Stratégie, même si la maquette illustre « Reprendre ». Le fond reste la vraie
course figée ; aucune scène de course n'a été injectée pour imiter l'illustration.

### Portée de cette réception

Cette réception qualifie le parcours contrôlé au clavier sous rendu logiciel.
Elle ne qualifie ni le Mac, ni les GPU matériels, ni la performance du joueur.
Auto en course n'a pas été testé avec le délai étendu ; le succès de Légère ne
prouve pas la cause des anciens dépassements de délai. Les 35 modules FERRO
verrouillés et les données de course restent inchangés.

Aucune fusion ni mise en production. Les autres branches et les travaux de
Claude restent séparés. **L'objectif de reproduction au pixel près n'est pas
atteint.** La priorité visuelle reste la composition des rubans et le dégagement
du sous-titre, puis le décor, l'éclairage et les matériaux, avec de nouvelles
captures réelles pour mesurer chaque correction.
