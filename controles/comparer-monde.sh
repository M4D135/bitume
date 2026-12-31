#!/bin/bash
# Compare le monde des clients natifs au C++ d'origine, après avoir chargé env.sh :
#   mac      Monde.hpp compilé comme le client Mac (arm64, -O3, FMA, simd d'Apple) ;
#   windows  Monde.hpp compilé par le clang du client Windows (x86-64, -O2, simd du projet), des deux côtés sous Rosetta.
# Pour Windows, clang garde l'appel à powf(x,2) : -fno-builtin-powf reproduit ce choix ici.
# MONDE_GRAINE=n rejoue d'autres fenêtres et d'autres tirages, sans le catalogue.
# COUVERTURE=1 mesure aussi la part de l'original exécutée. Sans aucune tolérance. Garde ses ressources exportées dans $SORTIES/ressources.
set -euo pipefail
# Une seule place dans la file des calculs pour tout le banc.
[ -n "${MONDE_FILE:-}" ] || ! command -v lourd >/dev/null || MONDE_FILE=1 exec lourd "$0"
ici=$(cd "$(dirname "$0")" && pwd)
natif=$REF_BITUME/natif
d=$SORTIES/monde; res=$SORTIES/ressources; mkdir -p "$d/route"
cible=${CARGO_TARGET_DIR:-$ici/../target}
if [ ! -s "$res/formes.btd" ]; then
  node "$natif/macos/export.cjs" "$res" > "$SORTIES/export.log"
  node "$natif/macos/decor.cjs" "$res" > "$SORTIES/decor.log"
fi
sdk=$(xcrun --sdk macosx --show-sdk-path)
{ sed -n '/^struct Profil {/,/^    template<typename T>/p' "$natif/macos/route/Profil.hpp" | sed '$d'; echo '};'; } > "$d/extrait-profil.hpp"
grep -q 'swap(b,c)' "$d/extrait-profil.hpp"
jeu=$d/entrees${MONDE_GRAINE:-}.bin
if [ ! -s "$jeu" ] || [ "$ici/monde-entrees.mm" -nt "$jeu" ]; then
  cp "$REF_BITUME"/src/{circuit,route-sans-fin,route-sans-fin-fenetre,route-sans-fin-seance}.js "$natif/macos/route/pont.js" "$d/route/"
  xcrun clang++ -arch arm64 -std=c++20 -fobjc-arc -O2 -I"$natif/macos" "$ici/monde-entrees.mm" -framework Metal -framework Foundation -framework JavaScriptCore -o "$d/monde-entrees"
  "$d/monde-entrees" "$res" "$d" "$jeu.part" ${MONDE_GRAINE:-}; mv "$jeu.part" "$jeu"
fi
mesure=(); [ -z "${COUVERTURE:-}" ] || mesure=(-fprofile-instr-generate -fcoverage-mapping)
export LLVM_PROFILE_FILE="$d/profil/%p.profraw"
if [ -z "${MONDE_SOURCES:-}" ] || [ ! -x "$d/ref-windows" ]; then
xcrun clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -O3 ${mesure[@]+"${mesure[@]}"} -I"$natif/macos" -I"$d" "$ici/monde-ref.cpp" -o "$d/ref-mac"
"$LLVM_MINGW/bin/clang++" --target=x86_64-apple-macos15 -isysroot "$sdk" -std=c++20 -O2 -DNOMINMAX -fno-builtin-powf \
  -I"$natif/windows" -I"$natif/macos" -I"$d" -c "$ici/monde-ref.cpp" -o "$d/ref-windows.o"
xcrun clang++ -arch x86_64 "$d/ref-windows.o" -o "$d/ref-windows"
fi
# MONDE_SOURCES : une copie fautive du module, pour monde-fautes.py.
sources=${MONDE_SOURCES:-$ici/../route/src/monde}
# Le module seul, pour l'architecture demandée. Rust n'a pas ici la cible x86_64-apple-darwin :
# celle d'iOS Intel produit le même code, vtool la déclare pour macOS.
seul() { # dossier, cible
  local o=$1 c=(rustc --edition 2024 -O --target "$2" --out-dir "$1" -L "$1"); mkdir -p "$o"
  printf '#[repr(C, align(16))]\n#[derive(Clone, Copy, Default, PartialEq, Debug)]\npub struct V4(pub [f32; 4]);\n' > "$o/v4.rs"
  printf '#[path = "%s/mod.rs"]\npub mod monde;\n' "$sources" > "$o/monde.rs"
  "${c[@]}" --crate-type rlib --crate-name ferro_rendu "$o/v4.rs"
  "${c[@]}" --crate-type rlib --crate-name bitume --extern ferro_rendu="$o/libferro_rendu.rlib" "$o/monde.rs"
  "${c[@]}" --crate-name monde --extern bitume="$o/libbitume.rlib" "$ici/../bitume/examples/monde.rs"
}
if [ -n "${MONDE_SOURCES:-}" ]; then
  seul "$d/arm" aarch64-apple-darwin; rust_mac=$d/arm/monde
else
  (cd "$ici/.." && cargo build -q --release --locked -p bitume --example monde)
  rust_mac=$cible/release/examples/monde
fi
comparer() { # nom, puis les deux commandes séparées par --
  local nom=$1 a=() ; shift
  while [ "$1" != -- ]; do a+=("$1"); shift; done; shift
  local n
  if ! n=$("${a[@]}" | tee >(wc -c > "$d/octets") | cmp - <("$@") 2>&1); then echo "$nom : ÉCART $n"; return 1; fi
  sleep 0.2
  echo "$nom : $(($(cat "$d/octets"))) octets identiques"
}
# Une faute volontaire est jugée au premier écart.
echec=0; rate() { echec=1; [ -z "${MONDE_SOURCES:-}" ] || exit 1; }
entrees=${MONDE_ENTREES:-$jeu}
comparer "mac, mondes" "$d/ref-mac" "$entrees" -- "$rust_mac" mac "$entrees" || rate
seul "$d/x86" x86_64-apple-ios
vtool -set-build-version macos 15.0 15.0 -replace -output "$d/x86/monde-macos" "$d/x86/monde"
codesign -f -s - "$d/x86/monde-macos" 2>/dev/null
comparer "windows, mondes" "$d/ref-windows" "$entrees" -- "$d/x86/monde-macos" windows "$entrees" || rate
if [ -n "${MONDE_GRAINE:-}" ]; then exit $echec; fi
# Catalogue : les neuf circuits, puis des dossiers abîmés, aux mêmes messages d'erreur.
rm -rf "$d/cat"; mkdir "$d/cat"
essai() { comparer "catalogue, $1" "$d/ref-mac" catalogue "$2" -- "$rust_mac" mac catalogue "$2" || rate; }
essai complet "$res"
essai absent "$d/cat/rien"
prendre() {
  local ia; mkdir "$d/cat/$1"; cp "$res/index.txt" "$d/cat/$1/"
  for ia in "$res"/*.ia; do cp "${ia%.ia}".{bin,ia,rails} "$d/cat/$1/"; done
}
for cas in points vide court ia ia-courte rails rails-courts huit ligne-vide retour bin lourd leger; do
  prendre $cas; f=$d/cat/$cas
  case $cas in
    points) rm "$f/sierra.bin";;
    vide) head -c 4 /dev/zero > "$f/sierra.bin";;
    court) head -c 1000 "$res/sierra.bin" > "$f/sierra.bin";;
    ia) rm "$f/sierra.ia";;
    ia-courte) head -c 800 "$res/sierra.ia" > "$f/sierra.ia";;
    rails) printf '\001\0\0\0ab' > "$f/sierra.rails";;
    rails-courts) printf '\002\0\0\0abcd' > "$f/sierra.rails";;
    huit) sed '$d' "$res/index.txt" > "$f/index.txt";;
    ligne-vide) awk '{print;print ""}' "$res/index.txt" > "$f/index.txt";;
    retour) awk '{printf "%s\r\n",$0}' "$res/index.txt" > "$f/index.txt";;
    # Fichiers creux, sans place sur le disque : la limite de 200 Mo, puis un octet de moins.
    lourd) : > "$f/sierra.bin"; truncate -s 200000000 "$f/sierra.bin";;
    leger) : > "$f/sierra.bin"; truncate -s 199999999 "$f/sierra.bin";;
    bin) sed 's/^sierra/sierra.bin/' "$res/index.txt" > "$f/index.txt"; mv "$f/sierra.ia" "$f/sierra.bin.ia"; mv "$f/sierra.rails" "$f/sierra.bin.rails";;
  esac
  essai $cas "$f"; rm -r "$f"
done
i=0
while IFS= read -r ligne; do
  i=$((i+1)); prendre index$i; printf "$ligne\n" > "$d/cat/index$i/index.txt"
  essai "index $i" "$d/cat/index$i"; rm -r "$d/cat/index$i"
done <<'L'
sierra\tNom\tsierra\t5020\t2\t0\t5020
sierra\tNom\tsierra\t5020\t0\t-1\t5020
sierra\tNom\tsierra\t5020\t0\t10\t10
sierra\tNom\tsierra\t5020\t0\t0\t5021.5
sierra\tNom\tsierra\t100\t0\t0\t90
sierra\tNom\tsierra\t5020\t0\t0
sierra\tNom\tsierra
sierra
sierra\tNom\tsierra\tabc\t0\t0\t5020
sierra\tNom\tsierra\t5.02e3\t1\t+0.5\t5020.9 suite
sierra\tNom\tsierra\t1e99\t0\t0\t5020
sierra\tNom\tsierra\t5020 1.5 5020
sierra\tNom\tsierra\t5020 0 0 5020.1.2
sierra\tNom\tsierra\t5020 0 0 50+20
sierra\tNom\tsierra\t5020 0 0 5e3e
sierra\tNom\tsierra\t5020 00 0e-99 5.e3z
sierra\tNom\tsierra\t5020 0 1e-60 5020
sierra\tNom\tsierra\t5020 - 0 5020
L
rm -r "$d/cat"
if [ -n "${COUVERTURE:-}" ]; then
  xcrun llvm-profdata merge -o "$d/profil/tout" "$d"/profil/*.profraw
  cov() { xcrun llvm-cov "$@" "$d/ref-mac" -instr-profile="$d/profil/tout" "$natif"/macos/{Monde,Abords,route/Stations,route/Portiques}.hpp; }
  cov report; cov show -show-branches=count > "$SORTIES/couverture-monde.txt"
  rm -r "$d/profil"
fi
exit $echec
