# BITUME 0.2.515 et FERRO World 0.2.0

Intégration locale sur `codex/ferro-unifie-20261215`, à partir de la fusion BITUME 0.2.514. La page autonome inclut FERRO 0.3.95 et les trois modules World. La construction vérifie les empreintes des deux verrous avant de produire le HTML. Aucune ressource externe ne sert aux matières.

## Le rôle des modules

- `src/world/ferro-world.js` définit le support physique de référence. Une planche et une planche grisée gardent les mêmes propriétés. Les contacts et la conduite restent ceux de BITUME.
- `src/world/ferro-surfaces.js` associe la finition à la palette locale. Les 60 recettes nommées correspondent aux paramètres déclarés du moteur. Une correspondance des paramètres ne garantit pas des pixels identiques entre WebGPU et WebGL2.
- `src/world/ferro-nature.js` génère deux blocs pour les calanques, de graines 13007 et 13008. Les 276 triangles de chaque modèle au niveau 1 sont normalisés une fois dans `lieux.js`. Les galets, emplacements, dimensions, couleurs et rotations du circuit donnent la variété de la côte. Aucun appel au générateur pendant la conduite.
- `src/catalogue-ferro.js` relie ces choix au jeu. Les glissières et leurs supports, les troncs de FERROVIEW, les planches de bord de piste, les pontons du Vieux-Port, les lampadaires et les blocs calcaires conservent leurs teintes locales. La Route sans fin charge les mêmes associations dans son Worker. Elle ne construit pas la Corniche.

## Vérifier les matières

Dans les réglages de textures, choisir une matière individuelle. Quand le moteur et World indiquent la même dimension physique, le curseur **Taille du motif** indique aussi la longueur en mètres. Par exemple 135 % de litière donne environ 1,769 m. Les familles et les lectures sans échelle partagée gardent le pourcentage seul.

| Finition | Emplacement | Clé enregistrée | Lecture GPU |
| --- | --- | ---: | ---: |
| Granulat du bitume | Chaussée, deuxième lecture du gravier | 43 | 46 |
| Litière forestière | Sous les fougères des forêts et de la côte pacifique | 44 | 43 |
| Argile ocre | Buttes des reliefs arides | 45 | 44 |
| Sable corallien | Îlot du phare de la Baie-du-Corail | 46 | 45 |

Les clés 0 à 42 restent identiques. Les profils existants conservent la clé 43 pour le granulat. La fonction `BITUME.textures.lecture` traduit les clés au moment de remplir le plan du moteur. La lecture 46 réutilise la couche physique 4, sa définition résidente satisfait les deux lectures. Avec les 46 couches couleur et détail à définition uniforme, le plan prend environ 123 Mio à 512 px ou 491 Mio à 1 024 px, niveaux de détail compris. Ces valeurs excluent les textures temporaires et le reste du rendu.

## Reproduire les contrôles

Depuis le répertoire du jeu, avec Node et Python 3, lancer les vérifications dans cet ordre. Le test de durée du décor marseillais se lance seul, sans autre banc concurrent.

```sh
python3 construire.py
node --test verifications/marseille-lieux.test.mjs
BITUME_HTML="$PWD/dist/bitume.html" node --test --test-concurrency=1 \
  verifications/catalogue-ferro.test.mjs verifications/textures.test.mjs \
  verifications/ferroview-*.test.mjs verifications/reglages-maximale.test.mjs \
  verifications/marseille-ponts.test.mjs verifications/marseille-et-stands.test.mjs \
  verifications/poste-arbres.test.mjs verifications/poste-glissiere.test.mjs \
  verifications/lieux-organiques.test.mjs verifications/vegetation.test.mjs \
  verifications/route-sans-fin-flux-nature.test.mjs
```

Ouvrir ensuite `dist/bitume.html?menus=ferroview` directement dans Chrome. Pour vérifier le repli, ajouter `&moteur=webgl2`. La sélection fine de la bibliothèque de textures requiert WebGPU. Le repli conserve les préférences et utilise les familles de rendu de FERRO.
