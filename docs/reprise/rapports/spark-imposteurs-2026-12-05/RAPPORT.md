# Rapport du Spark — des forêts lointaines sans « rideau », 5-6 décembre 2026

Mission : `docs/reprise/MISSION-SPARK-IMPOSTEURS-2026-12-05.md`. Symptôme de David :
« trop de clipping sur la lumière de la végétation, on la voit arriver ». Objectif : la lisière
lointaine ressemble aux arbres proches, l'approche de 220 à 90 m ne montre plus de changement
visible, au même coût (≤ +5 % GPU au cockpit du Grand Huit, ≤ +10 % de cuisson et de mémoire GPU,
aucune suite cassée).

## Verdict en une ligne

Piste 3 livrée : un « séisme de feuilles » procédural (deux bruits de valeur par fragment, graine
par arbre, amplitude abattue quand le grain passerait sous trois pixels) rend au houppier cuit la
granularité d'ombre que les niveaux réduits de l'atlas lissent. `voir.py` : plus proche du
maillage, répétition masquée, grain excessif corrigé, aucun coût GPU mesurable (9,37 ms = 9,37 ms),
aucun biais de luminance, stabilité temporelle identique. La silhouette lisse reste : piste 1,
bloquée par le budget mémoire de l'atlas.

## Ce qui a été mesuré d'abord

1. **Imposteur ≈ maillage en statistique, pas en qualité.** À viewpoint égal (220 m et 160 m),
   octa et maillage diffèrent de moins de 1 % de pixels, même luminance, même gradient de
   végétation (`captures/mesure-lisiere.json`). Mais `voir.py`, à 160 m, sur les mêmes images :
   l'imposteur est un « rideau vert aplati » (silhouette lisse et découpée, texture papier,
   motif répété horizontalement, éclairage figé) ; le maillage a une silhouette irrégulière,
   du volume (translucidité, zones d'ombre et de lumière) et sa répétition est cassée par la
   variation angulaire. **Le défaut est propre aux imposteurs et il est qualitatif** : les
   statistiques par pixel ne le voient pas. C'est lui qu'il fallait corriger.
2. **Artefact de séquence de captures — méthodologie.** Deux runs du banc avec des listes
   `--essaim` différentes (220-90-10 contre 160-140-20) ne sont **pas comparables** : l'état
   d'historique (rampe de relais, phase) fait différer le premier plan et l'horizon d'environ
   11 % de pixels, indépendamment du shader. D'où deux builds aux shaders différents « identiques
   » au statistique (grilles cellule par cellule). **Toute comparaison A/B doit reprendre la même
   liste `--essaim`.** Les mesures valides de ce rapport utilisent toutes 220-90-10.
3. **Le biais +5/255 n'est pas le reflet photo.** Luminance des houppiers (masque octa contre
   sans-couronnes) : l'imposteur est plus clair que le maillage de +4,5 à +5,5/255 sur les 14
   trames. Capture A/B avec `--halo off` (branche `glint` coupée, `u.c1.w ≤ .5`) : le biais
   **augmente** (+6,06 en moyenne, +4,65 à +7,38). La branche photo n'y est pour rien. Cause
   non identifiée (candidates : ombre cuite `eclaire`, normales moyennées par les mips) — non
   corrigée par cette mission, inchangée par elle (Δ p3b−avant ≈ 0 dans le masque).

## Piste 2 — décalage du motif par arbre : mesurée, nulle, retirée

Implémentée d'abord (varying `decal` par arbre, échantillon `pig` décalé dans l'atlas B, garde
`pig.a > .02` vers la valeur mélangée). Mesures :

- Marqueurs v3/v4/v5 (canaux rendus dans la scène, lus dans le masque des houppiers) : l'alpha
  décalé est bright (135/157 après AgX, couverture ≈ 1) ; **les deux branches de `pigBrut`
  diffèrent vraiment** (|r−g| > 32/255 sur 16,5-18,3 % des pixels de houppier).
- Pourtant l'image ne bouge pas (APRES contre AVANT, séquence identique : ≤ 1/255 partout).
  Mécanisme : `pigment = .5 + (pigBrut − .5) × v.rayon.w` avec `v.rayon.w = ±detail`,
  `detail = 1 − smoothstep(.35,.9,distance×3.2/focale)`. À 220 m `detail = 0` (le pigment est
  **mathématiquement** plat) ; à 160 m ≈ 0,21 ; ≤ 0,47 dans toute la bande de relais. La
  différence de couleur retombe à ≤ 1-2/255.
- Cet aplatissement est **voulu** : il imite l'intégration `surfaceNoise` de FERRO — le maillage
  a le même pigment plat en distance. Relever `detail` sur l'imposteur seul le ferait sailler à
  la bascule : exactement « on la voit arriver ».
- L'expérience « garde retirée » (H1) avait d'abord lu un effet de 11 % — réattribué depuis à
  l'artefact de séquence (point 2) : grilles cellule par cellule identiques entre deux builds
  différents. La garde reste nécessaire (sans elle, `pig.r/1e-4` explose hors du houppier) ;
  dans la version retirée, elle n'apporte rien de visible.
- **Retirée** : `src/forets-octa.js` remis à l'état HEAD (rebuild = sha `4d9851f5…`, la page
  « avant »), ce qui supprime aussi un fetch de texture par fragment (« au même coût »).

Les teinte, échelle et rotation par arbre varient déjà (elles viennent de `forets.js`,
`attacher()`, et sont partagées par le maillage et l'imposteur) : rien à ajouter là.

## Piste 3 — « séisme de feuilles » : livré

Dans `src/forets-octa.js` (affichage uniquement, ni cuisson ni atlas touchés) :

- `hachage`/`bruit` (bruit de valeur de FERRO) déplacés dans `bases`, partagés cuisson/affichage.
- Nouveau varying plat `graine:vec2f` : deux hachages de la position de l'arbre (`centre.xz`),
  comme `leafUV+vAnchor.xz*.13` chez FERRO.
- Dans le fragment : `np = domUV×20 + graine×61.7` (position de surface + graine par arbre) ;
  `p1 = bruit(np)−.5`, `p2 = bruit(np+vec2f(23.17,9.43))−.5` ; la normale du houppier est
  perturbée par `vec3f(p1, p2, p1×.37−p2×.61) × séisme` ; `top` module de ±.15×p2, la
  transmission de ±.30×p1 (la lumière qui traverse les feuilles respire).
- **Amplitude avec plancher de 3 pixels** : `séisme = .30 × clamp(.30/max(|dpdx(np)|,|dpdy(np)|),0,1)`.
  Premier réglage (.32 sans plancher) : `voir.py` — plus proche du maillage, répétition cassée,
  mais « bruit visuel excessif », risque de scintillement (cellules de 1,3-2,5 px en bande de
  relais, proche de Nyquist). Le plancher abat l'amplitude là où le grain passerait sous 3 px ; la
  position reste fixée à la surface, seule l'amplitude varie avec la distance.

Verdicts `voir.py` (lisière 160 m, trois images : après / avant / maillage) :

- (a) après **plus proche du maillage** que avant : oui ;
- (b) grain excessif disparu **tout en gardant le volume** : oui ;
- (c) répétition du motif : **masquée**, aspect organique ;
- (d) silhouette : toujours lisse (attendu — voir « ce qui reste »).

Crépuscule dense (paire recapturée à options documentées, `--dense oui --moment crepuscule
--pente oeil --essaim 220-130-30`, page de base contre finale) : effet réel mais discret
(max 10-14/255, ~20 pixels > 2/255 par trame), **aucun artefact** (pas de bandes, taches ni
contours ajoutés). À contre-jour la modulation de transmission reste sous le seuil de
perception à cette distance — consigné, pas un défaut introduit.

## Piste 4 — seuil de bascule plus loin : écartée (analyse)

Le seuil vaut 143 m (`debut = 139`, bande de relais de 24 m). Le pousser plus loin (par exemple
170 m) laisserait les arbres de 143 à 170 m en maillage : plus de triangles (le maillage coûte
plus cher que le quadrilatère imposteur) → au-delà du budget ≤ +5 % GPU, et la zone « rideau »
démarrerait plus tôt, donc plus visible. Le rapprocher (120 m) ferait économie de GPU mais
rapprocherait le rideau du joueur — l'inverse de l'objectif. Pour le symptôme de David, la
piste 4 échange dans le mauvais sens dans les deux directions : écartée, sans capture.

## Qualification (toutes les portes)

- **Luminance** : Δ (p3b − avant) dans le masque des houppiers = −0,02 à +0,03/255 sur les
  trames 0, 6, 8, 13 — aucun biais introduit. Δ contre maillage inchangé (+4,35 à +6,97, le
  biais +5/255 documenté plus haut).
- **Stabilité temporelle** : écart moyen entre trames voisines (220→210 m) dans les houppiers :
  24,29 avant, 24,29 après — **identique**. Le bruit est figé à la surface : aucun scintillement
  ajouté (le risque signalé par `voir.py` au premier réglage est corrigé par le plancher 3 px).
- **GPU** (t3-ab-page, `T3_MODES=octa T3_TOURS=12 T3_FLUX=2`, Grand Huit, cockpit, 1280×800,
  qualité high, pages vérifiées par `ab.json`) : témoin `4d9851f5…` médiane **9,37 ms** (p95
  9,63) ; candidat **9,37 ms** (p95 9,63). **Δ = 0,00** — budget ≤ +5 % très en deçà. (Le candidat
  benché est `f958d8ef…` ; le build final `e1327980…` ne diffère que par un commentaire
  d'en-tête — rendu identique.)
- **Cuisson et mémoire GPU** : inchangées (aucune modification de cuisson ni d'atlas) → +0 %.
- **Suites** : tous les `verifications/*.test.mjs` en sortie 0, dont `forets-octa-matieres`,
  `forets-octa-transition`, `forets-parcelles`, `decor`, `vegetation` ; `check-ferro-lock` :
  FERRO 0.3.52, 35 modules de référence vérifiés. `src/ferro/` non touché.
- **Build** : `python3 construire.py` → `dist/bitume.html` sha `e1327980c6bea00d`.

## Ce qui reste (consigné, non corrigé)

1. **Silhouette lisse/découpée** — piste 1 (qualité de l'atlas). `casePx 72` → 26,9 Mo > budget
   23,36 Mo ; `casePx 66` → 22,5 Mo tient (+6 %) pour +3 % de définition — gain marginal.
   Échantillonner le niveau 0 en distance redonne des dents de scie mais scintille. Non fait.
2. **Biais +5/255** (imposteur plus clair que le maillage) — pas le reflet photo (mesuré).
   Candidates : ombre cuite (`eclaire`/`carte`), normales moyennées par les mips. Chantier
   distinct, à reprendre avec des marqueurs sur `eclaire`.
3. **Subtilité à 220 m et au crépuscule** — l'amplitude y est abatue de design (plancher 3 px) ;
   le plat restant à ces distances vient du moyennage des mips (résolution de l'atlas), pas du
   séisme.

## Images avant/après (dans `captures/`)

- Lisière 160 m : `avant-oeil-octa/0006.png` (avant) — `apres-p3b-lisiere/0006.png` (après) —
  `avant-oeil-maillage/0006.png` (référence maillage).
- Approche complète (après) : `apres-p3b-lisiere/0000.png` (220 m), `0006` (160 m), `0008`
  (140 m), `0013` (90 m) ; avant : `avant-oeil-octa/` mêmes trames.
- Crépuscule dense : `dense-crep-avant/` contre `dense-crep-apres/` (0002 = 160 m).
- Masques et mesures : `mesure-lisiere.json`, `mesure-imposteurs.json`.

## Reproduction

```bash
# captures (même liste --essaim pour tout A/B !)
node docs/reprise/rapports/spark-lumiere-bords-2026-12-05/scripts/suite-lumiere.mjs \
  dist/bitume.html SORTIE --mode octa --pente oeil --essaim 220-90-10
# differences et luminance
node docs/reprise/rapports/spark-imposteurs-2026-12-05/scripts/diff-png.mjs A.png B.png
node docs/reprise/rapports/spark-imposteurs-2026-12-05/scripts/luminance-vegetal.mjs …
# banc GPU
T3_MODES=octa T3_TOURS=12 T3_FLUX=2 node tools/qualification/t3-ab-page.mjs PAGE SORTIE
# jugement visuel
python3 /Users/david/Projects/voile/outils/spark/voir.py « question » IMG1 IMG2 [IMG3]
```