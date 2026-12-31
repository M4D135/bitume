#!/bin/bash
# Échappements et feu moteur : le module p65 du client natif, exécuté par
# JavaScriptCore et par Node, contre les deux variantes de Rust.
set -eu
port="$(cd "$(dirname "$0")/.." && pwd)"
dossier=${1:-$SORTIES/echappement}
natif="$REF_BITUME/natif"
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
mkdir -p "$dossier"
cd "$port"
node "$natif/macos/physique/export.cjs" "$dossier"
jeu="$dossier/physique-p65.js"
node controles/echappement-entrees.mjs "$natif/windows/physique.cjs" "$jeu" "$dossier/entrees.f64"
cargo build -q --release -p bitume --example echappement
rust="$CARGO_TARGET_DIR/release/examples/echappement"
node controles/echappement-ref.js "$jeu" "$dossier/entrees.f64" "$dossier/node.f64"
"$jsc" controles/echappement-ref.js -- "$jeu" "$dossier/entrees.f64" "$dossier/jsc.f64"
for moteur in jsc node;do
  variante=${moteur/node/v8}
  "$rust" "$dossier/entrees.f64" "$dossier/rust.f64" "$variante"
  cmp "$dossier/$moteur.f64" "$dossier/rust.f64"
  octets=$(stat -f %z "$dossier/rust.f64")
  test "$octets" -gt 200000000
  echo "BITUME échappements, $moteur : $((octets/8)) valeurs identiques bit à bit"
done
# Les deux références diffèrent : la variante compte.
if cmp -s "$dossier/jsc.f64" "$dossier/node.f64";then echo "Variantes non distinguées" >&2;exit 1;fi
