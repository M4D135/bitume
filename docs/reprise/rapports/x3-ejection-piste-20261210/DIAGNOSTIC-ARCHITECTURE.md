# Diagnostic d'architecture — empreintes du box (pilote-en-feu), 11 décembre 2026

## Constat

Les runs Qualification 48683061964 (6770f309) et 48685140606 (70edbdcc) ont échoué sur le lot 3 avec
`verifications/pilote-en-feu.test.mjs` — test « box inchangé : les mêmes bits après extraction de l'assistant
du pilote » : empreinte calculée `c5f4e8eabcab4675a76f806d749cb40962c8828118fb44c11055ecc37e958968` contre
`08ec0a702230393ad8298d25116b28b4963cbebbddd68d0356a4e79be508cb5a` enregistrée. La suite est verte sur Spark
(aarch64, Node 24.18.0 et 24.24.0, série et sous charge, 9/9) — non reproductible localement d'abord.

Les journaux de jobs et les artifacts renvoient 401 sans jeton GitHub : le workflow qualification.yml porte
désormais une annotation `::error` nommant la suite en échec **et ses six dernières lignes** — c'est par là que
le hash a été lu (run 48685140606).

## Cause — démontrée, pas supposée

1. **Reproduction exacte de la CI sous docker** : `docker run --platform linux/amd64 node:24.24.0` (qemu-x86_64
   enregistré via tonistiigi/binfmt) sur l'entrée 1 (feu 1, k 2, duree 12, 120 ips) : empreinte
   `c5f4e8ea…` — **identique au « actual » de la CI**. L'architecture (x86_64) explique donc le rouge, pas la
   version de Node ni l'image.
2. **Localisation image par image** (`outils/diag-box.mjs`, empreinte par image + lignes brutes) : divergence
   dès l'image 0, lignes 228-229, pièce « bevel » : seule la composante médiane de la rotation diffère, d'un ULP
   — `0.7147816549529433` (arm64) contre `0.7147816549529432` (x64). C'est la rotation des dalles :
   `src/equipe-stands.js:131`, `xyz(dalle.r, Math.atan2(sy*sp,cy), Math.asin(sy*cp), Math.atan2(sp,cy*cp))`.
3. **La transcendante elle-même diffère entre les builds** (`outils/probe-asin.mjs`, 2 000 entrées
   déterministes) : **19 valeurs de `Math.asin` diffèrent d'un ULP entre le Node v24.24.0 arm64 et le Node
   v24.24.0 x64** (exemple : `-0.53348599423654641` contre une valeur voisine). Même version de V8, mêmes
   entrées, builds compilés par architecture (contraction FMA / chemins fdlibm) — la différence est au niveau
   moteur, pas au niveau du code du jeu.

## Correctif — deux références par architecture, garde toujours exacte

`verifications/pilote-en-feu.test.mjs` : `EMPREINTES_BOX` porte désormais `sha: { arm64, x64 }` ; le test
compare bit à bit contre la référence de `process.arch` et refuse toute autre architecture avec l'instruction
d'enregistrer les siennes. Aucune tolérance ajoutée, aucune assertion relâchée : la comparaison reste
« les mêmes bits », une référence par machine connue.

Les empreintes x64 ont été enregistrées sous docker (node:24.24.0, même image que la CI) — l'entrée 1 étant
verifiée identique au « actual » réel de la CI, les trois autres le sont par le même mécanisme ; le prochain run
les validera sur le runner réel. Les empreintes arm64 sont celles enregistrées par l'agent x3-pilote sur Spark
(rejouées vertes ici, et reproduites par `outils/hash-box.mjs` — qui a d'abord mérité foi : sa première version
figeait `feuVoiture = 1`, corrigée, puis les quatre entrées arm64 retombent exactement sur les valeurs
enregistrées).

| arrêt | arm64 (Spark) | x64 (docker, = CI pour l'entrée 1) |
|---|---|---|
| feu 1, k 2, 12 s | `08ec0a702230393ad8298d25116b28b4963cbebbddd68d0356a4e79be508cb5a` | `c5f4e8eabcab4675a76f806d749cb40962c8828118fb44c11055ecc37e958968` |
| feu .45, k 5, 12 s | `cdaf97446357a02eeb13ac50eaa7e00ea8325ce4d9573545b83178019c65f9be` | `e98b7d8ac4360cacc92058fe6da3de8c44a18edfb717cb568fe9a74d6b3fd4bc` |
| feu 1, k 2, 12 s, 205 | `08ec0a70…` (identique à l'entrée 1) | `c5f4e8ea…` (identique à l'entrée 1) |
| feu .9, k 0, 9,5 s | `b5f6bfea7313507e154d0cb6f6937fad30e9c935c21bfb74a353f53470db0e4e` | `50708d920ff5314827b7961eecb22729f9aff11e9eddf926560be218b2d0e0fb` |

## Vérification

- Spark (aarch64), Node 24.24.0 : `pilote-en-feu` 9/9 vert (les 8 autres tests inchangés, dont les empreintes
  de référence d'origine).
- docker x86_64 (node:24.24.0) : `pilote-en-feu` 9/9 vert, « box inchangé » compris (≈ 69 s sous qemu).

## Outils (preuves-pilote/outils/)

- `diag-box.mjs` — empreinte image par image + lignes brutes d'une image (`BITUME_IMG`), pour localiser une
  divergence entre architectures.
- `hash-box.mjs` — empreinte complète d'un arrêt (env `FEU`, `KK`, `DUREE`, `TYPE`) : c'est la méthode
  d'enregistrement pour une nouvelle architecture.
- `probe-asin.mjs` — sonde des transcendantes entre builds (2 000 entrées déterministes).

## Portée

Seule cette suite compare les empreintes de rendu à des constantes enregistrées sur une seule machine.
Les témoins de déterminisme (p64) portent leur champ `architecture` et ne comparaient pas de transcendantes
architecture-dépendantes dans leurs scénarios (la CI les vertes) ; `nappes-decor` (médiane de trois mesures,
seuil 150 ms) est un seuil de temps sous runners — marge locale de 2 à 3, garde non retouchée.