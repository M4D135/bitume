#!/bin/bash
# Relevés FerroView : le module d'origine sous Node, puis le Rust, sur les mêmes appels.
# Usage, après env.sh : controles/comparer-web-fv-releves.sh [DOSSIER]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/web-fv-releves}
module="$REF_BITUME/src/ferroview-releves.js"
mkdir -p "$out"
cd "$ici/.."
cargo build -q --release --locked -p bitume-web --example fv_releves
for graine in "" 1 77 31337; do
  if [ -z "$graine" ]; then
    suffix=""
  else
    suffix="-$graine"
  fi
  if [ -z "$graine" ]; then
    node "$ici/web-fv-releves-ref.mjs" "$module" "$out/node${suffix}.f64"
    "$CARGO_TARGET_DIR/release/examples/fv_releves" "$out/rust${suffix}.f64"
  else
    GRAINE="$graine" node "$ici/web-fv-releves-ref.mjs" "$module" "$out/node${suffix}.f64"
    GRAINE="$graine" "$CARGO_TARGET_DIR/release/examples/fv_releves" "$out/rust${suffix}.f64"
  fi
  cmp "$out/node${suffix}.f64" "$out/rust${suffix}.f64"
  echo "Relevés identiques (graine ${graine:-défaut}) : $(stat -f %z "$out/rust${suffix}.f64") octets, Node = Rust"
done
