#!/bin/bash
# Compare les gerbes d'eau, la faune et les ramures au C++ d'origine, après avoir chargé env.sh :
#   mac      Gerbes.hpp, Faune.hpp et Canopee.hpp compilés comme le client Mac (arm64, -O3, FMA, simd
#            d'Apple) ; un faux encodeur Metal note les commandes de la faune ;
#   windows  les mêmes, la faune tirée par partage.cjs, compilés par le clang du client Windows (x86-64,
#            -O2, simd du projet), des deux côtés sous Rosetta avec la bibliothèque mathématique de macOS.
# Les entrées sont des courses jouées par le moteur d'origine, la faune exportée des neuf circuits et
# des cas tirés au hasard. Sans aucune tolérance.
# COUVERTURE=1 mesure aussi la part de l'original exécutée.
# VIVANTS_GRAINE=n rejoue les seuls cas tirés au hasard, avec d'autres tirages.
# VIVANTS_SOURCES : une copie fautive de bitume/src, pour effets-vivants-fautes.py.
set -euo pipefail
# Une seule place dans la file des calculs pour tout le banc.
[ -n "${VIVANTS_FILE:-}" ] || ! command -v lourd >/dev/null || VIVANTS_FILE=1 exec lourd "$0"
ici=$(cd "$(dirname "$0")" && pwd)
natif=$REF_BITUME/natif
d=$SORTIES/vivants; res=$SORTIES/ressources; mkdir -p "$d/essai-mac" "$d/essai-windows"
if [ ! -s "$res/formes.btd" ]; then
  node "$natif/macos/export.cjs" "$res" > "$SORTIES/export.log"
  node "$natif/macos/decor.cjs" "$res" > "$SORTIES/decor.log"
fi
if [ ! -s "$res/physique-p65.js" ]; then node "$natif/macos/physique/export.cjs" "$res" >> "$SORTIES/export.log"; fi
# Une faute volontaire se juge sur les cas tirés au hasard, puis au besoin sur tout le banc.
entrees=$d/entrees${VIVANTS_GRAINE:-}.bin
if [ ! -x "$d/entrees" ] || [ "$ici/effets-vivants-entrees.mm" -nt "$d/entrees" ]; then
  xcrun clang++ -arch arm64 -std=c++20 -fobjc-arc -O2 -I"$natif/macos" "$ici/effets-vivants-entrees.mm" \
    -framework Metal -framework Foundation -framework JavaScriptCore -o "$d/entrees.neuf"
  # Comme compiler.zsh : sans cette habilitation, JavaScriptCore interprète tout.
  codesign --force --sign - --timestamp=none --entitlements "$natif/macos/physique/jit.plist" "$d/entrees.neuf" 2>/dev/null
  mv "$d/entrees.neuf" "$d/entrees"
fi
if [ ! -s "$entrees" ] || [ "$d/entrees" -nt "$entrees" ]; then
  "$d/entrees" "$res" "$entrees.part" ${VIVANTS_GRAINE:+hasard}; mv "$entrees.part" "$entrees"
fi
if [ -z "${VIVANTS_SOURCES:-}" ] || [ ! -x "$d/ref-windows" ]; then
  mac=(xcrun clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -O3 -fobjc-arc -I"$natif/macos" "$ici/effets-vivants-ref.mm" -framework Foundation)
  "${mac[@]}" -o "$d/ref-mac.neuf"
  node "$natif/windows/partage.cjs" "$d"
  # -fmath-errno est le défaut de MinGW : chaque sinf et cosf reste un appel.
  "$LLVM_MINGW/bin/clang++" -x c++ --target=x86_64-apple-macos15 -isysroot "$(xcrun --sdk macosx --show-sdk-path)" -std=c++20 -O2 \
    -DNOMINMAX -fmath-errno -I"$d" -I"$natif/windows" -I"$natif/macos" -c "$ici/effets-vivants-ref.mm" -o "$d/ref-windows.o"
  xcrun clang++ -arch x86_64 "$d/ref-windows.o" -o "$d/ref-windows.neuf"
  mv "$d/ref-mac.neuf" "$d/ref-mac"; mv "$d/ref-windows.neuf" "$d/ref-windows"
fi
# Les modules seuls, pour l'architecture demandée. Rust n'a pas ici la cible x86_64-apple-darwin :
# celle d'iOS Intel produit le même code, vtool la déclare pour macOS.
sources=${VIVANTS_SOURCES:-$ici/../bitume/src}
r=$d/rust; [ -z "${VIVANTS_SOURCES:-}" ] || r=$d/rust-faute
crates=$(ls -d "${CARGO_HOME:-$HOME/.cargo}"/registry/src/*/ | head -1)
seul() { # dossier, cible
  local o=$1 c=(rustc -A warnings --edition 2024 -O --target "$2" --out-dir "$1" -L "$1"); mkdir -p "$o/src"
  if [ ! -s "$o/libminiz_oxide.rlib" ]; then
    printf '#[repr(C, align(16))]\n#[derive(Clone, Copy, Default, PartialEq, Debug)]\npub struct V4(pub [f32; 4]);\n' > "$o/v4.rs"
    "${c[@]}" --crate-type rlib --crate-name ferro_rendu "$o/v4.rs"
    rustc -A warnings --edition 2021 -O --target "$2" --out-dir "$o" --crate-type rlib --crate-name adler2 "$crates"/adler2-*/src/lib.rs
    rustc -A warnings --edition 2021 -O --target "$2" --out-dir "$o" -L "$o" --crate-type rlib --crate-name miniz_oxide \
      --cfg 'feature="with-alloc"' --extern adler2="$o/libadler2.rlib" "$crates"/miniz_oxide-0.9.*/src/lib.rs
  fi
  rm -rf "$o/src"; mkdir "$o/src"
  cp -R "$sources"/{monde,gerbes.rs,faune.rs,faune,canopee.rs,canopee} "$o/src/"
  printf 'pub mod canopee;\npub mod faune;\npub mod gerbes;\npub mod monde;\n' > "$o/src/lib.rs"
  "${c[@]}" --crate-type rlib --crate-name bitume --extern ferro_rendu="$o/libferro_rendu.rlib" \
    --extern miniz_oxide="$o/libminiz_oxide.rlib" "$o/src/lib.rs"
  "${c[@]}" --crate-name effets --extern bitume="$o/libbitume.rlib" --extern ferro_rendu="$o/libferro_rendu.rlib" "$ici/../bitume/examples/effets.rs"
}
comparer() { # variante, programme Rust
  local n
  if ! n=$("$d/ref-$1" "$entrees" "$d/essai-$1" | tee >(wc -c > "$r/octets") | cmp - <("$2" "$1" "$entrees" 2>/dev/null) 2>&1); then
    echo "$1 : ÉCART $n"; return 1
  fi
  sleep 0.2
  echo "$1 : $(($(cat "$r/octets"))) octets identiques"
}
# Une faute volontaire est jugée au premier écart.
echec=0; rate() { echec=1; [ -z "${VIVANTS_SOURCES:-}" ] || exit 1; }
seul "$r/arm" aarch64-apple-darwin
comparer mac "$r/arm/effets" || rate
seul "$r/x86" x86_64-apple-ios
vtool -set-build-version macos 15.0 15.0 -replace -output "$r/x86/effets-macos" "$r/x86/effets" 2>/dev/null
codesign -f -s - "$r/x86/effets-macos" 2>/dev/null
comparer windows "$r/x86/effets-macos" || rate
if [ -n "${COUVERTURE:-}" ]; then
  # Un programme à part : les compteurs changent les arrondis que clang choisit.
  "${mac[@]}" -fprofile-instr-generate -fcoverage-mapping -o "$d/ref-couverture"
  LLVM_PROFILE_FILE="$d/profil.brut" "$d/ref-couverture" "$entrees" "$d/essai-mac" > /dev/null
  xcrun llvm-profdata merge -o "$d/profil" "$d/profil.brut"
  cov() { xcrun llvm-cov "$@" "$d/ref-couverture" -instr-profile="$d/profil" "$natif"/macos/{Gerbes,Faune,Canopee}.hpp; }
  cov report; cov show -show-branches=count > "$SORTIES/couverture-effets-vivants.txt"
  rm "$d/profil.brut" "$d/profil" "$d/ref-couverture"
fi
exit $echec
