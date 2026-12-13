# Menus FERROVIEW — références approuvées le 13 décembre 2026

David a approuvé les cinq maquettes : « je veux tout ça au pixel près, vraiment exactement ça » puis « tu teste et compare ça doit être parfaitement au pixel près pareil ».

## Réception

Les cinq PNG originaux sont conservés sans réencodage dans `references/` ; leurs empreintes SHA-256 sont dans `references.json`. Ils font 1672 × 941 pixels. Ce sont des maquettes générées, pas des captures du moteur FERRO. Leur approbation fixe la cible ; elle ne prouve ni l'implémentation ni son identité visuelle.

Le critère demandé est strict : même taille, aucun redimensionnement, aucun masque, aucune tolérance RGB. Une comparaison approchée ou une bonne note perceptuelle ne remplace pas ce critère. Toute différence est signalée et le résultat reste non validé.

## Travail isolé

Branche de reprise courante : `agent/ferroview-menus-corrections-20261213`, depuis `315b853` de la branche isolée `agent/ferroview-menus-caaa7395`. Base initiale du jeu : `21e3e50481e799e84599f2bf5437d5c00a25c5e9`. La production, les candidats .468/FERRO .58 et les autres travaux restent séparés.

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

État de la branche : **quatre captures réelles contrôlées, fidélité non qualifiée ; Pause encore manquante**. L'essai s'active uniquement avec `?menus=ferroview`. Les nouvelles formes ne sont enregistrées qu'avec cette option, avant la création du renderer.

Le protocole reproductible est décrit dans [COMPARAISON.md](COMPARAISON.md). Le fichier [ETAT-LOCAL.md](ETAT-LOCAL.md) distingue les contrôles exécutés des preuves visuelles encore manquantes. Une construction réussie ou les autotests du comparateur ne valent jamais acceptation des cinq écrans.

## Reprise du 13 décembre, corrections en cours de réception

Les boutons Suivant et Départ sont exclusifs selon l’étape. Le titre de préparation, le circuit voisin droit et l’interrupteur de rotation sont recadrés. Le parcours de qualification utilise le clavier réel, une copie HTML immuable sur fichier local et DevTools par tubes.

La miniature dispose maintenant d’une représentation de présentation séparée de ses données source : terrain et chaussée raccordés, arbres botaniques détaillés, cadrage calculé par projection. Sur Longues Ombres, la source conserve ses 128 arbres ; 83 arbres agrandis restent dans la présentation après dégagement de la chaussée. Relief ×8,608 et facteur cible arbres ×19,353 : ce sont des choix de présentation, pas des modifications du circuit de course.

La passe réelle `49140739257` confirme le relief, la chaussée et les arbres visibles. L’île demeure une interprétation graphique du vrai circuit : sa surface est encore anguleuse, sa végétation clairsemée et son apparence éloignée de la maquette approuvée. Le rapport ne présente pas cette amélioration comme une reproduction fidèle.

La reprise suivante ajoute le support continu des onglets, abaisse le pied Circuit et invalide correctement les tampons lorsqu’un renderer est remplacé ou lorsqu’on revient à une île en cache. Le cadrage utilise les vrais sommets du terrain, qui remplacent les coins fictifs d’une boîte globale responsable du décentrage. Les arbres du fond sont replacés pour garder leurs couronnes dans les deux caméras de menu ; leur niveau de détail dépend de leur taille projetée. Le banc utilise désormais la qualité Fine fixe et consigne les étapes natives du chargement de course. Les résultats sont suivis dans [RECEPTION.md](RECEPTION.md).

La troisième passe confirme ces changements sur quatre images. Elle localise l’attente restante à « Chauffe de l’image », après la création de séance. Une correction de l’adaptation au rendu logiciel et un accent lumineux plus visible des actions principales sont préparés pour la passe suivante. Le contrôle de chargement rejoint la CI.

Contrôles locaux : 13 géométrie, 9 île (Worker réel sur les dix circuits), 5 UI ; navigation 22 et menu arcade 14. Les contrôles de géométrie et de DOM ne prouvent pas la fidélité des pixels. Les verdicts visuels restent séparés.
