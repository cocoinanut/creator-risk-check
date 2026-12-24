#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname -s)" = Darwin ]; then
  sh scripts/review-local.sh &
  helper=$!
  trap 'kill "$helper" 2>/dev/null || true' EXIT
fi
node --import ./scripts/sites-env.mjs node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --ip 127.0.0.1 --port 5193 --local --inspector-port 0 "$@"
