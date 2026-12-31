#!/bin/bash
# Les deux répertoires de sources sont déjà prêts. Donner les ressources des deux clients.
set -euo pipefail
ici="$(cd "$(dirname "$0")" && pwd)"
dossier="${5:?Répertoire de compilation du T7}"
mkdir -p "$dossier"
for type in original rust;do
    src="$1"
    res="$3"
    liaison=()
    if test "$type" = rust;then
        src="$2"
        res="$4"
        liaison=(-I"${FERRO_RUST_INCLUDE:?}" "${FERRO_RUST_LIB:?}/libbitume.a")
    fi
    mkdir -p "$dossier/$type"
    python3 "$ici/bitume-reflet.py" "$src" "$dossier/$type.mm"
    xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -fobjc-arc -Wall -Wextra -Werror -O3 \
        -I"$src/natif/macos" "$dossier/$type.mm" ${liaison[@]+"${liaison[@]}"} \
        -framework Metal -framework MetalKit -framework Foundation -framework QuartzCore -framework AppKit \
        -framework CoreGraphics -framework CoreText -framework Security -framework GameController -framework CoreHaptics \
        -framework AVFoundation -framework AudioToolbox -framework ImageIO -framework JavaScriptCore -o "$dossier/$type.bin"
    codesign --force --sign - --timestamp=none --entitlements "$src/natif/macos/physique/jit.plist" "$dossier/$type.bin"
    FERRO_IMAGES="$dossier/$type" "$dossier/$type.bin" "$res" >"$dossier/$type.tsv"
done
cmp "$dossier/original.tsv" "$dossier/rust.tsv"
python3 - "$dossier" <<'PY'
import hashlib,sys
from pathlib import Path
d=Path(sys.argv[1])
n=ecarts=0
print("image,pixels,differents,sha256_original,sha256_rust")
for i in range(54):
    a,b=[(d/t/f'{i}.bgra').read_bytes() for t in ('original','rust')]
    assert len(a)==len(b)>0 and len(a)%4==0
    delta=0 if a==b else sum(p!=q for p,q in zip(memoryview(a).cast('I'),memoryview(b).cast('I')))
    ecarts+=delta
    n+=len(a)//4
    print(i,len(a)//4,delta,hashlib.sha256(a).hexdigest(),hashlib.sha256(b).hexdigest(),sep=',')
assert n==396323280 and ecarts==0,(n,ecarts)
PY
