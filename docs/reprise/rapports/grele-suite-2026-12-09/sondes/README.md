# Sondes du lot grele-suite (9 décembre 2026)

Réglages mesurés de `DELAI_FONTE` et `FONT_EAU` de `src/grele.js`, et de la comptabilité d'eau
( fonte + expulsions) — tout en temps simulé, aucune horloge murale : ces mesures sont stables
sous charge et reproductibles.

## Reproduire

```bash
# valeurs du lot en cours (src/ du dépôt) :
node sonde-apport.mjs <dossier-src> resultats.json

# comparer un autre délai (copie de source sedée, sans toucher au dépôt) :
mkdir -p /tmp/sondes-d30 && cp src/meteo.js src/grele.js /tmp/sondes-d30/
sed -i 's/const DELAI_FONTE = 20;/const DELAI_FONTE = 30;/' /tmp/sondes-d30/grele.js
node sonde-apport.mjs /tmp/sondes-d30 /tmp/resultats-d30.json
```

`resultats.json` à côté de ce README : la course complète des sondes du 9 décembre avec les
constantes du lot (DELAI_FONTE 20 s, FONT_EAU .008). Les rythmes mesurés sous 30 s et 15 s
(avant retouche) sont repris dans le RAPPORT.md, section « réglages mesurés ».

## Ce que chaque mesure donne

- `pluieReference` : la montée « mouille » de `meteo.avancer` à pluie fixe (.2/.45/.75/1) —
  pente à 30 s, demi-montée, saturation. C'est la référence contre laquelle la grêle est comparée.
- `arrete` : tapis à l'arrêt (grille, accident, après-course) — première cellule visible
  (alpha ≥ .1), première eau (après le délai), épaisseur moyenne et maximale.
- `residu` : orage de 120 s à l'arrêt puis arrêt de la grêle — demi-eau, fonte complète,
  eau rendue, pic d'apport par seconde.
- `roulant` : à 0/30/90/150/250 km/h (palier ultra) — taux d'eau par seconde (fonte + expulsions),
  part des expulsions, épaisseur totale moyenne en fin de course. Le taux ne doit pas dépendre
  de la vitesse de la voiture : l'orage donne, pas la route.
- `paliers250` : même course aux paliers low/medium/high/ultra — le gradient d'eau par palier.
- `orages250` : envelope de l'orage (grêle 1 avec pluie 1 ; grêle .3 avec pluie .75).