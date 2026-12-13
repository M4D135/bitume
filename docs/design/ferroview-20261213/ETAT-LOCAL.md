# FerroView — cinq vues capturées, fidélité visuelle non acquise

Date : 13 décembre 2026. Branche : `agent/ferroview-menus-20261213`. Base : `21e3e50481e799e84599f2bf5437d5c00a25c5e9`.

**Le dernier candidat 0.2.474 a produit cinq vrais PNG et réussi 228 contrôles automatiques. Les régressions de .473 sont corrigées sur les images, mais la comparaison stricte échoue sur les cinq vues (`different_rgb`). Aucun écran n'est déclaré identique aux maquettes.** Voir [RECEPTION.md](RECEPTION.md) pour le verdict courant. Les candidats .470 à .473 et leurs preuves restent conservés ; leurs 220 contrôles ne détectaient pas la disparition de trois intitulés d'étape en .473.

Les commits, exécutions et diagnostics complémentaires sont consignés dans [REPRISE.md](REPRISE.md).

## Critère de réception

La demande est une reproduction des cinq maquettes approuvées au pixel près. Le contrôle conserve la totalité de chaque image à **1672 × 941, DPR 1, RGB sans tolérance**. Il ne redimensionne pas, ne masque pas le décor et ne remplace pas les références. Toute différence reste un échec de ce critère. Les PNG de `references/` restent les originaux approuvés, jamais des captures de la branche ni des ressources du jeu.

## Exécutions terminées et provenance

| Candidat | Exécution GitHub | Artefact | Captures et contrôles | Verdict visuel |
|---|---|---|---|---|
| 0.2.469 | [49139887140](https://github.com/M4D135/bitume/actions/runs/49139887140) | 16688081527 | 4/5 PNG ; Pause absente après 240 s d'attente de course | Quatre vues différentes ; ensemble incomplet (`entrees_invalides`) |
| 0.2.470 | [49143582170](https://github.com/M4D135/bitume/actions/runs/49143582170) | 16688189801 | 5/5 PNG, 220/220 contrôles | `different_rgb`, cinq vues différentes |
| 0.2.471 | [49144821634](https://github.com/M4D135/bitume/actions/runs/49144821634) | 16689538049 | 5/5 PNG, 220/220 contrôles | `different_rgb`, cinq vues différentes |
| 0.2.472 | [49147351521](https://github.com/M4D135/bitume/actions/runs/49147351521) | 16690514170 | 5/5 PNG, 220/220 contrôles | `different_rgb`, cinq vues différentes |
| 0.2.473 | [49149893514](https://github.com/M4D135/bitume/actions/runs/49149893514) | 16691741622 | 5/5 PNG, 220/220 contrôles ; régressions découvertes sur image | `different_rgb`, cinq vues différentes |
| 0.2.474 | [49152725673](https://github.com/M4D135/bitume/actions/runs/49152725673) | 16692734349 | 5/5 PNG, 228/228 contrôles ; régressions .473 corrigées | `different_rgb`, cinq vues différentes |

Les deux dernières étapes de captures réussissent avec `captures_et_controles_reussis_fidelite_non_evaluee`, sans erreur de page, sans erreur de capture et sans perte du périphérique GPU observée. Les jobs restent rouges sur la comparaison RGB : ce verdict n'est pas contourné. Les PNG, états, rapports, superpositions, différences et journaux sont conservés dans chaque artefact séparé.

| Provenance | 0.2.470 | 0.2.471 |
|---|---|---|
| Commit source | `cdf6a9c553aec4a8949c237e37badfca9429a5f9` | `b579a4876718fca7732d9d41c8a14cfdebf950c5` |
| Commit HTML capturé | `ed30411d1c828c4e74658d0965c8cfd0b04ef901` | `f939a41111e40e031e4334e81a2b0e8eaa6b2620` |
| Arbre complet vérifié | `bd752439d34d96e0134e62ecfbd51e8939c07df7` | `1238f532a489038092cc000b1342d0e3b41e66b0` |
| Taille du HTML | 20 025 461 octets | 20 027 364 octets |
| SHA-256 du HTML | `0cfd6dfa12157730b259cbd60270b0ce86532be0dbbb67ba6b76bb4e3bf2c501` | `e91baefb8fc304e0846057789e7b6f78c2c4715c323816288fbb119f250efeac` |

Le banc utilise Chrome **158.0.8127.88**, WebGPU logiciel SwiftShader/Vulkan, une fenêtre sous Xvfb et le mouvement réduit. La définition **Native** est choisie par l'interface réelle : canvas et viewport sont vérifiés à 1672 × 941, DPR 1, avant et après les captures. Le rendu interne 1600 × 900 du run .469 n'est donc plus celui des runs .470/.471. La capture compose le vrai canvas avec les commandes DOM de la page.

## Départ et Pause désormais capturés

Le délai de 600 s concerne uniquement l'attente de la première entrée en course après Départ. La progression du chargement est relevée toutes les 10 s, en lecture seule. Les deux exécutions atteignent la course puis Pause ; la scène est stable pendant la capture et l'horloge repart lors de la reprise.

| Mesure du banc | 0.2.470 | 0.2.471 |
|---|---|---|
| Attente effective de l'écran course | 405,869 s | 259,641 s |
| Dont préchauffe du rendu consignée par le jeu | 371,619 s | 237,182 s |
| Durée totale du script de captures | 964,789 s | 632,306 s |

Ces durées décrivent les runners logiciels utilisés. Elles ne mesurent pas une performance matérielle et ne démontrent pas un gain de vitesse entre les candidats. L'attente à 240 s du run .469 est un résultat antérieur conservé ; elle ne décrit plus l'état des deux captures complètes.

## Écarts visuels réellement observés

L'examen porte sur les images complètes, sans exclure les éléments fonctionnels ou le décor.

- **Accueil** : silhouette et détails de la voiture, végétation, matière des panneaux et lumière restent très différents. Les arbres sont simples et ajourés ; le décor ne restitue pas la forêt dense et l'éclairage de la maquette.
- **Circuit** : l'île reste plate et peu détaillée, avec une route sombre et une végétation espacée. Elle n'a pas le relief rocheux ni la densité de la référence. La route représente le vrai tracé ; sa différence avec le dessin illustratif reste comptée. La famille et les voisins affichés viennent du catalogue réel.
- **Pilotage et Conditions** : les valeurs et commandes sont présentes, mais les grands supports restent plats et anguleux. Voiture, végétation, éclairage et matériaux ne correspondent pas aux maquettes.
- **Pause** : la vue montre une vraie course arrêtée dans son cockpit. La grille de départ, les tribunes et les véhicules diffèrent de la route forestière de référence. Les pneus ont encore une forme de tore avec peu de détails de flanc et de sculpture ; les mains et les supports sont simplifiés. La flèche de retour et l'état natif des pneus restent visibles.

La .470 a fourni les cadrages, réglages de définition, libellés et rubans corrigés. La .471 a corrigé l'ordre des rotations de l'île et des éléments Accueil/Circuit, dont le logo, le texte incliné, la famille et l'ordre des voisins. Les PNG Pilotage et Conditions sont **identiques à l'octet près** entre .470 et .471. La vue Pause diffère également, mais la course s'est arrêtée après un nombre différent de pas physiques ; ce changement ne prouve pas une retouche visuelle de Pause.

Pour .471, chacun des cinq écrans a encore plus de **99,997 % de pixels différents** de son original. L'erreur absolue RGB moyenne va de 35,58 à 46,66 niveaux sur 255. Ce constat confirme l'échec strict ; il ne constitue pas une note d'acceptation perceptuelle.

## Complément reçu : 0.2.472

Source `088591479f2612d98784ea5ffc513741f29d199c`, commit HTML `974c66276a6843c442d337dcbbab809e5ddc4349`, arbre complet `eb8a7532e17725ff65150493ec1f4cbe73dbfb30` exactement attendu. HTML : 20 031 110 octets ; SHA-256 `b88c5e3c9b58505fdf04946724e5ae62a5da6e860d298fa59c0d9ce444596a42`.

Les cinq images et 220 contrôles sont valides. Attente effective de course : 314,469 s, dont 285,624 s de chauffe du rendu ; script complet 13 min 18,895 s. Les diagnostics prouvent la palette locale `orSoir`, brume ×0,55 et densité 0,0033 dans les menus, puis une atmosphère de présentation nulle derrière Pause. Le crépuscule de course et les choix du joueur sont conservés.

Les pneus sont désormais en trois quarts et leurs bases rejoignent le support. Leur matière est moins laquée, mais trop sombre pour rendre les sculptures lisibles. Le fond est plus chaud et les couronnes lointaines plus fournies ; la lumière uniforme et les formes anguleuses restent très éloignées du concept. Erreurs RGB moyennes : Accueil 46,548403 ; Circuit 43,906476 ; Pilotage 35,796450 ; Conditions 44,998446 ; Pause 44,418055. Aucun gain global de fidélité n'est déduit de ces variations.

## Périmètre de l'implémentation capturée

- Trois modules distincts organisent géométrie procédurale, disposition des véritables commandes et scène FERRO. Le canvas rend les volumes ; le DOM conserve texte, saisie, focus et événements.
- Essai activé uniquement par `?menus=ferroview`. Le chargement normal n'enregistre aucune forme FerroView et ne crée aucun renderer supplémentaire.
- Cinq compositions : accueil/Solo, circuit, réglages Pilotage, conditions et pause/stratégie des pneus. Le format compact conserve les commandes mais n'est pas couvert par les cinq maquettes.
- Les 35 modules verrouillés de FERRO 0.3.57 restent inchangés ; les tracés et la physique p64 ne sont pas modifiés.
- Le choix du circuit représente la vraie ligne centrale XYZ avec une seule échelle métrique. Les altitudes ne sont pas amplifiées. La largeur routière et la taille des arbres sont cartographiques.
- Le terrain de l'île est interpolé depuis les altitudes du tracé ; il n'est pas une extraction du terrain réel de course. La miniature comporte au plus 96 arbres, avec les bouquets `high.loin` dans les candidats capturés. Le vrai bouton « Figer le tracé » commande cette miniature, et le mouvement réduit conserve une pose fixe.
- Saison, moment et météo suivent les choix résolus du jeu. Les images de référence ne sont jamais chargées par le runtime.

## Autres contrôles déjà exécutés

Les journaux des candidats capturés consignent la construction et la vérification du verrou FERRO, les 22 contrôles de navigation, les 14 contrôles du menu arcade, le contrôle du menu F1, les 15 contrôles ciblés de géométrie FerroView et les 7 autotests du comparateur. Ces résultats s'ajoutent aux 220 contrôles du vrai navigateur pour chaque run.

Les tests de géométrie utilisent un renderer de contrôle : seuls les PNG du navigateur prouvent que le moteur a produit les images examinées. Les autotests du comparateur utilisent des images synthétiques ; ils ne valent pas des captures du jeu. Aucun résultat de ce banc logiciel ne constitue une qualification Mac ou GPU matériel.

## Publication et suite

La publication autorisée reste limitée à la branche dédiée. Le premier job reconstruit le HTML depuis les sources, exige que `VERSION.json` et `SIZE.json` restent identiques, puis matérialise uniquement `dist/bitume.html` par un push sans force. La garde de tête refuse un déplacement concurrent ; le job de captures récupère ensuite le commit exact. Les arbres et empreintes ci-dessus ont été vérifiés. `main` reste à la base `21e3e50481e799e84599f2bf5437d5c00a25c5e9` lors du contrôle du 13 décembre ; les cinq références et leur manifeste sont inchangés.

**0.2.473 est reçu et reste régressif.** Son commit assemblé est `b4ff328d84b8247e4887fdb7d8fb416e129cabfa`, arbre `dce23b9aedc0bdb3b4dd5ddbd414e7c0383ad019` ; HTML 20 043 525 octets, SHA-256 `84f56c0d7f938c20740f70dae41625c8ac523d6b9b1596fa3d4675010195dc74`. Erreurs RGB moyennes : 47,382172 / 43,997175 / 38,874829 / 55,617211 / 44,124167 ; quatre augmentent depuis .472. La session Pause et l'atmosphère sont identiques. Aucun PNG n'est retouché.

Le code natif de préparation remplace le premier `span` par le numéro d'étape. L'enveloppe .473 utilisait aussi un `span` et perdait ainsi trois intitulés. La .474 utilise une enveloppe non-span en conservant les vraies puces ; ses huit contrôles de numéro/intitulé passent dans le navigateur. Le liseré émissif est maintenant entièrement derrière le dos opaque, sans changer les formes ni les couleurs. La correction des deux défauts est confirmée sur les cinq nouveaux PNG. La réception détaillée et la suite sont dans [REPRISE.md](REPRISE.md).
