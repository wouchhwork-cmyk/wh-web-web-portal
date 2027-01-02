#!/bin/bash
#
# Run ONE probe and print its verdict.
#
#   tools/probe.sh <name>.probe.html [budget-ms]
#
# THE ORIGIN IS THE PROBE'S TO DECLARE, NOT THE RUNNER'S TO GUESS. A probe
# that belongs on the staff console says so in its own head:
#
#   <meta name="probe-port" content="5175">
#
# This used to be a list of filenames in the runner. Served from the wrong
# origin, all three console probes fail loudly and say why — measured:
# FAIL:8, FAIL:3 and FAIL:1, with "there is no menu button on the console
# at phone width" and a thrown "Cannot set properties of null". So the
# list was not hiding anything, and the first version of this comment
# claiming it was is wrong.
#
# It is still the wrong place for the fact. A probe that only MEASURES —
# no assertion that a thing exists, which is most of the `probe:DONE`
# ones — reports the same verdict on either origin and says nothing. And
# the list had no rule behind it, only four names kept in step by hand:
# `staffread.probe.html` has "staff" in its name, runs against the
# BUSINESS portal with a forged staff session, and any rule clever enough
# to route the other three by name sends that one somewhere it does not
# belong.
#
# The first line of the output is the document title, which is the verdict.
# Everything after it is the probe's own report.
set -u
V="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$CHROME" ] || { echo "probe:NO-CHROME  set CHROME= to your Chrome binary"; exit 2; }

probe="${1:?usage: tools/probe.sh <name>.probe.html [budget-ms]}"
budget="${2:-420000}"
src="$V/tools/$probe"
[ -f "$src" ] || { echo "probe:NO-FILE  $src"; exit 2; }

port=$(sed -n 's/.*name="probe-port"[^>]*content="\([0-9]*\)".*/\1/p' "$src" | head -1)
port="${port:-5174}"
case "$port" in 5175) dir=staff;; *) dir=enterprise;; esac

curl -sf -o /dev/null "http://localhost:$port/" \
  || { echo "probe:NO-SERVER  nothing answering on :$port — run \`node server.js\` in v2/"; exit 2; }

# The harness is copied into the origin because a probe reads the app's own
# documents, and a document from another origin cannot be read at all.
trap 'rm -f "$V/$dir/_probe.html"' EXIT
cp "$src" "$V/$dir/_probe.html"
"$CHROME" --headless --disable-gpu --no-sandbox --dump-dom \
  --window-size=1440,1000 --virtual-time-budget="$budget" \
  "http://localhost:$port/_probe.html" 2>/dev/null \
  | /usr/bin/python3 -c "
import sys, re, html
d = sys.stdin.read()
d = re.sub(r'(?is)<(script|style|iframe)[^>]*>.*?</\1>', ' ', d)
d = re.sub(r'(?s)<[^>]+>', '\n', d)
print('\n'.join(l.rstrip() for l in html.unescape(d).splitlines() if l.strip()))
"
