# BITUME — reprise courte

## 28 décembre 2026 · Arbres progressifs sur macOS 0.2.23 (26) et Windows 0.2.23 (20)

- **En ligne** — Dépôt `e7cc0169` depuis le Spark après les qualifications [de la simulation](https://github.com/M4D135/bitume/actions/runs/52360557629) et [Windows](https://github.com/M4D135/bitume/actions/runs/52360557363). [Fiche Estrasse](https://index.estrasse.fr/jeux/bitume/#versions) mise à jour en `0393e74b`. Accueil, redirection et manifeste identiques par HTTPS. Les douze ZIP de Bitume et les six ZIP officiels du portail ont les empreintes attendues. Salon actif. Les applications 0.2.22 et 0.2.23 ont la même simulation et peuvent jouer ensemble.
- **Retrait du jeu Web** — L’ancienne URL `/bitume.html` renvoie vers les téléchargements. Le catalogue et les archives d’Estrasse sont réservés aux membres. Les mises à jour natives restent disponibles sur le domaine de BITUME.
- **Qualification** — Sur le commit des exécutables, le test de décor de Val-Brûlé a mesuré 159,7 ms sur GitHub puis 86,2 ms sur le Spark. La qualification complète du commit publié a réussi sur GitHub avec le seuil initial de 150 ms.
- **Rendu natif** — Les silhouettes et les branches se partagent progressivement les pixels à l’approche. Pour un arbre de 12 m et de graine 0,5, la transition commence à 98 m et finit à 56 m. Sur trois arbres isolés, en 960 × 540 avec un pas de 1 m, le pic de variation dans la zone centrale passe de 55 726 à 6 092 pixels. Le tramage peut se voir sur le ciel à fort grossissement.
- **Essais** — [Construction Windows](https://github.com/M4D135/bitume/actions/runs/52357572590) depuis `e8c49488`. Direct3D 11 logiciel sur GitHub Actions, 42 programmes FXC. Les deux ZIP reprennent les 141 fichiers testés. La variante autonome ajoute Node.js et sa licence vérifiés par SHA-256. Cadence sur GPU Windows physique à mesurer. Sur Apple M5, 240 images en 1080p sous la pluie, temps GPU médian de 8,12 ms et 95e centile de 9,36 ms. Le comparatif avec la 0.2.22 montre un surcoût médian de 1,3 ms sur le sec et de 1,6 ms sous la pluie.

## 28 décembre 2026 · Web 0.2.535, macOS 0.2.22 (25) et Windows 0.2.22 (19) en ligne

- **Publication** — Le [jeu](https://bitume.estrasse.fr/) et les [téléchargements](https://bitume.estrasse.fr/versions.txt) correspondent au commit `82dbdc17`. Dépôt depuis le Spark à la demande de David après les qualifications [Web](https://github.com/M4D135/bitume/actions/runs/52291840665) et [Windows](https://github.com/M4D135/bitume/actions/runs/52291840663). Accueil, jeu, manifeste et trois ZIP retéléchargés par HTTPS et identiques aux fichiers préparés. Le salon répond. La page 0.2.535 et les applications 0.2.22 partagent la nouvelle empreinte. Pour les rejoindre, mettre les anciennes applications à jour.
- **Caméra de passage** — Un seul poste après le départ de chaque démo. Position, angle, focale et micro fixes. Le réalisateur attend la dernière voiture puis laisse les moteurs s’éloigner pendant au moins 2,6 secondes et jusqu’à 85 mètres. Il passe ensuite aux autres vues. Le plan ignore les abandons, les stands et les voitures arrêtées depuis plus de cinq secondes.
- **Essais** — Un seul passage compté pour chacun des neuf circuits et sur la Route sans fin. Vérification du cadre à chaque pas et captures Metal sur le Grand Huit. Sur le PC Windows 11 avec Intel Graphics, les deux variantes ont terminé la validation hors écran en mode muet. Les 143 fichiers de l’archive autonome, dont les 141 de la version standard, correspondent aux fichiers testés.
- **Décor de Marseille** — Le premier essai de `marseille-lieux` a dépassé le plafond de 700 ms sur GitHub (789,8 ms) et sur le Mac chargé (1 212 ms). Même commit et même plafond au second essai réussi sur GitHub. Mesures locales de 480,2 ms sur le Spark et de 635,1 ms sur le Mac après les simulations.

## 28 décembre 2026 · Web 0.2.534, macOS 0.2.21 (24) et Windows 0.2.21 (18) en ligne

- Le [site](https://bitume.estrasse.fr/) et les [trois téléchargements](https://bitume.estrasse.fr/versions.txt) correspondent au commit `380d7b9f`, déployé depuis le Spark à la demande de David après les qualifications [Web](https://github.com/M4D135/bitume/actions/runs/52272716358) et [Windows](https://github.com/M4D135/bitume/actions/runs/52272716350). Accueil, jeu, manifeste et trois ZIP retéléchargés par HTTPS et identiques aux fichiers préparés. Le salon répond. La page 0.2.534 et les applications 0.2.21 partagent la nouvelle empreinte. Pour les rejoindre, mettre les anciennes applications à jour.
- **Grand Huit** — L’ombre suit la surface sous la voiture. Après une chute au saut, le pilote repart au moins 55 m avant le tremplin pour reprendre de la vitesse. Les rivaux peuvent se dégager d’un mur. Sur les neuf circuits, le drapeau jaune signale le danger sans ralentir le peloton.
- **Démos et décor** — Plans plus bas, jusqu’à douze moteurs placés en stéréo par rapport à la caméra extérieure, avec distance et effet Doppler. Sur Mac et Windows, arbres et buissons en volume de près et silhouettes au loin. Les immeubles courants de Marseille gardent une seule façade au loin.
- **Essais** — Deux sauts PhysX à 80 et 105 km/h, remise en piste et reprise des rivaux, alertes sans bridage. Sur le PC Windows 11 avec Intel Graphics, compilation des 42 shaders et validation des neuf circuits, des deux démos, de la pluie et de l’écran partagé avec WebView2 et Node. Capture fixe du tremplin identique à l’octet près. Mixage vérifié hors ligne sur PC, sans écoute des haut-parleurs.

## 24 décembre 2026 · 0.2.20 en ligne (page Web inchangée, 0.2.533)

- **En ligne** (commit `f218bdbf`) : [accueil](https://bitume.estrasse.fr/), [versions.txt](https://bitume.estrasse.fr/versions.txt), ZIP macOS 0.2.20 (23), Windows 0.2.20 (17) et sa version autonome. Accord de David le 24/12 (« Publier »), dépôt depuis le Mac après [qualification Web](https://github.com/M4D135/bitume/actions/runs/51640154238) et [construction Windows](https://github.com/M4D135/bitume/actions/runs/51640159212). Rien ne change dans `src/` : la page reste en 0.2.533, et les applications 0.2.18, 0.2.19 et 0.2.20 se rejoignent en ligne (même empreinte dans `physique-p65.js`). Contrôle après dépôt : les trois paquets retéléchargés depuis l’adresse publique sont conformes, la page du jeu est identique à celle du commit, et la vraie mise à jour, lancée sur une copie de la 0.2.18 (21) installée chez David, donne la 0.2.20 (23) avec une signature valide.
- **Ce que seule la page Web montrait arrive dans les applications**, avec les mêmes modules de `src/`.
  - Arrêt au stand : cric, mécaniciens, roues démontées et reposées, sur les neuf circuits et à la station de la Route sans fin.
  - Voiture en feu au stand : extincteurs, pilote qui sort, mécanicien parfois en flammes. La vue du cockpit passe dehors quand le pilote quitte la voiture.
  - Explosion en piste : le pilote est éjecté, puis s’éloigne.
  - Grêle l’été sous la pluie : grêlons en l’air et au sol, qui fondent en eau. La route devient glissante, comme sur le Web.
  - Aurores boréales la nuit, sur Nord-Atlantique.
  - Drapeaux jaune, bleu et vert, voiture de sécurité virtuelle. La simulation bridait déjà la voiture du joueur à 110 puis 90 km/h sans rien afficher. Le drapeau bleu ne se montre que quand l’autre voiture arrive à moins de 120 m derrière ; la page le garde presque un tour.
- **Où.** [scene.js](natif/macos/physique/scene.js) convertit les objets des modules Web en une table lue par [Scene.hpp](natif/macos/Scene.hpp), commun aux deux applications ; [scene.cjs](natif/macos/scene.cjs) écrit les 17 formes de `personnages.btd`. Grêle et aurores : `perles` et `forceAurore` dans [Piste.metal](natif/macos/Piste.metal). Drapeaux : `drapeaux` dans [course.js](natif/macos/physique/course.js), rangés avec les feux stop, `lireDrapeaux` dans [Types.hpp](natif/macos/Types.hpp), `alerteDrapeau` dans [Feux.hpp](natif/macos/Feux.hpp).
- **Images de contrôle**, Mac et Windows : `--stand s` (secondes de service), `--feu 1` avec `--stand`, `--ejecte s` (secondes depuis l’explosion). Aurore : cinquième circuit, `--moment 3 --vue 0 --abscisse 1500`.
- **Contrôles du 24/12.** Mac : compilation, essais de `verifier.sh` et les 14 essais d’intégration, réussis ; images regardées : arrêt au stand sur les neuf circuits et à la station, incendie, pilote éjecté, grêle, aurore, drapeaux à deux joueurs. Windows : compilation croisée et essais réussis. Ancien et nouveau moteurs comparés pas à pas (1 440 pas, douze voitures, neuf circuits) : identiques par temps sec et sous la pluie d’automne ; seul l’été pluvieux change, à cause de la grêle.
- **Fluidité sur le Mac de David**, carte graphique par image en 1080p, profil Max : sous la grêle 5,16 → 5,12 ms ; par temps sec 2,72 → 2,86 ms au mieux des passages, sur un Mac occupé par d’autres travaux.
- **Images Windows** produites par GitHub (rendu logiciel) et regardées : arrêt au stand, incendie, pilote éjecté, stand de l’ovale l’hiver, grêle, aurore, et les écrans habituels.
- **Relecture du Spark** : douze remarques, une seule réelle, laissée pour plus tard : quand le pilote est sorti, l’ombre de son casque reste dans la voiture (`piecesOtees` ne connaît que le groupe du sommet, `piecePilote` lit aussi la matière ; [Piste.metal](natif/macos/Piste.metal)).
- **Vu, non étudié** : dans une image d’essai sans joueur, une voiture de l’ordinateur reste arrêtée dans l’herbe près de la sortie des stands pendant la voiture de sécurité. C’est la simulation commune de `src/`, donc aussi la page Web.
- **À confirmer par David** : la grêle, trop forte ou trop faible, et la route glissante qui va avec ; la fluidité et le rendu sur un vrai PC Windows.

## 24 décembre 2026 · 0.2.19 en ligne (page Web inchangée, 0.2.533)

- **En ligne** (commit `59fce66c`) : [accueil](https://bitume.estrasse.fr/), [versions.txt](https://bitume.estrasse.fr/versions.txt), ZIP macOS 0.2.19 (22), Windows 0.2.19 (16) et sa version autonome. Accord de David le 24/12 (« Publier »), dépôt depuis le Mac après [qualification Web](https://github.com/M4D135/bitume/actions/runs/51580707860) et [construction Windows](https://github.com/M4D135/bitume/actions/runs/51580712653). Rien ne change dans `src/` ni dans la physique : la page reste en 0.2.533, et les applications 0.2.18 et 0.2.19 se rejoignent en ligne (même empreinte dans `physique-p65.js`). Contrôle après dépôt : les trois paquets retéléchargés depuis l’adresse publique sont conformes, la page du jeu est identique à celle du commit, et la vraie mise à jour, lancée sur une copie de la 0.2.18 (21) installée chez David, donne la 0.2.19 (22) avec une signature valide.
- **Les quatre saisons dans les applications** (demande du 28/11, sur la page Web depuis le 9/12).
  - Hiver : sapins de Noël illuminés, bonshommes de neige, guirlandes d’ampoules au-dessus de la piste et devant les tribunes, bonnets du public. Marseille et l’ovale, sans neige, ont les sapins et les guirlandes.
  - Printemps : fleurs par nappes dans l’herbe, un feuillu sur trois et un buisson sur deux en fleurs.
  - Été : fanions, public en t-shirt, short et lunettes de soleil, chaussée qui brille et tremble au loin par temps sec.
  - Automne : feuilles mortes en amas au bord de la piste et dans l’herbe, feuilles qui tombent des arbres, envol au passage de chaque voiture, plus lourd sous la pluie.
  - La nuit, les phares éclairent aussi la face des décors tournée vers la voiture (murets, poteaux, tribunes, fanions, bonshommes de neige) : ils restaient sombres sur un sol éclairé.
- **Où.** [fetes.cjs](natif/macos/fetes.cjs) écrit `<circuit>-hiver.btd` et `<circuit>-ete.btd` ; pour les refaire sans tout l’export : `node natif/macos/fetes.cjs <Resources> [circuit]`, 10 à 20 s par circuit. [Feuilles.hpp](natif/macos/Feuilles.hpp) calcule les feuilles, une fenêtre par joueur. Le reste est dans [Piste.metal](natif/macos/Piste.metal) (`herbe`, `arbre`, `environnement`, `mirage`, `feuilleMorte`). Windows lit les mêmes sources.
- **Contrôles du 24/12.** Mac : compilation, `verifier.sh`, `reflet`, `pixels` et les essais d’intégration, réussis ; images regardées sur les neuf circuits l’hiver, de jour et de nuit, sous la pluie, à deux et quatre joueurs et sur la Route sans fin. Windows : compilation croisée et essais réussis ; compilation FXC réussie sur GitHub, images des quatre saisons regardées, semblables à celles du Mac. Deux relectures du Spark : cinq remarques écartées après vérification, puis « aucun défaut » sur les derniers changements.
- **Fluidité sur le Mac de David**, profil Max en 1920 × 1200, trois passages alternés avec la 0.2.18 : printemps 149 → 144 images/s, été 121 → 129, automne 111 → 110, hiver sur Nord-Atlantique 113 → 124. D’un passage à l’autre l’écart atteint 20 %, le Mac servant aussi à autre chose : pas de baisse mesurable, sans plus de précision.
- **À confirmer par David** : la quantité de feuilles, de fleurs et de décors de Noël ; la fluidité et le rendu sur un vrai PC Windows, vus seulement sur le rendu logiciel de GitHub.

## 23 décembre 2026 · 0.2.18 en ligne (web 0.2.533)

- **En ligne** (commit `14d6ccc0`, page `0.2.533`) : [accueil](https://bitume.estrasse.fr/), [versions.txt](https://bitume.estrasse.fr/versions.txt), ZIP macOS 0.2.18 (21), Windows 0.2.18 (15) et sa version autonome. Accord de David le 23/12 (« Publier »), dépôt depuis le Mac après [qualification Web](https://github.com/M4D135/bitume/actions/runs/51412118152) et [construction Windows](https://github.com/M4D135/bitume/actions/runs/51408604794). 400 suites réussies du premier coup sur `21910493`, aux mêmes fichiers du jeu ; l’envoi d’avant avait montré le banc `troll-assemble` resté sur l’ancienne ligne du clavier, corrigé, et un échec isolé de `effets-allocation`, sur un fichier non modifié. Contrôle après dépôt : les trois paquets retéléchargés depuis l’adresse publique sont conformes, la page du jeu est identique à celle du commit, et la vraie mise à jour, lancée sur une copie de la 0.2.15 (18) installée chez David, donne la 0.2.18 (21) avec une signature valide.
- **Gêne derrière la visière**, vue cockpit, Mac et Windows (demande du 19/12). Soleil de face : voile au ras de l’horizon, léger en haut de la visière en plein jour, un peu plus marqué l’été, simple lueur quand une montagne cache l’astre, nul à l’ombre, dans un tunnel, dos au soleil et la nuit. L’ombre est lue en points fixés à la route sur le dernier tiers de seconde : entre les arbres, le voile varie en douceur au lieu de clignoter. Neige : les flocons se collent et fondent, ceux qui tombent s’allongent avec la vitesse. Réglage **Gêne sur la visière**, 0 à 200 %, qui remplace **Gouttes sur la visière** ([Visiere.hpp](natif/macos/Visiere.hpp), [Piste.metal](natif/macos/Piste.metal), `voileSoleil`, `lueurSoleil`, `floconColle`). Contrôle par l’image dans [graphismes.mm](natif/macos/tests/graphismes.mm).
- **Arceau.** Ses quatre jambes traversent le capot par une platine qui en suit la courbure ([voiture.js](src/voiture.js), `platine`).
- **Page Web.** Une touche relâchée pendant une absence du clavier de moins de 350 ms ne reste plus enfoncée. Limite connue : avec plusieurs touches tenues, une plus ancienne relâchée pendant l’absence peut rester enfoncée, le navigateur ne donne pas l’état du clavier.
- **Santé.** La jauge arrive à zéro quand la voiture explose sur circuit ([feu-moteur.js](src/feu-moteur.js), `jauge`) ; la puissance garde sa loi.
- **Démonstration du Web.** « Sous la neige » quand il neige, comme sur les versions natives.
- **Contrôles du 23/12.** Mac : compilation, `verifier.sh` et les 14 essais d’intégration, réussis. Windows : compilation croisée et essais réussis ; compilation FXC réussie sur GitHub, images de la visière regardées : voile doré face au soleil bas, rien de dos, flocons collés sous la neige. Web : 1 680 essais ; `decor`, `decor-allocation`, `nappes-decor` et `marseille-lieux` ne dépassent que leur chronomètre, sur un Mac chargé, et aucun ne charge un fichier modifié ici. Empreinte de la voiture renouvelée ([voiture-identite.test.mjs](verifications/voiture-identite.test.mjs)) : seul `robe-arceau` change. Voile du soleil : 0,49 ms en 3024 × 1964, 0,16 ms en 1080p, et 0,35 niveau sur 255 au plus d’une image à l’autre sous les arbres.
- **À confirmer par David** : la gêne du soleil bas et de la neige en jouant, trop forte ou trop faible (réglage **Gêne sur la visière**). Sous Windows, elle n’a été vue que sur le rendu logiciel de GitHub, jamais sur un vrai PC.
- Les applications 0.2.17 ne rejoignent plus les parties de la page 0.2.533 : les trois versions sont publiées ensemble.

## 23 décembre 2026 · 0.2.17 en ligne (web 0.2.530)

- **En ligne** (commit `1f6d9a71`, page `0.2.530`) : [accueil](https://bitume.estrasse.fr/), [versions.txt](https://bitume.estrasse.fr/versions.txt), ZIP macOS 0.2.17 (20), Windows 0.2.17 (14) et sa version autonome. Accord de David le 22/12 (« Publier »), dépôt depuis le Mac après [qualification Web](https://github.com/M4D135/bitume/actions/runs/51186672656) et [construction Windows](https://github.com/M4D135/bitume/actions/runs/51186677748). 398 suites ; le lot 4 est passé au second essai, le décor de Route-des-Cimes ayant pris 154 ms pour 150 au premier.
- **Mise à jour refusée sur Mac.** Le ZIP macOS 0.2.16-19 en ligne contenait une application restée en 0.2.15 (18), que le jeu refusait à raison. [versions.py](tools/publication/versions.py) sait l’ouvrir ; [deposer.sh](deposer.sh) le fait maintenant avant tout envoi. Ne plus écrire `versions.txt` à la main : passer par `versions.py` puis `publication.py`. Contrôle après dépôt : les trois paquets retéléchargés depuis l’adresse publique sont conformes, et la vraie mise à jour, lancée sur une copie de la 0.2.15 (18) installée chez David, donne la 0.2.17 (20) avec une signature valide.
- **Pause toute seule.** Sur Mac, chaque programme lancé ailleurs prend le clavier 11 à 41 ms pour un contrôle de sécurité. La course ne se suspend plus qu’après 350 ms d’absence ou un vrai changement d’application ([Presence.hpp](natif/macos/Presence.hpp)) ; même délai sous Windows et dans la page.
- **Feu et explosion.** Les chocs s’additionnent d’un passage au box à l’autre (`_fatigue`, [degats.js](src/degats.js)). À bout, ou dès 30 m/s, le moteur prend feu ; après 8 s de plein brasier la voiture explose, dès 36 m/s elle explose aussitôt ([course.js](src/course.js), `exploser`). En course : abandon, épave, résultats 5 s plus tard. Arcade, chrono et en ligne : retour en piste à neuf. Rendu commun Mac et Windows dans [Feux.hpp](natif/macos/Feux.hpp) et [Deflagrations.hpp](natif/macos/Deflagrations.hpp). Un tour sans accident reste identique : records et fantômes gardés.
- **À confirmer par David** : la pause en pleine partie, l’écoute de l’explosion, la fréquence des feux en course. Sous Windows, le feu n’a été vu que sur le rendu logiciel de GitHub, jamais sur un vrai PC.
- Les applications 0.2.16 ne rejoignent plus les parties de la page 0.2.530 : les trois versions sont publiées ensemble.

## 19 décembre 2026 · 0.2.16 en ligne (web 0.2.529)

- **En ligne** (commit `1e8a4d76`, page `0.2.529`) : [accueil](https://bitume.estrasse.fr/), [versions.txt](https://bitume.estrasse.fr/versions.txt), ZIP macOS 0.2.16 (19) et Windows 0.2.16 (13). La mise à jour dans le jeu propose 0.2.16.
- **Contenu 0.2.16** : gerbes d’eau aux pneus ; manette avec vibrations (Windows/Mac, XInput fiable) ; ombres d’arbres stabilisées ; signature `M4D135` + logo GitHub ; cadence visible en démo (F9/⌘I Mac, F11/F12 Windows) ; son des passages depuis la caméra fixe, rivaux plus audibles, échos (couvert/tunnel, tribunes) ; gouttes d’écran plus gênantes.
- **À confirmer sur PC** : recompiler les CSO Piste.hlsl (ombres + visière), mesurer `--mesure 245 --chronologie --circuit 0 --moteur web --muet` vs 0.2.15, essai manette réel, contrôle visuel pluie/neige/soleil bas. Windows autonome reste en 0.2.15.

## 19 décembre 2026 · macOS 0.2.15 et Windows 0.2.15

- [Accueil en production](https://bitume.estrasse.fr/), [versions.txt](https://bitume.estrasse.fr/versions.txt) et les trois ZIP 0.2.15 publiés depuis le Spark au commit `2a79b58d72a406148d160b06f6f583e4d9bea4c2` après [qualification sur main](https://github.com/M4D135/bitume/actions/runs/50469888052) et [construction Windows](https://github.com/M4D135/bitume/actions/runs/50469888008). La première tentative de la qualification avait échoué sur une mesure de temps : construction du décor de Val-Brûlé à 155 ms pour 150, sans changement du Web ; la seconde est passée. La page Web reste la 0.2.528, à l’identique. 16 contrôles du site réussis : pages, paquets téléchargés en entier, empreintes et salon.
- **Mise à jour depuis le jeu.** macOS 0.2.15 (18) et Windows 0.2.15 (12) lisent [versions.txt](deploiement/versions.txt) sur le site au lancement, si **Rechercher au lancement** est actif, et annoncent une nouvelle version sur l’accueil. Touche **U** sur l’accueil ; Mac : Réglages › Mise à jour ; Windows : Réglages › Image › Écran › Mise à jour. Le paquet est contrôlé par son empreinte SHA-256 ; aucune donnée du joueur n’est envoyée. L’ancienne version attend la première image de la nouvelle ; si celle-ci plante ou reste muette 90 s, elle se remet en place. Code commun dans [MiseAJour.hpp](natif/macos/MiseAJour.hpp) ; Mac : [MiseAJourMac.hpp](natif/macos/MiseAJourMac.hpp) ; Windows : [Archive.hpp](natif/windows/Archive.hpp), [Remplacement.hpp](natif/windows/Remplacement.hpp) et [MiseAJourWin.hpp](natif/windows/MiseAJourWin.hpp). Les joueurs de la 0.2.14 installent la 0.2.15 à la main une dernière fois.
- **Essais réels.** Sur le PC, passage de 0.2.15 à une 0.2.16 d’essai depuis le menu en 3 s ; quand la nouvelle plante ou se bloque 90 s, l’ancienne revient seule, sans fichier changé. Sur le Mac, avec la vraie application et un site local : 0.2.16 installée ; nouvelle version qui plante ou se bloque 90 s : 0.2.15 remise, signature valide. Quitter l’ancienne pendant la relance : elle attend la réponse de la nouvelle avant de se fermer, et peut encore se remettre en place si celle-ci plante.
- **Outils de publication.** [tools/publication](tools/publication) : `versions.py` écrit `deploiement/versions.txt` et le fait relire par le lecteur du jeu ([manifeste.cpp](natif/macos/tests/manifeste.cpp)) ; `publication.py` met l’accueil et le manifeste à jour ; `tester.py` essaie le tout hors ligne, [deposer.sh](deposer.sh) compris. Le dépôt publie `versions.txt` et refuse une archive absente, de taille ou d’empreinte différente.
- **Sons du PC.** David : « ils sont insupportable trop aigus ». [SonWin.hpp](natif/windows/SonWin.hpp) reprend l’équilibre du Mac ([Son.hpp](natif/macos/Son.hpp)) : réglage **Aigus** dans l’onglet Son ; sur les haut-parleurs intégrés d’un portable, les aigus reculent et le bas remonte d’eux-mêmes. Mesures bonnes ; David n’a pas encore écouté : son PC a toujours la 0.2.13.
- **Gouttes de pluie.** Les gouttes blanches en travers de l’écran deviennent transparentes ([Piste.metal](natif/macos/Piste.metal)), vues sur Mac et PC.
- **Geste de la boîte.** Nouveau geste de la main droite, bon en images ; à voir à 120 i/s, en vue arceau et volant en butée.
- **Cadence.** Les 60 i/s constants en Max sous la pluie sur le PC ne sont pas encore atteints : en 0.2.14, 59,96 i/s sur 245 s, dont 14 images de plus de 25 ms quand la puce graphique baisse sa fréquence.
- **À suivre, lot 0.2.16.** Gerbes d’eau sous les roues, manette complète avec vibrations comme sur le Web, jambes de l’arceau ([MEGA-LISTE](docs/reprise/MEGA-LISTE-2026-11-29.md)).

## 19 décembre 2026 · Web 0.2.528, macOS 0.2.14 et Windows 0.2.14

- [Accueil en production](https://bitume.estrasse.fr/) et [Web 0.2.528](https://bitume.estrasse.fr/bitume.html) publiés depuis le Spark au commit `ec03a1748ee17f1be4f7ab5b9b116cf463160bb3` après [qualification sur main](https://github.com/M4D135/bitume/actions/runs/50435884684) et [construction Windows](https://github.com/M4D135/bitume/actions/runs/50435884648). Les trois ZIP téléchargés correspondent au [manifeste](deploiement/publications.sha256). Les deux ZIP Windows du site ont été [téléchargés, extraits et joués](https://github.com/M4D135/bitume/actions/runs/50437730119) sur Windows Server 2025, sans carte graphique. Course WebGPU à 12 voitures lancée depuis la page en ligne dans un navigateur Chromium, sans erreur.
- **Démonstration de l’accueil.** Après cinq secondes sans geste, macOS et Windows lancent une course à douze voitures jusqu’au drapeau, puis une autre, sur les neuf circuits. La Route sans fin, une fois sur dix, montre une seule voiture pendant trois minutes au plus. [Realisateur.hpp](natif/macos/Realisateur.hpp) est commun aux deux ; il choisit voiture, caméra et poste de bord de piste. Réglage **Démo sur l’accueil**. La pluie, le vent et la faune ne sont plus figés sous les feux de départ.
- **Geste de la boîte.** La simulation et l’affichage changeaient bien de rapport ; la main droite restait immobile dans les cockpits natifs. Elle reprend le geste du [poste Web](src/poste-pilotage.js), à 2 µm près, sur macOS et Windows.
- **Son.** Le [V12 natif](natif/macos/Son.hpp) avait trop d’aigus. Windows sort par WASAPI partagé, sinon par WinMM ; `--son brut` évite les effets du pilote.
- **Marseille.** Le [bâti natif](natif/macos/DECOR.md) porte 5 304 immeubles et ouvrages : emprises IGN et OpenStreetMap, toits, balcons, embrasures, devantures, forts, Major, MuCEM. [Sources et licences](docs/references/marseille-2026/README.md). Aucune photo de la ville ne figure dans le projet : couleurs et façades sont interprétées.
- **Scintillements.** Biais des ombres recalculé, aucune face confondue sur 214 426 paires examinées. [Mesure](natif/macos/tests/scintillement.cjs) par glisses d’un millimètre.
- **Windows plus léger.** Le ZIP passe de 72,1 à 34,2 Mo et le dossier de 230,6 à 51,1 Mo, sans perte : WebView2 remplace node.exe, décor et voitures sont compressés. Une version autonome (68,7 Mo) garde Node.js pour les PC sans WebView2.
- **Cadence Windows.** Chaque image avance d’un nombre entier de durées d’affichage ; les voitures lointaines emploient des maillages allégés sous le demi-pixel. La carte d’ombres ignore les objets dont l’ombre ne se voit pas ; le reflet de la route n’est plus dessiné derrière la coque et les pneus avant. Preuve au pixel près dans [reflet.mm](natif/macos/tests/reflet.mm).
- **Points sombres sous Windows.** Dans le rendu logiciel de GitHub, jusqu’à un pixel de route sur sept prenait une autre matière : le code de surface, comparé par « == », revenait de l’interpolation à un arrondi près. Corrigé dans [Piste.metal](natif/macos/Piste.metal), image du Mac inchangée. La 0.2.13 porte ce défaut ; il n’a pas été vu sur la puce Intel du PC d’essai, les cartes NVIDIA et AMD n’ont jamais été essayées.
- **Ouverture sous Windows.** Le titre et « Chargement du jeu » s’affichent dès le lancement ; le tout premier prend jusqu’à dix secondes, le temps que WebView2 crée son profil. Ouvert depuis l’archive, le programme dit de la décompresser.
- **Qualification Windows sans PC.** [qualification-natif-windows.yml](.github/workflows/qualification-natif-windows.yml) construit le jeu sur Windows Server 2025, compile les 38 shaders par FXC, passe les essais et rend menus, démonstration et circuits sur le rendu logiciel. Essais à part sur la même machine : paquet marqué comme téléchargé dans un dossier accentué, clics de souris, fermeture à l’accueil et en pleine démonstration. **Reste à faire sur un vrai PC :** 60 i/s en Max sous la pluie, écoute du son, manettes, cadence sur 245 s. Dernière mesure, build 9 : 59,98 i/s, 3 intervalles de plus de 25 ms en 90 s.
- Les applications 0.2.13 ne rejoignent plus les parties de la page 0.2.528 : les trois versions sont publiées ensemble.
- **Relevé, non corrigé.** En hiver, hors littoral, la démonstration du Web annonce « Sous la pluie » alors qu’il neige (`src/jeu.js`, légende des plans). Les versions natives disent « Sous la neige ». Corrigé dans la 0.2.18.

## 18 décembre 2026 · Accueil commun et premier paquet Windows

- [Accueil en production](https://bitume.estrasse.fr/) et [Web 0.2.527](https://bitume.estrasse.fr/bitume.html) publiés depuis le Spark au commit `61740b66a71104fd6e877c63ba35c8588228ccda` après [qualification sur main](https://github.com/M4D135/bitume/actions/runs/50283485793). Le lot 4 est passé à la deuxième tentative sans modification du seuil de 150 ms. Les deux ZIP téléchargés correspondent au [manifeste](deploiement/publications.sha256). Départ WebGPU dans Chrome à douze voitures depuis le nouvel accueil.
- [Windows x64 0.2.13 build 7](natif/windows/README.md) en Direct3D 11 sur Intel Graphics, 1 920 × 1 200, Max, pluie, rétros et MSAA 4×. Sur 245 s, 14 688 présentations pour 14 704 rafraîchissements, 59,95 i/s, 12 intervalles supérieurs à 25 ms et un maximum de 59,17 ms. Recompilation sur Windows et 24 captures identiques au paquet sur le même PC.
- macOS arm64 0.2.13 build 16 sur M5, 3 420 × 2 214, Max sous la pluie. Tour complet en 198,12 s à 60,000 i/s. La première image est sans date. Les 11 888 présentations horodatées sont espacées de 16,68 ms au plus.
- Les modules p65 installés sur les deux machines ont pris un départ commun via le salon public avec le transport Node sur chaque poste. Restent à vérifier la partie depuis les deux interfaces natives, les manettes physiques et d’autres GPU. Le Mac est signé localement sans notarisation. Le binaire Windows est non signé.

## 18 décembre 2026 · BITUME Metal 0.2.13 sur macOS

- Le soleil rasant étirait les trous des ombres en bandes dans les arbres vus de côté. Le [rendu Metal](natif/macos/Piste.metal) module leur contraste selon l’angle, la hauteur et la densité du feuillage. Le sol conserve les ombres portées. Les [deux branches basses des hêtres](natif/macos/Canopee.hpp) suivent aussi des courbes distinctes.
- Le [pont de simulation](natif/macos/physique/course.js) transmet maintenant le freinage des douze monoplaces. Les quinze lentilles du feu stop s’allument ensemble sur la bonne voiture. Le saute-vent est plus transparent de face.
- Refaire la [construction complète](natif/macos/README.md) pour régénérer le modèle et la physique. Les [sondes Metal](natif/macos/tests/graphismes.mm) contrôlent le contraste en lumière rasante et la séquence relâché, freinage du rival, freinage du poursuivant, sur le sec et sous la pluie.

## 18 décembre 2026 · BITUME Metal 0.2.12 sur macOS

- Le capot de la monoplace de course recouvrait les deux sorties hautes. Le [nouveau raccord](natif/macos/Echappements.cjs) déporte chaque axe de 80 mm vers l’extérieur et relie le bloc aux tuyères par deux coudes et deux brides. Les lèvres en inox entourent un conduit sombre de 136 mm de profondeur.
- Le [contrôle à l’export](natif/macos/tests/echappements.cjs) vérifie la séparation des triangles et le centrage des quatre jets. Le maillage de la monoplace et les sorties des flammes utilisent les mêmes cotes. La vue cockpit du poursuivant a été vérifiée sur le sec et sous la pluie.
- Refaire la [construction complète](natif/macos/README.md) pour remplacer les ressources de la 0.2.11.

## 18 décembre 2026 · BITUME Metal 0.2.11 sur macOS

- Le [module du jeu Web](src/echappement.js) pilote à nouveau les détonations, les crépitements et les ratés du rupteur. [Le pont natif](natif/macos/physique/pots.js) associe au même pas de simulation les impulsions sonores et les quatre jets de chaque monoplace.
- La coupure du V12 dure 40 ms en cas de changement de rapport ou de raté. Depuis le cockpit, les pots du joueur restent audibles et les flammes des concurrents restent visibles.
- Refaire la [construction complète](natif/macos/README.md) pour régénérer les positions des sorties et le module de physique. Les essais natifs vérifient les impulsions, le mélange sonore et la visibilité en poursuite et en cockpit.
- La comparaison stricte de prairie sous la pluie a varié de 32 à 5 pixels différents sur 4 315 520 160 aux champs de vision extrêmes. Sur une troisième mesure, les sept écarts ont disparu en redessinant les mêmes poses à temps fixe. Garder la tolérance zéro pour détecter les écarts reproductibles.

## 18 décembre 2026 · BITUME Metal 0.2.10 sur macOS

- La [prise du volant](natif/macos/Prise.cjs) replie les doigts derrière la jante et marque les jointures. L’export calcule les ombres de contact entre les gants et le volant.
- Les quatre offsets de suspension de PhysX entraînent les roues et les trains roulants dans les vues de course et leurs ombres. Le fantôme de record garde le débattement neutre de son ancien format.
- Le soleil direct s’atténue au loin sur les trois axes de la carte d’ombres. Les lots de terrain, d’arbres, d’ouvrages et d’herbe sont indexés une fois au chargement du décor. Refaire l’[export complet](natif/macos/README.md) pour les nouveaux maillages.
- Sur M5, 1 092 comparaisons de prairie et 504 d’ombres et de reflets sans écart en 3 420 × 2 146. Les tests de rendu hors écran ne certifient pas la cadence de présentation.

## 18 décembre 2026 · BITUME Metal 0.2.9 sur macOS

- Le pilote descend de 97 mm dans le baquet. Le sommet du casque se trouve 123 mm sous l’arceau. Le centre de la visière rejoint la hauteur de la caméra en cockpit, inchangée. Le contrôle de [l’export](natif/macos/tests/pilote.cjs) vérifie la position des six pièces de la tête, le raccord de la nuque et les intersections avec la monoplace.
- Le soleil du matin reste fixe en virage. Les ombres laissent passer la lumière entre les feuilles claires. Les crêtes lointaines, les nuages, les reflets du cuir, du métal et des gouttes dépendent du même éclairage. Faire une [compilation complète](natif/macos/README.md) pour régénérer la voiture.
- Séance, 16 captures et contrôles CPU validés. Sur 1 092 comparaisons de prairie en 3 420 × 2 146, trois pixels différents sur une pose de Karst et Lagon au premier passage. La reprise des 588 poses limites est identique pixel par pixel. Une comparaison intégrale contre elle-même a aussi varié. Aucun écart sur les 504 essais des ombres et des reflets. Ces essais couvrent un ensemble de poses déterminées. [Mesurer.command](natif/macos/Mesurer.command) contrôle la cadence réelle sur un Mac déverrouillé.

## 18 décembre 2026 · BITUME Metal 0.2.8 sur macOS

- La [forêt native](natif/macos/DECOR.md) remplace les anciennes couronnes en double et les 155 arbres d’obstacle de six circuits. Les 84 conifères et les 71 feuillus de bord gardent leurs pieds et la bande ivoire à 1,10 m. Le contrôle des neuf archives retrouve les 98 524 autres poses intactes. Les palmiers 3D des sites spécifiques restent en place. Les quatre dessins de la canopée sont générés par le code et partagés avec les îlots du menu. Les pneus mouillés accrochent la lumière sur leurs épaules.
- En venant de 0.2.7, exécuter la [compilation complète](natif/macos/README.md) pour passer au format BTD2. Les tests de séance, les seize captures et les tests CPU passent. Aucune différence sur 1 092 comparaisons de prairie et 504 comparaisons des ombres et du reflet en 3 420 × 2 146. Ces contrôles ne couvrent pas toutes les trajectoires possibles.
- Pour la cadence à l’écran, [Mesurer.command](natif/macos/Mesurer.command) détecte la surface AppKit complète, contrôle les dimensions Metal, suit les dates du compositeur et conserve un relevé par image. Sur ce M5, la surface mesure 3 420 × 2 214 pixels. Les 2 146 lignes des tests hors écran excluent la zone de la barre des menus. Garder la session ouverte pendant toute la mesure. La commande Échap interrompt le tour.

## 17 décembre 2026 · BITUME Metal 0.2.7 sur macOS

- [Commandes et mesures](natif/macos/README.md). La simulation locale avance avant l’attente de la file Metal. Deux commandes restent autorisées en vol. Pour mesurer la présentation, lancer le tour avec `--ecran-natif --chronologie` et garder la session ouverte. Les 60 i/s constants sous la pluie à douze restent à vérifier à l’écran.
- Profondeur inversée, tri des lots d’arbres pour chaque objectif et des arbres individuels vers le soleil. Sur M5 à 3 420 × 2 146 en Max, pluie, MSAA 4× et reflets hybrides, le tri des lots et la limite du reflet économisent environ 3 ms par commande dans la sonde GPU à 155–157 s. Le gain varie selon le virage. La toile et le cuir reprennent les plis du maillage et l’ombre du poignet suit le braquage.
- [Prairie](natif/macos/tests/prairie.md). Interpolation sur la partie couverte des lames, palettes du sol et lumière transmise par les pointes. Aucun écart sur les 504 premières vues et un seul pixel différent sur les 588 vues extrêmes. Les 1 092 témoins sans herbe sont sensibles. Sur le Grand Huit, à 6,714 m, le pixel (1205, 1355) varie d’un niveau sur un canal dans 16 des 32 paires de dessins identiques et dans 13 des 32 paires avec toutes les parcelles. Le second passage sur les 588 vues n’a relevé aucun écart. Le seuil strict reste à zéro. Les 504 comparaisons de la carte d’ombres et du reflet passent sans écart.
- Sur 992 rendus appariés à 324 km/h avec les deux shaders de prairie, sur deux circuits sous la pluie, le 95ᵉ percentile des variations locales maximales de contraste baisse de 68 % au pas de 1/60 s. Une partie du gain vient du raccord de teinte. Le contrôle ne garantit pas la disparition de tout scintillement. Le Web reste en 0.2.526.

## 17 décembre 2026 · BITUME Metal 0.2.6 sur macOS

- [Commandes et mesures](natif/macos/README.md). Transfert des atlas statiques vers le stockage privé Metal. Sur M5, douze instants du tour sous la pluie à douze en Max 3 420 × 2 146 et MSAA 4× donnent les mêmes empreintes BGRA avec les deux stockages. Sur les 84 paires de commandes GPU mesurées à 155, 156 et 157 s, l’écart médian est de −0,984 ms. Le temps par image reste proche du budget de 16,67 ms avant la présentation.
- Les cartes des circuits reprennent la ligne et le relief de course. Les arbres portent leur ombre sur la piste. L’accueil anticipe la carte du circuit courant et le sélecteur prépare les deux voisins. Le premier dessin et le défilement très rapide restent les cas coûteux.
- Le contrôle strict des pixels reste ouvert. Sur une même série en 0.2.6, 14 écarts sur 504 vues de prairie, 27 sur les 588 vues aux limites et 29 sur les 504 vues des ombres et du reflet. Sur le même M5, le témoin recompilé avec les en-têtes de la 0.2.5 (e52544c6) donne 63 puis 52 écarts sur les deux lots de prairie. Le premier relevé de 61 puis 22 utilisait les en-têtes de la 0.2.6. Ces écarts intermittents ne sont pas un indicateur de gain. Le nombre de pixels varie selon la série. Sur le Grand Huit à 22,857 m en cockpit, sept pixels du rétroviseur droit changent aussi à parcelles identiques et sans brins. Sur 140 répétitions la profondeur des ombres reste identique. Aucun seuil de comparaison modifié.
- Refaire un tour présenté sur écran actif pour chaque comparaison. La charge du Mac varie fortement. Les 60 i/s constants, la parité visuelle et le portage complet restent ouverts. Le Web reste en 0.2.526.

## 17 décembre 2026 · BITUME Metal 0.2.5 sur macOS

- [Commandes et mesures](natif/macos/README.md). La file conserve deux commandes en vol et attend brièvement une place avant de renoncer à une image. La sonde relève la cible de chaque balayage et sépare les intervalles longs des absences de présentation.
- Sur le M5 à 60 Hz, pluie au maximum, douze pilotes, 3 420 × 2 146 et MSAA 4×, le tour de référence de la 0.2.4 donne 58,567 i/s avec 284 intervalles de deux périodes. Le premier essai de la nouvelle file et des matériaux donne 59,965 i/s et sept intervalles longs, regroupés vers 157 s. Deux images initiales sans date dans chaque essai. Refaire le tour après chaque changement de rendu.
- Éclairage volumétrique de la présentation dans les menus, cadrage en forêt et matériaux communs aux vues de la monoplace. La fidélité aux modèles et la cadence constante restent à vérifier. Le Web reste en 0.2.526.

## 17 décembre 2026 · BITUME Metal 0.2.4 sur macOS

- [Commandes et vérifications](natif/macos/README.md). Cadrage commun aux menus, au pointeur et aux curseurs. Tests du carrousel, des quatre onglets et du glissement en 16:9. Le bas de l’écran Circuit reprend le profil courbe et les reflets de l’accueil.
- Sur le M5 en 0.2.3, un tour sous la pluie à douze en Max 3 420 × 2 146 MSAA 4× donne 75,69 i/s hors écran, contre 68,93 en 0.2.2. Les 60 retours consécutifs les plus lents prennent 1,115 s à partir de 156,58 s sur les Longues Ombres. Le passage est à reprendre sur écran actif. La 0.2.4 ne modifie ni les shaders ni la simulation.

## 17 décembre 2026 · BITUME Metal 0.2.3 sur macOS

- [Construire, jouer et vérifier](natif/macos/README.md). PhysX p65 à 120 Hz sur la Route sans fin. Les stations, le trafic, les collisions, les alertes d’autonomie et le service suivent la fenêtre du parcours. Les anciens records de distance sont conservés à part.
- Les 47 réglages, sept familles de textures et 42 recettes FERRO sont contrôlés par les tests. Les forêts retrouvent les fougères et leur litière. Les pontons marseillais reprennent le générateur du Web.
- La passe de réflexion calcule la première ligne lisible par les sols mouillés. Le contrôle des ombres et du reflet entier donne zéro écart sur 504 vues. Le contrôle des parcelles de prairie donne zéro écart sur 1 092 vues, à 3 420 × 2 146.
- La simulation locale utilise la date cible du balayage. La cadence Auto tolère deux rappels en retard. Le débit hors écran, le temps avec attente du GPU et la présentation réelle sont trois mesures distinctes. Les 60 images par seconde constantes restent à confirmer. Route solo, canal direct WebRTC et fidélité photo restent à travailler. Le Web reste en 0.2.526.

## 17 décembre 2026 · BITUME Metal 0.2.2 sur macOS

- [Réglages et mesures](natif/macos/README.md). Cinq profils, textures par famille ou matière, reflets humides hybrides, TAA facultatif, éclairage, faune, public, entrée manette, radio et aide au volant indépendante. Le Max conserve la définition native avec MSAA 4×.
- Le contrôle de la prairie compare les images de sept vues aux mêmes images avec toutes les parcelles. Les tests de démonstration et d’écran partagé exercent les changements de ressources pendant la simulation.
- Les limites connues concernent notamment la conduite cinématique en Route sans fin, le relais sans WebRTC direct et les différences de rendu. La cadence sur écran actif doit être mesurée pour chaque version. La version web reste en 0.2.526.

## 17 décembre 2026 · BITUME Metal 0.2.1 sur macOS

- [Construire et jouer](natif/macos/README.md). Quatre saisons FERRO, ombres indexées, matériaux et végétation réglables séparément. Nouvelles commandes pour les conditions, les pneus par pilote et les réglages. Le client Web peut héberger les joueurs Mac par relais. Le test utilise le vrai serveur de salon en mémoire avec quatre clients. Le départ est recalculé après le retrait d’un invité. Les poignées peuvent être prises par le bord et la route continue distingue les feuillus des conifères dès le premier affichage.
- Sur Apple M5, en cockpit sous la pluie à douze en MSAA 4×, deux passages sur écran actif ont donné 899 images présentées sur 900, 59,93 i/s, p95 de 16,67 ms, à 2 880 × 1 864 et 3 420 × 2 146. Le compteur F9 ou ⌘I suit les dates du compositeur. Ces essais de quinze secondes ne garantissent pas la cadence sur une course complète.
- [Prairie](natif/macos/tests/prairie.md) en 3 420 × 2 146. Aucun écart sur les 504 poses de base et les 588 poses de `--limites` avec sept caméras. Les 1 092 témoins sans herbe sont tous sensibles. Les dix raccords de Route sans fin conservent 20 817 108 brins.
- Restent à contrôler les parties entre machines distantes, les effets et la fidélité aux modèles photo. Le paquet Mac est signé ad hoc. Le jeu web reste en 0.2.526.

## 17 décembre 2026 · BITUME Metal 0.2.0 sur macOS

- [Construire, jouer et mesurer](natif/macos/README.md). À partir de `f82aa9a446a7`, le client Apple Silicon utilise AppKit, Metal et le PhysX p65 du jeu avec JavaScriptCore à 120 Hz sur les neuf circuits. La version web demeure en 0.2.526.
- Le championnat, le chrono avec fantôme, le replay, la route continue avec trafic et le partage à deux, trois ou quatre sont accessibles depuis le jeu. Le salon par relais a été testé en mémoire. Aucun essai public de groupe.
- Les [décors](natif/macos/DECOR.md) et les lots de prairie suivent le sol FERRO. Relancer le contrôle de pixels après toute modification du champ ou des semis. Pour mesurer la cadence visible, employer `--presentation` sur écran actif. Les bancs hors écran et les vidéos ne permettent pas de la conclure.
- Restent à comparer les effets, les matériaux et les options avec le jeu web et les images modèles. Signature de développement ad hoc pour le Mac.

## 17 décembre 2026 · BITUME 0.2.526 en ligne et macOS Metal 0.1.0

- [Production et mesures](docs/reprise/rapports/bitume-0.2.526/PRODUCTION.json) du jeu web `609dae126181`, [qualification GitHub](https://github.com/M4D135/bitume/actions/runs/50010323974) puis [contrôle de main](https://github.com/M4D135/bitume/actions/runs/50012752077). WebGPU Max sous déluge à douze sur M5 en 3 420 × 2 146 avec MSAA 4×, 15,07 et 15,20 i/s lors des deux passages isolés.
- [Prairie WebGPU](docs/reprise/rapports/bitume-0.2.526/prairie/comparaison.json) sur les mêmes 151 poses. Les apparitions nettes passent de 59 à 0, les hausses de largeur supérieures à 20 points de 540 402 à 0. Le [protocole](tools/qualification/prairie/README.md) inclut 324 km/h à 7 i/s, le freinage et la reprise.
- [Application Metal](natif/macos/README.md) `78258a7941ad` pour Apple Silicon. Course à douze et chrono sur neuf tracés. [Prairie native](natif/macos/tests/prairie.md) sans omission ni saut de plus de 20 points sur les sept tracés concernés. Contrôles de géométrie avant projection.
- [Tour complet des Longues Ombres](docs/reprise/rapports/bitume-0.2.526/metal/tour.jsonl.gz) sous la pluie en cockpit avec les onze adversaires. Débit hors écran de 96,10 i/s, 95 % des temps de calcul inférieurs ou égaux à 11,55 ms, 41 dépassements de 16,67 ms sur 14 528 images. Écran en veille. La cadence affichée, le jeu complet, les environnements et la parité du profil Max restent à valider ou à réaliser.

## 16 décembre 2026 · BITUME 0.2.525 en ligne

[Qualification GitHub 49922962657](https://github.com/M4D135/bitume/actions/runs/49922962657) validée sur `2470d12ca489`. Publication depuis le Spark.
[Reçu de mise en ligne](docs/reprise/rapports/bitume-0.2.525/PRODUCTION.json), 397 suites Node, 8 tests Python et départ à douze en WebGPU.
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
témoins pour le portage. [Sources des essais et résultats](docs/reprise/rapports/bitume-0.2.525/bancs/LIRE.md).

## 15 décembre 2026 — BITUME 0.2.500 et FERRO 0.3.84 en local

Le grain de la gomme suit le volume de la roue. Les stries en diagonale visibles au roulage sur la 0.2.499
ont disparu sur la capture de pause en forêt. La gomme de jour a été assombrie. Les fonds des trois cadrans
sont séparés et la lunette porte une ombre sur chacun d’eux. Révisions précédentes BITUME `b5eed0d8` et
FERRO `01df256`. Nouveau moteur `240579b`, installé avec les 35 modules verrouillés.

Deux constructions identiques, SHA-256 `4ecdd43ea8b332d8`. En WebGPU Apple Metal, 86 contrôles réussis
à 1672 × 941 et autant à 3840 × 2160. Ouverture autonome hors ligne vérifiée. Captures 4K de course en
poursuite sur le sec, dans le cockpit de jour et sous la pluie, puis au chrono en forêt. Pour ce dernier essai
seul, la piste était déjà mouillée au départ (0,8). La pause officielle reste prise sur la grille de départ.
Sur 32 fichiers ciblés du jeu, 132 tests réussis, 6 TODO de contour des pneus à rayon fixe et aucun échec actif.
FERRO passe 291 tests. Le banc EMPRISE échoue sur les deux mêmes tests avec les mêmes journaux normalisés
entre 0.3.83 et 0.3.84. Ne pas considérer la qualification externe comme acquise.

L’écart absolu RVB moyen sur les cinq écrans est de 27,20 sur 255 contre 29,26 en 0.2.498. Les cinq comparaisons
pixel par pixel échouent encore. Le circuit présente le plus grand écart (31,83). Le centre du plateau et certaines
zones de la forêt d’accueil s’écartent localement davantage du modèle. La gomme mouillée près du pilote et
la régularité des reflets sur la chaussée restent à travailler. Rapport d’Antigravity absent à cette étape.
Versions locales uniquement, rien de poussé ni de déployé.

## 15 décembre 2026 — BITUME 0.2.499 et FERRO 0.3.83 en local

Deux constructions identiques, SHA-256 `255c4e27962de5a0`. Base BITUME `a605d3f7`, moteur `01df256`.
Les quatre pneus de la pause ont un éclairage de présentation. Les lames de la monoplace ont un profil
plus arrondi à nombre de triangles constant. Les glaces couvrent deux angles avec recouvrement sur l’axe.
Le circuit miniature montre la voiture de course, ses glissières et le relief des deux circuits voisins.
Les arbres en piste gardent leur port et leur pigment aux trois niveaux de détail.

Sur Mac, WebGPU Apple Metal, 86 contrôles réussis à 1672 × 941 et autant à 3840 × 2160. Ouverture du jeu hors
ligne, deux vues de course dans le cockpit (pluie et jour) et poursuite en 4K. Sur 32 fichiers de tests ciblés,
131 réussites, 6 TODO de contour des pneus à rayon fixe et aucun échec actif. FERRO, 291 réussites sur 291.
Qualification externe EMPRISE toujours en échec sur renderer-overlay et webgpu-renderer. Les deux journaux
normalisés sont identiques entre 0.3.82 et 0.3.83, leurs signatures diffèrent de celles admises par le banc.

L’écart absolu RVB moyen descend de 29,26 à 27,21 sur 255. Accueil 26,89, circuit 31,83, pilotage 24,21,
conditions 24,79 et pause 28,33. Les cinq comparaisons strictes échouent encore. Le tracé miniature en particulier
suit le circuit réel et l’arrière-plan de pause dépend de la position de la voiture. Pas de modification chez
Antigravity, pas de rapport livré à cette étape, pas de publication.

## 15 décembre 2026 — BITUME 0.2.498 en local, cockpit en 4K

Deux constructions identiques, SHA-256 `e736d58cc1dbbc2c`. Version précédente locale `0a923b32`.
Le cuir patiné, les cadrans et l’acier du volant prennent mieux la lumière. Au centre du cadran la médiane
de luminance atteint 26 pour 25 sur le modèle. Sur la partie haute du volant elle atteint 29 pour 29.
La gomme des roues avant, encore trop sombre en haut, et les reflets des bras restent à travailler.

Sur Mac, ouverture du jeu autonome sans paramètre, contrôles des cinq menus en WebGPU aux deux définitions,
vues pilote sous la pluie et de jour et poursuite en 4K. Sur les 25 fichiers de tests ciblés, 110 réussites et
6 TODO existants, aucun échec actif. Le premier essai à 1672 × 941 avait laissé la détection sélectionner Fine.
Le banc utilise désormais le raccourci Échap pendant la détection. La vérification de la qualité reste stricte.
Sur les cinq écrans, l’écart RVB moyen descend de 30,62 en 0.2.496 à 29,26 sur 255. La pause passe de 30,95
à 30,01. Le comparateur strict échoue sur les cinq écrans. Aucun envoi ni déploiement.

## 14 décembre 2026 — BITUME 0.2.497 et FERRO 0.3.82 en local

HTML autonome, SHA-256 `21e609aa0e535cc2`. FERRO `951c6e8`, installé par le script du moteur. Rien de poussé ni
de publié pour cette version. Le dernier déploiement consigné reste la 0.2.496. Le rapport d’Antigravity sur les
matières du décor n’est pas encore livré. Sa copie et la mission sur le Spark restent séparées.

Laque et reflets du feuillage, bras et jantes, gomme, cuir, gants, rétroviseurs et éclairage de la route. Nouvelle
mécanique visible à l’arrière, feu de freinage à quinze lentilles. Les deux travaux de Claude Code sur la visserie et
le lettrage des flancs ont été revus, ajustés et intégrés. Le sélecteur montre les deux circuits voisins, calculés
à partir de leurs tracés. Libellés et cadrages des menus revus. Aucune image de référence dans le jeu.

Contrôles WebGPU sur Apple Metal, cinq menus à 1672 × 941 puis en 3840 × 2160, course en vue pilote et en poursuite.
Écart absolu moyen sur les canaux RVB à 1672 × 941, de la 0.2.496 à la 0.2.497, dans l’ordre des cinq maquettes
(Accueil, Circuit, Pilotage, Conditions, Pause) : 29,52 → 27,86 / 36,84 → 33,79 / 27,26 → 26,36 / 28,53 → 28,28 /
30,95 → 30,56. Aucun écran identique pixel par pixel. Écarts marqués sur la forêt, la lumière et le lieu de la
pause qui reste celui de la course. Pour reproduire les prises, voir `docs/design/ferroview-20261213/COMPARAISON.md`
avec `FV_QUALITE_PAUSE=high FV_CHAMP_PAUSE=58`.

Sur 25 fichiers de contrôles ciblés du jeu, 109 réussites, 6 TODO existants sur les repères des pneus et aucun
échec actif. FERRO 291/291. Sur la copie isolée d’EMPRISE, 5/7 pour chaque moteur, mêmes deux échecs avec 0.3.81
et 0.3.82 dans `renderer-overlay.mjs` et `webgpu-renderer.mjs`. La qualification EMPRISE reste en échec.

## 14 décembre 2026 (fin de nuit) — BITUME 0.2.496 en ligne, relais préparé

Mises en ligne sur « go » de David, par `./deposer.sh` : 0.2.495 (commit `5165f4e`) puis 0.2.496 (commit `ba49d31`,
sha256 `ee87fef637489402`). Contrôlé sur le site, fenêtre de 1672 × 941 sans paramètre : démo, clic, titre, aucune
erreur. FERRO 0.3.81 poussé sur `claude/roche-parois-20261214` (291 contrôles sur 291).

Depuis la 0.2.492 : laque sous les arbres (liseré de contre-jour resserré, lumière de la route sur les flancs), flanc
des pneus creusé et gomme semée de gravillons, voiture du menu posée au sol (elle flottait de 2,2 cm) et ombres de
contact noires, pneus des stands et pneus lointains remis en gomme usée (défaut des 0.2.490 et 0.2.492), premier lot de
matières du catalogue sur le décor (tribunes, rochers, bois, Marseille).

Relais : `docs/demandes/megaprompt-codex-20261214.md` dit l'état, les règles, les travaux en vol (agent des matières
dans `~/Projects/bitume-wt/agent-matieres`, trois missions écrites dans `poste-agents/vague-8`, mission du pilote en
pause sur le Spark) et ce qui reste, par ordre de poids.

## 14 décembre 2026 (nuit) — BITUME 0.2.492 en ligne : menu rapproché des maquettes, qualité « Maximale »

Mise en ligne sur « go » de David, par `./deposer.sh` depuis le Mac : commit `25963c3` de `claude/fusion-menus-20261213`,
sha256 `702205a8470f4dee`. Contrôlé sur le site lui-même, fenêtre de 1672 × 941 sans paramètre : la démo démarre, un clic
amène le titre, Solo déployé, « FERRO · V0.2.492 » en bas à droite, aucune erreur. La 0.2.490 (`2abf373`) avait été mise
en ligne une heure plus tôt ; la 0.2.491 n'a jamais été servie.

Depuis la 0.2.489 :
- menu : il ne se dessine au double de la définition qu'immobile (il ramait), le titre arrive sur Solo déployé comme la
  maquette, une commande déjà en avant se retire quand on survole sa voisine, lames pleines au biseau arrondi éclairées
  par la scène, lettres en demi-gras cisaillées, numéro de version après « FERRO » ;
- voiture : gomme de slick usée du catalogue FERRO (7.25) sur les pneus, grains de poussière retirés, pilote et volant
  abaissés de 10 cm en vue extérieure ;
- course : flou de distance à partir de 120 m en Fine, piste épargnée par une zone de regard (FERRO 0.3.79, poussé sur
  `claude/roche-parois-20261214`), zones de détail (`src/zones-detail.js`) réglées par « Distance d'affichage » ;
- qualité « Maximale » : la Fine, toutes les options au maximum, aucun flou de distance, zones étirées de 2,5 fois.

Contrôles : jeux de la voiture, du pilote et des menus sans nouvel échec (les échecs connus sur les bras du pilote
restent) ; la suite complète n'a pas été relancée. Trois contrôles de coïncidence entre vue extérieure et vue pilote sont
suspendus avec leur raison. Côté FERRO, 290 sur 291 : le contrôle WebGL 2 de `renderer-camera-relative` n'a pas abouti
sur ce Mac avec la 0.3.79 et passe avec la 0.3.78 ; non éclairci (David : « webgpu ! pas webgl ! »).

Reste demandé par David et non fait : réalisme de la voiture (reflets du décor dans la laque, ombres dans les creux,
contre-jour), flanc et grains des pneus, gants et carrosserie détaillés, un seul poste pour les deux vues, même finesse en
course partout. Jeux donnés en exemple : formula.mindblown.ai et librecorsa.org/play.

## 14 décembre 2026 (soir) — BITUME 0.2.488 en ligne : menus FerroView par défaut

Mise en ligne demandée par David (« encore cette vieille version en live aussi, maj un peu »), par `./deposer.sh` depuis
le Mac : commit `3c80789` de `claude/fusion-menus-20261213`, sha256 `11dd94218c21ef8d` relue sur la page servie. Contrôlé
sur le site lui-même, fenêtre de 1672 × 941 sans paramètre : la démo démarre, un clic amène le menu FerroView.

Depuis la 0.2.486 : menus FerroView par défaut sur écran large (`?menus=classique` garde les anciens ; ils étaient restés
derrière `?menus=ferroview`, ce que David a signalé), bras du pilote en vue pilote et mains solidaires du volant,
Conditions peint et calé sur la maquette 04, herbe proche visible à 24 m, parapluies sombres et unis, ombres de contact
sous les voitures, flammes d'échappement recalées. La 0.2.487 (`c8d146a`) a été en ligne quelques minutes, retirée sur une
fausse alerte de blocage (le chargement de la démo dépassait le délai de mon essai), puis remise.

Contrôles sur le Mac très chargé : 464 réussis sur 504, 28 échecs déjà connus, 2 contrôles de temps de calcul du son
(`poste-son-pluie-forte`, `poste-son-sifflement`) qui échouent sous charge, 4 suspendus. Non contrôlé : téléphones
(disposition compacte, anciens menus par défaut), repli WebGL 2 des toiles peintes, cadence en fenêtre visible.

## 14 décembre 2026 — BITUME 0.2.486 en ligne : menus FerroView et voiture des maquettes en course

Mise en ligne demandée par David (« commit push et deploy »), faite depuis le Mac par `./deposer.sh` : commit `3cc772f`
de `claude/fusion-menus-20261213`, sha256 `46390919986dc890` relue sur la page servie, salon en service. Version
précédente gardée sur le serveur : `d7e0d654` (retour arrière en tête de `deposer.sh`). Aucun run CI sur cette branche :
les contrôles ont tourné sur le Mac. `main` n'a pas bougé.

Contenu depuis la 0.2.466 : menus FerroView en verre (Accueil, Circuit, Réglages, Conditions, Pause), commande choisie
en avant, forêt peinte de l'Accueil (FERRO 0.3.78, matière `paintedBackdrop`), et la carrosserie des maquettes posée
sur toutes les voitures en course (décision de David du 14/12) : essieu arrière vu en x −1,02, mécanique avancée,
plancher resserré, tôles creusées autour des pneus avant, pneus pluie sculptés en vue pilote.

Contrôles sur le Mac : 97 fichiers liés à la voiture, 444 réussis sur 482, 27 échecs déjà connus (bras, manches et
assise du pilote), 4 suspendus avec leur raison (ancienne bulle de verre, anciens rétroviseurs). Banc de course à douze
voitures : 1,89 million de triangles par image contre 1,98 avant. Non contrôlé : disposition compacte (téléphones),
repli WebGL 2 de la forêt peinte, cadence sur une fenêtre visible.

Reste : pilote assis à recaler sur la nouvelle coque (mission du Spark relancée, branche `claude/pilote-20261214`),
écarts des scènes avec les maquettes (Circuit, Conditions). FERRO 0.3.78 (`9aa21c9`) est poussé sur la branche
`claude/roche-parois-20261214` de `M4D135/FERRO` ; son `main` n'a pas bougé.

## 13 décembre 2026 — FerroView : bande d’Accueil et corrections UI

Après la réception Metal de Claude, le lot d’interface reprend les sept contours
d’Accueil sur une bande continue, la typographie système, les pictogrammes,
Actualiser, la lueur des actions suivantes et les éléments parasites de Pause /
Pilotage. Les scènes et matériaux appartiennent désormais à Claude ; aucune
modification de `ferroview-scene.js` ou `ferroview-decor.js` après 0.2.477.
Les dix contrôles UI et seize contrôles de géométrie passent. La 478 reçue
(`e0c7229`, run 49160822680) a cinq vues et 85 contrôles fonctionnels réussis.
Les cinq comparaisons strictes échouent. La lecture des images confirme les
corrections, mais montre trois pictogrammes d’Accueil aux couleurs du thème
natif. La 479 corrige cet héritage, les derniers décalages de libellés mesurés,
l’ouverture au-dessus de Solo et le raccord de Pilotage ; ses captures restent à recevoir.
Rapport : `docs/design/ferroview-20261213/rapports/08-interface/RAPPORT.md`.
Aucune identité de pixels ni mise en ligne acquise.

## 13 décembre 2026 — FerroView : transmission à Claude avant réglage Metal

0.2.477 transmet les derniers changements déjà préparés : modèle de voiture
natif sans partition ni retouche de matière, livrée claire, pilote assis et
boisement de miniature choisi dans le décor réel complet. À partir de ce lot,
**Claude possède `ferroview-scene.js` et `ferroview-decor.js`**. Notre suite porte
sur UI, CSS, géométrie des rubans et pneus. Conserver le retrait de Larche déjà
réalisé par Claude dans sa base. Le cadrage 476 reste inchangé.
Passation : `docs/design/ferroview-20261213/PASSATION-CLAUDE.md`.
Rapport : `docs/design/ferroview-20261213/rapports/07-fusee/RAPPORT.md`.
La conformité visuelle n’est toujours pas acquise ; aucune fusion ni mise en ligne ici.

## 13 décembre 2026 — FerroView : reconstruction d’ensemble en qualification

Suite au refus explicite de la fidélité de 0.2.475, un nouveau candidat reprend
les volumes/biseaux, les matières et contours lumineux, le décor forestier privé,
le cadrage de Conditions, les quatre pneus exposés et la livrée d’exposition.
Le contrat reste zéro pixel RGB différent sur les cinq références 1672 × 941.
Les captures du nouveau HTML sont à recevoir : aucune validation visuelle acquise.
Rapport : `docs/design/ferroview-20261213/rapports/06-fidelite/RAPPORT.md`.
Branche isolée `agent/ferroview-menus-suite-7fa23c64`, sans fusion ni mise en production.

## 13 décembre 2026 — FerroView : pneus de Pause reçus en 0.2.475

La branche de test `agent/ferroview-menus-suite-7fa23c64` porte le HTML
`4d2dbd9caf603fdc35da04b2cacf985a90b54df0` (source `1511a9b`). Le
[run 49151049516](https://github.com/M4D135/bitume/actions/runs/49151049516)
livre cinq PNG valides et 85 contrôles réussis. Les quatre pneus présentent leur
roulement, restent dans leur emplacement et se distinguent ; Pluie sélectionné
grandit. Le patchwork de Slicks apparu en 0.2.474 est supprimé en 0.2.475.

Les quatre autres menus sont identiques octet pour octet à 0.2.474. Pause en
Légère : physique figée 35,8086 s, pneus au prochain arrêt et reprise vérifiés.
Les 16 contrôles de géométrie et 4 contrôles UI passent, 35 modules FERRO vérifiés.
Les quatre pneus de présentation utilisent 19 instances et 25 904 triangles ;
leur coût matériel reste à mesurer. Les roues de course sont conservées.

La comparaison stricte refuse encore les cinq vues : matière, motifs et scène
restent différents des maquettes. Cette étape seule fait échouer la CI ; les
références et le critère ne sont pas modifiés. Aucune fusion ni mise en production.
Rapport : `docs/design/ferroview-20261213/rapports/05-pneus/RAPPORT.md`.

## 13 décembre 2026 — FerroView : cinq captures et Pause qualifiée en Légère

Le run [49146008325](https://github.com/M4D135/bitume/actions/runs/49146008325)
sur `ec8242d` (0.2.471) livre les cinq PNG et 85 contrôles fonctionnels réussis.
Auto est conservé pour les quatre menus, Légère choisie par la vraie UI pour
Pause, définition Native partout. Départ en 72,256 s sur SwiftShader, overlay
Pause observé avec physique figée, pneus au prochain arrêt et reprise contrôlés.
Le comparateur strict refuse toujours les cinq images (`different_rgb`) ; la CI
rouge correspond à cette différence, pas à un échec du parcours.
Le candidat 0.2.472 affine les supports décoratifs, présente la voiture
d'exposition sans occupant et montre davantage les bandes de roulement des
pneus de Pause ; images à recevoir. Branche isolée
`agent/ferroview-menus-suite-7fa23c64`, sans fusion ni mise en ligne.
Rapport courant : `docs/design/ferroview-20261213/rapports/04-suite/RAPPORT.md`.

## 13 décembre 2026 — suite FerroView : preuves reçues et banc Pause corrigé

Branche isolée `agent/ferroview-menus-suite-7fa23c64`, depuis `d88d117` (0.2.470).
Le run [49143496942](https://github.com/M4D135/bitume/actions/runs/49143496942) donne
quatre PNG valides ; voiture recadrée, île agrandie, halos visibles. Fidélité toujours
refusée. Conditions finit à 556 s ; l'arrêt global à 600 s ne laisse que 43 s au
départ, donc cet essai ne conclut pas sur Pause en Légère. La suite donne son délai
complet au départ, conserve sa progression et renforce les preuves d'overlay/gel.
Elle corrige les bordures rétractées par la perspective et la sélection propagée
aux panneaux parents. Rapport : `docs/design/ferroview-20261213/rapports/04-suite/RAPPORT.md`.
Images du nouveau candidat encore attendues. Aucune fusion ni mise en ligne.

## 13 décembre 2026 — essai FerroView isolé, quatre vues obtenues et nouvelle comparaison en cours

Cette entrée ne concerne que `agent/ferroview-menus-validation-20261213`, issue de `b54499a`.
Le run [49140739257](https://github.com/M4D135/bitume/actions/runs/49140739257) a livré Accueil,
Circuit, Pilotage et Conditions en 1672 × 941. L'île est devenue lisible ; aucune vue ne passe
le comparateur strict. Pause manque : le chargement de la course dépasse 120 s après création
de la séance. Le candidat reprend cadrages, courbes/biseaux, île et forêt de présentation ;
le banc garde Auto pour les quatre menus puis choisit Légère par la vraie UI avant la pause.
État détaillé : `docs/design/ferroview-20261213/rapports/03-reprise/RAPPORT.md`.
Les autres branches, les données de course et les modules FERRO verrouillés sont conservés.
Aucune fusion ni publication du site.

## 12 décembre 2026, BITUME 0.2.466 en production — bordure du sol (0.2.465) et asphalte/densité faune-flore (0.2.466)

Deux vagues relayées par Codex (Mac) le 12/12, intégrées dans l'ordre qu'il a donné.

**0.2.465 — hotfix bordure (FERRO 0.3.56)** : correctif de Claude/Codex (FERRO `4a8d648`, preuves M5 à s = 1 651, Route des Cimes hiver cockpit) — les seuils du champ fovéal (.65/.72) coupaient la couche de gravier et le mélange neige/terre de la bordure droite, deux marches verticales ; shaders régénérés au Naga, marches disparues, qualification en mouvement sur Mac par Codex. Propagation Bitume (35 modules, verrou vérifié, p64 intacte). Suite complète 337/337 sous conditions CI ; run 48981403040 d'abord rouge sur `nappes-decor` (seule la nappe Val-Brûlé dépassait de 4,5 ms, ses trois sources + test identiques à 0.2.464 — seuil borderline sur runners partagés), **relancé par Codex : vert**.

**0.2.466 — asphalte et densité (FERRO 0.3.57 + lots Bitume de Codex)** : granulat minéral au mètre, film de pluie selon dévers, empreinte de gomme (FERRO `30cee6e`, shaders Naga validés GPU Metal) ; cherry-picks Bitume dans l'ordre de Codex : houppiers lointains allégés + colonies réparties entre habitats visibles (`4b377aaa`), cache GPU des houppiers (`38c7b21f`), pigment continu + empreinte deux triangles (`4e9ed38d`). Aucune suppression d'arbres ; couverture des houppiers contrôlée dans quatre directions ; colonies à budget constant (capacité corrigée en Fine et Extra, 6/6 tests). Mesures Mac de Codex (rapports, JSON et comparatifs par SHA dans `~/work/bitume-qwen-20261117/qualif-mac-asphalte-20261212/`, note KBZA partagée `bitume-codex-asphalte-bordure-densite-mac-20261212-v1`) : Forets du Pacifique 720p Fine sec 46,2 → 51,3 ips, pluie 48,5 → 50,9, P95 proche de 33 ms ; banc final 1080p Fine sec 39,1 → 42,0 ips sur quatre passages alternés ; repli WebGL2 démarré ; manifeste compilé vérifié (seuls world, worldPhoto et fx changent ; sky/depth/ssr/post/bootBake identiques). Oracles `renderer-ombres-photo` mis à jour pour les huit hôtes (les bytes du programme de la chaussée changent légitimement avec le lot asphalte, note en tête des cartes), suite FERRO 266/266, suite Bitume complète **338/338** sous conditions CI.

**CI et mise en ligne** : run 48984429834 rouge sur le lot 4, deux causes — `nappes-decor` (seuil borderline sur runners : Route-des-Cimes 166,2 ms contre 150 ; Codex diagnostique ce coût de construction sur Mac) et une divergence certaine signalée par Codex : `src/ferro/render-shared.js`, porté au sha `63bb2b68…` du verrou par la propagation 0.3.57, n'était pas entré dans le commit 7758df13 (liste de `git add` incomplète). Fichier ajouté (commit `176f5d23`) ; **reconstruction depuis git vérifiée** : clone neuf de main, verrou 35 modules vérifié, `construire.py` reproduit le dist `9afbb3d80554fe61` à l'octet près. Nouveau run après le journal de release : **48985658007 vert** sur `d7e0d654`. **En ligne** : `./deposer.sh` depuis le Spark — commit `d7e0d65`, sha256 `9afbb3d80554fe61` vérifié sur la page servie et `/salon/sante`, empreinte confirmée depuis le Mac par Codex (git et Mac à l'octet près) ; 3 versions conservées pour retour arrière. La décision artistique sur le gravier 14.25 reste ouverte ; lignes et chaussée conservées. Correctif source de Codex pour le lot suivant disponible en ref locale `codex/chargement-decor-20261212` (`4a6fa5a3` : sondes communes des rives réutilisées avant les soutènements — 19 488 sondes → 9 908 sur Cimes, empreintes sommets/indices identiques sur les 4 circuits) ; il ne change pas la .466 testée. Les lots A (hystérésis de bascule + fondu trame, branche FERRO `spark/lots-a-20261212`) et B (biais fovéa plus doux) continuent en parallèle, candidat non finalisé avant qualification Mac et mesures de soumissions/triangles/p95/acuité au premier plan.

## 12 décembre 2026, BITUME 0.2.464 en production — sols FERRO 0.3.55 : la neige tient sur les pentes modérées ; bande brune : diagnostic complété, extension rejetée

Relais Claude (12/12) : FERRO 0.3.55 (shaders régénérés au Naga sur le Mac, commit `1b7dc6b` — la neige tient jusque vers 52° au lieu de 37° sous une teinte de neige, famille sol seulement), version/verrou/dist côté Spark (`e90ded6`), suite FERRO **266/266** ; propagation Bitume (35 modules identiques, verrou vérifié, physique p64 intacte), build **0.2.464** (19 859 934 octets, sha256 `5489344c713896d5`).

Verdicts à poses identiques (0.2.463 vs 0.2.464) : la neige tient mieux sur les pentes modérées (cimes-strates 6,85 % de pixels modifiés, cimes-neige-roche 6,14 % ; Marseille et plaine inchangés) ; **la bande brune reste**. Correction du diagnostic du 11/12 : le « restent verts [0.221, 0.361, 0.113] » du rapport sols-ferro-0354 venait d'une extraction sans le module `saisons` — mesure réelle : 57 776/57 776 sommets d'accotement en matériau 8 déjà teintés en neige. Identité réelle de la bande (options du jeu) : la bande large d'épaule porte le matériau **14.25** (gravier organique partagé avec les lignes), hors de la fenêtre de la bibliothèque ; l'extension du voile à « toutes les matières sauf lignes et congères » a été essayée puis **rejetée** — la nappe d'accotement contenant la chaussée, elle teintait la recette asphalte 21.125 (route blanche, captures REJET à 58,9 % de pixels) sans corriger la bande ; `src/decor.js` restauré et gels ajoutés (`decor-accotement-hiver` 5/5, oracle `saisons` restauré). Options pour la bande au rapport `docs/reprise/rapports/sols-ferro-0355-20261212/RAPPORT.md` : FERRO ne peut pas distinguer épaule-14.25 de ligne-14.25 ; re-mappage Bitume de la bande d'épaule sur matériau distinct recommandé si David veut la bande disparaître ; voile par distance à l'axe (coût) ; ou concevoir la bande (terre nue sous la ligne de neige = réaliste). Question glissière répondue : la bande sombre à motif régulier à gauche de cimes-strates est la **glissière voulu** (métal galvanisé patiné, matériau 0, poteaux régulièrement espacés à 20 m, mission du 6 décembre).

CI : run **48964031939 vert** sur `867af537` (rebase sur le relais Codex `ffee270d`). **En ligne** : `./deposer.sh` depuis le Spark — commit `867af537`, sha256 `5489344c713896d5` vérifié sur la page servie et `/salon/sante` ; 3 versions conservées pour retour arrière. Machine : `nappes-decor` dégradée sur Spark (contention hôte partagée ; propagation innocente, stash écarté) — la CI qualifie.

## 11 décembre 2026, BITUME 0.2.463 en production — sols FERRO 0.3.54 : neige plus claire, strates irrégulières, bibliothèque de sols sur toutes les familles (retours de Claude)

Relais David/Claude (11/12) : Claude a régénéré les shaders au Mac (Naga) sur la branche `claude/ferro-sols-20261210` (commit `c8fdf11`) — bibliothèque de sols étendue à toutes les familles 8 (sol) et 9 (pierre) du terrain, strates de roche plus rares et ondulées (stries rasantes), neige plus claire. Côté Spark (commit `c390313`) : version 0.3.54 (`FERRO.json` + constante `engine.js`), verrou régénéré (35 modules identiques), dist `FERRO-0.3.54.zip`, et `BUDGET_MS` de `tests/ferro/boot-bake-webgpu.py` porté de 0,3 à 6 ms sur la mesure GPU Mac réelle de Claude (0.3.52 = 0,27 ms, 0.3.54 = 4,6 ms, une seule fois au démarrage). Suite FERRO **266/266**.

Propagations Bitume : `install-ferro.py bitume` (35 modules, verrou vérifié), suite complète **336/337** sous conditions CI (`BITUME_HTML` exporté) — `nappes-decor` rouge sous charge, vert en relance seule (médianes 46,8–70,9 ms contre seuil 150 ms ; seuil borderline sur runners partagés, garde non retouchée). Build **0.2.463** (19 859 281 octets, sha256 `ff28a77e6d826841`).

Contrôle visuel à poses identiques (a-plaine, b-cimes, c-marseille ; 7 mesures, WebGPU logiciel) : **neige plus claire confirmée** (cimes-neige-roche), **strates irrégulières confirmées** (plus de stries rasantes sur poses fixes), **plaine sans retour arrière**, **Marseille inchangé** (écarts ~0, familles non visées). **La bande brune lisse d'accotement RESTE** (cimes-strates) — réponse à la question de Claude consignée à `docs/reprise/rapports/sols-ferro-0354-20261211/RAPPORT.md` : nappe `surfaceType 'accotement'`, `vertexTint 'smooth'`, sommets de la bande (d = −6…−12 à s = 2 909) en **matériau 8** (couleurs de sommet [0.221, 0.361, 0.113]), lignes de bord 14.25 ([0.86, 0.86, 0.83]) et 14.125 ; les 82 nappes d'accotement et la nappe terrain sont **rigides** (`rigidTerrainVertices` : [6..8] nuls, matériaux hors plages exclues) → chemin `writeRigidTerrain` + `terrainConstant` (drapeau 98/66 dans la constante) ; le matériau 8 est dans la fenêtre de la bibliothèque (`m>7.5&&m<9.5`) avec le drapeau smooth porté — or la bande reste lisse : à vérifier côté shader FERRO sur le dessin rigide (hypothèses consignées au rapport ; domaine Naga/Mac).

CI : runs 48685140606 et 48891731583 rouges sur le lot 3 (`nappes-decor`, Node du runner v24.22.3) ; **run 48897269000 vert** sur `19119734`. **En ligne** : `./deposer.sh` depuis le Spark — commit `1911973`, sha256 `ff28a77e6d826841` vérifié sur la page servie et `/salon/sante` ; 3 versions conservées pour retour arrière. Règle de mise en ligne en vigueur (David, relayé par Claude, 11/12) : le Spark déploie après CI verte **en consignant chaque mise en ligne** (REPRISE, version, run CI) — AGENTS.md « Mettre en ligne ».

## 10 décembre 2026, BITUME 0.2.462 en production — X3 : le pilote éjecté en piste (chocs fatals uniquement)

Mots de David (10/12, MEGA-LISTE) : « pilote ejecté trop compliqué? » → lot lancé : éjection en piste pour les chocs FATALS uniquement — l'épave reste solide, le pilote abandonne, la scène de panique joue ; les chocs ordinaires gardent la remise en piste en moins d'une seconde (décision du 16/11). Mission cadrée par Claude Code (`docs/reprise/MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md`), trois agents parallèles (cœur, pilote, joueur), recompilation d'intégration par l'orchestrateur.

**Cœur** : choc ≥ 36 m/s en mode course → `v.abandon`, `v.causeAbandon='explosion'`, `v.tAbandon`, événement `{type:'abandon', id, cause:'explosion'}` ; la voiture ne passe JAMAIS par `replacer` — épave solide (moteur coupé, frein à 1, PhysX la fait glisser et s'arrêter où elle s'arrête) ; jaune tant qu'elle est sur la chaussée (|d| < largeur/2 + 1 m), voiture de sécurité selon les règles existantes ; dégagement des commissaires après 25 s (poussée vers le côté le plus proche, ≤ 1,5 m/s, jusqu'à largeur/2 + 4 m, bornée limite et rail) ; l'IA évite l'épave à 65 m/s (`ia-epaves` étendue). Chrono, Route sans fin et en ligne (voitures distantes) inchangés. Interrupteur `options.ejection = {ia:true, joueur:…}` : le joueur aussi en cas fatal SAUF au niveau de réalisme arcade (remise en piste < 1 s conservée) ; rivaux toujours fatals. **Décision confirmée par David (relayé par Claude, 11/12/2026)** : fatal par défaut à tous les niveaux de réalisme sauf arcade, périmètre mode course seulement — l'implémentation (`optionsEjection()` de `src/jeu.js`) correspond exactement, aucun changement de code. **Physique p64 CONSERVÉE** — preuves : les trois scénarios témoins scellés ne contiennent aucun événement `casse` ni `explosion` (mesure, `preuves-coeur/temoins-p64-chocs.json`) ; `determinisme-simulation` vert (54 empreintes identiques, témoin archivé ccb386f contre code modifié) ; fixture intacte.

**Pilote** (`src/pilote-piste.js` nouveau + MODULES) : l'explosion projette le pilote hors du cockpit (vol ≈ 0,75 s, flèche 0,8 à 1,2 m), il retombe en feu, se roule (la combinaison ignifugée étouffe les flammes), reste couché, se relève, titube, trottine vers le bas-côté du côté de l'épave (3-4 m au-delà du bord, 4-8 m devant la voiture), s'arrête et regarde les mains sur le casque. Le trajet ne coupe jamais la trajectoire de course ; côté fermé (rail, relief) → l'autre ; tous les tirages mulberry32 (`course.graine` + id voiture). Assistant extrait d'`equipe-stands` (creerPilote, habiller, vetirPilote, dessinerFigure, frise, gestes, feu des mécaniciens en feu) — **le box garde exactement les mêmes bits** (4 empreintes SHA-256 avant/après extraction, `pilote-en-feu`). Sol : `B.circuit.echantillon` sur la chaussée, `scene.decor.sol` au-delà (jupe de repli du décor 2 cm/m) — sol < 1e-9 aux positions du trajet (mesuré). Budget : deux scènes simultanées au plus, palier bas simplifié (13 pièces contre 19), aucune allocation par image après habillage ; scène active < 12 s (dégagement à 25 s).

**Joueur** (`src/jeu.js`, `src/realisateur.js`) : message « Explosion · abandon » ; les vues de bord passent dehors et suivent le pilote (tampon unique, rendu séquentiel) ; les résultats s'ouvrent quand il atteint le bas-côté ou 6 s au plus tard (ou Entrée) ; `j.tAbandon` écrit ; écran partagé : seul l'écran touché passe dehors, l'autre continue la course ; démo : explosion fatale près de la tête → coupe TV 4 s.

**Recompilation d'intégration — le cœur du lot** : les trois agents avaient codé contre les contrats de la mission, pas le code réel des voisins. Fusions propres mais câblages manquants : `jeu.js` n'appelait pas `suivre` (les scènes ne s'ouvraient pas), `lumieres` non branché, `creer` recevait la course au lieu du circuit, `ctx` sans `sol` ; le module n'exposait pas `position`/`cap`/`auBasCote` (caméra et résultats retombaient en silence) ; l'oracle `troll-assemble` (piège connu de la mission : bacs à sable qui extraient `jeu.js` par nom) n'avait pas ses deux fonctions nouvelles — `ReferenceError` sous `BITUME_HTML`. Corrigé : `pEd` + les trois lectures dans le module (tampon unique, sans allocation) ; `S.course.c`, `suivre` avant `animer`, `scene.decor.sol`, lampes branchées dans `jeu.js` ; `pilotePisteDehors` + `touchePasserResultats` dans l'oracle. Nouvelle suite `x3-integration.test.mjs` (intégration réelle : course réelle, épave fatale scriptée sur le contrat du cœur, scène ouverte, pièces animées, lectures et terminator tenus, noms du câblage protégés) — 3/3 vert.

**Qualification et mise en ligne** : suite complète **337/337** sous conditions CI (`BITUME_HTML` exporté — leçon de la 0.2.461), `troll-assemble` 11/11 sur le dist 0.2.462, verrou FERRO 0.3.53 (35 modules), build 0.2.462 (19 859 465 octets, sha256 `ab53a044a53c9fa3`). CI : deux runs d'abord rouges sur le lot 3 — `pilote-en-feu` et `nappes-decor`. Le premier, **cause démontrée** : le garde « box inchangé au bit près » comparait l'empreinte du rendu à une référence enregistrée sur Spark (aarch64) alors que la CI tourne en x86_64 — les builds Node (même V8) diffèrent d'un ULP sur certaines transcendantes (`Math.asin` : 19 valeurs sur 2 000 entrées déterministes différentes entre les deux builds), ce qui déplace la rotation des dalles (`src/equipe-stands.js:131`) et tout le flux. Reproduit à l'identique sous docker x86_64 (empreinte = « actual » de la CI), localisé image par image (1 ULP sur la composante médiane d'une pièce « bevel », sonde des transcendantes consignée). Correctif : **deux références par architecture** (arm64 enregistrée sur Spark, x64 sous docker — entrée 1 vérifiée identique à la CI réelle), comparaison bit à bit conservée, toute autre architecture refusée avec instruction d'enregistrer les siennes ; 9/9 vert sur Spark et sous docker x86_64. Diagnostic, tableau et outils : `docs/reprise/rapports/x3-ejection-piste-20261210/DIAGNOSTIC-ARCHITECTURE.md` + `preuves-pilote/outils/` (diag-box, hash-box, probe-asin). `nappes-decor` : médiane de trois mesures contre seuil 150 ms, marge locale de 2 à 3, rouge puis vert sans retouche — dérive transitoire des runners, garde non touchée. Annotations du workflow enrichies (la suite en échec et ses six dernières lignes y figurent — sans jeton, journaux et artifacts renvoient 401). Run Qualification **48690259944 vert** sur `79b394b1`. **En ligne** : `./deposer.sh` depuis le Spark — commit `79b394b`, sha256 `ab53a044a53c9fa3` vérifié sur la page servie et `/salon/sante` ; 3 versions conservées pour retour arrière.

**Limites** : pas de PhysX sur Spark — les suites du cœur courent la simulation Frenet de production (sondes PhysX de l'épave au rapport) ; repère de la scène pilote figé à l'ouverture (l'épave glisse ≤ 3 m avant de s'arrêter) ; abandon de J2 en écran partagé : son écran passe dehors mais la séance continue ; flammes pâles en rendu logiciel (à repasser au matériel) ; « images par seconde sur le Mac (palier Moyenne) à ±5 % » de la mission en attente (Mac retiré du service) ; captures : jour/nuit × projeté/bas-côté (pilote), cockpit au choc / dehors suivant / écran partagé / résultats (joueur). Rapports : `docs/reprise/rapports/x3-ejection-piste-20261210/` (RAPPORT-COEUR.md, RAPPORT-PILOTE.md, RAPPORT-JOUEUR.md + preuves).

## 10 décembre 2026, BITUME 0.2.461 en production — sols photoréalistes (FERRO 0.3.53) et cockpit partie B (mission SOLS-COCKPIT)

Poursuite autonome (« termine tout le backlog en toute autonomie », « go go go ») ; David : « up » pour la mise en ligne. Mission relayée par Claude Code (`docs/reprise/MISSION-SPARK-SOLS-COCKPIT-2026-12-10.md`, parties A sols et B cockpit), trois versions déployées ensemble (HEAD), retour arrière disponible (3 versions sur amiga).

**Partie A — sols, BITUME 0.2.459** : FERRO 0.3.53 propagé (35 modules vérifiés ; cœur physique octet pour octet identique — p64 et records conservés). Bibliothèque de sols WebGPU cuite au démarrage (`ground_base`, six couches 512×512 : sable, terre, roche, prairie, gravier, neige — couleur sRGB, hauteur, normale, rugosité, occlusion, mips) : lecture anti-répétition à deux indices mélangés par la hauteur, couches par teinte d'hôte, éboulis et roche par pente, roche à 4 m et 40 m (montagnes lointaines), détail ×4,7 sous 14 m, macro-variation à 30 m et 200 m ; sols naturels mats (plus d'éclat solaire, de SSR ni de ciel renforcé — seules les flaques gardent leur miroir) ; perspective aérienne. WebGL2 inchangé (traces historiques vérifiées, `renderer-ombres-photo` 13/13). Qualification : FERRO 266/266 (`bootbake` 7/7 mis à jour) ; essai navigateur du banc de cuisson sur Chrome 158 WebGPU logiciel (Spark, Vulkan/lavapipe) : sansErreur, pbr/motifs/LUT, banque cuite sans canvas, A/B stables — tous vrais (`budgetGpu` non qualifiable en logiciel : médiane 1 098 ms contre 0,3 ms — qualification matérielle au Mac) ; suite Bitume 326/329, les trois seuils de temps verts en relance seule. **Contrôle visuel à poses identiques** (10/10 empreintes SHA-256 égales, WebGPU, 0 erreur, deviceLost faux) : verdict « mieux » sur les quatre familles — rideau vert aplati disparu (pixels verts dominants 16,9 % → 6,6 % à mi-distance, touffes et marbrures ocre au lointain), strates de roche aux montagnes lointaines, bandes sable/terre granuleuses et plus chaudes à Marseille, terre et sable devenus mats au soleil de face (éclat disparu, teinte chaude ±0,5 point) ; aucun « tranche trop » entre couches → aucun réglage de shader (proposition conditionnelle consignée pour Claude si le regard Mac juge la limite neige/roche sèche : amplitude macro .80+.40 → .86+.28, teinte d'hôte inchangée). Observations consignées : neige plus sombre (p99 −10 à −31, à juger au Mac), bande lisse sur l'accotement cimes-strates (nappe hors plage, hypothèse `src/moteur/renderer.js:1166`), striures parallèles rasantes sur la roche de pente (aliasing en mouvement, non mesurable en poses fixes), feuillage légèrement plus chaud sous pluie. Rapport : `docs/reprise/rapports/sols-cockpit-20261210/RAPPORT-SOLS-VISUEL.md` + 62 captures.

**Partie B — cockpit, BITUME 0.2.460** : l'avant-bras n'est plus une Bézier en 6 tronçons de la manchette au coude (il « pliait comme un élastique ») — segment droit (manchette + 1,7 cm → coude), plis de manche (`MANCHE_PLI`, creux centré sin(π t)) et dégagements du levier conservés point par point ; os 0,33 (bras) / 0,27 (avant-bras) au lieu de 0,27/0,29 ; champ vertical par défaut 58° (clamp 55–105, migration `champRevu` une fois des anciens défauts 69/70/80 — les valeurs mémorisées du joueur sont gardées, décision du 14/11 respectée), boost plafonné à +4° (il montait jusqu'à +13,1°), œil avancé de 3 cm dans `cameraCockpit` (OEIL anatomique intact, garantie rétros du 21/11 préservée). Mesures : épaule–poignet max 0,5405 m (braquage) / 0,5492 m (passage) < 0,58 sur tout le braquage ; prise rigide (poignet constant à 0,1731 m du centre de jante aux 21 braquages — `src/main.js` sans changement) ; jante 21,9 % → 27,3 % de la largeur d'écran (« près d'un tiers » F1 25). Hook `src/index.html` : curseur `#v-champ` min 60 → 55. Tests : `cockpit-bras` (6) et `cockpit-cadrage` (5) nouvelles, contrats élargis et documentés, fixture `voiture-identite-0396` régénérée (image voulue, objets et appels identiques).

**Régression réelle attrapée par la suite complète, BITUME 0.2.461** : l'avant-bras droit laissait **106 traversées de maillages du pommeau** au balayage (10 couples × 5 volants × 41 phases × 13 rôles ; 0 avant le lot) — le repoussement point par point ne garantit pas les cordes et le bloc de contrôle de la Bézier supprimée façonnait la courbe globalement. Correctif : repoussement à cinq rayons bornés (bow cohérent perpendiculaire au segment opposé au pommeau, bow+boîte, opposé au pommeau, boîte historique, vertical) + garde adaptative du coude droit (relevage proportionnel de la cible z plafonné 0,208, os exacts, nul au seuil = continu). Balayage final : 0 traversée ; marge pommeau 2,954e-2 m ≥ 2,3 cm (améliorée) ; contrats cockpit revérifiés. Les cinq suites `pilote-*` rouges sont remises en contrat : quatre contrats obsolètes (os 27/29 → 33/27, valeurs mesurées, tolérances inchangées — oracle partagé `tools/qualification/pilote-thorax.mjs` mis à jour) et la régression réelle ci-dessus. Doute documenté sans forçage : une pose sur 2 870 a le coude à 0,05553 m du pommeau (sous le seuil nominal des sphères 0,0565, au-dessus du contact réel des maillages facettés — balayage à 0).

**Qualification finale et mise en ligne** : suite complète **331/331** sur Spark (dont les trois seuils de temps verts sans relance ; reproduit aussi sous le Node 24.24.0 exact de la CI), build sha256 `e01a1e44a841699b…`, 19 811 068 octets. CI : après deux runs en échec (lots 2 et 3), le nom des suites en échec a été passé par annotation de job (journaux et artifacts illisibles sans jeton GitHub sur le Spark) — lot 2 : `troll-assemble`, lot 3 : `nappes-decor`. Le lot 2 était un contrat obsolète de **notre vague** : l'oracle `tools/qualification/troll-assemble.mjs` exigeait les anciens os 0,27/0,29 (changement légitime du lot cockpit → 0,33/0,27, même remise en contrat que l'oracle partagé `pilote-thorax`) ; la suite complète locale ne l'attrapait pas parce que ses tests candidats sautent sans `BITUME_HTML`, que la CI exporte vers le dist du commit ; les oracles négatifs « phase figée » et « retour supprimé » étaient des effets collatéraux (assertion métier tuée avant l'assertion des os, dans le même contrôle). Corrigé, reproduit et vérifié 11/11 sous conditions CI sur le dist 0.2.461 (le dist 0.2.458 était 11/11 vert avant le lot — cause bien le changement d'os). `nappes-decor` (médiane de trois mesures, seuil 150 ms inchangé) : marge locale de 2 à 3 (médianes 45,9–74,5 ms), rouge deux runs puis vert — dérive transitoire des runners, garde non retouchée. Run Qualification **48629118075 vert** (démarrage Chrome WebGPU + 4 lots + agrégat) sur `bacc046c`. **En ligne** : `./deposer.sh` depuis le Spark — commit `bacc046`, sha256 `e01a1e44a841699b` vérifié sur la page servie (`https://bitume.estrasse.fr/`, 19 811 068 octets) et `/salon/sante` (0 partie, 0 machine) ; 3 versions conservées pour retour arrière. Captures du cockpit à MÊMES poses pour le choix de David (`ligne-droite`, `epingle-braquage-maximal`, horloge 12,417 s identique) : `docs/reprise/rapports/sols-cockpit-20261210/cockpit-captures/` (`apres/` d'origine conservé intact + `apres-fix/` régénéré sur le build corrigé, champ 58, backend webgl2, échec faux).

**Limites** : champ effectif landscape 61,5° au défaut et non 58° (la garantie rétros du 21/11 exige 61,55° avec l'œil avancé — aucune garde retirée ; le 58° s'applique en portrait et dès que le joueur règle son champ) ; jante 27,3 % et non 33 % (l'imposer retirerait la garantie rétros ou déplacera les rétros — hors mandat) ; silhouette extérieure changée par les os 33/27 (même modèle articulé, décision du 20/11) ; `budgetGpu` de la cuisson et la « neige plus sombre » relèvent du Mac ; rendu logiciel pour les captures sols (les images valent à poses identiques, pas pour la cadence — aucun FPS matériel revendiqué). Rapports : `docs/reprise/rapports/sols-cockpit-20261210/` (RAPPORT-SOLS-VISUEL.md, RAPPORT-COCKPIT.md, RAPPORT-COCKPIT-FIX.md).

## 10 décembre 2026, BITUME 0.2.457 en production — radar posé au-dessus du bloc vitesse

David : « mais ton radar est superposé au nom du pilote ! ». Le retrait fixe de 120 px de 0.2.456 ne suffisait pas sur grand écran. En bas, le radar se cale désormais 10 px au-dessus du bloc mesuré (vitesse et nom à droite, carte à gauche), recalé à chaque apparition. Commit `438578e`, sha256 `c0577d751b3124b2`, run Qualification 48491528199 vert.

## 10 décembre 2026, BITUME 0.2.456 en production — radar de proximité au corps à corps

David : « le genre de radar en bas c quoi ? en tout cas c superposé sur le reste collision c nase ». Le radar (lot L6) couvrait 160 m devant en permanence par-dessus le cockpit, et une voisine flanc contre flanc tombait sous la flèche du joueur. Il ne s'affiche plus qu'au corps à corps (35 m avant/arrière, 10 m de côté, fondu, maintenu 1,2 s), voitures en rectangles, côté exagéré, contact latéral en rouge. Test ajouté dans `verifications/hud-tableau-bord.test.mjs`. Commit `b84de55`, sha256 `796bf88cad95406e`, run Qualification 48489489102 vert. La carte en bas à gauche n'était pas en cause : le Dock macOS la masquait sur la capture.

## 9 décembre 2026, BITUME 0.2.455 en production — vagues autonomes 3, 4 et 5 (multi-agents) et correctif du smoke d'intégration

Directive permanente de David (« termine tout le backlog en toute autonomie », « multi agent c'est
essentiel ») : dix lots d'agents supplémentaires, un worktree par lot, propriété de fichiers
disjointe, intégration sérialisée. La production passe de 0.2.453 à 0.2.454.

**Vague 3** : anti-coincage IA (`course.test.mjs` vert sur Spark sans assouplir une assertion — le
rival 11 rampait à 0,1 m/s hors piste pendant 120 s, la rampe compte désormais pour le blocage) ;
« Revoir » (L7 : anneau borné 758 400 octets, ralenti ×0,1–×4, caméras TV par le réalisateur,
télémétrie) ; niveaux de réalisme (L11 : arcade/sport/simulation depuis les aides existantes) ;
physique **p63** (adhérence de grêle par champ scalaire lu au pas de simulation — M2 clôturé —,
vibreurs bombés/ondulés sous les roues et contact du pneu en trois points par roue — L10 —, maillage
dessiné et 54 empreintes `solides-physx` inchangées) ; îlots BDTRE de Pietraporzio/Argentera
réancrés (26 sur 27, 0 flottant, pieds enterrés 0,42–0,45 m, un îlot écarté par le garde-fou façade,
garde anti-dérive `larche-ilots-ancrage` ajoutée).

**Vague 4, physique p64** : piste vivante (L4 : carte de caoutchouc monde de cellules 3 m, dépôt au
pas de simulation 120 Hz, éviction FIFO bornée à 32 768, adhérence par zone sous le contrat de l'eau
et de la grêle — sous le seuil de trafic chaque bit reste p63 ; mesuré : tour moyen −0,5 %, contacts
90→59, 0,52 ms/s pour douze voitures, témoin `determinisme-p64` scellé) ; L8 défis (épreuve de la
semaine à graine ISO, échelles de carrière, fiche du pilote en lecture des records) + L9 commandes
(volant par inclinaison du téléphone avec repli, gâchettes adaptatives si le navigateur les offre) ;
fins Larche (clochers de Bersezio/Sambuco et borne du col ancrés au minimum du pourtour — 0,000 m de
flottaison —, garde d'arêtes dégénérées : 78 aiguilles < 2 mm supprimées, silhouette ≤ 2 mm prouvée) ;
bande grise de Marseille **diagnostiquée** : c'est le fort Saint-Nicolas vu à l'ombre sous le « jour »
(matière 23, strates invisibles à 108 m) — capacité FERRO décrite au rapport marseille-grise §6, aucun
correctif côté jeu prouvé.

**Vague 5** : A4 — l'exposition du tunnel existait déjà (mesurée : cible 1,32 sous la voûte, lissage
0,8 s) ; le vrai correctif côté jeu : les rétroviseurs reçoivent la luminance d'adaptation
(`oeilGlace`, vue principale inchangée — 0 écart sur 72 images) ; le manque principal est moteur
(`fx.brightness` ignoré par l'image en WebGL2 — preuve bit à bit, capacité au rapport a4-exposition
§5) ; vinadio-place : 27 aiguilles < 2 mm sur 30 supprimées (les 3 restantes sont gelées dans la
triangulation du fort), silhouette ≤ 2 mm démontrée numériquement ; S5 brume de chaleur — module
`src/brume-chaleur.js` (cartes d'air chaud en matière fumée FERRO, été/soleil haut/sec, budget
0–24 cartes par palier, tunnels exclus) câblé dans jeu.js ; la réfraction vraie du bitume sec exige
une capacité FERRO (cahier des charges au rapport brume-chaleur §7).

**Smoke d'intégration** (agent dédié sur la page construite, Chrome headless WebGL2) : les six
raccords de la vague 5 sont sains dans la boucle de rendu réelle (brume force 0,906 avec témoin
hiver à 0, grêle air/dépôt/fonte, `oeilGlace` en tunnel sans erreur, Revoir aux touches V, panel
Défis et `noterDefis`, piste vivante p64) — et le fumage a découvert un défaut **préexistant** :
les curseurs de maintien de rendu (`curseurMaintien`/`curseurMaintienRetro`, depuis 0.2.404,
`db1dfd05`) n'étaient jamais bornés au changement de scène ; toute bascule d'un circuit riche
(1 324 lots) vers un circuit pauvre (568 lots) lisait `lots[curseur].foret` hors tableau et tuait
chaque frame (712 erreurs identiques en Chrome headless ; grand→petit plante, petit→grand non).
Correctif : repli des deux curseurs avant la lecture dans `rendreImage` ; test de régression
`verifications/curseurs-maintien.test.mjs` (bascule du smoke, balayage stable, cadence douce, et
contrôle négatif : le corps d'avant correctif lève bien `TypeError`). Les sources changeant, la
version montée à la construction est **0.2.455**.

**Physique p64 : les records et fantômes repartent à zéro** (deux bumps le 9 décembre — p63 grêle et
vibreurs, p64 piste vivante — conséquence documentée de la règle d'or AGENTS.md).

CI : le lot 3/4 était rouge sur Ubuntu — diagnostic : la CI résout node 24 vers v24.24.0 (V8 autre
que celui des fixtures p63/p64) et sans témoin scellé la comparaison des empreintes stockées court
sur toute machine ; le design p62 (commit 82be8019) la limite à la machine d'origine quand un témoin
existe. **p64 scellé** sur ce modèle (archive `replay-physx-ccb386f.json.gz`, champs
temoin/plateforme/architecture/v8, carte d'archives) ; p63 reste archive non scellée (jamais
exécutée depuis le bump p64). Lot 3 reproduit local : 81/81 vert. Le lot 2/4 rouge isolé du run
suivant est un aléa de runner : 82/82 vert en local sur ce même commit, run de relance
48404412568 vert sur les quatre lots et le démarrage Chrome.

Qualification : suite complète Spark 323/327 — quatre rouges de seuil de temps (`decor`,
`decor-allocation`, `effets-allocation`, `nappes-decor`) reproduits **rouges dès la base 56c2d0f1
au calme** (Route-des-Cimes médiane 164,8 ms > 150, contre 78,7 ms au repos plus tôt ; 66 processus
Chrome orphelins des agents de captures tués en chemin, load 42) : instabilité de machine
documentée, aucune régression des lots — la CI est verte sur le même code. `simulation-sorties`
réparée par tracé jumeau par contexte (p64 : deux états sur une même chaussée vivante se voient
les dépôts) ; `curseurs-maintien` 4/4 avec contrôle négatif ; FERRO 0.3.52 (35 modules) ; build
0.2.455 : 19 634 864 octets, sha256 `0797ac0f9ab41f86…`. Run final de la 0.2.455 : run
48427643095. Déployé sur bitume.estrasse.fr (sha256 `0797ac0f…` vérifié par curl indépendant,
salon actif) ; retour arrière vers 0.2.453 (`releases/237b8426…`) et 0.2.451 (`releases/9f38ef50…`)
gardées sur amiga.

**Signalé à David** : brume absente des rétroviseurs et de la vue J2 (choix assumé du lot S5, à
valider) ; A5 double tampon et réfraction vraie = capacités FERRO à trancher ; atlas profonds T3 et
mesures matérielles du banc en attente de GPU réel ; L9 à essayer sur téléphone réel. Rapports :
[docs/reprise/rapports/](docs/reprise/) (physique-p63, piste-vivante, jeu-replay, defis-commandes,
larche-ilotfix, larche-fins, vinadio-aiguilles, marseille-grise, a4-exposition, brume-chaleur),
[MEGA-LISTE](docs/reprise/MEGA-LISTE-2026-11-29.md).

## 9 décembre 2026, vagues autonomes 1 et 2 — BITUME 0.2.453 en production

Chantier autonome demandé par David (« termine tout le backlog en toute autonomie », « multi agent
c'est essentiel ») : dix lots d'agents en deux vagues, un worktree git par agent, propriété de
fichiers strictement disjointe, intégration sérialisée. La production passe de 0.2.451 directement
à 0.2.453 — la 0.2.452 (vague 1) a été poussée mais pas déployée seule : son run CI a été annulé
par le plafond de 6 minutes du job Chrome (suites 4/4 vertes) ; le plafond est porté à 15 minutes
(contrôle non relâché).

**Vague 1 (0.2.452, poussée)** : bouleau islandais/écossais et teinte par sujet des imposteurs
(rideau vert) ; fumée des pneus sans boules et anneaux d'onde de choc (F1) ; grêle fondante (M2) et
climat par saison (S1) ; automne feuilles au sol envolées, printemps fleuri, hiver bonhommes et
sapins illuminés, fanions d'été (S2–S4) ; banc de fluidité `tools/qualification/banc-fluidite.mjs`
et [protocole + recherche](docs/reprise/REGULARITE-2026-12-09.md).

**Vague 2 (0.2.453)** : drapeaux jaune/bleu, voiture de sécurité virtuelle et allure imposée (L5),
tableau de bord avec radar, palette daltonienne Okabe–Ito et podium (L6) ; arrivée de Larche sur la
Piazza Vittorio Veneto de Vinadio — 62 bâtiments BDTRE/OSM, église, fort, parkings, faux fort
retiré (V2) ; grêle sur la Route sans fin (adoption de fenêtre) et climat cohérent hôte/invité
(`climatCoherent`) ; mélèze du Baïkal, palmiers du Corail, rotation et marbrure de l'atlas des
imposteurs (T4) ; Marseille d'après les vrais lieux — Vieux-Port, MuCEM, forts Saint-Nicolas et
Saint-Jean, Pharo, NDG, Vélodrome, Cinq-Avenues, Le Panier, Joliette (V1).

Qualification : suite complète Spark 306/310 — `course.test.mjs` rouge dès la base (rival coincé
hors piste, environnement Spark, CI Ubuntu verte ; corrigé par la vague 3) ; `decor-allocation`,
`effets-allocation` et `nappes-decor` verts en relance seule (seuils de temps sous charge) ; CI
GitHub verte sur 237b8426 ; FERRO 0.3.52 (35 modules) ; physique p62 scellée (54 empreintes
`solides-physx` identiques). Déployé sur bitume.estrasse.fr (sha256 `5e02a118219e8ebb`, salon
actif, vérifié par curl indépendant) ; retour arrière vers 0.2.451 (`releases/9f38ef50…`), 0.2.450
(`releases/82be8019…`) gardées sur amiga.

**Signalé à David** : (1) la pluie d'été MANUELLE hérite désormais de la grêle de sa force —
changement assumé du lot grele-suite pour la cohérence hôte/invité, à dire si le Manuel doit rester
strict ; (2) Sainte-Croix (Marseille) non situé le long du parcours — à trancher ; (3) les mesures
matérielles du banc de fluidité attendent les machines de David (Mac mis de côté, david-pc sans
réponse au 9 décembre) ; (4) X3 pilote éjecté en piste et R5 GT Turbo : décisions David en
attente. Rapports : [vague 1 et 2 dans docs/reprise/rapports/](docs/reprise/),
[MEGA-LISTE](docs/reprise/MEGA-LISTE-2026-11-29.md).

## 9 décembre 2026, revue des brouillons S2 et S3 close — la production est restée la 0.2.451

Relecture du point 3 du relais du 5 décembre (`docs/reprise/MISSION-RELAIS-2026-12-05.md`) : les neuf commits
S2 (lumière de la végétation) et S3 (bords des circuits) de `spark/mega-20261204`, confrontés au main 0.2.451.
Verdict : **neuf jetés**, tous remplacés par des lots qualifiés — relais maillage→imposteur projeté et grain
par arbre (0.2.445/0.2.447/0.2.448), soutènements en pierre fermant le dessous du circuit sur tous les
circuits (0.2.447/0.2.449, 54 empreintes identiques), tapis d'herbe GPU supprimant la bascule prairie (0.2.451).
Rien fusionné, rien déployé, branche conservée comme histoire. Revue complète et preuves documentaires :
[`docs/reprise/REVENUE-S2-S3-2026-12-09.md`](docs/reprise/REVENUE-S2-S3-2026-12-09.md).

## 7 décembre 2026, BITUME 0.2.451 en production

`Fine ×10` sur **tous les circuits** (étalonné d'abord sur le Circuit des Longues Ombres), classement automatique du Mac Apple Silicon en **`Moyenne`** (~60 FPS stables, `REVISION = 8`, `src/autoconfig.js`, `src/banc-configuration.js`) et cartes desktop **RTX 5060–5090** en **`Fine`/`Extra`**, gouverneur spatial d'équilibrage des triangles (`src/budget-triangles.js` : vue principale + glaces, hystérésis douce sans pop), herbe GPU sans aucun pop devant le nez (`src/herbe-gpu.js` : tore `512×512` sur 108 m, tri par distance `d2` avec garantie 0–35 m, 4 200 à 5 600 tuiles × 3 sous-brins ≈ 1,1 M+ brins courbes, suppression des rangs grossiers `prairie-proche` / `herbes-val` sous tapis GPU), sols herbeux accordés à la teinte de l'herbe jusqu'à 6 000 m (`25.125` `organicSoil` + `soilBlades`, y compris terrains dédiés Larche/Marseille) et généralisation des recettes procédurales FERRO anti-cartoon (`21.125` asphalte gommé sur trajectoire, `22` béton patiné, `23` roche stratifiée + lichen dont Pont de la Gorge et rochers, `24` tôle peinte écaillée et publicités délavées, PCSS actif en `Fine`, définition Native 4K/Retina débridée en `Fine`, relais arbres 420 m, flore/faune/colonies/public ×10). 295/295 suites vertes (`p62` intact, [rapport, profils Retina M5 et 6 paires de captures avant/après](docs/reprise/rapports/spark-longues-ombres-2026-12-06/RAPPORT.md)). Commit `9f38ef5`, qualification GitHub verte ([run 47717292207](https://github.com/M4D135/bitume/actions/runs/47717292207)), déployé sur `bitume.estrasse.fr` (sha256 `af2110f0c250922b`, salon actif) ; retour arrière possible vers `0.2.450` (`82be801`) et `0.2.449` (`fc49d91`) sur `amiga`.

## 6 décembre 2026, BITUME 0.2.450 en production

F1 seule complète, sonde GPU `S5` et suppression intégrale des raccourcis en terre (`rallye`) sur tous les circuits et la Route sans fin : retrait de `modeles/peugeot-205-gti/`, `src/voiture-205*.js`, `src/rallye.js`, workflows/outils/suites associés (page brute **−7,6 %** à 19,32 Mo, gzip **−14,1 %** à 5,26 Mo ; triangles de nappes −11,6 % sur `route-des-cimes`, −19,8 % sur `grand-huit` ; `src/mesures.js` piloté uniquement par `rendu.setProfiling`, zéro `rendu.profile()` ; physique `p62` scellée avec témoin multi-plateforme `replay-physx-3c9089f.json.gz`, 294/294 suites vertes, [rapport et capture du Spark](docs/reprise/rapports/spark-f1-sans-rallye-2026-12-06/RAPPORT.md)). Commit `82be801`, qualification GitHub verte ([run 47677533996](https://github.com/M4D135/bitume/actions/runs/47677533996)), déployé sur `bitume.estrasse.fr` (sha256 `9a090ce798a4cf9c`, salon actif) ; retour arrière possible vers `0.2.449` (`fc49d91`) et `0.2.448` (`92500fc`) sur `amiga`.

## 6 décembre 2026, BITUME 0.2.449 en production

Soutènements en pierre généralisés sous toutes les rives flottantes (> 30 cm au-dessus du relief rendu) sur l'ensemble des circuits (`src/decor.js`, `src/marseille-decor.js`, passage inférieur de l'Ovale préservé), exclus de PhysX (54 empreintes `p61` identiques, 299/299 suites vertes, [rapport et captures avant/après du Spark](docs/reprise/rapports/spark-dessous-v9-2026-12-06/RAPPORT.md)). Commit `fc49d91`, qualification GitHub verte ([run 47648839911](https://github.com/M4D135/bitume/actions/runs/47648839911)), déployé sur `bitume.estrasse.fr` (sha256 `98e2a37efc21d34e`, salon actif) ; retour arrière possible vers `0.2.448` (`92500fc`) et `0.2.447` (`64422ca`) sur `amiga`.

En cours sur le Spark : (1) Mission 4 — retrait complet de la `205`, sonde GPU `S5` et suppression intégrale des raccourcis en terre (`rallye`), suivie de (2) Mission 5 — sur **tous les circuits** (étalonné d'abord sur le Circuit des Longues Ombres) : qualité `Fine` ×10 taillée pour RTX 5060–5090 (~30 FPS stables sur Mac), Mac classé en `Moyenne` (~60 FPS), équilibrage spatial des triangles, herbe sans pop devant le nez, sols accordés à l'herbe jusqu'au loin et matières photoréalistes anti-cartoon.

## 6 décembre 2026, BITUME 0.2.448 en production

Variation par arbre des imposteurs d'arbres lointains (`src/forets-octa.js`) : « séisme de feuilles » procédural par graine d'arbre avec plancher à 3 pixels anti-scintillement, redonnant le grain d'ombre aux houppiers cuits sans biais de luminance (`121,5 = 121,5` de jour, `100,9 = 100,9` au crépuscule) ni coût GPU mesurable (`9,37 ms = 9,37 ms` au cockpit du Grand Huit, +0 % mémoire/cuisson, [rapport du Spark](docs/reprise/rapports/spark-imposteurs-2026-12-05/RAPPORT.md)). Commit `92500fc`, qualification GitHub verte ([run 47624503650](https://github.com/M4D135/bitume/actions/runs/47624503650)), déployé sur `bitume.estrasse.fr` (sha256 `0f0ad87366458caf`, salon actif) ; retour arrière possible vers `0.2.447` (`64422ca`) et `0.2.446` (`ead78fb`) sur `amiga`.

Suite immédiate par le Spark : (1) fermeture des vides restants sous les chaussées (`V9–V10` et rives hors Lacets), (2) fin du retrait complet de la `205`, sonde GPU `S5` et suppression intégrale des raccourcis en terre (`rallye`), (3) chantier pilote sur le **Circuit des Longues Ombres** : refonte photoréaliste anti-cartoon des matières/sols/herbes (correction du pop d'herbe devant le nez et sol accordé à la teinte de l'herbe jusqu'au loin), classement du Mac en `Moyenne` (~60 FPS), qualité `Fine` ×10 taillée pour RTX 5060–5090 (~30 FPS stables sur Mac) et équilibrage spatial des triangles sur toute la carte.

## 6 décembre 2026, BITUME 0.2.447 en production

Intégration de la PR #60 (`chatgpt/lumiere-bords-20261205`) : relais maillage/imposteur échelonné par arbre entier sur 24 m (`src/forets-octa.js`) et soutènements en pierre sous les branches empilées des Lacets de l'Aiglière (`src/decor.js`, exclus de PhysX dans `src/solides-physx.js`, physique identique). Les 35 contrôles rouges historiques ont été rejoués et prouvés en échec dès `main` ([CI-35-RECEPTION](docs/reprise/rapports/chatgpt-lumiere-bords-2026-12-05/CI-35-RECEPTION.md), [WORKFLOWS](docs/reprise/rapports/chatgpt-lumiere-bords-2026-12-05/WORKFLOWS.md)). Commit `64422ca`, qualification GitHub verte ([run 47587872776](https://github.com/M4D135/bitume/actions/runs/47587872776)), déployé sur `bitume.estrasse.fr` (sha256 `4d9851f534bdc06b`, salon actif) ; retour arrière possible vers `0.2.446` (`ead78fb`) et `0.2.445` (`6bd57f7`) sur `amiga`.

## 5 décembre 2026, BITUME 0.2.446 en production

F1 seule côté joueur (David, 4 décembre : « vire les 205 et choix vehicule, c nase on reste sur des F1 ») : plus de page « Voiture » ni de choix de véhicule, toute la grille roule en monoplace, garage et foyers de feu sans 205 ; budgets du décor mesurés à la médiane de trois constructions. Commit `ead78fb`, qualification GitHub verte, déployé sur `bitume.estrasse.fr` (sha256 `2b669a4c8632e96a`, salon actif) ; retour arrière vers 0.2.445 (`6bd57f7`) et 0.2.409 (`ec90fca`), gardées sur amiga. Le code, les modules et les données de la 205 sont encore dans la page : le Spark les retire sur `spark/f1-fin-20261205` (brouillons à relire). Brouillons S2 (lumière de la végétation), S3 (bords des circuits) et S5 (profil GPU) du Spark non relus, sur `spark/mega-20261204`. Relais et travail restant : [MISSION-RELAIS-2026-12-05](docs/reprise/MISSION-RELAIS-2026-12-05.md).

## 4 décembre 2026, BITUME 0.2.445 en production

Au-delà de 135 à 151 m, le feuillage des dominants devient un imposteur octaédrique cuit sur le GPU au chargement. Le bois garde ses maillages FERRO. Au cockpit du Grand Huit sur le Mac M5, le rendu principal passe de 12,06 à 10,75 ms en médiane GPU, et de 5 398 855 à 4 895 035 triangles. Le proche, les glaces et l’hiver restent identiques au pixel près à la 0.2.409. Le feuillage lointain garde son grain, que la 0.2.412 refusée le 3 décembre perdait. Le numéro 0.2.445 suit les candidats locaux du 3 décembre, numérotés de 0.2.410 à 0.2.444 et dont aucun n’est publié. Déployé sur `bitume.estrasse.fr` (4,59 Mo en Brotli, salon actif). [Réception, planches et banc M5](docs/reprise/rapports/t3-imposteurs-0.2.445/RECEPTION.md) · [Reçu de production](docs/reprise/rapports/t3-imposteurs-0.2.445/PRODUCTION.json).

## 2 décembre 2026, BITUME 0.2.409 en production

FERRO 0.3.52 anime conjointement le fût, les charpentières et les rameaux (`26`) avec le feuillage (`27`), y compris sur les arbres nus d’hiver et dans la passe d’ombre. À Marseille, l’alignement du Prado plante des platanes à écorce claire provençale, feuillés en été et nus en hiver au même pied. Déployé sur `bitume.estrasse.fr` (4,58 Mo en Brotli, salon actif). [Captures été/hiver, vent des branches et banc M5](docs/reprise/rapports/vent-platane-0.2.409/RECEPTION.md) · [Reçu de production](docs/reprise/rapports/vent-platane-0.2.409/PRODUCTION.json).

## 2 décembre 2026, BITUME 0.2.408 en production

La F1 et la 205 proposent six vues de conduite. Leur vue arrière temporaire cadre la route, et les glaces portent à 150 ou 180 m. Les douze retours de caméra ont été exercés en course sur le Grand Huit. La page est déployée sur `bitume.estrasse.fr` (4,58 Mo en Brotli, salon actif), regroupant les lots 0.2.402 à 0.2.408. [Captures, performances et qualification](docs/reprise/rapports/cameras-0.2.408/RECEPTION.md) · [Reçu de production](docs/reprise/rapports/cameras-0.2.408/PRODUCTION.json).

## 2 décembre 2026, BITUME 0.2.407 sur main

Les dix circuits et la Route sans fin utilisent les nouveaux modèles d’arbres. Les 36 vues de conduite reproduisent exactement l’image obtenue après la reprise des modèles. Les rétroviseurs ont leur propre géométrie forestière. Sur le Grand Huit, avec les rétroviseurs, le p95 des temps d’image passe de 30,6–33,3 ms en 0.2.405 à 26,4–28,1 ms en 0.2.407. Sans rétros, il passe de 27,2–32,7 à 31,1–35,5 ms. Le banc couvre deux répétitions par version et réglage sur le MacBook Air M5. [Captures, performances et qualification](docs/reprise/rapports/arbres-circuits-0.2.407/RECEPTION.md).

## 2 décembre 2026, BITUME 0.2.406 sur main

Les dix circuits et la Route sans fin emploient les nouveaux arbres. Au volant, les parcelles proches présentent des sujets entiers, verticaux sur la pente. Larche distingue ses sapins et ses mélèzes. Marseille garde ses pins, cyprès et platanes. L’ovale des Alizés a des palmiers à folioles et un sous-bois tropical. Les troncs des pins et des feuillus se terminent à leur dernière fourche. [36 vues aux mêmes poses](docs/reprise/rapports/arbres-circuits-0.2.406/CAPTURES.md).

La population Fine reste de 15 753 366 arbres sur les dix circuits et de 299 095 dans la fenêtre de Route sans fin mesurée. Les empreintes des terrains, statiques et mobiles sont identiques au témoin 0.2.405 sur les onze scènes. Le fichier public vérifié le 2 décembre correspond à la 0.2.401. [Réception et mesures sur Mac M5](docs/reprise/rapports/arbres-circuits-0.2.406/RECEPTION.md).

## 2 décembre 2026, BITUME 0.2.405 sur main

Sur les dix circuits en qualité Fine, le peuplement passe de 77 334 à 15 753 366 arbres, adultes et jeunes compris. Les prairies, fleurs, fougères et taillis atteignent 101 fois leur effectif. Les vertébrés passent de 2 545 à 263 183 et les insectes de 13 595 à 1 359 500. La caméra principale et les rétros sélectionnent chacun les parcelles et les habitats visibles. Le feuillu proche a davantage de ramifications et sa variante de référence descend de 18 261 à 15 232 triangles. Les raccords peints des chemins des Cimes retrouvent la couleur du terrain. [Feuillu avant/après et traversées en F1 et 205](docs/reprise/rapports/feuillu-0.2.403/RECEPTION.md).

Le train de pneus neuf et les outils dégagent désormais la roue déposée. Les techniciens terminent la séquence des pneus et des crics en sept secondes au plus. Ils laissent passer la voiture avant de retourner au garage, même quand le pilote attend au vert. Un incendie continue d’endommager le moteur en roue libre et à l’arrêt. Sur circuit, le mode dégradé permet de rallier le stand et l’intégrité revient à la fin du service. La physique passe en p61, la 205 conserve sa génération 205-g2. [Photos et essais du stand](docs/reprise/rapports/nature-stands-0.2.405/atelier/RECEPTION.md).

Avec les rétros, le p95 des temps entre images au Grand Huit sur le Mac M5 passe de 25,2–26,9 ms en 0.2.402 à 26,4–28,4 ms en 0.2.405. Sans rétros, les plages se recouvrent. La suite du chantier porte sur le vent des branches et le lointain, avec une mesure du coût des vues sur un deuxième GPU. Le dernier déploiement consigné reste la 0.2.401. [Conditions, captures, populations, incidents et suite](docs/reprise/rapports/nature-stands-0.2.405/RECEPTION.md).

Le commit du jeu `dae62a1` passe les 290 suites Node, les huit contrôles Python, la reconstruction du HTML et le départ WebGPU sur main. Le lot des budgets de décor à froid a nécessité une reprise. La référence p61 reproduit 54 empreintes PhysX. Le commit d’outillage `548db9b` permet de refaire le comparatif entrelacé du Mac. [Qualification GitHub](https://github.com/M4D135/bitume/actions/runs/46867919927) · [Empreintes et vérifications](docs/reprise/rapports/nature-stands-0.2.405/QUALIFICATION.json).

## 1er décembre 2026, Bitume 0.2.402 sur main — saut, terre et arbres

Le poste du Grand Huit repose sur une fondation au sol. Les fronts et les flancs du tremplin sont fermés, et la route basse reste dégagée. Les chemins suivent le relief avec des raccords conservés et une pente de 18 % au plus sur le catalogue contrôlé. Les pigments rejoignent ceux du terrain et les grands chevrons de couleur disparaissent.

Les arbres ont des branches et des feuilles individuelles, avec une couronne fournie, du bois lissé, des variantes et des modèles simplifiés au loin. Le feuillu en qualité Fine comporte 3 132 feuilles. Le lot arbres conserve les collisions de la 0.2.401, vérifié isolément sur 16 cas ; le terrain et les ouvrages du candidat ont leur propre géométrie corrigée. Les nouveaux chronos et fantômes utilisent p60 ; les archives précédentes restent conservées.

Les 286 suites Node et les 8 contrôles Python passent. Le témoin indépendant p60 reproduit les 54 empreintes PhysX et le HTML se reconstruit à l’identique. Les huit captures finales passent sans erreur ; elles ne constituent pas une mesure de FPS matériel. Les essais du saut F1/205 et les traversées des Cimes sur sec et boue passent. Les commits `76e6c7c` et `89d7091` sont sur main. GitHub valide les 286 suites Node, les 8 contrôles Python, le démarrage WebGPU et la reconstruction identique. Un seul lot a été rejoué après deux dépassements du budget à froid de 150 ms ; code et seuils inchangés, premières mesures conservées. Le site reste signalé en 0.2.401 ; aucune mise en ligne demandée dans ce lot. [Captures, réception et limites](docs/reprise/rapports/saut-terre-arbres-0.2.402/RECEPTION.md).

## 30 novembre 2026, Bitume 0.2.401 en production

Les prochains décors de la Route sans fin sont envoyés au GPU avant le raccord, y compris pour les rétroviseurs. Au point de passage, les deux essais F1 comparés utilisent les tampons déjà prêts. Sur le PC Radeon, le départ de la 205 coûte aussi environ une demi-seconde de moins. [Raccords, départ, images et vérification du site](docs/reprise/rapports/raccords-0.2.401/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.400 en production

Val-Brûlé prépare la chaussée, les arbres et le terrain en plusieurs images. Les fenêtres de la Route sans fin transfèrent aussi leurs données par lots. La circulation roule dans les deux sens et le poste propose trois compositions originales. La 205 utilise son propre échappement. Les mesures conservent les gels observés sur Mac et les temps à froid des six machines Linux. [Vérification de la publication](docs/reprise/rapports/route-0.2.400/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.398 en production

La physique écarte jusqu’à 18 segments de piste quand un calcul de distance garantit la même projection. La faune des prochaines fenêtres se prépare en plusieurs images, les balais de la 205 conservent leur repère au repos et le ciel saute les calculs dont la contribution est nulle. Les gains par opération et les temps de trame sont consignés dans le [reçu de qualification](docs/reprise/rapports/moteur-0.2.398/PRODUCTION.json).

FERRO est public. GitHub a exécuté les 259 tests de la 0.3.49 et reproduit l’archive distribuée. [Qualification du moteur](docs/reprise/rapports/moteur-0.2.398/FERRO-GITHUB.json).

## 30 novembre 2026, Bitume 0.2.397 en production

Les caméras de démonstration suivent le peloton à la longue focale. Les peintures des F1 prennent le reflet du ciel. FERRO 0.3.48 corrige la présentation WebGL2 en qualité Auto et évite de dessiner le monde derrière le cockpit opaque.

À la sortie de station de la graine 18496, les 49 lots appelés sont déjà en mémoire. Dans la vue avant de référence, le terrain visible passe de 129 910 à 27 428 triangles soumis. Sur 64 scénarios par machine, le p99 des images atteint 18,8 ms sur Mac M5 WebGPU et 18,4 ms sur Radeon 680M WebGL2. Les pointes et les conditions restent dans le [reçu de publication](docs/reprise/rapports/television-0.2.397/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.392 en production

Les dix circuits comportent 32 véritables itinéraires bis. Le détour des Forêts du Pacifique remplace 2,36 km d’asphalte par 1,64 km de terre. Les itinéraires générés de la Route sans fin retrouvent la route en aval. Le classement, le fantôme, la carte et le jeu en ligne suivent la voiture en dehors de l’axe principal. Les nouveaux chronos utilisent la physique p59.

Le sol et les objets proches gardent leur repère lors du changement de zone. Le chrono de la Route sans fin et les suspensions tiennent compte de la 205. Le projet inclut aussi l’allègement des modèles, FERRO 0.3.45 et les retouches de lumière et de végétation. Les 279 suites, le départ dans Chrome WebGPU et la qualification Windows passent. [Réception du site et traversées](docs/reprise/rapports/rallye-0.2.392/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.389 en production

Sur iPhone, les cartes du menu passent de 76 à 60 pixels sur le simulateur en portrait. Le badge de version garde sa place à côté du logo. En démo, le bandeau et le nom du circuit se lisent au pied de la piste en portrait et en paysage. Les commandes tactiles gardent au moins 44 pixels de côté sur les six formats testés.

Chaque démo tire au hasard la F1 ou la 205 GTI. Le tirage vaut pour la séance entière, y compris sur la Route sans fin. En course, le garage conserve la voiture du joueur. [Vérifications de la version publiée](docs/reprise/rapports/iphone-0.2.389/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.388 en production

La F1 et la 205 utilisent les mêmes gants gris. Les deux branches latérales de la F1 passent sous la prise. Sur la 205, le pilote desserre les doigts pour laisser filer les branches pendant les grands braquages. Les tests de collision sur les surfaces affichées couvrent 380 poses de la F1 et 1 134 poses de la 205. En cockpit, le rétroviseur central vise la voie arrière et le gauche montre le dépassement. Les deux balais dégagent la pluie et la neige sur le verre, en WebGPU et en WebGL2.

La prochaine fenêtre de Route sans fin se prépare pendant la conduite. La transition lumineuse des tunnels s’étale autour des portails et les feuillus proches montrent leurs rameaux. Dans la monoplace, le compteur digital est espacé des manomètres. Les 274 suites Mac et la qualification Linux et Windows sont passées. [Réception de la production et mesures](docs/reprise/rapports/ordinateur-0.2.388/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.381 en production

Sur le Grand Huit, la 205 restait arrêtée contre un tronc au milieu du premier chemin. Elle rejoint maintenant la piste en 42 s sur le sec, 66 s dans la boue et 44 s sur la neige avec le pilote de mesure. Les corrections couvrent aussi les portiques, les rochers et les arches. À Marseille et Larche, la grille du terrain dégage la bande de terre aux raccords de tuiles.

Les chemins prennent la couleur de la terre locale. Leur grain réagit à la pluie et la terre transparaît dans la neige tassée sous les roues. La géométrie des ornières est partagée par le rendu et les collisions. Les chronos p57 restent consultables et les nouveaux temps sont enregistrés en p58. L’aide au retour reconnaît la marge de dérive de la voie empruntée. La 205 a rejoint l’asphalte depuis la sortie du Grand Huit avec l’ensemble de la boucle de jeu actif dans Chrome.

Les 274 suites ont passé la qualification du HTML sur Mac et Linux. Les tests de collision couvrent les 30 chemins fixes et 12 fenêtres de Route sans fin. [Mesures et réception du site](docs/reprise/rapports/205-rallye-0.2.381/PRODUCTION.json).

## 30 novembre 2026, Bitume 0.2.377 en production

Depuis le commit `6c3a384`, un navigateur compatible télécharge 4,67 Mo au premier accès au site. Les réponses publiques pesaient 6,41 Mo en Zstandard et 6,61 Mo en gzip. Les sept combinaisons HTTP contrôlées, y compris une visite avec cache, restituent la page qualifiée. Safari sur le simulateur Xcode a lancé la 205 depuis le garage après ce dépôt. [Réception du téléchargement](docs/reprise/rapports/205-rallye-0.2.377/DISTRIBUTION.json).

Le chargement d’un circuit fixe passe la main au navigateur entre les étapes du générateur. Changer de course ou annuler ferme le générateur avant d’installer la scène. Sur le Grand Huit dans Chrome sur le M5, le travail de génération entre deux images est passé de 195–207 ms à 22–25 ms. La durée totale de l’étape décor est passée de 260–276 à 350–353 ms. Les douze véhicules atteignent la course dans les quatre essais. [Mesures et essai d’annulation](docs/reprise/rapports/205-rallye-0.2.377/chargement-chrome.json).

Les 274 suites du HTML publié sont passées sur Mac et sur GitHub. Le garage, la course et le salon ont été reçus sur le site. Les mesures du cockpit sous le déluge et la neige figurent dans le [reçu de production](docs/reprise/rapports/205-rallye-0.2.377/PRODUCTION.json). La version précédente a son [reçu 0.2.376](docs/reprise/rapports/205-rallye-0.2.376/PRODUCTION.json).

## 30 novembre 2026, qualification 0.2.376

FERRO 0.3.44 divise par deux les transferts d’indices de terrain mesurés sur l’Autodrome des Alizés, le Grand Huit et la Passe du Beau Temps. Les parcours et triangles restent identiques. Le contrôle instrumente les écritures WebGPU et le format employé pendant le dessin. Les 254 tests du moteur passent. EMPRISE a chargé cinq quartiers dans Chrome sur chacun des deux moteurs de rendu.

Le contrôle du pilote exerce la fonction embarquée dans le HTML livré et détecte les six mutations de comportement. Le témoin PhysX p57 relance le code du commit da06e73 sur la même machine que le jeu et compare exactement les 54 états. La machine d’origine compare également les empreintes figées.

Les quatre lots Node chronométrés utilisent Ubuntu 24.04 x64. Le démarrage WebGPU et une mesure à froid continuent sur ubuntu-latest. À Node identique, cinq processus neufs ont mis 99 à 103 ms sur Val-Brûlé sur une machine Ubuntu 24.04 et 176 à 192 ms sur une machine Ubuntu 26.04. Le plafond de 150 ms des suites est inchangé. La mesure de chargement sur machine lente reste ouverte.

[Mesures GPU](docs/reprise/rapports/205-rallye-0.2.376/indices-gpu.json)

## 30 novembre 2026, qualification 0.2.375

Les 274 suites du jeu passent, dont les 47 en échec sur 0.2.372. Les neuf manœuvres en file aux stands passent avec les vrais obstacles. Les nouveaux obstacles et les itinéraires rallye ouvrent une génération physique p57. Deux replays PhysX indépendants ont produit les mêmes 54 empreintes. Les chronos enrichis de la 205 sont conservés au rechargement.

Le garage, le pilote, les feux arrière, le volant, les chemins et le Grand Huit sont intégrés. FERRO 0.3.43 éclaire le toit, les flancs et le dessous des véhicules selon la répartition des couleurs du ciel et du sol. Le simulateur iPhone 17 affiche la 205 sous la pluie et rend 59,9 images/s sur l’Ovale en paysage, profil léger. [Mesures, résultats détaillés et limites](docs/reprise/rapports/205-rallye-0.2.375/QUALIFICATION.json).

## 29 novembre 2026, qualification 0.2.374

La 205 et sa teinte sont maintenant transmises entre l’hôte et les invités. Le garage et le dépôt de pluie sur le pare-brise ont été rejoués dans Safari du simulateur iPhone 17 avec WebGL2. Les trois chemins de chaque circuit rendent un contact terre dans PhysX, y compris le Grand Huit. Deux lancements de 205 à 80 et 105 km/h franchissent la route basse et retombent sur la branche supérieure.

FERRO 0.3.42 ajoute le vernis des peintures métallisées et unies. Le rendu utilise la réflexion du ciel et le soleil dans la passe existante. Les 251 contrôles du moteur passent. EMPRISE atteint la conduite et charge cinq quartiers sur chacun des deux moteurs de rendu. La version est épinglée dans le verrou de Bitume.

Sur le tracé forêt de 4,2 km, 6 333 points coûtent 6 333 racines carrées pour la projection physique, contre 89 531 auparavant, avec une empreinte identique des abscisses et déports. Le décodeur de la 205 économise un tampon temporaire de 24 octets par sommet et une table de normales. Les 94 823 triangles décodés ont exactement les mêmes positions et normales. Les bordures réutilisent leur relief par rangée. Sur la montagne testée, 106 080 évaluations du bruit ont disparu du chargement, sans changer les nappes. Les deux ornières et la couronne centrale des chemins de terre partagent les lots de chaussée et la géométrie parcourue.

La comparaison avec 0.2.372 part de 47 fichiers de vérification en échec. Un premier passage complet du lot donne 259 fichiers verts sur 274. Les reprises ciblées se poursuivent. Site public toujours en 0.2.372.

## 29 novembre 2026, lot 0.2.373 en qualification

La production sert la 0.2.372. Le lot en cours réunit le garage tournant, le pilote de la 205, la correction du volant de profil et des feux, le dépôt de pluie et de neige sur le verre, les réglages pour volant, pédales et levier, les chemins de terre et le Grand Huit. Les demandes moteur, matières et lumières figurent en tête de la [liste de suivi](docs/reprise/MEGA-LISTE-2026-11-29.md).

Safari du simulateur Xcode iPhone 17 sous iOS 26.5 échoue à créer un adaptateur WebGPU en production. Le repli WebGL2 de la candidate atteint la course. Sur l’Ovale en qualité légère, un passage de jour compte 722 rendus principaux en 12,03 s en portrait et 731 en 12,66 s en paysage. Le matériel physique et Chrome iOS restent à mesurer. Le garage et la météo ont également été exercés dans Chrome sur Mac. La qualification intégrale et les contrôles de la géométrie des nouveaux parcours se poursuivent.

<!-- bitume-reprise-actuelle-debut -->
## Par où reprendre

**Grande liste de toutes les demandes de David, avec leur état et l'ordre des lots :
[`docs/reprise/MEGA-LISTE-2026-11-29.md`](docs/reprise/MEGA-LISTE-2026-11-29.md). La tenir à jour à chaque lot.**

**29 novembre — Bitume 0.2.372 en production, vignette du rival retirée.**

La page de jeu sert le commit `dd0b19a` de `main`. La course en poursuite, les deux rétroviseurs du cockpit et le salon ont été vérifiés sur le site. [Reçu de production](docs/reprise/rapports/retrait-vignette-0.2.372/PRODUCTION.json)

Le classement solo en poursuite affiche les douze pilotes. Sur l’Ovale, Chrome WebGPU compte zéro rendu secondaire sur 152 images principales. En cockpit, les deux rétroviseurs ont produit 304 images. [Comparaison avec la 0.2.371](docs/reprise/rapports/retrait-vignette-0.2.372/CONTROLES.json)

**29 novembre — Bitume 0.2.371 et FERRO 0.3.41 en production.**

Sur le GO de David, le commit `85c8221` de `main` a remplacé la 0.2.353. La page publique présente l’écran titre en WebGPU et le salon répond. La qualification de cadence de C1 reste ouverte. [Reçu de production](docs/reprise/rapports/ciel-c1-2026-11-29/ombres-0.2.371/PRODUCTION.json)

**29 novembre — Bitume 0.2.371, ombres de l’Ovale corrigées sur la candidate C1.**

FERRO 0.3.41 adoucit le bord sous la voiture à droite en gardant le filtrage périphérique actif. Les 36 paires de ciel des neuf circuits et les films de jour et de coucher sont reçus sur le Mac M5. Sur la candidate, le p95 va de 17,2 à 17,7 ms pour un seuil de 16,7 ms. C1 reste en qualification sur `candidat-c1-0.2.371`. Le runtime de `main` est 0.2.369. [Images avant/après, mesures et contrôles](docs/reprise/rapports/ciel-c1-2026-11-29/ombres-0.2.371/RECEPTION.md)

**29 novembre au soir — C1 mesuré sur le Mac M5 de David.**

- Les neuf circuits dessinent 60 images/s en moyenne dans les deux versions en 1390 × 1295. Le p95 dépasse 16,7 ms dans les 18 mesures. Il atteint aussi 17,5 ms sur une page Chrome vide. Le pire intervalle de jeu est de 17,8 ms.
- Les films avant/après de l’Ovale sont reçus de jour et au coucher. À pose identique, le bord en marches sous la voiture de droite devient doux lorsque le diagnostic coupe la simplification périphérique du rendu principal. FERRO 0.3.40 utilise une seule lecture de la carte d’ombres dans cette zone.
- C1 reste sur sa branche de qualification. La suite porte sur le filtrage périphérique des ombres et le critère de cadence. [Mesures par circuit, comparatif visuel et résultats des tests](docs/reprise/rapports/ciel-c1-2026-11-29/local-m5/RECEPTION-MAC-M5.md).

**29 novembre plus tôt — réception distante de 36 paires strictes sur C1.**
- **Publication** : sources, HTML, outils et preuves sur `candidat-c1-0.2.370`. Le runtime est inchangé
  depuis `d23c198` ; `main` reste en **0.2.369** et reçoit le suivi documentaire. **Aucun déploiement.**
  Version en ligne seulement signalée : 0.2.353.
- **C1 écrit** : midi à 18–20°, directions adaptées aux neuf parcours, Larche distinct des Cimes,
  soleil fixe en Route sans fin et profondeur des ombres corrigée au lever/coucher.
  FERRO canonique, physique p56/205-g1, caméras et modèle 205 préservés.
- **Nouveaux témoins reçus** : **36 paires, 72 pages natives lues et 72 toiles contrôlées**,
  profils GPU complets identiques avant/après. Les **18 soleils et 18 lunes sont entiers** après,
  en poursuite et cockpit, aux neuf positions choisies ; nuages présents.
  Cimes : nouveau témoin dégagé à **2 930 m** ; anciennes poses 3 720/690 m toujours occultées.
- **Réception reproductible** : captures `4552c6f`, [run 46267353178](https://github.com/M4D135/bitume/actions/runs/46267353178).
  Le garde initial à un micromètre refusait huit circuits après reprojection float32.
  Correction documentée à 1 mm pour demande → pose, **égalité avant/après inchangée** ; aucun PNG refait.
  [Re-réception 46268363518](https://github.com/M4D135/bitume/actions/runs/46268363518), `040d16d`,
  **36/36 paires recevables et 10/10 tests**. Écart maximal observé : 0,190581 mm.
- **Ombres** : les marches de l’Ovale restent plus visibles après dans les nouveaux témoins à profil égal.
  Deux films natifs de 12 s sont conservés ; fichier après recevable, avant rejeté pour un trou de **1 547 ms**.
  Paire rejetée, coucher sauté ; huit images extraites lues, **scintillement non qualifié**.
- **Cadence** : dernier banc inchangé, 18 mesures / neuf paires comparables, **0/9 circuits aux seuils
  avant comme après**. Le diagnostic confirme des coûts persistants en fin de séance, sans isoler
  une correction runtime propre à C1. Aucun nouveau banc, aucune chauffe ni seuil modifiés.
- **Contrôles conservés** : huit contrôles géométriques et 35 modules FERRO vérifiés ; HTML identique,
  SHA256 `c93ecdb85f7941b693dbe046809af5f75f14a2adc324d83a547a4e03f460d1b6`.
  Suite Linux : .369 = 223/272, .370 = 223/273 ; 48 échecs fonctionnels communs et seuils de durée variables.
- **Historique préservé** : 237 paires, plus pilote et quatre paires 205. Profils GPU des anciennes images
  non certifiables rétroactivement ; réserves HUD Sierra, cockpit 205, partage et Route toujours tracées.
- **Prochaine action** : qualifier cadence et stabilité temporelle sur le Mac de David à 1390 × 1295,
  puis traiter les contours d’ombre. Le Mac GitHub reste distinct. Sources non qualifiées sur branche
  selon `AGENTS.md`. **C1 ouvert ; N1 non commencé.**
- **Point d’entrée** : [réception finale de cette reprise](docs/reprise/rapports/ciel-c1-2026-11-29/RECEPTION-FINALE-C1-0.2.370.md),
  [diagnostic cadence](docs/reprise/rapports/ciel-c1-2026-11-29/DIAGNOSTIC-CADENCE-C1-0.2.370.md),
  [rapport C1](docs/reprise/rapports/ciel-c1-2026-11-29/RAPPORT-CANDIDATE-0.2.370.md).

**29 novembre, 10 h 45 — état historique de reprise : lot C1 en cours, aucun code encore écrit.**
- La session Claude s'est arrêtée le 29/11 à 6 h 34 sur sa limite hebdomadaire (retour le 2/12 à 15 h), au
  milieu de la mesure du lot C1. Rien de C1 n'était modifié ni commité ; `main` est resté à `5805554`.
- **Récupéré de cette session et poussé** : `docs/reprise/CIEL-C1-2026-11-29.md` (mesure des neuf circuits,
  carte du ciel, plan, pièges), les deux captures d'essai à 20° (`docs/reprise/rapports/ciel-c1-2026-11-29/`),
  les deux captures du lot G4 (`docs/reprise/rapports/205-GTI-R6-2026-11-29/`), et le prompt de reprise
  `docs/reprise/PROMPT-CHATGPT-2026-11-29.md`.
- **Mesure clé** : le soleil est à 37–53° de hauteur sur les neuf circuits, donc au-dessus du haut du cadre
  (+27° en poursuite) ; il n'est jamais visible, même à Larche où 84 % du tour regarde vers lui. Un essai
  forcé à 20° le fait apparaître, à contre-jour avec de longues ombres vers la caméra.
- **Prochain pas** : baisser midi à 18–25° par thème dans `src/decor.js` (`THEMES[...].atmosphere.sunDirection`),
  choisir l'azimut par circuit d'après la colonne « meilleur azimut », puis vérifier ombres, lune, nuages et
  chaque vue. Le ciel lui-même est dans FERRO, verrouillé : toute retouche passe par `M4D135/FERRO`.

**29 novembre — reprise de la livraison autonome 205 GTI r6.**
- Modèle publié et qualifié en `1090927` : 16 scripts, 24 fichiers de livraison, 16 vues, cinq planches et sept
  images techniques revérifiés par empreinte. [Reçu](docs/reprise/rapports/205-GTI-R6-2026-11-29/reception-reprise-2026-11-29.json).
- La documentation du modèle et son journal reflètent maintenant l'intégration déjà présente dans 0.2.369 :
  menu et plateau 205 depuis 0.2.361, feu sous le capot depuis 0.2.364, conduite de traction depuis 0.2.369.
  La [fiche des lots](docs/reprise/205-GTI-LOTS-2026-11-28.md) conserve les travaux ouverts.
- Aucun modèle, rendu ou fichier du jeu régénéré ; la reprise générale C1 ci-dessus reste le lot actif.

**29 novembre — conduite de la 205 GTI (lot G4) : 0.2.369, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 28/11 : « la gti arrive , prepare nouvelle conduite poids etc chassi repartition hauteur bruit
  rauque etc pour acuellir le modele 3d chatgpt » ; « c'est pas une F1, ça se conduit et réagit pas pareil ».
- **Fait** (`src/conduite.js`, `src/physique.js`, `src/circuit.js`, `src/course.js`, `src/son.js`, `src/jeu.js`,
  `src/voiture-205.js`) :
  - un modèle de conduite par véhicule (`fabriquer(P)`, mêmes équations) ; la monoplace garde exactement le sien ;
    `B.conduite.params(etat)` donne les paramètres de la voiture lue ;
  - `PARAMS_205`, d'après `docs/reprise/205-GTI-FICHE-2026-11-28.md` : 955 kg (880 kg et le pilote), 62 % sur
    l'avant, centre de gravité à 0,50 m, empattement 2,42 m, voie 1,36 m, aucun appui ; 130 ch, 165 Nm à
    4750 tr/min, coupure à 6900 ; cinq rapports (2,923 à 0,865, pont 3,688), roues de 0,284 m ; inertie des pièces
    tournantes et rendement de la transmission ; pneus de route ; freins sans ABS, 80 % sur l'avant ;
  - traction avant : poussée et frein moteur sur le train avant ; plein gaz en appui, l'avant élargit (sous-virage) ;
    au lever de pied en appui, l'arrière délesté passe (survirage au lever de pied), l'aide au volant le rattrape ;
  - régime proportionnel à la vitesse dans chaque rapport (900 à 6900 tr/min), montée automatique à 6800, descente à
    4000 ; barre de régime du HUD sur 900–6900, témoin de passage à 6300 (manuelle) ou 6700 (auto) ; le compte-tours
    du tableau de bord suit le vrai régime ;
  - PhysX (`src/physique.js`, `PROFIL_205`, `ROUES_205`) : corps de 955 kg, centre de gravité à 0,50 m et 29 cm en
    avant du milieu, inerties [290, 1300, 1200], suspensions plus longues et plus souples (8 cm d'enfoncement au repos,
    25 cm de course, amortissement 0,55), roues de 0,2875 m aux coins de la 205, caisse en deux volumes (caisse et
    habitacle) : elle roule, plonge et s'accroupit nettement plus que la monoplace ;
  - IA : `B.circuit.vitessesVehicule(c, '205')` calcule sur chaque circuit une loi de vitesse de la 205 (adhérence
    0,83, sans appui, 58 m/s au plus, freinage de 7,5 m/s², poussée de ses 130 ch), jamais au-dessus de celle de la
    monoplace ; l'IA freine à 8,6 m/s² (avant sa marge) ; temps de référence au rythme de la 205, le fantôme passe
    ses rapports à son régime ;
  - gabarit de la 205 (3,705 × 1,572 m) pour les emprises de l'IA, les dépassements et la glissière ; les chocs entre
    voitures passent par ses volumes PhysX (le modèle de secours sans PhysX, `src/contacts.js`, garde l'emprise de la
    monoplace) ;
  - son : quatre-cylindres en ligne pour la 205 et ses rivaux (harmoniques d'un 4 cylindres, plus rauque, filtre
    plus ouvert) ; le douze-cylindres de la monoplace est inchangé ;
  - records et fantômes à part (`<circuit>.205-g1`), version physique `…-205-g1` dans les tours enregistrés.
- **Mesures** :
  - modèle de conduite : 0-100 km/h en 7,91 s (fiche 7,8 à 8,3), 400 m départ arrêté en 15,89 s (15,8 à 16,0),
    204,7 km/h en cinquième (204 à 206) ; 0,85 g en virage ; lever de pied à la limite (rayon 60 m) : lacet ×1,22,
    l'arrière passe de 11° sans aide, 1,6° avec l'aide de 0,35 ; plein gaz en appui (rayon 40 m, 2e) : courbure
    ×0,39, l'avant glisse plus que l'arrière ; 100-0 km/h en 43,4 m, droit, sans blocage ;
  - PhysX : 0-100 km/h en 8,11 s (monoplace 2,52 s) ; 62 % de la charge sur l'avant au repos, caisse à sa hauteur ;
    roulis de 3,0° à 0,64 g (monoplace 1,07° à 1,53 g) ; plongée au freinage 1,47° (monoplace 0,69°) ;
  - course de douze 205 (Node, 3 tours) : toutes à l'arrivée, aucun replacement, meilleur tour à moins de 12 % du
    temps de référence ; dans le jeu (PhysX, circuit 0 de 9,7 km, graine 31, 7 min) : douze 205, aucune immobilisée,
    aucun accident, régime maxi 6793 tr/min ; temps de référence de 4 min 32 s contre 2 min 55 s en monoplace ; un
    replacement en 4 min, comme la monoplace sur la même course ;
  - monoplace inchangée : deux courses de 60 s (graines 31 et 8) donnent la même empreinte avant et après le lot
    (`d2534aef687daf4b`).
- **Images** : 205 en vue de poursuite derrière une autre 205 (HUD 119 km/h, troisième) ; vue télé de profil.
- **Contrôle** : nouveaux `conduite-205` (11 contrôles) et `physique-205` (4) ; `voiture-205` revu (compte-tours de
  900 à 6900) ; `conduite-criteres`, `physique-voitures`, `course-musclee`, `rivaux-en-feu`, `regard-arriere`,
  `hud-pneus`, `son`, `son-aspiration` passent tels quels.
- **Suite complète** : 272 fichiers, les mêmes 47 échecs connus qu'en 0.2.368 ; `conduite-205`, `physique-205` et
  `voiture-205` passent. Trois nouveaux échecs, tous des bacs à sable de test, corrigés dans les tests :
  `options-image` (simulacre de `B.conduite` sans `params`), `records-physique` et `resultats-course` (fonctions du jeu
  extraites sans `cleCircuit`, désormais lue dans `src/jeu.js`).
- **Reste hors G4** : au stand, les mécaniciens se placent aux roues de la monoplace (`B.pneus.ROUES`,
  `src/equipe-stands.js`) ; la 205 garde les montes de la F1 (« SLICKS » au HUD) ; flammes d'échappement (G7) ;
  conducteur et rétroviseur intérieur (G5) ; vernis (G6) ; en ligne, la grille reste en monoplaces.

**29 novembre — course musclée (lot D1) : 0.2.368, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 29/11 : « le coté arcade du jeu avec conduite musclee et caméra arcade dynamique » ; « lors de
  gros crash aussi ça doit péter bruler ».
- **Déjà là** : caméra de poursuite vivante depuis 0.2.356 ; gros chocs qui sautent et brûlent depuis 0.2.364 (non
  déployées l'une et l'autre).
- **Fait** (`src/course.js`, `MUSCLE` et `commandesIA` ; `src/jeu.js`, `COMBATIVITE` ; `src/strategie-stands.js`) :
  - combativité de la course tirée du niveau des rivaux : faciles 0 (rien ne change), normaux 0,6, coriaces 1 ; la
    démo court en coriaces ; en ligne, la même des deux côtés (niveau de l'hôte) ;
  - pour chaque rival, `combat` = combativité × son agressivité ramenée de 0 (les plus calmes) à 1 (les plus durs) ;
  - un rival combatif vise 65 cm plus près de la voiture qu'il attaque, relance une attaque deux fois plus tôt après un
    échec, se contente d'un écart de vitesse moitié moindre pour attaquer, et retarde son freinage (jusqu'à +12 %)
    collé à l'autre avant un virage ou quand il attaque par l'intérieur ;
  - faute de freinage : au premier coup de frein d'un virage, chance 3 % × combat × (1,6 − régularité) ; il croit le
    virage de 13 à 31 % plus rapide (à combat 1), freine trop tard et garde l'excès 2,5 s : il part 3 à 6 m large,
    parfois dehors. Tirage sans état, fixé par la graine, la voiture, le tour et le point de freinage ;
  - meute : un rival à plus d'une seconde de la voiture qui le précède au classement recolle peu à peu (jusqu'à +2 % de
    rythme au-delà de 4 s), à proportion de la combativité ;
  - rivaux en feu (feu de 0,15 au moins) : ils rentrent au box au passage suivant, sans attendre le délai d'un arrêt
    précédent, sauf dans le dernier tour (ils finissent en flammes) ; ils gardent leurs pneus ; la poudre les éteint, et
    les mécaniciens peuvent y prendre feu (X2).
- **Mesures** (la même course des deux côtés : même graine, `BITUME_JEU.reference`, départ lancé, 12 voitures, 4 min
  comptées après 30 s) :
  - circuit 8, 6 graines : dépassements +28 %, duels côte à côte +26 %, temps collé à moins de 20 m +32 %, contacts
    +5 % (presque tous sous 5 m/s), aucun abandon ; environ 14 fautes de freinage par course ;
  - circuit 0, 2 graines : dépassements +50 % ; circuit 3, 2 graines : à peu près neutre ;
  - essais écartés, mesurés contre-productifs : suivre 2 m plus près (dépassements divisés par 4), fermer la porte plus
    vite (par 2,5), réduire la marge latérale (duels divisés par 2), fautes tirées par tronçon de 80 m (invisibles).
  - les gros chocs entre IA restent rares : à David de dire s'il veut voir les rivaux se crasher plus souvent.
- **Images** : duel roue contre roue à l'entrée d'un virage ; rival qui freine trop tard et part large.
- **Contrôle** : nouveaux `course-musclee` (6 contrôles : bornes, branchement par niveau, rien à 0, fautes bornées et
  reproductibles, rival paisible sans faute, visée plus proche) et `rivaux-en-feu` (5) ; à combativité 0, aucun état
  ajouté et les contrôles IA existants passent tels quels.
- **Suite complète** : 270 fichiers, les mêmes 47 échecs connus qu'en 0.2.367 ; `course-musclee` et `rivaux-en-feu` passent. Un seul nouvel échec, corrigé : `physique-cycle-seances` rejoue `lancer()` du jeu dans un bac à sable qui ne connaissait pas la table `COMBATIVITE` ; le test la lit désormais dans `src/jeu.js`, comme le catalogue.

**29 novembre — pilote qui sort de sa voiture en feu (lot X3) : 0.2.367, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 29/11 : « le pilote aussi sort du vehicule en feu si il arrive et si explosion est projeté'et
  prend feu bref vraie scene de panique et realisme ».
- **Fait** (`src/equipe-stands.js`, bloc « pilote qui sort de sa voiture en feu » ; `src/jeu.js`, `src/voiture.js`,
  `src/feu-moteur.js`) :
  - une voiture qui s'arrête au box avec un feu de 0,3 au moins : son pilote défait ses harnais (0,35 à 0,5 s), se
    lève dans la cuve, enjambe le ponton et saute à terre (monoplace) ou sort accroupi par la portière (205), puis
    s'écarte au trot côté garage, à 2,8 m de la voiture, devant le poste du pistolet avant, par un chemin qui évite la
    colonne du flexible et le mât des feux ;
  - il regarde la voiture brûler, les mains sur le casque puis sur les hanches ; il revient quand elle est éteinte
    (1,2 s après la dernière flamme), au pas, plus vite s'il le faut, et se rassoit au plus tard 0,3 s avant la fin de
    l'arrêt ;
  - retour de flamme à partir d'un feu de 0,6 (chance 0,25 + 1,25 × (feu − 0,6), 75 % à feu plein) : pendant qu'il
    enjambe, une boule de feu de 2,2 m part du moteur (la moitié de celle d'une voiture qui saute) ; il est projeté à
    3,2 m vers le garage (0,75 s de vol, 80 cm de flèche), en feu, bras et jambes qui battent ; il tombe, se roule au
    sol (1,6 s), ce qui éteint ses flammes, reste couché 0,8 s, se relève en passant accroupi, puis revient comme les
    autres. Combinaison noircie, fumée, lampe orangée ; les mécaniciens proches reculent ; la boule de feu sonne et
    secoue une caméra proche ;
  - tant qu'il est dehors, la voiture n'a plus de pilote (vue principale, caméras embarquées, glaces) ; si c'est la
    voiture suivie en vue cockpit ou embarquée, la vue passe en poursuite et revient quand il est rassis ;
  - tirage fixé par l'arrêt (même arrêt, même scène) ; pose fonction du seul temps ; chaque geste part de la pose où
    le précédent s'arrête (mains, jambes, cap et buste fondus) ; il s'écarte d'un mécanicien ou d'un corps couché.
- **Hors du box** : sur la piste, une voiture qui saute est remplacée en 0,65 s (décision du 16/11), le pilote n'en
  sort donc pas. À trancher par David s'il veut aussi le pilote éjecté en piste (il faudrait garder l'épave).
- **Relecture des images** (course sur le circuit 8, un rival rentré en feu, au ralenti) : sortie par le ponton, mains
  sur le casque ; boule de feu, pilote projeté en feu, roulé au sol, relevé ; vue cockpit qui passe en poursuite puis
  revient, sans erreur. L'anneau net de l'onde de choc FERRO autour de la boule de feu est noté pour F1.
- **Contrôle** : nouveau `pilote-en-feu` (8 contrôles : tirage sur 400 arrêts, 24 arrêts rejoués à 120 images/s,
  côté du garage et obstacles, aucune pièce qui saute de plus de 20 cm d'une image à l'autre, retour de flamme, même
  pose à 30 et à 120 images/s, voiture sans pilote et boule de feu plus petite, branchement) ; `mecaniciens-en-feu`
  compte aussi les flammes et la lampe du pilote. Le contrôle a trouvé les raccords de gestes, corrigés avant livraison.
- **Suite complète** : 268 fichiers, les mêmes 47 échecs connus qu'en 0.2.366 ; `pilote-en-feu`, `mecaniciens-en-feu` et
  `feu-moteur` passent.

**29 novembre — mécaniciens en feu au box (lot X2) : 0.2.366, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 29/11 : « parfois meme le pompier prend feu et pars en panique en flamme puis tombe et meurs lui
  ou et d'autres membre de la team » ; « vraie scene de panique et realisme ».
- **Fait** (`src/equipe-stands.js`, bloc « mécaniciens en feu » ; `src/jeu.js`) :
  - deux pompiers à tous les box, plus seulement sur la Route sans fin : les gros chocs mettent le feu depuis 0.2.364 ;
  - une voiture qui arrive en feu au box (feu de 0,15 au moins) peut enflammer un mécanicien du côté du garage pendant
    que la poudre l'étouffe : chance 0,3 + 0,5 × feu, seconde victime 0,45 × feu, de 0,45 à 1,05 s plus tard. Pompier
    trois fois plus exposé, ravitailleur deux fois s'il ravitaille, serveur d'un pistolet arrière une fois. Le tirage
    dépend de l'arrêt (même arrêt, même scène) ;
  - la victime recule d'un pas, les mains au visage, puis fuit en panique vers le fond du garage (3,6 m/s en moyenne,
    bras qui battent au-dessus de la tête, grande foulée, crochet), contourne la colonne du flexible et le mât des
    feux, tombe face au sol en glissant, se tord 1,8 s, puis ne bouge plus. La seconde fuit de l'autre côté. En
    tombant, elle se tourne pour que le corps couché reste dans l'atelier, devant les servantes, loin des obstacles ;
  - seize langues de feu sur le corps, des braises, une lampe orangée qui éclaire le box (`lumieres`, appelée par
    `lampesFeu` de `src/jeu.js`) ; la combinaison noircit ; fumée noire puis grise, en colonne de voiles qui se
    chevauchent et en nappe sous le toit, sans boules ; l'outil tombe sur place (extincteur, pistolet, lance
    d'essence) ; les voisins reculent ;
  - le pompier libre lâche tout au bout de 0,6 s, court là où l'homme va tomber, l'attend la lance pointée (on ne
    rattrape pas un homme qui court en feu), l'arrose une fois à terre (1,4 s de poudre, puis un nuage blanc qui
    retombe), veille 4 s et rentre au pas ; si un second brûle encore, il y court. Sans pompier libre, le feu du
    corps baisse seul après la chute ;
  - pose fonction du seul temps ; caméra à plus de 150 m et feu fini : corps évacués, couleurs rendues, équipe
    complète.
- **Relecture des images** : trois défauts vus et corrigés avant livraison : le pompier éteignait l'homme en pleine
  course, avant la chute ; un corps traversait une servante ; la fumée faisait des boules.
- **Mesure** : de 310 à 390 objets au box pendant un arrêt avec deux corps en feu (simulation d'un arrêt complet), une
  lampe par corps en feu.
- **Contrôle** : nouveau `mecaniciens-en-feu` (8 contrôles : tirage, 30 arrêts rejoués, chemin de fuite, corps
  couché dans l'atelier, pompier et poudre, même pose à 30 et à 120 images/s, évacuation, branchement) ; il attrape
  les deux premiers défauts quand on les réintroduit. Captures : la course en feu, la chute, la poudre sur le corps,
  la fumée.
- **Suite complète** : 267 fichiers, les mêmes 47 échecs connus qu'en 0.2.365 ; `mecaniciens-en-feu` passe.

**29 novembre (nuit) — image embarquée d'un rival sous la tour (lot TV2b) : 0.2.365, non déployée. En ligne : toujours
0.2.353.**
- **Demande** : David, 29/11, photos d'une séance qualificative télévisée : sous la tour de classement, l'image
  embarquée d'un rival (« RUSSELL »). Dernier morceau du lot TV2.
- **Fait** (`src/jeu.js`, `src/style.css`) :
  - sous la tour, une image 16/9 de 196 × 110 et sa légende façon tour : rang (case rouge en tête), couleur, nom,
    « Embarquée ». Le rival est la voiture qui précède celle de l'affichage, à défaut celle qui la suit, puis la tête ;
    en piste seulement (ni arrivée, ni abandon, ni stand), gardé huit secondes au moins (`choisirEmbarquee`, avec la
    tour, quatre fois par seconde) ;
  - caméra de télévision : monoplace, derrière l'arceau et plus haut que la vue « arceau » (casque, rétroviseurs et
    roues avant au bas de l'image) ; 205, au bord avant du pavillon (capot au bas de l'image) (`ANCRAGES_EMBARQUEE`) ;
  - rendu par le second moteur FERRO, celui des rétroviseurs, hors du cockpit (où ses glaces le prennent) : sa toile
    passe en 196 × 110 le temps de l'image, `tailleGlaces` lui rend sa taille au retour des glaces ; seule une
    présentation de plus, créée à la préparation (`preparerEmbarquee`). Cadence des glaces du profil, 30 Hz au plus
    (15 en Éco) ; rien en qualité basse ni avec les rétroviseurs « Simple ». Ni ombres ni halo ; décor, voitures à
    moins de 300 m devant (le rival en modèle complet), traces, flammes et feux ;
  - courses sur circuit, vues extérieures (ni cockpit ni arceau), un seul joueur à l'écran, hors tactile ;
  - la tour tient dans la hauteur que lui laissent l'écran et la carte à gauche ; ce qui n'y tient pas passe dans une
    colonne masquée : l'image ne paraît qu'entière, et n'est peinte que vue (IntersectionObserver sur la tour). À
    1 280 × 720 avec douze voitures et la carte en bas à gauche, elle tient ; carte en haut à gauche, non ;
  - `remplirPilote` : le pilote de la pose, commun à la vue principale et à l'image embarquée.
- **Mesure** (1 280 × 720, qualité haute, 30 images/s) : l'image coûte environ 213 appels de dessin (417 000 triangles)
  par rendu, sans écart visible sur le temps CPU d'une image (5,3 ms avec, 5,6 ms sans : bruit) ; aucune création
  tardive.
- **Contrôle** : nouveau `image-embarquee` (choix du rival et tenue des huit secondes exécutés depuis `src/jeu.js`,
  toile et tour accordées, garde-fous du rendu) ; `retroviseurs-reflexion` inchangé (ses deux échecs connus, mêmes
  qu'en 0.2.364 ; le contrôle du moteur partagé passe). Captures : monoplace et 205, retour au cockpit avec des glaces
  justes, carte en haut à gauche sans image. La ligne de l'image naît avec le moteur des glaces (`preparerEmbarquee`),
  pas avec la tour : les bacs à sable de `hud-pneus` et `split-screen` ne la voient pas.
- **Suite complète** : 266 fichiers, les mêmes 47 échecs connus qu'en 0.2.364.

**29 novembre (nuit) — gros chocs qui sautent et brûlent (lot X1) : 0.2.364, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 29/11 : « lors de gros crash aussi ça doit péter bruler etc ».
- **Fait** :
  - `src/feu-moteur.js` : `enflammer(e, force)` à la casse franche (30 m/s, `src/degats.js`) : feu de 0,35 à 30 m/s,
    plein à 36 m/s, où la voiture saute. Ce feu-là (`e.feuChoc`) coûte de la puissance comme un feu moteur, ne gagne pas
    et baisse seul (`bruler`, plein feu éteint en 30 s), sans brasier ni voiture perdue ; au box, la poudre l'éteint.
    Un feu moteur déjà pris reste un feu moteur, grandi ;
  - `src/course.js` : toutes les voitures et tous les modes. Après rail, rivaux et obstacles, chaque `casse` allume sa
    voiture et pousse `{ type: 'explosion', id, choc: true }` au-delà de 36 m/s (boule de feu de FERRO, débris, bruit,
    secousse déjà branchés). Le feu d'un choc réduit les gaz de toute voiture, IA comprise ;
  - `src/jeu.js` : « En feu » ou « Explosion », avec « extincteurs au stand » (« à la station » en Route sans fin) ;
    tant que la voiture brûle, « Replacé » ne chasse pas l'annonce. Une autre voiture qui saute à moins de 150 m
    s'entend, d'autant plus fort qu'elle est près (`entendreExplosion`, `src/son.js` : `explosion(t, fort)`), et secoue ;
  - `src/realisateur.js` : une voiture qui saute appelle l'image de la démo ;
  - 205 : son feu prend sur le capot (`FOYERS_FEU` de `src/voiture-205.js`, relevés sur la caisse), au lieu de ne pas
    se dessiner ; fumée et poudre partent du capot (lot G7 en partie : reste le feu en vue du siège, exclu comme celui
    de la monoplace).
- **Constat** : six minutes de course entre IA, aucun choc au-delà de 2 m/s : les feux de choc viendront surtout du
  joueur. Le feu n'est pas transmis en ligne (comme le feu moteur) : défaut noté dans la grande liste.
- **Contrôle** : `feu-moteur` (19 contrôles, dont quatre nouveaux : seuils, baisse seule, extincteurs, vraie course avec
  choc au rail pour le joueur et pour une IA), `voiture-205` (foyers sur le capot), `son`, `realisateur`, `course`,
  `route-sans-fin-course`, `contacts`, `obstacles`, `alertes-route`. Captures à 1 280 × 720 : boule de feu et onde de
  choc, roues qui volent, message « Explosion », voiture qui repart en feu ; 205 en feu sur le capot.
  Suite complète : 265 fichiers, les mêmes 47 échecs connus qu'en 0.2.363.

**29 novembre (nuit) — habillage télé, suite : 0.2.363, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 29/11, deux photos d'une séance qualificative télévisée, sans texte : image embarquée d'un rival
  dans la tour, plusieurs cartouches côte à côte, « 30.599 VERSTAPPEN » sous le tour en cours, vitesse avec le nom du
  pilote, voitures au stand marquées.
- **Fait** (`src/jeu.js`, `src/index.html`, `src/style.css`) :
  - cartouche chrono : sous le tour en cours, la référence à battre, c'est-à-dire le meilleur tour de la séance à la
    prochaine fin de secteur (à la ligne, ce tour entier), et son détenteur (« S2 23,745 VOUS ») ;
  - voisins en piste (`majDuels`) : la voiture qui précède au classement a son cartouche à gauche du sien, celle qui
    suit à droite, tant que l'écart relevé aux boucles de chronométrage reste sous 3 s (rang, couleur, code, pneus,
    écart, secteurs). Course seulement, vues extérieures d'au moins 1 100 px de large. Le cartouche d'écart au passage
    monte au-dessus du cartouche ;
  - nom du pilote au-dessus de la vitesse dans les vues extérieures, sauf pour « Vous » (démo, écran partagé) ;
  - tour : « Stand » devient un badge. La lettre « P » y désigne déjà les pneus pluie : le badge garde le mot.
- **Reste (TV2b)** : l'image embarquée d'un rival sous la tour, par le second rendu (celui des rétroviseurs, libre en
  vue extérieure).
- **Contrôle** : `hud-pneus`, `chronometrage`, `split-screen`, `minimap-zoom`, `route-sans-fin-course` ; captures en
  course et en démo sur l'ovale à 1 280 × 720 (trois cartouches, nom sur la vitesse) ; badge vu sur une ligne d'essai.
  Suite complète : 265 fichiers, les mêmes 47 échecs connus qu'en 0.2.362.

**29 novembre (nuit) — santé juste quand la voiture brûle : 0.2.362, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 29/11 : « santé neuve alors que la voiture est en feu ??? ».
- **Fait** :
  - `B.feuMoteur.sante(e)` (`src/feu-moteur.js`) vaut 1 sans feu ; la chauffe seule n'abîme rien. Le feu retire la part
    de puissance qu'il coûte (jusqu'à 45 %), puis le brasier mène la santé à 0 en 15 s, quand la voiture est perdue ;
  - l'affichage (`src/jeu.js`) multiplie la santé des dégâts par celle du moteur et écrit « En feu · NN % ». La case
    passe à l'orange et sa barre bat (`data-sante="feu"`, `src/style.css`). Les alertes de la route gardent leur propre
    annonce du feu.
- **Contrôle** : nouveau contrôle de la santé dans `feu-moteur.test.mjs`. Dans le navigateur, en Route sans fin, feu posé
  à 0,5 : « En feu · 76 % » ; brasier à 8 s : « En feu · 21 % », puis 10 %, case orange.
  Suite complète : 265 fichiers, les mêmes 47 échecs connus qu'en 0.2.360.

**29 novembre (nuit) — 205 GTI dans le jeu : 0.2.361, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, 28/11 : « menu choix du vehicule », « si on choisit la gti […] que des gti » ; 29/11, sur la
  révision 6 : « c ok modele gti terminé par chatgpt ».
- **Fait** :
  - modèle r6 réduit pour le jeu par `tools/preparer-205.mjs` (`tools/simplifier.mjs`) dans `src/voiture-205-data.js`
    (1,85 Mo) : 49 043 triangles de près, 19 784 au niveau moyen, 1 628 au loin, 31 503 vu du siège, quatre roues
    comprises. Les LOD GLB livrés (150 000 et 50 000 triangles) ne servent pas : trop lourds pour douze voitures ;
  - double face : le modèle l'est (matériaux glTF), FERRO élimine les faces arrière. Les surfaces ouvertes (visière du
    combiné, tôles et garnitures d'une épaisseur) sont doublées au chargement (`doubles` de chaque pièce), pas stockées ;
  - cadrans : les six aiguilles tournent en vue cockpit selon la règle du modèle (`integration.py`,
    `instrument_rotation`) ; inscriptions gardées à 0,2 mm, lisibles. Compte-tours : régime de la monoplace ramené à la
    plage de la 205 (ralenti 900, zone rouge 6 200 tr/min) en attendant G4 ; la pression d'huile suit le régime ;
    température d'huile 95 °C, eau 88 °C et essence aux trois quarts, fixes ;
  - menu (lot G1) : onglet Pilotes, première page « Voiture » : Monoplace ou 205 GTI, teinte parmi les six du modèle,
    gardées dans `bitume.reglages` (`vehicule`, `teinte205`). Toute la grille prend la voiture choisie : le joueur la
    teinte choisie, les autres les cinq autres tour à tour. Récapitulatif : « Un pilote local · 205 GTI Gris Futura ».
    En ligne, la page est masquée et la grille reste en monoplaces : la voiture de l'hôte n'est pas encore transmise ;
  - flammes d'échappement et feu moteur coupés sur la 205 (placés sur l'arrière de la monoplace) ; pas encore de perles
    de pluie sur sa carrosserie.
- **Pas encore** : conduite d'une traction (G4 : la 205 roule avec la physique de la monoplace, 127 km/h en 2e),
  conducteur et image du rétroviseur intérieur (G5), vernis (G6), feu moteur à l'avant (G7), aperçu tournant de la
  voiture dans le menu. Fiche : [`205-GTI-LOTS`](docs/reprise/205-GTI-LOTS-2026-11-28.md).
- **Contrôle** : `voiture-205.test.mjs` (5 contrôles : données à jour du modèle par sha256, surfaces doublées, listes
  de rendu, aiguilles contre la règle du modèle réécrite en quaternions, vue du siège) ; `tools/captures-205.mjs`
  (17 vues, dont `tableau-reference` au cadrage de `apercus/tableau.png`) ; course de référence en 205, cockpit et
  poursuite, douze 205 de six teintes ; menu essayé dans le navigateur : choix à la souris et aux flèches, teinte, récapitulatif, rechargement.
  Suite complète : 265 fichiers, les mêmes 47 échecs connus qu'en 0.2.360 ; le nouveau contrôle passe.
  `regard-arriere.test.mjs` donne à sa séance simulée les modèles de voiture, que la caméra cockpit lit désormais
  (œil du modèle suivi).
- **Taille** : `dist/bitume.html` 20,46 Mo, 6,06 Mo compressés (+1,05 Mo compressé pour la 205).

**29 novembre (nuit) — habillage télé de la course : 0.2.360, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, sur la photo d'une séance qualificative télévisée : « inspire toi de ce gui pour notre jeu ».
- **Fait** :
  - tour de classement (`src/jeu.js`, `majTour`) : en-tête au tour de la tête de course, « Dernier tour », « Arrivée »
    au damier ; la tête dans une case rouge, filet à la couleur de la voiture, code à trois lettres (le nom entier, en
    blanc, pour le pilote suivi), écart sur la précédente en millièmes ou en tours de retard, lettre des pneus, flèches
    des places gagnées ou perdues (3 s), point violet du meilleur tour. Entière dès 560 px de haut, réduite sinon ;
    masquée sous 760 px de large et au tactile, comme avant ;
  - chronométrage (`src/chronometrage.js`, affichage seulement) : trois secteurs aux limites des portiques
    (`c.secteurs`), couleurs violet, vert, jaune et rouge éteint (annulé) ; boucles tous les ~100 m, l'écart est la
    différence des heures de passage à la même boucle, à l'arrivée celle des heures sur la ligne ;
  - cartouche chrono en bas au centre (vues extérieures, au moins 760 px) : rang, nom, pneus, tour en cours en
    dixièmes, temps du tour figé 4 s à sa couleur, barres de secteurs. À chaque fin de secteur et à la ligne, un
    cartouche de passage donne l'écart au meilleur de la séance au même point et son détenteur ; un temps annulé est
    barré. Cockpit : le cartouche de passage en haut au centre. Pneus et santé passent en haut à droite.
- **Contrôle** : `chronometrage.test.mjs` (4 contrôles, dont la même course à l'identique sans le module) ;
  `hud-pneus.test.mjs` suit ; captures en jeu sur l'ovale (poursuite, cockpit, 1280×540, écran partagé haut-bas et
  côte à côte, 720 px, démo). Relecture du Spark : un défaut réel (codes à trois lettres en double), corrigé.
  Suite complète : 264 fichiers, les mêmes 47 échecs connus qu'en 0.2.359 (le nouveau contrôle passe).
- **Captures** : `--depart` pose la voiture au-delà de la ligne et son premier tour est annulé ; pour voir des secteurs
  homologués, partir derrière la ligne d'un circuit court (`--circuit 8 --depart 1560`, l'ovale de 1 600 m).

**29 novembre — 205 GTI r6 publiée et qualifiée, commit [`1090927`](https://github.com/M4D135/bitume/commit/1090927b5c9561e0e60c294fdd9b4c392720f429).** Modèle autonome de **432 198 triangles**, deux LOD **149 807 / 50 614**, proxy de collision **496 triangles**, six aiguilles indépendantes et clip de six secondes. Blender/GLB/FERRO/six couleurs concordants ; 16 vues et cinq planches reçues, avec sept PNG techniques LOD/aiguilles. [Qualification GitHub dédiée réussie](https://github.com/M4D135/bitume/actions/runs/46205815222), arbre distant vérifié. Lire la [réception r6](docs/reprise/rapports/205-GTI-R6-2026-11-29/README.md), le [contrat d’intégration](modeles/peugeot-205-gti/INTEGRATION.md) et le [journal exact](docs/reprise/205-GTI-PROGRESSION-2026-11-28.json). Aucun rendu ni transfert r6 en attente. Le prochain chantier est le branchement au jeu, distinct de cette livraison ; Bitume 0.2.360 et son habillage télé sont conservés.

**Historique 205 GTI r5** : commit [`8c7bd8b`](https://github.com/M4D135/bitume/commit/8c7bd8ba1454eecf65f81205ae9550fe14b2780b), 399 707 triangles, aérateur/planche de bord et moulures repris. Les preuves r5 et le comparatif cockpit r4/r5 sont conservés. La r6 maintient ces dégagements et ajoute surfaces, matières et préparation d’intégration.

**28 novembre (nuit, fin) — minimap façon télé : 0.2.359, non déployée. En ligne : toujours 0.2.353.**
- **Demande** : David, d'après ses captures des qualifications F1 : « la minimap aussi prend l'exemple des capture que
  je t'avais envoyées de la minimap de la tv », « que la map et les points des adversaire pas les noms », « pour les
  maps longues, il faudra faire un systeme de zoom sur zone pour permettre d'anticiper les virages », puis « ecris pas
  virage, juste les numeros mm le 1 ».
- **Fait** (`src/jeu.js`, `dessinerCarte`) :
  - circuit fermé : carte entière, orientée comme la vignette du menu. Tube blanc évidé sur halo sombre, numéros de
    virage seuls hors de la courbe, ligne de départ en travers. Pastilles aux couleurs des voitures, sans nom ; le
    pilote est plus gros et cerclé de blanc, le fantôme du chrono est un anneau bleu. Le fond se peint une fois par
    circuit et par taille ; à 15 Hz, il ne reste que les pastilles ;
  - parcours ouverts (Marseille, Larche), Route sans fin, ou tracé sous 0,05 px/m : vue de zone, nez en haut, de 220 à
    460 m devant selon la vitesse. L'âme du tube se teinte sur les virages serrés (ambre) et les épingles (rouge) ;
  - la toile suit sa taille affichée × la densité de pixels (ResizeObserver) : traits nets sur écran Retina ;
  - la case carte à trois joueurs montre la carte entière, les trois pilotes cerclés.
- **Contrôle** : `minimap-zoom.test.mjs` (13 contrôles) et `split-screen.test.mjs` verts ; captures en jeu sur huit
  tracés, sans erreur.

**28 novembre (nuit, suite) — gerbes d'eau sans boules : 0.2.358 (`2beed0b`) poussée sur `origin/main`, non déployée.**
- **Demande** : David, devant la poursuite à 196 km/h dans le déluge : « ces ronds de fumées c'est nase ça fait vieille
  3D ».
- **Fait** (`src/traces.js`) : derrière les roues arrière, une brume en matière fumée de FERRO, non éclairée (éclairée,
  elle virait au gris sombre sous l'orage), étirée le long de la course, basculée au hasard sur son axe, son pied
  toujours au-dessus de la piste. Un voile sur trois part du diffuseur, plus haut. S'y ajoutent des filets de
  gouttelettes, aiguilles fines orientées selon leur vitesse par rapport à la voiture qui les lance. Réserves de 320
  voiles et 384 filets ; la voiture regardée lance le plein débit, les autres 45 %.
- **Contrôle** : 60 images/s dans le déluge, sans erreur ; `traces.test.mjs` refait ses oracles de naissance par un
  calcul à part (mulberry32 réécrit) ; aucune allocation par image (`effets-allocation.test.mjs`) ; tests de pluie,
  d'abris et de démo verts. Suite complète : 263 fichiers, les mêmes 47 échecs qu'en 0.2.357.

**Historique du 28 novembre — modèle autonome 205 GTI, révision 4 qualifiée (remplacée par r5 ci-dessus).** Sources, Blender, GLB/PBR, échange FERRO et six couleurs dans [`modeles/peugeot-205-gti`](modeles/peugeot-205-gti/README.md). Reprise d’après les photographies fournies : nez abaissé de 65 mm, bandeaux et façade arrière de 70 mm, courbes du toit et des épaules adoucies. Habitacle Ramier conservé, plage arrière raccordée au nouveau hayon. Modèle de détail : **395 292 triangles, 77 formes** ; pivots roues/volant et ancrage conducteur fournis. Les trois rapports de validation passent ; les rendus montrent les GLB exportés. Le branchement au jeu, les LOD et la conduite restent le chantier distinct décrit dans [`205-GTI-LOTS`](docs/reprise/205-GTI-LOTS-2026-11-28.md).

**28 novembre (nuit) — déluge et gouttes de visière au hasard : 0.2.357 poussée sur `origin/main`, non déployée. En ligne : toujours 0.2.353.**
- **Non déployées** : 0.2.354 (Route sans fin), 0.2.355 (feu moteur), 0.2.356 (démo au hasard, cycle du soleil,
  vignettes illustrées) et 0.2.357. Tout dépôt attend le GO de David.
- **Déluge** : cinquième force du réglage Pluie. Orage fixe, rafales, éclairs et tonnerre, piste noyée plus vite.
  En conduite, la visière le montre : plus d'eau, film plus épais, gouttes plus nombreuses et plus grosses, davantage
  de ruissellement. Détails : `docs/reprise/SAISONS-METEO-2026-11-28.md`, section « Fait en 0.2.357 ».
- **Gouttes de visière** : David, « trop quadrillage régulier ». Elles forment maintenant un semis au hasard
  (`perlesGeneration`, quatre cellules voisines), pour la même quantité d'eau, à 60 images/s.
  Nouvelle référence de qualification : `verifications/fixtures/visiere-0357.json`.
- **Contrôle** : suite complète, 263 fichiers, 47 en échec, les mêmes qu'en 0.2.350. `chargement.test.mjs`, en échec
  en 0.2.356, passe ; `deluge.test.mjs` (9 contrôles) passe. Visière qualifiée contre sa nouvelle référence.
- **Suite** :
  - gerbes d'eau sans boules (David : « ces ronds de fumées c'est nase ça fait vieille 3D ») ;
  - minimap façon TV, d'après ses trois captures des qualifications F1 du 28/11 (« surtout pour la carte du
    circuit », puis « que la map et les points des adversaire pas les noms ») ;
  - lots S1, M2, S2 à S5 de `docs/reprise/SAISONS-METEO-2026-11-28.md` ;
  - 205 GTI en attente du modèle de David.

**28 novembre (soir) — AgX par défaut : 0.2.353 (`a7dca52`) en ligne, déployée vers 17 h 09 (David : « fais au mieux »).**
- **En production (`https://bitume.estrasse.fr/`)** : **0.2.353** (`a7dca52`, sha256 `9848b7b731265017`, salon actif, non relancé).
  Sur amiga restent 0.2.352 (`d707210`, ferro par défaut, AgX par `?rendu=agx`) et 0.2.350 (`3433896`) ; `d82f5e1`
  (0.2.345) a été retirée par `deposer.sh`. Retour arrière vers 0.2.352 :
  `ssh amiga 'ln -sfn releases/d70721074086092e6eb0e54fc56109dddfc0ecea ~/apps/bitume/current.new && mv -T ~/apps/bitume/current.new ~/apps/bitume/current'`.
- **Décision** : après l'essai de 0.2.352, David : « fais au mieux, moi je vois pas difference ». AgX devient le défaut,
  comme dans FERRO :
  - courbe de référence du moteur depuis 0.3.39 ;
  - hautes lumières (soleil, reflets, flammes) qui tournent au blanc sans virer de teinte ;
  - au sec, l'habitacle retrouve les sombres de 0.2.350 que le halo de 0.3.39 éclaircissait (zones sombres −0,005,
    contre +0,026 en ferro) ;
  - FERRO ne garde la courbe ferro que pour une image identique sous WebGL2, et BITUME rend en WebGPU seul ;
  - aucun coût : 60 images/s sur les neuf circuits (relevé de 0.2.352).

  Sous la pluie, l'image est un peu plus sombre qu'en 0.2.350 (zones sombres −0,031).
- **Adresse** : `?rendu=ferro` redonne la courbe de 0.3.38 ; `?rendu=agx` reste accepté, même rendu que le défaut.
- **Contrôle** : sans paramètre, captures identiques au pixel près à l'AgX de 0.2.352 (piste, pluie) ; `?rendu=ferro`
  identique au ferro de 0.2.352 ; moteur en agx (exposition 0,870119) ou en ferro selon l'adresse, sans erreur ;
  suite : 256 fichiers, 47 en échec, les mêmes qu'en 0.2.350.

**28 novembre (fin d'après-midi) — essai d'AgX : 0.2.352 (`d707210`) en ligne, déployée vers 16 h 42 sur le GO de David (« Oui, mets en ligne »).**
- **En production (`https://bitume.estrasse.fr/`)** : **0.2.352** (`d707210`, sha256 `105820bdb0f0f0d7`, salon actif, non relancé) ;
  AgX par `https://bitume.estrasse.fr/?rendu=agx`. Sur amiga restent 0.2.350 (`3433896`) et 0.2.345 (`d82f5e1`) ; `7349601`
  a été retirée par `deposer.sh` (trois versions gardées). Retour arrière vers 0.2.350 :
  `ssh amiga 'ln -sfn releases/34338961ff4d20c974dc5c77ad056c4ed005f06c ~/apps/bitume/current.new && mv -T ~/apps/bitume/current.new ~/apps/bitume/current'`.
- **Demande de David** : « Essayer AgX », devant les captures ferro et AgX de 0.2.351. L'adresse du jeu suivie de
  `?rendu=agx` rend avec AgX (choix fait dans `demarrer()` de `src/jeu.js` ; les rétroviseurs prennent le tonemap du moteur
  principal). Sans paramètre, rien ne change : courbe `ferro`, image identique au pixel près à 0.2.351 sur les captures à horloge commandée.
- **Verre du saute-vent** (`src/saute-vent-webgpu.js`) : il suit la courbe et l'exposition de son moteur (`rendu.stats`).
  AgX y est retourné exactement (matrices de FERRO, quatre pas de Newton) ; écart à la cible affichée de 0,039 au plus.
  Images rendues verre coupé : aucun voile sous AgX (excès nul en moyenne, 0,006 au pire sur ~14 400 pixels de verre
  par image). Le Spark avait cru voir un voile laiteux sur la bulle : la mesure ne le confirme pas.
- **Qualification AgX** (Chrome Mac, Apple Metal-3, WebGPU, PhysX, 1280×720, high) : 60 images/s sur les neuf circuits,
  pire image 16,8 ms, aucune erreur ; Route sans fin sur 5,8 km, p99 16,8 ms, aucune image lente. Suite : 256 fichiers,
  47 en échec, les mêmes qu'en 0.2.350.
  Rapport : `docs/reprise/rapports/AGX-0352-MAC.json` ; captures ferro | AgX : `docs/reprise/rapports/agx-0352/`.
- **Image** : AgX assombrit les zones sombres (−0,033 contre ferro, au sec) et compense ainsi le halo de FERRO 0.3.39 dans
  l'habitacle. Contre 0.2.350 au sec : habitacle +0,001 et zones sombres −0,005 (ferro : +0,017 et +0,026). Sous la
  pluie, AgX est plus sombre que 0.2.350 (zones sombres −0,031).
- **Essai par David** : `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "file:///Users/david/Projects/bitume/dist/bitume.html?rendu=agx"`,
  et sans `?rendu=agx` pour comparer ; en ligne : `https://bitume.estrasse.fr/?rendu=agx`.
- **Reste** : son avis sur AgX (par défaut, ou ferro). Tout nouveau déploiement attend son GO.

**28 novembre (après-midi) — FERRO 0.3.40 installé : 0.2.351 poussée sur `origin/main` (commit « 0.2.351 : FERRO 0.3.40… »), non déployée. En ligne : toujours 0.2.350.**
- **Moteur** : FERRO 0.3.40 (`M4D135/FERRO` `e5b0181`) remplace 0.3.36 par `tools/install-ferro.py` ; `tools/check-ferro-lock.py` :
  35 modules conformes. Depuis 0.3.39 la scène WebGPU est en radiance linéaire et `post.wgsl` compose l'image une seule fois
  (courbe, vignettage, halo Dual-Kawase, tramage). BITUME garde `tonemap: 'ferro'` (moteur principal et rétroviseurs) : la
  courbe de 0.3.38 au pas près.
- **Programmes de BITUME passés en radiance** :
  - herbe (`src/herbe-gpu.js`) et public (`src/public-shaders.js`) : plus de courbe ni de vignettage, brume gardée ;
  - verre (`src/saute-vent-webgpu.js`) : ses couleurs restent réglées en valeurs affichées. Le mélange matériel
    « one, src-alpha » donne a + m·fond en radiance, ajusté pour redonner le mélange affiché de 0.3.38 à 0,04 près
    sous des fonds de 0,03 à 0,6. Le verre ne touche plus l'alpha de la scène, qui porte le poids des reflets d'écran ;
  - la pluie et la visière dessinent sur leurs propres toiles : inchangées.
- **Correctif du public des rétroviseurs** (`src/public-gpu.js`) : le programme du public est commun au périphérique, que le
  rétroviseur partage avec le moteur principal, et son pipeline ne se distinguait que par le nombre d'échantillons. Depuis
  0.3.39 la scène principale est en `rgba16float` (reflets d'écran) et celle du rétroviseur en `rg11b10ufloat` : chaque image
  du rétroviseur où le public était visible était refusée par WebGPU (commande invalide, image perdue). Le pipeline suit
  maintenant le format de la vue ; contrôle 8 bis de `verifications/public.test.mjs` (il échoue sur l'ancien code).
- **Qualification** (rapport `docs/reprise/rapports/FERRO-0340-0351-MAC.json`) :
  - suite complète : 256 fichiers, 47 en échec, les mêmes qu'en 0.2.350 ;
  - Chrome Mac (Apple Metal-3, WebGPU, 1280×720, high) : 60 images/s sur les neuf circuits en passant un saut, pire
    image 16,8 ms, aucune erreur. Build qualifié `cd50800a` ; le build publié `cf3d3113` n'en diffère que par un
    commentaire et par l'empreinte des sources (`REVISION_PISTES`, contrat de piste du jeu en ligne) ;
  - Route sans fin sur 5,8 km, ouvrier actif : p99 16,8 ms, une seule image de 33 ms, à une bascule de fenêtre.
    0.2.350 donne la même, sur la même graine en deux passages par version ;
  - aucune erreur WebGPU, à sec comme sous la pluie ;
  - pluie en 1920×1080, alternée avec 0.2.350 : 59,1 images/s en moyenne sur les neuf circuits, contre 58,3 ;
  - temps GPU de l'image en 1920×1080 sous la pluie (ordre ABBA) : 8,0 et 9,0 ms contre 8,8 et 9,5 ms aux Eaux Dormantes,
    11,1 et 11,7 ms contre 13,9 et 15,3 ms aux Lacets. L'image coûte moins cher au GPU qu'en 0.2.350, scène en
    `rgba16float` comprise.
- **Image** : halo coupé dans les deux versions, 0.2.351 suit 0.2.350 (écart moyen de luminance 0,0086). Avec le halo,
  l'écart est de 0,039. Le halo de FERRO 0.3.39 est ajouté en radiance avant la courbe, plus large et plus doux ; FERRO
  le documente : il « ne reproduit pas le halo gaussien de 0.3.38 ». Il éclaircit l'habitacle sombre (+0,026 dans les
  zones sombres) et auréole la manche, les cadres des rétros et les feux.
  - Force du halo (`bloomStrength`, à la création du moteur) : 0,5 donne +0,016 dans les zones sombres et 0,25 donne
    +0,010, mais la force 1, défaut gardé, reste la plus proche sur l'image entière.
  - À proposer à David avec AgX (captures `docs/reprise/rapports/ferro-0340/`).
- **Safari** : BITUME rend en WebGPU seul, sans chemin WebGL2. Safari 27.2 n'a pas été essayé :
  - l'automatisation à distance est désactivée ;
  - `safaridriver` plante sur ce Mac ;
  - la sonde du 19/11 demandait de servir la page en local.

  Essai à la main par David à faire.
- **Suite repérée** : le chrono GPU de BITUME (`mesures.js`) appelle `rendu.profile()`, absent du moteur WebGPU ;
  `rendu.setProfiling()` et ses `samples` donnent le temps de l'image.
- **Titre** : David, 28/11 après-midi, après quatre listes de propositions : « garde bitume pour le moment ».
- **Déployer seulement sur un GO de David.**

**28 novembre (midi) — relève du 28/11 faite, sauf le titre. En ligne : 0.2.350 (`3433896`), déployée vers 11 h 50 sur le GO de David.**
- **En production (`https://bitume.estrasse.fr/`)** : **0.2.350** (`3433896`, sha256 `36a383165a896ad8`, salon actif). La 0.2.345
  (`d82f5e1`) reste sur amiga pour un retour arrière (commande en tête de `deposer.sh`). Déployer seulement sur un GO de David.
- **Chantier 2, Route sans fin sans gel (0.2.347)** : l'ouvrier prépare le décor et PhysX hors du fil principal, en HTTP
  comme en `file://`, et le repli sans ouvrier découpe le travail en tranches. Il reste une image de 33 ms à chaque
  bascule de fenêtre : passer sous 25 ms demande un double tampon des lots et des nappes dans FERRO (module canonique).
- **Chantier 3, changer de circuit depuis l'aperçu du menu Préparation (0.2.348).**
- **Chantier 4, pistes fluides et sauts (0.2.349, 0.2.350)** : Larche sans marches ni contre-dévers, courbure verticale
  bornée sur tous les circuits (crêtes à 0,4 g, creux à 0,8 g à la vitesse de l'IA), sauts voulus annoncés par panneaux
  sur six circuits et sur la Route sans fin, enrobé des Alizés sans pli diagonal (10,6 cm auparavant, 1 cm au plus).
  La physique passe en p56 : records et fantômes repartent à zéro. Aux Lacets de l'Aiglière, le saut est sur la
  descente finale et non sur le Mur (30 % de pente, épingles juste après).
- **Qualification du 28/11** : suite complète, 47 échecs sur 256, les mêmes qu'en 0.2.349 (même contrôle, même message).
  Chrome Mac (Apple Metal-3, WebGPU, 1280×720, high) : 60 images/s sur les neuf circuits en passant un saut ; Route sans
  fin sur 6 km, p99 16,8 ms (une image de 33 ms par bascule, comme avant) ; saut de la Route sans fin passé dans le jeu
  (286 km/h, 0,68 s en l'air, sans incident). Une image isolée de 117 ms à une bascule au premier passage, non reproduite
  en quatre passages sur la même route (graine 19692). Piège : `tools/banc-navigateur.mjs` rend en SwiftShader par
  défaut ; passer `--angle native` (et `--attendre 330000` en `--mode sans-fin`), sinon les chiffres ne valent rien.
- **Modèle 205 GTI** : posé par ChatGPT dans `modeles/peugeot-205-gti` (644824b, galbes et proportions affinés), pas encore
  intégré au jeu.
- **En attente de David** : le titre (TRAJECTOIRE, CONTRE-BRAQUAGE, TALON-POINTE, POINT DE CORDE, LACETS, GOMME,
  RUPTEUR, TOUR LANCÉ ; voir `AGENTS.md`) et la confirmation de la « Renalt 5 GT 3 » (R5 GT Turbo ?).

**28 novembre (07:52), exécuté depuis, sauf le titre — PROMPT DE RELÈVE PRIORITAIRE : [`docs/reprise/PROMPT-RELEVE-2026-11-28.md`](docs/reprise/PROMPT-RELEVE-2026-11-28.md).**
- **En production (`https://bitume.estrasse.fr/`)** : **0.2.345** (`d82f5e1`, `FERRO 0.3.36` `20ef396`, sha256 `7a0e897ed944ea15`, salon actif) — gants FIA photoréalistes procéduraux, biomécanique mains/poignets (`prisePommeau`, `0,00 o/appel`), Nomex mat sous la pluie, et correctifs complets des caméras démo/vitrine.
- **Poussé sur GitHub (`origin/main`, non déployé) : 0.2.346** — ajout de `src/route-sans-fin-flux.js` (Web Worker + cuisson PhysX par micro-tranches `< 1,5 ms`/image + fusion des bascules station/fenêtre + `traces.changerMonde` + `herbeGPU.changerDecor`, 7/7 suites `route-sans-fin*` vertes, bascule GPU tombée à `4,3 ms`).
- **À exécuter immédiatement par la relève** (tout le diagnostic ligne par ligne est dans [`PROMPT-RELEVE-2026-11-28.md`](docs/reprise/PROMPT-RELEVE-2026-11-28.md)) :
  1. Vérifier le Worker `Route sans fin` en HTTP/WebGPU (`maxFrameMs < 25 ms` aux checkpoints) ;
  2. **Fluidifier les tracés F1 (Ring 40°, Montagnes Larche & Route-des-Cimes, circuits raccordés)** : supprimer les marches DEM de 10 cm et le contre-dévers inversé de `larche-vinadio.js`, passer les jonctions de pente de `route-des-cimes.js` en quintique C2 sans zéros, subdiviser transversalement la chaussée vrillée du Ring 40°, et **ajouter des crêtes de saut F1 fun et sécurisées (*Flugplatz*)** sur les portions droites rapides ;
  3. **Menu Préparation — changer de circuit directement depuis l'aperçu circuit** (`.apercu-circuit` / `#p-trace-3d` dans `src/index.html` & `src/menu-arcade.js` : boutons `‹`/`›` sur l'aperçu, molette/swipe sur `#p-trace-3d`, flèches/manette et synchro grille `#circuits`) ;
  4. **Trouver un nouveau titre plus orienté F1** (« BITUME » jugé bof par David : proposer des titres originaux typés F1 / Grand Prix / monoplace et appliquer le choix de David sur l'UI/marque sans casser `localStorage` `bitume.*`, `globalThis.BITUME` ni le déploiement).

**0.2.343 — [Décor cinéma, enveloppe 3D constante, caméras basses et neige 3D ~50 cm](docs/reprise/rapports/ENVELOPPE-CINEMA-0343-MAC.json) · remplacé en prod par `0.2.345` (`d82f5e1`).** Sur Chrome Mac Metal-3 WebGPU en 1080p Fine sous la pluie avec 12 voitures et les deux rétroviseurs vifs, les **neuf circuits** tiennent **59,97 à 60,17 dessins/s (60 FPS)**, `p95` 17,2–17,7 ms, `pire` 17,5–19,2 ms et **`midRaceCreations = 0`** partout ; l'enveloppe géométrique reste bornée entre **0,94 M et 1,51 M triangles** (`514–780` appels) quelle que soit la scène (contre 6–21,2 M auparavant). En Retina `2880×1800` Ultra MSAA 4× (`50 176` brins GPU), Forêts du Pacifique tient **59,97–59,99 FPS** et Larche km 18 sous pluie cockpit **30,0–57,5 FPS** constants (contre 11–21 FPS). Le décor ne génère plus que le couloir visible autour de la piste (`decorCinema: true`, talus d'horizon naturel, suppression du panorama 35 km et de la grille urbaine lointaine), toutes les caméras — démo et vitrine comprises — restent près du bitume (`≤ +4,4 m`, zéro survol aérien), l'hiver sculpte de vraies congères 3D continues de **48 à 95 cm** en rive d'asphalte déneigé (`congere-pied`, `congere-talus`, `congere-crete`, herbe ensevelie), et `src/voiture.js` retrouve **0,01 o/appel** en régime permanent (`voiture-permanents` 12/12). Déployé et vérifié le 26/11 à 22:53 (`./deposer.sh`, HTTP/2 200, `/salon/sante` actif).

**0.2.342 — Consolidation VRAM (`midRaceCreations = 0`) et prairie WebGPU dense à budget borné.** Regroupement spatial des lots `TAPIS_DENSE` et Pietraporzio, préchauffage intégral des lots VRAM sous le voile + rafraîchissement tournant sans allocation (`evictIdleLots` neutralisé en course), herbe WebGPU 4 triangles/brin à sous-cellules stratifiées ×4 avec tonemap Reinhard + gamma + vignettage alignés sur FERRO (`prairieCombineeUltra` en Ultra, exclue des rétroviseurs).

**0.2.341 — [Route des Cimes : tapis de prairie](docs/reprise/rapports/CIMES-0341-MAC.json).** Sans retirer la végétation, les glaces ni les ombres, la même portion passe de 54,11 à 60 dessins/s, p95 de 33,3 à 16,7 ms. Les maillages suivent mieux la densité de chaque surface et le tapis de fond s'allège en fondu là où les brins animés assurent le détail. Le contrôle Ultra de l'appui côtier reste ouvert : écart de 3,25 cm reproduit sur la base .340. Aucune qualification complète du catalogue par cette portion.

**0.2.340 — [Cadence sur les neuf circuits](docs/reprise/rapports/COURSE-0340-MAC.json).** Six portions à 60 dessins/s ; Sierra 59,50, Larche 57,25 et Route des Cimes 54,31. Chrome Mac 1080p Fine sous la pluie, 20 s par portion, compte du dessin principal après chauffe. Aucune erreur signalée. Poursuivre en priorité le coût du décor des Cimes, puis les sorties de stands.

**0.2.339 — Corridor de plantation de Larche.** La préparation de l'herbier ne lit plus que 204 322 triangles sur 290 822. Le relief et les masques de couleur restent identiques jusqu'à l'horizon. [Comparaison Chrome](docs/reprise/rapports/CORRIDOR-LARCHE-0339.json). En .338, [descente complète en mode Écran](docs/reprise/rapports/ENDURANCE-LARCHE-0338-ECRAN.json.gz) : 55,81 dessins/s sur 32,249 km ; 60/s sur les trois derniers kilomètres entiers mais 47,36/s sur le 18e. Une pointe de 500,1 ms au km 9,422 ne s'est pas reproduite lors des deux passages courts.

**0.2.338 — Terrain partagé avec les glaces.** FERRO 0.3.34 évite une seconde allocation de 13 418 752 octets à Larche sur le GPU du Mac. [Mesure WebGPU et changements de circuit](docs/reprise/rapports/TERRAIN-GLACES-0338.json). **Endurance .337 terminée** sous la pluie : 32,249 km, 41 124 dessins en 892,781 s (46,06/s ; p95 33,4 ms). [Rapport complet par kilomètre](docs/reprise/rapports/ENDURANCE-LARCHE-0337.json.gz). Le mode Écran est à comparer avec le mode par défaut. La production reste en .334.

**0.2.337 — Cadence à Pietraporzio.** Les 2,23 s incluaient la préparation synchrone du circuit. Le banc corrigé mesure 2 380,8 ms de préparation, puis p95 33,3 ms et pire 33,4 ms pendant 20,03 s en course sur le Mac. [Détail et reproduction](docs/reprise/rapports/COURSE-0336-MAC.md#chronom%C3%A9trage-corrig%C3%A9-en-02337).

**26 novembre — 0.2.336.** Relief ordinaire réutilisé depuis IndexedDB ; records de `finTour` relus en p55, archives préservées. [Preuves et limites](docs/reprise/rapports/COURSE-0336-MAC.md). L’endurance .335 s’est interrompue au km 15,395. Le second passage court à Pietraporzio reproduit une pause supérieure à deux secondes ; la réception 60 images 3D/s reste ouverte.

**26 novembre — 0.2.335, chantier « uniquement ce qui sert à la course ».** Grille, accidents et arrivée filmés depuis la piste ; le jeu ne prépare plus les trajectoires panoramiques. Prairie sélectionnée par tuiles occupées dans le champ de chaque joueur ; les reliefs ordinaires au-delà du corridor de 420 m ne produisent plus de surfaces à planter. Cache IndexedDB : éviction atomique et purge par préfixe sans recopier les blocs. **Production vérifiée : 0.2.334 (`93d64ac`)**. [Matrice 9 circuits, mesures et empreintes](docs/reprise/rapports/COURSE-0335-MAC.json) · [File de continuation et critères](docs/reprise/CONTINUATION-2026-11-26.md).

**25 novembre — BITUME 0.2.334, base 0.2.333 `66e5cde`.** La prairie WebGPU proche (`src/herbe-gpu.js`) est intégrée aux vues des pilotes ; les rétroviseurs gardent arbres et bâtiments mais excluent tapis et végétation basse. [Capture Ultra au ras du sol](docs/reprise/rapports/prairie-gpu-0334.jpg). Banc cockpit Fine sur Mac Metal-3, Longues Ombres en été, 1440 × 900 : 1 201 images en 20,02 s, p95 16,7 ms, pire 16,8 ms. Reproduction : `tools/banc-navigateur.mjs --mode prairie` pour le gros plan, `--mode banc --qualite high --duree 20` pour la cadence, avec `--angle native --taille 1440,900 --url file:///…/dist/bitume.html`. Ce lot ne déploie pas le site. L'état du 24 novembre ci-dessous reste historique.

**Consignes canoniques de la mission (reprise 24 novembre) :** `docs/reprise/MASTER-PROMPT-BITUME.md` — à relire en entier après toute réduction de contexte, avec son **Tableau de suivi** des douze lots A–L. Ne pas redemander les définitions des lots C/D/G/H/I/L : elles sont dans ce fichier.

**Site servi, BITUME 0.2.299** (`e2dab57`, sha256 servi `ee016800…`, identique au `dist/bitume.html` commité — **non déployé** vers `0.2.316` sans feu vert explicite de David). Incident du 23/11 22:00 GMT corrigé le 24/11 : `current` pointait sur l'ancien commit `ac6a74a4` (V0.2.90) ; rollback atomique documenté vers `releases/e2dab57…`. Salon `/salon/sante` HTTP 200.

**Branche `main` poussée sur `origin/main` (24/11 soir), BITUME 0.2.316, physique p55, FERRO 0.3.33 (35 modules vérifiés, `src/ferro/*` intact)** — build `dist/bitume.html` sha256 `90a4df54cd9c063c…`, dernier commit code `ae7b5f6` (+ suivi documentaire). Réception complète en **Chrome Mac Metal-3 WebGPU** (`1440×900`, `high`, MSAA 4×, ombres 2048 px, 2 rétroviseurs, bloom) : **60,0 FPS verrouillés (`p50 = 16,7 ms`, `p95 = 16,7 ms`, `pire = 16,8 ms`, 0 erreur JS/WebGPU)**.
- **Lots qualifiés et livrés sur Mac** :
  - **A (Route des Cimes)** (`ce1f023`, `5ce9b3d`) : qualifié en Metal-3 WebGPU, crêtes alpines ciselées + roche stratifiée (recette 23), rochers de crête et chalets ancrés au sol (`appui-objets-cimes` 3/3).
  - **B (Alizés 40°)** (`d43c064`, `ce1f023`) : `poseDepart` `sin→tan`, rampe quintique C2 112 m, dégagement extérieur, garde châssis 0,15 m ; **0 tonneau / 0 replacement** sur 60 s solo & 12 voitures PhysX + WebGPU (`devers-alizes` 6/6).
  - **C (Split-screen 3–4J)** & **D (Minimap zoomée défilante)** (`05fcf96`, `fb7b602`, `eeeed2e`, `ce1f023`) : grille 2×2 J1–J4, case carte 4e quadrant à 3J (`#case-circuit` centré), verre HUD J3/J4, qualifiés Mac WebGPU (4J ~33 FPS en `high` MSAA 4×).
  - **G (Photoréalisme)** & **H (Végétation dense ×100 à 60 FPS)** (`5ce9b3d`) : `PALETTES_PHOTO` en linéaire, atmosphères contrastées ~7:1, bitume sombre réaliste, été verdoyant, `mat: 23/25.125/27`, bosquets multi-étages organiques, `PALIERS_DENSE`/`TAPIS_DENSE`, 3,3–4,75 M triangles & 6 900–10 500 instances tenus à **60,0 FPS**.
  - **I (Route sans fin 1–4J)** (`f06b0bd..1efef8d`, `ce1f023`) : cap Hermite borné `|cap| ≤ 65°` (0 auto-intersection sur 20 graines × 18 km), portiques Checkpoint 3D, continuité PhysX `reinstallerSansFin` + rétros couleur + `S.fx`, résultats distance + record local, multi 1–4J ; validé sur 11,06 km en Mac Metal-3 WebGPU.
  - **J (Aériens & démos)** (`d63c523..e44d90a`, `c03cb64`) : anticipation relief/obstacles `plancherAnticipe` (~3 s / 180 m, autorité verticale dédiée, `aeriens-anticipation` 3/3), cadrages démos abaissés/resserrés sur la piste, caméra arrière rehaussée.
  - **K (Recul→avant)** (`757ab11`) & **E (Descente des Freins Chauds)** (`183597d`) préservés (`recul-physx`, `reprise-recul` 21/21).
  - **L (Cohérence menus/multi)** (`ae7b5f6`) : préparation Route sans fin en 3 étapes sans onglet Circuit (`01/03..03/03`, retour direct titre, bandeau et record Route sans fin), titres `Course à trois/quatre`, résumé manettes/clavier 1..4J, pneus/Troll J2 préservés au-delà de 2J, bilan J1..J4, assignation manette 1..4 en réglages.
  - **Tests rouges réels corrigés (`c03cb64`)** : `russie.test.mjs` neige (3 courses 12 voitures sec/pluie/neige 100 % verts, 0 replacement) et `physx-circuits.test.mjs` Baïkal (19/19 verts après diagnostic physique `lancerSurSol`).
- **Reste / arbitrages David** : (1) **Déploiement `bitume.estrasse.fr`** (encore en `0.2.299`, incluant config proxys `BITUME_VISITES_PROXIES` du lot **F**), (2) **Inflation `PHYSIQUE` p17→p55** (épinglée dans `russie`/`records-physique`), (3) **Catalogue 9 vs 11 circuits** (`menu-arcade`/`cinema`), (4) essai manettes physiques 3–4J + touches J3/J4 + éventuelle option « plan complet » minimap (lot D).

**Version en ligne du 23 novembre, BITUME 0.2.289.** Au premier lancement de chaque version, le jeu mesure la machine et choisit un des quatre profils graphiques. Les réglages personnalisés sont conservés. En démo, le compteur affiche la cadence et le maximum de la séance. Les quatre contrôles sur le site concordent avec un comptage indépendant des images. [Mesures du mini-banc et des FPS](docs/reprise/rapports/PROFIL-FPS-2026-11-23.json)

**Candidate locale de nuit, BITUME 0.2.290, physique p54.** Elle reprend le test graphique et le maximum de FPS en démo sur la .288. La pluie, la vitre et le public conservent leurs variantes de nuit. [Réception locale et empreintes des deux versions](docs/reprise/rapports/NUIT-PROFIL-0290-2026-11-23.json).

**Version publique précédente, BITUME 0.2.287.** Les neuf tracés portent des noms de course ou de lieux-dits. Le menu, les chronos déjà enregistrés et la piste au départ affichent le même nom. Les neuf départs ont été contrôlés sur le site public. [Catalogue et réception en course](docs/reprise/rapports/CATALOGUE-2026-11-23.json)

**Candidate locale précédente, BITUME 0.2.288, physique p54.** Elle reprend les neuf noms de la .287 sur la candidate .286, avec les mêmes identifiants de piste et les classements de la branche de nuit. [Réception du catalogue et empreintes des deux versions](docs/reprise/rapports/NUIT-NOMS-0288-2026-11-23.json).

**Version publique précédente, BITUME 0.2.285 et FERRO 0.3.31.** La 3D utilise WebGPU. Le bord inférieur du saute-vent rejoint la carrosserie sur toute sa longueur. La vitre reflète le ciel et le soleil selon l’angle de vue. En qualité Fine, les gouttes déforment la piste visible à travers le verre. Les neuf circuits ont démarré sous la pluie, dont trois depuis le site public. Sur Mac M5, le passage de 16 secondes à Pietraporzio donne 60,00 images 3D/s en 1080p Fine avec les deux rétroviseurs, et 17,6 ms au 95ᵉ percentile. [Contrôles du verre, des circuits et de la cadence](docs/reprise/rapports/WEBGPU-2026-11-23.json)

**Candidate locale précédente, BITUME 0.2.286, physique p54.** Sur `nuit/2026-11-22`, FERRO 0.3.31 dessine les traits de pluie avec l’atténuation des bords de toit calculée par la simulation de nuit. Le fondu des dépôts sous abri et la fusion des microgouttes sont conservés. Une course sur Larche sous forte pluie a avancé avec douze voitures et les deux rétroviseurs sur Metal. Les deux contrôles encore rouges se reproduisent déjà sur la .284 locale. [Réception locale et empreinte du build](docs/reprise/rapports/NUIT-WEBGPU-2026-11-23.json).

**Version précédente 0.2.283, FERRO 0.3.27.** Le shader de hauteur compile dans Chrome et les fenêtres WebKit embarquées utilisent la préférence graphique déjà appliquée dans Safari. La course démarre après un chargement neuf et après rechargement. Les neuf circuits ont été pilotés sous la pluie sur le fichier publié, dont trois depuis le site. À Pietraporzio, le contrôle couvre le cockpit en Fine, en 1 920 × 1 080, avec les deux rétroviseurs. [Détail des contrôles et limites](docs/reprise/rapports/DEMARRAGE-2026-11-23.json)

La décision du 22 novembre au soir donne le même objectif aux neuf circuits et à chaque configuration prise en charge. La [feuille de route de nuit](docs/reprise/NUIT-2026-11-22-23.md) répartit les lots, la revue du code et les critères de réception.

**Version 0.2.131, FERRO 0.3.26, physique p19.** L’accueil affiche Solo, Multijoueur et Réglages. LT et RT changent de famille de circuits ou de page de réglages. Le neuvième parcours, Le Cocodrome, mesure 1 600 m et comporte quatre virages à 24 %, une voie des stands dans l’infield et des tribunes face à la plage. La physique, les reflets de la chaussée, les limites de visibilité du décor et le roulement sur sol mouillé ont évolué. La cadence matérielle de cette version reste à mesurer. [Sources de la .131](https://github.com/M4D135/bitume/commit/9703e711bf9f849fbd2c8d9fdc320f6e0177857d).

**Version précédente 0.2.130, FERRO 0.3.26, physique p18.** Le catalogue compte huit circuits, dont trois boucles à deux habitats. Les réceptions restantes concernent les démos, la visibilité des LED, les contacts, l’arrivée, le décor progressif sous la pluie à Pietraporzio et les nouvelles surfaces des huit circuits. Le relevé M5 .113 complet a donné 55,54 images 3D/s. Les interruptions ultérieures sont détaillées dans la feuille. La fiche des huit circuits donne la distance avant le départ. Dans la .125, les deux joueurs commencent avec le même profil. RT accélère, LT freine, le stick gauche dirige et LB fait dériver. A monte un rapport, X le descend, Y change la vue et B déclenche le geste. Select / View revient au menu précédent ou annule une affectation. Start / Menu met la course en pause. Le décor progressif et les sols à pigments interpolés emploient FERRO 0.3.26.

[Feuille de route des 47 demandes et suites actuelles](docs/reprise/FEUILLE-DE-ROUTE-2026-11-22.md) · [Sources du jeu](https://github.com/M4D135/bitume/commit/b15cd823af4e1f803fe4c1ac7f5af04882332cca)

La .130 corrige les trois cadrans du cockpit et conserve les tribunes situées en face des stands. Les chevrons marquent les portions serrées sur le bord extérieur du virage. La pluie projetée est visible avec la visière. La densité des petites gouttes de visière est multipliée par dix et les projections augmentent dans le sillage. La cadence de la .130 à chaud sous la pluie à Pietraporzio et sur les 32 km de Larche reste à mesurer en 1080p Fine. [Sources de la .130](https://github.com/M4D135/bitume/commit/b15cd823af4e1f803fe4c1ac7f5af04882332cca)

La .129 ancre l’arche de Sierra-Cuivrée et pose chaque éboulis sur le terrain. Quatre flèches de 60 cm occupent chaque rail de 8 m. La faune, les arbres et les ombres proches sont sélectionnés par groupes. La préparation des glaces suit les côtés à rafraîchir. La cadence de la .129 à chaud sous la pluie à Pietraporzio et sur les 32 km de Larche reste à mesurer en 1080p Fine. [Sources de la .129](https://github.com/M4D135/bitume/commit/a43ba6d387c4cac6ceead2d11dd6f744b4bf31cb)

La .128 ajoute la voie et le service aux stands, les gestes tirés des captures CMU, une flèche jaune de 0,60 m et les arches rocheuses mobiles PhysX. La foule, le décor, les lampes de tunnel et les ombres solaires évitent des calculs répétés. Les nouveaux temps et fantômes utilisent p18, et les enregistrements p17 sont conservés. La cadence de la .128 sous la pluie à Pietraporzio et sur chaque kilomètre de Larche reste à mesurer. [Sources de la .128](https://github.com/M4D135/bitume/commit/9651b7bb218ba55f97c6070a19c9e92c9c0d332e)

<!-- bitume-reprise-actuelle-fin -->

## Larche en 1080p et préparation du paysage, version 0.2.111

Sur Mac M5 en Fine, au virage du km 2,868, la paire en régime thermique nominal passe de 55,34 à 60,00 i/s sous la pluie. En régime thermique élevé, la même comparaison donne 45,65 et 48,33 i/s. La nouvelle version atteint 59,98 i/s en pluie 720p. À Pietraporzio à chaud en pluie 1080p, elle donne 39,18 i/s. La feuille de route conserve les durées des images et les conditions de chaque passage.

La visière sélectionne les gouttes qui touchent chaque partie de l’écran. La préparation des grandes prairies de Larche utilise WebAssembly en séance et gagne 218 ms en médiane à géométrie identique. Un pilote bloqué reçoit la commande disponible sur son périphérique. Les deux pilotes locaux reçoivent leurs propres avis d’accident. Le contrôle de course est passé au point de la capture initiale, à 29,4 km de l’arrivée.

[Feuille de route des 47 demandes](docs/reprise/FEUILLE-DE-ROUTE-2026-11-22.md) · [Dossier de réception](docs/reprise/rapports/LARCHE-RENDU-2026-11-22/RECEPTION.json) · [Capture de Larche](docs/reprise/rapports/LARCHE-RENDU-2026-11-22/Larche-cockpit-pluie-0111.png)

## Larche sous la pluie et état de course, version 0.2.110

Sur Mac M5 en cockpit 1 280 × 720, la visière réutilise directement l’image de FERRO. Les trois passages pluvieux de référence passent de 52,35 i/s en .108 à 59,98 i/s. En 1 920 × 1 080, le relevé initial donne 48,67 i/s sous la pluie. Les arbres et l’asphalte de Larche, les distances chronométrées, les sons de pneus et de glissières, la pause des deux pilotes, l’affichage du portique et le survol des obstacles ont reçu des essais distincts. La qualification GitHub de la .110 passe ses 227 suites Node et ses huit tests Python.

[Feuille de route des 47 demandes](docs/reprise/FEUILLE-DE-ROUTE-2026-11-22.md) · [Mesures, écoute et comparaisons en course](docs/reprise/rapports/LARCHE-RENDU-2026-11-22/RECEPTION-0110.json)

## Livraison intégrée du 22 novembre — 0.2.108

Le jeu web propose onze circuits sur FERRO 0.3.16 et le contrat de conduite p16. La pluie utilise une seule couche en conduite. La route de Larche a été parcourue intégralement en chrono et en course par le pilote automatique PhysX, y compris sous la pluie. Les chevrons à grille LED suivent les courbes et le HUD de course est plus discret. Les essais de vibrations différencient rapport, impact, vibreur, roulement et régime moteur. La réception tactile sur les trois familles de manettes reste ouverte.

La feuille de route réunit les 47 lots et les demandes du 22 novembre. Elle couvre aussi les crêtes topographiques de Larche, le cache du panorama, la faune, les mesures GPU et le portage C++. Une seule branche demeure sur GitHub, `main`.

[Feuille de route et travail restant](docs/reprise/FEUILLE-DE-ROUTE-2026-11-22.md) · [Données de réception](docs/reprise/rapports/INTEGRATION-2026-11-22/RECEPTION.json) · [Essais natifs sur Mac M5](docs/reprise/N0-MAC-2026-11-22.md)

## 0.2.91 — Pluie en conduite et chaussée de Larche

Sur Larche–Vinadio, à 29,4 km de l’arrivée, le terrain recouvrait les deux voies. Les mailles sont maintenant dégagées sous les triangles de chaussée et les vibreurs, dévers compris. Les appuis du décor suivent le terrain dessiné. Les 572 pénétrations relevées en 0.2.90 disparaissent sur les 82 040 points sondés de la spéciale. Le contrôle complémentaire de 50 962 triangles routiers donne une garde minimale mesurée de 13,5 cm.

En conduite, la lentille traite les impacts et leur déplacement avec le vent relatif. Les projections extérieures restent disponibles depuis les abris et les caméras TV ou quand les gouttes de lentille sont coupées. Vérifié dans Chrome WebGL2 en poursuite à 29,4 km de l’arrivée, à l’arrêt et en cockpit à 288 km/h. Les essais utilisent une horloge commandée.

## Décision du 22 novembre 2026 — C++ natif, macOS puis Linux puis Windows

[Plan de migration native](docs/reprise/PLAN-NATIF-CPP-MACOS-LINUX-WINDOWS-2026-11-22.md) : FERRO et BITUME en C++, première édition
macOS, puis Linux, puis Windows. Le lot demandé est **documentaire uniquement** :
ce cadrage précédait les premières sondes natives de la livraison ci-dessus. Le plan fixe les lots,
la fidélité à p15, les mesures matérielles et les critères de passage entre plateformes.
La réception matérielle N0 en cours est détaillée dans la fiche Mac M5. Le suivi web ci-dessous est conservé.

## 0.2.88 livré (22 novembre 2026) — Retours jeu réel, Faune proche & Démos refaites (16 circuits), Menu Arcade, Col de Larche fluide, Hélico TV bas & Arbres réalistes

Livraison complète construite avec délégation lourde sur le Spark local (`spark-local`), vérifiée en Node (21/21 suites vertes + simulation PhysX WASM 12 voitures sur Col de Larche) et par 12 captures réelles Chrome WebGL2 (`1280×720` et `1600×1000`, 0 erreur console, migration `0.2.85 → 0.2.88` validée) :

1. **Sols organiques sans motifs géométriques (`src/decor.js`, `src/larche-vinadio-decor.js`)** :
   - Unification du terrain organique en `mat = 25` (`recipe 5` de FERRO 0.3.15 gérant herbe, terre, roche et neige par pixel sans transition brutale `23 ↔ 25` ni bande métallique `24`), diagonales alternées `((i + j) & 1)` et variation chromatique organique à deux échelles ; `decor-identite.test.mjs` 100 % inchangé au bit près.
2. **Démos refaites + Faune proche intégrées (`src/cinema.js`, `src/realisateur.js`, `src/animaux.js`, `src/faune.js`, `src/jeu.js`, `src/destinations.js`, `src/larche-vinadio-decor.js`)** :
   - Branche qualifiée `codex/bitume-faune-demos-validation-20261121` intégrée proprement et étendue aux **16 circuits** (vrais marqueurs emblématiques pour Larche → Vinadio et les 6 nouvelles destinations ; 0 plan faune/flore en démo ; `cinema.test.mjs` 34/34 vert sur 16 circuits).
3. **Col de Larche → Vinadio : épingles corrigées, 0 blocage (`src/larche-vinadio.js`, `src/decor.js`)** :
   - Diffusion locale du cap `θ(s)` sur les épingles serrées (`R_geom >= 30,0 m`, espacement minimal entre branches passé de `16,3 m` à **`53,1 m`**, longueur exacte `32 816 m` conservée), suppression des piles de pneus empiétant sur les accotements étroits de col ouvert (`pneus < 7,2 m : 0`), simulation PhysX 12 voitures validée à travers toute la série d'épingles.
4. **Menu Préparation type Arcade plein écran 100 % manette (`src/style.css`, `src/index.html`, `src/navigation-menu.js`, `src/menu-arcade.js`, `src/jeu.js`)** :
   - Vitrine 3D héroïque en haut + grille Arcade pleine largeur **4×4 (16/16 circuits visibles sans scroll ni vide)** à `1280×720` (`pOverflow: 0`, `clOverflow: 0`) et `1600×1000`, navigation croix/stick 2D (`←/→` ±1, `↑/↓` ±4), `PRENDRE LE DÉPART` toujours visible, lancement direct par `START` ou `A` sur le circuit choisi.
5. **Panneaux LED modernes de virage à flèches défilantes (`src/signalisation-course.js`)** :
   - Remplacement des blocs jaunes clignotants par des panneaux LED noirs sur double poteau ancré au sol affichant 3 flèches chevron lumineuses (`> > >` / `< < <`) à défilement fluide dans le sens du virage, + bandeaux LED de portique.
6. **Hélicoptère TV réaliste volant bas + drones actifs dès `low` (`src/aeriens.js`, `src/jeu.js`)** :
   - Modèle 3D profilé style Airbus H135 / Bell 429 (fuselage aérodynamique, verrière panoramique fumée, capot biturbine profilé, poutre de queue effilée, dérive verticale en flèche, patins tubulaires, nacelle caméra TV, rotor principal 4 pales + anticouple sur axe exact) volant bas (`10–14 m`, 30 m devant le peloton) + drones de tournage actifs sur **tous les paliers (`low` inclus)**.
7. **Modèles d'arbres réalistes non cartoon (`src/botanique.js`)** :
   - Houppiers feuillus multi-anneaux organiques irréguliers, couronnes de pins parasols volumétriques bombées et ramures de conifères denses et retombantes (`botanique.test.mjs` 14/14, `arbres-lots.test.mjs` vert).
8. **Cockpit 70° par défaut sans arceau flottant (`src/voiture.js`, `src/jeu.js`)** :
   - Suppression du cadre de saute-vent noir détaché (`bulle-cadre`), migration automatique FOV → **70°** (`champRevu = 2`) et carte → **bas-gauche** (`cartePositionVersion = 3`).

## 0.2.86 / 0.2.87 livré (22 novembre 2026) — Cockpit & 3D voiture, Menus sans défilement, Route-des-Cimes corrigé, Envol pneu Vroom, Col de Larche → Vinadio jouable & 16 circuits

Livraison complète construite avec délégation lourde sur le Spark local (`spark-local`), vérifiée en Node + PhysX WASM + 15 captures réelles Chrome WebGL2 (`1280×720`) :

1. **Vue cockpit, rétroviseurs & modélisation 3D voiture (`src/voiture.js`, `src/jeu.js`)** :
   - Deux rétroviseurs 100 % visibles, centrés (`horizonFractionHauteur = 0,490`) et lisibles dès 70° de FOV (`RETRO` + `champCockpit` adapté).
   - Modélisation 3D très nettement enrichie (0 B/appel en régime permanent, 33/33 `voiture.test.mjs`, 12/12 `voiture-permanents.test.mjs`) : pontons sculptés coke-bottle, fond plat carbone, diffuseur arrière à 6 lames, feu pluie LED FIA lumineux, ailerons avant/arrière bi-plans à dérives carbone et pylônes, échappements titane affinés, étriers de frein rouges, jantes champagne + écrou central cuivre, cadre de saute-vent carbone, volant détaillé à boutons et bande jaune 12 h.
2. **Manette, menus sans défilement & carte aux 4 coins (`src/commandes-manette.js`, `src/style.css`, `src/index.html`, `src/jeu.js`)** :
   - Bouton **A Xbox / B Switch (`buttons[0]`) = Troll / Emotes** ; dérive conservée sur **X (`buttons[2]`)**, migration automatique `manettesVersion = 3`.
   - **Zéro défilement vertical (`overflow = 0 px`) à `1280×720`** sur les 4 onglets de `#reglages` (Image, Pilotage, Son, Commandes) et les 4 onglets de `#preparation` avec les 16 circuits en 2 colonnes compactes.
   - Carte du circuit en **bas à gauche par défaut** (`cartePosition: 'bas-gauche'`, migration v2), les **4 coins** sélectionnables dans Pilotage.
3. **Corrections Route-des-Cimes & reliefs montagne (`src/decor.js`, `src/route-des-cimes-decor.js`)** :
   - **Bug envol dans le Tunnel du Rocher corrigé** : subdivision fine des dalles `sol-tunnel` quand le dévers/cap/pente varie et à ±18 m des portails avec normale moyenne → marche PhysX max ramenée de **2,70 cm à 0,63 cm** (`couverts-joints-courbes` 8/8, `physx-circuits` 24/24).
   - **Murs verticaux cannelés de 300 m éliminés** : champ de distance continu au-delà du rayon local `230 m` d'`indexAxe` en mode organique et sur Route-des-Cimes (zéro saut `d: 230 → 1e4` / `yT → 0`), versant lissé dans Les Lacets, **Lac de l'Aiglière** et **Cascade de la Gorge** ajoutés ; `decor-identite` 9/9 inchangé au bit près.
4. **Envol pneu-contre-pneu façon Vroom / vroom-unreal (`src/physique.js`, `verifications/envol-pneu.test.mjs`)** :
   - Contact pneu contre pneu à haute vitesse déclenchant une impulsion verticale + tangage cabré (`+67,8°`, `2,83 m` à 195 km/h en PhysX WASM réel, cooldown `0,65 s`, zéro faux déclenchement à basse vitesse).
5. **Pluie extérieure vue des couverts (PR #43 intégrée, `src/meteo.js`, `src/jeu.js`)** :
   - `meteo`, `meteo-couverts-physx`, `meteo-couverts-traits`, `meteo-toile`, `vitre-meteo` 100 % verts, `m.pluieFixe` conservé.
6. **Col de Larche → Vinadio jouable (L3/L4/L5) + 6 nouvelles destinations (`16A–16F`) = 16 circuits** :
   - `src/larche-vinadio-data.js` (34 ko issus d'OSM SS21 + Piemonte DTM5m + IGN RGE Alti : 32,8 km, 6 tunnels/galeries, 16 ponts, 21 épingles, 8 villages, Lac de la Maddalena), `src/larche-vinadio.js`, `src/larche-vinadio-decor.js` (corridor terrain lissé anti-croisement, Fort Albertino, spectateurs ancrés au sol, validé PhysX WASM + WebGL2).
   - `src/destinations.js` : `Fjord-d'Argent`, `Crêtes-des-Carpates`, `Landes-d'Écosse`, `Sierra-Cuivrée`, `Baie-du-Corail`, `Col-des-Andes` (indices 10–15, 9 circuits historiques 0–8 inchangés).
7. **Modules complémentaires & vie de piste** :
   - `src/aeriens.js` (hélicoptère TV + 2 drones métal de tournage, visible en WebGL2, 0 objet en `low`), `src/signalisation-course.js` (chevrons LED virages + bandeau LED portique), `src/camera-transition.js` (transitions douces entre vues), `src/championnat.js`, `src/records.js` (branché en course avec migration `bitume.records.v2`), `src/cache.js`.

## Demandes ajoutées au suivi — à réaliser

[Faune proche et démos des circuits](docs/reprise/FAUNE-PROCHE-DEMOS-CIRCUITS-2026-11-21.md), demande de David du 21 novembre :
animaux près de la route, sans simulation détaillée hors champ ; nouvelles démos des
circuits centrées uniquement sur la route, le tracé et leur point d’intérêt (supprimer
les plans herbe/faune/flore). Lots F1/F2 et D1/D2 planifiés.

## Prochaines étapes (limites honnêtes)

- Lots F1/F2 (faune proche + sommeil hors champ) et D1/D2 (démos centrées route/circuit/point d’intérêt).
- Tests physiques sur Xbox Series / Edge, manette Switch, iPhone physique et multijoueur WAN (non testables depuis ce poste).
- Lots réels ultérieurs si souhaités : Monaco & Marseille (données géographiques réelles dédiées) et entrée UI dédiée au mode Championnat.
