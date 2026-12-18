#!/bin/zsh
# Tests CPU à lancer après compiler.zsh, sans fenêtre, GPU ni sortie audio.
set -eu
build=${1:?Indiquer le même répertoire que lors de la compilation de BITUME.app}
BUILD=${build:A}
cd "${0:A:h}/../../.."
ressources="$BUILD/BITUME.app/Contents/Resources"
if [[ ! -s "$ressources/index.txt" ]]; then
    echo "Compiler BITUME.app ou exporter ses ressources dans le même répertoire de compilation." >&2
    exit 1
fi
export TMPDIR="$BUILD"
flags=(-std=c++20 -O3 -Wall -Wextra -Werror -I natif/macos)
xcrun clang++ "${flags[@]}" natif/macos/tests/course-native.cpp -framework AudioToolbox -o "$BUILD/course-native"
"$BUILD/course-native" "$ressources"
xcrun clang++ -O3 -std=c++20 -I natif/macos natif/macos/tests/prairie-native.cpp -o "$BUILD/prairie-native"
"$BUILD/prairie-native" "$ressources" natif/macos
xcrun clang++ "${flags[@]}" -fobjc-arc natif/macos/tests/manette.mm \
    -framework Foundation -framework GameController -o "$BUILD/manette-native"
"$BUILD/manette-native"
xcrun clang++ "${flags[@]}" natif/macos/tests/cadence.cpp -o "$BUILD/cadence"
"$BUILD/cadence"
xcrun clang++ "${flags[@]}" natif/macos/tests/essence.cpp -o "$BUILD/essence"
"$BUILD/essence"
node natif/macos/tests/prise.cjs
node natif/macos/tests/matieres.cjs
node natif/macos/tests/allees.cjs "$ressources"
