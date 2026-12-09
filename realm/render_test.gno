package balablu

import (
	"strings"
	"testing"
)

func seeded(t *testing.T) {
	reset()
	must(t, addCouncil(boss, boss))
	seed(boss)
}

func TestSeedContent(t *testing.T) {
	seeded(t)
	if len(claims) != len(seedClaims) || len(pageOrder) != len(seedPages) {
		t.Fatal("seed counts")
	}
	// every [#n] marker on a page points at a claim that belongs to that page
	for _, slug := range pageOrder {
		body := pages[slug].Body
		for {
			i := strings.Index(body, "[#")
			if i < 0 {
				break
			}
			j := strings.Index(body[i:], "]")
			id := 0
			for _, r := range body[i+2 : i+j] {
				id = id*10 + int(r-'0')
			}
			c := getClaim(id)
			if c == nil || c.PageSlug != slug {
				t.Fatalf("page %s marks claim %d which is not on it", slug, id)
			}
			body = body[i+j+1:]
		}
	}
}

func TestRenderPages(t *testing.T) {
	seeded(t)
	home := Render("")
	for _, want := range []string{"BalaBlu", "Encyclopedia", "Octopus", "% FACT"} {
		if !strings.Contains(home, want) {
			t.Fatal("home missing " + want)
		}
	}
	pg := Render("page/octopus")
	body := pg[:strings.Index(pg, "## Claims on this page")]
	if !strings.Contains(body, "heart [**88% FACT**](/r/balablu/v1:claim/8)") || strings.Contains(body, "[#8]") {
		t.Fatal("claim markers must become odds links:\n" + pg)
	}
	if !strings.Contains(Render("claim/8"), "three hearts") || !strings.Contains(Render("claim/8"), "Evidence") {
		t.Fatal("claim page")
	}
	for _, p := range []string{"how", "leaderboard", "council", "player/" + string(boss), "player/g1nobody", "claim/999", "claim/x", "page/nope", "zzz"} {
		if Render(p) == "" {
			t.Fatal("empty render: " + p)
		}
	}
	if !strings.Contains(Render("claim/999"), "Not found") {
		t.Fatal("not found page")
	}
}

func TestAPI(t *testing.T) {
	seeded(t)
	must(t, join(alice))
	bet(alice, 8, true, 120)
	ga, _ := guestAddr("gabcdef12345678")
	must(t, join(ga))
	bet(ga, 2, false, 50)
	must(t, vote(boss, 2, false))

	for _, p := range []string{"state", "leaderboard", "claim/8", "claim/2", "page/honey", "player/" + string(alice), "player/" + string(ga), "claim/999", "page/nope", "nope"} {
		out := Render("api/" + p)
		if !strings.HasPrefix(out, "{") || !strings.HasSuffix(out, "}") {
			t.Fatal("api/" + p + " is not a JSON object: " + out)
		}
		// printed so scripts/check-json.mjs can JSON.parse every one
		println("APIJSON " + out)
	}
	if !strings.Contains(Render("api/claim/2"), `"status":"balablu"`) {
		t.Fatal("settled status in api")
	}
	if !strings.Contains(Render("api/leaderboard"), `"guests":[{"who":"guest:gabcdef12345678"`) {
		t.Fatal("guests are listed apart: " + Render("api/leaderboard"))
	}
}

func TestJSONEscaping(t *testing.T) {
	w := &jw{}
	w.str("a\"b\\c\nd\te\x01")
	if w.b.String() != `"a\"b\\c\nd\te\u0001"` {
		t.Fatal("escape: " + w.b.String())
	}
}
