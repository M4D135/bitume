#!/bin/bash
# Décors des lieux, bâtiments, ovale et paysages : les vrais décors du jeu, bâtis par les modules d'origine sous Node et
# sous JavaScriptCore, puis le Rust avec les fonctions Math de chacun, sur les mêmes appels. Aucune tolérance : cmp.
# Usage, après env.sh : controles/comparer-decor-lieux.sh [DOSSIER] [tout | LOT…]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/decor-lieux}
shift || true
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
mkdir -p "$out"
cd "$ici/.."
cargo build -q --release --locked -p bitume --example decor_lieux
rust="$CARGO_TARGET_DIR/release/examples/decor_lieux"
if [ $# -eq 0 ] || [ "$1" = tout ]; then set -- $(node "$ici/decor-lieux-lots.mjs" "${1:-}"); fi
ref="$ici/decor-lieux-ref.js"
total=0
for lot in "$@"; do
  node "$ref" "$REF_BITUME" "$lot" "$out/entrees.f64" "$out/node.f64" >"$out/releve.txt"
  "$rust" node "$out/entrees.f64" "$out/rust.f64" >/dev/null
  cmp "$out/node.f64" "$out/rust.f64"
  "$jsc" "$ref" -- "$REF_BITUME" "$lot" "$out/entrees.f64" "$out/jsc.f64" >/dev/null
  "$rust" systeme "$out/entrees.f64" "$out/rust.f64" >/dev/null
  cmp "$out/jsc.f64" "$out/rust.f64"
  nombre=$(($(stat -f %z "$out/rust.f64") / 8))
  total=$((total + nombre))
  meme=différents
  if cmp -s "$out/node.f64" "$out/jsc.f64"; then meme=identiques; fi
  echo "$lot : $nombre nombres identiques à Node, puis à JavaScriptCore (moteurs $meme entre eux)"
done
rm -f "$out"/{entrees,node,jsc,rust}.f64 "$out/releve.txt"
echo "Décors des lieux identiques : $total nombres comparés par moteur"
