# C1 — réception des images et mesures sur un Mac distant

## Dernière réception de la reprise

**36 paires strictes supplémentaires sont reçues**, profils complets égaux, 72 pages natives lues,
18 soleils et 18 lunes entiers après aux neuf témoins. La réception des mêmes fichiers après correction
justifiée du garde de pose réussit. Ovale : ombres crénelées, vidéo après recevable mais paire rejetée
pour trou avant de 1547 ms ; coucher sauté. Aucun résultat de cadence modifié.

[Réception finale, PNG et rapports conservés](RECEPTION-FINALE-C1-0.2.370.md).
Les campagnes historiques ci-dessous gardent leurs limites ; C1 reste ouvert.

29 novembre 2026. Candidate **0.2.370**, sources inchangées depuis `d23c198`.

## Premier résultat reçu

Le [pilote natif 46252811780](https://github.com/M4D135/bitume/actions/runs/46252811780),
commit `9ea720f1`, a réussi la mire WebGPU indépendante, puis une paire BITUME réelle :
**Karst et lagon, abscisse 5 429 m, poursuite, jour**. Les deux PNG ont été lus par
l'orchestrateur et par le relecteur graphique. Avant : aucun disque dans le cadre.
Après : disque entier, bord doux et halo dans le ciel, nuages encore distincts et piste lisible.
Les ombres des voitures sont plus longues. Aucun écran noir ni perte du périphérique WebGPU.

Cette paire est une preuve visuelle locale au scénario, pas une réception des neuf parcours.
Sa définition est de **960 × 540**. L'artefact GitHub est `15307007683` ; les images portent
les noms `avant-jour-poursuite-p1.png` et `apres-jour-poursuite-p1.png` dans `paire-native`.

## Provenance et comparaison

Le pilote a tourné sous **macOS 15.8.2 (24H232), arm64, Chrome 158.0.8127.37,
Node 24.22.3**. L'adaptateur réellement observé est `apple`, backend `webgpu`,
sans détection de rendu logiciel. Il s'agit d'un exécuteur GitHub Actions standard
`macos-15`, différent du Mac de David. Aucun accès à sa machine n'est revendiqué.

| Version | Référence des sources | SHA-256 du HTML effectivement chargé |
|---|---|---|
| Avant, 0.2.369 | `d45f7e3782911bcfcfeaedcecdc9de305f842b03` | `ef078b5d59e8148a751fc535cc25cf59b8c0a1eec5355cbd17bf4d0cec5a9902` |
| Après, 0.2.370 | Sources C1 de `d23c198` ; commits de qualification séparés | `c93ecdb85f7941b693dbe046809af5f75f14a2adc324d83a547a4e03f460d1b6` |

Les workflows reconstruisent la candidate, exigent ces empreintes et conservent l'arbre Git
de `src`. Aucun fichier FERRO verrouillé, fichier du modèle 205, paramètre de conduite,
caméra libre ou astre injecté ne remplace le jeu de production.

Les captures utilisent les caméras normales, la graine **31**, une vitesse de **30 m/s**,
le champ cockpit demandé de **60°**, les mêmes positions et les mêmes heures.
Six images commandées stabilisent chaque scène. Les métadonnées comparent la pose,
la caméra, l'heure, la vue et le palier de qualité avant/après ; elles ne prouvent pas à elles seules
que l'astre n'est pas occulté. Les PNG doivent être lus.

### Portée exacte de la comparaison historique

Les archives b19 et les témoins antérieurs du pilote et de la 205 consignent `J.profil.palier`, mais pas `gpuModeste` ni le profil résolu
complet. La comparaison vérifie donc les **champs enregistrés** — caméra principale,
pose, heure, dimensions et palier — sans certifier tous les réglages GPU internes.
La relecture du démarrage montre le même clic tardif sur « Passer » que dans l’ancien banc :
l’API du jeu apparaît après sa détection graphique initiale. Deux valeurs `high` ne suffisent
pas à établir que MSAA, résolution de carte d’ombre et reflets étaient identiques.

Cette limite reste attachée aux anciennes images. Elles documentent les astres, nuages,
ombres et occultations observés ; elles n’établissent pas à elles seules une comparaison
visuelle dont tous les paramètres GPU seraient prouvés identiques. Les prochaines captures
relèvent le profil complet et passent la détection dès l’ouverture de son vrai panneau ;
le validateur exige ces informations, avec une réserve explicite pour les archives historiques.

## Campagne complète

Le [run 46256492391](https://github.com/M4D135/bitume/actions/runs/46256492391),
commit `b19d95c4`, demande **1280 × 720** pour les neuf circuits et la Route sans fin.
Il comprend 54 paires principales, 171 paires complémentaires et 12 paires Route,
soit **237 paires**. Les exports de la toile doublent les PNG de page pour diagnostiquer
la présentation ; ils ne comptent pas comme des scénarios supplémentaires.

Quatre jobs séparent les principales, les complémentaires, la Route et le banc réel.
Les circuits de chaque groupe sont exécutés en séquence ; un artefact est conservé
immédiatement après chaque circuit. La matrice précédente `46254377393`, commit `8c619e82`,
a été remplacée alors que ses 19 captures n'avaient exécuté aucune étape. Son unique banc
avait rencontré l'erreur de démarrage décrite plus bas ; cet artefact est conservé.

Les principales couvrent poursuite et cockpit à deux positions de jour, puis les deux vues
de nuit. Les complémentaires couvrent les qualités Légère, Moyenne et Auto, les vues arceau,
nez, aileron et télé, les deux partages d'écran, le crépuscule et neuf points du cycle de
360 secondes. La qualité Fine est celle des principales.

La Route sans fin emploie son vrai préparateur, sa physique et son ouvrier de décor.
La cuisson est attendue à pose arrêtée pour comparer les mêmes changements de fenêtre ;
cette méthode ne mesure pas la fluidité du chargement pendant la conduite.

**Route sans fin reçue : 12 paires aux champs consignés concordants et 24 PNG de page contrôlés.** L’artefact
`15308436944` porte bien l’empreinte GitHub
`c62aae4b0fd9a4f7c128bacabad00bf93a12ba1689c70e6edce48032744ba80b`.
Soleil et lune sont visibles de jour/nuit en poursuite et cockpit monoplace, nuages préservés.
Le premier changement de fenêtre se situe à 1 420,95 m. Les directions restent identiques ;
les quatre carrés de 45 × 45 pixels autour des astres au début et six secondes après le relais
sont identiques bit à bit. Ce contrôle ne reçoit qu’un changement de fenêtre et ne mesure ni
la cadence du streaming ni le scintillement entre les instants. Au départ, le halo solaire
peut toucher le haut du cadre ou le HUD ; les témoins du relais montrent le disque entier.
[Réception Route et empreintes des PNG](RECEPTION-ROUTE-MAC-0.2.370.json).

**Les neuf circuits sont reçus : 54 paires principales et 171 paires complémentaires.**
Avec la Route, la campagne complète représente **237 paires et 474 PNG de page lus**.
Les 474 exports de toile ont également été contrôlés par dimensions et empreintes ; leur
inspection visuelle est ciblée sur les cas ambigus. En partage, cet export contient J1 :
les deux vues sont visibles dans la page, sans métrologie historique complète de J2.

Les trois jobs d’images sont terminés avec succès. Le statut global du run reste en échec
à cause de son job de banc, qui n’avait pas atteint la première page Chrome. Ce résultat
ne doit ni invalider les images effectivement reçues, ni être présenté comme une CI entièrement verte.

### Neuf parcours : résultats des principales

Chaque ligne représente quatre images après de jour et deux images après de nuit, comparées
à leur référence. Les poses sont celles du rapport géométrique ; elles ne couvrent pas chaque
mètre du parcours. Le cockpit est celui de la monoplace.

| Parcours | Soleil dans les quatre PNG après de jour | Lune dans les deux PNG après de nuit | Réserve observée |
|---|---|---|---|
| Forêts du Pacifique | 4 disques entiers | 2 disques entiers | Aucune occultation aux poses examinées |
| Marseille | 4 disques entiers | 2 disques entiers | Astres distincts des lampadaires |
| Karst et lagon | 4 disques entiers | 2 disques entiers | Aucune occultation aux poses examinées |
| Sierra | 3 entiers, 1 partiel | 2 disques entiers | Panneau HUD au cockpit de la seconde pose ; disque entier dans la toile sans HUD |
| Nord Atlantique | 4 disques entiers | 2 disques entiers | Astres au-dessus des crêtes aux poses examinées |
| Route des Cimes | 1 entier, 3 partiels | 1 entière, 1 partielle | Rochers ou crêtes devant les disques, selon la pose et la vue |
| Larche | 4 disques entiers | 2 disques entiers | Aucune occultation aux poses examinées |
| Baïkal | 4 disques entiers | 2 disques entiers | Aucune occultation aux poses examinées |
| Ovale des Forges | 4 disques entiers | 2 disques entiers | Ombres très étirées et contours crénelés sur le dévers |

Total : **32 soleils entiers et 4 partiels ; 17 lunes entières et 1 partielle**. Les disques
correspondants ne sont pas visibles dans les PNG avant. Les nuages restent lisibles dans
les scènes qui en contiennent ; leur faible présence sur une pose des Cimes n’est pas
assimilée à une disparition. Les ombres s’allongent, sans rupture statique nouvelle confirmée.

Le crénelage de l’Ovale est déjà présent avant, mais les ombres allongées le rendent plus
étendu et plus visible après, notamment en cockpit et dans les vues basses. Ce constat
est une **limite de qualité**, pas une preuve d’ombres lisses ou de stabilité en mouvement.
Les occultations des Cimes empêchent également de déclarer le critère « disque entier
dans deux vues » reçu pour toutes les poses de la recette. Aucun relief, HUD, modèle ni
ancrage de caméra n’a été déplacé pour obtenir une image favorable.

[Réceptions principales détaillées et empreintes](RECEPTION-PRINCIPALES-MAC-0.2.370.json).

### Vues, qualités et cycle : résultats complémentaires

Les **171 paires** couvrent les 19 scénarios de chacun des neuf parcours : qualités Légère,
Moyenne et Auto, arceau, nez, aileron avant, télé, deux partages d’écran, crépuscule et neuf
instants du cycle. Auto résout ici le profil `high`. Le soleil et les nuages sont reçus
dans les trois profils ; Légère désactive les ombres avant comme après. Les couleurs du
coucher, de la nuit et de l’aube ainsi que la lune sont présentes aux phases attendues.

- En télé, la caméra regarde ailleurs aux poses choisies : le soleil reste hors champ.
- En partage côte à côte, les deux vues montrent l’astre. En haut/bas, le soleil de midi
  dépasse le haut du cadre J1 poursuite ; J2 cockpit le montre. Les anciens JSON ne
  certifient pas numériquement l’appariement exact de la caméra et de la pose J2.
- À Sierra, cycle 326 s, le classement masque le soleil dans la page ; la toile sans HUD
  confirme son rendu. Les vues basses des Cimes gardent une occultation partielle par la crête.
- Les ombres crénelées de l’Ovale restent visibles en arceau, nez et aileron avant. Les
  rétroviseurs montrent le décor, sans preuve exhaustive de chaque astre dans chaque miroir.

Le drapeau `qualificationMaterielle: false` des rapports de capture est fixé par l’outil
parce que son horloge est commandée. Il ne signale pas un échec de la mire : l’adaptateur
observé est Apple/WebGPU natif, les mires sont valides et la présentation page/toile est
conforme. Aucune mesure de cadence ne découle de ces images.
Les neuf archives complémentaires recopient la même mire préalable, horodatée
`2026-11-29T11:27:52.931Z` : il s’agit d’une seule vérification distincte de présentation,
pas de neuf mesures matérielles indépendantes.

[Réceptions complémentaires détaillées et empreintes](RECEPTION-COMPLEMENTAIRES-MAC-0.2.370.json).

### Témoin Karst avant/après conservé

| Avant, 0.2.369 | Après, 0.2.370 |
|---|---|
| ![Karst avant C1](captures/karst-avant-jour-poursuite-p1.png) | ![Karst après C1](captures/karst-apres-jour-poursuite-p1.png) |

![Lune après C1 à Karst](captures/karst-apres-nuit-poursuite.png)

Ces PNG sont des copies originales non retouchées de l’artefact `15308842059`. Les autres
archives GitHub de cette campagne ont une conservation annoncée de 14 jours ; les réceptions
JSON gardent leurs identifiants et empreintes, et six PNG témoins sont conservés dans le dépôt.

### Témoins Route conservés

![Soleil après C1, poursuite au relais](captures/apres-route-jour-relais-0-poursuite.png)

![Lune après C1, poursuite six secondes après le relais](captures/apres-route-nuit-relais-6-poursuite.png)

![Soleil après C1, cockpit six secondes après le relais](captures/apres-route-jour-relais-6-cockpit.png)

Le badge « 60 FPS » de ces captures provient de l’horloge commandée ; il ne mesure aucune cadence.

## Vérification ciblée de la 205

Le [run 46254914973](https://github.com/M4D135/bitume/actions/runs/46254914973),
commit `e726bd6f`, complète la campagne par quatre paires : Karst et lagon au même point,
205 sélectionnée normalement, poursuite/cockpit, jour/nuit. Son pavillon peut masquer une
portion du ciel que la seule projection géométrique place dans le cadre. Cette vérification
conserve les ancrages du jeu et le modèle de David en lecture seule.

**Résultats 205 reçus : quatre paires aux champs consignés concordants, huit images de page lues.** La mire est correcte,
les deux HTML ont les empreintes attendues, l'adaptateur est Apple, la page est visible et aucune
erreur GPU ni perte de périphérique n'est rapportée. L'artefact est `15307379083`.
La [lecture structurée des huit PNG](RECEPTION-205-MAC-0.2.370.json) contient leurs empreintes.

| Vue au point 5 429 m | Avant | Après |
|---|---|---|
| Poursuite, jour | Aucun disque visible | Soleil entier et halo dégagés ; nuages distincts |
| Poursuite, nuit | Aucune lune visible | Lune nettement visible ; nuages et petites étoiles distincts |
| Cockpit, jour | Aucun disque visible | Centre solaire dans le cadre géométrique, **masqué par le pavillon/pare-soleil** |
| Cockpit, nuit | Aucune lune visible | Centre lunaire dans le cadre géométrique, **masqué par le pavillon/pare-soleil** |

Le centre projeté en cockpit est vers `(632, 127)` dans la page de 1280 × 720 ; la coque opaque
occupe ce point. Le pare-brise laisse voir les nuages plus bas. La caméra embarquée du rival,
visible dans la poursuite, montre également la lune. La piste reste lisible, l'habitacle devient
plus sombre et les ombres s'allongent sans coupure flagrante dans ces vues fixes.

Ce contrôle porte sur une seule position et n'établit pas que le cockpit 205 masque toujours
l'astre pendant tout le parcours. Il ne mesure ni la stabilité temporelle des ombres ni la cadence.
Le pavillon, le modèle et les ancrages ont été conservés : aucune transparence ni caméra déplacée
n'a été ajoutée pour fabriquer la visibilité.

## Cadence : une mesure distincte

Le badge « 60 FPS » des images figées provient de l'horloge commandée : il n'est pas une mesure.
Les coûts muraux des six images, qui incluent compilation, DevTools et attente de file GPU,
ne sont pas non plus des intervalles d'affichage du jeu en temps réel.

**Premier banc, rejeté avant navigation.** Le run `46254377393` a produit 18 rapports avec
`banc: null` : l'outil interrogeait la liste des onglets dès l'ouverture du port DevTools,
avant l'apparition du premier onglet dans Chrome en fenêtre. La boucle entière a duré
8,85 secondes ; aucune mesure de 20 secondes n'avait commencé. Mire et empreintes des HTML
étaient correctes. [Preuve de cet échec d'outil](ECHEC-DEMARRAGE-BANC-MAC.json), artefact
`15308217174`. Le correctif attend une vraie cible de page pendant au plus dix secondes,
avec requêtes bornées. Il n'a modifié ni l'horloge ni le calcul des résultats.

Le protocole du banc prévoit séparément **20 secondes réelles après une seconde de
chauffe**, avant puis après pour chaque circuit, séquentiellement sur la même VM. Chrome
est en fenêtre native, en poursuite, qualité Fine, graine 31, définition 1280 × 720.
Le banc conserve `p50`, `p95`, `pire` et `renduPrincipal` ; une page masquée ou une course
interrompue invalide la mesure. Le nombre de vrais dessins est distingué du nombre de rappels
de l'écran. Ces résultats caractériseront ce Mac distant ; ils ne seront pas présentés comme
des mesures du Mac de David.

**Deuxième banc, également rejeté avant navigation.** Le job `141326173813` du run
`46256492391`, artefact `15309045039`, conserve 18 rapports mais aucune mesure :
« expiré : première cible de page » à chaque lancement, après l’attente bornée de dix secondes.
Mire WebGPU Apple valide ; aucune scène BITUME n’a été chargée par ce banc.
[Diagnostic reçu](ECHEC-PREMIER-LANCEMENT-BANC-MAC.json).

Le banc démarrait un profil Chrome neuf sans `--no-first-run` ni `--no-default-browser-check`,
contrairement à la mire et aux captures qui réussissent. L’hypothèse est un accueil natif
Chrome préalable à la création des onglets. Les deux options sont ajoutées uniquement à
l’outil ; une paire pilote doit démontrer le démarrage et 20 secondes réelles avant d’étendre
la relance aux autres circuits. Aucun réglage du jeu, horloge ou seuil de cadence n’est modifié.

Le correctif est poussé dans `3479639e9551fe8f11c4664f9eda28582ddd5e31`, branche
`qualification-c1-banc-demarrage-20261129`. Son workflow est indépendant de la campagne
b19 et ne l’annule pas. Il exige une mire native et deux mesures recevables sur le circuit 0
avant les huit autres circuits. La recevabilité ne présuppose pas 60 images/s.

### Démarrage corrigé, première paire arrêtée sur une configuration différente

Le [run 46257910179](https://github.com/M4D135/bitume/actions/runs/46257910179), job
`141330681587`, fournit le pilote `15309350738`. Les deux pages sont trouvées dès la première
interrogation et deux mesures de 20 secondes sont bien produites, sans erreur GPU.

| Circuit 0, 1280 × 720, Fine demandée | Avant .369 | Après .370 |
|---|---:|---:|
| Cadence des dessins | 43,20/s | 47,06/s |
| p95 des callbacks | 33,3 ms | 34,5 ms |
| Pire intervalle | 1 731,6 ms | 385,5 ms |
| `gpuModeste` | false | true |

Ces mesures sont **recevables individuellement mais non comparables**. L’autodétection change
MSAA, reflets et atlas via ce drapeau même en qualité Fine. Le garde a donc arrêté le workflow
avant les huit autres circuits. Aucun gain ni régression C1 ne peut être déduit de cette paire.
[Mesures et diagnostic conservés](PILOTE-AUTODETECTION-DIFFERENTE-MAC.json).

La cause est précisée par l’ordre de démarrage : `BITUME_JEU` n’est exposé qu’après la fin de
la détection graphique. Attendre cette API avant de cliquer « Passer » arrive donc trop tard.
La correction de l’outil observe le panneau avant navigation et utilise son véritable bouton
Passer dès son ouverture, en conservant le contrôle de repli et les réglages réels du jeu.
Elle ne force pas `gpuModeste`, ne modifie aucune horloge et conserve les seuils.

### Banc comparable reçu sur les neuf circuits

Le correctif `a4e8c2eb4b2205490a9d9765c339a2e499d67720` a produit le
[run 46258815796](https://github.com/M4D135/bitume/actions/runs/46258815796), terminé avec succès.
L’artefact final `15310240048` conserve **18 mesures valides et neuf paires comparables**.
Le garde a été réexécuté sur l’archive reçue ; les dix-huit rapports ont aussi été relus
indépendamment. Les deux rapports du pilote sont conservés octet pour octet dans la campagne.

Chaque mesure passe la détection par un clic réel, puis arrête l’observateur au titre.
Les dix-huit caches indiquent `interrompu / annule`. Le profil complet est identique sur
les dix-huit mesures : Fine demandée, `gpuModeste=true`, MSAA 0, carte d’ombres échelle 1,
ombres actives sans PCSS, reflets désactivés, deux glaces à 30 Hz. Le rendu est Apple/WebGPU
non logiciel, en fenêtre restée visible, sans erreur ni course interrompue.

Conditions : **1280 × 720, poursuite, jour, été, graine 31 ; 20 secondes réelles après une
seconde de chauffe**. L’ordre est avant puis après sur la même VM, une seule passe par circuit.
Ces paramètres sont distincts du Mac de David et de sa définition de référence 1390 × 1295.

| Parcours | Dessins/s avant .369 | Dessins/s après .370 | p95 dessins avant | p95 dessins après |
|---|---:|---:|---:|---:|
| Forêts du Pacifique | 44,56 | 35,47 | 35,0 ms | 83,0 ms |
| Marseille | 59,30 | 54,80 | 18,8 ms | 28,8 ms |
| Karst et lagon | 50,30 | 50,75 | 31,7 ms | 33,2 ms |
| Sierra | 50,25 | 47,26 | 32,5 ms | 37,9 ms |
| Nord Atlantique | 47,75 | 53,11 | 34,3 ms | 19,2 ms |
| Route des Cimes | 51,15 | 54,12 | 33,3 ms | 19,7 ms |
| Larche | 57,40 | 57,15 | 19,0 ms | 19,0 ms |
| Baïkal | 46,41 | 54,25 | 35,3 ms | 19,2 ms |
| Ovale des Forges | 49,05 | 51,36 | 32,8 ms | 19,5 ms |

**Aucun des neuf circuits n’atteint les critères p95 ≤ 16,7 ms et pire intervalle ≤ 29 ms,
avant comme après.** Tous les p95 et tous les pires intervalles dépassent leurs seuils.
Les pires intervalles après vont de 233,0 à 1 420,8 ms. La recevabilité du banc établit
l’existence et la comparabilité des mesures ; elle ne vaut pas réussite des critères de cadence.

Cinq circuits ont davantage de dessins/s après et quatre en ont moins (0, 1, 3, 6).
Le p95 baisse sur quatre, augmente sur quatre et reste égal sur un. Ces écarts décrivent
cette passe ; la charge de la VM, les caches et le plafonnement des longs intervalles de
simulation ne sont pas isolés. Les positions finales diffèrent jusqu’à 21,43 m et 0,608 s
de simulation sur l’Ovale. Ces mesures ne suffisent pas à attribuer un gain ou une régression
au seul C1. Le cas Forêts est néanmoins conservé tel quel : 44,56 → 35,47 dessins/s,
p95 35 → 83 ms, sans le retirer du bilan.

Les deux séries restent séparées : [callbacks rAF](TABLEAU-RAF-MACOS.md) et
[dessins effectifs](TABLEAU-DESSINS-MACOS.md). Aux Cimes avant, il y a **1 024 callbacks
mais 1 023 dessins** ; les dix-sept autres mesures ont des comptes égaux. Les p95 et pires
intervalles coïncident numériquement ici, sans rendre leurs définitions interchangeables.

Preuves durables : [réception du banc](RECEPTION-BANC-MAC-0.2.370.json),
[analyse détaillée](BANC-MACOS-0.2.369-0.2.370.json), [journal CI](JOURNAL-BANC-MAC-0.2.370.log)
et [ZIP GitHub original](BANC-MACOS-0.2.369-0.2.370.zip), **149 900 octets**, SHA-256
`c4b5336f0f3193c8c186de829c480664ef00706ab2091d7cd1c4cb9ad1e6747e`.
Le ZIP a été copié sans modification ni recompression ; il contient les dix-huit rapports,
leurs sorties, le contexte, la mire et les contrôles du workflow.

## État du lot

Les archives historiques couvrent **242 paires et 484 pages** en incluant pilote et 205.
La nouvelle réception ajoute **36 paires et 72 pages** à profils complets égaux ; elle ne certifie
pas rétroactivement les profils historiques. Les deux campagnes restent identifiées séparément.

**C1 reste ouvert** : critères de cadence non tenus sur le Mac distant, Mac de David non mesuré,
stabilité temporelle des ombres non qualifiée et crénelage Ovale confirmé. La paire vidéo reste rejetée
pour le film avant ; le coucher n’a pas été lancé. `main` reste en 0.2.369 ; candidate 0.2.370 sur branche.
La publication du code, des outils et des preuves est achevée jusqu’au push.
Aucun déploiement et N1 non commencé. [Dernier reçu](RECEPTION-FINALE-C1-0.2.370.md).

### Synchronisation de la passation 205

Pendant la publication de C1, `main` a intégré la PR #59 dans `2f40e01` : huit fichiers
de suivi et de preuves de la 205 GTI r6, sans changement du jeu. Ses cinq documents propres
sont repris à l’identique dans la candidate ; ses ajouts aux trois suivis communs
(`REPRISE.md`, `ETAT.json`, grande liste) sont fusionnés avec le bilan C1. Aucun asset,
modèle, rendu ni source de la 205 n’est régénéré.
