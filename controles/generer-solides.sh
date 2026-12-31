#!/bin/bash
# Régénère les tables de solides : generer-solides.sh [SORTIE] (bitume/solides par défaut).
# Le jeu d'origine monte ses neuf circuits dans les trois moteurs JavaScript, puis
# l'exemple Rust range ses appels PhysX et ses obstacles dans un fichier .sol par circuit.
set -eu
cd "$(dirname "$0")/.."
. controles/solides-hotes.sh
sortie=${1:-bitume/solides}
releves="$SORTIES/releves"
test -x "$NODE_X64" || { echo "NODE_X64 : il faut un Node 24 x86-64 pour les tables de Windows"; exit 1; }
assembler_jeu
for m in node-x64 jsc node; do mkdir -p "$releves/$m"; hote $m relever "$releves/$m"; done
cargo build --release --offline -q -p bitume --example solides
mkdir -p "$sortie"
"$CARGO_TARGET_DIR/release/examples/solides" ecrire "$releves/node-x64" "$releves/jsc" "$releves/node" "$sortie"
