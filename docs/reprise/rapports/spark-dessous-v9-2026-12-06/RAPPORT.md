# Mission « dessous du circuit » — spark-dessous-v9-2026-12-06

La capture de David (V9–V10, route-des-cimes) montrait deux phénomènes visuels :
**des bandes diagonales** sur le versant et **le dessous du circuit** visible depuis
le bas de la bordure. La mission demandait d'expliquer les deux, de scanner les
bords de tous les circuits du catalogue, de refermer proprement les vides restants,
et de produire rapport et preuves.

## 1. Bandes diagonales : ombres du moteur — rien à corriger dans `src/`

Capture A/B à pose imposée (`pose-sans-ombres.json`), seule différence :
`shadows`, `ombreLoin`, `ombreProche` et `contacts` désactivés côté rendu.

- `preuves/captures-sans-ombres/0000.png` (avec ombres) et `0001.png` (sans) ;
  jpg 13 et 14 de `preuves/rapport/`.
- Sans ombres, le versant devient uniforme : les bandes sont la **mappe des ombres
  portées**, ni triangles rasants, ni UV, ni normales, ni bug de `src/ferro/` ou de
  la géométrie émise. **Aucun correctif n'est nécessaire ni appliqué.**

## 2. Dessous du circuit : pieds de jupe flottants — refermés par soutènement

Le pied de la jupe (arête extérieure basse de l'accotement, à `ext + 4` de l'axe,
2,6 m sous l'arête extérieure de l'herbe) peut flotter au-dessus du terrain rendu :
on voit alors le dessous du circuit. La 0.2.447 fermait déjà les Lacets (plages
G 3452..3688 / D 3702..3991, murs jusqu'à 12 m). **Ce lot généralise le même
mécanisme à tous les circuits du catalogue**, en gardant les exclusions de la
mission (ponts, couverts, sauts, croisement du Grand Huit, chemins de terre).

### Modifications

- `src/decor.js`
  - collecte des rangées de pieds de jupe de **tous** les circuits
    (`rivesSoutenement`, libérée après emploi — `delete source.rivesSoutenement`) ;
  - `soutenementsLacets` devient le soutènement de **toutes** les rives flottantes :
    découpe aux lignes et diagonales des mailles du terrain (aucun quad à cheval sur
    deux mailles), référence = le relief réellement rendu (pieds enterrés de 6 cm
    maximum), exclusion des ouvrages et des chemins ;
  - sonde bon marché aux deux extrémités (seuil 0,30 m — celui du scan) avant les
    requêtes coûteuses : c'est elle qui tient les temps de construction (voir plus bas) ;
  - nappes `surfaceType: 'soutenement'` — **empreinte `solidesPhysX.extraire`
    inchangée** (elles sont déjà sautées à `src/solides-physx.js:139` et `:204`),
    vérifiée par `solides-physx-geometrie` (54 contrôles) et `-transport` (5215
    descripteurs identiques).
- `src/marseille-decor.js` : `grilleHabillage` ajouté au terrain (tuiles de 192 m,
  mailles de 24 m, `diagonalesInversees: true`) — le terrain de Marseille inverse la
  parité des diagonales et le fait inconditionnellement, sans test `organique`.
- `verifications/soutenements-lacets.test.mjs` : 18 vérifications réussies
  (route-des-cimes en trois configurations, témoin des Lacets s=3632, Grand Huit à
  zéro mur, pied rejoint les vrais triangles du terrain au double critère, Marseille).

### Scan des rives (`scripts/scan-jupes.mjs` → `scan-jupes.json`)

Seuil 0,30 m, été / qualité high / organique ; pieds recalculés comme `src/decor.js` ;
vérité du sol = **triangles du terrain rendu** (orail de mailles de 32 m), pas la
hauteur analytique.

| Circuit | Plages flottantes | Non refermées | Raison |
|---|---|---|---|
| route-des-cimes | 21 | **0** | — |
| larche | 7 | **0** | — |
| ovale-des-forges | 7 | **0** | — |
| marseille | 14 | 1 | chemin de terre sous le pied (D 4384..4400) |
| nord-atlantique | 3 | 2 | chemins de terre (G 4066..4086, G 8694..8716) |
| forets-du-pacifique, karst-et-lagon, sierra, baikal, grand-huit | 0 | 0 | aucun pied flottant |

**52 plages, 49 refermées, 3 exclues comme « voies basses »** (un chemin de terre
passe sous le pied : exclusion littérale de la mission). Tous les pieds sont
enterrés dans le relief rendu (Marseille : écart maximal −0,06 m).

### Performance (médianes, high / été / organique, circuits du catalogue)

| Circuit | Avant (0.2.447) | Après | Δ |
|---|---|---|---|
| route-des-cimes | 232 ms | 250 ms | +18 ms |
| marseille | 174 ms | 189 ms | +15 ms |
| larche | 6 719 ms | 7 198 ms | +479 ms (+7 %) |
| ovale-des-forges | 32 ms | 72 ms | +40 ms |
| nord-atlantique | 175 ms | 191 ms | +16 ms |

Sans la sonde des extrémités, la généralisation coûtait jusqu'à +3 232 ms sur
larche (+48 %) : la sonde est ce qui la rend tenable. `decor-allocation` et
`nappes-decor` : médianes 94,5 à 122,2 ms sur les quatre circuits du test,
**seuil de 150 ms tenu**.

### Captures (1240×800, nuit, été, sec, qualité high, WebGPU natif)

Comparaison pixel à pixel (`scripts/diff-captures.mjs` → `diffs-captures.json`,
seuil d'écart RGB > 12) :

| Paire | Pixels modifiés | Lecture |
|---|---|---|
| david-c3 (point de David) | **0** — sha256 identiques | soutènements des Lacets inchangés ✓ |
| vide-pres (G 4108..4270) | 12,8 %, boîte [255, 397, 985, 155] | le mur referme le vide ✓ |
| vide-loin | 0 | voir l'anomalie ci-dessous |
| marseille G 2084 | 1,75 %, boîte [495, 421, 248, 150] | mur du coteau ✓ |
| marseille D 4430 | 10,7 %, boîte [268, 26, 972, 525] | mur de 10 m ✓ |
| ovale D 360 | 8,8 %, bande [16, 249, 1213, 302] | mur de la mer ✓ |
| ovale D 620 | 8,7 %, bande [30, 244, 1162, 303] | mur de la mer ✓ |
| vp-mur (mur en face à 40 m) | 130 426 px, écart max 287 | gros plan du mur ✓ |

**Anomalie consignée telle quelle** : depuis la position de `vide-loin` / `vl-mur`
(62 m du mur, visée directe), les murs sont bien **émis** (+202 triangles, +2 appels
de dessin dans les deux builds) mais aucun pixel ne change. La sonde d'occlusion
(triangles de terrain seuls, sans végétation) montre une ligne de vue dégagée et la
projection place les murs dans le cadre ; la cause probable est une occlusion par le
décor de la séance (arbres, rochers) que la sonde hors ligne ne reproduit pas.
L'anomalie est cantonnée à ce point de vue : tous les autres points, les trois
circuits testés et le scan géométrique confirment le rendu des murs.

### Validations

- Suites de la mission, toutes à exit 0 : `soutenements-lacets` (18 vérifications),
  `solides-physx-geometrie` (54 contrôles, empreinte identique),
  `solides-physx-transport` (5215 descripteurs identiques), `route-des-cimes-decor`
  (9), `terrain-corrections` (3), `decor` (18), `nappes-decor`, `decor-allocation`
  (budget tenu), `decor-identite` (neuf scènes historiques).
- `python3 tools/check-ferro-lock.py` : FERRO 0.3.52, 35 modules de référence
  vérifiés — `src/ferro/` n'est pas touché par ce lot.
- Build 0.2.448 produit pour les captures (`python3 construire.py`), puis
  `dist/bitume.html`, `VERSION.json` et `SIZE.json` **restaurés à HEAD** : rien de
  ceci n'est commité.

### Preuves

- Curatées (924 Ko, versionnées) : `preuves/rapport/` — 15 jpg : capture de David,
  david-c3, vide-pres avant/après, vp-mur, marseille ×2, ovale ×2, paire ombres.
- Brutes (66 Mo, **non versionnées**, voir `.gitignore`) : `preuves/captures-*`,
  avec le `rapport.json` de chaque passage (triangles, appels, soutènements, erreurs).
- Scripts : `scripts/` — `scan-jupes.mjs`, `projection-plages.mjs`,
  `occlusion-vide-loin.mjs`, `diff-captures.mjs`, `pose-autres.mjs`,
  `capture-dessous.mjs` (circuit, départ et moment par variable d'environnement),
  plus `diagnostic-lacets.mjs`, `geometrie-vide.mjs`, `investigate-vide.mjs`,
  `trouver-pose.mjs`, `pose-david.mjs`.
- Données : `scan-jupes.json`, `diffs-captures.json`, `pose-*.json`,
  `diagnostic-lacets.txt`.

### Commit

`src/decor.js`, `src/marseille-decor.js`, `verifications/soutenements-lacets.test.mjs`
et ce dossier, en français. La mission exige « sans push ni mise en ligne »
(`MISSION-SPARK-DESSOUS-V9-2026-12-06.md`, étape 5) : ni `git push`, ni
`./deposer.sh`, contrairement à la consigne permanente de David du 2 décembre ;
la mission prime pour ce lot. La publication restera à faire sur demande.

### Outil de contrôle des images

La mission citait un `voir.py` absent du dépôt et de la machine. La vérification
des captures a donc été faite par comparaisons programmatiques :
`scripts/diff-captures.mjs` (écart pixel à pixel, boîte englobante, centroïde,
sha256), `scripts/projection-plages.mjs` (projection des pieds de mur dans le
cadre des caméras) et `scripts/occlusion-vide-loin.mjs` (ligne de vue contre les
triangles du terrain rendu).