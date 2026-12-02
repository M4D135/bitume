# Feu, changement de roues et dégagement du box

HTML livré 0.2.405 `e523253ab121d18870789fd8441fdec5130cc8451c08c7269c2c58017a91d6f9`. Les onze images proviennent du jeu sous Chrome WebGL2 à 1440 × 900. Le chronomètre de séance avance par pas PhysX de 1/120 s. Les images du stand ont une caméra fixe et une horloge de rendu pilotée.

La répétition sur la 0.2.405 retrouve toutes les positions, mesures et consignes de la 0.2.404 sur les trois scènes. Les photos de ce dossier sont celles du HTML 0.2.405. [Comparaison des deux séries](controles/comparaison-404-405.json)

## F1 aux Lacets de l’Aiglière

La monoplace part immobile au repère du box et demande des pneus pluie. Le jeu effectue le service. Le pilote maintient le frein après le feu vert, puis accélère. Les poses détaillées, les phases, les signaux du feu de sortie et les objets effectivement dessinés figurent dans le [relevé F1](f1/rapport.json).

| Temps de séance | Observation |
| --- | --- |
| 9,39 s | Les quatre pistolets et les quatre roues neuves et usées sont dessinés pendant l’échange. Les gants des desserreurs se trouvent à 9,0 cm du centre de leur pistolet. Les gants des porteurs se trouvent à 21,7–25,8 cm du centre de la roue usée tenue. Le HUD affiche « Changement des roues · 8,6 s ». [Image de l’échange](f1/01-echange.jpg) |
| 19,22 s | Au vert, la monoplace reste immobile et les techniciens attendent hors du couloir. [Image du feu vert](f1/02-vert-immobile.jpg) |
| 21,60 s | La F1 a dépassé le repère du garage de 17,63 m à 39,1 km/h. Les membres de l’équipe ont commencé leur retour. [Image du départ](f1/03-voiture-partie.jpg) |

Les distances du tableau vont du centre du gant au centre de l’objet tenu. Le contrôle complémentaire des volumes, à chaque pas de 1/120 s, se trouve dans `verifications/degagement-equipe-stands.test.mjs`.

## 205 en feu

À 75,3 km/h sur la piste, la voiture affiche « Rentrez au stand pour réparer ». Son moteur conserve 69,2 % d’intégrité. Une seconde mise en situation commence avec la 205 au repère du box afin de filmer les gestes en gros plan. La consigne « Extinction du moteur » apparaît pendant la projection de poudre. Pour les deux extincteurs, le centre de la bouffée la plus proche passe respectivement à 0,37 m et 0,30 m du foyer avant. La vue témoin conservée dans `avant/` montre l’ancienne orientation vers l’arrière. [Alerte sur piste](205/00-alerte-piste.jpg) · [Extincteurs sur le capot](205/00-extincteurs-205.jpg) · [Relevé de la 205](205/rapport.json)

Le [rapport des Longues Ombres](longues-ombres/rapport.json) rejoue le service et le départ sur le circuit composé `forets-du-pacifique`, dont le chargement échouait dans une version intermédiaire de la forêt.

Une relecture avec Antigravity sur le Mac a fait préciser le cas de la marche arrière. Le contrôle immobilise la voiture 12 secondes au vert, essaie un recul de 5 puis 10 mètres, et la ramène vers son box pendant le retour des techniciens. [Test de dégagement du box](../../../../../verifications/degagement-equipe-stands.test.mjs).

## Conduite et classement

Avec de vrais corps PhysX au Val-Brûlé, une IA en feu sur pneus neufs engage son dernier arrêt. Le garage se trouve après la ligne. L’IA franchit celle-ci à 40,19 s, entre dans la voie à 45,29 s et se classe après réparation à 65,79 s. Aucun forçage de pose, de vitesse ou de rotation ne soutient sa manœuvre. Une IA saine se classe à la ligne. Si le délai global de course expire avant l’accès au garage, une IA qui a déjà franchi la ligne garde son classement et les dégâts présents. [Relevé des 17 essais PhysX](controles/stands-physx.json) · [Échec reproduit avant correction](controles/dernier-tour-avant.log)

Le témoin p61 provient du commit `f6b2d9aba5ef416c84086684128fa74ce7a2fc7c`. Deux exécutions indépendantes ont reproduit les 54 empreintes, puis leur archive a été rejouée sur l’arbre assemblé. La fixture p60 garde l’empreinte `0efec050985efd9af34f77b9cd22ca67dc74391e466fcbb00ab9b2f42895e772`. [Génération](controles/p61-generation.log) · [Comparaison indépendante](controles/p61-integration.log) · [Contrôles du feu](controles/feu-moteur.log)

## Reproduction des images

Avec Playwright et Chromium disponibles, depuis la racine du dépôt. `BITUME_CHROMIUM` peut indiquer l’exécutable de Chrome et `CODEX_PRIMARY_RUNTIME_NODE_MODULES` le répertoire contenant Playwright.

```sh
node tools/qualification/filmer-stand.mjs dist/bitume.html /tmp/bitume-atelier-f1
node tools/qualification/filmer-stand.mjs dist/bitume.html /tmp/bitume-atelier-205 205-feu
node tools/qualification/filmer-stand.mjs dist/bitume.html /tmp/bitume-atelier-foret f1 forets-du-pacifique
node verifications/degagement-equipe-stands.test.mjs
node verifications/physx-stands.test.mjs
node verifications/feu-moteur.test.mjs
node verifications/determinisme-simulation.test.mjs
```
