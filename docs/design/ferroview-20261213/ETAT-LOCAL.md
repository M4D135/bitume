# FerroView — état local et qualification en attente

Date : 13 décembre 2026. Branche : `agent/ferroview-menus-20261213`. Base : `21e3e50481e799e84599f2bf5437d5c00a25c5e9`.

## Critère de réception

La demande est une reproduction des cinq maquettes approuvées au pixel près. Le contrôle conserve la totalité de chaque image à **1672 × 941, DPR 1, RGB sans tolérance**. Il ne redimensionne pas, ne masque pas le décor et ne remplace pas les références. Toute différence reste un échec de ce critère.

**Aucune capture des nouveaux menus n'a encore été obtenue. Aucun écran n'est déclaré identique.** Les PNG de `references/` sont les originaux approuvés, jamais des captures de la branche ni des ressources du jeu.

## Implémentation préparée

- Trois modules distincts : géométrie procédurale, disposition des véritables commandes, scène FERRO. Le canvas du jeu rend les volumes ; le DOM conserve texte, saisie, focus et événements.
- Essai activé uniquement par `?menus=ferroview`. Le chargement normal n'enregistre aucune forme FerroView et ne crée aucun renderer supplémentaire.
- Cinq compositions : accueil/Solo, circuit, réglages Pilotage, conditions et pause/stratégie des pneus.
- Référence de composition à 1672 × 941 ; format compact conservant les commandes existantes. Le format compact n'est pas couvert par les cinq maquettes.
- Les nouveaux volumes utilisent le registre existant de FERRO. Les 35 modules verrouillés du moteur restent inchangés ; les tracés et la physique p64 ne sont pas modifiés.
- Le choix du circuit représente les vrais XYZ du catalogue avec une seule échelle métrique. Son tracé peut donc différer du dessin illustratif de la maquette ; cette différence sera comptée.
- Le vrai bouton « Figer le tracé » commande la miniature 3D ; son ancienne passe 2D est suspendue lorsqu'elle est remplacée. Le mouvement réduit conserve une pose fixe. Saison, moment et météo suivent les choix déjà résolus du jeu.

La miniature de circuit contient actuellement la chaussée, les bordures et un socle suivant le tracé. **L'île de terrain détaillée et boisée de la maquette n'est pas encore reproduite.** Les compositions, la typographie et la lumière ont été transcrites dans le code ; leur conformité nécessite les captures. Cette première branche reste une base de travail pour cette comparaison, pas une livraison visuelle acceptée.

## Contrôles exécutés localement

| Contrôle | Résultat constaté | Portée |
|---|---|---|
| `python3 construire.py` | Construction réussie, verrou FERRO vérifié | Assemblage du HTML et conformité des modules verrouillés |
| `node verifications/navigation-menu.test.mjs` | 22 contrôles réussis | Logique de navigation existante, pas une interaction dans un vrai navigateur |
| `node verifications/menu-arcade.test.mjs` | 14 contrôles réussis | Tracés, cadrage et comportement du composant existant |
| `node verifications/menu-sans-voiture.test.mjs` | Réussi | Conservation du menu F1 |
| `node verifications/ferroview-geometrie.test.mjs` | 12 contrôles réussis | Géométrie, projection, activation, conditions, commande Figer et cycle de rendu simulé |
| `python3 tools/qualification/ferroview-comparer.py --self-test` | 7 contrôles réussis | Comparateur uniquement : une différence d'un canal d'un seul pixel est refusée |
| Captures du vrai runtime FerroView | **Non exécutées avec succès** | Aucun verdict de fidélité ni de rendu matériel |

Les tests de géométrie utilisent un renderer de contrôle. Ils ne prouvent pas que les shaders ont produit une image, ni que le résultat correspond aux maquettes. Les autotests du comparateur utilisent des copies synthétiques clairement identifiées, jamais présentées comme captures du jeu.

## Blocage constaté

Le lanceur `/usr/bin/chromium` est présent, mais son exécutable `/usr/lib/chromium/chromium` manque. Le téléchargement officiel du navigateur Playwright a été refusé en HTTP 403. Le préflight disponible concerne l'HTML antérieur à ces menus et a échoué avant toute capture ; il n'est pas une validation de cette branche.

Le workflow `.github/workflows/qualification-ferroview.yml` est préparé pour une exécution sur la branche de test. Il construit le HTML, vérifie sa reproductibilité, utilise Chrome avec WebGPU logiciel et parcourt les vraies commandes des cinq états. Il conserve les images brutes, les erreurs, les informations du backend, les superpositions, les différences et les rapports même si la comparaison échoue. Un succès sur ce backend ne constitue pas une qualification Mac ou GPU matériel.

Une première tentative de publication de la branche avait été rejetée par la validation automatique faute d'accord explicite. David a ensuite autorisé la publication de la branche de test et de ses cinq références, puis rappelé que Claude Code travaille simultanément sur le dépôt. La publication reste donc limitée à cette branche dédiée, sans fusion ni modification des autres branches.

Le terminal n'a pas d'identifiants GitHub ; la connexion GitHub disponible confirme les droits d'écriture. Son transport limite les requêtes à 16 Mio, alors que le HTML assemblé dépasse 20 Mo. Les sources et références sont transférées avec vérification des SHA Git. Le premier job de CI reconstruit le HTML depuis ces sources, exige que `VERSION.json` et `SIZE.json` restent identiques, puis matérialise uniquement `dist/bitume.html` sur la branche de test par un push sans force. Un déplacement concurrent de la branche provoque un échec. Le job de captures, en lecture seule, récupère ensuite ce commit exact. L'empreinte attendue du HTML reste celle de la construction locale approuvée.

**À la rédaction de cet état, la publication est en préparation et le workflow n'a pas encore tourné.**

## Étape suivante

Lancer les captures sur la branche autorisée, examiner les cinq images et les différences, corriger les écarts observables, conserver le verdict strict. Ne pas promouvoir l'essai ni annoncer une correspondance au pixel tant que les preuves ne la démontrent pas.
