"""Génère src/vinadio-place-data.js : les vrais lieux de Vinadio sur l'axe joué.

Hors ligne uniquement : lit les sources archivées dans ../sources/ (BDTRE Regione
Piemonte CC BY 4.0, extrait OpenStreetMap ODbL) et docs/references/larche-vinadio-2026/
chaîne SS21 figée. La méthode d'alignement et de sélection reprend
tools/preparer-pietraporzio.py (translation seule, contrôle max <= 2 m, rayon 65 m,
1,20 m au-delà des glissières, solCm échantillonné sur le terrain réellement joué).

Usage : python3 generer-vinadio-place.py [--check]
"""
from pathlib import Path
import argparse
import collections
import json
import math
import statistics
import subprocess
import sys
import hashlib

OUTILS = Path(__file__).resolve().parents[1]          # docs/reprise/rapports/vinadio-place-2026-12-09
ROOT = OUTILS.parents[3]                             # racine du dépôt
SOURCES = OUTILS / 'sources'
REFERENCE = ROOT / 'docs/references/larche-vinadio-2026'
SORTIE = ROOT / 'src/vinadio-place-data.js'

SECTEUR = (31400, 32600)      # chaînage du village de Vinadio le long de la SS21 jouée
RAYON = 65                    # seconde rang : distance maximale à l'axe (comme Pietraporzio)
PREMIER_RANG = 35             # première rang : façades qui regardent la route
MARGE_RAIL = 1.20
OSM_RAYON = 45                # bâti OSM de repli : plus près de l'axe que la BDTRE
OSM_ELOIGNE = 12              # écart minimal au bâti BDTRE déjà retenu (pas de doublon)

E0, N0 = 332705.811, 4920874.595   # origine locale du manifest L1 (col de Larche)


def produit(a, b, p):
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def bords(poly):
    return zip(poly, poly[1:] + poly[:1])


def distance(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)


def entre_segments(a, b, c, d):
    if produit(a, b, c) * produit(a, b, d) < 0 and produit(c, d, a) * produit(c, d, b) < 0:
        return 0
    return min(distance(a, c, d), distance(b, c, d), distance(c, a, b), distance(d, a, b))


def dedans(p, poly):
    dedans = False
    for a, b in bords(poly):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1] or 1e-12):
            dedans = not dedans
    return dedans


def cle_empreinte(anneau):
    pts = [tuple(p) for p in anneau[:-1]]
    if not pts or anneau[0] != anneau[-1]:
        raise ValueError('Anneau BDTRE ouvert ou vide')
    ordre = min(range(len(pts)), key=pts.__getitem__)
    aller = tuple(pts[(ordre + i) % len(pts)] for i in range(len(pts)))
    retour = tuple(pts[(ordre - i) % len(pts)] for i in range(len(pts)))
    return min(aller, retour)


def trianguler(poly):
    reste = list(range(len(poly)))
    triangles = []
    while len(reste) > 3:
        for i, b in enumerate(reste):
            a, c = reste[i - 1], reste[(i + 1) % len(reste)]
            if produit(poly[a], poly[b], poly[c]) <= 0:
                continue
            if any(min(produit(poly[u], poly[v], poly[k]) for u, v in [(a, b), (b, c), (c, a)]) >= 0
                   for k in reste if k not in (a, b, c)):
                continue
            triangles.append([a, b, c])
            reste.pop(i)
            break
        else:
            raise ValueError('Emprise non simple')
    triangles.append(reste)
    return triangles


def latlon2local(lat, lon):
    a = 6378137.0
    f = 1 / 298.257223563
    k0 = 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    latR = math.radians(lat)
    lonR = math.radians(lon)
    lon0 = math.radians(9)
    N = a / math.sqrt(1 - e2 * math.sin(latR) ** 2)
    T = math.tan(latR) ** 2
    C = ep2 * math.cos(latR) ** 2
    A = (lonR - lon0) * math.cos(latR)
    M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256) * latR
             - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * latR)
             + (15 * e2 * e2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * latR)
             - (35 * e2 ** 3 / 3072) * math.sin(6 * latR))
    x = 500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120)
    y = k0 * (M + N * math.tan(latR) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24
                                        + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))
    return [x - E0, -(y - N0)]


def sha256(octets):
    return hashlib.sha256(octets).hexdigest()


def node_route():
    """Tracé joué du secteur, même contrat que tools/preparer-pietraporzio.py."""
    script = """
const R = process.argv[1];
for (const f of ['circuit','couverts','larche-vinadio-data','larche-vinadio']) require(R + '/src/' + f + '.js');
const c = globalThis.BITUME.larche.creer(210);
const r = [];
for (let i = Math.floor(30800 / c.pas); i <= Math.min(c.n - 1, Math.ceil(33400 / c.pas)); i++)
  r.push([i * c.pas, c.x[i], c.z[i], c.limiteG[i], c.limiteD[i], c.y[i], c.cap[i]]);
console.log(JSON.stringify(r));
"""
    return json.loads(subprocess.check_output(['node', '-e', script, str(ROOT)], text=True))


def node_sols(demandes):
    """Échantillonne le terrain réellement joué (larcheDecor.terrain) aux sommets,
    milieux d'arêtes et centroïdes de chaque groupe. Rend [[cm par point], ...]."""
    script = """
const R = process.argv[1];
globalThis.FRender = { forme() {} };
for (const f of ['circuit','couverts','larche-vinadio-data','larche-vinadio','larche-vinadio-decor'])
  require(R + '/src/' + f + '.js');
const B = globalThis.BITUME;
const sol = B.larcheDecor.terrain(B.larche.creer(210)).sol;
const demandes = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const sortie = demandes.map(g => g.pts.map(([x, z]) => Math.round(sol(x, z) * 100)));
process.stdout.write(JSON.stringify(sortie));
"""
    texte = subprocess.check_output(['node', '-e', script, str(ROOT)], input=json.dumps(demandes), text=True)
    return json.loads(texte)


def generer():
    trace = json.loads((REFERENCE / 'trace-l1.json').read_text())
    route = node_route()
    bdtre_edifc = json.loads((SOURCES / 'bdtre-vinadio-edifc.json').read_text())
    bdtre_unvol = json.loads((SOURCES / 'bdtre-vinadio-unvol.json').read_text())
    osm = json.loads((SOURCES / 'osm-vinadio-extrait.json').read_text())

    # 1) alignement : translation seule sur les contrôles OSM du secteur (méthode établie)
    def joue(s):
        if s <= route[0][0]:
            return [route[0][1], route[0][2]]
        if s >= route[-1][0]:
            return [route[-1][1], route[-1][2]]
        i = 0
        while route[i + 1][0] < s:
            i += 1
        k = (s - route[i][0]) / (route[i + 1][0] - route[i][0])
        return [route[i][1] + k * (route[i + 1][1] - route[i][1]),
                route[i][2] + k * (route[i + 1][2] - route[i][2])]
    residus = []
    nb_controles = 0
    for p in trace['points']:
        if 31300 <= p['sPlanM'] <= 32830:
            residus.append([joue(p['sPlanM'])[j] - [p['localX'], p['localZ']][j] for j in (0, 1)])
            nb_controles += 1
    decalage = list(map(statistics.mean, zip(*residus)))
    erreur = [math.dist(r, decalage) for r in residus]
    if nb_controles < 15 or max(erreur) > 2:
        raise ValueError(f'Recalage incompatible : n={nb_controles} max={max(erreur):.3f}')
    alignement = {'controles': nb_controles, 'translation': [round(v, 3) for v in decalage],
                  'rms': round(math.sqrt(statistics.mean(e * e for e in erreur)), 3),
                  'max': round(max(erreur), 3), 'secteur': 's 31300..32830 (chaînage OSM trace-l1)'}

    def vers_joue_utc(E, N):
        return [E - E0 + decalage[0], N0 - N + decalage[1]]

    def vers_joue_osm(lat, lon):
        lx, lz = latlon2local(lat, lon)
        return [lx + decalage[0], lz + decalage[1]]

    def projete(x, z):
        """Projection continue sur l'axe joué : (s, distance, décalage signé >0 à droite, point)."""
        bd, bs, bside, bp = float('inf'), route[0][0], 1, [route[0][1], route[0][2]]
        for i in range(len(route) - 1):
            a, b = route[i], route[i + 1]
            d = distance([x, z], [a[1], a[2]], [b[1], b[2]])
            if d < bd:
                bd = d
                dx, dz = b[1] - a[1], b[2] - a[2]
                t = max(0, min(1, ((x - a[1]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz or 1)))
                bs = a[0] + t * (b[0] - a[0])
                cap = (a[6] + b[6]) / 2
                px, pz = a[1] + t * dx, a[2] + t * dz
                bside = (x - px) * (-math.sin(cap)) + (z - pz) * math.cos(cap)
                bp = [px, pz]
        return bs, bd, bside, bp

    # 2) bâtiments BDTRE (edifc + un_vol appariés par emprise identique)
    volumes = collections.defaultdict(list)
    for f in bdtre_unvol['features']:
        g = f['geometry']
        if g['type'] != 'Polygon':
            continue
        pr = f['properties']
        try:
            av = float(pr.get('un_vol_av') or 0)
        except (TypeError, ValueError):
            av = 0
        if len(g['coordinates']) == 1 and av > 0 and pr.get('un_vol_ex') == 'altezza' \
                and pr.get('un_vol_por') == 'al suolo':
            volumes[cle_empreinte(g['coordinates'][0])].append((f, av))

    batiments, remarquables, exclus = [], {}, collections.Counter()
    for f in bdtre_edifc['features']:
        pr, g = f['properties'], f['geometry']
        if g['type'] != 'Polygon':
            continue
        rings = g['coordinates']
        if len(rings) != 1 or pr.get('edifc_stat') != 'costruito':
            exclus['emprise'] += 1
            continue
        poly = [[q[0] - E0 + decalage[0], N0 - q[1] + decalage[1]] for q in rings[0][:-1]]
        centre = [statistics.mean(p[j] for p in poly) for j in (0, 1)]
        s, axe, side, _ = projete(*centre)
        nom = pr.get('edifc_nome') or ''
        vs = volumes.get(cle_empreinte(rings[0]), [])
        if nom and ('Forte' in nom or 'Municipio' in nom or 'Chiesa' in nom):
            remarquables[nom] = {'uuid': pr['uuid'], 'uso': pr.get('edifc_uso'),
                                 'h': int(vs[0][1]) if len(vs) == 1 else None,
                                 's': round(s, 1), 'axe': round(axe, 1), 'cote': 'D' if side > 0 else 'G',
                                 'x': round(centre[0], 2), 'z': round(centre[1], 2),
                                 'cm': [[round(p[0] - centre[0], 2), round(p[1] - centre[1], 2)] for p in poly],
                                 'nbVolumes': len(vs)}
        if len(vs) != 1:
            exclus['volume'] += 1
            continue
        if not (SECTEUR[0] <= s <= SECTEUR[1]):
            exclus['secteur'] += 1
            continue
        rayon = max(math.dist(centre, p) for p in poly)
        candidats = [i for i in range(len(route) - 1)
                     if math.dist(centre, [route[i][1], route[i][2]]) <= rayon + RAYON]
        if not candidats:
            exclus['loin'] += 1
            continue
        d = min(entre_segments(a, b, [route[i][1], route[i][2]], [route[i + 1][1], route[i + 1][2]])
                for a, b in bords(poly) for i in candidats)
        if d > RAYON:
            exclus['loin'] += 1
            continue
        if any(min(entre_segments(a, b, [route[i][1], route[i][2]], [route[i + 1][1], route[i + 1][2]])
                   for a, b in bords(poly))
               < max(route[i][3], route[i][4], route[i + 1][3], route[i + 1][4]) + MARGE_RAIL
               for i in candidats):
            exclus['glissiere'] += 1
            continue
        x, z = [round(v, 2) for v in centre]
        pts_cm = [[round(100 * (u - x)), round(100 * (v - z))] for u, v in poly]
        if sum(produit([0, 0], a, b) for a, b in bords(pts_cm)) < 0:
            pts_cm.reverse()
        i_proche = min(range(len(route)), key=lambda i: math.dist([route[i][1], route[i][2]], centre))
        batiments.append({'id': pr['uuid'], 'volume': vs[0][0]['properties']['uuid'],
                          'usage': pr.get('edifc_uso'), 'h': int(vs[0][1]),
                          's': round(route[i_proche][0], 1), 'axe': round(d, 3),
                          'cote': 'D' if side > 0 else 'G', 'x': x, 'z': z, 'cm': pts_cm,
                          'tri': trianguler(pts_cm), 'source': 'bdtre',
                          'versRue': [round(route[i_proche][1] - x, 2), round(route[i_proche][2] - z, 2)]})

    # 3) bâti OSM de repli (façades le long de la SS21 là où la BDTRE n'a pas d'unité volumétrique)
    noeuds = {int(k): v for k, v in osm['nodes'].items()}
    ways = {int(k): v for k, v in osm['ways'].items()}
    bdtre_polygones = [[[b['x'] + p[0] / 100, b['z'] + p[1] / 100] for p in b['cm']] for b in batiments]
    for wid, w in sorted(ways.items()):
        t = w['tags']
        if 'building' not in t or t.get('building') in ('no', 'roof', 'temporary'):
            continue
        refs = w['refs']
        if refs and refs[0] == refs[-1]:
            refs = refs[:-1]          # l'anneau OSM se ferme sur son premier nœud
        if len(refs) < 3:
            continue
        g = [[noeuds[int(r)]['lat'], noeuds[int(r)]['lon']] for r in refs if int(r) in noeuds]
        if len(g) < 3:
            continue
        poly = [vers_joue_osm(*p) for p in g]
        centre = [statistics.mean(p[j] for p in poly) for j in (0, 1)]
        s, axe, side, _ = projete(*centre)
        if not (SECTEUR[0] <= s <= SECTEUR[1]) or axe > OSM_RAYON:
            continue
        if any(dedans(centre, bp) or min(distance(centre, a, b) for a, b in bords(bp)) < OSM_ELOIGNE
               for bp in bdtre_polygones):
            exclus['osm-doublon'] += 1
            continue
        x, z = [round(v, 2) for v in centre]
        pts_cm = [[round(100 * (u - x)), round(100 * (v - z))] for u, v in poly]
        if sum(produit([0, 0], a, b) for a, b in bords(pts_cm)) < 0:
            pts_cm.reverse()
        try:
            tri = trianguler(pts_cm)
        except ValueError:
            exclus['osm-non-simple'] += 1
            continue
        niveaux = t.get('building:levels')
        hauteur = t.get('height')
        if hauteur:
            try:
                h = max(3, min(14, round(float(hauteur))))
            except ValueError:
                h = 7
        elif niveaux:
            try:
                h = max(3, min(14, round(float(niveaux) * 3.2)))
            except ValueError:
                h = 7
        else:
            h = 7
        batiments.append({'id': f'osm-{wid}', 'volume': None, 'usage': t.get('amenity') or t.get('shop') or 'osm',
                          'h': h, 's': round(s, 1), 'axe': round(axe, 3), 'cote': 'D' if side > 0 else 'G',
                          'x': x, 'z': z, 'cm': pts_cm, 'tri': tri, 'source': 'osm',
                          'versRue': [round(projete(*centre)[3][0] - x, 2), round(projete(*centre)[3][1] - z, 2)]})
    batiments.sort(key=lambda b: b['s'])

    # 4) place, parkings, remparts, canopée, église/fort : géométries OSM/BDTRE en repère joué
    def way_osm(wid):
        w = ways.get(int(wid))
        if not w:
            return []
        return [vers_joue_osm(noeuds[int(r)]['lat'], noeuds[int(r)]['lon']) for r in w['refs'] if int(r) in noeuds]

    def convexe(points):
        pts = sorted(set(map(tuple, points)))
        def cross(o, a, b):
            return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
        inf = []
        for p in pts:
            while len(inf) >= 2 and cross(inf[-2], inf[-1], p) <= 0:
                inf.pop()
            inf.append(p)
        sup = []
        for p in reversed(pts):
            while len(sup) >= 2 and cross(sup[-2], sup[-1], p) <= 0:
                sup.pop()
            sup.append(p)
        return [list(p) for p in inf[:-1] + sup[:-1]]

    def dalle(polygone, pas, origine):
        """Dalle tessellée : grille au pas (m) dans le repère d'origine, cellules intérieures
        au polygone, sommets partagés. Rend (cm [[dx,dz]...], tri [[i,j,k]...], sommets monde)."""
        xs = [p[0] for p in polygone]
        zs = [p[1] for p in polygone]
        x0, x1 = math.floor(min(xs) / pas) * pas, math.ceil(max(xs) / pas) * pas
        z0, z1 = math.floor(min(zs) / pas) * pas, math.ceil(max(zs) / pas) * pas
        indices, grille = {}, []
        for zz in range(int(z0), int(z1) + 1, int(pas)):
            for xx in range(int(x0), int(x1) + 1, int(pas)):
                grille.append((xx, zz))
                indices[(xx, zz)] = len(grille) - 1
        cells = []
        for zz in range(int(z0), int(z1), int(pas)):
            for xx in range(int(x0), int(x1), int(pas)):
                # une cellule conservée quand son centre est dans le polygone
                if not dedans((xx + pas / 2, zz + pas / 2), polygone):
                    continue
                qs = [(xx, zz), (xx + pas, zz), (xx + pas, zz + pas), (xx, zz + pas)]
                a, b, c, d = (indices[q] for q in qs)
                cells.append((a, b, c, d))
        # ne conserve que les sommets référencés par les cellules ; la grille est déjà
        # en coordonnées monde, l'origine ne sert qu'aux cm relatifs des données
        utilises = sorted({i for cell in cells for i in cell})
        remap = {old: new for new, old in enumerate(utilises)}
        sommets = [list(grille[old]) for old in utilises]
        tri = [[remap[a], remap[b], remap[c]] for a, b, c, d in cells]
        tri += [[remap[a], remap[c], remap[d]] for a, b, c, d in cells]
        cm = [[round(p[0] - origine[0], 2), round(p[1] - origine[1], 2)] for p in sommets]
        return cm, tri, sommets

    place_ways = [40684195, 40684223, 430247378, 430247379, 1540330119, 1540331321]
    place_pts = [p for w in place_ways for p in way_osm(w)]
    place_hull = convexe(place_pts)
    centre_place = [statistics.mean(p[j] for p in place_pts) for j in (0, 1)]
    s_place, axe_place, side_place, _ = projete(*centre_place)
    x_place = round(statistics.mean(p[0] for p in place_hull), 2)
    z_place = round(statistics.mean(p[1] for p in place_hull), 2)
    place_cm, place_tri, place_sommets = dalle(place_hull, 8, [x_place, z_place])
    place = {'nom': 'Piazza Vittorio Veneto', 'osmWays': place_ways, 's': round(s_place, 2),
             'axe': round(axe_place, 1), 'cote': 'D' if side_place > 0 else 'G',
             'x': x_place, 'z': z_place, 'hull': [[round(p[0] - x_place, 2), round(p[1] - z_place, 2)] for p in place_hull],
             'cm': place_cm, 'tri': place_tri}

    parkings = []
    for wid, nom in ((164546765, 'parking de la place'), (430247394, 'parking Piazza Umberto I'),
                     (1341065787, 'parking est (derrière La Grotta)'), (67079264, 'parking ouest (pont)')):
        poly = way_osm(wid)
        if not poly:
            continue
        cx = statistics.mean(p[0] for p in poly)
        cz = statistics.mean(p[1] for p in poly)
        s, axe, side, _ = projete(cx, cz)
        if axe > 60:
            continue
        x, z = [round(v, 2) for v in (cx, cz)]
        cm, tri, sommets = dalle(poly, 6, [x, z])
        parkings.append({'osm': wid, 'nom': nom, 's': round(s, 1), 'axe': round(axe, 1),
                         'cote': 'D' if side > 0 else 'G', 'x': x, 'z': z, 'cm': cm, 'tri': tri})

    remparts = []
    for wid, role in ((244913531, 'remparts-ouest'), (166475439, 'cinte-nord'), (1227303887, 'cinte-sud')):
        ligne = way_osm(wid)
        if len(ligne) < 2:
            continue
        cx = statistics.mean(p[0] for p in ligne)
        cz = statistics.mean(p[1] for p in ligne)
        s, axe, side, _ = projete(cx, cz)
        ferme = way_osm(wid)[0] == way_osm(wid)[-1]
        seg = [[round(a[0], 2), round(a[1], 2), round(b[0], 2), round(b[1], 2)]
               for a, b in zip(ligne, ligne[1:])]
        remparts.append({'osm': wid, 'role': role, 's': round(s, 1), 'axe': round(axe, 1),
                         'ferme': ferme, 'seg': seg})

    canope = None
    for f in bdtre_edifc['features']:
        if f['properties'].get('edifc_uso') != 'rifornimento carburanti':
            continue
        rings = f['geometry']['coordinates']
        if len(rings) != 1:
            continue
        poly = [[q[0] - E0 + decalage[0], N0 - q[1] + decalage[1]] for q in rings[0][:-1]]
        cx = statistics.mean(p[0] for p in poly)
        cz = statistics.mean(p[1] for p in poly)
        s, axe, side, _ = projete(cx, cz)
        x, z = [round(v, 2) for v in (cx, cz)]
        pts_cm = [[round(100 * (u - x)), round(100 * (v - z))] for u, v in poly]
        if sum(produit([0, 0], a, b) for a, b in bords(pts_cm)) < 0:
            pts_cm.reverse()
        canope = {'osm': None, 'bdtre': f['properties']['uuid'], 's': round(s, 1), 'axe': round(axe, 1),
                  'cote': 'D' if side > 0 else 'G', 'x': x, 'z': z, 'cm': pts_cm, 'tri': trianguler(pts_cm)}

    # église et fort : emprises BDTRE nommées, triangulées en repère joué
    def emprise_remarquable(nom, h_defaut):
        r = remarquables.get(nom)
        if not r:
            return None
        poly = [[r['x'] + p[0], r['z'] + p[1]] for p in r['cm']]
        cx, cz = r['x'], r['z']
        pts_cm = [[round(100 * (u - cx)), round(100 * (v - cz))] for u, v in poly]
        if sum(produit([0, 0], a, b) for a, b in bords(pts_cm)) < 0:
            pts_cm.reverse()
        return {'bdtre': r['uuid'], 'uso': r['uso'], 'h': r['h'] or h_defaut, 'hInterprete': r['h'] is None,
                's': r['s'], 'axe': r['axe'], 'cote': r['cote'], 'x': cx, 'z': cz,
                'cm': pts_cm, 'tri': trianguler(pts_cm)}

    eglise = emprise_remarquable('Chiesa di San Fiorenzo', 10)
    fort = emprise_remarquable('Forte Albertino di Vinadio', 9)
    if fort is None:
        fort = emprise_remarquable('Forte Albertino', 9)

    # 5) points d'intérêt (nodes OSM)
    POIS = {494155085: 'Ufficio turistico (office de tourisme)', 810385256: 'Forte di Vinadio (entrée visite)',
            810385270: 'Trattoria La Grotta', 1387482514: 'Trattoria Pizzeria Bar La locanda di Vinadio',
            1387482516: 'Intesa Sanpaolo', 1432534371: 'station-service IP', 2956114126: 'Caffè Piazza',
            2956114127: 'Hotel Italia', 2956114128: 'snack-bar', 2956114129: 'Minimarket da Panetta',
            2956114130: 'bakery', 3851303038: 'Hotel Ligure', 7791842538: "Farmacia Sant'Anna",
            7791842540: 'Municipio', 7791842542: 'guest_house', 7791842543: 'Bar Genzianella',
            1387482529: 'Poste Italiane', 1761662889: 'Omni Sport', 1873187263: 'monument Giants (David Mach, 2012)',
            7791842539: 'monument Ai prodi vinadiesi', 13116808309: 'bust Giuseppe Peano',
            7791842532: 'panneaux randonnées'}
    pois = []
    for nid, role in POIS.items():
        n = noeuds.get(nid)
        if not n:
            continue
        gx, gz = vers_joue_osm(n['lat'], n['lon'])
        s, axe, side, _ = projete(gx, gz)
        pois.append({'osm': nid, 'role': role, 's': round(s, 1), 'axe': round(axe, 1),
                     'cote': 'D' if side > 0 else 'G', 'x': round(gx, 2), 'z': round(gz, 2)})

    # 6) échantillonnage du terrain joué : solCm des bâtiments, drapé place/parkings
    demandes = []
    for b in batiments:
        pts = [[b['x'] + p[0] / 100, b['z'] + p[1] / 100] for p in b['cm']]
        for a, bb in bords(b['cm']):
            pts.append([b['x'] + (a[0] + bb[0]) / 200, b['z'] + (a[1] + bb[1]) / 200])
        for t in b['tri']:
            pts.append([b['x'] + sum(b['cm'][i][0] for i in t) / 300, b['z'] + sum(b['cm'][i][1] for i in t) / 300])
        demandes.append({'id': b['id'], 'pts': pts})
    demandes.append({'id': 'place', 'pts': place_sommets})
    for p in parkings:
        demandes.append({'id': f"parking-{p['osm']}",
                         'pts': [[p['x'] + q[0], p['z'] + q[1]] for q in p['cm']]})
    for r in ('eglise', 'fort'):
        obj = eglise if r == 'eglise' else fort
        if obj:
            demandes.append({'id': r, 'pts': [[obj['x'] + q[0] / 100, obj['z'] + q[1] / 100] for q in obj['cm']]})
    sols = {g['id']: v for g, v in zip(demandes, node_sols(demandes))}

    rejects = []
    for b in batiments:
        vals = sols[b['id']]
        med = statistics.median(vals)
        b['solCm'] = [min(vals), round(med), max(vals)]
        b['rang'] = 1 if b['axe'] <= PREMIER_RANG else 2
        # même refus que l'outil établi : façade aval démesurée ou égout noyé
        if (b['solCm'][2] - b['solCm'][0]) > 65 * b['h'] * 100 or (b['solCm'][2] - med) > 45 * b['h'] * 100:
            rejects.append(b['id'])
    batiments = [b for b in batiments if b['id'] not in rejects]
    for r in ('eglise', 'fort'):
        obj = eglise if r == 'eglise' else fort
        if obj:
            obj['solCm'] = sols[r]

    # place et parkings : altitude du terrain joué par sommet (cm monde), pour le drapé
    place['yCm'] = sols['place']
    for p in parkings:
        p['yCm'] = sols[f"parking-{p['osm']}"]

    # 7) arrivée sur la place : projection du centre de la place, altitude route au nœud
    def altitude_trace(s):
        pts = trace['points']
        for a, b in zip(pts, pts[1:]):
            if a['sPlanM'] <= s <= b['sPlanM']:
                t = (s - a['sPlanM']) / (b['sPlanM'] - a['sPlanM'])
                za = a['yChausseeM'] if a['yChausseeM'] is not None else b['yChausseeM']
                zb = b['yChausseeM'] if b['yChausseeM'] is not None else a['yChausseeM']
                return za + t * (zb - za)
        return None
    arrivee = {'sPlace': round(s_place, 2), 'altitudeRouteM': round(altitude_trace(s_place), 2),
               'ancienS': 32249.33, 'ancienneAltitudeM': 889.46,
               'justification': "centre de la Piazza Vittorio Veneto (ways OSM 40684195, 40684223, "
                                "430247378, 430247379, 1540330119, 1540331321) projeté sur l'axe joué ; "
                                "Caffè Piazza (node 2956114126) à 23,6 m de l'axe au même chaînage ; "
                                "demande David « arrivé Vinadio ... sur la place du village », "
                                "décision du 21/11/2026 « sans rebouclage à l'arrivée »"}

    provenance = {
        'lot': 'vinadio-place-2026-12-09',
        'generePar': 'docs/reprise/rapports/vinadio-place-2026-12-09/outils/generer-vinadio-place.py',
        'bdtre': {'producteur': 'Regione Piemonte / CSI Piemonte — BDTRE',
                  'licence': 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
                  'fiche': 'https://www.geoportale.piemonte.it/geonetwork/srv/api/records/r_piemon:60d6c1da-d68c-44f4-ba0f-350ea3bdeb41/formatters/xml',
                  'requete': 'WFS bdtre_imm edifc + un_vol, EPSG:32632, BBOX 353850,4906950,354450,4907950',
                  'collecte': '2026-12-09',
                  'sha256Edifc': sha256((SOURCES / 'bdtre-vinadio-edifc.json').read_bytes()),
                  'sha256UnVol': sha256((SOURCES / 'bdtre-vinadio-unvol.json').read_bytes())},
        'osm': {'producteur': 'Contributeurs OpenStreetMap', 'licence': 'ODbL 1.0',
                'url': osm['metadonnees']['url'], 'collecte': '2026-12-09',
                'sha256Extrait': sha256((SOURCES / 'osm-vinadio-extrait.json').read_bytes()),
                'sha256FluxComplet': osm['metadonnees']['empreinteFluxCompletSha256']},
        'alignement': alignement,
        'tracé': 'docs/references/larche-vinadio-2026/trace-l1.json (chaîne OSM SS21 figée, 1:1)',
        'interpretations': [
            'hauteurs OSM de repli : building:levels ou height, sinon 7 m (documenté par bâtiment)',
            'Forte Albertino : hauteur interprétée 9 m (aucune unité volumétrique BDTRE appariée)',
            'campanile carré à guglia piramidale de l\'église : interprétation d\'après la fiche Wikipedia',
            'bornes, lampadaires, auvents et mobilier : interprétations déterministes (graine du circuit)',
            'remparts/cintes OSM : murs de 5 m de haut, 1,2 m d\'épaisseur interprétés'
        ],
        'exclusions': dict(exclus), 'rebutsPente': rejects,
    }

    donnees = {'provenance': provenance, 'arrivee': arrivee, 'batiments': batiments,
               'eglise': eglise, 'fort': fort, 'place': place, 'parkings': parkings,
               'remparts': remparts, 'canope': canope, 'pois': pois}
    return donnees


def texte(donnees):
    entete = """/* BITUME — les vrais lieux de Vinadio sur l'axe joué (lot vinadio-place, 9 décembre 2026).
   Géométrie BDTRE de Regione Piemonte (CC BY 4.0) et extrait OpenStreetMap (ODbL),
   générés hors ligne par docs/reprise/rapports/vinadio-place-2026-12-09/outils/generer-vinadio-place.py.
   Alignement sur la SS21 réellement jouée : translation seule, contrôles et écarts dans provenance.
   Ne pas éditer à la main : relancer le générateur (sources archivées dans ../sources/). */
"""
    corps = json.dumps(donnees, ensure_ascii=False, separators=(',', ':'))
    return (entete + "(function (B) {\n  'use strict';\n  B.vinadioPlaceData = Object.freeze(" + corps +
            ");\n})(globalThis.BITUME = globalThis.BITUME || {});\n"
            "if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.BITUME.vinadioPlaceData;\n")


if __name__ == '__main__':
    analyseur = argparse.ArgumentParser(description=__doc__)
    analyseur.add_argument('--check', action='store_true')
    args = analyseur.parse_args()
    donnees = generer()
    sortie = texte(donnees)
    if args.check:
        if not SORTIE.exists() or SORTIE.read_text() != sortie:
            raise SystemExit('vinadio-place-data.js différent du fichier embarqué')
        print('check OK')
    else:
        SORTIE.write_text(sortie)
        nb = len(donnees['batiments'])
        print(f"{nb} bâtiments ({sum(1 for b in donnees['batiments'] if b['source']=='bdtre')} BDTRE, "
              f"{sum(1 for b in donnees['batiments'] if b['source']=='osm')} OSM), "
              f"place s={donnees['place']['s']}, arrivée s={donnees['arrivee']['sPlace']} "
              f"altitude {donnees['arrivee']['altitudeRouteM']} m, "
              f"{len(donnees['parkings'])} parkings, {len(donnees['remparts'])} remparts, "
              f"{len(donnees['pois'])} POI, exclus {donnees['provenance']['exclusions']}")