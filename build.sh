#!/bin/sh
# build.sh — one command to build and check this entry.
# Runs main.ts twice over the kit snapshot, requires byte-identical output,
# then runs the local mirror of the gate's seven rows (tools/gate-check.mjs).
# Test outputs live under /tmp so the entry folder stays exactly the repo.
# Exit non-zero when anything fails. Run from this folder, no arguments.
set -eu
NODE=~/workspace/makefun/node22/node-v22.23.4-linux-x64/bin/node
KIT=~/workspace/makefun/kits-new/token-radar-01-kit
OUT=/tmp/tr-radar-out
OUT2=/tmp/tr-radar-out2
rm -rf "$OUT" "$OUT2" && mkdir -p "$OUT" "$OUT2"
MAKEFUN_OUTPUT_DIR="$OUT" "$NODE" main.ts --input "$KIT/input/snapshot.json"
MAKEFUN_OUTPUT_DIR="$OUT2" "$NODE" main.ts --input "$KIT/input/snapshot.json"
diff -r "$OUT" "$OUT2"
"$NODE" tools/gate-check.mjs "$OUT" "$KIT/input/snapshot.json"
echo "build.sh: OK — two runs byte-identical, gate 7/7 (outputs in $OUT)"
