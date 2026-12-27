#!/usr/bin/env bash
# Requires the loopback demo Auth and Firestore emulators from PILOT.md.
set -euo pipefail
cd "$(dirname "$0")/../.."
dir=$(mktemp -d)
trap 'if [[ -n ${pid:-} ]]; then kill "$pid" 2>/dev/null || true; fi; rm -rf -- "$dir"' EXIT
node_modules/.bin/esbuild game-server/edge/worker.js --bundle --format=esm \
  --external:cloudflare:workers --outfile="$dir/worker.mjs"
cp game-server/checks/local.capnp "$dir"
"${WORKERD:-workerd}" serve "$dir/local.capnp" &
pid=$!
for i in {1..50}; do
  kill -0 "$pid"
  if [[ $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8792/room) == 426 ]]; then break; fi
  sleep .1
done
kill -0 "$pid"
node game-server/checks/pilot.mjs --edge --full-room
node game-server/checks/pilot.mjs --full-room
