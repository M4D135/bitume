#!/bin/bash
# Circuits et virages : les modules d'origine sous Node et sous JavaScriptCore, puis le Rust avec les fonctions Math
# de chacun, sur les mêmes demandes. Aucune tolérance : cmp partout.
# Usage, après env.sh : controles/comparer-circuits.sh [DOSSIER] [CIRCUITS PAR LOT] [LOTS] [GRAINE DU BANC]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/circuits}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
rm -rf "${out:?}/entrees"
mkdir -p "$out"
node "$ici/circuits-entrees.mjs" "$out/entrees" "${2:-125}" "${3:-8}" "${4:-20261222}"
cd "$ici/.."
cargo build -q --release --locked -p bitume --example circuits
rust="$CARGO_TARGET_DIR/release/examples/circuits"
# Les flux compressés embarqués sont ceux de l'original.
node "$ici/extraire-raccords.mjs" "$REF_BITUME" "$out/raccords"
diff -r "$out/raccords" bitume/circuits/raccords
total=0
for lot in "$out"/entrees/*.f64; do
  node "$ici/circuits-ref.js" "$REF_BITUME" "$lot" "$out/node.f64"
  "$rust" node "$lot" "$out/rust.f64" >/dev/null
  cmp "$out/node.f64" "$out/rust.f64"
  "$jsc" "$ici/circuits-ref.js" -- "$REF_BITUME" "$lot" "$out/jsc.f64" >/dev/null
  "$rust" systeme "$lot" "$out/rust.f64" >/dev/null
  cmp "$out/jsc.f64" "$out/rust.f64"
  nombre=$(($(stat -f %z "$out/rust.f64") / 8))
  total=$((total + nombre))
  meme=différents
  if cmp -s "$out/node.f64" "$out/jsc.f64"; then meme=identiques; fi
  echo "$(basename "$lot" .f64) : $nombre nombres identiques à Node, puis à JavaScriptCore (moteurs $meme entre eux)"
done
rm -f "$out"/{node,jsc,rust}.f64
echo "Circuits identiques : $total nombres comparés par moteur"
