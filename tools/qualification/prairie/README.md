# Vérifier la continuité de la prairie sur WebGPU

Ce banc compare deux HTML autonomes sur cinq trajectoires de caméra du premier circuit. Il faut Node.js 20 ou ultérieur, Playwright et Chrome avec WebGPU. Le navigateur travaille hors connexion. Aucun serveur n’est lancé.

Depuis le répertoire du banc, passer les chemins des deux HTML et deux dossiers de mesures distincts.

```sh
node essai.cjs "$HTML_AVANT" "$MESURES/avant"
node essai.cjs "$HTML_APRES" "$MESURES/apres" "$MESURES/avant"
node comparer.cjs "$MESURES/avant" "$MESURES/apres" > "$MESURES/comparaison.json"
```

Le module `playwright` peut être résolu normalement, via `NODE_PATH` ou depuis le dossier `CODEX_PRIMARY_RUNTIME_NODE_MODULES`. La variable `CHROME_PATH` permet de choisir le navigateur. Par défaut, le lanceur utilise Google Chrome sur macOS avec Metal et le Chromium de Playwright sur les autres systèmes.

Le premier essai écrit `route.json`, `qualification.json` et `mesure.json`. Le second reprend les poses du premier. Les fichiers de mesures contiennent l’empreinte du HTML, le profil du jeu et les statistiques par série et par image. Les tampons de lecture restent en mémoire. Le code de sortie du **comparateur** détermine la réussite des contrôles de continuité et de portée de la version candidate. Une référence antérieure peut comporter des sauts.

## Scénarios

Le jeu charge le profil Max, 3 420 × 2 146 pixels en définition native, MSAA 4×, douze pilotes et pluie au crépuscule. La caméra d’essai parcourt les accotements du vrai circuit à 1,15 m du sol, avec un champ vertical de 58°. Le lanceur impose les déplacements horizontaux entre dessins et une horloge de rendu espacée de 1/7 de seconde. La vitesse décrite est celle de cette caméra. La voiture physique n’est pas forcée à rouler à cette vitesse.

Les 151 poses comprennent trois lignes droites à 90/7 m (324 km/h à 7 i/s), 13 m et 11 m par image, un freinage avec douze images à l’arrêt suivi d’une reprise, puis un enchaînement de virages. Les transitions entre scénarios sont exclues des comparaisons de largeur. La couverture proche est contrôlée dès la première pose de chaque série.

## Ce que mesure le banc

- `capture-gpu.js` ajoute une passe de lecture après le calcul de la prairie du jeu. Elle extrait la largeur réellement calculée de chaque lame, ou zéro si sa hauteur vaut zéro. Une lame rejetée peut conserver d’anciennes données dans les autres champs. Le banc dépend de la structure WebGPU `Lame` de 80 octets et du regroupement de 256 lames par descripteur.
- `suite.js` impose les poses et synchronise la collecte sur le dessin réel. `analyse.js` associe les lames par cellule mondiale, bande et indice, même lorsque les descripteurs changent d’ordre. Un descripteur absent vaut zéro. Le terrain du jeu détermine les pieds attendus indépendamment des envois GPU.
- Toutes les cellules du champ proche sont examinées jusqu’à 24 m. Plus loin, une maille fixe de 1,80 m échantillonne une cellule sur seize jusqu’à 133,05 m. Les comparaisons ne retiennent que les pieds dans les deux champs de vision, hors d’une marge de 3 % aux bords et des deux premiers mètres de profondeur. Les pieds dont la largeur maximale après pondération écologique est inférieure ou égale à 0,00105 sont exclus pour les deux versions.
- Les hausses de plus de 20 points sont comptées sur la largeur brute et sur la largeur divisée par le facteur de densité du pied. Une apparition nette passe de moins de 5 % à au moins 35 %. Les totaux `resume` s’arrêtent à 80 m pour comparaison historique. Le verdict principal utilise `largeurs` jusqu’à 133,05 m.
- Le contrôle lointain vérifie séparément le premier brin de la première bande entre 80 et 134 m. Il reconstruit sa position sur le plan tangent, son aléa de portée et la rampe de 67 m attendue à partir de la version 526. Les largeurs attendues supérieures à 0,0011 sont confrontées au tampon GPU avec une tolérance de 0,0001. Les écarts d’une ancienne référence par rapport à cette nouvelle loi ne constituent pas une mesure de ses trous.
- Le comparateur exige des signatures de cellules et de densités identiques sur les deux parcours. Il vérifie l’absence de manque proche, de saturation, de saut de largeur et de variation à l’arrêt, ainsi qu’une présence mesurée au-delà de 132,5 m.

Les statistiques portent sur la géométrie des lames, avant occultation par le relief ou le véhicule, projection finale et traitement de l’image. La caméra libre et la lecture GPU modifient le coût du rendu. Utiliser un banc de course sans cette instrumentation pour mesurer les images par seconde.

## Mesure séparée sous déluge

`node deluge.cjs "$HTML_APRES" "$MESURES/deluge"` lance le cockpit des Longues Ombres à douze avec le profil Max du jeu web. La sortie `mesure.json` contient les temps de passage dans le dessin, les vitesses de la voiture et les statistiques de rendu. Le calcul du débit utilise les intervalles des dessins 3 à 156 après la chauffe. La piste est entièrement mouillée. Le navigateur hors écran ne mesure pas la présentation du compositeur. Ne pas lancer le banc de prairie ni une autre charge GPU en parallèle.
