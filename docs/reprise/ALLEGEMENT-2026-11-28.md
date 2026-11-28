<!-- Tri du 28/11/2026 : catalogue d'astuces demandé au Spark, chaque point vérifié dans le code de BITUME 0.2.355 et de FERRO 0.3.40 avant d'être retenu. -->

# Allègement et photoréalisme : ce qui existe, ce qui est faux, ce qui reste à faire

David, 28/11 : « trouve encore des techniques mathématiques Miyamoto, Nintendo, John Carmack et optimisation code à
la Linus Torvalds pour rendre le jeu le plus intelligent possible en gestion des ressources, codage malin et formule
3D et math astucieuse dans le but de faire le jeu le moins gourmand et le plus procédural de l'histoire du jeu vidéo,
il devra même tourner sur Amiga 500 sans aucune perte, utopique mais c'est le but […] tout en restant dans une
qualité similaire à un jeu AAA comme F1 2026 […] il faut travailler sur les textures, matériaux, éclairages ».

Méthode : le Spark a proposé 41 astuces (hors du plan FERRO 0.4, LOT 1 à 5, déjà arrêté). Chacune a été
cherchée dans le code. Sur les 41, environ la moitié existe déjà sous une forme ou une autre, et une dizaine sont
fausses ou sans gain. Le catalogue attribuait aussi des citations inventées à Carmack, à Torvalds, à Out Run, ainsi
que des conférences « SIGGRAPH 2022 Ubisoft » introuvables : rien de cela n'est repris ici. Une origine n'est citée
que lorsqu'elle est connue.

## 1. Déjà en place : ne pas refaire

| Idée du catalogue | Ce qui existe | Où |
|---|---|---|
| Préchauffage des pipelines | Chaque variante est rendue une fois avant la course ; cuisson d'amorçage `boot_bake` (0.3.40) | `src/ferro/webgpu-renderer.js` (`prewarm`, `bootBake`) |
| Réserves sans allocation | Particules en anneaux de taille fixe ; aucune allocation par image, contrôlé à part | `src/traces.js`, `verifications/effets-allocation.test.mjs` |
| Densité d'herbe selon la distance | Densité qui décroît avec la distance, surdensité dans le cône du regard du pilote | `src/herbe-gpu.js` |
| Ombres de contact | Occlusion analytique par boîtes sous les voitures, pénombre PCSS | `webgpu-renderer.js` (`uContact`, `penombre`) |
| Flaques et asphalte mouillé | Flaques, film d'eau et assombrissement dans le nuanceur `world` | `src/ferro/webgpu-shaders.js` |
| Imposteurs du public | Public lointain en quadrilatère d'écran | `src/ferro/crowd.js` |
| Graines déterministes | Tout le décor dérive de graines ; le déterminisme est contrôlé | `determinisme-scenes`, `determinisme-simulation` |
| Traces de pneus | 512 bandes qui s'effacent en 24 s | `src/traces.js` |
| Gouverneur de budget | Paliers de qualité dynamiques et mesure de la machine au premier lancement | `src/cadence.js`, `src/autoconfig.js` |
| Mesure GPU | `timestamp-query` quand l'adaptateur l'offre | `webgpu-renderer.js` |
| Tramage de sortie | Tramage avant quantification | `src/ferro/render-shared.js` |
| Cache d'ombres | Ombre lointaine gardée tant que le soleil ne bouge pas ; rendus statiques en cache | `webgpu-renderer.js` (`renderStatic`, `ombreLoin`) |
| Génération en tâche de fond | Route sans fin bâtie dans un Worker ; repli par tranches à 6 ms par image | `src/route-sans-fin-*.js` (0.2.347) |
| Budgets fixes « Amiga » | Budgets mesurés du décor et de l'herbe, banc à chaque version | `tools/budget-decor.mjs`, `tools/budget-herbe.mjs`, `tools/banc-navigateur.mjs` |

## 2. Écarté : faux ou sans gain mesurable

- **Fresnel « à quatre divisions » remplacé par un polynôme.** Schlick n'a aucune division : `(1 − cos θ)⁵` coûte
  trois multiplications. Le polynôme proposé est faux.
- **Tables de sinus et d'exponentielle en WGSL.** Sur GPU, `sin`, `cos` et `exp` sont des instructions natives, alors
  qu'une table coûte un accès mémoire, plus lent.
- **Virgule fixe 16.16 pour la physique.** La physique passe par PhysX (WASM, en flottants). En JS, les nombres sont
  des doubles et la virgule fixe ajouterait des décalages sans rien gagner.
- **Choix de qualité sans branche, masque de bits des modules.** Le gain se compte en dizaines de microsecondes, et
  aucun problème n'a été mesuré à cet endroit.
- **Herbe régénérée par quart d'écran.** Les brins sont calculés dans le nuanceur de sommets à chaque image, sans
  état : il n'y a rien à « garder de l'image précédente ».
- **Halo modulé par un champ de distance.** Sans fondement connu.
- **Suite de Sobol pour la fumée.** Les tirages par hachage sont déjà déterministes. Aucun amas n'a été observé.

## 3. Nouveau : vérifié absent du code

Les tailles sont données à la louche : S, quelques heures ; M, une journée ; L, plusieurs.

1. **Anti-crénelage spéculaire géométrique** (Kaplanyan et al., HPG 2016 ; Tokuyoshi et Kaplanyan, I3D 2019).
   - Principe : on élargit la rugosité selon la variation des normales à l'écran :
     `α² ← min(1, α² + min(2σ²(|∂n/∂x|² + |∂n/∂y|²), κ))`.
   - Valeurs de l'article : σ² ≈ 0,16 et κ = 0,18, à revérifier à l'intégration.
   - Où : nuanceur `world` de FERRO (carrosserie, asphalte mouillé, eau).
   - Effet : moins de scintillement des reflets fins.
   - Mesure : variance de la luminance d'une image à l'autre, sur des captures à horloge commandée (`tools/controle-visuel.mjs`).
   - Taille S.
2. **Ambiant en harmoniques sphériques du ciel** (Ramamoorthi et Hanrahan, SIGGRAPH 2001).
   - Principe : le ciel procédural est projeté sur 9 coefficients (ordre 2), soit 27 flottants, recalculés quand le
     ciel change. Ils remplacent l'ambiant uniforme et le dégradé haut/bas.
   - Où : `src/ferro/skies.js`, puis le nuanceur `world`.
   - Effet : lumière d'ambiance orientée (bleu du ciel en haut, rebond du sol en bas), pour un coût quasi nul.
   - Taille M.
3. **Peinture vernie à paillettes**.
   - Principe : un second lobe spéculaire pour le vernis, avec son Fresnel, et des paillettes tirées par hachage dans
     le repère de la caisse.
   - Où : matériau carrosserie de la 126 CK, puis de la 205 GTI, avec les couleurs demandées.
   - Taille S à M.
4. **Exposition automatique**.
   - Principe : moyenne logarithmique de la luminance par réduction, adaptation lissée et bornée autour de
     l'exposition actuelle.
   - Où : post-traitement de FERRO, avant AgX.
   - Effet : sorties de tunnel, nuit, aube et crépuscule de la démo.
   - Prudence : l'exposition par ciel existe déjà (`skies.js`). Il faut doser pour ne pas « pomper ».
   - Taille M.
5. **Double tampon des lots et des nappes à la bascule de la Route sans fin**.
   - Constat relevé en 0.2.347 : une image de 33 ms à chaque bascule.
   - Où : module canonique de FERRO.
   - Taille M.
6. **Imposteurs octaédriques pour les arbres lointains** (Ryan Brucks, Epic, 2018).
   - Situation : `src/bosquets.js` n'a que deux niveaux de détail géométriques.
   - À relier au chantier des arbres photoréalistes.
   - Taille L.
7. **Brume de chaleur** au-dessus de l'échappement et de l'asphalte en plein soleil.
   - Principe : une distorsion d'écran bornée à 2 ou 3 pixels.
   - Taille M, priorité basse.
8. **Flou de mouvement par vitesse d'écran**, seulement si le banc laisse la marge d'une passe de vitesses.
   - Taille L, priorité basse.

## 4. Amiga 500, honnêtement

Un Amiga 500 (68000 à 7 MHz, 512 Ko, puce OCS, ni FPU ni Z-buffer) ne peut pas afficher cette image, ni en
WebGPU ni autrement. L'esprit de la contrainte s'applique en revanche, et le jeu le suit déjà :
- budgets fixes ;
- aucune allocation pendant la course ;
- tout calculé depuis des graines ;
- une mesure au banc à chaque version.

Chaque lot ci-dessous garde cette règle : il n'est pris que si le banc ne recule pas.

## 5. Plan de lots

Ces lots touchent FERRO, dont BITUME garde des copies exactes sous verrou (`FERRO.lock`). Ils se font donc dans le
dépôt FERRO (`~/Projects/ferro`), puis les copies du verrou sont mises à jour.

| Lot | Contenu | Taille | Contrôle |
|---|---|---|---|
| A1 | Anti-crénelage spéculaire géométrique | S | captures à horloge commandée, avant et après ; banc des neuf circuits |
| A2 | Ambiant en harmoniques du ciel | M | captures jour, aube et nuit ; banc |
| A3 | Peinture vernie à paillettes, avec les couleurs de la 205 GTI | S-M | captures à contre-jour ; banc |
| A4 | Exposition automatique (tunnels, nuit) | M | luminance moyenne sur une séquence de tunnel ; banc |
| A5 | Double tampon des bascules | M | `banc-navigateur --mode sans-fin` : plus d'image de 33 ms à la bascule |

Ensuite, le plan FERRO 0.4 déjà arrêté (LOT 1 à 5) reste la suite. Les points 6 à 8 attendent le chantier des
arbres et une marge mesurée au banc.
