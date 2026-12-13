# Reprise FerroView — 13 décembre 2026

## État final de cette passe : cinq captures obtenues, fidélité refusée

Version de test **0.2.471**, source `39f3287`, HTML assemblé `f740b31`.
[Run 49145737309](https://github.com/M4D135/bitume/actions/runs/49145737309) ·
[Artefact 16689249132](https://github.com/M4D135/bitume/actions/runs/49145737309/artifacts/16689249132).

Les cinq PNG bruts 1672 × 941, DPR 1, sont présents et leurs états sont validés.
Les **80 contrôles du parcours passent**. Aucune erreur de page, aucune perte ou
erreur GPU observée. Les suites de construction, géométrie, île, UI et navigation
passent également. Le job de capture réussit ; la comparaison stricte échoue.

| Vue | Pixels différents | Erreur absolue RGB moyenne / 255 | Profil choisi |
|---|---:|---:|---|
| Accueil | 99,9996 % | 50,0849 | Auto |
| Circuit | 99,9990 % | 45,7793 | Auto |
| Pilotage | 99,9940 % | 39,0866 | Auto |
| Conditions | 99,9963 % | 39,3304 | Auto |
| Pause | 99,9964 % | 44,3061 | Légère |

Ces pourcentages mesurent l'identité des pixels, pas un score de ressemblance
perceptive. Le verdict est maintenant `different_rgb`, avec cinq entrées valides ;
il n'est plus `entrees_invalides` pour absence de Pause.

### Vérifications réelles de Pause

Le vrai départ aboutit, puis la course est arrêtée par Échap. Stratégie de stand
est déployée, Pluie est demandé pour le prochain arrêt, les Intermédiaires montés
sont conservés. Horloge et état physique restent identiques pendant 350 ms. Le
bouton Reprendre est activé au clavier, l'horloge avance et le retour en Pause
réussit. L'image est prise au début de la grille, après un pas physique ; ce n'est
pas une scène de menu ou un cockpit inventé pour la capture.

Le parcours complet dure **330,407 s**. Le passage des réglages à la course dure
environ 71,6 s, sous le délai de 120 s. Le suivi montre la construction du décor,
la chauffe du rendu, puis celle du code. Cette exécution tient aussi sous l'ancien
plafond de 600 s : l'augmentation à 900 s ne suffit donc pas à expliquer le succès,
et ces durées ne constituent pas un benchmark matériel.

### Résultat visible et écarts restants

Les groupes Conditions gardent leur matière sombre ; seuls les choix s'éclairent.
La voiture Conditions est entière dans la zone droite. Les contours d'onglets et
de boutons sont plus continus, mais des interruptions fines subsistent sur de
longues bandes Pilotage. L'île reste agrandie, son relief et ses arbres visibles.

La fidélité reste insuffisante : lumière et matériaux beaucoup plus uniformes,
chaussée peu réfléchissante, forêt et miniature clairsemées, socle épais, grands
panneaux encore plats et raccords différents. Les pneus de Pause présentent trop
leur ouverture centrale. Le vrai cockpit et la vraie grille avec ses bâtiments
diffèrent de la courbe forestière illustrée par la référence.

Backend : Chrome 158 / WebGPU SwiftShader. Quatre menus en Auto ; Légère choisi
par les commandes Image avant course/Pause, définition Native conservée. Aucun
résultat de performance Mac ou GPU matériel n'est annoncé. Pas de fusion sur main
ni de mise en production.

HTML SHA-256 : `1c44b538055ad9a194caf3b917af66dddc7f6a820ff18d48d04e681f0139272b`,
20 041 793 octets. Les JSON natifs sont conservés à côté de ce rapport. Les captures
et diagnostics complets sont dans l'artefact lié ci-dessus et le dossier livré.

## Historique de cette reprise

Branche isolée : `agent/ferroview-menus-validation-20261213`, depuis `b54499a`.
Critère inchangé : cinq vues 1672 × 941, DPR 1, RGB sans tolérance ni masque.

## Résultat reçu de la base

[Run 49140739257](https://github.com/M4D135/bitume/actions/runs/49140739257),
[artefact 16687377821](https://github.com/M4D135/bitume/actions/runs/49140739257/artifacts/16687377821).
Le correctif source `809f827` a été matérialisé en HTML dans `b54499a`.
Chrome 158 / WebGPU SwiftShader. Les PNG sont bruts et leurs états sont validés.

| Vue | Pixels différents | Erreur absolue RGB moyenne / 255 |
|---|---:|---:|
| Accueil | 99,9980 % | 52,56 |
| Circuit | 99,9996 % | 47,75 |
| Pilotage | 99,9996 % | 39,39 |
| Conditions | 99,9952 % | 43,82 |
| Pause | Absente | — |

Le correctif d'île est visible : le terrain, la chaussée et les arbres sont maintenant
lisibles. L'ancienne miniature plate est remplacée par un relief, mais les arbres restent
petits, le socle trop massif et les pans de terrain anguleux. Les quatre images restent
loin des références. Le verdict global est `entrees_invalides`, car Pause manque ; les
quatre comparaisons présentes sont individuellement refusées.

Le départ a activé la bonne commande. Une séance de course et sa grille existent, avec
horloge physique à zéro, mais l'écran reste en préparation pendant 120 secondes. Aucune
perte de device ni erreur WebGPU. La capture diagnostique expire ensuite à son tour.
La chauffe Auto de plusieurs profils est une hypothèse étayée par le code, pas encore
une cause prouvée par le rapport précédent, qui ne conservait pas l'étape de chargement.

## Candidat préparé après lecture des images

- Courbes Bézier communes aux volumes et aux zones de clic, supports continus des onglets,
  96 points de contour au lieu de 32. Surfaces bombées subdivisées et normales continues
  pour supprimer les grandes facettes planes des rubans. Biseaux plus présents, sélection
  ambrée plus épaisse et couleurs graphite moins brunes.
- Caméra d'accueil abaissée et plus frontale. Le modèle réel projetait auparavant son nez
  jusqu'à x = 1 919, hors des 1 672 pixels du cadre. La pose calculée place son enveloppe
  vers x = 647–1 582 et y = 359–730. Réglages possède un cadrage séparé, vers
  x = 1 115–1 684 et y = 389–625. Ce sont des mesures géométriques du modèle réel,
  pas des mesures de la future capture.
- Île cadrée sur une enveloppe des sommets du terrain et des volumes d'arbres, au lieu
  des coins vides d'une boîte 3D. Cadre étendu ; relief de présentation moins pointu,
  arbres plus hauts et plus fins, ancrés au sol et dégagés de la chaussée ; normales du
  terrain lissées. Les tableaux source du circuit et du décor ne sont pas modifiés.
- Forêt de présentation plus proche et mieux couverte, mêmes 96 arbres ; modèles medium
  et high déjà disponibles dans le jeu, sans nouvelles ressources. Ambiance moins voilée,
  contraste entre lumière directe et ombre renforcé. Les saisons et la météo restent
  traitées par les modules du jeu.
- Pied du menu Circuit abaissé à gauche pour dégager l'île ; texte Moment élargi ;
  logo et jauges rapprochés de leurs proportions de référence.
- Parcours de curseurs réduit de 48 à 13 touches pour les états constatés, sans affecter
  directement une valeur DOM. Quatre captures en Auto ; Légère choisi ensuite par les
  vraies commandes avant le départ et la capture Pause. Diagnostic de chargement ajouté.

## Vérifications et limites

Les suites géométrie, île, UI et navigation contrôlent les projections, la topologie,
les dix circuits, les racines, la chaussée dégagée et l'absence de mutation source.
La reconstruction vérifie les 35 modules verrouillés FERRO 0.3.57. Aucun shader ou
module moteur, aucune donnée de conduite, aucun tracé de course modifié.

Le navigateur local ne peut pas démarrer : `socket() failed: Operation not permitted`
avant navigation. Les captures doivent donc provenir de la CI. Un résultat SwiftShader
ne qualifie ni le Mac ni les GPU de l'utilisateur.

Le candidat attend ses nouvelles images. Aucune conformité visuelle ni amélioration de
performance n'est annoncée sur la seule base de ces contrôles. La voiture, le décor,
la typographie et certains états de la maquette comportent encore des écarts connus.
Le vrai bouton Actualiser reste masqué en mode entièrement Manuel, conformément au jeu.
Les plages natives des curseurs et les vrais circuits voisins sont conservés.


## Réception du candidat ddbb1b4 / HTML d88d117

[Run 49143496942](https://github.com/M4D135/bitume/actions/runs/49143496942),
[artefact 16689033351](https://github.com/M4D135/bitume/actions/runs/49143496942/artifacts/16689033351).
Version de test 0.2.470 ; HTML SHA-256
`e511ac8f49af8d495fbbfadb4dc657932c8bc60ef052589efd0d84c1bd46a662`.
Les quatre PNG sont bruts, 1672 × 941, DPR 1, et leurs contrôles d'état passent.

| Vue | Erreur absolue RGB moyenne / 255 | Temps de capture achevée depuis lancement |
|---|---:|---:|
| Accueil | 50,0449 | 104,661 s |
| Circuit | 45,8038 | 199,602 s |
| Pilotage | 39,2119 | 408,021 s |
| Conditions | 47,5423 | 556,488 s |
| Pause | Absente | — |

Le cadrage de la voiture est maintenant entièrement visible à l'accueil. L'aperçu de
Pilotage est mieux placé. La miniature occupe environ 1 108 × 473 pixels projetés,
avec 87 arbres conservés après dégagement de la chaussée et un relief plus lisse.
Sa source contient toujours les mêmes 128 arbres. Le rendu n'est pas conforme aux
références : île encore trop nue, socle épais, forêt et matières éloignées du concept.
Les quatre vues échouent toujours au critère exact ; Conditions régresse en erreur
moyenne et mérite une correction spécifique de sa composition.

Cette fois, le banc a été arrêté à sa limite totale de 600 secondes. Les quatre menus
avaient consommé 556,488 secondes ; le profil Légère a été confirmé à 556,854 secondes.
Il ne restait qu'environ 43 secondes pour le départ. Ce résultat ne prouve pas un second
dépassement du délai de chargement de 120 secondes. Le processus tué n'a pas permis
l'observation finale ; on ne peut attribuer ces 43 secondes à une phase précise.
Les trois curseurs n'ont pris que 0,27 seconde. Les attentes de rendu et les captures
représentent le principal coût de ce parcours sur SwiftShader.

## Corrections préparées après ces images

- La sélection d'un radio n'éclaire plus tous ses conteneurs. Les groupes Saison,
  Moment, Météo, Tours et Rivaux gardent leur matière ; le vrai choix et son label
  portent leur sélection. Le focus clavier d'un champ n'éclaire plus son groupe.
- Le filet derrière chaque face a son propre cadrage projeté. Le simple recul de
  son centre rétrécissait son contour : sur une bande de 1 200 × 160 pixels, le
  débord prévu de 1,2 pixel devenait négatif jusqu'à −2,41 pixels. La nouvelle
  projection donne un débord uniforme de 1,202 pixel sur les quatre coins.
- Conditions reçoit sa propre caméra : projection calculée de la voiture vers
  x = 997–1 645, y = 394–654, pour libérer les choix à gauche. Accueil et Pilotage
  conservent les cadrages constatés sur leurs captures.
- Le budget total de capture passe à 900 secondes, au vu des 556 secondes mesurées
  pour les quatre menus. Le délai par chargement reste 120 secondes. Le chargement
  est observé toutes les 12 secondes, une seule lecture à la fois. Le rapport et
  les dernières observations sont sauvegardés avant un arrêt forcé. Aucun réglage
  interne du jeu, aucune attente GPU et aucun critère de comparaison n'est court-circuité.

La tentative de navigateur distant affiche « Rendu 3D indisponible » : elle ne fournit
pas un backend de remplacement. Aucun résultat Mac ni GPU matériel n'en est déduit.
Le candidat suivant doit encore fournir les cinq PNG et le contrôle réel de reprise.
