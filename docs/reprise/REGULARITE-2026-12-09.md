# BITUME — régularité de la conduite : banc, recherche et état connu

**9 décembre 2026.** Lot « outil + recherche » de la demande de David (MEGA-LISTE-2026-11-29, ligne
« Régularité de la conduite sur matériel ancien ») : « une recherche de techniques et des bancs par
circuit, véhicule et météo. Mesurer les intervalles entre images du rendu principal, les pires trames et
les gels pendant les raccords ». Ce lot ne touche aucun fichier du jeu : uniquement `tools/` et `docs/`.

## 1. L'outil : `tools/qualification/banc-fluidite.mjs`

Nouveau, sans dépendance (Node 22 et plus, WebSocket global), réutilisant les outils existants :
les arguments Chrome de `tools/diagnostic-webgpu.mjs`, le passage de la détection graphique de
`tools/qualification/banc-detection.mjs`, et l'API publique `BITUME_JEU` de la page (`reference`,
`preparer`, `avancer`, `mesures`, `session`, `CATALOGUE`). Le pilote Chrome suit le mécanisme de
`tools/banc-navigateur.mjs` : profil jetable, économie d'énergie coupée, groupe de processus détaché
tué en groupe à la fin (jamais `pkill -f`, qui tuerait le shell proprement dit).

Ce que chaque scénario mesure, sur le rendu principal, dans la page :

- **intervalles entre images** : p50, p95, p99, pire, nombre d'intervalles au-delà de 50 ms, 100 ms et
  du seuil `--gel` (défaut 50 ms) ;
- **gels** : chaque intervalle au-delà de `--gel`, avec abscisse, instant et couvert (tunnel ou non) ;
  les tâches longues (LOAF, `long-animation-frame`) au-delà du même seuil ;
- **tunnels et passages couverts** : entrée et sortie relevées image par image (position de chaque
  image), avec l'intervalle qui les accompagne ; le départ `tunnel` exige le tunnel historique du
  circuit, sinon l'outil place la voiture en amont du premier couvert (`route-des-cimes`, `larche`) ;
- **Route sans fin (mode endurance)** : course en temps réel jusqu'à `--distance` mètres parcourus ou
  `--limite` secondes ; les bascules de fenêtre (changement de circuit ou de `sOrigine`) sont relevées
  avec les intervalles des 200 ms avant et des 1,5 s après chacune ;
- **démarrage à froid** : scénario sans chauffe, les `--froid-images` premières images sont résumées à
  part (compilation, first draw, décor) ;
- **créations par image** : objets GPU créés pendant la séance (`BITUME.mesures`, compteurs
  `creations` du moteur) divisés par les images de la séance — le « midRaceCreations » du mandat ;
- **temps GPU** quand le moteur offre `timestamp-query` (WebGPU) ou `EXT_disjoint_timer_query_webgl2`
  (WebGL2), sinon `null` — jamais estimé.

La sortie est un JSON horodaté avec la machine (plateforme, architecture, hôte, version de Node),
l'empreinte SHA-256 de la page buildée, l'environnement de rendu (backend, adaptateur, logiciel ou
non), le profil résolu par scénario et les limites explicites (rendu logiciel, machine du banc).
Le fichier `--sortie` est réécrit après chaque scénario : une série longue peut être suivie pendant
qu'elle tourne.

### Options

```
--url <page>            file:///…/dist/bitume.html ou https://bitume.estrasse.fr (ou ?moteur=webgl2)
--circuits <ids>        identifiants du catalogue (défaut : forets-du-pacifique)
--meteo <listes>        sec, pluie, variable (défaut : sec)
--qualites <listes>     low, medium, high (défaut : medium)
--vues <listes>         cockpit, poursuite, poursuite-proche, arceau, nez, aileron-avant (défaut : cockpit)
--duree <s>             durée de mesure par scénario (défaut : 10)
--chauffe <s>           chauffe écartée de la mesure (défaut : 2)
--gel <ms>              seuil de gel (défaut : 50 ; minimum 17)
--tunnel oui|non        scénario tunnel (défaut : oui, sur --circuit-tunnel ou route-des-cimes)
--froid oui|non         scénario démarrage à froid (défaut : oui)
--sans-fin oui|non      Route sans fin (défaut : oui)
--distance <m>          mètres parcourus sur la Route sans fin (défaut : 3500)
--limite <s>            plafond temps de la Route sans fin (défaut : 240)
--preparation <s>       délai de préparation de la Route sans fin (défaut : 60)
--avancer oui|non       avancer la simulation par BITUME_JEU.avancer quand le rendu est trop lent
                        (défaut : oui sous SwiftShader, non ailleurs) — voir la limite 3 du rapport
--angle <pilote>        swiftshader (défaut), native (GPU matériel), vulkan-mesa
--chrome <binaire>      Chrome ou Chromium (défaut : celui du système, ou $CHROME)
--taille <l,h>          fenêtre (défaut : 1390,1295)
--cpu <facteur>         ralentissement CDP du processeur, 1 à 20 (défaut : 1) — « matériel ancien »
--serie <fichier.json>  matrice explicite de scénarios (ignore les options de matrice ci-dessus)
--sortie <rapport.json> fichier de sortie (réécrit après chaque scénario)
--attendre <ms>         délai d'attente de la page au démarrage (défaut : 20000)
```

Chaque scénario du rapport porte `qualifiable` et `motifNonQualifiable` : un scénario non qualifiable
(onglet masqué, séance changée, simulation arrêtée, contexte perdu, trop peu d'images) ne doit pas
être lu comme une mesure.

## 2. Protocole : commandes exactes par machine

Le banc tourne sur n'importe quelle machine avec Node 22+ et un Chrome/Chromium. Le jeu peut être
servi en `file://` (build locale) ou depuis le site publié.

### Mac de David (Apple Silicon, Chrome)

Le Mac a été mis de côté (« plus besoin du mac », décembre 2026) : ces commandes sont prêtes pour
quand il reviendra au banc.

```bash
cd chemin/vers/bitume
python3 construire.py   # ou servir la page publiée
node tools/qualification/banc-fluidite.mjs \
  --url "file://$PWD/dist/bitume.html" \
  --angle native \
  --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --circuits forets-du-pacifique,marseille,karst-et-lagon,sierra,nord-atlantique,route-des-cimes,larche,baikal,ovale-des-forges,grand-huit \
  --meteo sec,pluie,variable --qualites medium --vues cockpit,poursuite \
  --duree 20 --chauffe 2 --distance 3500 --limite 240 \
  --taille 1390,1295 \
  --sortie docs/reprise/rapports/reglarite-mac-$(date +%F).json
```

Matrice complète ci-dessus : 10 circuits × 3 météos × 2 vues = 66 scénarios de course, plus tunnel,
froid et Route sans fin. Compte tenu des préparations (décor, cuisson), compter plusieurs heures ;
pour une première passe, réduire : `--circuits forets-du-pacifique,route-des-cimes --meteo sec,pluie
--vues cockpit`. Le critère AGENTS (fenêtre visible, 1390×1295 : p95 ≤ 16,7 ms, pire ≤ 29 ms) se lit
dans `intervalles.p95` et `intervalles.max` du rapport.

### PC de David (david-pc, 192.168.1.136 — injoignable à ce jour)

Mesures matérielles à faire dès que la machine répond, avec son GPU réel :

```bash
node tools/qualification/banc-fluidite.mjs \
  --url "file://$PWD/dist/bitume.html" --angle native \
  --circuits forets-du-pacifique,route-des-cimes,larche \
  --meteo sec,pluie --qualites high --vues cockpit,poursuite \
  --duree 20 --chauffe 2 --taille 1920,1080 \
  --sortie docs/reprise/rapports/reglarite-pc-$(date +%F).json
```

« Matériel ancien » (la demande de David) : ajouter `--cpu 4` (processeur ralenti par Chrome, comme
le throttling DevTools) et/ou `--qualites low` ; les deux moteurs (WebGPU et repli WebGL2) se
comparent avec `--url "…bitume.html"` puis `--url "…bitume.html?moteur=webgl2"`.

### Xbox (Edge)

Le banc a besoin de Node et d'un port de débogage : pas de Node sur Edge Xbox. Deux voies honnêtes :

1. **Console du jeu** : ouvrir la page, dans la console Edge exécuter le banc intégré
   `await BITUME_JEU.banc({ duree: 20, qualite: 'high', circuit: 0 })` (p50/p95/pire du rendu
   principal) — c'est la mesure possible sans outil externe ;
2. **Depuis un PC du réseau** : `--url https://bitume.estrasse.fr --angle native` mesure le PC, pas
   la Xbox. Pour mesurer la Xbox elle-même, il faudrait activer le débogage distant d'Edge sur la
   console, ce que ce lot ne présume pas. À trancher avec David.

### Spark (machine de ce lot, Chrome headless SwiftShader)

```bash
node tools/qualification/banc-fluidite.mjs \
  --url "file://$PWD/dist/bitume.html?moteur=webgl2" \
  --circuits forets-du-pacifique --qualites low --vues cockpit \
  --duree 6 --chauffe 1 --distance 800 --limite 120 --gel 100 \
  --taille 800,600 --preparation 240 --attendre 180000 \
  --sortie docs/reprise/rapports/banc-fluidite-2026-12-09/verification-spark.json
```

Validation de l'outil uniquement : sous rendu logiciel, aucun FPS ni intervalle ne qualifie une
performance matérielle (le rapport le dit dans `limites`). Voir
[`rapports/banc-fluidite-2026-12-09/RAPPORT.md`](rapports/banc-fluidite-2026-12-09/RAPPORT.md).

## 3. Recherche : techniques de fluidité pour un jeu de course navigateur

Synthèse avec sources (toutes consultées le 9 décembre 2026).

### 3.1 Boucle à pas fixe et rendu découplé

- Glenn Fiedler, *Fix Your Timestep!* (gafferongames.com/post/fix_your_timestep/) : la simulation
  avance par pas fixes (`dt`), le temps restant est accumulé ; le rendu s'insère entre deux pas et
  peut interpoler l'état (`render(lag / dt)`) pour lisser le sursaut entre deux pas. Avertissement
  sur la « spiral of death » : si simuler X secondes prend plus de X secondes réelles, la simulation
  prend un retard sans fin si la machine ne rattrape jamais ; il faut de la marge ou un plafond de pas par image.
- Robert Nystrom, *Game Loop* (gameprogrammingpatterns.com/game-loop.html) : même doctrine — pas de
  temps fixe pour la simulation, rendu flexible ; un pas de simulation trop court par rapport au
  coût réel sur la machine la plus lente fait que la course ne rattrape plus jamais.
- **BITUME tient déjà ce cadre** : simulation déterministe au pas fixe de 1/120 s (`AGENTS.md`),
  cadence d'écran avec diviseur et verrou (`src/cadence.js`, lu par `src/mesures.js` : `periode`,
  `diviseur`, `verrou`), la boucle bride les longs intervalles à 0,1 s (donc pas de rattrapage
  massif après un gel — c'est un choix déjà en place, conforme aux deux sources).

### 3.2 Préparation GPU anticipée et objets poolés

- Robert Nystrom, *Object Pool* (gameprogrammingpatterns.com/object-pool.html) : allouer un grand
  bloc au démarrage et réutiliser les objets (listes libres) évite allocation et fragmentation —
  les deux causes classiques de saccades au ramassage mémoire en pleine course.
- **Déjà en place dans BITUME** : traces de pneus, fumée, étincelles et débris vivent dans des pools
  à capacité fixe (`src/traces.js` : 512 bandes, 48 fumées, 48 étincelles) ; le compteur
  `creations` du moteur (relu par `src/mesures.js` comme `creationsSeance`) prouve qu'aucun objet
  n'est créé en course — c'est exactement le « midRaceCreations » que le banc rapporte par image.
  Le préchauffage du moteur (`prewarm`, cuisson des atlas au chargement, envoi des décorations de la
  fenêtre suivante avant le raccord — 0.2.401) est la version navigateur de la « préparation GPU
  anticipée » : la compilation de programmes et la cuisson se font hors de la mesure, jamais pendant
  un raccord.

### 3.3 Éviction des accrocs aux bascules

- Les bascules de fenêtre de la Route sans fin sont le lieu classique des gels : construction du
  décor suivant, envoi GPU, PhysX. Les réponses déjà qualifiées dans le dépôt : transfert des
  décorations par lots avant le raccord (0.2.400/0.2.401), préparation par le Worker avec phases
  mesurées (`tools/qualification/regularite.mjs` : `phasesFlux`), gouverneur de triangles avec
  hystérésis douce (0.2.451, `src/budget-triangles.js`), herbe GPU sans pop (tapis prioritaire 0–35 m).
- La recherche confirme la méthode du dépôt : mesurer le gel *au bon endroit* (abscisse de la
  bascule) plutôt que le FPS moyen — c'est ce que fait le scénario `sans-fin` du nouveau banc
  (intervalles avant/après chaque bascule).

### 3.4 Mesures dans Chrome

- MDN, *requestAnimationFrame* (developer.mozilla.org) : le timestamp du rappel est la fin de rendu
  de l'image précédente, partagé entre tous les rappels d'une même image ; les rappels sont suspendus
  en onglet masqué — d'où la règle AGENTS « ne mesurer que volet visible », que le banc vérifie
  (compteur de masquages, `qualifiable`).
- Chrome DevTools, *Performance reference* (developer.chrome.com/docs/devtools/performance/reference) :
  la section Frames distingue image rendue à temps (verte), partiellement présentée (jaune) et perdue
  (rouge) ; le throttling CPU (2×, 4×, …) émule une machine plus lente — équivalent du `--cpu` du
  banc via `Emulation.setCPUThrottlingRate`. Les tâches longues au-delà de 50 ms sont signalées ;
  le banc les relève avec `PerformanceObserver` de type `long-animation-frame` (LOAF), comme
  `regularite.mjs`.
- Horodatages GPU : `timestamp-query` en WebGPU, `EXT_disjoint_timer_query_webgl2` en WebGL2 — le
  banc les active via `rendu.setProfiling` et ne rend `null` que si le navigateur ne les offre pas.
- Drapeaux de ligne de commande utiles (déjà repris du `banc-navigateur.mjs` existant) :
  `--enable-unsafe-webgpu` et `--use-webgpu-adapter=swiftshader` (ou `--use-angle=swiftshader`) pour
  le rendu logiciel de vérification, `--enable-gpu` pour le matériel, `--remote-debugging-port=0` +
  profil jetable pour le pilotage CDP, `--disable-dev-shm-usage`, `--hide-scrollbars`, et le
  `Local State` du profil avec `battery_saver_mode.state = 0` (Chrome bride l'affichage à 30 i/s
  sous 20 % de batterie — mesurer la machine, pas son alimentation).

### 3.5 Ce que la recherche n'ajoute pas au lot

Aucune technique nouvelle n'a été trouvée qui ne soit déjà implémentée dans BITUME (pas fixe, pools,
préparation anticipée, gouverneur). La valeur de ce lot est l'outil de mesure par contexte
(circuit × météo × palier × vue × tunnel × bascule × froid), qui manquait : les bancs existants
(`banc-navigateur.mjs`, `regularite.mjs`, `profil-triangles-carte.mjs`) couvrent la course globale
et le profil de carte, pas la matrice par circuit/météo/qualité/vue avec les gels localisés.

## 4. État connu de la fluidité (0.2.445 – 0.2.451)

Ce que les rapports déjà publiés ont démontré, sur matériel réel ou headless natif :

- **Mac Apple M5, 0.2.451, tour complet en 240 s** (WebGPU natif Metal headless,
  `rapports/spark-longues-ombres-2026-12-06/RAPPORT.md`) :
  - Moyenne : 60,02–60,15 i/s, p50 16,6–16,7 ms, p95 18,3 ms, pire 21,3–22,1 ms, **0 chute**,
    gouverneur au repos ;
  - Fine : 59,79 i/s, p95 18,6 ms, pire 24,2 ms, 0 chute, gouverneur λ 1 → 1,25 sur les secteurs
    denses (tri pic 2,32 M contre 164 k en Moyenne) ;
  - Fine en définition panneau Retina (toile 3024×1964) : 59,21 i/s, 0 chute ; en définition native
    littérale 6048×3928 : 16,92 i/s — la contradiction de la mission est documentée, le plafond
    débridé applique la décision David ;
  - le p95 headless porte un jitter du compositeur d'environ 1,7 ms ; le critère AGENTS en fenêtre
    visible (p95 ≤ 16,7 ms, pire ≤ 29 ms) reste à re-vérifier volet visible ;
- **0.2.445** (`rapports/t3-imposteurs-0.2.445/RECEPTION.md`) : au cockpit du Grand Huit sur Mac M5,
  rendu principal de 12,06 à 10,75 ms en médiane GPU, triangles de 5 398 855 à 4 895 035 ; la cuisson
  des atlas se fait une fois au chargement (4,2 à 11,5 ms de CPU au premier appel) ;
- **0.2.407** : rétroviseurs compris, p95 au Grand Huit sur Mac M5 de 30,6–33,3 ms (0.2.405) à
  26,4–28,1 ms ;
- **0.2.397** : sur 64 scénarios par machine, p99 des images à 18,8 ms (Mac M5 WebGPU) et 18,4 ms
  (Radeon 680M WebGL2) ;
- **0.2.401** : décorations de la fenêtre suivante envoyées au GPU avant le raccord ; départ de la 205
  allégé d'environ une demi-seconde sur le PC Radeon (avant le retrait de la 205) ;
- gouverneur de triangles (0.2.451) : cibles 15,5 ms (Légère), 16 ms (Moyenne), 31 ms (Fine/Extra),
  facteur borné [0,5 ; 1,25], hystérésis sans pop ; herbe GPU sans pop devant le nez ; Mac classé
  Moyenne (`src/autoconfig.js`, révision 8), RTX 5060–5090 en Fine/Extra.

## 5. Limites et suite

- **Le Mac de David a été mis de côté** (« plus besoin du mac », décembre 2026) et **david-pc
  (192.168.1.136) est injoignable** : les mesures matérielles de la matrice complète restent à faire
  sur les machines de David. Un banc non mesuré sur matériel réel ne prouve rien — celui de ce lot
  est validé fonctionnellement sur Spark en rendu logiciel, rien d'autre.
- Sous rendu logiciel, la simulation est avancée par `BITUME_JEU.avancer` quand les images sont trop
  rares : les intervalles mesurés restent ceux du rendu réel, mais ils ne qualifient aucun GPU.
- La Xbox ne peut pas porter le banc tel quel (pas de Node) ; voir la voie console du protocole.
- Suite possible, non faite ici : repli automatique de la matrice complète en `--serie` généré par
  script, et historisation des rapports par version dans le dépôt.