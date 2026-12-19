#!/bin/zsh
set -eu
build=${1:?Indiquer le répertoire de compilation}
bundle="${build:A}/BITUME.app/Contents"
cd "${0:A:h}"
mkdir -p "$bundle/MacOS" "$bundle/Resources"
if [[ "${2:-}" != "--sans-export" ]]; then
  node export.cjs "$bundle/Resources"
  node physique/export.cjs "$bundle/Resources"
  # Conserver aussi les avis du runtime sous forme lisible sans ouvrir le JS.
  node -e 'const fs=require("node:fs"),source=fs.readFileSync("../../src/ferro/physx-runtime.js","utf8");
    const premier=source.indexOf("NVIDIA"),fin=source.indexOf("*/",premier);
    if(premier<0||fin<=premier||fin>30000)throw Error("Avis PhysX introuvables");
    fs.writeFileSync(process.argv[1],source.slice(0,fin+2));' "$bundle/Resources/LICENCES-PhysX.txt"
  node route/civils.cjs "$bundle/Resources"
  mkdir -p "$bundle/Resources/route"
  cp ../../src/{circuit,route-sans-fin,route-sans-fin-fenetre,route-sans-fin-seance}.js route/pont.js "$bundle/Resources/route/"
  node decor.cjs "$bundle/Resources"
fi
cp ../SOURCES.txt "$bundle/Resources/"   # données OpenStreetMap et IGN de Marseille
cat Piste.metal Composition.metal > "$bundle/Resources/Piste.metal"
cp Info.plist "$bundle/"
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 \
  -fobjc-arc -Wall -Wextra -Werror -O3 BITUME.mm -framework Metal -framework MetalKit \
  -framework Foundation -framework QuartzCore -framework AppKit -framework CoreGraphics -framework CoreText -framework Security \
  -framework GameController -framework CoreHaptics -framework AVFoundation -framework AudioToolbox -framework ImageIO -framework JavaScriptCore -o "$bundle/MacOS/BITUME"
mkdir -p "$build/BITUME.iconset"
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 \
  -fobjc-arc -Wall -Wextra -Werror -O2 Icone.mm -framework AppKit -framework CoreGraphics -framework CoreText -o "$build/icone"
"$build/icone" "$build/BITUME.iconset"
iconutil -c icns "$build/BITUME.iconset" -o "$bundle/Resources/BITUME.icns"
codesign --force --sign - --timestamp=none --entitlements physique/jit.plist "${bundle:h}"
codesign --verify --strict "${bundle:h}"
