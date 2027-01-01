#!/bin/sh
# Puts the bench in quatre/ for a test address (poser.sh), or takes it away before delivery (poser.sh retirer).
cd "$(dirname "$0")/../.."; for f in banc.html banc-page.html banc-page.js banc-art.html; do [ "$1" = retirer ] && rm -f quatre/$f || cp tools/quatre/$f quatre/; done; [ "$1" = retirer ] && rm -f quatre/banc-relay.js || cp server/relay.js quatre/banc-relay.js
