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
	wRelay = testutils.TestAddress("relay")
)

func TestWrappersFlow(cur realm, t *testing.T) {
	reset()
	must(t, addCouncil(wAlice, wAlice))
	seed(wAlice)

	// a player with a wallet
	testing.SetRealm(testing.NewUserRealm(wBob))
	Join(cross(cur))
	uassert.True(t, joined[wBob], "bob joined")
	uassert.AbortsContains(t, cur, "already joined", func() { Join(cross(cur)) })
	shares := Bet(cross(cur), 8, true, 100)
	uassert.True(t, shares > 100, "bet bought shares")
	got := Sell(cross(cur), 8, true, shares/2)
	uassert.True(t, got > 0, "sell paid out")
	AddSource(cross(cur), 8, "https://example.org/octopus", "Octopuses have three hearts, says this page.")
	uassert.True(t, len(claims[7].Sources) == 2, "source added")
	id := Propose(cross(cur), "Bob thinks this new claim is true", "FACT if bob is right.", "", 60)
	uassert.True(t, id == len(claims), "proposed")
	uassert.AbortsContains(t, cur, "council only", func() { Vote(cross(cur), 8, true) })
	uassert.AbortsContains(t, cur, "council only", func() { SetPage(cross(cur), "x1", "X", "body") })
	uassert.AbortsContains(t, cur, "council only", func() { SetRelayer(cross(cur), wBob) })
	uassert.AbortsContains(t, cur, "relayer only", func() { GuestBet(cross(cur), "gabcdefgh1", 8, true, 10) })

	// the council settles
	testing.SetRealm(testing.NewUserRealm(wAlice))
	SetRelayer(cross(cur), wRelay)
	Vote(cross(cur), 8, true)
	uassert.True(t, claims[7].Status == StatusFact, "settled FACT")

	testing.SetRealm(testing.NewUserRealm(wBob))
	paid := Collect(cross(cur), 8)
	uassert.True(t, paid == shares-shares/2, "collect pays the remaining shares")

	// the relayer plays for a guest
	testing.SetRealm(testing.NewUserRealm(wRelay))
	GuestJoin(cross(cur), "gabcdefgh1")
	n := GuestBet(cross(cur), "gabcdefgh1", 1, false, 40)
	uassert.True(t, n > 0, "guest bet")
	ga, _ := guestAddr("gabcdefgh1")
	uassert.True(t, balances[ga] == StartPoints-40, "guest balance")
	uassert.True(t, !joined[wRelay], "the relayer itself is not a player")
	uassert.AbortsContains(t, cur, "bad guest id", func() { GuestJoin(cross(cur), "BAD") })
}
