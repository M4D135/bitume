# Qualification Bitume de la PR 62 — deux essais conservés

## Résultat final

Le workflow **Qualification BITUME** est **vert**, avec **341 suites Node réussies sur 341**, le démarrage du jeu dans Chrome WebGPU validé, la reconstruction identique et les contrôles Python de trajectoire dans les pixels réussis.

- PR : [M4D135/bitume#62](https://github.com/M4D135/bitume/pull/62).
- Candidat exact : `cb85f54bab817acb0c411baf3e2ca7ef693c02ac`.
- Base `main` : `ffee270d705bc0f5fb6a7980604f77611be56f87`.
- Fusion testée par GitHub : `29cd10643d865ee4cd2ed1cca8cfe9dc4e317b06`.
- [Workflow 48958646090](https://github.com/M4D135/bitume/actions/runs/48958646090), numéro 521, le 12 décembre 2026.
- HTML reconstruit : **0.2.464**, **19 870 124 octets** ; SHA-256 `0133ce2f068c5983bb1e649fd999afebc00db32763dfc320e0fc7037746a35e5`.

**Le premier essai avait échoué sur un seul budget de durée. Une seule reprise du seul lot concerné a été demandée, après la fin complète du workflow, avec exactement le même code et le même seuil.** Ce dossier conserve le rouge initial et le vert de la reprise ; la publication des preuves est séparée du commit de code pour éviter de redéclencher une qualification pour les seuls rapports.

## Déroulement vérifié

| Contrôle | Essai initial | Après la reprise unique |
|---|---|---|
| Lot Node 1 | 85 réussites, 1 échec | 86 réussites, 0 échec |
| Lot Node 2 | 85 réussites, 0 échec | Résultat conservé |
| Lot Node 3 | 85 réussites, 0 échec | Résultat conservé |
| Lot Node 4 | 85 réussites, 0 échec | Résultat conservé |
| Démarrage Chrome WebGPU | Réussi | Résultat conservé |
| Reconstruction `VERSION.json`, `SIZE.json`, HTML | Identique | Identique |
| Contrôles Python des pixels | Réussis | Réussis |
| Consolidation des journaux, empreintes et 341 suites | 340/341, donc échec | 341/341, donc réussite |

La reprise ciblée a concerné le job initial [150582456302](https://github.com/M4D135/bitume/actions/runs/48958646090/job/150582456302), rejoué sous l’identifiant [150586259592](https://github.com/M4D135/bitume/actions/runs/48958646090/job/150586259592). La consolidation dépendante a été relancée automatiquement par GitHub sous [150587264087](https://github.com/M4D135/bitume/actions/runs/48958646090/job/150587264087). Aucun autre lot n’a fait l’objet d’une demande manuelle de reprise.

Les suites `direction-nature`, `ecologie`, `options-image`, `route-sans-fin-flux-nature`, `banc-horloge`, `parcours-reference-pipe`, `herbier-identite`, `saisons-circuits` et `determinisme-simulation` ont notamment réussi dès leur première exécution. Les inventaires exhaustifs sont dans `resultats-essai-1.tsv` et `resultats-essai-2.tsv` ; un résultat désigne une suite de vérifications, pas une assertion individuelle.

## Seul échec initial : budget de construction du décor

`verifications/nappes-decor.test.mjs` mesure trois constructions de chaque circuit et impose une médiane de **150 ms au plus**. Le candidat a d’abord échoué sur Val-Brûlé : **121,6 / 154,0 / 200,8 ms**, soit une médiane de **154,0 ms**. L’exception interrompt cette suite avant les trois circuits suivants.

Le témoin a été récupéré dans l’artefact du [run main 48955128932](https://github.com/M4D135/bitume/actions/runs/48955128932), au commit de base exact. Le test et le workflow sont inchangés entre les deux commits. Les jobs comparés utilisent l’image `ubuntu-24.04`, version `20261129.29.1`, avec Node `v24.22.3`.

| Circuit | `main` — médiane | Candidat, essai initial | Candidat, reprise unique | Seuil conservé |
|---|---:|---:|---:|---:|
| Val-Brûlé | 106,5 ms | **154,0 ms, échec** | **107,5 ms, réussite** | 150 ms |
| Port-Sable | 68,4 ms | Non exécuté après l’exception | 77,8 ms | 150 ms |
| Haut-Col | 98,5 ms | Non exécuté après l’exception | 92,1 ms | 150 ms |
| Route-des-Cimes | 113,8 ms | Non exécuté après l’exception | 111,8 ms | 150 ms |

Les trois valeurs de chaque mesure réussie sont conservées dans `temoin-main-nappes-decor.log` et `reprise-nappes-decor.log`. Les détails de l’échec initial figurent dans `essai-1-node1.log` et son résumé JSON.

**Constat : le même candidat passe lors de la reprise, à une médiane proche du témoin pour Val-Brûlé. La cause de la dispersion entre runners reste non attribuée.** Ces exécutions ne constituent pas une comparaison appariée sur un seul runner ; elles ne démontrent ni un gain de performance ni l’absence de toute variation. Le test charge `carene.js`, `circuit.js` et `decor.js`, sans charger `ecologie.js` : le second champ des clairières dirigées n’y est pas exécuté. Aucun seuil n’a été relevé, aucun test supprimé, aucun code modifié pour obtenir le vert.

## Preuve de démarrage

Le [job de démarrage initial](https://github.com/M4D135/bitume/actions/runs/48958646090/job/150582456370) a ouvert le menu Solo puis la course réelle. Son résultat est :

```json
{
  "ecran": "course",
  "voitures": 12,
  "horloge": 0.49166666666666736,
  "backend": "webgpu",
  "adaptateur": "google swiftshader",
  "triangles": 472160,
  "erreurs": []
}
```

Les commandes GPU se sont terminées à 86,1 secondes dans ce scénario de démarrage. **SwiftShader est un adaptateur logiciel** : cette réception valide le chemin de démarrage et les commandes WebGPU, sans fournir de mesure de cadence sur Mac, Spark ou carte graphique physique. Le résumé source est conservé dans `demarrage-webgpu.json`.

## Fichiers de preuve

| Fichier | Contenu |
|---|---|
| `bilan-essai-1.json`, `bilan-essai-2.json` | Identités exactes, jobs, totaux, build et conclusions des deux essais. |
| `resultats-essai-1.tsv`, `resultats-essai-2.tsv` | Statut des 341 suites, sans effacer l’échec initial. |
| `essai-1-node1.log`, `essai-2-node1.log` | Journaux du lot concerné avant et après l’unique reprise. |
| `essai-1-consolidation.log`, `essai-2-consolidation.log` | Contrôles de reconstruction, pixels, totaux et empreintes. |
| `essai-1-node1.json` | Échec initial résumé et provenance de son artefact. |
| `temoin-main.json`, `temoin-main-nappes-decor.log` | Mesures du commit de base récupérées dans l’artefact GitHub. |
| `reprise-nappes-decor.json`, `reprise-nappes-decor.log` | Mesures réussies du candidat et provenance de l’artefact de reprise. |
| `relance-unique.json` | Périmètre de l’autorisation et réponse positive de l’API à l’unique demande. |
| `demarrage-webgpu.json` | Résultat, étapes et limites du démarrage logiciel. |
| `MANIFESTE.json` | Tailles et empreintes SHA-256 des fichiers archivés. |

Les artefacts GitHub du lot n’ont qu’une journée de rétention et la reprise remplace l’artefact homonyme. Les journaux et mesures nécessaires sont donc copiés ici avant disparition. Aucun commit, merge, déploiement ou changement de l’issue de coordination Spark n’a été effectué par cette surveillance.
