# Pourquoi les workflows de la PR #60 changent

Périmètre relu : `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2..7f2827e637b128c462223191b1cc86605920512a`. Cet audit distingue les adaptations de construction des contrôles de rendu ; aucun contrôle rouge ne devient facultatif.

## Pourquoi la CI a dû construire les sources

David a demandé de ne committer ni `dist/`, ni `VERSION.json`, ni `SIZE.json`. Le HTML suivi dans la branche reste donc celui de main, tandis que `src/` contient le correctif. Tester ce HTML sans le reconstruire testerait le témoin. Exiger ensuite que sa reconstruction soit égale au HTML suivi rejetterait nécessairement cette livraison de sources.

Les changements PR assument ce changement de contrat : ils qualifient un HTML temporaire construit depuis les sources proposées. Le contrat de publication (fichiers générés commités et reconstruction identique) reste appliqué sur push et workflow_dispatch dans les workflows concernés. Il faut le dire comme tel : la vérification d'égalité aux générés suivis est bien remplacée pour les PR, pas simplement conservée sous un autre nom.

## Chaque changement

### qualification.yml

| Lignes après changement | Changement exact | Motif et contrôle conservé |
|---|---|---|
| 28–30 | Construction ajoutée avant le démarrage Chrome, seulement pour pull_request. | Chrome ouvre le code proposé, au lieu du HTML de main encore suivi. Ni les options de Chrome, ni le test de démarrage, ni le budget décor n'ont été modifiés par la PR. |
| 78–80 | Construction ajoutée avant chacun des quatre lots Node, seulement pour pull_request. | Les tests qui lisent `BITUME_HTML` exercent le même candidat que les tests de sources. Liste des suites, répartition, délais et code de sortie identiques. |
| 140–154 | Branche PR : contrôle que construire.py n'a pas modifié `src/`, le constructeur ou le verrou ; empreintes des trois générés ; deuxième construction ; vérification exacte des trois empreintes. Hors PR : ancien `git diff --exit-code` des trois générés inchangé. | Remplace l'égalité au build suivi par l'absence de mutation des sources et une reconstruction répétable du candidat. Le rassemblement existant, lignes 175–196, compare toujours les quatre empreintes HTML des lots au build du bilan, vérifie chaque suite et chaque journal, et exige tous les résultats PASS. |
| 205 | `VERSION.json` ajouté à l'artefact. | Permet d'identifier le numéro réellement construit ; aucun commit de ce fichier. |

Les déclencheurs, permissions, runners, matrices, tests Python et seuils préexistants n'ont pas changé. La comparaison explicite des empreintes couvre les quatre lots Node et le bilan ; le test de démarrage reconstruit lui aussi avant exécution, mais son empreinte n'est pas ajoutée à ce rassemblement. Le démarrage jusqu'à la course n'atteste pas la qualité de chaque pixel et n'est pas une mesure de cadence matérielle. Le job `qualification` dépendait déjà des lots Node et pas du job de démarrage ; ce point n'est pas introduit par la PR.

Limite explicite : un lancement manuel de ce workflow sur une branche qui ne contient que les sources conserve volontairement l'ancien contrat de générés suivis. Il peut donc refuser cette branche. Cela ne concerne pas les 35 échecs de captures observés, déclenchés par pull_request.

### Les quatre fichiers visuel-*.yml modifiés

| Fichier | Lignes | Modification |
|---|---:|---|
| `visuel-couverts.yml` | 58–62 | Après construction : PR → sources/constructeur/verrou inchangés ; sinon → générés identiques au commit. |
| `visuel-demo.yml` | 83–87 | Même remplacement conditionnel. |
| `visuel-eau-cameras.yml` | 45–49 | Même remplacement conditionnel. Les tests de captures météo exécutés ensuite sont conservés. |
| `visuel-meteo.yml` | 63–67 | Même remplacement conditionnel. La référence historique 0.2.62 et les commandes de capture sont conservées. |

Ce sont les seules modifications de ces quatre fichiers. Aucune matrice, liste de scénarios, commande de capture, image de runner, option de rendu, limite de temps, assertion de pixels ni publication d'artefacts n'a été retirée. Le contrôle global de reproductibilité des PR se trouve dans `qualification.yml` ; ces quatre workflows n'effectuent pas eux-mêmes la seconde construction.

**`visuel-saisons.yml` et `visuel-pierres.yml` sont strictement inchangés.** Ils autorisaient déjà les trois générés temporaires, en rejetant tout autre fichier modifié par la construction (saisons lignes 57–85, pierres 48–74). Leur expliquer un assouplissement introduit ici serait faux.

Les 35 jobs rouges de 7f2827e ont tous passé leur étape de construction. Ils échouent à l'étape de capture. Le remplacement de la garde de générés n'est donc pas leur message d'échec.

### Nouveau qualification-lumiere-bords.yml

| Bloc | Rôle |
|---|---|
| `pull_request.paths` | Déclenche le comparatif pour les quatre sources du lot, son scénario, le lanceur commun ou ce workflow. `workflow_dispatch` permet une répétition manuelle. Aucun déclencheur de déploiement. |
| `contents: read`, `persist-credentials: false` | Le travail lit les révisions et ne conserve pas de credential Git dans les copies. |
| Concurrence par ref, annulation de l'ancienne exécution | Évite d'exécuter deux campagnes périmées sur la même PR ; n'autorise aucun échec du candidat courant. |
| Matrice `vegetation,bords`, `fail-fast: false` | Conserve les résultats des deux bugs même si l'un échoue. Chaque cas est une série complète avant/après, sous Ubuntu, limitée à 30 minutes. |
| Deux checkouts | Candidat de la PR et base exacte `github.event.pull_request.base.sha` ; `main` est le repli pour un lancement manuel. Les deux SHA sont consignés. Le candidat d'un événement PR est le commit de fusion de test GitHub ; le fichier CANDIDAT.txt le dit explicitement. |
| Deux constructions | Chaque HTML est obtenu à partir des sources de sa propre révision. Aucun généré n'est envoyé dans Git. |
| Xvfb + `swiftshader-vulkan-blit` | Même affichage et même pile logicielle pour la mire et les deux jeux. Le choix final corrige le banc qui produisait des images noires avec une pile de présentation différente de l'adaptateur observé. Il ne prétend pas mesurer un GPU matériel. |
| Mire WebGPU avant le jeu | Vérifie que le navigateur présente et relit une image simple. Sa réussite ne qualifie pas les pixels du jeu ; son échec bloque leur campagne. |
| Exécution des deux côtés et tests des deux retours | Un échec du témoin n'empêche pas de recueillir le candidat, puis le job échoue si l'un des deux est invalide. Les scripts contrôlent aussi les pixels noirs et les erreurs GPU. |
| Artefacts `if: always()`, rétention 7 jours | Conserve images, poses, journaux et erreurs même lorsque le job est rouge. `if-no-files-found: warn` ne rend pas les étapes de capture vertes ; leurs erreurs sont déjà bloquantes. |

Petite dette d'outillage : `mesa-vulkan-drivers` est encore installé dans cette nouvelle campagne, héritage du premier essai Mesa. La configuration finale choisit explicitement SwiftShader et ne force plus l'ICD Mesa ; cette dépendance n'est plus utilisée par les commandes affichées. `xvfb` et `xauth` restent nécessaires. Son retrait est un nettoyage possible, indépendant des 35 contrôles rouges.

## Nouveau banc témoin des 35 contrôles rouges

Le workflow de diagnostic `qualification-ci-temoin.yml`, le lanceur `tools/qualification/ci-visuels-temoins.mjs` et la matrice `ci-visuels-matrice.json` sont ajoutés pour répondre à la demande du 5 décembre : **corriger chaque échec, ou reproduire le même échec sur main**. Leur rôle reste distinct de la qualification du jeu. Un premier job vérifie les 35 identifiants uniques et exécute les tests du comparateur ; il produit ensuite les 35 paires, avec huit runners au plus en parallèle et sans interruption des autres cas lorsqu'un cas échoue.

La référence de main est gelée à `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2`, celle de la PR déjà examinée à `7f2827e637b128c462223191b1cc86605920512a`. Chaque paire doit exécuter la même configuration sur le même runner, avec le code et les outils propres à chaque révision. Les 35 entrées correspondent aux 35 jobs rouges, y compris les groupes contenant plusieurs sous-scénarios. Les commandes, arguments, référence météo historique et règles d'arrêt restent ceux des campagnes d'origine. Le lanceur part du répertoire propre à chaque révision, utilise ses outils versionnés, puis contrôle que les outils et le HTML n'ont pas changé pendant la commande. Les limites originales de commande sont conservées ; les 80 minutes du job couvrent les deux côtés et leur préparation. Le workflow conserve les artefacts pendant 14 jours, y compris si la construction, le navigateur ou la comparaison échoue.

Un échec n'est déclaré préexistant que si sa signature est effectivement reproduite sur main : même point d'arrêt et mêmes erreurs de rapport, pour la même configuration. Un timeout du runner, un journal manquant ou une différence de comportement ne constitue pas cette preuve. Un nombre de PNG différent avant le même arrêt peut être consigné comme une différence de progression ; il ne transforme pas ces images incomplètes en campagne réussie. La seule identité des sources ne suffit pas. Le banc conserve les codes de sortie, les journaux, les rapports et les empreintes des pages ; les résultats de la comparaison sont distincts des codes de sortie des campagnes.

Une réussite du **comparateur** peut signifier « le même défaut est démontré des deux côtés ». Elle ne signifie alors ni que les captures réussissent, ni que le défaut est réparé. Les 35 contrôles originaux restent actifs et bloquants : aucune matrice réduite, aucun `continue-on-error` ajouté à leur qualification, aucun seuil assoupli. Ce diagnostic ne doit pas servir à annoncer une CI de rendu verte.

La réception est maintenant complète : [CI-35-RECEPTION.md](CI-35-RECEPTION.md) conserve les 35 preuves d'exécution. Les premiers blocages originaux sont présents sur main dans les 35 cas. Le comparateur strict donne 28 parcours concordants et 7 résultats inconclusifs parce que les campagnes ne poursuivent pas les mêmes scènes après un fatal. Les sept relectures indépendantes attestent le premier arrêt partagé, sans changer les verdicts automatiques. Le workflow de diagnostic reste donc rouge ; aucun assouplissement après résultat n'a été introduit.

### Précaution particulière pour la campagne météo

`visuel-meteo.yml` compare aussi le jeu à une page historique **0.2.62**, obtenue par `git show f41614e1f3887a79ebbd633df3fde754534f202e:dist/bitume.html`. Ce témoin ancien échoue aujourd'hui à la garde « FERRO WebGPU requis ». Ce constat ne prouve pas un échec sur main. Le replay doit conserver son argument `--avant`, puis reproduire et comparer également le passage sur la page de main, pour chacun des sept groupes. Retirer cette référence ou ignorer le passage candidat changerait le contrôle demandé.

## État et portée de l'audit

Les 43 jobs originaux ont été inventoriés : les six jobs de `qualification.yml` et les deux comparatifs lumière/bords ont réussi ; les 35 jobs des six campagnes visuelles ont échoué après la construction. Leurs erreurs restent répertoriées séparément des résultats fonctionnels du correctif.

Cet audit explique la PR de sources et le banc de preuve. Il n'autorise aucune fusion, publication de la page ou modification du moteur FERRO. La PR reste en brouillon.
