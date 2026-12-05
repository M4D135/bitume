# Relecture des branches du Spark — lumière et bords

## Réception indépendante reçue le 5 décembre, en soirée

Le [rapport `72804d2`](https://github.com/M4D135/bitume/blob/72804d2/docs/reprise/rapports/spark-lumiere-bords-2026-12-05/RAPPORT.md) a été lu intégralement après sa vérification de la PR #60 sur Mac. Ses résultats précisent notre diagnostic : les parois rejoignent le terrain, la médiane GPU du rendu octa reste à 9,3716 ms au cockpit du Grand Huit, et le relais n'apporte qu'un bénéfice visuel marginal sur cette scène. La répétition du motif cuit et les contours plats/flous des imposteurs expliquent mieux le « rideau vert » que la luminance globale, déjà concordante à 0,05–0,18/255.

Le commit `389ae3d` reprend notre correctif sous son travail ; `8a8ef65` ajoute la mission d'amélioration des imposteurs. Le Spark conserve ce chantier de variation par arbre. Notre audit des 35 contrôles rouges ne modifie ni son atlas ni le relais reçu. Les verdicts S2/S3 ci-dessous concernent exclusivement les anciens brouillons de `spark/mega-20261204`, pas cette nouvelle réception.

## Historique de la première relecture

État relevé le **5 décembre 2026 à 09 h 27, heure de Paris**. Relecture indépendante du code et des tests ; aucune validation visuelle du candidat Spark n'est revendiquée.

## Références examinées

| Référence | Commit examiné | État |
|---|---|---|
| `main` | `a8bc9d4014c8e4f70b81f7a4a1bb583f3bc398f2` | Base 0.2.446 de notre travail |
| `spark/lumiere-bords-20261205` | `36cfa674e47f4f0fd72f78b7388ad90a3267464b` | Un seul commit supplémentaire : la fiche de mission, aucun correctif de code |
| `spark/mega-20261204` | `44871a1f455be161684d56ee6830db681a7467c3` | Anciens brouillons S2 et S3 examinés ci-dessous |

La mission `docs/reprise/MISSION-SPARK-LUMIERE-BORDS-2026-12-05.md` se trouve sur la nouvelle branche du Spark ; elle n'existe pas dans `main` au commit de base. La capture de David y est désignée par un chemin extérieur au dépôt, `../spark-mega-sorties/capture-david-2026-12-04-dessous-circuit.webp`. Elle n'a pas été disponible pour cette relecture.

La consigne de cette mission ChatGPT demande une branche et une PR vers `main`, sans fusion. Elle prime ici sur l'ancienne consigne générale de publication systématique d'`AGENTS.md`.

## S2 — lumière de la végétation : rejeté en l'état

Commits examinés : `05e22aa`, `29ce780`, `97d3984`, `959f68f` et `82bcbbf`. Les numéros de ligne suivants désignent les fichiers de la tête `44871a1`.

### 1. Le shader contient un appel JavaScript

[`src/forets-octa.js:155`](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/forets-octa.js#L155) ajoute `B.foretsOcta.lumiere.appliquerTeinte(base, lot.varianteForet);` dans la chaîne WGSL. Ni l'objet JavaScript `B`, ni `lot`, ni cette fonction JavaScript ne sont accessibles depuis ce shader. Le module JavaScript reste analysable parce que cet appel se trouve dans une chaîne ; cela ne valide pas sa compilation WebGPU.

**Conséquence : blocage de la compilation du shader des imposteurs.** Ce commit ne doit pas être repris.

### 2. Le fondu annoncé n'est pas raccordé au rendu

[`src/forets-octa.js:364–375`](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/forets-octa.js#L364) définit et exporte des seuils, des poids et une chaîne `WGSL_POIDS`. Ces fonctions ne sont appelées ni par la sélection réelle des lots, ni par le shader utilisé.

La sélection conserve son seuil d'origine et sa bascule binaire aux [lignes 342–348](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/forets-octa.js#L342). Les constantes de compensation de couleur ne constituent pas une mesure de continuité du rendu.

### 3. La portée d'ombre calculée n'atteint pas FERRO

[`src/ombres.js:213–215`](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/ombres.js#L213) stocke une valeur dans `etatCarte.etendue`, puis appelle toujours `rendu.precalculerOmbre(DEMANDE_CARTE)` avec le même objet qu'auparavant. Cette nouvelle propriété n'est jamais lue. Le réglage `gainImposteur: .94`, [ligne 41](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/ombres.js#L41), n'est consommé nulle part.

**Conséquence : aucune correction de portée ou d'intensité d'ombre n'est appliquée**, malgré les intitulés des commits.

### 4. La prairie perd sa borne de charge proche

[`src/prairie-proche.js:236`](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/prairie-proche.js#L236) ajoute une exclusion immédiate au-delà de 143 m, sans fondu. Ce seuil est par ailleurs sans rapport démontré avec les portées des détails de prairie, qui sont de 10, 22 et 32 m selon leur type, augmentées du rayon des groupes.

Aux [lignes 254–256](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/prairie-proche.js#L254), le poids multiplie seulement la charge comptabilisée ; les mêmes géométries restent sélectionnées intégralement. Sous 133 m, ce poids vaut zéro : `total` reste nul et le garde `if(total && total+charge>plafond)` ne peut plus refuser aucun candidat proche. La borne du nombre de groupes subsiste, mais le plafond de brins, notamment 49 000 en qualité Fine, ne protège plus cette sélection.

**Conséquence : risque de surcoût près de la caméra, sans interpolation visuelle.**

### Ce que les tests S2 vérifient réellement

`verifications/bascule-lumiere.test.mjs` exerce les nouvelles fonctions pures et vérifie la valeur exacte d'une chaîne WGSL aux lignes 80–84. Il ne compile pas le shader réel et n'exerce pas la transition du rendu. Le test du réglage d'ombre vérifie seulement que la constante vaut `0.94`.

Ces contrôles peuvent donc passer tout en laissant un shader invalide et des fonctions non raccordées. Une réception correcte doit faire compiler le shader exécuté et exercer la sélection réelle des maillages et imposteurs, puis comparer les images à pose identique.

## S3 — bords des circuits : rejeté comme correctif livré

Commits examinés : `6d0cb01`, `ae00629`, `f0f2db2` et `f89a637`. Les idées de diagnostic restent des pistes ; leur implémentation ne corrige pas la géométrie dessinée.

### 1. Les trois corrections annoncées ne sont jamais appelées

Dans [`src/decor.js`](https://github.com/M4D135/bitume/blob/44871a1f455be161684d56ee6830db681a7467c3/src/decor.js) :

- `garnitureGlissiere`, lignes 80–95, ne possède aucun appel dans le jeu ; aucun nouveau rail n'est posé.
- `sousRoute`, lignes 181–187, ne possède aucun appel ; aucun terrain ni talus n'est modifié par cette fonction.
- `avanceNappe`, lignes 208–213, ne possède aucun appel ; aucune jointure n'est prolongée.
- `nappe`, lignes 345–350, ajoute une propriété `recouvrement` qui n'est jamais lue. Le commentaire affirmant que l'émetteur applique cette extension ne correspond pas au code.

Le fichier `src/controle-bords.js` n'est pas ajouté à `MODULES` dans `construire.py` et son API n'est pas appelée par le jeu. Le contrôleur retourne `{dessous}`, alors que `garnitureGlissiere` attend `{sansBord}` : même leur raccord direct ne fonctionnerait pas.

### 2. Le calcul du talus ne suit pas la chaussée réelle

`sousRoute` calcule `fond = naturel - 0.05`. Il ignore la hauteur et le dévers de la route. Si la chaussée se trouve à plusieurs mètres du terrain naturel, cette formule abaisse encore ce terrain au lieu de remplir le vide sous la chaussée. Le test utilise seulement un terrain plat où la route est déjà à la même altitude.

### 3. Les helpers de jointure et d'audit ne couvrent pas les vrais cas

`avanceNappe` recalcule la longueur totale du tracé à chaque appel et utilise une longueur moyenne au lieu du segment concerné. Sur un tracé fermé, il exclut le dernier joint comme s'il s'agissait d'une arrivée. Un recouvrement aveugle de triangles de chaussée risquerait en outre des surfaces superposées ; il ne remplace pas un diagnostic des sommets et des faces manquants.

`controle-bords.js:20–24` referme systématiquement le dernier point sur le premier, même pour une route ouverte. Ses seules hauteurs proviennent de fonctions fournies par le test : aucun lien avec les triangles de la scène ou avec les vrais profils n'est établi.

### Ce que les tests S3 vérifient réellement

| Suite | Portée effective |
|---|---|
| `bords-dessous-decor.test.mjs` | Recopie localement `sousRoute`, `cadre` et `hauteurRoute` aux lignes 19–36 ; n'importe pas `src/decor.js` |
| `nappes-bords.test.mjs` | Recopie localement `longueurRoute` et `avanceNappe` aux lignes 4–24 ; n'importe pas `src/decor.js` |
| `glissieres-manquantes.test.mjs` | Extrait la vraie fonction `garnitureGlissiere` de la source, mais ne construit ni décor, ni glissière, ni collision |
| `glissieres-glissieres.test.mjs` | Alias qui relance la suite précédente ; aucune couverture supplémentaire |

Les deux premières suites peuvent réussir même si les fonctions correspondantes sont supprimées du jeu. Elles ne constituent donc pas une preuve de correction du circuit. La suite glissières vérifie la découpe d'intervalles, pas la présence des murs dans les images.

## Décision de reprise

**Aucun commit S2 ou S3 ancien n'est repris tel quel.** Les correctifs ChatGPT doivent s'appuyer sur les fonctions effectivement utilisées, vérifier les géométries réellement construites et compiler les shaders exécutés. Le constat d'un défaut structurel reste distinct de l'identification certaine de la capture de David, absente ici.

La branche nouvelle du Spark devra être relue dès qu'elle contiendra des correctifs, en comparant ses captures et mesures aux mêmes poses. Les interrogations des deux têtes à 09 h 27 puis **09 h 36, heure de Paris**, confirment les références du tableau initial ; aucun nouveau correctif n'y était encore publié.
