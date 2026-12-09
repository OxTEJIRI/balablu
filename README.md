# BalaBlu

**The encyclopedia where every fact has odds.** Read a claim, back **FACT** or **BALABLU** (bla-bla) with free practice points, and watch the odds move. A council settles each claim by its written rule, and winners collect.

Every page, claim, bet and verdict lives in one Gno realm on the Gno.land testnet:

- **Realm:** [`gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu`](https://latest.testnets.gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu) (open it in gnoweb to read every page and call every function)
- **Web app:** https://balabluapp.vercel.app
- **How it works:** [web/content/whitepaper.md](web/content/whitepaper.md)

Built for the Gnome Tavern hackathon (Gno.land × DoraHacks, December 2026).

## Try it in one minute

1. Open the web app. You play as a guest with 1,000 practice points: no wallet needed.
2. Open the **Encyclopedia**, pick a page, and tap a highlighted line, or play the **Daily Bla** (five claims a day).
3. Call **FACT** or **BALABLU**. The bet is a real transaction on the realm, and the odds move.
4. Open **My bets** to see your shares, cash out early, or collect after the council settles.
5. Want your bets under your own address? **Connect Adena** (with a little free testnet GNOT from [faucet.gno.land](https://faucet.gno.land)) to bet, propose claims and add evidence with your wallet.

Or skip the app: everything works in gnoweb. The realm's `Render` draws the home page, every claim, every encyclopedia page, the leaderboard and the council, and its Actions tab calls every function.

## How it works

- **Claims** are single sentences with a **rule** ("FACT if …, BALABLU if …") and up to five **sources** (an https link and a quote). Anyone can propose one with a starting guess.
- **Odds** come from a constant-product market per claim. The price of FACT is `BALABLU reserve ÷ (FACT + BALABLU reserves)`. Betting mints complete sets and swaps them; selling runs the maths backwards for early cash-out. Integer maths only, rounding always favours the pool, and a buy-then-sell round trip never profits.
- **Settlement:** a council (a list of addresses) votes, and a majority settles a claim as FACT or BALABLU. Each winning share pays 1 point.
- **Guests** play without a wallet: the web app's server signs `Guest*` calls with one relayer key. The realm only lets that relayer act for `guest:<id>` accounts, and guests only ever hold practice points.
- **Leaderboard:** net worth = free points + open positions at today's odds. Wallets and guests are ranked apart.

## The realm

| File | What it holds |
|---|---|
| [`realm/market.gno`](realm/market.gno) | pool maths: buy, sell (integer square root), position value |
| [`realm/logic.gno`](realm/logic.gno) | players, claims, bets, sources, council votes, pages, all as plain functions that take the caller |
| [`realm/wrappers.gno`](realm/wrappers.gno) | the public crossing functions; each reads the caller with `cur.Previous().Address()` |
| [`realm/api.gno`](realm/api.gno) | JSON views served through `Render("api/…")` |
| [`realm/render.gno`](realm/render.gno) | the gnoweb pages, with claim markers turned into live odds links |
| [`realm/seed.gno`](realm/seed.gno) | the starter encyclopedia: 9 pages and 16 claims with rules and sources |

Public functions: `Join`, `Bet`, `Sell`, `Collect`, `Propose`, `AddSource` (players); `Vote`, `SetPage`, `AddCouncil`, `SetRelayer` (council); `GuestJoin`, `GuestBet`, `GuestSell`, `GuestCollect` (relayer only).

**Reading data from any app:** one RPC query, `vm/qrender` with data `<realm path>:api/state` (also `api/claim/ID`, `api/page/SLUG`, `api/player/ADDRESS`, `api/leaderboard`). The web app does exactly this from the browser.

## Tests

```
sh scripts/test.sh          # market maths, guards, settlement, sell round trips, rendering, JSON API
node scripts/check-json.mjs # every API response parses as JSON
```

GitHub CI ([`.github/workflows/gno.yml`](.github/workflows/gno.yml)) builds `gno` from source on Linux and runs the whole suite, including [`wrappers_test.gno`](realm/wrappers_test.gno), which plays the public functions as real users, the council and the relayer.

## Web app

`web/` is a static Preact app (vendored, no build step) plus two Vercel functions:

- `api/guest.js` signs guest actions with the relayer key (`@gnolang/gno-js-client`).
- `api/status.js` reports whether the realm is reachable.

Run it locally with `node web/dev.mjs`. Guest play needs `RELAYER_MNEMONIC` in `web/.env` (see [`.env.example`](.env.example)); reading and wallet play need nothing.

**Deploy on Vercel:** root directory `web`, environment variable `RELAYER_MNEMONIC`.

## Deploying the realm

```
sh scripts/deploy.sh simulate   # dry run
sh scripts/deploy.sh deploy     # publish (a published package can't be changed)
sh scripts/setup-relayer.sh     # fund the guest relayer and register it
```

## License

MIT. Code written with help from Claude (Anthropic).
