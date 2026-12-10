#!/bin/sh
# Once, after deploying: the council writes the starter crypto encyclopedia.
set -e
cd "$(dirname "$0")/.."
export PATH=/c/Users/HP/tools/gno-bin-master:$PATH
ADDR=${ADDR:-g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj}
PKG=gno.land/r/$ADDR/${NAME:-balablu/v3}
cat .secrets/devkey-password.txt | gnokey maketx call -pkgpath "$PKG" -func Seed \
  -gas-fee 200000ugnot -gas-wanted ${GAS:-150000000} -max-deposit ${DEPOSIT:-60000000}ugnot \
  -broadcast -chainid ${CHAIN:-onyx-1} -remote ${RPC:-https://rpc.latest.testnets.gno.land:443} \
  -insecure-password-stdin balablu-dev
