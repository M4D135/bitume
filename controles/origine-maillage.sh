#!/bin/bash
# Rejoue natif/windows/tests/maillage.cpp avec l'original puis avec le portage :
# mêmes empreintes, mêmes mesures, mêmes verdicts. Après comparer-maillage.sh :
#   lourd controles/origine-maillage.sh
set -eu
port=$(cd "$(dirname "$0")/.." && pwd)
dest=${SORTIES:?Charger env.sh}/maillage
w=${REF_BITUME:?}/natif/windows
for m in voiture compacte break; do
    node -e 'const f=require("node:fs");f.writeFileSync(process.argv[3],require(process.argv[1]).ranger(f.readFileSync(process.argv[2])))' \
        "$w/modeles.cjs" "$SORTIES/export/$m.bin" "$dest/$m.modele"
done
communs=(-std=c++20 -O2 -I"$w" -I"$w/../macos" -I"$w/../macos/tests")
xcrun clang++ "${communs[@]}" "$w/tests/maillage.cpp" -o "$dest/origine"
xcrun clang++ "${communs[@]}" "$port/controles/maillage-origine.cpp" "$CARGO_TARGET_DIR/release/libbitume.a" \
    -lobjc -framework Foundation -framework Metal -framework CoreGraphics -framework IOKit \
    -framework GameController -framework CoreHaptics -framework JavaScriptCore -o "$dest/portage"
for v in origine portage; do
    "$dest/$v" "$dest"/{voiture,compacte,break}.modele >"$dest/$v.txt" || echo "$v : code $?"
    grep empreinte "$dest/$v.txt"
    sed 's/ en [0-9]* ms//' "$dest/$v.txt" >"$dest/$v-sans-duree.txt"
done
cmp "$dest/origine-sans-duree.txt" "$dest/portage-sans-duree.txt"
tail -1 "$dest/portage.txt"
