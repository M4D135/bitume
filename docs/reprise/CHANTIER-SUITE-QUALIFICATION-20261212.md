# Suite de la qualification FERRO / Bitume — 12 décembre 2026

David demande de continuer après la livraison des PR Bitume 62 et FERRO 5.

## Bases et coordination

- Candidat initial Bitume : `cb85f54bab817acb0c411baf3e2ca7ef693c02ac`, 341 suites vertes ; preuves documentaires `c26185794eed2f8513ac4ca69d1d5aa90473d7d7`.
- Nouveau `main` Spark observé : `867af5376d683518a1f64808a36b238823ef4a22`, après propagation FERRO 0.3.55 dans `38a19ee` et gels d'accotement. Cette évolution est reprise dans un worktree isolé, sans modifier `main`.
- Dernier relais Spark : `38c62269d1e9065938f54a0b11d7f9a2adb1af71`, qui consigne seulement la mise en ligne de son candidat .464 (`5489344c…`, CI 48964031939). Ses trois documents sont conservés dans la base de publication ; le code amont reste celui de `867af537`. Notre build de contrôle .464 (`50e27ba1…`) est différent et n'est pas en ligne.
- FERRO 5 reste à `ffca25755228443462672fd8c9b5e8fad962431f`, 275 tests verts. Aucun changement de moteur supplémentaire n'est prévu sans défaut démontré.
- Coordination : https://github.com/M4D135/bitume/issues/61. Aucune réponse Spark reçue à l'ouverture de cette suite. Il conserve les lots A/B/C et les mises en ligne.

## Objectifs bornés

1. Vérifier les 35 modules .55 et la compatibilité des réglages de nature avec les gels hiver et la physique p64.
2. Corriger les références des outils de capture devenues incohérentes avec le catalogue du jeu. Utiliser les identifiants stables, refuser une cible absente ou ambiguë. Toute migration d'un scénario retiré doit être explicite et conserver son intention de couverture.
3. Instrumenter les pertes WebGPU dans les outils : identité du device, raison et message de perte, pile des appels JavaScript à destroy, panneau fatal et stderr. Sonde bornée et déclarée ; aucune mesure matérielle de cadence avec cette instrumentation.
4. Exécuter un diagnostic CI limité au même scénario pour départager les configurations et, si pertinent, l'accumulation des soumissions GPU. Le témoin historique et son échec restent conservés.
5. Si un défaut de harnais est démontré, corriger le harnais puis qualifier les scénarios concernés. Si la cause reste ouverte, archiver les traces et préciser la prochaine preuve utile.

## Répartition

- Parcours : `controle-visuel`, CDP, sonde GPU et tests associés ; contrat de résolution circuit ID partagé.
- Nature : scénarios météo et couverts, ancrages réels et tests associés.
- Compatibilité : moteur .55/nature/hiver et triage pierres/saisons, corrections de harnais seulement si démontrées.
- Orchestration : raccord amont, workflow de diagnostic ciblé, revue, publication et mise à jour du relais Codex.

## Réception

Conserver les témoins, paramètres, versions, empreintes et échecs. Aucun seuil abaissé, aucune capture supprimée pour obtenir le vert. Les images logicielles ne qualifient pas un GPU natif. Aucun shader, physique, choix artistique du Spark, fusion dans main ou déploiement n'appartient à cette suite.
