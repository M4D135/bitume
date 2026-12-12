# Consolidation FERRO / Bitume — bilan des preuves CI du 12 décembre 2026

## État livrable

Les deux propositions restent en brouillon, sans fusion ni mise en ligne. La coordination avec le Spark est ouverte dans [Bitume #61](https://github.com/M4D135/bitume/issues/61) ; aucune réponse de sa part n'a été reçue au moment de ce bilan. Les lots actifs A/B/C et la propagation du moteur .55 restent sous sa conduite.

| Proposition | Tête exacte | Base examinée |
|---|---|---|
| [Bitume #62](https://github.com/M4D135/bitume/pull/62) | `cb85f54bab817acb0c411baf3e2ca7ef693c02ac` | `ffee270d705bc0f5fb6a7980604f77611be56f87` |
| [FERRO #5](https://github.com/M4D135/FERRO/pull/5) | `ffca25755228443462672fd8c9b5e8fad962431f` | `e90ded63001fc01b97e848de2d6043417603a3b2`, branche `claude/ferro-sols-20261210` |

Ce bilan et ses preuves sont conservés sur `preuves/consolidation-20261212`, branche issue du candidat Bitume. Cette publication documentaire conserve les têtes de code qualifiées et ne relance pas les contrôles pour les seuls rapports.

## Contrôles réussis

- **Bitume : 341 suites Node sur 341**, reconstruction identique, contrôles Python des pixels et démarrage Chrome WebGPU réussis. [Workflow 48958646090](https://github.com/M4D135/bitume/actions/runs/48958646090), [preuves détaillées](ci-bitume/README.md).
- **FERRO : 275 tests sur 275**, zéro skip/TODO, reconstruction de la distribution et reproductibilité réussies. Le wrapper EMPRISE exécute aussi ses six contrats internes, compris dans ce résultat. [Workflow 48960168113](https://github.com/M4D135/FERRO/actions/runs/48960168113), [provenance et limites](ci-diagnostic-gpu/).
- **Lumière/bords : deux jobs réussis**, 8 paires PNG pour les bords et 42 pour la végétation, soit **50 paires strictement identiques par SHA-256** entre le build témoin .463 et le candidat .464. [Workflow 48958646140](https://github.com/M4D135/bitume/actions/runs/48958646140), [preuves visuelles](ci-visuel/README.md).

Le premier essai Bitume était à 340/341 : la construction Val-Brûlé mesurait une médiane de 154 ms, au-dessus du seuil de 150 ms. Une seule reprise du seul lot concerné a réussi à 107,5 ms, sans changement de code ni de seuil ; le témoin exact `main` mesurait 106,5 ms. Les journaux du rouge initial sont conservés. La dispersion est constatée, sa cause n'est pas attribuée.

Le démarrage Bitume utilise Google SwiftShader. Le navigateur observé dans la CI FERRO utilise également SwiftShader, en WebGL2 ; les contrats de cuisson WebGPU y utilisent un device simulé. **Ces résultats ne sont pas des mesures de GPU matériel.** Les captures neutres identiques prouvent une non-régression des scènes testées, pas une amélioration esthétique du nouveau préréglage dirigé.

## Échecs conservés et portée du témoin

Six workflows visuels du candidat restent rouges : démos, pierres de montagne, eau/caméras, Haut-Col/météo, saisons et tunnels. Le détail est conservé dans le rapport visuel ; aucun workflow Bitume, seuil ou attente de résultat n'a été modifié.

Les **trois scénarios eau/caméras** ont été exécutés à nouveau sur le `main` exact `ffee270…` : [workflow témoin 48959882989](https://github.com/M4D135/bitume/actions/runs/48959882989). Ils échouent comme le candidat en `erreur/course`, avec mêmes paramètres et environnement. C'est une preuve de défaut préexistant pour ces trois cas, pas une attribution automatique de tous les autres rouges.

D'autres scénarios emploient des correspondances circuit/index anciennes ou rencontrent une interruption GPU. Une image de démo montre `Device was destroyed`. La relecture ciblée et les témoins sur les vrais modules n'ont démontré ni destruction d'un ancien renderer qui affecterait le nouveau, ni démarrage avant la fin de la détection. Aucun correctif runtime spéculatif n'a été ajouté. Voir [diagnostic et provenance](ci-diagnostic-gpu/).

La qualification spécialisée EMPRISE demeure distincte de la CI FERRO standard. Deux harnais historiques restent rouges. La comparaison .52→.55 conserve des erreurs identiques, mais EMPRISE est réellement verrouillé sur .3.3 : la migration .3.3→.55 n'est pas certifiée. `allHostTestsPassed=false` reste visible dans les [rapports FERRO](https://github.com/M4D135/FERRO/tree/ffca25755228443462672fd8c9b5e8fad962431f/docs/qualification-hotes-20261212).

## Artefacts exacts

| Artefact reconstruit | Taille | SHA-256 |
|---|---:|---|
| Bitume 0.2.464, FERRO .54, physique p64 | 19 870 124 octets | `0133ce2f068c5983bb1e649fd999afebc00db32763dfc320e0fc7037746a35e5` |
| Distribution FERRO 0.3.55 | 6 750 045 octets | `04268444b818541c24501d0c6741cf1f5469c32a5eeca56cbb1e19774ac87d99` |

Le numéro .464 est celui du build de contrôle, pas une réservation pour la prochaine publication du Spark. Le HTML et les métadonnées générées de Bitume sont reconstruits par la CI de pull request existante, sans être inclus dans le commit des sources.

## Suite sur le Mac avec le Spark

1. Recevoir sa branche, son SHA, ses fichiers réservés et l'ordre d'intégration dans le fil 61. Résoudre ensemble les recouvrements possibles dans `src/jeu.js` et `src/decor.js`.
2. Examiner les huit séquences Longues Ombres et comparer nature d'origine/dirigée sur GPU natif. Mesurer la cadence et le coût de préparation, sans déduire un gain de FPS du nombre d'instances.
3. Exécuter l'endurance dans une seule page : dix cycles des huit cas, trente secondes mesurées et deux secondes de chauffe, au moins 42 min 40 s plus les préparations.
4. Tester le véritable EMPRISE, ses shaders et sa migration depuis son verrou .3.3. La qualification des frontières GPU instrumentées ne remplace pas l'exécution du jeu complet.
5. Propager et publier uniquement le raccord qualifié selon la conduite du Spark. Aucune fusion ou mise en ligne n'est effectuée par ce lot.
