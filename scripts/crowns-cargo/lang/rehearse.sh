#!/bin/sh
# A copy of the game and its tests with the switch in it. sh scripts/crowns-cargo/lang/rehearse.sh <new or old copy>
set -e
R=$(cd "$(dirname "$0")/../../.." && pwd); W=$1
mkdir -p "$W/public/playable/crowns-cargo" "$W/scripts/crowns-cargo/tests" "$W/scripts/haggle-harbor" "$W/docs/games/crowns-cargo"
cp -r "$R/public/playable/crowns-cargo/." "$W/public/playable/crowns-cargo/"
cp -r "$R/scripts/crowns-cargo/tests/." "$W/scripts/crowns-cargo/tests/"
cp -r "$R/scripts/haggle-harbor/." "$W/scripts/haggle-harbor/"
node "$R/scripts/crowns-cargo/lang/switch.mjs" --game "$W/public/playable/crowns-cargo" --tests "$W/scripts/crowns-cargo/tests" --write
