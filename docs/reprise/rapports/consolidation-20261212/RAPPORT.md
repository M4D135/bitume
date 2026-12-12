# Consolidation FERRO / BITUME — 12 décembre 2026

Ce rapport décrit le premier candidat `cb85f54` et ses preuves. La suite demandée par David reprend ensuite le `main` Spark `867af537` avec FERRO 0.3.55 ; son périmètre et ses nouveaux résultats figurent dans `docs/reprise/CHANTIER-SUITE-QUALIFICATION-20261212.md` et `docs/reprise/rapports/suite-qualification-20261212/`. Les résultats ci-dessous restent ceux du candidat initial.

## État du candidat

Travail réalisé sur `agent/chatgpt-consolidation-20261212`, depuis le `main`
`ffee270d705bc0f5fb6a7980604f77611be56f87`. Le cahier est
`docs/reprise/CHANTIER-CONSOLIDATION-20261212.md`.

Les sources produisent **BITUME 0.2.464**, moteur **FERRO 0.3.54**, physique
**p64**, véhicule F1. Les 35 fichiers verrouillés du moteur sont inchangés et
vérifiés. La propagation de FERRO 0.3.55 et les lots Spark A/B/C restent des
chantiers distincts.

La proposition versionne les sources, outils, tests et preuves. Le HTML est
reconstruit par la CI de pull request existante, sans modification de workflow.
Le build local final fait **19 870 124 octets**, **5 412 678 octets gzip**,
SHA-256 :

```text
0133ce2f068c5983bb1e649fd999afebc00db32763dfc320e0fc7037746a35e5
```

Cette branche n'a pas été fusionnée ni déployée. Le site livré n'a pas été modifié.
Le numéro .464 est celui du build de contrôle, pas une réservation de version.
La coordination demandée par David avec le Spark est ouverte dans
[l'issue 61](https://github.com/M4D135/bitume/issues/61) : sa réponse doit être
lue avant intégration dans son chantier actif.

## 1. Parcours de référence reproductible

`tools/qualification/parcours-reference.mjs` prépare Longues Ombres
(`forets-du-pacifique`) : deux départs, quatre couples météo/caméra,
rétroviseurs actifs. Les captures commandées, la cadence réelle et l'endurance
sont des mesures distinctes. La galerie et le rapport JSON enregistrent le
build, les paramètres effectifs, le moteur, la physique, le navigateur, le GPU,
la scène construite et les erreurs.

Le transport de `controle-visuel.mjs` utilise désormais les tubes DevTools.
Aucun serveur HTTP ni port DevTools n'est nécessaire. Les comparaisons refusent
des parcours ou conditions différents ; une variation de nature doit être
annoncée avec `--axe nature`. L'endurance répète les cycles dans la même page,
avec des observations du tas JavaScript et du DOM. Ces nombres ne mesurent pas
la VRAM et ne suffisent pas à prouver une fuite.

Le navigateur local a été réellement tenté avec le candidat ci-dessus. Chrome
159 refuse de démarrer avant CDP : `socket() failed: Operation not permitted`
dans son mécanisme interne de processus unique. Le rapport d'échec est conservé
dans `parcours/tentative-locale/`. **Aucun PNG, résultat GPU ni chiffre de
fluidité matérielle n'a été obtenu ici.** Les tests du protocole et du transport
n'ont pas été présentés comme une validation de pixels.

Consulter le dossier `parcours/` pour les commandes, critères et preuves. Le
témoin immédiat est `nature: origine` dans ce même candidat : le HTML livré
0.2.463 n'expose pas les nouveaux contrats d'observation requis par cet outil.

## 2. Banc de cadence : cycle de vie fiable

Le banc rejette les paramètres non finis, les durées hors limites et le mode
Auto. Il refuse un deuxième banc concurrent. Il se termine proprement quand
la page est masquée, la séance remplacée, la course quittée, le périphérique
perdu ou les images arrêtées. `BITUME_JEU.annulerBanc()` permet une annulation
explicite. Un résultat tardif ne restaure pas les réglages d'une nouvelle séance.

Les résultats distinguent les callbacks rAF des rendus principaux et ajoutent
p99, images longues, motif d'interruption et observations du tas JS. Un
échantillon absent reste `null`. Un unique rendu ne suffit pas à déclarer la
mesure complète : il faut au moins un intervalle entre rendus.

Les réglages temporaires sont restaurés à la sortie. Les séances restent des
essais, sans record ou préférence sauvegardés. `BITUME_JEU.versions` expose les
versions nécessaires aux rapports sans modifier le comportement de la partie.

## 3. Nature dirigée et déterministe

L'API facultative `nature` accepte un préréglage ou cinq réglages : `prairie`,
`fleurs`, `boisementDecoratif`, `clairieres`, `echelle`. Préréglages : `origine`,
`clairieres`, `sous-bois`, `prairie-fleurie`, `longues-ombres`.

```js
const circuit = BITUME_JEU.CATALOGUE.findIndex(c => c.id === 'forets-du-pacifique');
BITUME_JEU.reference({ circuit, nature: 'longues-ombres', qualite: 'high' });
```

Le champ historique neutre est identique sur les **7 140 échantillons** du
témoin. Les troncs solides consultent toujours ce champ historique ; les
couleurs et plantations décoratives consultent la variante dirigée.
Sur la scène Longues Ombres contrôlée, les **107 positions de `decor.arbres`**,
tous les obstacles et la géométrie du sol sont identiques. Ce nombre ne
représente pas toutes les instances arborées du rendu. Les bosquets décoratifs
passent de **2 472 à 2 264 instances** avec le préréglage testé : il s'agit d'une
variation de composition, pas d'un gain GPU mesuré.

L'herbier garde une seule palette par clé existante. Il réutilise la découpe du
sol entre directions et restitue exactement les couleurs d'origine. Le cache
de scène distingue la recette. Le transport de la Route sans fin conserve
également cette recette à travers le clonage de ses données.

Ces réglages sont disponibles aux outils et à l'API d'auteur. Aucun nouveau
menu joueur ni choix graphique par défaut n'est introduit. Les preuves et le
guide d'usage se trouvent dans `nature/`.

## 4. Réutilisation du moteur dans EMPRISE

Le lot associé est dans le dépôt FERRO, branche
`agent/chatgpt-qualification-20261212`, basé sur FERRO 0.3.55
`e90ded63001fc01b97e848de2d6043417603a3b2`.

Il corrige l'installation partielle lorsqu'un paquet est incomplet ou corrompu,
prépare et valide les fichiers avant écriture, puis publie le verrou en dernier.
Le workflow de régénération du verrou canonique est conservé.

La qualification installe réellement les modules dans un hôte isolé et vérifie
les contrats utilisés par EMPRISE. Attention : l'EMPRISE actuel utilise encore
FERRO **0.3.3**, et non 0.3.52. Les résultats distinguent donc le témoin installé,
le dernier `main` FERRO et le candidat 0.3.55. Les anciens harnais rouges restent
visibles ; les contrats actuels complémentaires ne réécrivent pas cette preuve.
Voir `docs/qualification-hotes-20261212/RAPPORT.md` dans FERRO avant toute migration.

## Validation locale et suites restantes

Les **13 suites d'intégration ciblées sont vertes** dans
`integration/resultats.json`, avec leurs journaux. Elles couvrent le banc,
les options et la restauration, l'écologie, l'identité des herbiers, leurs
saisons, le transport de nature, l'ancrage et le soleil de la Route sans fin,
les cycles de séances physiques et les outils visuels.

Après la relecture croisée, le contrôle d'un rendu unique a été ajouté et les
**11 tests du banc et de son horloge repassés**. Les tests supplémentaires du
protocole et de son transport sont consignés dans `parcours/`.
`python3 tools/check-ferro-lock.py`, `python3 construire.py` et
`git diff --check` réussissent.

La CI complète de la pull request, les captures natives Mac et la mesure GPU
matérielle constituent les validations suivantes. Aucune conclusion esthétique
définitive ou amélioration chiffrée de fluidité ne découle des seuls contrôles
Node. Le prompt de reprise destiné à Codex doit conserver cette distinction,
prendre en compte les changements Spark arrivés entre-temps et réserver toute
mise en ligne au circuit de livraison déjà convenu.
