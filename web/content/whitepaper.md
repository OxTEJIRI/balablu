# How BalaBlu works

BalaBlu is the crypto encyclopedia where every fact has odds. Each sentence that can be true or false is a **claim**, from "Bitcoin's supply is capped at 21 million" to "Tether's team is public" to "Bitcoin closes 2026 above $55,000". Anyone can back a claim as **FACT** (true) or **BALABLU** (bla-bla, not true) with free practice points. The odds move as people bet, anyone can challenge a claim with evidence, and the crowd settles it.

Everything lives in one Gno realm on Gno.land: the pages, the claims, every bet, every ruling and every player's record. The web app is a friendly window onto it, and you can use the realm directly in gnoweb, Gno.land's own web viewer.

## The short version

1. **Check a project.** Every project page carries the same six-item checklist, each item a claim with live odds.
2. **Bet** FACT or BALABLU. You start with 1,000 practice points and get a daily bonus. Points have no money value.
3. **Challenge** a claim you can prove: post a source and a 50-point bond. Anyone can object by doubling the bond.
4. **Collect** when a claim settles. Each winning share pays 1 point; winning bonds take the losing bonds.
5. **Build a record.** Your truth score and season rank follow you; top predictors earn a council seat.

## Claims

A claim is one sentence (8 to 200 characters) with a **rule** that says exactly how it is judged ("FACT if …, BALABLU if …") and up to eight **sources** (an https link and a quote). There are three kinds:

- **Facts:** statements about the world as it is. They can be challenged at any time.
- **Forecasts:** they settle on a date from a named source (for example "CoinGecko's daily close"). Betting closes on the date; after it, anyone can start a ruling with the answer.
- **Checklist items:** the six due-diligence questions every project page gets.

Anyone with a wallet can propose a claim with a starting guess. A player can have three open claims at a time.

## Projects and the checklist

Every project page gets the same six questions, so projects can be compared:

| Item | FACT means |
|---|---|
| Independent audit | a public report from an independent security firm covers the main contracts or chain code |
| Public team | founders or core developers are named under their real identities |
| Capped supply | the token has a hard cap nobody can raise |
| No admin mint | new tokens come only from fixed rules or a multi-party vote |
| No recent exploit | nothing lost more than $1 million to an exploit in the last 12 months |
| Open source | the main code is public under an open licence |

The **checklist score** is how much of it the crowd currently believes: settled FACT counts fully, settled BALABLU counts zero, open items count at their odds. Any wallet player can open a new project page for 100 points. It is a crowd signal, not financial advice.

## How the odds work

Each claim has its own automated market maker: a pool of FACT and BALABLU reserves whose product never shrinks.

- The price of FACT is `BALABLU reserve ÷ (FACT reserve + BALABLU reserve)`. That price is the crowd's odds.
- Betting `x` points on FACT mints `x` complete sets, keeps the BALABLU half in the pool, and gives you enough FACT shares to keep the product of the reserves the same. Against the crowd, your side is cheaper, so you get more shares.
- Selling runs the maths backwards, so you can cash out before a claim settles.
- All maths uses whole numbers and rounds in the pool's favour. A buy-then-sell round trip never makes a profit.

Each pool starts with 1,000 points of liquidity at the proposer's starting guess. The biggest single bet is 500 points.

## Rulings: settling without trusting one party

1. **Challenge.** Anyone says FACT or BALABLU about an open claim, attaches a source and posts a **50-point bond**. Trading pauses.
2. **Object.** During the window, anyone may object by posting **double the last bond** with their own source. That flips the proposed outcome and restarts the window. The window is 10 minutes while fewer than 500 points are bet, 1 hour under 5,000, 6 hours under 50,000, and 24 hours above.
3. **Escalate.** The third objection sends the ruling to the council, whose majority decides.
4. **Finalize.** Otherwise, once a window passes with no objection, anyone may finalize it.
5. **Pay out.** Bonds on the losing side pay the bonds on the winning side, in proportion to their size. Every winning share is worth 1 point.
6. **Correct.** A BALABLU ruling can carry the corrected sentence. It opens as a new claim, linked from the old one, so the encyclopedia fixes itself.

The council may also open a ruling without a bond (it runs the same window, and anyone can object) and may withdraw a broken claim, which refunds every stake.

## Reputation and seasons

- **Truth score:** the share of settled claims where your bigger side won, shrunk toward 50 while you have few results (so one lucky call doesn't make you a 100).
- **Badges:** Sharp, Myth-buster, Judge, Source hunter, Regular, Curious.
- **Council seats on merit:** a wallet with 10+ settled calls and a truth score of 70+ can take a council seat with `JoinCouncil` (up to 21 members).
- **Seasons:** each calendar month ranks realized profit (cashed-out and collected bets plus ruling bonds won). Past winners go to the hall of fame.
- **Daily bonus:** 100 points a day, +10 for each day of your streak (up to +100).

## Guests and wallets

- **Guests** play without a wallet. The app gives your browser a random guest id, and the BalaBlu server signs your actions with a relayer key. The realm lets only that relayer act for `guest:` accounts.
- **Wallet players** connect Adena. Your actions are signed by you, under your own `g1…` address. Each costs a tiny testnet fee; free testnet GNOT comes from faucet.gno.land.

## API, MCP and embed

**From another Gno realm (the truth oracle).** Import the realm and read verdicts directly:

```go
import balablu "gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu/v3"

if settled, fact := balablu.Outcome(12); settled && fact { /* … */ }
odds := balablu.Odds(12)                  // basis points, 0..10000
score := balablu.ProjectChecklist("tether") // basis points
```

**HTTP API** (no key, CORS open):

- `/api/v1/odds?q=does bitcoin have a supply cap` returns the best-matching claims and their chance of being true.
- `/api/v1/odds?id=12` returns one claim.
- `/api/v1/odds?project=tether` returns a project's checklist.

**MCP server for AI agents.** Three tools: `check_claim`, `get_claim` and `project_checklist`. Add it with:

```
claude mcp add --transport http balablu https://balabluapp.vercel.app/api/mcp
```

**Embed a live claim on any page:**

```html
<div data-balablu-claim="12"></div>
<script src="https://balabluapp.vercel.app/embed.js" async></script>
```

**Straight from the chain.** Query `vm/qrender` with the data `<realm path>:api/state`. Also available: `api/claim/ID`, `api/page/SLUG`, `api/player/ADDRESS`, `api/leaderboard` and `api/rulings`.

## The realm's functions

| Function | Who | What it does |
|---|---|---|
| `Join`, `Daily` | anyone | 1,000 points once; the daily bonus |
| `Bet`, `Sell`, `Collect` | players | trade and collect |
| `Propose`, `AddSource`, `ProposeProject` | players | add claims, evidence, project pages |
| `Challenge`, `Object`, `Finalize` | anyone with points (`Finalize`: anyone) | rulings |
| `Vote`, `Void`, `SetPage`, `AddCouncil`, `SetRelayer`, `Seed` | council | escalated rulings, withdrawals, pages, members |
| `JoinCouncil` | proven predictors | take a council seat on merit |
| `Guest…` | the relayer only | play for guests |
| `Odds`, `Outcome`, `ClaimText`, `ClaimCount`, `ProjectChecklist`, `PlayerTruthScore` | any realm | read-only oracle |
