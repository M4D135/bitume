# Captures — « Revoir » (lot L7), 9 décembre 2026

Build capturé : `dist/bitume.html` sha256 `11a280f9380b4c14` (0.2.454 locale, avant le correctif de
synchronisation des radios d'aide, build `4318a34fa70cb4a8` — sans effet sur la relecture).
Séance : `BITUME_JEU.reference` (graine 17017, circuit 0 « Circuit des Longues Ombres », qualité high,
solo, poursuite, sec, jour, été, départ à s = 800 m, 75 m/s), horloge rAF commandée
(`tools/controle-visuel.mjs`, `horlogeCapture(17017)`) : **aucune conclusion de performance** ne se lit
dans ces images.

Méthode d'image : `Page.captureScreenshot` détruit le périphérique WebGPU en headless SwiftShader dans ce
conteneur — y compris sur la build d'origine (`ced644023887cc65`, prouvé par la même sonde) — et le
dispositif WebGPU meurt vers la sixième image rendue ici, avec ou sans capture. Les PNG viennent donc de
la toile exportée dans la tâche qui soumet l'image (`#scene`, `toDataURL`), backend `?moteur=webgl2` ;
le HUD superposé (DOM) n'est pas dans le PNG : son texte est lu dans le DOM et consigné dans
`rapport.json` (bandeaux ci-dessous).

| Fichier | Pose | Ce qu'on y voit |
|---|---|---|
| `00-course-vivante.png` | course vivante, horloge 7,925 s | caméra poursuite du joueur, peloton devant, forêt du Pacifique |
| `01-relecture-libre-pose-H.png` | relecture gelée à la fin de l'anneau (horloge 7,9083 s), vue libre poursuite | même pose que `00` : s, d, v, cap comparés bit à bit au dernier instantané de l'anneau (`poseIdentiqueInstantane: true`) ; bandeau DOM lu : « REPLAY · pause · 2 s / 2 s · poursuite / 133 km/h · cap 355° · g −0,8 / −0,0 · rapport 3 · P8 / 12 » |
| `02-relecture-tv.png` | même gel, vue TV | caméra choisie par le réalisateur existant sur la course relue : plan `aileron`, sujet 10, motif `duel` (lu dans `S.planVu`) ; on suit la rivale filmée depuis son arceau |
| `03-relecture-ralenti.png` | ralenti ×0,25, 1,2 s avant la pose, vue TV | même caméra TV à un instant antérieur ; bandeau DOM : « REPLAY · ×0,25 · 1 s / 2 s / 229 km/h · cap 354° · g 0,1 / −0,0 · rapport 6 · P2 / 12 » |
| `04-retour-course.png` | retour à la course vivante après fermeture | horloge et états restitués à l'identique (`restitutionApresSortie: true`, horloge 7,925 s) ; la course reprend au pas où elle avait été gelée |

`rapport.json` : preuves brutes de la sonde CDP (ouvertures, poses, bandeaux DOM, plans du réalisateur,
anneau : 58 instantanés, capacité 1 200, 758 400 octets, aucune erreur de page).

Commandes reproduites par la sonde (hors dépôt, conservée pour l'intégrateur) : ouverture par
`BITUME_JEU.replay = true`, gel par `session.replay.t = BITUME.replay.fin(anneau)` et `vitesse = 0`,
vue TV par `session.replay.vue = 'tv'`, ralenti par `vitesse = .25` et `t` reculé de 1,2 s, fermeture par
`BITUME_JEU.replay = false`.