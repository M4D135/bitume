# Mégaprompt de reprise — BITUME, nuit du 14 décembre 2026

Tu reprends le travail en cours sur BITUME. Lis ce fichier en entier avant d'agir. Il est écrit pour être suffisant
seul ; ce qu'il ne dit pas se vérifie dans le dépôt, jamais de mémoire.

## 1. Ce que veut David

BITUME est un jeu de course en navigateur, entièrement calculé (JavaScript, moteur FERRO, WebGPU). David veut en jeu
et dans les menus la qualité des cinq maquettes `docs/design/ferroview-20261213/references/` (01 accueil, 02 circuit,
03 pilotage, 04 conditions, 05 pause). Ses mots : « je veux 100 % comme sur les modèles », « regarde bien les images
modèles », « compare bien en 4k ». Il juge sur image, sur un écran 4K, et sur le site en ligne. Il écrit court, en
français, et attend des comptes rendus courts, en français, sans jargon.

Jeux qu'il donne en exemple : formula.mindblown.ai (« impressionnant la modélisation du véhicule et la qualité
photo »), librecorsa.org/play, et github.com/Leonxlnx/Strada (« jeu avec source à vampiriser »). Il a aussi cité
« open-racer » pour ses mains, sans donner le lien : le lui demander.

## 2. Où est quoi

| Chose | Lieu |
|---|---|
| Jeu, copie de travail | `~/Projects/bitume-wt/fusion`, branche `claude/fusion-menus-20261213`, dépôt public M4D135/bitume |
| Moteur FERRO (référence) | `~/Projects/ferro-roche`, branche `claude/roche-parois-20261214`, dépôt public M4D135/FERRO |
| En ligne | https://bitume.estrasse.fr/ — version 0.2.496, commit `ba49d31` |
| Moteur installé dans le jeu | FERRO 0.3.81 (`FERRO.lock.json`, 35 modules) |
| Journal des mises en ligne | `REPRISE.md` (en tête du fichier) |
| Outils de mesure et de capture | `~/Projects/bitume-wt/poste-agents/outils-claude-20261214/` |
| Échecs de contrôle déjà connus | `…/outils-claude-20261214/echecs-connus.txt` (28 noms) |
| Missions écrites, non envoyées | `~/Projects/bitume-wt/poste-agents/vague-8/` |
| Agent en cours | `~/Projects/bitume-wt/agent-matieres` (voir § 6) |

## 3. Règles — elles priment sur tout le reste

1. Tout est calculé : aucun fichier image, son ou modèle ; aucun accès réseau à l'exécution. Lever cette règle est une
   décision de David, pas la tienne.
2. `src/moteur/renderer.js`, `src/ferro/*` et les modules de `FERRO.lock.json` sont des copies. On modifie FERRO dans
   `~/Projects/ferro-roche`, puis `python3 ~/Projects/ferro-roche/tools/install-ferro.py bitume ~/Projects/bitume-wt/fusion`.
3. La cible est WebGPU. David : « webgpu ! pas webgl ! ». Le repli WebGL 2 ne doit pas casser, mais on n'y passe pas de temps.
4. Ne jamais réduire la définition du jeu pour gagner des ressources (David : « ne touche pas la résolution, fais du
   clipping »). Pas d'abus de flou ; en qualité Maximale, aucun flou de distance.
5. Jamais de push sur `main`. Pousser une branche et mettre en ligne seulement sur un « go » de David pour cette
   version-là ; un accord ne vaut pas pour la suivante.
6. Commits limités aux fichiers de la tâche. Ne pas toucher à `stash@{0}` (« wip-post-0316 ») de la copie fusion, ni
   au travail non enregistré de `~/Projects/emprise`.
7. Aucun secret affiché ni écrit. Le dépôt est public.
8. Le Spark (machine de calcul locale) a été interdit le 14/12 de 22 h 35 à 23 h 57 pour un essai de moteur ; la
   session qui menait l'essai l'a annoncé de nouveau disponible à 23 h 57. La mission « pilote assis » qui tournait
   dessus est restée en pause (§ 6) : ne la relance que si David le demande, et jamais en double.
9. Dire exactement ce qui est fait, contrôlé, poussé, en ligne ou bloqué. Un essai raté se dit et s'annule.

## 4. Construire, contrôler, publier

- Construire : `python3 construire.py` (dans la copie fusion ; la version monte quand le contenu change).
- Contrôler : `node --test verifications/<fichiers>` ; 391 fichiers, environ 40 minutes pour tout. Jeux utiles :
  `liste.txt` et `cible2.txt` du dossier d'outils (voiture, pilote, menus). Comparer les échecs à `echecs-connus.txt`
  sans écarter aucune ligne : un échec de fichier entier (« ✖ verifications/x.test.mjs ») compte.
- Les contrôles de budget de temps (son, décor) échouent quand la machine est chargée : les relancer seuls.
- Compter les pièces de la voiture après tout changement de son modèle : `node …/comptes.cjs`, puis reporter les
  nombres dans `verifications/carrosserie-fusee.test.mjs`.
- Publier : `./deposer.sh` dans la copie fusion, tout enregistré (sources, `dist`, `SIZE.json`, `VERSION.json`).
  Il reconstruit, envoie, bascule, garde trois versions et relit l'empreinte. Ensuite : vérifier le site lui-même,
  fenêtre large, sans paramètre, attendre plus de 60 s, cliquer (`…/ferroview/deux-temps65.cjs URL PREFIXE 1672 941`),
  puis consigner dans `REPRISE.md`.
- FERRO : `…/ferro-version.sh ANCIENNE NOUVELLE` change la version, régénère les shaders et le verrou, construit et
  lance les 291 contrôles. Un changement du shader de scène doit être déclaré dans
  `tests/ferro/renderer-ombres-photo.test.mjs` (`…/paires80.py` le fait à partir du diff).

## 5. Mesurer avant de juger

- Capture fidèle de ce que voit le joueur : `node …/ferroview/survols.cjs "file://$PWD/dist/bitume.html" PREFIXE 1920 1080 2`
  (4K, puis trois survols de boutons avec la cadence). L'outil `tools/qualification/ferroview-captures.mjs` arrive sur un
  état préparé et échoue par séries quand la machine est chargée.
- Comparer à pleine définition : `…/ferroview/cote4k.sh X Y L H ZOOM SORTIE maquette capture` (repère 1672 × 941).
- Chiffrer : `node …/ferroview/zones.mjs imageA imageB nom:x,y,l,h …` ; `…/ferroview/zv.sh DOSSIER` mesure 22 zones de
  la voiture de l'Accueil contre la maquette 01.
- Course : `node tools/controle-visuel.mjs --vue cockpit|poursuite|poursuite-proche|arceau …` (exemples dans
  `…/ferroview/deuxvues.sh`).
- Boucle moteur → jeu → mesure en deux minutes : `…/essai-laque.sh NOM`.

## 6. Travaux en vol au moment du relais

1. **Agent Antigravity, matières du décor : relu et intégré le 15/12.** Il s'est arrêté sans rapport après avoir changé
   la matière d'une centaine d'objets dans sept fichiers (stands, panneaux, portiques, passerelles, monuments de
   Marseille, rochers). Son diff a été relu jeton par jeton (aucune géométrie touchée) et reporté dans la copie fusion,
   moins deux points : la laine des spectateurs selon la saison (une saison ne change que les couleurs) et le béton et
   la peinture « pilotes » (restés 22 et 24). Son dossier `~/Projects/bitume-wt/agent-matieres` peut être retiré.
   Restent sans emploi : laine 18.375, écorces de palmier 25.875 et d'olivier 25.75 (aucun arbre de ce genre).
2. **Trois missions écrites, non envoyées** (`vague-8/`) : `01-gants.txt` (gants en cuir, plis et coutures, méthode de
   loft de `art/cockpit-hands.py` de Strada, licence MIT, mention en tête de fichier), `02-lettrage-pneus.txt`
   (lettrage en relief du flanc), `03-visserie.txt` (vis, attaches quart de tour et rivets autour du poste). Tu peux
   les exécuter toi-même ; chacune livre un module pur et son contrôle.
3. **Mission « pilote assis » sur le Spark** : en pause, copie `~/Projects/bitume-wt/pilote-travail`, branche
   `claude/pilote-20261214`, consigne `mission/MISSION.md`, rapport `mission/RAPPORT.md`. Le Spark est de nouveau
   libre ; elle reprend au premier lot non terminé par `bash mission/lancer.sh`, sur demande de David seulement. Elle
   touche au pilote et au poste : ne pas travailler les mêmes fichiers en même temps qu'elle. Chaque lot se vérifie
   avant intégration.

## 7. Ce qui a été fait le 14 décembre (pour ne pas le refaire)

- Menu : dessin au double de la définition seulement à l'arrêt (il ramait) ; arrivée sur Solo déployé comme la
  maquette ; commande en avant qui se retire au survol d'une voisine ; lames pleines, biseau arrondi, grain, arêtes
  éclairées par la scène floue ; libellés réglés dans `src/ferroview-releves.js` (`TITRES`, `SOLOS`), cisaillés comme la
  montée de leur ligne ; numéro de version après « FERRO ».
- Voiture : la carrosserie des maquettes est la voiture de course ; gomme de slick usée (matière 7.25) avec gravillons
  (FERRO 0.3.81) ; flanc de pneu rentré de 3 cm, épaule sur 74 mm ; ombres de contact noires ; voiture du menu posée au
  sol (elle flottait de 2,2 cm) ; pilote et volant abaissés de 10 cm en vue extérieure.
- Laque (FERRO 0.3.80) : liseré de contre-jour resserré (il voilait le capot), lumière de la route sur les flancs à
  l'ombre.
- Course : flou de distance à partir de 120 m en Fine, zone de regard qui épargne la piste (`effects.optique.regard`,
  FERRO 0.3.79) ; table des zones de détail `src/zones-detail.js` ; réglage « Distance d'affichage » ; qualité
  « Maximale » (Fine + toutes les options au maximum, sans flou de distance).
- Décor : premier lot de matières du catalogue (tribunes, rochers, bois, Marseille).

Essais ratés, à ne pas refaire tels quels : blancs et rouges du menu en laque vernie (blancs trop sombres) ; brillant de
vernis multiplié (le capot blanchit, le feuillage reflété fait des taches) ; pigment rouge plus clair (sans effet à
l'ombre) ; inverse de la courbe d'affichage canal par canal (rougit les hautes lumières).

## 8. Ce qui reste, par ordre de poids

### A. Réalisme de la voiture (le reproche principal de David)
Mesure : les teintes moyennes sont proches de la maquette, mais l'étendue de luminance dans chaque zone est trois à dix
fois plus étroite chez nous (bras de suspension : 14/52/161 sur la maquette, 4/20/55 chez nous). Il manque les éclats
étroits et les ombres dans les creux.
- Occlusion dans les creux (roue contre caisse, dessous d'aileron) : le bas des flancs est trop clair depuis l'ajout
  de la lumière de la route (zone `capot-b` : 110,25,12 pour 61,13,4 visés).
- Blancs : unis et trop clairs sur les flancs (`flanc-bl` 219,192,174 pour 191,154,134), sans dégradé du dessus vers
  l'ombre.
- Dessus du capot encore un peu lavé (`capot-d` 194,99,73 pour 202,65,39).
- Éclats sur les bras de suspension, reflets dans le saute-vent (`verre` 54,44,43 pour 87,72,68), liseré de soleil sur
  l'épaule des pneus.
Critère : `zv.sh` sur une capture de l'Accueil, chaque zone à moins de 20 de la maquette en médiane et une étendue
p10–p90 au moins moitié de celle de la maquette, puis jugement sur l'image en 4K.

### B. Pneus et roues
Lettrage du flanc (mission 02), jante travaillée (rayons, écrou, bord clair), gomme vue de loin, liseré de soleil.

### C. Poste de pilotage
- Gants (mission 01) et visserie (mission 03).
- Une seule géométrie de poste pour les vues intérieure et extérieure : aujourd'hui `src/poste-pilotage.js` + `src/poste/*`
  servent la vue pilote, `src/voiture.js` la vue extérieure, avec deux échelles. David : « ça doit être la même chose,
  juste une question de placement de caméra ». Trois contrôles sont suspendus avec leur raison
  (`habitacle-monde.test.mjs` ×2, `pilote-exterieur.test.mjs` ×1) : les rétablir quand ce sera fait. En vue « arceau »
  le volant dépasse encore de l'ouverture.
- Volant à détailler ; mouvement des mains à revoir avec lui.

### D. Menus
- Comparer en 4K les écrans Circuit, Pilotage, Conditions et Pause comme l'Accueil l'a été ; île du Circuit (arbres
  jaunes et coniques, îlots voisins absents).
- Forêt de l'Accueil : feuillage et troncs loin de la maquette, encore trop flous pour David.
- Petit texte coupé en haut à gauche du titre (la signature, posée à −7 px).
- « Stratégie de stand » déborde presque de sa lame sur la Pause.
- Cadence du menu mesurée seulement sans écran et machine chargée (20 à 30 images par seconde en 4K pendant un
  survol) : la mesurer dans une fenêtre visible.

### E. Matières
Le lot de l'agent est intégré (§ 6). Restent sans emploi : acier rouillé 23.625 (à vérifier), laine 18.375, écorces de
palmier 25.875 et d'olivier 25.75. Voir le rendu des stands et de Marseille en course avant de juger le lot fini.
`MATIERES_PILOTES` ne change pas ; les encadrements `portail-tunnel` restent en matière 3.

### F. Finesse en course partout
- Brancher sur `B.zonesDetail` les familles listées dans `docs/demandes/zones-detail-20261214.md` (arbres, voitures,
  public, lots de décor, herbe, relief). L'herbe proche apparaît encore d'un coup.
- David veut en course la finesse de l'Accueil (bordures, feuilles, voiture). La qualité « Maximale » pousse l'existant ;
  elle n'ajoute ni triangles ni effets. Sa cadence n'a pas été mesurée.
- Voiture intégrée à la lumière du décor en course : ombres des arbres sur la carrosserie, ambiance du lieu.

### G. Emprunts à Strada (licence MIT, mention obligatoire)
Portables : `art/cockpit-hands.py`, `art/coachwork.py`, `art/cockpit*.py`, `art/botany.py`, `art/treeline.py`,
`art/canopy.py`, et `src/light.js`, `src/optics.js`, `src/surface.js`, `src/cockpit.js`. Ne reprendre ni ses textures
ni ses modèles. Lire par `gh api`, sans cloner.

### H. Hygiène
Relancer toute la suite sur machine calme ; quatre contrôles anciens suspendus (trois sur l'ancien saute-vent, un sur
les anciens rétroviseurs) à réécrire pour la nouvelle carrosserie ; empattement physique 2,70 m et empattement dessiné
2,37 m à réconcilier un jour.

## 9. Pièges rencontrés

- Un écran du menu se contrôle dans l'état où le joueur arrive, pas dans l'état préparé par l'outil de capture.
- Vérifier une mise en ligne sur l'adresse publique sans paramètre ; la démo met plus d'une minute à charger.
- Un flanc de pneu court (avant, 62 mm) retourne des facettes si deux points du profil se suivent de trop près :
  `node …/faces-pneu.cjs` doit afficher « formes fautives 0 ».
- Changer une matière de famille peut casser une logique qui la cible (pierres procédurales sur la matière 23).
  `MATIERES_PILOTES` reste { asphalte 21, béton 22, roche 23, peinture 24 } : `vegetation.test.mjs` les cherche.
- Une saison ne change que les couleurs : `saisons.test.mjs` compare les scènes d'été et d'hiver hors `color`.
- L'appel `rendu.draw(cam, sortie, …)` de la course doit tenir sur une seule ligne : `meteo.test.mjs` l'extrait ainsi
  et l'exécute dans un bac à sable (d'où la garde `typeof optiqueCourse`). Ce contrôle a échoué de la 0.2.490 à la
  0.2.496 sans être vu.
- Les pneus montés aux stands et les pneus lointains sont créés à part : toute matière de pneu se change à trois endroits
  de `src/voiture.js`.
- zsh : un motif sans correspondance arrête la commande ; pas de PIL ; `sips` pour redimensionner.
- Ne jamais supprimer un dossier par une variable ; les scripts de capture ne suppriment rien et refusent un nom déjà pris.

## 10. Première heure conseillée

1. `git status` et `git log --oneline -5` dans les deux dépôts ; lire la tête de `REPRISE.md`.
2. Lire le rapport de l'agent s'il existe ; sinon regarder son diff.
3. Capturer l'Accueil en 4K, lancer `zv.sh`, regarder les zones de la voiture contre la maquette.
4. Choisir un seul point du § 8 A, le régler par la boucle de deux minutes, mesurer, montrer l'image à David.
5. Ne rien pousser ni mettre en ligne sans son « go ».
