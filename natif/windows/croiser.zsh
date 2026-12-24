#!/bin/zsh
# Compile BITUME Windows x64 depuis macOS avec LLVM-MinGW.
#
#   natif/windows/croiser.zsh [--export <Resources du build Mac>] [--node] [--tests] [dossier]
#
# Produit <dossier>/jeu (BITUME.exe, COMMANDES.md et Ressources), <dossier>/shaders.exe,
# <dossier>/Piste.hlsl et, avec --tests, les programmes <dossier>/test-*.exe.
# Dossier par défaut : ~/Library/Caches/BITUME/windows, réutilisé d'une fois
# sur l'autre.
#
# Deux étapes restent à faire sous Windows, dans <dossier> recopié sur le PC :
#   shaders.exe Piste.hlsl jeu\CSO  (d3dcompiler ne tourne pas sur le Mac)
#   test-*.exe                      (essais qui demandent Windows)
#
# --export reprend les ressources compressées d'un build Mac
# (BITUME.app/Contents/Resources) au lieu de relancer les exporteurs.
# --node ajoute node.exe au paquet : le jeu s'en sert alors à la place du
# WebView2 du système pour le moteur de simulation.
# BITUME_LLVM et BITUME_WEBVIEW2 désignent un compilateur et un SDK déjà
# extraits ; sinon ils sont pris une fois, empreinte vérifiée, dans
# <dossier>/outils.
set -eu
ici=${0:A:h}
dossier=~/Library/Caches/BITUME/windows
ressourcesMac="" avecNode=0 tests=0
while (( $# )); do
  case $1 in
    --export) ressourcesMac=${2:A}; shift 2 ;;
    --node) avecNode=1; shift ;;
    --tests) tests=1; shift ;;
    -*) print -u2 "Option inconnue : $1"; exit 2 ;;
    *) dossier=${1:A}; shift ;;
  esac
done
outils=$dossier/outils
jeu=$dossier/jeu
mkdir -p "$outils" "$jeu/Ressources"

prendre() {  # nom adresse sha256
  local cible=$outils/$1
  if [[ ! -f $cible ]]; then
    print "Téléchargement de $1"
    curl -fsSL --retry 2 "$2" -o "$cible.part"
    mv "$cible.part" "$cible"
  fi
  print "$3  $cible" | shasum -a 256 -c - >/dev/null || { print -u2 "Empreinte SHA-256 incorrecte : $cible"; exit 1; }
}

llvm=${BITUME_LLVM:-$outils/llvm}
cxx=$llvm/bin/x86_64-w64-mingw32-clang++
if [[ ! -x $cxx ]]; then
  prendre llvm-mingw-20261215-ucrt-macos-universal.tar.xz \
    https://github.com/mstorsjo/llvm-mingw/releases/download/20261215/llvm-mingw-20261215-ucrt-macos-universal.tar.xz \
    b4351e7d29b9b0a706802a29e9006b0c617e06608d8d781d521d463c783bf46c
  mkdir -p "$llvm"
  tar xf "$outils/llvm-mingw-20261215-ucrt-macos-universal.tar.xz" -C "$llvm" --strip-components=1
fi
sdk=${BITUME_WEBVIEW2:-$outils/webview2}
if [[ ! -f $sdk/build/native/include/WebView2.h ]]; then
  prendre microsoft.web.webview2.1.0.4402.50.nupkg \
    https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4402.50/microsoft.web.webview2.1.0.4402.50.nupkg \
    ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b
  mkdir -p "$sdk"
  unzip -q -o "$outils/microsoft.web.webview2.1.0.4402.50.nupkg" \
    build/native/include/WebView2.h build/native/x64/WebView2Loader.dll LICENSE.txt -d "$sdk"
fi

compilation=(-std=c++20 -DWIN32_LEAN_AND_MEAN -D_WIN32_WINNT=0x0A00 -DUNICODE -D_UNICODE -DNOMINMAX
         -I. -I../macos "-I$dossier" "-I$sdk/build/native/include" -O2 -municode -static)
bibliotheques=(-ld3d11 -ldxgi -ld2d1 -ldwrite -lwindowscodecs -lole32 -lwinmm -lxinput1_4 -lshell32 -lgdi32 -ldwmapi -luuid -lwinhttp)

cd "$ici"
node partage.cjs "$dossier"
node shaders/generer.cjs "$dossier/Piste.hlsl"
node tests/shaders.cjs
"$cxx" $compilation tests/shaders.cpp -o "$dossier/shaders.exe" -ld3dcompiler

if [[ -n $ressourcesMac ]]; then
  node ressources.cjs "$jeu/Ressources" "$ressourcesMac"
else
  node ressources.cjs "$jeu/Ressources"
fi
cp COMMANDES.md "$jeu/"
cp "$sdk/build/native/x64/WebView2Loader.dll" "$jeu/Ressources/"
cp "$sdk/LICENSE.txt" "$jeu/Ressources/LICENSE-WebView2.txt"
# BITUME.exe contient le runtime MinGW-w64, lié en statique.
cp "$llvm/x86_64-w64-mingw32/share/mingw32/COPYING.MinGW-w64-runtime.txt" "$jeu/Ressources/LICENSE-MinGW-w64.txt"
if (( avecNode )); then
  prendre node-v24.18.0-x64.exe https://nodejs.org/dist/v24.18.0/win-x64/node.exe \
    9a4eb5f1c29c6a2e93852ead46b999e284a6a5ca8bab4d4e241d587d025a52de
  prendre LICENSE-Node.txt https://raw.githubusercontent.com/nodejs/node/v24.18.0/LICENSE \
    148eacf7863ef4329224a29398623077200a27194aa075569faf4a0a85566ca5
  cp "$outils/node-v24.18.0-x64.exe" "$jeu/Ressources/node.exe"
  cp "$outils/LICENSE-Node.txt" "$jeu/Ressources/"
else
  rm -f "$jeu/Ressources/node.exe" "$jeu/Ressources/LICENSE-Node.txt"
fi

rcbin=""
for c in "$llvm/bin/llvm-rc" "$llvm/bin/x86_64-w64-mingw32-windres" /opt/homebrew/opt/llvm/bin/llvm-rc; do
  [[ -x "$c" ]] && rcbin="$c" && break
done
ressource=()
if [[ -n "$rcbin" ]]; then
  "$rcbin" --target=x86_64-w64-mingw32 -I "$ici" "$ici/BITUME.rc" -fo "$outils/BITUME.res" 2>/dev/null && ressource=("$outils/BITUME.res") || true
fi
"$cxx" $compilation -mwindows BITUME.cpp ${ressource[@]+"${ressource[@]}"} -o "$jeu/BITUME.exe" $bibliotheques

if (( tests )); then
  # Essais du protocole et de la simulation, sur le Mac, avec les ressources du paquet.
  node tests/physique.cjs "$jeu/Ressources"
  node tests/physique-salon.cjs "$jeu/Ressources"
  node tests/physique-relais.cjs "$jeu/Ressources"
  # Mêmes programmes hors ligne sous macOS et Windows : ils tournent ici.
  hote=(-std=c++20 -O2 -Wall -Wextra -Werror -I. -I../macos -I../macos/tests)
  xcrun clang++ $hote tests/maillage.cpp -o "$dossier/maillage"
  "$dossier/maillage" "$jeu/Ressources/voiture.modele" "$jeu/Ressources/compacte.modele" "$jeu/Ressources/break.modele"
  xcrun clang++ $hote tests/cadencement.cpp -o "$dossier/cadencement"
  "$dossier/cadencement"
  xcrun clang++ $hote tests/hauteur.cpp -framework AudioToolbox -o "$dossier/hauteur"
  "$dossier/hauteur"
  for nom in archive remplacement; do
    xcrun clang++ $hote tests/$nom.cpp -o "$dossier/$nom"
    (cd "$dossier" && "./$nom")
  done
  xcrun clang++ $hote ../macos/tests/miseajour.cpp -o "$dossier/miseajour"
  "$dossier/miseajour"
  xcrun clang++ $hote ../macos/tests/gerbes.cpp -o "$dossier/gerbes"
  "$dossier/gerbes"
  xcrun clang++ $hote ../macos/tests/feuilles.cpp -o "$dossier/feuilles"
  "$dossier/feuilles"
  xcrun clang++ $hote ../macos/tests/feux.cpp -o "$dossier/feux"
  "$dossier/feux"
  xcrun clang++ $hote ../macos/tests/presence.cpp -o "$dossier/presence"
  "$dossier/presence"
  xcrun clang++ $hote ../macos/tests/manette-commune.cpp -o "$dossier/manette-commune"
  "$dossier/manette-commune"
  # Essais à lancer sous Windows. Seuls physique et boucle ont un wmain.
  console=(${compilation:#-municode})
  "$cxx" $compilation tests/physique.cpp -o "$dossier/test-physique.exe" -lole32 -lshell32 -luuid
  "$cxx" $compilation tests/boucle.cpp -o "$dossier/test-boucle.exe" -lole32 -lwinmm -luuid
  "$cxx" $console tests/moteur.cpp -o "$dossier/test-moteur.exe" -lole32 -lshell32 -luuid -lwinmm
  for nom in interface physique-chrono hauteur typographie maillage cadencement archive remplacement; do
    "$cxx" $console tests/$nom.cpp -o "$dossier/test-$nom.exe" -ld2d1 -ldwrite -lole32 -lwinmm -luuid
  done
  "$cxx" $console ../macos/tests/miseajour.cpp -o "$dossier/test-miseajour.exe" -lole32 -luuid
  "$cxx" $console ../macos/tests/gerbes.cpp -o "$dossier/test-gerbes.exe"
  "$cxx" $console ../macos/tests/feuilles.cpp -o "$dossier/test-feuilles.exe"
  "$cxx" $console ../macos/tests/feux.cpp -o "$dossier/test-feux.exe"
  "$cxx" $console ../macos/tests/presence.cpp -o "$dossier/test-presence.exe"
  "$cxx" $console ../macos/tests/manette-commune.cpp -o "$dossier/test-manette-commune.exe"
  "$cxx" $console -I../macos/tests tests/miseajour-win.cpp -o "$dossier/test-miseajour-win.exe" -lwinhttp -lws2_32 -lole32
  for nom in son radio timbre rendu-son; do
    "$cxx" $console -include SonWin.hpp ../macos/tests/$nom.cpp -o "$dossier/test-$nom.exe" -lwinmm -lole32 -luuid
  done
fi

shasum -a 256 "$jeu/BITUME.exe"
du -sh "$jeu" | cut -f1 | read taille
print "Dossier du jeu : $jeu ($taille, sans les shaders compilés)"
