# Diagnostic WebGPU — CI 48967783617

## Résultat observé

Les deux variantes sans fenêtre perdent leur unique périphérique WebGPU avant la première image. Attendre la queue GPU à chaque pas ne prévient pas cette perte : la variante instrumentée échoue lors de sa **première attente**, dans la chauffe. Le profil fenêtre/blit conserve le périphérique, produit les trois captures et une preuve finale canvas/présentation valide. Il reste rouge sur cinq gardes météo conservées. **Aucune des trois variantes n'est une qualification complète du scénario météo ou une mesure de cadence matérielle.**

Run : [48967783617](https://github.com/M4D135/bitume/actions/runs/48967783617), commit `473819df1189c801fa81ce3c30c6148121fc85a7`, arbre `225149cc44229f6b9c89a2a93e29c808b05108ea`. Les trois jobs sont terminés, conclusion `failure`. Aucun relancement. Source exacte du workflow : [workflow-source.yml](workflow-source.yml) ; réponses GitHub archivées : [run-final.json](run-final.json), [jobs-final.json](jobs-final.json), [artifacts-final.json](artifacts-final.json).

| Variante | Job | Images historiques | Périphérique courant | Appels JS à destroy observés | Preuve finale sans HUD | Échec conservé |
|---|---:|---:|---|---:|---|---|
| headless-historique | 150611419133 | 0/3 | id 1, perdu | 0 | absente | Écran erreur/course |
| headless-attente-gpu | 150611419132 | 0/3 | id 1, perdu | 0 | absente | Première attente GPU rejetée |
| fenetre-blit | 150611418903 | 3/3 | id 1, présent et suivi | 0 | valide, écart RGB nul | Cinq gardes météo |

## Provenance commune

Les trois jobs reconstruisent deux fois le même HTML : **BITUME 0.2.465**, FERRO **0.3.55**, PhysX **5.12.0**, **19 870 777 octets**, SHA256 `62d143916b45b1feb72610149365d1a715247562ab4f05a10bd00f8abdbc5db1`. Les copies `COMMIT.txt`, `TREE.txt`, `RECONSTRUCTION-SHA256.txt`, les journaux de construction et les 35 modules du verrou vérifiés sont dans chaque dossier d'artefact. Les trois jobs passent chacun les **46/46 tests d'outillage**. La version .465 reconstruite en CI fait foi ; l'ancien build local .464 ne désigne pas cet artefact.

Chrome **158.0.8127.88**, Node **v24.22.3**, WebGPU **google swiftshader**, `logiciel:true`, rendu 540 × 960 à DPR 1. Cas `sillage300-portrait-poursuite`, circuit réel `forets-du-pacifique`, graine de référence 17017, circuit graine 11, été, qualité demandée `high`, caméra poursuite, rétros désactivés. Le joueur reste à s=280 m et le premier rival à s=298 m ; vitesse prescrite 83,3333333333 m/s, soit 300 km/h. Les poses sont fixées par l'outil, le temps rAF est commandé : le « 10 FPS » du HUD correspond au pas de 0,1 s, **pas à une performance observée**.

Les trois variantes gardent 60 pas de chauffe, trois captures à 0,1 s, les mêmes hooks météo et les mêmes gardes. La sonde est installée avant le jeu et conserve une horloge réelle monotone, distincte du temps simulé. Le diagnostic utilise `file://` et `--remote-debugging-pipe`, sans serveur ni port. Le workflow effectivement exécuté utilise `max-parallel: 3`, trois runners distincts et `fail-fast: false`.

## Chronologie des pertes

### Headless historique

Sonde active à 62,2 ms ; demande du périphérique à 2 032,8 ms ; device id 1 créé à 2 252,2 ms ; perte à **24 039,1 ms**, soit **21 786,9 ms après sa création**. `device.lost` résout avec `reason: destroyed`, `message: Device was destroyed.`. Le panneau du jeu affiche l'interruption du périphérique ; `deviceLost` et `contextLost` sont vrais. Aucun événement WebGPU `uncapturederror` ni appel JavaScript à `destroy()` n'a été observé.

Le stderr conservé rapporte, le 12 décembre 2026 à **11:19:05.965026 UTC**, l'absence de `SharedImageBackingFactory` pour une `WebGPUSwapBufferProvider` RGBA_8888 de 540 × 960. À 11:19:05.990927, la création du backing échoue ; à 11:19:05.992650, Chrome rapporte un état GPU invalide. La perte mesurée via `timeOrigin + performance.now()` arrive vers **11:19:06.025 UTC**. Ces horloges permettent de rapprocher les événements ; elles ne constituent pas une mesure de débit GPU.

### Headless avec attente après chaque pas

Device id 1 créé à 2 277,8 ms. La **première attente** commence à **21 904,8 ms** ; le périphérique est perdu à **22 347,8 ms**, **443 ms après le début de cette attente** et 20 070 ms après sa création. L'attente rejette à **23 160,3 ms** avec `OperationError: A valid external Instance reference no longer exists.`. Une seule attente a commencé, une seule a rejeté, aucune n'a terminé. La perte porte encore le motif `destroyed` sans appel JS à `destroy()` observé.

Le stderr rapporte la même impossibilité de créer le backing de présentation à **11:18:24.746408 UTC**, puis l'échec de `CreateSharedImage` à 11:18:24.786545. La perte correspond à **11:18:24.787400 UTC**. Il n'est donc pas nécessaire d'avoir exécuté les 60 pas de chauffe pour obtenir cet échec dans cette variante. L'attente ajoutée ne corrige pas le problème.

### Fenêtre/blit

Device id 1 créé à 2 978 ms et toujours présent lors du relevé final. Aucun `destroy()`, aucune perte, erreur WebGPU ou erreur de sonde. La fin de la séquence historique est marquée à **408 511,5 ms réels** ; les trois screenshots ont des temps simulés de **6,1 / 6,2 / 6,3 s**. La durée réelle comprend le rendu logiciel, les commandes CDP et les captures ; elle ne qualifie aucun FPS de matériel.

La preuve finale supplémentaire à **6,4 s** compare un export brut du canvas avec un screenshot de ce même canvas isolé du HUD. Les deux images font 540 × 960, luminance moyenne **0,4273762583**, pixels noirs **0**, écart moyen/max des blocs RGB **0 / 0**. La preuve est valide. Elle **n'atteste pas rétroactivement** la présentation des trois captures historiques : `presentationTroisScreenshotsHistoriques:false` demeure explicite.

Examen visuel effectué sur [la première capture](fenetre-blit/fenetre-blit/capture/0000.png) et [la preuve sans HUD](fenetre-blit/fenetre-blit/capture/preuve-presentation-finale.png) : voiture, route, autres voitures, végétation et ciel sont visibles ; des panaches d'embruns apparaissent derrière les voitures. Cela n'atteste pas la présence ou la fidélité de la couche optique de visière. Les trois images restent celles d'une nature neutre ; aucun preset dirigé n'est validé ici.

## Cinq gardes météo à analyser séparément

Elles sont identiques sur les trois observations fenêtre/blit. Leur déduplication produit les cinq erreurs du rapport de scénario ; `rapportCapture.erreurs` est vide et `fatal` nul. Aucun seuil ni garde n'a été modifié.

| Garde de `tools/captures-meteo.mjs` | Champ réellement lu | Valeur observée |
|---|---|---|
| Qualité rendue différente du scénario | `o.j1.qualite` contre `high` | propriété absente ; `S.reference.qualite` vaut pourtant `high` |
| Optique WebGPU inactive | `o.vitres.j1.backend` | propriété absente |
| Visière non préparée ou non dessinée : j1 | `pret`, `dessins`, `etapes` de `o.vitres.j1` | propriétés absentes |
| Allure des effets différente de 300 km/h | `o.j1.vitesse * 3.6` | `vitesse` absent ; positions des voitures et `o.vitres.j1.vitesse` valent bien 83,3333333333 m/s |
| Dépôts de sillage non visibles à grande vitesse | mouillage piste > 0,5 ; `o.vitres.j1.eau` > 0,05 ; `visieresVisibles.j1` vrai | piste 0,929–0,931 ; `eau` absent ; visibilité fausse |

Les trois objets `o.j1` ne contiennent que `pluie:0`, `abri:false`, `embruns:0,8077–0,8087`. `o.vitres.j1` contient `id`, `vitesse`, `mouillage:0,9393–0,9396`, `neige`, `phase`, `ombre`, `abri`. `vitresGPU` est vide. Ces constats suggèrent un contrat d'observation à examiner, sans prouver que le rendu météo est correct. Détail complet, y compris les poses et caméras : [COMPARAISON.json](COMPARAISON.json) et [rapport de capture fenêtre](fenetre-blit/fenetre-blit/capture/rapport.json).

## Différences de lancement et correction minimale proposée

Les deux headless ont exactement les mêmes flags, hors chemin temporaire de profil : `--headless=new`, GPU actif, SwiftShader WebGPU/Vulkan/ANGLE, bac à sable désactivé sur le runner, CDP pipe. Seule l'attente de fin GPU après chaque pas distingue leur protocole.

La fenêtre retire `--headless=new` et ajoute Xvfb/X11, `--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE`, `--disable-vulkan-surface`, `--disable-gpu-watchdog`, ainsi que les trois options supprimant le bridage en arrière-plan. Les commandes intégrales sont conservées dans chaque `lancementChrome` et dans [COMPARAISON.json](COMPARAISON.json). Cette variante change plusieurs facteurs ; elle ne départage pas encore présentation, watchdog et configuration native.

La correction minimale du harnais consiste à **proposer explicitement le profil fenêtre/blit pour les captures logicielles de qualification**, en enregistrant ce profil dans les paramètres de comparabilité, et à exiger pour chaque image comparée une preuve canvas/présentation liée à son index et à son temps. Le mode historique demeure disponible comme témoin ; aucun repli silencieux ni assouplissement des gardes. Le drainage GPU à chaque pas n'est pas retenu comme correction puisque son témoin échoue dès la première attente. Aucun changement de runtime ou de shader n'est justifié par cette expérience seule.

## Limites de preuve et archive

- La sonde couvre le contexte JavaScript instrumenté. Les appareils créés dans des Workers et les destructions internes du navigateur ne sont pas des appels JS à `destroy()` observables par cette interception. Le motif `destroyed` n'identifie donc pas un appel du jeu.
- Aucun événement, périphérique ou signal n'a été omis dans ces trois traces bornées ; aucune erreur de sonde. Cela ne transforme pas leur silence en preuve d'absence de toute erreur native.
- Le transport conserve **les 8 000 derniers caractères de stderr**, et non un historique complet garanti. Ces queues sont copiées sans modification dans `stderr-chrome-fin.log` de chaque variante ; les erreurs pertinentes des deux headless y sont présentes. Les journaux GitHub complets accessibles sont archivés séparément.
- Rendu logiciel sur runners partagés, sans GPU natif, sans essai de conduite ni endurance. Aucune cadence matérielle qualifiée. Une répétition indépendante reste nécessaire pour estimer la reproductibilité du profil fenêtre ; aucune relance de cette expérience n'a été demandée ici.

Les ZIP téléchargés ont été vérifiés contre les empreintes GitHub : historique `576304f6e91298ce16123c432434e3f61c7ae69c375c6bbe9a6abb3e6ffd2455`, attente `f41263bb1d5c80b15e246596a952aabae7fa909860528c073e3dbcb0e80657e9`, fenêtre `810df5825e2f0a37cae188f64c3ac19e2bc3e3ca6673db1b022743f66df61cb6`. Leurs contenus sont extraits ici ; [EMPREINTES.json](EMPREINTES.json) donne les SHA256 des fichiers archivés. `comparaison-provisoire.json` conserve le point intermédiaire à deux jobs ; ce README et `COMPARAISON.json` sont le bilan final des trois variantes.
