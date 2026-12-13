# Nature dirigée — lot du 12 décembre 2026

## Résultat

La scène peut maintenant choisir une direction de nature, sans modifier la recette du circuit ni les préférences du joueur. Le champ écologique existant reste la source commune des couleurs du sol, de la prairie, des fleurs, des habitats de petites espèces et des bosquets décoratifs. La direction est explicite et réversible ; son absence et le préréglage `origine` conservent le calcul historique au bit près.

Le circuit pilote est **Circuit des Longues Ombres** (`forets-du-pacifique`), en F1. Ce lot ne modifie aucun module FERRO copié, aucune route, aucun obstacle, aucune collision, aucune conduite, aucun identifiant de physique ou de record.

## Utilisation

Depuis l’outil de préparation de référence du jeu :

```js
BITUME_JEU.reference({
  circuit: 0, // forets-du-pacifique dans le catalogue actuel
  decor: 'enrichi',
  nature: 'longues-ombres'
});

BITUME_JEU.reference({
  circuit: 0,
  decor: 'enrichi',
  nature: { preset: 'clairieres', fleurs: 1.5, echelle: 1.8 }
});

// Revenir exactement à la nature d’origine.
BITUME_JEU.reference({
  circuit: 0,
  decor: 'enrichi',
  nature: 'origine'
});
```

Le raccord de `BITUME_JEU.reference` appartient au lot d’intégration de `src/jeu.js`. La même option est directement disponible dans `B.decor.construire(circuit, { ...options, nature })` et dans sa préparation progressive. Le banc de référence doit conserver les mêmes conditions, pose et réglages quand il compare deux versions.

Pour préparer ou vérifier une recette sans construire de décor :

```js
const nature = BITUME.ecologie.normaliserDirection({
  preset: 'longues-ombres', clairieres: .4
});
const champ = BITUME.ecologie.creer(11, 'foret', nature);
const habitat = { herbe: 0, fleurs: 0, insectes: 0, boisement: 0 };
champ.echantillonner(120, -340, habitat); // le même objet est rempli
champ.signatureDirection;              // signature canonique des cinq valeurs
champ.direction;                       // recette complète gelée
champ.physique.echantillonner(120, -340, habitat); // ancien champ, mêmes coordonnées
```

Sur un champ neutre, `.physique` est absent : les consommateurs de solides lisent `champ.physique || champ`. Les propriétés `.direction`, `.signatureDirection` et `.physique` ne sont pas énumérables ; aucun cycle n’est introduit. Un message JSON ordinaire du champ ne transporte donc pas ces objets implicites. Le transport de la Route sans fin emporte explicitement la recette quand elle est active.

## Commandes d’auteur

| Réglage | Bornes | Origine | Effet |
|---|---:|---:|---|
| `prairie` | 0 à 2 | 1 | Densité relative du couvert herbeux ; 0 retire aussi l’habitat des fleurs et insectes. |
| `fleurs` | 0 à 2 | 1 | Richesse florale relative, toujours limitée au couvert disponible. La petite faune suit ce milieu. |
| `boisementDecoratif` | 0 à 2 | 1 | Densité relative des bosquets et taillis qui lisent le champ ; les troncs solides gardent leur sélection historique. |
| `clairieres` | 0 à 1 | 0 | Force de grandes poches ouvertes : moins de boisement décoratif, davantage d’herbe dans ces poches. |
| `echelle` | 0,5 à 3 | 1 | Taille des motifs dans le monde : 2 étire leurs distances par deux ; la route et les arbres physiques gardent leur place. |

`BITUME.ecologie.REGLAGES_DIRECTION` expose les bornes et valeurs neutres. Les valeurs finies qui dépassent les bornes sont ramenées à la borne. Les chaînes numériques, `null` dans un réglage, les booléens, `NaN`, les infinis, les clés inconnues et les noms de préréglage inconnus provoquent une erreur avant préparation. L’option entière `null`, `undefined` ou `{}` désigne la nature d’origine.

Une recette peut partir d’un préréglage via `preset` puis remplacer certains réglages. La normalisation copie les valeurs et gèle son résultat ; modifier l’objet donné après la création du champ ne change pas la scène. Toutes les recettes neutres ont la signature vide, quelle que soit leur forme d’entrée.

## Préréglages proposés

Ils sont des points de départ pour la direction artistique. Le jeu ne choisit aucun d’eux automatiquement.

| Identifiant | Prairie | Fleurs | Boisement décoratif | Clairières | Échelle | Intention |
|---|---:|---:|---:|---:|---:|---|
| `origine` | 1 | 1 | 1 | 0 | 1 | Reprise exacte du champ existant. |
| `clairieres` | 1,1 | 1,2 | 0,75 | 0,7 | 1,5 | Grandes ouvertures herbeuses entre des poches préservées. |
| `sous-bois` | 0,75 | 0,65 | 1,5 | 0,12 | 1,15 | Couvert décoratif plus fourni, prairie et floraison plus discrètes. |
| `prairie-fleurie` | 1,35 | 1,8 | 0,65 | 0,45 | 1,25 | Prairie plus riche avec davantage de fleurs. |
| `longues-ombres` | 1,1 | 0,8 | 1,15 | 0,25 | 1,35 | Motifs plus amples et floraison retenue pour le circuit pilote. |

La densité est un paramètre de milieu, pas une promesse de doublement du nombre d’instances : les quotas, surfaces disponibles, pentes, saisons et niveaux de qualité continuent de borner les plantations. La commande de boisement ne remplace ni les forêts de `forets.js` ni la carte de couverture spécifique de Larche. Les petites espèces restent soumises à leurs réglages et aux règles existantes de sécurité autour de la piste.

## Invariants techniques

- L’algorithme historique a été isolé sans changer son arithmétique. Le chemin neutre l’appelle directement.
- Une variante visuelle garde un champ historique indépendant pour les solides. La sélection des troncs dans `retenirArbre` et `peupler` utilise ce champ ; les teintes utilisent ensuite le champ visuel.
- Les clairières reprennent le même algorithme écologique avec une graine dérivée et une échelle plus large. Les deux champs sont créés une seule fois ; l’échantillonnage réutilise son tampon de poche.
- Un appel avec objet de sortie fourni n’alloue ni objet, ni tableau, ni fermeture. Les quatre sorties restent `herbe`, `fleurs`, `insectes` et `boisement`, toutes comprises entre 0 et 1. Les fleurs et insectes ne dépassent jamais l’herbe disponible.
- Les motifs dépendent de la graine, du biome et des coordonnées mondiales ; aucun indice de fenêtre, horloge ou hasard global n’entre dans le calcul.
- Les champs des thèmes secondaires des bosquets et de la Route sans fin reçoivent la même recette. Leurs biomes restent distincts.
- Le cache d’herbier garde sa clé historique et une seule palette par clé. La signature de direction, comme la saison, détermine si la palette doit être recalculée ; la découpe géométrique est prêtée quand ses empreintes correspondent.

## Vérification

Commande ciblée :

```sh
node --test verifications/direction-nature.test.mjs
```

**5 tests sur 5 passent** sous Node 24.24.0, Linux x64. La suite a pris environ 8,0 s sur l’hôte de travail ; cette durée n’est pas une mesure de jeu, de GPU ou de FPS sur Mac/Spark.

1. **Origine exacte.** Empreinte de 7 140 points sur quatre graines et cinq biomes, capturée avant modification sur `ffee270` (Bitume 0.2.463), puis vérifiée pour toutes les formes neutres : `5880ea63006d1e8969cca256188f7d905989dbff06e3ce7cf4321cd3cab07b03`.
2. **Recettes robustes.** Bornes, valeurs invalides, signatures équivalentes, non-mutation de la recette, gel des préréglages et des métadonnées.
3. **Champs cohérents.** Déterminisme, continuité à 1 mm, sorties bornées, habitats, graines stables et objet scellé réutilisé sur trois biomes et un réglage extrême.
4. **Commandes effectives.** Réponse de prairie/fleurs/boisement, échelle mondiale exacte, véritables poches ouvertes et poches inchangées, absence de couture entre deux créations du même champ.
5. **Scènes réelles.** Quatre préparations du vrai circuit Longues Ombres, qualité Moyenne, organique, printemps, budget de 220 candidats arbres : origine → `longues-ombres` → recette équivalente → origine.

Résultats de la cinquième vérification :

| Contrôle | Résultat |
|---|---|
| Arbres physiques | 107, identiques dans les quatre scènes. |
| Obstacles | SHA-256 `1ef9f979d04e6d9f26fb1a28c0c2e084ef94c59be5a5fae007e1a97e3b9c41fc`, identique. |
| Géométrie du sol, normales, matières, indices | SHA-256 `da7e2144ad4c0961a589a996c466f76fe6292ff8cce7be87543051429f034520`, identique. |
| Couleurs du sol d’origine | SHA-256 `1fd3c9df317ba89e9f9105bbafeca563e07d0338c823a87598063d54b8245b86`. |
| Couleurs avec `longues-ombres` | SHA-256 `e5111477e57d122a2e5a50f46054ba9ce2961470e3f1ea532f6672f2ff8f394a`, différente. |
| Instances des bosquets décoratifs | 2 472 à l’origine, 2 264 avec la proposition ; aucun solide ajouté. Il s’agit d’instances de bois/feuillage, pas d’un décompte d’arbres individuels. |
| Cache d’herbier | Une découpe ; deux reprises de palette ; recette équivalente réutilisée sans reprise. |
| Retour à `origine` | Couleurs du sol et herbier exacts ; ancienne scène non mutée. |
| Thème Cap-Séquoia | Champ secondaire `pacifique` observé avec la même signature de direction. |

Ces empreintes de scènes servent de preuve locale ; la suite compare les versions dans le même environnement plutôt que d’imposer un hash géométrique universel entre architectures. L’empreinte du champ écologique utilise un encodage Float64 little endian explicite et reste le témoin historique fixe.

Les observations d’image et les performances matérielles relèvent du parcours de référence commun. Ce lot fournit des paramètres et des invariants vérifiés ; le choix artistique définitif des valeurs reste soumis aux images du circuit pilote.

## Coût du champ seul

Le script `mesurer-champ.mjs` permet de reproduire la micro-mesure CPU ; les sept passes brutes sont conservées dans `MESURES-CPU.json`. Il prépare les champs et les coordonnées avant mesure, effectue deux passes de chauffe, puis alterne l’ordre des cinq variantes. Chaque passe échantillonne 40 000 positions en réutilisant le même objet scellé.

| Direction | Médiane pour 40 000 positions | Temps moyen par position calculé à partir de la médiane |
|---|---:|---:|
| Origine | 12,81 ms | 0,320 µs |
| Clairières | 33,24 ms | 0,831 µs |
| Sous-bois | 28,45 ms | 0,711 µs |
| Prairie fleurie | 26,00 ms | 0,650 µs |
| Longues Ombres | 26,91 ms | 0,673 µs |

Les préréglages actifs échantillonnent un second champ pour les clairières ; ce coût apparaît dans la mesure. L’origine n’exécute pas ce second champ. Ces valeurs proviennent d’un hôte Linux x64 partagé, sous Node 24.24.0 : elles ne prédisent ni la cadence du jeu ni le temps GPU. Aucun gain FPS n’est annoncé.
