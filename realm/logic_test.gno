package balablu

import (
	"strings"
	"testing"
)

var (
	alice = address("g1alice000000000000000000000000000000000")
	bob   = address("g1bob00000000000000000000000000000000000")
	carol = address("g1carol0000000000000000000000000000000000")
	boss  = address("g1boss00000000000000000000000000000000000")
)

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

func newClaim(t *testing.T, who address, prior int64) *Claim {
	t.Helper()
	if !joined[who] {
		must(t, join(who))
	}
	id, e := propose(who, "A claim to test the market with", "FACT if true.", "", prior)
	must(t, e)
	return getClaim(id)
}

func TestPriorSetsPrice(t *testing.T) {
	reset()
	for _, p := range []int64{1, 30, 50, 70, 99} {
		reset()
		c := newClaim(t, alice, p)
		if c.YesBP() != p*100 {
			t.Fatalf("prior %d gave %d bp", p, c.YesBP())
		}
	}
}

func TestBuyMovesPriceKeepsInvariant(t *testing.T) {
	reset()
	c := newClaim(t, alice, 50)
	k0 := c.Yes * c.No
	before := c.YesBP()
	shares, e := bet(alice, c.ID, true, 100)
	must(t, e)
	if shares <= 100 {
		t.Fatalf("at 50%% odds 100 points must buy more than 100 shares, got %d", shares)
	}
	if c.YesBP() <= before || c.Yes*c.No < k0 {
		t.Fatal("buying FACT must raise its price and never shrink the pool")
	}
	if balances[alice] != StartPoints-100 || c.Volume != 100 {
		t.Fatal("balance or volume wrong")
	}
}

func TestSellRoundTripNeverProfits(t *testing.T) {
	for _, side := range []bool{true, false} {
		for _, amt := range []int64{1, 7, 100, 500} {
			reset()
			c := newClaim(t, alice, 40)
			k0 := c.Yes * c.No
			shares, e := bet(alice, c.ID, side, amt)
			must(t, e)
			out, e := sell(alice, c.ID, side, shares)
			if amt < 5 && e != "" {
				continue // dust can be unsellable, that's fine
			}
			must(t, e)
			if out > amt {
				t.Fatalf("buy %d then sell gave back %d: free money", amt, out)
			}
			if out < amt-2 {
				t.Fatalf("buy %d then sell gave back only %d", amt, out)
			}
			if c.Yes*c.No < k0 {
				t.Fatal("selling shrank the pool")
			}
		}
	}
}

func TestSellGuards(t *testing.T) {
	reset()
	c := newClaim(t, alice, 50)
	_, e := sell(alice, c.ID, true, 1)
	wantErr(t, e) // no position
	shares, _ := bet(alice, c.ID, true, 50)
	_, e = sell(alice, c.ID, true, shares+1)
	wantErr(t, e)
	_, e = sell(alice, c.ID, false, 1) // holds no NO shares
	wantErr(t, e)
	half := shares / 2
	_, e = sell(alice, c.ID, true, half)
	must(t, e)
	if c.Pos[alice].Yes != shares-half {
		t.Fatal("partial sell left the wrong share count")
	}
}

func TestBetGuards(t *testing.T) {
	reset()
	_, e := bet(alice, 1, true, 10)
	wantErr(t, e) // no claims
	c := newClaim(t, alice, 50)
	wantErr(t, join(alice))
	for _, amt := range []int64{0, -5, MaxBet + 1} {
		_, e = bet(alice, c.ID, true, amt)
		wantErr(t, e)
	}
	_, e = bet(bob, c.ID, true, 10) // bob never joined
	wantErr(t, e)
	balances[alice] = 3
	_, e = bet(alice, c.ID, true, 10)
	wantErr(t, e)
}

func TestProposeGuards(t *testing.T) {
	reset()
	must(t, join(alice))
	_, e := propose(alice, "short", "", "", 50)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", "", "", 0)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", "", "", 100)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", "", "nopage", 50)
	wantErr(t, e)
	_, e = propose(alice, "A long enough claim text", strings.Repeat("x", 401), "", 50)
	wantErr(t, e)
	for i := 0; i < MaxOpenBy; i++ {
		_, e = propose(alice, "Claim number "+string(rune('a'+i))+" is true", "", "", 50)
		must(t, e)
	}
	_, e = propose(alice, "One claim too many here", "", "", 50)
	wantErr(t, e)
}

func TestSources(t *testing.T) {
	reset()
	c := newClaim(t, alice, 50)
	wantErr(t, addSource(bob, c.ID, "https://example.com", "A quote that is long enough"))
	wantErr(t, addSource(alice, c.ID, "http://example.com", "A quote that is long enough"))
	wantErr(t, addSource(alice, c.ID, "https://exa mple.com", "A quote that is long enough"))
	wantErr(t, addSource(alice, c.ID, "https://example.com", "short"))
	must(t, addSource(alice, c.ID, "https://example.com", "A quote that is long enough"))
	wantErr(t, addSource(alice, c.ID, "https://example.com", "A quote that is long enough"))
	for i := 1; i < MaxSources; i++ {
		must(t, addSource(alice, c.ID, "https://example.com/"+string(rune('a'+i)), "A quote that is long enough"))
	}
	wantErr(t, addSource(alice, c.ID, "https://example.com/z", "A quote that is long enough"))
}

func TestCouncilResolveCollect(t *testing.T) {
	reset()
	must(t, addCouncil(alice, alice))
	must(t, addCouncil(alice, bob))
	must(t, addCouncil(alice, carol))
	wantErr(t, addCouncil(address("g1mallory"), address("g1mallory")))
	wantErr(t, addCouncil(alice, address("guest:abcdefgh")))
	c := newClaim(t, alice, 50)
	must(t, join(bob))
	sa, e := bet(alice, c.ID, true, 200)
	must(t, e)
	_, e = bet(bob, c.ID, false, 200)
	must(t, e)

	_, e = collect(alice, c.ID)
	wantErr(t, e) // still open
	wantErr(t, vote(address("g1mallory"), c.ID, true))
	must(t, vote(alice, c.ID, true))
	must(t, vote(alice, c.ID, true)) // re-voting does not double count
	if c.Status != StatusOpen {
		t.Fatal("one vote of three must not settle")
	}
	must(t, vote(bob, c.ID, true))
	if c.Status != StatusFact {
		t.Fatal("two of three must settle FACT")
	}
	wantErr(t, vote(carol, c.ID, false))
	_, e = bet(alice, c.ID, true, 10)
	wantErr(t, e) // no bets after settling
	_, e = sell(alice, c.ID, true, 1)
	wantErr(t, e)

	pay, e := collect(alice, c.ID)
	must(t, e)
	if pay != sa {
		t.Fatalf("winner gets 1 point per share: %d vs %d", pay, sa)
	}
	pb, e := collect(bob, c.ID)
	must(t, e)
	if pb != 0 {
		t.Fatal("loser gets nothing")
	}
	_, e = collect(alice, c.ID)
	wantErr(t, e) // no double collect
	if openBy[alice] != 0 {
		t.Fatal("settling frees the author's open slot")
	}
}

func TestBalabluSettlement(t *testing.T) {
	reset()
	must(t, addCouncil(alice, alice))
	c := newClaim(t, alice, 70)
	must(t, join(bob))
	sb, _ := bet(bob, c.ID, false, 100)
	must(t, vote(alice, c.ID, false))
	if c.Status != StatusBalablu {
		t.Fatal("single council member settles at once")
	}
	pay, e := collect(bob, c.ID)
	must(t, e)
	if pay != sb {
		t.Fatal("BALABLU winners are paid")
	}
}

func TestGuestAddr(t *testing.T) {
	for _, bad := range []string{"", "short", "UPPERCASE123", "has space1", "a/b/c/d/e/f", strings.Repeat("a", 41)} {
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

func TestSetPageAndRelayer(t *testing.T) {
	reset()
	must(t, addCouncil(alice, alice))
	wantErr(t, setPage(bob, "gno", "Gno", "body"))
	wantErr(t, setPage(alice, "Bad Slug", "Gno", "body"))
	wantErr(t, setPage(alice, "gno", "", "body"))
	must(t, setPage(alice, "gno", "Gno", "v1"))
	must(t, setPage(alice, "gno", "Gno", "v2"))
	if len(pageOrder) != 1 || pages["gno"].Body != "v2" || pages["gno"].Version != 2 {
		t.Fatal("edit replaces and bumps the version")
	}
	wantErr(t, setRelayer(bob, bob))
	must(t, setRelayer(alice, bob))
	if relayer != bob {
		t.Fatal("relayer not set")
	}
}

func TestNetWorth(t *testing.T) {
	reset()
	c := newClaim(t, alice, 50)
	bet(alice, c.ID, true, 100)
	nw := netWorth(alice)
	if nw < StartPoints-100 || nw > StartPoints+100 {
		t.Fatalf("net worth out of range: %d", nw)
	}
}
