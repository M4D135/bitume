"""Fautes volontaires du banc des circuits, chacune sur une copie temporaire des sources : cmp doit toutes les voir.

Usage, après env.sh : python3 controles/fautes-circuits.py [DOSSIER] [NOM…]
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

racine = pathlib.Path(__file__).resolve().parent.parent
sortie = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ["SORTIES"] + "/circuits-fautes")
choix = sys.argv[2:]
bitume = os.environ["REF_BITUME"]
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
LOTS = ["graines-0", "catalogue", "traces", "virages", "limites"]

# Nom, fichier, texte exact, remplacement. Un nom qui finit par « (système) » se compare à JavaScriptCore.
FAUTES = [
    ("témoin sans faute", "circuit/mod.rs", "pub const PAS: f64 = 2.;", "pub const PAS: f64 = 2.0;"),
    ("tracé : fréquence des épingles", "circuit/trace.rs", "r.tirer() < 0.24", "r.tirer() < 0.25"),
    ("tracé : milieu de l'échantillon", "circuit/trace.rs", "(i as f64 + 0.5) * PAS", "i as f64 * PAS"),
    ("tracé : fermeture non répartie", "circuit/trace.rs", "x[i] -= ex * i as f64 / n as f64;", ""),
    ("tracé : bras voisins d'une seule case", "circuit/trace.rs", "for a in cx.saturating_sub(1)..=cx.saturating_add(1)", "for a in cx..=cx"),
    ("trajectoire : marge au bord", "circuit/trace.rs", "largeur / 2. - 1.4", "largeur / 2. - 1.5"),
    ("vitesses : un seul tour de freinage", "circuit/trace.rs", "for j in (0..2 * n).rev()", "for j in (0..n).rev()"),
    ("vitesses : arrêt après l'arrivée", "circuit/trace.rs", "depuis(v[i + 1], 10., pas)", "depuis(v[i + 1], FREIN, pas)"),
    ("tunnel : milieu arrondi vers le haut", "circuit/trace.rs", "(l - long) / 2", "(l - long + 1) / 2"),
    ("tunnel : dernière portion à égalité", "circuit/trace.rs", "j - i > l)", "j - i >= l)"),
    ("tracé fourni : dernier point", "circuit/trace.rs", "let s = if ouvert && i == n - 1 {", "let s = if false {"),
    ("tracé fourni : voisin de la boucle", "circuit/trace.rs", "((i + n - 1) % n, (i + 1) % n, 2. * pas)", "((i + n - 1) % n, (i + 1) % n, 2.0000000001 * pas)"),
    ("relief : tirage de l'amplitude", "circuit/relief.rs", "0.4 + r.tirer() * 0.6", "0.4 + r.tirer() * 0.61"),
    ("adoucir : vitesse plancher", "circuit/relief.rs", "max(15., v)", "max(16., v)"),
    ("adoucir : seuil de reprise", "circuit/relief.rs", "exces.abs() > 1e-7", "exces.abs() > 1e-6"),
    ("adoucir : stands figés plus court", "circuit/relief.rs", "figer(v.debut - 20.", "figer(v.debut - 10."),
    ("sauts : distance sans rebouclage", "circuit/relief.rs", "if ferme { min(d, l - d) } else { d }", "d"),
    ("sauts : fondu du dévers", "circuit/relief.rs", "x - 110.", "x - 100."),
    ("colonnes : simple précision oubliée", "circuit/mod.rs", "if self.simple {", "if self.simple && v > 1e30 {"),
    ("stands : limite écartée trop court", "circuit/stands.rs", ".ceil() + 7.)", ".ceil() + 6.)"),
    ("stands : village ordinaire", "circuit/stands.rs", '"village" { 550. }', '"village" { 180. }'),
    ("stands : terre-plein oublié", "circuit/stands.rs", "proche = max(w, axe - demi);", ""),
    ("stands : emprise du garage", "circuit/stands.rs", "cote * v.d_box + 11.", "cote * v.d_box + 10."),
    ("cimes : garde des crêtes", "circuit/cimes.rs", "(0.45 * G", "(0.46 * G"),
    ("cimes : plages non fusionnées", "circuit/cimes.rs", "(der.fin - q.debut).abs() < 1e-6", "false"),
    ("cimes : fermeture au moindre coût", "circuit/cimes.rs", "cout < c.cout", "cout > c.cout"),
    ("marseille : lissage de l'altitude", "circuit/marseille.rs", "for _ in 0..18", "for _ in 0..17"),
    ("marseille : cumul arrondi", "circuit/marseille.rs", "cx += m.cos(a) * PAS;", "cx = f64::from((cx + m.cos(a) * PAS) as f32);"),
    ("raccords : différence non cumulée", "circuit/raccords.rs", "v ^= plans", "v = plans"),
    ("ovale : trajectoire recentrée", "circuit/anneaux.rs", "c.ligne[i] * 0.42", "c.ligne[i] * 0.43"),
    ("grand huit : puissance 4", "circuit/maths.rs", "Self::V8 => v8::pow(x, 4.)", "Self::V8 => (x * x) * (x * x)"),
    ("grand huit : puissance 4 (système)", "circuit/maths.rs", "Self::Systeme => (x * x) * (x * x)", "Self::Systeme => v8::pow(x, 4.)"),
    ("maths : tangente de fdlibm sans fusion", "circuit/maths.rs", "Self::V8 => v8::tan(x)", "Self::V8 => fmath::tan(x)"),
    ("maths : hypot du système", "circuit/maths.rs", "Self::V8 => fmath::hypot2(x, y)", "Self::V8 => x.hypot(y)"),
    ("maths : hypot à trois compensé (système)", "circuit/maths.rs", "z.mul_add(z, x.mul_add(x, y * y)).sqrt()", "fmath::hypot3(x, y, z)"),
    ("lecture : route ouverte rebouclée", "circuit/lecture.rs", "let j = (i + 1).min(self.n - 1);", "let j = (i + 1) % self.n;"),
    ("lecture : côté du vibreur", "circuit/lecture.rs", "if cote < 0. { 1 } else { 2 }", "if cote < 0. { 2 } else { 1 }"),
    ("virages : seuil d'un lobe", "virages.rs", "v.debut, v.fin) >= 0.08", "v.debut, v.fin) >= 0.09"),
    ("virages : fusion à 36 m", "virages.rs", "ecart * axe.pas > 36.", "ecart * axe.pas > 30."),
    ("virages : plateau du sommet", "virages.rs", "0.98 * maximum", "0.97 * maximum"),
    ("annonces : ligne franchie à reculons", "virages.rs", "self.decalage -= l;", ""),
    ("annonces : recul toléré", "virages.rs", "p < a - 0.25", "p < a - 0.5"),
    ("annonces : adhérence bornée", "virages.rs", "borner(adherence, 0.2, 1.2)", "borner(adherence, 0.2, 1.)"),
    # Ajouts de la relecture.
    ("graine : produit exact sur 32 bits", "circuit/trace.rs", "(f64::from(graine) * 2654435761. + f64::from(essai) * 40503. + suite) as u64 as u32", "graine.wrapping_mul(2654435761).wrapping_add(essai * 40503).wrapping_add(suite as u32)"),
    ("arrondi : demis vers l'extérieur", "circuit/maths.rs", "if haut - 0.5 > x { haut - 1. } else { haut }", "if true { x.round() } else { haut }"),
    ("cimes : entonnoir non rejoué", "circuit/cimes.rs", "entonnoir(&mut c.limite_d, ds, 6);", ""),
    ("vitesses : virage en première ligne d'une route ouverte", "circuit/trace.rs", "c.ouvert && (a == i || b == i)", "c.ouvert && a == i"),
    ("tracé : seuil de proximité large", "circuit/trace.rs", "d2 < seuil * seuil && d2.sqrt() < seuil", "d2 <= seuil * seuil"),
    ("stands : emprise du garage allongée", "circuit/stands.rs", "v.garage1 + 4. + marge", "v.garage1 + 5. + marge"),
    ("sauts : pente oubliée au bord", "circuit/relief.rs", "for j in i - autour - 1..=i + autour + 1", "for j in i - autour..=i + autour"),
    ("marseille : simple précision du cap", "circuit/marseille.rs", "let cap = remplir(n, |i| {", "let cap = (|n: usize, f: &dyn Fn(usize) -> f64| Colonne::from((0..n).map(f).collect::<Vec<_>>()))(n, &|i| {"),
]


def lancer(*commande, **options):
    return subprocess.run([str(c) for c in commande], check=True, **options)


sortie.mkdir(parents=True, exist_ok=True)
construction = lancer(
    "cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "circuits",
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
lancer("node", racine / "controles/circuits-entrees.mjs", sortie / "entrees", 40, 1)
for lot in LOTS:
    entree = sortie / "entrees" / (lot + ".f64")
    lancer("node", racine / "controles/circuits-ref.js", bitume, entree, sortie / (lot + "-node.f64"), stdout=subprocess.DEVNULL)
    lancer(jsc, racine / "controles/circuits-ref.js", "--", bitume, entree, sortie / (lot + "-systeme.f64"), stdout=subprocess.DEVNULL)

for nom, fichier, avant, _ in FAUTES:
    trouves = (racine / "bitume/src" / fichier).read_text().count(avant)
    assert trouves == 1, f"{nom} : {trouves} fois {avant}"

manquees = []
with tempfile.TemporaryDirectory(prefix="circuits.") as temporaire:
    copie = pathlib.Path(temporaire)
    (copie / "circuits").symlink_to(racine / "bitume/circuits")
    for nom, fichier, avant, apres in FAUTES:
        if choix and nom not in choix:
            continue
        src = copie / "src"
        if src.exists():
            shutil.rmtree(src)
        shutil.copytree(racine / "bitume/src/circuit", src / "circuit")
        shutil.copy(racine / "bitume/src/virages.rs", src / "virages.rs")
        (src / "lib.rs").write_text("pub mod circuit;\npub mod virages;\n")
        texte = (src / fichier).read_text()
        assert texte.count(avant) == 1, f"{nom} : {texte.count(avant)} fois {avant}"
        (src / fichier).write_text(texte.replace(avant, apres))
        commun = ["rustc", "--edition", "2024", "-Copt-level=3", "-Ccodegen-units=16", "-Awarnings", f"-Ldependency={dependances}"]
        lancer(*commun, "--crate-type", "rlib", "--crate-name", "bitume", "--extern", f"ferro={ferro}", "-o", copie / "libbitume.rlib", src / "lib.rs")
        lancer(*commun, "--extern", f"bitume={copie / 'libbitume.rlib'}", "-o", copie / "banc", racine / "bitume/examples/circuits.rs")
        moteur = "systeme" if nom.endswith("(système)") else "node"
        etat = "NON DÉTECTÉE"
        for lot in LOTS:
            essai = subprocess.run([copie / "banc", moteur, sortie / "entrees" / (lot + ".f64"), copie / "sortie.f64"], capture_output=True)
            if essai.returncode or subprocess.run(["cmp", "-s", sortie / f"{lot}-{moteur}.f64", copie / "sortie.f64"]).returncode:
                etat = f"détectée ({lot}{', arrêt' if essai.returncode else ''})"
                break
        print(f"{nom} : {etat}", flush=True)
        if nom == "témoin sans faute":
            assert etat == "NON DÉTECTÉE", "le témoin diffère : banc inutilisable"
        elif etat == "NON DÉTECTÉE":
            manquees.append(nom)
for lot in LOTS:
    for moteur in ("node", "systeme"):
        (sortie / f"{lot}-{moteur}.f64").unlink()
print(f"Fautes non détectées : {len(manquees)}")
sys.exit(bool(manquees))
