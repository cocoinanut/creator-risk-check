#!/bin/zsh
set -eu
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  creator_node="$(command -v node)"
elif [ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" ]; then
  creator_node="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
else
  print 'Install Node.js 22.13 or newer, then run npm ci and npm run dev.'
  exit 1
fi
export PATH="$(dirname "$creator_node"):$PATH"
if [ ! -d node_modules ]; then
  print 'Run npm ci in this folder before launching the demo.'
  exit 1
fi
exec "$creator_node" scripts/run-framework.mjs dev
