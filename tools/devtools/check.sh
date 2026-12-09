#!/bin/sh
# Runs browser_check.js against a local copy of the site at several window
# sizes, because the layout is worked out from the real viewport and the
# overlap check only means something at the size it ran at.
#
#   python3 -m http.server 8123 &
#   sh tools/devtools/check.sh

set -e
HERE=$(dirname "$0")

# The screenshot tool is a compiled binary and is not committed; build it once.
if [ ! -x "$HERE/shot" ]; then
  echo "building the screenshot tool..."
  swiftc -O -o "$HERE/shot" "$HERE/shot.swift"
fi
URL=${URL:-http://localhost:8123/}
SCRIPT=$(cat "$HERE/browser_check.js")
export SHOT_JS_TIMEOUT=${SHOT_JS_TIMEOUT:-180}
FAILED=0

for SIZE in "1440 900" "1180 820" "390 844"; do
  set -- $SIZE
  echo "--- ${1}x${2} ---"
  RESULT=$("$HERE/shot" "$URL" "/tmp/check-$1.png" "$1" "$2" 2 "$SCRIPT" 2>&1 | sed 's/^\[js\] //')
  echo "$RESULT"
  if echo "$RESULT" | grep -q "FAIL\|js error"; then FAILED=1; fi
done

if [ "$FAILED" = "1" ]; then echo "\nSome checks failed."; exit 1; fi
echo "\nAll checks passed at every size."
