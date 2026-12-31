"""Fautes volontaires du banc des décors de lieux, chacune sur une copie temporaire des sources : cmp doit toutes les voir.

Usage, après env.sh : python3 controles/fautes-decor-lieux.py [DOSSIER] [NOM…]
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

racine = pathlib.Path(__file__).resolve().parent.parent
sortie = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ["SORTIES"] + "/decor-lieux-fautes")
choix = sys.argv[2:]
bitume = os.environ["REF_BITUME"]
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
LOTS = ["formes", "jeu:sierra:ete:high", "jeu:route-des-cimes:ete:high", "jeu:karst-et-lagon:hiver:high", "essais"]

# Nom, fichier, texte exact, remplacement. Un nom qui finit par « (système) » se compare à JavaScriptCore.
FAUTES = [
    ("témoin sans faute", "calcul.rs", "pub(super) const TAU: f64 = PI * 2.;", "pub(super) const TAU: f64 = PI * 2.0;"),
    ("calcul : exponentielle du système", "calcul.rs", "Self::V8 => v8::exp(x)", "Self::V8 => x.exp()"),
    ("calcul : carré par powf (système)", "calcul.rs", "Self::Systeme if y == 2. => x * x,", "Self::Systeme if y == 2. => v8::pow(x, 2.0000000000000004),"),
    ("arche : tolérance du triangle", "lieux/arche.rs", "u + v <= 1.0000001", "u + v <= 0.99"),
    ("arche : eau gardée comme sol", "lieux/arche.rs", ".all(|s| s[9] == 12.)", ".all(|s| s[9] == 13.)"),
    ("arche : appui sur l'arête oublié", "lieux/arche.rs", "mini[k] < 0. && maxi[k] >= 0.", "mini[k] < 0. && maxi[k] < 0."),
    ("arche : extrémité de l'enveloppe", "lieux/arche.rs", "if a[0] < t && b[0] > t {", "if a[0] < t && b[0] > t + 9. {"),
    ("arche : pas d'élargissement", "lieux/arche.rs", "portee += 4.;", "portee += 5.;"),
    ("destinations : premier côté essayé", "lieux/destinations.rs", "let cote = if k % 2 == 1 { 1. } else { -1. };", "let cote = if k % 2 == 1 { -1. } else { 1. };"),
    ("destinations : gorge sous l'autre route", "lieux/destinations.rs", "1. - gorge(22., 53., q.d)", "1."),
    ("destinations : distance à l'autre route", "lieux/destinations.rs", "c.ecart(self.s, i as f64 * c.pas).abs() > self.demi + 26.", "c.ecart(self.s, i as f64 * c.pas).abs() > self.demi + 90."),
    ("bâtiments : graine de l'emplacement", "batiments.rs", "wrapping_mul(668_265_263)", "wrapping_mul(668_265_265)"),
    ("bâtiments : boîte solide en maillage", "batiments.rs", 'if forme == "box" {', 'if forme == "bevel" {'),
    ("bâtiments : auvent de biais", "batiments.rs", "0.34 * m.cos(u * PI)", "0.34 * m.sin(u * PI)"),
    ("ovale : bande alternée", "ovale.rs", "(s / 24.).floor() % 2. != 0.", "(s / 24.).floor() % 2. == 1."),
    ("ovale : pente de la plage", "ovale.rs", "min(11., d * 0.105)", "min(10., d * 0.105)"),
    ("ovale : tribune assise au point haut", "ovale.rs", "t.y = haut + 0.04;", "t.y = bas + 0.04;"),
    ("lagon : diagonale non alternée", "paysages/lagon.rs", "self.alterne && (i + j) & 1 != 0", "self.alterne && (i + j) & 1 == 0"),
    ("lagon : autre paysage admis", "paysages/lagon.rs", 'if secteurs.plage(i).theme != "corail" =>', "if false =>"),
    ("lagon : terrain non rendu", "paysages/lagon.rs", "for ((i, j), y) in f.sommets().zip(anciens) {", "for ((i, j), y) in f.sommets().zip(anciens).take(1) {"),
    ("lagon : hauteur gardée en double", "paysages/lagon.rs", "(h + (fond - h) * poids) as f32", "(h as f32) + ((fond - h) * poids) as f32"),
    ("baïkal : garde de la route", "paysages/baikal.rs", "if distance_route <= 72. {", "if distance_route <= 73. {"),
    ("baïkal : hameau trop près du départ", "paysages/baikal.rs", ".abs() < 380.", ".abs() < 300."),
    ("baïkal : poche de feuillus", "paysages/baikal.rs", "self.graine ^ 0x31ef_92a5", "self.graine"),
    ("cimes : recul du refuge", "paysages/cimes.rs", "const RECUL_REFUGE: f64 = -43.;", "const RECUL_REFUGE: f64 = 43.;"),
    ("secteurs : boucle par le départ", "paysages/secteurs.rs", "portions[0].debut = debut;", ""),
    ("bâtiments : cap de −0", "batiments.rs", "site.a.is_nan() || site.a == 0.", "site.a.is_nan()"),
    ("ovale : cinquième repère de virage", "ovale.rs", "if ajoutes >= 4 {", "if ajoutes >= 5 {"),
    ("ovale : virage couvert gardé", "ovale.rs", "|| dans_couvert(c, v.sommet, 60.)", "|| dans_couvert(c, v.sommet, -60.)"),
    ("lagon : phare sur une rive haute", "paysages/lagon.rs", "|| haut > 6. ||", "|| haut > 60. ||"),
    ("secteurs : dernier échantillon", "paysages/secteurs.rs", "let n = (p.fin / c.pas).ceil() - premier;", "let n = (p.fin / c.pas).floor() - premier;"),
    ("cimes : côté de la corniche", "paysages/cimes.rs", 'if v.cote == "G" { -1. } else { 1. }', 'if v.cote == "D" { -1. } else { 1. }'),
    ("lieux : pas de la recherche", "lieux.rs", "(0..fin).step_by(3)", "(0..=fin).step_by(3)"),
    ("conifères : normale d'une version allégée", "paysages/coniferes.rs", "n[0] / sx, n[1], n[2] / sz", "n[0] * sx, n[1], n[2] * sz"),
    ("secteurs : graine du tronçon", "paysages/secteurs.rs", ".and_then(|t| t.graine)", ".and_then(|_| None)"),
]


def lancer(*commande, **options):
    return subprocess.run([str(c) for c in commande], check=True, **options)


def nom_de(lot):
    return lot.replace(":", "_")


sortie.mkdir(parents=True, exist_ok=True)
construction = lancer(
    "cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "decor_lieux",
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
references = []
for lot in LOTS:
    for moteur, *commande in (["node", "node"], ["systeme", jsc]):
        base = sortie / f"{nom_de(lot)}-{moteur}"
        references += [f"{base}.e", f"{base}.s"]
        separateur = ["--"] if moteur == "systeme" else []
        lancer(*commande, racine / "controles/decor-lieux-ref.js", *separateur, bitume, lot, f"{base}.e", f"{base}.s", stdout=subprocess.DEVNULL)

for nom, fichier, avant, _ in FAUTES:
    trouves = (racine / "bitume/src/decor" / fichier).read_text().count(avant)
    assert trouves == 1, f"{nom} : {trouves} fois {avant}"

manquees = []
with tempfile.TemporaryDirectory(prefix="decor-lieux.") as temporaire:
    copie = pathlib.Path(temporaire)
    shutil.copytree(racine / "bitume", copie / "bitume")
    src = copie / "bitume/src"
    commun = ["rustc", "--edition", "2024", "-Copt-level=2", "-Ccodegen-units=16", "-Awarnings", f"-Ldependency={dependances}"]
    (src / "lib.rs").write_text("".join(f"pub mod {m};\n" for m in ("circuit", "couverts", "virages", "decor")))
    for nom, fichier, avant, apres in FAUTES:
        if choix and nom not in choix:
            continue
        cible = src / "decor" / fichier
        texte = cible.read_text()
        cible.write_text(texte.replace(avant, apres))
        lancer(*commun, "--crate-type", "rlib", "--crate-name", "bitume", "--extern", f"ferro={ferro}", "-o", copie / "libbitume.rlib", src / "lib.rs")
        cible.write_text(texte)
        lancer(*commun, "--extern", f"bitume={copie / 'libbitume.rlib'}", "-o", copie / "banc", racine / "bitume/examples/decor_lieux.rs")
        moteur = "systeme" if nom.endswith("(système)") else "node"
        etat = "NON DÉTECTÉE"
        for lot in LOTS:
            base = sortie / f"{nom_de(lot)}-{moteur}"
            essai = subprocess.run([copie / "banc", moteur, f"{base}.e", copie / "sortie.f64"], capture_output=True)
            if essai.returncode or subprocess.run(["cmp", "-s", f"{base}.s", copie / "sortie.f64"]).returncode:
                etat = f"détectée ({lot}{', arrêt' if essai.returncode else ''})"
                break
        print(f"{nom} : {etat}", flush=True)
        if nom == "témoin sans faute":
            assert etat == "NON DÉTECTÉE", "le témoin diffère : banc inutilisable"
        elif etat == "NON DÉTECTÉE":
            manquees.append(nom)
for chemin in references:
    pathlib.Path(chemin).unlink()
print(f"Fautes non détectées : {len(manquees)}")
sys.exit(bool(manquees))
