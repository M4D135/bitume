"""Fautes volontaires, chacune dans une copie temporaire du code : le banc doit les voir toutes.
Usage, après env.sh et comparer-salon.sh : python3 -I controles/salon-fautes.py DOSSIER [MOTS DES NOMS]"""
import filecmp, os, pathlib, shutil, subprocess, sys

FAUTES = [
    ("prolongé d'un tiers de seconde au plus", "reseau/paquets.rs", "{ 0.35 }", "{ 0.34 }", "fonctions"),
    ("course des roues sans arrondi simple", "reseau/paquets.rs", "0.14_f32 as f64", "0.14", "fonctions"),
    ("gravité roues au sol", "reseau/paquets.rs", "if p[10] == 0. { 9.81 }", "if p[10] <= 1. { 9.81 }", "fonctions"),
    ("assiette prolongée sans la dérive", "reseau/paquets.rs", ".cap + e.psi + e.beta", ".cap + e.psi", "fonctions"),
    ("queue ambiguë acceptée", "reseau/paquets.rs", ".filter(|_| claire)", ".filter(|_| claire || nombre > 0)", "fonctions"),
    ("ligne de pneus rejouée", "pneus_reseau.rs", "l[2] <= derniere", "l[2] < derniere", "fonctions"),
    ("reprises dans l'ordre des départs", "pneus_reseau.rs", "            reprises.sort_by(f64::total_cmp);\n", "            reprises.rotate_left(0);\n", "fonctions"),
    ("carburant au débranchement", "reseau/stands.rs", "min(st.t / st.duree, DEBRANCHEMENT)", "st.t / st.duree", "fonctions"),
    ("monte de sortie non vérifiée", "reseau/stands.rs", "(if service { avant } else { apres }) != e.pneus.pneus", "avant != e.pneus.pneus", "fonctions"),
    ("choc du moteur oublié", "reseau/stands.rs", "m.choc = choc != 0.;", "m.choc |= choc != 0.;", "textes"),
    ("trajet le plus court, à égalité le plus récent", "reseau/liaison.rs", "if x.0 < meilleur.0", "if x.0 <= meilleur.0", "direct"),
    ("relais après 7 s", "reseau/liaison.rs", "RELAIS_APRES: f64 = 7000.", "RELAIS_APRES: f64 = 7001.", "direct"),
    ("coupure passagère non rejouée", "reseau/liaison.rs", "                self.annuler(Tache::Coupure(id));\n                self.differer", "                self.differer", "direct"),
    ("tampon d'état inclusif", "reseau/liaison.rs", "p.tampon < TAMPON_MAX", "p.tampon <= TAMPON_MAX", "direct"),
    ("onze interrogations rapides", "reseau/liaison.rs", "n < 12", "n < 11", "parties"),
    ("dix-sept échantillons d'horloge", "reseau/liaison.rs", "self.echantillons.len() > 16", "self.echantillons.len() > 17", "parties"),
    ("départ remis à plus tard à chaque avis", "salon.rs", "self.echeance.unwrap_or(r.maintenant + 700.)", "r.maintenant + 700.", "salons"),
    ("nouveaux pneus passés sous silence", "salon.rs", "&& meme && memes", "&& meme", "salons"),
    ("seuil de pluie exclusif", "salon.rs", "a.eau <= 0.3", "a.eau < 0.3", "salons"),
    ("proposition oubliée en quittant", "salon.rs", "(c.session, c.lancement, c.annonce) = (None, None, None);", "(c.session, c.lancement, c.annonce, c.proposition) = (None, None, None, None);", "salons"),
    ("départ sans séance accepté", "salon.rs", "            || seance_valide(cfg.champ(\"seance\")).is_none()\n", "", "salons"),
    ("box réservé deux fois", "salon/seance.rs", "&& numero > b.fermes[id]\n", "&& numero >= b.fermes[id]\n", "salons"),
    ("demande de box répétée trop tôt", "salon/seance.rs", "if !accord && horloge - d.derniere >= 0.75", "if !accord && horloge - d.derniere >= 0.7", "parties"),
    ("lissage des pneus de 0,12 s", "salon/seance.rs", "let f = 1. - exp(-dt / 0.12);", "let f = 1. - exp(-dt / 0.13);", "parties"),
    ("archive de pneus non renvoyée", "salon/seance.rs", "if !self.pneus.reprises.contains(origine) {", "if self.pneus.reprises.contains(origine) {", "salons"),
    ("box gardé par une machine partie", "salon/seance.rs", "b.reserve.is_some_and(|r| r.machine == machine)", "b.reserve.is_some_and(|r| r.machine != machine)", "parties"),
    ("arrivée sans autorité", "salon/seance.rs", "&& self.pneus.autorites.get(id) == Some(&de)\n", "", "salons"),
    ("essais du Mac jamais remis à zéro", "salon/hote.rs", "(self.etat.reconnexion, self.essais) = (0, 0);", "self.etat.reconnexion = 0;", "hote-limites"),
    ("volume compté en octets UTF-8", "salon/hote.rs", "2 * texte.unites().len()", "2 * t.len()", "hote-limites"),
    ("limite de 15 s inclusive", "salon/hote.rs", "        let limite = *self.limite.get_or_insert(t + DELAI);\n        let perdu = self.canal.as_ref().is_none_or(|c| c.perdu);\n        if perdu || (self.etat.code.is_empty() && t > limite)", "        let limite = *self.limite.get_or_insert(t + DELAI);\n        let perdu = self.canal.as_ref().is_none_or(|c| c.perdu);\n        if perdu || (self.etat.code.is_empty() && t >= limite)", "hote-limites"),
    ("message vide admis sous Windows", "salon/hote.rs", "taille == 0 || taille > MESSAGE_MAX", "taille > MESSAGE_MAX", "hote-limites:windows"),
    ("heure illisible acceptée sous Windows", "salon/hote.rs", "self.salon.retard(course).ok_or(Exception)?", "self.salon.retard(course).unwrap_or(0)", "hote-limites:windows"),
    ("reprise pendant le départ", "salon/hote.rs", "&& !e.depart ", "", "hote-hasard"),
    ("box fermé au dernier numéro reçu", "salon/seance.rs", "b.fermes[id] = max(b.fermes[id], numero);", "b.fermes[id] = numero;", "salons"),
    ("état de même date ignoré", "salon/seance.rs", "is_none_or(|r| p.t >= r.t)", "is_none_or(|r| p.t > r.t)", "alterees"),
    ("écart latéral corrigé jusqu'à 5 m", "salon/seance.rs", "dd.abs() < 4.", "dd.abs() < 5.", "alterees"),
    ("conflit signalé hors reprise", "pneus_reseau.rs", "Err(regression) if regression && epoch == 1", "Err(regression) if regression", "fonctions"),
    ("grille à deux pour confirmer", "salon.rs", "if r.membres.len() < 2 {", "if r.membres.len() < 3 {", "salons"),
    ("premier choix de pneus tu", "salon.rs", "let memes = pneus.is_some() && pneus == ancien;", "let memes = pneus.is_some() && (ancien.is_none() || pneus == ancien);", "textes"),
    ("pluie d'un état vide sous Windows", "salon/hote.rs", "if self.mac() { 1. } else { 0. }", "1.", "hote-limites:windows"),
]
ici = pathlib.Path(__file__).resolve().parent.parent
dossier = pathlib.Path(sys.argv[1]).resolve()
revision = (dossier / "revision.txt").read_text()
copie = pathlib.Path(os.environ["TMPDIR"]) / "fautes-salon"
shutil.rmtree(copie, ignore_errors=True)
copie.mkdir()
subprocess.run(["cp", "-Rc", str(ici), str(copie / "rust")], check=True)
src = copie / "rust/bitume/src"
env = dict(os.environ, CARGO_TARGET_DIR=str(copie / "target"))
file_attente = ["lourd"] if shutil.which("lourd") else []

def banc(flux):
    r = subprocess.run(file_attente + ["cargo", "build", "-q", "--release", "--locked", "-p", "bitume", "--example", "salon"], cwd=copie / "rust", env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit("compilation refusée :\n" + r.stderr)
    identique = True
    for f in flux:
        f, _, client = f.partition(":")
        mode = client or ("mac" if f.startswith("hote") else "reseau")
        # Les limites ne dépendent pas des fonctions mathématiques : la variante de base suffit aussi pour Windows.
        reference = dossier / f"{f}.{'jsc' if mode == 'reseau' else mode}"
        sortie = copie / "sortie"
        r = subprocess.run([copie / "target/release/examples/salon", mode, revision, dossier / f"{f}.ops", sortie], env=env, capture_output=True)
        identique &= r.returncode == 0 and filecmp.cmp(sortie, reference, shallow=False)
    return identique

manquees = 0
try:
    if not banc(sorted({f[4] for f in FAUTES})):
        sys.exit("la copie sans faute diffère déjà")
    print("copie sans faute : identique", flush=True)
    for nom, fichier, avant, apres, flux in FAUTES:
        if sys.argv[2:] and not any(mot in nom for mot in sys.argv[2:]):
            continue
        texte = (src / fichier).read_text()
        assert texte.count(avant) == 1, (nom, texte.count(avant))
        (src / fichier).write_text(texte.replace(avant, apres))
        vue = not banc([flux])
        (src / fichier).write_text(texte)
        manquees += not vue
        print(f"{nom} : {'détectée' if vue else 'NON DÉTECTÉE'}", flush=True)
finally:
    shutil.rmtree(copie, ignore_errors=True)
print(f"{manquees} faute(s) manquée(s)")
sys.exit(manquees > 0)
