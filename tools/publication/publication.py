#!/usr/bin/env python3
"""Met l'accueil et le manifeste à jour pour les trois paquets d'une publication.

    publication.py <dossier des ZIP> [--ecrire]

Sans --ecrire, montre seulement les changements. Ne commite, ne pousse et ne
publie rien. Les ZIP viennent de paquets.zsh, avec les shaders compilés sur le PC.
"""
import argparse, difflib, hashlib, pathlib, re, sys

VERSION = r'((?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*))-([1-9][0-9]*)'
MOTIFS = {
    'mac': re.compile(rf'^BITUME-macOS-Metal-{VERSION}\.zip$'),
    'win': re.compile(rf'^BITUME-Windows-x64-{VERSION}\.zip$'),
    'seul': re.compile(rf'^BITUME-Windows-x64-{VERSION}-autonome\.zip$'),
}
# Suites de versions qui se rejoignent en ligne : physique-p65.js y porte la même empreinte de src/.
COMPATIBLES = (('0.2.14', '0.2.15'), ('0.2.18', '0.2.19', '0.2.20'), ('0.2.22', '0.2.23'))
# « 0.2.18 », « 0.2.18 et 0.2.19 » ou « 0.2.18, 0.2.19 et 0.2.20 ».
ENUMERATION = r'[0-9.]+(?:(?:, [0-9.]+)* et [0-9.]+)?'
PHRASE_MAJ = (
    ' <p>À partir de la 0.2.15, le jeu propose ses mises à jour dès l’accueil (touche U).</p>'
)


def trouver_paquets(dossier):
    if not dossier.is_dir():
        sys.exit(f'{dossier} est introuvable')
    trouves = {k: [] for k in MOTIFS}
    for f in sorted(dossier.iterdir()):
        if not f.is_file():
            continue
        for cle, motif in MOTIFS.items():
            m = motif.fullmatch(f.name)
            if m:
                trouves[cle].append((f, m.group(1)))
                break
    paquets, versions = {}, set()
    for cle, liste in trouves.items():
        if len(liste) != 1:
            sys.exit(f'{len(liste)} paquet(s) pour {cle} au lieu d’un dans {dossier}')
        paquets[cle] = liste[0][0]
        versions.add(liste[0][1])
    if len(versions) != 1:
        sys.exit(f'versions différentes entre plateformes : {", ".join(sorted(versions))}')
    return paquets, versions.pop()


def sha256_fichier(chemin):
    h = hashlib.sha256()
    with chemin.open('rb') as f:
        for bloc in iter(lambda: f.read(1 << 20), b''):
            h.update(bloc)
    return h.hexdigest()


def remplacer_unique(texte, motif, remplacement):
    trouves = re.findall(motif, texte)
    if len(trouves) != 1:
        sys.exit(f'{len(trouves)} occurrence(s) au lieu d’une pour : {motif}')
    return re.sub(motif, lambda _: remplacement, texte, count=1)


def main():
    analyseur = argparse.ArgumentParser(description='Met à jour deploiement/index.html et publications.sha256.')
    analyseur.add_argument('dossier', type=pathlib.Path, help='Dossier contenant les trois ZIP')
    analyseur.add_argument('--ecrire', action='store_true', help='Écrire les fichiers au lieu d’afficher seulement les différences')
    args = analyseur.parse_args()

    depot = pathlib.Path(__file__).resolve().parents[2] / 'deploiement'
    zips, version = trouver_paquets(args.dossier.resolve())
    noms = {k: z.name for k, z in zips.items()}
    mo = {k: round(z.stat().st_size / 1e6) for k, z in zips.items()}
    somme = {k: sha256_fichier(z) for k, z in zips.items()}

    page = depot / 'index.html'
    avant = page.read_text()

    anciens = {}
    ancien_ver = None
    for cle, motif in (
        ('mac', rf'versions/(BITUME-macOS-Metal-{VERSION}\.zip)'),
        ('win', rf'versions/(BITUME-Windows-x64-{VERSION}\.zip)'),
        ('seul', rf'versions/(BITUME-Windows-x64-{VERSION}-autonome\.zip)'),
    ):
        correspondances = list(re.finditer(motif, avant))
        if len(correspondances) != 1:
            sys.exit(f'{len(correspondances)} lien(s) {cle} au lieu d’un dans {page.name}')
        anciens[cle] = correspondances[0].group(1)
        if cle == 'mac':
            ancien_ver = correspondances[0].group(2)

    apres = avant
    for cle in ('mac', 'win', 'seul'):
        apres = remplacer_unique(apres, re.escape(f'versions/{anciens[cle]}'), f'versions/{noms[cle]}')
    # La carte cite la version depuis la 0.2.16 ; une page plus ancienne ne la portait pas.
    apres = remplacer_unique(apres, r'<small>Apple Silicon · (?:[0-9.]+ · )?ZIP [0-9]+ Mo</small>',
                             f'<small>Apple Silicon · {version} · ZIP {mo["mac"]} Mo</small>')
    apres = remplacer_unique(apres, r'<small>x64 · (?:[0-9.]+ · )?ZIP [0-9]+ Mo</small>',
                             f'<small>x64 · {version} · ZIP {mo["win"]} Mo</small>')
    apres = remplacer_unique(apres, r'version autonome</a> \((?:[0-9.]+ · )?ZIP [0-9]+ Mo\)\.</p>',
                             f'version autonome</a> ({version} · ZIP {mo["seul"]} Mo).</p>')

    motif_reseau = (
        r'(<p>Pour jouer ensemble en ligne, mettez chaque machine à jour\. '
        rf'La page Web et les applications )({ENUMERATION})'
        r'( se rejoignent, les applications )([0-9.]+)( ne les rejoignent plus\.</p>)'
    )
    m = list(re.finditer(motif_reseau, apres))
    if len(m) != 1:
        sys.exit(f'{len(m)} phrase(s) de compatibilité en ligne au lieu d’une dans {page.name}')
    compat, ancien_incompat = m[0].group(2), m[0].group(4)
    if any((ancien_ver, version) in zip(s, s[1:]) for s in COMPATIBLES):
        suite = re.findall(r'[0-9.]+', compat)
        nouv_compat, nouv_incompat = f'{", ".join(suite)} et {version}', ancien_incompat
    elif version == ancien_ver:
        nouv_compat, nouv_incompat = compat, ancien_incompat
    else:
        nouv_compat, nouv_incompat = version, ancien_ver
    bloc_reseau = f'{m[0].group(1)}{nouv_compat}{m[0].group(3)}{nouv_incompat}{m[0].group(5)}'
    if 'mises à jour dès l’accueil' not in apres:
        bloc_reseau += '\n' + PHRASE_MAJ
    apres = apres[:m[0].start()] + bloc_reseau + apres[m[0].end():]

    liste = depot / 'publications.sha256'
    lignes = [l for l in liste.read_text().splitlines() if l.split()[-1] not in {*anciens.values(), *noms.values()}]
    nouvelles = sorted([f'{somme[k]}  {noms[k]}' for k in noms] + lignes, key=lambda l: l.split()[-1])
    manifeste = '\n'.join(nouvelles) + '\n'

    for nom, a, b in (('index.html', avant, apres), ('publications.sha256', liste.read_text(), manifeste)):
        sys.stdout.writelines(difflib.unified_diff(a.splitlines(True), b.splitlines(True), nom, nom, n=0))
    if args.ecrire:
        page.write_text(apres)
        liste.write_text(manifeste)
        print('écrit')


if __name__ == '__main__':
    main()
