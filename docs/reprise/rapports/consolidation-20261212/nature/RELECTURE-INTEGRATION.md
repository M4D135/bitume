# Relecture indépendante du raccord — 12 décembre 2026

## Périmètre

Relecture sans modification des fichiers partagés : `src/jeu.js` (`reference`, `restaurerReference`, `voeuDecor`, `sceneEnPlace`, `clePanorama`, `installer`, flux et `banc`), raccord de `src/decor.js`, transport de `src/route-sans-fin-flux.js`. Les corrections de ces fichiers sont réalisées par l’orchestrateur.

## Nature et cycle de préparation

- La validation de la recette précède la restauration et la mutation des réglages. Une recette invalide ne remplace donc pas une référence active.
- La direction est un état temporaire séparé des préférences stockées. Le retour et l’échec de lancement restaurent la direction précédente avec les autres réglages.
- `voeuDecor` transmet la recette gelée et sa signature. Les deux chemins d’installation, direct et progressif, ainsi que le flux sans fin conservent cet état.
- `sceneEnPlace` compare la signature. Un retour à la nature d’origine ne peut pas réutiliser une scène dirigée sous prétexte que saison et qualité sont égales.
- Une direction neutre garde les anciennes clés de panorama. Les variantes actives sont distinguées ; le cache de stockage conserve sa limite existante de douze entrées. Le cache géométrique de relief n’a pas à distinguer les directions, puisqu’elles ne changent pas le relief.
- Les arbres solides lisent le champ historique. Leur habitat visuel est rééchantillonné avant la teinte quand un champ dirigé est actif ; le raccourci historique de lecture n’altère pas ce choix.
- L’herbier compare saison et signature dans une entrée unique. La suite réelle Longues Ombres a confirmé une découpe et deux reprises de palette, sans mutation de l’ancienne scène.

Aucun autre défaut concret de cycle ou de cache n’a été relevé dans ce périmètre. Ce constat est limité à la lecture de ces chemins et aux vérifications ciblées ; il ne remplace pas une réception sur GPU réel.

## Défaut de mesure identifié et corrigé

Le nouveau drapeau `complete` du banc acceptait un cas avec une cadence rAF active mais un seul dessin réel après le début de la mesure. L’appel se terminait avec `complete: true` alors que les trois quantiles de rendu principal étaient `null`.

Reproduction avec la fonction de production et le laboratoire de `verifications/banc-cycle.test.mjs` :

```js
const resultat = j.banc({ duree: .2, chauffe: 0 });
image(100, false);
image(120, true);
image(310, false);
const r = await resultat;
```

L’orchestrateur a ajouté la condition `intervalles.length > 0` à `complete` et un test dédié. La même reproduction a été exécutée à nouveau indépendamment après correction :

```json
{
  "complete": false,
  "renduPrincipal": { "images": 1, "ips": 4.76, "p95": null, "p99": null, "pire": null }
}
```

Le compteur reste informatif, mais le résultat ne peut plus être présenté comme une mesure complète. Les autres protections relues terminent le banc sur masquage, interruption, remplacement de séance, perte du périphérique ou arrêt prolongé des rappels ; une fin tardive ne restaure pas les réglages d’une nouvelle séance.
