# Revue en lecture seule du cycle WebGPU Bitume — 12 décembre 2026

## Conclusion

Aucun défaut de notification tardive d’un ancien renderer ni de publication des outils avant
la fin du démarrage n’a été démontré. Les chemins examinés contiennent les protections attendues
et les témoins ciblés passent. La cause du message observé en navigateur headless reste ouverte ;
ces tests ne prouvent pas l’absence de tous les défauts possibles du renderer ou du pilote GPU.

Référence examinée : Bitume `cb85f54bab817acb0c411baf3e2ca7ef693c02ac`. Les empreintes des fichiers
lus et le détail des contrôles sont dans `gpu-resultats.json`. Aucun fichier de production n’a
été modifié. Ce dossier ajoute seulement le diagnostic, son harnais et ses preuves.

## Chemins vérifiés

- `jeu.js` affecte le renderer principal une seule fois dans `demarrer()`, après création par
  `FRenderBackends`. L’activation arrive après cette affectation. Aucun remplacement régulier
  du renderer principal au lancement d’une course n’a été trouvé.
- `webgpu-renderer.js` marque le renderer `disposed` et retire ses observateurs avant son appel
  à `device.destroy()`. Le callback de perte vérifie aussi `!disposed` avant de prévenir l’hôte.
- Les rétroviseurs reçoivent `sharedGpu: principal.gpu`. Leur destruction libère leurs ressources
  mais ne détruit pas le périphérique partagé. Un candidat principal expiré pendant la création
  est ignoré par `backends.js` une fois sa phase passée à `abandoned`.
- L’auto-détection emprunte le device principal ; `banc-configuration.js` ne détruit que sa texture
  et ses deux buffers. Elle ne contient pas d’appel à `device.destroy()`.
- `demarrer()` attend la détection avant `aller('titre')` et `ouvrirAccesOutils()`. Le getter de
  `BITUME_JEU` reste indisponible tant que PhysX n’est pas prêt. Le parcours de capture attend en
  plus l’écran titre et `!chargement.enCours && !chargement.voile` avant la référence.
- Un appel direct de référence annule explicitement une préparation antérieure via `lancer()`.
  Les préparations utilisent un jeton ; leurs reprises asynchrones contrôlent son identité.
  Cela ne signifie pas que toutes les commandes GPU et tous les rétroviseurs sont terminés au
  retour synchrone de `reference()` ; ce n’est pas une preuve de perte de périphérique.

Les dix fonctions de gestion du cycle, de détection et de préparation contrôlées sont identiques
à `ffee270d705bc0f5fb6a7980604f77611be56f87`. Les changements de `reference()` concernent la
direction de nature, sa provenance et la restauration des réglages si son lancement lève une
exception ; ils ne changent pas le mode de publication des outils ni la destruction du renderer.

## Ce que signifie « erreur/course »

`signalerPerteGPU()` appelle `erreur()`, qui change l’écran en `erreur`, annule les RAF et la
préparation, puis conserve l’objet course et sa phase. Un rapport associant écran `erreur` et
phase `course` est donc cohérent avec un arrêt sur perte GPU ; cette paire ne prouve pas une
course lancée trop tôt. Le texte observé est celui de `info.message` reçu par le callback.

## Essais ciblés

- **41/41** contrats existants : `perte-rendu-webgpu`, `autoconfig-integration`,
  `banc-configuration`.
- **5/5** témoins supplémentaires : destruction volontaire du propriétaire
  silencieuse, destruction des glaces sans destruction du device partagé, vraie notification
  si un device actif est détruit directement, candidat expiré ignoré après repli WebGL,
  publication des outils après la promesse PhysX.

Les trois premiers utilisent les modules renderer complets installés dans Bitume et des
frontières WebGPU instrumentées. Les autres exécutent le vrai sélecteur de backend et les
fonctions de publication extraites du jeu. Aucun shader, navigateur ou GPU natif n’est exercé.
Le harnais et ses logs sont conservés dans ce dossier de preuves ; les sources de production sont seulement lues.

Reproduction depuis la racine Bitume :

```sh
node --test docs/reprise/rapports/consolidation-20261212/ci-diagnostic-gpu/gpu-review.test.mjs
```

## Prochaine preuve utile

Aucun correctif runtime n’est justifié par cette revue. Pour attribuer la perte headless,
une sonde du scénario navigateur devrait relever l’identité de chaque GPUDevice, la résolution
de `device.lost` avec **reason et message**, et la pile de chaque appel JavaScript à
`GPUDevice.destroy()` ; conserver aussi stderr du processus GPU. Cela départagerait un appel
applicatif observé d’une perte sans appel JavaScript tracé. Le message seul, ou le contraste
headless/Xvfb, ne permet pas de choisir une cause comme le watchdog, une limite de ressources
ou une erreur de durée de vie.
