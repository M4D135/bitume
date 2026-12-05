# Analyse de ChatGPT, 5 décembre (9 h 24 à 10 h 27)

ChatGPT a poussé `chatgpt/lumiere-bords-20261205` (`7f2827e`) et ouvert la pull request #60 en brouillon, non fusionnée. Copie de travail prête : `../bitume-chatgpt-60`, détachée sur `7f2827e` ; ne rien y committer. Ses rapports : `docs/reprise/rapports/chatgpt-lumiere-bords-2026-12-05/` dans cette copie (RAPPORT.md, VEGETATION.md, BORDS.md).

Son diagnostic rejoint ta mesure (écart de luminance d'environ 0,11/255 à la bascule ; c'est le détail et la silhouette qui sautent) :

- Bug A : la bascule T3 remplace d'un coup toutes les couronnes d'une parcelle, avec des recettes d'ombre différentes entre maillage et imposteur. Correctif : relais déterministe arbre par arbre sur 24 m autour des seuils T3 (`src/forets-octa.js`), shaders T3 et format GPU inchangés.
- Bug B : circuit « Lacets de l'Aiglière » ; les jupes fixes de 2,6 m laissent un vide d'environ 12,5 m sous une branche supérieure. Correctif : parois de pierre sous les arêtes des jupes du secteur Les Lacets, jusqu'au terrain (`src/decor.js`) ; surface `soutenement` exclue de PhysX (`src/solides-physx.js`) ; physique extraite identique.
- Ce qu'il n'a pas pu faire : des captures WebGPU fiables (les premières étaient noires) et le budget GPU sur le Mac M5.

Ta priorité devient : vérifier ce correctif sur le Mac, pas en écrire un second.

1. Construire `../bitume-chatgpt-60` (`python3 construire.py` dans ce dossier) et garder la page de `main` comme témoin.
2. Bug A : ta suite de captures d'approche (220 à 90 m) sur les deux pages. La bascule se voit-elle encore ? `voir.py` sur des paires d'images successives.
3. Bug B : retrouver l'endroit de la capture de David dans les Lacets, capturer de nuit sur les deux pages.
4. Budget GPU au cockpit du Grand Huit sur les deux pages : au plus 5 % de plus.
5. Verdict dans ton `RAPPORT.md`, images à l'appui : ce qui marche, ce qui ne marche pas. Si le correctif de ChatGPT échoue, propose le tien sur ta branche.
