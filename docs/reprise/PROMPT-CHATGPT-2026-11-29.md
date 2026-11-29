# BITUME — prompt de reprise pour ChatGPT (29 novembre 2026)

> À coller tel quel dans une session ChatGPT qui a accès au dépôt GitHub `M4D135/bitume`
> (Codex, connecteur GitHub, ou dépôt cloné). Le texte ci-dessous est le prompt ; ce fichier
> n'est qu'un support pour le retrouver et le corriger.

---

Tu reprends le développement de **BITUME**, le jeu de course de David, sur le dépôt GitHub
`M4D135/bitume` (branche `main`). La session Claude qui travaillait dessus est arrêtée par sa limite
hebdomadaire (retour le 2 décembre à 15 h). Tout l'état est sur GitHub : rien n'est perdu, rien n'est
à deviner.

## Ce qu'est BITUME

Un jeu de course dans le navigateur : **une seule page HTML**, moteur maison **FERRO** (WebGPU, shaders
WGSL), tout le décor, les voitures, les sons et la musique sont **générés par le code**. Pas d'image, pas
de son, pas de police, aucun appel réseau en jeu. Version courante : **0.2.369** (`main` = `5805554`).
En ligne : `https://bitume.estrasse.fr/` en **0.2.353** ; les versions 0.2.354 à 0.2.369 attendent un GO
de David pour être déployées.

## Lis d'abord, dans cet ordre

1. `AGENTS.md` — les règles du projet et toutes les décisions de David, mot pour mot. **Il fait autorité.**
2. `REPRISE.md` — le point court : par où reprendre, lot par lot, avec les mesures et les pièges.
3. `docs/reprise/MEGA-LISTE-2026-11-29.md` — la grande liste de toutes les demandes de David, leur état
   et **l'ordre de travail**. C'est le tableau de bord ; il se met à jour à chaque lot.
4. `docs/reprise/CIEL-C1-2026-11-29.md` — le lot en cours, avec les mesures déjà faites.
5. `docs/reprise/ETAT.json` — l'état machine (versions, physique, moteur).
6. Seulement ensuite, les fichiers de `src/` utiles au lot. Ne recharge pas les archives, les anciens
   rapports ni `dist/bitume.html` (20 Mo) : ils ne servent pas à décider.

## Ta mission immédiate : terminer le lot C1

**Demande de David** (29/11) : « on doit voir lune et soleil et nuages etc ». Objectif : le soleil, la lune
et les nuages doivent être **visibles** en jeu, de jour comme de nuit, sur les neuf circuits et en Route
sans fin — pas seulement dessinés dans le shader.

**Ce qui est déjà établi** (mesuré le 29/11, détail et tableau dans `docs/reprise/CIEL-C1-2026-11-29.md`) :

- le ciel FERRO dessine bien un disque solaire, une lune et des nuages ;
- mais le soleil est à **37–53° de hauteur** sur les neuf circuits, donc **au-dessus du haut du cadre**
  dans toutes les vues : il n'est jamais visible ;
- un essai forcé à **20°** sur le circuit 0 le fait apparaître, avec de longues ombres à contre-jour
  (deux captures dans `docs/reprise/rapports/ciel-c1-2026-11-29/`) ;
- la source de la direction est `THEMES[...].atmosphere.sunDirection` dans `src/decor.js` (~ligne 78) ;
  `src/ambiance.js` la prend comme « midi », la garde pour la carte d'ombre et fait tourner le soleil
  autour pour le cycle jour/nuit ;
- `src/ferro/*` est **verrouillé** par `FERRO.lock.json` : une retouche du ciel passe par la référence
  `M4D135/FERRO`, pas par une modification locale.

**Ce que tu fais** :

1. Baisser la hauteur de midi à **18–25°** par thème dans `src/decor.js`.
2. Choisir l'azimut de chaque circuit d'après la colonne « meilleur azimut » de la fiche, **sans** mettre
   le soleil plein axe de la ligne droite principale : un soleil bas dos à la route noie la piste dans
   l'ombre. Un décalage de 30–40° donne l'astre dans le cadre et une route éclairée.
3. Vérifier la **carte d'ombre** (`src/ombres.js`, atlas de 200 m) : à 20° les ombres s'allongent, il faut
   de la couverture et pas de crénelage.
4. Vérifier le **disque, le halo et la teinte** à basse hauteur. Si le disque est trop petit, trop dur ou
   écrêté, c'est un lot **FERRO** : version qualifiée, puis propagation du verrou.
5. Vérifier la **lune** (elle ne sort qu'à `night > 0`, à la direction de midi ; son rayon est petit) et
   les **nuages** dans tous les paliers de qualité.
6. Contrôler **par vue** (poursuite, télé, cockpit à 60°, caméras embarquées, écran partagé, rétroviseurs)
   et **par moment** (jour, crépuscule, nuit, cycle de 360 s, Route sans fin). Le haut du cadre n'est pas
   le même partout : un soleil à 20° peut sortir du cadre du cockpit tout en entrant en poursuite.
7. Captures avant/après au **même endroit, même virage, même heure** pour chaque circuit touché.

**Critères de fin** : le soleil est visible au moins une fois par tour dans au moins deux vues sur chaque
circuit ; la lune est visible de nuit ; les nuages restent visibles ; les ombres ne cassent pas ; 60 images/s
sur les neuf circuits ; la suite complète garde **exactement les 47 échecs connus** de 0.2.369.

## Ensuite, la suite de la liste

Après C1, prends `MEGA-LISTE-2026-11-29.md` dans l'ordre : **N1** (voitures PNJ dans les deux sens), **R1**
(musique façon OutRun avec poste, en Route sans fin seulement), **T1 à T4** (arbres denses par biome et
saison), **V1** (Marseille d'après les vrais lieux), **V2** (Larche–Vinadio jusqu'à la place du village),
**P1** et suivants (effets GPU « film »), **S1/M2/S2–S5** (climat, grêle, saisons), **F1** (fumée des pneus
sans boules, anneau de l'onde de choc FERRO), **G5 à G7** (205 : conducteur et rétroviseur, vernis, flammes).
Un lot à la fois, du début à la fin, avec ses preuves.

## Règles non négociables

- **Jeu original.** Rien du Vroom de Lankhor : ni tracé, ni table, ni son, ni dessin, ni nom. Les mécaniques
  du genre peuvent être reprises si elles sont refaites avec notre code et nos constantes.
- **Tout est procédural.** Aucun fichier d'image ni de son ajouté au runtime, aucune police chargée, aucun
  appel réseau en jeu (seule exception : le mode « météo réelle » et le salon du jeu en ligne, déjà cadrés).
- **`src/ferro/*` est verrouillé** par `FERRO.lock.json`. Ne l'édite pas en local : corrige la référence
  `M4D135/FERRO`, qualifie, puis propage.
- **`modeles/peugeot-205-gti/` est en lecture seule.** C'est le modèle de David, fait avec ChatGPT. On
  l'intègre, on ne le modifie pas. Ne modélise jamais la 205 ni la future R5.
- **Aucune mise en ligne.** `./deposer.sh` seulement sur un GO explicite de David. Un commit poussé n'est
  pas un déploiement.
- **Le dépôt est PUBLIC.** Aucun secret, aucune clé, aucun jeton, aucune adresse privée dans un fichier.
- **Commits limités aux fichiers du lot.** Ne touche pas aux chantiers des autres branches
  (`backup-*`, `reprise/*`, `nuit/*`, `spark/*`, `q0354`, `q0355`, `bitume-wt/*`) : ce sont des sauvegardes.
- **Ne rouvre pas le titre.** David a tranché : « garde bitume pour le moment ».
- **Textes du jeu en français.** Version montée par `construire.py`, jamais à la main.

## Construire, tester, mesurer

```bash
python3 construire.py                      # assemble dist/bitume.html, monte la version si les sources changent
for t in verifications/*.test.mjs; do node "$t" | tail -1; done   # suite complète : 272 fichiers, 47 échecs connus
python3 -m http.server 8781 --directory dist                      # puis http://127.0.0.1:8781/bitume.html
```

Dans la console du jeu :

- `BITUME_JEU.reference({ circuit, graine: 31, vitesse: 30, difficulte: 1, tours: 30 })` : départ lancé à
  graine fixe, voiture du joueur à l'IA. Deux appels identiques donnent deux courses comparables.
- `BITUME_JEU.avancer(secondes, true)` : avance la séance. `BITUME_JEU.session` : l'état.
- `await BITUME_JEU.banc({ duree: 20, qualite: 'high', circuit })` : mesures p50/p95/pire.
- `BITUME_JEU.camera = (pose, cam) => ({ pos, yaw, pitch, fov })` : vue libre pour une capture.
- Volet de navigateur **visible** pour mesurer et capturer ; caché, les images sont bridées.

Le Mac de David est la référence de qualification (Chrome, WebGPU, Metal-3). Si tu travailles ailleurs,
dis-le et donne les mesures de ta machine à côté.

## À chaque lot, sans exception

1. Le code, les tests, les captures et les mesures.
2. La ligne du lot mise à jour dans `docs/reprise/MEGA-LISTE-2026-11-29.md` (état, version, commit).
3. Une entrée en haut de `REPRISE.md` : demande, fait, mesures, images, contrôles, pièges, reste.
4. `python3 construire.py`, la suite complète, puis **un commit unique** au message clair
   (`0.2.NNN : <lot>`) et `git push origin main`.
5. Un rapport court à David, en français, sans jargon inutile : ce qui est fait, ce qui est mesuré, ce qui
   reste, ce qui attend sa décision.

## Ce qui attend une décision de David (ne pas trancher seul)

- Déployer 0.2.354 à 0.2.369 ? (en ligne : 0.2.353)
- Le pilote éjecté en piste aussi, ou seulement au box ? (la voiture qui saute est remplacée en 0,65 s)
- Les rivaux doivent-ils se crasher plus souvent ?
- Le dépôt est public alors que les documents le disent privé : à trancher par lui, personne ne change la
  visibilité sans son accord.
- Confirmer la « R5 GT Turbo » et poser son modèle sur le dépôt.

Commence par lire les six documents, puis dis en trois lignes ce que tu as compris de l'état et du lot C1
avant d'écrire la moindre ligne de code. Ensuite, avance.
