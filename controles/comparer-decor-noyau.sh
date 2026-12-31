#!/bin/bash
# Assemblage du décor : src/decor.js et le Rust bâtissent les mêmes circuits. Aucune tolérance : cmp.
# Usage, après env.sh : [MOTEUR=systeme] controles/comparer-decor-noyau.sh [court | relecture | CAS…]
# Sans argument, tous les cas de decor-noyau-cas.mjs ; « court » se limite aux réglages des clients natifs,
# « relecture » aux valeurs limites et aux graines ajoutées à la relecture.
# MOTEUR=node (défaut) : Node, référence de la construction. MOTEUR=systeme : JavaScriptCore, qui bâtit aujourd'hui le
# décor du client Mac ; le Rust prend alors les fonctions mathématiques du système.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
cd "$ici/.."
out=$(mktemp -d "${SORTIES:-${TMPDIR:-/tmp}}/decor-noyau.XXXXXX")
trap 'rm -rf -- "${out:?}"' EXIT
moteur=${MOTEUR:-node}
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
if [ -z "${BANC:-}" ]; then
  # Le soleil et les ouvrages couverts suivent la bibliothèque mathématique choisie à la compilation.
  if [ "$moteur" = node ]; then variante=(--features reference-node); else variante=(); fi
  cargo build -q --release --locked -p bitume --example decor ${variante[@]+"${variante[@]}"}
  cp "$CARGO_TARGET_DIR/release/examples/decor" "$out/decor"
  BANC="$out/decor"
fi
reference() {
  if [ "$moteur" = node ]; then node "$ici/decor-noyau-ref.js" "$@"; else "$jsc" "$ici/decor-noyau-ref.js" -- "$@"; fi
}
if [ $# -gt 0 ] && [ "$1" != court ] && [ "$1" != relecture ]; then
  printf '%s\n' "$@" >"$out/cas"
else
  node "$ici/decor-noyau-cas.mjs" "$@" >"$out/cas"
fi
total=0 appels=0 echecs=0
while IFS= read -r ligne <&3; do
  IFS='|' read -r -a cas <<<"$ligne"
  if ! reference "$REF_BITUME" "$out/node.bin" "${cas[@]}" >"$out/node.txt" 2>"$out/erreur"; then
    # Certaines graines n'ont aucun tracé : l'original les refuse.
    if grep -q 'aucun tracé valide' "$out/erreur" "$out/node.txt"; then echo "sans tracé : $ligne"; continue; fi
    cat "$out/node.txt" "$out/erreur"; exit 1
  fi
  "$BANC" "$moteur" "$out/rust.bin" "${cas[@]}" >"$out/rust.txt"
  if cmp -s "$out/node.bin" "$out/rust.bin"; then
    n=$(sed -n 's/ valeurs$//p' "$out/rust.txt")
    total=$((total + n)) appels=$((appels + 1))
    [ -n "${MUET:-}" ] || echo "$n valeurs identiques : $ligne"
  else
    echo "DIFFÉRENT : $ligne"
    [ -n "${MUET:-}" ] || node "$ici/decor-noyau-ecart.mjs" "$out/node.bin" "$out/rust.bin" || true
    echecs=$((echecs + 1))
    [ -z "${ARRET:-}" ] || exit 1
  fi
done 3<"$out/cas"
if [ $echecs -gt 0 ]; then echo "$echecs appels différents"; exit 1; fi
echo "Décor identique à $moteur : $total valeurs comparées en $appels appels"
