# FerroView 0.2.477 — transmission du modèle natif et de la miniature

## Objet

Le 13 décembre 2026, David demande d’adapter l’Accueil à la Fusée du jeu. Claude
précise que son nez et ses deux ailes évoluent encore. Le menu lit toujours
`B.voiture.modele` et `B.voiture.poser` ; il ne possède plus de coque reconstruite.

À la demande de Claude, les modifications déjà préparées de la scène sont
transmises immédiatement avant qu’il reprenne `ferroview-scene.js` et
`ferroview-decor.js` pour les réglages sur GPU Apple Metal. Ce candidat est une
passation de sources, pas une déclaration de conformité des images.

## Modifications

- `ferroview-voiture.js` devient neutre : zéro forme, zéro triangle et aucune
  mutation des couleurs, matériaux, instances ou géométries natives. Les deux
  partitions rouge/blanc de 476 sont supprimées. Les matières de Claude restent
  libres de changer sans correspondance de noms dans le menu.
- Dans `ferroview-scene.js`, la livrée demande une coque claire et des accents
  rouges ; le pilote assis natif reste présent. Les matériaux ne sont pas forcés.
- Le Worker transmet son décor complet à `presentationCircuit(c, ile, decor)`.
  Les racines de la miniature sont choisies parmi les vraies positions du
  circuit, avec proportions XYZ conservées et emprise de chaussée réservée.
- Les contrôles de l’anneau sélectionné de Pause sont précisés et dédupliqués.

Pour les Longues Ombres : 1 123 positions candidates, 417 admissibles, 192 arbres
dessinés / 576 objets / 2 192 448 triangles, contre 87 arbres / 993 453 triangles
auparavant. Budget : 192 arbres et 2,4 millions de triangles botaniques connus.
La hauteur médiane diminue de 0,0403 à 0,0298 unité de maquette, tandis que la
largeur médiane augmente de 0,0274 à 0,0298. Le gain attendu concerne la densité
et la largeur du boisement ; il reste à vérifier en capture. Les sources de
course, le tracé et le relief sont conservés.

Le cadrage de 476 est conservé : Claude le juge bon après ses captures Metal.
Le recul étudié pour l’enveloppe future n’est pas appliqué ; le cadrage appartient
maintenant au même propriétaire que la voiture et les matériaux de présentation.

## Répartition et compatibilité

La passation complète et les crochets de `src/jeu.js` sont dans
`../../PASSATION-CLAUDE.md`. Claude conserve son `rendu.draw` récent et ses options,
avec les deux raccords FerroView de Pause avant/après. Le retrait de Larche fait
sur sa base doit rester à la fusion, y compris dans le Worker et le test de l’île.

Notre prochain lot se limite à UI, CSS, géométrie des rubans et pneus. Il traite
la bande continue d’Accueil, la typographie, les icônes, les lueurs, Actualiser,
la flèche de Pause, le triangle de Retour et le texte Aucune avarie.

## Réception

Tests locaux : 16 géométrie, 4 UI, 8 île/Worker, 10 pneus, 8 décor, 4 véhicule : tous réussis. Les 35 modules FERRO restent identiques. Construction 0.2.477 : 20,085,174 octets, 5,466,069 compressés, SHA-256 `1a7645c6b8c79a96286af89550c5b734cf0c426fd7e9e9a8f4dc8bd41edfdef5`. Deux constructions successives vérifiées identiques à l’octet près.
Le rapport 06 conserve la réception de 476 ; les captures de 476 ne sont pas
attribuées à 477. Claude rapporte cinq captures Metal et les six suites réussies
pour sa fusion expérimentale de 3370180 avec FERRO 0.3.65.

Fidélité stricte toujours non acquise. Les références, leur résolution, leurs
empreintes et le critère de zéro pixel RGB différent ne changent pas. La maquette
adaptée par édition d’image ne constitue pas une capture du runtime.
