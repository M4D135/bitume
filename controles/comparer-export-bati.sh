#!/bin/bash
# Décor des circuits, bâti de Marseille et carrosseries civiles : natif/macos/decor.cjs, bati.cjs et route/civils.cjs
# intacts sous Node 24, puis le Rust. Aucune tolérance : cmp sur chaque fichier publié (.btd, .saisons, .faune, .bati,
# .rails, .bin), sur son contenu d'avant compression, sur le journal de l'original et sur les formes du moteur.
# Usage, après env.sh : controles/comparer-export-bati.sh [DOSSIER [CIRCUIT…]]
#   sans circuit, tout le catalogue : six minutes de Node. Le témoin est gardé dans DOSSIER, un par liste de
#   circuits, et refait seulement si on l'efface ou si REFAIRE=1.
#   « etendu » : quinze tracés que le catalogue n'a pas, un par paysage (graine:THÈME:GRAINE:LONGUEUR[:SAUTS]),
#   et le refus des Carpates, dont un objet n'a pas de forme dans le moteur.
#   OPTIONS="--garder-palettes" ou "--bati" : les deux autres usages de l'original (palettes relues, node bati.cjs).
#   OPTIONS="--variantes" : en plus, le bâti de Marseille sur des entrées d'essai (controles/export-bati-ref.cjs).
#   GRAINE=N : d'autres emprises tirées pour --variantes ; le témoin n'en porte pas la marque, prendre un autre DOSSIER.
#   PARTIES="compression civils circuits" : les parties du banc à jouer, toutes par défaut.
#   EXPORT_BATI : un autre binaire que celui de l'espace, pour fautes-export-bati.py.
#   COUVERTURE=1 : part de l'original exécutée, écrite dans DOSSIER/couverture-*.txt.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/export-bati}
shift || true
natif=$REF_BITUME/natif/macos
mkdir -p "$out"
cd "$ici/.."
binaire=${EXPORT_BATI:-}
if [ -z "$binaire" ]; then
  cargo build -q --release --locked -p bitume --example export_bati
  binaire=$CARGO_TARGET_DIR/release/examples/export_bati
fi

parties=" ${PARTIES:-compression civils circuits} "

# Les relevés du tour du Vieux-Port embarqués sont ceux de l'original.
node "$ici/extraire-rive-nord.cjs" "$REF_BITUME" "$out/rive-nord.bin" >/dev/null
cmp "$out/rive-nord.bin" bitume/src/export/bati/rive-nord.bin

if [[ $parties == *" compression "* ]]; then
  # Compression seule, sur des contenus tirés au hasard autour des limites de zlib : celle de Node, puis la variante
  # au hachage d'origine contre la zlib du système.
  if [ -n "${REFAIRE:-}" ] || [ ! -f "$out/deflate/rare-23.6" ]; then
    rm -rf "$out/deflate"
    node "$ici/export-bati-deflate.mjs" "$out/deflate" >/dev/null
  fi
  flux=0
  for f in "$out"/deflate/*.brut; do
    for niveau in 6 9; do
      "$binaire" --compresser $niveau chromium "$f" "$out/deflate.essai"
      cmp "${f%.brut}.$niveau" "$out/deflate.essai"
      flux=$((flux + 1))
    done
  done
  echo "Compression identique à celle de Node : $flux flux"
  python3 - "$out/deflate" "$binaire" "$out/deflate.essai" <<'PY'
import glob, subprocess, sys, zlib
dossier, binaire, essai = sys.argv[1:]
flux = 0
for f in sorted(glob.glob(dossier + "/*.brut")):
    brut = open(f, "rb").read()
    for niveau in (6, 9):
        c = zlib.compressobj(niveau, zlib.DEFLATED, -15, 8)
        subprocess.run([binaire, "--compresser", str(niveau), "glissant", f, essai], check=True)
        if open(essai, "rb").read() != c.compress(brut) + c.flush():
            sys.exit(f"{f} : niveau {niveau}, différent de la zlib {zlib.ZLIB_RUNTIME_VERSION} du système")
        flux += 1
print(f"Variante au hachage d'origine identique à la zlib {zlib.ZLIB_RUNTIME_VERSION} du système : {flux} flux")
PY
  rm -f "$out/deflate.essai"
fi

if [[ $parties == *" civils "* ]]; then
  # Carrosseries civiles.
  mkdir -p "$out/civils/temoin" "$out/civils/rust"
  [ -z "${REFAIRE:-}" ] && [ -f "$out/civils/temoin/break.bin" ] || node "$natif/route/civils.cjs" "$out/civils/temoin" >"$out/civils/temoin.txt"
  "$binaire" "$out/civils/rust" --civils >"$out/civils/rust.txt"
  for f in compacte.bin break.bin; do cmp "$out/civils/temoin/$f" "$out/civils/rust/$f"; done
  cmp "$out/civils/temoin.txt" "$out/civils/rust.txt"
  echo "Carrosseries civiles identiques : $(($(stat -f %z "$out/civils/temoin/break.bin") * 2)) octets"
fi
[[ $parties == *" circuits "* ]] || exit 0

# L'original lit dans son dossier de sortie le nombre de points de chaque axe : les ID.bin de export.cjs.
axes=$out/axes
if [ ! -f "$axes/grand-huit.bin" ]; then
  mkdir -p "$axes.neuf"
  node "$natif/export.cjs" "$axes.neuf" >"$out/axes.txt"
  rm -f "$axes.neuf"/{voiture,cockpit,echappements}.bin
  mv "$axes.neuf" "$axes"
fi
options=${OPTIONS:-}
if [ "${1:-}" = etendu ]; then
  set -- graine:foret:42:3000:1 graine:cote:53:3400 graine:montagne:66:3000:2 graine:islande:79:2600:1 \
    graine:desert:92:3200 graine:asie:105:3000:1 graine:baikal:118:2800 graine:pacifique:131:3400:2 \
    graine:fjord:144:3000 graine:ecosse:170:3200 graine:sierra:183:3000:2 graine:corail:196:2800 \
    graine:andes:209:3400:1 graine:ovale:222:2400 graine:inconnu:235:3000:1
  nom=etendu
  # L'original s'arrête sur le paysage des Carpates avant d'écrire un fichier : le Rust aussi, du même mot.
  refus=graine:carpates:157:2600:1
  mot() { sed -n 's/.*\(Forme FERRO absente [a-z-]*\).*/\1/p' | head -1; }
  if [ -n "${REFAIRE:-}" ] || [ ! -s "$out/refus.txt" ]; then
    rm -rf "$out/refus"; mkdir -p "$out/refus"
    (node "$ici/export-bati-ref.cjs" "$REF_BITUME" "$out/refus" $refus 2>&1 || true) | mot >"$out/refus.txt"
    [ -s "$out/refus.txt" ] && [ -z "$(ls "$out/refus" | grep -v '\.bin$')" ]
  fi
  rm -rf "$out/refus"
  [ "$( ("$binaire" "$out/refus" $refus 2>&1 || true) | mot)" = "$(cat "$out/refus.txt")" ]
  [ -z "$(ls "$out/refus")" ]
  rmdir "$out/refus"
  echo "Refus identique : $(cat "$out/refus.txt")"
else
  nom=$(echo "tout $* $options" | tr -s ' ' '-' | sed 's/-$//; s/^tout-\(.\)/\1/')
fi
temoin=$out/temoin-$nom rust=$out/rust-$nom
garder=
if [[ " $options " == *" --garder-palettes "* ]]; then
  # Les palettes à garder sont celles d'un export ordinaire des mêmes circuits.
  garder=$out/temoin-$(echo "tout $*" | tr -s ' ' '-' | sed 's/-$//; s/^tout-\(.\)/\1/')
  [ -f "$garder/journal.txt" ] || OPTIONS= EXPORT_BATI="$binaire" COUVERTURE= "$0" "$out" "$@" >/dev/null
fi
if [ -n "${REFAIRE:-}" ] || [ ! -f "$temoin/journal.txt" ]; then
  rm -rf "$temoin"; mkdir -p "$temoin"
  cp "$axes"/*.bin "$temoin/"
  [ -z "$garder" ] || cp "$garder"/*.saisons "$temoin/"
  # shellcheck disable=SC2086
  node --max-old-space-size=8000 "$ici/export-bati-ref.cjs" "$REF_BITUME" "$temoin" "--formes=$temoin/formes.f32" \
    ${COUVERTURE:+"--couverture=$out/couverture-$nom.txt"} $options "$@"
  rm -f "$temoin"/*.bin
fi
rm -rf "$rust"; mkdir -p "$rust"
if [[ " $options " == *" --garder-palettes "* ]]; then cp "$temoin"/*.saisons "$rust/"; fi
if [[ " $options " == *" --variantes "* ]]; then cp "$temoin"/variantes.txt "$temoin"/*.complement "$rust/"; fi
# shellcheck disable=SC2086
"$binaire" "$rust" "--formes=$rust/formes.f32" $options "$@"
diff <(cd "$temoin" && ls) <(cd "$rust" && ls)
octets=0
for f in "$temoin"/*; do
  cmp "$f" "$rust/$(basename "$f")"
  octets=$((octets + $(stat -f %z "$f")))
done
echo "Export identique (${*:-catalogue entier}${options:+, $options}) : $(ls "$temoin" | wc -l | tr -d ' ') fichiers, $octets octets"
