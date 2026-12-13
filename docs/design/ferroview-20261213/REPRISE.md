# FerroView — reprise du 13 décembre 2026

## Périmètre

Branche exclusivement réservée à cet essai : `agent/ferroview-menus-20261213`.
Activation : `?menus=ferroview`. Aucun changement aux autres branches, aucune fusion
ni mise en production. Les modules FERRO verrouillés, la physique p64 et les
coordonnées des circuits sont conservés. Les PNG de référence restent documentaires.

L'objectif de réception reste l'image complète à 1672 × 941, DPR 1, sans masque,
redimensionnement ni tolérance RGB. **La conformité visuelle n'est pas acquise.**

## Premier essai distant

Le [run 49136487386](https://github.com/M4D135/bitume/actions/runs/49136487386)
porte sur le commit `7765ad1d8ed13a5b2c347abb2243ffd0728abe27`.
L'arbre publié `32c0c2ed94f8282323abf92e160672ac46258ba3` reproduit l'arbre local
préparé. HTML : `fe9736a8d9ed821ebfc454e0cc05c05f7a9fb3640ef3cf23b911a7fabf8fc632`.

- Assemblage reproductible et contrôles de navigation, F1, géométrie et comparateur : réussis.
- Chrome 158, WebGPU SwiftShader, deux soumissions FerroView observées.
- Après le passage de la détection graphique, le jeu signale « Device was destroyed. ».
- Aucune des cinq captures n'a été produite ; le comparateur refuse les entrées absentes.

Cet essai ne permet pas d'attribuer la perte du périphérique au bouton Passer.
Le banc de détection ne détruit pas le GPU : il libère ses propres buffers et sa texture.

## Diagnostic de la présentation

Le commit `9072a1b84d3bfac771807db0771a1fc079778b7e` ajoute au banc l'observation
des demandes de périphérique, notifications `device.lost`, erreurs non capturées et
appels explicites à `GPUDevice.destroy` avec pile. Les méthodes natives gardent leurs
arguments, valeurs de retour et promesses. Les événements sont conservés dans le
rapport et relayés vers le journal avant une éventuelle perte de la page.

Le [run 49137156702](https://github.com/M4D135/bitume/actions/runs/49137156702)
compare le lancement headless initial et la pile `swiftshader-vulkan-blit` en fenêtre
sous Xvfb. Cette seconde pile utilise les arguments déjà employés par la qualification
lumière/bords et une mire indépendante. Les PNG du jeu restent des captures de page
complète, sans copie de texture GPU ni recomposition. Ces essais sont logiciels et ne
qualifient pas un Mac ou une carte graphique matérielle.

Résultats de cette comparaison de configurations :

- Headless : Chrome ne trouve pas de `SharedImageBackingFactory` pour la surface
  WebGPU 1600 × 900, puis le device est perdu. Aucun appel JavaScript à `destroy`
  n'est observé. Une capture du panneau d'erreur est conservée pour diagnostic.
- Fenêtre blit : mire réussie en 9 996 ms, device conservé, aucune erreur WebGPU
  enregistrée. Le titre atteint une soumission FerroView ; le premier clic Solo
  expire pendant l'attente de stabilité de Playwright et la capture diagnostique
  expire aussi. Ce n'est pas encore une preuve qu'une image du menu est présentée.

Le banc conserve désormais la fenêtre blit et attend explicitement la fin des
commandes GPU avant les interactions et captures. Il relève aussi l'état de
visibilité de la fenêtre. Les délais sont bornés ; une attente non terminée reste
un échec et ne produit pas une validation visuelle.

## Île miniature

La sélection de circuit possède désormais un terrain de présentation, des flancs
rocheux, une base métallique, un liseré et une végétation procédurale. La route garde
ses coordonnées et son échelle XYZ commune. Le terrain de l'île est interpolé depuis
les altitudes de cette route : **ce n'est pas une extraction du terrain de course**.

La géométrie supplémentaire du socle compte 2 816 triangles, avec une topologie
constante pour les mises à jour FERRO. Les anneaux des flancs partagent leurs sommets ;
les arêtes du terrain, des roches et de la base sont vérifiées par paires orientées.
Le peuplement est borné à 96 arbres, déterministe, avec racines sur les facettes et
houppiers hors de l'emprise routière. Les sept formes de la miniature sont expédiées
une seule fois lors d'un changement de circuit ; le circuit courant reste en cache.

Contrôles géométriques locaux : 14 réussis. Vérification complémentaire des dix
circuits : budgets constants et coordonnées finies ; aucune hauteur routière modifiée.
Avec les modèles botaniques réels, la miniature présente 295 instances. Ces chiffres
ne constituent ni une mesure de FPS ni une preuve de ressemblance avec la maquette.

## Suite

Examiner les véritables captures, corriger les écarts visibles de cadrage, forme,
typographie, lumière et décor, puis conserver le résultat intégral du comparateur.
Toute image manquante ou différente reste un échec du critère de fidélité.
