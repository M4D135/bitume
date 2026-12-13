# Migration du contrôle météo vers les vitrages 3D — 12 décembre 2026

## Conclusion et portée

Les cinq gardes rouges du portrait poursuite de la CI **48967783617** lisent encore le contrat de l'ancienne lentille plein écran. Le jeu exécuté a déjà remplacé cette lentille par les dépôts propres au saute-vent 3D de chaque voiture. Le lot raccorde l'outil au code réel, sans changer le runtime, les shaders, le verrou FERRO, les positions, les conditions, la caméra prescrite ou le nombre d'images.

La nouvelle preuve observe la collecte acceptée par FERRO, le véritable appel de dessin, les transferts `writeBuffer`, leur contenu et leur attribution à la voiture suivie. Un compteur positif retourné par une méthode ne suffit pas. La sonde n'ajoute aucune commande GPU. Elle entoure temporairement les appels de qualification et conserve leur receveur, leur arité, leurs arguments supplémentaires, leur résultat et leurs exceptions.

**Cette validation de commandes ne prouve pas à elle seule les pixels de chaque goutte.** Le prochain passage navigateur doit encore produire les trois images et sa preuve de présentation, puis être inspecté. Aucune nouvelle capture navigateur ni mesure matérielle n'a été exécutée dans ce lot local.

## Provenance du diagnostic

Le rapport historique fenêtre/blit exécutait le source **473819df1189c801fa81ce3c30c6148121fc85a7**, BITUME `0.2.465`, sous Chrome 158 / WebGPU Google SwiftShader. Son HTML reconstruit fait **19 870 777 octets**, SHA-256 `62d143916b45b1feb72610149365d1a715247562ab4f05a10bd00f8abdbc5db1`.

Les observations à **6,1 / 6,2 / 6,3 s** contiennent une course saine, des voitures à **83,33333333333333 m/s**, zéro perte GPU et un saute-vent mouillé (`mouillage` de **0,939621 à 0,939288**). La preuve supplémentaire à 6,4 s valide la présentation de cette dernière image. Elle ne requalifie pas rétroactivement les trois screenshots historiques.

La comparaison SHA-256 de huit fichiers de runtime/tests d'intégration contre `473819df` est consignée dans [PROVENANCE.json](PROVENANCE.json). Tous sont identiques lors de cette lecture, notamment `jeu.js`, `voiture.js`, `saute-vent-webgpu.js`, `graphismes.js` et le renderer FERRO. Les points de code ci-dessous se rapportent donc aux sources effectivement exécutées, pas seulement au HEAD ancien du worktree.

| Garde historique rouge | Pourquoi elle échoue | Preuve actuelle conservée ou ajoutée |
|---|---|---|
| Qualité rendue | `S.vitreContexte.qualite` n'est plus renseigné | Profil résolu `J.profil.palier`, photographié pendant le vrai `rendu.draw` ; aucune substitution depuis `S.reference` |
| Optique WebGPU inactive | `J.vitres.j1` est maintenant un état de voiture, sans champ `backend` | Périphérique du renderer, pipeline de saute-vent réellement lié et appels GPU observés |
| Visière non préparée/dessinée | Les champs `pret`, `dessins`, `etapes` de la lentille n'existent plus | Collecte du vrai mesh, mises à jour réellement reçues, buffers réellement transférés et `pass.draw` réellement appelé |
| Allure différente de 300 km/h | La vitesse a quitté `vitreContexte` | Vitesse du verre comparée à celle de la voiture, à l'argument de `sauteVentWebGPU.avancer`, au flux encodé et à la consigne stricte de 300 km/h |
| Dépôts non visibles | `eau` appartient à l'ancien diagnostic ; les canvas `#vitre` et `#vitre2` ont été retirés | `mouillage > 0,05` sur le bon verre et dans ses instances GPU, panache et humidité source conservés, absence de toile de lentille parasite |

`src/jeu.js` avance l'eau une fois par voiture dans `majEauCarrosserie` (vers la ligne 1571). `dessinerMeteo` (vers 1632) ne fournit plus que `abri`, `pluie` et `embruns` au contexte historique. `J.vitres` (vers 9449) renvoie les vrais `surfaceVerre` des modèles. Le test d'intégration actuel exige expressément l'absence de canvas `#vitre` et la persistance des dépôts pendant les changements de caméra.

Dans FERRO, `fx.surfaceGPU.collecter(mesh)` reçoit les vitrages dans `webgpu-renderer.js` ; `surface.dessiner(pass, vue, overlay)` émet leurs commandes. Le code `saute-vent-webgpu.js` transfère 24 Float32 par instance, notamment mouillage, flux, phase, identité de voiture et neige. Le contrôle utilise ce contenu observé. La tolérance de 2 × 10⁻⁶ ne concerne que la conversion du nombre JavaScript vers Float32 ; le seuil de dépôt 0,05 et la tolérance de vitesse du scénario restent inchangés.

## Migration explicite et limites des scénarios

Le rapport initial porte maintenant le contrat `bitume-vitrages-3d-v1` lorsqu'un vrai état `surfaceVerre` est installé et observé. Les anciens rapports ne changent pas de contrat. La fixture publique `verifications/fixtures/vitrages-3d-historique-473819df.json` extrait seulement les champs utilisés par le validateur, sans modifier leurs valeurs : **les cinq erreurs historiques sont toujours reproduites exactement**.

- **Cockpit :** le verre est collecté dans la passe proche et reçoit la vraie copie de scène résolue ; la source de scène et le groupe correspondant sont exigés.
- **Poursuite :** le verre est une surface du monde. Le chemin actuel ne lui passe pas la copie réfractive du cockpit ; le contrôle exige ce dessin du monde et ses propres données, sans inventer une copie de scène inexistante.
- **Duo :** chaque liste de rendu identifie sa vue ; caméra, modèle, état actuel, vitesse, collecte et données GPU sont contrôlés séparément. Copier J1 à la place de J2 est refusé.
- **Hélico sous la pluie :** l'eau reste sur la voiture. La suppression d'une lentille sur la caméra extérieure n'implique plus de sécher le saute-vent. Cette migration est annoncée dans les métadonnées et testée séparément ; le cas sec doit toujours rester sec.
- **Pause :** une source avancée sans nouveau dessin ne réutilise pas la preuve GPU précédente. Les gardes historiques d'horloge pause/reprise restent présentes.
- **Impact individuel `pluie-impact-arceau` :** blocage explicite avant la recherche. Le pool natif de 112 particules et sa chronologie de naissance ne sont plus fournis par le saute-vent procédural actuel. Le cas est conservé ; aucune particule, identité, phase d'impact ou réussite n'est inventée.

Le lot ne déclare pas migrées les autres gardes spécialisées de l'ancien pool de lentille dans les campagnes pluie, couverts et pluie-abris. Les campagnes peuvent donc encore refuser leurs qualifications sur ces contrats. Leur catalogue et leurs seuils ne sont pas supprimés pour les faire réussir.

## Raccords des clients

`expressionInitialisationMeteo(s)` sérialise ensemble le préparateur et la sonde, sans dépendance de module cachée dans la page. Tous les clients ont été relus par `rg` et raccordés : campagne météo, diagnostic WebGPU, couverts, pluie-abris. Le préparateur propre à la démo n'est pas le préparateur météo et reste inchangé.

Le raccord pluie-abris omettait l'identité demandée par l'initialiseur depuis le lot catalogue `473819df` : il ne passait que `{vitesse:0}`. Il transmet maintenant `{circuitId:s.circuitId, vitesse:0}`, en reprenant l'identité déjà portée par chacun des huit scénarios. Le callback a été placé dans les options du scénario pour tester la vraie expression appelée par la campagne. Le nouveau témoin exécute cette expression pour les huit cas et refuse toujours un autre circuit. Ce défaut de raccord existait à l'entrée de ce lot ; il n'est pas présenté comme nécessairement antérieur à toute la consolidation du 12 décembre.

## Vérification

La commande exacte du job dédié est conservée dans [tests.log](tests.log) : **79/79**, zéro échec et zéro skip, en **37,24 s** dans cet environnement.

```bash
node --test verifications/captures-meteo*.test.mjs verifications/vitrages-3d*.test.mjs verifications/controle-visuel*.test.mjs
```

Les tests de vitrage exécutent les vrais modules de modèle, sillage et saute-vent, ainsi que l'avancement extrait du vrai `jeu.js`, sur un périphérique instrumenté. Ils ne compilent pas le WGSL sur un GPU natif. Le test de sérialisation installe la sonde dans un contexte séparé, puis observe le vrai encodeur.

Les contre-exemples couvrent notamment : mauvais profil malgré une référence demandant `high`, mauvais joueur, mauvaise caméra, vitesse incohérente, état périmé, avancement absent, collecte absente, pipeline absent, faux résultat annonçant un draw sans l'émettre, absence de transferts, eau différente dans le tampon, absence de copie scène en cockpit, lentille parasite et perte GPU. Deux instances font elles aussi 192 octets : leur transfert ne doit pas être pris pour les uniformes de caméra ; ce défaut est rejeté par un témoin qui enlève uniquement le transfert d'uniformes dans une copie isolée du vrai module.

Le contrôle indépendant a signalé que le premier wrapper de `dessiner` imposait trois arguments. Le correctif remplace uniquement le premier argument par le proxy observateur, en conservant la liste originale complète. Le témoin à deux et quatre arguments vérifie l'arité, le receveur, une sentinelle supplémentaire et le résultat.

Les deux clients raccordés ont aussi leur vérification ciblée dans [clients-tests.log](clients-tests.log) : **20/20**, sans skip. Le détail final de la commande principale et les empreintes des fichiers sont consignés dans `PROVENANCE.json` et `FICHIERS.json`.

## Essai navigateur borné à reprendre après revue

Le workflow `.github/workflows/qualification-meteo-actuelle.yml`, préparé séparément par l'orchestrateur, appelle le même scénario **`sillage300-portrait-poursuite`**, avec **60 pas de chauffe de 0,1 s, trois images, 540 × 960, 300 km/h, pluie ambiante nulle et chaussée mouillée**. Le profil de présentation reprend le témoin fenêtre/blit et Xvfb 1280 × 1024.

```bash
xvfb-run -a -s '-screen 0 1280x1024x24 -nolisten tcp' \
  node tools/qualification/diagnostic-capture-webgpu.mjs \
  --html dist/bitume.html --sortie qualification/fenetre-blit \
  --chrome /usr/bin/google-chrome --variante fenetre-blit
```

Aucun port, serveur ou API supplémentaire du jeu. La lecture native `file://` et CDP pipe est conservée. Le diagnostic historique conserve sa preuve finale hors séquence et son avertissement sur les trois screenshots ; cette migration n'en étend pas la portée. Une garde refusée conserve un code de sortie non nul et ses preuves.

## Fichiers à intégrer

Outils modifiés : `tools/captures-meteo.mjs`, `tools/qualification/diagnostic-capture-webgpu.mjs`, `tools/captures-couverts.mjs`, `tools/captures-pluie-abris.mjs`.

Outil nouveau : `tools/qualification/vitrages-3d.mjs`.

Test modifié : `verifications/captures-pluie-abris.test.mjs`.

Test et fixture nouveaux : `verifications/vitrages-3d.test.mjs`, `verifications/fixtures/vitrages-3d-historique-473819df.json`.

Preuves documentaires : ce dossier `migration-vitrages-3d/`. Le workflow dédié appartient au lot de l'orchestrateur. Aucun commit, push, déclenchement CI, changement de runtime ou de build n'est réalisé par ce lot local.
