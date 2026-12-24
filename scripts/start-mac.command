#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major<22||(major===22&&minor<13)?1:0)'; then
  print "Install Node.js 22.13 or newer to continue."
  exit 1
fi
url="http://127.0.0.1:5193"
if curl -fsS --max-time 2 "$url/review" 2>/dev/null | grep -q 'Opening your local review desk'; then
  print "The review desk is already running."
  open "$url/review"
  exit 0
fi
config="$PWD/.dev.vars"
if [ ! -f "$config" ] || [[ "$(stat -f '%Sf' "$config" 2>/dev/null || true)" == *dataless* ]]; then
  config="$PWD/.env.example"
fi
node scripts/review-local.mjs &
vision=$!
trap 'kill "$vision" 2>/dev/null || true' EXIT
if [ -t 1 ]; then
  (for i in {1..20}; do
    if curl -fsS --max-time 1 "$url/api/live" 2>/dev/null | grep -q '"platforms"'; then open "$url/review"; break; fi
    sleep 1
  done) &
fi
print "Keep this window open. Press Control+C to stop the review desk."
node scripts/standalone.mjs "$config"
