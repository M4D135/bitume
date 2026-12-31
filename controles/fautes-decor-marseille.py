"""Fautes volontaires du banc du décor de Marseille, chacune sur une copie temporaire des sources : cmp doit toutes les voir.

Usage, après env.sh : python3 controles/fautes-decor-marseille.py [NOM…]
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

racine = pathlib.Path(__file__).resolve().parent.parent
sortie = pathlib.Path(os.environ["SORTIES"]) / "decor-marseille-fautes"
bitume = os.environ["REF_BITUME"]
CAS = ["natif", "web", "sans-releves", "deplaces", "relief-seul", "bati-seul", "rien"]

# Nom, fichier, texte exact, remplacement.
FAUTES = [
    ("témoin sans faute", "terrain.rs", "const PAS: f64 = 12.;", "const PAS: f64 = 12.0;"),
    ("route : recherche bornée à deux rangs", "route.rs", "k <= (i + 2).min(c.n - 1)", "k <= (meilleur.unwrap_or(0) + 2).min(c.n - 1)"),
    ("route : fondu du bassin", "route.rs", "lisse(0., 60., avant)", "lisse(0., 61., avant)"),
    ("sol : voisin d'une autre tuile arrondi", "terrain.rs", "self.hauteur(x + dx, z + dz).0\n", "f64::from(self.hauteur(x + dx, z + dz).0 as f32)\n"),
    ("sol : bord de la mesure", "terrain.rs", "lisse(0., 48., bord)", "lisse(0., 47., bord)"),
    ("sol : viaduc non creusé", "terrain.rs", "h = melange(h, -4.4, sous_pont * (1. - part));", ""),
    ("sol : môle du MuCEM", "terrain.rs", "lisse(38., 46.,", "lisse(38., 45.,"),
    ("sol calculé : butte du Panier", "terrain.rs", "26. * butte(-320.", "25. * butte(-320."),
    ("sol calculé : seuil de Notre-Dame", "terrain.rs", "if d_garde < 900.", "if d_garde < 800."),
    ("sol : ombre sans plafond de distance", "terrain.rs", "dh / (0.30 * dist + 15.)", "dh / (0.31 * dist + 15.)"),
    ("sol : diagonales non alternées", "terrain.rs", "indices.extend(if (k + j) & 1 == 1 {", "indices.extend(if (k + j) & 1 == 2 {"),
    ("couleur : ville entre 9 et 20 m", "terrain.rs", "bati.occupe(x, z, 20.)", "bati.occupe(x, z, 19.)"),
    ("mer : tuiles du cinéma", "terrain.rs", "cinema && q.distance > 680.", "cinema && q.distance > 681."),
    ("bâti : faîtage à égalité d'aire", "bati.rs", "if du * dv >= aire {", "if du * dv > aire {"),
    ("bâti : aiguilles gardées", "bati.rs", "aire2 >= 0.002 * long", "aire2 >= 0.001 * long"),
    ("bâti : volets des façades serrées", "bati.rs", "pas >= 2.4", "pas >= 2.5"),
    ("bâti : emprise sans marge", "bati.rs", "dedans || d2 <= r * r", "dedans"),
    ("îles : garrigue", "frioul.rs", "lisse(3., 12., y)", "lisse(3., 13., y)"),
    ("îles : mailles au ras de l'eau", "frioul.rs", "niveau_mer + 0.05", "niveau_mer + 0.15"),
    ("ponton : lames alternées", "pose/ponton.rs", "0.978 + 0.022 * grain(graine, i)", "0.978 + 0.022 * grain(graine, i + 1)"),
    ("ponton : lumière du platelage", "pose/vieux_port.rs", "o.couleur[2] *= 0.86;", "o.couleur[2] *= 0.87;"),
    ("façades génériques : étages", "pose/immeubles.rs", "max(1., min(4., (h / 3.1).floor()))", "max(1., min(3., (h / 3.1).floor()))"),
    ("cabanons : côté", "pose/ponts.rs", "if k & 1 == 1 { 1. } else { -1. }", "if k & 1 == 1 { -1. } else { 1. }"),
    ("ponts maçonnés : cap sans repli", "pose/ponts.rs", "da -= arrondi(da / (2. * PI)) * 2. * PI;", "da *= 0.999;"),
    ("corniche : pas en qualité basse", "pose/corniche.rs", "if self.leger { 88. }", "if self.leger { 87. }"),
    ("rochers : tirage de la forme", "pose/corniche.rs", "h as usize % 3", "h as usize % 2"),
    ("Prado : assise du David", "pose/monuments.rs", "y = min(y, coins);", ""),
    ("rive nord : tour en plan de cinq", "pose/rive_nord.rs", "FACADES[j % 4]", "FACADES[j % 3]"),
    ("arbres : pente tolérée", "pose/arbres.rs", "> 0.65", "> 0.55"),
    ("arbres : teinte du printemps", "pose/arbres.rs", "if nuance < 0.5", "if nuance < 0.45"),
    ("arbres : squelette d'hiver", "pose/arbres.rs", "caduc && saison == Some(Saison::Hiver)", "caduc && saison == Some(Saison::Automne)"),
    ("accotement : tour du viaduc", "../marseille.rs", "p.fin - 2.", "p.fin - 1."),
    # Ajoutées à la relecture.
    ("route : portée de la moyenne", "route.rs", "if d2 < 320. * 320. {", "if d2 <= 319. * 319. {"),
    ("sol : plateau des stands", "terrain.rs", "d < v.d_fond + 36.", "d < v.d_fond + 35."),
    ("sol calculé : éperon de La Joute", "terrain.rs", "lisse(60., 130., joute)", "lisse(60., 131., joute)"),
    ("sol dessiné : diagonale", "terrain.rs", "a + (b - a) * u + (e - b) * v", "a + (b - a) * v + (e - b) * u"),
    ("îles : épaisseur des murs", "frioul.rs", "(-dz / l * 0.8, dx / l * 0.8)", "(-dz / l * 0.8, dx / l * 0.81)"),
    ("arbres : distance aux murs", "pose/arbres.rs", "b.occupe(x, z, 3.)", "b.occupe(x, z, 2.5)"),
]


def lancer(*commande, **options):
    return subprocess.run([str(c) for c in commande], check=True, **options)


source = racine / "bitume/src/decor/marseille"
for nom, fichier, avant, _ in FAUTES:
    trouves = (source / fichier).resolve().read_text().count(avant)
    assert trouves == 1, f"{nom} : {trouves} fois {avant}"

shutil.rmtree(sortie, ignore_errors=True)
sortie.mkdir(parents=True)
construction = lancer(
    "cargo", "build", "-q", "--release", "--locked", "--offline", "-p", "bitume", "--example", "decor_marseille",
    "--message-format=json", cwd=racine, capture_output=True, text=True,
).stdout
fichiers = {}
for ligne in construction.splitlines():
    m = json.loads(ligne)
    if m.get("reason") == "compiler-artifact":
        fichiers.update({m["target"]["name"]: f for f in m["filenames"] if f.endswith(".rlib")})
ferro, miniz = fichiers["ferro"], fichiers["miniz_oxide"]
dependances = pathlib.Path(miniz).parent
lancer("node", racine / "controles/decor-marseille-entrees.mjs", sortie / "entrees")
for cas in CAS:
    lancer("node", racine / "controles/decor-marseille-ref.cjs", bitume, sortie / f"entrees/{cas}.f64", sortie / f"{cas}.f64", stdout=subprocess.DEVNULL)

manquees = []
with tempfile.TemporaryDirectory(prefix="decor-marseille.") as temporaire:
    copie = pathlib.Path(temporaire)
    (copie / "decors").symlink_to(racine / "bitume/decors")
    (copie / "circuits").symlink_to(racine / "bitume/circuits")
    src = copie / "src"
    for nom, fichier, avant, apres in FAUTES:
        if sys.argv[1:] and nom not in sys.argv[1:]:
            continue
        shutil.rmtree(src, ignore_errors=True)
        shutil.copytree(racine / "bitume/src/circuit", src / "circuit")
        shutil.copytree(source, src / "decor/marseille")
        shutil.copy(source.with_suffix(".rs"), src / "decor/marseille.rs")
        (src / "lib.rs").write_text("pub mod circuit;\npub mod decor {\n    pub mod marseille;\n}\n")
        fautif = src / "decor/marseille" / fichier
        fautif.write_text(fautif.read_text().replace(avant, apres))
        commun = ["rustc", "--edition", "2024", "-Copt-level=2", "-Ccodegen-units=16", "-Awarnings", f"-Ldependency={dependances}",
                  f"-Ldependency={dependances / 'deps'}"]
        lancer(*commun, "--crate-type", "rlib", "--crate-name", "bitume", "--extern", f"ferro={ferro}", "--extern", f"miniz_oxide={miniz}",
               "-o", copie / "libbitume.rlib", src / "lib.rs")
        lancer(*commun, "--extern", f"bitume={copie / 'libbitume.rlib'}", "-o", copie / "banc", racine / "bitume/examples/decor_marseille.rs")
        etat = "NON DÉTECTÉE"
        for cas in CAS:
            essai = subprocess.run([copie / "banc", sortie / f"entrees/{cas}.f64", copie / "sortie.f64"], capture_output=True)
            if essai.returncode or subprocess.run(["cmp", "-s", sortie / f"{cas}.f64", copie / "sortie.f64"]).returncode:
                etat = f"détectée ({cas}{', arrêt' if essai.returncode else ''})"
                break
        print(f"{nom} : {etat}", flush=True)
        if nom == "témoin sans faute":
            assert etat == "NON DÉTECTÉE", "le témoin diffère : banc inutilisable"
        elif etat == "NON DÉTECTÉE":
            manquees.append(nom)
shutil.rmtree(sortie)
print(f"Fautes non détectées : {len(manquees)}")
sys.exit(bool(manquees))
