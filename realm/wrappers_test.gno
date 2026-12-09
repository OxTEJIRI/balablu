package balablu

// Tests the public crossing functions with real callers. These read the
// caller from the chain context, which the Windows gno CLI can't do, so they
// run in GitHub CI (Linux) only. See .github/workflows/gno.yml.

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
)

var (
	wAlice = testutils.TestAddress("alice")
	wBob   = testutils.TestAddress("bob")
	wCarol = testutils.TestAddress("carol")
	wRelay = testutils.TestAddress("relay")
)

const wSrc = "https://example.org/octopus"
const wQuote = "A quote that is long enough to count as evidence."

func TestWrappersFlow(cur realm, t *testing.T) {
	reset()
	didSeed = false
	must(t, addCouncil(wAlice, wAlice))
	testing.SetRealm(testing.NewUserRealm(wBob))
	uassert.AbortsContains(t, cur, "council only", func() { Seed(cross(cur)) })
	testing.SetRealm(testing.NewUserRealm(wAlice))
	Seed(cross(cur))
	uassert.True(t, len(claims) > 40 && len(pageOrder) == len(seedPages), "seeded")
	uassert.AbortsContains(t, cur, "already seeded", func() { Seed(cross(cur)) })

	// a player with a wallet
	testing.SetRealm(testing.NewUserRealm(wBob))
	Join(cross(cur))
	uassert.True(t, joined[wBob], "bob joined")
	uassert.AbortsContains(t, cur, "already joined", func() { Join(cross(cur)) })
	uassert.True(t, Daily(cross(cur)) == 100, "daily bonus")
	uassert.AbortsContains(t, cur, "already took today's bonus", func() { Daily(cross(cur)) })
	shares := Bet(cross(cur), 1, true, 100)
	uassert.True(t, shares > 0, "bet bought shares")
	got := Sell(cross(cur), 1, true, shares/2)
	uassert.True(t, got > 0, "sell paid out")
	AddSource(cross(cur), 1, wSrc, wQuote)
	id := Propose(cross(cur), "Bob thinks this new claim is true", "FACT if bob is right.", "", 60, 0, "")
	uassert.True(t, id == len(claims), "proposed")
	ProposeProject(cross(cur), "acme", "Acme", "DeFi", "Acme is a lending protocol used in this test.")
	uassert.True(t, pages["acme"] != nil && pages["acme"].Kind == "project", "project page")
	uassert.AbortsContains(t, cur, "council only", func() { Void(cross(cur), 1) })
	uassert.AbortsContains(t, cur, "council only", func() { SetPage(cross(cur), "x1", "X", "body", "topic", "") })
	uassert.AbortsContains(t, cur, "council only", func() { SetRelayer(cross(cur), wBob) })
	uassert.AbortsContains(t, cur, "relayer only", func() { GuestBet(cross(cur), "gabcdefgh1", 1, true, 10) })
	uassert.AbortsContains(t, cur, "10 settled calls", func() { JoinCouncil(cross(cur)) })

	// a challenge and an objection, then the council withdraws the claim
	Challenge(cross(cur), 2, true, wSrc, wQuote, "")
	uassert.True(t, claims[1].Status == StatusChallenged, "challenged")
	testing.SetRealm(testing.NewUserRealm(wCarol))
	Join(cross(cur))
	Object(cross(cur), 2, wSrc+"/2", wQuote, "A corrected line for claim two.")
	uassert.True(t, claims[1].Ruling.Proposed == StatusBalablu, "objection flips")
	uassert.AbortsContains(t, cur, "window is still open", func() { Finalize(cross(cur), 2) })

	testing.SetRealm(testing.NewUserRealm(wAlice))
	SetRelayer(cross(cur), wRelay)
	Void(cross(cur), 2)
	uassert.True(t, claims[1].Status == StatusVoid, "voided")
	uassert.True(t, balances[wBob] == StartPoints+100-100+got-ProjectCost && balances[wCarol] == StartPoints, "bonds refunded")

	// the council opens a ruling on an open claim
	Vote(cross(cur), 3, true)
	uassert.True(t, claims[2].Status == StatusChallenged && claims[2].Ruling.ByCouncil, "council ruling")

	// the relayer plays for a guest
	testing.SetRealm(testing.NewUserRealm(wRelay))
	GuestJoin(cross(cur), "gabcdefgh1")
	uassert.True(t, GuestDaily(cross(cur), "gabcdefgh1") == 100, "guest daily")
	n := GuestBet(cross(cur), "gabcdefgh1", 1, false, 40)
	uassert.True(t, n > 0, "guest bet")
	ga, _ := guestAddr("gabcdefgh1")
	uassert.True(t, balances[ga] == StartPoints+100-40, "guest balance")
	uassert.True(t, !joined[wRelay], "the relayer itself is not a player")
	uassert.AbortsContains(t, cur, "bad guest id", func() { GuestJoin(cross(cur), "BAD") })

	// the oracle is readable by anyone
	uassert.True(t, Odds(1) > 0 && Odds(2) == -1 && ClaimCount() == len(claims), "oracle")
}
