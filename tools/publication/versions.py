#!/usr/bin/env python3
"""Écrit et contrôle la liste des versions publiées (versions.txt).

    versions.py <dossier des ZIP> --note "…" [--note "…"] [--sortie fichier]
"""
import argparse, hashlib, pathlib, plistlib, re, shutil, subprocess, sys, tempfile, zipfile

ENTIER = r'(?:0|[1-9][0-9]*)'
VERSION = rf'({ENTIER}\.{ENTIER}\.{ENTIER})-([1-9][0-9]*)'
MOTIFS = (
    ('macos', re.compile(rf'^BITUME-macOS-Metal-{VERSION}\.zip$')),
    ('windows', re.compile(rf'^BITUME-Windows-x64-{VERSION}\.zip$')),
    ('windows-autonome', re.compile(rf'^BITUME-Windows-x64-{VERSION}-autonome\.zip$')),
)


def arret(message):
    sys.exit(f'ARRÊT : {message}')


def verifier_version(version, build, nom):
    parts = [int(p) for p in version.split('.')]
    if any(p > 65535 for p in parts) or not (1 <= int(build) <= 1000000):
        arret(f'version ou build hors bornes : {nom}')


def trouver_paquets(dossier):
    if not dossier.is_dir():
        arret(f'dossier introuvable : {dossier}')
    trouves = {p: [] for p, _ in MOTIFS}
    for f in sorted(dossier.iterdir()):
        if not f.is_file():
            continue
        for plateforme, motif in MOTIFS:
            m = motif.fullmatch(f.name)
            if m:
                trouves[plateforme].append((f, m.group(1), m.group(2)))
                break
    paquets = {}
    for plateforme, _ in MOTIFS:
        liste = trouves[plateforme]
        if len(liste) != 1:
            arret(f'{len(liste)} paquet(s) pour {plateforme} au lieu d’un')
        fichier, version, build = liste[0]
        verifier_version(version, build, fichier.name)
        taille = fichier.stat().st_size
        if not (1 <= taille <= 2000000000):
            arret(f'taille invalide ({taille} octets) pour {fichier.name}')
        paquets[plateforme] = (fichier, version, build, taille)
    return paquets


def verifier_macos(fichier, version, build):
    cible = 'BITUME.app/Contents/Info.plist'
    try:
        with zipfile.ZipFile(fichier) as zf:
            if cible not in zf.namelist():
                arret(f'{cible} absent de {fichier.name}')
            info = plistlib.loads(zf.read(cible))
    except (zipfile.BadZipFile, plistlib.InvalidFileException) as e:
        arret(f'{fichier.name} invalide : {e}')
    if info.get('CFBundleShortVersionString') != version or str(info.get('CFBundleVersion', '')) != build:
        arret(
            f'version incohérente dans {fichier.name} : '
            f'Info.plist indique {info.get("CFBundleShortVersionString")}-{info.get("CFBundleVersion")}'
        )


def verifier_windows(fichier, version, build, autonome):
    try:
        with zipfile.ZipFile(fichier) as zf:
            noms = zf.namelist()
            if not noms:
                arret(f'{fichier.name} est vide')
            for nom in noms:
                if nom.startswith('/') or '\\' in nom or not nom.startswith('BITUME/') or '..' in nom.split('/'):
                    arret(f'entrée hors BITUME/ dans {fichier.name} : {nom}')
            if not any(n.startswith('BITUME/CSO/') for n in noms):
                arret(f'dossier BITUME/CSO/ absent de {fichier.name}')
            if not any(n.startswith('BITUME/Ressources/') for n in noms):
                arret(f'dossier BITUME/Ressources/ absent de {fichier.name}')
            if 'BITUME/BITUME.exe' not in noms:
                arret(f'BITUME/BITUME.exe absent de {fichier.name}')
            a_node = 'BITUME/Ressources/node.exe' in noms
            if autonome and not a_node:
                arret(f'BITUME/Ressources/node.exe absent de {fichier.name}')
            if not autonome and a_node:
                arret(f'BITUME/Ressources/node.exe présent dans {fichier.name}')
            exe = zf.read('BITUME/BITUME.exe')
    except zipfile.BadZipFile as e:
        arret(f'{fichier.name} invalide : {e}')
    attendu = f'BITUME Windows x64 {version} ({build})'.encode('ascii')
    if attendu not in exe:
        arret(f'chaîne « {attendu.decode()} » absente de BITUME/BITUME.exe dans {fichier.name}')


def verifier_notes(notes):
    if not notes or not (1 <= len(notes) <= 8):
        arret('il faut entre 1 et 8 notes (--note)')
    for note in notes:
        if '\n' in note or '\r' in note:
            arret('une note ne doit pas contenir de retour à la ligne')
        if any(ord(c) < 0x20 or 0x7f <= ord(c) <= 0x9f for c in note):
            arret('une note contient un caractère de contrôle')
        if not note.strip():
            arret('une note ne peut pas être vide')
        if len(note) > 90:
            arret(f'note trop longue ({len(note)} caractères, 90 au plus) : {note}')


def sha256_fichier(chemin):
    h = hashlib.sha256()
    with chemin.open('rb') as f:
        for bloc in iter(lambda: f.read(1 << 20), b''):
            h.update(bloc)
    return h.hexdigest()


def verifier_avec_lecteur(depot, sortie):
    source = depot / 'natif/macos/tests/manifeste.cpp'
    if not source.is_file() or not shutil.which('xcrun'):
        return
    probe = subprocess.run(['xcrun', '--find', 'clang++'], capture_output=True)
    if probe.returncode != 0:
        return
    with tempfile.TemporaryDirectory(prefix='bitume-manifeste-') as tmp:
        binaire = pathlib.Path(tmp) / 'manifeste'
        comp = subprocess.run(
            ['xcrun', 'clang++', '-std=c++20', str(source), '-o', str(binaire)],
            capture_output=True, text=True,
        )
        if comp.returncode != 0:
            arret(f'compilation de manifeste.cpp impossible :\n{comp.stderr.strip()}')
        exec_ = subprocess.run([str(binaire), str(sortie)], capture_output=True, text=True)
        if exec_.returncode != 0:
            arret(f'manifeste.cpp a refusé {sortie} : {exec_.stderr.strip()}')


def main():
    depot = pathlib.Path(__file__).resolve().parents[2]
    analyseur = argparse.ArgumentParser(description='Construit et vérifie versions.txt.')
    analyseur.add_argument('dossier', type=pathlib.Path, help='Dossier contenant les trois ZIP')
    analyseur.add_argument('--note', action='append', dest='notes', default=[], help='Note de version (1 à 8)')
    analyseur.add_argument('--sortie', type=pathlib.Path, default=depot / 'deploiement/versions.txt',
                           help='Fichier à écrire (par défaut : deploiement/versions.txt)')
    args = analyseur.parse_args()

    verifier_notes(args.notes)
    paquets = trouver_paquets(args.dossier.resolve())
    verifier_macos(*paquets['macos'][:3])
    verifier_windows(*paquets['windows'][:3], autonome=False)
    verifier_windows(*paquets['windows-autonome'][:3], autonome=True)

    lignes = ['BITUME versions 1']
    for plateforme, _ in MOTIFS:
        fichier, version, build, taille = paquets[plateforme]
        lignes.append(f'{plateforme} {version} {build} {fichier.name} {taille} {sha256_fichier(fichier)}')
    for note in args.notes:
        lignes.append(f'- {note}')
    contenu = ('\n'.join(lignes) + '\n').encode('utf-8')

    args.sortie.parent.mkdir(parents=True, exist_ok=True)
    args.sortie.write_bytes(contenu)
    relu = args.sortie.read_bytes()
    if relu != contenu or b'\r' in relu:
        arret(f'relecture incohérente de {args.sortie}')
    verifier_avec_lecteur(depot, args.sortie)


if __name__ == '__main__':
    main()
