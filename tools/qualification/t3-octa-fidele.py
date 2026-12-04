"""Comparer à pose fixe le témoin 0.2.409 et le candidat 0.2.445 (Python 3.10+ et Pillow).

Les deux séries viennent de t3-octa-vues.mjs, au même instant et à la même pose.
Le proche (rectangle CENTRE), les deux glaces du cockpit et les neuf rectangles
centraux d'hiver doivent coïncider au pixel près. Les rectangles d'été repérés
sur le témoin mesurent le tronc et le houppier ; les planches montrent les deux
versions côte à côte.

    python3 tools/qualification/t3-octa-fidele.py VUES SORTIE

VUES contient <cas>-temoin et <cas>-candidat pour les six cas de t3-octa-troisieme.py
et pour la pluie (pluie-temoin, pluie-candidat, Grand Huit en été sous pluie forte).
"""
import importlib.util
import json
import sys
from pathlib import Path

spec = importlib.util.spec_from_file_location("t3", Path(__file__).with_name("t3-octa-troisieme.py"))
t3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(t3)
VERSIONS = ["V0.2.409", "V0.2.445"]


def comparer_cas(vues, sortie, cas):
    dossiers = [vues / f"{cas}-temoin", vues / f"{cas}-candidat"]
    rapports = [t3.lire(d) for d in dossiers]
    t3.comparable(rapports[0], rapports[1], cas)
    serie = {"versions": [r["environnement"]["version"] for r in rapports],
             "sha256": [r["build"]["sha256"] for r in rapports], "vues": {}}
    t3.exiger(serie["versions"] == VERSIONS, f"{cas} : versions inattendues {serie['versions']}")
    if cas == "pluie":
        for r in rapports:
            ref = r["referenceJeu"]
            t3.exiger(ref["meteo"] == "pluie" and ref["saison"] == "ete" and ref["mouille"] > 0
                      and ref["retro"] == "oui" and ref["circuitId"] == "grand-huit",
                      "Les conditions du Grand Huit sous la pluie ne sont pas réunies")
        serie["conditions"] = rapports[0]["referenceJeu"]
    ecarts = []
    for k, pose in enumerate(t3.POSES):
        prises = [r["images"][k] for r in rapports]
        if cas == "pluie":
            t3.exiger(all(p["etat"]["meteo"] == "pluie" and p["etat"]["reflets"] is True for p in prises),
                      f"pluie/{pose} : vérifier les reflets et la météo")
        images = [t3.lire_rgb(d, p) for d, p in zip(dossiers, prises, strict=True)]
        ligne = {"centre": t3.comparer(*images, t3.CENTRE), "octa": prises[1]["observation"]["octa"]}
        if pose == "cockpit":
            ligne["glaces"] = t3.glaces(prises[0]["etat"]["zones"], images, ("nouveau",))
            ecarts += [f"{cas}/{cote}" for cote, v in ligne["glaces"].items() if v["nouveau"]["pixelsModifies"]]
        if (pose == "proche" or cas == "hiver") and ligne["centre"]["pixelsModifies"]:
            ecarts.append(f"{cas}/{pose}")
        if cas in ("ete", "pluie") and pose in t3.DETAILS:
            ligne["details"] = [t3.details(im, pose) for im in images]
        serie["vues"][pose] = ligne
    if cas in ("ete", "pluie"):
        avant, apres = serie["vues"]["avant-seuil"]["details"], serie["vues"]["apres-seuil"]["details"]
        serie["variationAvantApresSeuil"] = [{m: fin[m] - debut[m] for m in debut}
                                             for debut, fin in zip(avant, apres, strict=True)]
    t3.planche(sortie / f"comparaison-{cas}.png", cas, rapports, dossiers)
    return serie, ecarts


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    vues, sortie = Path(sys.argv[1]), Path(sys.argv[2])
    sortie.mkdir(parents=True, exist_ok=True)
    stats = {"rectangleCentre": t3.CENTRE, "rectanglesDetailsEte": t3.DETAILS, "cas": {}}
    ecarts = []
    for cas in (*t3.CAS, "pluie"):
        stats["cas"][cas], e = comparer_cas(vues, sortie, cas)
        ecarts += e
    stats["ecartsProcheGlacesEtHiver"] = ecarts
    (sortie / "comparaison-fidele.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(stats['cas'])} cas, {len(stats['cas']) * len(t3.POSES)} couples comparés. "
          f"Écarts sur le proche, les glaces et l'hiver : {len(ecarts)}.")
    if ecarts:
        raise SystemExit(", ".join(ecarts))


if __name__ == "__main__":
    main()
