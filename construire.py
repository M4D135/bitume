#!/usr/bin/env python3
"""Construit BITUME en une seule page HTML, sans dépendance ni fichier d'image ou de son.

    python3 construire.py

Écrit :
  dist/bitume.html    la page complète, à ouvrir telle quelle dans un navigateur, sans rien charger d'ailleurs ;
  dist/artefact.html  le même contenu sans l'enveloppe <html>, pour une publication en artefact (non versionné) ;
  SIZE.json           tailles brute et compressée, empreinte, taille de chaque source.
"""
import base64
import gzip
import hashlib
import json
import pathlib
import re
from urllib.parse import quote

ICI = pathlib.Path(__file__).resolve().parent
SRC = ICI / 'src'
DIST = ICI / 'dist'
# Ordre d'exécution : le moteur, puis la simulation (circuit, conduite, course), le son, le décor, les carènes, la
# voiture, les traces et la fumée, le réalisateur de la démo, la coque.
MODULES = [
    'ferro/surface.js',  # taille physique et plafond de pixels, copie FERRO verrouillée
    'moteur/renderer.js',  # registre partagé et backend WebGL2 de FERRO
    'world/ferro-world.js', 'world/ferro-surfaces.js', 'world/ferro-nature.js', 'world/ferro-objects.js',
    'catalogue-ferro.js',  # finitions résolues avant les maillages du jeu et de FerroView
    'ferro/backends.js',
    'ferro/effects.js',  # explosion de FERRO (celle d'EMPRISE) : la voiture en feu qui saute (28/11)
    'ferro/webgpu-shaders.js',
    'ferro/webgpu-renderer.js',
    'solides-physx.js',  # prélève les quatre primitives physiques avant les formes de décor et les monoplaces
    'ferro/engine.js',
    'ferro/physx-runtime.js',
    'ferro/physx.js',
    'circuit.js',
    'couverts.js',  # sections, abri 3D et galeries ; avant chaussée/décor/jeu
    'circuit-raccords-data.js',
    'circuit-raccords.js',
    'route-sans-fin.js',  # tronçons déterministes du mode « Route sans fin » (lot I)
    'route-sans-fin-fenetre.js',  # fenêtre glissante autour des joueurs (lot I)
    'route-sans-fin-seance.js',  # pilotage de séance : fenêtre, checkpoints, station active (lot I)
    'route-sans-fin-flux.js',  # flux asynchrone Worker + cuisson PhysX par micro-tranches sans gel aux checkpoints
    'alertes-route.js',  # alertes de la Route sans fin : temps, checkpoint, essence, pneus, santé, chauffe (28/11)
    'route-des-cimes.js',
    'route-des-cimes-decor.js',
    'coniferes-alpins.js',
    'marseille.js',
    'marseille-relief-data.js',  # relief RGE ALTI de 8 m (lot marseille-relief)
    'marseille-bati-data.js',  # vrai bâti BD TOPO (IGN) le long du tracé, gelé avec provenance (lot marseille-bati)
    'marseille-bati.js',       # murs, toits, fenêtres et vitrines procéduraux — aucun solide Physx ajouté
    'marseille-frioul-data.js',  # Frioul et île d'If : relief RGE ALTI et bâti BD TOPO (IGN), gelés avec provenance (lot marseille-frioul)
    'marseille-frioul.js',     # îles, Château d'If, forts et murs procéduraux — aucun solide Physx ajouté
    'marseille-decor.js',
    'destinations.js',
    'virages.js',
    'ferro/vehicle-dynamics.js',
    'pneus.js',
    'usure-pneus.js',
    'chaussee.js',
    'conduite.js',
    'degats.js',
    'contacts.js',
    'obstacles.js',
    'strategie-stands.js',
    'chronometrage.js',
    'course.js',
    'poste/son-vent.js', 'poste/son-feuillage.js', 'poste/son-sifflement.js', 'poste/son-pluie-forte.js', 'poste/son-tonnerre-proche.js', 'poste/son-tonnerre-loin.js',  # synthèses du grand vent et de l'orage
    'son.js',
    'world/ferro-botany.js', 'botanique.js',
    'ecologie.js',
    'saisons.js',
    'soleil.js',
    'vegetation.js',
    'zones-detail.js',
    'prairie-proche.js',
    'bosquets.js',
    'forets.js',
    'forets-octa.js',
    # bords de route du lot 22F (publicités en séries, bords dangereux) : lu par decor.js et jeu.js s'il est présent
    'bords.js',
    'baikal.js',  # décor boréal préparé avant la construction des nappes
    'batiments.js',  # façades, garages et repères de la voie de service, préparés une fois
    'lieux.js',  # rochers organiques, pyramides du désert et lieux emblématiques des neuf circuits
    'herbier-wasm.js',
    'lagon.js',
    'ovale-forges-decor.js',
    'decor.js',
    'physique.js',
    'faune.js',
    'faune-colonies.js',
    'aeriens.js',
    'signalisation-course.js',
    'mouvements-stand-data.js',
    'mouvements-stand.js',
    'equipe-stands.js',
    'pilote-piste.js',
    'camera-transition.js',
    'championnat.js',
    'records.js',
    'cache.js',
    'cache-relief.js',
    'effets-saison.js',
    'poste/vent-champ.js', 'poste/feuilles-vol.js', 'poste/foudre.js', 'tempete.js',  # grand vent et orage
    'aurores.js',
    'carene.js',
    'trafic-civil.js',  # circulation bidirectionnelle de la Route sans fin
    'world/ferro-human.js',
    'pilote-anatomie.js',
    'public-shaders.js',
    'public-gpu.js',
    'herbe-gpu.js',
    'public.js',
    'main.js',
    'cockpit-matieres.js',
    'poste/aileron-avant-a.js', 'poste/derive-avant-a.js', 'poste/aileron-arriere-a.js',  # ailerons des maquettes
    'poste/jeune-arbre-b.js', 'poste/bouquet-feuilles-or-b.js', 'poste/fougere-rousse-b.js',  # feuillages dorés de l'Accueil
    'poste/herbe-bord-c.js', 'poste/feuilles-route-c.js', 'poste/herbe-haute-seche-c.js',  # premier plan de l'Accueil
    'poste/roue.js', 'poste/train.js',  # avant la voiture : jante et suspensions des maquettes
    'pneus-lettrage.js',  # marquages en relief des roues proches
    'poste/coque.js',  # avant la voiture : sa tôle porte le pied du saute-vent commun (0.2.512)
    'voiture.js',
    'poste/cuve.js', 'poste/cadrans.js', 'poste/volant.js', 'poste/gants.js', 'poste/retroviseurs.js',
    'poste/suspension.js', 'poste/pneus.js', 'poste/gouttes.js', 'poste/arbres.js', 'poste/feuillage.js', 'poste/lisiere.js', 'poste/sousbois.js', 'poste/feuilles.js', 'poste/glissiere.js', 'poste/bord-piste.js', 'poste/vibreur.js', 'poste/herbe.js', 'poste/branche.js', 'poste/rochers.js', 'poste/flaques.js', 'poste/lointains.js', 'lisiere-route.js',  # pièces du poste de pilotage (maquette FerroView 05)
    'poste-pilotage.js',  # assemblage du poste pour la vue cockpit, caméra de la maquette
    'garage.js',
    'eau-carrosserie.js',  # perles attachées aux surfaces peintes, préparées avant la séance
    'animaux.js',
    'traces.js',
    'brume-chaleur.js',  # brume de chaleur (lot S5) : cartes d'air chaud au-dessus du bitume, été/soleil/sec
    'echappement.js',
    'feu-moteur.js',  # Route sans fin : chauffe du moteur, feu, extincteurs au box (28/11)
    'expressions-pilote.js',
    'cinema.js',
    'realisateur.js',
    'replay.js',  # « Revoir » (lot L7) : anneau borné de la course, relecture par état, télémétrie
    'niveaux-realisme.js',  # arcade, sport, simulation : préréglages des aides existantes (lot L11)
    'defis.js',  # « Défis » (lot L8) : épreuve de la semaine à graine ISO, carrière, fiche du pilote (lu par jeu.js)
    'pluie-webgpu.js',
    'meteo.js',
    'grele.js',  # grêle : grêlons dans l'air, tapis au sol qui fond en eau (lot M2, 9 décembre 2026)
    'saute-vent-webgpu.js',
    'visiere-optique.js',  # optique procédurale sur la scène courante, hors modules FERRO verrouillés
    'vitre.js',
    'sillage.js',
    'reseau.js',
    'pneus-reseau.js',
    'mesures.js',
    'qualite.js',
    # cadence d'affichage : période de l'écran, pas fixes verrouillés, diviseur d'images (lue par la boucle de jeu.js)
    'cadence.js',
    'graphismes.js',
    'textures.js',
    'budget-triangles.js',  # gouverneur d'équilibrage des triangles par position (mission du 6 décembre 2026)
    'detail-peripherique.js',
    'visibilite-raycast.js',
    'ambiance.js',
    'conditions-course.js',
    'navigation-menu.js',
    'menu-arcade.js',  # écrans arcade, vrai tracé XYZ et aperçu 2D à cadence bornée
    'ferroview-voiture.js',  # livrée privée de présentation, géométrie des voitures de course conservée
    'ferroview-pneus.js',  # modèles exposés seulement dans le menu, aucune modification des roues de course
    'ferroview-decor.js',  # scène forestière privée des menus, enregistrement avant create
    'ferroview-geometrie.js',  # géométrie des menus 3D ; enregistrement activé uniquement par ?menus=ferroview
    'ferroview-ui.js',  # véritables commandes DOM, coordonnées communes avec les volumes FERRO
    'ferroview-releves.js',  # contours, coins et textes relevés sur les maquettes
    'ferroview-verre.js',  # verre liquide des panneaux, posé au pixel sur la scène
    'ferroview-verre-webgpu.js',  # verre composé sur le GPU de la scène, sans second contexte WebGL
    'ferroview-carte.js',  # maquettes WebGPU du carrousel
    'ferroview-scene.js',  # présentation 3D expérimentale des cinq maquettes approuvées
    'banc-configuration.js', 'autoconfig.js',
    'commandes-volant.js',
    'commandes-manette.js',  # affectations analogiques indépendantes de chaque joueur
    # vibrations de manette : quatre sorties calculées une fois par image rendue, branchées par jeu.js
    'vibrations.js',
    # ombres photo (FERRO 0.3.11, ombresPhoto) : contact des voitures, tuile de la voiture filmée, pénombre, carte
    # lointaine et journal du gouverneur, préparés par jeu.js avant chaque rendu.draw
    'ombres.js',
    'visites.js',  # fréquentation globale du titre, via le salon du même site
    'jeu.js',
]
# Les pièces du poste arrivent une à une : celles qui manquent sont omises (src/poste-pilotage.js s'en accommode).
MODULES = [m for m in MODULES if not m.startswith('poste/') or (SRC / m).exists()]
# Version affichée au titre (David, 16/11/2026 : « incrémente les versions à chaque maj, je veux la vraie version »).
# VERSION.json porte la version et l'empreinte des sources (src/ et ce script). Quand les sources changent par
# rapport au dernier commit, la version du commit monte d'un cran (dernier nombre), une seule fois pour toute la
# mise à jour ; reconstruire sans rien changer garde la même version et la même page. Une version montée à la main
# (0.3.0 pour un grand lot, par exemple) est gardée.
FICHIER_VERSION = ICI / 'VERSION.json'


def empreinte_sources():
    h = hashlib.sha256()
    for chemin in sorted(p for p in SRC.rglob('*') if p.is_file()) + [pathlib.Path(__file__).resolve()]:
        h.update(str(chemin.relative_to(ICI)).encode('utf-8') + b'\0' + chemin.read_bytes() + b'\0')
    return h.hexdigest()


def version_du_jeu():
    import subprocess
    nombres = lambda v: tuple(int(x) for x in v.split('.'))
    actuel = json.loads(FICHIER_VERSION.read_text(encoding='utf-8')) if FICHIER_VERSION.exists() else {'version': '0.2.0'}
    try:
        base = json.loads(subprocess.run(['git', 'show', 'HEAD:VERSION.json'], cwd=ICI, capture_output=True, text=True, check=True).stdout)
    except Exception:
        base = None
    empreinte = empreinte_sources()
    if base is None or nombres(actuel['version']) > nombres(base['version']):
        version = actuel['version']
    elif base.get('empreinte') == empreinte:
        version = base['version']
    else:
        n = list(nombres(base['version'])); n[-1] += 1; version = '.'.join(map(str, n))
    contenu = {'version': version, 'titre': 'BITUME', 'moteur': 'FERRO', 'empreinte': empreinte}
    texte = json.dumps(contenu, indent=2, ensure_ascii=False) + '\n'
    if not FICHIER_VERSION.exists() or FICHIER_VERSION.read_text(encoding='utf-8') != texte:
        FICHIER_VERSION.write_text(texte, encoding='utf-8')
    return version
# Titre et description en tête du gabarit : ils passent dans le <head> de la page complète.
ENTETE = re.compile(r'\A(<title>[^<]*</title>\n<meta name="description" content="[^"]*">\n)')
ICONE_SVG = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>"
             "<rect width='32' height='32' rx='7' fill='#0b0d10'/>"
             "<path d='M5 25 L15 7 h6 L11 25z' fill='#e0301e'/>"
             "<path d='M14 25 L24 7 h3 L17 25z' fill='#f2ecdf'/></svg>")
ICONE = f'<link rel="icon" href="data:image/svg+xml,{quote(ICONE_SVG)}">\n'


def main():
    import subprocess,sys
    subprocess.run([sys.executable,str(ICI/'tools/check-ferro-lock.py'),str(ICI)],check=True)
    subprocess.run([sys.executable,str(ICI/'tools/check-world-lock.py'),str(ICI)],check=True)
    gabarit = (SRC / 'index.html').read_text(encoding='utf-8')
    styles = {nom: (SRC / nom).read_text(encoding='utf-8')
              for nom in ('style.css', 'ferroview-ui.css')}
    style = '\n'.join(styles.values())
    sources = {nom: (SRC / nom).read_text(encoding='utf-8') for nom in MODULES}
    if sources['herbier-wasm.js'].count('__BITUME_HERBIER_WASM__') != 1:
        raise SystemExit('Point d’insertion du noyau de découpe introuvable ou ambigu')
    noyau = base64.b64encode((SRC / 'herbier/noyau.wasm').read_bytes()).decode('ascii')
    sources['herbier-wasm.js'] = sources['herbier-wasm.js'].replace('__BITUME_HERBIER_WASM__', noyau)
    for nom, code in sources.items():
        bas = code.lower()
        if '</script' in bas or '<!--' in bas:
            raise SystemExit(f'{nom} contient « </script » ou « <!-- » : la page serait mal découpée')
    if gabarit.count('/*STYLE*/') != 1 or gabarit.count('<!--MODULES-->') != 1:
        raise SystemExit('index.html doit contenir une fois /*STYLE*/ et une fois <!--MODULES-->')
    if gabarit.count('__VERSION_JEU__') != 2:
        raise SystemExit('index.html doit porter la version deux fois (libellé et badge du titre)')
    version = version_du_jeu()
    gabarit = gabarit.replace('__VERSION_JEU__', version)
    if 'googleapis' in gabarit or 'googleapis' in style:
        raise SystemExit('BITUME ne charge aucune police : le style se sert de celles du système')

    if sources['jeu.js'].count('__REVISION_PISTES__') != 1:
        raise SystemExit('Contrat de piste introuvable ou ambigu')
    # Une limite ou un obstacle peut venir d'un autre module : l'empreinte complète évite une dépendance oubliée.
    revision_pistes = empreinte_sources()
    sources['jeu.js'] = sources['jeu.js'].replace('__REVISION_PISTES__', revision_pistes)
    scripts = '\n'.join(f'<script>\n// ---- {nom} ----\n{sources[nom]}</script>' for nom in MODULES)
    fragment = gabarit.replace('/*STYLE*/', style.rstrip('\n')).replace('<!--MODULES-->', scripts)
    entete = ENTETE.match(fragment)
    if not entete:
        raise SystemExit('index.html doit commencer par <title> puis <meta name="description">')
    page = ('<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            '<meta name="robots" content="noindex">\n' + ICONE + entete.group(1) +
            '</head>\n<body>\n' + fragment[entete.end():] + '</body>\n</html>\n')

    octets = page.encode('utf-8')
    DIST.mkdir(exist_ok=True)
    (DIST / 'bitume.html').write_bytes(octets)
    (DIST / 'artefact.html').write_text(fragment, encoding='utf-8')

    taille = {
        'version': version,
        'raw': len(octets),
        'gzip': len(gzip.compress(octets, 9, mtime=0)),
        'sha256': hashlib.sha256(octets).hexdigest(),
        'sources': {nom: len(code.encode('utf-8')) for nom, code in {**sources, 'index.html': gabarit, **styles}.items()},
    }
    (ICI / 'SIZE.json').write_text(json.dumps(taille, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f"CONSTRUIT  {DIST / 'bitume.html'}  version {version}, {taille['raw']} octets, {taille['gzip']} compressés, sha256 {taille['sha256'][:16]}")


if __name__ == '__main__':
    main()
