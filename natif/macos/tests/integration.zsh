#!/bin/zsh
set -eu
build=${1:?Indiquer le même répertoire que lors de la compilation}
build=${build:A}
cd "${0:A:h}/.."
ressources="$build/BITUME.app/Contents/Resources"
flags=(-arch arm64 -std=c++20 -mmacosx-version-min=15.0 -fobjc-arc -Wall -Wextra -Werror -O3 -I . -framework Foundation -framework JavaScriptCore)
for nom in championnat route physique physique-salon physique-relais tour realisateur seance explosion graphismes demo; do
    frameworks=()
    if [[ "$nom" == "realisateur" ]];then
        frameworks=(-framework Metal)
    elif [[ "$nom" == "seance" || "$nom" == "explosion" || "$nom" == "graphismes" || "$nom" == "demo" ]];then
        frameworks=(-framework Metal -framework MetalKit -framework QuartzCore -framework AppKit -framework CoreGraphics -framework CoreText -framework GameController -framework CoreHaptics -framework AVFoundation -framework AudioToolbox -framework ImageIO -framework Security)
    fi
    xcrun --sdk macosx clang++ "${flags[@]}" "tests/$nom.mm" "${frameworks[@]}" -o "$build/test-$nom"
    codesign --force --sign - --timestamp=none --entitlements physique/jit.plist "$build/test-$nom"
    if [[ "$nom" == "seance" && -n "${2:-}" ]];then
        mkdir -p "$2"
        "$build/test-$nom" "$ressources" "$2"
    else
        "$build/test-$nom" "$ressources"
    fi
done
xcrun clang++ -O3 -std=c++20 -Wall -Wextra -Werror -I . tests/son.cpp -framework AudioToolbox -o "$build/test-son"
"$build/test-son"
xcrun clang++ -O3 -std=c++20 -Wall -Wextra -Werror -I . tests/radio.cpp -framework AudioToolbox -o "$build/test-radio"
"$build/test-radio"
xcrun clang++ -O3 -std=c++20 -Wall -Wextra -Werror -fobjc-arc -I . tests/faune.mm -framework Foundation -o "$build/test-faune"
"$build/test-faune" "$ressources"
