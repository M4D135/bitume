# Calcul du relief par rangée

Le 30 novembre 2026, la qualification Linux de Bitume a écarté le prototype WebAssembly pour la publication. La version 0.2.400 conserve son calcul JavaScript et sa construction progressive. Le prototype et le code C restent dans cet espace de recherche.

## Protocole et résultat

Le prototype parcourt les échantillons d’axe dans leur ordre historique, calcule les altitudes par rangée et les coordonnées des pigments par tuile. Le module compilé est partagé. Chaque index construit sa propre instance et sa propre mémoire. Les appels courts restent compatibles avec les arrêts entre rangées de la 0.2.400. Le test n’a modifié ni le seuil de 150 ms ni la quantité de décor produite.

| Machine et parcours | Mesures par variante | Témoin médian | Candidat médian |
| --- | ---: | ---: | ---: |
| degun-PC Linux, Val-Brûlé de référence, témoin JavaScript « full » | 16 | 99,18 ms | 92,05 ms |
| degun-PC Linux, Val-Brûlé, hiver cinéma, qualité moyenne, témoin « full » | 6 | 189,6 ms | 174,1 ms |
| Premier runner GitHub, témoin 0.2.399 | 10 | 128,64 ms | 127,92 ms |
| Runner GitHub le plus lent, témoin 0.2.399 | 10 | 171,70 ms | 172,42 ms |
| Troisième runner GitHub, témoin 0.2.399 | 10 | 112,17 ms | 111,43 ms |

Sur le runner le plus lent, les dix constructions candidates dépassent le budget. La pointe de l’étape progressive du candidat atteint 24,79 ms. Le banc GitHub comparait les octets de la 0.2.399 au prototype sur les tranches de la 0.2.400. Les trois chiffres ne mesurent donc pas isolément l’effet du module sur ce matériel.

Les temps à froid englobent la compilation initiale, l’instanciation, la copie des coordonnées vers la mémoire du module et le calcul du décor. Le banc n’a pas chronométré séparément la compilation. Les lots Linux avaient produit un résultat plus favorable pour les changements JavaScript seuls. Un programme de calcul plus rapide sur le PC de bureau ne suffit pas à compenser les coûts du premier chargement sur les autres machines.

## Reproductibilité et fidélité

La comparaison sur les dix circuits en été et en hiver produit vingt empreintes identiques, sommets, normales, matériaux, triangles, surfaces physiques, arbres, objets et altitudes échantillonnées compris. Les deux fenêtres de la Route sans fin, au départ et après 1 000 m, gardent également leur empreinte. Les tests du prototype utilisent une scène fixe par processus Node neuf.

- Les relevés bruts Linux sont conservés dans `../compare17.jsonl` et `../compare18.jsonl`.
- Les empreintes du catalogue sont dans `../production-temoin.txt` et `../production-continuDest.txt`. Le SHA-256 commun de ces deux fichiers est `f58953ca5b52851778af7742aacaa39e3bb5582144f1301df4da00315e41baba`.
- Le candidat soumis au banc GitHub est `decor.js`, SHA-256 `9c66e6130d94f5b38174ec879df0131e9b4d9202bd79a1c504cc5dc5374f264d`. La copie mise en forme avec sa source et sa recette se trouve dans `lot/`. La qualification EPYC a interrompu cette voie avant une qualification spécifique des erreurs de navigateur ou de mémoire.
- La recette `lot/prototypes/calcul/decor/construire.py` vérifie les 4 319 octets du noyau contre leur représentation dans `lot/src/decor.js`. Clang et LLD 23.1.2 produisent le SHA-256 `b13afd3bf6b4ab25e4f2baf9a7870cebc271ca5ed011fa96617923bfb9d6bba2`.
