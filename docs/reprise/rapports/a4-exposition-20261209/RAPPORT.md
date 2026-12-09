# Lot A4 — Exposition automatique (tunnels, nuit) — rapport du 9 décembre 2026

Agent : `a4-exposition`, branche `agent/a4-exposition-20261209`, base `b4245d59` (runtime 0.2.453
en production, physique p64). Mandat : terminé en autonomie, lot borné, fichiers propres à
l'agent (`src/jeu.js`, `src/ambiance.js`, `verifications/exposition*|ambiance*|tunnel*|oeil*`,
nouveaux tests, ce dossier). `src/ferro/`, `src/moteur/` et le reste : lecture seule.

## Verdict

1. **L'exposition automatique du tunnel existe déjà côté jeu** et elle est mesurée ici : cible
   1,32 sous la voûte (politique du couvert), rampe de portail sur 30 m, lissage 0,8 s à la
   montée / 0,3 s à la descente, décidé par la caméra. La courbe est convergente, continue,
   déterministe, sans dépassement de cible.
2. **Un manque côté jeu était prouvé et est corrigé ici** : les rétroviseurs ne recevaient aucune
   luminance d'adaptation (`brightness` absent de leur appel de rendu). La vue principale s'adaptait
   au tunnel pendant que les glaces restaient à 1 — les portails se lisaient dans les rétroviseurs
   comme une coupure. Corrigé par `oeilGlace` (même cible, même lissage, état par joueur), testé.
3. **Le manque principal est côté moteur, pas côté jeu, et n'est pas modifié ici** : sur le backend
   WebGL2 (repli et seul backend imageable dans cet environnement headless), le facteur de
   luminance passé au moteur (`fx.brightness`) **ne change pas une seule image**. Preuve bit à bit
   ci-dessous. La cause est un garde du moteur (`options.composition`) hors de la propriété du lot ;
   la capacité exacte est décrite en §5 pour un lot moteur ultérieur.
4. **La nuit « vraiment sombre » (lot 21) et la courbe de couleurs ne sont pas régressées** : rien
   du correctif ne touche à la nuit ; les captures le prouvent (§4). L'exposition automatique de la
   nuit, prévue par la fiche A4, reste à faire côté FERRO (réduction de luminance GPU) — elle ne se
   fait pas côté jeu sans risquer de « pomper » la nuit — décision de David du 18/11.

## 1. État des lieux mesuré (ce qui existe réellement)

Chaîne complète relevée dans les sources de ce worktree :

- **Cible par abri** — `src/couverts.js` : le tunnel fermé porte `exposition: 1.32`, la galerie
  ouverte `exposition: 1` (elle reçoit le jour). La lecture `position()` applique une rampe
  `smoothstep` sur 30 m de profondeur depuis chaque portail (`u*u*(3-2*u)`), donc la cible monte et
  descend en continu, sans bascule.
- **Adaptation de l'œil, vue principale** — `src/jeu.js` (`rendreImage`) : `S.lumiere` converge
  vers `abriCamera.lecture.exposition` (sous la voûte) ou 1 (dehors), avec
  `1 - exp(-dtImage / τ)`, τ = 0,8 s quand l'image s'éclaircit (entrée), 0,3 s quand elle
  s'assombrit (sortie). Décidée par `sousLaVoute(c, cam.pos, true)` : **la caméra décide**, pas la
  seule voiture suivie (une caméra de poursuite peut rester sous la voûte après la voiture).
- **Passage au moteur** — `src/jeu.js` : `rendu.draw(cam, sortie, { …, brightness: S.lumiere, … })`.
- **Moteur WebGPU (production)** — `src/ferro/webgpu-renderer.js` + `webgpu-shaders.js` : la passe
  de composition applique `d *= u.effects.z` (où `effects.z` = `brightness`, borné à [0,5 ; 2])
  après le tonemap (AgX par défaut). **Le facteur est bien appliqué sur le backend de production.**
- **Moteur WebGL2 (repli)** — `src/moteur/renderer.js` : `fx.brightness` n'entre que dans
  `screenValues[2]`, qui n'est versé au shader (`applyScreen`, `uScreen.z`) que si
  `options.composition` est vrai (`screenShader`, `bindScreen`). Or le jeu ne passe jamais
  `composition` (relevé : `BITUME_JEU.rendu.stats.composition === false`, mesuré sur les captures).
  **Sur WebGL2, le facteur de luminance est donc ignoré par l'image.**
- **Nuit** — `src/ambiance.js` : la nuit est « vraiment sombre » (lot 21, décision David du 18/11).
  Aucune adaptation de luminance n'y est appliquée : c'est voulu (voir §5, prudence « pomper »).
- **Exposition par ciel** — `src/ferro/skies.js` / `src/moteur/renderer.js` : une exposition
  ambiante existe déjà (calibrage de la lumière du ciel), distincte de l'exposition d'image.

Conclusion de l'état des lieux : **le côté jeu fait son travail** (cible par abri, rampe de
portail, lissage asymétrique, décision par caméra, déterminisme). Le maillon rompu est la prise en
compte du facteur par le backend WebGL2 ; le maillon « nuit / aube / crépuscule mesurés par
luminance réelle » n'existe nulle part et relève du moteur (réduction GPU), pas d'une constante jeu.

## 2. Dispositif de mesure

- Build local `construire.py` (non commité ; `VERSION.json`, `SIZE.json`, `dist/` restaurés avant
  commit). Deux builds ont servi : **avant correctif** `f26a3b6dae0be7b1…` (0.2.454) et **après
  correctif** `0c766e76c7aa50ff…` (0.2.454).
- Backend forcé `?moteur=webgl2`, Chrome 158.0.8127.36 headless, SwiftShader (ANGLE), 960×540,
  qualité `high`, horloge rAF commandée (`tools/controle-visuel.mjs`), PhysX 5.12.0 attendu.
- `Page.captureScreenshot` détruit le périphérique WebGPU en headless ici et la chaîne de
  présentation WebGPU échoue dans cet environnement (rapport `ciel-c1-2026-11-29`, sonde
  autonome) : les PNG viennent de **l'export de la toile** `#scene` (`toDataURL`) dans la tâche qui
  soumet l'image, comme le lot `jeu-replay` du 9 décembre. `tools/controle-visuel.mjs` exige
  WebGPU (`environnementWebGPU`) : le banc `mesurer-exposition.mjs` (ce dossier) reprend son
  dispositif (horloge commandée, `BITUME_JEU.reference`, attente PhysX) sans ce garde, en lecture
  seule des outils.
- Circuit mesuré : **circuit 5 du catalogue, `route-des-cimes`** (identité historique Haut-Col),
  « Tunnel du Rocher », `debut 4276.56945810762 → fin 4581.28921322728` (304,7 m), relevé avec
  `src/circuit.js`. Voiture confiée à l'IA (`pilote: true`), 50 m/s, vue cockpit, rétroviseurs actifs.
- Luminance : `mesurerImage` (`tools/visuel-images.mjs`), luminance moyenne BT.709 sur la toile
  entière et sur le rectangle central ; `S.lumiere` lu dans la séance à chaque image ; le facteur
  `brightness` réellement passé à chaque moteur est journalisé par un piège posé sur
  `FRender.create`/`FRenderWebGPU.create` avant navigation (moteur principal et glaces confondus).

Preuves conservées dans `preuves/` : `rapport-jour-sequence-avant.json` et
`rapport-nuit-sequence-avant.json` (séquences, chaque image : `s`, `S.lumiere`, luminance de la
toile, facteur passé aux deux moteurs) ; `rapport-{jour,nuit}-paire-{a,b}.json` (paires imposées) ;
`rapport-jour-sequence-apres.json` (après correctif) ; `exposition-agregat-{avant,apres}.json` et
`resume-{avant,apres}.txt` (moyennes par zone) ; journaux de capture. Captures : `jour-avant-portail`,
`jour-dedans-adapte`, `jour-portail-sortie`, `jour-apres-pose`, `nuit-avant-portail`,
`nuit-dedans-lampes`, `nuit-apres-sombre`, `apres-correctif-dedans`, et la paire bit à bit
`paire-jour-lumiere-1-03` / `paire-jour-lumiere-1-32-identique`.

## 3. Mesures avant correctif (build `f26a3b6d…`)

### 3.1 Séquence de tunnel, jour (72 images, 0,1 s)

`S.lumiere` (côté jeu) et luminance de la toile (côté image) :

| t (s) | s (m) | zone | S.lumiere jeu | brightness passé (principal) | luminance toile |
|---|---|---|---|---|---|
| 0.30 | 4275.4 | avant portail | 1.0000 | 1 | 0.2729 |
| 0.40 | 4280.5 | dedans | 1.0022 | 1.0022 | 0.2804 |
| 1.10 | 4316.4 | dedans | 1.1551 | 1.1551 | 0.2358 |
| 4.00 | 4468.8 | dedans | 1.3151 | 1.3151 | 0.2224 |
| 5.80 | 4573.0 | près sortie | 1.1930 | 1.1930 | 0.3663 |
| 6.00 | 4585.1 | après portail | 1.0997 | 1.0997 | 0.4141 |
| 6.50 | 4615.8 | dehors | 1.0188 | 1.0188 | 0.4558 |

- La cible est atteinte sans dépassement : max `S.lumiere` = **1.3192** (cible 1,32), moyenne en
  tunnel 1.287. La rampe de portail est visible : la descente commence avant le portail (à
  s = 4573, 8 m avant la sortie, `S.lumiere` a déjà quitté 1,32).
- Luminance moyenne : tunnel 0.2379, sortie 0.4366 (le jour domine l'image à la sortie).
- **Les glaces (`brightness` des moteurs secondaires) : `null` sur toutes les images** — aucune
  luminance ne leur est passée (c'est le manque corrigé en §4).

### 3.2 Séquence de tunnel, nuit (même dispositif)

- Même courbe côté jeu (`S.lumiere` max 1.3192, moyenne tunnel 1.287) : l'adaptation du tunnel est
  identique jour et nuit, portée par les lampes (`outdoor: false`).
- Luminance de la toile : tunnel 0.2172, sortie 0.1873. **La nuit reste sombre** : la sortie de
  tunnel nocturne est 2,3 × plus sombre que la sortie diurne (0.1873 contre 0.4366). Lot 21 tenu.

### 3.3 Paires déterministes — la preuve que WebGL2 ignore le facteur

Même simulation (même graine, même horloge commandée), `S.lumiere` imposée à chaque image avant la
capture : run A à 1,0 (la cible 1,32 n'agit que d'un sixtième de pas → 1,0367 au rendu), run B à
1,32. La scène étant identique d'une run à l'autre, toute différence d'image viendrait uniquement
du facteur de luminance.

| run | moment | S.lumiere moyenne au rendu | luminance toile moyenne | ratio B/A |
|---|---|---|---|---|
| paire A | jour | 1.0367 | 0.2384513494263904 | — |
| paire B | jour | 1.32 | 0.2384513494263904 | **1.0000** |
| paire A | nuit | 1.0367 | 0.21833251531379633 | — |
| paire B | nuit | 1.32 | 0.21833251531379633 | **1.0000** |

- **36 images du jour et 36 de la nuit : 0 image différente** (`imagesDifferentes: 0`).
- Preuve ultime : les captures de la paire du jour (`preuves/paire-jour-lumiere-1-03.png` et
  `preuves/paire-jour-lumiere-1-32-identique.png`) sont **identiques bit à bit** (sha256
  `1f15cc6c0dc070dd7fa0…` des deux côtés), alors que le jeu passait 1,0367 contre 1,32 au moteur
  principal. Les séries complètes (chaque image, sa luminance, le facteur passé) sont dans
  `preuves/rapport-jour-paire-{a,b}.json` et `preuves/rapport-nuit-paire-{a,b}.json`.
- Lecture : sur WebGL2, `fx.brightness` ne modifie aucune image. Le garde `options.composition`
  (`src/moteur/renderer.js`, verrouillé) n'est jamais activé par le jeu. Sur WebGPU (production),
  le même facteur est appliqué par la passe de composition (`d *= u.effects.z`) — le code le
  confirme, mais aucune image WebGPU n'est qualifiable dans cet environnement (§6, limites).

## 4. Correctif côté jeu : l'œil des rétroviseurs (prouvé manquant, borné)

**Manque** : `peindreGlace` (`src/jeu.js`) appelait `retro.rendu.draw` sans `brightness`. Les
glaces avaient leur propre caméra et leur propre état de lampes (`lampesTunnel(G, …)`), mais pas
d'adaptation de luminance. Journal de mesure : 0 rendu de glace avec luminance avant, 75 après.

**Correctif** (tout dans `src/jeu.js`, propriété du lot) :

- `oeilGlace(G, c, pos, dt, index)` : même cible (`abriCamera.lecture.exposition` sous la voûte,
  1 dehors), même lissage que la vue principale (constantes partagées `OEIL_MONTEE = 0.8`,
  `OEIL_DESCENTE = 0.3`, la vue principale puise désormais dans les mêmes constantes — aucune
  divergence possible), état propre à chaque joueur (`G.lumiere`), remis à 1 au changement de
  scène (`G.lumiereRev`) et à la référence (`reference()`).
- La caméra de chaque glace décide (`camR.pos`), comme pour les lampes et comme la vue principale :
  une glace peut être encore sous la voûte quand la voiture en est sortie.
- La galerie reçoit le jour (`interieur: false`) : sa lecture reste à 1, l'œil n'y bouge pas.
- Aucun nouveau fichier, aucune allocation par image, pas fixe et déterminisme conservés (l'œil
  est un lissage exponentiel à pas borné, comme celui de la vue principale).

**Vérification après correctif** (build `0c766e76…`, même séquence jour) :

- Les glaces reçoivent maintenant la luminance : 1.0053 → 1.3199 (entrée, convergence vers 1,32),
  puis 1.1261 → 1.0023 (sortie, descente) — même cible, même forme que la vue principale.
- **Vue principale inchangée** : 72 images comparées avant/après, **0 écart** sur `s`, `v`,
  `S.lumiere`, luminance de la toile et facteur passé au moteur principal. Le correctif ne déplace
  aucun pixel de la vue principale.
- Sur WebGL2, l'image des glaces ne bouge pas non plus (le garde moteur s'applique aussi aux
  moteurs secondaires) ; le correctif prend effet sur le backend de production (WebGPU), où la
  passe de composition applique le facteur. C'est cohérent et non régressif.

## 5. Capacité exacte nécessaire côté FERRO/moteur (non modifiée ici)

Deux capacités, pour un lot moteur ultérieur — même discipline que le lot `marseille-grise` :

### 5.1 Prise en compte du facteur de luminance sur WebGL2 (manque prouvé, §3.3)

- **Constat** : `src/moteur/renderer.js` n'applique `fx.brightness` (et `fx.damage`, `fx.pulse`,
  le vignettage, le tramage) que via `applyScreen`, injectée uniquement si `options.composition`.
  Le jeu ne passe jamais `composition` ; `stats.composition` est mesuré `false` sur WebGL2.
- **Capacité demandée** : appliquer le facteur de luminance d'image (`fx.brightness`, déjà borné à
  [0,5 ; 2] côté jeu et moteur) sur le chemin direct de WebGL2, **ou** qualifier `composition`
  comme option de jeu. Deux voies, à trancher côté moteur :
  1. voie minimale : verser `screenValues[2]` et l'appliquer en fin de passe monde/sky sans activer
     toute la composition (pas de changement de vignettage ni de tramage) ;
  2. voie composition : activer `options.composition` côté jeu et qualifier le changement de
     vignettage (ciel : 0.76 → 1) et de tramage que cela implique, avec captures avant/après.
- **Pourquoi pas ici** : `src/moteur/renderer.js` est verrouillé (copie FERRO sous `FERRO.lock`) ;
  la voie 2 change un rendu complet et sort du lot borné. Le jeu, lui, fait déjà sa part : il passe
  le facteur, de façon continue et bornée.

### 5.2 Exposition automatique mesurée (fiche A4 d'origine : « nuit, aube, crépuscule »)

- **Principe (fiche `ALLEGEMENT-2026-11-28`, point 4)** : moyenne logarithmique de la luminance par
  réduction, adaptation lissée et bornée autour de l'exposition actuelle, en post-traitement avant
  AgX. Effet visé : sorties de tunnel, nuit, aube et crépuscule de la démo.
- **Pourquoi côté moteur** : la luminance moyenne d'une image rendue exige une réduction GPU
  (mip/réduction) lue côté moteur ; le jeu n'a pas accès à la luminance de l'image. Le hook jeu
  existe déjà (`fx.brightness`, continu, borné) : une adaptation mesurée viendrait le piloter.
- **Prudence (fiche, mise en garde David lot 21)** : « l'exposition par ciel existe déjà
  (`skies.js`). Il faut doser pour ne pas pomper. » Une exposition automatique qui éclaircirait la
  nuit régresserait la décision du 18/11 (« nuit vraiment sombre »). Lot A4 clos sans l'ouvrir :
  les mesures du jour (§3) montrent que le tunnel est déjà bien adapté par la cible 1,32 ; la nuit
  doit rester sombre. À ouvrir côté FERRO avec un dosage par moment, pas côté jeu.

## 6. Tests et suites (résultats réels)

- **Nouveau test** `verifications/oeil-exposition.test.mjs` (8 contrôles, verts) : extraction des
  vraies fonctions de `src/jeu.js` (`sousLaVoute`, `oeilGlace`, constantes) avec le vrai circuit
  `route-des-cimes` (deux tunnels, une galerie). Contrôle : montée vers la cible sans dépassement,
  descente plus rapide, rampe de portail, état par joueur, caméra qui décide, changement de scène,
  pas nul inerte, galerie immobile, circuit sans couvert à 1. Les constantes sont comparées à
  celles de la vue principale (aucune divergence possible).
- **Suites chargeant `src/jeu.js`** (contrat de source, `grep -l "jeu.js" verifications/*.test.mjs`,
  96 suites) : lancées après modification. **93 vertes.** Trois rouges initiaux :
  - `meteo.test.mjs` : le motif d'extraction de la ligne `retro.rendu.draw` référençait le
    contexte isolé ; **élargi** (`oeilGlace:()=>1` à côté de `lampesTunnel:()=>[]`, même gabarit) —
    **vert** (111 contrôles). Aucune assertion retirée ni assouplie.
  - `nature-integration.test.mjs` : la section extraite contenait la ligne d'adaptation ; le
    correctif inline l'appel dans la ligne `draw` (exclue de la section) — **vert** (5 contrôles),
    fichier du test non modifié.
  - `retroviseurs-reflexion.test.mjs` : oracle sur `peindreGlace` ; **élargi** pour charger
    `couverts.js` et extraire le vrai `abriCamera`/`sousLaVoute`/`oeilGlace` plutôt que de retirer un
    garde — **vert** (6 contrôles).
  - `decor.test.mjs` : **rouge sur seuil de temps** (budget construction décor, médiane > 150 ms)
    sous charge machine (load average 31, agents parallèles). `src/decor.js` n'est pas modifié par
    ce lot et la suite ne charge aucun code `jeu.js` (seule une citation de catalogue) ; rouge
    environnemental, à relancer hors charge. Les deux relances ont eu lieu sous charge.
- **Suites ciblées du domaine** (vertes) : `tunnel` (6), `tunnel-transitions`, `couverts-multiples`
  (9), `oeil-exposition` (8), `retroviseurs-reflexion` (6), `meteo` (111), `nature-integration` (5),
  `ambiance` (12), `determinisme-simulation`.
- `node --check src/jeu.js` : OK.
- Aucune suite complète lancée (consigne) ; aucun artefact de build commité (`VERSION.json`,
  `SIZE.json`, `dist/` restaurés avant commit).

## 7. Fichiers modifiés

- `src/jeu.js` : `oeilGlace` + constantes `OEIL_MONTEE`/`OEIL_DESCENTE` (section tunnel) ; vue
  principale branchée sur les mêmes constantes ; `peindreGlace` passe `brightness` aux glaces ;
  `reference()` remet l'œil des glaces.
- `verifications/oeil-exposition.test.mjs` : nouveau test (8 contrôles).
- `verifications/retroviseurs-reflexion.test.mjs` : motif d'extraction élargi (vrai `oeilGlace`).
- `verifications/meteo.test.mjs` : contexte isolé élargi (`oeilGlace` stubé, comme `lampesTunnel`).
- `docs/reprise/rapports/a4-exposition-20261209/` : ce rapport, `mesurer-exposition.mjs` (banc de
  mesure, lecture seule des outils), `preuves/` (rapports JSON des runs, journaux, captures
  avant/après et preuve de la paire bit à bit).

Non modifiés (lecture seule respectée) : `src/ferro/`, `src/moteur/`, `src/decor.js`,
`src/cinema.js`, `src/realisateur.js`, `src/vinadio-place.js`, `src/brume-*`, `tools/`,
`src/ambiance.js` (rien à changer : la nuit y est déjà « vraiment sombre » et le correctif n'y
touche pas).

## 8. Limites

- **Aucune image WebGPU qualifiable dans cet environnement** : la chaîne de présentation WebGPU
  échoue (rapport `ciel-c1-2026-11-29`, sonde autonome) et `Page.captureScreenshot` détruit le
  périphérique en headless. Le backend de production (WebGPU) est vérifié **par le code** (la passe
  de composition applique `d *= u.effects.z`), pas par image. Les mesures d'image sont toutes en
  WebGL2, où le facteur est ignoré (c'est le manque §5.1) — elles prouvent le garde moteur, pas une
  régression de la production.
- SwiftShader (rendu logiciel) : aucune conclusion de performance (FPS, coût GPU) n'est tirée de
  ces captures ; horloge rAF commandée.
- Une seule séquence de tunnel mesurée en image (Tunnel du Rocher, 304,7 m) ; le second tunnel
  (170 m) et la galerie sont couverts par les tests unitaires, pas par capture.
- `decor.test.mjs` rouge sous charge (load 31) : non qualifié par ce lot, à relancer au repos.
- L'exposition automatique « nuit/aube/crépuscule » mesurée (fiche A4 d'origine) n'est **pas**
  faite : elle exige la réduction GPU côté FERRO (§5.2) et ne doit pas régresser la nuit sombre du
  lot 21. Lot clos sur le périmètre jeu : tunnel adapté (mesuré), rétroviseurs alignés (corrigé,
  testé), capacité moteur décrite.

## 9. Reproduction

```bash
# dans le worktree, build local puis banc de mesure (WebGL2, export de toile) :
python3 construire.py
node docs/reprise/rapports/a4-exposition-20261209/mesurer-exposition.mjs \
  "$PWD" /tmp/a4-campagne jour-sequence nuit-sequence jour-paire-a jour-paire-b nuit-paire-a nuit-paire-b
# contrats de source :
node --check src/jeu.js
node verifications/oeil-exposition.test.mjs
for t in tunnel tunnel-transitions couverts-multiples retroviseurs-reflexion meteo nature-integration ambiance; do
  node "verifications/$t.test.mjs" | tail -1
done
# avant de committer : git restore VERSION.json SIZE.json dist/
```