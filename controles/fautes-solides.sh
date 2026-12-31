#!/bin/bash
# Fautes volontaires, une à la fois, sur une copie : le banc doit les voir.
# Après comparer-solides.sh et etendre-solides.sh : controles/fautes-solides.sh [MOTIF DE NOM]
# Attendues sans effet : le témoin et les deux zéros signés, dont aucune égalité n'atteint
# un résultat (dimensions strictement positives, valeurs absolues ensuite mises au carré).
set -u
cd "$(dirname "$0")/.."
motif=${1:-}
C="$LOT/tmp/fautes"; T="$LOT/tmp/fautes-target"; mkdir -p "$C"
rsync -a --delete --exclude .git "$PORT/" "$C/"; [ -d "$T" ] || cp -cR "$CARGO_TARGET_DIR" "$T"
export CARGO_TARGET_DIR="$T"; cd "$C"
essai(){ # nom fichier avant après
 case $1 in *$motif*) ;; *) return;; esac
 cp $PORT/$2 $C/$2; python3 - "$C/$2" "$3" "$4" <<'P' || { echo "$1 : TEXTE ABSENT"; return; }
import sys
p,a,b=sys.argv[1:];s=open(p).read();assert s.count(a)>=1;open(p,'w').write(s.replace(a,b,1))
P
 touch $C/$2; cargo build --release --offline -q -p bitume --example solides 2>/dev/null || { echo "$1 : NE COMPILE PAS"; cp $PORT/$2 $C/$2; return; }
 vu=""
 for m in jsc node-x64 node; do mkdir -p $C/s/$m
  $T/release/examples/solides flux $m $PORT/bitume/solides $C/s/$m 2>/dev/null || vu="$vu $m:erreur"
  n=0; for f in $SORTIES/releves/$m/*; do cmp -s $f $C/s/$m/$(basename $f) || n=$((n+1)); done; [ $n -gt 0 ] && vu="$vu $m:$n/18-fichiers"
  $T/release/examples/solides obstacles $m $SORTIES/tirages.bin $C/s/o.bin; cmp -s $C/s/o.bin $SORTIES/obstacles-$m.js.bin || vu="$vu $m:tirages"
  for l in $SORTIES/etendu/entree-limites-*.bin; do g=${l##*/entree-}; g=${g%.bin}
   $T/release/examples/solides obstacles $m $l $C/s/o.bin; cmp -s $C/s/o.bin $SORTIES/etendu/js-$g-$m.bin || vu="$vu $m:$g"
  done
 done
 echo "$1 :${vu:- NON DETECTEE}"; cp $PORT/$2 $C/$2; touch $C/$2; }
O=bitume/src/obstacles.rs; S=bitume/src/solides.rs; F=bitume/src/solides/format.rs; M=bitume/src/solides/moteur.rs
essai "témoin sans faute" $O "4096." "4096."
essai "axe vertical croisé inversé" $O "[-arete[2], 0., arete[0]]" "[arete[2], 0., arete[0]]"
essai "plafond de cellules à 2048" $O "> 4096." "> 2048."
essai "cercle contenu, mauvais côté" $O "a.hx - x.abs() < a.hz - z.abs()" "a.hx - x.abs() > a.hz - z.abs()"
essai "portée du sommet stricte" $O "dx * dx + dz * dz <= rayon * rayon" "dx * dx + dz * dz < rayon * rayon"
essai "seuil des arêtes parallèles" $O "< 1e-24" "< 1e-12"
essai "zéro négatif perdu dans min" $M "a.is_sign_negative()" "a.is_sign_positive()"
essai "zéro positif perdu dans max" $M "a.is_sign_positive()" "a.is_sign_negative()"
essai "masque des rochers oublié" $S "VOITURES | DEBRIS | mobiles" "VOITURES | DEBRIS"
essai "terrain sans surface donné en piste" $S '== "terrain"' '== "chaussee"'
essai "frottement du sol en simple" $S "if sol { 0.8 }" "if sol { 0.8f32 as f64 }"
essai "écarts de V8 arm64 ignorés" $F "if m == moteur {" "if m == moteur && m == Moteur::Jsc {"
essai "cosinus x64 avec fusion" $M "Self::V8X64 => fmath::cos(x)" "Self::V8X64 => v8::cos(x)"
essai "hypot système dans V8" $M "_ => fmath::hypot2(x, y)" "_ => systeme::hypot(x, y)"
essai "asin sans borne haute" $S "moteur::min(1., 2. * (w * y - z * x))" "2. * (w * y - z * x)"
essai "ymax <= ymin accepté" $O "(prisme.is_none() && ymax <= ymin)" "(prisme.is_none() && ymax < ymin)"
# Fautes de la relecture.
essai "relecture : cases rangées par ligne" $O $'for x in x0..=x1 {\n                for z in z0..=z1 {' $'for z in z0..=z1 {\n                for x in x0..=x1 {'
essai "relecture : prisme au contact exact" $O "recouvrement <= 1e-10" "recouvrement <= 0."
essai "relecture : signe strict du prisme" $O "let signe = if q >= 0." "let signe = if q > 0."
essai "relecture : signe strict de la boîte" $O $'contact.profondeur {\n                    let signe = if q >= 0.' $'contact.profondeur {\n                    let signe = if q > 0.'
essai "relecture : dernier entier sûr refusé" $O "> ENTIER_SUR" ">= ENTIER_SUR"
essai "relecture : hauteurs tangentes acceptées" $O "let hors = a.ymax <= o.ymin" "let hors = a.ymax < o.ymin"
essai "relecture : caisse contenue à égalité" $O "a.hx - x.abs() < a.hz - z.abs()" "a.hx - x.abs() <= a.hz - z.abs()"
essai "relecture : seuil du cercle" $O "d > 1e-10" "d > 1e-11"
essai "relecture : frottement des rochers" $S "frottement: 0.85" "frottement: 0.8500000000000001"
essai "relecture : face voisine" $S ".get(f as usize)" ".get(f as usize + 1)"
essai "relecture : sommet précédent décalé" $F "i.checked_sub(3).map_or(0, |k| simples[k])" "i.checked_sub(6).map_or(0, |k| simples[k])"
