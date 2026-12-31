"""Fautes volontaires du banc de la Route sans fin, chacune sur une copie temporaire des sources : cmp doit toutes les voir.

Usage, après env.sh : python3 controles/fautes-route-sans-fin.py [DOSSIER] [NOM…]
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

racine = pathlib.Path(__file__).resolve().parent.parent
sortie = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ["SORTIES"] + "/route-sans-fin-fautes")
choix = sys.argv[2:]
bitume = os.environ["REF_BITUME"]
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
LOTS = ["troncons-0", "memoires", "modeles", "decor", "route-0", "fenetre-0", "seance-0", "trafic-0", "conduite", "fenetre-1", "seance-1", "limites"]
MODULES = ["circuit", "route_sans_fin", "trafic_civil"]
R, T = "route_sans_fin/", "trafic_civil/"

# Nom, fichier, texte exact, remplacement. Un nom qui finit par « (système) » se compare à JavaScriptCore.
FAUTES = [
    ("témoin sans faute", R + "mod.rs", "pub const PAS: f64 = 2.;", "pub const PAS: f64 = 2.0;"),
    ("tronçon : produit exact de la graine", R + "troncon.rs", "(f64::from(graine) * facteur + f64::from(k) * pas + suite) as u64 as u32", "(u128::from(graine) * facteur as u128 + u128::from(k) * pas as u128 + suite as u128) as u32"),
    ("tronçon : altitude bornée pendant la somme", R + "troncon.rs", "cotes[j] = cotes[j - 1] + r.ecart() * regle.amplitude / n_reliefs * 2.;", "cotes[j] = borner(cotes[j - 1] + r.ecart() * regle.amplitude / n_reliefs * 2., -regle.amplitude, regle.amplitude);"),
    ("tronçon : cap non borné", R + "troncon.rs", "j), -1.16, 1.16)", "j), -9., 9.)"),
    ("tronçon : fréquence des changements de côté", R + "troncon.rs", "r.tirer() < 0.68", "r.tirer() < 0.69"),
    ("saut : crête d'une plage", R + "troncon.rs", "if profil.biome == Biome::Plage {", "if false {"),
    ("saut : courbe verticale ignorée", R + "troncon.rs", "kv >= kv_bosse && kv <= kv_creux", "kv <= kv_creux"),
    ("station : marge du saut", R + "stations.rs", "pub const MARGE_SAUT_STATION: f64 = 140.;", "pub const MARGE_SAUT_STATION: f64 = 130.;"),
    ("station : échéance ignorée", R + "stations.rs", "let urgence = s_debut + l >= echeance;", "let urgence = false;"),
    ("station : distance à la cible", R + "stations.rs", "(debut - cible).abs() / 400.", "(debut - cible).abs() / 500."),
    ("route : jonction en double", R + "mod.rs", "let debut = usize::from(k > k0);", "let debut = 0;"),
    ("route : bord tourné à l'envers", R + "mod.rs", "z: z + (s * d.dx + c * d.dz)", "z: z + (s * d.dx - c * d.dz)"),
    ("fenêtre : libération sans prolongement", R + "fenetre.rs", "if bornes.liberer(&self.route, suivi, plafond, toujours) {", "if bornes.liberer(&self.route, suivi, plafond, toujours) && false {"),
    ("fenêtre : plafond des joueurs dispersés", R + "fenetre.rs", "min(24.,", "min(20.,"),
    ("fenêtre : portique au bord", R + "fenetre.rs", "(self.s_origine + 10.)", "(self.s_origine + 40.)"),
    ("séance : station quittée trop tôt", R + "seance.rs", "fin - maxi < 320.", "fin - maxi < 20."),
    ("séance : monde préparé trop court accepté", R + "seance.rs", "maxi <= o + l - 450.", "maxi <= o + l"),
    ("séance : hystérésis du ciel", R + "seance.rs", "const HYSTERESIS_METEO: f64 = 1200.;", "const HYSTERESIS_METEO: f64 = 0.;"),
    ("pont : tangente du bord ouvert", R + "pont.rs", "tangente(0, place(avant), xyz(1));", "tangente(0, xyz(0), xyz(1));"),
    ("pont : stations prévues trop près", R + "pont.rs", "route.stations_entre(c.s_origine, bout)", "route.stations_entre(c.s_origine, bout - 4000.)"),
    ("pont : nombre entier avec virgule", R + "calcul.rs", "if (k..=21).contains(&n) {", "if (k + 1..=21).contains(&n) {"),
    ("soleil : azimut", R + "mod.rs", '"pacifique" => [20., 55.]', '"pacifique" => [20., 56.]'),
    ("conduite : horloge oubliée", R + "physique.rs", "if vue.horloge == 0. {", "if false {"),
    ("conduite : secours plus tardif", R + "physique.rs", "self.bloque > 3.", "self.bloque > 3.1"),
    ("conduite : lot de triangles", R + "physique.rs", "nappe.sol() {\n            self.triangles_sol", "!nappe.sol() {\n            self.triangles_sol"),
    ("conduite : ligne d'un civil", R + "physique.rs", "v.k.rem_euclid(5) as usize", "(v.k % 5).unsigned_abs() as usize"),
    ("trafic : contact sans hystérésis", T + "mod.rs", "if v.corps { CONTACT + 12. } else { CONTACT }", "CONTACT"),
    ("trafic : temps qui recule", T + "mod.rs", "|| temps < self.prochaine - 0.21", ""),
    ("trafic : demi-tour d'en face", T + "mod.rs", "atan(m, sens * e.pente)", "atan(m, e.pente)"),
    ("trafic : évitement", T + "mod.rs", "max(4., fermeture) * 2.4", "max(4., fermeture) * 2.5"),
    ("trafic : sphère d'un civil en retard", T + "mod.rs", "voir(v.p, 2.55 + marge)", "voir(v.p, 2.55)"),
    ("route : bord additionné dans un autre ordre", R + "mod.rs", "x: x + (c * d.dx - s * d.dz)", "x: x + c * d.dx - s * d.dz"),
    ("fenêtre : dernier joueur réel ignoré", R + "fenetre.rs", "let toujours = dernier.is_some_and(f64::is_finite);", "let toujours = false;"),
    ("séance : anticipation près du bord", R + "seance.rs", "if proche_bord { 1150. }", "if proche_bord { 750. }"),
    ("séance : deux reprises non fondues", R + "seance.rs", "marge < REPRISE_DECOR + 450.", "marge < REPRISE_DECOR"),
    ("pont : largeurs de la jonction", R + "pont.rs", "jonction.filter(|_| i == 0)", "jonction.filter(|_| i == n)"),
    ("conduite : début de route", R + "physique.rs", "j.s < 2. ||", "j.s <= 1.9 ||"),
    ("trafic : marge d'une pose en retard", T + "mod.rs", "let portee = rayon + (temps - v.temps_pose) * 30.;", "let portee = rayon + (temps - v.temps_pose) * 5.;"),
    ("carrosserie : flancs de trop", T + "modele.rs", "flancs || i % 2 == 0", "flancs || i % 2 < 2"),
    ("maths : arc tangente de V8 (système)", R + "calcul.rs", "Maths::Systeme => black_box(x).atan()", "Maths::Systeme => v8::atan(x)"),
]


# Point du client natif, seul type emprunté à un autre module.
POINT = """#[derive(Default, Debug, Clone, Copy)]
pub struct Point {
    pub x: f32, pub y: f32, pub z: f32, pub demi_largeur: f32,
    pub droit_x: f32, pub droit_y: f32, pub droit_z: f32, pub distance: f32,
}
"""


def decor(lot):
    return ["decor"] if lot == "decor" else []


def lancer(*commande, **options):
    return subprocess.run([str(c) for c in commande], check=True, **options)


sortie.mkdir(parents=True, exist_ok=True)
construction = lancer(
    "cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "route_sans_fin",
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
lancer("node", racine / "controles/route-sans-fin-entrees.mjs", sortie / "entrees", 9, 4)
for lot in LOTS:
    entree = sortie / "entrees" / (lot + ".f64")
    lancer("node", racine / "controles/route-sans-fin-ref.js", bitume, entree, sortie / (lot + "-node.f64"), *decor(lot), stdout=subprocess.DEVNULL)
    lancer(jsc, racine / "controles/route-sans-fin-ref.js", "--", bitume, entree, sortie / (lot + "-systeme.f64"), *decor(lot), stdout=subprocess.DEVNULL)

for nom, fichier, avant, _ in FAUTES:
    trouves = (racine / "bitume/src" / fichier).read_text().count(avant)
    assert trouves == 1, f"{nom} : {trouves} fois {avant}"

manquees = []
with tempfile.TemporaryDirectory(prefix="route-sans-fin.") as temporaire:
    copie = pathlib.Path(temporaire)
    (copie / "circuits").symlink_to(racine / "bitume/circuits")
    for nom, fichier, avant, apres in FAUTES:
        if choix and nom not in choix:
            continue
        src = copie / "src"
        if src.exists():
            shutil.rmtree(src)
        for module in MODULES:
            shutil.copytree(racine / "bitume/src" / module, src / module)
        (src / "lib.rs").write_text("".join(f"pub mod {m};\n" for m in MODULES) + "pub mod natif {\n" + POINT + "}\n")
        texte = (src / fichier).read_text()
        assert texte.count(avant) == 1, f"{nom} : {texte.count(avant)} fois {avant}"
        (src / fichier).write_text(texte.replace(avant, apres))
        commun = ["rustc", "--edition", "2024", "-Copt-level=3", "-Ccodegen-units=16", "-Awarnings", f"-Ldependency={dependances}"]
        lancer(*commun, "--crate-type", "rlib", "--crate-name", "bitume", "--extern", f"ferro={ferro}", "-o", copie / "libbitume.rlib", src / "lib.rs")
        lancer(*commun, "--extern", f"bitume={copie / 'libbitume.rlib'}", "-o", copie / "banc", racine / "bitume/examples/route_sans_fin.rs")
        moteur = "systeme" if nom.endswith("(système)") else "node"
        etat = "NON DÉTECTÉE"
        for lot in LOTS:
            # Les carrosseries ne se fabriquent que sous Node.
            if lot == "modeles" and moteur == "systeme":
                continue
            essai = subprocess.run([copie / "banc", moteur, sortie / "entrees" / (lot + ".f64"), copie / "sortie.f64", *decor(lot)], capture_output=True)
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
