#!/bin/bash
# Tunnels, galeries et bords de route : couverts.js et bords.js d'origine sous JavaScriptCore et sous Node, et le
# Rust dans la variante de chaque moteur, sur les mêmes entrées.
# Usage, après env.sh : controles/comparer-bords.sh [DOSSIER [GRAINE]]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES}
graine=${2:-20261222}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
mkdir -p "$out/jsc" "$out/node"
"$jsc" "$ici/bords-ref.js" -- "$REF_BITUME/src" "$out/jsc" "$graine"
node "$ici/bords-ref.js" "$REF_BITUME/src" "$out/node" "$graine"
cd "$ici/.."
for moteur in node jsc; do
  variante=()
  if [ "$moteur" = node ]; then variante=(--features reference-node); fi
  cargo build -q --release --locked -p bitume --example bords ${variante[@]+"${variante[@]}"}
  cp "$CARGO_TARGET_DIR/release/examples/bords" "$out/$moteur/bords"
  "$out/$moteur/bords" "$out/$moteur/entrees.f64" "$out/$moteur/rust.f64"
  cmp "$out/$moteur/reference.f64" "$out/$moteur/rust.f64"
  octets=$(stat -f %z "$out/$moteur/reference.f64")
  test "$octets" -gt 80000000
  echo "$moteur : $((octets / 8)) valeurs identiques bit à bit"
done
