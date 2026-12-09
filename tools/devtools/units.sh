#!/bin/sh
# Runs the pure-logic tests. No browser and no server needed.
set -e
HERE=$(dirname "$0")
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
[ -x "$JSC" ] || { echo "No JavaScriptCore at $JSC"; exit 1; }
"$JSC" -m "$HERE/unit_tests.mjs"

# The order things are listed in: pins first, then newest first.
python3 "$HERE/order_check.py" | tail -1
