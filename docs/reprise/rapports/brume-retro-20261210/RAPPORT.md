# Rapport — lot « brume-retro » : la brume de chaleur dans les rétroviseurs, 10 décembre 2026

Branche `agent/brume-retro-20261210`, base `main` 6def5938 (runtime 0.2.455 en production,
physique p64 scellée). Réponse de David du 10 décembre : **« oui brume retro »** — la brume de
chaleur du lot S5 (module `src/brume-chaleur.js`, rapports brume-chaleur-2026-12-09) doit aller
jusque dans les rétroviseurs, et la vue J2 est vérifiée. Mandat : établir d'abord l'état réel par
la mesure, puis correctif minimal dans `src/jeu.js` (zone glaces + J2), captures avant/après à
poses identiques, suites ciblées.

Propriété de fichiers du lot : `src/brume-chaleur.js`, `src/jeu.js` (zone glaces + J2 uniquement),
`verifications/brume*`, ce dossier. Le reste est en lecture seule.

## 1. Verdict en un paragraphe

À l'état réel mesuré (0.2.455, Chrome headless WebGL2, été/jour/sec, intensité forcée 0,95), les
glaces des deux joueurs **ne recevaient aucune brume** : le module n'était appelé que par la vue
principale (journal : un appel par vue par image, aucun appel de glace) et son tapis ne couvre que
devant la voiture (ancres s+4 … s+4+(N−1)·7), or la caméra réfléchie d'une glace regarde derrière ;
les cartes devant la voiture passent le filtre grossier `devantGlace` (marge 1 m + taille) mais
restent hors du frustum de la glace — captures nettes, profils de différence plats. La vue J2,
elle, **recevait bien la brume** (`dessinerVue` hérite de la séance : `V.nature` existe, le bloc
s'y applique) par le tapis partagé avec J1 — mais ce tapis partagé est un défaut préexistant mesuré :
deux voitures séparées de plus de min(250, L/4) se redisposaient l'une l'autre à chaque image, la
naissance tombait à zéro et la brume mourait des deux côtés (reproduit en Node : 10 images sur 10 à
zéro carte ; en course réelle, 250 m sont dépassés en moins d'une minute). Le correctif : le module
garde **un tapis par vue** (séance et joueur 2) et gagne un mode miroir — la caméra réfléchie
(`camR` de `peindreGlace`) dessine la **bande arrière** du tapis de sa vue, derrière la voiture,
tournée vers la glace, avec son propre réamorcage ; `src/jeu.js` n'ajoute que deux choses : la
ligne `contexte.vue` du bloc de la vue (J2) et l'appel du module dans `peindreGlace` (même état
`S.nature.brumeChaleur`, sa liste `objets`, budget par palier conservé, aucune passe par image,
mulberry32). Après : 30 appels miroir par phase (deux glaces × 15 images) à 15 cartes chacune,
profil de différence concentré dans les bandes 8-13 de la glace (la route derrière), voile visible
en capture et disparu à force 0 ; la vue J2 et la vue principale inchangées. Suites : brume-chaleur
16/16, brume-retro 8/8, les 98 suites chargeant `jeu.js` vertes (zéro rouge, aucune relance).
Aucun FPS matériel revendiqué
(hôte WebGL2, SwiftShader WebGPU mort) ; physique p64 intacte (aucun pas de simulation touché).

## 2. État réel mesuré (avant tout changement)

Méthode (`outils/brume-retro-captures.mjs`, Chrome headless, CDP, profil jetable, arrêt par PID du
groupe de processus — jamais par motif) :

- séance `reference` circuit `forets-du-pacifique` (index 0), qualité `high`, `saison ete`,
  `moment jour`, `meteo sec`, `vue cockpit` (et `vue2 cockpit` en duo), `vitesse 0`, `pilote false` ;
- simulation **gelée** par `session.acc = -1` — le mécanisme des scripts de captures du jeu lui-même
  (« un S.acc négatif … ne fait alors aucun pas et montre l'état précédent ») : les voitures restent
  à la grille (aucune entrée clavier : elles sont immobiles), le rendu et la cadence des glaces
  continuent ;
- intensité **forcée** à 0,95 par une sonde qui impose `contexte.force` au module (le contrat du lot
  S5 expose `force`) ; l'intensité naturelle relevée est 0,922 ; le témoin « off » est force 0 ;
- trois passages par cible : force 0,95 (a), force 0,95 (b — plancher de bruit d'animation), force 0
  (off) ; différences calculées dans la page (`getImageData`) : moyenne, maximum, pixels différents
  et **profil par 15 bandes horizontales** (la bande de brume occupe le bitume mi-distance ; un bruit
  d'animation se répartit partout) ; toiles exportées par `toDataURL`/`getImageData` — jamais
  `Page.captureScreenshot` pour une toile (interdit en WebGPU ; la page entière est quand même
  capturée, le rendu de cet hôte étant WebGL2) ;
- journal d'appels du module : type, vue inférée, `miroir`, segment, `s`, pose, cartes poussées,
  force, nat, réamorcages.

Pièges de mesure rencontrés et corrigés (honnêteté méthodologique) : épingler `etat.s` ne fige rien —
la réécriture PhysX de p64 remet le corps à sa place à chaque pas, la scène dérivait et les
différences étaient polluées ; le gel par `acc = -1` règle cela. `#scene2` vaut 300×150 par défaut
(attributs HTML) : agrandi à 960×540 avant capture. Les boîtes grises visibles dans `#scene2` sont
les boîtiers 3D des rétros : l'image des glaces est posée par des toiles DOM (`#glace-g`…), absentes
de `toDataURL` — d'où les captures séparées de chaque glace.

Résultats avant (dossier `captures/avant/`, `rapport.json`) :

| Cible | Appels du module | Diff force 0,95 vs 0 | Profil bandes | Lecture |
|---|---|---|---|---|
| `#glace-g` / `#glace-d` (J1) | aucun appel de glace | moyen 0,71 / 0,54 (plancher ambiant 0,37 / 0,27) | plats (0,4–1,8 partout) | pas de brume |
| `#scene2` (J2, vue principale) | 1 appel/image, 8–9 cartes poussées | moyen 0,49 (plancher 0,39) | bandes 5-10 : 1,2–3,6 | brume reçue |
| `#glace-g2` / `#glace-d2` (J2) | aucun appel de glace | moyen 0,68 / 0,45 | plats | pas de brume |
| page entière (J1) | 1 appel/image, 15 cartes | — | — | bande douce mi-distance (limite connue du S5 en WebGL2/cockpit) |

Géométrie confirmatoire : avec `s = 800`, le tapis pose ses ancres à 804…969 (devant) ; la caméra
d'une glace (`cameraReflet`) est posée sur la voiture et regarde derrière — les cartes devant sont
dans son dos. Le filtre grossier `devantGlace` (jeu.js) laisse passer les cartes à 4-16 m devant la
voiture (marge = 1 m + taille de la carte) dans la liste des glaces, mais le moteur les laisse hors
de son frustum : rien ne paraît. Les captures le montrent : route derrière nette, aucun voile.

Défaut préexistant mesuré à part (tapis partagé en duo) : rejoué en Node avec le module actuel en
imposant le même tapis (vue 0) aux deux références distantes de L/3 — 10 images sur 10 à zéro carte
(`dessines = 0`) : chaque vue redisposait le tapis de l'autre, `naisse` retombait à chaque image et
l'alpha de naissance (`lisse(0, 1,2 s)`) tuait tout. À l'état 0.2.455, le seuil est min(250, L/4) =
250 m sur ce circuit : en course réelle les deux voitures le dépassent en moins d'une minute et la
brume des deux vues mourait. Le correctif par vue (ci-dessous) referme ce cas ; la suite
`brume-retro` le tient (« deux vues éloignées »).

## 3. Correctif

### `src/brume-chaleur.js`

- **Un tapis par vue** : l'état garde `tapis: [nouveauTapis(), nouveauTapis()]` (ancres devant et
  derrière, naissances et drapeaux « vue » par côté). Le pool des objets de rendu reste partagé
  (les cartes sont réécrites à chaque passe) ; les ancres, non. Le contexte gagne `vue` (0 ou 1) :
  la séance et le joueur 2 ont chacun leur référence — plus de redisposition croisée.
- **Mode miroir** : le contexte gagne `miroir` (la caméra réfléchie d'une glace). En mode miroir le
  module dessine la **bande arrière** du tapis de cette vue (derrière la voiture, ce que la glace
  regarde), tournée vers la caméra de la glace (même lacet `−yaw` déduit du regard), avec son propre
  réamorcage : une carte passée au-delà de `limite·ESPACEMENT + REPRISE` derrière la voiture
  réentre à `REPRISE` (22 m) derrière et se laisse renaître en 1,2 s — le tapis avant continue de
  tourner comme avant, les deux bandes ne se marchent pas sur leurs naissances.
- Même état par séance (un seul `creer`), mêmes budgets par palier **par passe** (rien en Légère,
  10/68 m, 16/110 m, 24/160 m), aucune passe par image, aucune toile, aucune allocation à la passe,
  déterminisme mulberry32 (phases à la graine, horloge de course). `liberer` ferme les deux tapis.
- Le contrat d'appel (en-tête du module, §4 du rapport S5) est tenu à jour : `contexte` accepte
  `vue` et `miroir` en plus des champs existants ; `force` et `intensite` inchangés.

### `src/jeu.js` (zone glaces + J2 uniquement, minimal)

- Bloc brume de la vue (juste après `effetsSaison`) : une ligne — `contexte.vue = S === session ? 0 : 1`
  — et le contexte naît avec `miroir: false, vue: 0`. C'est le correctif J2 : chaque vue a son
  tapis, J2 garde sa brume quand les voitures s'éloignent.
- `peindreGlace` : après la liste de la glace (`listeGlace`) et l'écartement des pièces hors glace,
  appel du module avec **la caméra réfléchie** (`ctxBrume.pose = camR.pos`,
  `ctxBrume.axe = axeCamera(camR, AXE_GLACE)`), **sa liste** (`objets`), `miroir: true`, le tapis de
  sa vue (`ctxBrume.vue = S === session ? 0 : 1`), l'abscisse de la voiture suivie, l'intensité de
  la séance (saison locale, soleil, nuit, météo) et le même état `S.nature.brumeChaleur` (création
  tardive identique à la vue). Aucune autre ligne de `src/jeu.js` n'est touchée : ni la vue
  principale, ni la simulation, ni le son, ni les menus.

## 4. Preuves après

Dossier `captures/apres/` (mêmes poses, même sonde, même gel) :

- **Journal** : 30 appels miroir par phase (deux glaces × 15 images), 15 cartes poussées chacune à
  force 0,95, 0 à force 0 ; les appels de vue principale inchangés (15 cartes, même `s`).
- **Glaces J1** : profil de différence bands 8-13 à 10,3–15,3 (`glace-g`) et 13,0–19,3 (`glace-d`)
  contre 0,4–1,8 plat avant — le signal est la route derrière, en bas de la glace. Diff moyenne
  4,81 / 6,10. Captures `solo--glace-g-force095-a.png` (voile sur la route derrière) contre
  `solo--glace-g-force0.png` (route nette).
- **Glaces J2** : `duo--glace-g2` / `duo--glace-d2` bands 9-13 à 11,7–31,7 ; les deux rétros du
  joueur 2 reçoivent la brume.
- **Vue J2 inchangée** : `duo-scene2` garde sa signature avant (bandes 5-10 : 1,5–4,1) — la brume
  principale de J2 est conservée, plus de risque de mort par éloignement.
- **Régression vue principale** : diff page entière avant/après = les deux glaces (le correctif) +
  bruit de phase d'animation (grain de feuillage, respiration ±25 % de la bande : `t` diffère entre
  les deux captures) ; carte des différences jointe en analyse — aucune modification structurelle
  du monde ni de la bande mi-distance.
- **Suites** : `verifications/brume-chaleur.test.mjs` 16/16 (contrat S5 intact, aucune assertion
  assouplie) ; `verifications/brume-retro.test.mjs` 8/8 (contrats de source sur le bloc glaces et le
  bloc J2, géométrie du mode miroir, portes et tunnel, indépendance des deux vues, tapis arrière et
  pool, déterminisme, `liberer`) ; les 98 suites chargeant `jeu.js` (liste `grep -l "jeu.js"
  verifications/*.test.mjs`, une par suite, garde 300 s) : **98 vertes, zéro rouge, aucune relance**
  — dont `solides-physx-geometrie` et `solides-physx-wasm` (p64 intacte, aucun bump de `PHYSIQUE`)
  et la lourde `sols-proceduraux`. `brume-chaleur` (16/16) ne charge pas `jeu.js` : relancée
  séparément, verte. `node --check` vert sur
  `src/jeu.js` et `src/brume-chaleur.js`.
- **Physique** : le correctif ne touche à aucun pas de simulation (rendu seulement) ; la suite
  `solides-physx-geometrie` (dans la liste des suites chargeant `jeu.js`) est verte. Aucun bump de
  `PHYSIQUE`.

## 5. Limites

- **Aucun FPS matériel revendiqué** : cet hôte rend en WebGL2 (le WebGPU SwiftShader meurt
  « Device was destroyed »). Coût déclaré : une boucle de ≤ 24 itérations par glace par image et ≤ 24
  instances dans la passe fx transparente à profondeur testée **existante** de chaque glace — aucune
  passe par image, aucune toile supplémentaire. À mesurer sur machine réelle (`banc-fluidite`).
- **Pas d'occultation par profondeur** (limite du S5, transposée) : une voiture comprise entre la
  glace et sa bande arrière est légèrement voilée par la carte qui la précède ; visible seulement en
  vue très rasante.
- **Réentrée de la bande arrière** à 22 m derrière la voiture avec une naissance de 1,2 s : une
  formation légère peut se voir dans la glace au réamorcage (le tapis avant a le même mécanisme,
  mais il réentre loin, où le fondu lointain le masque ; la bande arrière réentre plus près).
- **WebGL2** : la matière fumée d'effet n'a pas de terme solaire (limite S5) : la bande y est plus
  douce qu'en WebGPU, où `lit` éclaire les cartes. Le jugement visuel final revient à une machine
  réelle.
- **J3/J4** : sans brume (`vueLourde` = `indexVue < 2`) — inchangé, hors périmètre du mandat.
- **Réfraction vraie du bitume sec** : toujours une capacité FERRO à trancher (rapport
  brume-chaleur §7) ; ce lot ne fait que déplacer et doubler de vue la brume existante.

## 6. Fichiers du lot

- `src/brume-chaleur.js` — tapis par vue, mode miroir et bande arrière (contrat §4 tenu à jour).
- `src/jeu.js` — zone glaces (`peindreGlace`) et J2 (bloc brume de la vue) uniquement.
- `verifications/brume-retro.test.mjs` — suite Node du lot (8 vérifications).
- `docs/reprise/rapports/brume-retro-20261210/` — ce rapport, `captures/avant/`, `captures/apres/`,
  `outils/brume-retro-captures.mjs` (sonde de mesure et de capture, jetable par conception).