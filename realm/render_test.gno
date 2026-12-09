package balablu

import (
	"strings"
	"testing"
)

func seeded(t *testing.T) {
	reset()
	must(t, addCouncil(boss, boss))
	seed(boss, t0)
}

func TestSeedContent(t *testing.T) {
	seeded(t)
	facts := 0
	projects := 0
	for _, p := range seedPages {
		facts += len(p.facts)
		if p.kind == "project" {
			projects++
		}
	}
	want := facts + projects*len(checklist) + len(seedForecasts)
	if len(claims) != want || len(pageOrder) != len(seedPages) {
		t.Fatalf("seed counts: %d claims (want %d), %d pages", len(claims), want, len(pageOrder))
	}
	for _, c := range claims {
		if len(c.Text) > 200 || len(c.Rule) > 400 || strings.Contains(c.Text, "{T}") {
			t.Fatal("bad seed claim: " + c.Text)
		}
		if c.Kind == KindFact && len(c.Sources) != 1 {
			t.Fatal("every seeded fact has its source: " + c.Text)
		}
	}
	// every [#n] on a page points at a claim of that page, and every
	// non-forecast claim of a page is marked on it
	for _, slug := range pageOrder {
		body := pages[slug].Body
		if strings.Contains(body, "%1") || strings.Contains(body, "%2") {
			t.Fatal("unreplaced placeholder on " + slug)
		}
		marked := map[int]bool{}
		rest := body
		for {
			i := strings.Index(rest, "[#")
			if i < 0 {
				break
			}
			j := strings.Index(rest[i:], "]")
			id := 0
			for _, r := range rest[i+2 : i+j] {
				id = id*10 + int(r-'0')
			}
			c := getClaim(id)
			if c == nil || c.PageSlug != slug {
				t.Fatalf("page %s marks claim %d which is not on it", slug, id)
			}
			marked[id] = true
			rest = rest[i+j+1:]
		}
		for _, c := range claims {
			if c.PageSlug == slug && c.Kind != KindForecast && !marked[c.ID] {
				t.Fatalf("claim %d is not marked on page %s", c.ID, slug)
			}
		}
	}
}

func TestRenderPages(t *testing.T) {
	seeded(t)
	home := Render("")
	for _, want := range []string{"BalaBlu", "Projects", "Bitcoin", "Upcoming forecasts", "checklist"} {
		if !strings.Contains(home, want) {
			t.Fatal("home missing " + want)
		}
	}
	pg := Render("page/bitcoin")
	if strings.Contains(pg[:strings.Index(pg, "## Claims on this page")], "[#") {
		t.Fatal("claim markers must become odds links")
	}
	if !strings.Contains(pg, "Checklist score: 50%") {
		t.Fatal("project score")
	}
	if !strings.Contains(Render("claim/1"), "21 million") || !strings.Contains(Render("claim/1"), "Evidence") {
		t.Fatal("claim page")
	}
	for _, p := range []string{"how", "leaderboard", "council", "rulings", "player/" + string(boss), "player/g1nobody", "claim/999", "claim/x", "page/nope", "zzz"} {
		if Render(p) == "" {
			t.Fatal("empty render: " + p)
		}
	}
}

func TestRulingRenders(t *testing.T) {
	seeded(t)
	joinAll(t, alice, bob)
	must(t, challenge(alice, 1, true, src, quote, "", t0))
	must(t, object(bob, 1, src+"/x", quote, "There will be more than 21 million bitcoin.", t0+5))
	out := Render("claim/1")
	for _, want := range []string{"## Ruling", "BALABLU", "bonded"} {
		if !strings.Contains(out, want) {
			t.Fatal("claim page ruling missing " + want + "\n" + out)
		}
	}
	if !strings.Contains(Render("rulings"), "#1") {
		t.Fatal("rulings list")
	}
}

func TestAPI(t *testing.T) {
	seeded(t)
	joinAll(t, alice, bob)
	bet(alice, 1, true, 120, t0)
	ga, _ := guestAddr("gabcdef12345678")
	joinAll(t, ga)
	bet(ga, 2, false, 50, t0)
	daily(alice, t0)
	must(t, challenge(alice, 3, true, src, quote, "", t0))
	must(t, object(bob, 3, src+"/y", quote, "A corrected line for this claim.", t0+1))
	must(t, vote(boss, 4, false, t0))
	must(t, finalize(4, claims[3].Ruling.Deadline))

	for _, p := range []string{"state", "leaderboard", "rulings", "claim/1", "claim/3", "claim/4", "page/bitcoin", "page/gno", "player/" + string(alice), "player/" + string(ga), "claim/999", "page/nope", "nope"} {
		out := Render("api/" + p)
		if !strings.HasPrefix(out, "{") || !strings.HasSuffix(out, "}") {
			t.Fatal("api/" + p + " is not a JSON object: " + out)
		}
		println("APIJSON " + out) // scripts/check-json.mjs and CI parse every one
	}
	if !strings.Contains(Render("api/claim/4"), `"status":"balablu"`) || !strings.Contains(Render("api/claim/3"), `"proposed":"balablu"`) {
		t.Fatal("ruling status in api")
	}
	if !strings.Contains(Render("api/state"), `"checklist":{"score_bp":5000`) {
		t.Fatal("project checklist in state")
	}
	if !strings.Contains(Render("api/player/"+string(alice)), `"streak":1`) {
		t.Fatal("daily streak in player")
	}
}

func TestJSONEscaping(t *testing.T) {
	w := &jw{}
	w.str("a\"b\\c\nd\te\x01")
	if w.b.String() != `"a\"b\\c\nd\te\u0001"` {
		t.Fatal("escape: " + w.b.String())
	}
}
