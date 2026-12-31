#!/bin/bash
# Export du jeu Metal : natif/macos/export.cjs intact sous Node 24, puis le Rust. D'abord les étapes en f64 (formes,
# pièces posées, sommets avant leur abri), puis tous les fichiers publiés. Aucune tolérance : cmp partout.
# Le témoin complet demande plusieurs minutes (abri du ciel en JavaScript) : il est gardé dans DOSSIER et refait
# seulement si on l'efface.
# Usage, après env.sh : controles/comparer-export-voiture.sh [DOSSIER]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/export-voiture}
mkdir -p "$out"
cd "$ici/.."
# Le maillage du gant embarqué est celui de src/main.js.
node "$ici/export-voiture-gant.cjs" "$out/gant.bin" >/dev/null
cmp "$out/gant.bin" bitume/src/export/voiture/gant.bin
cargo build -q --release --locked -p bitume --example exporter --example export_etapes
binaires="$CARGO_TARGET_DIR/release/examples"
if [ ! -f "$out/temoin/etapes.bin" ]; then
  node "$ici/export-voiture-ref.cjs" "$out/temoin" >"$out/temoin.txt"
fi
mkdir -p "$out/rust"
"$binaires/export_etapes" "$out/rust/etapes.bin"
node "$ici/export-voiture-ecarts.cjs" "$out/temoin/etapes.bin" "$out/rust/etapes.bin"
"$binaires/exporter" "$out/rust" >/dev/null
diff <(cd "$out/temoin" && ls) <(cd "$out/rust" && ls)
octets=0
for f in "$out"/temoin/*; do
  cmp "$f" "$out/rust/$(basename "$f")"
  octets=$((octets + $(stat -f %z "$f")))
done
echo "Export identique : $(ls "$out/temoin" | wc -l | tr -d ' ') fichiers, $octets octets"
