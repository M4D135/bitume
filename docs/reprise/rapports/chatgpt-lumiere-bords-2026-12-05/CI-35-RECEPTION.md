# Réception des 35 contrôles rouges de la PR #60

Réception terminée le 06/12/2026 à 00 h 14, heure de Paris. Branche `chatgpt/lumiere-bords-20261205`, PR conservée en brouillon. Aucune fusion ni mise en ligne.

## Résultat exact

**Les 35 contrôles rencontrent aussi leur premier blocage original sur main**, à scène et paramètres identiques. Les 70 commandes (35 paires) sortent avec le code **1**, sans timeout, signal ou erreur de lancement. Ce constat est une preuve d'exécution, pas une déduction tirée de l'ancienneté des sources.

- **28 paires** : mêmes scènes atteintes, dans le même ordre, mêmes codes et mêmes erreurs fatales originales courantes. Verdict strict `echec_identique_prouve`.
- **7 paires** : même premier arrêt fatal original, mais progression différente ensuite. Verdict strict **`inconclusif` conservé** ; la revue indépendante atteste le premier blocage et les passages communs, sans déclarer les campagnes entières identiques.

Le [workflow de diagnostic](https://github.com/M4D135/bitume/actions/runs/47579650149) termine donc **rouge**, avec ses sept comparaisons strictes inconclusives. Les 35 contrôles originaux restent eux aussi rouges. Aucune relance n'a été effectuée pour obtenir une égalité fortuite, aucun seuil ni garde n'a été assoupli et aucun message d'erreur n'a été effacé.

| Campagne | Paires | Même parcours et mêmes fatals | Même premier blocage, progression différente |
|---|---:|---:|---:|
| Démos | 12 | 10 | 2 |
| Saisons | 4 | 0 | 4 |
| Eau et caméras | 3 | 3 | 0 |
| Couverts | 6 | 6 | 0 |
| Pierres | 3 | 2 | 1 |
| Météo | 7 | 7 | 0 |
| **Total** | **35** | **28** | **7** |

## Conditions et provenance

Chaque paire utilise un seul runner Ubuntu, Node **24.22.3**, Chrome **158.0.8127.88**, les mêmes arguments et les outils propres à chaque révision. La commande courante est exécutée une fois sur main puis une fois sur le candidat, même après l'échec du témoin. Les scripts sont vérifiés inchangés avant et après.

| Référence | Commit | SHA-256 du HTML |
|---|---|---|
| main 0.2.446 | `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2` | `2b669a4c8632e96a24b92f8a1e9e46ac4ca0f441644575a7ddd4db6f15d380c5` |
| Candidat 0.2.447 | `7f2827e637b128c462223191b1cc86605920512a` | `4d9851f534bdc06b4c5a9cc6d003b0cd26a7355e7de0152d629640c2cd4a0aec` |

Le banc est publié au commit `8f175748ccdb4b0dd0261e3b504a3e4a275525e9`. Les sources du jeu de ce commit sont identiques à celles du candidat `7f2827e`. Les outils et les tests du banc n'entrent pas dans les copies figées dont il rejoue les captures.

Les [preuves JSON complètes](ci35/preuves-compactes.json) conservent les codes, les erreurs, les passages, les empreintes des pages et outils, les environnements, les liens des 35 jobs et de leurs 35 artefacts. Leur SHA-256 est `698e675da159185d298612f4ab2cd0db2854540837d983d732ee4acd8bd76e87`. La [vérification finale](ci35/VERIFICATION-FINALE.json) contrôle chaque ligne. Les chemins `artifacts/...` des données désignent les dossiers des archives Actions, pas des fichiers d'image ajoutés au dépôt. Les sept revues détaillées sont conservées dans `ci35/revue/`.

L'inventaire `fichiers` de la vérification garde également les empreintes d'intermédiaires de collecte ; leurs données sont regroupées dans le reçu compact et ne sont pas dupliquées ici. Les verdicts et les sept revues sont conservés sans réécriture après les résultats.

## Preuve pour chacun des 35 contrôles

Dans le tableau, **parcours concordant** signifie que les passages effectivement atteints et leurs erreurs fatales concordent. **Premier arrêt confirmé** signale une différence de couverture, détaillée juste après. Dans tous les cas, les codes sont **1 / 1** ; aucune ligne n'est une réception visuelle réussie.

| N° | Contrôle | Premier blocage commun sur main et la PR | Portée | Preuves |
|---:|---|---|---|---|
| 1 | `saisons-high-6-8` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/saisons-high-6-8.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393702/job/145622199821) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016145) |
| 2 | `saisons-low-cimes` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/saisons-low-cimes.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393702/job/145622199969) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016097) |
| 3 | `saisons-high-3-5` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/saisons-high-3-5.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393702/job/145622199991) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016057) |
| 4 | `saisons-high-0-2` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/saisons-high-0-2.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393702/job/145622200043) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016095) |
| 5 | `demo-forets-du-pacifique` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199694) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016053) |
| 6 | `demo-baikal` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/demo-baikal.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199889) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016061) |
| 7 | `demo-nord-atlantique` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199900) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016051) |
| 8 | `demo-marseille` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199916) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016044) |
| 9 | `demo-route-des-cimes` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199917) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016035) |
| 10 | `demo-ovale-des-forges` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199920) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016092) |
| 11 | `demo-karst-et-lagon` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199964) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016083) |
| 12 | `demo-sierra` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622199976) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016039) |
| 13 | `demo-larche` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622200015) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016087) |
| 14 | `demo-securite` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622200024) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016069) |
| 15 | `demo-meteo` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622200051) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016043) |
| 16 | `demo-grand-huit` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/demo-grand-huit.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393603/job/145622200087) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016049) |
| 17 | `eau-cameras-sillage300-portrait-poursuite` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393578/job/145622199494) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016108) |
| 18 | `eau-cameras-duo-vues` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393578/job/145622199707) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861016062) |
| 19 | `eau-cameras-sillage300-portrait-cockpit` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393578/job/145622199721) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017225) |
| 20 | `couverts-cimes-galerie` | Catalogue incorrect : Cimes | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393581/job/145622199503) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017243) |
| 21 | `couverts-cimes-deux-vues` | Catalogue incorrect : Cimes | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393581/job/145622199701) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017268) |
| 22 | `couverts-cimes-dessus-toit` | Catalogue incorrect : Cimes | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393581/job/145622199710) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017299) |
| 23 | `couverts-cimes-rocher` | Catalogue incorrect : Cimes | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393581/job/145622199716) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017320) |
| 24 | `couverts-cimes-echelles` | Catalogue incorrect : Cimes | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393581/job/145622199779) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017416) |
| 25 | `couverts-haut-col-portails` | Catalogue incorrect : Haut-Col | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393581/job/145622199885) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017341) |
| 26 | `pierres-route-des-cimes-refuge` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393884/job/145622200367) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017399) |
| 27 | `pierres-route-des-cimes-pont` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393884/job/145622200617) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017421) |
| 28 | `pierres-route-des-cimes-arche` | Course interrompue : `erreur/course` | [Premier arrêt confirmé](ci35/revue/pierres-route-des-cimes-arche.json) | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393884/job/145622200681) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861017474) |
| 29 | `meteo-pluie-spray` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199483) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018283) |
| 30 | `meteo-pluie-grille` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199555) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018338) |
| 31 | `meteo-pluie-tunnel` | Tunnel absent : lecture de `debut` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199567) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018314) |
| 32 | `meteo-sillage-vues` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199593) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018421) |
| 33 | `meteo-sillage-cockpit` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199600) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018438) |
| 34 | `meteo-neige` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199614) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018427) |
| 35 | `meteo-vues` | Course interrompue : `erreur/course` | Parcours concordant | [Initial](https://github.com/M4D135/bitume/actions/runs/47503393567/job/145622199652) · [Témoin](https://github.com/M4D135/bitume/actions/runs/47579650149/job/145861018487) |

## Les sept différences de progression

Les outils originaux interrompent un groupe quand un fatal survient **sans aucune image** : `tools/captures-demo.mjs:234`, `tools/captures-saisons.mjs:181` et la même règle dans la campagne pierres. Si un PNG a déjà été sauvegardé, ils enregistrent l'échec puis poursuivent. Un PNG de l'écran d'erreur n'est pas une image de scène valide, mais suffit à expliquer cette différence de cheminement.

| Contrôle | Scènes sur main | Sur la PR | Premier arrêt commun |
|---|---:|---:|---|
| `saisons-high-6-8` | 1 | 6 | `larche-printemps` |
| `saisons-low-cimes` | 6 | 5 | `route-des-cimes-printemps` |
| `saisons-high-3-5` | 2 | 1 | `sierra-printemps` |
| `saisons-high-0-2` | 12 | 6 | `forets-du-pacifique-printemps` |
| `demo-baikal` | 2 | 1 | `route-baikal` |
| `demo-grand-huit` | 2 | 1 | `route-grand-huit` |
| `pierres-route-des-cimes-arche` | 2 | 1 | `route-des-cimes-arche-ete-reference` |

Les relectures indépendantes comparent les paramètres, la référence de course, l'initialisation, les erreurs JavaScript, les avertissements et l'environnement. Pour les six cas démos/saisons, ces données concordent sur les passages communs. Pour **pierres/arche**, l'empreinte des nappes change comme attendu avec l'ajout des soutènements ; les quatre autres empreintes examinées, la caméra, la visée et l'activation des 177 pierres concordent. L'initialisation du candidat correspond exactement à son artefact original.

La lecture CPU et la mesure des pierres ne sont atteintes d'aucun côté pour l'arche : elles commencent à la deuxième image. Elles restent non qualifiées. Là où aucun PNG n'a été sauvegardé, le rapport ne relève pas la perte GPU ; cette absence d'observation n'est pas interprétée comme un GPU sain. La preuve porte sur le même arrêt observable, sans prétendre identifier la même cause interne du pilote dans tous les cas ni exclure des défauts dans les scènes non atteintes.

## Causes distinguées par les rapports

- **Six couverts** : le scénario réclame un catalogue différent du circuit effectivement chargé. Les indices fixes des Cimes et de Haut-Col sont périmés ; la garde refuse la scène sur les deux versions.
- **Météo tunnel** : même `TypeError` sur `c.tunnel.debut`, sur main et sur la PR. Le scénario vise encore l'ancien circuit Haut-Col.
- **Autres météo** : même arrêt `erreur/course` sur la page courante. L'erreur WebGPU de l'ancienne référence 0.2.62 apparaît aussi dans cinq groupes, mais elle n'a jamais servi à elle seule à qualifier main comme défaillant.
- **Démos, saisons, eau, pierres** : même arrêt de course. Les rapports ayant une image montrent la perte du périphérique ; les autres n'en conservent pas le diagnostic. Plusieurs démos reproduisent également l'absence de l'ancre `panorama`, que le montage courant ne prépare plus.

Ces défauts des campagnes d'origine ne sont pas réparés dans ce lot : la demande « corriger ou prouver sur main » est traitée par ces preuves d'exécution. Aucun défaut n'est masqué pour annoncer une CI de rendu verte.

## Qualification du code proposé et workflows

Sur `8f17574`, la [qualification générale](https://github.com/M4D135/bitume/actions/runs/47579650098) passe : **299 suites Node reçues, 299 réussies, zéro échec**, tests Python, reconstruction répétable des trois générés et empreintes des quatre lots comparées au bilan. Le démarrage WebGPU réussit. Les [deux comparatifs lumière/bords](https://github.com/M4D135/bitume/actions/runs/47579650072) passent aussi.

Les six campagnes historiques restent rouges, ainsi que le diagnostic comparé pour ses sept couvertures inconclusives. Les preuves ci-dessus ne sont pas présentées comme leur réparation ou leur passage au vert. Le reçu ajouté après cette exécution ne change que des rapports ; le jeu, les outils de capture et les seuils du banc restent ceux qui ont été exécutés.

[WORKFLOWS.md](WORKFLOWS.md) explique chaque changement de workflow et le contrat de PR livrant uniquement ses sources. [CI-35.md](CI-35.md) conserve l'inventaire d'origine. Le rapport du Spark est reçu, son chantier de variation des imposteurs reste sur sa branche. La PR #60 demeure en brouillon ; aucune modification de FERRO, aucun commit des générés et aucune mise en ligne.
