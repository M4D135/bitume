# Relais Codex — BITUME / FERRO — 12/12/2026

Rédigé par Claude (Claude Code, Mac) à la demande de David, pour que Codex reprenne le rôle de
cockpit Mac du chantier photoréalisme de BITUME. Ce document décrit l'état du 12/12 et vieillit
vite : **vérifier l'état réel (§ 4) avant toute action**.

## 1. Ton rôle

- Le **Spark** fait le gros du travail : code, tests, captures, versions, propagation, mises en
  ligne. Il tourne dans OpenCode (Qwen4 35B-A3B NVFP4), dans la session tmux `opencode-bitume`.
- **Toi, sur le Mac**, tu cadres le Spark, tu fais ce qu'il ne peut pas faire, tu vérifies ce
  qu'il rend et tu relaies les décisions de David :
  1. régénérer les shaders WebGPU (Naga, qui demande cargo, absent du Spark) dès que du GLSL change ;
  2. mesurer sur le vrai GPU du Mac (Chrome WebGPU) ;
  3. vérifier commit, CI, captures et page en ligne avant d'annoncer quoi que ce soit à David.
- Économie de tokens (David, 02/10) : messages courts au Spark, pas de relecture ni de nouveau test
  sans raison, pas de rafale de sous-agents.

## 2. Décisions de David (datées, elles priment)

| Date | Décision | Note KBZA |
|---|---|---|
| 10/12 | Priorité photoréalisme : sable, terre, relief, plus de reflets sur la terre, montagnes à refaire, bras du cockpit crédibles (référence F1 2026), caméra plus près du volant, PhysX exploité. RT matériel et DLSS 5 impossibles dans un navigateur (expliqué à David), alternatives à proposer | — |
| 11/12 | Le Spark met Bitume en ligne lui-même après CI verte, en consignant chaque mise en ligne (REPRISE, version, run CI) | `bitume-spark-mise-en-ligne-autonome-20261211-v1` |
| 11/12 | X3 : un choc fatal élimine le joueur par défaut, sauf niveau « arcade » ; mode course seulement | `bitume-x3-joueur-fatal-sauf-arcade-20261211-v1` |
| 12/12 | « On avance » : lot A/B/C (arbres, fovéal, flou de distance) confié au Spark, voir § 5 | — |

## 3. Où sont les choses

| Quoi | Où |
|---|---|
| Bitume (le jeu) | GitHub `M4D135/bitume`, branche `main` ; en ligne https://bitume.estrasse.fr |
| Clone Bitume du Mac | `/Users/david/Documents/Codex/2026-12-02/files-pasted-by-the-user-tu/work/bitume-claude-radar` (HEAD détachée sur `origin/main` ; pour pousser des docs : `git push origin HEAD:main`, rebaser si refusé) |
| FERRO (le moteur) | GitHub `M4D135/FERRO`, branche de travail `claude/ferro-sols-20261210` |
| Clone FERRO du Mac | `~/Projects/ferro-claude-sols` (branche locale `codex/ferro-sols-photo-20261210`, avancée en avance rapide sur la branche ci-dessus) |
| **À ne pas toucher** | `~/Projects/ferro` : autre chantier en cours (vernis carrosserie, fichiers non suivis) |
| Spark | `ssh spark` ; clone `/home/m4d135/work/bitume-qwen-20261117/bitume` ; tmux `opencode-bitume` |
| Missions écrites pour le Spark | `docs/reprise/MISSION-SPARK-*.md` (dépôt Bitume) |
| Rapports du Spark | `docs/reprise/rapports/<lot>/` : `RAPPORT.md`, captures avant/après aux mêmes poses, mesures |
| État tenu par le Spark | `REPRISE.md`, `docs/reprise/MEGA-LISTE-2026-11-29.md`, `docs/reprise/ETAT.json`, `AGENTS.md` (section « Mettre en ligne ») |

## 4. Vérifier l'état réel (à faire en premier)

```bash
ssh spark 'tmux capture-pane -p -t opencode-bitume -S -60' | grep -v '^\s*$' | tail -40
git -C ~/Projects/ferro-claude-sols fetch -q origin
git -C ~/Projects/ferro-claude-sols log --oneline -5 origin/claude/ferro-sols-20261210
B=/Users/david/Documents/Codex/2026-12-02/files-pasted-by-the-user-tu/work/bitume-claude-radar
git -C "$B" fetch -q origin && git -C "$B" log --oneline -8 origin/main
curl -s https://bitume.estrasse.fr/ | grep -c '0\.2\.463'   # remplacer par la version annoncée
```

Parler au Spark (s'il travaille, OpenCode met le message en file, marqué `QUEUED`) :

```bash
ssh spark bash -s <<'EOF'
msg="Message de Codex (JJ/MM) : ..."
tmux send-keys -t opencode-bitume -l "$msg" && tmux send-keys -t opencode-bitume Enter && echo envoye
EOF
```

Messages en ASCII simple, sans accents ni guillemets doubles (c'est ce qui a toujours fonctionné),
signés « Message de Codex ». Un message = une demande complète et vérifiable.

## 5. État au 12/12

**En ligne : Bitume 0.2.463 avec FERRO 0.3.54.**

- 0.2.461 : bibliothèque de sols photoréalistes (six couches procédurales 512² cuites au démarrage :
  sable, terre, roche, prairie, gravier, neige ; anti-répétition, relief, roche à deux échelles,
  sols mats sans reflets, perspective aérienne) ; cockpit (avant-bras droits, os .33/.27, champ
  vertical 58°, +4° au plus en vitesse, caméra 3 cm plus près du volant).
- 0.2.462 : X3, pilote éjecté en piste après un choc fatal.
- 0.2.463 : FERRO 0.3.54 (sols sur toutes les familles 8 et 9 du terrain, strates irrégulières,
  neige plus claire).

**En cours chez le Spark, dans cet ordre :**

1. **Bande brune d'accotement en hiver** (pose cimes-strates, côté droit). Cause : les sommets de
   la nappe d'accotement restent verts `[0.221, 0.361, 0.113]` en hiver alors que le terrain voisin
   passe en neige ; FERRO choisit donc prairie sur le plat et roche nue sur le talus.
   - Bitume : la teinte des nappes d'accotement suit la saison comme le terrain voisin.
   - FERRO `1b7dc6b` (shaders 0.3.55 déjà régénérés sur le Mac) : sous une teinte de neige, la
     neige tient jusque vers 52° au lieu de 37°. Le Spark fait version 0.3.55, verrou, dist,
     suites, propagation, captures, CI et mise en ligne.
   - Question posée au Spark : côté gauche de cimes-strates, une bande sombre à motif régulier
     façon traverses longe la piste ; quel matériau, et est-ce voulu ?
2. **Lot A/B/C** (en file chez le Spark) : A) arbres sans saut de LOD (fondu tramé entre niveaux,
   hystérésis des seuils, `render-shared.js`) ; B) rendu fovéal moins visible (biais de détail
   périphérique plus doux, `detail-peripherique.js`) ; C) flou de distance réaliste, rien au
   premier plan. FPS et captures avant/après aux mêmes poses. Si du GLSL change, le Spark pousse
   le diff GLSL sur une branche et te prévient : à toi de régénérer (§ 6).

Quand le Spark annonce une fin, vérifier : commit présent sur origin, run CI vert cité, version
servie en ligne, captures avant/après aux mêmes poses, verdict chiffré. Puis l'annoncer à David en
séparant ce qui est appliqué, validé, poussé, en ligne ou bloqué.

## 6. Procédure shaders (Mac uniquement)

Le GLSL de `src/ferro/renderer.js` est compilé en WGSL par Naga 30 (compilateur construit par cargo
dans `build/webgpu-compiler-target`) ; la sortie est `src/ferro/webgpu-shaders.js`.

```bash
cd ~/Projects/ferro-claude-sols
git fetch -q origin && git merge --ff-only origin/claude/ferro-sols-20261210
# appliquer le diff GLSL (celui du Spark ou le tien) dans src/ferro/renderer.js
python3 tools/webgpu-shaders.py
node --test --test-reporter=tap tests/ferro/renderer-ombres-photo.test.mjs \
  tests/ferro/renderer-bootbake-webgpu.test.mjs | grep -E '^# (pass|fail)'   # attendu : pass 20, fail 0
git add src/ferro/renderer.js src/ferro/webgpu-shaders.js   # + src/ferro/wgsl/boot_bake.wgsl s'il a changé
git commit -m "FERRO 0.3.xx (shaders) : ..."
git push origin HEAD:refs/heads/claude/ferro-sols-20261210
```

Ensuite, message au Spark : version, verrou, dist, suites, propagation, captures, CI, mise en ligne.

Règles :

- **Le chemin WebGL2 ne doit pas bouger.** Ce qui est propre à WebGPU va dans
  `#ifdef FERRO_GROUND_LIBRARY … #endif`, macro définie seulement par `tools/webgpu-shaders.py`
  pour les programmes `world` et `worldPhoto`. L'oracle `renderer-ombres-photo` compare la trace GL.
- Le calcul natif WGSL est dans `src/ferro/wgsl/boot_bake.wgsl` (cuisson au démarrage, dont
  `ground_base`, la bibliothèque de sols).
- Mesure GPU de la cuisson : `python3 tests/ferro/boot-bake-webgpu.py --runs 12` (Chrome WebGPU
  réel). Budget `BUDGET_MS` = 6 ms ; mesure actuelle 4,6 ms, une seule fois au démarrage
  (0,27 ms avant la bibliothèque de sols).
- Contenu procédural seulement (`contentPolicy` de FERRO) : aucune image ni asset importé.
- Cycle moteur complet (AGENTS.md de FERRO), que le Spark sait faire : version dans `FERRO.json`,
  verrou, `python3 tools/build.py`, `node --test tests/ferro/*.test.mjs tests/recipes.test.cjs`,
  propagation `tools/install-ferro.py`, puis côté Bitume `python3 tools/check-ferro-lock.py` et
  `python3 construire.py`.

## 7. Points ouverts pour David

- FERRO 0.3.53 à 0.3.55 sont en production dans Bitume mais pas fusionnés dans le `main` de FERRO
  (qualification EMPRISE et hôtes pas faite). À lui de dire quand.
- Captures du cockpit et des sols à juger : `docs/reprise/rapports/sols-cockpit-20261210/`.
- Lots suivants à lui proposer avant de les lancer : PhysX exploité (objets de bord de piste, bac à
  graviers, roues détachées), ombres et occlusion du relief par marche de rayons sur la carte de
  hauteur, illumination globale en espace écran (SSGI), suréchantillonnage temporel (type FSR 2 ou
  TSR). Rappel déjà fait à David : pas de RT matériel en WebGPU, DLSS 5 seulement en natif sur
  RTX 50.

## 8. Pièges connus

- Ne jamais lancer de grep sur `src/ferro/webgpu-shaders.js` : lignes géantes, plus d'1 Mo en sortie.
- zsh : citer les motifs (`--include='*.js'`) ; ugrep refuse les longs motifs `.{0,200}` : passer
  par Python.
- Le Spark n'a pas cargo : aucune régénération WGSL possible chez lui.
- Le Spark peut annoncer « fait » trop tôt ou se tromper de cause : vérifier le commit, le run CI,
  la version servie et les captures.
- Commits limités aux fichiers de la tâche ; préserver les changements concurrents.
- Aucun secret affiché ni écrit ; aucun service, tunnel, port ou daemon sans demande de David ;
  `spark crew` est supprimé, ne pas le réinstaller ; `MEMORY.md` et `INDEX.md` de KBZA ne
  s'éditent que depuis le Spark.
- KBZA : `kbza context "bitume …"` pour le contexte ; `kbza note` avec un id stable pour consigner
  une décision ou un résultat.
