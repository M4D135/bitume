#!/bin/bash
# Chronométrage par secteurs : le module d'origine sous Node et sous JavaScriptCore, puis le Rust, sur les mêmes appels.
# Usage, après env.sh : controles/comparer-chronometrage.sh [DOSSIER]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/chronometrage}
module="$REF_BITUME/src/chronometrage.js"
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
mkdir -p "$out"
cd "$ici/.."
cargo build -q --release --locked -p bitume --example chronometrage
# Deux suites d'appels indépendantes : celle de l'auteur (courses, tirages) et celle de la relecture.
node "$ici/chronometrage-entrees.mjs" "$REF_BITUME" "$out/entrees.f64"
node "$ici/chronometrage-relecture.mjs" "$REF_BITUME" "$out/relecture-entrees.f64"
for suite in "" relecture-; do
  node "$ici/chronometrage-ref.js" "$module" "$out/${suite}entrees.f64" "$out/${suite}node.f64"
  "$jsc" "$ici/chronometrage-ref.js" -- "$module" "$out/${suite}entrees.f64" "$out/${suite}jsc.f64"
  "$CARGO_TARGET_DIR/release/examples/chronometrage" "$out/${suite}entrees.f64" "$out/${suite}rust.f64"
  cmp "$out/${suite}node.f64" "$out/${suite}jsc.f64"
  cmp "$out/${suite}node.f64" "$out/${suite}rust.f64"
  echo "Chronométrage identique : $(stat -f %z "$out/${suite}rust.f64") octets, Node = JavaScriptCore = Rust"
done
