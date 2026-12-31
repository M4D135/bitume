"""Assemble et relit les essais locaux depuis les paquets vérifiés sur le T7."""
from pathlib import Path
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

src = Path(__file__).resolve().parents[1]
travail, sortie = map(Path, sys.argv[1:])
win = Path(os.environ["FERRO_RUST_WIN"])
llvm = Path(os.environ["LLVM_MINGW"])
diagnostic = win / "examples/diagnostic.exe"
licences = src / "manettes/LICENCES-Windows.txt"
notice = (src / "manettes/Manettes.txt").read_text().replace("\n", "\r\n").encode("utf-8-sig")
paquets = travail / "livraison"
sortie.mkdir(exist_ok=True, parents=True)


def unique(fichiers):
    f, = fichiers
    return f


def executer(*args):
    return subprocess.check_output(args, text=True)


def controler_pc(f):
    fmt = executer("file", "-b", f)
    imports = executer(llvm / "bin/llvm-objdump", "-p", f)
    if "x86-64" not in fmt or "PE32+" not in fmt:
        raise ValueError(fmt)
    for api in ("XInputGetState", "HidD_GetAttributes", "HidP_GetCaps"):
        if api not in imports:
            raise ValueError(f"{f.name} sans {api}")
    if any(n in imports.lower() for n in ("steam_api", "sdl2.dll", "sdl3.dll", "hidapi.dll")):
        raise ValueError(f"Bibliothèque inattendue dans {f.name}")
    print(f.name, "x64 · XInputGetState · HidD_GetAttributes · HidP_GetCaps")


def windows(archive, candidat, exe, temp):
    with zipfile.ZipFile(archive) as avant, zipfile.ZipFile(candidat, "x", zipfile.ZIP_DEFLATED) as apres:
        nom = unique(n for n in avant.namelist() if Path(n).name.lower() == exe.name.lower()
                     or (exe.name == "offroad-natif.exe" and n == "OFFROAD.exe"))
        base = Path(nom).parent
        for info in avant.infolist():
            contenu = avant.read(info)
            if info.filename.endswith("COMMANDES.md"):
                contenu = contenu.replace(b"Manette XInput", "Manette · repères Xbox".encode())
            if info.filename.endswith("Lisez-moi.txt"):
                contenu = contenu.replace(b"les manettes XInput", b"les manettes physiques")
            apres.writestr(info, contenu)
        apres.write(diagnostic, str(base / "Test-manettes.exe"))
        apres.write(licences, str(base / "LICENCES-manettes.txt"))
        apres.writestr(str(base / "Manettes.txt"), notice)
    with zipfile.ZipFile(candidat) as z:
        if z.testzip() is not None or len(z.namelist()) != len(set(z.namelist())):
            raise ValueError("CRC invalide ou entrée en double")
        for original, chemin in [(exe, nom), (diagnostic, str(base / "Test-manettes.exe"))]:
            f = Path(z.extract(chemin, temp))
            if f.read_bytes() != original.read_bytes():
                raise ValueError(chemin)
            controler_pc(f)


def mac(archive, candidat, exe, temp):
    shutil.copyfile(archive, candidat)
    executer("ditto", "-x", "-k", candidat, temp)
    app = unique(Path(temp).rglob("*.app"))
    f = app / "Contents/MacOS" / ("OFFROAD" if exe.name == "offroad-mac" else exe.name)
    if exe.name == "offroad-mac":
        # L’emballage signe le binaire Cargo avec les ressources de l’app.
        # Refaire la signature sur une copie de contrôle, sans toucher au ZIP.
        copie = Path(temp, "controle", app.name)
        executer("ditto", app, copie)
        cible = copie / "Contents/MacOS/OFFROAD"
        shutil.copyfile(exe, cible)
        executer("codesign", "--force", "--sign", "-", "--timestamp=none", copie)
        exe = cible
    if f.read_bytes() != exe.read_bytes():
        raise ValueError(f.name)
    executer("codesign", "--verify", "--deep", "--strict", app)
    executer("lipo", f, "-verify_arch", "arm64")
    deps = executer("otool", "-L", f)
    if "GameController.framework" not in deps or "IOKit.framework" not in deps or "steam_api" in deps:
        raise ValueError(f.name)
    print(f.name, "arm64 · signature vérifiée · GameController · IOKit")


for titre, binaire_mac, binaire_win in [
    ("BITUME", travail / "bitume-p65/mac/BITUME.app/Contents/MacOS/BITUME", travail / "windows/jeu/BITUME.exe"),
    ("RICOCHEY", travail / "mac/c1/Ricochey.app/Contents/MacOS/Ricochey", travail / "windows/c1/Ricochey.exe"),
    ("OFFROAD", travail / "target/release/offroad-mac", win / "offroad-natif.exe"),
]:
    for plateforme in ("macOS-arm64", "Windows-x64"):
        archive = unique(paquets.glob(f"*/{titre}-*-{plateforme}.zip"))
        nom = f"{titre}-manettes-{plateforme}.zip"
        with tempfile.TemporaryDirectory(dir=travail) as t:
            candidat = Path(t, nom)
            if plateforme.startswith("macOS"):
                mac(archive, candidat, binaire_mac, Path(t, "verification"))
            else:
                windows(archive, candidat, binaire_win, Path(t, "verification"))
            with candidat.open("rb") as f:
                print(hashlib.file_digest(f, "sha256").hexdigest(), nom)
            candidat.replace(sortie / nom)
