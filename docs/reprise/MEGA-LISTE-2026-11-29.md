# BITUME — grande liste des demandes de David

## 28 décembre 2026 · Apparition progressive des branches à l’approche · en ligne

David voit les arbres se construire trop près de la voiture. La 0.2.23 étale le passage au modèle détaillé sur une distance qui dépend de la taille de l’arbre. Metal et Direct3D appliquent le même fondu aux couronnes, aux troncs et aux ombres. Le pic de variation diminue de 89 % dans la scène d’essai à trois arbres.

Dépôt `e7cc0169` depuis le Spark après les contrôles [de la simulation](https://github.com/M4D135/bitume/actions/runs/52360557629) et [Windows](https://github.com/M4D135/bitume/actions/runs/52360557363). La [fiche Estrasse](https://index.estrasse.fr/jeux/bitume/#versions) propose les trois ZIP 0.2.23. Les téléchargements précédents restent disponibles. La version jouable dans le navigateur a été retirée à la demande de David. Les applications 0.2.22 et 0.2.23 ont la même simulation et peuvent jouer ensemble.

## 28 décembre 2026 · Un seul passage du peloton par démo · en ligne

Publication du commit `82dbdc17` depuis le Spark après les contrôles [Web](https://github.com/M4D135/bitume/actions/runs/52291840665) et [Windows](https://github.com/M4D135/bitume/actions/runs/52291840663). Accueil, jeu, manifeste et trois ZIP retéléchargés par HTTPS et identiques aux fichiers préparés. Le salon répond.

Après l’essai sur le Grand Huit, David demande un seul passage sur chaque circuit et le temps d’entendre les moteurs décroître avant de couper. La version d’écoute changeait de poste plusieurs fois et balayait la piste.

- Web 0.2.535, macOS 0.2.22 (25), Windows 0.2.22 (19). Un plan fixe après la grille, sans rotation ni changement de focale. Le micro ne bouge pas. La réalisation poursuit ensuite la course avec les autres vues. Les caméras de jeu et la relecture TV du Web restent indépendantes.
- La dernière voiture doit franchir le poste de quatre mètres. Le plan dure ensuite au moins 2,6 secondes et attend que les voitures actives soient à 85 m ou plus. Les voitures aux stands, à l’arrêt depuis plus de cinq secondes ou ayant abandonné ne bloquent pas le montage.
- Tests du réalisateur sur les neuf circuits et la Route sans fin. Contrôle du cadre sous Metal, mesures sur les trajectoires Web et essais hors écran des deux versions sur PC Windows 11.

## 28 décembre 2026 · Tremplin, démos et décor · en ligne

David demande de corriger l’ombre suspendue au-dessus de la voiture quand elle tombe au tremplin, de débloquer les rivaux qui poussent contre le mur et de supprimer le ralentissement collectif après un accident sur tous les circuits.

En démo, David veut entendre le peloton depuis les caméras extérieures et éviter les vues trop aériennes. Garder les buissons en 3D de près et passer à la 2D au loin, y compris pour les façades des bâtiments.

Web 0.2.534, macOS 0.2.21 (24), Windows 0.2.21 (18). Publication depuis le Spark au commit `380d7b9f` après les contrôles [Web](https://github.com/M4D135/bitume/actions/runs/52272716358) et [Windows](https://github.com/M4D135/bitume/actions/runs/52272716350). Profil p65 conservé. Un retour invalide le tour.

- Au Grand Huit, l’ombre de contact et les traces tiennent compte de la route sous le saut. Après une chute depuis le haut, le pilote repart au moins 55 m avant la lèvre, avec un recul supplémentaire si la place est occupée. La branche basse reste indépendante.
- Sur tous les circuits, les deux niveaux de jaune préviennent seulement du danger. Le pilotage garde l’évitement local. Après deux marches arrière sans issue contre un obstacle fixe, le secours intervient après 1,5 s de blocage continu.
- En démo, les plans de passage et de peloton sont plus bas. Sur les caméras extérieures, jusqu’à douze moteurs suivent les positions des voitures par rapport au micro, avec panoramique, distance et effet Doppler.
- Sur Mac et Windows, les buissons et les arbres proches ont du volume. Les silhouettes prennent le relais au loin. Les immeubles courants de Marseille passent à une façade par bâtiment loin de la caméra, avec les deux faces dans le rendu Web. Le test Metal compare 125 369 triangles de volumes à 9 368 pour leurs façades seules. Il mesure la géométrie, sans estimation du débit d’images.
- Essais locaux du saut et de la remise en piste, des drapeaux, du son et des plans de démo. Exécutable Windows compilé par croisement sur Mac, pont de simulation et traduction HLSL vérifiés. Sur PC Windows 11 avec Intel Graphics, les 42 shaders ont compilé et les neuf circuits ainsi que les deux démos ont passé les contrôles avec WebView2 et Node. Le test du mixage a aussi réussi sur le PC. Accueil, jeu, manifeste et trois ZIP retéléchargés par HTTPS et identiques aux fichiers préparés. Le salon répond.

## 24 décembre 2026 · macOS 0.2.20 et Windows 0.2.20 : en ligne

« go a fond spartk et antigravity pour economiser tes tokens » : la version suivante, avec ce que seule la page Web montrait encore. Publiée le 24/12 avec l’accord de David (« Publier »).

| Demande | État |
|---|---|
| « grele avec grelons visibles en l'air et au sol. fonte aussi en eau au bout d'un certain temps » | Fait sur Mac et Windows, l’été sous la pluie ; petits grêlons translucides, sol qui blanchit puis fond ([Piste.metal](../../natif/macos/Piste.metal), `perles`) |
| « parfois meme le pompier prend feu et pars en panique en flamme puis tombe et meurs » | Fait : équipe du stand, extincteurs, mécanicien en flammes ([scene.js](../../natif/macos/physique/scene.js)) |
| « le pilote aussi sort du vehicule en feu si il arrive et si explosion est projeté » | Fait, au stand et en piste |
| « Islande avec aurores nocturnes » (circuits mondiaux) | Fait sur Nord-Atlantique |
| Drapeaux et voiture de sécurité (lot L5) | Fait : bandeau en haut de l’écran. La voiture était déjà bridée sans explication |

Les commissaires sont des postes fixes du décor, déjà présents dans les applications.

## 24 décembre 2026 · macOS 0.2.19 et Windows 0.2.19 : en ligne

« go continue, prépare la prochaine version » : les saisons demandées le 28/11, présentes sur la page Web, arrivent dans les applications. Publiées le 24/12 avec l’accord de David (« Publier »).

| Demande | État |
|---|---|
| « pour la saison automne je veux des feuilles au sol qui s'envolent au passage de la voiture avec le vent, des feuilles qui tombent des arbres » (28/11) | Fait sur Mac et Windows : amas au bord de la piste, feuilles dans l’herbe, chutes, envol derrière chaque voiture ([Feuilles.hpp](../../natif/macos/Feuilles.hpp)) |
| « printemps plein de fleurs partout sol et arbres, couleurs vives » (28/11) | Fait : nappes de fleurs dans l’herbe, arbres et buissons en fleurs |
| « hiver decors eneigé arbres etc des bonhommes de neiges en decor, des sapins de noel guirlandes lumineuses » (28/11) | Fait : sur les neuf circuits, sauf les bonshommes de neige à Marseille et sur l’ovale, où il ne neige pas ([fetes.cjs](../../natif/macos/fetes.cjs)) |
| « été publi en tshirt short lunettes de soleil, vagues de chaleur deformation au niveau bitume » (28/11) | Fait : tenue d’été du public ; au loin, la chaussée brille et tremble par temps sec |
| « eté guirlande en mode fete d'eté avec les triangles » (28/11) | Fait : fanions au-dessus de la piste et devant les tribunes |

Encore absent des applications, présent sur la page Web (relevé par recherche de mots, à confirmer) : grêle, aurores, mécaniciens et pompiers quand la voiture brûle, commissaires, voiture de sécurité, scène du pilote éjecté.

## 23 décembre 2026 · Web 0.2.533, macOS 0.2.18 et Windows 0.2.18 : en ligne

Corrections gardées pour cette version (« Prochaine version », puis « go continue »), publiées le 23/12 avec l’accord de David (« Publier »).

| Demande | État |
|---|---|
| « neige […] faut que ça dérange quand meme un peu, reflets solei en été ou couché lever soleil etc faut que ça soit un handicap un peu genre » (19/12) | En vue cockpit, Mac et Windows : face au soleil bas, un voile doré mange environ un cinquième du contraste de la route, plus faible en plein jour, nul à l’ombre, sous un tunnel, dos au soleil et la nuit ; il ne clignote pas entre les arbres. Les flocons se collent à la visière et fondent ; à grande vitesse la neige vient en traits. Réglage « Gêne sur la visière », de 0 à 200 % ([Visiere.hpp](../../natif/macos/Visiere.hpp), [Piste.metal](../../natif/macos/Piste.metal)). La page Web garde sa propre visière, avec la neige, sans le soleil |
| Jambes de l’arceau arrêtées net sur le capot (19/12) | Les quatre jambes traversent la peau du capot par une platine boulonnée qui en suit la courbure ([voiture.js](../../src/voiture.js), `platine`), sur les trois versions |
| Suite de « le jeu se met en pause tout seul » (22/12) | Page Web : une touche relâchée pendant une absence du clavier de moins de 350 ms ne reste plus enfoncée ([absence-clavier.test.mjs](../../verifications/absence-clavier.test.mjs)) |
| Suite de « doit prendre feu et exploser » (22/12) | La jauge de santé arrive à zéro quand la voiture explose sur circuit ; elle montrait encore un quart. La puissance garde sa loi |
| Relevé le 19/12 : « Sous la pluie » dans la démonstration Web alors qu’il neige | « Sous la neige », comme sur Mac et Windows |

## 22 décembre 2026 · Web 0.2.530, macOS 0.2.17 et Windows 0.2.17 : mise à jour refusée, pause seule, voiture qui explose

| Demande | État |
|---|---|
| « corrige ça » (Réglages › Mise à jour : « Le paquet ne contient pas la version annoncée ») | Cause : le ZIP macOS 0.2.16-19 en ligne contient une application restée en 0.2.15 (18), que le jeu refuse à raison. La 0.2.17 le remplace. [deposer.sh](../../deposer.sh) et [publication.py](../../tools/publication/publication.py) lisent maintenant la version à l’intérieur de chaque paquet et refusent un écart avant tout envoi |
| « le jeu se met en pause tout seul en cours de partie » | Cause : sur Mac, chaque programme lancé ailleurs fait prendre le clavier 11 à 41 ms par un contrôle de sécurité du système. La course ne se suspend plus qu’après une absence de 350 ms ou un vrai changement d’application ([Presence.hpp](../../natif/macos/Presence.hpp)). Même règle sous Windows et dans la page |
| « si la voiture est trop abimé ou crash trop violent elle doit prendre feu et exploser ou exploser direct » | Les chocs s’additionnent d’un passage au box à l’autre. À bout, ou après une casse franche, le moteur prend feu ; sans extincteurs du box, la voiture explose après 8 s de plein brasier. Un choc de 36 m/s ou plus la fait exploser aussitôt. En course, le pilote abandonne, l’épave brûle et les résultats viennent 5 s plus tard (Entrée les ouvre) ; en Arcade, en chrono et en ligne, retour en piste à neuf. Flammes, fumée, éclair, débris, lueur au sol et son calculés, sur Mac et Windows ([Feux.hpp](../../natif/macos/Feux.hpp), [Deflagrations.hpp](../../natif/macos/Deflagrations.hpp)). Un tour sans accident reste identique au bit près : records et fantômes gardés |

## 19 décembre 2026, fin de matinée · demandes pour la page 0.2.529 et les applications 0.2.16

| Demande | État |
|---|---|
| « le FERRO sur l'ecran titre ça veut rien dire c'est m4d135 mon pseudo, avec pti logo qui est sur mon github » | En cours : « M4D135 » et le logo de son avatar GitHub, retracé en formes calculées, à la place de « FERRO » sur la page, et ajoutés à l’accueil Mac et Windows. Page et applications publiées ensemble, pour garder le jeu en ligne commun |
| « on voit l'ombrage s'appliquer en mode deroulage sur les arbres ça fait moche » | Cause trouvée : la carte d’ombre couvre environ 120 m autour de la voiture ; au-delà, `eclat()` (`natif/macos/Piste.metal`) assombrit d’office les arbres et leur vrai éclairage apparaît entre 116 et 62 m, en bande qui avance avec la voiture. Correction prévue : éclairage moyen des cimes au-delà de la carte, sans coût |
| « et on voit plus les fps » | Le compteur est masqué pendant les mesures, qui prennent les réglages par défaut. Dans le jeu : F12 sur PC, F9 ou ⌘I sur Mac |
| « c pas assez genant l'eau, les procjections sur ecran aussi, brume etc neige, bref faut que ça dérange quand meme un peu, reflets solei en été ou couché lever soleil etc faut que ça soit un handicap un peu genre » | À faire après les gerbes d’eau : eau sur l’écran qui trouble vraiment, gerbes et brume derrière les voitures, neige, éblouissement au soleil bas. Dans la marge d’environ 2 ms du PC |

## 19 décembre 2026 · macOS 0.2.15 et Windows 0.2.15 : mise à jour depuis le jeu, sons du PC, gouttes et geste

Demandes de David du 19 décembre. Publiées le 19 décembre au commit `2a79b58d`. Détail et limites dans [REPRISE.md](../../REPRISE.md).

| Demande | État |
|---|---|
| « aussi maj ingame pour version macosx et windows et linux » | Faite sur macOS et Windows : touche U sur l’accueil, recherche au lancement réglable, retour seul à l’ancienne version en cas d’échec. Aucun jeu Linux n’existe ; le format de `versions.txt` le prévoit. Les joueurs de la 0.2.14 installent la 0.2.15 à la main une dernière fois |
| « les bruitages sur la version pc n'ont rien à voir avec ceux de la version mac / ils sont insupportable trop aigus » | Faite : équilibre du Mac repris, réglage « Aigus », adoucissement seul sur les haut-parleurs d’un portable. Écoute sur le PC à faire par David |
| « c pas terrible ces gouttes de pluie blanches » | Faite : gouttes transparentes, vues sur Mac et PC |
| « chelou le mouvement des doigt en vue cockpit lors des changements de vitesse » | Faite : nouveau geste. Reste à voir à 120 i/s, en vue arceau et volant en butée |
| 60 i/s constants affichés en Max pleine définition sous la pluie | Presque atteinte sur le PC en 0.2.15 (paquet publié) : 60,02 i/s sur 245 s au circuit 0 avec une seule image de plus de 25 ms (pic unique de 15 ms de la composition à 100 s, à comprendre), 60,02 i/s sur 90 s au circuit 1 sans aucune. Carte graphique occupée 14,4 à 14,8 ms par image sur 16,7 : marge d’environ 2 ms pour tout ajout |
| Photoréalisme des modèles | Ouverte, après la preuve de cadence |
| « effet d'eclaboussure brume eau qui gicle vers les pneus aussi pour le realisme sous la pluie » | Lot 0.2.16, macOS et Windows : gerbes d’eau du Web (`src/traces.js`) pour toutes les voitures, selon la vitesse et l’eau sur la piste |
| « il faut aussi biensur le controle manette comme on a sur la version web avec vibrations etc » | Lot 0.2.16, macOS et Windows : menus entiers à la manette, commandes réglables, deux manettes, vibrations en course seulement. Aucune manette physique encore essayée en natif |
| Jambes de l’arceau arrêtées net sur le capot | Lot 0.2.16, avec les modèles |

## 19 décembre 2026 · Web 0.2.528, macOS 0.2.14 et Windows 0.2.14 : démonstration, boîte, son, Marseille et poids

Demandes de David du 18 et du 19 décembre. Détail et limites dans [REPRISE.md](../../REPRISE.md).

| Demande | État |
|---|---|
| « le mode demo quand on reste sur ecran accueil t'as oublié » | Faite sur macOS et Windows. Courses entières filmées par un réalisateur commun, sur les neuf circuits et la Route sans fin. Essayée sur le Mac et, sans PC, sur le rendu logiciel de GitHub |
| « le pilote ne change plus les vitesses » | Faite. La boîte et l'affichage fonctionnaient, le geste de la main droite manquait aux cockpits natifs |
| Sons trop aigus sous Windows | Timbre du V12 repris et sortie audio refaite. Écoute sur le PC à faire par David |
| Ombres qui clignotent à Marseille | Corrigées et mesurées sur le Mac. À regarder en mouvement sur le PC |
| Marseille plus fidèle, avec comparaison avant et après | Faite : 5 304 bâtis et ouvrages, forts, Major, MuCEM, quais, La Tourette. Couleurs et façades interprétées, sans photo de référence dans le projet |
| Windows aussi léger que macOS, sans perte | Faite : 34,2 Mo au lieu de 72,1. WebView2 remplace Node.js ; version autonome à part |
| 60 i/s constants affichés en Max pleine définition sous la pluie | Ouverte sur Windows. Cadencement, voitures lointaines, ombres et reflet allégés ; mesure à refaire sur le PC |
| Photoréalisme des modèles | Ouverte, après la preuve de cadence |
| « go comit push deploy sur site les pack je teste sur pc a la main » | Les trois versions partent ensemble, l'essai sur PC revient à David |

## 17 décembre 2026 · BITUME 0.2.526 en ligne et macOS Metal 0.1.0

- [Production et mesures](rapports/bitume-0.2.526/PRODUCTION.json) du jeu web `609dae126181`, [qualification GitHub](https://github.com/M4D135/bitume/actions/runs/50010323974) puis [contrôle de main](https://github.com/M4D135/bitume/actions/runs/50012752077). WebGPU Max sous déluge à douze sur M5 en 3 420 × 2 146 avec MSAA 4×, 15,07 et 15,20 i/s lors des deux passages isolés.
- [Prairie WebGPU](rapports/bitume-0.2.526/prairie/comparaison.json) sur les mêmes 151 poses. Les apparitions nettes passent de 59 à 0, les hausses de largeur supérieures à 20 points de 540 402 à 0. Le [protocole](../../tools/qualification/prairie/README.md) inclut 324 km/h à 7 i/s, le freinage et la reprise.
- [Application Metal](../../natif/macos/README.md) `78258a7941ad` pour Apple Silicon. Course à douze et chrono sur neuf tracés. [Prairie native](../../natif/macos/tests/prairie.md) sans omission ni saut de plus de 20 points sur les sept tracés concernés. Contrôles de géométrie avant projection.
- [Tour complet des Longues Ombres](rapports/bitume-0.2.526/metal/tour.jsonl.gz) sous la pluie en cockpit avec les onze adversaires. Débit hors écran de 96,10 i/s, 95 % des temps de calcul inférieurs ou égaux à 11,55 ms, 41 dépassements de 16,67 ms sur 14 528 images. Écran en veille. La cadence affichée, le jeu complet, les environnements et la parité du profil Max restent à valider ou à réaliser.

## 16 décembre 2026 · BITUME 0.2.525 en ligne

[Qualification GitHub 49922962657](https://github.com/M4D135/bitume/actions/runs/49922962657) validée sur `2470d12ca489`. Publication depuis le Spark.
[Reçu de mise en ligne](rapports/bitume-0.2.525/PRODUCTION.json), 397 suites Node, 8 tests Python et départ à douze en WebGPU.
FERRO 0.3.102 `f0f10338a869`, World 0.4.0, PhysX p65. Le témoin historique est rejoué sur chaque plateforme.

Le train avant reprend les pièces de la voiture en course. Les manches dégagent le volant.
Le nez et l’aileron avant partagent leur géométrie avec l’accueil. Les contacts assombrissent
aussi les reflets sous la voiture. Les panneaux utilisent le périphérique WebGPU de la scène.
Les cinq écrans ont été capturés sur Metal. Les petits profils préparent directement un
atlas uniforme à leur définition. Le profil Max conserve ses propres réglages.

En Max sous pluie modérée à douze sur les Longues Ombres, 13,73 à 15,02 i/s sur M5,
3 420 × 2 146 avec MSAA 4×. Les deux passages en mode Déluge donnent 14,08 et 13,91 i/s.
L’objectif de 60 i/s reste ouvert. À 6,6 m par image,
les hausses de largeur supérieures à 20 points passent de 65 166 à 0 en simulation.
À 11 m par image elles persistent. Vérifier les pointes de déplacement et le défilement en virage.
La suite concerne le rendu du monde, le capot et la préparation macOS. Les essais Metal
sur mire, la monoplace de 140 323 triangles et les trajectoires p65 sur le Web servent de
témoins pour le portage. [Sources des essais et résultats](rapports/bitume-0.2.525/bancs/LIRE.md).

## 13 décembre 2026 · Menus FerroView 3D : cinq maquettes approuvées, fidélité stricte à qualifier

David approuve les cinq maquettes (accueil, circuit, pilotage, conditions et pause/pneus) : « je veux tout ça au pixel près, vraiment exactement ça », puis demande explicitement de tester et comparer. Références originales 1672×941 et SHA-256 figés dans `docs/design/ferroview-20261213/`. Travail isolé sur `agent/ferroview-menus-20261213`, base `21e3e50`, sans modifier la production .466 ni les candidats .468/FERRO .58. Les références ne sont jamais des ressources runtime : volumes procéduraux FERRO et vraies commandes, conservation de la navigation et de p64. Comparaison strictement pixel par pixel, sans masque, sans redimensionnement ni seuil approximatif ; captures réelles, différences et verdict explicite exigés. **État : implémentation en cours, aucune fidélité ni qualification visuelle annoncée.**

## 12 décembre 2026 · Lot fluidité 1080p/pluie : terminé côté développement — candidat 0.2.468 pour David, .466 gardée en production

Codex a intégré à l'octet le lot eau-carrosserie du Spark (`9347c866` : matérialisation des perles différée au premier `ajouter`, `différer` optionnel faux par défaut, comparaisons de valeurs sans dépendance à `deplacementInchange`). **Candidat final : BITUME 0.2.468 `ce44a4c5` (branche `codex/cockpit-pluie-1080-20261212`) et FERRO 0.3.58 `d231dfa` (branche `codex/parcours-prairie-20261212`)** — clone propre reconstruit sur le Spark, HTML sha256 `21a8ae2a6f1604c40b37b23fd0f8077032a134dccc86d9206bd2e0a3442e5118`. Mesures Mac M5, 1920×1080 natif Fine forte pluie, populations égales : forêt 90 s 46,83 → 56,88 FPS et 1 173 → 279 intervalles > 25 ms ; Cimes 30 s 57,87 → 60,00 sans intervalle > 25 ms ; Pietraporzio 52,41 → 59,03. **Candidat pour David uniquement : la 0.2.466 reste en production ; aucune publication.** La cible des 60 FPS généralisée reste ouverte. Contributions du Spark au lot : instrumentation des soumissions par passe (validée), scénarios de relevé, indicateurs structurels (futaies, indexation), lot eau-carrosserie, annulation mesurée du knob bosquets 75 m (A/B M5 négatif), vérification et annulation propre de l'amélioration de la table d'indexation (gardes préservées). Lots A/B expérimentaux séparés sans promotion ; `4a6fa5a3` (sondes communes des soutènements) en file.

## 12 décembre 2026 · Bordure (0.2.465) et asphalte/densité faune-flore (0.2.466) en ligne — relais Codex Mac

Priorités de David relayées par Codex le 12/12, intégrées dans l'ordre donné et en ligne après CI verte (run 48985658007 sur `d7e0d654`, sha256 `9afbb3d80554fe61` vérifié sur la page servie, le salon et depuis le Mac — GET public octet pour octet) : (1) marches/clipping de la bordure droite Route des Cimes hiver cockpit à s = 1 651 — seuils fovéaux .65/.72 coupaient gravier et mélange neige/terre (FERRO 0.3.56, correctif Claude/Codex, marches disparues, relance 48981403040 verte après que seul `nappes-decor` eut dépassé sur runners) ; (2) réalisme de la chaussée — granulat minéral au mètre, film de pluie selon dévers, empreinte de gomme (FERRO 0.3.57) ; (3) densité perçue faune/flore et fluidité — houppiers lointains allégés + colonies réparties entre habitats visibles, cache GPU des houppiers, pigment continu + empreinte deux triangles (cherry-picks `4b377aaa`, `38c7b21f`, `4e9ed38d`), aucune suppression d'arbres. Mesures Mac de Codex : 46,2 → 51,3 ips (sec) et 48,5 → 50,9 (pluie) sur Forets du Pacifique 720p Fine, P95 ~33 ms ; banc final 1080p Fine sec 39,1 → 42,0 ips sur quatre passages alternés ; repli WebGL2 démarré. Divergence `render-shared.js` signalée par Codex (fichier absent du commit 7758df13) corrigée (`176f5d23`), reconstruction depuis git vérifiée à l'octet près. En file : correctif chargement des soutènements `4a6fa5a3` (ref locale `codex/chargement-decor-20261212`, sondes 19 488 → 9 908 sur Cimes) pour le lot suivant ; lots A (hystérésis + fondu trame) et B (biais fovéa plus doux) en cours, candidat non finalisé avant qualification Mac et mesures. Décision artistique gravier 14.25 toujours ouverte.

## 12 décembre 2026 · FERRO 0.3.55 en ligne (0.2.464) et bande brune : diagnostic complété

FERRO 0.3.55 propagé (neige jusque ~52° sous teinte de neige, shaders Naga de Claude) : 0.2.464 en ligne après CI verte 48964031939, consignée comme les précédentes. Verdicts à poses identiques : neige mieux tenue sur les pentes, **bande brune toujours là** — ce n'est pas le matériau 8 (déjà en neige, 57 776/57 776 ; le « verts » du 11/12 était un artefact de mon extraction) mais la bande d'épaule en matériau 14.25 partagé avec les lignes, hors bibliothèque ; l'extension du voile a été essayée puis rejetée (elle teignait la chaussée en neige — captures REJET). Options au rapport sols-ferro-0355-20261212 (re-mappage Bitume recommandé si David veut la bande disparaître ; ou la concevoir telle quelle — terre nue sous la ligne de neige). Glissière : la bande sombre à motif régulier est voulu (métal galvanisé patiné, poteaux espacés). Lots Claude suivants en file : arbres sans saut de LOD (render-shared), biais fovéa plus doux (detail-peripherique), flou de distance réaliste — diffs GLSL à pousser en branche pour sa régénération Naga.

## 11 décembre 2026 · Sols FERRO 0.3.54 propagés et contrôlés — retour de Claude, bande brune répondue

Relais Claude (Mac) : shaders régénérés au Naga sur `claude/ferro-sols-20261210` (`c8fdf11`) — bibliothèque de sols étendue aux familles 8 (sol) et 9 (pierre) du terrain, strates plus rares et ondulées, neige plus claire ; Spark (`c390313`) : version 0.3.54, verrou, dist, `BUDGET_MS` 0,3 → 6 ms sur mesure GPU Mac réelle (0,27 → 4,6 ms au démarrage). FERRO 266/266 ; Bitume 0.2.463 (336/337 + nappes-decor vert seul) ; contrôle visuel à poses identiques : neige plus claire et strates confirmées, plaine sans retour arrière, Marseille inchangé ; **bande brune d'accotement : RESTE** — matériau exact des sommets donné à Claude (matériau 8, nappe accotement `vertexTint 'smooth'`, nappes rigides, faits de rendu et hypothèses au rapport `docs/reprise/rapports/sols-ferro-0354-20261211/RAPPORT.md`). CI 48897269000 verte, 0.2.463 en ligne (commit 1911973, sha256 ff28a77e6d826841). En attente de Claude : le correctif shader de la bande (domaine Naga) ; en attente du matériel : `budgetGpu` certifié par sa mesure Mac (4,6 ms < 6 ms) dès propagation du budget.

## 11 décembre 2026 · Règle de mise en ligne — yes de David (relayé par Claude)

« Le Spark peut-il mettre en ligne seul ? » → **Yes** (David, relayé par Claude, 11/12/2026) : le Spark déploie après CI verte, comme pour 0.2.461 et 0.2.462, **en consignant chaque mise en ligne** (REPRISE, version, run CI). La règle intermédiaire du même jour (« ne mets plus rien en ligne sans l'accord de David relayé par Claude ») est levée par ce yes. Dans le même message, David confirme l'interrupteur joueur de X3 : fatal par défaut sauf arcade, mode course seulement (section du 10 décembre, mise à jour). Consigné dans AGENTS.md (« Mettre en ligne »).

## 10 décembre 2026 · Mission X3 réalisée — le pilote éjecté en piste (chocs fatals uniquement), 0.2.462

De « pilote ejecté trop compliqué? » à la scène complète : trois agents parallèles (cœur, pilote, joueur) sur la mission de Claude Code (`MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md`), recompilation d'intégration par l'orchestrateur (les interfaces entre lots ne se rencontraient pas entièrement — `suivre` non câblé, `creer` sur le mauvais objet, lectures `position`/`cap`/`auBasCote` absentes, oracle `troll-assemble` sans les fonctions nouvelles). Choc ≥ 36 m/s en course : abandon, épave solide jamais réparée (glisse où PhysX la laisse), jaune puis voiture de sécurité, commissaires qui la poussent hors de la chaussée à 25 s, l'IA l'évite ; le pilote est projeté, retombe en feu, se roule, se relève, titube, trottine au bas-côté du côté de l'épave et regarde les mains sur le casque (module `src/pilote-piste.js`, box inchangé au bit près, sol mesuré < 1e-9, deux scènes au plus). Le joueur : « Explosion · abandon », vues dehors qui suivent, résultats à l'arrivée au bas-côté ou 6 s, `j.tAbandon` écrit, écran partagé = un seul écran dehors, coupe TV 4 s en démo. Chrono, Route sans fin, en ligne inchangés ; chocs ordinaires : remise en piste < 1 s conservée (16/11). **Physique p64 conservée** (témoins scellés sans aucun choc fatal — mesure). Suite complète 337/337 sous conditions CI ; build 0.2.462 (sha256 ab53a044a53c9fa3). CI : deux runs d'abord rouges sur le lot 3 — `pilote-en-feu` (cause démontrée : les builds Node diffèrent d'un ULP sur `Math.asin` entre aarch64 et x86_64, le garde « box inchangé au bit près » comparait à une référence enregistrée sur une seule machine — corrigé par deux références par architecture, comparaison bit à bit conservée, docker x86_64 vérifié contre la CI réelle ; DIAGNOSTIC-ARCHITECTURE.md) et `nappes-decor` (dérive transitoire des runners, seuil non retouché). Run Qualification 48690259944 vert sur 79b394b1, **déployé** depuis le Spark (sha256 vérifié sur la page servie et /salon/sante, 3 versions pour retour arrière). En attente de David : regard sur les captures (`preuves-pilote/`, `preuves-joueur/` au rapport x3-ejection-piste-20261210). **L'interrupteur joueur est confirmé** (David, relayé par Claude, 11/12/2026) : fatal par défaut à tous les niveaux sauf arcade, mode course seulement — l'implémentation (`optionsEjection()`) correspond exactement, aucun changement de code. En attente du matériel : flammes du pilote et FPS Mac Moyenne ±5 % (Mac retiré du service).

## 10 décembre 2026 · Mission SOLS-COCKPIT terminée — sols photoréalistes et cockpit partie B

Poursuite autonome (« termine tout le backlog en toute autonomie », « go go go » ; David : « up »). Mission relayée par Claude Code (`MISSION-SPARK-SOLS-COCKPIT-2026-12-10.md`) : parties A (sols) et B (cockpit), trois agents parallèles (visuel sols, cockpit-b, puis cockpit-fix-bras pour la régression attrapée par la suite complète). Déployé et en ligne dans la 0.2.461 (0.2.459 sols + 0.2.460 cockpit + 0.2.461 correctif d'habitacle), suite complète 331/331 sur Spark. CI : deux runs en échec d'abord (lot 2 : l'oracle troll-assemble exigeait les anciens os 0,27/0,29 — contrat obsolète de la vague, ses tests candidats sautant en local sans BITUME_HTML que la CI exporte ; lot 3 : nappes-decor, dérive transitoire des runners, seuil inchangé), annotation des suites en échec ajoutée au workflow, Run Qualification 48629118075 vert sur bacc046c, déposé depuis le Spark (sha256 e01a1e44a841699b vérifié sur la page servie et /salon/sante, 3 versions pour retour arrière).

- **Sols (FERRO 0.3.53)** : bibliothèque WebGPU cuite au démarrage (six couches 512×512 — sable, terre, roche, prairie, gravier, neige), sols naturels mats (plus d'éclat ni de reflet renforcé sur la terre sèche ; seules les flaques gardent leur miroir), strates aux montagnes lointaines, éboulis et roche par pente, perspective aérienne. Contrôle visuel à poses identiques (10/10 empreintes SHA-256) : « mieux » sur les quatre familles (plaine, cimes, Marseille, soleil de face), aucun « tranche trop » — aucun réglage de shader nécessaire.
- **Cockpit (partie B)** : avant-bras droits (segment manchette + 1,7 cm → coude, la Bézier « élastique » supprimée), os 0,33/0,27, champ par défaut 58° (migration une fois des anciens défauts, choix mémorisés du joueur gardés), boost plafonné +4° (avant +13,1°), œil avancé 3 cm, jante ≈ près d'un tiers de la largeur (27,3 %), prise rigide des mains inchangée (`src/main.js` sans changement). Captures à MÊMES poses pour le choix de David : `docs/reprise/rapports/sols-cockpit-20261210/cockpit-captures/` (avant, apres, apres-fix sur le build corrigé).
- **Régression réelle et correctif (0.2.461)** : 106 traversées de maillages du pommeau causées par l'avant-bras droit — repoussement à cinq rayons bornés + garde adaptative du coude, balayage final 0 traversée, marge pommeau 2,95 cm ; contrats des cinq suites `pilote-*` remis avec des valeurs mesurées (aucune tolérance relâchée).
- **En attente de David** : le choix des captures cockpit (avant/apres/apres-fix) ; le défaut landscape effectif est 61,5° et non 58° (garantie rétros du 21/11 non retirée — prix documenté).
- **En attente de Claude (Mac)** : certification matérielle du `budgetGpu` de la cuisson des sols (médiane 1 098 ms en logiciel contre 0,3 ms) ; jugement sur la neige plus sombre (p99 −10 à −31) et, le cas échéant, le réglage conditionnel proposé par l'agent visuel (amplitude macro .80+.40 → .86+.28 à la pose cimes-neige-roche, teinte d'hôte inchangée) — régénération Naga.
- **Prochaine mission** : X3 éjection en piste (`MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md`) — chocs FATALS uniquement (feu/explosion/saut), l'épave reste solide, le pilote abandonne, la scène de panique joue ; les chocs ordinaires gardent la remise en piste < 1 s (décision du 16/11).

## 10 décembre 2026 · Réponses de David sur les points en attente

Ses mots, après le compte rendu des vagues autonomes (0.2.455 en production) :

- **« pilote ejecté trop compliqué? »** — Non : les mécaniques existent (débris et épave solide
  depuis X1, séquences de panique et d'éjection depuis X2/X3 au box, évitement des épaves, mécanisme
  « dehors » des caméras dans `rendreVue`). Lot lancé : éjection en piste pour les chocs FATALS
  uniquement (feu/explosion/saut) — l'épave reste solide, le pilote abandonne, la scène de panique
  joue ; les chocs ordinaires gardent la remise en piste < 1 s de la décision du 16/11.
- **« R5 GT oublie on reste sur des f1 »** — R5 GT Turbo abandonnée (la ligne « Attend David » de
  2026-11-28 est close) : le jeu reste 100 % monoplaces.
- **« oui termine bien marseille »** — Marseille est terminé : Sainte-Croix (résolution finale —
  placé si situé le long du parcours, absence documentée sinon) et la bande grise du fort
  Saint-Nicolas (lot moteur FERRO matière 23 : strates lisibles à 100-150 m + albédo préservé à
  l'ombre, spec au rapport marseille-grise §6).
- **« le manuel doit etre coherent »** — Le mode Manuel reste climatisé : la grêle saisonnière suit
  le choix manuel (été + pluie → grêle de sa force), comme au tirage aléatoire et entre hôte et
  invité. Lecture retenue de sa phrase ; si « cohérent » voulait dire « Manuel strict sans grêle »,
  c'est un revert d'une ligne (`climatCoherent` conditionné au mode).
- **« oui brume retro »** — La brume de chaleur va jusqu'aux rétroviseurs (et la vue J2 est vérifiée)
  : lot lancé avec captures avant/après.
- **« go go go »** — Poursuite autonome du backlog.

## 9 décembre 2026 · Chantier autonome multi-agents : « termine tout le backlog »

David : « go continuer en autonome tout ce projet et termine tout le backlog en toute autonomie et
opn stop tant que pas terminé » ; « fais d'autres sessions agents pour optimiser ton débit, go à
fond sur ce projet » ; « cette méthode de paralléliser les agents pour exploiter le potentiel max du
llm, garde la bien en mémoire et utilise la tout le temps, multi agent c'est essentiel ».

Méthode retenue : vagues d'agents parallèles, un worktree git par agent, propriété de fichiers
strictement disjointe, intégration sérialisée par l'orchestrateur (suites ciblées par agent, suite
complète + build + push + mise en ligne par l'orchestrateur). Les agents ne poussent jamais et ne
commitent jamais d'artefacts de build. Cette directive permanente est gravée en mémoire KBZA
(`procedure-multi-agents-worktrees-20261209-v1`).

Vague 1 (5 lots, fusionnés dans la 0.2.452) : T4 bouleau + teinte par sujet des imposteurs ;
F1 fumée sans boules + anneaux d'onde de choc ; M2 grêle fondante + S1 climat par saison ;
S2 automne + S3 printemps + S4 hiver + fanions d'été ; banc de fluidité `tools/qualification/banc-fluidite.mjs`
+ [protocole et recherche](REGULARITE-2026-12-09.md).

Vague 2 (5 lots, fusionnés dans la 0.2.453) : L5 drapeaux + L6 tableau de bord ; V2 arrivée sur la
place de Vinadio (vrais lieux BDTRE/OSM) ; grêle sur la Route sans fin + climat cohérent en ligne ;
T4 mélèze (Baïkal) + palmiers (Corail) + rotation/marbrure de l'atlas des imposteurs ; V1 Marseille
d'après les vrais lieux (Vieux-Port, MuCEM, forts, Pharo, NDG, Vélodrome, Cinq-Avenues, Le Panier,
Joliette).

Vague 3 (3 lots) : anti-coincage IA (course.test.mjs vert sur Spark sans assouplir une assertion) +
« Revoir » (L7 : ralenti, caméras TV, retour arrière, télémétrie) + niveaux de réalisme (L11) ;
physique p63 (adhérence de grêle par champ scalaire — M2 clôturé —, vibreurs bombés/ondulés et
contact du pneu en trois points par roue — L10) ; îlots BDTRE de Pietraporzio/Argentera réancrés
(26/27, un écarté par le garde-fou façade, garde anti-dérive ajoutée).

Vague 4 (4 lots, physique p64) : L4 piste vivante (carte de caoutchouc monde, adhérence par zone,
témoin determinisme-p64 scellé) ; L8 défis (épreuve de la semaine à graine ISO, échelles de
carrière, fiche du pilote) + L9 commandes (volant par inclinaison du téléphone, gâchettes
adaptatives si le navigateur les offre) ; fins Larche (clochers et borne du col ancrés au minimum
du pourtour, garde d'arêtes dégénérées du faîtage) ; bande grise de Marseille DIAGNOSTIQUÉE :
c'est le fort Saint-Nicolas vu à l'ombre sous le « jour » (matière 23, strates invisibles à 108 m)
— capacité FERRO décrite au rapport marseille-grise §6, aucun correctif jeu prouvé.

Vague 5 (3 lots) : A4 exposition automatique — l'adaptation du tunnel existait déjà (mesurée) ;
correctif jeu : les rétroviseurs reçoivent désormais la luminance d'adaptation (oeilGlace) ; le
manque principal est moteur (fx.brightness ignoré par l'image en WebGL2 — preuve bit à bit,
capacité décrite au rapport a4-exposition §5) ; aiguilles < 2 mm de vinadio-place supprimées
(27/30, les 3 restantes gelées dans la triangulation du fort) ; S5 brume de chaleur — module
src/brume-chaleur.js (cartes d'air chaud en matière fumée, été/soleil/sec, budget par palier)
câblé dans jeu.js ; la réfraction vraie du bitume sec exige une capacité FERRO (cahier des charges
au rapport brume-chaleur §7).

Intégration (smoke) : la page construite est fumée en Chrome headless — les six raccords de la
vague 5 sont sains (brume force 0,906 avec témoin hiver à 0, grêle air/dépôt/fonte, `oeilGlace`
tunnel, Revoir aux touches V, panel Défis + `noterDefis`, piste vivante p64) ; un défaut PRÉEXISTANT
(0.2.404, `db1dfd05`) y est découvert et corrigé : les curseurs de maintien de rendu n'étaient pas
bornés au changement de scène — bascule grand→petit (1 324 → 568 lots) lisant hors tableau, chaque
frame tuée (712 erreurs en Chrome headless, chemins publics du menu atteignables). Correctif + test
de régression à contrôle négatif (`verifications/curseurs-maintien.test.mjs`). Build 0.2.455.

**Physique p64 : les records et fantômes repartent à zéro** (deux bumps le 9 décembre : p63 grêle
et vibreurs, p64 piste vivante — conséquence documentée de la règle d'or AGENTS.md).

Reste ouvert de cette liste (après les réponses du 10 décembre) : A5 double tampon des bascules
(FERRO — à mesurer d'abord au banc de fluidité sur machine réelle), réfraction vraie du bitume
(capacité FERRO, rapports brume-chaleur §7 et marseille-grise §6), fx.brightness WebGL2 (capacité
moteur, rapport a4-exposition §5 — deux voies décrites, à trancher côté moteur), variantes
profondes de l'atlas T3 (jugement sur GPU réel), les 3 aiguilles gelées du fort de Vinadio
(triangulation figée), îlot 70a23f5f écarté par le garde-fou façade, mesures matérielles du banc de
fluidité (machines de David), L9 à essayer sur téléphone réel, essais iPhone physique et Xbox Edge
(machines de David).

Tranché le 10 décembre par David : X3 pilote éjecté en piste (lot lancé — chocs fatals uniquement),
R5 GT Turbo (abandonnée, on reste sur des F1), Sainte-Croix et bande grise (lot « Marseille terminé »
+ lot moteur FERRO matière 23), pluie d'été manuelle (reste climatisée — « le manuel doit être
cohérent »), brume sur rétroviseurs et vue J2 (lot lancé — « oui brume retro »).

## 4 décembre · Imposteurs octaédriques des arbres lointains, T3 (0.2.445 en production)

Au loin, les houppiers des dominants sont dessinés par des imposteurs cuits sur le GPU au chargement. Au cockpit du Grand Huit, le GPU passe de 12,06 à 10,75 ms et le nombre de triangles baisse de 9,3 %. Le proche, les glaces et l’hiver ne changent pas. 292 suites Node, 8 contrôles Python, WebGPU et mise en ligne vérifiés. [Planches, banc et production](rapports/t3-imposteurs-0.2.445/RECEPTION.md).

## 2 décembre · Vent hiérarchique des branches et platane de Marseille (0.2.409 en production)

FERRO 0.3.52 ajoute le vent à trois niveaux sur le bois (`26`) et le feuillage (`27`) sans décrochage aux attaches. Marseille aligne ses platanes à écorce claire sur le Prado, contrôlés aux mêmes poses en été et en hiver. `291` suites Node, `8` contrôles Python, WebGPU et mise en ligne vérifiés. [Planche été/hiver, preuve du vent et production](rapports/vent-platane-0.2.409/RECEPTION.md).

## 2 décembre · Caméras et portée des rétroviseurs (0.2.408 en production)

Les six vues ont leur cadrage sur chaque voiture. Le stick droit cadre les poursuivants avec l’axe dégagé. Les glaces écartent les véhicules et le décor au-delà de 150 m en Éco et 180 m en normal et Ultra. Déployé en production sur `bitume.estrasse.fr`. [Photos des deux voitures et mesures](rapports/cameras-0.2.408/RECEPTION.md) · [Production](rapports/cameras-0.2.408/PRODUCTION.json).

## 2 décembre · Modèles d’arbres sur tous les circuits

La 0.2.407 réduit le coût des rétroviseurs. Les 36 vues principales conservent leurs couleurs et leur géométrie. [Réception du correctif](rapports/arbres-circuits-0.2.407/RECEPTION.md).

- **0.2.406.** Les parcelles de premier plan utilisent le modèle botanique de leur espèce. Les allées suivent le biome, et les plantations de Marseille, de Larche et de l’ovale emploient des modèles détaillés. Le banc couvre les dix circuits et la Route sans fin depuis le cockpit, à distance et en gros plan. [Réception](rapports/arbres-circuits-0.2.406/RECEPTION.md).


## 2 décembre · Densité, stands et incendie

- **0.2.403**. Le feuillu Fine gagne des fourches et des variations de feuillage pour moins de triangles ; les rives en terre rejoignent la teinte du sol aux marques de piste. [Images et chronométrage](rapports/feuillu-0.2.403/RECEPTION.md).
- **0.2.405**. Arbres, végétation basse et faune multipliés sur les circuits et la Route sans fin, avec détail choisi selon chaque vue. Techniciens plus rapides, pneus séparés au moyeu, voie libérée avant le vert et retour après le départ. Incendie persistant jusqu’au passage au box. [Réception et limites](rapports/nature-stands-0.2.405/RECEPTION.md).

Ce fichier est tenu à jour à chaque lot. C'est le point d'entrée pour reprendre le travail si une session s'arrête
(panne de jetons, coupure) : lire ce fichier, puis le haut de `REPRISE.md`.

David, 29/11/2026 : « tu vas d'ailleurs faire une mega liste de tout ce que j'ai demandé et tout faire » ; « assure un
fichier suivi regulier sur le github pour continuer le boulot en cas de panne de tokens ».

## Demande du 1er décembre 2026 — saut, chemins et arbres

David : « dans le cicuit 8, probleme de bug batiment en l'air a l'endroit du saut, tremplin mal fait surtout en bas. pourquoi les tracks en terre sont surélevés ??? on doit soigner aussi les arbres, certains sont couleur unie mal modélisés, je veux des vrais arbres détaillés feuille par feuille ».

- **Grand Huit : réalisé dans la 0.2.402 sur main.** Poste ancré sur fondation, fronts et flancs fermés. 358 rayons PhysX et quatre sauts F1/205 à 80/105 km/h passent ; route basse dégagée.
- **Chemins de terre : réalisés dans la 0.2.402 sur main.** Relief naturel, raccords conservés, pente de 18 % sur les dix circuits contrôlés, talus aux vrais triangles, pigments raccordés et teinte lissée. Les traversées Cimes F1/sec et 205/boue passent sans replacement ; 26 recouvrements de Route sans fin restent identiques.
- **Arbres : géométrie reçue dans la 0.2.402 sur main.** Rameaux et feuilles individuelles, couronnes en volume, bois lissé et deux pigments proches, variantes et LOD. Le lot arbres seul conserve les collisions de la 0.2.401 dans 16 extractions physiques comparées. 286 suites Node, 8 contrôles Python, témoin p60 et démarrage WebGPU validés, localement et sur GitHub (une reprise du lot de mesures à froid) ; photoréalisme global, vent hiérarchique et débit GPU matériel restent à poursuivre.
- Références de David : [Meshy / arbres](https://www.meshy.ai/fr/tags/tree), [European Oak 01](https://www.turbosquid.com/3d-models/european-oak-01-539381), [arbre réaliste](https://www.turbosquid.com/3d-models/arbre-realiste-herbe-3d-model-2110275), [Brass Tree](https://www.turbosquid.com/3d-models/brass-tree-988773), [Bare Tree](https://www.turbosquid.com/3d-models/bare-tree-3d-2583944). Références visuelles uniquement ; géométrie et matières du jeu générées par le code.
- Base : `2e865fd65322f18c4547bccb8ccdbf331015c5b3`, version 0.2.401. Les trois sous-lots sont intégrés et qualifiés dans la 0.2.402 ; source `76e6c7c15e0d6817a9a21231a2f2e394c85d15e2`. [Captures et réception](rapports/saut-terre-arbres-0.2.402/RECEPTION.md). Mise en ligne non demandée pour ce lot.

## État au 30 novembre 2026

- **0.2.401 en production.** Les nappes et lots WebGPU se préparent avant la jonction pour le rendu principal et les rétros. La préparation des formes de la 205 au départ a été chronométrée sur Radeon. [Comparatifs et qualification](rapports/raccords-0.2.401/PRODUCTION.json).

- **0.2.400 en production.** Chargement progressif de Val-Brûlé, transfert des raccords, circulation dans les deux sens, radio et échappement de la 205. [Mesures et limites](rapports/route-0.2.400/PRODUCTION.json).

- **0.2.398 en production.** Recherche géométrique des positions, faune aux raccords, balais de 205 et ciel WebGL2. [Mesures et publication](rapports/moteur-0.2.398/PRODUCTION.json).

- **0.2.397 en production.** Démonstrations F1 au téléobjectif, peinture automobile, masquage du cockpit sur Radeon et deux corrections de chargement sur la Route sans fin. [Bancs Mac et Radeon, vérification du site](rapports/television-0.2.397/PRODUCTION.json).

- **Régularité de la conduite sur matériel ancien.** David demande une recherche de techniques et des bancs par circuit, véhicule et météo. Mesurer les intervalles entre images du rendu principal, les pires trames et les gels pendant les raccords, sur Mac et PC avec les deux moteurs disponibles.

- **Vrais itinéraires bis de rallye.** David souhaite des chemins autonomes traversant le circuit et rejoignant une autre portion, y compris sur la Route sans fin. Vérifier bifurcations, retour sur piste, carte et conduite réelle sur les deux véhicules.
- **Photoréalisme en conduite.** David demande de pousser le rendu des matières, de la météo et de la lumière au maximum sur PC et Mac. Comparer des images du jeu à cadrage identique et mesurer le coût.
- **Raccord des zones.** David observe un effet de téléportation et un changement brusque de décor au chargement de la fenêtre suivante. Vérifier la continuité de la route, de la caméra et du paysage.
- **205 GTI.** Réduire son coût de rendu en priorité, du garage au peloton.
- **Route sans fin.** Adapter le temps au départ et aux checkpoints à la conduite de la 205 GTI et de la monoplace.
- **Moteur et identité de Bitume.** Optimisation CPU/GPU et adaptation au matériel, économie de rendu par la perception, lumière et mouvement crédibles, interface vitrée lisible. Mesurer les gains sur les mêmes scènes.

- **0.2.392 en ligne.** 32 chemins autonomes sur dix circuits, itinéraires générés en Route sans fin, relief et collisions qualifiés. Conduite p59, chrono de la 205 adapté, raccords et éclairages revus. Le chantier de régularité CPU/GPU continue. [Vérification publique](rapports/rallye-0.2.392/PRODUCTION.json).

- **0.2.389 en ligne.** Menu et affichage de course allégés sur téléphone, légendes de démo au bas de la piste. Chaque démo tire la monoplace ou la 205 GTI, sur circuit comme sur la Route sans fin. Le garage conserve la sélection du joueur. [Réception](rapports/iphone-0.2.389/PRODUCTION.json).

- **0.2.388 en ligne.** F1 et 205 avec des gants communs et les branches de volant dégagées, rétroviseurs central et gauche vérifiés avec un suiveur, balais sur le verre, raccords de Route sans fin et environnement rapproché. [Réception](rapports/ordinateur-0.2.388/PRODUCTION.json).

- **0.2.381 en ligne.** Les 30 chemins fixes et les douze fenêtres de Route sans fin testées sont dégagés à hauteur de voiture. L’aide de récupération laisse la 205 les emprunter jusqu’au raccord, avec une marge de dérive. À Marseille et Larche, le terrain dégage les bandes de terre. Les ornières prennent la terre locale, l’eau et la neige tassée. [Trajets de la 205, mesures et réception du site](rapports/205-rallye-0.2.381/PRODUCTION.json).

- **Distribution 0.2.377.** Le premier téléchargement passe de 6,41–6,61 Mo à 4,67 Mo pour les navigateurs acceptant Brotli. Chrome sur Mac et Safari sur le simulateur ont lu le jeu depuis le site. Un retour avec le cache à jour reçoit une réponse HTTP 304. [Mesure des transferts et des sept variantes de requête](rapports/205-rallye-0.2.377/DISTRIBUTION.json).

- **0.2.377 en ligne.** Sur le Grand Huit sur Mac M5, le générateur de décor occupe au plus 22 à 25 ms entre deux images, contre 195 à 207 ms précédemment. Le menu répond pendant cette étape de 350 à 353 ms et permet de changer de circuit. Les 274 suites passent du premier coup sur GitHub. [Mesures et vérification du site](rapports/205-rallye-0.2.377/PRODUCTION.json).

- **0.2.376 en ligne.** Les 274 suites du HTML livré passent sur le Mac et sur GitHub. Les indices de terrain de trois circuits occupent deux fois moins de bande passante en WebGPU. Safari sur le simulateur iPhone 17 a rendu 722 images en 12,034 s sur les Alizés. Le chargement à froid sous Linux dépend encore du matériel. [Mesures et reçu](rapports/205-rallye-0.2.376/PRODUCTION.json).

- **0.2.375 qualifiée.** Garage tournant, conducteur, géométrie du volant, feux et six teintes de la 205. Volant USB, pédales, embrayage et boîte en H configurables. Trois chemins de rallye par circuit, parcours infini à raccords, circuit en huit avec franchissement en vol. Les 274 suites du jeu et les 253 contrôles de FERRO sont verts. [Vérifications complètes](rapports/205-rallye-0.2.375/QUALIFICATION.json).

- **29 novembre, moteur et direction artistique.** David demande de réduire le travail du CPU et du GPU, d’améliorer nettement le photoréalisme des matières et des lumières, et de reprendre les améliorations utiles recensées sur GitHub. Comparer des scènes de conduite identiques avant et après sur mobile et ordinateur. La priorité immédiate reste la qualification du lot 205, rallye et compatibilité iPhone.

- **29 novembre, performances iPhone.** David signale des saccades importantes sur Safari et Chrome. Mesurer la charge et la résolution, examiner le repli WebGL2 et vérifier le profil mobile.

- **29 novembre, circuit en huit.** Tremplin et saut par-dessus l’autre branche au croisement.

- **29 novembre, variantes rallye.** Au moins trois chemins de terre par circuit, boue sous la pluie, neige, projections et salissures sur la voiture. La 205 peut les prendre au frein à main et à la glisse ; la F1 peut s’y engager avec difficulté. Sur la Route sans fin, les itinéraires bis se génèrent à mesure et chacun rejoint la route principale en aval.

- **29 novembre, périphériques de pilotage.** David demande « comme pour la manette, se jouer volant pédalier » et « et boite ». Configurer le volant, les pédales et le levier, y compris sur des périphériques USB distincts.

- **29 novembre, volant et comportement de la 205.** Reprendre le montage visible de profil et les premières captures, consulter plans, photos et fiches techniques. Vérifier les mains et le volant dans les deux vues, puis mesurer l’équilibre et la motricité de la 1.9 sur route.

- **29 novembre, choix du véhicule.** David demande un menu avec la voiture en 3D qui tourne, comme dans un jeu de course.

- **29 novembre, demande de David.** Diagnostiquer et corriger les 47 suites en échec. Améliorer la modélisation de la 205, notamment les textures et les feux en vue arrière, installer un pilote dans l’habitacle et fixer la pluie et la neige au pare-brise en vue intérieure.

- **0.2.372 en production** (`dd0b19a`). [Reçu du site](rapports/retrait-vignette-0.2.372/PRODUCTION.json). Après la mesure sur M5, David demande de retirer la vignette du rival sous le classement (« vire le c inutile ») et autorise sa mise en ligne. La vue poursuite rend seulement la scène principale. Les rétroviseurs du cockpit fonctionnent. [Mesures sur l’Ovale](rapports/retrait-vignette-0.2.372/CONTROLES.json).

- **C1, correctif publié en 0.2.371.** Le filtre de FERRO 0.3.41 corrige le bord en marches sous la rivale de l’Ovale. Les témoins du ciel et les deux scènes filmées sont reçus sur le M5. Le p95 dépasse le seuil de 16,7 ms sur les neuf circuits. [Réception de la candidate](rapports/ciel-c1-2026-11-29/ombres-0.2.371/RECEPTION.md).
- Réception antérieure de la **0.2.370 (C1)** poussée sur `candidat-c1-0.2.370` : code, HTML, outils et preuves.
  **36 nouvelles paires strictes reçues** : profils complets égaux, 72 pages lues, 18 soleils et 18 lunes
  entiers après dans les deux vues des neuf circuits. Nouveau témoin Cimes dégagé à 2 930 m.
  Re-réception des mêmes PNG `040d16d` / run 46268363518 réussie ; dix tests verts. La tolérance
  demande→pose est corrigée à 1 mm pour la reprojection float32, sans modifier l’égalité avant/après.
  Sur le Mac M5, les neuf circuits rendent 60 images/s dans les deux versions. Le p95 dépasse les 16,7 ms de la recette, y compris sur une page Chrome vide. Les paires vidéo de l’Ovale sont reçues de jour et au coucher. Le diagnostic relie le bord en marches au filtrage périphérique des ombres. [Réception locale sur M5](rapports/ciel-c1-2026-11-29/local-m5/RECEPTION-MAC-M5.md).
  Lors de cette réception de la 0.2.370, le runtime de `main` était en 0.2.369.
  [Réception finale de la reprise](rapports/ciel-c1-2026-11-29/RECEPTION-FINALE-C1-0.2.370.md).

- Version précédente : 0.2.369 (conduite de la 205 GTI) ; 0.2.368 = course musclée (`7078f78`) ; 0.2.367 = pilote qui sort de sa voiture en feu (`8a1e317`) ; 0.2.366 = mécaniciens en feu au box (`7145d8f`) ; 0.2.365 = image embarquée d'un rival sous la tour (`8fb6d15`) ; 0.2.364 = gros chocs qui sautent et brûlent (`bdabaef`) ; 0.2.363 = habillage télé, suite (`ba8a3eb`) ; 0.2.362 = santé en feu (`0a4563f`).
- 10 h 45 : la session Claude s'est arrêtée à 6 h 34 sur sa limite hebdomadaire (retour le 2/12 à 15 h), pendant la mesure du lot C1. Aucun code C1 écrit ; les mesures, les captures et le prompt de reprise pour ChatGPT sont poussés (`CIEL-C1-2026-11-29.md`, `PROMPT-CHATGPT-2026-11-29.md`).
- Reprise « Continuer la 205 GTI » : livraison autonome r6 revérifiée, captures récupérées et suivi documentaire actualisé ; [reçu des empreintes](rapports/205-GTI-R6-2026-11-29/reception-reprise-2026-11-29.json). Modèle déjà intégré depuis 0.2.361, conduite depuis 0.2.369, feu moteur avant depuis 0.2.364 ; conducteur, rétroviseur intérieur, vernis et échappements restent dans les lots G5 à G7. Aucun changement du jeu dans cette reprise, C1 reste actif.
- Sur le GO de David, la **0.2.371** a remplacé la 0.2.353 sur bitume.estrasse.fr. Page publique et salon vérifiés. [Reçu de production](rapports/ciel-c1-2026-11-29/ombres-0.2.371/PRODUCTION.json).
- Le dépôt GitHub `M4D135/bitume` est **public** (vu le 29/11), alors que les documents le disent privé. À trancher
  par David ; personne ne change sa visibilité sans lui.

Légende : **Fait** (version) · **En partie** · **À faire** · **Attend David**.

## Tenir cette liste

- Chaque lot met à jour sa ligne (état, version, commit) et ajoute son entrée en haut de `REPRISE.md`. Le commit est
  ensuite poussé sur `origin/main`.
- Une nouvelle demande de David entre ici, avec ses mots et sa date, avant tout code.
- Les fiches détaillées restent dans `docs/reprise/`. Cette liste ne garde que l'état et le prochain pas.

## Ordre de travail

| # | Lot | Contenu | État |
|---|---|---|---|
| 1 | B1 | Santé juste quand la voiture brûle | Fait 0.2.362 |
| 2 | TV2 | Habillage télé, suite : carte revue d'après la vidéo ; image embarquée d'un rival dans la tour ; cartouches côte à côte ; temps cible du secteur et son détenteur ; vitesse avec le nom ; voitures au stand marquées | Habillage en 0.2.363. Vignette ajoutée en 0.2.365, retirée en 0.2.372 à la demande de David. |
| 3 | X1 | Gros chocs : explosion, incendie, débris | Fait 0.2.364 |
| 4 | X2 | Pompiers et membres de l'équipe qui prennent feu, paniquent, tombent | Fait 0.2.366 |
| 5 | X3 | Pilote qui sort de la voiture en feu ; projeté par l'explosion, il prend feu | Fait 0.2.367 (au box ; en piste : attend David) |
| 6 | D1 | Conduite musclée et caméra arcade dynamique | Fait 0.2.368 (rivaux combatifs, fautes de freinage, meute, rivaux en feu au box ; caméra en 0.2.356) |
| 7 | G4 | 205 : conduite d'une traction (masse, répartition, châssis, hauteur), son rauque | Fait 0.2.369 (traction avant, châssis PhysX, IA recalée, son de quatre-cylindres ; mécaniciens à la bonne voie depuis 0.2.375, monte route à qualifier) |
| 8 | C1 | Soleil, lune et nuages visibles | Publié en 0.2.371. Ombres périphériques corrigées. 36 paires de ciel reçues aux neuf témoins, films jour et coucher reçus. Cadence au p95 encore hors seuil. [Rapport M5](rapports/ciel-c1-2026-11-29/ombres-0.2.371/RECEPTION.md). |
| 9 | N1 | Voitures PNJ dans les deux sens | Livré en 0.2.400 |
| 10 | R1 | Musique façon OutRun, avec un poste et des morceaux à changer, en Route sans fin | Trois morceaux, livré en 0.2.400 |
| 11 | T1 à T4 | Arbres denses, massifs, détaillés, photoréalistes, par biome et par saison | T1 à T3 faits (peuplement 0.2.405, modèles 0.2.406–407, vent 0.2.409, imposteurs 0.2.445/448). T4 en partie : bouleau (islande/écosse, 0.2.452), mélèze (Baïkal) et palmiers (Corail, 0.2.453), teinte par sujet et rotation/marbrure de l'atlas (0.2.452–453). Restent : variantes profondes de l'atlas T3 et validation sur deuxième GPU. |
| 12 | V1 | Marseille d'après les vrais lieux | Fait 9 décembre (0.2.453) : Vieux-Port, MuCEM, forts Saint-Nicolas/Saint-Jean, Pharo, NDG, Vélodrome, Cinq-Avenues, Le Panier, Joliette relevés (OSM/BDTRE) ; Sainte-Croix non situé le long du parcours — à trancher avec David. [Rapport](rapports/marseille-reel-2026-12-09/RAPPORT.md) |
| 13 | V2 | Larche–Vinadio d'après les vrais lieux, arrivée sur la place de Vinadio | Fait 9 décembre (0.2.453) : arrivée déplacée sur la Piazza Vittorio Veneto (s = 31 851,8), 62 bâtiments BDTRE/OSM, église, fort, parkings, station ; faux fort retiré. [Rapport](rapports/vinadio-place-2026-12-09/RAPPORT.md) |
| 14 | P1 et suivants | Effets « film » sur le GPU : A1 à A5 de `ALLEGEMENT-2026-11-28.md`, puis la suite | A1 déjà présent (filtrage spéculaire). A2 et A3 en 0.2.375 (lumière diffuse du ciel et vernis). A4 et A5 ouverts. |
| 15 | S1, M2, S2 à S5 | Climat selon la saison, grêle, les quatre saisons | S1 à S4 + M2 faits le 9 décembre (0.2.452–453) ; S5 brume de chaleur : module câblé le 9 décembre (cartes d'air chaud, été/soleil/sec) — la réfraction vraie exige une capacité FERRO (rapport brume-chaleur §7), jugement visuel à David. |
| 16 | F1 | Fumée des pneus sans boules ; anneau de l'onde de choc des explosions (FERRO) | Fait 9 décembre (0.2.452) : fumée en grumeaux irréguliers déchirés (plus de sphères), deux anneaux d'onde de choc par explosion (sol 0,95 s, air 0,6 s), objets du moteur, aucun solide PhysX. |
| 17 | G5 à G7 | 205 : conducteur et rétroviseur intérieur, vernis, feu moteur à l'avant, aperçu tournant dans le menu | caduc — la 205 est retirée du jeu le 4 décembre (David : « vire les 205 et choix vehicule, c nase on reste sur des F1 »), le lot est clos sans suite |

## Chantiers moteur et image après la 0.2.377

| Chantier | Changement à éprouver | Comment juger le résultat |
|---|---|---|
| Chargement à froid de Val-Brûlé | Attribuer le temps du premier passage aux nappes, aux arbres et à la chaussée sur une machine Linux où il dépasse 150 ms. Découper ensuite l’étape la plus longue. | Comparer plusieurs processus neufs sur le même CPU. Mesurer séparément la durée totale et la plus longue interruption du menu. |
| Route sans fin | Préparer les lots graphiques de la prochaine fenêtre en arrière-plan et les activer au passage de la borne. | Rejouer plusieurs raccords avec une 205 sur la piste principale et sur un itinéraire bis. Relever le pire intervalle entre images, la mémoire maximale et la continuité des collisions. |
| Forêts | Construire un platane de Marseille avec branches apparentes, trouées et feuilles traversées par le soleil. Comparer sa silhouette proche et lointaine avant d’étendre les espèces aux autres biomes. | Comparer à 5 et 50 m, à la même heure. Relever les triangles et le temps GPU sur le quai et en virage. [Étude des arbres](ARBRES-2026-11-28.md). |
| Éclairage des tunnels | Adapter progressivement l’exposition entre le plein soleil, le portail et le tunnel. | Suivre la luminance du bitume et du tableau de bord sur un passage aller-retour, de jour et de nuit. [Plan lumière et rendu](ALLEGEMENT-2026-11-28.md). |
| Matières et projections | Distinguer la terre humide, la boue profonde et la neige tassée par les pneus. Fondre les silhouettes des particules de fumée sous freinage. | Rejouer le même passage et frein à main par temps sec, sous le déluge et par temps de neige. Mesurer les pixels transparents et le temps GPU. |
| Poste de conduite de la GTI | Équiper la glace centrale, rattacher les caméras de capot et de pavillon aux cotes de la Peugeot et distinguer les pneus routiers au stand. | Vérifier la voiture qui suit dans la glace, les cadrages en marche avant et arrière et le coût d’un reflet sur les profils mobiles. [Intégration de la 205](205-GTI-LOTS-2026-11-28.md). |
| Circulation et ambiance | Introduire le trafic civil dans les deux sens en Route sans fin. Faire varier les rencontres avec la graine et raccorder la radio procédurale aux commandes de conduite. | Vérifier le sens des voies et la continuité aux raccords, la reproductibilité de la graine et la commande du poste à la manette. |
| Matériel | Comparer le débit d’images du cockpit sur iPhone physique sous Safari et Chrome avec celui relevé dans Xcode. Essayer des pédales indépendantes et une boîte en H. | Une même course de douze GTI, mêmes conditions et même profil. Vérifier les axes, l’embrayage, la marche arrière et le retour au point mort. |

## 1. Demandes du 29 novembre (nuit)

| Demande de David | État | Lot |
|---|---|---|
| Deux photos d'une séance qualificative télévisée, sans texte : tour de classement avec l'image embarquée d'un rival (« RUSSELL »), trois cartouches côte à côte, temps cible du secteur (« 30.599 VERSTAPPEN »), vitesse avec le nom du pilote, « P » des voitures aux stands | Fait : 0.2.363 pour les cartouches des voisins, la référence et son détenteur, le nom sur la vitesse, le badge « Stand » (« P » désigne déjà les pneus pluie) ; vignette du rival ajoutée en 0.2.365, retirée en 0.2.372 | — |
| « surtout pour la carte du circuit », avec la vidéo de la carte télé (`20261128_181022.mov`) | Fait 0.2.359, revue contre la vidéo le 29/11 : tube blanc, pastilles ; les codes des voisins sur la carte restent écartés (« pas les noms ») | — |
| « lors de gros crash aussi ça doit péter bruler etc » | Fait 0.2.364 : toute casse franche (30 m/s) met le feu, de toute voiture et dans tous les modes ; à 36 m/s la voiture saute (boule de feu, débris, bruit). Le feu d'un choc coûte de la puissance et baisse seul en 30 s au plus ; au stand, les extincteurs l'éteignent | X1 |
| « parfois meme le pompier prend feu et pars en panique en flamme puis tombe et meurs », « lui ou et d'autres membre de la team » | Fait 0.2.366 : une voiture qui arrive en feu au box peut enflammer un ou deux mécaniciens (pompier le plus exposé) ; fuite en panique au fond du garage, chute, corps qui ne bouge plus, combinaison noircie, fumée ; le pompier libre accourt et l'arrose une fois à terre. Pompiers à tous les box | X2 |
| « le pilote aussi sort du vehicule en feu si il arrive et si explosion est projeté'et prend feu bref vrai scene de panique et realisme » | Fait 0.2.367 au box : feu de 0,3 au moins à l'arrêt, le pilote sort (ponton ou portière), s'écarte côté garage, regarde, revient la voiture éteinte ; retour de flamme dès 0,6 (75 % à feu plein) : boule de feu, pilote projeté en feu, roulé au sol qui l'éteint, relevé ; voiture sans pilote, vue cockpit en poursuite le temps de la sortie. Attend David : le pilote éjecté aussi en piste ? (la voiture qui saute y est remplacée en 0,65 s, décision du 16/11 ; il faudrait garder l'épave) | X3 |
| « le coté arcade du jeu avec conduite musclee et caméra arcade dynamique » | Fait 0.2.368 : combativité par niveau (faciles 0, normaux 0,6, coriaces 1) ; rivaux qui attaquent plus près et plus souvent, plongent au freinage, font des fautes (freinent trop tard, partent large), recollent en meute ; rivaux en feu qui rentrent au box. Mesuré : +28 % de dépassements et +26 % de duels (circuit 8), contacts presque inchangés. Caméra de poursuite vivante en 0.2.356 | D1 |
| « ensuite il faudra vraiment travailler les arbres que je veux beaucoup plus denses et massifs et detaillé comme dit plus haut » ; « prend pour les arbres les modeles unreal'gratuitsnet procedure les pour generer les meme , photo realistes et plusieurs varietés selon biome biensur et saison etc » | Ramures, feuillage et populations livrés en 0.2.402–405, vent T2 en 0.2.409, imposteurs lointains T3 en 0.2.445. Suite T4 dans la [fiche arbres](ARBRES-2026-11-28.md). | T1 à T4 |
| « tu vas d'ailleurs faire une mega liste de tout ce que j'ai demandé et tout faire » | Fait : ce fichier | — |
| « tu prends en compte tout ce que je demande là ? » | Oui : tout est dans cette liste | — |
| « la map marseille on peut enorment mieux faire avec google map streetview etc pour voir les lieux , là rien à voir.. » | À faire | V1 |
| « pareil pour larche viandio » ; « surtout arrivé vinadio, il fait arriver sur la place du village , station parking bar hotels etc, les vrais go streetview » | À faire | V2 |
| « santé neuve alors que la voiture est en feu ??? » | Fait 0.2.362 : « En feu · NN % », la santé suit la puissance perdue puis le brasier | B1 |
| « on doit voir lune et soleil et nuages etc » | 36 paires sur les neuf circuits et deux scènes filmées, jour et coucher, en 0.2.371. Le contour corrigé est visible sur l’Ovale. Qualification de cadence ouverte. | C1 — [réception Mac M5](rapports/ciel-c1-2026-11-29/ombres-0.2.371/RECEPTION.md) |
| « ajoute tous les effets graphiques possibles afin de faire gerer ça au gpu mais fais tout pour rendre ce jeu bien qu'arcade, simulation photorealiste pour son look et environnement graphique decor etc, un film » | En partie (AgX, halo, reflets d'écran, ombres douces) | P1 et suivants |
| « petite musique a la outrun avec poste et changement zik possible en mode infini ? » | Fait en 0.2.400 | R1 |
| « et voitures pnj aussi » ; « dans les deux sens » | Fait en 0.2.400 | N1 |
| « assure un fichier suivi regulier sur le github pour continuer le boulot en cas de panne de tokens » | Fait : ce fichier, mis à jour et poussé à chaque lot | — |
| « la gti arrive , prepare nouvelle conduite poids etc chassi repartition hauteur bruit rauque etc pour acuellir le modele 3d chatgpt et aussi faire un le un menu selection des vehicules » | Menu : Fait 0.2.361. Conduite, poids, châssis, répartition, hauteur et son rauque : Fait 0.2.369 | G4 |
| « modele gti ok dispo sur le github » ; « c ok modele gti terminé par chatgpt » | Fait 0.2.361 : le modèle r6 roule dans le jeu, toute la grille en 205 | G4 à G7 |
| « inspire toi de ce gui pour notre jeu » (photo d'une séance qualificative) | Fait 0.2.360 : tour de classement, secteurs, cartouches | TV2 pour la suite |

## 2. Demandes du 28 novembre

| Demande de David | État | Lot |
|---|---|---|
| « la minimap aussi prend l'exemple des capture que je t'avais envoyées de la minimap de la tv » ; « que la map et les points des adversaire pas les noms » ; « pour les maps longues, il faudra faire un systeme de zoom sur zone pour permettre d'anticiper les virages » ; « ecris pas virage, juste les numeros mm le 1 » | Fait 0.2.359 | — |
| « ces ronds de fumées c'est nase ça fait vieille 3D » | Fait 0.2.358 pour les gerbes d'eau. La fumée des pneus et les projections de terre, de boue et de neige ont été reprises en 0.2.400 | F1 |
| « pas d'arc en ciel ça fait lgbt, reste plus sobre » (vignettes du menu) | Fait 0.2.356 : vignette sobre | — |
| « ça fait trop quadrillage regulier les gouttes sur ecran, faudra rendre ça plus realiste random » | Fait 0.2.357 | — |
| « pluie plus intense il faut au moins 3 niveauw de pluie dont un vraiment enervé et aussi de la grele avec grelons visibles en l'air et au sol . fonte aussi en eau au bout d'un certain temps, s'appliquer sur le climat lenjour nuit les saisons et vegetation faune flore, environnement impressionant et massifs, effet wahou a chaque circuit » ; « oui tu fais genre les 4 saisons avec un climat différent selon saison etc » | Déluge : Fait 0.2.357 (M1). Grêle et climat par saison : À faire | M2, S1 |
| Saisons : feuilles d'automne au sol « qui s'envolent au passage de la voiture », printemps « plein de fleurs partout », hiver enneigé avec « bonhommes de neiges » et « sapins de noel guirlandes lumineuses », été avec public « en tshirt short lunettes de soleil » et « vagues de chaleur » ; « eté guirlande en mode fete d'eté avec les triangles » | À faire. Fiche : `SAISONS-METEO-2026-11-28.md` | S2 à S5 |
| « go piller vampiriser toutes les bonnes idees et features ! » (LibreCorsa : idées seulement, ni code ni données) | L1 à L11 : **tous faits** — L1/L2 0.2.356, L3 en partie (M1), L4 piste vivante p64, L5 drapeaux + L6 tableau de bord 0.2.453, L7 « Revoir », L8 défis, L9 commandes (inclinaison téléphone, gâchettes adaptatives), L10 vibreurs bombés + contact multi-points p63, L11 niveaux de réalisme — lots du 9 décembre | `LIBRECORSA-IDEES-2026-11-28.md` |
| 205 GTI : « menu choix du vehicule », « fais plusieurs couleurs, si on choisit la gti on peut pas jouer avec d'autres f1, que des gti », « il faut une nouvelle gestion du vehicule car c'est pas une f1 » | Menu, six teintes, grille 100 % GTI : Fait 0.2.361. Conduite propre : Fait 0.2.369 | G4 à G7 (`205-GTI-LOTS-2026-11-28.md`) |
| « Renalt 5 GT 3 » ; « la 205 GTI et La R5 c'est pas à toi de les modéliser, chagpt s'en charge et les posera sur le dépot git » | Attend David : confirmer la R5 GT Turbo, puis son modèle sur le dépôt | — |
| « je suis en cours d'amélioration du modele de la 205 GTI avec chatgpt, attend et prend en compte toutes mes autres demande faites sur l'app claude ios » | Les demandes arrivées dans cette session sont ici. Une demande faite seulement dans une conversation de l'app, sans passer par ici, n'est pas visible | Attend David : la recopier ici si elle manque |
| Titre : « BITUME c'est bof », puis « garde bitume pour le moment » | Fait : BITUME gardé | Ne pas rouvrir le sujet |
| « Essayer AgX », puis « fais au mieux, moi je vois pas difference » | Fait 0.2.353, en ligne | — |
| Relève du matin (`PROMPT-RELEVE-2026-11-28.md`) : pistes fluides pour la F1, sans routes bosselées, et sauts amusants ; changer de circuit depuis l'aperçu du menu | Fait 0.2.347 à 0.2.350, en ligne | — |
| Route sans fin sans gel | En partie : il reste une image de 33 ms à chaque bascule de fenêtre | A5 (double tampon dans FERRO) |
| Allègement et photoréalisme (`ALLEGEMENT-2026-11-28.md`), banc enregistré façon timedemo (`BANC-TIMEDEMO-2026-11-28.md`) | Propositions. Le photoréalisme est demandé le 29/11 (« ajoute tous les effets graphiques possibles ») ; le banc attend David | P1 et suivants |

## 3. Demandes antérieures encore ouvertes (12 au 27 novembre)

États tirés des fiches citées, non revérifiés dans le code le 29/11. L'index historique complet des 47 demandes du
registre est dans `FEUILLE-DE-ROUTE-2026-11-22.md` ; les mots exacts de David sont dans `AGENTS.md`.

| Demande | État d'après les fiches | Fiche |
|---|---|---|
| Monaco « ultra fidèle » (18/11) | En partie : les deux niveaux du portail Louis-II restent à séparer avant la mise en jeu | `12-PLAN-MAITRE-RUSSIE-MONACO-PNEUS.md`, `MONACO-*.md` |
| Objectif de seize circuits (18/11) | Dix circuits fixes, dont le Grand Huit, et la Route sans fin | `22F-CIRCUITS-MEMORABLES.md` |
| Jeu en ligne « peer to peer », « pas avoir de gestion de serveur » (16 et 18/11) | En partie. Attend David : les adresses IP vues par les relais publics | lot 27 |
| Conduite « la plus fidèle et la plus logique » et « ultra fun et arcade à la fois » (18/11, lot 17) | En partie : physique p58 | `FEUILLE-DE-ROUTE.md`, D1 |
| Photoréalisme : ombres, flaques, lumière, cockpit, voiture (18/11, lots 21, 23, 25) | En partie | P1 et suivants |
| « plus de passage en tunnel, améliore eclairages dans tunnel, pas de clipping » (18/11) | En partie | lot 22 |
| Voiture fidèle à la 126 CK de RenderBlade (21/11) | En partie | `MODELE-COMPLET-126CK-2026-11-21.md` |
| Mains plus réalistes (21/11) | En partie | `MAINS-REALISME-2026-11-21.md` |
| Xbox Edge : jeu lent, conflit manette et pointeur (21/11) | En partie : aucun essai sur la console | `XBOX-EDGE-COMMANDES-2026-11-21.md` |
| Moteur natif C++ (22/11) | À faire, après cadrage | `PLAN-NATIF-CPP-MACOS-LINUX-WINDOWS-2026-11-22.md` |
| Essai sur Safari | Safari du simulateur Xcode iPhone 17 vérifié. Essai manuel sur iPhone physique ouvert | REPRISE, 0.2.351 |

## 4. Défauts repérés en travaillant

| Défaut | Où | Suite |
|---|---|---|
| Ancien dépôt sur la visière écran. La 205 projette désormais les précipitations sur le verre de la voiture | `src/jeu.js:1336` | Dépôts de pluie et de neige sur le pare-brise vérifiés sur le site |
| Le chrono GPU appelle `rendu.profile()`, absent du moteur WebGPU | `src/mesures.js:190` | Corrigé en qualification 0.2.374. Horodatage réel et réouverture du volet vérifiés. |
| La grille en ligne suit le véhicule et la teinte de l’hôte | `src/jeu.js` (`habillerGrille205`) | Corrigé en 0.2.374 |
| Au stand, les mécaniciens de la 205 suivent les quatre roues de la GTI | `src/equipe-stands.js` (`rouesService`) | Corrigé en 0.2.375 |
| La 205 garde les montes de la F1 (« SLICKS », pluie…) au HUD et au stand | `src/conduite.js` (`PNEUS`), `src/jeu.js` (HUD) | À décider : une monte « route » propre à la 205 |
| Le modèle de secours sans PhysX (`src/contacts.js`, tests Node) garde l'emprise de la monoplace (4,95 × 2,02 m) pour la 205 ; en jeu, les chocs passent par ses volumes PhysX | `src/contacts.js` | Seulement si ce modèle sert un jour en jeu |
| Le feu (moteur ou choc) n'est pas transmis en ligne : les autres machines ne voient pas une voiture distante brûler | `src/reseau.js`, paquets d'état | Avec le réseau |
| Entre IA, les gros chocs restent rares, même en course musclée (D1 : quelques contacts de 5 à 15 m/s, presque jamais au-delà) : explosions et feux de choc viennent surtout du joueur | `src/course.js` (IA) | Attend David : veut-il voir les rivaux se crasher plus souvent ? |
| L'onde de choc des explosions FERRO dessine un anneau net autour de la boule de feu (vu sur le retour de flamme du pilote, X3) : même reproche possible que les « ronds de fumées » | `src/ferro/effects.js` (FERRO, verrouillé par `FERRO.lock.json`) | Avec F1, côté FERRO |
| Les vues embarquées « arceau », « nez » et « aileron-avant » du 205 reprennent les supports de la monoplace : la caméra « arceau » est à 1,18 m, sous le pavillon du 205 | `src/jeu.js` (`ANCRAGES_CAMERAS`, `cameraEmbarquee`) | Petit lot : supports adaptés au capot et au pavillon de la 205 |

## 5. Règles pour ces lots

- Google Maps et Street View servent à regarder les lieux. On n'en copie ni image ni donnée, et on ne décalque pas.
  Emprises et relief viennent de données ouvertes (OpenStreetMap sous ODbL, avec attribution ; BDTRE ; IGN), avec leur
  provenance consignée.
- Les arbres gratuits d'Unreal donnent la méthode : squelette, branches, cartes de feuilles, imposteurs au loin. Ni
  maillage ni texture importés ; tout est généré par le code, comme le reste du décor.
- Musique façon OutRun : compositions originales et procédurales, aucune mélodie reprise. La règle « pas de musique
  sauf à l'écran titre » (12/11) cède en Route sans fin seulement, avec un poste qu'on peut couper.
- Tout reste procédural, sauf les voitures livrées par ChatGPT (`modeles/`, lecture seule). `src/ferro/*` suit
  `FERRO.lock.json`. Mise en ligne seulement sur un GO de David.
