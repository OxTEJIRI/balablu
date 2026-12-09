#!/bin/sh
# Publish the realm to the Gno.land testnet.
#   sh scripts/deploy.sh simulate   dry run, nothing is sent
#   sh scripts/deploy.sh deploy     really publish (immutable once published!)
# Uses the local gnokey key "balablu-dev" (password in .secrets/).
set -e
cd "$(dirname "$0")/.."
export PATH=/c/Users/HP/tools/gno-bin-master:$PATH
ADDR=${ADDR:-g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj}
NAME=${NAME:-balablu}
PKG=gno.land/r/$ADDR/$NAME
CHAIN=${CHAIN:-onyx-1}
RPC=${RPC:-https://rpc.latest.testnets.gno.land:443}
D=.deploy
rm -rf $D; mkdir -p $D
cp realm/*.gno $D/
rm -f $D/*_test.gno
sed -i "s#gno.land/r/balablu/v1#$PKG#g; s#/r/balablu/v1#/r/$ADDR/$NAME#g" $D/*.gno
printf 'module = "%s"\ngno = "0.9"\n' "$PKG" > $D/gnomod.toml
MODE=test; [ "$1" = "simulate" ] && MODE=only
echo "package: $PKG ($MODE)"
cat .secrets/devkey-password.txt | gnokey maketx addpkg \
  -pkgpath "$PKG" -pkgdir $D \
  -gas-fee ${GASFEE:-20000000}ugnot -gas-wanted ${GAS:-60000000} -max-deposit ${DEPOSIT:-20000000}ugnot \
  -broadcast -simulate $MODE -chainid $CHAIN -remote $RPC \
  -insecure-password-stdin balablu-dev
