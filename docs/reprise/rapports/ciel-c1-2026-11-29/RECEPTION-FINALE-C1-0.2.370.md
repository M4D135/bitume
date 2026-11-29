# C1 — réception finale de la reprise, candidate 0.2.370

Date : 29 novembre 2026. **Code et preuves publiés ; qualification matérielle et temporelle encore ouverte.**
La candidate reste sur `candidat-c1-0.2.370`. Le runtime de `main` reste en **0.2.369**.
Aucun déploiement ; la version en ligne 0.2.353 est seulement celle signalée par David, sans nouvelle vérification du site.

## Résultat reçu

**36 nouvelles paires fixes sont recevables**, avec le profil graphique résolu complet identique avant/après.
Les 72 pages natives ont été réellement lues : **18 soleils et 18 lunes entiers** après modification,
dans les vues poursuite et cockpit des neuf circuits, sans occultation par le HUD aux positions choisies.
Les nuages sont présents et cohérents entre les deux images de chaque paire.

Ces témoins complètent les 237 paires historiques, le pilote et les quatre paires 205.
Ils ne réécrivent pas les limites des anciennes captures, ni les anciennes occultations naturelles.
La stabilité temporelle des ombres et la cadence du Mac de David ne sont toujours pas qualifiées.
La nouvelle paire vidéo Ovale reste rejetée : son fichier avant contient un trou de 1 547 ms.

## Provenance et conservation

- Captures : [run 46267353178](https://github.com/M4D135/bitume/actions/runs/46267353178),
  commit `4552c6f13a6daa02f889e3add61c6ea54bd9764c`. Le run est rouge : garde initial de pose trop strict,
  puis paire vidéo rejetée. Ce statut est conservé.
- Réception des **mêmes fichiers** : [run 46268363518](https://github.com/M4D135/bitume/actions/runs/46268363518),
  commit `040d16d6e1a6f49808560b9fd7777f53d5ba22ad`, **success** ; dix tests passent.
- Les [rapports et PNG originaux](captures-strictes/) et les [reçus corrigés](reception-finale/) sont
  copiés dans le dépôt par leurs arbres Git exacts. L’ancien verdict refusé et le nouveau verdict sont distincts.
  Les 225 fichiers des neuf manifestes ont été revérifiés par SHA256 et SHA Git dans la CI de réception.
- Environnement Mac : macOS 15.8.2 arm64, Chrome 158.0.8127.37, Node 24.22.3, WebGPU Apple.
  Une mire native est commune au job des neuf circuits ; une autre appartient au job vidéo.
  Ces mires attestent une présentation simple, pas la qualité ou la cadence du jeu.
- Les sources runtime et le HTML sont inchangés depuis C1 : arbre `src`
  `d506ad5c9fa3fc7f813fbef2e680c9923398835b`, HTML de 20 568 961 octets,
  SHA256 `c93ecdb85f7941b693dbe046809af5f75f14a2adc324d83a547a4e03f460d1b6`.
  Les deux HTML exacts sont contrôlés avant chaque campagne.
- L’exécuteur Linux a cessé de répondre pendant la reprise. Les correctifs récupérés via GitHub ont ensuite
  été exécutés en CI : neuf tests sur le Mac avant capture, dix avec le garde de pose final sur Ubuntu.
  Les nouveaux ZIP ont les digests annoncés par GitHub ; ils n’ont pas été recalculés localement.

## Témoins fixes des neuf circuits

Les quatre paires de chaque circuit utilisent une monoplace, graine 31, vitesse initiale 30 m/s,
jour puis nuit, en poursuite et cockpit. Les dimensions sont 1280 × 720.
La référence, la position réellement observée, la caméra, le champ, l’horloge et le temps de rendu
sont confrontés avant/après. Un vrai clic sur « Passer » interrompt la détection avant l’exposition du jeu.

Un seul profil complet est observé dans les 72 états : **high / Fine effectif modeste**,
`gpuModeste:true`, MSAA 0, échelle de carte d’ombre 1, ombres et halo actifs, PCSS et reflets désactivés,
résolution 1, deux glaces à 30 Hz. Ces contrôles ne certifient pas un autre profil graphique.

| Circuit | Départ témoin | Soleils entiers après | Lunes entières après | Écart max demande → pose | Preuves |
|---|---:|---:|---:|---:|---|
| 0 · Forêts du Pacifique | 2 150 m | 2 / 2 | 2 / 2 | 0,010287 mm | [PNG et rapport](captures-strictes/circuit-0/) |
| 1 · Marseille | 5 100 m | 2 / 2 | 2 / 2 | 0 mm | [PNG et rapport](captures-strictes/circuit-1/) |
| 2 · Karst et lagon | 5 429 m | 2 / 2 | 2 / 2 | 0,006945 mm | [PNG et rapport](captures-strictes/circuit-2/) |
| 3 · Sierra | 3 190 m | 2 / 2 | 2 / 2 | 0,001763 mm | [PNG et rapport](captures-strictes/circuit-3/) |
| 4 · Nord Atlantique | 9 730 m | 2 / 2 | 2 / 2 | 0,006819 mm | [PNG et rapport](captures-strictes/circuit-4/) |
| 5 · Route des Cimes | 2 930 m | 2 / 2 | 2 / 2 | 0,090215 mm | [PNG et rapport](captures-strictes/circuit-5/) |
| 6 · Larche | 17 820 m | 2 / 2 | 2 / 2 | 0,190581 mm | [PNG et rapport](captures-strictes/circuit-6/) |
| 7 · Baïkal | 4 760 m | 2 / 2 | 2 / 2 | 0,019633 mm | [PNG et rapport](captures-strictes/circuit-7/) |
| 8 · Ovale des Forges | 620 m | 2 / 2 | 2 / 2 | 0,002826 mm | [PNG et rapport](captures-strictes/circuit-8/) |

Les **72 pages** ont été affichées à leur résolution native. Les **72 toiles** séparées sont intègres,
leurs pixels ont été relus par le receiver et leurs empreintes recalculées ; elles dépassent la limite
d’affichage du connecteur et n’ont pas été inspectées visuellement ici. Aucun astre après n’étant
masqué par le HUD dans les pages, cette limite n’empêche pas le constat de visibilité des disques.

L’horloge des images fixes est commandée pour comparer les scènes. Le badge « 60 FPS » visible dans
ces PNG ne constitue **aucune mesure de cadence**.

### Route des Cimes et ombres de l’Ovale

Aux Cimes, **2 930 m donne un nouveau témoin entièrement dégagé dans les deux vues**, pour le soleil
et pour la lune. Aucun changement du relief, des rochers ou de la caméra n’a été nécessaire.
Les anciennes poses 3 720/690 m restent naturellement occultées ; elles ne deviennent pas recevables
par le simple ajout de cette nouvelle pose.

Sur l’Ovale, la réserve est confirmée dans une paire désormais parfaitement documentée :
le crénelage existe avant, mais les grandes marches des ombres après sont **plus étirées et visibles**,
notamment sous la voiture de droite en cockpit, de jour et de nuit. Le profil complet est identique :
une différence de profil interne ne peut plus servir d’explication à cette nouvelle comparaison.
Les [pages avant](captures-strictes/circuit-8/avant-jour-cockpit-p1.png) et
[après](captures-strictes/circuit-8/apres-jour-cockpit-p1.png) conservent ce témoin.
Aucune conclusion de scintillement n’est tirée des images fixes.

### Correction justifiée du garde de départ

Le premier receiver exigeait un écart demande → position inférieur à un micromètre.
Huit circuits sont donc initialement refusés, bien que leur pose soit exactement identique avant/après.
L’écart maximal observé est **0,190581 mm**, à Larche ; Marseille ne présente aucun écart.

La chaîne de pose passe par des coordonnées monde en float32, puis les reprojette sur la route.
Sur Sierra, appliquer `Math.fround` aux seules coordonnées monde et rappeler la projection du source
reproduit **exactement** les valeurs `s` et `d` du rapport Mac. Sans conversion float32, on retrouve
exactement `s=3190,d=0`. [Preuve numérique complète](PREUVE-ARRONDI-POSE-C3.json).

Le nouveau contrôle accepte **un millimètre entre la demande et la pose réelle**, enregistre chaque
écart signé et garde `reference.depart` strictement égal à la demande. Le comparateur avant/après
reste inchangé, avec sa tolérance de `1e-7 m` sur la position. Le dixième test accepte un décalage commun
de 0,5 mm, mais refuse 2 mm communs, 0,5 mm d’un seul côté et une référence altérée.
La re-réception recalcule les empreintes et pixels des mêmes PNG, sans relancer le rendu.

## Films natifs : résultat conservé, paire rejetée

Après le premier essai rejeté, le receiver utilise `-fps_mode passthrough`, compatible avec
FFmpeg 9.0.2. L’outil attend le premier état réellement rendu, puis observe huit secondes
de préparation native. Il enregistre ensuite douze secondes réelles du canvas en VP8, avec
une demande de 30 échantillons/s. Il ne remplace aucune horloge du jeu ou du navigateur.

| Variante | Durée native observée | Étendue PTS du fichier | Images distinctes non noires | Plus grand intervalle PTS | Réception |
|---|---:|---:|---:|---:|---|
| Avant .369 | 12,0622 s | 11,707 s | 183 | 1 547 ms | Rejeté : trou > 1 s |
| Après .370 | 12,0323 s | 11,839 s | 258 | 240 ms | Fichier recevable |

Les profils complets restent constants, la page visible, sans perte de périphérique ni erreur de rendu.
La préparation avant dure 8,237 s réelles mais ne fait avancer l’horloge du jeu que de 6,0167 à 6,9417 s,
avec trois pauses natives de plus de deux secondes. Une pause native de 1,582 s pendant le film
correspond au trou PTS entre **0,660 et 2,207 s**. Après, aucune pause native de plus d’une seconde
n’est consignée pendant le film.

Le fichier après passe les critères de pauvreté documentaire ; **la paire ne passe pas**.
La scène de coucher est donc **sautée conformément au garde du workflow**.
Aucun gain FPS ni cause propre à C1 n’est déduit de l’écart entre ces deux enregistrements.

Les huit [images extraites à leurs PTS natifs](films-natifs/ovale/INDEX-PREUVES.json) ont été lues :
les deux trajectoires sont visibles, les ombres sont plus courtes avant, longues avec des contours
en escaliers sur la chaussée et le talus après. Quatre images par film ne remplacent pas sa lecture
continue ; **l’absence de scintillement n’est pas certifiée**.

Les rapports, métadonnées et PNG exacts sont conservés dans [films-natifs/ovale](films-natifs/ovale/).
Les WebM complets restent dans l’[artefact 15313395614](https://github.com/M4D135/bitume/actions/runs/46267353178/artifacts/15313395614),
45 122 724 octets, digest ZIP GitHub
`c9d1a418f0e75118ca706b5aa1b1526f2b5b74653ce2075eb15bd60f61f36863`,
expiration annoncée le 13 décembre 2026.
Le [premier essai vidéo rejeté](PREMIER-FILM-REJETE-0.2.370.json) reste identifié séparément.
La livraison du premier bloc MediaRecorder n’est pas présentée comme l’arrivée du premier paquet vidéo.

## Cadence et décision de publication

Le dernier banc comparable demeure celui du run 46258815796 : **18 mesures, neuf paires,
0/9 circuits aux seuils avant comme après**. Aucun nouveau banc n’a été lancé pendant cette réception.
La chauffe d’une seconde, la durée de vingt secondes et les seuils p95 ≤ 16,7 ms / pire ≤ 29 ms
restent inchangés.

Le [diagnostic de cadence](DIAGNOSTIC-CADENCE-C1-0.2.370.md) distingue préparation, séance complète
et fenêtre mesurée. Il constate des coûts élevés en fin de séance sur Forêts et Sierra,
sans isoler une correction runtime propre à C1. Aucun correctif spéculatif n’a été appliqué.

**La reprise est publiée jusqu’au push, mais C1 reste en qualification.** Les sources non qualifiées
restent sur branche selon `AGENTS.md` ; `main` reçoit le suivi et les preuves, sans changement de son runtime.
Les prochains critères portent sur la cadence et les ombres en mouvement sur le Mac de David à
1390 × 1295, ainsi que sur la qualité des contours de l’Ovale. Ce Mac GitHub distant ne le remplace pas.
FERRO canonique, physique, caméras et modèle 205 sont préservés. **N1 non commencé ; aucun déploiement.**

[Reçu structuré](RECEPTION-FINALE-C1-0.2.370.json) ·
[réception automatique des 36 paires](reception-finale/RECEPTION-ENSEMBLE.json) ·
[rapport général C1](RAPPORT-CANDIDATE-0.2.370.md).
