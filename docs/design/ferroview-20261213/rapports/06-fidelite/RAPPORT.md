# FerroView — reconstruction des volumes et du décor

## Statut de réception

Le 13 décembre 2026, David a rappelé l’exigence : « 100% pixel perfect pareil que les images référence ». Le candidat précédent 0.2.475 ne la satisfait pas. Ce nouveau lot reste **non validé visuellement**, jusqu’à réception des cinq captures du HTML matérialisé par la CI.

Le contrat demeure inchangé : 1672 × 941, DPR 1, tous les pixels RGB comparés, tolérance nulle, aucun masque, redimensionnement ou remplacement des références. Les tests de navigation et de géométrie ne valident pas la ressemblance. Aucun PNG de référence n’est embarqué dans le jeu.

## Changements proposés

- Rubans : face bombée sur deux axes, vrais biseaux et tranches, contours courbes conservés. Une compensation perspective garde chaque sommet sur le contour interactif ; le recul du liseré et l’espacement des couches tiennent compte de l’épaisseur. La capacité constante passe de 854 à 950 triangles par forme.
- Matière de l’interface : satin à la place du cuir métrique, dont les pores et plis devenaient des taches à la très petite échelle de l’overlay. Bord ambre, cœur chaud plus fin et halo transparent borné, sans retouche des shaders FERRO. Les cadres rectangulaires de focus DOM disparaissent seulement après le premier vrai dessin ; le contour 3D continue d’indiquer le focus.
- Décor privé : chaussée continue gris charbon, accotements et vibreurs raccordés, vraie section ondulée des glissières, 112 arbres dans plusieurs profondeurs, 64 feuilles au sol et ouverture à droite. Les six nouvelles formes respectent le cube FERRO, avec centre et taille rétablis dans les instances. La teinte automnale de ce seul décor est atténuée pour conserver la profondeur des frondaisons.
- Conditions : caméra spécifique pour placer la voiture à droite des réglages. La caméra Accueil était auparavant réutilisée et la voiture occupait le centre.
- Pneus de Pause : quatre modèles privés au profil arrondi. Slicks reste continu ; Inter possède cinq sillons longitudinaux ; Pluie possède 22 chevrons courbes ; Neige possède 192 crampons avec biseaux. Les parties sont une partition exacte de chaque peau fermée. Un tore continu souligne le pneu sélectionné. Les modèles et pigments de course sont conservés.
- Voiture d’exposition : roues détaillées et livrée privée préparée dans un module séparé. Les éléments communs de la monoplace de course sont conservés.
- Texte : inclinaison des libellés d’Accueil sur leur support, sans transformer le rectangle de la commande ; césure du libellé Moment ajustée.

## Périmètre et coûts à recevoir

Tous les nouveaux registres restent inertes au chargement ; leurs formes sont enregistrées avant la création du renderer et uniquement dans la branche opt-in FerroView. Aucun autre renderer ni séance de course n’est créé.

Le décor proposé représente 396 instances et 394 104 triangles, dont 384 596 pour 112 arbres. Les quatre pneus exposés utilisent 18 partitions et 70 240 triangles, contre 25 904 dans 0.2.475. L’anneau ajoute une forme et 1 536 triangles dessinés lorsque la sélection existe. Ces chiffres décrivent la géométrie ; ils ne sont pas une mesure de temps GPU ni de performance matérielle.

Les 35 modules verrouillés FERRO 0.3.57 sont vérifiés identiques. Physique p64, données des circuits, préférences et roues de course ne changent pas. La miniature continue d’utiliser le relief et le tracé réels.

## Qualification

La CI conserve son parcours réel des cinq écrans et le comparateur strict. Elle ajoute trois contrôles ciblés : pneus, décor et livrée de présentation. Aucun délai, seuil, référence ni scénario visuel n’est assoupli par ce lot.

Construction locale : **0.2.476**, 20 085 458 octets, 5 466 145 compressés, SHA-256 `119a9f66cf54d3d3add43f050c6d62b53c09848409d0a92a441f3da990a292ec`. Deux constructions successives reproduisent à l’octet près HTML, VERSION et SIZE.

Contrôles locaux : 16 géométrie/projection/cycle, 4 UI, 7 île/Worker, 10 pneus, 8 décor, 4 livrée. Une intégration supplémentaire des modules réels vérifie le catalogue de formes et les tailles d’uploads sur trois vues, avec 112 formes privées réservées. Les 35 modules verrouillés restent identiques. La livrée ajoute deux formes de 1 676 triangles au registre ; le remplacement de la coque ajoute 112 triangles et une instance au véhicule. Les roues plus détaillées ajoutent 11 520 triangles au modèle exposé.

Réception du HTML `33701803544fb7aabc14cdd3d7b6f88a52e0c14a`, run [49157215844](https://github.com/M4D135/bitume/actions/runs/49157215844), artefact 16695056033 : **5 PNG valides, 85/85 contrôles fonctionnels réussis**. Capture totale 736,17 s. Les quatre menus sont en Auto, Pause en Légère, Native partout. Pause : physique figée 43,94 s et deux dessins overlay, changement de pneus et reprise vérifiés. Intégrité ZIP, arbre et empreinte HTML conformes ; le HTML distant a aussi été relu séparément et comparé à la construction locale.

La comparaison stricte, recalculée indépendamment, refuse encore les cinq vues (`different_rgb`). Elle est la seule étape CI en échec. Aucun résultat de performance matérielle : ces captures utilisent SwiftShader. Claude rapporte séparément six suites et cinq captures réussies sur Apple Metal après fusion expérimentale avec FERRO 0.3.65, mais relève lumière et matériaux trop sombres.

La partition rouge/blanc de carrosserie de cette étape est retirée dans 0.2.477 à la demande de David et Claude. Cette capture ne représente donc pas la livrée finale de la Fusée.

## Limites connues avant capture

La forêt, les voitures, les pneus et la lumière sont encore des reconstructions procédurales différentes du générateur des concepts. Le grain fin de la gomme n’est pas reproduit. La Pause conserve le véritable arrière-plan et le cockpit de la course, lesquels dépendent de la séance et diffèrent du concept fixe. Rien dans ce lot ne démontre une égalité de pixels.

Branche de test : `agent/ferroview-menus-suite-7fa23c64`. Aucune fusion ni mise en production.
