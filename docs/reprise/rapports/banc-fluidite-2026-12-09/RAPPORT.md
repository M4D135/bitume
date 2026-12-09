# Banc de régularité — validation fonctionnelle de l'outil (Spark, 9 décembre 2026)

**Ce rapport valide l'outil, pas une performance matérielle.** Les mesures ci-dessous ont été prises
sur Spark dans Chrome headless, en rendu logiciel (WebGL2 via ANGLE/SwiftShader, fenêtre 800×600,
qualité Légère). Aucun intervalle, aucun FPS de ce fichier ne qualifie le Mac de David, le PC, la
Xbox ou tout GPU réel. Le banc lui-même le rappelle dans `limites` de chaque JSON.

## 1. Ce qui a été validé

Outil : `tools/qualification/banc-fluidite.mjs` (nouveau, sans dépendance, Node 24 utilisé ici).
Page mesurée : `dist/bitume.html` de `HEAD` (0.2.451, SHA-256 relevé dans le JSON), servie en
`file://…?moteur=webgl2`.

Commande exacte de la validation :

```bash
node tools/qualification/banc-fluidite.mjs \
  --url "file://$PWD/dist/bitume.html?moteur=webgl2" \
  --circuits forets-du-pacifique --meteo sec --qualites low --vues cockpit \
  --duree 6 --chauffe 1 --distance 800 --limite 120 --gel 100 \
  --taille 800,600 --preparation 240 --attendre 180000 \
  --sortie docs/reprise/rapports/banc-fluidite-2026-12-09/verification-spark.json
```

Quatre scénarios, quatre JSON produits, code de sortie 0, aucune erreur de console :

| Scénario | Qualifiable | Images mesurées | p50 (ms) | p95 (ms) | Gels | Créations/image |
|---|---|---:|---:|---:|---:|---:|
| course · forets-du-pacifique · sec · low · cockpit | non (« trop peu d'images », voir §3) | 1 | — | — | 1 | 9,000 |
| tunnel · route-des-cimes · sec · low · cockpit | **oui** | 15 | 2 587,6 | 6 138,8 | 26 | 19,947 |
| froid · forets-du-pacifique · sec · low · cockpit | non (« trop peu d'images ») | 1 | — | — | 5 | 12,000 |
| Route sans fin · sec · low · cockpit | **oui** | 769 | 16,7 | 16,7 | 0 | — |

## 2. Preuves que les compteurs sont plausibles

- **Événements de tunnel** (le cœur de la demande « gels pendant les raccords ») : le scénario tunnel
  a relevé les deux traversées du Tunnel du Rocher (segment 4 277–4 581 m) :
  - `entree-couvert` à s = 4 383, avec un intervalle de **6 138,8 ms** sur la trame de l'entrée ;
  - `sortie-couvert` à s = 4 593, avec un intervalle de **2 999,2 ms** sur la trame de la sortie.
  Sous rendu logiciel, chaque trame coûte des secondes : ces chiffres mesurent la rasterisation
  logicielle, pas un GPU. Le mécanisme (position par image, franchissement du segment, intervalle attaché à la trame) est validé.
- **Route sans fin** : 769 intervalles à 16,6–16,8 ms (la page rendait à 60 Hz une fois les programmes
  compilés par les scénarios précédents), 801 m parcourus depuis s = 231, ouvrier (Worker) actif,
  aucune bascule de fenêtre sur la distance courte — les bascules exigent `--distance` plus grand
  (par défaut 3 500 m, à utiliser sur matériel réel).
- **Créations par image** : 9 à 20 créations par image selon le scénario (objets GPU créés pendant la
  séance, lus dans `BITUME.mesures`) — non nul, cohérent avec une séance d'essai sous voile de
  préparation logicielle ; en course réelle sur matériel, ce compteur doit tendre vers 0 (pools).
- **Démarrage à froid** : les trois gels relevés sont des tâches longues de 2,5 à 3,1 s au départ
  (s = 800) — compilation et premier décor, comme attendu sous SwiftShader.
- **Fiche machine et limites** : le JSON porte `horodatage`, `machine` (plateforme, architecture,
  hôte, Node), `build` (SHA-256 de la page), `environnement` (backend webgl2, logiciel), `limites`
  (rendu logiciel, machine du banc) et `profil` par scénario.

## 3. Limites constatées sur Spark (honnêteté totale)

1. **WebGPU SwiftShader meurt ici** : les premières passes en `--angle swiftshader` (défaut) ont vu
   le périphérique WebGPU détruit (« Device was destroyed ») après quelques images. L'outil l'a détecté
   (écran « erreur » du jeu), a consigné le texte, rechargé la page et continué la série
   (`recuperations` du JSON). La validation a donc basculé sur le repli WebGL2 de la page
   (`?moteur=webgl2`), stable. Sur les machines de David (`--angle native`), ce chemin ne s'applique
   pas.
2. **Rendu logiciel trop lent pour la course courte** : les scénarios course et froid (6 s) n'ont
   produit qu'une image mesurée chacun — `qualifiable: false`, `motifNonQualifiable: "trop peu
   d'images"`. C'est le verdict honnête de l'outil : sous une seconde d'image par trame, il n'y a
   rien à mesurer. La simulation a été avancée par `BITUME_JEU.avancer` (option `--avancer`, activée
   par défaut sous SwiftShader) pour que la course progresse quand même ; les états finaux (s = 1 256
   et 1 249 m) le prouvent.
3. **Aucune bascule de fenêtre Route sans fin** vue sur 801 m : il faut la distance par défaut
   (3 500 m) ou plus, à faire sur matériel réel où la course tient en temps réel.
4. **Un seul navigateur, une seule page, une seule machine** : le banc n'a pas encore tourné sur le
   Mac, le PC ni la Xbox. Il ne prouve que lui-même.

## 4. JSON d'exemple (extrait du scénario tunnel)

```json
{
  "genre": "tunnel",
  "circuit": "route-des-cimes",
  "circuitNom": "Lacets de l'Aiglière",
  "meteo": "sec", "qualite": "low", "vue": "cockpit",
  "depart": 4216.57, "vitesse": 20,
  "etatFinal": { "phase": "course", "termine": false, "v": 74.4, "s": 5379, "tours": 0 },
  "tunnel": { "present": true, "segments": [{ "debut": 4277, "fin": 4581, "type": "tunnel" }] },
  "intervalles": { "n": 15, "p50": 2587.6, "p95": 6138.8, "p99": 6138.8, "max": 6138.8,
                   "plus50": 15, "plus100": 14, "auDela": 14 },
  "evenementsCouvert": [
    { "quoi": "entree-couvert", "s": 4383, "t": 6191, "intervalle": 6138.8 },
    { "quoi": "sortie-couvert", "s": 4593, "t": 15351, "intervalle": 2999.2 }
  ],
  "creations": { "seance": 379, "images": 19, "parImage": 19.947 },
  "qualifiable": true, "motifNonQualifiable": null,
  "version": "V0.2.451"
}
```

Fichiers de cette validation : `verification-spark.json` (série finale, WebGL2),
`verification-spark-webgl2.json` (première passe complète), `verification-spark.json` conserve la
série finale. Les passes WebGPU SwiftShader échouées ne sont pas conservées : leur échec est
raconté au §3.1 et le mécanisme de récupération est dans l'outil.

## 5. Suite

Les mesures matérielles (matrice circuit × météo × palier × vue, gels aux bascules sur 3 500 m,
critère AGENTS p95 ≤ 16,7 ms en fenêtre visible) attendent les machines de David : commandes exactes
dans [`docs/reprise/REGULARITE-2026-12-09.md`](../../REGULARITE-2026-12-09.md), §2. Le Mac ayant été
mis de côté (« plus besoin du mac ») et david-pc (192.168.1.136) injoignable, la première machine
usable est le PC ou une machine du réseau avec Chrome et Node 22+.