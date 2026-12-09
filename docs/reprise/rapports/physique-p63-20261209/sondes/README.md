# Sondes du lot physique-p63 (9 décembre 2026)

Tout en temps simulé : pas 1/120 s, mulberry32 à graine, aucune horloge murale dans les mesures
physiques (seul le budget de pas est chronométré, c'est sa nature). Les sorties complètes sont
côtées à côté de chaque sonde ; rien n'est recopié dans le rapport en dehors des conclusions.

## `sonde-grele.mjs` — adhérence directe sur grêlons

Circuit réel (graine 11, forêt, 4 200 m), orage de grêle de `src/grele.js` (palier ultra,
`grele: 1, pluie: .8`), trois familles de mesures :

- **freinage 100–0 km/h** sur la droite du départ, cinq variantes : `sec` (référence),
  `orage-sans` (p62 : la grêle ne fait que mouiller via la fonte), `orage-avec` (p63 : + eau
  granulaire), `tapis-secs-sans` (p62 : tapis gelé, route sèche — la grêle au sol ne coûtait rien)
  et `tapis-secs-avec` (p63 : même tapis, liaison posée). Le tapis est **gelé** pour cette famille :
  les variantes roulent sur le même dépôt, la comparaison ne porte que sur la lecture.
- **virage** : R ≈ 83 m à 25 m/s sous orage mobile (`virageR83`, le tapis est mince à vitesse de
  séance — limites du rapport grele-suite) et au cœur du dépôt, 120 km/h sur chaussée mouillée
  (`virageTapis`, la caisse est à la limite, la perte granulaire se lit en g).
- **séance roulante** 60 s sous orage mobile : couverture réelle à vitesse, abrasion de la grêle
  sur l'usure, avec et sans liaison.

Sortie : `resultats-grele.json` (dont le contrôle de déterminisme : le freinage rejoué rend les
mêmes nombres). Exécution : `node docs/reprise/rapports/physique-p63-20261209/sondes/sonde-grele.mjs`.

## `sonde-vibreur.mjs` — vibreurs bombés/ondulés et patch de contact

Même rampe dessinée (maillage identique, décor intact) lue de deux façons dans le même binaire :
`rampe-seule` (drapeau absent, rampette taguée piste — comportement p62) et `bombeOndule`
(drapeau posé, rampette taguée vibreur — comportement p63). Mesures : charge moyenne/écart/
rugosité des roues droites dans la section [300, 380], hauteur de caisse, surfaces lues, points
au sol par roue, budget ms/pas.

Le script tourne à l'identique dans les deux arbres : `resultats-vibreur-p63.json` (cet arbre)
et `resultats-vibreur-p62.json` (clone de `main` 237b8426, binaire d'avant — le champ
`binaire.hauteurVibreur` le prouve). Exécution :
`node docs/reprise/rapports/physique-p63-20261209/sondes/sonde-vibreur.mjs`.