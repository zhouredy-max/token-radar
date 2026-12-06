# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/zhouredy-max/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/zhouredy-max/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a frozen DefiLlama snapshot of every protocol, finds the ones that record no token yet, ranks them by what their launch would be worth, and hands in a web dashboard with the board, a detail view for each protocol, and the steps to farm it. Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

The model (radar-2) is calibrated on the snapshot's own live-token protocols: each category's implied value uses the median market-cap-to-TVL ratio of the live tokens in that category (the whole market's median where a category has too few), times a seven-day growth factor and a maturity factor for how long the protocol has run with no token. It is validated on held-out live tokens — the dashboard reports the figures. The board covers all 40 watchlist protocols plus 158 early pre-token protocols below the floor, and never ranks a wrapped, staked or bridged product as a token that does not exist yet.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json
```

That writes `out/board.json` (the ranked board), `out/data.js` (the dashboard's data), `out/dashboard/` (the static page), `out/screenshots/` (the three views) and `out/dossier.json` (the summary the judge reads). Run it twice and the bytes are identical.

---

<sub>Entered on [make.fun](https://make.fun/?ref=petqp631&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
