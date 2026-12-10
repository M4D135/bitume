# Rapport visuel des sols — mission sols-cockpit étape A4

10 décembre 2026, branche `agent/visuel-sols-20261210` (base `6b5d2fa7` = 0.2.458 en production).
Contrôle visuel seul : aucun code jeu ni shader modifié. Les réglages GLSL/WGSL restent à Claude (Mac/Naga).

## 1. Périmètre et pages comparées

| Côté | Page | SHA-256 vérifié |
|---|---|---|
| AVANT 0.2.458 | `git show 6b5d2fa7:dist/bitume.html` écrit dans `/tmp/opencode/visuel-sols/avant-02458.html` | `184c80045329b0cb84c70d705188948822c7ee0ed9b27c41cfc0f3b32868603e` |
| APRÈS 0.2.459 (FERRO 0.3.53, bibliothèque de sols WebGPU) | `/home/m4d135/work/bitume-qwen-20261117/bitume/dist/bitume.html`, clone non modifié | `8308aa0be19c628e216ce4d021fac63775c0a917247c7fdf535d6baf3c199256` |

Les deux empreintes ont été recalculées après les captures : le hash de la page AVANT capture est égal à celui
de `git show 6b5d2fa7:dist/bitume.html`, et le hash de la page APRÈS capture est égal au `dist` actuel du clone
(rien n'a touché au clone pendant la mission).

## 2. Méthode

Outil livré : `tools/qualification/visuel-sols-captures.mjs` (sous-commandes `capturer`, `analyser`,
`verifier-codec`). Chrome `/opt/google/chrome/chrome`, drapeaux de référence de la mission
(`--no-sandbox --disable-dev-shm-usage --enable-gpu --enable-unsafe-webgpu --ozone-platform=x11 --use-gl=angle
--use-angle=vulkan --enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE`), `VK_DRIVER_FILES`
pointé sur `/usr/share/vulkan/icd.d/lvp_icd.json`.

- **Backend** : `BITUME_JEU.rendu.stats.backend === "webgpu"` exigé et vérifié sur les deux pages, dans chaque
  famille (`session-*.json`, champ `sante`) ; `deviceLost: false`, 0 erreur console, 0 événement d'erreur dans
  toutes les sessions. Chrome déclare un adaptateur logiciel (« google swiftshader », fallback : true) ; la page
  ne permet pas de distinguer davantage le pilote Vulkan exact (lavapipe vs Vulkan SwiftShader de Chrome).
  La pile est identique aux deux pages, donc la comparaison est équitable.
- **Mode de capture** : `Page.captureScreenshot` n'a pas détruit le périphérique sous cette pile Vulkan
  (vérifié : `deviceLost` false après capture composite), mais le composite headless ne présente pas la toile
  WebGPU (composite transparent, 33 Ko) et `#scene.toDataURL` lit blanc (variance −1/0). Les poses sont donc
  lues dans la tâche de rendu par `copyTextureToBuffer` du swap chain vers un buffer mappé, puis PNG en page
  (`mode: lecture-gpu-copyTextureToBuffer` dans chaque `session-*.json`). C'est le mode documenté dans l'outil.
- **Pas de FPS matériel** : rendu logiciel. Les images valent pour la comparaison à poses identiques, pas pour
  la cadence. Aucun FPS n'est revendiqué ici.
- **Preuve d'identité des poses** : chaque pose porte une empreinte SHA-256 de tous ses paramètres
  (circuit, saison, moment, météo, qualité, vue, s, d, h, yaw, pitch, fov, position monde). Les dix empreintes
  AVANT et APRÈS sont égales (`memePose: true` dans `mesures-sols.json`). En plus, la pose
  `a-plaine/controle-repetition` est la pose `prairie-mi-distance` reprise dans la même session : son écart
  inter-versions (6.42/7.55/9.49 par canal, >8 à 22.01 %) colle à celui de `prairie-mi-distance`
  (6.50/7.58/9.56, >8 à 22.02 %) — le moteur est reproductible d'une session à l'autre.
- **Plancher de bruit** : même pose capturée deux fois dans la même session (mécanisme `CONTROLE` de l'outil,
  recopié par une ligne de `sed` sur le constant pour les autres familles ; sorties dans `sols-captures/`
  préfixées `bruit--`). Écart moyen par canal APRÈS, zone de sol :

  | Famille | Écart/canal R/G/B | Fraction > 8 |
  |---|---|---|
  | a-plaine (sec) | 0.212 / 0.155 / 0.202 | 0.56 % |
  | b-cimes | 0.016 / 0.018 / 0.020 | 0.03 % |
  | d-soleil (sec) | 2.000 / 1.851 / 1.673 | 0.06 % |
  | d-pluie | 35.251 / 30.006 / 24.522 | 89.9 % |

  Sauf pluie, le plancher est au moins dix fois plus petit que les écarts inter-versions mesurés : les
  changements rapportés sont réels. La scène de pluie est temporelle par nature (pluie, flaques, oiseaux) :
  son variation intra-session dépasse l'écart inter-versions (voir §3, famille d).
- **Zone mesurée** : sol seulement, x 5–95 %, y 55–95 % de l'image (le ciel est exclu). Statistiques : moyenne
  et écart par canal, luminance moyenne, fraction de pixels verts (g > 1.05·r et g > 1.05·b), chauds
  (r > 1.08·g et g > 1.02·b), éclat (luminance > 235), percentiles 99 et max. Cartes de différence APRÈS−AVANT
  en couleurs (R = +rouge APRÈS, V = +vert, B = −bleu, ×3).
- **Jugement en image** : montages AVANT/APRÈS/DIFF lus par colonne de poses, plus quatre zooms plein cadre
  (§4). Les PNG de contrôle sont dans `sols-captures/` ; les montages et zooms sont jetables (`/tmp`).

## 3. Résultats par famille

Lectures : `mesures-sols.json` (statistiques et diffs), `session-*.json` (santé, poses), captures
`avant--…`/`apres--…`/`diff--…`. Δ = APRÈS − AVANT.

### (a) Plaine/prairie — forets-du-pacifique, été, jour, sec

| Pose | Lum AVANT→APRÈS | Vert AVANT→APRÈS | Écart R AVANT→APRÈS | Diff > 8 |
|---|---|---|---|---|
| prairie-mi-distance | 83.4 → 76.5 (−6.9) | 16.9 % → 6.6 % | 20.6 → 15.6 | 22.0 % |
| prairie-lointain | 71.7 → 70.0 (−1.7) | 9.1 % → 7.8 % | 22.2 → 20.1 | 8.5 % |

Jugement : **mieux**. Le rideau vert aplati a disparu : à mi-distance l'herbe prend des touffes et des
marbrures ocre/brun organiques (fraction de pixels verts dominants divisée par 2.6), au loin le sol garde la
couleur de l'herbe mais avec grain et variations au lieu du plan vert uni. La chaussée est intacte (diff gris
sur la route). Aucun raccord artefactuel entre couches. Sol plus sombre de 6.9 de luminance à mi-distance :
matières lisibles, pas « trop sombre » sur l'image.

### (b) Circuit rocheux/neige — route-des-cimes, hiver, jour, sec

| Pose | Lum AVANT→APRÈS | P99 AVANT→APRÈS | Écart R AVANT→APRÈS | Diff > 8 |
|---|---|---|---|---|
| cimes-strates | 134.6 → 118.2 (−16.4) | 210.0 → 178.7 | 44.4 → 32.3 | 35.7 % |
| cimes-neige-roche | 173.0 → 159.5 (−13.5) | 200.0 → 189.1 | 22.1 → 37.2 | 33.8 % |

Jugement : **mieux**, avec réserves chiffrées. Les montagnes lointaines portent des strates de roche sous la
ligne de neige au lieu d'un blanc uni ; la pente amène roche et éboulis (bande granuleuse entre chaussée et
champ de neige) ; la neige garde son ondulé (dunes) au lieu du lisse. Deux réserves : (1) la neige est plus
sombre et moins écrêtée (p99 −31.3 et −10.9) — à juger sur Mac, pas un « trop sombre » sur l'image mais un
écart à connaître ; (2) deux observations localisées au §4 (bande lisse, striures).

### (c) Marseille — marseille, été, jour, sec

| Pose | Lum AVANT→APRÈS | Chaud AVANT→APRÈS | Diff > 8 |
|---|---|---|---|
| marseille-sable-terre | 87.5 → 86.9 (−0.5) | 0.3 % → 3.5 % | 4.5 % |
| marseille-corniche | 86.0 → 82.7 (−3.3) | 7.0 % → 11.0 % | 9.0 % |

Jugement : **mieux, discret**. Les bandes sable/terre passent d'un beige plat à un sol granuleux et plus chaud
(fraction chaude ×3 à ×1.6), luminance quasi inchangée, murs et chaussée intacts. Écarts inter-versions petits
mais au-dessus du plancher des scènes sèches (×5 à ×8). Pas de régression visible.

### (d) Soleil de face — sierra, été, jour, sec ; contrôle pluie

| Pose | Lum AVANT→APRÈS | Chaud AVANT→APRÈS | Diff > 8 |
|---|---|---|---|
| soleil-de-face-terre | 121.0 → 112.2 (−8.8) | 71.6 % → 71.1 % | 32.8 % |
| soleil-de-face-sable | 122.2 → 108.2 (−14.0) | 76.5 % → 72.2 % | 44.6 % |
| pluie-flaques-miroir | 72.4 → 69.7 (−2.6) | 39.7 % → 40.9 % | 56.8 % |

Jugement : **conforme à l'intention**. La terre et le sable secs perdent leur éclat lisse et deviennent mats
avec grain (macro-variations visibles), la teinte chaude de plein soleil est conservée (fraction chaude
inchangée à ±0.5 point), et l'éclat du soleil sur la chaussée (reflet de la route, pas du sol) est conservé à
l'identique. Le sol sec ne « miroite » plus au soleil de face : c'est le but de la bibliothèque.
Pluie : le miroir des flaques est conservé (taches claires réfléchissantes souples sur l'asphalte mouillé, visibles
dans `apres--d-pluie--pluie-flaques-miroir.png` et le zoom §4). **Mesure non concluante** sur cette pose :
l'écart inter-versions (17.0/14.9/11.6 par canal, >8 à 56.8 %) est *inférieur* à la variation temporelle de la
scène entre deux captures de la même page (35.3/30.0/24.5, >8 à 89.9 %). Le jugement pluie repose donc sur
l'image seule, pas sur le chiffre.

## 4. Régressions et observations (zooms plein cadre lus)

1. **Bandes lisse sur l'accotement, `b-cimes/cimes-strates`** : entre la ligne blanche et l'éboulis granuleux,
   un ruban de terre brun lisse, sans grain, court parallèlement à la route alors que tout le terrain voisin
   porte le grain de la bibliothèque. Hypothèse non vérifiée en code : cette nappe d'accotement aurait un
   `recipe` hors de la plage que la bibliothèque couvre (`smoothTerrainTint && (lightSoil || recipe>4.5&&recipe<5.5
   || recipe>2.5&&recipe<3.5)`, `src/moteur/renderer.js:1166`) et garderait l'ombrage plat précédent. À confirmer
   par Claude ; ce n'est pas un coupe-artefact mais une discontinuité de matière.
2. **Striures parallèles sur la bande rocheuse de pente, `b-cimes/cimes-neige-roche`** : les strates de la
   paroi lisent en stries régulières à l'angle rasant (risque d'aliasing en mouvement, non mesurable ici :
   poses fixes). À surveiller en course réelle.
3. **Feuillage légèrement plus chaud sous pluie et en plaine** : les canopies prennent une teinte plus chaude
   dans les diffs (speckle jaune/bleu sur les arbres). Cohérent avec une lumière indirecte renvoyée par le nouveau
   sol ; aucune régression lisible sur l'image, écart consigné.
4. **Neige plus sombre** (§3b) : p99 210→178.7 et 200→189.1 ; luminance −16.4/−13.5. Pas « trop sombre » sur
   l'image (la neige reste l'élément le plus clair de la scène) mais écart à valider sur Mac.
5. **Pas de popping mesurable** : poses fixes ; le popping exige un mouvement. Non couvert par cette mission.
6. **Pas de tranche entre couches au sens artefactuel** : aucune seam dure, aucun banding, aucune tranchée de
   couleur entre les couches lues sur les dix poses et les quatre zooms. Les transitions neige/roche et
   herbe/terre sont celles du design (pente, teinte d'hôte) et se lisent comme du paysage.

## 5. « Tranche trop » : jugement et propositions chiffrées pour Claude

Jugement : **aucune pose ne frise la tranche excessive** au point de réclamer un retourage des deux potentiomètres
du bloc sols. Référence exacte du bloc (le chemin « src/ferro/renderer.js » de la mission n'existe pas dans le
clone : le bloc vit dans `src/moteur/renderer.js`, marque FERRO 0.3.53, lignes 1162–1237 ; les six couches cuites
sont dans `src/ferro/webgpu-shaders.js`, `boot_bake.wgsl`) :

- teinte d'hôte : `src/moteur/renderer.js:1231` — mélange de 25 % de la chroma de l'hôte à luminance égale,
  atténué par la roche : `mix(..., .25*(1.-wRock))` ;
- macro-variation : `src/moteur/renderer.js:1232-1233` — `macro = noise(...)*.55 + noise(...)*.45` puis
  `base = gBase*(.80+.40*macro)` (amplitude ±20 %, longueurs d'onde ~30 m et ~200 m).

Proposition conditionnelle, à n'utiliser que si le regard Mac/Naga juge la limite neige/roche trop sèche :
pose `b-cimes/cimes-neige-roche`, écarts mesurés contre plancher de bruit 0.03 % (changement réel) :
écart-type R 22.1 → 37.2 (+15.1), p99 200.0 → 189.1, fraction de pixels >8 à 33.8 %. Le seul levier des deux
potentiomètres qui agisse sur ce contraste de valeur est l'amplitude macro : **.80+.40*macro → .86+.28*macro**
(amplitude 0.40 → 0.28, centre inchangé) ; la teinte d'hôte **.25** reste en place (elle pilote la chroma, pas
le pas de valeur neige/roche). Aucune de ces valeurs n'est appliquée ici : aucun shader n'a été modifié.
Hors potentiomètres, les deux points du §4 (nappe d'accotement, striures rasantes) relèvent d'autres correctifs
et sont remontés à Claude tels quels.

## 6. Limites

- Rendu logiciel (pile Vulkan logicielle de Chrome) : images valables à poses identiques, jamais pour la cadence.
- Poses fixes : ni popping, ni aliasing en mouvement, ni stabilité temporelle du sol en course.
- Famille pluie : mesure inter-versions non concluante (§3d) ; jugement sur l'image seule.
- Plancher de bruit non mesuré pour `c-marseille` et pour la page AVANT sauf a-plaine ; les scènes sèches mesurées
  donnent 0.02–2.0 par canal, ce qui borne a priori les planchers.
- Pilote Vulkan exact non identifié depuis la page (Chrome déclare « google swiftshader », fallback) ; pile
  identique aux deux pages.
- Jugement en image sur montages 1280×720 rééchantillonnés et quatre zooms ×2 ; un détail fin peut s'y perdre.
- Une session par famille (plus les contrôles bruit) ; pas de répétition inter-sessions au-delà de
  `controle-repetition`.

## 7. Livrables et reproduction

- `docs/reprise/rapports/sols-cockpit-20261210/RAPPORT-SOLS-VISUEL.md` (ce fichier),
- `docs/reprise/rapports/sols-cockpit-20261210/sols-captures/` : captures `avant--*`/`apres--*` (10 poses),
  `diff--*` (10 cartes), `composite-preuve-*` (composite headless, transparent : preuve du mode de capture),
  `session-*.json`, `rapport-captures-*.json`, `mesures-sols.json`, captures et sessions `bruit--*`
  (plancher de bruit intra-session),
- `tools/qualification/visuel-sols-captures.mjs` : `capturer` (Chrome WebGPU + CDP, poses, empreintes),
  `analyser` (codec PNG maison, statistiques de zone, cartes de différence), `verifier-codec`.

Reproduction : `node tools/qualification/visuel-sols-captures.mjs capturer --page <html> --etiquette avant|apres
--sortie <dir> --famille a-plaine,b-cimes,c-marseille,d-soleil,d-pluie` puis `… analyser --avant <dir> --apres
<dir> --sortie <dir>`. Plancher de bruit : même commande avec le constant `CONTROLE` de l'outil recopié sur la
famille voulue (`sed "s/const CONTROLE = { famille: 'a-plaine', nom: 'controle-repetition' };/const CONTROLE =
{ famille: 'FAMILLE', nom: 'controle-repetition' };/"`), sortie jetable hors dépôt.