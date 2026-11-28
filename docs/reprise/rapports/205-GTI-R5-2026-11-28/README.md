# Peugeot 205 GTI — réception de la révision 5

Travail commencé le 28 novembre, reprise et qualification finale le 29 novembre 2026 (Europe/Paris).
Livraison publiée et vérifiée au commit [`8c7bd8b`](https://github.com/M4D135/bitume/commit/8c7bd8ba1454eecf65f81205ae9550fe14b2780b). Le [journal de progression](../../205-GTI-PROGRESSION-2026-11-28.json) conserve la reprise.

## Modèle qualifié

Les sorties proviennent des huit sources dont les empreintes figurent dans `modeles/peugeot-205-gti/modele.json`.
Le GLB principal, les six GLB de couleur, le fichier Blender et le FERRO décrivent le même modèle :
**399 707 triangles de scène, 77 formes FERRO, zéro triangle dégénéré**.

- [Synthèse](synthese-validation.json) : résultats et empreintes des preuves.
- [GLB](validation.json), [FERRO](validation-ferro.json), [couleurs](validation-couleurs.json) : validateurs indépendants existants.
- [Blender/GLB](concordance-blend-glb.json) : buffer géométrique et hiérarchie identiques après réexport du fichier Blender ; les métadonnées de variantes de peinture sont exclues de cette comparaison.
- [Sources](sources-concordance.json) : huit empreintes identiques au manifeste d’export.
- [Dégagements](degagements-interieur.json) : 366 paires de maillages évalués, aucune intersection dans les zones aérateur/porte/combiné et planche/portes. Les marges mesurées concernent notre reconstruction.
- [Compression](compression-r5.json) : mêmes octets JSON après décompression, sans perte de précision géométrique.

La qualification de reprise a réutilisé les rapports GLB/couleurs et le réexport Blender v3 après vérification des empreintes des fichiers. Les deux comparaisons FERRO ont été exécutées après compression finale. Aucun nouveau modèle n’a été régénéré pour les images.

## Réception visuelle et provenance des captures

Les captures montrent les GLB réimportés dans une scène Blender vide, avec matériaux PBR exportés et sans réapplication du microrelief natif Blender. Paramètres : Cycles, 80 échantillons, largeur 1 600 pixels, AgX. Le débruitage OIDN est consigné avec les SHA-256 des images avant/après dans `modeles/peugeot-205-gti/apercus/rendus.json`.

La passe précédente s’est arrêtée après huit PNG, avant écriture de son manifeste. Leurs entrées ont été reconstruites explicitement depuis les sources figées et le journal de rendu. Les autres vues sont calculées séparément puis rassemblées. Cette récupération n’est pas présentée comme un enregistrement contemporain du premier rendu.

- [Journal interrompu](rendu-interrompu.log) et [journal complémentaire](rendu-complementaire.log).
- [Entrées récupérées](recovered-records.json) et [preuve des caméras du comparatif](comparison-camera.json).
- Le comparatif cockpit r4/r5 conserve caméra, exposition, résolution et éclairage de studio. Il montre la grille gauche désormais portée par la joue du tableau, ainsi que les aérateurs encastrés.

## Limites et périmètre

Ces vérifications qualifient les exports, leur cohérence et les corrections visibles. Elles ne certifient pas une fidélité issue d’un relevé constructeur, ni les performances en jeu. La révision reste un modèle de détail sans LOD, sans collision dédiée et sans animation des aiguilles.

La livraison est assemblée sur `568f8c427425ca3e27baa2edfe330eb2464a7a66`. Les sources du jeu, sa version, son build et son verrou FERRO sont conservés. La [CI de cette base](https://github.com/M4D135/bitume/actions/runs/46197287330) échoue au checkout à cause d’un ancien gitlink sans entrée de sous-module ; les tests du jeu ne s’exécutent pas. Le [rapport d’audit](audit-publication-base.json) documente cette limite distincte du modèle.

La [CI du commit r5](https://github.com/M4D135/bitume/actions/runs/46200375877) a été observée jusqu’à sa fin : les six jobs échouent au même checkout avant les tests. Le [rapport de publication](ci-publication.json) enregistre le commit exact, les jobs et le journal vérifié.
