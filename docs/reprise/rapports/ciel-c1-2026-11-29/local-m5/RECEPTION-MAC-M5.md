# C1 sur le Mac M5 de David · 29 novembre 2026

La candidate 0.2.370 rend **60 images/s en moyenne sur chacun des neuf circuits**, comme 0.2.369. Les 18 mesures dépassent le seuil de 16,7 ms au p95. Le même Mac dépasse ce seuil dans Chrome sur une page vide. Sur l’Ovale, le test à pose fixe isole l’effet du filtrage périphérique sur le contour des ombres. **C1 reste en qualification.**

## Cadence

Mac M5, 10 cœurs GPU, macOS 27.2.1, Google Chrome 158.0.8127.37, WebGPU matériel Apple Metal-3. Page et toile à 1390 × 1295, rapport de pixels 1, fenêtre visible, poursuite en qualité Fine, graine 31. Chaque version dispose d’un profil Chrome neuf, d’une seconde de chauffe et de vingt secondes mesurées par l’horloge native. Chaque paire a la même configuration complète, le même GPU, la même résolution et zéro masquage pendant la mesure. Trois essais masqués ont été archivés puis repris.

| Circuit | .369 images/s | .369 p95 ms | .369 pire ms | C1 images/s | C1 p95 ms | C1 pire ms |
|---|---:|---:|---:|---:|---:|---:|
| Forêts du Pacifique | 60 | 17,6 | 17,8 | 60 | 17,6 | 17,7 |
| Marseille | 60 | 17,4 | 17,7 | 60 | 17,3 | 17,7 |
| Karst et lagon | 60 | 17,3 | 17,6 | 60 | 17,5 | 17,8 |
| Sierra | 60 | 17,7 | 17,8 | 60 | 17,6 | 17,7 |
| Nord Atlantique | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |
| Route des Cimes | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |
| Larche | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |
| Baïkal | 60 | 17,3 | 17,7 | 60 | 17,6 | 17,8 |
| Ovale des Forges | 60 | 17,6 | 17,7 | 60 | 17,6 | 17,7 |

Les colonnes utilisent les dessins de la vue principale. Pour les deux versions, les neuf circuits respectent le plafond de 29 ms sur le pire intervalle et aucun ne respecte les deux seuils. En témoin, Chrome affichait une page blanche à la même taille et au premier plan, avec seulement un observateur `requestAnimationFrame`. Sur 20 s, ce témoin donne 60 callbacks/s, 17,5 ms au p95 et 17,8 ms au pire. Une passe par circuit permet de décrire cette soirée sur le Mac M5. Les seuils de recette restent ceux du dépôt.

## Ombres de l’Ovale

Deux paires de films natifs de douze secondes sont recevables. Le tableau indique le nombre d’images décodées dont la région de contrôle est distincte et le plus grand intervalle entre deux images du fichier. Toutes les images ont été décodées. Le coucher franchit 134 s de temps simulé dans les deux versions.

| Scène | .369 · images et trou maximal | C1 · images et trou maximal |
|---|---:|---:|
| Jour | 349 images · 383 ms | 333 images · 237 ms |
| Coucher | 342 images · 202 ms | 359 images · 36 ms |

Les quatre films montrent de vraies trajectoires indépendantes. Sur les vues arceau de jour, les ombres des rivales s’allongent et leur bord se découpe en larges marches près du bord de l’image. Le diagnostic suivant utilise une **même pose** en cockpit à 620 m, à l’heure de jour, avec le **même HTML C1**. Dans le second rendu, l’outil passe temporairement `fovea: null` au dessin principal avec ombres. La caméra, la grille, la lumière et le profil sont identiques. Le test comporte aussi les vues poursuite et nuit. Les quatre paires sont comparables.

| C1 · rendu du jeu | C1 · simplification périphérique coupée pour le diagnostic |
|---|---|
| ![Ombre en marches](ombre-avant.png) | ![Bord de la même ombre filtré](ombre-apres.png) |

Extraits natifs de 530 × 240 pixels, à partir de (832, 560). Le shader photo de FERRO 0.3.40 passe d’un filtre à neuf lectures au centre à une lecture unique au-delà du seuil d’excentricité 0,42. L’essai rend le contour doux sous la rivale de droite. Il établit la contribution du mode périphérique à ce défaut précis. La stabilité de toutes les ombres au cours d’un tour reste ouverte. [Observations du diagnostic](diagnostic-ombres.json)

## Outils et vérification

- La toile WebGPU donnait bien le magenta sRGB attendu. Chrome enregistrait sa capture de page avec un profil Display P3, où ce même magenta a les octets (234, 51, 247). En demandant une sortie sRGB au navigateur de qualification, la page et la toile donnent (255, 0, 255) sur tous les pixels de contrôle. La tolérance du vérificateur reste de trois niveaux.
- L’outil vidéo accepte `--taille 1390,1295` et transmet les dimensions au décodeur. L’aperçu H.264 reçoit une ligne de marge pour l’encodage 4:2:0. Le WebM original conserve ses 1295 lignes.
- La première lecture du film C1 de jour a été refusée par le multiplexeur rawvideo. Ses PTS sources progressaient, mais deux horodatages s’arrondissaient au même pas de sortie. L’option FFmpeg `-enc_time_base demux` conserve la base de temps du fichier. Le second contrôle accepte le même WebM, vérifié par SHA-256.
- Les 30 tests des outils C1 passent. Le verrou vérifie les 35 modules FERRO 0.3.40. Le Mac a exécuté 272 suites de 0.2.369 et 273 suites de C1, dans deux clones complets. 47 et 47 suites respectivement ont rendu un code non nul. La première passe compte 0 suite en échec uniquement après C1 et 0 uniquement avant. La liste nominative et les éventuelles contre-mesures figurent dans le reçu.

**État de livraison.** Les sources et le HTML de la candidate correspondent au lot C1 déjà publié. La branche `main` sert de point de reprise en 0.2.369. Le lot N1 attend la qualification de C1. [Reçu des mesures, des vidéos et des tests](recu-mac.json)
