#!/bin/bash
# Salon en ligne : les modules d'origine sous JavaScriptCore et sous Node, les deux clients natifs d'origine avec une
# WebSocket en mémoire, puis le Rust dans ses deux variantes mathématiques, sur les mêmes messages. Aucun réseau.
# Usage, après env.sh : controles/comparer-salon.sh [DOSSIER]
# GRAINE=n change les tirages, PARTIES, ALTEREES, SALONS, FONCTIONS et DIRECT et HASARD les volumes. RUST_SEUL=1 reprend les
# références déjà écrites dans DOSSIER.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/salon}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
modules="parties alterees salons fonctions direct textes" hotes="hote-limites hote-parties hote-hasard"
mkdir -p "$out/ref"
if [ -z "${RUST_SEUL:-}" ]; then
  node "$REF_BITUME/natif/macos/physique/export.cjs" "$out/ref" > /dev/null
  node "$ici/salon-entrees.mjs" "$REF_BITUME" "$out"
  for f in $modules; do
    "$jsc" "$ici/salon-ref.js" -- "$out" "$out/$f.ops" "$out/$f.jsc" > /dev/null
    node "$ici/salon-ref.js" "$out" "$out/$f.ops" "$out/$f.node" > /dev/null
  done
  options=(-std=c++20 -O3 -fobjc-arc -Wno-nonnull -I"$REF_BITUME" -I"$out")
  clang++ "${options[@]}" "$ici/salon-mac.mm" -framework Foundation -framework JavaScriptCore -o "$out/salon-mac"
  clang++ "${options[@]}" -x objective-c++ "$ici/salon-windows.cpp" -framework Foundation -o "$out/salon-windows"
  for f in $hotes; do
    "$out/salon-mac" "$out" "$ici/salon-ref.js" "$out/$f.ops" "$out/$f.mac" > /dev/null
    "$out/salon-windows" "$REF_BITUME" "$out" "$ici/salon-windows.cjs" "$out/$f.ops" "$out/$f.windows" > /dev/null
  done
fi
cd "$ici/.."
revision=$(cat "$out/revision.txt")
echecs=0
verifier() { # MOTEUR MODE FLUX RÉFÉRENCE
  "$out/rust-$1" "$2" "$revision" "$out/$3.ops" "$out/$3.rust"
  cmp "$out/$3.$4" "$out/$3.rust" || echecs=$((echecs + 1))
  read -r l v <<< "$(wc -lw < "$out/$3.rust")"
  lignes=$((lignes + l)) valeurs=$((valeurs + v))
  rm "$out/$3.rust"
}
for moteur in jsc node; do
  options=(); [ $moteur = jsc ] || options=(--features reference-node)
  cargo build -q --release --locked -p bitume ${options[@]+"${options[@]}"} --example salon
  cp "$CARGO_TARGET_DIR/release/examples/salon" "$out/rust-$moteur"
  lignes=0 valeurs=0
  for f in $modules; do verifier $moteur reseau "$f" $moteur; done
  if [ $moteur = jsc ]; then client=mac; else client=windows; fi
  for f in $hotes; do verifier $moteur $client "$f" $client; done
  echo "Rust contre $moteur et le client $client : $lignes lignes, $valeurs valeurs, $echecs flux différents"
done
[ $echecs = 0 ]
