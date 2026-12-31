#!/bin/bash
# Lot web-poste-mains-roues : l'original Node (modules tels quels, depuis $REF_BITUME)
# et l'exemple Rust écrivent le même flux f64 ; cmp tranche, sans tolérance.
# usage, après env.sh : controles/comparer-web-poste-mains-roues.sh [couverture]
# GRAINES="1 2 3" remplace les graines comparées.
set -euo pipefail
cd "$(dirname "$0")/.."
out=${SORTIES:?}/web-poste-mains-roues
mkdir -p "$out"
couverture=
for a in "$@"; do case $a in couverture) couverture=1 ;; *) echo "option inconnue : $a" >&2; exit 2 ;; esac; done
lourd cargo build --quiet --release --locked -p bitume --example poste_mains
for g in ${GRAINES:-1 2 3}; do
  if [ -n "$couverture" ]; then export NODE_V8_COVERAGE="$out/v8-$g"; fi
  GRAINE=$g node controles/web-poste-mains-roues-ref.mjs "$out/original-$g.bin"
  GRAINE=$g "$CARGO_TARGET_DIR/release/examples/poste_mains" "$out/rust-$g.bin" "$out/original-$g.bin.surfaces"
  unset NODE_V8_COVERAGE
  cmp "$out/original-$g.bin" "$out/rust-$g.bin"
  echo "graine $g : identique ($(wc -c < "$out/rust-$g.bin" | tr -d ' ') octets)"
done
if [ -n "$couverture" ]; then
  node controles/couverture-v8.mjs "$out/v8-1" src/poste/suspension.js src/poste/pneus.js src/poste/gouttes.js
fi
