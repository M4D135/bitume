# Compatibilité FERRO, nature et captures — 12 décembre 2026

## Résultat

Les **35 modules FERRO 0.3.55** présents dans Bitume correspondent aux sources et aux verrous canoniques des deux références contrôlées. La direction `longues-ombres` conserve la géométrie et les solides du vrai circuit des Cimes à saison égale, y compris avec les sols procéduraux et la neige en volume. Le contrôle natif historique p64 passe ses **54 empreintes**.

La lecture des deux anciennes CI distingue une interruption de course présente partout et **deux erreurs prouvées du harnais saisons** : un attendu incorrect sur les feuilles d'un circuit à deux climats, et une caméra recalculée depuis un sol dont la neige change réellement la hauteur. Ces deux erreurs sont corrigées dans `tools/captures-saisons.mjs` et couvertes par les tests de `verifications/captures-saisons.test.mjs`. La nouvelle suite saisons passe **7/7**. Le harnais pierres reste inchangé.

Ce lot ne modifie aucun runtime, shader, verrou, version ou workflow. Il ne valide pas les images WebGPU corrigées : les résultats de navigation et le diagnostic du périphérique appartiennent au lot de contrôle visuel distinct.

## Provenance

| Élément | Référence contrôlée |
|---|---|
| Bitume, HEAD lors des contrôles | `cb85f54bab817acb0c411baf3e2ca7ef693c02ac` |
| Main Bitume en fusion locale | `867af5376d683518a1f64808a36b238823ef4a22` |
| Version de l'arbre de travail | Bitume `0.2.464`, FERRO `0.3.55` |
| FERRO, source de propagation | `e90ded63001fc01b97e848de2d6043417603a3b2` |
| FERRO, tête de qualification PR #5 | `ffca25755228443462672fd8c9b5e8fad962431f` |
| Hôte des vérifications locales | Node `v24.24.0`, Linux x64 ; PhysX réel pour les tests qui l'indiquent |

Le contrôle des 35 modules relit les **octets des sources Git canoniques**, leur SHA-256 et les deux verrous ; il ne se contente pas de comparer les numéros de version. Les 35 identifiants sont uniques et les mêmes dans les trois verrous. Résultat détaillé par fichier : [ferro-35-modules.json](ferro-35-modules.json). Aucune source ni aucun verrou n'a été changé par cette vérification.

## Vérifications locales

| Vérification | Résultat | Portée exacte |
|---|---|---|
| Gels hiver, direction nature, pierres, saisons avant correction | **21/21** | Les quatre fichiers de tests existants ; [journal](contrats-cibles.log) |
| Saisons après correction | **7/7** | Quatre tests existants et trois ajouts ; [journal](captures-saisons-corrigees.log) |
| Simulation p64 | **54 empreintes exactes** | Trois cas, 18 empreintes chacun ; [journal](determinisme-p64.log) |
| Nature × hiver, scène enrichie des Cimes | **5 constructions conformes** | Deux directions × été/hiver, puis retour origine ; [mesures](nature-hiver.json), [journal](nature-hiver.log) |

Les 21 tests initiaux et les 7 tests saisons corrigés sont deux exécutions distinctes ; les quatre anciens tests saisons sont communs aux deux. Il ne s'agit pas d'une nouvelle exécution complète de toutes les vérifications Bitume.

Le contrôle p64 utilise les trois vrais cas `val-brule-sec-12`, `port-sable-pluie-12` et `baikal-neige-12`, avec 12 corps dynamiques chacun. Les scènes, configurations, états, contacts, événements et bilans sont comparés aux références existantes sans substitution. Les contrôles de sensibilité au dernier bit et à −0 passent aussi. Aucune fixture historique n'a changé.

### Nature dirigée et gels hiver

Le script [qualifier-nature-hiver.mjs](qualifier-nature-hiver.mjs) construit le **circuit du catalogue actuel**, avec les options enrichies : high, organique, neige en volume, décor progressif, horizon complet, végétation high, sols et pierres procéduraux. Il emploie les 2 600 candidats arbres par défaut ; le décor résultant comporte **861 arbres physiques**.

Pour chaque saison, `origine` et `longues-ombres` ont exactement les mêmes empreintes de positions, normales, UV, matériaux, indices, arbres, obstacles, mobiles PhysX et limites. La palette change réellement en été comme en hiver. Revenir à `origine` en hiver retrouve exactement les empreintes initiales de géométrie, palette et solides.

| Accotement réel des Cimes | Été | Hiver | Garde vérifiée pour les deux directions |
|---|---:|---:|---|
| Bande organique et lignes, matériau 14.25 | 25 432 sommets | 25 432 sommets | Couleurs strictement identiques entre saisons |
| Chaussée, matériau 21.125 | 10 056 sommets | 10 056 sommets | Chaque composante hivernale est au moins aussi claire |
| Sol herbeux remappé, matériau 25.125 | 56 320 sommets | 5 690 sommets | Le sol hivernal restant conserve son voile neigeux |
| Congères en volume, matériau 25 | 0 dans cet inventaire | 104 142 sommets | Présence conservée, sans neutraliser la neige |

**Limite utile du gel M8 existant :** les tests isolés `decor-accotement-hiver.test.mjs` n'activent pas `solsProceduraux`. Dans le jeu enrichi, le constructeur applique d'abord le voile au M8, puis remappe ces sols en 25.125. Le premier essai de notre nouveau script cherchait à tort un M8 encore présent dans la sortie finale et a échoué pour cette raison. Le journal [nature-hiver-hypothese-m8.log](nature-hiver-hypothese-m8.log) est conservé. Après lecture de la conversion finale dans `src/decor.js`, le script vérifie la même couleur neigeuse sur le matériau effectivement produit. Aucun test historique ni comportement du moteur n'a été modifié.

La comparaison de géométrie et de solides se fait **à saison égale**. La géométrie et les obstacles d'hiver peuvent légitimement différer de ceux d'été sous `neigeVolume`; cette différence n'est ni supprimée ni présentée comme une régression de la direction nature.

## Deux défauts du harnais saisons corrigés

### Feuilles : vérifier le climat de chaque caduc

Dans la CI `high-0-2`, l'automne du circuit mixte forêt/pacifique contient 1 979 caducs mais 840 sources. L'ancien test exigeait une source pour chaque caduc, quel que soit son climat. Or le profil automnal `pacifique` n'émet pas de feuilles ; le profil `foret` en émet.

La construction locale enrichie reproduit exactement cette répartition : **840 caducs forêt éligibles, 1 139 caducs pacifique inéligibles, 840 sources réelles**. L'attendu est maintenant établi depuis les troncs et `decor.saisonA(x,z)`, indépendamment de la liste des sources. Chaque source doit s'apparier à un caduc éligible à sa position ; le contrôleur refuse sources étrangères, doublons, manques, coordonnées invalides, hauteur invalide ou rayon nul. Il conserve l'absence de feuilles hors automne.

Le témoin réel vérifie que le test reste rouge pour six corruptions : aucune source, une source manquante, un doublon en dépassement, une source déplacée sur un persistant, une source déplacée sur un caduc du climat pacifique, et une hauteur non finie. Le compte attendu n'est pas ajusté au compte observé.

### Caméra : conserver la pose monde malgré la neige

L'ancien harnais choisissait de nouveau sa caméra pour chaque saison depuis la hauteur du sol et le pied du même arbre. La neige en volume change ces hauteurs, donc cette méthode contredisait le contrat « même caméra finale ».

Le harnais conserve maintenant la pose monde, la cible et l'identité horizontale du sujet depuis la **première saison demandée**. Il retrouve le sujet à sa vraie hauteur dans chaque saison suivante, puis rejoue les rayons de visibilité sur la scène PhysX courante. Aux Cimes, les neuf rayons et les enveloppes des autres houppiers restent exigés. Une pose désormais masquée ou enfouie provoque un échec explicite ; elle n'est pas remplacée par une nouvelle vue. Les comparaisons strictes de caméra finale et de caméra entre saisons restent actives.

Les deux témoins enrichis installent un nouveau monde PhysX depuis le décor réel de chaque saison. Ils constatent les déplacements hivernaux suivants tout en conservant exactement la caméra printanière :

| Scène | Déplacement vertical du sujet |
|---|---:|
| Forêts du Pacifique, high | +0,581252887125367 m |
| Route des Cimes, low | +0,5787048048114656 m |

Les tests vérifient aussi que l'ancien recalcul produit effectivement une autre caméra et qu'une ancre placée sous le sol est refusée. Le choix de la première saison comme ancre est explicite : avec un ordre de saisons différent, la vue initiale peut différer, mais reste commune à toute la comparaison.

## Triage exact des deux CI historiques

Sources : [pierres, run 48958646076](https://github.com/M4D135/bitume/actions/runs/48958646076), [saisons, run 48958646107](https://github.com/M4D135/bitume/actions/runs/48958646107). Les API des jobs et des artefacts sont conservées dans ce dossier. [ci-triage.json](ci-triage.json) relie chaque passage à son job, son archive et son rapport brut sous `ci-artefacts/` ; il inclut les SHA-256 des ZIP et des JSON extraits. Les PNG restent dans les archives d'origine et ne sont pas dupliqués ici.

Les deux runs déclarent la tête `cb85f54bab817acb0c411baf3e2ca7ef693c02ac`, mais leurs sept jobs ont réellement exercé le **commit de fusion CI `29cd10643d865ee4cd2ed1cca8cfe9dc4e317b06`**, arbre `031f0fd43819942d536267a65df34e31f4f88684`. Leur HTML a la même empreinte `0133ce2f068c5983bb1e649fd999afebc00db32763dfc320e0fc7037746a35e5`. Ce témoin historique ne doit pas être confondu avec la fusion locale de main `867af537` ni avec le futur commit des corrections.

| Job | Passages commencés / images obtenues | Constat distinct |
|---|---:|---|
| Pierres arche, `150582455837` | 1 / 0 | Première référence été interrompue ; initialisation, 177 cibles et visée de l'arche présentes |
| Pierres pont, `150582456134` | 1 / 0 | Première référence été interrompue ; 177 cibles, rayon central libre |
| Pierres refuge, `150582456186` | 1 / 0 | Première référence été interrompue ; 177 cibles, visée du refuge présente |
| Saisons high-3-5, `150582456378` | 1 / 0 | Sierra printemps interrompue après initialisation |
| Saisons high-0-2, `150582456690` | 7 / 6 | GPU perdu sur les six observations ; faux attendu de feuilles à l'automne forêt/pacifique et caméra différente en hiver |
| Saisons low-cimes, `150582456854` | 4 / 3 | GPU perdu sur les trois observations ; caméra différente en hiver, avant toute image hivernale |
| Saisons high-6-8, `150582456983` | 1 / 0 | Larche printemps interrompue après initialisation |

Les **16 passages commencés** portent tous l'erreur fatale `La séquence a quitté la course : erreur/course`. Les neuf observations disponibles indiquent toutes `gpuPerdu: true`, `gpuErreur: null` et `obstruction: false`. Le message combiné « Erreur graphique ou caméra masquée » vient donc ici du drapeau GPU perdu, pas d'une obstruction constatée. Les rapports sans image n'ont pas d'observation GPU permettant la même conclusion directe.

Les sept jobs sont rouges à l'étape de capture. Pour les pierres, les autres erreurs — images incomplètes, mesure de dessin absente, lecture CPU non vérifiée, sortie couleur non documentée — sont cohérentes avec l'arrêt avant la première image. Aucun indice de catalogue erroné ni mauvaise sélection des 177 pierres n'est observé. La visée centrale du pont n'intersecte pas nécessairement une pierre ; le contrat existant accepte un rayon libre et refuse un solide étranger. Ce comportement est préservé.

Le renderer déclaré est WebGPU via **Google SwiftShader**, HeadlessChrome 158, avec PhysX prêt. Ces captures logicielles ne mesurent pas les performances matérielles. Elles ne donnent pas l'appel responsable de la destruction du périphérique ni sa raison native. Les deux correctifs du harnais ne prétendent pas résoudre cette interruption GPU.

## Reproduction ciblée

Depuis la racine Bitume :

```sh
node --test --test-concurrency=1 --test-reporter=tap verifications/captures-saisons.test.mjs
node verifications/determinisme-simulation.test.mjs
node docs/reprise/rapports/suite-qualification-20261212/compatibilite/qualifier-nature-hiver.mjs
```

Pour le relevé initial, les quatre fichiers étaient `decor-accotement-hiver.test.mjs`, `direction-nature.test.mjs`, `captures-pierres.test.mjs` et `captures-saisons.test.mjs`, sous `verifications/`, avec le même lanceur Node séquentiel. Les nouvelles scènes enrichies utilisent les vrais générateurs et les vraies requêtes PhysX ; aucun navigateur ou périphérique GPU n'est simulé pour revendiquer des images valides.
