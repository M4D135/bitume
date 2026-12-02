"""Planche des trois cadrages par circuit. Usage : python3 planche-arbres-circuits.py RAPPORT IMAGE.jpg [titre] [rapport-témoin.json]."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

rapport = Path(sys.argv[1])
data = json.loads(rapport.read_text())
temoin = Path(sys.argv[4]) if len(sys.argv)>4 else None
anciens = {c['id']:c for c in json.loads(temoin.read_text())['circuits']} if temoin else {}
col, vignette, bande, marge = 304, 190, 24, 8
titres = ["Ensemble avant","Ensemble après","Détail avant","Détail après"] if temoin else ["Depuis le cockpit","Contrechamp","Détail du houppier"]
largeur = col * len(titres) + marge * (len(titres)+1)
hauteur = 55 + len(data["circuits"]) * (vignette + bande + marge) + marge
image = Image.new("RGB", (largeur, hauteur), "#171b1b")
draw = ImageDraw.Draw(image)
try:
    font = ImageFont.truetype("Arial.ttf", 17)
    petit = ImageFont.truetype("Arial.ttf", 13)
except OSError:
    font = ImageFont.load_default(size=17)
    petit = ImageFont.load_default(size=13)
draw.text((marge, 5), sys.argv[3] if len(sys.argv)>3 else "BITUME · arbres du catalogue", fill="white", font=font)
for i, nom in enumerate(titres):
    draw.text((marge+i*(col+marge), 31),nom,fill="#c9d3ba",font=petit)
for numero, scene in enumerate(data["circuits"]):
    y = 55 + numero * (vignette + bande + marge)
    sujet = scene["sujet"]
    famille = sujet.get("familleApres", sujet["famille"])
    if temoin and famille != sujet["famille"]:
        famille = sujet["famille"] + " → " + famille
    draw.text((marge, y), scene["nom"]+"  ·  "+famille, fill="white", font=font)
    images = [rapport.parent / vue["fichier"] for vue in scene["vues"]]
    if temoin:
        ancien = {v["nom"]:temoin.parent/v["fichier"] for v in anciens[scene["id"]]["vues"]}
        images = [ancien["contrechamp"],images[1],ancien["detail"],images[2]]
    for i, chemin in enumerate(images):
        with Image.open(chemin) as fichier:
            image.paste(fichier.resize((col,vignette),Image.Resampling.LANCZOS),(marge+i*(col+marge),y+bande))
image.save(sys.argv[2],quality=85,optimize=True)
