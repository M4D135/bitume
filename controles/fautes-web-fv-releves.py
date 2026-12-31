#!/usr/bin/env python3
# Vérifie que comparer-web-fv-releves.sh voit des erreurs : une faute à la fois,
# dans une copie temporaire de releves.rs, puis le fichier d'origine est remis.
# Usage, après env.sh : python3 controles/fautes-web-fv-releves.py
import hashlib, os, pathlib, shutil, subprocess, sys, tempfile

port = pathlib.Path(__file__).resolve().parent.parent
cible = port / "bitume-web/src/ferroview/releves.rs"
comparer = port / "controles/comparer-web-fv-releves.sh"

FAUTES = [
    ("pas de lissage à 10", "(l2 / 9.).ceil()", "(l2 / 10.).ceil()"),
    ("borne -40 exclusive", "if p[0] <= -40. {", "if p[0] < -40. {"),
    ("largeur de composition 1673", "vue.width / 1672.", "vue.width / 1673."),
    ("pente au signe renversé", "(c[2][1] - c[3][1]) / (c[2][0] - c[3][0])", "-(c[2][1] - c[3][1]) / (c[2][0] - c[3][0])"),
    ("étape par défaut 1", '"preparation", "etape", "data-fv-etape", "0"', '"preparation", "etape", "data-fv-etape", "1"'),
    ("pente à une décimale", 'regle.push_str(&format!("--fv-pente:{}deg}}", fixe(a, 2)));', 'regle.push_str(&format!("--fv-pente:{}deg}}", fixe(a, 1)));'),
    ("point relevé déplacé", "[-40.0, 238.0]", "[-40.0, 239.0]"),
    ("feu plus fort", "[420., 111., 120., 1.]", "[420., 111., 120., 2.]"),
    ("onglet déjà devant oublié", '    "#onglet-p-piste",\n    STANDS,', '    "#onglet-p-piste-x",\n    STANDS,'),
    ("coin de b-suivant déplacé", '"#b-suivant",\n                pts(&[[763., 843.]', '"#b-suivant",\n                pts(&[[764., 843.]'),
    ("seuil d\'angle vif à 0,5", "0.25 * l * m", "0.5 * l * m"),
    ("posee et allume échangés", "posee: c.mode == Mode::Vrai,\n                    allume: c.mode == Mode::Allume,", "posee: c.mode == Mode::Allume,\n                    allume: c.mode == Mode::Vrai,"),
    ("solos et duos échangés", '("titre/solo".to_string(), accueil(solos(), true)),\n        ("titre/multi".to_string(), accueil(duos(), true)),', '("titre/solo".to_string(), accueil(duos(), true)),\n        ("titre/multi".to_string(), accueil(solos(), true)),'),
    ("porter sans plancher", "r.x + (p[0] - 40.) * r.e - max_js(0., r.x)", "r.x + (p[0] - 40.) * r.e - r.x"),
    ("test des hôtes retiré", "&& !hotes.iter().any(|x| x.as_deref() == Some(c.choix.as_str()))", "&& true"),
]

def lancer(*args):
    return subprocess.run([str(a) for a in args], cwd=port, env=os.environ, capture_output=True, text=True)

original = cible.read_bytes()
emprise = hashlib.sha256(original).hexdigest()
manquees = 0
try:
    for nom, avant, apres in FAUTES:
        texte = original.decode()
        assert texte.count(avant) == 1, f"{nom} : {texte.count(avant)} endroits"
        with tempfile.TemporaryDirectory() as tmp:
            copie = pathlib.Path(tmp) / "releves.rs"
            copie.write_text(texte.replace(avant, apres))
            cible.write_bytes(copie.read_bytes())
            r = lancer("bash", comparer, os.environ.get("SORTIES", "") + "/web-fv-releves-fautes" if os.environ.get("SORTIES") else "sorties/web-fv-releves-fautes")
            vue = r.returncode != 0
            manquees += not vue
            print(nom, ":", "détectée" if vue else "NON DÉTECTÉE", flush=True)
            if not vue:
                print(r.stdout[-2000:], r.stderr[-2000:], file=sys.stderr)
        cible.write_bytes(original)
    assert hashlib.sha256(cible.read_bytes()).hexdigest() == emprise, "le fichier d'origine n'est pas remis à l'identique"
    r = lancer("bash", comparer)
    assert r.returncode == 0, "le fichier remis à l'identique ne compare plus"
    print("fichier d'origine remis à l'identique, comparaison verte")
    print(len(FAUTES) - manquees, "fautes détectées sur", len(FAUTES))
    if manquees:
        sys.exit(1)
finally:
    cible.write_bytes(original)
