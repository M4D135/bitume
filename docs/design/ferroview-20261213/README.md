# Menus FERROVIEW — références approuvées le 13 décembre 2026

**Dossier de réception figé :** la branche `agent/ferroview-reception-7fa23c64`
conserve les preuves de 0.2.471 à 0.2.473. Son code reste exactement celui du HTML
capturé `c7f7c66`. La branche de développement `agent/ferroview-menus-suite-7fa23c64`
continue séparément ; ses candidats ultérieurs ne sont pas qualifiés par ces images.

David a approuvé les cinq maquettes : « je veux tout ça au pixel près, vraiment exactement ça » puis « tu teste et compare ça doit être parfaitement au pixel près pareil ».

## Réception

Les cinq PNG originaux sont conservés sans réencodage dans `references/` ; leurs empreintes SHA-256 sont dans `references.json`. Ils font 1672 × 941 pixels. Ce sont des maquettes générées, pas des captures du moteur FERRO. Leur approbation fixe la cible ; elle ne prouve ni l'implémentation ni son identité visuelle.

Le critère demandé est strict : même taille, aucun redimensionnement, aucun masque, aucune tolérance RGB. Une comparaison approchée ou une bonne note perceptuelle ne remplace pas ce critère. Toute différence est signalée et le résultat reste non validé.

## Travail isolé

Branche de reprise courante : `agent/ferroview-menus-suite-7fa23c64`, depuis `d88d117` de `agent/ferroview-menus-validation-20261213`. Base initiale du jeu : `21e3e50481e799e84599f2bf5437d5c00a25c5e9`. La production, les autres candidats et les travaux de Claude restent séparés.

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

État courant : **cinq vues de 0.2.473 capturées, 85 contrôles fonctionnels réussis, fidélité refusée**. Le [run 49148680785](https://github.com/M4D135/bitume/actions/runs/49148680785) a capturé le HTML [`c7f7c663fabba14c6c205198cb0e25016d284050`](https://github.com/M4D135/bitume/commit/c7f7c663fabba14c6c205198cb0e25016d284050), issu des sources `2737674`, en 307,110 s. Le [rapport courant](rapports/05-pneus/RAPPORT.md) et la [réception vérifiée](rapports/05-pneus/reception-c7f7c66.json) décrivent les preuves et les limites du correctif de matière caoutchouc, de cadrage sur les vrais sommets et de sélection reliée aux radios.

Auto est conservé pour les quatre menus, puis Légère est choisie par la vraie UI pour le départ et Pause ; la définition reste Native partout. Le départ termine en 51,859 s sur SwiftShader. La physique reste figée pendant **24,9272 s et deux nouveaux dessins d'overlay**. Les pneus sont contrôlés et la reprise de la simulation est confirmée 9,185 s après la commande. Les pneus sont larges et Pluie agrandi, mais leurs sculptures restent peu contrastées sur un caoutchouc sombre.

Le verdict strict est **`different_rgb`, code 1** : aucune des cinq vues ne correspond au pixel près à sa référence. L'erreur RGB moyenne de Pause passe de 44,106208 à 43,645832, mais la capture est prise à l'instant physique 0,05 s / six pas, contre 0,025 s / trois pas dans la version précédente. Cette baisse ne peut donc pas être attribuée exclusivement aux pneus. Accueil, Circuit et Pilotage sont identiques à leurs PNG précédents à l'octet près ; Conditions diffère sur sept pixels seulement. Les rubans détachés, l'arche derrière le sous-titre Conditions et les écarts de forêt, lumière et matières restent à traiter. Aucun gain global ni qualification Mac ou GPU matériel n'est annoncé ; aucune fusion ni mise en ligne.

La **0.2.472**, capturée au run [49147910719](https://github.com/M4D135/bitume/actions/runs/49147910719) sur `cc509c2` depuis `280d10d`, avait déjà réussi cinq captures et 85 contrôles. Sa physique était figée 39,2884 s pendant deux nouveaux overlays, avec Intermédiaires montés, Pluie au prochain arrêt et reprise valide. Elle rendait les pneus plus lisibles et la voiture d'exposition sans occupant, mais quatre erreurs RGB moyennes augmentaient face à la 0.2.471 ; seule Pause baissait légèrement. Le [rapport précédent](rapports/04-suite/RAPPORT.md) et la [réception 0.2.472](rapports/04-suite/reception-cc509c2.json) conservent cette évolution et la première qualification complète de Pause en 0.2.471.

L'essai s'active uniquement avec `?menus=ferroview`. Les nouvelles formes ne sont enregistrées qu'avec cette option, avant la création du renderer.

Le protocole reproductible est décrit dans [COMPARAISON.md](COMPARAISON.md). Le fichier [ETAT-LOCAL.md](ETAT-LOCAL.md) distingue les résultats fonctionnels reçus des écarts visuels persistants. Une construction réussie ou les autotests du comparateur ne valent jamais acceptation des cinq écrans.

## Historique des corrections de présentation du 13 décembre

Les boutons Suivant et Départ sont exclusifs selon l’étape. Le titre de préparation, le circuit voisin droit et l’interrupteur de rotation sont recadrés. Le parcours de qualification utilise le clavier réel, une copie HTML immuable sur fichier local et DevTools par tubes.

La miniature dispose maintenant d’une représentation de présentation séparée de ses données source : terrain et chaussée raccordés, arbres botaniques détaillés, cadrage calculé par projection. Sur Longues Ombres, la source conserve ses 128 arbres ; 83 arbres agrandis restent dans la présentation après dégagement de la chaussée. Relief ×8,608 et facteur cible arbres ×19,353 : ce sont des choix de présentation, pas des modifications du circuit de course.

Ces nombres décrivent la base capturée `b54499a`. Le candidat de validation a ensuite affiné
la présentation : enveloppe issue du terrain et des couronnes au lieu des coins d'une boîte
vide, relief moins pointu, arbres plus hauts, normales continues. Les données métriques
source restent conservées. Résultats et limites dans [le rapport de reprise](rapports/03-reprise/RAPPORT.md).

Contrôles locaux de cette étape historique : 13 géométrie, 7 île (Worker réel sur les dix circuits), 3 UI ; navigation 22 et menu arcade 14. Les contrôles de géométrie et de DOM ne prouvent pas la fidélité des pixels. La première passe CI de cette reprise porte uniquement l’UI et le nouveau parcours ; la passe suivante inclut l’île. Les verdicts visuels restent séparés.
