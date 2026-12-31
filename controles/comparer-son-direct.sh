#!/bin/bash
# Son en direct de BITUME : le C++ d'origine contre le Rust, bit à bit, hors
# ligne et sans sortie audio. À lancer après env.sh.
# 1. client Mac : clang d'Apple, -O3, contraction en FMA ;
# 2. variante Windows sur Mac : sans contraction, pow, sin et cos séparés ;
# 3. variante Windows en x86-64 sous Rosetta : clang et -O2 du client Windows.
#    Le Rust passe par la cible x86-64 du simulateur iOS, réétiquetée macOS ;
# 4. la même, nombres dénormalisés à zéro pour ce que calcule le fil audio.
# Usage : comparer-son-direct.sh [DOSSIER] [GRAINE…]
set -euo pipefail
cd "$(dirname "$0")/.."
source="${REF_BITUME:?}/natif/macos"
dest="${1:-${SORTIES:?}/son-direct}"
cible="${CARGO_TARGET_DIR:-target}"
mkdir -p "$dest"
communs=(-std=c++20 -fno-access-control "-I$source" controles/son-direct-ref.cpp -framework AudioToolbox)
graines=("${@:2}")
test ${#graines[@]} -gt 0 || graines=(20261222)
xcrun clang++ "${communs[@]}" -O3 -Wall -Wextra -o "$dest/ref-mac"
xcrun clang++ "${communs[@]}" -O3 -ffp-contract=off controles/son-direct-windows.cpp -o "$dest/ref-windows"
cargo build -q --release -p bitume --example son_direct
cp "$cible/release/examples/son_direct" "$dest/rust-mac"
cp "$dest/rust-mac" "$dest/rust-windows"
variantes=(mac windows)
if arch -x86_64 /usr/bin/true 2>/dev/null && test -x "${LLVM_MINGW:-}/bin/clang++" &&
    test -d "$(rustc --print sysroot)/lib/rustlib/x86_64-apple-ios"; then
    "$LLVM_MINGW/bin/clang++" --target=x86_64-apple-macos15 -isysroot "$(xcrun --show-sdk-path)" \
        -fuse-ld="$(xcrun -f ld)" "${communs[@]}" -O2 controles/son-direct-windows.cpp -o "$dest/ref-x86" 2>"$dest/ld-x86.txt" ||
        { cat "$dest/ld-x86.txt"; exit 1; }
    cargo build -q --release -p bitume --example son_direct --target x86_64-apple-ios 2>/dev/null
    xcrun vtool -set-build-version macos 15.0 15.0 -replace -output "$dest/rust-x86" \
        "$cible/x86_64-apple-ios/release/examples/son_direct"
    codesign -f -s - "$dest/rust-x86" 2>/dev/null
    variantes+=(x86 x86-zero)
else
    echo "x86-64 non essayé : Rosetta, LLVM_MINGW ou la cible x86_64-apple-ios manque"
fi
for graine in "${graines[@]}"; do
    python3 controles/son-direct-entrees.py "$dest/entrees.bin" "$graine"
    for v in "${variantes[@]}"; do
        genre=windows
        test "$v" != mac || genre=mac
        zero=()
        test "$v" != x86-zero || zero=(zero)
        "$dest/ref-${v%-zero}" "$dest/entrees.bin" ${zero[@]+"${zero[@]}"} >"$dest/ref.bin"
        "$dest/rust-${v%-zero}" "$genre" "$dest/entrees.bin" ${zero[@]+"${zero[@]}"} >"$dest/rust.bin"
        cmp "$dest/ref.bin" "$dest/rust.bin"
        octets=$(stat -f %z "$dest/ref.bin")
        test "$octets" -gt 150000000
        echo "BITUME, son en direct, graine $graine, $v : $octets octets identiques"
        # Le réglage doit agir : sans lui, la sortie est différente.
        test "$v" != x86 || cp "$dest/ref.bin" "$dest/ref-sans-zero.bin"
        test "$v" != x86-zero || ! cmp -s "$dest/ref.bin" "$dest/ref-sans-zero.bin" || { echo "dénormalisés : réglage sans effet"; exit 1; }
    done
    rm -f "$dest/ref.bin" "$dest/rust.bin" "$dest/ref-sans-zero.bin"
done
# L'hôte C++ appelle le Rust avec sa propre Consigne.
cargo build -q --release -p bitume --lib
xcrun clang++ -std=c++20 -O3 -Wall -Wextra "-I$source" controles/son-direct-interface.cpp "$cible/release/libbitume.a" \
    -framework AudioToolbox -framework Metal -framework Foundation -framework AppKit -framework QuartzCore \
    -framework JavaScriptCore -framework IOKit -framework GameController -framework CoreGraphics -o "$dest/interface"
"$dest/interface"
