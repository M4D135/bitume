#!/usr/bin/env python3
"""Comparaison intégrale des cinq références approuvées, sans tolérance RGB."""

import argparse
import hashlib
import json
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageChops


TAILLE = (1672, 941)
REFERENCES = {
    "accueil": ("01-accueil.png", "62e3a18c1c3c3bd5dd4429b63fa47482a4c02bd7c7da721d76969056bc54b7bf"),
    "circuit": ("02-circuit.png", "e7a555ce0418dc4ee2cbf4ff6e264529740c1998299b8d12563e58de5283f13b"),
    "pilotage": ("03-pilotage.png", "8ea2a0377a31a69b761addce07eaccf465bbe524eaeeb9fafb5a7ece181d3d45"),
    "conditions": ("04-conditions.png", "3d1b9ec5f7f1d8ea7e8f4fa9cb1663d8d83676374907a11fbd6121667a0376bd"),
    "pause": ("05-pause.png", "50fecd13f61f1aa6a2fe609c6371027123d7ac5e0fadfd642f0b0ae20cb4c437"),
}
MANIFESTE = Path(__file__).resolve().parents[2] / "docs/design/ferroview-20261213/references.json"


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def lire_rgb(path):
    """Aucune conversion colorimétrique, de taille ou de mode n'est implicite."""
    with Image.open(path) as source:
        source.load()
        if source.format != "PNG":
            raise ValueError(f"PNG requis : {path}")
        if source.size != TAILLE:
            raise ValueError(f"Taille native requise {TAILLE}, reçue {source.size} : {path}")
        if source.mode != "RGB":
            raise ValueError(f"RGB requis, mode reçu {source.mode} : {path}")
        return source.copy()


def lire_manifeste(path):
    manifeste = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(manifeste, dict):
        raise ValueError("Le manifeste doit être un objet JSON.")
    if (manifeste.get("width"), manifeste.get("height")) != TAILLE or manifeste.get("deviceScaleFactor") != 1:
        raise ValueError("Le manifeste doit conserver 1672 × 941 et DPR 1.")
    if manifeste.get("comparison") != {"mode": "strict_rgb", "tolerance": 0, "resize": False, "mask": False}:
        raise ValueError("Le contrat strict RGB du manifeste a été modifié.")
    ecrans = manifeste.get("screens", [])
    if not isinstance(ecrans, list) or any(not isinstance(e, dict) for e in ecrans):
        raise ValueError("screens doit être une liste d'objets JSON.")
    if len(ecrans) != len(REFERENCES) or {e.get("id") for e in ecrans} != set(REFERENCES):
        raise ValueError("Les cinq écrans approuvés sont obligatoires, une seule fois chacun.")
    for ecran in ecrans:
        nom, empreinte = REFERENCES[ecran["id"]]
        if ecran.get("file") != f"references/{nom}" or ecran.get("sha256") != empreinte:
            raise ValueError(f"Référence approuvée remplacée dans le manifeste : {ecran['id']}")
    return manifeste


def comparer(manifeste_path, captures_dir, sortie, diagnostics=True):
    manifeste_path, captures_dir, sortie = map(Path, (manifeste_path, captures_dir, sortie))
    sortie.mkdir(parents=True, exist_ok=True)
    rapport = {
        "version": 1,
        "date_utc": datetime.now(timezone.utc).isoformat(),
        "portee": "fidelite_des_pixels_uniquement_pas_validation_des_interactions_ni_du_materiel",
        "critere": {"mode": "strict_rgb", "tolerance": 0, "taille": list(TAILLE), "redimensionnement": False, "masque": False},
        "manifeste": str(manifeste_path.resolve()),
        "captures": str(captures_dir.resolve()),
        "ecrans": [],
        "erreurs": [],
        "valide": False,
    }
    try:
        manifeste = lire_manifeste(manifeste_path)
        rapport["sha256_manifeste"] = sha256(manifeste_path)
    except (OSError, ValueError, KeyError, TypeError) as erreur:
        rapport["erreurs"].append(str(erreur))
        manifeste = {"screens": []}
    preuve = captures_dir / "captures.json"
    if preuve.is_file():
        rapport["provenance_capture"] = {"fichier": str(preuve.resolve()), "sha256": sha256(preuve)}
        try:
            runtime = json.loads(preuve.read_text(encoding="utf-8"))
            rapport["provenance_capture"].update({
                "verdict_capture": runtime.get("verdict"),
                "html": runtime.get("html"),
                "backend": runtime.get("backend_observe"),
            })
        except (OSError, ValueError):
            rapport["provenance_capture"]["rapport_lisible"] = False
    else:
        rapport["provenance_capture"] = {"presente": False, "preuve_runtime": False}
    for ecran in manifeste["screens"]:
        identifiant = ecran["id"]
        nom, empreinte = REFERENCES[identifiant]
        reference = manifeste_path.parent / ecran["file"]
        capture = captures_dir / nom
        resultat = {"id": identifiant, "reference": str(reference.resolve()), "capture": str(capture.resolve()), "valide": False}
        rapport["ecrans"].append(resultat)
        try:
            resultat["sha256_reference"] = sha256(reference)
            if resultat["sha256_reference"] != empreinte:
                raise ValueError("Référence originale altérée : empreinte SHA-256 différente.")
            original = lire_rgb(reference)
            resultat["sha256_capture"] = sha256(capture)
            image = lire_rgb(capture)
            difference = ImageChops.difference(original, image)
            canaux = difference.split()
            maximum_par_pixel = ImageChops.lighter(ImageChops.lighter(canaux[0], canaux[1]), canaux[2])
            total = TAILLE[0] * TAILLE[1]
            differents = total - maximum_par_pixel.histogram()[0]
            histogramme = difference.histogram()
            somme = sum((indice % 256) * nombre for indice, nombre in enumerate(histogramme))
            resultat.update({
                "taille": list(TAILLE), "mode": "RGB", "pixels": total,
                "pixels_differents": differents, "fraction_differente": differents / total,
                "erreur_absolue_rgb_moyenne": somme / (total * 3),
                "erreur_absolue_rgb_maximum": max(c.getextrema()[1] for c in canaux),
                "rectangle_difference": difference.getbbox(), "valide": differents == 0,
            })
            if diagnostics:
                superposition = sortie / (capture.stem + "-superposition-50.png")
                amplification = sortie / (capture.stem + "-difference-x8.png")
                for destination in (superposition, amplification):
                    if destination.resolve() in (reference.resolve(), capture.resolve()):
                        raise ValueError("Un diagnostic ne peut pas écraser une entrée.")
                Image.blend(original, image, .5).save(superposition)
                difference.point([min(255, valeur * 8) for valeur in range(256)] * 3).save(amplification)
                resultat["diagnostics"] = {
                    "superposition_50_pourcent": str(superposition.resolve()),
                    "difference_absolue_amplifiee_x8": str(amplification.resolve()),
                    "diagnostics_sans_effet_sur_le_verdict": True,
                }
        except (OSError, ValueError, TypeError) as erreur:
            resultat["valide"] = False
            resultat["erreur"] = str(erreur)
            rapport["erreurs"].append(f"{identifiant} : {erreur}")
    rapport["valide"] = not rapport["erreurs"] and len(rapport["ecrans"]) == 5 and all(e["valide"] for e in rapport["ecrans"])
    rapport["verdict"] = "identique_rgb" if rapport["valide"] else "entrees_invalides" if rapport["erreurs"] else "different_rgb"
    rapport["code_sortie"] = 0 if rapport["valide"] else 2 if rapport["erreurs"] else 1
    (sortie / "comparaison.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return rapport


def autotest(manifeste):
    """Contrôles synthétiques : les copies de références ne sont JAMAIS des captures du jeu."""
    lire_manifeste(manifeste)
    controles = []
    with tempfile.TemporaryDirectory(prefix="bitume-ferroview-comparateur-") as temp:
        racine = Path(temp)
        captures = racine / "copies_synthetiques_pas_des_captures"
        captures.mkdir()
        for nom, empreinte in REFERENCES.values():
            reference = manifeste.parent / "references" / nom
            if sha256(reference) != empreinte:
                raise ValueError(f"Original altéré avant autotest : {reference}")
            shutil.copyfile(reference, captures / nom)
        def verifier(nom, condition):
            if not condition:
                raise AssertionError(nom)
            controles.append({"controle": nom, "valide": True})
        identique = comparer(manifeste, captures, racine / "identique", diagnostics=False)
        verifier("Copies synthétiques identiques : code 0", identique["code_sortie"] == 0)
        image_path = captures / REFERENCES["accueil"][0]
        with Image.open(image_path) as source:
            image = source.copy()
        rgb = image.getpixel((13, 17))
        image.putpixel((13, 17), (rgb[0] + 1 if rgb[0] < 255 else 254, rgb[1], rgb[2]))
        image.save(image_path)
        pixel = comparer(manifeste, captures, racine / "un_pixel")
        p = pixel["ecrans"][0]
        verifier("Un canal ±1 d'un pixel : refus code 1", pixel["code_sortie"] == 1 and p["pixels_differents"] == 1 and p["erreur_absolue_rgb_maximum"] == 1)
        with Image.open(p["diagnostics"]["difference_absolue_amplifiee_x8"]) as difference:
            verifier("Diagnostic ×8 séparé du verdict strict", difference.getpixel((13, 17)) == (8, 0, 0) and difference.size == TAILLE)
        image.crop((0, 0, TAILLE[0] - 1, TAILLE[1])).save(image_path)
        dimension = comparer(manifeste, captures, racine / "dimension", diagnostics=False)
        verifier("Largeur diminuée de 1 pixel : refus code 2", dimension["code_sortie"] == 2 and "Taille native" in dimension["ecrans"][0]["erreur"])
        image_path.unlink()
        absent = comparer(manifeste, captures, racine / "absent", diagnostics=False)
        verifier("Capture absente : refus code 2", absent["code_sortie"] == 2)
        shutil.copyfile(manifeste.parent / "references" / REFERENCES["accueil"][0], image_path)
        faux = racine / "references_alterees"
        shutil.copytree(manifeste.parent / "references", faux / "references")
        shutil.copyfile(manifeste, faux / "references.json")
        with (faux / "references" / REFERENCES["accueil"][0]).open("ab") as fichier:
            fichier.write(b"reference-alteree")
        altere = comparer(faux / "references.json", captures, racine / "sha", diagnostics=False)
        verifier("Référence modifiée même si PNG décodable : refus code 2", altere["code_sortie"] == 2 and "altérée" in altere["ecrans"][0]["erreur"])
        falsifie = json.loads((faux / "references.json").read_text(encoding="utf-8"))
        falsifie["screens"][0]["sha256"] = sha256(faux / "references" / REFERENCES["accueil"][0])
        (faux / "references.json").write_text(json.dumps(falsifie), encoding="utf-8")
        altere = comparer(faux / "references.json", captures, racine / "sha_manifeste", diagnostics=False)
        verifier("Manifeste modifié pour accepter une autre référence : refus code 2", altere["code_sortie"] == 2)
    return {"portee": "autotest_du_comparateur_uniquement", "preuve_runtime": False, "controles": controles, "valide": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--references", type=Path, default=MANIFESTE, help="Manifeste approuvé references.json")
    parser.add_argument("--captures", type=Path, help="Dossier des cinq PNG bruts nommés comme les références")
    parser.add_argument("--sortie", type=Path, help="Dossier de comparaison.json et des diagnostics")
    parser.add_argument("--self-test", action="store_true", help="Tests synthétiques du comparateur, aucune preuve du jeu")
    args = parser.parse_args()
    if args.self_test:
        if args.captures or args.sortie:
            parser.error("--self-test ne prend ni --captures ni --sortie")
        rapport = autotest(args.references)
        print(json.dumps(rapport, ensure_ascii=False, indent=2))
        return 0
    if not args.captures or not args.sortie:
        parser.error("--captures et --sortie sont requis")
    rapport = comparer(args.references, args.captures, args.sortie)
    print(json.dumps({"verdict": rapport["verdict"], "valide": rapport["valide"], "rapport": str((args.sortie / "comparaison.json").resolve()), "erreurs": rapport["erreurs"]}, ensure_ascii=False))
    return rapport["code_sortie"]


if __name__ == "__main__":
    sys.exit(main())
