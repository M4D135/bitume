"""Fautes volontaires, chacune dans une copie temporaire du code : le banc doit les voir toutes.
Usage, après env.sh et comparer-stands-ia.sh : python3 -I controles/stands-ia-fautes.py DOSSIER [MOTS DES NOMS]"""
import filecmp, os, pathlib, shutil, subprocess, sys

R, D, G, E = "strategie_stands.rs", "strategie_stands/decision.rs", "strategie_stands/guidage.rs", "strategie_stands/etat.rs"
FAUTES = [
    ("jonction cherchée en 19 pas", R, "0..20", "0..19"),
    ("égalité de file départagée à l'envers", R, "<= 0.25 && j < i", "<= 0.25 && j > i"),
    ("garage libre dès 12 m/s", R, "v.abs() < 13.", "v.abs() < 12."),
    ("reprise d'un humain ignorée", R, "(!v.pilotee() || v.reprise)", "!v.pilotee()"),
    ("sortie comptée jusqu'au bout de la voie", R, "if phase == Phase::Sortie {\n            self.garages()[1] + 12.", "if false {\n            self.garages()[1] + 12."),
    ("arrivée pendant l'arrêt oubliée", R, "(v.arrivee_apres_stand || course.partie && !course.drapeau)", "(course.partie && !course.drapeau)"),
    ("approche sans durée maximale", R, "> TEMPS_MAXIMUM", "> 2. * TEMPS_MAXIMUM"),
    ("adhérence lue sans abri", R, "couverts::segment(self.circuit.longueur, self.couverts, s, 0., None).is_some()", "couverts::segment(self.circuit.longueur, self.couverts, s, -20., None).is_some()"),
    ("décision sans rattrapage borné", D, "DECISION * 2.", "DECISION * 3."),
    ("feu soumis au délai", D, "|| !feu && (temps < p.attendre", "|| (temps < p.attendre"),
    ("marge d'essence", D, "* 0.00076 + 0.25", "* 0.00076 + 0.2"),
    ("dernier tour servi", D, "derniers <= 1.", "derniers < 1."),
    ("fin d'une spéciale à la fin du tracé", D, "if c.arrivee.is_nan() {", "if true {"),
    ("monte d'usure préférée à la monte durable", D, "p.pneus = if inadapte {", "p.pneus = if inadapte && !usee {"),
    ("adhérence de décision sans plancher", D, "max(0.25, adherence", "max(0.2, adherence"),
    ("distance au tronçon de freinage", D, "freinage * 0.8", "freinage * 0.81"),
    ("passage d'attente non noté", E, "p.passage_attente = self.max_passages;", ""),
    ("abandon du plan qui garde la file", E, "        p.bloqueur = None;\n        p.prochaine", "        p.prochaine"),
    ("cap sans dérive", G, "emprise(c.maths, e.psi + e.beta)", "emprise(c.maths, e.psi)"),
    ("dérive de l'obstacle prise en compte", G, "m.sin(b.psi).abs()", "m.sin(b.psi + b.beta).abs()"),
    ("fusion sans égard à la vitesse", G, "(oe.v - vue.vitesse) * 3. + 10.", "10."),
    ("fusion fermée après la jonction", G, "stands.detachee && vue.ici >= self.jonction", "false"),
    ("rabattement plus long sur route ouverte", G, "if c.ouvert && !stands.detachee {\n                0.", "if false {\n                0."),
    ("voiture repartie jamais oubliée", G, "|| b.v > 2.", "|| b.v > 200."),
    ("somme de marge regroupée", G, "vue.lat + LONG * m.sin(b.psi).abs() + LARGE * m.cos(b.psi).abs() + 1.", "vue.lat + (LONG * m.sin(b.psi).abs() + LARGE * m.cos(b.psi).abs() + 1.)"),
    ("muret du mauvais côté", G, "if cote > 0. {\n                mini = butee;", "if cote < 0. {\n                mini = butee;"),
    # Le second terme, demi + 0,75 m, ne l'emporte jamais : une voiture en travers mesure 2,68 m au plus.
    ("garde de la bretelle élargie", G, "min(vue.lat + 0.2,", "min(vue.lat + 0.3,"),
    ("avance lente dans un couloir occupé", G, "if avancer && a_la_visee >= largeur", "if avancer"),
    ("recul sans garde arrière", G, "|| arriere < freinage + 2.", ""),
    ("recul jugé sur le couloir réduit", G, "let fixes = [couloir.min, couloir.max];", "let fixes = [couloir.min + 0.1, couloir.max];"),
    ("troisième essai de recul", R, "RECUL_ESSAIS: u32 = 2", "RECUL_ESSAIS: u32 = 3"),
    ("fin de recul avant la marche avant", G, "&& e.rapport != -1", ""),
    ("arc sinus de la bibliothèque du système", "strategie_stands/maths.rs", "v8::asin(x)", "ferro::fmath::asin(x)"),
    ("arc tangente de la bibliothèque du système", "strategie_stands/maths.rs", "v8::atan(x)", "ferro::fmath::atan(x)"),
    ("volant mécanique jusqu'à 4 m/s", G, "vitesse < 5. {", "vitesse < 4. {"),
    ("angle de bretelle sans marge", G, "angle.abs() + 0.12", "angle.abs() + 0.1"),
    ("ligne droite inconnue plus courte", G, "stands.debut - 230.", "stands.debut - 200."),
    ("place d'attente fixe", G, "INTERVALLE * file.devant.max(1) as f64", "INTERVALLE"),
    ("retour de blocage gardé", E, "self.retour_bloque = false;", ""),
    ("frein proportionnel", G, "(vitesse - cible) * 0.45", "(vitesse - cible) * 0.46"),
    # Fautes de la relecture : bornes au dernier bit, signes et ordre des mises à jour.
    ("départ servi à cinq secondes pile", D, "temps < 5.", "temps <= 5."),
    ("décision sautée à l'heure pile", D, "temps < p.prochaine_decision", "temps <= p.prochaine_decision"),
    ("passage suivant non exigé", D, "v.max_passages <= p.passage_attente", "v.max_passages < p.passage_attente"),
    ("usure strictement au-dessus", D, "usure >= USURE", "usure > USURE"),
    ("durée de monte strictement au-dessus", D, "p.duree_candidat >= DUREE_MONTE", "p.duree_candidat > DUREE_MONTE"),
    ("essence à la limite", D, "e.carburant < max(0., avant_prochain)", "e.carburant <= max(0., avant_prochain)"),
    ("fin de spéciale à 1500 m pile", D, "restant < 1500.", "restant <= 1500."),
    ("entrée à 35 m pile", D, "distance < 35.", "distance <= 35."),
    ("portée atteinte pile", D, "distance > portee", "distance >= portee"),
    ("durée de monte remise à zéro au premier conseil oubliée", D, "} else {\n                    0.\n                };", "} else {\n                    duree\n                };"),
    ("motif d'usure avant l'essence", D, "} else if essence {\n            Motif::Carburant\n        } else if usee {\n            Motif::Usure", "} else if usee {\n            Motif::Usure\n        } else if essence {\n            Motif::Carburant"),
    ("approche ouverte après l'entrée", R, "self.depuis_entree(v.etat.s) >= 0.", "self.depuis_entree(v.etat.s) > 0."),
    ("place de file à 25 cm pile", R, "(ox - x).abs() <= 0.25", "(ox - x).abs() < 0.25"),
    ("garage à 2,8 m pile", R, "abs() < 2.8 && ox >= g0", "abs() <= 2.8 && ox >= g0"),
    ("garage fermé à sa borne", R, "ox <= g1 + 6.", "ox < g1 + 6."),
    ("fin de file à sa borne", R, "&& ox <= fin", "&& ox < fin"),
    ("fin du garage à sa borne", R, "(self.depuis_entree(v.etat.s) > self.garages()[1]", "(self.depuis_entree(v.etat.s) >= self.garages()[1]"),
    ("durée d'approche à sa borne", R, "course.temps - p.debut > TEMPS_MAXIMUM", "course.temps - p.debut >= TEMPS_MAXIMUM"),
    ("dégagement un mètre avant le garage", G, "vue.x >= garage0 - 1.", "vue.x > garage0 - 1."),
    ("muret à sa première borne", G, "&& vue.ici >= stands.mur0\n", "&& vue.ici > stands.mur0\n"),
    ("muret à sa dernière borne", G, "&& vue.ici <= stands.mur1\n", "&& vue.ici < stands.mur1\n"),
    ("voiture arrêtée à 0,5 m/s", G, "&& oe.v.abs() < 0.5;", "&& oe.v.abs() <= 0.5;"),
    ("bloqueur à 30 m pile", G, "arretee && ds < 30.", "arretee && ds <= 30."),
    ("contournement à 25 m pile", G, "arretee && ds < 25.", "arretee && ds <= 25."),
    ("fusion à 12 m pile", G, "+ 10.) && ds < 12.", "+ 10.) && ds <= 12."),
    ("rabattement à la fin pile", G, "vue.ici > stands.fin + marge", "vue.ici >= stands.fin + marge"),
    ("cap de sortie à sa borne", G, "e.psi.abs() < 0.12", "e.psi.abs() <= 0.12"),
    ("préparation à 20 m pile", G, "if vue.x < -20.", "if vue.x <= -20."),
    ("côtés égaux du mauvais bord", G, "if oe.d >= e.d {", "if oe.d > e.d {"),
    ("recul à 0,35 m/s", G, "vue.e.v.abs() < 0.35", "vue.e.v.abs() <= 0.35"),
    ("distance de recul à sa borne", G, "parcouru + freinage >= RECUL_DISTANCE", "parcouru + freinage > RECUL_DISTANCE"),
    ("durée de recul à sa borne", G, "temps - p.recul_debut >= RECUL_DUREE", "temps - p.recul_debut > RECUL_DUREE"),
    ("marche arrière à 1 m/s", G, "p.recul == 1 && vitesse < 1.", "p.recul == 1 && vitesse <= 1."),
    ("trafic vu à 160 m pile", G, "ds < 160.", "ds <= 160."),
    ("regard pris après la décision de dégager", G, "4. + 0.25 * vitesse", "8. + 0.45 * vitesse"),
    ("frein appliqué sans la bande morte", G, "vitesse > cible + 0.15", "vitesse > cible"),
]
ici = pathlib.Path(__file__).resolve().parent.parent
dossier = pathlib.Path(sys.argv[1]).resolve()
copie = pathlib.Path(os.environ["TMPDIR"]) / "fautes-stands-ia"
shutil.rmtree(copie, ignore_errors=True)
copie.mkdir()
subprocess.run(["cp", "-Rc", str(ici), str(copie / "rust")], check=True)
src = copie / "rust/bitume/src"
env = dict(os.environ, CARGO_TARGET_DIR=str(copie / "target"))
file_attente = ["lourd"] if shutil.which("lourd") else []

def banc():
    r = subprocess.run(file_attente + ["cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "strategie_stands"], cwd=copie / "rust", env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit("compilation refusée :\n" + r.stderr)
    vues = []
    for moteur in ("node", "systeme"):
        sortie = copie / "sortie"
        r = subprocess.run([copie / "target/release/examples/strategie_stands", moteur, dossier / "cas.f64", sortie], env=env, capture_output=True)
        if r.returncode or not filecmp.cmp(sortie, dossier / f"{moteur}.f64", shallow=False):
            vues.append(moteur)
    return vues

manquees = 0
try:
    if banc():
        sys.exit("la copie sans faute diffère déjà")
    print("copie sans faute : identique", flush=True)
    for nom, fichier, avant, apres in FAUTES:
        if sys.argv[2:] and not any(mot in nom for mot in sys.argv[2:]):
            continue
        texte = (src / fichier).read_text()
        assert texte.count(avant) == 1, (nom, texte.count(avant))
        (src / fichier).write_text(texte.replace(avant, apres))
        vues = banc()
        (src / fichier).write_text(texte)
        manquees += not vues
        print(f"{nom} : {'détectée (' + ', '.join(vues) + ')' if vues else 'NON DÉTECTÉE'}", flush=True)
finally:
    shutil.rmtree(copie, ignore_errors=True)
print(f"{manquees} faute(s) manquée(s)")
sys.exit(manquees > 0)
