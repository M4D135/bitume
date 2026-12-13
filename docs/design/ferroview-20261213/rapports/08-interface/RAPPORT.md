# FerroView — bande continue et corrections d’interface

## Périmètre après la réception Mac

David réaffirme l’identité demandée avec les références. Claude a reçu les cinq
menus sur GPU Apple Metal après fusion de 3370180 avec FERRO 0.3.65 : cadrage
correct, mais lumière et matériaux nettement trop sombres. Il possède désormais
`ferroview-scene.js` et `ferroview-decor.js` et règle ce rendu sur GPU réel.

Ce lot ne modifie que `ferroview-ui.js`, `ferroview-ui.css` et leurs contrôles,
avec les fichiers de construction et de suivi nécessaires à la publication.
Depuis la transmission 0.2.477, la scène, le décor, la voiture, `jeu.js`, les
modules FERRO et la physique restent identiques de notre côté.

Claude confirme la fusion locale de `ad709518` sur Metal. Sa scène pose le filtre
`brightness(1.28) contrast(1.13) saturate(1.04)` sur le canvas des menus : ce lot
n’ajoute aucun filtre au canvas et ne change pas les couleurs des volumes.
Les seules couleurs retouchées sont celles des textes DOM, hors de ce filtre.

## Corrections

### Bande et contours d’Accueil

La mince arche est remplacée par une seule bande épaisse qui passe derrière
les quatre onglets et rejoint Solo. Les commandes gardent leurs vrais boutons,
avec une face de six pixels d’épaisseur sur ce support commun. Le support est
décoratif et ne reçoit ni clic, ni focus, ni sélection.

Les sept boutons possèdent maintenant leur propre contour de Bézier relevé sur
la référence 1672 × 941. Le bord supérieur de Solo à x = 100 était environ
45 pixels trop haut dans la 476 ; Course avait un bord inférieur presque
horizontal, à y ≈ 297, contre y ≈ 286 à x = 600 et y ≈ 270 à x = 700 dans la
maquette. Le tracé spécifique reprend ces pentes et la courbure des trois rubans
de gauche. Les adaptations de hauteur gardent les centres des libellés, puis
leur position est ajustée séparément : Multijoueur remonte de 20 pixels et Réglages de 34 pixels, écarts mesurés entre les centres des glyphes des deux images. Solo garde sa hauteur, déjà concordante à 1,5 pixel près.

Le contour du pointeur et celui envoyé au générateur de volume proviennent des
mêmes points. Les sept contours sont simples et triangulent ; les raccords du
support sont vérifiés en 810/230, 1086/225 et 1308/244.

### Typographie et pictogrammes

Les libellés utilisent la pile système `Trebuchet MS`, `Candara`, `Segoe UI`,
`sans-serif`, en italique lorsque la référence l’est. Les gros libellés sont
allégés, les textes inactifs ont un ivoire moins lumineux et les marques en
capitales restent distinctes. Les inclinaisons portent sur le texte et les
pictogrammes, jamais sur les rectangles qui cadrent les maillages.

Les drapeaux de Stratégie sont séparés avec des hampes croisées. Le pictogramme
Actualiser est réattaché quand le jeu réécrit le libellé de son bouton ; son SVG
est réutilisé. Aucun fichier de police, image de référence ou appel réseau
n’est ajouté au runtime. La police effectivement choisie dépend des polices
installées : son rendu final doit encore être comparé sur le Mac.

### Commandes et éléments parasites

- **Actualiser les conditions** : le bouton natif reste visible en Conditions
  grand écran, y compris en mode Manuel. Son clic et son état désactivé restent
  ceux du jeu. Le retour en compact restaure le libellé et la visibilité selon
  les modes réellement courants.
- **Conditions / Garage et pilotes** : le bouton suivant reçoit l’état visuel
  actif des deux premières étapes ; la lueur est retirée si l’action est désactivée.
- **Pause** : le vrai Retour est déplacé dans le pied, avec « Échap · Retour ».
  La flèche isolée près du titre et le doublon d’aide disparaissent.
- **Pilotage** : un pied de ruban couvre le décor qui formait un triangle beige
  derrière Retour.
- **Aucune avarie** : le bilan sans dommage devient discret visuellement et
  reste accessible. Les véritables dommages, opérations de service et états des
  pneus restent dans un panneau à hauteur automatique, plutôt que sur la scène.

Les informations de pneus montés et du prochain arrêt restent des données de
jeu supplémentaires par rapport à la maquette. Leur présence n’est pas assimilée
à une conformité des pixels.

## Qualification et limites

Les dix contrôles UI couvrent les commandes natives, les états, les messages,
les transitions grand/compact, la restauration au démontage, la continuité de la
bande, les sept contours, leur triangulation et leur polygone de clic. Ce sont
des contrôles de contrat et de géométrie, pas une mesure de ressemblance.

Construction 0.2.478 : 20,095,281 octets, 5,469,170 compressés, SHA-256 `d903447e163dac6c326f89b88a18af04bd1ae907aa859f782ce10ff5bd243b57`. Deux constructions successives reproduisent à l’octet près HTML, VERSION et SIZE. Les dix contrôles UI et seize contrôles de géométrie/projection/cycle passent. Les 35 modules FERRO restent identiques.
Les références historiques et leurs empreintes restent inchangées. Le critère
reste l’égalité exacte de tous les pixels RGB à 1672 × 941 et DPR 1, sans masque,
tolérance ni redimensionnement. La fidélité stricte n’est pas acquise.

La qualification logicielle permet de vérifier les volumes et le parcours.
La réception des lumières, matières et polices sur GPU Apple Metal appartient
à la fusion de Claude ; aucun résultat combiné n’est revendiqué ici.

## Réception de 0.2.478

Source `01f46f2ccfd5376911c9d97e8eab97cc3ed53c9c`, HTML capturé
`e0c7229a6f19e8ea98e21ea1db83e731b418943f`, arbre complet
`cd12a08b98aefffcbff4b59ec0e251dcdff39bd4`. Le
[run 49160822680](https://github.com/M4D135/bitume/actions/runs/49160822680)
livre cinq PNG valides et 85 contrôles fonctionnels réussis. Capture en 414,42 s,
Auto pour les menus, Légère pour Pause, définition Native partout. Pause reste
figée 36,57 s, avec deux dessins de l’overlay et reprise vérifiée. Le HTML distant
a aussi été relu intégralement : mêmes octets que le HTML local.

Les cinq comparaisons strictes échouent avec `different_rgb` ; le recalcul
indépendant le confirme. C’est la seule étape qui échoue dans la CI. Le reçu
indépendant et la preuve de lecture du HTML sont joints à ce rapport.

La lecture des cinq images confirme la bande commune sous les onglets, le bas
incliné de Course, les libellés Multijoueur et Réglages remontés, les lueurs de
Conditions et Garage et pilotes, Actualiser visible, la disparition du triangle
beige de Pilotage et de la flèche près de PAUSE. Le bilan neutre n’est plus écrit
sur la scène ; les données réelles de pneus sont dans leur panneau.

Une régression DOM apparaît dans l’image d’Accueil : les pictogrammes prennent
les couleurs rouge, violet et bleu du thème natif. Le SVG hérite de `.mode-picto`,
dont la couleur native doit elle-même être remplacée par celle du bouton.

## Corrections de réception 0.2.479

La lecture indépendante relève aussi des écarts encore mesurables dans l’UI.
Ils sont repris avant la publication suivante :

- `color: inherit` sur le parent `.mode-picto` des trois boutons d’Accueil :
  le pictogramme suit la couleur du vrai bouton actif ou inactif.
- Course, Championnat, Chrono et Route sans fin remontent respectivement de
  7, 4, 12 et 8 pixels, sans déplacer leurs volumes ni leurs zones de clic.
- Retour de Pilotage remonte de 13 pixels et avance de 5 pixels à droite.
- Poids 600 rétabli sur les gros libellés d’Accueil, Caméra et effets et Retour :
  le 500 était trop fin dans la capture, notamment Solo mesuré à 127 × 57 pixels
  contre 142 × 68 dans la référence. La pile humaniste est conservée ; les
  mesures devront être refaites avec la police effectivement disponible sur Mac.
- Retour concave de la bande au-dessus de Solo : le support commun reste sous
  les quatre onglets, mais laisse l’ouverture que la 478 comblait entre Solo et
  l’arche. Les points 250/220 et 375/217 servent de repères de cette ouverture.
- Bord inférieur de l’en-tête Pilotage prolongé jusqu’au panneau principal :
  le petit jour de fond vers x730–1140 / y166–176 est recouvert.

Multijoueur et Réglages gardent leur hauteur : centres mesurés en 478 à 512
contre 513 pixels et 658,5 contre 658,5 pixels dans la référence. Aucun libellé
ne touche un bord dans cette capture.

Aucune couleur de volume, commande, scène ou disposition compacte ne change.
Les captures de la 479 restent à recevoir. Ces corrections ne sont pas assimilées
à une conformité visuelle globale.

Les dix contrôles UI et seize contrôles de géométrie passent après ces reprises.
Le support concave et l’en-tête restent simples et triangulent sans valeur non
finie ni triangle dégénéré. Les ouvertures, les trois raccords d’Accueil et les
trois points du raccord Pilotage sont vérifiés sur les contours source et ceux
effectivement échantillonnés. Aucune valeur cible n’est modifiée pour faire
passer ces contrôles.

Construction 0.2.479 : 20,095,601 octets, 5,469,307 compressés, SHA-256
`9988b45ca5096db8ee20f13509c75000ee5a8e84b99dd0c8112789e67e50ee1f`.
Deux constructions reproduisent HTML, VERSION et SIZE à l’octet près ; les
35 modules FERRO restent identiques. Le diff confirme l’absence de changement
de la scène, du décor, de la voiture, de `jeu.js` et du moteur depuis 477.
