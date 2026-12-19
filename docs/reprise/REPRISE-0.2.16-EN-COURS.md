# Reprise 0.2.16 — état au 19 décembre 2026

Tout est réuni dans `~/Projects/bitume-wt/nuages`, branche `codex/ciel-prairie-20261216`. **Rien n'est poussé ni publié.**
Les quatre branches d’Antigravity y sont fusionnées (gerbes, manette, ombres, signature), plus les correctifs de la revue.

## Fait et vérifié sur le Mac

- **Gerbes d’eau** (Antigravity) : mesurées sur le PC, 60 i/s tenues, coût négligeable (autos 3,52 ms contre 3,47).
- **Manette** (Antigravity) : 4 commits, revue du Spark traitée. Vrai défaut corrigé : `XInputSetState` ignoré
  (`natif/windows/Entrees.hpp`). Non réels : dépause Windows (la page passe en `Pause`, Start renvoie `P`),
  trame 1055 (`Trame=std::array<double,1055>` et `protocole.js` d’accord), préférences manquantes (les valeurs
  par défaut restent), CoreHaptics (l’échec d’envoi rappelle `arreter()`, la reprise rouvre après 1 s).
- **Ombres des arbres** : `eclat()` prend une part de soleil estimée hors carte (`lointain`) ; `feuilles()` l’estime
  par la couronne, la trouée de la piste et l’altitude du soleil. Mesures avant/après sur 3 moments et 3 circuits :
  les bandes lointaines rejoignent la vérité pleine carte (c1 : 117,8/104,0/93,5/100,2 → 121,7/104,1/94,9/102,1).
  Images dans `~/Documents/BITUME-Antigravity/ombres/images/`.
- **Signature M4D135** : logo retracé en courbes (`natif/macos/Signature.hpp`, mêmes nombres pour le Mac et Windows),
  remplace « F E R R O » sur l’accueil et les menus ; le Web réutilise l’avatar déjà embarqué. Captures dans
  `~/Documents/BITUME-Antigravity/signature/images/`.
- **Cadence en démo** : F9 ou ⌘I sur le Mac, F11/F12 sur Windows, sans quitter la démonstration.
- **Onglet Clavier** du Mac : vrai contenu (touches fixes), plus le bloc manette.
- **Accueil** : la surbrillance est dans la clé du cache (`Tableau.hpp`), plus de carte figée.
- **Vibrations du Mac** : activées par défaut, comme le Web, une fois pour les préférences d’avant 0.2.16.

## Fait ensuite (19/12, suite)

- **Son** (natif Mac/Windows, `Son.hpp`) : en vue poste/télé, l'écoute se fait depuis la caméra fixe ; la voiture
  filmée devient une source à distance/pan/Doppler ; rivaux plus présents (5 sources, portée 140 m, niveau relevé).
  Écho court du lieu ajouté (couvert/tunnel franc, tribunes au poste) dans le mixeur.
- **Gêne visuelle** : gouttes d'écran plus présentes et étirées par la vitesse, voile/traînées, reflet de soleil léger
  dans la goutte (`Piste.metal` visière/menisque, traduit HLSL ok). Pas de nouvelle passe.
- **Version** : Windows 0.2.16, web construit en 0.2.529 (`construire.py`). Shaders HLSL traduits (38).

## Reste à faire

1. **Mesurer sur le PC** (demander à David) : `--mesure 245 --chronologie --circuit 0 --moteur web --muet` dans un
   sous-dossier neuf de `BitumeEssai-014`, comparer au 0.2.15 ; essai manette réel (dépause, vibrations, LB/RB).
2. **Compiler les shaders sur le PC** (FXC, `Piste.hlsl` a changé : ombres + visière) puis copier les CSO.
3. **Vérifier la gêne visuelle** à l'écran sur le PC/Mac (pluie forte, neige, soleil bas face, cas sec inchangé) et
   ajuster le dosage si besoin ; confirmer le coût <= 0,5 ms.
4. **Publication** : tests finaux, commit/push branche, CI verte, main, dépôt depuis le Spark, `controle-site`,
   consigner dans REPRISE/ETAT/MEGA-LISTE.
5. **Ménage** après mise en ligne : worktrees `agy-*` et caches `~/Library/Caches/BITUME/agy-*`.

## Ménage

- Retirer les worktrees `agy-{manette,gerbes,signature,ombres}` (branches fusionnées) et les dossiers
  `~/Library/Caches/BITUME/agy-*`.
