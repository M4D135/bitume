# Lumière de la végétation et dessous des circuits — proposition ChatGPT

Base examinée : `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2`, `main`, BITUME 0.2.446. Branche de livraison : `chatgpt/lumiere-bords-20261205`. La consigne de cette mission demande une PR vers `main`, sans fusion ni mise en ligne. Aucun module de `src/ferro/` n'est modifié et aucun fichier généré de `dist/`, `VERSION.json` ou `SIZE.json` n'est committé.

## État de réception

### Réception Mac et demande de contrôle de la CI

Le [rapport du Spark au commit `72804d2`](https://github.com/M4D135/bitume/blob/72804d2/docs/reprise/rapports/spark-lumiere-bords-2026-12-05/RAPPORT.md) reçoit le candidat `7f2827e` sur Mac, Chrome 158, WebGPU matériel Apple Metal-3. Les parois ferment le vide aux deux poses proches. Au cockpit du Grand Huit, la médiane GPU du mode octa est **9,3716 ms sur les deux versions**, avec 37 arbres en transition côté candidat. C'est un surcoût non mesurable dans ce protocole, pas une promesse de coût nul sur toutes les machines et toutes les scènes.

Le diagnostic du bug A est précisé : les images maillage et imposteurs concordent déjà en luminance globale (écart 0,05 à 0,18/255). Le relais par arbre fonctionne, mais son gain visuel est marginal sur ce parcours. La répétition du motif cuit et les contours plats/flous expliquent mieux le « rideau vert » décrit. Le Spark poursuit la variation des imposteurs sur sa branche ; aucun changement concurrent de leur atlas n'est ajouté ici.

La [qualification générale de `7f2827e`](https://github.com/M4D135/bitume/actions/runs/47503393601) et les [deux campagnes ciblées A/B](https://github.com/M4D135/bitume/actions/runs/47503393729) ont finalement réussi. Les échecs de présentation ci-dessous restent consignés comme historique. **35 autres contrôles sont rouges** : leur inventaire individuel et le protocole témoin sont dans [CI-35.md](CI-35.md), et les changements de workflow sont expliqués dans [WORKFLOWS.md](WORKFLOWS.md). La PR reste en brouillon ; rien n'est fusionné ni mis en ligne.

Les 35 replays sont maintenant reçus : **même premier blocage original sur main pour les 35 contrôles**, 28 comparaisons strictes concordantes et 7 couvertures différentes, relues et conservées comme inconclusives par le comparateur. Les 70 commandes échouent sans timeout, avec les commits et empreintes attendus. [Reçu individuel, données et limites](CI-35-RECEPTION.md). La [qualification de `8f17574`](https://github.com/M4D135/bitume/actions/runs/47579650098) passe les **299 suites Node**, la reconstruction et le démarrage WebGPU ; les [deux comparatifs ciblés](https://github.com/M4D135/bitume/actions/runs/47579650072) passent aussi. Les 35 campagnes originales restent rouges : leurs défauts sont reproduits, pas réparés dans ce lot.

### Contrôles de la première proposition

Correctifs écrits et **17 suites ciblées réussies**, dont les régressions végétation, géométrie, transport PhysX, rallye, Grand Huit et ombres. [Résultats et empreintes des sources](TESTS-INTEGRATION.json). La reconstruction du témoin reproduit le HTML de la 0.2.446, SHA-256 `2b669a4c8632e96a…`. Deux reconstructions successives du candidat donnent les mêmes HTML, VERSION et SIZE. Les 35 modules du verrou FERRO sont vérifiés.

Le test supplémentaire `nappes-decor` n'est pas vert sur cette machine. Trois paires intercalées sur le même cas Cimes dépassent aussi 150 ms dans la référence ; les durées sont dispersées. Ce cas ancien n'a pas d'identifiant `route-des-cimes` et ne construit aucun nouveau soutènement : il ne mesure donc pas le coût de nos parois. Les seuils restent inchangés et aucun gain n'est revendiqué ; [BORDS.md](BORDS.md) et [les mesures brutes](budget-cimes-intercale.json) détaillent le protocole.

Le Chromium disponible dans l'environnement local est un lanceur dont le binaire manque ; le téléchargement du navigateur de test est refusé par le réseau. La PR lance donc un scénario WebGPU avant/après dans GitHub Actions, avec les poses et les erreurs enregistrées. Le premier essai (`bf460968`, [Actions 47500712890](https://github.com/M4D135/bitume/actions/runs/47500712890)) a produit huit PNG B intégralement noirs, témoin et candidat, malgré des compteurs WebGPU actifs. Ces images sont rejetées : le succès du processus ne qualifie pas les pixels. Le lanceur reprend désormais le chemin avec fenêtre et copie de présentation déjà prévu dans le dépôt, conserve aussi l'export immédiat de la toile et rejette explicitement une page ou une toile noire. Le dernier essai et le rapport Mac cité plus haut remplacent l'état initial « réception à compléter » ; aucun gain de FPS ni transition invisible sur tous les circuits n'est revendiqué.

### Réception du navigateur logiciel

Le candidat `4fb150b` [démarre jusqu'à la course en Chrome WebGPU](https://github.com/M4D135/bitume/actions/runs/47502695843/job/145620103764), avec l'adaptateur réel Google SwiftShader. La [nouvelle série B](https://github.com/M4D135/bitume/actions/runs/47502695865) produit toutefois des images noires pour les deux versions, à la fois sur la page et dans l'export immédiat de la toile ; le contrôle de pixels les rejette. Ce n'est pas une réception visuelle du correctif. Un essai intermédiaire a également mis en évidence les options manquantes de premier lancement de Chrome avec fenêtre, désormais reprises des autres bancs du dépôt.

La configuration demandait jusque-là la présentation Vulkan/Mesa, alors que l'adaptateur WebGPU observé était SwiftShader. Cette divergence est une piste de diagnostic, pas une cause prouvée. Le workflow impose désormais la configuration complète `swiftshader-vulkan-blit`, sans forçage de l'ICD Mesa, et commence par la mire WebGPU indépendante du jeu. Mire et captures partagent le même affichage Xvfb. Une mire noire bloque la suite ; aucun résultat noir ne peut être accepté comme preuve des murs ou de la végétation.

## A — « trop de clipping sur la lumière de la vegetation, on la voit arriver »

### Causes probables initiales, précisées par les mesures Mac

Les lignes de diagnostic ci-dessous désignent la base `a8bc9d4`. Cette analyse structurelle a précédé les captures Mac. La répétition et la silhouette de l'atlas constituent désormais la piste principale du défaut perçu ; la différence de recette d'ombres existe dans le code, mais les captures du Grand Huit ne montrent pas de saut significatif de luminance à la bascule.

| Rang | Constat | Lignes en cause | Interprétation |
|---|---|---|---|
| 1 — cause structurelle certaine | Le masque remplace tout un lot de couronnes par des imposteurs à un seuil unique, sans transition | `src/forets-octa.js:341–347` | L'ensemble d'une parcelle peut changer de représentation sur une seule image. Le seuil dépend du champ et de la hauteur de rendu ; 135/143/151 m sont les valeurs du cadrage de diagnostic, pas des constantes universelles. |
| 2 — différence d'éclairage certaine, contribution visuelle à mesurer | Le shader d'imposteur reçoit l'ombre propre de l'atlas ; il ne reçoit pas les cartes du relief et des arbres voisins comme le maillage | `src/forets-octa.js:139–149`, rapport T3, section Limites | Une différence de luminance peut rendre la bascule particulièrement visible. Le correctif de transition n'ajoute pas les cartes lointaines à l'API du moteur verrouillé. |
| 3 — piste secondaire | L'atlas solaire proche possède sa propre emprise, distincte de l'ombre lointaine précalculée | `src/jeu.js:308,418,577`, `src/ombres.js:33–34,199–207` | À isoler par captures avec et sans cartes FERRO. Les 60 m de `ombres.js:13–15` concernent exclusivement les contacts des voitures et ne corrigent pas les houppiers. |
| 4 — phénomène proche distinct | La prairie sélectionne ses groupes selon la distance et un budget | `src/prairie-proche.js:144–154,196,225–250` | Portées de 10/22/32 m, augmentées du rayon des groupes ; cette sélection peut expliquer une apparition de détail près du joueur, sans prouver le saut d'une lisière à 140 m. Aucun seuil arbitraire de 143 m n'y est ajouté. |

### Correctif proposé

`src/forets-octa.js` conserve le seuil T3 comme centre et échelonne le relais sur 24 m. Dans chaque lot, un ordre déterministe distribue les arbres entre les deux représentations : chaque couronne est soit un maillage entier, soit un imposteur entier. La parcelle entière ne change plus sur la même image. Le détail proche reste prioritaire et les critères de champ, de portée, de saison, d'occlusion et de diagnostic demeurent actifs. Les maillages temporaires empruntent le flux public `fx.lots` de FERRO, branché à l'appel de rendu de `src/jeu.js`.

La première proposition de fondu par grain, commit `bf460968`, est retirée après relecture : les points reconstruits par l'atlas ne coïncident pas exactement avec les feuilles du maillage, donc les masques ne garantissent pas une couverture complète au milieu de la bande. Le relais par arbres entiers ne diminue pas l'opacité et rétablit le format d'instance T3 de 48 octets. Il ne constitue pas un fondu pixel par pixel : une couronne isolée peut encore changer de teinte à son propre seuil. Le shader T3 et sa limitation d'ombres restent inchangés.

L'ombre des lots source reste entière. Les maillages temporaires passent aussi dans la passe d'ombre. Le banc matériel du Spark, reçu après les tests Linux, mesure 0,00 % d'écart de médiane GPU à sa pose du Grand Huit, dans la limite de +5 % demandée ; cette seule pose ne mesure pas toutes les scènes.
Voir [VEGETATION.md](VEGETATION.md) pour les lignes du candidat, les tests de sélection réelle et les limites détaillées.

## B — « on voit le dessous du circuit pas de mur »

### Localisation et causes probables classées

La construction du catalogue puis `BITUME.virages.planifier` donnent un seul circuit à 20 virages : **route-des-cimes, Les Lacets de l'Aiglière**. V9 couvre environ s=2884–3002 m et V10 s=3292–3428 m. C'est une identification déduite du catalogue courant ; la capture originale mentionnée dans la mission Spark est extérieure au dépôt et indisponible ici.

| Rang | Constat | Lignes en cause à la base | Interprétation |
|---|---|---|---|
| 1 — géométrie mesurée | Les jupes de route descendent d'une hauteur fixe de 2,6 m, sans rejoindre le versant sous les branches empilées | `src/decor.js:612–615` | Près de s=3632 m, la rive gauche se termine environ 12,5 m au-dessus du terrain. Les virages précédents regardent cette branche supérieure. |
| 2 — facteur géométrique confirmé | Le terrain des lacets est adouci entre plusieurs branches de route | `src/route-des-cimes-decor.js:27–43` | Le versant continu est intentionnel et doit rester continu ; le rehausser aveuglément créerait des falaises ou obstruerait les branches basses. |
| 3 — hypothèse non retenue comme cause principale | Les glissières bordent la chaussée mais ne ferment pas le vide sous la plateforme | `src/circuit.js`, `src/decor.js`, `src/obstacles.js` | Ajouter des rails plus courts ou un mur au niveau du rail ne remplit pas le vide vertical mesuré sous la jupe. Aucun changement de limites de conduite n'est nécessaire pour ce défaut. |

### Correctif proposé

`src/decor.js` relève les vraies arêtes externes des jupes dans le seul secteur **Les Lacets**, s≈2894–4077 m, puis ajoute des parois de pierre jusqu'aux triangles du terrain effectivement rendu. Le pied suit les lignes et les diagonales de la grille, avec 6 cm d'enfouissement pour éviter une fissure à la jointure. Les ouvrages et les emprises des autres branches sont exclus.

Les parois sont ajoutées à la fin de la liste des nappes, sans déplacer ni modifier les chaussées, les bords, le terrain, les rails ou les indices historiques. Leur type explicite `soutenement` est exclu des deux chemins de préparation PhysX dans `src/solides-physx.js` ; ce sont des habillages hors chaussée et les contacts existants demeurent identiques. Les SHA-256 de l'extraction physique complète avant/après sont identiques dans les trois configurations contrôlées : été léger, été détaillé et hiver détaillé.

[BORDS.md](BORDS.md) détaille les 17 contrôles du nouveau test, les lignes, les limites de mesure et les empreintes avec les vrais itinéraires rallye installés.

## Relecture du Spark

[REVUE-SPARK.md](REVUE-SPARK.md) détaille les commits et les lignes examinés. Les anciens S2 et S3 ne sont pas repris : WGSL invalide, règles non raccordées, faux fondu de prairie pour S2 ; fonctions de réparation jamais appelées et tests qui recopient leurs calculs pour S3.

Le rapport `72804d2` a été lu intégralement. Le commit `389ae3d` reprend notre correctif sous le travail du Spark ; `8a8ef65` ajoute sa mission de variation des imposteurs. Les anciens S2/S3 rejetés ne sont pas confondus avec cette nouvelle vérification indépendante. Le code de variation reste au Spark et sera relu lorsqu'il sera publié.

## Qualification reproductible

Les tests ajoutés chargent les modules réellement utilisés par le jeu : `verifications/forets-octa-transition.test.mjs` et `verifications/soutenements-lacets.test.mjs`. Le contrôle du verrou est `python3 tools/check-ferro-lock.py`.

Le workflow général reconstruit désormais les sources d'une PR avant le démarrage et les quatre lots de tests. Les hashes des quatre HTML testés doivent correspondre à celui de l'agrégateur. Deux reconstructions successives doivent donner les mêmes fichiers. Pour `push` et `workflow_dispatch`, l'obligation historique de concordance avec les fichiers générés du commit reste appliquée.

Le workflow `qualification-lumiere-bords.yml` reconstruit la base et la proposition, puis lance :

```sh
PILOTE_WEBGPU=swiftshader xvfb-run -a node tools/qualification/lumiere-bords-captures.mjs PAGE_HTML DOSSIER_NEUF vegetation
PILOTE_WEBGPU=swiftshader xvfb-run -a node tools/qualification/lumiere-bords-captures.mjs PAGE_HTML DOSSIER_NEUF bords
```

Végétation : sept distances autour du seuil propre à la variante (−30, −12, −6, 0, +6, +12 et +30 m), trois modes (T3 normal, maillage, T3 sans cartes d'ombres FERRO), phase graphique fixe, caméra identique. Le dernier mode conserve l'ombre propre de l'imposteur ; il ne signifie pas absence de tout ombrage. Bords : quatre vues nocturnes du versant et des V9/V10. Les rapports consignent les caméras, le nombre de triangles, les transitions actives et les erreurs WebGPU. Ces captures ne sont pas un banc de performances matériel.
