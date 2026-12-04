"""Mesurer toutes les couronnes lointaines d'une prise t3-octa-variantes (Python 3.10+, Pillow et numpy).

Le masque retient les pixels où « maillage » diffère de « sans-couronnes » de plus de 18 (somme RGB).
Chaque mode est mesuré sur ce même masque : luminance moyenne L, écart type sigma, excès de vert
G − (R + B)/2, puis, sur les blocs de 4 × 4 pixels couverts à plus de 75 %, l'écart absolu et signé
de luminance au maillage (ecartLocal, biaisLocal ; null sans bloc couvert). Les modes d'une même page
sont pris à 67 ms d'intervalle : le vent déplace un peu les feuilles entre deux prises.

    python3 tools/qualification/t3-octa-couronnes.py DOSSIER [DOSSIER…] > couronnes.json
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np

spec = importlib.util.spec_from_file_location("t3", Path(__file__).with_name("t3-octa-troisieme.py"))
t3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(t3)


def luma(a):
    return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722


def blocs(a, k=4):
    h, w = a.shape[0] // k * k, a.shape[1] // k * k
    return a[:h, :w].reshape(h // k, k, w // k, k, *a.shape[2:]).mean(axis=(1, 3))


def arrondi(x):
    return None if x is None or not np.isfinite(x) else round(float(x), 2)


def mesurer(dossier):
    rapport = json.loads((dossier / "rapport.json").read_text())
    par = {}
    for im in rapport["images"]:
        o = im["observation"]
        par.setdefault(o["pose"], {})[o["mode"]] = np.asarray(t3.lire_rgb(dossier, im), dtype=np.float32)
    res = {}
    for pose, modes in par.items():
        ref, fond = modes["maillage"], modes["sans-couronnes"]
        masque = np.abs(ref - fond).sum(axis=2) > 18
        couverts = blocs(masque.astype(np.float32)) > .75
        lref = blocs(luma(ref))
        res[pose] = {"pixels": int(masque.sum()), "blocs": int(couverts.sum())}
        for nom, a in modes.items():
            if nom == "sans-couronnes":
                continue
            l, vert = luma(a)[masque], (a[..., 1] - (a[..., 0] + a[..., 2]) / 2)[masque]
            ecart = blocs(luma(a)) - lref
            res[pose][nom] = {"L": arrondi(l.mean()), "sigma": arrondi(l.std()), "vert": arrondi(vert.mean()),
                              "ecartLocal": arrondi(np.abs(ecart)[couverts].mean()) if couverts.any() else None,
                              "biaisLocal": arrondi(ecart[couverts].mean()) if couverts.any() else None}
    return {"version": rapport["environnement"]["version"], "sha256": rapport["build"]["sha256"],
            "referenceJeu": rapport["referenceJeu"], "poses": res}


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    print(json.dumps({Path(d).name: mesurer(Path(d)) for d in sys.argv[1:]}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
