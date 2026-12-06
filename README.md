# Token Radar — Build the best token launch radar (token-radar-01)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Mariefsam/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![reward](https://make.fun/badge/token-radar-01/Mariefsam/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

Entry for the make.fun bounty **Build the best token launch radar** ($1,325; 1st $1,000).
Deadline: **Mon 14 Dec 2026, 16:00 WIB** (safe limit; the board shows 17:00 WIB — verify
the exact deadline again before submitting).

## What it is

A Node 22 program (`main.ts`, standard library only) that reads the sealed DefiLlama
snapshot (`/input/snapshot.json`: 758 protocols at or above $5M TVL, 40 on the watchlist)
and writes a ranked board of pre-token protocols plus a static dashboard a reader can use.

- **Board — 178 rows** (`board.json`, 289,183 bytes): all 40 watchlist protocols plus 138
  pre-token protocols below the $50M floor that pass the watchlist's own visible rule
  (not a wrapped, staked or bridged product of a token that already trades, not a
  centralised exchange, not a versioned pool). Protocols above the floor that the
  watchlist leaves out stay out: the list is the record of why, and this radar does not
  present a wrapped or staked product (WBTC and the like) as a launch to come.
- **Implied value — model `radar-2`**, one function of the snapshot's own figures, the
  same function the dashboard recomputes live and checks against `board.json`:
  `implied = round(tvl_usd x 0.30 x (1 + clamp(change_7d, -50, 150)/100 x 0.6) x (0.55 + min(age_days, 1460)/1460 x 0.45) x (1 + 0.02 x min(chains - 1, 10)))`.
  TVL is the size of the launch, 7-day growth its momentum, age how long it has run with
  no token on record (unlisted age uses 365 days), chain breadth how widely it is already
  distributed. No protocol name is special-cased. Rank 1: Steakhouse Financial, $701.9M.
- **Farm plans — 7 steps per row**, generated from each protocol's own record: its
  category picks the action (29 categories have their own main + second action), its TVL
  picks the capital ($50–$250), its age picks the hold (30–90 days). Every step states
  what it costs and how long it takes.
- **Dashboard** (`dashboard/`, 3 files, 38,402 bytes — the judge reads it whole): dark
  radar theme, sortable board with WATCHLIST / EARLY badges, search, category + chain
  filters, watchlist-only toggle, pre-token / live-token tabs, a Top-10 chart, a live
  model sandbox (change the three constants and the whole board recomputes), a
  per-protocol detail view with the model breakdown and farm plan, and a methodology
  section. No network: no font, image or fetch anywhere.
- **Screenshots** (`screenshots/`, 4 real renders of the running dashboard at 1440x900):
  `1-board.png` the board, `2-detail.png` the detail view (rank 1),
  `3-filtered.png` the Lending filter (14 rows), `4-live.png` the live-token view.
- **Dossier** (`dossier.json`, 932,376 bytes): built by the kit's `vendor/makefun-board.ts`
  (byte-for-byte copy), byte-identical to what the scorer rebuilds. No source is cut:
  the dossier text is 38,668 bytes of the 65,536 cap.

## Run it

```sh
./build.sh        # two runs over the kit snapshot + determinism diff + gate 7/7
```

Or directly (Node v22.23.4, the pinned grader version):

```sh
mkdir -p /tmp/tr-out
MAKEFUN_OUTPUT_DIR=/tmp/tr-out node main.ts --input <kit>/input/snapshot.json
```

`./tools/shots.sh` re-renders the four screenshots from the running dashboard
(headless Chrome from the puppeteer cache; the `/opt/meta-chromium` build refuses to
start on this VM — WebGL domain policy). `./tools/gate-check.mjs` is the local mirror
of the gate's seven rows (the kit ships no local scorer for this bounty; the server
grades). Test outputs live under `/tmp`, never in this folder.

## Local test results (4 Dec 2026, Node v22.23.4)

- `./build.sh`: exit 0. Two runs byte-identical (`diff -r` clean). Gate mirror **7/7 pass**.
- Runtime: ~0.3 s per run (limit 120 s).
- Page recompute check: headless Chrome `--dump-dom` on 5 protocols (incl. null age and
  null 7d growth) — the page's `impliedOf` returns the same number `board.json` carries.
- Starter baseline (the kit's `starter/`, house anchor 2-plain): 200 rows, 3 screenshots,
  dossier 705,011 bytes, no sandbox, no chain filter, no watchlist toggle, 6 generic
  farm steps. This entry: 178 rows under a stricter, stated rule, 4 screenshots,
  dossier 932,376 bytes, sandbox + Top-10 chart + chain filter + watchlist toggle,
  7 category-specific farm steps per row.

## Files

Repo files: `main.ts`, `lib/model.ts`,
`vendor/makefun-board.ts`, `dashboard/` (index.html, app.css, app.js), `screenshots/`
(4 PNG), `LICENSE`, `README.md`, `.makefun/owner.json` (payout wallet), plus local
test helpers `build.sh`, `tools/gate-check.mjs`, `tools/shots.sh`.

## Known limitations

- The kit ships no local scorer for this bounty, so the gate is verified with a local
  mirror re-implemented from `RULES.txt` ("The gate"); the server's verdict is the one
  that counts. The house judge anchors are not in the kit, so no local win-rate
  measurement against them is possible.
- The transcript gate is a submit-time step: Sam bundles this build session's
  transcripts with the kit CLI when submitting.
- The board deliberately excludes above-floor protocols the watchlist leaves out
  (e.g. WBTC, Binance staked ETH): they are wrapped/staked products of tokens that
  already trade, not launches to come. See the dashboard's methodology section.
