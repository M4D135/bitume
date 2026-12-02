"""Contrôler le ciel devant chaque capot dans les deux photos fixes de cameras-en-course.mjs."""
import argparse
import json
from pathlib import Path
from PIL import Image


def bande_ciel(fichier):
    with Image.open(fichier) as image:
        w, h = image.size
        boite = [int(w * .36), int(h * .16), int(w * .64), int(h * .36)]
        bande = image.convert("RGB").crop(boite)
        # Bandes mesurées sur le Grand Huit par ciel clair. Le tableau de bord et la coque
        # qui obstruaient ce cadrage dans les deux essais sont sombres ou rouges.
        pixels = bande.tobytes()
        ciel = sum(b > r + 12 and g > r + 8 and b > 115 for r, g, b in zip(
            pixels[0::3], pixels[1::3], pixels[2::3]))
        return {"fichier": fichier.name, "rectanglePixels": boite, "pixels": bande.width * bande.height,
                "pixelsBleusClairs": ciel, "proportion": ciel / (bande.width * bande.height)}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("dossier", type=Path)
    p.add_argument("sortie", type=Path)
    args = p.parse_args()
    essais = [bande_ciel(args.dossier / (v + "-nez-normal.jpg")) for v in ("monoplace", "205")]
    args.sortie.write_text(json.dumps({"seuil": .30, "vues": essais}, ensure_ascii=False, indent=2) + "\n")
    for e in essais:
        print(e["fichier"], format(100 * e["proportion"], ".1f") + " %")
    if any(e["proportion"] < .30 for e in essais):
        raise SystemExit("Portion centrale haute du pare-brise obstruée dans ce scénario ensoleillé.")
