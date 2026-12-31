#!/bin/bash
# Compare le réalisateur des démonstrations au C++ d'origine, après avoir chargé env.sh :
#   mac      Realisateur.hpp compilé comme le client Mac (arm64, -O3, FMA, simd d'Apple) ;
#   windows  Realisateur.hpp compilé par le clang du client Windows (x86-64, -O2, simd du projet),
#            des deux côtés sous Rosetta avec la bibliothèque mathématique de macOS.
# Les entrées sont des courses jouées par le moteur d'origine et des cas tirés au hasard ; elles
# restent dans $SORTIES/realisateur. Sans aucune tolérance.
# COUVERTURE=1 mesure aussi la part de l'original exécutée.
# REALISATEUR_ENTREES : un autre fichier d'entrées, par exemple les seuls cas tirés au hasard, prêts en
# quelques secondes avec « entrees <Resources> <fichier> hasard ».
# REALISATEUR_SOURCES : une copie fautive de bitume/src, pour realisateur-fautes.py.
set -euo pipefail
# Une seule place dans la file des calculs pour tout le banc.
[ -n "${REALISATEUR_FILE:-}" ] || ! command -v lourd >/dev/null || REALISATEUR_FILE=1 exec lourd "$0"
ici=$(cd "$(dirname "$0")" && pwd)
natif=$REF_BITUME/natif/macos
d=$SORTIES/realisateur; res=$SORTIES/ressources; mkdir -p "$d"
entrees=${REALISATEUR_ENTREES:-$d/entrees.bin}
if [ ! -s "$res/formes.btd" ]; then
  node "$natif/export.cjs" "$res" > "$SORTIES/export.log"
  node "$natif/decor.cjs" "$res" > "$SORTIES/decor.log"
fi
if [ ! -s "$res/physique-p65.js" ]; then node "$natif/physique/export.cjs" "$res" >> "$SORTIES/export.log"; fi
if [ ! -s "$res/route/pont.js" ]; then
  mkdir -p "$res/route"
  cp "$REF_BITUME"/src/{circuit,route-sans-fin,route-sans-fin-fenetre,route-sans-fin-seance}.js "$natif/route/pont.js" "$res/route/"
fi
if [ -z "${REALISATEUR_ENTREES:-}" ] && { [ ! -s "$entrees" ] || [ "$ici/realisateur-entrees.mm" -nt "$entrees" ]; }; then
  xcrun clang++ -arch arm64 -std=c++20 -fobjc-arc -O2 -I"$natif" "$ici/realisateur-entrees.mm" \
    -framework Metal -framework Foundation -framework JavaScriptCore -o "$d/entrees"
  # Comme compiler.zsh : sans cette habilitation, JavaScriptCore interprète tout.
  codesign --force --sign - --timestamp=none --entitlements "$natif/physique/jit.plist" "$d/entrees" 2>/dev/null
  "$d/entrees" "$res" "$d/entrees.part"; mv "$d/entrees.part" "$entrees"
fi
if [ -z "${REALISATEUR_SOURCES:-}" ] || [ ! -x "$d/ref-windows" ]; then
  mesure=(); [ -z "${COUVERTURE:-}" ] || mesure=(-fprofile-instr-generate -fcoverage-mapping)
  xcrun clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -O3 -fno-access-control ${mesure[@]+"${mesure[@]}"} \
    -I"$natif" "$ici/realisateur-ref.cpp" -o "$d/ref-mac.neuf"
  # -fmath-errno est le défaut de MinGW : chaque sinf et cosf reste un appel.
  "$LLVM_MINGW/bin/clang++" --target=x86_64-apple-macos15 -isysroot "$(xcrun --sdk macosx --show-sdk-path)" -std=c++20 -O2 \
    -DNOMINMAX -fmath-errno -fno-access-control -I"$natif/../windows" -I"$natif" -c "$ici/realisateur-ref.cpp" -o "$d/ref-windows.o"
  xcrun clang++ -arch x86_64 "$d/ref-windows.o" -o "$d/ref-windows.neuf"
  mv "$d/ref-mac.neuf" "$d/ref-mac"; mv "$d/ref-windows.neuf" "$d/ref-windows"
fi
export LLVM_PROFILE_FILE="$d/profil/%p.profraw"
# Les modules seuls, pour l'architecture demandée. Rust n'a pas ici la cible x86_64-apple-darwin :
# celle d'iOS Intel produit le même code, vtool la déclare pour macOS.
sources=${REALISATEUR_SOURCES:-$ici/../bitume/src}
r=$d/rust; [ -z "${REALISATEUR_SOURCES:-}" ] || r=$d/rust-faute
seul() { # dossier, cible
  local o=$1 c=(rustc -A warnings --edition 2024 -O --target "$2")
  rm -rf "$o"; mkdir -p "$o/src"
  cp -R "$sources"/{natif.rs,geometrie_piste.rs,geometrie_piste,realisateur.rs,realisateur} "$o/src/"
  printf 'pub mod geometrie_piste;\npub mod natif;\npub mod realisateur;\n' > "$o/src/lib.rs"
  "${c[@]}" --crate-type rlib --crate-name bitume -o "$o/libbitume.rlib" "$o/src/lib.rs"
  "${c[@]}" --extern bitume="$o/libbitume.rlib" -o "$o/realisateur" "$ici/../bitume/examples/realisateur.rs"
}
seul "$r/arm" aarch64-apple-darwin
seul "$r/x86" x86_64-apple-ios
vtool -set-build-version macos 15.0 15.0 -replace -output "$r/x86/realisateur-macos" "$r/x86/realisateur"
codesign -f -s - "$r/x86/realisateur-macos" 2>/dev/null
comparer() { # variante, programme Rust
  local n
  if ! n=$("$d/ref-$1" "$entrees" | tee >(wc -c > "$r/octets") | cmp - <("$2" "$1" "$entrees") 2>&1); then
    echo "$1 : ÉCART $n"; return 1
  fi
  sleep 0.2
  echo "$1 : $(($(cat "$r/octets"))) octets identiques"
}
# Une faute volontaire est jugée au premier écart.
echec=0; rate() { echec=1; [ -z "${REALISATEUR_SOURCES:-}" ] || exit 1; }
comparer mac "$r/arm/realisateur" || rate
comparer windows "$r/x86/realisateur-macos" || rate
if [ -n "${COUVERTURE:-}" ]; then
  xcrun llvm-profdata merge -o "$d/profil/tout" "$d"/profil/*.profraw
  cov() { xcrun llvm-cov "$@" "$d/ref-mac" -instr-profile="$d/profil/tout" "$natif"/{Realisateur,Pilotage,Abords}.hpp; }
  cov report; cov show -show-branches=count > "$SORTIES/couverture-realisateur.txt"
  rm -r "$d/profil"
fi
exit $echec
