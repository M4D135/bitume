"""Comparer les rendus et JPEG des arbres. Chaque --serie reçoit trois dossiers de prises."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageStat


def rapport(dossier):
    releve = json.loads((dossier / "rapport.json").read_text())
    assert not releve.get("fatal") and not releve["erreurs"]
    return releve


def comparer_jpeg(avant, apres):
    with Image.open(avant) as reference, Image.open(apres) as reproduction:
        assert reference.size == reproduction.size
        delta = ImageChops.difference(reference.convert("RGB"), reproduction.convert("RGB"))
        rouge, vert, bleu = delta.split()
        maxi = ImageChops.lighter(ImageChops.lighter(rouge, vert), bleu).histogram()
        pixels = reference.width * reference.height
        return {
            "pixels": pixels, "pixelsDifferents": pixels - maxi[0],
            "pixelsAuDelaDe16Sur255": sum(maxi[17:]),
            "ecartMax": max(i for i, n in enumerate(maxi) if n),
            "ecartMoyenParCanal": round(sum(ImageStat.Stat(delta).mean) / 3, 6)
        }


def comparer_serie(archives, premiere, seconde):
    origine, avant, apres = map(rapport, (archives, premiere, seconde))
    assert avant["sha256"] == origine["sha256"]
    resultats = []
    for c, a, b in zip(origine["circuits"], avant["circuits"], apres["circuits"], strict=True):
        assert c["id"] == a["id"] == b["id"]
        assert c["sujet"]["position"] == a["sujet"]["position"] == b["sujet"]["position"]
        assert a["vegetation"] == b["vegetation"]
        for v, va, vb in zip(c["vues"], a["vues"], b["vues"], strict=True):
            for cle in ("nom", "pose", "triangles", "appels"):
                assert v[cle] == va[cle] == vb[cle], (c["id"], v["nom"], cle)
            ref, capture = archives / v["fichier"], seconde / vb["fichier"]
            pixels_a, pixels_b = va["imagePrincipale"], vb["imagePrincipale"]
            resultats.append({
                "circuit": c["id"], "famille": a["sujet"]["familleApres"], "pose": v["nom"],
                "imagePrincipaleAvant": pixels_a, "imagePrincipaleApres": pixels_b,
                "rgbaIdentique": pixels_a == pixels_b, "triangles": vb["triangles"], "appels": vb["appels"],
                "jpegAvant": hashlib.sha256(ref.read_bytes()).hexdigest(),
                "jpegApres": hashlib.sha256(capture.read_bytes()).hexdigest(),
                "composite": comparer_jpeg(ref, capture)
            })
    return (avant["sha256"], apres["sha256"]), resultats


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sortie", type=Path)
    parser.add_argument("--serie", metavar=("ARCHIVE", "REPRISE", "CANDIDATE"), type=Path,
                        nargs=3, action="append", required=True)
    args = parser.parse_args()
    empreintes = set()
    vues = []
    for serie in args.serie:
        paire, resultats = comparer_serie(*serie)
        empreintes.add(paire)
        vues.extend(resultats)
    assert len(empreintes) == 1
    versions = next(iter(empreintes))
    synthese = {
        "temoin": versions[0], "candidate": versions[1], "vues": vues,
        "methode": "WebGL2 ANGLE Metal. Les valeurs RGBA sont lues à la sortie du rendu avant composition HTML. "
                   "Les JPEG comparent les captures archivées aux prises finales composées par Chrome. "
                   "Les poses, triangles et appels sont comparés au rapport archivé."
    }
    args.sortie.write_text(json.dumps(synthese, ensure_ascii=False, indent=2) + "\n")
    print(sum(v["rgbaIdentique"] for v in vues), "images RGBA identiques sur", len(vues))
    print(sum(v["jpegAvant"] == v["jpegApres"] for v in vues), "JPEG identiques sur", len(vues))
