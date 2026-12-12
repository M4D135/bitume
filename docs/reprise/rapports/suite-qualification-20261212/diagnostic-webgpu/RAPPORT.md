# Diagnostic des pertes WebGPU — préparation du 12 décembre 2026

## État de ce lot

La sonde et les trois variantes de diagnostic sont prêtes. **46 tests ciblés passent**, dont des échanges CDP par tubes avec un faux processus Chrome, la préservation des erreurs et le contrôle de la preuve canvas supplémentaire. **Aucun navigateur réel ni benchmark n’a été exécuté pour ce lot** : les traces réelles des trois jobs GitHub restent nécessaires avant toute conclusion sur la cause des échecs.

Les [preuves et hashes des six fichiers](PREUVES.json) et le [journal complet des tests](tests-node.txt) accompagnent ce rapport. La base locale est `cb85f54bab817acb0c411baf3e2ca7ef693c02ac`, avec `main` `867af5376d683518a1f64808a36b238823ef4a22` en cours de fusion par l’orchestrateur. Ce lot ne modifie aucun runtime, shader ni réglage livré au joueur.

## Ce que la sonde observe

`tools/qualification/sonde-webgpu.mjs` est injecté par `Page.addScriptToEvaluateOnNewDocument` **avant le jeu et avant l’horloge commandée**. Il capture la fonction native `performance.now`, l’origine réelle de l’horloge et l’ordre des événements. Le `Date.now` déterministe des captures ne change donc pas les temps du diagnostic.

Chaque `GPUDevice` reçoit une identité locale. La sonde consigne la résolution de `device.lost`, avec raison et message, et les appels JavaScript à `destroy()`, avec pile, temps, retour ou exception. Elle écoute également les erreurs WebGPU sans les annuler. Le périphérique principal lu dans `BITUME_JEU.rendu` est relié à cette identité ; la destruction d’un ancien périphérique n’invalide pas un nouveau périphérique sain.

Les wrappers conservent le receveur, les arguments, le `GPUDevice` résolu, les retours de `destroy()` et les exceptions/motifs de rejet. `requestDevice()` renvoie une **promesse dérivée**, explicitement documentée : elle ajoute un microtour et propage le rejet, au lieu de l’avaler dans une branche d’observation détachée. Le diagnostic reste exclu des mesures de cadence.

La mémoire est bornée : 64 périphériques détaillés, 256 événements récents, 512 signaux CDP émis au maximum, piles de 4 096 caractères et messages de 2 048 caractères. Toute saturation est comptée. Le flux CDP conserve les événements déjà reçus si la lecture finale de la page devient impossible. La portée est celle du contexte JavaScript instrumenté ; les périphériques créés dans un Worker ne sont pas couverts.

Le panneau fatal, la séance, le renderer et le stderr Chrome complètent le rapport. **L’erreur initiale n’est jamais remplacée par un échec du diagnostic.** Une perte ou une erreur du périphérique courant révélée seulement au relevé final fait encore échouer le résultat.

Contrats WebGPU consultés : [requestDevice](https://www.w3.org/TR/webgpu/#dom-gpuadapter-requestdevice), [destroy](https://www.w3.org/TR/webgpu/#dom-gpudevice-destroy) et [lost](https://www.w3.org/TR/webgpu/#dom-gpudevice-lost).

## Trois variantes, une seule scène

Le runner réutilise le scénario et les hooks de `captures-meteo.mjs`, avec toutes ses validations : **`sillage300-portrait-poursuite`, 540 × 960, 60 pas de chauffe, 3 images, pas de 0,1 s**. Les options ne permettent pas de raccourcir ce cas silencieusement.

| Variante | Différence de diagnostic |
|---|---|
| `headless-historique` | Flags headless existants ; aucune attente GPU ajoutée entre les pas |
| `headless-attente-gpu` | Même mode ; `queue.onSubmittedWorkDone()` attendu après chaque pas du pilote, démarrage et chauffe compris |
| `fenetre-blit` | Fenêtre Xvfb et configuration existante `swiftshader-vulkan-blit` ; pas d’attente GPU ajoutée entre les pas |

La troisième variante change plusieurs facteurs déjà présents dans le chemin de capture fenêtré : présentation Vulkan, watchdog désactivé et bridage de fond désactivé. Un résultat différent ne permet donc pas, à lui seul, d’attribuer la cause à l’un de ces facteurs. Les arguments Chrome exacts sont conservés dans `lancementChrome`.

La sonde est active dans les trois variantes. Les options de sonde et d’attente sont inscrites dans les paramètres ; une comparaison A/B avec des options différentes est déclarée non comparable par l’outil visuel. Le diagnostic vise à départager des conditions d’exécution, sans présenter cette matrice comme un A/B de performance.

### Preuve canvas après la séquence historique

Lire un canvas via `toDataURL()` synchronise ses écritures. Pour préserver le régime GPU des 60 pas de chauffe et des 3 images historiques, **la preuve brute est réalisée seulement après leur fin**, avec un pas supplémentaire explicitement marqué hors de cette séquence.

Cette preuve supplémentaire produit deux PNG : le canvas brut et un screenshot du même canvas, isolé temporairement du HUD par `visibility`. La géométrie et la simulation restent en place, et la visibilité est restaurée même si le screenshot échoue. Le noir et la divergence de présentation sont refusés ; des moyennes RGB sur 12 × 8 blocs permettent la comparaison malgré une éventuelle différence de définition interne.

**Cette image supplémentaire ne valide pas rétroactivement les trois screenshots historiques.** Le rapport distingue `diagnosticTechniqueComplet`, `presentationFinale`, `presentationTroisScreenshotsHistoriques: false` et `cadenceMaterielle: false`. Même si le diagnostic termine correctement, son statut reste `diagnostic-technique-termine-presentation-historique-non-qualifiee`. Les trois screenshots doivent encore être examinés comme tels.

Une capture ou une validation échouée donne toujours un code retour 1, même si sa trace a été recueillie. Les erreurs d’options donnent un code retour 2.

## Commandes prévues en CI

Construire une fois le même HTML pour les trois jobs, puis utiliser un dossier neuf par invocation. Le runner charge uniquement le fichier local et le transport CDP `pipe`. Il n’exécute pas la mire autonome `webgpu-presentation.mjs`, qui utilise un autre transport.

```bash
node --test verifications/controle-visuel*.test.mjs verifications/parcours-reference-pipe.test.mjs

node tools/qualification/diagnostic-capture-webgpu.mjs \
  --html dist/bitume.html --chrome /usr/bin/google-chrome \
  --sortie qualification/headless-historique --variante headless-historique

node tools/qualification/diagnostic-capture-webgpu.mjs \
  --html dist/bitume.html --chrome /usr/bin/google-chrome \
  --sortie qualification/headless-attente-gpu --variante headless-attente-gpu

xvfb-run -a node tools/qualification/diagnostic-capture-webgpu.mjs \
  --html dist/bitume.html --chrome /usr/bin/google-chrome \
  --sortie qualification/fenetre-blit --variante fenetre-blit
```

Le rapport agrégé est dans `<sortie>/rapport.json`, le rapport détaillé et les images dans `<sortie>/capture/`. Conserver ces fichiers même lorsque le processus échoue.

## API complémentaire pour les scénarios

`capturer({ circuitId: 'route-des-cimes', ... })` résout l’identifiant sur **le catalogue du HTML chargé**, avant d’appeler `reference()`. Les identifiants absents, ambigus ou vides sont refusés. L’indice effectif et l’identifiant réel sont consignés puis vérifiés pendant chaque capture. Le CLI expose `--circuit-id`, exclusif avec un `--circuit` explicite.

Les orchestrateurs météo et couverts relaient `diagnosticWebGPU`. Le drainage nécessite l’activation explicite de la sonde. L’option de preuve postérieure à la séquence reste une option du runner de diagnostic ; elle ne change pas les captures ordinaires.

## Vérifications significatives

- Identité du périphérique et distinction entre plusieurs devices ; perte déjà résolue avant réception du device ; destruction JavaScript corrélée à sa pile réelle.
- Valeurs, receveurs, arguments, exceptions synchrones et rejets conservés ; horloge réelle maintenue après installation de l’horloge déterministe.
- Saturation et flux CDP bornés ; état conservé lorsque le relevé final de la page échoue.
- Export du canvas dans la tâche de soumission, puis attente GPU optionnelle, sans pas supplémentaire implicite.
- Perte tardive du périphérique courant refusée après des images et une preuve valides ; anciens devices volontairement détruits ignorés.
- Canvas noir refusé même si un HUD blanc permettait à une mesure de screenshot global de dépasser le seuil de noir.
- Trois images historiques conservées, preuve postérieure séparée, comparaison du canvas et de sa présentation, restauration CSS.
- CLI en échec non nul et rapport conservé ; transport uniquement par tubes, sans socket DevTools.

La prochaine étape est l’analyse des traces réelles des trois variantes : identité du device, ordre `destroy` / `lost`, pile éventuelle, phase de survenue, fin des attentes GPU et différence canvas / présentation. À ce stade, aucune cause — destruction par le jeu, accumulation de travail GPU, watchdog ou présentation — n’est déclarée prouvée.
