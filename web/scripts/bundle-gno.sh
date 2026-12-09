#!/bin/sh
# Bundles the Gno JS client into one file so the Vercel function has no module
# resolution problems (a CommonJS crypto package requires an ES-only one).
# Re-run after changing the @gnolang dependencies:  sh scripts/bundle-gno.sh
set -e
cd "$(dirname "$0")/.."
./node_modules/.bin/esbuild lib/gno-entry.mjs --bundle --platform=node --format=esm --target=node22 \
  --banner:js="import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" \
  --outfile=lib/gno.bundle.mjs --log-level=warning
ls -la lib/gno.bundle.mjs
