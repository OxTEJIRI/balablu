# BalaBlu

**The crypto encyclopedia where every fact has odds.** Before you trust a project, check BalaBlu. Every claim, from "Tether's core team is publicly identified" to "Bitcoin closes 2026 above $55,000", is priced by the crowd and settled with evidence. Back **FACT** or **BALABLU** (bla-bla) with free practice points, challenge what you can prove, and build a public record of being right.

Every page, claim, bet, ruling and player record lives in one Gno realm on the Gno.land testnet:

- **Realm:** [`gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu/v3`](https://latest.testnets.gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu/v3) (open it in gnoweb to read every page and call every function)
- **Web app:** https://balabluapp.vercel.app
- **How it works:** [web/content/whitepaper.md](web/content/whitepaper.md)

Built for the Gnome Tavern hackathon (Gno.land × DoraHacks, December 2026).

## Try it in one minute

1. Open the web app. You play as a guest with 1,000 practice points: no wallet needed. Take the **daily bonus**.
2. Open **Projects**, pick one (Bitcoin, Ethereum, Solana, Tether, USDC, Gno.land) and look at its **due-diligence checklist**: audit, public team, capped supply, no admin mint, no recent exploit, open source.
3. Bet **FACT** or **BALABLU** on any item, or on a dated **forecast** in Upcoming. It's a real transaction on the realm, and the odds move.
4. Know an answer? **Challenge** the claim with a source and a 50-point bond. Watch it on **Rulings**: anyone can object by doubling the bond.
5. Open **Me** for your truth score, badges, streak, season rank and bets (cash out early, or collect after settlement).
6. Want everything under your own address? **Connect Adena** (with a little free testnet GNOT from [faucet.gno.land](https://faucet.gno.land)) to also propose claims, add sources and open project pages.

Or skip the app: the realm's `Render` draws every page in gnoweb, and its Actions tab calls every function.

## What's in it

| Feature | How it works |
|---|---|
| **Markets** | A constant-product pool per claim, integer maths only, rounding in the pool's favour. Price of FACT = `BALABLU reserve ÷ (both reserves)`. Early cash-out runs the maths backwards (integer square root). |
| **Rulings** | Anyone challenges with evidence and a 50-point bond; trading pauses. Objections double the bond and flip the proposal; the third goes to the council. Unopposed rulings finalize after a window that grows with the points at stake (10 min to 24 h). Losing bonds pay winning bonds pro rata. |
| **Corrections** | A BALABLU ruling can carry the corrected sentence, which opens as a new claim linked to the old one. |
| **Forecasts** | Claims with a settle date and a named source (e.g. CoinGecko). Betting closes on the date; then anyone can start a ruling. |
| **Project checklists** | Six standard claims per project and a checklist score. Any wallet can open a project page for 100 points. |
| **Reputation** | Truth score (calls right, shrunk toward 50 for small samples), badges, monthly seasons ranked by realized profit with a hall of fame, daily bonus with streaks, council seats on merit (10+ settled calls, score 70+). |
| **Truth oracle** | Read-only functions other realms can import: `Odds`, `Outcome`, `ClaimText`, `ClaimCount`, `ProjectChecklist`, `PlayerTruthScore`. |
| **For apps and agents** | `/api/v1/odds` (search, claim, project), an MCP server at `/api/mcp` (`check_claim`, `get_claim`, `project_checklist`), and `/embed.js` to show a live claim on any page. |
| **Guests** | The web server signs `Guest*` calls with one relayer key. The realm lets only that key act for `guest:<id>` accounts. |
| **Council** | Decides escalated rulings, can open a bond-free ruling anyone may object to, can withdraw a broken claim with full refunds. See `/trust`. |

The starter encyclopedia covers Bitcoin, Ethereum, Solana, Tether, USDC, Gno.land and the Gno language, plus four price forecasts. Every seeded fact quotes a source that was checked by hand.

## The realm

| File | What it holds |
|---|---|
| [`realm/market.gno`](realm/market.gno) | data shapes, pool maths (buy, sell), the ruling window |
| [`realm/logic.gno`](realm/logic.gno) | players, claims, bets, sources, pages, council: plain functions that take the caller and the time |
| [`realm/ruling.gno`](realm/ruling.gno) | challenges, objections, finalize, council votes, settlement and bond payouts, corrections, void |
| [`realm/stats.gno`](realm/stats.gno) | truth score, seasons, daily bonus, council seats on merit |
| [`realm/project.gno`](realm/project.gno) | the due-diligence checklist and project score |
| [`realm/oracle.gno`](realm/oracle.gno) | read-only functions for other realms |
| [`realm/wrappers.gno`](realm/wrappers.gno) | the public crossing functions; callers come from `cur.Previous().Address()` |
| [`realm/api.gno`](realm/api.gno), [`realm/render.gno`](realm/render.gno) | JSON views through `Render("api/…")` and the gnoweb pages |
| [`realm/seed.gno`](realm/seed.gno) | the starter crypto encyclopedia, written once by the council's `Seed` |

**Reading data from any app:** one RPC query, `vm/qrender` with data `<realm path>:api/state` (also `api/claim/ID`, `api/page/SLUG`, `api/player/ADDRESS`, `api/leaderboard`, `api/rulings`).

## Tests

```
sh scripts/test.sh          # markets, rulings, bonds, escalation, corrections, forecasts, void, streaks, scores, seasons, projects, oracle, rendering, JSON
node scripts/check-json.mjs # every API response parses as JSON
```

GitHub CI ([`.github/workflows/gno.yml`](.github/workflows/gno.yml)) builds `gno` from source on Linux and runs the whole suite, including [`wrappers_test.gno`](realm/wrappers_test.gno), which plays the public functions as real users, the council and the relayer.

## Web app

`web/` is a static Preact app (vendored, no build step) plus Vercel functions:

- `api/guest.js` signs guest actions with the relayer key (the Gno client is bundled by `web/scripts/bundle-gno.sh`).
- `api/v1/odds.js` and `api/mcp.js` serve the odds API and the MCP server.
- `api/status.js` reports whether the realm is reachable.

Run it locally with `node web/dev.mjs`. Guest play needs `RELAYER_MNEMONIC` in `web/.env` (see [`.env.example`](.env.example)). **Deploy on Vercel:** root directory `web`, environment variable `RELAYER_MNEMONIC`.

## Deploying the realm

```
NAME=balablu/v3 sh scripts/deploy.sh simulate   # dry run
NAME=balablu/v3 sh scripts/deploy.sh deploy     # publish (a published package can't be changed)
sh scripts/seed.sh                              # council writes the starter encyclopedia, once
sh scripts/setup-relayer.sh                     # fund the guest relayer and register it
```

## License

MIT. Code written with help from Claude (Anthropic).
