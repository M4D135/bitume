# Nature dirigée — comparaison visuelle qualifiée

12 décembre 2026. Lot de code `9efa46daaa835b08a54ac3e8ffded09781ea6194`, branche `qualification/nature-dirigee-20261212`.

**Les cinq ambiances sont comparables sur les deux poses retenues.** Le workflow termine avec sept jobs réussis ; ses 87 tests de préparation passent, sans échec ni test ignoré. Les 30 images ont chacune leur preuve de canvas. L'agrégateur relancé localement sur les artefacts téléchargés confirme les quatre comparaisons avec `origine`, sans aucun écart de conditions ni de trajectoire. Aucun job n'a été relancé et aucun code n'a été modifié pendant cette revue.

- [Workflow et sept jobs](https://github.com/M4D135/bitume/actions/runs/48969960749)
- [Galerie complète des trente images](comparaison-nature/index.html)
- [Rapport machine de la CI](comparaison-nature/rapport.json)
- [Contrôle local des artefacts et des preuves](VERIFICATION-LOCALE.json)

## Provenance et conditions

| Élément | Valeur contrôlée |
|---|---|
| Jeu / moteur / physique | `V0.2.465` / FERRO `0.3.55` / `p64` |
| PhysX | `5.12.0`, disponible et prêt dans les captures |
| Circuit effectif | Longues Ombres, ID `forets-du-pacifique` |
| Véhicule | Monoplace F1 |
| Départs sélectionnés | 2 300 m et 5 200 m |
| Conditions | Été, jour, sec, poursuite, qualité `high`, décor enrichi |
| Graines | Référence `17017`, circuit `11` |
| Images | 3 par pose et ambiance ; temps `0.25`, `0.30`, `0.35` s |
| Séquence | Pas commandé de `0.05` s ; quatre images de chauffe |
| Présentation | 960 × 540, fenêtre Xvfb, WebGPU logiciel SwiftShader, profil `fenetre-blit` |
| Attente GPU par pas | Désactivée |
| Build commun | Un HTML commun aux cinq jobs, reconstruit deux fois à l'identique |

SHA-256 de l'HTML commun :

```text
62d143916b45b1feb72610149365d1a715247562ab4f05a10bd00f8abdbc5db1
```

Le protocole général conserve ses valeurs par défaut dans la section `protocole` des rapports ; les valeurs réellement sélectionnées pour ce lot sont les deux entrées du `plan` et les paramètres des captures. Elles sont vérifiées par l'agrégateur. Aucun profil de jeu par défaut n'a été changé.

## Intégrité et présentation

| Contrôle | Résultat |
|---|---|
| Sept archives téléchargées | SHA-256 conformes aux empreintes publiées par GitHub |
| Cinq artefacts individuels / artefact final | Tous leurs fichiers de nature sont identiques |
| Agrégateur CI / agrégateur local | JSON identiques après retrait de leur seule date d'exécution |
| Images comparées | 30 sur 30 |
| Pièces PNG conservées | 90 : 30 captures avec interface, 30 exports bruts, 30 présentations sans interface |
| Preuves brut / présentation | SHA-256, tailles, index et temps contrôlés ; mesures recalculées depuis les PNG |
| Écart des moyennes RGB brut / présentation | Zéro pour chaque bloc des 30 images |
| Comparaison exacte des pixels RGB après décodage | Aucun pixel RGB différent sur les 30 paires ; alpha du canvas entièrement opaque |
| Pixels classés noirs par la mesure | Zéro dans les 60 PNG brut et présentation |
| Santé WebGPU des dix séquences | Aucun périphérique perdu, rejet, erreur WebGPU ou erreur de sonde ; aucun événement omis |
| Erreurs, alertes et avertissements des captures | Listes vides dans les dix rapports |
| Comparaisons avec `origine` | Quatre sur quatre comparables, sans écart de paramètres ou de trajectoire |

La vérification de chaque image est rattachée à son instant dans la séquence. Aucune preuve prise après la séquence n'a servi à qualifier une image antérieure. Le rapport technique conserve le statut `comparable-revue-artistique-requise` ; il ne déduit pas de note esthétique des moyennes de couleurs.

Pièces : [vérification locale](VERIFICATION-LOCALE.json), [comparaison exacte des pixels](RGB-PIXELS.json), [santé des dix séquences](SANTE-10-SEQUENCES.json), [journal de l'agrégateur CI](comparaison-job.log), [agrégateur local](comparaison-locale/rapport.json), [outils locaux identiques aux blobs publiés](outils-publies.json). Les exports bruts sont encodés en RGBA et les présentations en RGB ; leurs empreintes de fichier peuvent donc différer malgré des couleurs identiques pour chaque pixel.

## Arbres, collisions et sols

La préqualification du même commit construit le décor réel en `high` et en été, avec la végétation, les matières, les sols procéduraux, l'herbier WASM et les détails progressifs préparés. Les cinq préréglages conservent exactement les arbres physiques, obstacles, mobiles PhysX, limites, géométrie des sols et géométrie du circuit. Ces identités viennent des contrôles du générateur ; elles ne sont pas déduites d'une ressemblance entre images.

| Préréglage | Arbres physiques identiques | Bosquets décoratifs produits sur le circuit |
|---|---:|---:|
| `origine` | 1 952 | 6 464 |
| `clairieres` | 1 952 | 5 262 |
| `sous-bois` | 1 952 | 6 424 |
| `prairie-fleurie` | 1 952 | 5 546 |
| `longues-ombres` | 1 952 | 6 056 |

Les bosquets comptés sont décoratifs. Leur quantité globale ne décrit pas la densité visible à chaque pose. La couleur du sol et le couvert végétal peuvent changer ; la géométrie contrôlée du sol reste identique.

Les empreintes exactes, signatures de direction et options utilisées sont dans [identites-high-ete.json](build/identites-high-ete.json). Le [journal de préqualification](build/prequalification.log) conserve les 87 résultats.

## Lecture visuelle

Les quinze présentations à 2 300 m ont été inspectées par `nature_dirigee` ; les quinze présentations à 5 200 m par `parcours_reference`. Les trois instants de chaque ambiance ont été vus. La lecture ci-dessous concerne ces poses, cette lumière et cette résolution.

| Ambiance | À 2 300 m | À 5 200 m |
|---|---|---|
| `origine` | Accotements bruns largement ouverts ; quelques petites plaques vertes à gauche et une bande de plantes sur la droite. | Bande herbeuse surtout à mi-distance à gauche ; bas-côté droit largement nu. |
| `clairieres` | Les plantes proches deviennent très rares ; composition plus dégagée, proche de `longues-ombres` à cette pose. | Zone médiane gauche plus ouverte, mais grosses touffes au premier plan des deux bords. |
| `sous-bois` | Couvert dense et continu sur les deux accotements ; changement immédiatement perceptible. | Accotements locaux presque nus, contraste net avec le témoin et `clairieres`. |
| `prairie-fleurie` | Couvert dense des deux côtés, voisin de `sous-bois` ; nuances plus jaunes et petites différences de silhouettes. | Nappe verte et petits éléments jaunes en rangées sur la droite ; gauche largement nue. |
| `longues-ombres` | Accotements très ouverts, quelques différences de couvert au loin ; proche de `clairieres`. | Couvert herbacé dense et continu des deux côtés ; régularité des rangées très visible. |

Les routes, voitures, cadrages et silhouettes forestières restent alignés. Les différences portent bien sur le décor végétal et sa répartition. Le changement de classement entre les deux poses est réel : le réglage d'échelle déplace les motifs dans l'espace. Un préréglage ne garantit donc pas une densité locale supérieure à un autre en tout point du circuit.

Les trente images ne montrent ni rupture franche de composition, ni image noire, ni bloc transitoire évident. Les trois instants d'une pose couvrent seulement 0,10 s : cette observation ne qualifie pas l'absence de surgissement de végétation pendant un tour ou une conduite prolongée.

### Ce que ces images permettent de décider

La direction artistique est désormais observable et reproductible : les réglages produisent des variantes perceptibles, tout en conservant la trajectoire et les éléments physiques. Les deux poses sont utiles ensemble. À 2 300 m, elles séparent surtout les variantes très ouvertes des couverts denses ; à 5 200 m, elles révèlent une autre répartition spatiale et des différences plus marquées entre plusieurs préréglages.

La finition visuelle reste à travailler. Les grandes nappes ont des bords assez rectilignes ; les plantes proches sont anguleuses, répétitives et parfois disposées comme des rangées de culture. Les grands aplats bruns ou verts accentuent cette régularité. Le caractère « fleuri » est peu lisible comme tel à 960 × 540. À 2 300 m, `sous-bois` et `prairie-fleurie` se ressemblent beaucoup, tandis que `clairieres` et `longues-ombres` forment une autre paire assez proche. Ce sont des observations de rendu, sans attribution nouvelle au moteur ou aux lots de Spark.

Ces résultats justifient une revue d'auteur des cinq variantes. Ils n'établissent ni le photoréalisme, ni un choix définitif de préréglage pour le joueur. Aucun changement de défaut n'est proposé par ce rapport.

## Portée et conservation

Cette exécution est une comparaison visuelle déterministe en rendu logiciel. Elle ne mesure pas la cadence sur Mac, Spark ou un GPU matériel. Elle couvre deux courtes séquences en été et au sec, pas toutes les saisons, toutes les météos ni un tour entier.

Le dossier conserve les 90 PNG, les galeries, rapports et journaux utiles. L'HTML du jeu de 19 870 777 octets est volontairement absent de ces preuves Git. Il reste dans [l'artefact complet du run](https://github.com/M4D135/bitume/actions/runs/48969960749/artifacts/16615148230) et se reconstruit depuis le commit publié, avec l'empreinte indiquée ci-dessus. L'expiration annoncée de l'artefact est le 26 décembre 2026 ; les images et rapports de ce dossier sont destinés à la branche de preuves durable gérée par la racine.
