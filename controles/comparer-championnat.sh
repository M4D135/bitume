#!/bin/bash
# Compare la coupe, l'ancienne conduite et le tour complet au C++ d'origine, après avoir chargé env.sh :
#   mac      Championnat.hpp, Pilotage.hpp et Tour.hpp compilés comme le client Mac (arm64, -O3, FMA) ;
#   windows  les mêmes sans fusion et avec errno, comme MinGW, sur la bibliothèque de macOS.
# Les entrées sont des saisons et des courses jouées par les moteurs d'origine, puis des règlements,
# des sauvegardes et des trames tirés au hasard ; elles restent dans $SORTIES/championnat. Les
# préférences du Mac sont remplacées en mémoire. Sans aucune tolérance.
# COUVERTURE=1 mesure aussi la part de l'original exécutée.
# CHAMPIONNAT_ENTREES : un autre fichier d'entrées.
# CHAMPIONNAT_SOURCES : une copie fautive de bitume/src, pour championnat-fautes.py.
set -euo pipefail
# Une seule place dans la file des calculs pour tout le banc.
[ -n "${CHAMPIONNAT_FILE:-}" ] || ! command -v lourd >/dev/null || CHAMPIONNAT_FILE=1 exec lourd "$0"
ici=$(cd "$(dirname "$0")" && pwd)
natif=$REF_BITUME/natif/macos
d=$SORTIES/championnat; res=$SORTIES/ressources; mkdir -p "$d/tour" "$res"
entrees=${CHAMPIONNAT_ENTREES:-$d/entrees.bin}
objc=(xcrun clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -fobjc-arc -Wall -Wextra)
if [ ! -s "$res/index.txt" ]; then node "$natif/export.cjs" "$res" > "$SORTIES/export.log"; fi
if [ ! -s "$res/physique-p65.js" ]; then node "$natif/physique/export.cjs" "$res" >> "$SORTIES/export.log"; fi
if [ -z "${CHAMPIONNAT_ENTREES:-}" ] && { [ ! -s "$entrees" ] || [ "$ici/championnat-entrees.mm" -nt "$entrees" ]; }; then
  "${objc[@]}" -O2 -I"$natif" "$ici/championnat-entrees.mm" -framework Foundation -framework JavaScriptCore -o "$d/entrees"
  # Comme compiler.zsh : sans cette habilitation, JavaScriptCore interprète tout.
  codesign --force --sign - --timestamp=none --entitlements "$natif/physique/jit.plist" "$d/entrees" 2>/dev/null
  "$d/entrees" "$res" "$d/entrees.part"; mv "$d/entrees.part" "$entrees"
fi
if [ -z "${CHAMPIONNAT_SOURCES:-}" ] || [ ! -x "$d/ref-windows" ]; then
  # Tour.hpp cherche Tableau.hpp dans son propre dossier : sa copie intacte y trouve le journal.
  cp "$natif/Tour.hpp" "$d/tour/Tour.hpp"; cp "$ici/championnat-tableau.hpp" "$d/tour/Tableau.hpp"
  cadres=(); for f in Metal MetalKit Foundation QuartzCore AppKit CoreGraphics CoreText JavaScriptCore; do cadres+=(-framework "$f"); done
  ref() { # programme, options
    local o=$1; shift
    "${objc[@]}" "$@" -fno-access-control -DTABLEAU_ORIGINE="\"$natif/Tableau.hpp\"" -I"$d/tour" -I"$natif" \
      "$ici/championnat-ref.mm" "${cadres[@]}" -o "$o.neuf"
    mv "$o.neuf" "$o"
  }
  mesure=(); [ -z "${COUVERTURE:-}" ] || mesure=(-fprofile-instr-generate -fcoverage-mapping)
  ref "$d/ref-mac" -O3 ${mesure[@]+"${mesure[@]}"}
  ref "$d/ref-windows" -O2 -ffp-contract=off -fmath-errno
fi
export LLVM_PROFILE_FILE="$d/profil/%p.profraw"
# Les modules seuls : une faute se juge sans recompiler tout l'espace.
sources=${CHAMPIONNAT_SOURCES:-$ici/../bitume/src}
r=$d/rust; [ -z "${CHAMPIONNAT_SOURCES:-}" ] || r=$d/rust-faute
rm -rf "$r"; mkdir -p "$r/src"
cp -R "$sources"/{natif.rs,geometrie_piste.rs,geometrie_piste,championnat.rs,championnat,tour.rs,tour} "$r/src/"
printf 'pub mod championnat;\npub mod geometrie_piste;\npub mod natif;\npub mod tour;\n' > "$r/src/lib.rs"
c=(rustc -A warnings --edition 2024 -O)
"${c[@]}" --crate-type rlib --crate-name bitume -o "$r/libbitume.rlib" "$r/src/lib.rs"
"${c[@]}" --extern bitume="$r/libbitume.rlib" -o "$r/championnat" "$ici/../bitume/examples/championnat.rs"
comparer() {
  local n
  if ! n=$("$d/ref-$1" "$entrees" | tee >(wc -c > "$r/octets") | cmp - <("$r/championnat" "$1" "$entrees") 2>&1); then
    echo "$1 : ÉCART $n"; return 1
  fi
  sleep 0.2
  echo "$1 : $(($(cat "$r/octets"))) octets identiques"
}
# Une faute volontaire est jugée au premier écart.
echec=0; rate() { echec=1; [ -z "${CHAMPIONNAT_SOURCES:-}" ] || exit 1; }
comparer mac || rate
comparer windows || rate
if [ -n "${COUVERTURE:-}" ]; then
  xcrun llvm-profdata merge -o "$d/profil/tout" "$d"/profil/*.profraw
  cov() { xcrun llvm-cov "$@" "$d/ref-mac" -instr-profile="$d/profil/tout" "$natif"/{Championnat,Pilotage}.hpp "$d/tour/Tour.hpp"; }
  cov report; cov show -show-branches=count > "$SORTIES/couverture-championnat.txt"
  rm -r "$d/profil"
fi
exit $echec
