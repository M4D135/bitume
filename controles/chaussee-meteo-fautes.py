"""Fautes volontaires, chacune dans une copie temporaire du code : le banc doit les voir toutes.
Usage, après env.sh et comparer-chaussee-meteo.sh : python3 -I controles/chaussee-meteo-fautes.py DOSSIER [MOTS DES NOMS]"""
import filecmp, os, pathlib, shutil, subprocess, sys

FAUTES = [
    ("angle de ferro::dynamics", "chaussee/piste.rs", "a[3] + angle(", "a[3] + ferro::dynamics::angle(", "chaussee"),
    ("bout de piste ouverte avancé d'un pas", "chaussee/piste.rs", "} else if s > c.longueur {\n            c.longueur\n", "} else if s > c.longueur - c.pas {\n            c.longueur - c.pas\n", "chaussee"),
    ("éviction de la cellule la plus récente", "chaussee/cellules.rs", "self.file.pop_front()", "self.file.pop_back()", "chaussee"),
    ("fenêtre qui recule gardée", "chaussee.rs", "&& f.k0 >= a.k0", "", "chaussee"),
    ("poids de grêle de cellules absentes", "chaussee/cellules.rs", "            if let Some(epaisseur) = lire(cx + dx, cz + dz) {\n                total += w * epaisseur;\n                poids += w;\n            }", "            total += w * lire(cx + dx, cz + dz).unwrap_or(0.);\n            poids += w;", "chaussee"),
    ("vibreur gauche et droit échangés", "chaussee/piste.rs", "cote < 0. { 1 } else { 2 }", "cote < 0. { 2 } else { 1 }", "chaussee"),
    ("voisine d'une extrémité ouverte", "chaussee/ruban.rs", "0 if c.ouvert => i,", "0 if c.ouvert => n - 1,", "chaussee"),
    ("neige mesurée ignorée", "chaussee.rs", "if m.reel { m.neige }", "if m.reel { profil.neige }", "chaussee"),
    ("séchage sous la neige", "meteo.rs", "let seche = if !liquide {\n            1.", "let seche = if !liquide {\n            0.", "meteo"),
    ("reliquat de phase perdu", "meteo.rs", "            reste -= pas;\n", "            reste = if pas < reste { 0. } else { reste - pas };\n", "meteo"),
    ("cible du relief oubliée", "meteo.rs", "self.cible.unwrap_or(self.phase.suivante())", "self.phase.suivante()", "meteo"),
    ("éclair daté du pas et non du coup", "meteo.rs", "self.prochain_eclair = frappe + 2.8", "self.prochain_eclair = self.t + 2.8", "meteo"),
    ("renfort du vent hors dérive", "meteo/vent.rs", "&mut v.derive_x, &mut v.derive_z]", "&mut v.derive_x]", "meteo"),
    ("tirage d'automne dans un autre ordre", "meteo/depart.rs", "            let force = 0.55 + 0.45 * tirage.tirer();\n            let vent = 0.6 + 0.5 * tirage.tirer();\n", "            let vent = 0.6 + 0.5 * tirage.tirer();\n            let force = 0.55 + 0.45 * tirage.tirer();\n", "meteo"),
    ("portail de tunnel moins haut", "meteo/abri.rs", "15.25", "15.2", "meteo"),
    ("saison non inversée au sud", "conditions/horloge.rs", "latitude < 0. { 6 }", "latitude < 0. { 0 }", "conditions"),
    ("mémoire des heures supprimée", "conditions/horloge.rs", "&& self.0[i].1 == minute\n", "&& self.0[i].1 == minute && false\n", "conditions"),
    ("journées bissextiles comptées sur 365", "conditions/horloge.rs", "let longueur = (fin - debut) / JOUR;", "let longueur = ((fin - debut) / JOUR).min(365.);", "conditions"),
    ("attente de 30 s inclusive", "conditions.rs", "maintenant - quand < duree", "maintenant - quand <= duree", "conditions"),
    ("lieu perdu quand la météo échoue", "conditions.rs", "                lieu.insert(l)\n", "                Box::leak(Box::new(l))\n", "conditions"),
    ("second tirage oublié", "conditions.rs", "if meteo_mode == Mode::Aleatoire {\n                // Second", "if meteo_mode == Mode::Aleatoire && lieu.is_some() {\n                // Second", "conditions"),
    ("ville coupée à 80 caractères et non unités", "conditions/reponses.rs", "unites += c.len_utf16();", "unites += 1;", "conditions"),
    ("neuvième fuseau gardé en mémoire", "conditions/horloge.rs", "self.0.len() >= 8", "self.0.len() >= 9", "conditions"),
    ("dix-septième journée lue", "conditions/horloge.rs", "take(16)", "take(17)", "conditions"),
    ("blancs d'Unicode et non de JavaScript", "conditions/reponses.rs", "nombre(t.trim_matches(blanc))", "nombre(t.trim())", "conditions"),
    ("premier éclair sans horaire", "meteo.rs", "&& self.prochain_eclair > 0.\n", "", "meteo"),
    ("vent choisi borné plus haut", "meteo/vent.rs", "borner(choisi, 0., 40.)", "borner(choisi, 0., 41.)", "meteo"),
    ("débord de toit d'un décimètre ignoré", "meteo/abri.rs", "distance > 0.01", "distance > 0.1", "meteo"),
    ("bord du ruban prolongé", "chaussee/ruban.rs", "self.largeur_bord, 0., 1.)", "self.largeur_bord, 0., 2.)", "chaussee"),
    ("une cellule de trop", "chaussee/cellules.rs", ">= MAX_CELLULES\n", "> MAX_CELLULES\n", "chaussee"),
]
ici = pathlib.Path(__file__).resolve().parent.parent
dossier = pathlib.Path(sys.argv[1]).resolve()
copie = pathlib.Path(os.environ["TMPDIR"]) / "fautes-chaussee-meteo"
shutil.rmtree(copie, ignore_errors=True)
copie.mkdir()
subprocess.run(["cp", "-Rc", str(ici), str(copie / "rust")], check=True)
src = copie / "rust/bitume/src"
env = dict(os.environ, CARGO_TARGET_DIR=str(copie / "target"), TZ="Europe/Paris")
file_attente = ["lourd"] if shutil.which("lourd") else []

def banc(parties):
    r = subprocess.run(file_attente + ["cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "chaussee_meteo"], cwd=copie / "rust", env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit("compilation refusée :\n" + r.stderr)
    identique = True
    for partie, reference in parties:
        sortie = copie / "sortie"
        r = subprocess.run([copie / "target/release/examples/chaussee_meteo", dossier, partie, sortie], env=env, capture_output=True)
        identique &= r.returncode == 0 and filecmp.cmp(sortie, dossier / f"{reference}.jsc", shallow=False)
    return identique

NOMS = {"chaussee": "chaussee", "meteo": "meteo", "conditions": "conditions-Europe-Paris"}
manquees = 0
try:
    if not banc(NOMS.items()):
        sys.exit("la copie sans faute diffère déjà")
    print("copie sans faute : identique", flush=True)
    for nom, fichier, avant, apres, partie in FAUTES:
        if sys.argv[2:] and not any(mot in nom for mot in sys.argv[2:]):
            continue
        texte = (src / fichier).read_text()
        assert texte.count(avant) == 1, (nom, texte.count(avant))
        (src / fichier).write_text(texte.replace(avant, apres))
        vue = not banc([(partie, NOMS[partie])])
        (src / fichier).write_text(texte)
        manquees += not vue
        print(f"{nom} : {'détectée' if vue else 'NON DÉTECTÉE'}", flush=True)
finally:
    shutil.rmtree(copie, ignore_errors=True)
print(f"{manquees} faute(s) manquée(s)")
sys.exit(manquees > 0)
