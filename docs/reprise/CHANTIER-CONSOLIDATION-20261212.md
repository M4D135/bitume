# Consolidation BITUME / FERRO — 12 décembre 2026

## Demande et résultat visé

David a demandé de réaliser l'ensemble de l'avis sur FERRO développé avec Bitume : une séquence de référence aboutie, des mesures de régularité et de durée, des générateurs naturels faciles à diriger et une propagation vérifiée dans un autre hôte. Il demande aussi un prompt de reprise Codex à la livraison.

Les dernières décisions du dépôt restent la référence : F1 seule ; circuit pilote `forets-du-pacifique` (Longues Ombres) ; aucune modification de physique p64 ni réactivation de la 205. Les lots A/B/C et l'accotement hivernal sont déjà confiés au Spark et ne sont pas repris ici.

## Bases vérifiées

- BITUME : `ffee270d705bc0f5fb6a7980604f77611be56f87`, version 0.2.463, FERRO 0.3.54.
- FERRO : `e90ded63001fc01b97e848de2d6043417603a3b2`, branche `claude/ferro-sols-20261210`, version 0.3.55 ; shaders déjà régénérés sur Mac.
- Page publique vérifiée : SHA256 `ff28a77e6d826841e21f347a2ca8df2a78118d9205cb9f35f26ae5d895f8dece`, 19 859 281 octets ; CI de cette livraison 48897269000 verte.
- Cette session dispose de Linux, Node 24.24.0, Python et Chromium. Pas d'accès configuré au Mac/Spark/KBZA ; aucune mesure matérielle Mac ne peut être revendiquée.
- Travail isolé sur les branches `agent/chatgpt-consolidation-20261212` (BITUME) et `agent/chatgpt-qualification-20261212` (FERRO). Le Spark reste responsable des mises en ligne.

## Lots et responsabilités

### C1 — Parcours de référence et mesures

Réutiliser les outils de capture et le banc du jeu. Fixer la scène, le circuit, la graine, les conditions, la caméra et les résolutions. Produire des résultats identifiés par version et empreinte du build.

- Scénarios Longues Ombres sec/pluie, cockpit/poursuite et vues complémentaires pertinentes.
- Captures à horloge commandée séparées des mesures à horloge réelle.
- Santé du rendu, erreurs, perte du périphérique, trajectoire et paramètres réellement appliqués.
- Comparaison avant/après refusée quand les scénarios ou environnements ne correspondent pas.
- Cycles de séances et relevés mémoire ; aucune conclusion de fuite sur une simple hausse isolée.
- Chrome via `--remote-debugging-pipe`, sans serveur, port d'écoute ni daemon.
- Les mesures sous rendu logiciel décrivent la qualification et ne deviennent jamais des FPS matériels.

Propriétaire : agent parcours. Root assure les raccords du runtime.

### C2 — Banc robuste et restitution de l'état

Durée/chauffe bornées, qualité fixe, protection contre les bancs concurrents, centiles et interruptions explicites. Une séance interrompue ne doit pas modifier la suivante. Vérifier la restitution des réglages et l'absence de records/empreintes utilisateur écrits par les essais.

Propriétaire : root (`src/jeu.js`, tests ciblés).

### C3 — Direction de la nature

Ajouter des paramètres d'auteur normalisés et déterministes au champ écologique existant : prairie, fleurs, clairières, richesse des bosquets décoratifs et échelle spatiale. Fournir des préréglages reproductibles.

- Sans option : conserver exactement le chemin historique.
- Les troncs solides et tous les obstacles utilisent le champ physique historique.
- Les paramètres dirigent les décorations et les matières, sans modifier route, conduite ou collisions.
- La direction est accessible dans une scène de référence et entre dans l'identité de son cache.
- Les palettes restent bornées : une variante active par entrée historique.
- Aucune image, texture ou modèle importé.

Propriétaire : agent nature (`src/ecologie.js`, `src/bosquets.js`, tests). Root possède `src/decor.js`, `src/jeu.js` et la construction.

### C4 — Réutilisation FERRO et sécurité de propagation

Qualifier les 35 modules 0.3.55 et les contrats EMPRISE. Comparer les échecs avec le témoin 0.3.52. Vérifier les sources de l'hôte contre le dépôt actuel ; distinguer contrats ciblés, chargement complet et performance matérielle.

Corriger les défauts de l'installateur reproduits, notamment un paquet incomplet qui pourrait laisser un hôte partiellement mis à jour avec son ancien verrou. Ne pas modifier le rendu ni les shaders pour ce lot.

Propriétaire : agent FERRO (`tools/`, `tests/`, rapport dédié).

## Réception

1. Chaque lot fournit ses changements, ses tests et ses limites.
2. Intégrer sans toucher aux travaux parallèles ; reconstruire une seule version candidate après les raccords.
3. Vérifier les contrôles ciblés puis les portes de qualification nécessaires.
4. Capturer et observer le candidat dans Chromium ; ne pas annoncer une validation GPU Mac.
5. Publier commits et PR de revue, avec état exact : préparé, testé, poussé, intégré ou en ligne.
6. Fournir le prompt Codex avec les références immuables et les tâches encore dépendantes du Mac/Spark.

Ce fichier décrit le périmètre autorisé. Il ne vaut ni validation ni publication d'une correction.
