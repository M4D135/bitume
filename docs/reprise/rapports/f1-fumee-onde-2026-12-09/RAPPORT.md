# Lot F1 — fumée des pneus sans boules ; anneau de l'onde de choc — 9 décembre 2026

Branche `agent/f1-fumee-onde-20261209`, base `56c2d0f1` (runtime 0.2.451 en production).
Agent parallèle, lot borné : `src/traces.js`, `src/feu-moteur.js`, les suites `traces*` / `feu-moteur*`,
ce dossier de rapports. Le reste du dépôt était en lecture seule.

## Ce qui a été fait

### 1. Fumée des pneus (et projections) sans aspect de boules — `src/traces.js`

David, 28/11 : « ces ronds de fumées c'est nase ça fait vieille 3D ». Ligne F1 de la grande liste :
« Fumée des pneus sans boules ». Ce qui restait de « boule » : chaque bouffée était une sphère lisse du
moteur, à pose presque fixe (même croissance, même aplatissement, même opacité pour toutes), et la passe
  les alignait en une chaîne de cercles répétés le long du sillage.

- La réserve des bouffées (`fumees`, 48 objets, ceux des roues qui glissent, de la poussière dans l'herbe
  et de la fumée de casse) passe de la forme `sphere` à la forme `foliage` du moteur : un grumeau
  irrégulier (anneaux radiaux modulés), que la matière fumée de FERRO déchire déjà par son bruit animé.
  Aucune sphère lisse posée d'avance, aucun cercle répété.
- Chaque bouffée tire désormais sept nombres au lieu de quatre et garde sa morphologie à elle :
  couche de naissance (celle qui rase le sol, s'étale en largeur et vit peu — 45 % ; celle qui monte et
  fait le panache), rouleau propre autour de l'axe du sillage, écart de cap propre, hauteurs de départ et
  de fin, gonflement (`renfle`) et dissipation (`pale`) propres. Au dessin, le rouleau tourne lentement
  (`roulis × (.35 + .65 t)`) : la pose n'est jamais fixe, deux bouffées voisines ne se ressemblent pas.
- Budgets conservés : 48 bouffées, 48 étincelles, 512 bandes, 320 voiles, 384 filets, 256 bouffées moteur.
  Rien n'alloue par image ni par trentième de seconde (les champs nouveaux existent dès la création, dans
  leur représentation définitive).
- La fumée du moteur (`fumeesMoteur`) et les gerbes d'eau (`embruns`, `filets`) ne sont pas touchées :
  déjà reprises (0.2.358 / 0.2.400) et hors périmètre de la ligne F1.

### 2. Anneau de l'onde de choc des grosses explosions — `src/feu-moteur.js`

Note X3 : « L'anneau net de l'onde de choc FERRO autour de la boule de feu est noté pour F1 » ; ligne F1 :
« anneau de l'onde de choc des explosions (FERRO) ». FERRO (`src/ferro/effects.js`, verrouillé) ne dessinait
qu'un anneau face à la caméra, éphémère (0,48 s), et rien au sol.

- Deux anneaux par explosion, objets du moteur (forme `ring` à `innerRatio`, matière d'anneau du moteur) :
  - l'anneau du sol : aplati à 5 cm au-dessus de la piste (`e.sol`, la hauteur de la voiture au saut), il
      se dilate vite puis ralentit (`rayon × (.25 + 3 (1 − e^(−3,4 âge)))`), s'amincit (`innerRatio`
      .80 → .96) et fondu en 0,95 s ; teinte de poussière éclairée par la boule de feu ;
  - l'anneau de l'air : face à l'œil autour de la boule de feu, il se dilate en 0,6 s (`rayon × (.2 + 2 u^,75)`),
      s'amincit et fondu plus vite ; teinte chaude, légèrement émissive.
- Chaque anneau est une fonction pure de l'âge, du rayon et de la graine de l'explosion (un tirage par
  explosion écarte légèrement durée et rayon) : à pas et graine égaux, la même séquence.
- Aucun solide PhysX ajouté ; rien n'alloue par image : deux objets par explosion possible, préparés une
  fois dans `creer()` ; `pousserAnneaux` ne travaille que sur des objets existants.
- Branchement : `dessinerExplosions` (déjà appelé par `src/jeu.js` à chaque image, et `exploser` déjà
  appelé aux deux endroits où le jeu pose des explosions) pousse les anneaux puis les objets FERRO.
  **Aucun hookie nouveau dans `src/jeu.js` n'est nécessaire.**
- `src/onde-choc.js` n'a pas été créé : `construire.py` est en lecture seule pour ce lot et sa liste
  `MODULES` est statique ; un module hors de cette liste ne serait pas dans la page. Le code est donc
  dans `src/feu-moteur.js`, déjà dans `MODULES`. Si un jour l'onde de choc doit aussi suivre le relief
  (anneau du sol plaqué sur une pente), il faudra au moteur une nappe déformée par le terrain — capacité
  inexistante aujourd'hui ; à décrire côté FERRO, pas faite ici.

## Preuves

Suites ciblées (Node 24.18.0), toutes vertes après modifications :

| Suite | Résultat |
|---|---|
| `verifications/traces.test.mjs` | 24 → 25 tests passés (dont le nouveau contrôle F1 ci-dessous) |
| `verifications/feu-moteur.test.mjs` | 21 contrôles passés (dont le nouvel anneau) |
| `verifications/feu-moteur-f1.test.mjs` | ok |
| `verifications/effets-allocation.test.mjs` | 3 tests passés (aucune allocation par image) |
| `verifications/pieces.test.mjs` | 21 ok, 0 échec |
| `verifications/crash.test.mjs` | 0 échec |
| `verifications/lieux-traces.test.mjs` | 6 vérifications |
| `verifications/mecaniciens-en-feu.test.mjs` | 8 pass, 0 fail |
| `verifications/pilote-en-feu.test.mjs` | 8 pass, 0 fail |
| `verifications/rivaux-en-feu.test.mjs` | 5 pass, 0 fail |
| `verifications/chargement.test.mjs` | 10 contrôles |

Nouveaux contrôles :

- « F1 : pas deux cercles identiques — bouffées distinctes et images qui évoluent » (`traces.test.mjs`) :
  sur une séquence d'images (la passe rendue à .25 s puis à .35 s), aucune bouffée deux fois identique
  dans une image, aucune bouffée figée d'une image à l'autre (position, taille, angles, opacité comparées
  objet par objet), rouleaux et hauteurs distincts, et même graine → même séquence rendue.
- « anneau de l'onde de choc : net au sol et dans l'air, il se dilate et s'efface en fondant »
  (`feu-moteur.test.mjs`) : deux anneaux (sol plat à `e.sol + .05`, air face à l'œil), dilatation et
  fondu vérifiés entre 0,2 s et 0,35 s, effacement avant la fin de l'explosion, objets réutilisés,
  même graine → mêmes anneaux, graine voisine → anneaux différents.

Oracles mis à jour, avec la même pratique que 0.2.358 (relevés sur ce code, rejouabilité prouvée à
graine et pas égaux par la double scène du test) :

- naissance `fumees` : la bouffée tire sept nombres (au lieu de quatre) et naît dans la couche montante
  pour la graine 7 ; valeurs relevées par une réécriture indépendante de mulberry32 en Python
  (`/tmp/opencode/oracle-fumer.py`, hors dépôt), d'abord contrôlée sur les anciens attendus
  (vie 1.1309791287872941, suivant 1741702388, vx 3.763052212446928) puis reliée aux formules nouvelles ;
- suite des tirages après la scène de 12 s et comptes `compter` (brume 229, filets 135) : la graine de la
  scène finit ailleurs parce que la fumée des pneus tire autrement ; les mêmes comparaisons fx/relu du
  test prouvent la rejouabilité.

## Captures

`tools/` étant en lecture seule, les captures viennent d'un script jetable (`/tmp/opencode/capture-f1.mjs`,
même principe que `tools/banc-navigateur.mjs` : Chrome headless + DevTools, aucune dépendance), lancé sur
deux constructions gardées de côté : la base (`dist/bitume.html` de `56c2d0f1`, sha256 `af2110f0…`,
identique à la page en production) et le lot (0.2.452 locale, sha256 `d5e59186ae4ee0f9`). Même graine
(17017), même circuit, même caméra, même graine d'effets (777) et même correctif de capture (bouffées
maintenues en vie le temps de la prise de vue) dans les deux runs ; habillage télé caché (même avant et
après). Aucun artefact de build n'est commité (`VERSION.json`, `SIZE.json`, `dist/` restaurés avant commit).

- `avant-onde-tot.png` / `apres-onde-tot.png` (et `-tard`) : boule de feu FERRO à l'abscisse 521 m du
  circuit, caméra à 9 m, 3 m de côté, 9 m de haut. Avant : la boule de feu et l'anneau billboard FERRO
  (l'arc face à la caméra), le sol propre. Après : l'anneau du sol en plus, qui se dilate sur la chaussée
  autour de la boule de feu, avec son fondu ; l'anneau de l'air complète la couronne.
- `avant-fumee.png` / `apres-fumee.png` : trace de glisse synthétique (voiture de capture, quatre roues à
  pleine glisse, 60 mises à jour) vue de 1,5 m. **Limite assumée** : sous SwiftShader en qualité moyenne,
  la trace rend faiblement et surtout au loin ; un A/B à pose égale (`ab-sphere.png` / `ab-foliage.png`,
  même run forcé en sphère puis en grumeau) rend exactement la même image : le changement de forme ne
  casse ni ne sauve le rendu dans cette configuration de capture, et la preuve du changement de forme
  reste dans les suites Node (géométrie, morphologies, séquence d'images). Le résidu de la trace visible
  au loin rend dans les deux formes : la passe transparente du moteur dessine bien le grumeau `foliage`.
- Limites des captures : rendu logiciel (aucun FPS ni aspect matériel revendiqué), qualité moyenne,
  l'âge des anneaux au moment de la prise dépend de la charge de la machine (quelques dixièmes de seconde
  d'écart entre les runs) ; le sol de l'anneau est aplati à la hauteur de l'explosion, il ne plaque pas
  sur une pente.

## Limites et à qualifier sur Mac

- L'aspect de la fumée des pneus en jeu (densité du panache, lisibilité des couches à 20-40 m) doit être
  jugé sur une vraie carte : les captures Spark montrent peu de chose à cette distance et sous SwiftShader.
- L'anneau du sol ne suit pas le relief (aplati à la hauteur de l'explosion) ; sur une pente raide il
  pourra traverser le sol ou flotter : à revoir avec une nappe moteur si l'on juge le défaut gênant.
- L'anneau billboard de FERRO reste (module verrouillé) : l'anneau du lot se superpose à lui sans le
  remplacer ; si l'ensemble « ronds » gêne David, la retouche appartient à FERRO canonique.
- Les projections de boue et de neige hors `src/traces.js` (si elles existent dans un module en lecture
  seule de ce lot) ne sont pas couvertes ; dans `traces.js`, la poussière d'herbe et la fumée de casse
  passent par la même passe et bénéficient donc du grumeau.

## Hooooks nécessaires dans `src/jeu.js`

Aucun. Les deux effets vivent dans les appels existants (`B.feuMoteur.exploser`, `B.feuMoteur.dessinerExplosions`,
`B.traces.pas`, `B.traces.dessiner`). Rien à brancher côté coque.