# Longues Ombres — parcours de référence exécutable

## État du lot au 12 décembre 2026

L’outil est livré, ses contrôles Node passent, et son refus d’exécution dans cet environnement est enregistré. **Aucune capture du jeu, cadence matérielle ou endurance réelle n’est validée ici.** Chrome démarre assez pour signaler que la création de son socket Unix interne est interdite par l’hôte ; il s’arrête avant l’ouverture de la page. Aucun service ni port DevTools n’a été ouvert et aucun contournement de cette restriction n’a été tenté.

Preuves locales :

- [`tests-node.txt`](tests-node.txt) : **39/39**, soit 17 tests du protocole et de ses verdicts, 8 du transport par tubes, 14 contrôles visuels existants conservés.
- [`tentative-locale/rapport.json`](tentative-locale/rapport.json) : véritable lancement du candidat, statut `echec`, **0 image**, **0 mesure**. Le rapport imbriqué conserve stderr et la pile d’erreur.
- [`tentative-locale/index.html`](tentative-locale/index.html) : index consultable localement de cette tentative, avec le lien vers la séquence interrompue.

Le build essayé est **BITUME 0.2.464**, **19 870 124 octets**, SHA-256 `0133ce2f068c5983bb1e649fd999afebc00db32763dfc320e0fc7037746a35e5`. Le navigateur extrait est **Google Chrome 159.0.8154.58**, Linux x64. Le téléchargement Playwright a d’abord échoué en HTTP 403 ; le paquet Chrome officiel a ensuite été téléchargé et extrait dans le dossier temporaire, sans installation système. Le blocage restant est :

```text
FATAL:chrome/browser/process_singleton_posix.cc:297
socket() failed: Operation not permitted (1)
```

Le test de transport utilise aussi un **faux processus parlant CDP par deux descripteurs hérités** : il vérifie réellement l’attachement, les réponses, les exceptions et la fermeture du processus, sans socket. Ce test n’est pas présenté comme un lancement réussi de Chrome ou de BITUME.

## Ce que la commande parcourt

```bash
node tools/qualification/parcours-reference.mjs \
  --html dist/bitume.html \
  --sortie /tmp/bitume-parcours-unique \
  --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --angle native --fenetre oui
```

Le dossier de sortie doit être neuf. `--help` décrit toutes les options. Node 22 ou plus et un Chrome récent disposant de WebGPU suffisent ; aucune bibliothèque npm supplémentaire n’est nécessaire.

Le protocole versionné `longues-ombres`, version 1, impose :

| Paramètre | Valeur par défaut |
| --- | --- |
| Circuit | `forets-du-pacifique` — Circuit des Longues Ombres |
| Véhicule | Monoplace F1 uniquement |
| Secteurs de départ | 800 m et 5 200 m |
| Conditions | Sec/cockpit, sec/poursuite, pluie/cockpit, pluie/poursuite |
| Course | Graine 17017, pilote automatique, solo, difficulté 1, vitesse initiale 44 m/s |
| Image | Qualité medium, 960 × 540 CSS, DPR 1, jour, été, rétroviseurs activés |
| Nature | `origine` ; option explicite pour les autres recettes |
| Captures | 4 pas de chauffe, puis 48 images séparées de 0,05 s simulée |
| Cadence / cycles | 2 s de chauffe, 20 s réelles par cas, 3 cycles sur la même page |

Il y a donc **8 cas** par cycle. Les départs sont nommés par abscisse, sans prétendre correspondre à un point d’intérêt précis. Ils couvrent deux zones du circuit composite ; **ces sous-séquences ne constituent pas un tour complet**. Pour un smoke bref : `--departs 800 --conditions sec-cockpit --images 3 --mode visuel`.

`--mode visuel` ne lance que les captures. `--mode cadence` réalise une seule série en temps réel. `--mode endurance` répète cette série dans la même page, avec des relevés entre les cycles. `--mode tout`, par défaut, lance les captures puis les cycles en temps réel. Le jeu reste en séance d’essai ; les records et fantômes sont exclus par le contrat `reference()` / `banc()`.

Les outils avancés existants restent en place. Ce lot réutilise `capturer()`, l’horloge commandée, l’analyse PNG et la comparaison de `tools/controle-visuel.mjs`, ainsi que `BITUME_JEU.reference()` et `BITUME_JEU.banc()`. Il ajoute une série commune, ses gardes, ses preuves et ses verdicts. Il ne remplace pas les parcours tunnel, Route sans fin ou Larche de `banc-fluidite.mjs`.

## Trois types de preuves séparés

### Images déterministes

`requestAnimationFrame` est piloté par l’outil, comme dans le contrôle visuel existant. Les conditions, la graine et les pas simulés sont fixés. Les PNG et les positions de la voiture sont conservés image par image. Le contrôle vérifie la vraie scène, le marqueur d’essai, la F1, PhysX prêt, WebGPU sans erreur ni `deviceLost`, la recette nature réellement construite et les deux toiles de rétroviseurs en cockpit. La poursuite peut naturellement masquer ces deux toiles.

Les images noires, figées ou les variations fugitives détectées restent des **alertes à examiner**, car un élément de HUD, une ombre ou un mouvement peut les déclencher. `sain` signifie que les contrôles instrumentés passent ; l’appréciation de l’image, des matériaux et du cadrage reste une revue humaine. **Aucun FPS n’est calculé à partir du temps commandé.**

### Cadence réelle

La seconde phase ouvre une page avec les horloges natives, sans appel à `avancer()` ni remplacement de rAF. Le banc du jeu mesure séparément les intervalles rAF et les rendus principaux : nombre d’images, p95, p99, pire intervalle, images longues, interruption et retour au titre. Les observations pendant le banc conservent position, visibilité, erreurs du périphérique, triangles, rétroviseurs et créations tardives disponibles.

Les glaces ne sont exigées qu’après un rendu principal effectivement horodaté au-delà de la chauffe : elles sont encore masquées dans le gabarit au lancement de la séance. L’identité de la course, la nature et la santé du périphérique restent vérifiées dès le départ et pendant la chauffe. L’absence de toute observation après un rendu au-delà de la chauffe interdit la qualification matérielle.

La qualification matérielle exige une preuve positive : backend WebGPU, adaptateur identifié, `logiciel === false`, absence de nom SwiftShader/lavapipe/llvmpipe, fenêtre ouverte et page visible, PhysX prêt, au moins 10 secondes et 120 rendus principaux, séance complète et réglages restaurés. Un résultat sous logiciel, un environnement incomplet ou une fenêtre absente n’obtient jamais un budget matériel « tenu ».

Le budget porte sur **les rendus principaux**, et non le seul réveil rAF. Le défaut est p95 ≤ 16,667 ms, pire ≤ 50 ms ; ces valeurs sont des critères configurables, pas des performances annoncées. Pour reprendre le critère Mac documenté dans le dépôt, en 1 390 × 1 295 :

```bash
node tools/qualification/parcours-reference.mjs \
  --html dist/bitume.html --sortie /tmp/longues-ombres-mac-medium \
  --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --angle native --fenetre oui --mode cadence \
  --taille 1390,1295 --qualite medium --duree 30 --chauffe 3 \
  --p95 16.6666667 --pire 29
```

Garder la fenêtre au premier plan et éviter une autre charge de mesure simultanée. Le rapport ne déduit pas de temps GPU à partir du CPU : les temps de ce protocole sont des intervalles de présentation/rendu. Les chronomètres GPU détaillés du banc avancé restent un complément distinct.

### Endurance et mémoire

Les scénarios de chaque cycle s’exécutent successivement dans **la même page et le même navigateur**. La mémoire est relevée au titre, avant la série puis après chaque cycle complet : `Runtime.getHeapUsage` et compteurs DOM. Les erreurs, pertes de périphérique et interruptions sont bloquantes ; une séance en échec arrête la série au lieu de produire des réussites partielles silencieuses.

Exemple de séance de plus de 30 minutes mesurées, hors préparation :

```bash
node tools/qualification/parcours-reference.mjs \
  --html dist/bitume.html --sortie /tmp/longues-ombres-endurance \
  --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --angle native --fenetre oui --mode endurance \
  --taille 1390,1295 --duree 60 --chauffe 3 --cycles 5
```

8 cas × 60 s × 5 cycles représentent 40 minutes mesurées. Le champ `enduranceLongueObservee` n’est vrai qu’après au moins 1 800 secondes mesurées et trois cycles complets sans échec de série. Il ne certifie pas tous les modes du jeu.

Le tas JS ne représente ni la VRAM ni la mémoire totale du navigateur. Aucun GC n’est forcé. Une croissance sur plusieurs points signale une investigation, **pas une fuite prouvée** ; une baisse ou un plateau ne prouve pas l’absence de fuite. La préparation, les caches et le moment de la collecte peuvent expliquer des deltas. Le lot local ne contient aucune valeur de mémoire mesurée sur le jeu, puisque Chrome n’a pas pu démarrer.

## Comparaison avant / après

Les deux exécutions doivent employer les mêmes hooks de qualification. Le candidat expose `BITUME_JEU.versions` ; l’ancien HTML de production 0.2.463 ne l’expose pas. L’outil le refuse explicitement : une comparaison avec cet ancien HTML exige d’abord une baseline portant le même contrat d’instrumentation. **Le lot ne prétend pas avoir comparé les images ou FPS de .463 à .464.**

Une comparaison immédiatement définie sur le candidat est `origine` contre `longues-ombres`, avec l’axe nature annoncé :

```bash
node tools/qualification/parcours-reference.mjs \
  --html dist/bitume.html --sortie /tmp/longues-ombres-origine \
  --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --angle native --fenetre oui --mode visuel --nature origine

node tools/qualification/parcours-reference.mjs \
  --html dist/bitume.html --sortie /tmp/longues-ombres-dirigees \
  --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --angle native --fenetre oui --mode visuel --nature longues-ombres \
  --reference /tmp/longues-ombres-origine/rapport.json --axe nature
```

Sans `--axe nature`, un changement de recette est non comparable. Avec cet axe, **seules** la recette et sa signature peuvent varier ; qualité, météo, circuit, horloge, résolution, navigateur, GPU, PhysX, vues et trajectoire restent contrôlés. Les différences de pixels sont des données de comparaison, pas une appréciation automatique « mieux » ou « moins bien ».

Pour la cadence, le poste, l’OS, l’architecture, le navigateur, le GPU, la résolution, le profil résolu et PhysX doivent correspondre. Les deux séries doivent être qualifiables sur matériel, et la distance effectivement parcourue doit rester proche (écart ≤ max(10 m, 5 %)). Une série réelle ne prétend pas à la trajectoire bit à bit de l’horloge commandée. Un changement de machine ou un rendu logiciel conserve les nombres bruts mais **ne produit aucun delta de performance qualifié**.

## Lecture des verdicts et codes de sortie

| Champ / statut | Sens |
| --- | --- |
| `qualifications.sante` | Contrats de scène, périphérique, progression et restitution |
| `qualifications.image` | Revue humaine requise dès que des séquences visuelles sont présentes |
| `qualifications.cadence` | `non-mesuree`, `materiel-non-qualifie`, `budget-tenu` ou `budget-depasse` |
| `memoire.statut` | `non-mesure`, `observe` ou `a-examiner` |
| `statut=echec` | Lancement, scène, rendu, interruption ou restitution en échec |
| `statut=budget-depasse` | Mesure matérielle qualifiable, budget demandé dépassé |
| `statut=non-comparable` | Comparaison globale incompatible |
| `statut=a-examiner` | Alertes d’image ou tendance mémoire à regarder |

Code **0** : exécution technique terminée ; cela ne dispense pas de lire les qualifications séparées. Code **1** : échec, budget dépassé ou comparaison incompatible. Code **2** : appel invalide, fichier absent ou dossier de sortie déjà utilisé. Les rapports intermédiaires sont sauvegardés entre les cas, pour conserver les résultats d’une interruption.

## Validation du code et fichiers

```bash
node --test verifications/parcours-reference.test.mjs \
  verifications/parcours-reference-pipe.test.mjs \
  verifications/controle-visuel.test.mjs
git diff --check
```

Les tests négatifs couvrent mauvais circuit, météo/qualité/point de départ dérivés, fausse F1, mauvaise scène, absence de marqueur d’essai, device perdu, recette seulement annoncée, disparition des rétroviseurs, simulation figée, mesure interrompue, zéro rendu, réglages non restaurés, GPU inconnu, logiciel, fenêtre absente et échantillon court. L’A/B refuse les trajectoires et les matériels différents. Le transport vérifie messages fragmentés jusque dans l’UTF-8, réponses désordonnées, erreurs, délais bornés, fermeture des attentes et du processus ; il interdit les arguments de port DevTools.

Fichiers du lot :

- `tools/qualification/parcours-reference.mjs` : commande et rapport.
- `tools/qualification/parcours-reference-modele.mjs` : plan versionné, gardes, verdicts et comparaison.
- `tools/qualification/parcours-reference-cdp.mjs` : transport CDP par tubes hérités et nettoyage du navigateur.
- `tools/controle-visuel.mjs` : transport migré vers les tubes, options et contrats conservés.
- `verifications/parcours-reference*.test.mjs` : tests du lot.

Le rendu FERRO, la simulation et les modules verrouillés ne sont pas modifiés par ces outils. Les raccords de `reference()` / `banc()` et de nature sont suivis dans le rapport d’intégration de la consolidation.
