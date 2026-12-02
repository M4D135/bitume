# BITUME 0.2.407 · Arbres et rétroviseurs

Les nouveaux arbres du catalogue et de la Route sans fin viennent de la 0.2.406. Le premier banc a montré que les rétroviseurs ouvraient aussi les instances et les rameaux du premier plan. La 0.2.407 prépare les arbres selon la définition de chaque miroir et conserve le modèle détaillé dans la vue principale. [Remplacement des modèles, exemples et physiques des onze parcours](../arbres-circuits-0.2.406/RECEPTION.md).

Le second moteur réutilise le bois et le feuillage lointains des arbres isolés et des bosquets. Il les charge dans un seul tampon par contexte. Pour la forêt, la copie du lot ouvre son propre semis, une fois que la caméra du miroir a sélectionné une cellule visible. Les parcelles lointaines peu inclinées et de proportions voisines partagent une seule forme par matière. Les fortes pentes gardent leurs arbres verticaux. Le premier plan forestier conserve les jeunes sujets. La glace continue de montrer les voitures, les rails et les arbres présents à cet endroit. Certains bouquets sont plus anguleux lorsque la texture de la glace est agrandie. [Reflets gauche et droit en situation](reflets.jpg).

## Images et temps de conduite

Les 36 images WebGL2 du jeu ont les mêmes pixels RGBA qu’en 0.2.406, les mêmes poses, les mêmes nombres de triangles et d’appels de rendu. Le contrôle a lieu à la sortie du rendu, avant la composition du HUD par Chrome. [Empreintes des 36 vues](identite-36-vues.json) · [Comparaison visuelle des arbres avec la 0.2.405](../arbres-circuits-0.2.406/comparaison.jpg).

Sur le Grand Huit, avec les rétroviseurs, le p95 des temps d’image passe de 30,6–33,3 ms en 0.2.405 à 26,4–28,1 ms en 0.2.407. Sans rétros, il passe de 27,2–32,7 à 31,1–35,5 ms. Le banc couvre deux répétitions par version et réglage sur le MacBook Air M5. Les tableaux incluent les pointes, les intervalles au-delà de 50 ms, le CPU et le GPU. [Mesures et protocole](CAPTURES.md) · [Huit passages bruts et comparaison](chronos/comparaison-m5.json).

## Livraison

Le commit `37da83c` de main reconstruit l’HTML de 20 868 944 octets avec l’empreinte `c48fbd1544ea9c5f3006e10c7176593f9f014f41951161173323bdbeda0cc81a`. GitHub valide 290 suites Node, huit contrôles Python, la reconstruction exacte et le départ depuis le menu Solo en WebGPU. Le Mac reproduit les 54 empreintes de simulation p61 du témoin indépendant. Lors d’un premier contrôle local, Val-Brûlé a dépassé le budget à froid de 150 ms avec 157,8 ms. La reprise à CPU libre passe, et le relevé indépendant mesure de 34,7 à 52,0 ms sur les quatre circuits. [Durées de construction sur Mac](temps-decor-mac.json). [Qualification GitHub](https://github.com/M4D135/bitume/actions/runs/46890371163) · [Résultats et limites](QUALIFICATION.json).

Le premier runner WebGPU a atteint la limite de six minutes pendant le téléchargement de Mesa sur le miroir Ubuntu. Le contrôle a été rejoué sur le même commit. [Extrait de la première tentative](essais/webgpu-tentative-1.txt).

Le site public a servi la 0.2.401 au contrôle du 2 décembre. La prochaine mesure matérielle concerne le même trajet sur Radeon. Le travail visuel restant porte sur le mouvement des branches et une comparaison du platane de Marseille en été et en hiver.
