# BITUME 0.2.406 · Arbres des circuits

La 0.2.405 comptait déjà les jeunes arbres du semis, mais les parcelles forestières affichaient le modèle lointain jusqu’au premier plan. Les sapins et mélèzes de Larche, ainsi que les palmiers de l’ovale, empruntaient des générateurs locaux. Les allées négligeaient le réglage de végétation. L’impact visuel variait donc beaucoup d’un circuit à l’autre.

## En course

- Les racines des cinq adultes et des 123 jeunes sujets de chaque parcelle gardent leur point sur le triangle du terrain. Les troncs poussent verticalement sur les talus. La caméra principale et chaque rétroviseur choisissent leurs cellules. Les racines du premier plan deviennent des instances des modèles botaniques. À distance, les bouquets simplifiés restent attachés au squelette de leur espèce.
- Les feuillus ont des limbes courbés, avec des épaules arrondies. Le fût des feuillus et des pins se termine à la dernière fourche. Les rameaux de pin atteignent aussi l’extrémité des charpentières. Les conifères portent des aiguilles séparées et leurs étages se chevauchent.
- Les allées suivent le biome traversé. À Marseille, platanes, pins et cyprès répondent à la saison. À Larche, le mélèze conserve ses rosettes vertes en été et perd ses aiguilles en hiver. Son emprise demeure dans la grille des animaux. Les palmiers de l’ovale disposent d’un stipe et de frondes d’âges différents, avec folioles séparées. La réservation circulaire au sol continue à écarter les autres plantations.
- Le nombre d’arbres recensés en Fine sur les dix circuits reste de **15 753 366**. La fenêtre de Route sans fin de la graine 18496 en compte **299 095**. La convention de la 0.2.405 comprend jeunes sujets, dominants, arbres de bord, bosquets et sujets alpins. Le relevé par circuit porte aussi sur les brins, fougères, fleurs et taillis. [Recensement, conditions et empreintes](populations-physique.json).

Les références consultées pour le port du houppier et la ramification hivernale sont la galerie Meshy, un arbre herbeux et une ramure nue. Les modèles du jeu sont générés en JavaScript. [Galerie Meshy](https://www.meshy.ai/fr/tags/tree) · [Arbre feuillu](https://www.turbosquid.com/3d-models/arbre-realiste-herbe-3d-model-2110275) · [Ramure nue](https://www.turbosquid.com/3d-models/bare-tree-3d-2583944).

## Images et physique

Le banc compare les mêmes pieds et les mêmes caméras dans le HTML 0.2.405 et le HTML livré. Il couvre les dix circuits, la Route sans fin et un second sujet à Larche. Les caméras comprennent le vrai cockpit de la F1, un contrechamp et un détail de la ramure. Sur la Route sans fin, le réglage effectif de végétation est Moyen. Au circuit des Longues Ombres, l’allée du même emplacement passe du feuillu au conifère du biome. [36 vues et réglages par sujet](CAPTURES.md) · [Planche comparative](comparaison.jpg).

Le premier essai reproduisait des étages de sapin trop réguliers, des palmes de même port et des aiguilles de mélèze en grands triangles. Le deuxième amaigrissait le mélèze d’été et laissait deux pointes de bois sans aiguilles à Marseille. Les captures suivantes ont guidé le remplissage des rosettes, la correction des fourches et la géométrie des limbes. Les feuillus de moyenne qualité gardent des feuilles assez grandes en gros plan. [Premier essai en jeu](essais/8f26-comparaison.jpg).

La physique reste p61 et la 205 conserve sa génération 205-g2. Sur les onze scènes d’été, les tableaux extraits pour PhysX ont les mêmes empreintes pour le terrain, les objets statiques et les mobiles qu’en 0.2.405. Huit comparaisons supplémentaires couvrent quatre circuits été/hiver, les habitats et la population de la faune. Les 2 447 sujets alpins d’été et les 2 448 d’hiver gardent leurs poses. [Comparaisons saisonnières](physique-locale.json).

## Reproduire

Depuis la racine du dépôt, ces commandes comparent les populations et les empreintes des deux versions. Le rapport des images et celui du banc matériel donnent les commandes de capture et de conduite.

```sh
git show dae62a1:dist/bitume.html > /tmp/bitume-0.2.405.html
node tools/qualification/compter-forets.mjs /tmp/bitume-0.2.405.html high --physique
node tools/qualification/compter-forets.mjs dist/bitume.html high --physique
python3 construire.py
python3 tools/check-ferro-lock.py
```

## Mesures et qualification

Sur le Mac M5 au Grand Huit, les deux plages du p95 des temps d’image sans rétros se recouvrent. Avec rétros, il atteint 43,8–50,0 ms en 0.2.406 contre 28,5–37,2 ms en 0.2.405. Une vue miroir soumet environ 1,39 million de triangles en 0.2.406. Le projet retient le rendu principal de cette version et ouvre un correctif dédié aux miroirs pour la 0.2.407. [Conditions et résultats des huit passages](CAPTURES.md#temps-sur-gpu-matériel).

Le commit `e0f6f5f` et le HTML se reconstruisent à l’identique. Quinze suites ciblées et huit contrôles Python passent sur Mac. Le rejeu p61 reproduit 54 empreintes. Sur GitHub, le départ en WebGPU et trois lots Node passent. Le quatrième échoue sur les Cimes à 150,2 ms pour une limite stricte de 150 ms à froid. Le contrôle final de toute la suite se poursuit sur la 0.2.407. [Qualification GitHub de la 0.2.406](https://github.com/M4D135/bitume/actions/runs/46888181196) · [Données de réception](QUALIFICATION.json).

Le 2 décembre, la lecture publique du jeu a donné l’empreinte `0f0a86d1ae8182975ecf592974ab98431eb86850edccdaff434531a0a822b41b`, celle de la 0.2.401. Ce lot a été poussé sur GitHub.
