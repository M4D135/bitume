"""Chronométrer Grand Huit avec le GPU natif : python3 tools/qualification/chronometrer-grand-huit.py HTML SORTIE LIBELLE.

Avec --temoin HTML, les versions alternent par paires et l’ordre de chaque paire est inversé
lors de sa répétition. Les quatre passages de chaque HTML durent chacun 12 s après 3 s de chauffe. Un fichier conserve toutes les
observations de chaque passage, avec les échecs. --retro oui ou non limite la série à ce mode. CHROME permet de choisir le navigateur.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

DEPOT = Path(__file__).resolve().parents[2]


def chronometrer(html, sortie, libelle, temoin=None, filtre_retro=None):
    sortie.mkdir(parents=True, exist_ok=True)
    programme = [(html, retro) for retro in ("non", "oui", "oui", "non")]
    if temoin:
        programme = [(version, retro) for retro, ordre in [("non", (temoin, html)), ("oui", (temoin, html)),
                                                          ("non", (html, temoin)), ("oui", (html, temoin))]
                     for version in ordre]
    if filtre_retro is not None:
        programme = [(version, retro) for version, retro in programme if retro == filtre_retro]
    empreintes = {page: hashlib.sha256(page.read_bytes()).hexdigest() for page in {version for version, _ in programme}}
    lignes = []
    for numero, (page, retro) in enumerate(programme, 1):
        empreinte = empreintes[page]
        rapport = sortie / f"{libelle}-chrono-{numero}-{retro}.json"
        cas = {"circuit": "grand-huit", "voiture": "f1", "meteo": "soleil", "saison": "ete",
               "qualite": "high", "depart": 160, "chauffe": 3, "duree": 12, "retro": retro}
        commande = ["node", str(DEPOT / "tools/banc-navigateur.mjs"), "--url", page.as_uri() + "?moteur=webgpu",
                    "--mode", "regularite", "--angle", "native", "--fenetre", "non", "--taille", "1280,800",
                    "--serie", json.dumps([cas]), "--attendre", "90000", "--sortie", str(rapport)]
        print(f"Passage {numero}/{len(programme)}, {page.name}, rétroviseurs {retro}", flush=True)
        retour = subprocess.run(commande, cwd=DEPOT, stdout=subprocess.DEVNULL).returncode
        if not rapport.exists():
            raise SystemExit(f"Le navigateur n’a pas produit {rapport.name} (code {retour}).")
        x = json.loads(rapport.read_text())
        x["htmlSHA256"] = empreinte
        x["url"] = page.name + "?moteur=webgpu"
        rapport.write_text(json.dumps(x, ensure_ascii=False, indent=2) + "\n")
        env = x.get("environnement") or {}
        if retour or x.get("fatal") or x["erreurs"] or env.get("logiciel") is not False or not env.get("visible"):
            raise SystemExit(f"Le passage a échoué. Son rapport est conservé dans {rapport}.")
        a = x["regularite"][0]
        if (env["backend"] != "webgpu" or not a["gpuPrincipal"] or a["reglages"]["retro"] != retro
                or bool(a["vuesDepuisChauffe"]["retro"]["images"]) != (retro == "oui")):
            raise SystemExit(f"Un contrôle GPU/rétroviseur a échoué. Détails dans {rapport}.")
        lignes.append({"fichier": rapport.name, "html": page.name, "sha256": empreinte, "version": env["version"], "gpu": env["gpu"], "retro": retro,
                       "intervalleMs": a["principal"], "cpuBoucleMs": a["cpuBoucle"], "gpuPrincipalMs": a["gpuPrincipal"],
                       "requetesGpuPerdues": a["requetesGpuPerdues"], "retrosRendus": a["vuesDepuisChauffe"]["retro"]["images"]})
    synthese = {"html": html.name, "sha256": empreintes[html], "conditions": a["reglages"], "fenetre": env["fenetre"],
                "navigateur": env["navigateur"], "passages": lignes, "limites":
                "GPU principal mesuré par timestamps. L’intervalle entre images et la boucle CPU comprennent les rétros. "
                "Série courte sur document visible ; les pointes dépendent aussi de la charge du poste."}
    (sortie / f"{libelle}-chronometrage.json").write_text(json.dumps(synthese, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    parser.add_argument("sortie", type=Path)
    parser.add_argument("libelle", help="Préfixe de fichier, par exemple v404.")
    parser.add_argument("--temoin", type=Path, help="Fichier HTML témoin pour huit mesures entrelacées.")
    parser.add_argument("--retro", choices=("oui", "non"), help="Sélectionner un seul mode de rétroviseurs.")
    args = parser.parse_args()
    chronometrer(args.html.resolve(), args.sortie.resolve(), args.libelle,
                 args.temoin.resolve() if args.temoin else None, args.retro)
