#!/bin/zsh
set -eu
build=${1:?Indiquer le même répertoire que lors de la compilation}
build=${build:A}
shift
cd "${0:A:h}/.."
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 -fobjc-arc -Wall -Wextra -Werror -O3 -I . tests/prairie-pixels.mm -framework Metal -framework MetalKit -framework Foundation -framework QuartzCore -framework AppKit -framework CoreGraphics -framework CoreText -framework GameController -framework CoreHaptics -framework AVFoundation -framework AudioToolbox -framework ImageIO -framework Security -framework JavaScriptCore -o "$build/prairie-pixels"
codesign --force --sign - --timestamp=none --entitlements physique/jit.plist "$build/prairie-pixels"
"$build/prairie-pixels" "$build/BITUME.app/Contents/Resources" "$@"
