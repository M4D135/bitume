"""Comparer les PNG WebGPU de trois versions à pose fixe (Python 3 et Pillow).
Les rectangles des troncs et des couronnes sont repérés sur le témoin d'été du
Grand Huit. Les autres scènes gardent uniquement les mesures du rectangle central.
"""
import argparse
import json
from pathlib import Path
from statistics import mean

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

CAS = {"ete": "Grand Huit en été", "automne": "Grand Huit en automne",
       "hiver": "Grand Huit en hiver", "printemps": "Grand Huit au printemps",
       "marseille": "Marseille en été", "nord-atlantique": "Nord-Atlantique en été"}
POSES = ("cockpit", "proche", "avant-seuil", "apres-seuil", "lointain",
         "rotation-44", "rotation-46", "contrechamp", "plongee")
CENTRE = (450, 335, 824, 462)

# Chaque couple correspond au bois exposé sous les branches puis au houppier
# au-dessus. Aux trois angles le sujet reste le même, les fenêtres le suivent.
DETAILS = {
    "avant-seuil": ((617, 412, 626, 418), (614, 391, 644, 405)),
    "apres-seuil": ((617, 412, 626, 418), (614, 391, 644, 405)),
    "lointain": ((626, 408, 633, 412), (626, 396, 640, 404)),
    "rotation-44": ((638, 407, 645, 411), (631, 398, 646, 405)),
    "rotation-46": ((638, 407, 645, 411), (631, 398, 646, 405)),
    "contrechamp": ((640, 408, 647, 412), (638, 398, 649, 404)),
}
NOMS_POSES = {
    "proche": "Parcelle proche", "avant-seuil": "Avant la bascule",
    "apres-seuil": "Après la bascule", "lointain": "Lointain, azimut 0°",
    "rotation-44": "Lointain, azimut 44°", "rotation-46": "Lointain, azimut 46°",
    "contrechamp": "Lointain, azimut 180°", "plongee": "Plongée",
}
ORDRE_PLANCHE = ("proche", *DETAILS)


def exiger(condition, message):
    if not condition:
        raise ValueError(message)


def lire(dossier):
    return json.loads((dossier / "rapport.json").read_text())


def comparable(ref, rapport, cas):
    for champ in ("parametres", "referenceJeu", "initialisation", "horloge"):
        exiger(rapport[champ] == ref[champ], f"{cas} : {champ} différent")
    env = rapport["environnement"]
    exiger(env["backend"] == "webgpu" and env["logiciel"] is False, f"{cas} : GPU non natif")
    for champ in ("gpu", "resolution", "physx"):
        exiger(env[champ] == ref["environnement"][champ], f"{cas} : {champ} différent")
    exiger(not rapport.get("fatal") and not rapport["erreurs"], f"{cas} : erreur de capture")
    exiger([im["observation"]["pose"] for im in rapport["images"]] == list(POSES),
           f"{cas} : série de vues incomplète")
    for i, (a, b) in enumerate(zip(ref["images"], rapport["images"], strict=True)):
        for champ in ("horloge", "joueurs", "zones", "meteo", "phase"):
            exiger(a["etat"][champ] == b["etat"][champ], f"{cas}/{POSES[i]} : {champ} différent")
        exiger(a["observation"]["camera"] == b["observation"]["camera"]
               and a["temps"] == b["temps"] and not b["observation"]["erreurs"],
               f"{cas}/{POSES[i]} : pose ou instant différent, ou erreur du moteur")


def lire_rgb(dossier, im):
    with Image.open(dossier / im["fichier"]) as fichier:
        exiger(fichier.size == (1280, 800), f"{fichier.filename} : dimensions inattendues")
        return fichier.convert("RGB")


def comparer(ref, image, boite):
    delta = ImageChops.difference(ref.crop(boite), image.crop(boite))
    r, g, b = delta.split()
    histogramme = ImageChops.lighter(ImageChops.lighter(r, g), b).histogram()
    return {"pixelsModifies": sum(histogramme[1:]), "MAE_RGB": mean(ImageStat.Stat(delta).mean)}


def details(image, pose):
    bois, couronne = DETAILS[pose]
    tronc = image.crop(bois).convert("L")
    feuillage = ImageStat.Stat(image.crop(couronne).convert("L"))
    # Différence clair-sombre dans chaque ligne du pied, puis moyenne sur sa
    # hauteur. Le fond voisin reste dans la fenêtre. Un tronc qui se fond dans
    # le sol réduit ce contraste même si sa teinte varie avec l'orientation.
    lignes = [tronc.crop((0, y, tronc.width, y + 1)).getextrema() for y in range(tronc.height)]
    return {"contrasteTronc": mean(haut - bas for bas, haut in lignes),
            "lumaCouronne": feuillage.mean[0], "ecartTypeCouronne": feuillage.stddev[0]}


def glaces(zones, images, versions=("ancien", "nouveau")):
    mesures = {}
    for cote in ("glace-g", "glace-d"):
        z = zones[cote]
        exiger(z["width"] > 75 and z["height"] > 20, f"{cote} invisible")
        x, y = int(z["x"] + z["width"] / 2), int(z["y"] + z["height"] / 2)
        boite = (x - 35, y - 10, x + 35, y + 10)
        exiger(len(images[0].crop(boite).getcolors(1400)) > 30, f"{cote} vide")
        mesures[cote] = {"rectangle": boite, **{
            nom: comparer(images[0], im, boite) for nom, im in zip(versions, images[1:], strict=True)
        }}
    return mesures


def police(taille):
    try:
        return ImageFont.truetype("Arial.ttf", taille)
    except OSError:
        return ImageFont.load_default(size=taille)


def planche(fichier, cas, rapports, dossiers):
    # Le recadrage illustré est plus serré que le rectangle CENTRE des mesures.
    # Les rectangles signalés sur le témoin se retrouvent aux mêmes pixels dans
    # les trois colonnes. Facteur 2 entier pour garder le dessin du pixel natif.
    poses = ORDRE_PLANCHE if cas in ("ete", "automne", "printemps", "pluie") else ("proche", "lointain", "rotation-44", "contrechamp", "plongee")
    crop = (542, 360, 738, 432)
    w, h = (crop[2] - crop[0]) * 2, (crop[3] - crop[1]) * 2
    marge, haut, bande = 12, 88, h + 36
    page = Image.new("RGB", (len(rapports) * (w + marge) + marge, haut + bande * len(poses)), "#161b1f")
    dessin = ImageDraw.Draw(page)
    titre = "Grand Huit sous la pluie" if cas == "pluie" else CAS[cas]
    dessin.text((marge, 7), f"Bitume · {titre} · comparaison au même instant", font=police(24), fill="white")
    note = "Repères du témoin : bois en abricot, couronne en bleu." if cas in ("ete", "pluie") else "Extraits agrandis 2× à partir du pixel natif."
    dessin.text((marge, 37), note, font=police(16), fill="#a9b5b9")
    for j, r in enumerate(rapports):
        dessin.text((marge + j * (w + marge), 63), r["environnement"]["version"], font=police(19), fill="#cedccf")
    for i, pose in enumerate(poses):
        k, top = POSES.index(pose), haut + i * bande
        dessin.text((marge, top), NOMS_POSES[pose], font=police(17), fill="white")
        for j, (d, r) in enumerate(zip(dossiers, rapports, strict=True)):
            x, y = marge + j * (w + marge), top + 23
            image = lire_rgb(d, r["images"][k]).crop(crop).resize((w, h), Image.Resampling.NEAREST)
            page.paste(image, (x, y))
            if cas in ("ete", "pluie") and j == 0 and pose in DETAILS:
                for boite, couleur in zip(DETAILS[pose], ("#ffae79", "#80d9ff"), strict=True):
                    x0, y0, x1, y1 = boite
                    dessin.rectangle((x + 2 * (x0 - crop[0]) - 1, y + 2 * (y0 - crop[1]) - 1,
                                      x + 2 * (x1 - crop[0]), y + 2 * (y1 - crop[1])), outline=couleur)
    page.save(fichier)


def comparer_pluie(dossier):
    dossiers = [dossier / "temoin", dossier / "candidat"]
    rapports = [lire(d) for d in dossiers]
    stats = {"versions": [r["environnement"]["version"] for r in rapports],
             "sha256": [r["build"]["sha256"] for r in rapports],
             "rectangleCentre": CENTRE, "rectanglesDetailsEte": DETAILS, "vues": {}}
    exiger(stats["versions"] == ["V0.2.409", "V0.2.412"], "Versions pluie inattendues")
    for r in rapports:
        comparable(rapports[0], r, "pluie")
        ref = r["referenceJeu"]
        exiger(ref["meteo"] == "pluie" and ref["saison"] == "ete" and ref["mouille"] > 0
               and ref["retro"] == "oui" and ref["circuitId"] == "grand-huit",
               "Les conditions du Grand Huit sous la pluie ne sont pas réunies")
    stats["conditions"] = rapports[0]["referenceJeu"]
    for k, pose in enumerate(POSES):
        prises = [r["images"][k] for r in rapports]
        exiger(all(p["etat"]["meteo"] == "pluie" and p["etat"]["reflets"] is True for p in prises),
               f"pluie/{pose} : vérifier les reflets et la météo")
        images = [lire_rgb(d, p) for d, p in zip(dossiers, prises, strict=True)]
        ligne = {"meteo": "pluie", "reflets": True, "temps": prises[0]["temps"],
                 "horloge": prises[0]["etat"]["horloge"], "centre": comparer(*images, CENTRE),
                 "octa": prises[1]["observation"]["octa"]}
        if pose == "cockpit":
            ligne["glaces"] = glaces(prises[0]["etat"]["zones"], images, ("nouveau",))
        if pose in DETAILS:
            ligne["details"] = [details(im, pose) for im in images]
        stats["vues"][pose] = ligne
    avant = stats["vues"]["avant-seuil"]["details"]
    apres = stats["vues"]["apres-seuil"]["details"]
    stats["variationAvantApresSeuil"] = [{m: fin[m] - debut[m] for m in debut} for debut, fin in zip(avant, apres, strict=True)]
    g = stats["vues"]["cockpit"]["glaces"]
    stats["controleProcheEtGlaces"] = {
        "pixelsProche": (CENTRE[2] - CENTRE[0]) * (CENTRE[3] - CENTRE[1]),
        "pixelsProcheModifies": stats["vues"]["proche"]["centre"]["pixelsModifies"],
        "pixelsGlaces": sum((r[2] - r[0]) * (r[3] - r[1]) for r in (v["rectangle"] for v in g.values())),
        "pixelsGlacesModifies": sum(v["nouveau"]["pixelsModifies"] for v in g.values()),
    }
    (dossier / "comparaison.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2) + "\n")
    planche(dossier / "comparaison.png", "pluie", rapports, dossiers)
    controle = stats["controleProcheEtGlaces"]
    print(f"Pluie · {len(POSES)} couples · {controle}")
    exiger(not controle["pixelsProcheModifies"] and not controle["pixelsGlacesModifies"],
           "Écart détecté dans le proche ou les glaces sous la pluie")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references", type=Path, help="Dossier images contenant les séries 409 et 411.")
    parser.add_argument("candidat", type=Path, help="Dossier images contenant les nouvelles séries.")
    parser.add_argument("sortie", type=Path, help="Destination du JSON et des planches.")
    parser.add_argument("--cas", nargs="+", choices=CAS, default=CAS)
    parser.add_argument("--pluie-seule", action="store_true", help="Comparer uniquement les couples du sous-dossier pluie de la destination.")
    args = parser.parse_args()
    if args.pluie_seule:
        comparer_pluie(args.sortie / "pluie")
        return
    args.sortie.mkdir(parents=True, exist_ok=True)
    stats = {"rectangleCentre": CENTRE, "rectanglesDetailsEte": DETAILS, "cas": {}}
    regressions = []
    for cas in args.cas:
        dossiers = [args.references / (cas + "-temoin"), args.references / (cas + "-candidat"), args.candidat / (cas + "-candidat")]
        rapports = [lire(d) for d in dossiers]
        for r in rapports:
            comparable(rapports[0], r, cas)
        series = {"versions": [r["environnement"]["version"] for r in rapports],
                  "sha256": [r["build"]["sha256"] for r in rapports], "vues": {}}
        exiger(series["versions"] == ["V0.2.409", "V0.2.411", "V0.2.412"], f"{cas} : versions inattendues")
        for k, pose in enumerate(POSES):
            images = [lire_rgb(d, r["images"][k]) for d, r in zip(dossiers, rapports, strict=True)]
            ligne = {"ancien": comparer(images[0], images[1], CENTRE),
                     "nouveau": comparer(images[0], images[2], CENTRE),
                     "octa": rapports[-1]["images"][k]["observation"]["octa"]}
            if pose == "cockpit":
                ligne["glaces"] = glaces(rapports[0]["images"][k]["etat"]["zones"], images)
                regressions.extend(f"{cas}/{cote}" for cote, val in ligne["glaces"].items() if val["nouveau"]["pixelsModifies"])
            if pose == "proche" and ligne["nouveau"]["pixelsModifies"]:
                regressions.append(f"{cas}/proche")
            if cas == "ete" and pose in DETAILS:
                ligne["details"] = [details(im, pose) for im in images]
            series["vues"][pose] = ligne
        if cas == "ete":
            avant = series["vues"]["avant-seuil"]["details"]
            apres = series["vues"]["apres-seuil"]["details"]
            series["variationAvantApresSeuil"] = [{m: fin[m] - debut[m] for m in debut} for debut, fin in zip(avant, apres, strict=True)]
        stats["cas"][cas] = series
        planche(args.sortie / f"comparaison-{cas}.png", cas, rapports, dossiers)
    stats["ecartsProcheEtGlaces"] = regressions
    (args.sortie / "comparaison-troisieme.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(args.cas) * len(POSES)} triplets comparés. Écarts sur le proche et les glaces : {len(regressions)}.")
    if regressions:
        raise SystemExit(", ".join(regressions))


if __name__ == "__main__":
    main()
