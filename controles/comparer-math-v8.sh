#!/bin/bash
# Fonctions Math de V8, puis les traductions qui les appellent. S'exécute à la
# racine de l'espace Cargo après env.sh. Aucune tolérance : cmp partout.
set -euo pipefail
tmp="${1:-$SORTIES/math}"
mkdir -p "$tmp"
export LC_ALL=C
cargo build --release --locked -q -p ferro --example v8_math --example pcm
cargo build --release --locked -q -p bitume --example fmath_appels --example etalement
exemples="${CARGO_TARGET_DIR:-target}/release/examples"

node controles/v8-math.mjs "$tmp/node.bin"
"$exemples/v8_math" "$tmp/node.bin" "$tmp/rust.bin"
cmp "$tmp/node.bin" "$tmp/rust.bin"
# L'interprète et le compilateur optimisant doivent donner les mêmes bits.
for mode in --jitless --always-turbofan; do
    node "$mode" controles/v8-math.mjs "$tmp/mode.bin" >/dev/null
    cmp "$tmp/node.bin" "$tmp/mode.bin"
done

# Deux autres graines.
for graine in 0x9e3779b9 0xc0ffee11; do
    node controles/v8-math.mjs "$tmp/graine.bin" $graine 200000
    "$exemples/v8_math" "$tmp/graine.bin" | tail -1
done

node controles/fmath-appels.mjs "$REF_BITUME" "$REF_BITUME/src/ferro" "$tmp/appels-js.bin"
"$exemples/fmath_appels" "$tmp/appels-rust.bin"
cmp "$tmp/appels-js.bin" "$tmp/appels-rust.bin"

node controles/pcm-ref.mjs "$REF_BITUME/src/ferro" "$tmp/sons.pcm"
"$exemples/pcm" "$tmp/sons.pcm"

xcrun clang++ -std=c++20 -O2 -ffp-contract=off -Wall -Wextra \
    -DETALEMENT="\"$REF_BITUME/natif/macos/Etalement.hpp\"" controles/etalement.cpp -o "$tmp/etalement"
"$tmp/etalement" >"$tmp/etalement-ref.bin"
"$exemples/etalement" | cmp "$tmp/etalement-ref.bin" -
echo "Étalement du reflet : $(($(stat -f %z "$tmp/etalement-ref.bin") / 4)) images identiques"
# Gros fichiers, refaits en quelques secondes.
rm -f "${tmp:?}/etalement-ref.bin" "${tmp:?}/mode.bin" "${tmp:?}/graine.bin"
