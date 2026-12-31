#!/bin/bash
# Chaussée, météo et conditions de course : les modules d'origine sous Node et sous JavaScriptCore, puis le Rust dans
# ses deux variantes mathématiques, sur les mêmes appels. Usage, après env.sh : controles/comparer-chaussee-meteo.sh [DOSSIER]
# GRAINE=n change les tirages. RUST_SEUL=1 reprend les références déjà écrites dans DOSSIER.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/chaussee-meteo}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
fuseaux=(Europe/Paris America/New_York Australia/Lord_Howe UTC)
mkdir -p "$out"
# PARTIE FUSEAU SORTIE : l'heure locale ne sert qu'aux conditions.
chaque() {
  "$@" chaussee UTC chaussee
  "$@" meteo UTC meteo
  for z in "${fuseaux[@]}"; do "$@" conditions "$z" "conditions-${z//\//-}"; done
}
reference() {
  TZ=$2 node "$ici/chaussee-meteo-ref.js" "$REF_BITUME" "$out" "$1" "$out/$3.node"
  TZ=$2 "$jsc" "$ici/chaussee-meteo-ref.js" -- "$REF_BITUME" "$out" "$1" "$out/$3.jsc" > /dev/null
}
verifier() {
  TZ=$3 "$out/rust-$1" "$out" "$2" "$out/$4.rust-$1"
  cmp "$out/$4.$1" "$out/$4.rust-$1" || echecs=$((echecs + 1))
  octets=$((octets + $(stat -f %z "$out/$4.rust-$1")))
}
if [ -z "${RUST_SEUL:-}" ]; then
  node "$ici/chaussee-meteo-entrees.mjs" "$REF_BITUME" "$out"
  chaque reference
fi
cd "$ici/.."
echecs=0
for moteur in jsc node; do
  options=(); [ $moteur = jsc ] || options=(--features reference-node)
  cargo build -q --release --locked -p bitume ${options[@]+"${options[@]}"} --example chaussee_meteo
  cp "$CARGO_TARGET_DIR/release/examples/chaussee_meteo" "$out/rust-$moteur"
  octets=0
  chaque verifier $moteur
  echo "Rust contre $moteur : $((octets / 8)) valeurs, $echecs flux différents"
done
[ $echecs = 0 ]
