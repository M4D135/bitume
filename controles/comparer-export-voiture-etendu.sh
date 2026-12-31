#!/bin/bash
# Export de la voiture hors de son entrée unique, l'original intact sous Node 24 contre le Rust, au bit près :
# abri du ciel sur des soupes de triangles, carènes et tubes tirés au sort, puis d'autres livrées et d'autres numéros
# (étapes en f64 avant l'abri). Le jeu n'exporte que la livrée du joueur.
# Usage, après env.sh : controles/comparer-export-voiture-etendu.sh [DOSSIER]
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/export-voiture-etendu}
mkdir -p "$out"
cd "$ici/.."
cargo build -q --release --locked -p bitume --example export_etapes --example abri --example carene_node
exemples="$CARGO_TARGET_DIR/release/examples"
for graine in 1 2 3 4 5 6; do
  node "$ici/abri-ref.cjs" "$out/abri.bin" $graine
  "$exemples/abri" "$out/abri.bin"
  node "$ici/carene-node-ref.cjs" "$out/carenes.bin" $graine
  "$exemples/carene_node" "$out/carenes.bin"
done
# Témoin du banc : avec les puissances du client web, les carènes doivent différer.
if "$exemples/carene_node" "$out/carenes.bin" client >/dev/null 2>&1; then
  echo "les deux variantes de puissance ne se distinguent pas"
  exit 1
fi
rm "$out/abri.bin" "$out/carenes.bin"
# Nom, couleur, seconde, casque, combinaison, numéro. « refus » : l'original et le Rust s'arrêtent au même contrôle.
while read -r nom couleur seconde casque combinaison numero; do
  t="$out/$nom"
  if [ ! -f "$t/etapes.bin" ]; then
    node "$ici/export-voiture-ref.cjs" "$t" sans-abri \
      "{\"couleur\":[$couleur],\"seconde\":[$seconde],\"casque\":[$casque],\"combinaison\":[$combinaison],\"numero\":$numero}" >"$t.txt" ||
      { tail -5 "$t.txt"; exit 1; }
  fi
  "$exemples/export_etapes" "$t.rust" "$couleur" "$seconde" "$casque" "$combinaison" "$numero" >"$t.rust.txt"
  refus=$(grep -h '^refus' "$t.txt" "$t.rust.txt" | tr '\n' ' ' || true)
  node "$ici/export-voiture-ecarts.cjs" "$t/etapes.bin" "$t.rust" >"$t.ecarts" || { cat "$t.ecarts"; exit 1; }
  echo "$nom : $refus$(tail -1 "$t.ecarts")"
done <<'CAS'
rouge-27 0.9,0.05,0.05 0.92,0.92,0.9 0.1,0.25,0.75 0.2,0.3,0.4 27
bleue-2 0.1,0.25,0.75 0.95,0.93,0.88 0.95,0.78,0.1 0.95,0.93,0.88 2
jaune-14 0.95,0.78,0.08 0.08,0.08,0.09 0.08,0.08,0.09 0.08,0.08,0.09 14
invite-36 0.93,0.93,0.95 0.12,0.28,0.78 0.86,0.1,0.08 0.12,0.28,0.78 36
unie-58 0.86,0.1,0.08 0.86,0.1,0.08 0.86,0.1,0.08 0.86,0.1,0.08 58
noire-0 0,0,0 0,0,0 0,0,0 0,0,0 0
seuil-907 0.04045,0.04046,0.04044 1,1,1 0.5,0.5,0.5 1,0,1 907
CAS
