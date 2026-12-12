# Preuves CI visuelles — consolidation du 12 décembre 2026

## Résultat

**Les 50 paires de PNG des comparatifs bords et végétation sont identiques octet pour octet entre .463 et .464.** Les deux jobs du [workflow lumière/bords](https://github.com/M4D135/bitume/actions/runs/48958646140) ont réussi. Les images écran et les lectures directes de la toile WebGPU ont été comparées séparément par SHA-256.

**Les trois échecs du workflow eau/caméras sont également reproduits sur le `main` exact antérieur au lot.** Le [témoin exécuté sur main](https://github.com/M4D135/bitume/actions/runs/48959882989) échoue avec le même message `La séquence a quitté la course : erreur/course` que le [candidat](https://github.com/M4D135/bitume/actions/runs/48958646122), à paramètres de scène et environnement déclarés identiques hors version du jeu.

Ces deux constats sont distincts : **50 paires neutres identiques prouvent la non-régression des vues testées ; elles ne valident pas visuellement le nouveau préréglage dirigé `longues-ombres`.** Aucun FPS matériel, tour complet du circuit pilote ou résultat d’endurance n’est établi par ces captures logicielles.

## Versions réellement comparées

| Repère | Témoin | Candidat |
|---|---|---|
| Sources du jeu | `ffee270d705bc0f5fb6a7980604f77611be56f87` | merge de PR `29cd10643d865ee4cd2ed1cca8cfe9dc4e317b06` |
| Tête publiée de PR 62 | — | `cb85f54bab817acb0c411baf3e2ca7ef693c02ac` |
| Version construite | `0.2.463` | `0.2.464` |
| Taille HTML | 19 859 281 octets | 19 870 124 octets |
| SHA-256 HTML | `ff28a77e6d826841e21f347a2ca8df2a78118d9205cb9f35f26ae5d895f8dece` | `0133ce2f068c5983bb1e649fd999afebc00db32763dfc320e0fc7037746a35e5` |

Le workflow lumière/bords reconstruit les deux jeux puis utilise **l’outil candidat pour capturer les deux HTML**. Le champ `source.commit` des rapports de capture désigne donc le dépôt de cet outil dans les deux cas. Les fichiers `TEMOIN.txt` / `CANDIDAT.txt`, la version affichée et les hashes des HTML identifient les véritables runtimes comparés. Les modifications locales déclarées de `SIZE.json`, `VERSION.json` et `dist/bitume.html` résultent de ces reconstructions.

Les métadonnées des trois exécutions et leurs jobs sont conservées dans [executions-github.json](executions-github.json). Aucune relance n’a été nécessaire sur le candidat ; le témoin main a été déclenché une fois, par `workflow_dispatch`, sans modification de main ni déploiement.

## Comparatifs bords et végétation

| Cas | Circuit réellement chargé | Poses par version | Paires PNG comparées | Résultat |
|---|---|---:|---:|---|
| Bords | `route-des-cimes` | 4 | 8 : écran + toile | 8 identiques |
| Végétation | `grand-huit` | 21 | 42 : écran + toile | 42 identiques |

Contexte commun : Chrome 158, Linux, WebGPU `google swiftshader`, rendu logiciel, fenêtre Xvfb et configuration de présentation `swiftshader-vulkan-blit`, 960 × 600, DPR 1, PhysX 5.12.0 prêt. Les deux côtés utilisent le transport CDP `pipe`. L’horloge est `raf-commande` ; les temps de ces captures ne mesurent pas la cadence du joueur.

Les paramètres sont identiques avant/après, ainsi que l’environnement hors version. La référence effective diffère uniquement par les nouveaux champs déclarant la nature **neutre** : cinq valeurs `(1, 1, 1, 0, 1)` et signature vide. Aucun preset dirigé n’est appliqué.

Les rapports ne contiennent ni erreur de capture ni avertissement console. Bords signale une même alerte `blocs-fugitifs` dans les deux versions, à l’image 2, pour les deux mêmes blocs ; elle est conservée telle quelle. Les 21 poses végétation couvrent sept distances, de 113 à 173 m, dans trois modes : octa, maillage et octa sans ombres FERRO. Les vérifications de pixels non noirs et la mire de présentation ont réussi.

### Pièces et captures consultables

- [Comparaison exhaustive bords](comparaison-bords.json) : 8 paires, hashes, versions et contexte. L’artefact bords est conservé intégralement dans `bords/`.
- [Comparaison exhaustive végétation](comparaison-vegetation.json) : 42 paires, hashes, versions et contexte. Les deux rapports bruts, les commits et la preuve de mire sont conservés dans `vegetation/`.
- [Rapport bords avant](bords/bords-avant/rapport.json) et [après](bords/bords-apres/rapport.json).
- [Rapport végétation avant](vegetation/vegetation-avant/rapport.json) et [après](vegetation/vegetation-apres/rapport.json).

| Capture après, identique au témoin correspondant | Observation |
|---|---|
| [Bords : versant](bords/bords-apres/0000.png) | Versant et soutènements |
| [Bords : virage 9](bords/bords-apres/0002.png) | Chaussée et bord du virage |
| [Végétation octa, 113 m](vegetation/vegetation-apres/0000.png) | Avant la distance centrale de transition |
| [Végétation octa, 143 m](vegetation/vegetation-apres/0003.png) | Distance centrale, ombres actives |
| [Végétation octa, 173 m](vegetation/vegetation-apres/0006.png) | Après la distance centrale de transition |
| [Végétation maillage, 143 m](vegetation/vegetation-apres/0010.png) | Même pose, représentation maillée |
| [Végétation sans ombres, 143 m](vegetation/vegetation-apres/0017.png) | Même pose, ombres FERRO désactivées |

Les 84 PNG végétation avant/après ont tous été téléchargés et comparés. Cinq captures après sont retenues dans ce dossier pour éviter de versionner une deuxième fois toutes les images identiques. Le [ZIP original végétation](https://github.com/M4D135/bitume/actions/runs/48958646140/artifacts/16609924432), de 71 491 119 octets, contient la série complète ; son SHA-256 est `3afbecb467006e0cd92fbeb0ef550bc25e4b1cf11c2c7ac56b109b5ebc5c7d9f`. Le [ZIP bords](https://github.com/M4D135/bitume/actions/runs/48958646140/artifacts/16609638805), de 12 026 147 octets, a pour SHA-256 `0588e94abfd6b08d6887093e4703ccea4942bb169658ec7ecf9340fb96d5a170`. GitHub indique une expiration de ces deux artefacts au 19 décembre 2026 ; les rapports, manifestes et captures sélectionnées de ce dossier restent les preuves versionnables.

L’identité des PNG établit une préservation de ces vues. Elle ne démontre ni progrès esthétique, ni absence de tous les défauts anciens. Les vues représentatives ont été regardées ; l’approbation du rendu du parcours pilote et du nouveau préréglage reste à faire sur les captures natives prévues dans [le protocole de parcours](../parcours/README.md).

## Témoin main des échecs headless eau/caméras

| Scénario | Taille, vues | Témoin main | Candidat |
|---|---|---|---|
| `sillage300-portrait-poursuite` | 540 × 960, poursuite | `erreur/course`, 0 image | `erreur/course`, 0 image |
| `sillage300-portrait-cockpit` | 540 × 960, cockpit | `erreur/course`, 0 image | `erreur/course`, 0 image |
| `duo-vues` | 960 × 540, cockpit / poursuite | `erreur/course`, 0 image | `erreur/course`, 0 image |

Les paramètres de chacun des trois scénarios sont strictement identiques entre témoin et candidat : graine, circuit, pluie, qualité, vues, rétroviseurs, départ, vitesse, chauffe et pas de capture. L’environnement déclaré est identique hors version : HeadlessChrome 158, WebGPU SwiftShader logiciel, même résolution et PhysX 5.12.0 prêt. Le candidat expose en plus la recette nature neutre. Les piles d’erreur ont des numéros de ligne différents ; le message fatal est identique.

Le [manifeste de comparaison headless](comparaison-headless.json) contient les paramètres, environnements, identifiants des six artefacts, hashes et chemins des rapports. Chaque archive originale est extraite sous `headless/temoin-main/<cas>/` ou `headless/candidat/<cas>/` avec son commit, environnement, build et rapports.

Le témoin utilise l’outil de sa propre version et le candidat utilise le transport pipe livré dans PR 62. **Ce symptôme est donc antérieur à la migration pipe.** Ces rapports n’identifient pas sa cause basse couche et ne prouvent pas que chaque autre scénario rouge a la même cause. Leur liste d’erreurs console vide n’atteste pas l’absence d’une perte de périphérique WebGPU.

Une capture distincte du [workflow démos candidat](https://github.com/M4D135/bitume/actions/runs/48958646083), sur `forets-du-pacifique`, affiche explicitement « Le périphérique graphique a été interrompu » et « Device was destroyed. » Elle est conservée avec son [rapport brut](headless/demo-forets-candidat/visuel-demo/apres/route-forets-du-pacifique/rapport.json), sa [capture](headless/demo-forets-candidat/visuel-demo/apres/route-forets-du-pacifique/0000.png) et sa [provenance](headless/demo-forets-candidat/provenance.json). Cela constate une perte sur ce cas précis ; aucune cause commune, notamment watchdog, n’est déduite sans preuve.

## Ce qui reste à qualifier

1. Examiner `origine` puis `longues-ombres` sur le vrai circuit pilote `forets-du-pacifique`, avec le même candidat et l’axe de comparaison `nature` déclaré.
2. Mesurer la cadence native, fenêtre visible, GPU matériel identifié, puis les cycles d’endurance sur le Mac ou le Spark. Ces workflows logiciels ne remplacent pas cette étape.
3. Traiter les anciens scénarios de capture en erreur en coordination avec le chantier actif : certains désignent encore des circuits ou ancres remplacés. Le témoin ci-dessus couvre les trois cas eau/caméras uniquement.

Aucun runtime, seuil ou garde de capture n’a été assoupli pour obtenir ces résultats. Le diagnostic complémentaire de panneau d’erreur et de perte WebGPU a été préparé séparément, sans être appliqué ; le témoin exact a suffi à établir la préexistence du symptôme eau/caméras.
