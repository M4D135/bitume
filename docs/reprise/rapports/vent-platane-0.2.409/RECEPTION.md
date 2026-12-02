# BITUME 0.2.409 · Vent hiérarchique des branches et platane de Marseille

## Vent hiérarchique (T2 · FERRO 0.3.52)

En FERRO 0.3.51, seul le feuillage botanique (`27`) oscillait dans le programme de sommets : le bois (`26`, écorce fibreuse) demeurait immobile en été comme sur les arbres nus d’hiver. FERRO 0.3.52 (`6cb49bc`) anime conjointement les matières `26` et `27` en WebGL2 et WebGPU, pour la couleur comme pour la profondeur d’ombre :

1. **Balancement du fût** ancré au pied (`y = -0,5`, déplacement nul au sol), commun au bois et au feuillage d’une même instance.
2. **Battement radial des charpentières et rameaux** croissant avec la hauteur et le porte-à-faux horizontal, identique au point d’attache entre rameau et feuille.
3. **Frémissement haute fréquence** réservé aux limbes (`27`), borné sous 8 cm, avec marge d’ombre conservée à 0,95 m dans `sunLotPlan`.

Dans la scène hivernale contrôlée à Marseille (`wind = 1,6`, entre `t = 1,00 s` et `t = 2,62 s`, résineux persistants et nuages figés), le témoin `0.2.408` ne déplaçait aucun bois (`377` pixels d’arrière-plan marin), contre **`90 261` pixels** de branches nues en `0.2.409` et **`191 177` pixels** (branches et limbes solidaires) en été. [Planche du vent des branches](vent-branches.jpg) · [Mesures et poses](rapport.json) · [Qualification FERRO 0.3.52](FERRO-GITHUB.json).

## Platane de Marseille en été et en hiver (T4)

Sur la Promenade du Prado (`s > 4 950 m`, à moins de 44 m de l’axe), l’alignement plante désormais exclusivement des platanes (`313` platanes au total sur Marseille, `especeMarseille = 'platane'`), dotés d’une écorce claire gris-chamois provençale (`[0,54..0,60 ; 0,51..0,56 ; 0,42..0,47]`) distincte de l’écorce brune des pins parasols et cyprès conservés sur la Corniche et les collines. Au même pied exact (`écart = 0,000 m`), le sujet contrôlé passe d’un houppier feuillé en été (`1 968 770` triangles scène en vue d’ensemble) à sa ramure nue claire en hiver (`1 760 786` triangles, sans neige méditerranéenne). [Planche été / hiver aux mêmes poses](platane-ete-hiver.jpg).

## Performances M5, qualification et mise en ligne

Sur quatre passages entrelacés `408, 409, 409, 408` au Grand Huit en WebGPU natif sur Apple M5 (F1, cockpit, rétroviseurs activés, 1280 × 800, 3 s de chauffe + 12 s de mesure) :
- `0.2.408` : image p50 `20,2–20,8 ms`, p95 `28,1–29,7 ms`, p99 `35,5–42,5 ms` ; GPU principal p95 `19,86–20,45 ms`.
- `0.2.409` : image p50 `22,5–22,6 ms`, p95 `30,6 ms`, p99 `34,2–36,3 ms` ; GPU principal p95 `21,37–22,15 ms` (aucun intervalle > 100 ms). [Détail des quatre passages](chronos/408-409-chronometrage.json).

Le commit `ec90fca` reconstruit à l’identique l’HTML de 20 877 524 octets (`b37ae9f084045c4f80c85b050c6f2b3a0cf07e1848b48f9563345dbb4a737e89`). GitHub valide **291 suites Node**, huit contrôles Python, la reconstruction identique et le départ Solo dans Chrome WebGPU en tentative 1. Le rejeu indépendant sur Mac retrouve les 54 empreintes PhysX `p61`. La version `0.2.409` est déployée et vérifiée en production sur `https://bitume.estrasse.fr/` (4 579 554 octets en Brotli, salon actif). [Qualification GitHub](https://github.com/M4D135/bitume/actions/runs/46924063270) · [Reçu GitHub](GITHUB.json) · [Qualification](QUALIFICATION.json) · [Production](PRODUCTION.json).
