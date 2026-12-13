# Menus FERROVIEW — références approuvées le 13 décembre 2026

David a approuvé les cinq maquettes : « je veux tout ça au pixel près, vraiment exactement ça » puis « tu teste et compare ça doit être parfaitement au pixel près pareil ».

## Réception

Les cinq PNG originaux sont conservés sans réencodage dans `references/` ; leurs empreintes SHA-256 sont dans `references.json`. Ils font 1672 × 941 pixels. Ce sont des maquettes générées, pas des captures du moteur FERRO. Leur approbation fixe la cible ; elle ne prouve ni l'implémentation ni son identité visuelle.

Le critère demandé est strict : même taille, aucun redimensionnement, aucun masque, aucune tolérance RGB. Une comparaison approchée ou une bonne note perceptuelle ne remplace pas ce critère. Toute différence est signalée et le résultat reste non validé.

## Travail isolé

Branche de travail : `agent/ferroview-menus-20261213`, base `21e3e50481e799e84599f2bf5437d5c00a25c5e9`. La production, les candidats .468/FERRO .58 et les autres travaux restent séparés.

Les images sont des références documentaires et ne doivent jamais être chargées ou incorporées par le runtime. La reproduction se fait par géométrie procédurale FERRO. Le texte et les commandes restent utilisables au clavier, à la manette et au toucher. La physique p64, les records, les fantômes, les tracés des circuits et les options déjà proposées restent sous leurs contrats actuels.

## Écrans et états à capturer

1. **Accueil** : Solo développé, Course sélectionné ; Multijoueur et Réglages visibles.
2. **Circuit** : étape 01, Circuit des Longues Ombres ; représentation du vrai relief et du vrai tracé du jeu.
3. **Pilotage** : onglet Pilotage ; Sport, boîte automatique, aide légère, champ 70°, secousses 100 %, gouttes 1,0×. Ces valeurs décrivent l'état de test et ne remplacent pas les préférences du joueur.
4. **Conditions** : étape 02 ; 3 tours, rivaux normaux, automne, crépuscule, pluie modérée, trois sources en mode Manuel.
5. **Pause** : Stratégie de stand développée, pneus Pluie sélectionnés ; reprise accessible et scène immobilisée.

Les maquettes contiennent aussi une voiture, de la végétation, des lumières et, pour le choix du circuit, un tracé illustratif. Une différence de ces éléments reste une différence de l'image complète ; elle ne doit pas être masquée pour obtenir un faux succès. Modifier la conduite ou le tracé réel pour faire passer un contrôle visuel serait hors de ce lot.

## Preuves attendues

Pour chaque écran : original, capture du vrai runtime à 1672×941 et DPR 1, superposition à 50 %, différence absolue amplifiée, rapport JSON (pixels différents, erreur moyenne, erreur maximale), état et backend du rendu. Garder un verdict distinct pour la fidélité et pour les interactions. Ne pas annoncer une qualification Mac, WebGPU ou matérielle obtenue seulement sur un autre backend.

## Résultats reçus le 13 décembre 2026

**Le dernier candidat 0.2.474 a produit les cinq captures réelles et réussi 228 contrôles. Les régressions de .473 sont corrigées sur les images. Les cinq vues diffèrent toujours des références : aucun candidat n'est accepté au pixel près.** La [réception détaillée](RECEPTION.md) distingue les acquis fonctionnels, les corrections et les écarts artistiques.

| Candidat | Exécution GitHub | Captures et interactions | Comparaison stricte |
|---|---|---|---|
| 0.2.470 | [49143582170](https://github.com/M4D135/bitume/actions/runs/49143582170) | 5/5 PNG, 220/220 contrôles | `different_rgb` sur les cinq vues |
| 0.2.471 | [49144821634](https://github.com/M4D135/bitume/actions/runs/49144821634) | 5/5 PNG, 220/220 contrôles | `different_rgb` sur les cinq vues |
| 0.2.472 | [49147351521](https://github.com/M4D135/bitume/actions/runs/49147351521) | 5/5 PNG, 220/220 contrôles | `different_rgb` sur les cinq vues |
| 0.2.473 | [49149893514](https://github.com/M4D135/bitume/actions/runs/49149893514) | 5/5 PNG, 220/220 contrôles ; régressions décelées sur les images | `different_rgb` sur les cinq vues |
| 0.2.474 | [49152725673](https://github.com/M4D135/bitume/actions/runs/49152725673) | 5/5 PNG, 228/228 contrôles ; régressions .473 corrigées | `different_rgb` sur les cinq vues |

Le banc choisit la définition Native par les commandes du jeu : viewport et canvas font 1672 × 941, DPR 1. La cinquième image montre une vraie course mise en pause, avec pneus Pluie sélectionnés ; l'immobilisation et la reprise sont contrôlées. Le backend est Chrome 158.0.8127.88, WebGPU logiciel SwiftShader sous Linux/Xvfb. Cette preuve ne qualifie ni le rendu ni les performances sur Mac ou GPU matériel. Les rapports et journaux sont conservés dans les artefacts 16688189801 (.470) et 16689538049 (.471).

L'examen des images constate encore des écarts majeurs : végétation et relief simplifiés, voiture et éclairage différents, supports de commandes plus plats et anguleux, pneus de Pause peu détaillés et scène de course différente de la maquette. Le passage de .470 à .471 corrige l'orientation de l'île et certains éléments Accueil/Circuit ; les PNG Pilotage et Conditions sont identiques entre ces deux runs. Les différences restent intégralement comptées.

Les images de **0.2.472** montrent les pneus en trois quarts, les couronnes lointaines remaniées et une lumière plus chaude. Les sculptures des pneus restent trop sombres ; la forêt et la voiture sont très éloignées du concept. Son artefact est `16690514170`.

Le candidat **0.2.473 est régressif** : ses arcs et volumes sont présents, mais trois intitulés d'étape disparaissent de Circuit/Conditions et les liserés de Conditions deviennent trop épais et lumineux. Quatre erreurs RGB moyennes sur cinq augmentent. Les 220 contrôles ne détectaient pas la disparition des textes ; ils ne prouvent donc pas l'absence de défaut fonctionnel visuel. Son artefact `16691741622` est conservé, avec correction minimale en cours et contrôle explicite des quatre intitulés dans le vrai navigateur.

Le candidat **0.2.474 corrige ces deux défauts sur ses propres cinq PNG** : enveloppe non-span pour les libellés natifs et copie émissive entièrement derrière le dos opaque. Il conserve les contours, épaisseurs, couleurs et budgets de géométrie de .473. Les huit nouveaux contrôles de numéro/intitulé passent. L'artefact est `16692734349`. Les écarts de forêt, de lumière, de voiture, de miniature et de cockpit restent majeurs ; les corrections locales ne valent pas conformité globale.

L'essai s'active uniquement avec `?menus=ferroview`. Les nouvelles formes ne sont enregistrées qu'avec cette option, avant la création du renderer.

Le protocole reproductible est décrit dans [COMPARAISON.md](COMPARAISON.md). Le fichier [ETAT-LOCAL.md](ETAT-LOCAL.md) détaille la provenance, les contrôles exécutés et les écarts encore observés. Une construction réussie, les interactions ou les autotests du comparateur ne valent jamais acceptation visuelle des cinq écrans.
