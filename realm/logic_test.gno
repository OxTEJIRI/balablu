package balablu

import (
	"strings"
	"testing"
)

var (
	alice = address("g1alice000000000000000000000000000000000")
	bob   = address("g1bob00000000000000000000000000000000000")
	carol = address("g1carol0000000000000000000000000000000000")
	dave  = address("g1dave00000000000000000000000000000000000")
	boss  = address("g1boss00000000000000000000000000000000000")
)

const t0 = int64(1796800000) // a fixed "now" for tests: 9 Dec 2026

func reset() {
	claims = nil
	pages = map[string]*Page{}
	pageOrder = nil
	balances = map[address]int64{}
	joined = map[address]bool{}
	players = nil
	council = map[address]bool{}
	councilList = nil
	openBy = map[address]int{}
	relayer = ""
	stats = map[address]*Stats{}
	seasons = map[string]map[address]int64{}
}

func must(t *testing.T, e string) {
	t.Helper()
	if e != "" {
		t.Fatal("unexpected error: " + e)
	}
}

func wantErr(t *testing.T, e string) {
	t.Helper()
	if e == "" {
		t.Fatal("expected an error")
	}
}

func joinAll(t *testing.T, who ...address) {
	for _, w := range who {
		if !joined[w] {
			must(t, join(w))
		}
	}
}

func newTestClaim(t *testing.T, who address, prior int64) *Claim {
	t.Helper()
	joinAll(t, who)
	id, e := propose(who, "A claim to test the market with", "FACT if true.", "", prior, 0, "", t0)
	must(t, e)
	return getClaim(id)
}

const src = "https://example.com/source"
const quote = "A quote that is long enough to count."

// ---------- market ----------

func TestPriorSetsPrice(t *testing.T) {
	for _, p := range []int64{1, 30, 50, 70, 99} {
		reset()
		c := newTestClaim(t, alice, p)
		if c.YesBP() != p*100 {
			t.Fatalf("prior %d gave %d bp", p, c.YesBP())
		}
	}
}

func TestBuyMovesPriceKeepsInvariant(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	k0 := c.Yes * c.No
	before := c.YesBP()
	shares, e := bet(alice, c.ID, true, 100, t0)
	must(t, e)
	if shares <= 100 || c.YesBP() <= before || c.Yes*c.No < k0 {
		t.Fatal("a FACT buy at 50% must buy >100 shares, raise the price and keep the pool")
	}
	if balances[alice] != StartPoints-100 || c.Volume != 100 || c.Pos[alice].Cost != 100 {
		t.Fatal("balance, volume or cost basis wrong")
	}
}

func TestSellRoundTripNeverProfits(t *testing.T) {
	for _, side := range []bool{true, false} {
		for _, amt := range []int64{7, 100, 500} {
			reset()
			c := newTestClaim(t, alice, 40)
			k0 := c.Yes * c.No
			shares, e := bet(alice, c.ID, side, amt, t0)
			must(t, e)
			out, e := sell(alice, c.ID, side, shares, t0)
			must(t, e)
			if out > amt || out < amt-2 || c.Yes*c.No < k0 {
				t.Fatalf("buy %d then sell gave %d", amt, out)
			}
			if c.Pos[alice].Cost != 0 {
				t.Fatal("selling everything must clear the cost basis")
			}
		}
	}
}

func TestBetGuards(t *testing.T) {
	reset()
	_, e := bet(alice, 1, true, 10, t0)
	wantErr(t, e)
	c := newTestClaim(t, alice, 50)
	wantErr(t, join(alice))
	for _, amt := range []int64{0, -5, MaxBet + 1} {
		_, e = bet(alice, c.ID, true, amt, t0)
		wantErr(t, e)
	}
	_, e = bet(bob, c.ID, true, 10, t0)
	wantErr(t, e) // never joined
	balances[alice] = 3
	_, e = bet(alice, c.ID, true, 10, t0)
	wantErr(t, e)
}

func TestProposeGuards(t *testing.T) {
	reset()
	joinAll(t, alice)
	_, e := propose(alice, "short", "", "", 50, 0, "", t0)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", "", "", 0, 0, "", t0)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", "", "nopage", 50, 0, "", t0)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", strings.Repeat("x", 401), "", 50, 0, "", t0)
	wantErr(t, e)
	// forecasts need a sensible date and a named source
	_, e = propose(alice, "BTC closes above 1 dollar", "", "", 50, t0+60, "CoinGecko", t0)
	wantErr(t, e)
	_, e = propose(alice, "BTC closes above 1 dollar", "", "", 50, t0+86400, "", t0)
	wantErr(t, e)
	for i := 0; i < MaxOpenBy; i++ {
		_, e = propose(alice, "Claim number "+string(rune('a'+i))+" is true", "", "", 50, 0, "", t0)
		must(t, e)
	}
	_, e = propose(alice, "One claim too many here", "", "", 50, 0, "", t0)
	wantErr(t, e)
}

func TestSources(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	wantErr(t, addSource(bob, c.ID, src, quote))
	wantErr(t, addSource(alice, c.ID, "http://example.com", quote))
	wantErr(t, addSource(alice, c.ID, "https://exa mple.com", quote))
	wantErr(t, addSource(alice, c.ID, src, "short"))
	must(t, addSource(alice, c.ID, src, quote))
	must(t, addSource(alice, c.ID, src, quote)) // same link again: no duplicate, no error
	if len(c.Sources) != 1 || statsOf(alice).Sources != 1 {
		t.Fatal("duplicate source added")
	}
}

// ---------- rulings ----------

func TestChallengeFinalizeAndBonds(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	joinAll(t, bob, carol)
	sa, _ := bet(alice, c.ID, true, 100, t0)
	bet(bob, c.ID, false, 100, t0)

	wantErr(t, challenge(carol, c.ID, true, "http://bad", quote, "", t0))
	wantErr(t, challenge(carol, c.ID, true, src, quote, "a correction for a FACT", t0))
	must(t, challenge(carol, c.ID, true, src, quote, "", t0))
	if c.Status != StatusChallenged || balances[carol] != StartPoints-BaseBond {
		t.Fatal("challenge must pause the claim and take the bond")
	}
	_, e := bet(alice, c.ID, true, 10, t0)
	wantErr(t, e) // trading paused
	wantErr(t, challenge(bob, c.ID, false, src, quote, "", t0))
	wantErr(t, finalize(c.ID, t0+1)) // window open
	deadline := c.Ruling.Deadline
	if deadline != t0+window(c.Volume) {
		t.Fatal("window")
	}
	wantErr(t, object(bob, c.ID, src, quote, "", deadline)) // too late
	must(t, finalize(c.ID, deadline))
	if c.Status != StatusFact || c.Resolved != deadline {
		t.Fatal("finalize settles the proposed outcome")
	}
	if balances[carol] != StartPoints {
		t.Fatal("an unopposed challenger gets the bond back")
	}
	pay, e := collect(alice, c.ID, deadline)
	must(t, e)
	if pay != sa {
		t.Fatal("winner collects one point per share")
	}
	if statsOf(alice).Settled != 1 || statsOf(alice).Correct != 1 || statsOf(bob).Correct != 0 || statsOf(bob).Settled != 1 {
		t.Fatal("settlement scores every holder")
	}
}

func TestObjectionsFlipAndPay(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	joinAll(t, bob, carol)
	must(t, challenge(alice, c.ID, true, src, quote, "", t0))
	wantErr(t, object(alice, c.ID, src, quote, "", t0+1)) // can't object to yourself
	must(t, object(bob, c.ID, src+"/2", quote, "A corrected version of the claim", t0+1))
	r := c.Ruling
	if r.Proposed != StatusBalablu || r.Objections != 1 || lastBond(r) != 2*BaseBond {
		t.Fatal("an objection doubles the bond and flips the proposal")
	}
	if balances[bob] != StartPoints-2*BaseBond {
		t.Fatal("objection bond taken")
	}
	must(t, finalize(c.ID, r.Deadline))
	if c.Status != StatusBalablu {
		t.Fatal("settled BALABLU")
	}
	// bob's 100 wins alice's 50
	if balances[bob] != StartPoints+BaseBond || balances[alice] != StartPoints-BaseBond {
		t.Fatalf("bonds: bob %d alice %d", balances[bob], balances[alice])
	}
	if statsOf(bob).RulingsWon != 1 || statsOf(alice).RulingsLost != 1 {
		t.Fatal("ruling stats")
	}
	// the correction opened as a new claim on the same page, linked both ways
	if c.CorrectedBy == 0 {
		t.Fatal("correction claim not opened")
	}
	n := getClaim(c.CorrectedBy)
	if n.Text != "A corrected version of the claim" || n.Corrects != c.ID || n.Author != bob || len(n.Sources) != len(c.Sources) {
		t.Fatal("correction claim wrong")
	}
}

func TestThreeObjectionsEscalate(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	joinAll(t, bob, carol, dave)
	must(t, addCouncil(boss, boss))
	must(t, challenge(alice, c.ID, true, src, quote, "", t0))
	must(t, object(bob, c.ID, src, quote, "", t0+1))
	must(t, object(carol, c.ID, src, quote, "", t0+2))
	must(t, object(dave, c.ID, src, quote, "", t0+3))
	if c.Status != StatusEscalated || c.Ruling.Deadline != 0 {
		t.Fatal("the third objection escalates to the council")
	}
	if lastBond(c.Ruling) != 8*BaseBond {
		t.Fatal("bonds double each time: 50, 100, 200, 400")
	}
	wantErr(t, finalize(c.ID, t0+99999))
	wantErr(t, vote(alice, c.ID, true, t0+4))
	must(t, vote(boss, c.ID, true, t0+4)) // council of one: decides
	if c.Status != StatusFact {
		t.Fatal("council decides")
	}
	// FACT side: alice 50 + carol 200 = 250 wins bob 100 + dave 400 = 500
	if balances[alice] != StartPoints+100 || balances[carol] != StartPoints+400 || balances[bob] != StartPoints-100 || balances[dave] != StartPoints-400 {
		t.Fatalf("pro-rata payout: alice %d carol %d bob %d dave %d", balances[alice], balances[carol], balances[bob], balances[dave])
	}
}

func TestCouncilOpensRulingAnyoneCanObject(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	joinAll(t, bob)
	must(t, addCouncil(boss, boss))
	wantErr(t, vote(bob, c.ID, true, t0))
	must(t, vote(boss, c.ID, false, t0))
	if c.Status != StatusChallenged || !c.Ruling.ByCouncil || len(c.Ruling.Bonds) != 0 {
		t.Fatal("a council vote on an open claim starts a bond-free ruling")
	}
	must(t, object(bob, c.ID, src, quote, "", t0+1))
	if lastBond(c.Ruling) != BaseBond || c.Ruling.Proposed != StatusFact {
		t.Fatal("first objection to a council ruling costs the base bond")
	}
	must(t, finalize(c.ID, c.Ruling.Deadline))
	if c.Status != StatusFact || balances[bob] != StartPoints {
		t.Fatal("bob wins, nothing to take: gets his bond back")
	}
}

func TestForecasts(t *testing.T) {
	reset()
	joinAll(t, alice, bob)
	settles := t0 + 7*86400
	id, e := propose(alice, "BTC closes above 100,000 dollars on the date", "FACT if CoinGecko's daily close is above.", "", 40, settles, "CoinGecko daily close", t0)
	must(t, e)
	c := getClaim(id)
	if c.Kind != KindForecast {
		t.Fatal("kind")
	}
	_, e = bet(bob, id, true, 50, t0+10)
	must(t, e)
	wantErr(t, challenge(bob, id, true, src, quote, "", t0+10)) // too early
	_, e = bet(bob, id, true, 50, settles)
	wantErr(t, e) // betting closed at the settle time
	must(t, challenge(bob, id, true, src, quote, "", settles+1))
}

func TestVoidRefundsEverything(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	joinAll(t, bob)
	must(t, addCouncil(boss, boss))
	bet(alice, c.ID, true, 120, t0)
	must(t, challenge(bob, c.ID, false, src, quote, "", t0))
	wantErr(t, void(alice, c.ID, t0))
	must(t, void(boss, c.ID, t0))
	if c.Status != StatusVoid || balances[bob] != StartPoints {
		t.Fatal("void returns bonds")
	}
	pay, e := collect(alice, c.ID, t0)
	must(t, e)
	if pay != 120 || balances[alice] != StartPoints {
		t.Fatal("void refunds the cost")
	}
	if Odds(c.ID) != -1 {
		t.Fatal("oracle hides void claims")
	}
}

// ---------- reputation, seasons, daily ----------

func TestDailyStreak(t *testing.T) {
	reset()
	joinAll(t, alice)
	day := int64(86400)
	n, e := daily(alice, t0)
	must(t, e)
	if n != 100 {
		t.Fatal("first bonus 100")
	}
	_, e = daily(alice, t0+60)
	wantErr(t, e) // same day
	n, _ = daily(alice, t0+day)
	if n != 110 || statsOf(alice).Streak != 2 {
		t.Fatal("streak day 2 pays 110")
	}
	n, _ = daily(alice, t0+3*day) // skipped a day
	if n != 100 || statsOf(alice).Streak != 1 || statsOf(alice).BestStreak != 2 {
		t.Fatal("a gap resets the streak")
	}
	for i := int64(4); i < 20; i++ {
		n, _ = daily(alice, t0+i*day)
	}
	if n != 200 {
		t.Fatal("streak bonus caps at +100")
	}
}

func TestTruthScoreAndMeritSeat(t *testing.T) {
	reset()
	if TruthScore(nil) != 50 {
		t.Fatal("unknown players start at 50")
	}
	joinAll(t, alice)
	st := statsOf(alice)
	st.Settled, st.Correct = 1, 1
	if TruthScore(st) >= 70 {
		t.Fatal("one lucky call is not a 70+ score")
	}
	wantErr(t, joinCouncil(alice))
	st.Settled, st.Correct = 20, 19
	if TruthScore(st) < 80 {
		t.Fatal("19 of 20 should score high")
	}
	must(t, joinCouncil(alice))
	ga, _ := guestAddr("gabcdef12345678")
	statsOf(ga).Settled, statsOf(ga).Correct = 20, 20
	wantErr(t, joinCouncil(ga))
}

func TestSeasonsTrackRealizedProfit(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 50)
	joinAll(t, bob)
	must(t, addCouncil(boss, boss))
	sa, _ := bet(alice, c.ID, true, 100, t0)
	must(t, vote(boss, c.ID, true, t0))
	must(t, finalize(c.ID, c.Ruling.Deadline))
	collect(alice, c.ID, t0)
	key := seasonOf(t0)
	if key != "2026-12" {
		t.Fatal("season key " + key)
	}
	if seasons[key][alice] != sa-100 || statsOf(alice).Profit != sa-100 {
		t.Fatal("season score is realized profit")
	}
}

// ---------- projects and oracle ----------

func TestProjects(t *testing.T) {
	reset()
	joinAll(t, alice)
	ga, _ := guestAddr("gabcdef12345678")
	joinAll(t, ga)
	wantErr(t, proposeProject(ga, "acme", "Acme", "DeFi", "Acme is a lending protocol for testing.", t0))
	wantErr(t, proposeProject(alice, "Bad Slug", "Acme", "DeFi", "Acme is a lending protocol for testing.", t0))
	wantErr(t, proposeProject(alice, "acme", "Acme", "DeFi", "too short", t0))
	must(t, proposeProject(alice, "acme", "Acme", "DeFi", "Acme is a lending protocol for testing.", t0))
	if balances[alice] != StartPoints-ProjectCost {
		t.Fatal("project costs points")
	}
	wantErr(t, proposeProject(alice, "acme", "Acme", "DeFi", "Acme is a lending protocol for testing.", t0))
	if len(claims) != len(checklist) || pages["acme"].Kind != "project" {
		t.Fatal("checklist claims")
	}
	for _, c := range claims {
		if c.Kind != KindCheck || !strings.Contains(c.Text, "Acme") || strings.Contains(c.Text, "{T}") || c.PageSlug != "acme" {
			t.Fatal("checklist claim: " + c.Text)
		}
		if !strings.Contains(pages["acme"].Body, "[#"+itoa(int64(c.ID))+"]") {
			t.Fatal("page must mark every checklist claim")
		}
	}
	if openBy[alice] != 0 {
		t.Fatal("checklist claims don't use the proposer's open slots")
	}
	bp, settled, total := ProjectScore("acme")
	if bp != 5000 || settled != 0 || total != len(checklist) {
		t.Fatal("fresh checklist scores 50%")
	}
}

func TestOracle(t *testing.T) {
	reset()
	c := newTestClaim(t, alice, 70)
	must(t, addCouncil(boss, boss))
	if Odds(c.ID) != 7000 || Odds(99) != -1 || ClaimCount() != 1 || ClaimText(c.ID) != c.Text {
		t.Fatal("oracle reads")
	}
	if s, _ := Outcome(c.ID); s {
		t.Fatal("not settled yet")
	}
	must(t, vote(boss, c.ID, true, t0))
	must(t, finalize(c.ID, c.Ruling.Deadline))
	if s, f := Outcome(c.ID); !s || !f || Odds(c.ID) != 10000 {
		t.Fatal("settled FACT")
	}
}

func TestGuestAddr(t *testing.T) {
	for _, bad := range []string{"", "short", "UPPERCASE123", "has space1", strings.Repeat("a", 41)} {
		if _, e := guestAddr(bad); e == "" {
			t.Fatal("accepted bad guest id: " + bad)
		}
	}
	a, e := guestAddr("g1234567890abcdef")
	must(t, e)
	if string(a) != "guest:g1234567890abcdef" || !isGuest(a) {
		t.Fatal("guest address shape")
	}
}

func TestPagesAndRelayer(t *testing.T) {
	reset()
	must(t, addCouncil(alice, alice))
	wantErr(t, setPage(bob, "gno", "Gno", "body", "topic", "", t0))
	wantErr(t, setPage(alice, "gno", "Gno", "body", "weird", "", t0))
	must(t, setPage(alice, "gno", "Gno", "v1", "topic", "Language", t0))
	must(t, setPage(alice, "gno", "Gno", "v2", "topic", "Language", t0))
	if len(pageOrder) != 1 || pages["gno"].Body != "v2" || pages["gno"].Version != 2 {
		t.Fatal("edit replaces and bumps the version")
	}
	wantErr(t, setRelayer(bob, bob))
	must(t, setRelayer(alice, bob))
}
