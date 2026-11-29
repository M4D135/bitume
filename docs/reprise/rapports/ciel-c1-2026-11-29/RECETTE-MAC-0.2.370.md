# C1 — réception sur le Mac de David, candidate 0.2.370

**Statut : recette à exécuter, aucune mesure sur le Mac de David réalisée ici.** La candidate reste à qualifier ; aucun déploiement n’est nécessaire. Prévoir Python 3, Node 22 ou plus et Google Chrome avec accélération matérielle. Brancher le Mac au secteur, désactiver son économie d’énergie pour la mesure et conserver le même écran, la même résolution et la même version de Chrome avant/après. Une mesure sur un Mac distant reste identifiée comme telle et ne remplace pas la réception sur cette machine de référence.

## 1. Fixer les deux versions

Depuis le checkout de la **branche candidate 0.2.370** :

```bash
export BITUME_C1_APRES="$(pwd)"
export BITUME_C1_RECEPTION="$BITUME_C1_APRES/../bitume-c1-reception-mac-$(date +%Y%m%d-%H%M%S)"
export BITUME_C1_AVANT="$BITUME_C1_RECEPTION/avant"
mkdir -p "$BITUME_C1_RECEPTION"
git worktree add --detach "$BITUME_C1_AVANT" d45f7e3782911bcfcfeaedcecdc9de305f842b03
python3 "$BITUME_C1_AVANT/construire.py"
python3 "$BITUME_C1_APRES/construire.py"
shasum -a 256 "$BITUME_C1_AVANT/dist/bitume.html" "$BITUME_C1_APRES/dist/bitume.html"
node --version
sw_vers
```

Les empreintes doivent être exactement celles-ci :

| Version | SHA-256 du HTML |
|---|---|
| Avant, 0.2.369, commit `d45f7e3` | `ef078b5d59e8148a751fc535cc25cf59b8c0a1eec5355cbd17bf4d0cec5a9902` |
| Après, 0.2.370 | `c93ecdb85f7941b693dbe046809af5f75f14a2adc324d83a547a4e03f460d1b6` |

Conserver les sorties et la version de Chrome dans le dossier de réception. Une autre empreinte désigne un autre candidat : résoudre cet écart avant la comparaison.

## 2. Captures natives, aux mêmes positions et heures

[`ciel-captures.mjs`](../../../../tools/qualification/ciel-captures.mjs) ouvre une vraie fenêtre Chrome dans un profil temporaire. Garder cette fenêtre visible. Les captures utilisent le rapport 16:9 des poses géométriques ; la résolution du banc ci-dessous est distincte. Chaque dossier produit les PNG, leur lecture directe de la toile, `rapport.json`, `chrome.log` et une galerie `index.html`.

```bash
(
set -e
for campagne in principale complementaire; do
  for circuit in 0 1 2 3 4 5 6 7 8; do
    node tools/qualification/ciel-captures.mjs \
      --avant "$BITUME_C1_AVANT/dist/bitume.html" \
      --apres "$BITUME_C1_APRES/dist/bitume.html" \
      --avant-commit d45f7e3782911bcfcfeaedcecdc9de305f842b03 \
      --sortie "$BITUME_C1_RECEPTION/captures/$campagne/$circuit" \
      --circuit "$circuit" --campagne "$campagne" \
      --pilote native --presentation standard --taille 1280,720
  done
done
node tools/qualification/ciel-captures.mjs \
  --avant "$BITUME_C1_AVANT/dist/bitume.html" \
  --apres "$BITUME_C1_APRES/dist/bitume.html" \
  --avant-commit d45f7e3782911bcfcfeaedcecdc9de305f842b03 \
  --sortie "$BITUME_C1_RECEPTION/captures/route" \
  --circuit 0 --campagne route --pilote native --presentation standard --taille 1280,720
)
```

- **Principale** : deux positions de jour en poursuite et cockpit à 60°, puis la nuit dans ces deux vues, sur chaque circuit.
- **Complémentaire** : qualités low/medium/auto, vues arceau/nez/aileron avant/télé, deux dispositions d’écran partagé, crépuscule et neuf instants du cycle jusqu’à 360 s. High est couvert par la campagne principale ; les rétroviseurs visibles restent actifs.
- **Route** : vraie Route sans fin à graine 31, jour/nuit, poursuite/cockpit, départ puis première bascule de fenêtre et fin du relais de six secondes. `--circuit 0` est un argument requis de l’outil ; cette campagne lance bien la Route sans fin.

Inspecter les images : soleil entier visible dans au moins deux vues sur chaque circuit, lune nocturne, nuages présents, route lisible, ombres et rétroviseurs cohérents. Les positions projetées dans le cadre peuvent rester occultées par le relief : consigner les images effectivement acceptées. Le rapport doit être sans erreur, avec toutes ses comparaisons `comparable: true`. Pour une nouvelle campagne, le verdict doit aussi avoir `observationsCompletes: true` : le profil résolu complet et `gpuModeste` sont maintenant relevés et exigés identiques avant/après. Le mode historique sert seulement à relire les archives incomplètes avec leurs réserves ; il ne qualifie pas intégralement une nouvelle capture.

**L’horloge de ces captures est commandée. Leurs durées et tout badge FPS affiché dans ces images ne sont pas des mesures de fluidité**, même sur le Mac. Les positions et heures imposées servent seulement à comparer l’image avant/après.

## 3. Banc en fenêtre visible et export JSON

### 3.1. Ligne de commande : neuf circuits avant/après, poursuite

[`banc-navigateur.mjs`](../../../../tools/banc-navigateur.mjs) accepte désormais **`--fenetre oui`**. Cette option ouvre Chrome en fenêtre, met la page au premier plan et surveille sa visibilité pendant le banc. **`--angle native` reste nécessaire** : sans cette option, le pilote par défaut reste SwiftShader ; sans `--fenetre oui`, le mode par défaut reste sans interface. Aucun temps simulé n’est imposé pendant le banc. Le banc passe la première détection graphique par son vrai bouton dès l’ouverture du panneau, avant l’exposition de `BITUME_JEU`. Le rapport conserve `detection`, `profilAuTitre` et `profilBanc`. Exiger un passage réellement annulé et le même `profilBanc` avant/après, dont `gpuModeste` : demander Fine ne suffit pas à prouver que MSAA, ombres et reflets étaient identiques. `--detection oui` conserve le test automatique complet, à annoncer séparément.

Lancer les deux versions successivement pour chaque circuit, sur la même machine et sans autre banc simultané. La vue est explicitement **poursuite**, la qualité high, la graine 31, la mesure 20 secondes après une seconde de chauffe. Choisir **1390 × 1295** sur le Mac de référence ; dans une VM dont l’affichage est plus petit, **1280 × 720** est permis mais doit être annoncé et identique avant/après. Conserver les dimensions réellement mesurées, pas seulement la taille demandée.

```bash
(
set -u
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BITUME_C1_TAILLE="1390,1295" # Mettre 1280,720 si la fenêtre ne tient pas sur cet écran.
mkdir -p "$BITUME_C1_RECEPTION/banc"
"$CHROME" --version > "$BITUME_C1_RECEPTION/banc/chrome-version.txt"
printf 'circuit\tversion\tcode\n' > "$BITUME_C1_RECEPTION/banc/statuts.tsv"
statut_global=0
for circuit in 0 1 2 3 4 5 6 7 8; do
  for cote in avant apres; do
    if test "$cote" = avant; then build="$BITUME_C1_AVANT"; else build="$BITUME_C1_APRES"; fi
    url=$(python3 -c 'import pathlib,sys; print(pathlib.Path(sys.argv[1]).resolve().as_uri())' "$build/dist/bitume.html")
    prefixe="$BITUME_C1_RECEPTION/banc/circuit-$circuit-$cote"
    if node "$BITUME_C1_APRES/tools/banc-navigateur.mjs" \
      --url "$url" --mode banc --fenetre oui --angle native --chrome "$CHROME" \
      --duree 20 --chauffe 1 --qualite high --circuit "$circuit" --graine 31 \
      --vue poursuite --taille "$BITUME_C1_TAILLE" --attendre 180000 \
      --sortie "$prefixe.json" > "$prefixe.log" 2>&1; then
      code=0
    else
      code=$?; statut_global=1
    fi
    printf '%s\t%s\t%s\n' "$circuit" "$cote" "$code" >> "$BITUME_C1_RECEPTION/banc/statuts.tsv"
  done
done
exit "$statut_global"
)
```

Le rapport conserve `build.sha256`, `parametres`, le GPU et le navigateur dans `environnement`, les dimensions réelles, puis **`banc.p50`, `banc.p95`, `banc.pire` et `banc.renduPrincipal`**. Les trois premiers champs mesurent les intervalles des callbacks réels ; `renduPrincipal` compte les images effectivement dessinées et expose `ips`, `p95` et `pire`. `visibilite.debut` et `visibilite.fin` doivent être `visible`, `masquages` doit valoir zéro, et `banc.interrompu` doit être faux. Un masquage temporaire ou une interruption fait retourner le code 1 même si la page revient visible à la fin ; conserver le rapport rejeté.

Ce banc court couvre la poursuite sur les neuf circuits. La réception des autres vues, des moments et du cycle utilise la boucle de console ci-dessous. Le cockpit du CLI conserve le réglage de référence à 70° ; il ne doit pas être présenté comme une mesure à 60°.

### 3.2. Console : deux vues, trois moments, puis cycle

Dans deux terminaux, servir séparément les builds :

```bash
python3 -m http.server 8780 --bind 127.0.0.1 --directory "$BITUME_C1_AVANT/dist"
```

```bash
python3 -m http.server 8781 --bind 127.0.0.1 --directory "$BITUME_C1_APRES/dist"
```

Ouvrir successivement `http://127.0.0.1:8780/bitume.html` puis `http://127.0.0.1:8781/bitume.html` dans **Chrome visible**. Laisser finir la détection initiale. Vérifier le GPU matériel et Metal dans `chrome://gpu`, puis revenir au jeu. Viser une surface de page de **1390 × 1295** ; si l’écran ne le permet pas, garder exactement la même surface avant/après et conserver les dimensions réelles du JSON. Détacher les outils développeur pour ne pas modifier cette surface.

Coller ce bloc dans la console de chaque build, puis revenir au jeu pendant le délai initial de trois secondes. L’API disponible est `BITUME_JEU.banc()` ; la boucle couvre les neuf circuits, deux vues et trois moments, soit environ vingt minutes par build hors préparation.

```javascript
window.C1_EXECUTION = (async () => {
  await BITUME.jeuPret();
  const J = BITUME_JEU, r = J.rendu, info = r.gpu.adapter.info;
  const ancien = { pause: J.pauseAuto, demo: J.reglages.demo, vehicule: J.reglages.vehicule };
  const moments = ['jour', 'crepuscule', 'nuit'], duree = 20;
  const gpu = [info?.vendor, info?.architecture, info?.device, info?.description].filter(Boolean).join(' ');
  const logiciel = !!(info?.isFallbackAdapter ?? r.gpu.adapter.isFallbackAdapter);
  if (logiciel || /swiftshader|llvmpipe|software/i.test(gpu)) throw Error('GPU logiciel : réception matérielle impossible');
  const rapport = window.C1_BANC = {
    date: new Date().toISOString(), version: document.querySelector('.version-jeu')?.textContent,
    navigateur: navigator.userAgent, gpu, logiciel, backend: r.stats.backend,
    ratioPixels: devicePixelRatio, moments, duree, resultats: [], termine: false
  };
  let masque = false;
  const visibilite = () => { if (document.hidden) masque = true; };
  document.addEventListener('visibilitychange', visibilite);
  try {
    J.pauseAuto = false; J.reglages.demo = 'non'; J.reglages.vehicule = 'monoplace';
    await new Promise(resolve => setTimeout(resolve, 3000));
    if (document.hidden || J.CATALOGUE.length !== 9) throw Error('Fenêtre masquée ou catalogue inattendu');
    for (let circuit = 0; circuit < 9; circuit++) {
      for (const vue of ['poursuite', 'cockpit']) for (const moment of moments) {
        masque = document.hidden;
        const mesure = J.banc({ circuit, vue, moment, duree, chauffe: 1,
          qualite: 'high', graine: 31, vitesse: 30, depart: 800,
          difficulte: 1, tours: 30, saison: 'ete', meteo: 'sec', retro: 'oui', decor: 'enrichi' });
        J.reglages.champ = 60; // reference(), appelée par banc(), remet d'abord le défaut à 70°.
        const resultat = await mesure;
        rapport.resultats.push({ circuit, id: J.CATALOGUE[circuit].id, vue, moment,
          champDemande: 60, visibleToutLeLong: !masque, ...resultat });
        if (masque || resultat.interrompu || r.stats.deviceLost || r.stats.errorEvents.length)
          throw Error('Mesure invalide : fenêtre masquée, interruption ou erreur GPU');
      }
    }
    rapport.termine = true;
  } catch (e) {
    rapport.erreur = String(e.stack || e); throw e;
  } finally {
    document.removeEventListener('visibilitychange', visibilite);
    J.pauseAuto = ancien.pause; J.reglages.demo = ancien.demo; J.reglages.vehicule = ancien.vehicule;
  }
  console.table(rapport.resultats.map(x => ({ circuit: x.circuit, vue: x.vue, moment: x.moment,
    p50: x.p50, p95: x.p95, pire: x.pire, ipsRendues: x.renduPrincipal.ips,
    p95Rendu: x.renduPrincipal.p95, pireRendu: x.renduPrincipal.pire })));
  return rapport;
})();
```

À la fin, exporter dans la console puis déplacer le JSON téléchargé dans le dossier de réception :

```javascript
var c1url = URL.createObjectURL(new Blob([JSON.stringify(C1_BANC, null, 2)], { type: 'application/json' }));
var c1lien = document.createElement('a'); c1lien.href = c1url;
c1lien.download = 'BITUME-C1-' + C1_BANC.version + '-' + C1_BANC.moments.join('-') + '.json';
c1lien.click(); setTimeout(() => URL.revokeObjectURL(c1url), 1000);
```

Pour couvrir un **cycle réel complet**, reprendre le bloc avec `moments = ['cycle']` et `duree = 360`, sur les deux builds. Conserver aussi une vraie partie Route sans fin jusqu’à une bascule de biome : le banc standard relance un circuit et ne mesure donc pas cette séance. La fluidité du streaming reste à recevoir séparément ; la campagne de captures Route ne la qualifie pas.

La ligne de commande en fenêtre et la console appellent toutes deux le banc de [`src/jeu.js`](../../../../src/jeu.js). Les captures de la section 2 restent un outil distinct : elles figent les poses avec une horloge commandée et ne qualifient aucune cadence.

## 4. Suite complète, codes de sortie conservés

Cette commande écrit tous les journaux et un JSON comparatif, sans filtrer les dernières lignes. Elle exécute les fichiers séquentiellement pour limiter le bruit des tests de durée.

```bash
python3 - <<'PY'
import json, os, pathlib, subprocess, time
sortie = pathlib.Path(os.environ['BITUME_C1_RECEPTION']) / 'tests'
bilans = {}
for cote, variable in [('avant', 'BITUME_C1_AVANT'), ('apres', 'BITUME_C1_APRES')]:
    racine = pathlib.Path(os.environ[variable]); dossier = sortie / cote
    dossier.mkdir(parents=True, exist_ok=True); lignes = []
    for fichier in sorted((racine / 'verifications').glob('*.test.mjs')):
        debut = time.monotonic()
        p = subprocess.run(['node', str(fichier)], cwd=racine, capture_output=True)
        (dossier / (fichier.name + '.log')).write_bytes(p.stdout + p.stderr)
        ligne = {'fichier': fichier.name, 'code': p.returncode, 'duree_s': round(time.monotonic()-debut, 3)}
        lignes.append(ligne); print(cote, ligne, flush=True)
    bilans[cote] = lignes
avant = {r['fichier']: r['code'] for r in bilans['avant']}
apres = {r['fichier']: r['code'] for r in bilans['apres']}
bilans['nouveaux_echecs'] = [n for n, code in apres.items() if code and avant.get(n, 0) == 0]
bilans['nouveaux_fichiers'] = sorted(apres.keys() - avant.keys())
(sortie / 'comparaison.json').write_text(json.dumps(bilans, ensure_ascii=False, indent=2) + '\n')
print('Nouveaux échecs :', bilans['nouveaux_echecs'])
PY
```

Comparer également les contrôles en échec dans les journaux communs. La preuve Linux [SUITE-0.2.369-0.2.370-LINUX.json](SUITE-0.2.369-0.2.370-LINUX.json) constate 48 échecs fonctionnels communs et deux tests de temps instables ; **le chiffre historique de 47 doit être remesuré sur le Mac**, pas imposé en modifiant les tests. `son.test.mjs` peut afficher une dernière ligne de réussite tout en retournant 1.

## Réception attendue

- Sur chacun des neuf circuits : soleil effectivement dégagé dans au moins deux vues, lune de nuit, nuages visibles aux qualités proposées, ombres et rétroviseurs sans défaut observé ; mêmes positions et heures dans les paires d’images.
- Sur le Mac, à résolution et réglages identiques : **objectif 60 images/s**, `p95 ≤ 16,7 ms` et `pire ≤ 29 ms`, selon `AGENTS.md`. Vérifier aussi `renduPrincipal.ips`, `renduPrincipal.p95` et `renduPrincipal.pire` : les callbacks de l’écran seuls ne prouvent pas le nombre d’images réellement dessinées.
- Aucun résultat interrompu ou obtenu fenêtre masquée, aucune erreur/perte WebGPU ; retrouver le même GPU matériel dans les deux versions. Conserver les mesures qui dépassent les critères et les scènes concernées.
- Suite Mac comparée, cycle et Route sans fin reçus, JSON et images conservés. Tant qu’un de ces points reste ouvert, **C1 reste candidat à qualifier**.
