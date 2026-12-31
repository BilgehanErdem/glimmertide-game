#!/bin/sh
# Starts the game on a Steam Deck or another Linux computer.
here="$(dirname "$(readlink -f "$0")")"
set -- --ozone-platform=x11 "$@"
# Chromium's own sandbox hangs when Steam starts the game, and does not work where user namespaces are switched off.
if [ -n "$SteamDeck$SteamAppId$SteamGameId$SteamOverlayGameId" ] || ! unshare -Ur true 2>/dev/null; then set -- --no-sandbox "$@"; fi
exec "$here/glimmertide-bin" "$@"
