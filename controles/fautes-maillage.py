"""Fautes volontaires dans l'allègement des voitures : le banc doit les voir.

À lancer après comparer-maillage.sh, qui laisse les cas et le témoin « mac » :
  lourd python3 controles/fautes-maillage.py [nom...]
Chaque faute est posée sur une copie du module, compilée seule. Les lots courts
passent d'abord ; LOTS="civiles noeuds" s'en tient à eux. Avec PAR_ETAPE=1, le
script se lance sans « lourd » et ne prend la file que pour compiler.
"""
import filecmp
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

PORT = pathlib.Path(__file__).resolve().parent.parent
BANC = pathlib.Path(os.environ["SORTIES"]) / "maillage"
LOTS = os.environ.get("LOTS", "civiles noeuds relecture degeneres").split()
FAUTES = [
    ("arrondi au pair", "calcul.rs", "v.round() as i64", "v.round_ties_even() as i64"),
    ("arête ac de proche", "calcul.rs", "[1. - w, 0., w]", "[1. - w, w, 0.]"),
    ("proche en simple", "calcul.rs", "let vc = d1 * d4 - d3 * d2;", "let vc = f64::from((d1 * d4) as f32 - (d3 * d2) as f32);"),
    ("produit fondu", "calcul.rs", "a.x * b.x + a.y * b.y + a.z * b.z", "a.z.mul_add(b.z, a.x * b.x + a.y * b.y)"),
    ("matière brillante", "calcul.rs", "(15.8..17.4)", "(15.9..17.4)"),
    ("opacité des coutures", "calcul.rs", "&& self.opacite() == b.opacite()", ""),
    ("groupe des nœuds", "pieces.rs", "let lieu = (x, y, z, s.groupe.to_bits());", "let lieu = (x, y, z, 0);"),
    ("union des pièces", "pieces.rs", "for autre in [n[1], n[2]]", "for autre in [n[1], n[1]]"),
    ("demi-diagonale", "pieces.rs", "+ 1e-6;", "- 1e-3;"),
    ("jeu à 45°", "pieces.rs", "longueur(n) * 0.7", "longueur(n) * 0.9"),
    ("même pièce", "pieces.rs", "f.piece == piece || ", ""),
    ("file à égalité", "tas.rs", "if self.0[parent] > e {", "if self.0[parent].0 > e.0 {"),
    ("feuille du tas", "tas.rs", "fils + 1 < n && self.0[fils] > self.0[fils + 1]", "fils + 1 < n && false"),
    ("semis partagé", "pli.rs", "if tri[k] > tri[l]", "if tri[k] < tri[l]"),
    ("feux stop", "pli.rs", "entier(s.groupe) == 7", "entier(s.groupe) == 8"),
    ("épaule des pneus", "pli.rs", "s.matiere == 7.25 && ", "s.matiere == 7.5 && "),
    ("lisière", "pli.rs", "prod(faces[i], faces[j]) >= 0.", "prod(faces[i], faces[j]) > 0.5"),
    ("voisin commun", "pli.rs", "self.marque[n as usize] == interdit", "false"),
    ("normale de couture", "pli.rs", "> 0.9995", "> 0.99"),
    ("retournement", "pli.rs", "< 0.5 * la * lb", "< 0.4 * la * lb"),
    ("teinte", "pli.rs", "> 0.004", "> 0.006"),
    ("abri", "pli.rs", "0.08 + 10. * self.permis", "0.08 + 9. * self.permis"),
    ("départage", "pli.rs", "* 1e-3;", "* 1.1e-3;"),
    ("miettes", "pli.rs", "diagonale < 0.5 * self.permis", "diagonale < 0.6 * self.permis"),
    ("surface gardée", "pli.rs", "< 0.9 * self.pieces[piece].debut", "< 0.8 * self.pieces[piece].debut"),
    ("rive déjà prise", "pli.rs", "self.rives.insert(arete(v, autre), pris);", "self.rives.insert(arete(v, autre), 0.);"),
    ("écart annoncé", "pli.rs", "self.atteint = max(self.atteint, pire);", "self.atteint = pire;"),
    ("pièce disparue", "pli.rs", "self.disparue = max(self.disparue, diagonale);", ""),
    ("dernier rang d'une case", "pieces.rs", "..=rang(max(max(a, b), c))", "..rang(max(max(a, b), c))"),
    ("moitié des matières brillantes", "pli.rs", "0.75 + 0.25 * self.cosinus", "0.5 + 0.5 * self.cosinus"),
    ("rives cumulées", "pli.rs", "+ max(deja(v), deja(autre))", "+ min(deja(v), deja(autre))"),
    ("surface rendue", "pli.rs", "self.pieces[piece].reste += delta;", ""),
    ("semis borné", "pli.rs", ".min(16)", ".min(15)"),
    ("premier voisin réévalué", "pli.rs", "for &n in &touches {", "for &n in touches.iter().skip(1) {"),
    ("témoins des triangles morts", "pli.rs", "concernes.extend_from_slice(&self.attaches[t as usize]);", "if !self.morts.contains(&t) { concernes.extend_from_slice(&self.attaches[t as usize]); }"),
    ("sens de la marge", "pli.rs", "min(lu, max(1e-5, ", "max(lu, max(1e-5, "),
]


def executer(dossier, *commande):
    subprocess.run(commande, cwd=dossier, check=True, stderr=subprocess.DEVNULL)


def differe(dossier):
    rustc = ["lourd"] * ("PAR_ETAPE" in os.environ) + ["rustc", "--edition", "2024", "-C", "opt-level=3"]
    executer(dossier, *rustc, "--crate-type", "rlib", "--crate-name", "bitume", "racine.rs")
    executer(dossier, *rustc, "-L", ".", "--extern", "bitume=libbitume.rlib", "banc.rs", "-o", "banc")
    for lot in LOTS:
        reference = BANC / f"{lot}-reference.flux"
        try:
            subprocess.run(["./banc", BANC / f"{lot}.cas", "flux"], cwd=dossier, check=True,
                           stderr=subprocess.DEVNULL, timeout=120)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            return True
        if not filecmp.cmp(dossier / "flux", reference, shallow=False):
            return True
    return False


def essai(faute=None):
    with tempfile.TemporaryDirectory() as t:
        dossier = pathlib.Path(t)
        source = PORT / "bitume/src"
        shutil.copytree(source / "maillage", dossier / "maillage")
        shutil.copy(source / "maillage.rs", dossier)
        shutil.copy(PORT / "bitume/examples/maillage.rs", dossier / "banc.rs")
        (dossier / "racine.rs").write_text("pub mod maillage;\n")
        if faute:
            _, fichier, avant, apres = faute
            cible = dossier / "maillage" / fichier
            texte = cible.read_text()
            if texte.count(avant) != 1:
                sys.exit(f"Faute à revoir : {faute[0]}, {texte.count(avant)} endroits")
            cible.write_text(texte.replace(avant, apres))
        return differe(dossier)


for lot in LOTS:
    executer(PORT, "node", "controles/maillage-cas.mjs", BANC.parent / "export", BANC / f"{lot}.cas", lot)
    executer(BANC, BANC / "mac", BANC / f"{lot}.cas", BANC / f"{lot}-reference.flux")
if essai():
    sys.exit("La copie sans faute diffère du témoin")
print("sans faute : identique", flush=True)
manquees = 0
for faute in FAUTES:
    if sys.argv[1:] and faute[0] not in sys.argv[1:]:
        continue
    vue = essai(faute)
    manquees += not vue
    print(f"{faute[0]} : {'détectée' if vue else 'NON DÉTECTÉE'}", flush=True)
sys.exit(manquees > 0)
