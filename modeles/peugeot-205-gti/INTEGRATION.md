# 205 GTI r6 — contrat du modèle autonome

Ce dossier prépare l’asset à une intégration dans Bitume ou un autre moteur. Il fournit les géométries, les pivots, les matériaux et une démonstration d’instrumentation. Le branchement au catalogue de véhicules, à la conduite, à la physique et aux shaders du jeu reste une opération distincte. `integration.json` et `validation-integration.json` décrivent les fichiers effectivement livrés.

**État au 29 novembre 2026 : package, captures et preuves d’intégration terminés et qualifiés.** Les mesures et empreintes proviennent des exports r6 communs, dont le GLB principal compte **432 198 triangles**. La [synthèse r6](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/synthese-validation.json) et le [rapport d’intégration](validation-integration.json) documentent ces contrôles. Les empreintes et les vues techniques figurent dans la [réception finale](../../docs/reprise/rapports/205-GTI-R6-2026-11-29/README.md). Le résultat de publication et la qualification GitHub sont suivis dans le [journal de progression](../../docs/reprise/205-GTI-PROGRESSION-2026-11-28.json).

## Choisir une géométrie

| Fichier | Usage prévu |
|---|---|
| `peugeot-205-gti.glb` | Modèle détaillé, inspection rapprochée et cockpit. |
| `lod/peugeot-205-gti-lod1.glb` | Extérieur à distance intermédiaire ; cible de construction de 150 000 triangles. |
| `lod/peugeot-205-gti-lod2.glb` | Extérieur lointain ; cible de construction de 50 000 triangles. |
| `collision/peugeot-205-gti-collision.glb` | Volume de collision séparé, composé d’une coque convexe et de quatre cylindres de roues. |
| `collision/peugeot-205-gti-collision.json` | Sommets et faces de la coque, centres, rayons et largeurs mesurés des roues. |
| `integration/peugeot-205-gti-instruments-demo.glb` | Modèle détaillé avec un clip de six secondes pour les six aiguilles. |

Les LOD sont des fichiers autonomes. Leurs nombres de triangles **après export** et leurs empreintes figurent dans `integration.json`. Les matériaux PBR, les six variantes `KHR_materials_variants`, les noms des groupes mobiles et leurs transformations de repos sont conservés. Les détails intérieurs sont simplifiés : utiliser le modèle détaillé pour le poste de conduite.

### Mesures du package r6

| Export | Triangles | Taille exacte |
|---|---:|---:|
| Modèle détaillé | 432 198 | 7 772 220 octets |
| LOD 1 | 149 807 | 3 934 004 octets |
| LOD 2 | 50 614 | 1 498 332 octets |
| Collision, cinq parties | 496 | 28 400 octets |
| Démonstration des instruments, six pistes / six secondes | 432 198 | 7 775 536 octets |

Les deux LOD passent les contrôles de triangles et de normales, sans triangle dégénéré : [LOD 1](lod/validation-lod1.json), [LOD 2](lod/validation-lod2.json). Leurs écarts maximaux de boîte englobante par rapport au modèle principal sont de **0,21 mm** et **0,8734 mm**. Cette mesure porte sur l’enveloppe ; elle ne mesure pas la fidélité de chaque surface simplifiée. Le [validateur d’intégration](validation-integration.json) confirme aussi les six variantes de couleur et la conservation des matrices des groupes mobiles.

Les distances de changement de LOD ne sont pas imposées. Elles dépendent du champ de vision, de la résolution, de la taille projetée de la voiture et du matériel cible. La validation de l’asset mesure les réductions de géométrie, les enveloppes et les pivots ; elle ne mesure pas une cadence de rendu dans le jeu.

## Repère commun

Tous les exports utilisent le mètre. Dans les GLB et le JSON FERRO, `+X` pointe vers l’avant, `+Y` vers le haut et `+Z` vers la droite du véhicule. L’origine est au sol, à mi-empattement. Le fichier Blender utilise `+X` vers l’avant, `+Z` vers le haut et `+Y` vers la gauche. La conversion `(x, y, z) → (x, z, −y)` est déjà appliquée aux exports.

La pose globale s’applique au groupe `peugeot_205_gti`. Les pivots des roues, du volant et les ancrages de caméra sont décrits dans [README.md](README.md) et `modele.json`. Un changement de LOD doit reprendre la même pose globale et les mêmes transformations des groupes mobiles. Les matrices FERRO sont relatives au parent, enregistrées colonne par colonne ; `pivot_world` sert au contrôle de la pose de repos et ne constitue pas une translation à ajouter.

## Piloter les six aiguilles

Chaque aiguille possède un groupe `needle_<identifiant>` sous `interior`. La lame orange et son moyeu sont ses deux enfants. Les graduations et les chiffres restent fixes. Le GLB principal ne contient aucun clip et conserve la pose initiale ; le clip de démonstration est livré dans un fichier séparé.

| Identifiant | Groupe | Unité | Valeurs de référence | Angles imprimés correspondants |
|---|---|---|---|---|
| `speedometer` | `needle_speedometer` | km/h | 0 ; 220 | 225° ; −45° |
| `tachometer` | `needle_tachometer` | tr/min | 0 ; 8 000 | 225° ; −45° |
| `oil_pressure` | `needle_oil_pressure` | bar | 0 ; 2 ; 4 ; 6 | 150° ; 110° ; 70° ; 30° |
| `fuel` | `needle_fuel` | fraction | 0 ; 0,5 ; 1 | 150° ; 90° ; 30° |
| `oil_temperature` | `needle_oil_temperature` | °C | 50 ; 90 ; 140 | 150° ; 90° ; 30° |
| `water_temperature` | `needle_water_temperature` | °C | 70 ; 90 ; 110 | 150° ; 90° ; 30° |

Ces correspondances suivent les graduations de cette reconstruction. Elles ne constituent pas une calibration de capteurs Peugeot. Les points intermédiaires s’obtiennent par interpolation linéaire entre les valeurs de référence. La température d’huile nécessite notamment deux intervalles distincts. Le contrôleur borne les valeurs à l’intervalle imprimé et rejette les nombres non finis.

Pour chaque instrument, `integration.json` enregistre `pivot_gltf_m`, `axis_local_gltf`, `value_knots`, `angle_knots_degrees`, `rest_angle_degrees`, `angle_projection_scale` et `rest_rotation_xyzw`. Les axes sont des vecteurs unitaires dans le repère local du pivot. Le quaternion est stocké dans l’ordre glTF `[x, y, z, w]`.

Le cadran est légèrement incliné. Un angle imprimé `θ` se convertit en angle physique dans son plan avec `atan2(s × sin(θ), cos(θ))`, où `s = angle_projection_scale`. Conserver la continuité de l’angle autour de ±180°. Composer ensuite le quaternion de repos avec une rotation autour de l’axe local, d’angle **physique cible moins physique de repos**. Le calcul de référence, y compris cette projection, est fourni par `instrument_rotation()` dans `integration.py`.

Ne pas remplacer l’axe par un axe mondial ni déplacer les enfants séparément : la lame doit tourner autour de son moyeu sans quitter le plan du cadran. Le validateur contrôle les véritables sommets de la pointe, leur orientation vers les graduations aux positions 0 %, 50 % et 100 %, leur rayon, leur coplanarité et le retour au repos.

### Essayer une pose sans modifier l’original

Depuis ce dossier, Python standard suffit :

```bash
python3 integration.py peugeot-205-gti.glb --fraction 0.5 --output /tmp/205-instruments-milieu.glb
python3 integration.py peugeot-205-gti.glb \
  --values '{"speedometer":90,"tachometer":3000,"fuel":0.5,"water_temperature":90}' \
  --output /tmp/205-instruments-conduite.glb
python3 integration.py peugeot-205-gti.glb --rest --output /tmp/205-instruments-repos.glb
```

Partir du GLB principal au repos pour chaque essai. Les valeurs omises restent dans la pose de la source. `--fraction 0.5` désigne le milieu de la **plage de valeurs** de chaque instrument ; pour une graduation non uniforme, ce n’est pas nécessairement le milieu de l’arc. La commande exige un chemin de sortie différent du chemin source.

Le clip `gti_instruments_sweep` suit la séquence repos → 0 % → 50 % → 100 % → 50 % → 0 % → repos, avec une clé à chaque seconde. Les clés intermédiaires empêchent l’interpolation des quaternions d’emprunter le secteur court de 90° au lieu de parcourir les 270° du compteur et du compte-tours. Le clip ne déduit aucune valeur d’une simulation.

## Utiliser le volume de collision

La coque est une enveloppe convexe conservatrice de la surface peinte mesurée. Elle remplit l’habitacle et les passages de roues. Les rétroviseurs et les petites garnitures ne possèdent pas de volumes séparés. Les quatre roues sont représentées par des cylindres circonscrits à leur géométrie, avec centres et dimensions dans le descripteur JSON.

Ce proxy est séparé du modèle rendu. Le moteur doit créer ses propres formes physiques à partir de ces données et leur appliquer la pose du véhicule. Masse, inertie, suspension, friction, contact des pneus et collision des accessoires restent à configurer. Les cylindres ne sont pas des modèles de taches de contact.

## Reconstruire et vérifier

Construire d’abord les exports principaux, puis le package dérivé, depuis la racine du dépôt :

```bash
blender -b --factory-startup -t 3 --python modeles/peugeot-205-gti/generer.py \
  -- --output /tmp/205-gti-r6
blender -b --factory-startup -t 3 --python modeles/peugeot-205-gti/preparer_integration.py \
  -- --asset-dir /tmp/205-gti-r6
python3 modeles/peugeot-205-gti/valide_glb.py /tmp/205-gti-r6/peugeot-205-gti.glb \
  --output /tmp/205-gti-r6/validation.json
python3 modeles/peugeot-205-gti/valide_ferro.py \
  /tmp/205-gti-r6/peugeot-205-gti.ferro.json.gz /tmp/205-gti-r6/peugeot-205-gti.glb \
  --output /tmp/205-gti-r6/validation-ferro.json
python3 modeles/peugeot-205-gti/valide_couleurs.py /tmp/205-gti-r6 \
  --output /tmp/205-gti-r6/validation-couleurs.json
python3 modeles/peugeot-205-gti/valide_integration.py /tmp/205-gti-r6 \
  --output /tmp/205-gti-r6/validation-integration.json
```

La construction utilise Blender 4.3 ; les quatre validateurs utilisent Python standard. Le package dérivé enregistre les empreintes du GLB source et de ses propres outils. Après toute modification de géométrie ou de pivots, régénérer le package puis ses rapports. `--lod1` et `--lod2` permettent de modifier les cibles de simplification ; les chiffres de livraison sont toujours relus dans les GLB exportés.

Le workflow [qualification-205-gti.yml](../../.github/workflows/qualification-205-gti.yml) est configuré pour exécuter les validations sans Blender, vérifier les empreintes des sources et des captures, puis conserver les rapports. Son résultat sur le commit publié doit être vérifié séparément. Les preuves locales de réexport Blender et la réception des rendus réels complètent cette qualification.
