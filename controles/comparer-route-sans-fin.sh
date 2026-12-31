#!/bin/bash
# Route sans fin et circulation : les modules d'origine sous Node et sous JavaScriptCore, puis le Rust avec les
# fonctions Math de chacun, sur les mêmes demandes ; enfin le générateur C++ du client Mac. Aucune tolérance : cmp partout.
# Usage, après env.sh : controles/comparer-route-sans-fin.sh [DOSSIER] [ROUTES PAR LOT] [LOTS] [GRAINE DU BANC]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/route-sans-fin}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
rm -rf "${out:?}/entrees"
mkdir -p "$out"
node "$ici/route-sans-fin-entrees.mjs" "$out/entrees" "${2:-12}" "${3:-4}" "${4:-20261223}"
cd "$ici/.."
cargo build -q --release --locked -p bitume --example route_sans_fin
rust="$CARGO_TARGET_DIR/release/examples/route_sans_fin"
total=0
for lot in "$out"/entrees/*.f64; do
  nom=$(basename "$lot" .f64)
  decor=()
  [ "$nom" != decor ] || decor=(decor)
  node "$ici/route-sans-fin-ref.js" "$REF_BITUME" "$lot" "$out/node.f64" "${decor[@]+"${decor[@]}"}" >/dev/null
  "$rust" node "$lot" "$out/rust.f64" "${decor[@]+"${decor[@]}"}" >/dev/null
  cmp "$out/node.f64" "$out/rust.f64"
  nombre=$(($(stat -f %z "$out/rust.f64") / 8))
  total=$((total + nombre))
  # Les carrosseries ne se fabriquent que sous Node, à la construction.
  if [ "$nom" = modeles ]; then
    echo "$nom : $nombre nombres identiques à Node"
    continue
  fi
  "$jsc" "$ici/route-sans-fin-ref.js" -- "$REF_BITUME" "$lot" "$out/jsc.f64" "${decor[@]+"${decor[@]}"}" >/dev/null
  "$rust" systeme "$lot" "$out/rust.f64" "${decor[@]+"${decor[@]}"}" >/dev/null
  cmp "$out/jsc.f64" "$out/rust.f64"
  meme=différents
  if cmp -s "$out/node.f64" "$out/jsc.f64"; then meme=identiques; fi
  echo "$nom : $nombre nombres identiques à Node, puis à JavaScriptCore (moteurs $meme entre eux)"
done
# Client Mac : Generateur.hpp d'origine, compilé comme le client, face au fil de fond et à la fenêtre typée du Rust.
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -fobjc-arc -O3 -I"$REF_BITUME/natif/macos" \
  "$ici/route-sans-fin-client.mm" -framework Foundation -framework JavaScriptCore -framework Metal -o "$out/client"
for graine in 0 1 42 18496 987654321 2147483648 4294967295 "${4:-20261223}"; do
  "$out/client" "$REF_BITUME" "$graine" 12 "$out/jsc.f64" >/dev/null
  "$rust" client "$graine" 12 "$out/rust.f64" >/dev/null
  cmp "$out/jsc.f64" "$out/rust.f64"
  nombre=$(($(stat -f %z "$out/rust.f64") / 8))
  total=$((total + nombre))
  echo "client, graine $graine : $nombre nombres identiques au C++"
done
rm -f "$out"/{node,jsc,rust}.f64
echo "Route sans fin identique : $total nombres comparés, les deux moteurs comptés une fois"
