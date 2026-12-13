# Reprise FerroView — 13 décembre 2026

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
