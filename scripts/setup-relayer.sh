#!/bin/sh
# After deploying: give the guest relayer some testnet GNOT for fees and
# register it on the realm (council-only SetRelayer, signed by balablu-dev).
set -e
cd "$(dirname "$0")/.."
export PATH=/c/Users/HP/tools/gno-bin-master:$PATH
ADDR=${ADDR:-g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj}
RELAY=${RELAY:-g1zsuvxw6r4l0tpfkqrrn947znctuymy4rkt7dnf}
PKG=gno.land/r/$ADDR/${NAME:-balablu/v3}
CHAIN=${CHAIN:-onyx-1}
RPC=${RPC:-https://rpc.latest.testnets.gno.land:443}
PW=.secrets/devkey-password.txt
cat $PW | gnokey maketx send -to "$RELAY" -send ${FUND:-5000000}ugnot \
  -gas-fee 1000000ugnot -gas-wanted 2000000 -broadcast -chainid $CHAIN -remote $RPC \
  -insecure-password-stdin balablu-dev
cat $PW | gnokey maketx call -pkgpath "$PKG" -func SetRelayer -args "$RELAY" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 -broadcast -chainid $CHAIN -remote $RPC \
  -insecure-password-stdin balablu-dev
