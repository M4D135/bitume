# Idées reprises de LibreCorsa (28/11/2026)

Demande de David, 28/11 : « go piller vampiriser toutes les bonnes idees et features ! » puis « depart lancé pour
course illimité c sympa par ex / prend le max ce bonnes idées de ce projet ».

Source : https://github.com/librecorsa/librecorsa (TypeScript et three.js, licence **AGPL-3.0**).

## Règle

On reprend des **idées**, jamais du code, des modèles, des sons ou des textures. Chaque idée est réécrite dans
BITUME, avec nos modules, nos constantes et nos tests. Copier un fichier ou un extrait de LibreCorsa ferait passer
BITUME sous AGPL : c'est exclu.

## Ce que BITUME a déjà

- Météo à phases (clair, couvert, pluie, orage avec éclairs) et météo réelle par Open-Meteo.
- Quatre forces de pluie (fine, modérée, forte, très forte), gouttes sur la visière.
- Piste mouillée qui s'imbibe et sèche (`meteo.js`, `integrerMouille`), traces de pneus.
- Fantôme du meilleur tour.
- Caméra cockpit vivante (forces G, coup de rapport, vibrations), secousses réglables.
- Réalisateur de démo (plans, cadres, bascules de la Route sans fin).
- Championnat avec podium, stratégie des stands.

## Lots proposés, par ordre

| Lot | Idée | Dans BITUME |
|---|---|---|
| L1 | **Départ lancé** : tour de formation à vitesse bridée, barre d'allure, 3-2-1 puis vert à la ligne | Route sans fin d'abord, circuits ensuite en option (arrêté ou lancé) |
| L2 | **Caméra de poursuite vivante** : ressort sur la distance à l'accélération et au freinage, roulis en virage, cap qui suit la glisse, champ qui s'ouvre avec la vitesse, à-coups (bosses, vibreurs, réceptions, rapports, chocs) | Demande de David du 28/11 ; réglée par `reglages.secousses`, nulle si le système réduit les animations |
| L3 | **Météo** : flaques qui se forment et se vident, trajectoire qui sèche d'abord, gerbes éclairées derrière les voitures, phase de séchage après l'averse | Avec les trois niveaux de pluie, le déluge et la grêle demandés le 28/11 |
| L4 | **Piste vivante** : la trajectoire se gomme au fil de la séance, gommes mortes hors trajectoire | Adhérence par zone, traces existantes |
| L5 | **Drapeaux** : jaune (accident devant), bleu (voiture à prendre un tour), voiture de sécurité virtuelle, tour de décélération, podium | Phases de course de `course.js` |
| L6 | **Tableau de bord** : écart en direct sur le meilleur tour, écarts aux secteurs, radar de proximité, palettes pour daltoniens, placement des blocs | HUD existant |
| L7 | **Revoir** : ralenti instantané avec caméras TV et libre, retour arrière de quelques secondes, vue d'analyse de la télémétrie | Course déterministe à pas fixe : un enregistrement des commandes suffit |
| L8 | **Défis** : épreuve de la semaine (graine tirée de la semaine), échelles de carrière, fiche du pilote (statistiques) | Graines déjà déterministes |
| L9 | **Commandes** : volant par inclinaison du téléphone ; gâchettes adaptatives seulement si le navigateur les offre | Manette et vibrations existantes |
| L10 | **Physique** : vibreurs bombés et ondulés, contact du pneu en plusieurs points | Vibreurs existants |
| L11 | **Niveaux de réalisme** : arcade, sport, simulation (aides, usure, dégâts) | Réglage d'aide existant |

## Laissé de côté

- Conversion de voitures ou de circuits d'autres jeux (droits des modèles).
- Annonceur vocal par synthèse.
- Télémétrie UDP, réalité virtuelle et triple écran.
- Comptes en ligne.

## Ordre de travail du 28/11 au soir

1. L1 : départ lancé de la Route sans fin.
2. L2 : caméra de poursuite vivante.
3. L3 avec la demande météo de David : trois niveaux de pluie dont un déchaîné, grêle visible en l'air et au sol
   qui fond en eau, liée au climat, au jour et à la nuit, aux saisons, à la végétation et à la faune.
