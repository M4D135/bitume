#!/bin/bash
# Arguments : les deux .app, la sortie, puis éventuellement les deux racines de sources.
set -euo pipefail
out=${3:?Dossier de sortie attendu}
ici=$(cd "$(dirname "$0")" && pwd)
lib="${CARGO_TARGET_DIR:-$ici/../target}/release"
mkdir -p "$out"/{original,rust}
for v in original rust;do
 app=$1
 if [[ "$v" == rust ]];then app=$2;fi
 while read -r nom options;do
  read -ra args <<< "$options"
  "$app/Contents/MacOS/BITUME" --muet --largeur 1600 --hauteur 900 "${args[@]}" --capture "$out/$v/$nom.png" >"$out/$v/$nom.log" 2>&1
 done < "$ici/bitume-scenes.txt"
done
"$lib/pixels-ferro" "$out/original" "$out/rust"
if [[ $# == 5 ]];then
 xcrun clang++ -O3 -std=c++20 -I "$4/natif/macos" "$ici/bitume-sonde.cpp" -o "$out/sonde"
 "$out/sonde" "$1/Contents/Resources" >"$out/original.bin"
 xcrun clang++ -O3 -std=c++20 -I "$5/natif/macos" "$ici/bitume-sonde.cpp" "$lib/libbitume.a" -lobjc -framework Foundation -framework Metal -o "$out/sonde"
 "$out/sonde" "$1/Contents/Resources" >"$out/rust.bin"
 test "$(stat -f %z "$out/rust.bin")" = 10080000
 cmp "$out/original.bin" "$out/rust.bin"
fi
