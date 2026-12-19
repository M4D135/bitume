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

## Reste à faire, dans l’ordre

1. **Vérifier la compilation** du lot réuni : `zsh natif/macos/compiler.zsh ~/Library/Caches/BITUME/build` puis
   `zsh natif/macos/tests/verifier.sh …`, `node natif/windows/tests/shaders.cjs`, et `croiser` pour Windows.
   `physique-relais.cjs` échoue **exprès** tant que `construire.py` n’a pas remonté la révision de `src/`.
2. **Compiler les shaders sur le PC** : `Piste.hlsl` a changé (ombres) → FXC, puis copier les CSO.
3. **Mesurer sur le PC** : `--mesure 245 --chronologie --circuit 0 --moteur web --muet` dans un sous-dossier neuf,
   et un essai manette réel (dépause, vibrations, LB/RB).
4. **Son** (demandes de David du 19/12, non commencées) :
   - « les bruits dans les vues de passage c’est pas ça, on a le bruit d’une seule bagnole » : en vue poste (vue 8)
     et bord de piste (vue 7), l’écoute doit se faire depuis la caméra fixe, pas depuis la voiture filmée ; pan par
     côté de la caméra, Doppler, distance ; plus de trois rivaux audibles et portée plus longue.
   - « meme en general on entend peu les autres bagnoles » : remonter `niveau` des rivaux (Son.hpp:149) et le nombre
     de sources proches (3 → 5, 60 m → 140 m).
   - « les echo dans les sons selon endroit » : profil acoustique par circuit (tunnel, murs, tribunes, bâtiments,
     forêt, poteaux) → deux échos courts + filtre + niveau de fond dans `Synthese::rendre`, comme l’écho du tunnel
     du Web (`src/son.js:339`). Le Web a déjà l’écho du tunnel.
5. **Gêne visuelle** (pluie sur l’écran, brume, neige, soleil bas) : mission écrite dans
   `~/Documents/BITUME-Antigravity/gerbes/MISSION-GENE.md`, à faire dans `Piste.metal` et `Rendu.hpp`, 0,5 ms max.
6. **Publication 0.2.16 + page 0.2.529** : `python3 construire.py`, tests, commit, branche, `main`, puis dépôt depuis
   le Spark, `controle-site`, et consigner dans REPRISE/ETAT/MEGA-LISTE.

## Ménage

- Retirer les worktrees `agy-{manette,gerbes,signature,ombres}` (branches fusionnées) et les dossiers
  `~/Library/Caches/BITUME/agy-*`.
