# FerroView — réception du candidat et suite de la qualification

**Le candidat testé 0.2.472 fournit les cinq captures et réussit les 85 contrôles du
parcours en 531,822 s, sans erreur de page ni perte GPU. La fidélité reste refusée
sur les cinq vues : quatre erreurs RGB moyennes augmentent depuis 0.2.471, seule
Pause baisse.** Le cockpit de présentation est vide et les pneus montrent mieux
leurs rainures, mais les supports et la composition gardent des défauts visibles.
Cette réception est logicielle, sous SwiftShader ; aucune fusion ni mise en ligne.
Elle porte sur `cc509c2` et ne qualifie pas les candidats qui lui succèdent.

13 décembre 2026. Branche de travail isolée : `agent/ferroview-menus-suite-7fa23c64`,
issue du HTML `d88d117`. Le travail de Claude et les autres branches restent séparés.

## Historique — réception de 0.2.470

Le [run 49143496942](https://github.com/M4D135/bitume/actions/runs/49143496942)
a testé le commit HTML `d88d117e5db284e1e7297da01695731f6d91c147`, candidat
0.2.470 issu de `ddbb1b4`. Son
[artefact 16689033351](https://github.com/M4D135/bitume/actions/runs/49143496942/artifacts/16689033351)
contient quatre PNG RGB bruts de 1672 × 941, DPR 1. L'empreinte du ZIP reçu est
`72f66d286d21f9fe24925d958c104a985dc31d4e06b8d19ddc8c0cfe4dc8f971`.

Les états d'Accueil, Circuit, Pilotage et Conditions sont valides. La voiture est
entièrement cadrée à l'accueil, l'aperçu Pilotage est réduit et l'île occupe davantage
son cadre. Les liserés lumineux sont visibles. La forêt, les matières, la voiture,
la typographie et plusieurs volumes restent différents des maquettes approuvées.

| Vue | Erreur RGB moyenne de la base | Candidat 0.2.470 | Verdict strict |
| --- | ---: | ---: | --- |
| Accueil | 52,56 / 255 | 50,04 / 255 | Différent |
| Circuit | 47,75 / 255 | 45,80 / 255 | Différent |
| Pilotage | 39,39 / 255 | 39,21 / 255 | Différent |
| Conditions | 43,82 / 255 | 47,54 / 255 | Différent |
| Pause | Absente | Absente | Entrée manquante |

Ces moyennes décrivent l'image entière ; elles ne mesurent pas séparément la qualité
des changements. Conditions s'éloigne davantage de sa référence. Le verdict global
reste `entrees_invalides`, et aucune des quatre images présentes n'est identique.
Les chiffres et les empreintes des PNG sont dans `reception-d88d117.json`.

## Pourquoi cet essai ne conclut pas sur Pause

Le journal situe la fin de Conditions à **556 488 ms**, soit 9 min 16 s. Le choix
Légère est confirmé à **556 854 ms**. L'arrêt global à **600 000 ms** interrompt ensuite
le départ, auquel il ne reste qu'environ **43 secondes**. L'essai n'a donc pas donné
au départ son délai par action de 120 s. L'état d'échec manque parce que le navigateur
a déjà été arrêté par la limite globale.

La sélection de Légère a réellement eu lieu par l'UI. Le profil résolu est `low`,
en définition native (`resolution: 1`), ombres, halo, reflets et images des rétros
coupés. Pour les quatre menus, Auto résout `high`, avec ombres et halo actifs,
MSAA 0, reflets et images des rétros coupés. Le backend est WebGPU SwiftShader.
Ces résultats ne prouvent ni un blocage permanent du jeu, ni sa résolution en Légère.

## Correctifs de cette suite

La CI dispose de 20 minutes au maximum pour le parcours, 180 s par action et
30 minutes pour le job complet, installation et conservation des preuves comprises.
Le délai reste borné. Le critère de fidélité ne change pas : aucun masque, aucun
redimensionnement, aucune tolérance RGB, mêmes références originales.

Le banc refuse un départ dont le chargement est incomplet, annulé ou porteur d'une
erreur. Il observe l'écran et les dessins propres de l'overlay Pause, exige au moins
deux nouveaux dessins pendant le contrôle de gel, puis contrôle encore la physique
avant et après le PNG. Les commandes de pneus et de reprise restent réelles.
Un journal `chargement-course.jsonl` conserve l'état avant Départ, puis une lecture
toutes les cinq secondes pendant son attente. Une seule lecture peut être en vol ;
si elle ne répond pas en 15 s, les sondes s'arrêtent. Le dernier état déjà écrit
survit à un arrêt du navigateur. Aucune caméra, scène ou avance physique n'est injectée.

Les bordures du candidat présentent des interruptions. Leur coque reculée conserve
les dimensions et la position latérale du plan avant : elle rétrécit en perspective,
jusqu'à devenir inférieure à un pixel sur certains onglets. Le correctif recadre
chaque coque à sa profondeur propre. Les FIELDSET de Conditions héritent également
à tort de la sélection d'une radio enfant ; la sélection doit rester attachée au
contrôle concerné, sans illuminer tout son panneau parent.

## Portée et validation

Le candidat assemblé est **0.2.471** : 20 040 884 octets, 5 452 081 compressés,
SHA-256 `53e63d0ae156273b8a8b33a52e298cee0d2625f69f7a8c65d1cdae3c58a631ee`.
Deux constructions successives sont identiques, y compris VERSION.json et SIZE.json.
Les 35 modules FERRO verrouillés sont vérifiés. Les suites passent : 15 géométrie,
7 île, 3 UI, 22 navigation, 14 menu arcade, contrôle F1 seule et 7 contrôles négatifs
du comparateur. Le scénario géométrique vérifie la bordure projetée en menu et en
overlay, avec l'épaisseur réelle des boutons ; le contour neutre vaut 2 pixels.
L'indicateur Figer le tracé conserve son état explicitement délégué par la vraie UI.

Cette suite reste limitée aux menus FerroView, à leur banc et à leur rapport.
Les modules FERRO verrouillés, les tracés, les paramètres de conduite, les records
et les préférences du joueur restent sous leurs contrats actuels. Aucun changement
de qualité n'est dissimulé dans la capture. Pause en Légère reste une preuve
fonctionnelle de ce profil, avec une comparaison visuelle intégrale qui conserve
les effets absents comme des différences.

La réception des images de cette suite est décrite ci-dessous. Aucune fusion ni
mise en ligne.

### Incident du premier lancement de 0.2.471

Le [run 49145671657](https://github.com/M4D135/bitume/actions/runs/49145671657)
a assemblé le HTML au commit `2cb37384a4f8970eedf7b069aa2e51c3fed90b9c`, identique
à l'empreinte ci-dessus. Son job menus s'est arrêté **avant les contrôles et avant
Chromium** : `apt-get update` reçoit un HTTP 403 du dépôt tiers Microsoft Ubuntu
26.04. Son artefact de 1 371 octets ne contient donc aucune capture.

Le workflow vérifie maintenant d'abord les trois paquets requis déjà installés
(Mesa Vulkan, Xvfb, xauth). Il n'actualise APT que si un paquet manque, en utilisant
les sources Ubuntu signées ; aucune vérification de signature n'est désactivée.
Les versions réellement présentes sont consignées dans `affichage-logiciel.txt`.
Ce correctif concerne l'installation du banc et conserve le HTML 0.2.471.

## Réception complète de 0.2.471

Le [run 49146008325](https://github.com/M4D135/bitume/actions/runs/49146008325),
au commit `ec8242d395f660a06e1a13741a12e05fed246d83`, a produit les **cinq captures**.
L'[artefact 16690330332](https://github.com/M4D135/bitume/actions/runs/49146008325/artifacts/16690330332)
fait 26 779 363 octets ; SHA-256 du ZIP reçu :
`2b263209d930c9f59136fc8e823f4d0cc8b03b0205d429fcb0be66f5c7cb93e5`.
L'HTML conserve l'empreinte 0.2.471 indiquée plus haut. Les empreintes des PNG,
des deux rapports et des références sont revérifiées à réception ; les métriques
recalculées concordent exactement avec le comparateur.

**Parcours fonctionnel réussi : 85 contrôles, cinq états valides, aucun écran
manquant, aucune erreur de page ni perte de device.** Les cinq PNG sont RGB,
1672 × 941, DPR 1, rendus internes de même taille. Chrome 158 utilise WebGPU
SwiftShader. Le parcours dure 447,150 s ; cette durée ne mesure pas le matériel
du joueur.

Les quatre menus conservent Auto, résolu high. Après Conditions, la vraie UI
choisit Légère ; la course et Pause utilisent low, en définition Native.
Ombres, PCSS, halo, reflets et images des rétros sont alors coupés. L'absence de
ces effets reste comptée par le comparateur intégral.

Le départ aboutit en **72,256 s** entre les observations avant Départ et Course.
Les 14 sondes répondent : décor → séance → rendu → code → première image.
La chauffe du rendu dure 29,708 s, celle du code 11,424 s ; aucun blocage de sonde,
erreur ou annulation n'est observé. Ce succès ne prouve pas que les échecs
précédents étaient exclusivement dus à Auto : l'essai précédent ne laissait que
43 s au départ. Auto en course avec le nouveau délai n'est pas qualifié.

Pause est prise après sept pas physiques, à 0,0583333333 s. Pendant **33,5698 s**,
l'overlay passe de zéro à deux dessins avec tous les champs physiques observés
identiques ; autour du PNG, il passe de deux à trois dessins, sans mouvement de
la simulation. Les pneus montés restent Intermédiaires ; seule la demande du
prochain arrêt devient Pluie. Reprendre déclenche une progression de l'horloge,
puis le retour en pause réussit.

| Vue | 0.2.470, erreur RGB / 255 | 0.2.471, erreur RGB / 255 | Verdict strict |
| --- | ---: | ---: | --- |
| Accueil | 50,0449 | 50,0749 | Différent |
| Circuit | 45,8038 | 45,7894 | Différent |
| Pilotage | 39,2119 | 39,2035 | Différent |
| Conditions | 47,5423 | 42,4554 | Différent |
| Pause | Absente | 44,3911 | Différent |

Le verdict global devient `different_rgb`, code 1 : cinq entrées comparables,
aucune identique. La CI reste donc rouge pour une différence réelle, après une
étape de capture réussie. Les grandes plaques de Conditions ne sont plus
sélectionnées par héritage ; les bords des commandes neutres sont plus continus.
La voiture et l'île gardent leur cadrage. La forêt, la lumière, les matières,
la voiture, la typographie et les proportions restent éloignées des références.
Les rectangles du focus clavier restent visibles. Aucun résultat n'est annoncé
comme une reproduction au pixel près.

## Modifications de 0.2.472 : supports, voiture d'exposition et pneus

Le candidat **0.2.472** remplace l'arche décorative commune par trois contours
propres à Accueil, Préparation et Pilotage. Accueil et Préparation ont une arche
étroite ; celle de Préparation passe sous le rectangle marque/sous-titre. Les
vraies commandes, leurs textes et leurs zones interactives restent à leurs
coordonnées. Chaque support garde ses 854 triangles ; aucun gain de performance
n'est déduit de sa surface projetée moindre.

La voiture privée du décor de menu utilise l'état existant `pilote.dehors` pour
montrer le cockpit vide des références. Le siège, le dossier, le harnais et la
carrosserie restent présents. Une pose du modèle réel passe de 218 à 181 objets,
tous avec transformations finies. Le modèle partagé et les pilotes de course
ne sont pas modifiés.

La première vue Pause montre surtout les flancs des pneus. Leur présentation
utilise désormais une base orientée vers l'œil pour chaque emplacement, puis
un lacet local de +1 radian : les rainures se présentent davantage et le trou
reste à droite. La taille, les quatre modèles communs et les vrais labels
restent inchangés. La projection des maillages à la caméra capturée tient dans
les quatre labels et au-dessus de leurs textes, sans retournement de flanc.

HTML construit : 20 042 388 octets, 5 452 689 compressés ; SHA-256
`5bf9fca3a290e20b797997635c7cfca67712ec1ffb8306c56e64d345d059827d`.
Les 15 contrôles de géométrie et trois contrôles UI passent. Les images de ce
candidat sont désormais reçues et leur résultat est détaillé ci-dessous.

## Réception complète de 0.2.472

Le [run 49147910719](https://github.com/M4D135/bitume/actions/runs/49147910719)
part du commit source `280d10d71982bd0a3fcd713c071ee974ad6548cc` et teste le HTML
matérialisé au commit `cc509c279ae07f57dfd5bb33953488ee8631e680`.
L'[artefact 16690846429](https://github.com/M4D135/bitume/actions/runs/49147910719/artifacts/16690846429)
reçu fait **26 841 270 octets**. SHA-256 du ZIP vérifié :
`2eada8becd662764855122daff02041d01b6090837c0a04653d2f70c3b20d5aa`.

L'HTML 0.2.472 fait **20 042 388 octets**, **5 452 689 octets en gzip** ; SHA-256 :
`5bf9fca3a290e20b797997635c7cfca67712ec1ffb8306c56e64d345d059827d`.
Cette empreinte est identique avant et après le parcours de capture. Les résultats
ci-dessous proviennent de `captures/captures.json`, de
`captures/chargement-course.jsonl` et de `comparaison/comparaison.json` dans cet
artefact ; les métriques précédentes proviennent de la réception 0.2.471.
Les empreintes et métriques recalculées à réception sont consignées dans
`reception-cc509c2.json`.

### Parcours, profils et chargement

Les **cinq états sont valides et les 85 contrôles réussissent**. Aucun écran ne
manque ; aucune erreur de page, erreur WebGPU ou perte de device n'est observée.
Le parcours dure **531,822 s**, soit 8 min 51,822 s. Les PNG bruts sont RGB,
1672 × 941, DPR 1, avec un rendu interne de même taille. Le backend observé reste
Chrome 158 / WebGPU SwiftShader.

Les objets de profil résolu des cinq vues sont identiques à ceux de 0.2.471,
et restent stables avant et après chaque PNG. Accueil, Circuit, Pilotage et
Conditions conservent **Auto**, résolu `high`, avec ombres, PCSS et halo actifs.
Après Conditions, **Légère est choisie par la vraie UI** : course et Pause
utilisent `low`, avec MSAA, ombres, PCSS, halo, reflets et images des rétros
désactivés. La définition **Native**, la résolution 1 et l'absence de plafond de
pixels restent communes aux cinq captures. Les autres réglages sont conservés.

Le départ aboutit en **81,225 s**, entre l'observation avant activation de Départ
à 369 151 ms et Course atteinte à 450 376 ms. Les 16 sondes répondent, sans arrêt
pour lecture indisponible. Le rapport de course est terminé, sans erreur ni
annulation ; les étapes internes totalisent 80,725 s.

| Étape mesurée | Durée |
| --- | ---: |
| Construction du décor | 18,168 s |
| Chauffe du rendu | 33,545 s |
| Chauffe du code | 12,507 s |
| Première image | 11,809 s |
| Commande Reprendre terminée → progression de l'horloge confirmée | 14,254 s |

La chauffe est effectuée par `prewarm: true`. Le compteur `variantes: 0` du jeu
ne compte que les soumissions directes de l'autre chemin ; il ne signifie pas
qu'aucune variante n'a été préchauffée. Aucun changement du préchauffage n'a été
nécessaire à cette réception.

### Gel, pneus et reprise

Pause est prise après **trois pas physiques**, à **0,025 s** d'horloge et de temps
physique, pendant la phase `grille`. Pendant **39,2884 s**, le compteur
`framesOverlay` passe de **0 à 2**, avec tous les champs physiques observés
strictement identiques. La preuve porte donc sur deux nouveaux dessins réels,
pas seulement sur deux lectures pendant une attente sans image.

Autour du PNG Pause, l'écran est `pause` dans le jeu et dans FerroView ; le
compteur passe de **2 à 3**. Les lectures avant et après le PNG sont espacées de
**922,2 ms** : horloge, temps physique, trois pas, position, orientation et
vitesses observées restent identiques. Les pneus montés restent
**Intermédiaires** ; la demande pour le prochain arrêt et la sélection affichée
sont **Pluie**. Le bouton Reprendre provoque ensuite une progression de
l'horloge, puis le retour en pause réussit.

### Comparaison intégrale et relecture des images

Le critère conserve les cinq références originales, les mêmes dimensions,
aucun masque, aucun redimensionnement et une tolérance RGB nulle. La moyenne
ci-dessous est l'erreur absolue RGB de toute l'image, sur 255 ; une baisse indique
une distance moyenne moindre pour cette métrique, sans constituer une validation.

| Vue | 0.2.471, MAE RGB / 255 | 0.2.472, MAE RGB / 255 | Variation | Verdict strict |
| --- | ---: | ---: | ---: | --- |
| Accueil | 50,0749 | 50,6317 | +0,5567 | Différent |
| Circuit | 45,7894 | 47,4686 | +1,6791 | Différent |
| Pilotage | 39,2035 | 39,2119 | +0,0085 | Différent |
| Conditions | 42,4554 | 44,5507 | +2,0953 | Différent |
| Pause | 44,3911 | 44,1062 | −0,2849 | Différent |

**Quatre MAE augmentent ; seule celle de Pause baisse. Aucun progrès global
n'est établi.** Le verdict reste `different_rgb`, code 1 : cinq entrées
comparables, aucune identique. Le contrôle de fidélité échoue donc après un
parcours fonctionnel réussi ; aucune fidélité au pixel près n'est acquise.

La relecture des captures constate des pneus mieux orientés et le cockpit vide
attendu. Elle montre aussi une arche trop séparée des onglets. Sur Conditions,
le support entre encore en collision de composition avec le sous-titre, vers
**x = 260–415, y = 85–100** dans l'image 1672 × 941. Le calcul de position du
support et les contrôles géométriques ne suffisent donc pas à valider cette
composition à l'écran.

Cette qualification concerne le rendu logiciel et les interactions observées.
Elle ne qualifie pas le Mac ni les GPU du joueur, ni leurs performances.
**Auto en course n'a pas été testé** avec le délai étendu : le succès de Légère
ne démontre pas à lui seul la cause des anciens échecs. Aucun déploiement ni
fusion n'est effectué. La remarque de code sur une variante finale de
préchauffage doublonnée reste non traitée ; elle ne bloque pas ce parcours réussi.

### Écarts restant à traiter

- **Forêt, lumière et matières** : densité, profondeur du décor, éclairage et aspect
  des surfaces restent éloignés des références.
- **Volumes des rubans et supports** : courbures, épaisseurs, raccord avec les
  onglets et dégagement du sous-titre de Conditions restent à reprendre.
- **Île** : relief, végétation et proportions de la miniature restent différents
  de la cible, en conservant les données réelles du circuit.
- **Voiture** : le cockpit vide est reçu ; la silhouette, les proportions, les
  détails et les matières gardent des écarts avec les maquettes.
