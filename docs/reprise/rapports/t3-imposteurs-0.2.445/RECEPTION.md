# T3 · imposteurs octaédriques des houppiers lointains (0.2.445)

**Décision du 4 décembre 2026 sur Mac Apple M5 : publier 0.2.445.** Au-delà de la bascule, le feuillage des dominants devient un imposteur octaédrique cuit sur le GPU au chargement. La bascule est à 135, 143 et 151 m pour la caméra de diagnostic, soit 60° et 800 pixels de haut. Au cockpit du Grand Huit, le rendu principal passe de 12,06 à 10,75 ms en médiane GPU, et de 5 398 855 à 4 895 035 triangles. Le proche, les deux glaces et les neuf vues d’hiver restent identiques au pixel près au témoin 0.2.409. Au loin, le feuillage garde sa luminance et son grain, que la 0.2.412 refusée le 3 décembre perdait. [Planche d’été](comparaison-ete.png) · [Mesures au même instant](comparaison-fidele.json) · [Banc GPU au cockpit](ab-cockpit.md).

Les candidats locaux du 3 décembre, non publiés, réservent les numéros 0.2.410 à 0.2.444, et `27ef061` porte déjà 0.2.413. Ce lot prend donc 0.2.445. Il a d’abord été mesuré sous le numéro 0.2.413 ; la page ne diffère que par ses deux mentions de version. Toutes les preuves ci-dessous ont été refaites sur la page finale.

## Ce qui change

Le bois lointain garde ses maillages FERRO, son matériau et son vent. Les arbres proches, les arbres nus d’hiver, les rétroviseurs et les ombres projetées gardent eux aussi les maillages du jeu. Sous WebGL2, rien ne change. Le moteur cuit 81 directions par essence dans deux atlas rgba8 de 576 × 576 pixels, sur six couches et quatre niveaux. Le premier atlas porte les normales et la couverture, le second le pigment, la profondeur et la hauteur. L’imposteur mêle les trois vues voisines de la grille octaédrique, recalées par leur profondeur. Il suit ensuite la recette du feuillage de FERRO (matière `27`) : soleil, transmission, reflet GGX, scintillement, ciel et brume de la météo courante.

Quatre corrections séparent cette version de la 0.2.412 :

- **Texture conservée.** Mêler trois vues resserrait l’écart des normales et du pigment, d’où le feuillage lisse de la 0.2.412. L’écart à la moyenne grossière de la vue dominante est désormais réétiré de 1/√Σw².
- **Houppier ombré par lui-même.** La vue cuite la plus proche du soleil sert de carte d’ombre. Sa profondeur dit si le point est caché par d’autres feuilles.
- **Éclairage de la matière 27.** La 0.2.412 éclairait une normale moyenne par un modèle simplifié. L’imposteur reçoit maintenant les mêmes termes que le maillage. Il ne lit pas les cartes d’ombres du moteur : l’ombre qu’il reçoit vient de sa propre vue cuite.
- **Quadrilatère au rayon de l’essence.** Le quadrilatère et la case de l’atlas suivent la sphère englobante de chaque essence (0,50 à 0,57 au lieu de 0,85). La surface à couvrir baisse de 55 à 65 %, et c’est ce qui fait le gain au cockpit.

## Images au même instant

Le témoin 0.2.409 et le candidat 0.2.445 sont pris dans deux pages, au même instant et à la même pose, pour 7 cas et 63 couples. Le script contrôle la version, l’adaptateur, l’horloge, les joueurs, les zones du cockpit, la météo et la caméra de chaque prise. Résultat : 0 pixel modifié sur les 47 498 du proche (rectangle de 374 × 127), sur les 2 800 des deux glaces et sur les neuf rectangles centraux d’hiver, dans tous les cas. [Mesures](comparaison-fidele.json) · [Automne](comparaison-automne.png) · [Printemps](comparaison-printemps.png) · [Hiver](comparaison-hiver.png) · [Pins de Marseille](comparaison-marseille.png) · [Sapins du Nord-Atlantique](comparaison-nord-atlantique.png) · [Pluie forte](comparaison-pluie.png).

Sur les rectangles repérés de la planche d’été (échelle 0–255) :

| Mesure locale en été | 0.2.409 | 0.2.412 | 0.2.445 |
|---|---:|---:|---:|
| Contraste clair–sombre du tronc à 144 m | 53,0 | 52,2 | 53,2 |
| Luminance moyenne du feuillage à 144 m | 116,4 | 112,5 | 115,0 |
| Écart type de luminance du feuillage à 144 m | 19,4 | 11,8 | 17,8 |
| Contraste du tronc à 270 m en contrechamp | 19,5 | 19,5 | 19,5 |

À 270 m, l’écart RGB absolu moyen au témoin sur le rectangle central est de 1,97 de face, 1,44 à 44° et 1,27 en contrechamp. Les valeurs de la 0.2.412 étaient 1,97, 1,25 et 1,36. Sous pluie forte, avec les reflets écran actifs sur un sol mouillé, l’écart type du feuillage à 144 m vaut 2,7. Il valait 3,6 au témoin et 1,95 en 0.2.412.

Les rectangles ne couvrent que quelques dizaines de pixels. Une seconde mesure prend toutes les couronnes lointaines de l’image. Dans une même page, le maillage, les imposteurs et une prise sans couronnes se succèdent à chaque pose. Les pixels où le maillage diffère de la prise sans couronnes forment le masque, et chaque mode est mesuré sur ce masque. Le vent bouge un peu les feuilles entre deux prises, espacées de 67 ms. Écarts imposteur moins maillage sur les sept poses de 144 à 270 m et en plongée, à l’échelle 0–255 :

| Cas | Luminance | Écart type | Excès de vert | Biais par blocs 4 × 4 |
|---|---:|---:|---:|---:|
| Grand Huit, été | −2,2 à +0,6 | −0,9 à −0,4 | −2,6 à −1,3 | −1,7 à +1,6 |
| Grand Huit, automne | −2,1 à −0,8 | −1,3 à −0,3 | +0,6 à +1,0 | −2,2 à −0,2 |
| Grand Huit, printemps | −3,4 à −2,2 | −1,6 à −0,3 | −1,1 à −0,2 | −5,0 à −2,7 |
| Grand Huit, hiver (aucun imposteur) | −0,2 à +0,8 | −0,5 à +0,6 | 0,0 | — |
| Marseille, été | 0,0 à +1,7 | −1,9 à +0,6 | −1,0 à +0,1 | +5,2 à +5,5 |
| Nord-Atlantique, été | −1,3 à +2,3 | −2,0 à +2,8 | −1,0 à 0,0 | −2,0 à +4,6 |
| Grand Huit, pluie forte | −4,0 à +2,3 | −0,5 à +1,3 | −0,7 à +0,3 | — |
| Grand Huit, nuit | −3,5 à −1,3 | −1,4 à −0,3 | −2,9 à −1,6 | −2,9 à +0,8 |
| Grand Huit, crépuscule | −3,1 à +1,1 | −1,1 à −0,1 | −2,7 à −1,6 | −2,7 à +3,5 |

Le biais par blocs ne retient que les poses ayant au moins 40 blocs couverts. La nuit, l’imposteur est un peu plus sombre que le maillage, sans halo. Sur les planches, ces écarts ne se voient pas à l’œil. [Mesures par cas, pose et mode](couronnes-masquees.json).

## Cadence GPU

Le banc tourne dans une seule page, avec le même navigateur, la même pose et la simulation figée. Chaque mode reçoit 16 tours de 40 images, dans un ordre tiré au hasard à chaque tour. Deux images sont en vol, comme en jeu. La mesure est le timestamp WebGPU du rendu principal ; les rétroviseurs sont dessinés mais pas comptés. La prise « sans couronnes » retire les houppiers lointains et donne le plancher. Chrome 158 en WebGPU matériel sur Apple Metal-3, 1280 × 800, qualité haute, F1 au cockpit du Grand Huit en été. Une autre session de travail occupait le Mac (charge 5,5 à 9,8). L’entrelacement répartit cette charge sur tous les modes du même tour.

| Pose, mode | GPU médian (ms) | p95 (ms) | Écart au maillage, IC 95 % | Tours plus rapides | Triangles | Appels |
|---|---:|---:|---:|---:|---:|---:|
| Cockpit, maillage (0.2.409) | 12,06 | 13,17 | — | — | 5 398 855 | 1 441 |
| Cockpit, imposteurs | 10,75 | 11,99 | −1,25 (−1,57 ; −0,92) | 16/16 | 4 895 035 | 1 371 |
| Cockpit, sans couronnes | 10,62 | 11,73 | −1,36 (−1,52 ; −1,25) | 16/16 | 4 881 495 | 1 370 |
| Survol à 420 m, maillage | 12,78 | 14,02 | — | — | 3 970 745 | 1 429 |
| Survol, imposteurs | 11,53 | 12,85 | −1,11 (−1,44 ; −1,03) | 16/16 | 3 578 125 | 1 351 |
| Survol, sans couronnes | 10,81 | 11,86 | −1,90 (−2,16 ; −1,64) | 16/16 | 3 570 085 | 1 350 |

Au cockpit, 6 770 houppiers passent en imposteurs, soit 13 540 triangles. Les imposteurs récupèrent 92 % de ce que coûtent les houppiers lointains au cockpit et 58 % en survol. La charge du Mac a atteint 17 pendant le survol. Un premier passage sur la même page, numérotée 0.2.413, donnait −1,33 ms (−1,64 ; −1,05) au cockpit et −1,54 ms (−1,80 ; −1,31) en survol, avec 16 tours sur 16 plus rapides dans les deux poses. [Banc du cockpit](ab-cockpit.json) · [Banc du survol](ab-survol.json).

## Coût au chargement

Les deux atlas occupent 21 233 664 octets (20,25 Mio) par périphérique, hors cibles temporaires de la cuisson. La cuisson se fait une seule fois, au premier affichage de la scène. Sept démarrages à froid ont été mesurés, chacun dans un navigateur neuf : trois sur la page finale et quatre sous l’ancien numéro. Le premier appel de préparation coûte de 4,2 à 11,5 ms de CPU, contre 0,1 ms ensuite. Le travail GPU est terminé de 40 à 360 ms après l’envoi, selon la charge du Mac. Ce délai comprend tout le travail de démarrage déjà en file : c’est une borne haute, la cuisson seule n’a pas été isolée. [Essais](cuisson.json).

## Régressions et rejeu

La reconstruction redonne le HTML SHA-256 `f8befbbc9c10da0f82eef1369ee156e68c1ff88c93c764acfb90414f3350c9b9` et vérifie les 35 modules FERRO verrouillés. Les empreintes physiques du terrain, des statiques et des mobiles, ainsi que les populations végétales, sont identiques au témoin sur dix circuits et une fenêtre de Route sans fin. Neuf suites passent : partition bois et feuilles, parcelles, lots, botanique, couronnes, vent de Marseille, rétroviseurs et saisons. [Physique](physique.json) · [Suites](suites.tsv).

**Limites.** Un seul GPU a été mesuré, l’Apple M5 : la Radeon reste à faire. Safari en WebGPU n’a pas été essayé. Au loin, la teinte est un peu moins verte, de 1 à 3 points d’excès de vert en été, à la nuit et au crépuscule. Les houppiers de printemps sont plus sombres de 2 à 3,4/255. Les houppiers lointains ne reçoivent ni l’ombre du relief ni celle des arbres voisins. La profondeur de l’imposteur reste celle d’un plan.

Depuis le dépôt, avec le témoin 0.2.409 construit dans `../bitume`, choisir un dossier neuf. Les scripts Python demandent Python 3.10+ avec Pillow, et numpy pour les couronnes.

```sh
sortie=$(mktemp -d /tmp/bitume-t3.XXXXXX)
python3 construire.py
cas() { nom=$1 saison=$2; shift 2
  env "$@" node tools/qualification/t3-octa-vues.mjs ../bitume/dist/bitume.html "$sortie/vues/$nom-temoin" "$saison"
  env "$@" node tools/qualification/t3-octa-vues.mjs dist/bitume.html "$sortie/vues/$nom-candidat" "$saison" "$sortie/vues/$nom-temoin/rapport.json"; }
for s in ete automne printemps hiver; do cas $s $s T3_CIRCUIT=grand-huit; done
cas marseille ete T3_CIRCUIT=marseille; cas nord-atlantique ete T3_CIRCUIT=nord-atlantique; cas pluie ete T3_PLUIE=oui
python3 tools/qualification/t3-octa-fidele.py "$sortie/vues" "$sortie"
for s in ete automne printemps hiver; do T3_SAISON=$s T3_MODES=maillage,sans-couronnes,octa node tools/qualification/t3-octa-variantes.mjs dist/bitume.html "$sortie/$s"; done
T3_MOMENT=nuit T3_MODES=maillage,sans-couronnes,octa node tools/qualification/t3-octa-variantes.mjs dist/bitume.html "$sortie/nuit"
python3 tools/qualification/t3-octa-couronnes.py "$sortie/ete" "$sortie/automne" "$sortie/printemps" "$sortie/hiver" "$sortie/nuit" > "$sortie/couronnes.json"
T3_MODES=maillage,octa,sans-couronnes T3_TOURS=16 T3_FLUX=2 node tools/qualification/t3-ab-page.mjs dist/bitume.html "$sortie/ab-cockpit"
T3_POSE=survol T3_MODES=maillage,octa,sans-couronnes T3_TOURS=16 T3_FLUX=2 node tools/qualification/t3-ab-page.mjs dist/bitume.html "$sortie/ab-survol"
node tools/qualification/t3-octa-cuisson.mjs dist/bitume.html "$sortie/cuisson"
node --max-old-space-size=8192 tools/qualification/compter-forets.mjs dist/bitume.html high --physique
node --test verifications/forets-octa-matieres.test.mjs
```

Les 361 captures de la passe finale (378 Mo, dont les 63 témoins 0.2.409) restent hors du dépôt, sur le Mac, dans `work/preuves-t3-fidele/final`. La qualification GitHub du commit livré `6bd57f7` est verte ([run 47421417815](https://github.com/M4D135/bitume/actions/runs/47421417815)) ; la première tentative sur `8ca54bb` avait trouvé deux bacs à sable de test à compléter, corrigés par `6bd57f7` sans toucher au jeu.
