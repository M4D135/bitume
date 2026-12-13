# FerroView — raccord avec la Fusée de Claude

## Répartition confirmée le 13 décembre 2026

David a relayé l’état local de Claude : 0.2.480, physique p65, FERRO 0.3.65,
43 couches de matières, retrait de Larche et pilote assis en cours. Ces sources
ne sont pas encore disponibles sur cette branche. Claude assure la fusion dans
son travail ; cette branche reste un lot de menus, sans mise en production.

Après la réception sur GPU Apple Metal, le partage a changé : **Claude possède
désormais aussi `src/ferroview-scene.js` et `src/ferroview-decor.js`**, pour régler
lumière, ciel, forêt, route, couleurs, matériaux et île sur GPU réel. Les derniers
changements locaux déjà préparés dans ces fichiers sont transmis avec 0.2.477.
Après ce commit, aucun nouveau changement n’y sera fait de notre côté.

Notre suite porte sur `src/ferroview-ui.js`, `src/ferroview-ui.css`,
`src/ferroview-geometrie.js`, `src/ferroview-pneus.js` et leurs contrôles : rubans
continus, typographie, icônes, lueurs, bouton Actualiser et éléments parasites.
Claude conserve `src/voiture.js`, `src/cockpit-matieres.js`, `src/ferro/*`,
`src/moteur/*`, la physique et la fusion. `src/jeu.js` n’a pas changé dans 476/477.

## Voiture de l’Accueil

La Fusée du jeu fait autorité. La capture de garage fournie par David décrit une
étape ; elle ne fige pas l’ancien nez ni les pointes de l’aileron arrière.

- Coque `goutte` claire, en une peau et une couleur, inox poli natif.
- Ailes en carbone noir, plaques rouges, pontons arrondis, échappements polis.
- Nez plus bas en biseau droit ; aile avant à deux plans rejoignant les flancs
  du nez, avec dérives triangulaires ; aileron arrière à deux plans entre deux
  grandes plaques presque rectangulaires.
- Gabarit annoncé par Claude : X de −2,28 à 2,34 m, hauteur maximale 1,05 m ;
  roues et voies inchangées. La géométrie finale attend sa validation.

Le candidat suivant 0.2.476 supprime entièrement les deux partitions de coque
de la 0.2.476. `ferroview-voiture.js` devient un passage neutre : aucun sommet,
aucune forme, aucune instance, aucune couleur ni matière ne sont réécrits.
`enregistrer()` ne fait rien ; `compter()` renvoie zéro forme et zéro triangle.
Les nouveaux profils et matériaux de Claude pourront donc passer tels quels.

L’Accueil appelle toujours :

```js
B.voiture.modele({
  couleur: [.90, .91, .92],
  seconde: [.82, .055, .025],
  casque: [.90, .91, .92],
  combinaison: [.84, .075, .025],
  numero: 1,
  pneus: 'slicks'
}, { peintureSRVB: true });
B.voiture.poser(modele, etatVoiture, voiture,
  { detail: 'complet', rouesDetail: 0 });
```

La pose privée est immobile, à `[0, .045, 0]`, cap/tangage/roulis nuls,
braquage `-.05`, avec `pilote.dehors = false` pour garder le pilote assis natif.
Les pigments ci-dessus ne sélectionnent pas une matière. La base locale
FERRO 0.3.57 ne permet donc pas de qualifier à elle seule l’inox et le carbone
de la future 0.3.65.

### Noms de formes nécessaires

**Aucun nom de carrosserie n’est requis par l’adaptateur neutre.** `goutte`, les
ailes, dérives, rétroviseurs et échappements sont laissés à `voiture.modele`.
Le rendu consomme les instances posées `{ shape, p, s, r, mat, color, ... }`.

Les quatre pneus de menu utilisent leurs formes privées `ferroview-pneus.js`,
indépendantes des roues de course. Un ancien chemin de repli, inactif lorsque
ce module est chargé, lit encore :

- `B.voiture.ROUES_FORMES.ar[type][0]` pour `slicks`, `inter`, `pluie`, `neige` ;
- `B.voiture.FORMES['matiere-pneu-ar-' + type + '-' + j + '-0']`, `j` de 0 à 3 ;
- `B.voiture.FORMES['fond-sculpture-ar-' + type + '-4-0']` pour les montes sculptées.

Ce repli accepte l’absence de ces partitions. Il ne justifie pas de conserver
des noms de carrosserie devenus inutiles dans le modèle de Claude.

## Crochets de `src/jeu.js` à garder lors de la fusion

| Emplacement logique | Raccord |
|---|---|
| Démarrage | Opt-in `?menus=ferroview` ; enregistrer les formes avant `FRender.create`, puis installer UI et scène avec le renderer principal. |
| État du menu | `etatFerroview` transmet écran, pages, étape, rotation figée, onglet, circuit, catalogue courant, réglages, conditions, profil, pilote et temps. |
| Boucle des menus | `ferroviewUi.update(etat)` ; `ferroviewScene.frame` seulement si menu opaque, préparation inactive et document visible. Le circuit vient du catalogue courant. |
| Aperçu du circuit | Suspendre l’ancien aperçu 2D seulement après `fvRendu === 'pret'` et en disposition large ; conserver le repli compact. |
| Changement d’écran | `aller()` actualise l’UI ; libérer le décor privé en quittant les écrans de menu compatibles. |
| Préparation / départ | `libererFerroview()` au début de `preparerSeance()` et de `lancer()` restitue atmosphère, nappes, lots et palier du vrai circuit. |
| Pause | Ajouter les volumes avant le `rendu.draw` existant ; confirmer après son retour réussi. |
| Diagnostic | Getter `BITUME_JEU.ferroview`, inactif et compteurs nuls hors opt-in. |

### Conflit de Pause : conserver le `rendu.draw` de Claude

```js
const ferroviewPause = ferroviewScene && ecran === 'pause' &&
  ferroviewScene.frame({
    ...etatFerroview(horlogeReelle * 1000),
    renderer: rendu,
    canvas: indexVue(S) ? $('scene' + (indexVue(S) + 1)) : canvas,
    camera: cam, objets: sortie, mode: 'overlay'
  });

// Conserver ici tous les arguments et options du rendu.draw de Claude.
rendu.draw(cam, sortie, optionsDuRenduDeClaude);

if (ferroviewPause) ferroviewScene.confirmer(rendu, { mode: 'overlay' });
```

Ce fragment décrit les deux raccords, pas une nouvelle variable à introduire.
Ne pas remplacer l’appel complet récent par celui de notre base p64 / FERRO
0.3.57. La confirmation reste après le dessin dans son contexte `try/finally`.

Le Worker de miniature lit uniquement les modules présents dans le HTML.
Le catalogue vient du jeu ; FerroView ne réintroduit pas un circuit retiré par
Claude. Les mentions de modules Larche dans la liste optionnelle ne sont ni
des imports réseau ni une obligation de conserver ces fichiers.
Claude a déjà retiré ces mentions et Larche du contrôle de l’île sur sa base :
**conserver ce retrait à la fusion**, sans rétablir notre liste ancienne.

## Autre ligne 0.2.474

Ne pas fusionner toute `agent/ferroview-menus-20261213` dans ce lot. Son HTML
`750afea572241ceba430617966ebffcd27b7c391` a servi de source à deux reprises
ciblées : caméra de Conditions, triangulation et biseaux avec la compensation
perspective associée. Ces changements sont déjà dans la 0.2.476.
Les correctifs propres à notre ligne — sélection sans propagation aux parents,
Worker de miniature, pneus, contrôles et réception — restent conservés.
Aucun autre élément nécessaire de cette ligne n’a été identifié à reprendre.

## Historique de réception

La 0.2.476 matérialisée est
`33701803544fb7aabc14cdd3d7b6f88a52e0c14a`, issue de la source
`a5228d1882f596581117e21c5547ca83c86cca1b`.
Elle reste une étape de comparaison : son découpage de carrosserie est désormais
dépassé. Les lots 477 puis 478/479 décrits ci-dessous la remplacent ; ne pas
reprendre son ancien découpage rouge et blanc.

Claude a reçu cinq captures et les contrôles sur GPU Apple Metal de la fusion
expérimentale de `3370180` avec FERRO 0.3.65. Les six suites de tests passent.
Son diagnostic : cadrage correct, lumière et matériaux trop sombres. Il reprend
ces réglages sur GPU réel. Ces résultats Mac sont rapportés par Claude, distincts
de la qualification logicielle GitHub.

Les cinq références historiques, leurs empreintes et le comparateur strict
restent intacts. L’aperçu d’Accueil adapté par édition d’image est une maquette,
pas une capture du jeu ni une preuve de conformité. La validation fonctionnelle
et la fidélité visuelle sont rapportées séparément.

## Transmission 477 reçue, suite UI

Le commit HTML `ad70951890b1a8fe97152ce98b75f3974c37d89a` (source `ebee6853`)
est le dernier lot qui modifie notre scène. Il a cinq captures et 85 contrôles
fonctionnels réussis dans le run 49159112204. Claude confirme l’avoir fusionné
localement avec les six suites réussies et les écrans sur Apple Metal.

Claude a repris soleil, forêt, vallée, route et vibreurs en nappes, herbe, île et
caméras Circuit / Conditions. Ses sources ne sont pas encore poussées ; notre
branche ne prétend donc pas contenir ces nouveaux réglages. Le lot 478 n’y touche pas.

Contrat de rendu relayé par Claude :

- le filtre `brightness(1.28) contrast(1.13) saturate(1.04)` est posé sur le
  canvas par sa scène pendant les menus ; aucune règle CSS de notre lot ne
  remplace ni complète ce filtre ;
- les volumes 3D passent par ce filtre, les textes DOM restent indépendants ;
- les couleurs des rubans appartiennent à Claude. Sa mesure de Championnat est
  92/78/68 contre 94/74/61 visé ; notre lot corrige uniquement leurs formes ;
- tout changement ultérieur nécessaire dans la scène lui est demandé ici,
  sans écriture concurrente de notre côté.

## Lot UI reçu en 478, correction DOM 479

Le HTML `e0c7229a6f19e8ea98e21ea1db83e731b418943f` (source `01f46f2`)
a cinq captures et 85 contrôles fonctionnels réussis dans le run 49160822680.
Les formes d’Accueil, commandes et corrections de Pause/Pilotage sont visibles.
Les comparaisons strictes restent refusées. La lecture des images a découvert
trois pictogrammes d’Accueil colorés par l’ancien thème : la 479 ajoute
`color: inherit` à leur parent CSS. Elle reprend aussi les décalages de libellés
mesurés, l’ouverture au-dessus de Solo et le raccord de Pilotage. Les cinq images
de ce correctif sont reçues ; 85 contrôles fonctionnels passent. La lecture
confirme les pictogrammes ivoire, l’ouverture et le raccord fermé. Les cinq
comparaisons strictes restent refusées.

Source 479 : `c1494314c55b95395a89172dfce795ac67d9b92a` ; **commit complet
avec HTML : `8cb630d7bfde91fafeadc6efb70d8c936b6268d8`**. La construction
locale et celle publiée ont le même arbre complet. Run de réception : 49162626893.
Ce commit est reçu pour la fusion du lot d’interface ; il n’est pas déclaré
pixel perfect. Le commit de compte rendu qui suit n’ajoute que des preuves et
ne change aucun octet du jeu. La validation combinée avec le travail local de
Claude sur Metal reste à faire sur cette fusion.

Depuis `ad709518`, seuls `ferroview-ui.js`, `ferroview-ui.css` et le contrôle UI
changent parmi les sources exécutables. Aucun besoin de modification de
`ferroview-scene.js` pour ce lot ; son filtre et les couleurs des volumes restent
à Claude. Reconstruire avec ses versions et conserver son retrait de Larche.
