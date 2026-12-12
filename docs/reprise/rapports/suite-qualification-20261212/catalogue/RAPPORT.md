# Scènes météo et couverts alignées sur le catalogue actuel

12 décembre 2026 — lot outils seulement, dans `bitume-suite` depuis `cb85f54` avec la fusion locale de `main` `867af537` préparée par l’orchestrateur. Aucun fichier du jeu, de FERRO ou de PhysX modifié par ce lot ; aucun commit ni publication.

## Ruptures corrigées

Les scénarios historiques utilisaient les indices `2` et `8`. Le catalogue actuel y place **Karst et Lagon** et **l’Ovale des Forges** ; **Haut-Col n’existe plus**. Les Cimes se trouvent actuellement à l’indice 5, mais les captures ne dépendent plus de cet ordre. Chaque scénario fournit un `circuitId` au pilote de capture, qui le résout dans le catalogue du HTML ouvert et consigne l’identifiant réellement chargé. La préparation et les observations le vérifient indépendamment.

Un ouvrage est choisi par son nom exact, son type et, lorsqu’il existe, son identifiant natif. Aucun choix du « premier tunnel » ni recherche par ordinal ; une absence ou une ambiguïté provoque un échec. La préparation météo n’utilise plus l’alias historique `c.tunnel` pour choisir son tunnel. Les tests inversent les listes de circuits et d’ouvrages et placent volontairement un autre ouvrage dans cet alias.

## Migrations explicites

| Ancien scénario | Scénario actuel | Ancre réelle et intention conservée |
| --- | --- | --- |
| `haut-col-portails` | `larche-reinardas-portails` | Circuit `larche`, **Galleria Reinardas**, tunnel de 24 609,5 à 24 777,7 m. Cinq phases : dehors/dedans à l’entrée, centre, dedans/dehors à la sortie. Maintient un deuxième circuit dans la campagne. |
| `faune-haut-col-ete` | `faune-cimes-ete` | Circuit `route-des-cimes`, espèce native `bouquetin`, saison été. |
| `faune-haut-col-hiver` | `faune-cimes-hiver` | Même circuit et espèce, saison hiver. |
| `tunnel` sur Haut-Col | `tunnel` sur les Cimes | **Tunnel du Rocher**, `cimes-couvert-0`, de 4 276,569458 à 4 581,289213 m. Chauffe sous pluie à l’extérieur, captures abritées au centre. |

Les trois anciens identifiants de campagne sont refusés ; aucun alias ne change discrètement leur sens. Les objets `migration` figurent dans les scénarios, les rapports et la sortie de campagne. Ce changement ne prétend pas produire des images équivalentes à Haut-Col.

Les cinq autres cas couverts conservent leurs noms : `cimes-rocher`, `cimes-echelles`, `cimes-galerie`, `cimes-dessus-toit`, `cimes-deux-vues`. Ils ciblent respectivement le Rocher, les Échelles (`cimes-couvert-2`), les Avalanches (`cimes-couvert-1`), le survol des Échelles, et le Rocher pour J1 avec les Avalanches pour J2. Le nom de la galerie est contrôlé à l’image, même quand un circuit ne fournit pas d’identifiant natif d’ouvrage.

## Faune réellement construite

`cinema.preparer()` ne fournit plus `ancres.faune`. La nouvelle préparation sélectionne un bouquetin dans `session.animaux.groupes`, lit sa pose par `animaux.poseAnimal`, puis cherche un poste déterministe au moyen de `cinema.viser`, `cinema.valider` et des rayons du monde PhysX. Elle ne modifie ni population, ni poses, ni modèle, ni implémentation du rendu.

Les observations relisent l’animal et la caméra réels : espèce, saison, hauteur des sabots, sol visible, cadre dégagé, projection à l’écran, niveau de détail et objets natifs effectivement présents dans la sortie du rendu. Une espèce absente, un poste bouché ou un sujet non dessiné fait échouer le contrôle. La recherche ne fabrique pas d’animal de secours.

## Couverture et comparaison

- **Couverts : six scènes, 24 PNG**, dont quatre séries complètes de cinq phases. Les gardes pluie, arrêt/reprise de l’eau, exposition, éclairage, visières WebGPU, rétroviseurs, appui routier et toit physique restent actives.
- **Météo principale : 14 scènes, 29 PNG** ; complément E3 explicite : trois scènes, neuf PNG ; qualification pluie ciblée : six scènes, 17 PNG. Aucun préchauffage ni nombre d’images réduit.
- Les cas ordinaires nomment explicitement `forets-du-pacifique`, circuit réellement joué auparavant à l’indice 0. La saison construite est contrôlée à l’initialisation et pendant les images, y compris pour `neige45`.
- Les deux orchestrateurs transmettent `diagnosticWebGPU` via `--diagnostic-webgpu oui|non`, défaut non. Les échecs et les cas non exécutés restent visibles dans les rapports.
- Le contrat teste l’égalité des paramètres de scène entre témoin et candidat ; un rapport de comparaison incompatible est refusé.

L’orchestrateur a mis à jour les matrices des deux workflows. `visuel-meteo.yml` construit désormais le témoin depuis **la base exacte de la PR** (ou `main` lors d’un lancement manuel), conserve son commit dans `TEMOIN.txt` et son empreinte HTML. L’ancienne référence 0.2.62 ne possède pas le catalogue requis ; elle n’est plus réinterprétée comme une scène actuelle. Ses preuves historiques restent des preuves de cette version. Les workflows n’ont pas été édités par ce lot.

## Vérification obtenue

| Commande | Résultat observé |
| --- | --- |
| `node --test verifications/captures-meteo.test.mjs` | **22/22**, aucun skip, environ 7 s. Vraies populations des Cimes été/hiver, vrai terrain et vrais rayons PhysX, dessin natif des animaux. |
| `node --test verifications/captures-couverts.test.mjs` | **11/11**, aucun skip, environ 9 s. Cinq phases de Reinardas sur ses vrais sol/toit PhysX ; survol des Cimes, regard et cadre dégagés. |
| `git diff --check` sur les quatre fichiers du lot | Aucune erreur. |

Lors de l’extension aux abscisses décimales de Larche, une assertion d’égalité stricte a relevé `24765.699999999997` contre `24765.7` après le modulo des positions. L’assertion contrôle désormais un écart métrique inférieur à `1e-8 m` ; les gardes géométriques de capture restent identiques. La cuisson PhysX de Larche émet les avertissements natifs « triangles are too big » ; ils sont conservés, sans toucher à la géométrie ou à la physique.

`PREUVES.json` consigne les définitions de campagne, les ouvrages fabriqués par le code actuel, les résultats et les empreintes des quatre fichiers. **Ce lot n’a lancé aucun navigateur et n’apporte aucune image GPU ni mesure de cadence.** La réception des PNG et le diagnostic WebGPU appartiennent à la qualification d’intégration.
