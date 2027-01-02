#!/bin/bash
#
# Run every probe in tools/ and print the tally.
#
#   tools/sweep.sh [budget-ms]
#
# Needs `node server.js` running in v2/ — the business portal on :5174 and
# the staff console on :5175. Each probe picks its own origin; see
# tools/probe.sh.
#
# A probe marked
#
#   <meta name="probe-skip" content="why">
#
# is not run, and the reason is printed instead of a verdict. There is one:
# `boom.probe.html` is a page fixture that throws on purpose, for the probes
# that check what the app does when a screen fails.
#
# Exits non-zero if anything failed or died, so this is the whole gate.
set -u
V="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
budget="${1:-420000}"
log="${SWEEP_LOG:-$V/tools/sweep.log}"
fails="${log%.log}-failures.log"
: > "$log"
: > "$fails"

pass=0; done_=0; fail=0; dead=0; skip=0
for f in "$V"/tools/*.probe.html; do
  b=$(basename "$f")
  why=$(sed -n 's/.*name="probe-skip"[^>]*content="\([^"]*\)".*/\1/p' "$f" | head -1)
  if [ -n "$why" ]; then
    printf '%-30s  %s\n' "$b" "skipped — $why" >> "$log"; skip=$((skip+1)); continue
  fi
  port=$(sed -n 's/.*name="probe-port"[^>]*content="\([0-9]*\)".*/\1/p' "$f" | head -1)
  report=$(bash "$V/tools/probe.sh" "$b" "$budget" 2>&1)
  title=$(printf '%s' "$report" | head -1)
  printf '%-30s :%s  %s\n' "$b" "${port:-5174}" "$title" >> "$log"
  # THE VERDICT WITHOUT THE REPORT MAKES A FLAKE LOOK LIKE A REGRESSION.
  # A probe that failed here and passes on its own tells you nothing
  # unless you can read what it said at the time, and by then the run is
  # gone. Anything that did not pass keeps its whole output.
  case "$title" in
    probe:PASS) pass=$((pass+1));;
    probe:DONE*) done_=$((done_+1));;
    probe:FAIL*) fail=$((fail+1)); { printf '\n═══ %s ═══\n' "$b"; printf '%s\n' "$report"; } >> "$fails";;
    # A first line that is not `probe:…` means the probe died before its
    # last line ran, which is not the same as failing and must not be
    # counted as one.
    *) dead=$((dead+1)); { printf '\n═══ %s (died) ═══\n' "$b"; printf '%s\n' "$report"; } >> "$fails";;
  esac
done

printf 'SWEEP %d PASS / %d DONE / %d FAIL / %d DIED / %d skipped\n' \
  "$pass" "$done_" "$fail" "$dead" "$skip" | tee -a "$log"
if [ "$fail" -ne 0 ] || [ "$dead" -ne 0 ]; then
  printf 'what they said: %s\n' "$fails" | tee -a "$log"
else
  rm -f "$fails"
fi
[ "$fail" -eq 0 ] && [ "$dead" -eq 0 ]
