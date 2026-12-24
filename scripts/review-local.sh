#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .review-local
if [ ! -x .review-local/vision ] || [ scripts/review-native.m -nt .review-local/vision ]; then
  clang -fobjc-arc scripts/review-native.m -framework Vision -framework Foundation -framework NaturalLanguage -framework ImageIO -framework CoreGraphics -o .review-local/vision
fi
exec node scripts/review-local.mjs
