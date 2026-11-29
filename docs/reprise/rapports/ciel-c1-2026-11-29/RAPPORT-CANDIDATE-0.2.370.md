# C1 — candidate 0.2.370 : cadrage du soleil, de la lune et profondeur des ombres

Date : 29 novembre 2026. Référence : `d45f7e3782911bcfcfeaedcecdc9de305f842b03`, jeu 0.2.369.

**Statut : candidate poussée sur `candidat-c1-0.2.370`, qualification encore ouverte.**
La reprise ajoute **36 paires à profils complets égaux**, 72 pages natives lues et 72 toiles contrôlées :
18 soleils et 18 lunes entiers après dans les deux vues des neuf témoins. Cimes reçu à 2930 m.
Le crénelage Ovale reste plus visible ; son film après est recevable mais la paire est rejetée
(trou avant de 1547 ms), coucher sauté. Cadence du Mac distant négative avant/après, Mac de David
et stabilité temporelle non qualifiés. `main` reste en 0.2.369 ; aucun déploiement.

[Réception finale de la reprise, preuves exactes et limites](RECEPTION-FINALE-C1-0.2.370.md).
Les 237 paires historiques, pilote et quatre paires 205 ci-dessous restent conservés avec leurs réserves.

## État des contrôles

| Contrôle | Résultat à la rédaction |
|---|---|
| Nouveaux contrôles C1 dans Node | **8 réussites** |
| Suite complète de référence, Linux / Node 24 | **272 fichiers : 223 réussites, 49 échecs**, dont un échec de seuil de temps |
| Suite complète candidate 0.2.370, Linux / Node 24 | **273 fichiers : 223 réussites, 50 échecs**, dont deux seuils de temps |
| Captures comparables avant/après sur les neuf parcours | 36 nouvelles paires strictes à profils complets égaux ; archives 54 principales +171 complémentaires +12 Route conservées |
| Disque, halo, teinte, lune et nuages effectivement visibles | 18 soleils et 18 lunes entiers aux nouveaux témoins ; anciennes occultations, 205 et partage non requalifiés |
| Crénelage et continuité des ombres en image | Marches Ovale accentuées à profil égal ; paire vidéo rejetée, stabilité temporelle non reçue |
| Banc réel sur Mac distant | **18 mesures valides, 9 paires comparables ; 0/9 circuits aux seuils avant comme après** |
| 60 images/s sur le Mac de David, Chrome / WebGPU / Metal-3 | **Non mesurées dans cette session** |

Les calculs de ce rapport ont été exécutés sous **Linux, Node v24.22.3**. Ils ne mesurent pas le rendu WebGPU.
Les « 47 échecs connus » du prompt de reprise ne sont pas le résultat de la suite de référence exécutée sur cette
machine : la référence Linux a donné 49 échecs. Les **48 échecs fonctionnels sont communs**, sans contrôle en
échec ajouté ni retiré. Le nouveau test du ciel passe. Le delta brut est `nappes-decor`, seuil chronométrique
de 150 ms : ce test et `decor-allocation` sont identiques octet pour octet. Douze relances séquentielles donnent
1 réussite/5 échecs sur la référence et 3 réussites/3 échecs sur la candidate. Les résultats du premier passage
sont conservés ; aucun seuil ni test existant n’a été modifié.

[Résultats complets avant/après](SUITE-0.2.369-0.2.370-LINUX.json) : codes de sortie, contrôles précis, durées et
relances. `son.test.mjs` se termine par « 28 vérifications réussies » malgré deux contrôles en échec et un code
de sortie 1 ; compter seulement `tail -1` masque cet échec. Sur le premier cas de `decor-identite` déjà rouge,
seules les deux références à `sunDirection` changent ; les autres champs du décor gardent leur empreinte.

Preuves structurées : [PREUVES-GEOMETRIQUES-0.2.370.json](PREUVES-GEOMETRIQUES-0.2.370.json). Ce fichier contient
les angles, vecteurs, 25 poses témoins, projections, bornes du cycle, directions de Route sans fin et empreintes
SHA-256 des quatre sources runtime modifiées. Il ne contient aucun chemin absolu.

## Réception Mac — état courant

La [dernière réception](RECEPTION-FINALE-C1-0.2.370.md) complète les archives ci-dessous avec 36 paires strictes, le diagnostic de pose float32, dix tests d’outils et deux films natifs dont la paire reste rejetée.

Les résultats plus récents sont centralisés dans la [réception Mac distante](RECEPTION-MAC-DISTANT-0.2.370.md).
Elle contient les PNG témoins, les réceptions détaillées et empreintes, la preuve du relais de Route,
les échecs de démarrage du banc et le premier pilote réellement mesuré mais non comparable, puis les dix-huit mesures comparables reçues. Les résultats du Mac distant restent distincts de la qualification du Mac de David. Les anciennes captures n’enregistraient que le palier public ; leurs profils GPU complets ne peuvent pas être certifiés identiques. Cette réserve ne concerne pas le banc corrigé, qui consigne et compare le profil complet.

## Qualification graphique Linux — première tentative rejetée

La campagne [46250272455](https://github.com/M4D135/bitume/actions/runs/46250272455), sources `20bcd65`,
a reconstruit exactement les deux versions. Le job de construction a enregistré le blob Git candidat
`fde0f6266ad3db732bc2e878b41bd6f59c7bb780` sans déplacer aucune référence.

Les premières images du circuit 2 montrent toutefois **l’interface sur un fond noir**, avant comme après.
Le compteur de triangles et l’absence d’erreurs WebGPU ne suffisent donc pas à qualifier les pixels.
Le journal Chromium répète `Unable to initialize SkSurface`. Ces PNG sont rejetés comme preuves du ciel ;
le « 60 FPS » affiché dans le HUD est produit par l’horloge de capture commandée et ne mesure aucune cadence.
Le pilote suivant [46251156464](https://github.com/M4D135/bitume/actions/runs/46251156464) échoue également.
Enfin, les trois sondes du [run 46251864970](https://github.com/M4D135/bitume/actions/runs/46251864970)
échouent sur une simple mire WebGPU, sans charger BITUME ni FERRO. Aucune configuration de cette machine
n’a fourni une présentation utilisable. [Diagnostic durable](DIAGNOSTIC-WEBGPU-LINUX.json).

La première tentative Route s’arrête également sur une assertion de l’outil à la fin du fondu :
l’arrondi à six secondes laisse un résidu de quelques femtosecondes. La tolérance est corrigée uniquement
pour le contrôle, pas pour le runtime. Les douze paires Route ont depuis été reçues sur Mac distant ; voir la réception courante. La [recette Mac](RECETTE-MAC-0.2.370.md) fournit les
commandes natives et le banc en fenêtre visible. Les sources et le HTML candidat restent sur branche ; le
checkpoint de `main` met seulement le suivi à jour tant que la qualification reste ouverte.

## Changements examinés

- Les directions de midi des thèmes sont abaissées à 18–20° dans `src/decor.js`, `src/destinations.js` et
  `src/ovale-forges-decor.js`. Les directions des trois départs possibles de Route sans fin sont également basses.
- Larche reçoit sa propre direction avant le calcul du terrain. Les Cimes conservent celle du thème montagne.
  `c.soleil`, utilisé par Route sans fin, reste prioritaire et sa direction est copiée sans mutation du thème.
- `profondeurOmbre` dans `src/jeu.js` utilise le sinus effectivement normalisé par FERRO. L'ancien plancher de
  0,25 tronquait le volume quand le cycle descendait sous 14,5°. La largeur de l'atlas reste identique.
- Aucun fichier verrouillé de FERRO, asset ou source du modèle 205 n’est modifié par C1. La synchronisation documentaire de la PR #59 est conservée séparément dans cette reprise.

## Convention des angles et choix des neuf parcours

La convention est celle de la caméra FERRO : `azimut = atan2(sun.x, -sun.z)`. Pour une hauteur `h` et un azimut
`a`, exprimés en radians, le vecteur unitaire vaut `[sin(a) cos(h), sin(h), -cos(a) cos(h)]`. Le cap horizontal
de la route et l'azimut de la caméra diffèrent de 90° : `yaw = cap + π/2`.

Cette convention est vérifiée par `FRender.shared.cameraAxes`, `environmentInfo`, le shader du ciel et les
caméras de `src/jeu.js`. Le calcul emploie leurs sources réellement chargées, pas une caméra dessinée à part.

| Index | Parcours | Hauteur de midi | Azimut FERRO | Repère retenu pour le décalage |
|---:|---|---:|---:|---|
| 0 | Forêts du Pacifique | 20° | 120° | +35° par rapport au cap dominant de 85° |
| 1 | Marseille | 20° | 130° | −35° par rapport au cap dominant de 165° |
| 2 | Karst et lagon | 19° | 205° | +40° par rapport au cap dominant de 165° |
| 3 | Sierra | 20° | 285° | −35° par rapport au cap dominant de 320° |
| 4 | Nord Atlantique | 19° | 140° | +37,52° par rapport à la droite principale de 102,48° |
| 5 | Route des Cimes | 18° | 55° | −35° par rapport à la droite principale de 90° |
| 6 | Larche | 18° | 100° | −35° par rapport au cap dominant de 135° |
| 7 | Baïkal | 20° | 300° | −33,95° par rapport à la droite principale de 333,95° |
| 8 | Ovale des Forges | 20° | 310° | +40° par rapport à la droite retour de 270° |

Le cap dominant est le maximum d'un histogramme de directions par pas de 5°, avec une fenêtre de ±10°,
pondéré par la distance divisée par la consigne de vitesse IA. Il n'identifie pas systématiquement la droite
principale. Le compromis doit donc rester explicite : pour Forêts, Karst et Sierra, les écarts avec la droite
de départ sont respectivement **133,27°, 135,64° et −127,49°** ; les poses choisies pour cadrer l'astre sont
ailleurs sur le parcours. Marseille et Larche n'exposent pas de `ligneDroite` unique dans leurs données.

### Larche : correction nécessaire de la fiche initiale

La fiche initiale indique un meilleur azimut de **255°** et environ 84 % de parcours face au soleil. Ce résultat
ne se retrouve pas sur la descente actuelle, avec la convention ci-dessus et le sens réel du tracé.

| Azimut essayé | Fraction pondérée du tracé orientée à moins de 51° de l'astre |
|---:|---:|
| 255°, valeur de la fiche | **8,46 %** |
| 100°, valeur retenue | **77,02 %** |
| 115°, maximum du relevé par pas de 5° | **80,73 %** |

Ces pourcentages examinent seulement l'orientation horizontale. Ils ne sont pas des temps de visibilité mesurés.
Le choix à 100° garde 35° d'écart avec le cap dominant de 135°. L'exception Larche évite d'imposer cette
orientation aux Cimes et aux fenêtres de Route sans fin qui emploient aussi le thème montagne.

## Méthode et poses proposées pour les captures

Le script `tools/qualification/ciel-geometrie.mjs` charge le catalogue et la fonction de construction des vrais
circuits. L'adoucissement du relief et les sauts du jeu sont appliqués. Il échantillonne un sommet sur cinq,
exclut les ouvrages couverts et une marge de 30 m, puis exécute les fonctions de caméra de production.

Conditions : **1280 × 720**, vitesse **30 m/s**, champ cockpit réglé à **60°**, secousses à **0**. La pente
et le dévers du tracé donnent l'attitude de la voiture. Les mouvements de suspension, de tête et le relèvement
anticollision de la poursuite ne sont pas simulés. Les glaces de la voiture et l'adaptation du champ cockpit
sont calculées par les fonctions du jeu.

Le rayon extérieur du disque est lu dans le shader FERRO : **2,21919° pour le soleil**, **0,88763° pour la lune**.
Le contrôle mesure la distance angulaire exacte entre le centre de l'astre et chacun des quatre plans du cadre.
Une pose n'est retenue que si le disque entier tient simultanément en poursuite et en cockpit.

| Index | Parcours | Abscisses de captures proposées, arrondies au mètre | Marge minimale centre/bord de la première pose, deux vues |
|---:|---|---|---:|
| 0 | Forêts du Pacifique | 2150 ; 4210 ; 1300 | 6,16° |
| 1 | Marseille | 5100 ; 3360 ; 2880 | 6,16° |
| 2 | Karst et lagon | 5429 ; 6659 ; 4919 | 7,16° |
| 3 | Sierra | 3190 ; 4030 ; 4490 | 6,08° |
| 4 | Nord Atlantique | 9730 ; 5800 ; 9420 | 7,16° |
| 5 | Route des Cimes | 3720 ; 690 ; 1050 | 8,16° |
| 6 | Larche | 17820 ; 28780 ; 19360 | 8,16° |
| 7 | Baïkal | 4760 ; 5070 | 6,16° |
| 8 | Ovale des Forges | 620 ; 660 | 6,12° |

Les abscisses exactes et les projections normalisées figurent dans le JSON. À Baïkal, l'alternative initialement
envisagée à 240 m est écartée : le centre entre, mais le disque empiète le bord selon le calcul exact. Pour
l'ovale, la seconde pose à 660 m conserve une marge de 3,45°, supérieure au rayon solaire de 2,22°.

Les mêmes poses cadrent géométriquement la lune, plus petite, en mode nuit et à 200 s du cycle. Un tunnel
écarté ne garantit pas un ciel dégagé : les arbres, le relief devant la caméra, les nuages et le HUD restent à
examiner sur les images comparables avant/après, à la même pose et à la même heure.

## Route sans fin

Les trois départs possibles sont contrôlés : **Pacifique, graine 0, azimut 55°** ; **Côte, graine 1, azimut 130°** ;
**Corail, graine 2, azimut 125°**. La hauteur est de 20° dans les trois cas.

Les tests font avancer les fenêtres de 0 à **18 000 m**, par pas de 1500 m. À chaque changement, le soleil et
la lune conservent la direction initiale malgré le changement du thème du décor. Au moins trois thèmes sont
effectivement traversés par départ. Les tableaux des thèmes restent intacts. Chaque départ offre aussi un
témoin géométrique commun aux caméras poursuite et cockpit dans sa première fenêtre. Cela ne qualifie pas
encore les images ni la continuité visuelle des transitions de Route sans fin.

## Cycle et ombres

Le cycle de **360 s** est parcouru à chaque seconde pour les neuf circuits. Les directions restent finies,
le coucher, la nuit et le lever sont rencontrés, et le cycle revient exactement à sa direction de midi.

Le volume mobile utilise une demi-étendue de **68 m**, ou **96 m** en ombres Ultra : largeur de **136 ou 192 m**.
La profondeur nécessaire est plus grande avec un astre bas. La carte statique lointaine est un autre dispositif,
dont l'emprise est calculée par FERRO sur les lots du décor ; il ne faut pas confondre ces deux volumes.

| Hauteur de midi | Profondeur, demi-étendue 68 m | Profondeur, demi-étendue 96 m |
|---:|---:|---:|
| 20° | 433,657 m | 587,516 m |
| 19° | 454,973 m | 617,608 m |
| 18° | 478,565 m | 650,915 m |

Au coucher, à **134 s**, FERRO tient la composante verticale à 0,12 avant normalisation : la hauteur résultante
vaut **6,84277°**. L'ancien plancher de 0,25 dans le dénominateur de `profondeurOmbre` rendait le volume trop court.

| Demi-étendue | Profondeur avec l'ancien calcul | Profondeur corrigée |
|---:|---:|---:|
| 68 m | 600,125 m | **1193,333 m** |
| 96 m | 822,529 m | **1660 m** |

Le nouveau test reconstruit indépendamment les quatre coins d'un sol plan dans le repère orthographique
du soleil, avec une marge de 25 m dans l'axe lumineux, et vérifie les plans près/loin du pass FERRO pendant
tout le cycle. Cela vérifie la profondeur du volume ; le relief complet, les ombres longues sur les objets,
la précision en image, le crénelage et la stabilité temporelle restent à qualifier sur les captures.

## Limites des vues et de la qualification

**Écran partagé haut/bas.** La poursuite conserve la diagonale du cadre. À 30 m/s, son champ vertical passe
de 66,074° en solo à **39,511°** dans une moitié de 1280 × 360. Avec son inclinaison de −6,875°, le haut du cadre
atteint seulement **12,880°** sur l'axe central. Le soleil à 18–20° reste au-dessus dans ce cas : les neuf relevés
ont zéro témoin de disque en poursuite haut/bas. Le cockpit conserve davantage de champ vertical et dispose
de témoins. Ce résultat n'autorise pas à annoncer l'astre visible dans toutes les vues.

**Rétroviseurs.** La fonction réelle de réflexion fixe un champ horizontal de 32°. Le relevé de comparaison
emploie un rectangle déclaré de 160 × 90, soit un champ vertical de **18,325°**. La taille effective des glaces
varie en jeu ; leur cadrage, leur occultation et leur rendu doivent être lus dans les captures, à leur vraie taille.

**Autres contrôles encore graphiques.** Télé, modèle 205, secousses et tête du pilote, écrans partagés aux tailles
réelles, rétroviseurs, disque et halo à l'horizon, nuages aux différents paliers, scènes de Route sans fin et
continuité des ombres ne sont pas qualifiés par ces calculs. Les variations de lumière et de ciel ne permettent
pas de conclure au contraste visible sans examiner les pixels.

## Reproduire les preuves

Depuis la racine du dépôt :

```bash
node verifications/ciel-visible.test.mjs
node tools/qualification/ciel-geometrie.mjs > geometrie-candidate.json
```

Pour calculer un autre checkout avec le même outil, passer sa racine comme argument, dans un processus Node
distinct. Les huit contrôles couvrent : hauteur de midi ; isolation Larche/Cimes et priorité de `c.soleil` ; disque
entier ; témoins des neuf circuits dans deux vues ; lune ; cycle ; fenêtres de Route sans fin ; volume des ombres.
Un témoin négatif replace l'astre à 45° et fait bien échouer la poursuite, comme le défaut initial.

Sources du calcul : `src/jeu.js` pour le catalogue, les caméras et la profondeur ; `src/decor.js`,
`src/destinations.js`, `src/ovale-forges-decor.js` pour les directions ; `src/ambiance.js` pour le cycle ;
`src/route-sans-fin.js` et `src/route-sans-fin-fenetre.js` pour la direction fixe ; `src/ferro/render-shared.js`,
`src/ferro/webgpu-shaders.js` et `src/ferro/webgpu-renderer.js` en lecture seule pour la projection et les ombres.
