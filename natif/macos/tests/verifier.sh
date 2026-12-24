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
xcrun clang++ "${flags[@]}" natif/macos/tests/manette-commune.cpp -o "$BUILD/manette-commune"
"$BUILD/manette-commune"
xcrun clang++ "${flags[@]}" natif/macos/tests/cadence.cpp -o "$BUILD/cadence"
"$BUILD/cadence"
xcrun clang++ "${flags[@]}" natif/macos/tests/presence.cpp -o "$BUILD/presence"
"$BUILD/presence"
xcrun clang++ "${flags[@]}" natif/macos/tests/essence.cpp -o "$BUILD/essence"
"$BUILD/essence"
xcrun clang++ "${flags[@]}" natif/macos/tests/passage.cpp -o "$BUILD/passage"
"$BUILD/passage"
xcrun clang++ "${flags[@]}" natif/macos/tests/gerbes.cpp -o "$BUILD/gerbes"
"$BUILD/gerbes"
xcrun clang++ "${flags[@]}" natif/macos/tests/feuilles.cpp -o "$BUILD/feuilles"
"$BUILD/feuilles"
xcrun clang++ "${flags[@]}" natif/macos/tests/feux.cpp -o "$BUILD/feux"
"$BUILD/feux"
xcrun clang++ "${flags[@]}" natif/macos/tests/scene.cpp -o "$BUILD/scene"
"$BUILD/scene"
# Son : mélange, radio, timbre du moteur et de la pluie. Aucune sortie ouverte.
for essai in son radio timbre; do
    xcrun clang++ "${flags[@]}" natif/macos/tests/$essai.cpp -framework AudioToolbox -o "$BUILD/essai-$essai"
    "$BUILD/essai-$essai"
done
# Mise à jour depuis le jeu : serveur et jeu d'essai, tous deux sur ce Mac.
xcrun clang++ -std=c++20 -O1 -g -fsanitize=address,undefined -Wall -Wextra -Werror -I natif/macos natif/macos/tests/miseajour.cpp -o "$BUILD/essai-miseajour"
"$BUILD/essai-miseajour"
xcrun clang++ -std=c++20 -O1 -g -fobjc-arc -fsanitize=address,undefined -Wall -Wextra -Werror -Wno-unused-parameter -I natif/macos natif/macos/tests/miseajour-mac.mm \
    -framework AppKit -framework Security -o "$BUILD/essai-miseajour-mac"
"$BUILD/essai-miseajour-mac"
node natif/macos/tests/prise.cjs
node natif/macos/tests/matieres.cjs
node natif/macos/tests/abri.cjs "$ressources"
node natif/macos/tests/allees.cjs "$ressources"
node natif/macos/tests/fetes.cjs "$ressources"
# Archive du bâti de Marseille : emprises, normales, façades, faces coplanaires.
node natif/macos/tests/bati.cjs "$ressources"
# Scènes animées : arrêt au stand, incendie, éjection, grêle et coût par pas.
node natif/macos/tests/scene.cjs "$ressources"
