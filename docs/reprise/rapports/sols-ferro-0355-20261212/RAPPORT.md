# Rapport sols FERRO 0.3.55 + diagnostic de la bande brune, 12 décembre 2026

Mission Claude (12/12) : propager FERRO 0.3.55 (neige sur les pentes jusqu'à ~52°), contrôler les mêmes
poses, répondre sur la bande brune d'accotement, répondre sur la bande sombre à motif régulier à gauche
de cimes-strates, CI verte puis mise en ligne consignée.

## Qualification

- FERRO 0.3.55 : shaders de Claude (`c8fdf11`→`1b7dc6b`, Naga Mac), version/verrou/dist côté Spark
  (`e90ded6`), suite FERRO **266/266**. Propagation Bitume : 35 modules identiques, verrou vérifié,
  physique p64 intacte. Build **0.2.464** (19 859 934 octets, sha256 `5489344c713896d5`).
- Suites Bitume ciblées : `decor-accotement-hiver` (5/5, nouvelle), `saisons`, `larche-chaussee-terrain`,
  `decor-cinema-et-neige`, `effets-saison`, `herbier-saisons`, `baikal-decor`, `decor-identite`,
  `chaussee-visuelle`, `bords-integration`, `saisons-circuits` — toutes vertes après le gel du voile.
- Machine : `nappes-decor` rouge en local (médianes 106–175 ms contre seuil 150 ; 46–75 ms en saine
  état) — la propagation est innocente (stash écarté : même rouge au code HEAD), gouverneur CPU à 2,808 GHz
  maximal : contention hôte partagée, pas une régression ; la CI qualifie.

## Verdicts à poses identiques (avant = 0.2.463 en production, après = 0.2.464)

Écarts moyens par canal (>8 : part de pixels) : cimes-strates 2.59/2.65/2.79 (6.85 %), cimes-neige-roche
2.55/3.00/3.56 (6.14 %), prairie-lointain 0.89/0.75/0.49 (0.02 %), prairie-mi-distance et contrôle ~0,
Marseille ~0. La neige tient mieux sur les pentes modérées (le champ enneigé progresse vers la route, la
bande gagne son grain) ; **la bande brune reste**.

## Correction du diagnostic (fait important pour Claude)

Le « restent verts [0.221, 0.361, 0.113] » du rapport sols-ferro-0354 venait d'une **extraction de
diagnostic sans le module `saisons`** (saison null → voile jamais exécuté) : artefact, pas un fait.
Mesure réelle sur la Route-des-Cimes en hiver : les 57 776 sommets d'accotement en matériau 8 sont
**déjà** teintés en neige par le voile saisonnier (`B.saisons.teinte`, famille « sol »), 57 776/57 776.
La prémisse « les sommets restent verts » est donc caduque ; aucune teinte Bitume supplémentaire n'était
nécessaire pour le matériau 8.

## Identité réelle de la bande (options du jeu : organique + neigeVolume, qualité high)

La nappe `surfaceType 'accotement'` contient TOUTES les bandes du ruban routier (chaussée comprise).
Matières mesurées près de la pose (s = 2 909) et sur le circuit :

| matériau | sommets (circuit) | rôle |
|---|---|---|
| 25 | 115 762 | congères 3D (volume neige) |
| 14.25 | 23 200 | lignes blanches organiques **et** bande large d'épaule (gravier organique [.70,.69,.63]) |
| 21.125 | 10 128 | recette asphalte organique (la chaussée) |
| 8 | 734 | résidu standard d'épaule |

La bande brune = **les sommets d'épaule en matériau 14.25** : hors de la fenêtre de la bibliothèque
(`m>7.5&&m<9.5`), ils rendent par le chemin héritage avec leur teinte de référence (gravier organique
chaud) — d'où la bande tan texturée contre la neige. Le matériau 14.25 est **partagé avec les lignes** :
aucun voile ni aucune extension de bibliothèque ne peut toucher l'épaule sans toucher les lignes, ni
réciproquement, depuis les données seules.

## Extension du voile essayée puis REJETÉE (leçon consignée)

Étendre le voile d'hiver à « toutes les matières sauf lignes et congères » a été implémenté, testé, puis
**rejeté** : la nappe d'accotement contenant la chaussée, l'extension teintait la recette asphalte 21.125
en neige — **la route devenait blanche** (captures `captures-apres-0355-REJET-chaussee-blanches`, écart
58.9 % de pixels à cimes-strates) sans corriger la bande. Repliée intégralement (`src/decor.js` restauré).
Gels ajoutés pour qu'une telle extension silencieuse ne se reproduise plus : `decor-accotement-hiver`
voile du matériau 8 en neige (hiver), 14.25 identique hiver et été, chaussée d'hiver au moins aussi
claire que la sienne, congères présentes ; oracle `saisons` restauré (exemption historique « asphalte »).

## Options pour la bande (domaine FERRO/David)

1. **FERRO** : étendre la portée de la bibliothèque à la recette d'épaule — mais le shader ne peut pas
   distinguer épaule-14.25 de ligne-14.25 (même matériau) : il faudrait un matériau distinct côté jeu.
2. **Bitume (recommandé si David veut la bande disparaître)** : re-mapper la bande d'épaule sur un
   matériau distinct au build (ex. 8 ou une recette gravier dédiée) dans les bandes du ruban, puis voile
   ou bibliothèque dessus ; oracles et tests d'accotement à adapter (mécanisme prêt : voir le gel).
3. **Voile par distance à l'axe** (épaule loin de la chaussée, lignes près) : faisable mais coût par
   sommet à évaluer.
4. **Concevoir la bande** : terre nue sous la ligne de neige à côté d'une route déneigée est réaliste ;
   David peut la vouloir telle quelle.

## Réponse à la question de Claude : la bande sombre à motif régulier à gauche de cimes-strates

**C'est voulu : la glissière.** Les glissières du circuit sont des ouvrages (jamais des nappes) :
poutre galvanisée en matériau 0, couleur [0.74, 0.76, 0.78] × patine, poteaux [0.50, 0.52, 0.54] ×
patine, patine = .80 + .30 × bruit en mode organique (mission du 6 décembre 2026 : le zinc fonce, la
rouille passe en traînes). Le « motif régulier façon traverses de rail » = les **poteaux régulièrement espacés**
des glissières (à 20 m, rapprochées à l'intérieur des virages serrés — `src/decor.js:176`). Matériau des
sommets : 0 (métal galvanisé patiné), pas un artefact de sol.

## Limites

Rendu logiciel (lavapipe) : images valables à poses identiques, pas pour la cadence. Poses fixes : ni
popping ni aliasing mesurés. CI en attente de run vert avant mise en ligne (règle du 11/12 : le Spark
déploie après CI verte, en consignant chaque mise en ligne).