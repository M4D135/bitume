#!/usr/bin/env python3
"""Denoising optionnel des rendus Cycles et planches de présentation.

La géométrie, les matériaux et les éclairages ne sont jamais modifiés ici.
Les images proviennent exclusivement des GLB exportés, via generer.py.
Pillow est requis pour les planches ; numpy et oidn==0.2.1 pour --denoise.
Blender officiel peut déjà débruiter en natif : ne pas appliquer deux filtres.
"""
from __future__ import annotations

import argparse
import ctypes
import hashlib
import json
from pathlib import Path
import shutil

from PIL import Image, ImageDraw, ImageFont

from couleurs import PALETTE


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def denoise(directory, metadata, backup):
    if metadata.get('oidn_in_blender'):
        print('Débruitage natif Blender déjà appliqué : filtre externe ignoré.')
        return
    import numpy as np
    import oidn
    import sys

    libroot=Path(oidn.__file__).parent
    if sys.platform=='linux':
        libpath=libroot/'lib.linux.x64'/('libOpenImageDenoise.so.'+oidn.oidn_version)
    elif sys.platform=='darwin':
        libpath=libroot/'lib.macos.aarch64'/('libOpenImageDenoise.'+oidn.oidn_version+'.dylib')
    else:
        libpath=libroot/'lib.win.x64'/'OpenImageDenoise.dll'
    lib=ctypes.CDLL(str(libpath))
    set_bool=lib.oidnSetFilter1b
    set_bool.argtypes=[ctypes.c_void_p,ctypes.c_char_p,ctypes.c_bool]
    set_bool.restype=None
    device=oidn.NewDevice()
    oidn.CommitDevice(device)
    record=metadata.setdefault('postprocess',{
        'engine':'Intel Open Image Denoise','version':oidn.oidn_version,
        'filter':'RT / sRGB','purpose':'remove Monte Carlo sampling noise only',
        'images':{},
    })
    if backup:backup.mkdir(parents=True,exist_ok=True)
    try:
        for view in metadata['views']:
            name=view['image'];path=directory/name
            if name in record['images']:
                if sha(path)!=record['images'][name]['denoised_sha256']:
                    raise ValueError('Image modifiée depuis le débruitage : '+name)
                continue
            if backup:shutil.copy2(path,backup/name)
            original=sha(path)
            colour=np.ascontiguousarray(np.asarray(Image.open(path).convert('RGB'),dtype=np.float32)/255)
            output=np.zeros_like(colour)
            height,width=colour.shape[:2]
            filter_=oidn.NewFilter(device,'RT')
            try:
                set_bool(filter_,b'srgb',True)
                oidn.SetSharedFilterImage(filter_,'color',colour,oidn.FORMAT_FLOAT3,width,height)
                oidn.SetSharedFilterImage(filter_,'output',output,oidn.FORMAT_FLOAT3,width,height)
                oidn.CommitFilter(filter_);oidn.ExecuteFilter(filter_)
                error=oidn.GetDeviceError(device)
                if error:raise RuntimeError('Open Image Denoise error '+str(error))
                Image.fromarray(np.uint8(np.clip(output,0,1)*255+.5)).save(path,optimize=True)
            finally:
                oidn.ReleaseFilter(filter_)
            record['images'][name]={'raw_sha256':original,'denoised_sha256':sha(path)}
            (directory/'rendus.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n')
            print('Débruité : '+name,flush=True)
    finally:
        oidn.ReleaseDevice(device)


def font(size,bold=False):
    file=Path('/usr/share/fonts/truetype/dejavu')/('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')
    if file.exists():return ImageFont.truetype(str(file),size)
    return ImageFont.load_default(size=size)


def contact_sheet(directory,items,columns,title,subtitle,filename,card_width=760):
    gap,header,footer=28,118,63
    heights=[round(card_width*Image.open(directory/name).height/Image.open(directory/name).width)
             for name,label,_ in items]
    picture_height=max(heights)
    card_height=picture_height+footer
    rows=(len(items)+columns-1)//columns
    width=columns*card_width+(columns+1)*gap
    height=header+rows*card_height+(rows+1)*gap
    canvas=Image.new('RGB',(width,height),'#111922')
    draw=ImageDraw.Draw(canvas)
    draw.text((gap,26),title,font=font(34,True),fill='#F1F3F4')
    draw.text((gap,77),subtitle,font=font(19),fill='#ADB7C0')
    for index,((name,label,colour),image_height) in enumerate(zip(items,heights)):
        x=gap+(index%columns)*(card_width+gap)
        y=header+gap+(index//columns)*(card_height+gap)
        image=Image.open(directory/name).convert('RGB').resize((card_width,image_height),Image.Resampling.LANCZOS)
        canvas.paste(image,(x,y))
        draw.rectangle((x,y+picture_height,x+card_width,y+card_height),fill='#1B2632')
        tx=x+18
        if colour:
            draw.rounded_rectangle((tx,y+picture_height+18,tx+27,y+picture_height+45),5,fill=colour)
            tx+=41
        draw.text((tx,y+picture_height+18),label,font=font(22,True),fill='#E7EDF2')
    canvas.save(directory/filename,optimize=True)
    return {'image':filename,'sources':[item[0] for item in items],
            'composition':'labelled grid; source images resized proportionally',
            'sha256':sha(directory/filename)}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path,nargs='?',default=Path(__file__).resolve().parent/'apercus')
    parser.add_argument('--denoise',action='store_true')
    parser.add_argument('--backup-originals',type=Path)
    args=parser.parse_args()
    directory=args.directory.resolve()
    metadata=json.loads((directory/'rendus.json').read_text())
    if args.denoise:denoise(directory,metadata,args.backup_originals)
    sheets=[]
    sheets.append(contact_sheet(directory,
        [('couleur-'+e['id']+'.png',e['name'],e['srgb']) for e in PALETTE],3,
        'PEUGEOT 205 GTI 1.9 — SIX TEINTES',
        'Modèle 1989 · mêmes géométrie, sellerie et éclairage · rendus des six GLB',
        'six-couleurs.png'))
    sheets.append(contact_sheet(directory,
        [('tableau.png','Tableau de bord et commandes',None),
         ('sellerie.png','Sellerie Ramier et contre-portes',None)],2,
        '205 GTI — HABITACLE',
        'Géométrie commune à la vue extérieure et à la vue conducteur',
        'habitacle.png',960))
    sheets.append(contact_sheet(directory,
        [('avant.png','Trois-quarts avant',None),('arriere.png','Trois-quarts arrière',None)],2,
        '205 GTI — CARROSSERIE',
        'Pavillon, hayon, optiques, moulures et jantes repris d’après photographies',
        'exterieur.png',960))
    metadata['contact_sheets']=sheets
    (directory/'rendus.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n')
    print('Planches enregistrées : '+', '.join(s['image'] for s in sheets))


if __name__=='__main__':main()
