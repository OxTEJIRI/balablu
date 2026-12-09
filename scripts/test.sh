#!/bin/sh
# Local tests on Windows, with gno built from master (C:\Users\HP\tools\gno-bin-master).
# The Windows gno CLI can't download gno.land/p/... test helpers, so
# wrappers_test.gno (which imports testutils/uassert) runs in GitHub CI only.
set -e
cd "$(dirname "$0")/.."
GNO=${GNO:-/c/Users/HP/tools/gno-bin-master/gno.exe}
export GNOROOT=${GNOROOT:-C:/Users/HP/tools/gno-src}
S=.test-stage
rm -rf "$S"; mkdir -p "$S"
cp realm/*.gno realm/gnomod.toml "$S"/
rm -f "$S/wrappers_test.gno"
cd "$S" && "$GNO" test . "$@"
