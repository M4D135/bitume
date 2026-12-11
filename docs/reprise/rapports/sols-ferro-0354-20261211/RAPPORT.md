# Rapport sols FERRO 0.3.54 — contrôle visuel et réponse à la question de Claude, 11 décembre 2026

Mission : propagation de FERRO 0.3.54 (branche `claude/ferro-sols-20261210`, commit `c8fdf11` de Claude —
shaders régénérés par Naga ; version/verrou/dist/budget côté Spark, commit `c390313`), contrôle visuel à
poses identiques demandées par Claude (cimes-neige-roche, cimes-strates, plaine, marseille), et réponse à sa
question : « Si la bande brune reste, donne-moi le materiau exact des sommets de cette nappe. »

## Qualification Bitume

- Propagation : `tools/install-ferro.py bitume` — 35 modules identiques ; `tools/check-ferro-lock.py` :
  « FERRO 0.3.54: 35 reference modules verified ». Fichiers changés : `FERRO.lock.json`,
  `src/ferro/engine.js`, `src/ferro/webgpu-shaders.js`, `src/moteur/renderer.js`. Physique p64 intacte
  (cœur physique hors propagation).
- Suite complète Bitume : **336/337** sous conditions CI (`BITUME_HTML` exporté) — seul
  `nappes-decor` rouge sous charge, **vert en relance seule** (médianes 46,8–70,9 ms contre seuil 150 ms,
  marge 2 à 3) : seuil de temps borderline sur runners partagés, garde non retouchée.
- `BUDGET_MS` de `tests/ferro/boot-bake-webgpu.py` porté de 0,3 à 6 ms sur mesure GPU Mac réelle fournie par
  Claude (0.3.52 = 0,27 ms, 0.3.54 = 4,6 ms, une seule fois au démarrage) — commité dans la branche FERRO.
- Build Bitume : **0.2.462 → 0.2.463**, 19 859 281 octets, sha256 `ff28a77e6d826841…`.
- CI : run 48891731583 rouge sur le lot 3 (`nappes-decor`, même seuil borderline ; Node du runner v24.22.3).
  Redeploiement suspendu jusqu'à un run vert ; relance demandée par relais (les journaux et artifacts
  renvoient 401 sans jeton ; le workflow porte l'annotation des suites en échec).

## Verdicts visuels (WebGPU logiciel Spark, poses identiques prouvées par l'outil, 7 mesures)

Outil : `tools/qualification/visuel-sols-captures.mjs` (famille `a-plaine,b-cimes,c-marseille`, avant =
0.2.462, après = 0.2.463). Écarts moyens par canal (apr >8 : part de pixels > 8) :

| pose | écart moyen R/G/B | >8 |
|---|---|---|
| cimes-strates | 1.721 / 1.629 / 1.318 | 1,97 % |
| cimes-neige-roche | 3.710 / 3.372 / 2.342 | 2,35 % |
| marseille-sable-terre | 0.012 / 0.009 / 0.006 | 0 % |
| marseille-corniche | 0 / 0 / 0 | 0 % |

- **Neige plus claire : confirmée** (cimes-neige-roche) — la neige redevient blanche avec ses sastrugi ;
  l'assombrissement du contrôle 0.3.53 (p99 210 → 179) est corrigé.
- **Strates : confirmées** — la roche du milieu et des montagnes lointaines montre des plaques irrégulières ;
  plus de stries régulières à l'angle rasant sur les poses fixes.
- **Plaine : aucun retour arrière** — l'herbe reste lisible (touffes, marbrures), chaussée intacte.
- **Marseille : inchangé** (écarts ~0) — les familles sable/terre n'étaient pas visées par 0.3.54.
- **La bande brune d'accotement RESTE** sur cimes-strates (bande lisse entre chaussée et neige, côté droit
  de la pose) — la question de Claude s'applique.

## Réponse à Claude : le matériau exact des sommets de la nappe de la bande

Extraction : `extraire-matiere-accotement.mjs` (décor Route-des-Cimes, graine 73, thème cimes, 9 700 m,
`construire(c, {saison:'hiver'})` — le même appel que la scène du jeu, `src/jeu.js:573`). Stride 13 de
`src/decor.js` : [0..2] position, [3..5] normale, [6..8] non utilisés (zéro), [9] matériau, [10..12] couleur.

- **Nappe** : `surfaceType: 'accotement'`, `vertexTint: 'smooth'` (le drapeau WebGPU
  `smoothTerrainTint` lit `n.vertexTint === 'smooth'` → constante 98 sur le chemin rigide).
- **Sommets de la bande près de la pose cimes-strates** (s = 2 909, décalages latéraux) :

| d | distance au sommet le plus proche | nappe | matériau | couleur du sommet |
|---|---|---|---|---|
| −4 | 1,97 m | accotement | **14.25** | [0.860, 0.860, 0.830] (ligne blanche de bord) |
| −6 | 1,00 m | accotement | **8** | [0.221, 0.361, 0.113] |
| −8 | 1,28 m | accotement | **8** | [0.221, 0.361, 0.113] |
| −10 | 2,97 m | accotement | **8** | [0.221, 0.361, 0.113] |
| −12 | 4,90 m | accotement | **8** | [0.221, 0.361, 0.113] |

- **La bande large (d = −6…−12) est donc le matériau 8** ; les lignes de bord sont 14.25 (blanche) et
  14.125 (sombre, ≈ [0.17–0.19, …]). Par nappe : 732 sommets en matériau 8, 244 en 14.25, 122–244 en
  14.125 (82 nappes d'accotement sur le circuit).
- **Faits de rendu à vérifier côté FERRO** (domaine shader/Naga, pas touché ici) :
  1. les 82 nappes d'accotement (et la nappe terrain) sont **rigides** au sens de `rigidTerrainVertices`
     ([6..8] tous nuls ; matériaux 8/14.25/14.125 hors des plages exclues 10.5–12.5 et 25.5–27.5) : elles
     passent par `writeRigidTerrain` + `terrainConstant(smooth?1:0)` (le drapeau 98/66 voyage dans la
     constante, `src/ferro/webgpu-renderer.js:382` et :418-430), pas par le chemin à instances.
  2. le matériau 8 est **dans** la fenêtre de la bibliothèque (`m>7.5&&m<9.5`, `src/moteur/renderer.js:1167`)
     et le drapeau smooth est porté (constante 98) — les conditions de `groundLibrary` semblent donc remplies,
     or la bande reste lisse : à vérifier côté shader sur le dessin rigide (`uGroundReady`, `vMaterial`
     packé, ou la teinte d'hôte qui choisirait la couche terre sous un tint brun).
  3. les couleurs de sommet de l'accotement restent **vertes** ([0.221, 0.361, 0.113]) même en hiver — si le
     poids de couche se choisit sur la teinte d'hôte et non sur ces couleurs, rien d'anormal ; sinon le
     vert d'été dans les sommets hiver est suspect lui-même.
- Hypothèses non tranchées (à trancher côté FERRO) : (a) le dessin rigide n'atteint pas la branche
  bibliothèque malgré les conditions ; (b) la bande est bien la couche « terre » de la bibliothèque sous un
  tint d'hôte brun, lissée par les mips à distance — le correctif serait alors teinte/couche, pas couverture ;
  (c) les matériaux 14.25/14.125 (hors fenêtre) ne sont pas la bande large mais seulement les lignes de bord.

## Limites

Rendu logiciel (lavapipe) : les images valent à poses identiques, pas pour la cadence. Poses fixes : ni
popping ni aliasing en mouvement mesurés. Marseille inchangé par construction (familles non visées). CI en
attente de run vert avant mise en ligne (règle : déploiement après CI verte, consigné REPRISE/run).