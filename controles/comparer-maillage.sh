#!/bin/bash
# Allègement des voitures : Maillage.hpp intact contre le portage, flux comparés
# octet par octet. À lancer après env.sh, une minute environ :
#   lourd controles/comparer-maillage.sh [lot...]
# Lots : voitures, civiles (comprises dans voitures), poste, noeuds
# (compris dans degeneres), degeneres, relecture. Sans argument : voitures, poste,
# degeneres et relecture. GRAINE=n change les tirages.
#
# Références, sans bibliothèque Rust :
#   mac  clang de Xcode et sa libc++, arm64, -O2 -ffp-contract=off
#   fma  le même en -O3, contraction permise, comme le client Mac
#   win  clang et libc++ du client Windows, x86-64, -O2, joués par Rosetta
# Portage :
#   rust exemple Cargo arm64
#   c    interface C de libbitume.a, arm64
#   x86  interface C en x86-64, joué par Rosetta
set -eu
port=$(cd "$(dirname "$0")/.." && pwd)
dest=${SORTIES:?Charger env.sh}/maillage
export=$SORTIES/export
w=${REF_BITUME:?}/natif/windows
llvm=${LLVM_MINGW:?}
[ $# -gt 0 ] || set -- voitures poste degeneres relecture
mkdir -p "$dest/cxx" "$export"

if [ ! -f "$export/break.bin" ]; then
    (cd "$w/../macos" && node export.cjs "$export" && node route/civils.cjs "$export")
fi
for lot; do node "$port/controles/maillage-cas.mjs" "$export" "$dest/$lot.cas" "$lot"; done

cargo build --release --manifest-path "$port/Cargo.toml" -p bitume --lib --example maillage
temoin=$port/controles/maillage-bitume.cpp
communs=(-std=c++20 -I"$w" -I"$w/../macos" "$temoin")
xcrun clang++ -O2 -ffp-contract=off "${communs[@]}" -o "$dest/mac"
xcrun clang++ -O3 "${communs[@]}" -o "$dest/fma"
xcrun clang++ -O2 -DRUST "${communs[@]}" "$CARGO_TARGET_DIR/release/libbitume.a" \
    -lobjc -framework Foundation -framework Metal -framework CoreGraphics -framework IOKit \
    -framework GameController -framework CoreHaptics -framework JavaScriptCore -o "$dest/c"
# La libc++ de Windows, avec les fils de macOS pour tourner ici.
cxx=$llvm/generic-w64-mingw32/include/c++/v1
sed 's/_HAS_THREAD_API_PTHREAD 0/_HAS_THREAD_API_PTHREAD 1/' "$cxx/__config_site" >"$dest/cxx/__config_site"
windows=("$llvm/bin/clang++" --target=x86_64-apple-macos13 -isysroot "$(xcrun --show-sdk-path)" -Wl,-w
    -nostdinc++ -isystem "$dest/cxx" -isystem "$cxx" -O2)
"${windows[@]}" "${communs[@]}" -o "$dest/win"
# Le module seul, compilé pour x86-64 avec la bibliothèque du simulateur iOS.
ln -sfn "$port/route/src/maillage" "$dest/maillage"
ln -sf "$port/route/src/maillage.rs" "$dest/maillage.rs"
echo 'pub mod maillage;' >"$dest/racine.rs"
rustc --edition 2024 --crate-type staticlib --crate-name maillage_x86 -C opt-level=3 -C panic=abort \
    --target x86_64-apple-ios "$dest/racine.rs" -o "$dest/ios.a"
python3 "$port/controles/plateforme-mac.py" "$dest/ios.a" "$dest/x86.a" >/dev/null
"${windows[@]}" -DRUST "${communs[@]}" "$dest/x86.a" -o "$dest/x86"

for lot; do
    for v in mac fma win rust c x86; do
        programme=$dest/$v
        [ $v = rust ] && programme=$CARGO_TARGET_DIR/release/examples/maillage
        printf '%s %s ' "$lot" $v
        "$programme" "$dest/$lot.cas" "$dest/$lot-$v.flux" 2>&1
    done
    for v in fma rust c; do cmp "$dest/$lot-mac.flux" "$dest/$lot-$v.flux"; done
    cmp "$dest/$lot-win.flux" "$dest/$lot-x86.flux"
    cmp -s "$dest/$lot-mac.flux" "$dest/$lot-win.flux" && accord=identiques || accord=différents
    octets=$(stat -f %z "$dest/$lot-mac.flux")
    test "$octets" -gt 500000
    echo "$lot : $((octets / 4)) valeurs identiques bit à bit ; Mac et Windows $accord entre eux"
    rm "$dest/$lot"-*.flux
done
