# 205 GTI — réception de la révision 6

La livraison réunit les sources figées, le fichier Blender, le GLB principal, six GLB de couleur, l’échange FERRO, deux LOD, un proxy de collision et un GLB de démonstration des six instruments. Les captures sont produites à partir des GLB exportés.

## Publication vérifiée

Le modèle complet est publié au commit [`1090927`](https://github.com/M4D135/bitume/commit/1090927b5c9561e0e60c294fdd9b4c392720f429), sur la base de Bitume 0.2.360. L’arbre distant est identique au candidat et les 41 transferts binaires concordent. Les fichiers temporaires de transfert FERRO ne sont pas présents sur main. [Reçu de publication](publication.json) et [reçu des transferts](transfer-verification.json).

Le [workflow autonome 205 GTI](https://github.com/M4D135/bitume/actions/runs/46205815222) a réussi sur ce commit : GLB, FERRO, couleurs, instruments, LOD, collision et provenance des captures. Les rapports sont conservés dans l’artefact `qualification-205-gti-1090927b5c9561e0e60c294fdd9b4c392720f429`. La [CI générale du jeu](ci-publication.json) est suivie séparément.

## Résultats

| Élément | Mesure |
|---|---:|
| Modèle détaillé | 432 198 triangles |
| LOD 1 | 149 807 triangles |
| LOD 2 | 50 614 triangles |
| Collision séparée | 496 triangles, cinq parties |
| Couleurs | six |
| Instruments | six pivots, six pistes, clip de six secondes |
| Rendus de livraison | 16 vues, cinq planches |
| Preuves techniques | sept PNG de LOD et de positions d’aiguilles |

Le réexport du Blender possède le même tampon géométrique que le GLB livré. FERRO concorde coin de triangle par coin de triangle, avec les normales transformées ; aucun triangle dégénéré. Les 366 paires des quatre zones contrôlées autour de la planche de bord n’ont aucune intersection. Ces contrôles portent sur la reconstruction, sans certifier des dimensions constructeur.

## Rapports

- [Qualification de livraison](qualification-livraison.json) : 106 contrôles d’intégrité positifs, sources, exports, rapports et preuves techniques.
- [Synthèse Blender/GLB/FERRO](synthese-validation.json) : géométrie, hiérarchie, compression sans perte et dégagements.
- [Réception des rendus](render-delivery.json) : 16 vues et cinq planches, empreintes et inspection.
- [Manifeste des captures](../../../../modeles/peugeot-205-gti/apercus/rendus.json) : paramètres, sources et images brutes/débruitées.
- [Validation du package d’intégration](../../../../modeles/peugeot-205-gti/validation-integration.json) : LOD, collision, pivots et mouvements.
- [Preuves LOD et aiguilles](visuels-integration/) : vues techniques et leurs paramètres. La caméra des aiguilles est avancée devant le volant ; aucune géométrie n’est masquée.
- [CI de la base du dépôt](qa-r6-ci-reprise.json) : défaut de checkout résolu, mais suites générales encore en échec avant cette livraison.
- [Journal de publication](../../205-GTI-PROGRESSION-2026-11-28.json) : commit exact, intégrité distante et résultat du workflow autonome.

## Aperçus

![Avant et arrière](../../../../modeles/peugeot-205-gti/apercus/exterieur.png)

![Poste conducteur et aérateur](../../../../modeles/peugeot-205-gti/apercus/cockpit-aerateur.png)

![Habitacle](../../../../modeles/peugeot-205-gti/apercus/habitacle.png)

![Six couleurs](../../../../modeles/peugeot-205-gti/apercus/six-couleurs.png)

![LOD](visuels-integration/lods-validation.png)

## Portée

Réception technique et visuelle d’un modèle autonome. Le LOD 2 conserve la silhouette, avec reflets et optiques davantage facettés en gros plan ; utiliser le modèle détaillé en cockpit. Le grain calculé par les nœuds Blender reste propre au fichier Blender : les aperçus des GLB emploient seulement les matériaux exportés. Le modèle est une reconstruction photographique, perfectible en galbes et détails. Le branchement au jeu, la physique de conduite et les performances matérielles restent à qualifier lors de l’intégration.
