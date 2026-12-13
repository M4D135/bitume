# Réception du prototype FerroView — 13 décembre 2026

## Verdict

Le candidat **0.2.474** est publié sur `agent/ferroview-menus-20261213`.
Ses **cinq captures réelles et 228 contrôles automatiques sont reçus et
valides**. L'inspection des cinq PNG confirme la correction des intitulés
effacés et des tranches lumineuses de .473. **Les cinq images restent
différentes des références ; aucune réception au pixel près n'est acquise.**
Le run reste en échec à l'étape de comparaison stricte, avec `different_rgb`.

Le prototype s'active par `?menus=ferroview`. Il reste isolé du travail de
Claude et des candidats du moteur. Aucune fusion ni mise en production n'est
faite dans ce lot. Le critère visuel strict reste bloquant.

## Ce qui est implémenté

| Partie | Comportement du prototype |
|---|---|
| Accueil | Rubans Solo, Multijoueur et Réglages en géométrie FERRO ; branche Solo et onglets raccordés ; voiture procédurale du jeu dans une scène de présentation. |
| Circuit | Île procédurale, vrai tracé et vraies altitudes avec échelle XYZ commune ; rotation et arrêt ; noms voisins issus du véritable ordre de navigation. |
| Pilotage | Options natives, trois curseurs, aperçu du modèle du jeu, supports et poignées en volume. |
| Conditions | Saison, moment et météo réels du jeu, sources Manuel/Aléatoire/Réel et intensité de pluie ; l'état choisi alimente la présentation. |
| Pause | Vraie course immobilisée, stratégie native de prochain arrêt, quatre pneus issus des formes du jeu et reprise de la simulation. |

Les formes sont calculées par le code. Les références PNG ne sont jamais
chargées dans la page. Les commandes DOM et leurs gestionnaires natifs sont
conservés ; leurs contours de pointage suivent ceux des volumes. Le format
compact restitue les libellés et la présentation native.

La carte de circuit est une représentation : son terrain de présentation
est interpolé autour du vrai tracé. La largeur cartographique de la route et
la taille des arbres sont explicites. Ce n'est pas une extraction du terrain
complet du jeu, ni une reconstruction du relief illustratif de la maquette.

Les rubans ont une face bombée, un biseau et une tranche, à 950 triangles par
forme. Avec le liseré, leurs deux instances représentent 1 900 triangles par
panneau. Les 80 réserves de sommets occupent 5 472 000 octets hors indices.
L'épaisseur de présentation vaut 28 pixels pour les rubans et 12 pour les
autres panneaux. Aucun gain de performance matérielle n'est déduit de ces
budgets.

## Pourquoi la .473 a été corrigée

La relecture des cinq PNG a découvert deux défauts malgré les 220 contrôles
automatiques réussis. Les preuves de cette version restent conservées dans
le [run 49149893514](https://github.com/M4D135/bitume/actions/runs/49149893514).

1. **Intitulés effacés.** Le jeu renumérote le premier `span` des onglets.
   L'enveloppe ajoutée pour incliner leur texte était devenue ce premier
   élément, ce qui supprimait Conditions, Garage et pilotes et Départ. La
   .474 utilise une enveloppe non-span et garde la vraie puce native. Le banc
   vérifie désormais les quatre numéros et intitulés à Circuit et Conditions.
2. **Tranches lumineuses.** La copie émissive agrandie passait devant une
   partie de la tranche opaque. La .474 place toute cette copie derrière le
   dos du panneau et recalcule l'écartement entre couches. Formes, couleurs,
   émissions et épaisseurs sont conservées ; aucun triangle, instance ou
   upload n'est ajouté par ce correctif.

Les contrôles géométriques couvrent les six couches et chaque survol, les
champs 35°, 70° et 93°, le plan proche et le support des pneus. Les marges
minimales demandées sont de 0,5 mm en Pause et 5 mm dans les menus. Le cache
reste stable au survol. Le contrôle de texte reproduit l'ancien défaut puis
vérifie la renumérotation normale/sans-fin et les transitions large/compact.

## Provenance du candidat 0.2.474

| Élément | Valeur |
|---|---|
| Base isolée | `21e3e50481e799e84599f2bf5437d5c00a25c5e9` |
| Source publiée | `10a7669780f0ccb9771315f765b9171a8019d355` |
| Commit assemblé | `750afea572241ceba430617966ebffcd27b7c391` |
| Arbre complet préparé | `002eb70047bfee1d83140196c3d04396b5ffd6aa` |
| Exécution | [49152725673](https://github.com/M4D135/bitume/actions/runs/49152725673) |
| Artefact | `16692734349` ; archive brute 26 044 856 octets |
| HTML | 20 043 875 octets ; 5 453 544 compressés |
| SHA-256 du HTML | `59153afd4c361d6e0a30f75ed1e3e48dfbe6244518f1509139d4a4d29ba73768` |
| Moteur | FERRO 0.3.57 ; 35 modules du verrou vérifiés |
| Physique | p64, conservée |

Le workflow reconstruit seulement le HTML manquant au transfert et capture
le commit assemblé immuable. Deux contrôles de tête et un push sans force
empêchent de publier par-dessus un déplacement concurrent de la branche.

Contrôles locaux réussis : navigation 22/22, menu arcade 14/14, conservation
du menu monoplace, FerroView 15/15, comparateur 7/7, syntaxes et diff. Ces
contrôles ciblés ne valent ni suite complète de tout le jeu, ni réception
graphique ou matérielle.

## Réception des images

Les **228/228 contrôles** comprennent les huit nouvelles vérifications de
numéro et d'intitulé : 01 Circuit, 02 Conditions, 03 Garage et pilotes et
04 Départ dans les deux pages. Les cinq captures sont valides. Aucune erreur
de page ou de capture, ni perte du périphérique GPU, n'est rapportée. La
Pause reste immobile pendant le contrôle et la simulation reprend par le
vrai bouton. Le script dure 12 min 51,274 s ; l'attente de course vaut
307,916 s, dont 279,583 s de chauffe du rendu.

| Vue | Erreur RGB moyenne .473 | Erreur RGB moyenne .474 | Verdict strict .474 |
|---|---:|---:|---|
| Accueil | 47,382172 | 46,251654 | Différente |
| Circuit | 43,997175 | 43,731757 | Différente |
| Pilotage | 38,874829 | 36,487379 | Différente |
| Conditions | 55,617211 | 44,952142 | Différente |
| Pause | 44,124167 | 43,638350 | Différente |

Les cinq écarts moyens baissent par rapport au candidat régressif .473.
Cela ne constitue ni une note de fidélité ni une acceptation. L'inspection
confirme surtout le retour des intitulés et la disparition des grandes
bandes blanches saturées. Les arcs et textes inclinés sont conservés ;
aucun nouveau texte manquant, rogné ou superposé n'est constaté sur ces cinq
images. Des liserés lumineux, des volumes massifs et le focus rectangulaire
d'Accueil restent visibles.

Les preuves antérieures sont détaillées dans [ETAT-LOCAL.md](ETAT-LOCAL.md)
et [REPRISE.md](REPRISE.md). Chaque dossier conserve ses propres PNG et son
HTML identifié ; aucune image ancienne ne qualifie le nouveau candidat.

Le protocole utilise un viewport et un canvas **1672 × 941, DPR 1, définition
Native**. Les options sont choisies par les commandes réelles du jeu. Pause
provient d'une vraie course et le banc contrôle son immobilisation puis sa
reprise. Le comparateur lit l'image entière en RGB, sans masque,
redimensionnement ou tolérance. La moyenne des écarts de canaux sur 255
reste un diagnostic ; elle n'est pas un pourcentage de fidélité.

Le backend de capture est WebGPU logiciel SwiftShader sous Linux/Xvfb avec
Chrome. Il ne qualifie pas macOS, un GPU matériel, une manette physique ou les
performances sur la machine de David. Les durées de chauffe du runner ne
doivent pas être présentées comme celles du jeu sur son Mac.

## Écarts artistiques qui restent ouverts

Les cinq images .474 montrent toujours des différences majeures, au-delà de
l'anticrénelage : forêt anguleuse et ajourée, lumière plus uniforme, modèle de
voiture et pilote différents, miniature sombre et peu accidentée, sculptures
des pneus peu lisibles, cockpit et fond de Pause différents du concept.

Pour progresser vers la cible, il faut reprendre les matières, la végétation
et l'éclairage de présentation, puis la composition et les détails des
objets. La miniature nécessite notamment une solution d'ombres cohérente
avec son rendu en surimpression. Les modèles partagés et les changements du
moteur demandent un lot coordonné avec leur propriétaire : ils ne doivent
pas être modifiés au passage dans ce prototype isolé. Le vrai tracé et la
physique restent les données du jeu.

Les cinq originaux et leurs empreintes restent la référence documentaire :
[références](references/) et [manifeste](references.json). Aucun écart n'est
masqué pour transformer ce constat en succès. La réception au pixel près
reste ouverte.
