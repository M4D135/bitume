#!/usr/bin/env python3
"""Fautes volontaires du banc des animaux, du public et du sous-bois exportés : cmp doit toutes les voir.

Usage, après env.sh et controles/comparer-export-vivant.sh : controles/fautes-export-vivant.py [DOSSIER [FAUTE…]]
Chaque faute est posée sur une copie temporaire des sources, compilée à part puis supprimée."""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

racine = pathlib.Path(__file__).resolve().parent.parent
sortie = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ["SORTIES"] + "/export-vivant")
choix = sys.argv[2:]

# Nom, fichier sous src/export, texte exact, remplacement.
FAUTES = [
    ("témoin sans faute", "animaux.rs", "const POINTS_BOUCLE: usize = 48;", "const POINTS_BOUCLE: usize = 0x30;"),
    ("formes : normale sans repli", "animaux/bibliotheque.rs", "511. / if", "510. / if"),
    ("bibliothèque : sommets non partagés", "animaux/bibliotheque.rs", "v.map(f32::to_bits)", "(v.map(f32::to_bits), sommets.len())"),
    ("bibliothèque : indices locaux", "animaux/bibliotheque.rs", "(self.n + i)", "i"),
    ("grille : bord du disque", "animaux/habitat.rs", "dx * dx + dz * dz <= rayon * rayon", "dx * dx + dz * dz < rayon * rayon"),
    ("grille : diagonale alternée", "animaux/habitat.rs", "(i + j) & 1 == 1", "(i + j) & 1 == 0"),
    ("grille : lagon ignoré", "animaux/habitat.rs", "eau[k >> 5] |= 1 << (k & 31);", ""),
    ("grille : tour des tunnels", "animaux/habitat.rs", "t.debut - 60., fin + 60.", "t.debut - 52., fin + 60."),
    ("peuplement : essais resserrés", "animaux/peuplement.rs", "essai >= 450", "essai >= 440"),
    ("peuplement : relief qui cache", "animaux/peuplement.rs", "arrondi(65. / c.pas)", "arrondi(60. / c.pas)"),
    ("peuplement : paysages d'un raccord", "animaux/peuplement.rs", "milieu >= a || milieu < b", "milieu >= a && milieu < b"),
    ("peuplement : graine nulle", "animaux/peuplement.rs", "c.graine.filter(|&g| g != 0).unwrap_or(1)", "c.graine.unwrap_or(1)"),
    ("volants : place dans le V", "animaux/peuplement.rs", "k.div_ceil(2)", "(k / 2)"),
    ("volants : fond sous la baleine", "animaux/peuplement.rs", "if marin { 12. } else { 0.6 }", "if marin { 14. } else { 0.6 }"),
    ("volants : recherche autour du mouillage", "animaux/peuplement.rs", "TAU, r.tirer() * 32.)", "TAU, r.tirer() * 31.)"),
    ("grille : largeur des circuits générés", "animaux/habitat.rs", "None => demi_piste(c),", "None => 5.,"),
    ("grille : enceinte par défaut", "animaux/habitat.rs", "fin: 310.", "fin: 300."),
    ("grille : largeur nulle", "animaux/habitat.rs", "let demi = demi_piste(c) as f32;", "let demi = (c.largeur / 2.) as f32;"),
    ("grille : zone plus large que le corridor", "animaux/habitat.rs",
     "for i in (ci - r).max(0)..=(self.nx - 1).min(ci + r) {\n                let [x, z] = self.milieu(i, j);\n                let (dx, dz) = (x - cx, z - cz);",
     "for i in ligne.premier.max(ci - r)..=(ligne.fin - 1).min(ci + r) {\n                let [x, z] = self.milieu(i, j);\n                let (dx, dz) = (x - cx, z - cz);"),
    ("peuplement : départ d'un circuit ouvert", "animaux/peuplement.rs", "(c.depart, arrivee)", "(0., arrivee)"),
    ("bestiaire : bois du wapiti", "animaux/poses.rs", "cornes.taille / r.taille", "r.taille / r.taille"),
    ("fichier : période du migrateur", "animaux.rs", "max(duree + 1., *periode)", "*periode"),
    ("fichier : points d'une traversée", "animaux.rs", "(*d / 4.).ceil()", "(*d / 4.).floor()"),
    ("fichier : battements du pélican", "animaux.rs", "=> 1.9,", "=> 3.4,"),
    ("fichier : couleurs d'un modèle connu", "animaux.rs", "if connu.is_some() { 1 } else { CLES }", "if connu.is_some() { 0 } else { CLES }"),
    ("fichier : regard", "animaux.rs", "0.29 * sin(phase * 2.)", "0.28 * sin(phase * 2.)"),
    ("public : os d'un poignet", "public/anatomie.rs", "1. - lisse(1.135, 1.245, y)", "1. - lisse(1.136, 1.245, y)"),
    ("public : pente d'un profil", "public/anatomie.rs", "if d0 * d1 <= 0.", "if d0 * d1 < -1."),
    ("public : visage dans la capuche", "public/maillages.rs", "g[1] < 1.80", "g[1] < 1.70"),
    ("public : festons du parapluie", "public/maillages.rs", "cos(a * 8.)", "cos(a * 7.)"),
    ("public : moustache d'enfant", "public/tenues.rs", "if !feminin && !place.enfant &&", "if !feminin &&"),
    ("public : blanc sur blanc", "public/tenues.rs", "if clair(haut) && clair(bas)", "if false"),
    ("public : piliers du toit", "public/places.rs", "min(u, 12. - u) < 0.42", "min(u, 12. - u) < 0.12"),
    ("public : genoux dans un solide", "public/places.rs", "z + cos(cp) * genou,", "z - cos(cp) * genou,"),
    ("public : pluie poussée par le vent", "public/places.rs", "const PENTE_PLUIE: f64 = 0.45;", "const PENTE_PLUIE: f64 = 0.40;"),
    ("public : emprise des stands", "public/places.rs", "if c.emprise_stands(s, d, 1.)", "if false"),
    ("public : premier rang enterré", "public/places.rs", "if devant <= g.y + 0.04 { 0 } else { 1 }", "0"),
    ("public : enceinte par défaut", "public/places.rs", "unwrap_or([-200., 200.])", "unwrap_or([-200., 190.])"),
    ("foule : pivot du bras assis", "public/foule.rs", "COUDE, -1.23", "COUDE, -1.22"),
    ("foule : tuiles de 12 m", "public/foule.rs", "const TUILE: f64 = 12.;", "const TUILE: f64 = 12.5;"),
    ("sous-bois : cube commun aux deux niveaux", "vegetation/formes.rs", "&frondes(false)", "&[]"),
    ("sous-bois : départ d'un circuit ouvert", "vegetation/plantation.rs", "if self.c.ouvert { 35. }", "if self.c.ouvert { 115. }"),
    ("sous-bois : densité des stations", "vegetation/plantation.rs", "* 0.82 * biome.densite", "* 0.80 * biome.densite"),
    ("sous-bois : herbes qui ouvrent un bosquet", "vegetation/plantation.rs", "semis.herbes(biome, stations);", ""),
    ("sous-bois : richesse du bois", "vegetation/ecologie.rs", "lisse(0.36, 0.67, bois)", "lisse(0.36, 0.66, bois)"),
]


def lancer(*commande, **options):
    return subprocess.run([str(c) for c in commande], check=True, **options)


construction = lancer(
    "cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "export_vivant",
    "--message-format=json", cwd=racine, capture_output=True, text=True,
).stdout
ferro = next(
    f for ligne in construction.splitlines() for m in [json.loads(ligne)]
    if m.get("reason") == "compiler-artifact" and m["target"]["name"] == "ferro"
    for f in m["filenames"] if f.endswith(".rlib")
)
dependances = pathlib.Path(ferro).parent
if dependances.name != "deps":
    dependances = dependances / "deps"

manquees = []
with tempfile.TemporaryDirectory(prefix="export-vivant.") as temporaire:
    copie = pathlib.Path(temporaire)
    (copie / "circuits").symlink_to(racine / "bitume/circuits")
    for nom, fichier, avant, apres in FAUTES:
        if choix and nom not in choix:
            continue
        src = copie / "src"
        if src.exists():
            shutil.rmtree(src)
        for module in ("circuit", "couverts", "export"):
            shutil.copytree(racine / "bitume/src" / module, src / module)
        for module in ("bords", "couverts"):
            shutil.copy(racine / f"bitume/src/{module}.rs", src)
        (src / "lib.rs").write_text("pub mod bords;\npub mod circuit;\npub mod couverts;\npub mod export;\n")
        # Les autres modules de l'export ne servent pas ici.
        (src / "export/mod.rs").write_text("pub mod animaux;\npub mod public;\npub mod vegetation;\n")
        texte = (src / "export" / fichier).read_text()
        assert texte.count(avant) == 1, f"{nom} : {texte.count(avant)} fois {avant}"
        (src / "export" / fichier).write_text(texte.replace(avant, apres))
        commun = ["rustc", "--edition", "2024", "-Copt-level=3", "-Ccodegen-units=16", "-Awarnings", f"-Ldependency={dependances}"]
        lancer(*commun, "--crate-type", "rlib", "--crate-name", "bitume", "--extern", f"ferro={ferro}", "-o", copie / "libbitume.rlib", src / "lib.rs")
        lancer(*commun, "--extern", f"bitume={copie / 'libbitume.rlib'}", "-o", copie / "banc", racine / "bitume/examples/export_vivant.rs")
        essai = subprocess.run([copie / "banc", sortie / "entrees.bin", copie / "rust.bin"], capture_output=True)
        vue = essai.returncode or subprocess.run(["cmp", "-s", sortie / "attendu.bin", copie / "rust.bin"]).returncode
        etat = "NON DÉTECTÉE" if not vue else "détectée, arrêt" if essai.returncode else "détectée"
        print(f"{nom} : {etat}", flush=True)
        if nom == "témoin sans faute":
            assert not vue, "le témoin diffère : banc inutilisable"
        elif not vue:
            manquees.append(nom)
print(f"Fautes non détectées : {len(manquees)}")
sys.exit(bool(manquees))
