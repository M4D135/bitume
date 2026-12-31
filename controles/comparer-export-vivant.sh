#!/bin/bash
# Animaux, public et sous-bois exportés : natif/macos/decor.cjs intact sous Node, puis le Rust sur le même décor.
# Aucune tolérance : cmp sur tout le flux.
# Usage, après env.sh : controles/comparer-export-vivant.sh [DOSSIER] [court|couverture|formes|etendu]
# REPRENDRE=1 garde la référence déjà calculée dans DOSSIER.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/export-vivant}
mkdir -p "$out"
if [ -z "${REPRENDRE:-}" ] || [ ! -f "$out/attendu.bin" ]; then
  node --max-old-space-size=12000 "$ici/export-vivant-ref.cjs" "$REF_BITUME" "$out" ${2:+"$2"}
fi
cd "$ici/.."
cargo build -q --release --locked -p bitume --example export_vivant
"$CARGO_TARGET_DIR/release/examples/export_vivant" "$out/entrees.bin" "$out/rust.bin"
cmp "$out/attendu.bin" "$out/rust.bin"
rm -f "$out/rust.bin"
echo "Animaux, public et sous-bois identiques : $(stat -f %z "$out/attendu.bin") octets comparés"
