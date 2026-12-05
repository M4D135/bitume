# B — dessous des Lacets et absence de soutènement

Base : `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2` (`main`, 0.2.446). Diagnostic et correctif du 5 décembre 2026. Le signalement est celui de David : « on voit le dessous du circuit pas de mur ». Les parois proposées sont un habillage du vide mesuré ; les surfaces de conduite et les contacts PhysX sont conservés.

## Localisation déduite, capture originale indisponible

La construction des circuits du catalogue, puis l'appel réel à `BITUME.virages.planifier`, identifient un seul circuit à vingt virages : `route-des-cimes`, **Lacets de l'Aiglière**. La préparation suit le jeu : création, adoucissement du relief, pose des sauts, limites des bords et installation des chemins de rallye.

| Virage | Début, en mètres | Fin, en mètres | Sommet, en mètres |
|---|---:|---:|---:|
| V9 | 2883,86 | 3001,85 | 2941,86 |
| V10 | 3291,84 | 3427,83 | 3358,84 |
| V11 | 3623,82 | 3757,82 | 3688,82 |
| V12 | 3953,81 | 4093,80 | 4022,80 |

Le lieu `n:3`, **Les Lacets**, s'étend de s=2894,45 à 4076,57 m. Sa description prévoit déjà des murs de pierre entre les branches. Les V9 et V10 regardent les branches supérieures ; le dessous visible peut donc appartenir à V11 ou V12. La capture `capture-david-2026-12-04-dessous-circuit.webp` mentionnée par la mission Spark est extérieure au dépôt et indisponible dans cet environnement. L'identification n'est pas une confirmation de cette capture exacte.

## Causes probables classées

Les lignes de cette section désignent la base `a8bc9d4`.

1. **Vide géométrique mesuré sous les jupes.** `src/decor.js:612–615` impose `y1 = y0 - 2.6`. Les accotements ne rejoignent pas automatiquement le terrain. Sur les branches empilées, la jupe s'arrête jusqu'à environ 12,6 m au-dessus des triangles du versant réellement rendu.
2. **Relief continu volontaire entre les branches.** `src/route-des-cimes-decor.js:27–43` lisse l'ancienne falaise artificielle en escalier. Cette correction de terrain est cohérente, mais aucune paroi n'assure le raccord entre les plateformes hautes et le versant. Remonter le terrain sans restriction risquerait de recréer la falaise ou d'obstruer une branche basse.
3. **Les rails ne ferment pas le dessous de la plateforme.** Les glissières et leurs poteaux sont créés au niveau des bords de chaussée dans `src/decor.js`, tandis que `src/obstacles.js` définit les volumes de collision. Ces volumes n'ajoutent pas de triangles sous l'accotement. Le contrôle de `src/circuit.js` ne révèle pas de rupture du tracé expliquant le vide ; les limites de conduite n'ont pas besoin de changer.
4. **Découpage du terrain près de la route : risque générique, non retenu ici.** Le générateur omet les cellules dont les quatre sommets sont à moins de 18 m de l'axe (`src/decor.js:1537`). Aux rives réparées, le test retrouve au contraire un triangle de terrain sous chaque pied, y compris entre deux rangées. Le correctif ne modifie pas ce découpage.

### Mesure sur les triangles réellement produits

La mesure du sol utilise une intersection barycentrique indépendante sur `decor.nappes` de type `terrain`, et non seulement la fonction analytique de relief.

| Rangée source | Rive | Altitude du pied de jupe | Altitude du terrain | Vide |
|---|---|---:|---:|---:|
| s=3631,823 m | gauche | 204,725 m | 192,160 m | **12,565 m** |
| s=3963,807 m | droite | 226,096 m | 213,720 m | **12,375 m** |

La première rive est située vers `[1323.340, 204.725, -2183.510]`. Une pose utile depuis la branche basse est `[1339.190, 182.2, -2142.546]`, visant cette rive vers y=202 m. Les captures WebGPU avant/après de la PR doivent juger le résultat nocturne ; ces mesures ne remplacent pas cette réception visuelle.

## Correctif et limites précises

### `src/decor.js`

Les lignes suivantes désignent le candidat de cette PR.

- **384, 490, 695–709** : retenir les arêtes externes des jupes réellement émises, uniquement pour `route-des-cimes` et pour les segments entièrement dans le lieu Les Lacets. Les raccords et coupures existants sont ainsi respectés.
- **717–778** : construire les parois de pierre entre ces arêtes et `terrain.solRendu`. Le pied est découpé à chaque ligne et diagonale de la grille de terrain ; les pans suivent les faces planes au lieu de sauter d'un échantillon à l'autre. Le pied est enfoui de 6 cm pour fermer la jointure. Aucun triangle dégénéré n'est envoyé.
- **720–755** : exclure les intervalles des ponts, couverts et sauts, puis les emprises des autres branches et des chemins de rallye. Les trois chemins de terre réels sont installés dans le test. Le second commence à s≈3959,82 m ; son voisinage est donc contrôlé explicitement.
- **773** : type explicite `soutenement`, sans herbe sur la paroi. La matière de pierre existante est utilisée ; aucun shader ni module moteur n'est ajouté.
- **4124** : ajouter ces nappes à la fin de la liste de rendu. Tous les sommets, indices et positions des anciennes nappes restent inchangés, ainsi que l'ordre dont dépendent les identifiants physiques.

Le correctif se limite au lieu identifié. Il ne prétend pas résoudre tout dessous ouvert sur tous les circuits. Il préserve notamment le saut du Grand Huit et les ouvertures de ponts et tunnels. `src/circuit.js`, `src/obstacles.js` et `src/route-des-cimes-decor.js` n'ont pas été modifiés.

### `src/solides-physx.js`

**139 et 204** : ignorer explicitement `surfaceType === 'soutenement'` dans l'installation directe et dans l'extraction destinée au Worker. Les parois ferment le rendu en dehors des voies de circulation ; elles n'ajoutent pas une collision nouvelle. Les formes physiques existantes demeurent intégralement identiques.

## Qualification effectuée

`node verifications/soutenements-lacets.test.mjs` : **17 contrôles réussis**, en été léger, été détaillé et hiver détaillé. La suite charge les modules de production et vérifie :

- le circuit à vingt virages, des parois présentes sur les deux rives, les intervalles autorisés et l'absence de changement du tracé ;
- les coordonnées finies, les normales unitaires orientées vers l'extérieur, les bornes de visibilité et l'absence de triangle dégénéré ;
- le raccord de tous les pieds aux vrais triangles du terrain, aux extrémités et à trois points intérieurs de chaque arête ;
- l'absence de paroi dans la chaussée basse et les chemins de terre ;
- l'égalité intégrale des géométries transmises aux chemins PhysX direct et Worker avec ou sans les nappes de soutènement ;
- une visée horizontale à mi-hauteur du grand vide : elle traverse l'ancien décor près de la rive et rencontre désormais la pierre à 5 m ;
- l'absence de soutènement ajouté au Grand Huit.

Les huit suites existantes suivantes passent également : `route-des-cimes-decor`, `terrain-corrections`, `solides-physx-geometrie` (54 contrôles), `solides-physx-transport`, `rallye-relief`, `rallye-traces`, `rallye-croisement` et `decor-identite`.

Le test de budget `nappes-decor` échoue localement sur la médiane Route-des-Cimes : 162,8 ms, puis 155,9 ms, pour un seuil de 150 ms. Une exécution intercalée avec **le code original de `decor.js` à `a8bc9d4`** échoue déjà sur Val-Brûlé à 181,3 ms. Cette machine partagée ne permet donc pas de certifier le budget temporel. Le test et son seuil restent inchangés. Aucun gain de performances ni budget matériel Apple M5 n'est revendiqué.

`node --check` sur les deux modules modifiés et `git diff --check` passent.

### Comparaison intercalée du cas Cimes de `nappes-decor`

Une mesure complémentaire utilise trois paires de processus Node neufs, référence `a8bc9d4` puis candidat. Chaque processus effectue exactement trois créations `C.creer(73, {theme:'cimes', longueur:9700, nom:'Route-des-Cimes'})`, suivies de `D.construire(c)`, avec les mêmes modules et options que le cas Cimes du test. Les autres circuits du test ne sont pas exécutés auparavant : cette comparaison inclut donc le démarrage à froid du générateur et n'est pas assimilée à une réception du budget de la suite complète.

| Paire | Trois durées référence, en ms | Trois durées candidat, en ms | Médianes référence / candidat, en ms |
|---|---|---|---|
| 1 | 304,07 ; 288,14 ; 183,99 | 236,52 ; 286,68 ; 166,08 | 288,14 / 236,52 |
| 2 | 251,05 ; 274,24 ; 170,67 | 206,44 ; 324,72 ; 180,80 | 251,05 / 206,44 |
| 3 | 213,92 ; 179,53 ; 145,01 | 212,16 ; 184,29 ; 158,27 | 179,53 / 184,29 |

La référence dépasse elle aussi 150 ms dans les trois processus. Ces séries ne montrent pas un franchissement nouveau du seuil attribuable au correctif ; leur dispersion empêche de conclure à un gain ou de chiffrer finement un surcoût. Les [séries brutes](budget-cimes-intercale.json) sont conservées sans arrondi.

**Ce test crée un ancien circuit procédural de thème `cimes`, pas la partition `route-des-cimes`.** L'identifiant `c.id` est absent et le nombre de nappes `soutenement` reste nul dans les six processus. Le test ne mesure donc pas le coût de construction des nouvelles parois des vingt virages. La qualification de leur coût en situation reste distincte ; le test géométrique charge, lui, la bonne partition avec `B.routeDesCimes.creer()`.

## Preuve physique avant/après

[physx-bords-avant.json](physx-bords-avant.json) et [physx-bords-apres.json](physx-bords-apres.json) sont identiques octet pour octet. La référence exécute les versions originales de `src/decor.js` et `src/solides-physx.js` à `a8bc9d4` ; le candidat exécute les fichiers corrigés. Les autres modules et les chemins de rallye sont identiques. Les trois constructions utilisent `vegetation:false`, `arbres:0`, avec les réglages de qualité, saison et décor organique indiqués dans les JSON ; `neigeVolume` suit le réglage organique.

L'empreinte SHA-256 couvre l'objet complet de `BITUME.solidesPhysX.extraire(c, decor)`, avec le nom et les octets de chaque tableau typé, les métadonnées, les identifiants et les statistiques. L'ordre des clés d'objet est trié avant hachage ; l'ordre des tableaux est conservé.

| Configuration | SHA-256 commun avant/après |
|---|---|
| été léger | `8956b566d9fc6c831ef3b2d7b6001469fa4044f7badc1bbfbaf8d193f6545c1a` |
| été détaillé | `7960f2f2416afce14bb2cdd476831f51028f977bd4e22eff5f6cac4464f9990a` |
| hiver détaillé | `0e556472adfefa382129affb725fde5405a56d74f234eda11a46f60768e161b9` |

## Relecture du Spark

La revue de S3 a confirmé que ses fonctions de raccord n'étaient pas appelées, que son contrôleur n'était pas inclus dans la construction et que ses tests recopiaient les calculs. Aucun de ces correctifs n'est repris. Le nouveau travail est contrôlé sur les nappes effectivement produites, sans retoucher le moteur verrouillé. La branche `spark/lumiere-bords-20261205` devra être relue dès qu'un nouveau commit de code y apparaîtra, comme demandé par David.
