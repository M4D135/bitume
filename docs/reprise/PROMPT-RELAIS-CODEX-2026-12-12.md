# Prompt de relais Codex — BITUME / FERRO — 12/12/2026

Ouvrir Codex sur le dossier
`/Users/david/Documents/Codex/2026-12-02/files-pasted-by-the-user-tu/work/bitume-claude-radar`,
puis coller le texte ci-dessous.

---

Tu prends le relais de Claude comme cockpit Mac du chantier photoréalisme de BITUME (jeu WebGPU,
moteur FERRO). Réponds-moi en français, court.

1. Récupère la dernière version du dépôt (`git fetch origin`) puis lis en entier
   `docs/reprise/RELAIS-CODEX-2026-12-12.md` dans `origin/main` : rôles, chemins, procédures,
   pièges.
2. Lance `kbza context "bitume photoréalisme sols spark relais codex"` et lis les notes citées,
   surtout `bitume-spark-mise-en-ligne-autonome-20261211-v1` et
   `bitume-x3-joueur-fatal-sauf-arcade-20261211-v1`.
3. Vérifie l'état réel (§ 4 du document) : écran tmux du Spark (`opencode-bitume`), derniers
   commits de FERRO (`claude/ferro-sols-20261210`) et de Bitume (`main`), version servie sur
   https://bitume.estrasse.fr. Le document date du 12/12 : il ne prouve pas l'état présent.
4. Dis-moi en cinq lignes au plus : où en est le Spark (bande d'accotement hivernale, FERRO 0.3.55,
   lot A/B/C), ce qui attend le Mac (régénération de shaders, mesure GPU) et ce qui attend ma
   décision.
5. Ensuite, continue sans attendre : débloque le Spark côté Mac quand il le demande, vérifie ce
   qu'il livre avant de me l'annoncer, et relaie mes décisions.

Règles :

- Le Spark fait le gros du travail. Toi, tu ne fais que ce qu'il ne peut pas faire (Naga/WGSL,
  mesures GPU sur le Mac) et la vérification.
- Le Spark met en ligne seul après CI verte (ma décision du 11/12). Ne mets rien en ligne toi-même.
- Ne touche pas à `~/Projects/ferro`.
- Aucun secret affiché ni écrit ; aucun service, tunnel, port ou daemon.
- Aucun nouveau lot lourd (PhysX, SSGI, suréchantillonnage temporel…) sans mon accord.
- Annonce précisément ce qui est appliqué, validé, poussé, en ligne ou bloqué.
