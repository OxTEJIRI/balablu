# How BalaBlu works

BalaBlu is an encyclopedia where every fact has odds. Each sentence that can be true or false is a **claim**. Anyone can back a claim as **FACT** (true) or **BALABLU** (bla-bla, not true) with free practice points, and the odds move as people bet. A small council settles each claim by its written rule, and winners collect.

Everything lives in one Gno realm on Gno.land: the encyclopedia pages, the claims, every bet and every verdict. The web app is a friendly window onto it. You can skip the app and use the realm directly in gnoweb, Gno.land's own web viewer.

## The short version

1. **Read** a page. Highlighted words are claims. Brighter green means the crowd is surer it is a FACT.
2. **Bet** on FACT or BALABLU. You start with 1,000 practice points. They have no money value.
3. **Cash out** early if you change your mind, at today's odds.
4. **The council settles** the claim by its rule. Each winning share pays 1 point.
5. **Collect** your winnings, and climb the leaderboard.

## Claims and rules

A claim is one sentence, 8 to 200 characters. It comes with a **rule** that says exactly how it will be judged, written as "FACT if …, BALABLU if …". Anyone can attach **evidence**: an https link and a short quote from it, up to five per claim.

Anyone with a wallet can propose a claim with a starting guess (1 to 99 percent FACT). To keep things tidy, a player can have three open claims at a time.

## How the odds work

Each claim has its own automated market maker: a pool of FACT and BALABLU reserves whose product never shrinks (a constant-product pool, like the ones decentralized exchanges use).

- The price of FACT is `BALABLU reserve ÷ (FACT reserve + BALABLU reserve)`. That price is the crowd's odds.
- When you bet `x` points on FACT, the pool mints `x` complete sets (one FACT share plus one BALABLU share each), keeps the BALABLU shares, and gives you enough FACT shares to keep the product of the reserves the same.
- Betting against the crowd buys more shares, because the side you pick is cheaper.
- Selling runs the same maths backwards, so you can cash out before the claim is settled.
- All maths uses whole numbers and rounds in the pool's favour, so rounding can never drain a pool. A buy-then-sell round trip never makes a profit.

Every claim's pool starts with 1,000 points of liquidity, set at the proposer's starting guess. The biggest single bet is 500 points.

## Settling a claim

The council is a list of addresses. When a majority votes the same way, the claim is settled as FACT or BALABLU, betting stops, and every winning share is worth 1 point. Losing shares are worth nothing. The council started with the realm's deployer, and members can add more.

## Guests and wallets

- **Guests** play without a wallet. The app gives your browser a random guest id, and the BalaBlu server signs your bets with a relayer key. The realm only lets that one relayer act for `guest:` accounts, and guests only ever hold practice points.
- **Wallet players** connect the Adena wallet. Your bets are signed by you, saved under your own `g1…` address, and you appear on the wallet leaderboard. Each transaction costs a tiny testnet fee; get free testnet GNOT at faucet.gno.land.

## Reading the realm

The realm's `Render` function draws every page in gnoweb: the home page, each claim, each encyclopedia page, the leaderboard, the council and each player. The same function also serves JSON for apps:

| Path | What it returns |
|---|---|
| `api/state` | every claim's summary, the pages, the council and the player count |
| `api/claim/ID` | one claim with its rule, pools, sources, votes and holders |
| `api/page/SLUG` | one encyclopedia page (Markdown; `[#12]` marks claim 12) |
| `api/player/ADDRESS` | a player's points, net worth and positions |
| `api/leaderboard` | the top wallet players and the top guests |

Any app can read these with one RPC query: `vm/qrender` with the data `<realm path>:api/state`.

## The realm's functions

| Function | Who | What it does |
|---|---|---|
| `Join` | anyone | get 1,000 practice points (once) |
| `Bet(claimID, fact, points)` | players | buy FACT or BALABLU shares |
| `Sell(claimID, fact, shares)` | players | cash out early |
| `Collect(claimID)` | players | collect winnings after settlement |
| `Propose(text, rule, slug, prior)` | players | add a claim |
| `AddSource(claimID, url, quote)` | players | attach evidence |
| `Vote(claimID, fact)` | council | settle a claim by majority |
| `SetPage`, `AddCouncil`, `SetRelayer` | council | manage pages and members |
| `GuestJoin`, `GuestBet`, `GuestSell`, `GuestCollect` | relayer only | play for guests |

## What is next

- More council members from the community, and a way to appeal a verdict.
- Leaderboard seasons with prizes.
- A mainnet deployment once BalaBlu has proven itself on testnet.
