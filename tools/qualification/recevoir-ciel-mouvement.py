#!/usr/bin/env python3
"""Vérifie le fichier natif enregistré ; ne mesure pas les FPS du jeu."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess


def recevoir_video(fichier, sortie, duree=12, taille=(1280, 720), apercu=True):
    sortie.mkdir(parents=True, exist_ok=True)
    rapport = {'format': 'bitume-ciel-video-reception-v1', 'fichier': fichier.name,
               'dureeDemandee': duree, 'tailleDemandee': list(taille), 'erreurs': [],
               'limite': 'Les horodatages et intervalles décrivent le fichier enregistré. Capture et encodage perturbent le rendu ; aucune mesure FPS du jeu ni validation automatique du scintillement.'}
    try:
        brut = fichier.read_bytes()
        rapport.update({'octets': len(brut), 'sha256': hashlib.sha256(brut).hexdigest()})
        probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_frames',
                                '-show_entries', 'stream=codec_name,width,height:format=duration:frame=best_effort_timestamp_time,pkt_duration_time',
                                '-of', 'json', str(fichier)], check=True, capture_output=True, text=True)
        if probe.stderr.strip():
            raise ValueError('ffprobe signale une erreur : ' + probe.stderr[-1000:])
        p = json.loads(probe.stdout)
        (sortie/'ffprobe.json').write_text(json.dumps(p, indent=2) + '\n')
        flux = p.get('streams') or []
        if len(flux) != 1 or [flux[0].get('width'), flux[0].get('height')] != list(taille):
            rapport['erreurs'].append('Dimensions du flux vidéo inattendues')
        temps = [float(f['best_effort_timestamp_time']) for f in p.get('frames', []) if 'best_effort_timestamp_time' in f]
        if len(temps) < 2 or not all(math.isfinite(t) for t in temps) or any(b <= a for a, b in zip(temps, temps[1:])):
            rapport['erreurs'].append('Horodatages vidéo absents ou non strictement croissants')
        # MediaRecorder peut livrer un WebM sans durée globale dans son en-tête.
        # Les PTS décodés restent la preuve de la couverture réelle du fichier.
        derniere_duree = float((p.get('frames') or [{}])[-1].get('pkt_duration_time', 0))
        duree_lue = temps[-1] - temps[0] + derniere_duree if temps else 0
        if not math.isfinite(duree_lue) or duree_lue < duree - .5:
            rapport['erreurs'].append('Le fichier ne couvre pas la séquence demandée à une demi-seconde près')
        intervalles = sorted((b-a)*1000 for a, b in zip(temps, temps[1:]))
        rapport['echantillonnageFichier'] = {
            'codec': flux[0].get('codec_name') if flux else None,
            'images': len(temps), 'dureeSecondes': duree_lue,
            'premierPTS': temps[0] if temps else None, 'dernierPTS': temps[-1] if temps else None,
            'intervalleP50Ms': intervalles[len(intervalles)//2] if intervalles else None,
            'intervalleP95Ms': intervalles[min(len(intervalles)-1, int(len(intervalles)*.95))] if intervalles else None,
            'intervalleMaxMs': max(intervalles) if intervalles else None,
            'intervallesAuDelaDe100ms': [{'debutPTS': a, 'finPTS': b, 'dureeMs': (b-a)*1000}
                                       for a, b in zip(temps, temps[1:]) if b-a > .1],
            'lecture': 'Cadence d’échantillonnage du fichier uniquement ; les intervalles longs limitent les détails temporels inspectables.'}
        # Lire toutes les images décodées, sans duplication de cadence. La région
        # centrale appartient au vrai canvas ; aucun HUD DOM ne peut la valider.
        # Garder la base de temps du WebM : la cadence nominale peut arrondir deux PTS distincts au même pas.
        proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-xerror', '-err_detect', 'explode', '-i', str(fichier), '-an', '-sn',
                                 '-vf', 'crop=iw*0.30:ih*0.25:iw*0.35:ih*0.30,scale=64:64',
                                 '-enc_time_base', 'demux', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        n, noires, maximum_noir, minimum_moyenne, empreintes = 0, 0, 0., 255., set()
        longueur = 64*64*3
        while True:
            image = proc.stdout.read(longueur)
            if not image:
                break
            if len(image) != longueur:
                raise ValueError('Image décodée tronquée')
            n += 1
            noir = sum(max(image[i:i+3]) <= 3 for i in range(0, longueur, 3))/(64*64)
            noires += noir > .9995
            maximum_noir = max(maximum_noir, noir)
            minimum_moyenne = min(minimum_moyenne, sum(image)/longueur)
            empreintes.add(hashlib.sha256(image).hexdigest())
        stderr = proc.stderr.read().decode('utf-8', 'replace')
        if proc.wait() != 0 or stderr.strip():
            raise RuntimeError('Décodage ffmpeg échoué : ' + stderr[-1000:])
        rapport['pixelsToutesImages'] = {'imagesDecodees': n, 'imagesNoires': noires,
                                        'fractionNoireMax': maximum_noir, 'moyenneRGBMin': minimum_moyenne,
                                        'regionsDistinctes': len(empreintes), 'region': [0.35, 0.30, 0.30, 0.25]}
        if n != len(temps) or n < 2:
            rapport['erreurs'].append('Nombre d’images décodées incohérent')
        # Qualité minimale du document temporel, distincte des seuils du banc.
        # Deux images éloignées de douze secondes ne forment pas un film recevable.
        minimum_images = math.ceil(duree * 10)
        rapport['couvertureDocument'] = {'minimumImagesDistinctes': minimum_images,
                                        'intervalleMaximumAutoriseMs': 1000,
                                        'raison': 'Moyenne documentaire minimale de dix images distinctes par seconde demandée, sans trou de plus d’une seconde. Ces critères bornent la pauvreté du film ; ils ne mesurent pas les FPS du jeu et ne prouvent pas l’absence de scintillement.'}
        if n < minimum_images or len(empreintes) < minimum_images:
            rapport['erreurs'].append('Séquence temporelle trop clairsemée ou trop répétée pour inspection du mouvement')
        if not intervalles or max(intervalles) > 1000:
            rapport['erreurs'].append('Lacune de plus d’une seconde dans le fichier : inspection continue insuffisante')
        if noires:
            rapport['erreurs'].append('Présentation noire dans le canvas enregistré')
        if len(empreintes) < 2:
            rapport['erreurs'].append('Le canvas enregistré reste identique pendant la séquence')
        if not rapport['erreurs'] and apercu:
            indices = sorted({0, n//2, n-1})
            selection = '+'.join(f'eq(n\\,{i})' for i in indices)
            subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-err_detect', 'explode', '-y', '-i', str(fichier), '-vf', 'select='+selection,
                            '-enc_time_base', 'demux', '-fps_mode', 'passthrough', str(sortie/'image-%03d.png')], check=True, capture_output=True)
            # Copie de consultation seulement : le WebM source reste conservé.
            subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-err_detect', 'explode', '-y', '-i', str(fichier), '-an', '-c:v', 'libx264',
                            '-preset', 'veryfast', '-crf', '18', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
                            '-pix_fmt', 'yuv420p', '-enc_time_base', 'demux', '-fps_mode', 'passthrough',
                            '-movflags', '+faststart', str(sortie/'apercu.mp4')], check=True, capture_output=True)
            rapport['apercu'] = {'fichier': 'apercu.mp4', 'derive': True, 'original': fichier.name}
    except (OSError, ValueError, KeyError, subprocess.SubprocessError, RuntimeError) as e:
        rapport['erreurs'].append(str(e))
    rapport['recevable'] = not rapport['erreurs']
    rapport['inspectionOmbres'] = 'À effectuer visuellement sur le film ; aucun verdict automatique de stabilité.'
    (sortie/'reception-video.json').write_text(json.dumps(rapport, ensure_ascii=False, indent=2)+'\n')
    return rapport


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('video', type=Path)
    parser.add_argument('--sortie', type=Path, required=True)
    parser.add_argument('--duree', type=float, default=12)
    parser.add_argument('--largeur', type=int, default=1280)
    parser.add_argument('--hauteur', type=int, default=720)
    parser.add_argument('--sans-apercu', action='store_true')
    args = parser.parse_args()
    r = recevoir_video(args.video, args.sortie, args.duree, (args.largeur, args.hauteur), not args.sans_apercu)
    print(json.dumps({'recevable': r['recevable'], 'erreurs': r['erreurs'],
                      'echantillonnageFichier': r.get('echantillonnageFichier'), 'pixelsToutesImages': r.get('pixelsToutesImages')}, ensure_ascii=False))
    raise SystemExit(0 if r['recevable'] else 1)
