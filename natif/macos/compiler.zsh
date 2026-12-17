#!/bin/zsh
set -eu
build=${1:?Indiquer le répertoire de compilation}
bundle="${build:A}/BITUME.app/Contents"
cd "${0:A:h}"
mkdir -p "$bundle/MacOS" "$bundle/Resources"
if [[ "${2:-}" != "--sans-export" ]]; then
  node export.cjs "$bundle/Resources"
fi
cp Piste.metal "$bundle/Resources/"
cp Info.plist "$bundle/"
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 \
  -fobjc-arc -Wall -Wextra -Werror -O3 BITUME.mm -framework Metal -framework MetalKit \
  -framework Foundation -framework QuartzCore -framework AppKit -framework CoreGraphics -framework CoreText \
  -framework GameController -framework AudioToolbox -framework ImageIO -o "$bundle/MacOS/BITUME"
mkdir -p "$build/BITUME.iconset"
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 \
  -fobjc-arc -Wall -Wextra -Werror -O2 Icone.mm -framework AppKit -framework CoreGraphics -framework CoreText -o "$build/icone"
"$build/icone" "$build/BITUME.iconset"
iconutil -c icns "$build/BITUME.iconset" -o "$bundle/Resources/BITUME.icns"
codesign --force --sign - --timestamp=none "${bundle:h}"
codesign --verify --strict "${bundle:h}"
