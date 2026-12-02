# BITUME 0.2.405 · Nature en course, service des roues et incendie

Le travail part de `5d20464` sur main, version 0.2.402. La 0.2.403 (`b6b9ea7`) améliore le feuillu et la couleur des chemins. Le feu persistant et la stratégie du dernier tour ancrent la physique p61 dans `f6b2d9a`. La candidate 0.2.404 (`db1dfd0`) rassemble les populations et le stand ; la 0.2.405 (`dae62a1`) assure une réserve d'insectes aux changements d'habitat de la Route sans fin. FERRO reste en 0.3.51 et la 205 en 205-g2. [Premier lot, traversées des Cimes et comparaison du modèle](../feuillu-0.2.403/RECEPTION.md).

## Ce que l’on rencontre sur les dix circuits

Comptage du catalogue en été, décor enrichi, qualité Fine à l’identique. Un arbre inclut un sujet adulte ou une jeune tige enracinée. Une fougère, un brouteur, une feuille de prairie ou un insecte sont comptés dans leur habitat, une seule fois indépendamment des caméras. La Route sans fin est contrôlée séparément.

| Population | 0.2.402 | 0.2.405 |
|---|---:|---:|
| Arbres, adultes et jeunes | 77 334 | 15 753 366 |
| Brins de prairie | 31 778 810 | 3 209 659 810 |
| Fougères | 287 | 28 987 |
| Fleurs | 443 | 44 743 |
| Taillis | 1 317 | 133 017 |
| Vertébrés | 2 545 | 263 183 |
| Insectes | 13 595 | 1 359 500 |

La plus petite augmentation d’arbres parmi les 44 comparaisons de profils, circuits et fenêtre est ×106,5. En Fine, la Route des Cimes atteint ×119,5 ; Marseille atteint ×509,1. Le Grand Huit passe de 2 003 à 480 339 arbres. En Léger, Marseille et Larche conservent leurs surfaces dépourvues d’herbe. Sur les circuits fixes apparaissent 8 683 brouteurs et 251 955 oiseaux coloniaux supplémentaires. Les troupeaux respectent les pâturages. [Comptes par circuit, profil et fenêtre](peuplements/METHODE.md) · [Faune et captures en conduite](faune/RECEPTION.md).

## Travail du moteur par vue

Les parcelles forestières gardent une graine et douze nombres de pose et de couleur. Le moteur partage leurs maillages. Chaque parcelle porte 5 dominants et 123 jeunes sujets. La caméra choisit le détail proche ou les dominants lointains. Le miroir peut ouvrir un lot qui se trouve derrière la voiture. La liste de silhouettes, le sol praticable et les solides de collision ont des usages distincts. La réparation du tirage des rochers décoratifs de montagne maintient les parcelles communes en place sur les changements de fenêtre.

Les cent sous-parcelles supplémentaires de la prairie suivent la géométrie des triangles du terrain, y compris les pentes et les cisaillements. Le jeu sélectionne les secteurs utiles à chaque caméra dans un index spatial. La qualité et la distance plafonnent les brins détaillés. Les touffes basses passent par les lots statiques de FERRO dont l’ombre est désactivée. Les arbres et les bâtiments gardent leur ombre. Les fermetures de champ du cockpit et des miroirs sont testées séparément. La faune filtre ses habitats visibles avant d’articuler les animaux. Les bandes éloignées partagent leur géométrie. [Contrôle des ombres dans le moteur](peuplements/PRAIRIE-OMBRES.json).

| Grand Huit, 1 280 × 800 | Triangles 402 | Triangles 405 | Appels 402 → 405 |
|---|---:|---:|---:|
| Feuillu à 7 m | 3 271 585 | 3 683 828 | 823 → 955 |
| Feuillu à 20,76 m | 4 401 670 | 4 580 724 | 988 → 1 124 |
| Cockpit F1 | 5 089 242 | 5 100 136 | 1 250 → 1 401 |

Les trois caméras, le véhicule, la graine et l’éclairage sont repris de la 0.2.402. Les triangles incluent les passes de rendu. L’horloge commandée rend les cadrages reproductibles. [Feuillage](feuillu-detail.jpg) · [Ensemble](feuillu-ensemble.jpg) · [Cockpit](feuillu-cockpit.jpg) · [Données de capture](captures-arbres.json). Sur le M5, huit passages entrelacés comparent directement les deux HTML. Avec rétros, le p95 entre images passe de 25,2–26,9 ms en 402 à 26,4–28,4 ms en 405, et la pointe de 32,0 à 51,5 ms. Sans rétros, les plages se recouvrent (18,4–24,1 contre 22,1–23,4 ms). Le profil V8 montre environ 0,016 ms par image pour le masque de prairie sur le trajet mesuré. Les résultats varient selon la charge du Mac. [Temps CPU, GPU, intervalles, pointes et dispersion sur M5](performances/RECEPTION.md).

## Les voitures et le stand

Le train neuf attend hors de l’axe du pneu déposé. Le desserreur dégage la douille et fait un pas de côté ; le porteur sort d’abord la roue dans l’axe, puis la range à l’écart. La séquence des pneus et des crics tient en sept secondes au plus. Le carburant, l’extinction et les réparations peuvent prolonger l’arrêt. À la fin du service, les techniciens attendent sur le côté aussi longtemps que le conducteur reste au vert. Ils retournent au garage après plus de huit mètres parcourus vers l’avant. Un conducteur qui recule vers le box pendant leur retour leur fait regagner le côté.

Une voiture qui brûle continue de se dégrader à l’arrêt et en roue libre. Lever le pied ralentit le feu. Sur circuit, un quart de la puissance reste disponible pour rentrer au stand ; la consigne est visible sur le tableau de bord. La poudre éteint les flammes. L’intégrité du moteur revient au terme du service. Sur Route sans fin, le brasier peut entraîner la perte de la voiture. En réseau, l’état du moteur suit l’autorité du véhicule. Les pompiers visent le capot de la 205 et le moteur arrière de la F1. Une IA en feu se dirige au box même sur pneus neufs et même si l’entrée se trouve après la ligne du dernier tour. [Échange, immobilisation au vert, départ et extinction](atelier/RECEPTION.md).

## Essais écartés et limites

- Des formes pleines donnaient à certaines couronnes lointaines un aspect polygonal. Le modèle retenu échantillonne les véritables limbes procéduraux de l’essence.
- La première version des jeunes brins traversait plusieurs cellules de sélection par triangle et projetait de grands traits depuis l’herbe. Les sommets d’une lame partagent maintenant la même cellule. Les lots de prairie écartent leur géométrie de la passe d’ombre. Certaines poches montrent encore le contour de leur triangle d’implantation.
- Un premier modèle du stand séparait la roue neuve de l’ancienne, mais laissait le porteur et le desserreur empiéter sur le pneu. Les tests au 1/120 s contrôlent les deux roues, les outils, les torses, les bottes et les jambes sur F1 et 205. Les stations d’attente et les mouvements latéraux ont été corrigés.
- Les fenêtres de la Route sans fin ont révélé un rocher décoratif déplacé selon les tirages de la fenêtre précédente et deux populations d’insectes à ×99,80 et ×99,81. Les tests de raccords comparent maintenant les poses et les couleurs. Une bande supplémentaire de 99 insectes par habitat actif des fenêtres garantit une marge sur l’échantillon contrôlé.
- Les premières mesures matérielles avec rétros ont montré des pointes et un p95 plus élevé. La même candidate chronométrée entre deux passages témoins donne des résultats plus proches. Les séries initiales, les comparaisons entrelacées et les conditions accompagnent les chiffres. Le coût en appels augmente ; la population se multiplie beaucoup plus fortement que le travail par image.
- La première qualification de la 0.2.404 a échoué sur un double de météo dépourvu du nouveau masque de prairie et sur un démarrage WebGPU interrompu à la limite du job. Val-Brûlé a aussi pris 150,1 ms pour un budget de 150 ms. Le double fournit désormais l’état attendu. Le banc de démarrage consigne les étapes de Chrome, du menu, de la simulation et du GPU. [Journaux de la tentative](essais/).

- Sur main, deux constructions à froid ont pris 152 et 154 ms au premier passage. La même candidate avait validé ces tests sur sa branche. Le lot en échec et son bilan ont été repris au même commit, avec le budget d’origine de 150 ms. [Mesures et premier passage de main](essais/REPRISE.md).

## Reproduire et reprendre

Construire avec `python3 construire.py`. Le jeu livré tient dans `dist/bitume.html`. La qualification dénombre les suites Node de `verifications/*.test.mjs`, exécute les huit contrôles Python de `verifications/visiere-png.test.py` et démarre depuis le menu Solo dans Chrome WebGPU. Les fixtures p60 et antérieures restent archivées ; la référence indépendante p61 retrouve les 54 empreintes. [Empreintes, tests, commits et SHA-256](QUALIFICATION.json) · [Reçu GitHub](GITHUB.json) · [290 journaux du commit](journaux-github.tar.gz) · [Qualification sur main](https://github.com/M4D135/bitume/actions/runs/46867919927).

Pour les mesures, utiliser depuis la racine les outils de `tools/qualification/` : `compter-forets.mjs`, `compter-faune.mjs`, `capturer-saut-terre-arbres.mjs`, `capturer-colonies.mjs`, `filmer-stand.mjs` et `chronometrer-grand-huit.py`. Les fiches spécialisées précisent les arguments et les conditions. La prochaine étape est de visualiser le vent des branches et de comparer le lointain sur le quai de Marseille, avec une mesure de temps par vue sur un deuxième GPU.
