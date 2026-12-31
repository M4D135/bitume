#!/bin/zsh
# Compare le décor de Marseille traduit en Rust aux modules d'origine exécutés par Node, au bit près.
#   . env.sh ; controles/comparer-decor-marseille.sh [cas...]
set -eu
cd "${0:h}/.."
sorties=$SORTIES/decor-marseille
rm -rf $sorties
mkdir -p $sorties
# Les données embarquées viennent bien des sources.
node controles/extraire-marseille.mjs $REF_BITUME $sorties/donnees > /dev/null
diff -r $sorties/donnees bitume/decors/marseille
node controles/decor-marseille-entrees.mjs $sorties/entrees
cargo build --release --locked --offline -q -p bitume --example decor_marseille
cas=($@)
(( $# )) || cas=($sorties/entrees/*.f64(:t:r))
total=0
echec=0
for nom in $cas; do
  bilan=$(node controles/decor-marseille-ref.cjs $REF_BITUME $sorties/entrees/$nom.f64 $sorties/$nom-node.f64)
  $CARGO_TARGET_DIR/release/examples/decor_marseille $sorties/entrees/$nom.f64 $sorties/$nom-rust.f64
  if cmp $sorties/$nom-node.f64 $sorties/$nom-rust.f64; then
    total=$((total + $(stat -f %z $sorties/$nom-rust.f64) / 8))
    print "$nom : $bilan identiques"
    [[ -n ${GARDER:-} ]] || rm $sorties/$nom-node.f64 $sorties/$nom-rust.f64
  else
    echec=1
  fi
done
(( echec )) && { print "ÉCARTS" ; exit 1 }
print "Décor de Marseille : $total nombres identiques"
