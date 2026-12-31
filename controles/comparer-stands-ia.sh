#!/bin/bash
# Arrêts aux stands des rivaux : src/strategie-stands.js intact sous Node et sous JavaScriptCore, puis le Rust avec les
# fonctions Math de chacun, sur les mêmes états de course. Aucune tolérance : cmp.
# Usage, après env.sh : controles/comparer-stands-ia.sh [DOSSIER] [ÉTATS TIRÉS] [GRAINE] [SEUILS]
# RUST_SEUL=1 reprend les cas et les références déjà écrits dans DOSSIER.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/stands-ia}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
mkdir -p "$out"
if [ -z "${RUST_SEUL:-}" ]; then
  node "$ici/stands-ia-entrees.mjs" "$REF_BITUME" "$out/cas.f64" "${2:-60000}" "${3:-20261223}" "${4:-30000}"
  node "$ici/stands-ia-ref.js" "$REF_BITUME" "$ici" "$out/cas.f64" "$out/node.f64"
  "$jsc" "$ici/stands-ia-ref.js" -- "$REF_BITUME" "$ici" "$out/cas.f64" "$out/systeme.f64"
fi
cd "$ici/.."
cargo build -q --release --locked -p bitume --example strategie_stands
for moteur in node systeme; do
  "$CARGO_TARGET_DIR/release/examples/strategie_stands" $moteur "$out/cas.f64" "$out/rust-$moteur.f64"
  cmp "$out/$moteur.f64" "$out/rust-$moteur.f64"
done
if cmp -s "$out/node.f64" "$out/systeme.f64"; then echo "Node et JavaScriptCore s'accordent"; else echo "Node et JavaScriptCore diffèrent entre eux"; fi
echo "Stratégie des stands identique : $(($(stat -f %z "$out/node.f64") / 8)) nombres comparés par moteur"
