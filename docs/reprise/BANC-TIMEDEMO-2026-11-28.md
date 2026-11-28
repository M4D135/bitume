<!-- 28/11/2026 : proposition, à valider par David avant de coder. Point de départ lu dans src/jeu.js (banc) et tools/banc-navigateur.mjs de BITUME 0.2.355. -->

# Banc enregistré, façon timedemo de Quake : proposition

David, 28/11 : le timedemo de Quake. Dans Quake, `timedemo demo1` rejoue une démo enregistrée (l'état des entités
image par image) aussi vite que la machine le permet. Il rend ensuite le nombre d'images, les secondes et la
moyenne. Le même enregistrement sert sur toutes les machines, ce qui rend les chiffres comparables.

## Ce qui existe

- `BITUME_JEU.banc({ duree, qualite, circuit })` lance une vraie course de 20 s en qualité fixe, la voiture du joueur
  menée par l'IA. Il rend p50, p95, la pire image, la cadence du rendu principal et le coût des effets.
- `tools/banc-navigateur.mjs` le pilote dans Chrome sans interface. Il ajoute le temps GPU quand l'adaptateur offre
  `timestamp-query`, et il sert à qualifier chaque version (neuf circuits, puis la Route sans fin sur 6 km).

Ce banc mesure une course *vivante* : la physique et l'IA tournent pendant la mesure, et il est calé sur la
synchronisation de l'écran. Il ne dit pas combien d'images la machine pourrait faire sans cette limite, ni la part
du rendu seul.

## Proposition

1. **Le film**.
   - Contenu : 60 s d'une course fixe (circuit, graine, météo, heure, onze rivaux), enregistrées à 60 Hz : poses des
     voitures et de leurs roues, caméra, événements (chocs, fumées, étincelles).
   - Il est calculé en simulation pure au lancement du banc, en quelques secondes, et gardé en mémoire (environ
     1,5 Mo). Aucun fichier.
   - Comme dans Quake, on enregistre ce qu'on voit et non les commandes : le rejeu ne dépend plus de la physique.
2. **Passe « temps réel »**.
   - Le film est rejoué à l'écran, synchronisé sur l'affichage, sans physique ni IA.
   - Mesures : FPS moyen, 1 % bas (moyenne des 1 % d'images les plus lentes, exprimée en FPS), p95, p99, pire image,
     nombre de saccades (images au-delà de deux fois le budget).
3. **Passe « accélérée »** (le timedemo).
   - Chaque image du film est rendue dans une cible hors écran, à la taille de l'écran, et l'image suivante part dès
     que le GPU a fini (`onSubmittedWorkDone`), sans attendre l'affichage.
   - Résultat : le nombre d'images que la machine sait produire, sans plafond de 60 ou 120 Hz.
4. **Mesures à chaque image** :
   - temps processeur du rendu ;
   - temps GPU, par `timestamp-query` quand le navigateur l'offre, sinon « N/D » (jamais estimé) ;
   - appels de dessin et triangles.
5. **Fiche machine** :
   - GPU d'après `GPUAdapterInfo` (fabricant, architecture) ;
   - cœurs, mémoire annoncée, taille et densité de l'écran, navigateur ;
   - version du jeu, profil et réglages d'image.
6. **Où** :
   - dans l'onglet Image, un bouton « Banc » qui affiche le tableau et le copie en JSON ;
   - un historique par version, gardé sur la machine ;
   - `banc-navigateur.mjs --mode timedemo` pour la qualification.

## Limites, dites à l'avance

- Si la simulation diffère d'une machine à l'autre, le film diffère un peu : les chiffres restent comparables, à
  la marge près. Un film figé dans le jeu (quelques centaines de Ko de données, pas une image) rendrait la
  comparaison exacte. C'est à trancher.
- Un navigateur ne peut pas présenter plus d'images que l'écran n'en affiche. La passe accélérée mesure donc la
  production (CPU et GPU) dans une cible hors écran, pas l'affichage.
- Taille : environ une à deux journées, avec un contrôle du banc sur les neuf circuits avant et après.
