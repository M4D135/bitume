#!/bin/zsh
# Exécuter un tour de BITUME Metal 0.2.13 sur l’écran principal du Mac.
set -eu
cd "${0:A:h}"
jeu="$PWD/BITUME.app"
if [[ ! -x "$jeu/Contents/MacOS/BITUME" ]];then jeu="$HOME/Applications/BITUME.app";fi
if [[ ! -x "$jeu/Contents/MacOS/BITUME" ]] || [[ "$(plutil -extract CFBundleShortVersionString raw "$jeu/Contents/Info.plist")" != 0.2.13 ]];then
 print 'Placez la version 0.2.13 de BITUME.app à côté de cette commande.'
 exit 1
fi
codesign --verify --deep --strict "$jeu"
python3 -B - "$jeu/Contents/MacOS/BITUME" <<'PY'
import sys,subprocess,plistlib,json,time,datetime
from pathlib import Path
def ouverte():
    session=plistlib.loads(subprocess.check_output(['/usr/sbin/ioreg','-n','Root','-d1','-a']))
    return any(s.get('kCGSSessionOnConsoleKey') and s.get('kCGSessionLoginDoneKey') and
               not s.get('CGSSessionScreenIsLocked') for s in session.get('IOConsoleUsers',[]))
if not ouverte():
    sys.exit('Session Mac verrouillée. Relancez la commande après déverrouillage.')
print('BITUME • 12 pilotes sous la pluie • Écran principal • Max MSAA 4×')
print('Le tour automatique dure environ 3 min 20 s. Gardez le jeu visible. Échap interrompt la mesure.',flush=True)
nom=Path.cwd()/datetime.datetime.now().strftime('Tour-%Y%m%d-%H%M%S.jsonl')
with nom.open('x') as collecte:
    p=subprocess.Popen([sys.argv[1],'--muet','--tours','1','--circuit','1','--hz','60','--temps','0',
        '--profil','4','--aa','2','--definition','4','--reflets','2','--pluie','1',
        '--ecran-natif','--chronologie','--presentation','12000'],stdout=collecte)
    veille=None
    try:
        veille=subprocess.Popen(['/usr/bin/caffeinate','-di','-w',str(p.pid)])
        while p.poll() is None:
            time.sleep(2)
            if p.poll() is None and not ouverte():
                sys.exit('Mesure interrompue au verrouillage du Mac. Le relevé partiel reste dans '+nom.name)
        if p.returncode:sys.exit('Le jeu a interrompu le tour. Voir '+nom.name)
    finally:
        if p.poll() is None:p.terminate();p.wait()
        if veille is not None and veille.poll() is None:veille.terminate();veille.wait()
lignes=[json.loads(r) for r in nom.read_text().splitlines()]
if len(lignes)<4 or not lignes[-1].get('arrivee') or lignes[-1].get('expiration'):
    sys.exit('Tour incomplet. Voir '+nom.name)
configuration,vue,d=lignes[0],lignes[1],lignes[-1]
taille=(configuration['largeur'],configuration['hauteur'])
if (vue.get('ecran_natif') is not True or min(taille)<=0 or
    (vue['drawable_largeur'],vue['drawable_hauteur'])!=taille or (vue['vue_largeur'],vue['vue_hauteur'])!=taille):
    sys.exit('Les dimensions du rendu et de la vue ne correspondent pas. Voir '+nom.name)
if (configuration['profil'],configuration['msaa'],configuration['aa'],configuration['reflets'],configuration['pluie'],
    configuration['tours'],configuration['vue'],configuration['participants'],configuration['definition'],
    configuration['circuit'],d['frequence_cible_hz'])!=(4,4,2,2,1,1,0,12,4,'forets-du-pacifique',60):
    sys.exit('Réglages de mesure inattendus. Voir '+nom.name)
dates=sorted(x['presented_time_s'] for x in lignes[2:-1] if x['presented_time_s']>0)
if not 0 < d['soumises'] <= 12000 or d['demandes']!=12000 or len(dates)!=d['presentees'] or len(dates)<=60 or len(lignes)-3!=d['soumises']:
    sys.exit('Horodatages incomplets. Voir '+nom.name)
duree=max(dates[i+60]-t for i,t in enumerate(dates[:-60]))
if duree<=0:sys.exit('Horodatages invalides. Voir '+nom.name)
print(f"Surface affichée de {taille[0]} × {taille[1]} pixels. Rendu à l’échelle 1:1.")
print(f"Cadence moyenne {d['images_s']:.3f} i/s. Minimum sur 60 intervalles {60/duree:.3f} i/s.")
print(f"{d['presentees']} images présentées. {d['absentes']} sans date. {d['intervalles_longs']} intervalles au-delà de 25 ms.")
print(f"Intervalle le plus long de {d['intervalle_max_ms']:.3f} ms. {d['vblanks_manques']} rafraîchissements manqués estimés.")
print('Relevé enregistré dans '+str(nom))
PY
