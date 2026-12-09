# Sondes du lot piste-vivante (9 décembre 2026)

Tout en temps simulé : pas 1/120 s, aucune horloge murale dans les mesures physiques (seul le
budget de pas est chronométré, c'est sa nature). La sonde `temps` est jouée à l'identique dans
l'arbre p64 et dans un clone détaché de la base `main` 433c818f (physique p63, sans carte) :
les deux sorties sont côtés ici (`resultats-piste-vivante.json` et `resultats-piste-vivante-p63.json`).
Les familles carte/budget/dépôt réclament les exports du lot et ne tournent que dans l'arbre p64
(garde `possede` : la sonde détecte absence de `deposerGomme`/`lirePiste` et ne joue que `temps`).

## `sonde-piste-vivante.mjs` — ce que la carte de caoutchouc change

- **gommage** : la vraie IA de `course.js` (chrono, une voiture) roule lap par lap sur le circuit
  de la graine 11 (forêt, 4 200 m). Lecture passive tous les 30 pas : couverture sous la
  trajectoire réellement suivie et 4 m hors d'elle. Le premier passage de la ligne (départ à 40 m
  de la ligne en chrono) n'est pas un tour. L'IA est aveugle à la gomme (`course.js` lit
  `chaussee.lire` sans le champ gomme, comme dans le jeu) : la trajectoire se gomme sous elle.
- **virage** : virage établi R ≈ 83 m (s ≈ 1 990–2 050), abordé à 37/39/41 m/s, la même commande
  (`volantPour`) aux deux variantes. Dépôt SYNTHÉTIQUE gelé sur la ligne d'axe (s ∈ [1 985, 2 065],
  méthode du tapis gelé du lot p63) : les variantes roulent sur le MÊME dépôt, l'écart ne porte que
  sur la lecture. Couvertures : 0 (vierge), 0,25/0,5/0,75 (bande), 1 (gommée). `hors_ligne` : même
  carte pleine, voiture 4 m hors de la trajectoire — la lecture y vaut 0 (la gomme meurt hors
  trajectoire) ; son g est géométriquement confondu (départ décalé) et consigné comme tel.
- **temps** : course de douze voitures à l'IA (graine 1401, sec, slicks), deux tours ou 320 s :
  temps au tour par voiture, meilleur, moyenne, contacts, vMax. p63 contre p64, même graine.
- **budget** : µs par `lirePiste`/`deposerGomme`/`lireChaussee` sur une carte peuplée, et ms par
  seconde de séance pour douze voitures (deux appels par voiture et par pas).
- **determinisme** : deux séances à même graine, carte comparée cellule par cellule (ordre
  d'insertion, valeurs bit pour bit) et fin de séance comparée.

## Lecture des sorties

- `resultats-piste-vivante.json` — arbre p64 (toutes les familles).
- `resultats-piste-vivante-p63.json` — clone de la base 433c818f (famille `temps` seule).

Les conclusions chiffrées du lot sont dans `../RAPPORT.md` ; rien n'est recopié ici en dehors
d'elles.