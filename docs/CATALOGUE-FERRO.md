# BITUME 0.2.516 et FERRO World 0.3.0

Intégration locale sur `codex/ferro-unifie-20261215`, à partir de BITUME 0.2.515 (`ddca492b`). La page autonome inclut FERRO 0.3.96 et cinq des six modules installés de World. Le module de sons de pas reste sur disque. La sonorisation du moteur et les commandes de BITUME sont conservées. La construction vérifie les empreintes des deux verrous avant de produire le HTML. Aucune ressource externe ne sert aux matières.

## Le rôle des modules

- `src/world/ferro-world.js` définit le support physique de référence. Une planche et une planche grisée gardent les mêmes propriétés. Les contacts et la conduite restent ceux de BITUME.
- `src/world/ferro-surfaces.js` associe la finition à la palette locale. Les 60 recettes nommées correspondent aux paramètres déclarés du moteur. Une correspondance des paramètres ne garantit pas des pixels identiques entre WebGPU et WebGL2.
- `src/world/ferro-nature.js` génère deux blocs pour les calanques, de graines 13007 et 13008. Les 276 triangles de chaque modèle au niveau 1 sont normalisés une fois dans `lieux.js`. Les galets, emplacements, dimensions, couleurs et rotations du circuit donnent la variété de la côte. Aucun appel au générateur pendant la conduite.
- `src/world/ferro-human.js` est le générateur du pilote et des tribunes. `pilote-anatomie.js` installe les profils sous `RADE` avant la construction du public et de la voiture. Les anciens noms `humain-donnees.js` et `humain-corps.js` restent disponibles aux analyses Node. Dans une page ou une machine virtuelle, charger préalablement `world/ferro-human.js`. Les maillages sérialisés à l’identique sous Node 24 pour la tête (1 892 sommets, 3 648 triangles) et le corps (5 164 sommets, 9 816 triangles) conservent les poids de squelette, les yeux et les repères du visage. Les postures assises, les casques et les poses restent propres à BITUME.
- `src/world/ferro-objects.js` construit les six pontons du Vieux-Port en huit travées de 5,50 m chacune. Leur largeur de 2,40 m, leur position, leur cap et leur sommet à 52,5 cm au-dessus de la mer restent fixes. La première travée côté quai détaille les lames du platelage et les fixations. Les suivantes emploient le niveau allégé. Le réglage bas allège toutes les travées. Aucun de ces objets ne participe aux collisions.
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
  verifications/anatomie-ferro.test.mjs verifications/public.test.mjs \
  verifications/catalogue-ferro.test.mjs verifications/textures.test.mjs \
  verifications/ferroview-*.test.mjs verifications/reglages-maximale.test.mjs \
  verifications/marseille-ponts.test.mjs verifications/marseille-et-stands.test.mjs \
  verifications/poste-arbres.test.mjs verifications/poste-glissiere.test.mjs \
  verifications/lieux-organiques.test.mjs verifications/vegetation.test.mjs \
  verifications/route-sans-fin-flux-nature.test.mjs
```

Ouvrir ensuite `dist/bitume.html?menus=ferroview` directement dans Chrome. Pour vérifier le repli, ajouter `&moteur=webgl2`. La sélection fine de la bibliothèque de textures requiert WebGPU. Le repli conserve les préférences et utilise les familles de rendu de FERRO.


## Comparer la cadence de rendu

Ouvrir une session graphique, fermer les autres bancs GPU puis lancer cette commande avec Node, Playwright et Chrome installés. Elle ouvre une fenêtre visible hors ligne, utilise la page sur disque et imprime le relevé JSON. Un autre chemin peut pointer vers une version de référence.

```sh
node tools/qualification/course-ferro.mjs dist/bitume.html
```

Le 16 décembre 2026, Chrome a rendu la course sous WebGPU Metal 3, à 1 440 × 900 pixels natifs, qualité haute. Chaque test simule la même course solo dans le Circuit des Longues Ombres, en cockpit, rétroviseurs actifs, décor enrichi, en journée sèche d’été. Les trois secondes de chauffe et la préparation sont exclues. Les chiffres proviennent du rendu principal de BITUME. Les cinq lignes des [relevés bruts](ferro-world-030/courses.jsonl) suivent l’ordre du tableau.

| Page | Séance | Durée | Images | Images/s | 95e centile |
| --- | --- | ---: | ---: | ---: | ---: |
| 0.2.515 | Référence initiale | 17,02 s | 982 | 57,71 | 18,5 ms |
| 0.2.516 | Intermédiaire avant correctif audio | 17,02 s | 1007 | 59,18 | 18,4 ms |
| 0.2.516 | Premier essai final | 17,03 s | 784 | 46,03 | 33,4 ms |
| 0.2.515 | Comparaison successive, avant | 17,02 s | 993 | 58,36 | 18,5 ms |
| 0.2.516 | Comparaison successive, après | 17,02 s | 998 | 58,65 | 17,7 ms |

La paire successive se tient à 0,29 image/s d’écart. Le premier essai final à 46,03 images/s témoigne d’une forte variabilité entre séances. Ces essais ne permettent ni d’attribuer l’écart à une cause précise ni de garantir 60 images/s stables sur le circuit.

## Résultats de l’intégration

La page 0.2.516 finale pèse 24 640 676 octets. Son empreinte SHA-256 est `b807c0f5e9d4c8daeacff6bd2c6b29b8111cc4afd834db48489d44f233a70190`. Les vérificateurs de FERRO et World reconnaissent respectivement 35 et 6 modules. Chrome hors ligne ouvre FERROVIEW sous WebGPU et WebGL2. La course de Marseille sous WebGPU charge 390 éléments de bois pour les pontons, en plus des fixations et des deux modèles de rochers des calanques.

Les sept contrôles d’anatomie et du catalogue, les 51 contrôles complémentaires de FERROVIEW, Marseille, la Route sans fin et les textures, le test isolé des lieux marseillais et les deux tests de son passent. Les quatre contrôles des poses et des commandes dans le HTML assemblé passent aussi.

Le lot historique du pilote et du cockpit compte 154 tests, dont 121 réussites, 4 tests déjà désactivés et [29 échecs communs aux deux versions](ferro-world-030/echecs-communs.json). Les références des mains, du thorax, de la caisse et du cadrage sont conservées. La comparaison des mains retrouve sur les deux pages 98 formes, 196 entrées de préchauffage et 287 728 triangles pour le jeu des poses préparées. Pour reproduire le lot sous Bash ou Zsh, exécuter la commande dans chaque version en conservant le dossier `docs/reprise` requis par le menu assemblé.

```sh
BITUME_HTML="$PWD/dist/bitume.html" node --test --test-concurrency=2 \
  verifications/{pilote-*,cockpit-*,public,habitacle-monde,casque-pilote,carrosserie-fusee}.test.mjs \
  verifications/{main-cache,saute-vent-carrosserie,voiture-identite,eau-carrosserie-integration}.test.mjs \
  verifications/{instruments-cadrans,integration-parallele,retroviseurs-reflexion}.test.mjs
```
