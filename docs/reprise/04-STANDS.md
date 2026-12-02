# Lot 4 : santé de la voiture et arrêts aux stands

## 2 décembre 2026 · Techniciens et véhicule en feu

La version livrée en 0.2.405 sépare la durée de l’échange des quatre pneus de celle des réparations et du plein. Le desserreur recule avec sa douille pour laisser le porteur retirer la roue dans l’axe. L’ancien pneu est rangé à l’écart du neuf. Une fois la voie libre, les mécaniciens attendent sur le côté. Le retour au garage commence quand la voiture a parcouru huit mètres depuis l’arrêt.

Un incendie pris sur piste gagne même au ralenti et à l’arrêt. La voiture perd de la puissance ; le service complet au box rétablit l’intégrité du moteur. Sur circuit, un quart de la puissance reste disponible pour rentrer. En Route sans fin, le brasier peut entraîner la perte du véhicule. Les pompiers visent le capot de la 205 ou le moteur arrière de la F1. [Réception du stand](rapports/nature-stands-0.2.405/RECEPTION.md).

Statut : **terminé** le 17 novembre 2026 (client 0.2.24). Rapport complet : `rapports/LOT4-2026-11-17.md`.

Retenu : la santé vient de `B.degats.sante` (adhérence, traînée, roues, caisse) — pas d'un compteur d'affichage ; la
voie des stands est calculée avec le tracé (`c.stands`) le long du bord droit de la ligne droite, sous le bâtiment déjà
dessiné par `decor.js`, et prise sur la chaussée pour qu'on y entre sans franchir de glissière ; le service ne se rend
qu'à l'arrêt dans le garage, pour la durée chiffrée d'après l'état constaté ; la réparation complète n'existe qu'ici ;
entrer aux stands invalide le tour ; les rivaux n'utilisent pas les stands ; rien ne se décrète pour une voiture
distante. `verifications/stands.test.mjs` tient les 18 contrôles, et `tools/banc-navigateur.mjs --mode stand` joue le
parcours manuel dans le navigateur.

Ouvert : la voie n'est pas encore **peinte** (bande de chaussée, ligne de garage, panneau) — à juger sur le Mac ; le
service ne change pas les pneus, la fiche le subordonnant au raccordement du choix des pneus existant.

## Objectif

Une jauge de santé compréhensible et des stands réellement utilisables pour réparer, en reprenant les mécanismes pertinents du projet original de l'utilisateur `M4D135/vroom-unreal`, sans copier de ressources tierces.

## Sources et référence déjà lue

BITUME : `src/degats.js`, `src/course.js`, `src/circuit.js`, `src/decor.js`, `src/jeu.js`, `src/index.html`, `src/style.css`, `src/reseau.js`.

Vroom Unreal : `Source/Vroom/Public/VroomDamageModel.h`, blob `d63d47c8383db954a8edd72f5046aaada9ec75ba`. Le modèle distingue avant/arrière/gauche/droite, les effets sur adhérence, traînée et biais de direction, la récupération d'urgence partielle et la réparation complète. Lire aussi les portions pertinentes des règles de course et de `VroomCar.cpp` avant d'affirmer que les stands sont reproduits.

## Travail

Afficher santé et avaries sans surcharger le cockpit. Deux joueurs : état propre à chacun. Ne pas confondre santé persistante et flash rouge d'un impact. La jauge doit provenir du même état que les pénalités et la réparation, sans simulation parallèle uniquement destinée au HUD.

Créer une entrée et une sortie de stands accessibles, une zone d'arrêt et une progression de service lisible. Entrée depuis la piste sans traverser une glissière ; vitesse et immobilisation vérifiées ; départ et annulation définis. Pas de réparation complète à distance, en roulant devant le garage ou par simple replacement après crash.

Réparation complète, durée liée au service et remise en état graphique cohérente avec les pièces perdues. Ajouter les pneus seulement si le circuit de service et le choix des pneus existant sont correctement raccordés. Les IA doivent pouvoir utiliser le service ou disposer d'une règle explicitement documentée, pas d'une réparation secrète sans coût.

En ligne : état de santé/service transmis selon l'autorité du jeu, pas confiance aveugle dans un message distant. Examiner les paquets et la compatibilité avant modification ; les inconnus ne doivent pas pouvoir réparer une autre voiture.

## Acceptation

Tests des dommages persistants, récupération partielle, entrée/sortie, interruption/reprise, réparation complète et pénalités. Tester en solo, à deux et en ligne avec indices locaux différents ; définir et vérifier la règle chrono et fantôme. Aucun joueur enfermé dans les stands, aucune sortie donnant un tour gratuit.

## Livraison

Jauge, service, commandes et documentation concise en français ; tests et parcours manuel. Préserver la miniature de carte, les rétroviseurs et l'accès aux commandes sur mobile.
