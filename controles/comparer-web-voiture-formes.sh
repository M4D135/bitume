#!/bin/bash
# Voiture 1 : formes de la plage 1-963 et rotations sans allocation, Node d'origine contre Rust.
# Usage, après env.sh : controles/comparer-web-voiture-formes.sh [DOSSIER [GRAINE…]]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
# Sources d'origine : si l'appelant n'a pas chargé env.sh, le script le fait lui-même,
# pour que $REF_BITUME, $SORTIES, $CARGO_TARGET_DIR et `lourd` soient toujours ceux du lot.
if [ -z "${REF_BITUME:-}" ] || [ -z "${SORTIES:-}" ] || [ -z "${CARGO_TARGET_DIR:-}" ]; then
  # shellcheck disable=SC1091
  . "$(cd "$ici/../.." && pwd)/env.sh"
fi
out=${1:-$SORTIES/web-voiture-formes}
shift || true
graines=("$@")
if [ ${#graines[@]} -eq 0 ]; then graines=(20261220 20261221 20261222); fi
mkdir -p "$out"
cd "$ici/.."
lourd cargo build -q --release --locked -p bitume --features reference-node --example voiture_formes
binaire="$CARGO_TARGET_DIR/release/examples/voiture_formes"
for graine in "${graines[@]}"; do
  mkdir -p "$out/$graine"
  GRAINE=$graine node "$ici/web-voiture-formes-ref.mjs" "$out/$graine"
  GRAINE=$graine "$binaire" "$out/$graine/rust.bin"
  cmp "$out/$graine/reference.bin" "$out/$graine/rust.bin"
  octets=$(stat -f %z "$out/$graine/reference.bin")
  echo "graine $graine : $octets octets identiques bit à bit"
done
