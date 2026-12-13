# Preuve canvas et présentation pour chaque image

## Changement

Le bilan des trois variantes CI est figé dans [ci-48967783617](../ci-48967783617/README.md). Il établit une présentation finale correcte dans le profil fenêtre/blit, mais aucune preuve rétrospective pour chacune des trois images historiques. Ce lot ajoute l'option explicite `preuveToileParImage:true` de `capturer()`, réservée au protocole instrumenté `diagnosticWebGPU:true`.

Le pilote exporte le canvas **dans la même tâche que sa soumission WebGPU**, via la fonction `avancerCaptureWebGPU` existante. Il garde le screenshot habituel avec HUD, puis isole temporairement le canvas pour une seconde représentation du même instant. Aucun rAF ou pas simulé n'est ajouté. La visibilité est restaurée en `finally`. Si cette restauration échoue, la capture s'arrête pour éviter de poursuivre avec un HUD masqué. Une erreur de restauration ne remplace jamais l'erreur initiale d'une capture échouée.

Chaque `rapport.images[i].preuveToile` contient :

```js
{
  image: i,
  temps: rapport.images[i].temps,
  pas: options.pas,
  horsSequence: false,
  imageSupplementaire: false,
  fichierToile: '0000-toile.png',
  fichierPresentation: '0000-presentation.png',
  valide: true, // seulement si les contrôles ci-dessous réussissent
  erreurs: [],
  sha256Toile: '<SHA-256 hex des octets PNG complets>',
  sha256Presentation: '<SHA-256 hex des octets PNG complets>',
  octetsToile: 0, // vraie taille du fichier produit
  octetsPresentation: 0,
  dimensionsToile: [largeur, hauteur],
  dimensionsPresentation: [largeur, hauteur],
  toile: { /* mesures existantes, empreinte des pixels décodés */ },
  presentation: { /* mesures existantes, empreinte des pixels décodés */ },
  ecart: { moyenne, max },
  seuils: { noir: .97, luminance: .025, ecartMoyenRGB: .015, ecartMaxBlocRGB: .12 }
}
```

Les noms de fichiers portent l'index réel. Une preuve finale hors séquence ne peut pas se substituer à ces objets ; les options `preuveToileFinale` et `preuveToileParImage` sont explicitement exclusives. La preuve finale du diagnostic historique reste disponible et utilise les mêmes fonctions de mesure et de restauration.

La CLI correspondante est `--diagnostic-webgpu oui --preuve-toile-par-image oui`. L'option reste désactivée par défaut. Quand elle est active, `parametres.preuveToileParImage:true` entre dans la comparaison A/B : une capture avec lectures GPU par image ne devient pas comparable à une capture sans ces lectures. La sonde, les contrôles de séance/circuit, les erreurs de rendu et la détection finale de perte du périphérique courant restent en place. Aucun seuil d'image ni garde météo n'est relâché.

Les SHA-256 des fichiers PNG sont calculés dans Node, hors du jeu et de la tâche de soumission. Ils ne doivent pas être confondus avec `toile.empreinte` et `presentation.empreinte`, qui portent sur les pixels décodés. Les deux contrats permettent à l'agrégateur de vérifier à la fois l'identité des fichiers conservés et leurs mesures d'image.

## Vérification

Commande exécutée le 12 décembre 2026 :

```bash
node --test verifications/controle-visuel*.test.mjs verifications/parcours-reference-pipe.test.mjs
```

**55 tests, 55 réussis, 0 échec, 0 ignoré**. [Journal complet](tests-node.txt). Les anciens 46 tests restent verts ; neuf cas supplémentaires couvrent :

- Trois preuves aux index et temps corrects, pixels distincts selon le pas, exactement une chauffe et trois pas d'image, aucun pas final ajouté, HUD rétabli et preuves persistées dans le JSON.
- Échec de capture isolée, échec de restauration, et les deux simultanément : preuve invalide, arrêt de la séquence, première erreur conservée.
- Toile brute noire ou présentation noire alors que le screenshot historique est clair : refus dans chaque preuve et dans les erreurs du rapport.
- Perte tardive du périphérique après trois preuves valides : résultat toujours en échec.
- Opt-in booléen, sonde exigée et protocoles final/par-image exclusifs avant toute écriture.
- Deux encodages PNG des mêmes pixels : mesures de pixels égales mais SHA des fichiers différents ; les deux SHA correspondent aux octets réellement lus.

Les tests d'intégration font passer le vrai transport CDP par les descripteurs de fichier d'un faux processus Chrome, dont le contexte VM simule le GPU et les PNG. Ils n'ouvrent aucun socket. Ils testent le protocole et ses erreurs ; **ils ne qualifient pas un navigateur réel ou un GPU matériel**. Le contrôle de présentation dans Chrome réel doit encore être exécuté par la préqualification nature autorisée, avec ce protocole par image. Aucun benchmark, relancement de diagnostic ou déploiement n'a été effectué dans ce lot.

## Périmètre et provenance

Quatre fichiers portent ce lot : `tools/controle-visuel.mjs`, `tools/qualification/sonde-webgpu.mjs`, `verifications/controle-visuel-diagnostic.test.mjs`, `verifications/controle-visuel-webgpu.test.mjs`. Le moteur, le runtime du jeu et les shaders sont inchangés par ce lot. Les raccords de parcours nature et les gardes météo ont leurs propriétaires distincts. [PREUVES.json](PREUVES.json) conserve les empreintes des quatre fichiers au gel ainsi que celle du journal. Aucun commit ni publication depuis ce lot.
