#!/usr/bin/env python3
"""Essais hors-ligne de versions.py, manifeste.cpp, publication.py et deposer.sh.

Fabrique de faux paquets ZIP dans un dossier temporaire et simule le serveur
avec de faux ssh, scp et curl placés en tête de PATH. N'accède jamais au réseau
ni au vrai serveur.
"""
import hashlib, os, pathlib, plistlib, re, shutil, stat, subprocess, sys, tempfile, zipfile

RACINE = pathlib.Path(__file__).resolve().parents[2]


def faire_plist(version, build):
    return plistlib.dumps({
        'CFBundleExecutable': 'BITUME',
        'CFBundleIdentifier': 'fr.estrasse.bitume',
        'CFBundleName': 'BITUME',
        'CFBundlePackageType': 'APPL',
        'CFBundleShortVersionString': version,
        'CFBundleVersion': str(build),
    })


def ecrire_zip(chemin, fichiers):
    with zipfile.ZipFile(chemin, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        for nom, contenu in fichiers.items():
            zf.writestr(nom, contenu)


def fabriquer_lot(dossier, version='0.2.15', build_mac=18, build_win=12):
    dossier.mkdir(parents=True, exist_ok=True)
    mac = dossier / f'BITUME-macOS-Metal-{version}-{build_mac}.zip'
    win = dossier / f'BITUME-Windows-x64-{version}-{build_win}.zip'
    seul = dossier / f'BITUME-Windows-x64-{version}-{build_win}-autonome.zip'
    ecrire_zip(mac, {
        'BITUME.app/Contents/Info.plist': faire_plist(version, build_mac),
        'BITUME.app/Contents/MacOS/BITUME': b'faux binaire mac',
    })
    exe = b'\x00MZ\x00' + f'BITUME Windows x64 {version} ({build_win})'.encode('ascii') + b'\x00'
    base_win = {
        'BITUME/BITUME.exe': exe,
        'BITUME/CSO/piste.cso': b'shader',
        'BITUME/Ressources/physique.js': b'// physique',
    }
    ecrire_zip(win, base_win)
    ecrire_zip(seul, {**base_win, 'BITUME/Ressources/node.exe': b'faux node'})
    return mac, win, seul


def lancer(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def verifier(cond, msg):
    if not cond:
        raise AssertionError(msg)


def tester_manifeste_cpp(tmp):
    src = RACINE / 'natif/macos/tests/manifeste.cpp'
    bin_path = tmp / 'manifeste'
    r = lancer(['xcrun', 'clang++', '-std=c++20', str(src), '-o', str(bin_path)])
    verifier(r.returncode == 0, f'compilation manifeste.cpp échouée : {r.stderr}')

    h = 'a' * 64
    valide = tmp / 'ok.txt'
    valide.write_text(
        'BITUME versions 1\n'
        f'macos 0.2.15 18 BITUME-macOS-Metal-0.2.15-18.zip 12345 {h}\n'
        f'windows 0.2.15 12 BITUME-Windows-x64-0.2.15-12.zip 23456 {h}\n'
        f'windows-autonome 0.2.15 12 BITUME-Windows-x64-0.2.15-12-autonome.zip 34567 {h}\n'
        '- Une nouveauté\n',
        encoding='utf-8',
    )
    r = lancer([str(bin_path), str(valide)])
    verifier(r.returncode == 0, f'manifeste valide refusé : {r.stderr}')

    incomplet = tmp / 'manque.txt'
    incomplet.write_text(
        'BITUME versions 1\n'
        f'macos 0.2.15 18 BITUME-macOS-Metal-0.2.15-18.zip 12345 {h}\n'
        f'windows 0.2.15 12 BITUME-Windows-x64-0.2.15-12.zip 23456 {h}\n',
        encoding='utf-8',
    )
    r = lancer([str(bin_path), str(incomplet)])
    verifier(r.returncode != 0 and 'windows-autonome' in r.stderr, f'manquant accepté : {r.stderr}')

    casse = tmp / 'casse.txt'
    casse.write_text('PAS UN EN-TETE\n', encoding='utf-8')
    r = lancer([str(bin_path), str(casse)])
    verifier(r.returncode != 0, 'fichier cassé accepté')
    print('OK  manifeste.cpp (valide, plateforme manquante, en-tête invalide)')


def tester_versions_py(tmp):
    script = RACINE / 'tools/publication/versions.py'
    lot = tmp / 'lot_ok'
    mac, win, seul = fabriquer_lot(lot)
    sortie = tmp / 'versions.txt'
    r = lancer([sys.executable, str(script), str(lot), '--note', 'Mise à jour dans le jeu', '--note', 'Corrections diverses', '--sortie', str(sortie)])
    verifier(r.returncode == 0, f'versions.py a échoué : {r.stderr}')
    brut = sortie.read_bytes()
    verifier(b'\r' not in brut, 'retour chariot dans versions.txt')
    lignes = brut.decode('utf-8').splitlines()
    verifier(lignes[0] == 'BITUME versions 1', f'en-tête inattendu : {lignes[0]}')
    verifier(len(lignes) == 6, f'nombre de lignes inattendu : {len(lignes)}')
    verifier(lignes[1].startswith(f'macos 0.2.15 18 {mac.name} {mac.stat().st_size} '), lignes[1])
    verifier(lignes[4] == '- Mise à jour dans le jeu', lignes[4])
    verifier(lignes[5] == '- Corrections diverses', lignes[5])

    def doit_echouer(dossier, notes, label):
        out = tmp / f'err_{label}.txt'
        cmd = [sys.executable, str(script), str(dossier), '--sortie', str(out)]
        for n in notes:
            cmd += ['--note', n]
        res = lancer(cmd)
        verifier(res.returncode != 0, f'versions.py aurait dû refuser : {label}')

    # Doublon macOS
    d = tmp / 'dup'
    fabriquer_lot(d)
    shutil.copy(d / mac.name, d / 'BITUME-macOS-Metal-0.2.15-19.zip')
    doit_echouer(d, ['ok'], 'doublon_mac')

    # Info.plist incohérent
    d = tmp / 'plist_ko'
    fabriquer_lot(d)
    ecrire_zip(d / mac.name, {'BITUME.app/Contents/Info.plist': faire_plist('0.2.14', 18)})
    doit_echouer(d, ['ok'], 'plist_ko')

    # Chaîne Windows absente
    d = tmp / 'exe_ko'
    fabriquer_lot(d)
    ecrire_zip(d / win.name, {
        'BITUME/BITUME.exe': b'BITUME Windows x64 0.2.14 (12)',
        'BITUME/CSO/a.cso': b'x',
        'BITUME/Ressources/a.js': b'x',
    })
    doit_echouer(d, ['ok'], 'exe_ko')

    # Fichier hors BITUME/
    d = tmp / 'hors_bitume'
    fabriquer_lot(d)
    ecrire_zip(d / win.name, {
        'BITUME/BITUME.exe': b'BITUME Windows x64 0.2.15 (12)',
        'BITUME/CSO/a.cso': b'x',
        'BITUME/Ressources/a.js': b'x',
        'intrus.txt': b'x',
    })
    doit_echouer(d, ['ok'], 'hors_bitume')

    # CSO manquant
    d = tmp / 'sans_cso'
    fabriquer_lot(d)
    ecrire_zip(d / win.name, {
        'BITUME/BITUME.exe': b'BITUME Windows x64 0.2.15 (12)',
        'BITUME/Ressources/a.js': b'x',
    })
    doit_echouer(d, ['ok'], 'sans_cso')

    # node.exe dans le paquet non autonome
    d = tmp / 'node_en_trop'
    fabriquer_lot(d)
    ecrire_zip(d / win.name, {
        'BITUME/BITUME.exe': b'BITUME Windows x64 0.2.15 (12)',
        'BITUME/CSO/a.cso': b'x',
        'BITUME/Ressources/node.exe': b'x',
    })
    doit_echouer(d, ['ok'], 'node_en_trop')

    # node.exe absent de l'autonome
    d = tmp / 'node_absent'
    fabriquer_lot(d)
    ecrire_zip(d / seul.name, {
        'BITUME/BITUME.exe': b'BITUME Windows x64 0.2.15 (12)',
        'BITUME/CSO/a.cso': b'x',
        'BITUME/Ressources/a.js': b'x',
    })
    doit_echouer(d, ['ok'], 'node_absent')

    # Notes invalides
    doit_echouer(lot, [], 'zero_note')
    doit_echouer(lot, [f'note {i}' for i in range(9)], 'neuf_notes')
    doit_echouer(lot, ['x' * 91], 'note_trop_longue')
    doit_echouer(lot, ['ligne 1\nligne 2'], 'note_retour_ligne')
    print('OK  tools/publication/versions.py (création, relecture, lecteur C++, 11 cas de refus)')


def tester_publication_py(tmp):
    copie = tmp / 'copie_depot'
    shutil.copytree(RACINE / 'tools/publication', copie / 'tools/publication')
    shutil.copytree(RACINE / 'deploiement', copie / 'deploiement')
    lot15 = tmp / 'lot_15'
    fabriquer_lot(lot15, '0.2.15', 18, 12)
    pub = copie / 'tools/publication/publication.py'
    index = copie / 'deploiement/index.html'
    sha = copie / 'deploiement/publications.sha256'
    # Partir toujours de l'accueil de la 0.2.14, quelle que soit la version en ligne aujourd'hui.
    page, liste = index.read_text(), sha.read_text()
    for motif, neuf in ((r'(BITUME-macOS-Metal-)[0-9.]+-[0-9]+', r'\g<1>0.2.14-17'),
                        (r'(BITUME-Windows-x64-)[0-9.]+-[0-9]+', r'\g<1>0.2.14-11')):
        page, liste = re.sub(motif, neuf, page), re.sub(motif, neuf, liste)
    page = re.sub(r'(<small>(?:Apple Silicon|x64|Autonome) · )[0-9.]+ · ', r'\1', page)
    page = re.sub(r'(Les applications )[0-9.]+(?:(?:, [0-9.]+)* et [0-9.]+)?( se rejoignent, les applications )[0-9.]+',
                  r'\g<1>0.2.14\g<2>0.2.13', page)
    page = re.sub(r'\n[^\n]*mises à jour dès l’accueil[^\n]*', '', page)
    index.write_text(page); sha.write_text(liste)
    avant_index, avant_sha = page, liste

    # Sans --ecrire : affiche diff et ne modifie rien
    r = lancer([sys.executable, str(pub), str(lot15)])
    verifier(r.returncode == 0, f'publication.py aperçu échoué : {r.stderr}')
    verifier('BITUME-macOS-Metal-0.2.15-18.zip' in r.stdout, 'diff mac absent')
    verifier('0.2.14 et 0.2.15 se rejoignent' in r.stdout, 'diff compatibilité 0.2.15 absent')
    verifier('mises à jour dès l’accueil' in r.stdout, 'diff phrase mise à jour absent')
    verifier(index.read_text() == avant_index and sha.read_text() == avant_sha, 'fichiers modifiés sans --ecrire')

    # Avec --ecrire pour 0.2.15
    r = lancer([sys.executable, str(pub), str(lot15), '--ecrire'])
    verifier(r.returncode == 0 and 'écrit' in r.stdout, f'publication.py --ecrire échoué : {r.stderr}')
    t15 = index.read_text()
    verifier('versions/BITUME-macOS-Metal-0.2.15-18.zip' in t15, 'lien mac 0.2.15 absent')
    verifier('versions/BITUME-Windows-x64-0.2.15-12.zip' in t15, 'lien win 0.2.15 absent')
    for plateforme in ('Apple Silicon', 'x64', 'Autonome'):
        verifier(f'{plateforme} · 0.2.15 · ZIP' in t15, f'version absente de la carte {plateforme}')
    verifier('versions/BITUME-Windows-x64-0.2.15-12-autonome.zip' in t15, 'lien autonome 0.2.15 absent')
    verifier('0.2.14 et 0.2.15 se rejoignent, les applications 0.2.13 ne les rejoignent plus.' in t15, 'texte réseau 0.2.15 incorrect')
    verifier(t15.count('mises à jour dès l’accueil') == 1, 'phrase mise à jour absente ou dupliquée')
    s15 = sha.read_text()
    verifier('BITUME-macOS-Metal-0.2.14-17.zip' not in s15 and 'BITUME-macOS-Metal-0.2.15-18.zip' in s15, 'publications.sha256 mal mis à jour')
    verifier('cockpit.webp' in s15, 'webp perdu dans publications.sha256')

    # Passage suivant 0.2.15 -> 0.2.16 (généralité)
    lot16 = tmp / 'lot_16'
    fabriquer_lot(lot16, '0.2.16', 19, 13)
    r = lancer([sys.executable, str(pub), str(lot16), '--ecrire'])
    verifier(r.returncode == 0, f'publication.py 0.2.16 échoué : {r.stderr}')
    t16 = index.read_text()
    verifier('versions/BITUME-macOS-Metal-0.2.16-19.zip' in t16, 'lien mac 0.2.16 absent')
    verifier('applications 0.2.16 se rejoignent, les applications 0.2.15 ne les rejoignent plus.' in t16, 'texte réseau 0.2.16 incorrect')
    verifier(t16.count('mises à jour dès l’accueil') == 1, 'phrase mise à jour dupliquée en 0.2.16')
    # Vérifier les suites compatibles et les ruptures entre elles.
    for v, mac, win, attendu in (('0.2.18', 21, 15, 'applications 0.2.18 se rejoignent, les applications 0.2.16 '),
                                 ('0.2.19', 22, 16, 'applications 0.2.18 et 0.2.19 se rejoignent, les applications 0.2.16 '),
                                 ('0.2.20', 23, 17, 'applications 0.2.18, 0.2.19 et 0.2.20 se rejoignent, les applications 0.2.16 '),
                                 ('0.2.21', 24, 18, 'applications 0.2.21 se rejoignent, les applications 0.2.20 '),
                                 ('0.2.22', 25, 19, 'applications 0.2.22 se rejoignent, les applications 0.2.21 '),
                                 ('0.2.23', 26, 20, 'applications 0.2.22 et 0.2.23 se rejoignent, les applications 0.2.21 ')):
        lot = tmp / f'lot_{v}'
        fabriquer_lot(lot, v, mac, win)
        r = lancer([sys.executable, str(pub), str(lot), '--ecrire'])
        verifier(r.returncode == 0, f'publication.py {v} échoué : {r.stderr}')
        verifier(attendu in index.read_text(), f'texte réseau {v} incorrect')
    print('OK  tools/publication/publication.py (aperçu, 0.2.14->0.2.15->0.2.16, suites 0.2.18 à 0.2.23)')


def installer_faux_outils(faux_bin, serveur_dir):
    faux_bin.mkdir(parents=True, exist_ok=True)
    # Outils Linux simulés pour le script DISTANT sur macOS (utilisés uniquement par le faux ssh)
    shims = faux_bin / 'shims'
    shims.mkdir(exist_ok=True)

    (shims / 'sha256sum').write_text(
        '#!/usr/bin/env bash\n'
        'if [ "${1:-}" = "-c" ]; then\n'
        '  shift\n'
        '  quiet=\n'
        '  if [ "${1:-}" = "--quiet" ]; then quiet=-q; shift; fi\n'
        '  exec shasum -a 256 -c $quiet "$@"\n'
        'fi\n'
        'exec shasum -a 256 "$@"\n',
        encoding='utf-8',
    )
    (shims / 'stat').write_text(
        '#!/usr/bin/env bash\n'
        'if [ "${1:-}" = "-c" ] && [ "${2:-}" = "%s" ]; then\n'
        '  shift 2\n'
        '  exec /usr/bin/stat -f %z "$@"\n'
        'fi\n'
        'exec /usr/bin/stat "$@"\n',
        encoding='utf-8',
    )
    (shims / 'flock').write_text('#!/usr/bin/env bash\nexit 0\n', encoding='utf-8')
    (shims / 'systemctl').write_text('#!/usr/bin/env bash\nexit 0\n', encoding='utf-8')
    (shims / 'mv').write_text(
        '#!/usr/bin/env python3\n'
        'import os, shutil, sys\n'
        'args = sys.argv[1:]\n'
        'no_clobber = False\n'
        'while args and args[0].startswith("-"):\n'
        '    flag = args.pop(0)\n'
        '    if "n" in flag: no_clobber = True\n'
        'src, dst = args[0], args[1]\n'
        'if no_clobber and os.path.lexists(dst):\n'
        '    sys.exit(0)\n'
        'os.replace(src, dst)\n',
        encoding='utf-8',
    )
    for p in shims.iterdir():
        p.chmod(0o755)

    (faux_bin / 'ssh').write_text(
        '#!/usr/bin/env python3\n'
        'import os, subprocess, sys\n'
        f'SERVEUR = {str(serveur_dir)!r}\n'
        f'SHIMS = {str(shims)!r}\n'
        'args = sys.argv[1:]\n'
        'while args and args[0].startswith("-"):\n'
        '    opt = args.pop(0)\n'
        '    if opt == "-o" and args: args.pop(0)\n'
        'hote = args.pop(0)\n'
        'if hote != "amiga": sys.exit(f"hôte inattendu : {hote}")\n'
        'cmd = " ".join(args).replace("/home/ddd", SERVEUR)\n'
        'env = os.environ.copy()\n'
        'env["PATH"] = SHIMS + ":" + env["PATH"]\n'
        'env["HOME"] = SERVEUR\n'
        'os.makedirs(SERVEUR, exist_ok=True)\n'
        'r = subprocess.run(["/bin/bash", "-c", cmd], cwd=SERVEUR, env=env)\n'
        'sys.exit(r.returncode)\n',
        encoding='utf-8',
    )
    (faux_bin / 'scp').write_text(
        '#!/usr/bin/env python3\n'
        'import os, shutil, sys\n'
        f'SERVEUR = {str(serveur_dir)!r}\n'
        'args = sys.argv[1:]\n'
        'while args and args[0].startswith("-"):\n'
        '    opt = args.pop(0)\n'
        '    if opt == "-o" and args: args.pop(0)\n'
        '*sources, dest = args\n'
        'if not dest.startswith("amiga:"): sys.exit(f"destination inattendue : {dest}")\n'
        'cible = dest.split(":", 1)[1]\n'
        'if cible.startswith("/home/ddd"): cible = SERVEUR + cible[len("/home/ddd"):]\n'
        'elif not cible.startswith("/"): cible = os.path.join(SERVEUR, cible)\n'
        'if cible.endswith("/") or os.path.isdir(cible):\n'
        '    os.makedirs(cible, exist_ok=True)\n'
        '    for s in sources:\n'
        '        shutil.copy2(s, os.path.join(cible, os.path.basename(s)))\n'
        'else:\n'
        '    os.makedirs(os.path.dirname(cible), exist_ok=True)\n'
        '    shutil.copy2(sources[0], cible)\n',
        encoding='utf-8',
    )
    (faux_bin / 'curl').write_text(
        '#!/usr/bin/env python3\n'
        'import os, sys\n'
        f'CURRENT = {str(serveur_dir / "apps/bitume/current")!r}\n'
        'args = sys.argv[1:]\n'
        'head = False\n'
        'enc = "identity"\n'
        'url = None\n'
        'i = 0\n'
        'while i < len(args):\n'
        '    a = args[i]\n'
        '    if a in ("-H", "--max-time", "-m", "--retry"):\n'
        '        val = args[i + 1]\n'
        '        if a == "-H" and val.lower().startswith("accept-encoding:"):\n'
        '            enc = val.split(":", 1)[1].strip()\n'
        '        i += 2; continue\n'
        '    if a.startswith("-"):\n'
        '        if "I" in a: head = True\n'
        '        i += 1; continue\n'
        '    url = a; i += 1\n'
        'if not url or not url.startswith("https://bitume.estrasse.fr/"):\n'
        '    sys.exit(22)\n'
        'rel = url[len("https://bitume.estrasse.fr/"):]\n'
        'if rel == "salon/sante":\n'
        '    sys.stdout.write("salon BITUME ok\\n"); sys.exit(0)\n'
        'if rel == "": rel = "index.html"\n'
        'chemin = os.path.join(CURRENT, rel)\n'
        'if enc == "br" and os.path.isfile(chemin + ".br"): chemin += ".br"\n'
        'elif enc == "gzip" and os.path.isfile(chemin + ".gz"): chemin += ".gz"\n'
        'if not os.path.isfile(chemin):\n'
        '    sys.exit(22)\n'
        'if head:\n'
        '    sys.stdout.write(f"HTTP/2 200\\r\\nContent-Length: {os.path.getsize(chemin)}\\r\\n\\r\\n")\n'
        'else:\n'
        '    sys.stdout.buffer.write(open(chemin, "rb").read())\n',
        encoding='utf-8',
    )
    for nom in ('ssh', 'scp', 'curl'):
        (faux_bin / nom).chmod(0o755)


def git(depot, *args):
    r = lancer(['git', '-C', str(depot), *args])
    verifier(r.returncode == 0, f'git {" ".join(args)} échoué : {r.stderr}')
    return r.stdout.strip()


def tester_deposer_sh(tmp):
    depot = tmp / 'faux_depot'
    serveur = tmp / 'faux_serveur'
    faux_bin = tmp / 'faux_bin'
    pubs = tmp / 'publications'
    installer_faux_outils(faux_bin, serveur)

    # Préparer le faux dépôt git
    depot.mkdir()
    shutil.copytree(RACINE / 'deploiement', depot / 'deploiement')
    shutil.copytree(RACINE / 'tools/publication', depot / 'tools/publication')
    shutil.copytree(RACINE / 'natif', depot / 'natif')
    shutil.copy2(RACINE / 'deposer.sh', depot / 'deposer.sh')
    (depot / 'dist').mkdir()
    (depot / 'dist/bitume.html').write_text('<!doctype html><title>BITUME</title>\n', encoding='utf-8')
    (depot / 'serveur').mkdir()
    (depot / 'serveur/salon.mjs').write_text('// salon\n', encoding='utf-8')
    (depot / 'serveur/visites.mjs').write_text('// visites\n', encoding='utf-8')
    (depot / 'construire.py').write_text('#!/usr/bin/env python3\n', encoding='utf-8')
    (depot / 'SIZE.json').write_text('{}\n', encoding='utf-8')
    (depot / 'VERSION.json').write_text('{}\n', encoding='utf-8')
    (depot / 'src').mkdir()
    (depot / 'src/jeu.js').write_text('// jeu\n', encoding='utf-8')

    # Faux ZIP + faux WebP pour BITUME_PUBLICATIONS
    fabriquer_lot(pubs, '0.2.15', 18, 12)
    for webp in ('cockpit.webp', 'longues-ombres.webp', 'peloton.webp'):
        (pubs / webp).write_bytes(f'faux {webp}'.encode('ascii'))

    # Mettre à jour index.html + publications.sha256 (avec les faux WebP) + versions.txt
    r = lancer([sys.executable, str(depot / 'tools/publication/publication.py'), str(pubs), '--ecrire'])
    verifier(r.returncode == 0, f'publication.py dans faux dépôt échoué : {r.stderr}')
    # Le lot courant ne contient pas les anciennes archives, déjà en cache sur le serveur.
    cache = serveur / 'apps/bitume/publications/sha256'
    cache.mkdir(parents=True, exist_ok=True)
    historiques = {}
    lignes_sha = []
    for l in (depot / 'deploiement/publications.sha256').read_text().splitlines():
        h, nom = l.split('  ', 1)
        if nom.endswith('.webp'):
            h = hashlib.sha256((pubs / nom).read_bytes()).hexdigest()
        elif nom.endswith('.zip') and not (pubs / nom).is_file():
            archive = f'archive conservée {nom}'.encode()
            h = hashlib.sha256(archive).hexdigest()
            (cache / h).write_bytes(archive)
            historiques[nom] = h
        lignes_sha.append(f'{h}  {nom}')
    (depot / 'deploiement/publications.sha256').write_text('\n'.join(lignes_sha) + '\n', encoding='utf-8')

    r = lancer([
        sys.executable, str(depot / 'tools/publication/versions.py'), str(pubs),
        '--note', 'Mise à jour dans le jeu',
        '--sortie', str(depot / 'deploiement/versions.txt'),
    ])
    verifier(r.returncode == 0, f'versions.py dans faux dépôt échoué : {r.stderr}')

    git(depot, 'init', '-q')
    git(depot, 'config', 'user.email', 'essai@local')
    git(depot, 'config', 'user.name', 'Essai')

    # Préparer une ancienne release sans versions.txt sur le faux serveur (pour le retour arrière)
    ancien_commit = '0' * 40
    ancienne = serveur / 'apps/bitume/releases' / ancien_commit
    ancienne.mkdir(parents=True)
    (ancienne / 'index.html').write_text('ancienne version\n', encoding='utf-8')
    os.symlink(f'releases/{ancien_commit}', serveur / 'apps/bitume/current')
    (serveur / 'apps/caddy-shared/vhosts.d').mkdir(parents=True)

    env = os.environ.copy()
    env['PATH'] = f'{faux_bin}:{env["PATH"]}'
    env['BITUME_PUBLICATIONS'] = str(pubs)

    # 1. Refus si versions.txt n'est pas suivi par git
    git(depot, 'add', 'construire.py', 'deposer.sh', 'dist', 'serveur', 'src', 'SIZE.json', 'VERSION.json',
        'deploiement/index.html', 'deploiement/redirection.html', 'deploiement/publications.sha256', 'deploiement/precompresser.mjs',
        'deploiement/bitume-salon.service', 'deploiement/bitume.estrasse.fr.Caddyfile')
    git(depot, 'commit', '-q', '-m', 'sans versions.txt')
    r = lancer([str(depot / 'deposer.sh')], env=env)
    verifier(r.returncode != 0, 'deposer.sh aurait dû refuser versions.txt non suivi par git')

    # 2. Premier dépôt complet avec versions.txt suivi
    git(depot, 'add', 'deploiement/versions.txt')
    git(depot, 'commit', '-q', '-m', 'avec versions.txt')
    commit_ok = git(depot, 'rev-parse', 'HEAD')
    r = lancer([str(depot / 'deposer.sh')], env=env)
    verifier(r.returncode == 0, f'deposer.sh a échoué :\nSTDOUT:\n{r.stdout}\nSTDERR:\n{r.stderr}')
    verifier('EN LIGNE  https://bitume.estrasse.fr/versions.txt' in r.stdout, f'sortie publique versions.txt absente :\n{r.stdout}')

    en_ligne = serveur / 'apps/bitume/current'
    verifier(os.readlink(en_ligne) == f'releases/{commit_ok}', 'current ne pointe pas sur le bon commit')
    accueil = (en_ligne / 'index.html').read_text()
    verifier('bitume.html' not in accueil and 'WebGPU' not in accueil and 'page Web' not in accueil,
             'l’accueil propose encore le jeu Web')
    verifier(accueil.count('class="lien" download') == 3, 'les trois téléchargements doivent être visibles')
    renvoi = (en_ligne / 'bitume.html').read_text()
    verifier(renvoi == (depot / 'deploiement/redirection.html').read_text()
             and 'http-equiv="refresh" content="0;url=/"' in renvoi and '<a href="/">' in renvoi
             and '<script' not in renvoi, 'l’ancien lien doit renvoyer aux téléchargements')
    v_srv = en_ligne / 'versions.txt'
    verifier(v_srv.is_file(), 'versions.txt absent sur le serveur')
    verifier(stat.S_IMODE(v_srv.stat().st_mode) == 0o644, f'droits inattendus : {oct(stat.S_IMODE(v_srv.stat().st_mode))}')
    verifier(not (en_ligne / 'versions.txt.br').exists() and not (en_ligne / 'versions.txt.gz').exists(),
             'versions.txt ne doit pas avoir de version compressée')
    verifier(v_srv.read_bytes() == (depot / 'deploiement/versions.txt').read_bytes(), 'contenu versions.txt différent')
    for nom, empreinte in historiques.items():
        fichier = en_ligne / 'versions' / nom
        verifier(fichier.is_file() and hashlib.sha256(fichier.read_bytes()).hexdigest() == empreinte,
                 f'archive historique absente ou modifiée : {nom}')

    # 3. Redépôt du même commit sans BITUME_PUBLICATIONS (cache + boucle cmp)
    env_cache = dict(env)
    env_cache.pop('BITUME_PUBLICATIONS', None)
    r = lancer([str(depot / 'deposer.sh')], env=env_cache)
    verifier(r.returncode == 0, f'redépôt même commit échoué : {r.stderr}')

    # 4. Retour arrière vers l'ancienne release sans versions.txt
    os.symlink(f'releases/{ancien_commit}', serveur / 'apps/bitume/current.new')
    os.replace(serveur / 'apps/bitume/current.new', serveur / 'apps/bitume/current')
    verifier((en_ligne / 'index.html').read_text() == 'ancienne version\n', 'retour arrière index.html échoué')
    verifier(not (en_ligne / 'versions.txt').exists(), 'versions.txt encore présent après retour arrière')
    r_curl = lancer([str(faux_bin / 'curl'), '-fsS', 'https://bitume.estrasse.fr/versions.txt'])
    verifier(r_curl.returncode != 0, 'versions.txt devrait répondre 404 après retour arrière')

    # Remettre current sur commit_ok pour les tests d'erreur suivants
    os.symlink(f'releases/{commit_ok}', serveur / 'apps/bitume/current.new')
    os.replace(serveur / 'apps/bitume/current.new', serveur / 'apps/bitume/current')

    # 5. Refus avant envoi si taille locale fausse (BITUME_PUBLICATIONS défini)
    v_orig = (depot / 'deploiement/versions.txt').read_text()
    lignes = v_orig.splitlines()
    champs = lignes[1].split(' ')
    champs[4] = str(int(champs[4]) + 1)
    (depot / 'deploiement/versions.txt').write_text('\n'.join([lignes[0], ' '.join(champs), *lignes[2:]]) + '\n')
    git(depot, 'commit', '-q', '-am', 'taille fausse')
    r = lancer([str(depot / 'deposer.sh')], env=env)
    verifier(r.returncode != 0 and 'taille locale' in r.stderr, f'taille locale fausse non refusée : {r.stderr}')
    verifier(os.readlink(en_ligne) == f'releases/{commit_ok}', 'current a basculé malgré taille locale fausse')

    # 6. Refus sur le serveur avant bascule si taille fausse et BITUME_PUBLICATIONS absent
    r = lancer([str(depot / 'deposer.sh')], env=env_cache)
    verifier(r.returncode != 0 and 'Taille serveur incorrecte' in r.stderr, f'taille serveur fausse non refusée : {r.stderr}')
    verifier(os.readlink(en_ligne) == f'releases/{commit_ok}', 'current a basculé malgré taille serveur fausse')

    # 7. Refus avant envoi si empreinte dans versions.txt diffère de publications.sha256
    champs = lignes[1].split(' ')
    champs[5] = '0' * 64
    (depot / 'deploiement/versions.txt').write_text('\n'.join([lignes[0], ' '.join(champs), *lignes[2:]]) + '\n')
    git(depot, 'commit', '-q', '-am', 'empreinte fausse')
    r = lancer([str(depot / 'deposer.sh')], env=env)
    verifier(r.returncode != 0 and 'publications.sha256' in r.stderr, f'empreinte fausse non refusée : {r.stderr}')

    # 8. Refus avant envoi si l'archive contient une autre version que celle annoncée (cas réel du 0.2.16-19)
    for fichier, contenu, attendu in (
        ('BITUME-macOS-Metal-0.2.15-18.zip',
         {'BITUME.app/Contents/Info.plist': faire_plist('0.2.14', 17)}, 'Info.plist indique 0.2.14-17'),
        ('BITUME-Windows-x64-0.2.15-12.zip',
         {'BITUME/BITUME.exe': b'BITUME Windows x64 0.2.14 (11)', 'BITUME/CSO/a.cso': b'x',
          'BITUME/Ressources/a.js': b'x'}, 'BITUME Windows x64 0.2.15 (12)'),
    ):
        faux = tmp / ('faux_' + fichier.split('-')[1])
        shutil.copytree(pubs, faux)
        ecrire_zip(faux / fichier, contenu)
        octets, empreinte = (faux / fichier).stat().st_size, hashlib.sha256((faux / fichier).read_bytes()).hexdigest()
        liste = []
        for l in v_orig.splitlines():
            c = l.split(' ')
            if len(c) == 6 and c[3] == fichier:
                c[4], c[5] = str(octets), empreinte
            liste.append(' '.join(c))
        (depot / 'deploiement/versions.txt').write_text('\n'.join(liste) + '\n', encoding='utf-8')
        (depot / 'deploiement/publications.sha256').write_text('\n'.join(
            f'{empreinte}  {fichier}' if l.endswith('  ' + fichier) else l for l in lignes_sha) + '\n', encoding='utf-8')
        git(depot, 'commit', '-q', '-am', 'version interne fausse')
        r = lancer([str(depot / 'deposer.sh')], env={**env, 'BITUME_PUBLICATIONS': str(faux)})
        verifier(r.returncode != 0 and attendu in r.stderr, f'version interne fausse non refusée ({fichier}) : {r.stderr}')
        verifier(os.readlink(en_ligne) == f'releases/{commit_ok}', 'current a basculé malgré une version interne fausse')

    print('OK  deposer.sh (premier dépôt, cache/cmp, retour arrière, refus git/taille locale/taille serveur/empreinte/version interne)')


def main():
    with tempfile.TemporaryDirectory(prefix='bitume-essais-') as td:
        tmp = pathlib.Path(td)
        tester_manifeste_cpp(tmp)
        tester_versions_py(tmp)
        tester_publication_py(tmp)
        tester_deposer_sh(tmp)
    print('TOUS LES ESSAIS SONT PASSÉS.')


if __name__ == '__main__':
    main()
