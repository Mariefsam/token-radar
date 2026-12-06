#!/bin/sh
# shots.sh — re-render the entry's screenshots from the dashboard as it runs.
# Builds a throwaway /output with main.ts, then screenshots it with headless Chrome:
#   1-board.png    the board (scrolled to the table)
#   2-detail.png   a protocol's detail view (rank 1, drawer open)
#   3-filtered.png a filtered view (category Lending, scrolled to the table)
#   4-live.png     the live-token view (scrolled to the table)
# Run from the entry folder, no arguments. Screenshots land in screenshots/.
set -eu
NODE=~/workspace/makefun/node22/node-v22.23.4-linux-x64/bin/node
KIT=~/workspace/makefun/kits-new/token-radar-01-kit
CHS=~/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell
rm -rf /tmp/tr-shots && mkdir -p /tmp/tr-shots
"$NODE" main.ts --input "$KIT/input/snapshot.json" --output /tmp/tr-shots
shot() {
  "$CHS" --disable-gpu --no-sandbox --hide-scrollbars --window-size=1440,900 \
    --virtual-time-budget=5000 --screenshot="screenshots/$1" "$2" 2>/dev/null
}
shot 1-board.png "file:///tmp/tr-shots/dashboard/index.html"
shot 2-detail.png "file:///tmp/tr-shots/dashboard/index.html#p=steakhouse-financial"
shot 3-filtered.png "file:///tmp/tr-shots/dashboard/index.html#category=Lending"
shot 4-live.png "file:///tmp/tr-shots/dashboard/index.html#tab=live"
ls -la screenshots/
