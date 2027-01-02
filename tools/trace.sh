#!/bin/sh
# tools/trace.sh [seeds] [minutes]   The life trace, one process for each seed.
o=$(mktemp -d); npx rolldown tools/life-trace.ts --file $o/t.mjs --platform node >/dev/null 2>&1; for i in $(seq 1 ${1:-6}); do SEED=$i node $o/t.mjs 1 ${2:-10} > $o/$i.txt & done; wait; cat $o/*.txt; rm -r $o
