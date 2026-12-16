#!/bin/zsh
set -eu
cd "${0:A:h}"
rep=$(mktemp -d "${TMPDIR:-/tmp}/bitume-metal.XXXXXXXX")
trap 'rm -f -- "$rep/resolution"; rmdir -- "$rep"' EXIT
xcrun --sdk macosx clang++ -arch arm64 -std=c++20 -mmacosx-version-min=15.0 \
    -fobjc-arc -Wall -Wextra -Werror -O2 resolution.mm -framework Metal -framework Foundation -framework CoreGraphics -framework ImageIO \
    -o "$rep/resolution"
"$rep/resolution" "$PWD/resolution.metal" "${1:-32}" "${2:-hybride}" "${3:-triangles.bin}" "${4:-}"
