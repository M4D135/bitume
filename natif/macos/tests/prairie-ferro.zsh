#!/bin/zsh
set -eu
build=${1:A}
ressources=${2:-"$build/BITUME.app/Contents/Resources"}
[[ -d "$build" && -f "$ressources/formes.btd" ]] || { print -u2 "Préciser le dossier de compilation et les ressources FERRO exportées"; exit 1; }
ressources=${ressources:A}
cd "${0:A:h:h}"
xcrun clang++ -O3 -Wall -Wextra -Werror -std=c++20 -I. -fobjc-arc -DBITUME_PRAIRIE_FERRO \
  -x objective-c++ tests/prairie-native.cpp -framework Foundation -o "$build/prairie-ferro"
"$build/prairie-ferro" "$ressources" .
node tests/prairie-radiance.cjs "$ressources" >&2
