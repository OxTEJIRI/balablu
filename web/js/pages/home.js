import { html, Blu, OddsBar, Loading, useData, fmt } from '../ui.js';
import { getState } from '../data.js';
import { START_POINTS, REALM, GNOWEB } from '../config.js';

const shortRealm = REALM.replace(/(g1[0-9a-z]{4})[0-9a-z]+([0-9a-z]{3})/, '$1…$2');

function ClaimCard({ c, pages }) {
  const page = pages.find((p) => p.slug === c.page);
  return html`<a class="card claimcard" href=${`/claim/${c.id}`}>
    <div class="row between mono" style="font-size:12px;font-weight:700"><span>#${c.id}${page ? ` · ${page.title}` : ''}</span>
      <span class=${'status ' + (c.status === 'open' ? 'open' : c.status === 'fact' ? 'won' : 'lost')}>${c.status === 'open' ? 'OPEN' : c.status === 'fact' ? 'FACT' : 'BALABLU'}</span></div>
    <p class="serif" style="margin:0;font-size:20px;line-height:1.35;font-weight:600;flex:1">${c.text}</p>
    <${OddsBar} bps=${c.odds_bp}/>
  </a>`;
}

export function Home() {
  const { data: s, error } = useData(() => getState());
  // most-bet open claims first, then the most undecided
  const hot = s ? [...s.claims].filter((c) => c.status === 'open').sort((a, b) => b.volume - a.volume || Math.abs(a.odds_bp - 5000) - Math.abs(b.odds_bp - 5000)).slice(0, 6) : [];
  const hero = hot[0];
  return html`<div>
    <section class="wrap hero">
      <div class="stack" style="flex:1 1 520px;min-width:0;gap:22px">
        <span class="chip white" style="align-self:flex-start">● LIVE ON THE GNO.LAND TESTNET</span>
        <h1 class="h1">The encyclopedia where every fact has <span class="hl">odds.</span></h1>
        <p class="serif" style="margin:0;font-size:21px;line-height:1.55;max-width:560px">Read a claim. Back <b>FACT</b> or <b>BALABLU</b> (bla-bla) with free practice points. A council settles the truth, and every bet lives in a Gno smart contract anyone can read.</p>
        <div class="row" style="gap:14px">
          <a class="btn lime big" href="/play">Play the Daily Bla →</a>
          <a class="btn big" href="/wiki" style="box-shadow:4px 4px 0 var(--ink)">Browse the encyclopedia</a>
        </div>
        <span class="muted" style="font-size:15px">No wallet needed: you start with ${fmt(START_POINTS)} practice points. They have no money value.</span>
      </div>
      <div style="flex:1 1 380px;min-width:0;position:relative">
        ${hero ? html`<a class="card pop stack herocard" href=${`/claim/${hero.id}`}>
          <span class="kicker">Claim #${hero.id}${hero.page ? ` · ${(s.pages.find((p) => p.slug === hero.page) || {}).title || ''}` : ''}</span>
          <p class="quote" style="margin:0">${hero.text}</p>
          <${OddsBar} bps=${hero.odds_bp}/>
          <div class="callpair"><span class="call fact">FACT<small>${Math.floor(hero.odds_bp / 100)}%</small></span><span class="call bla">BALABLU<small>${100 - Math.floor(hero.odds_bp / 100)}%</small></span></div>
        </a>` : html`<div class="card pop"><${Loading}/></div>`}
        <div style="position:absolute;right:-14px;top:-50px"><${Blu} face="magnifier" size=${92}/></div>
      </div>
    </section>

    <section class="band">
      <div class="wrap band-grid mono">
        <div><b>${s ? s.claims.length : '…'}</b><span>claims with live odds</span></div>
        <div><b>${s ? s.pages.length : '…'}</b><span>encyclopedia pages</span></div>
        <div><b>${s ? fmt(s.players) : '…'}</b><span>players so far</span></div>
        <div><b>100%</b><span>on-chain, open source</span></div>
      </div>
    </section>

    ${error && html`<div class="wrap" style="padding-top:24px"><div class="alertbox">Couldn’t reach the Gno.land testnet just now (${error.message}). Try again in a moment.</div></div>`}

    <section class="wrap stack" style="padding-top:56px;gap:24px">
      <div class="row between" style="align-items:flex-end"><h2 class="h2">Hot claims</h2><span>The brighter the green, the surer the crowd.</span></div>
      <div class="grid cols-auto">${s ? hot.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages}/>`) : html`<${Loading}/>`}</div>
    </section>

    <section class="wrap stack" style="padding-top:48px;gap:20px">
      <h2 class="h2">Encyclopedia</h2>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px">
        ${s && s.pages.map((p) => html`<a class="card row between" style="padding:16px 18px" href=${`/wiki/${p.slug}`}><b style="font-size:18px">${p.title}</b>
          <span class="chip">${s.claims.filter((c) => c.page === p.slug).length} claims</span></a>`)}
      </div>
    </section>

    <section class="wrap stack" style="padding-top:48px;gap:20px">
      <h2 class="h2">How it works</h2>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px">
        <div class="card stack" style="gap:8px"><span class="kicker">Step 1</span><b style="font-size:24px">Read</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">Every claim in a page is highlighted. Green means the crowd thinks it is true.</p></div>
        <div class="card stack" style="gap:8px;background:var(--lime)"><span class="kicker" style="color:var(--ink)">Step 2</span><b style="font-size:24px">Bet</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">Back FACT or BALABLU. Going against the crowd buys more shares. Cash out any time.</p></div>
        <div class="card stack" style="gap:8px"><span class="kicker">Step 3</span><b style="font-size:24px">Collect</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">The council settles each claim by its written rule. Each winning share pays 1 point.</p></div>
      </div>
    </section>

    <section class="gnoband">
      <div class="wrap row between" style="padding-top:36px;padding-bottom:36px;gap:24px">
        <div class="stack" style="flex:1 1 420px;gap:8px"><b style="font-size:26px">Built on Gno.land</b>
          <p class="serif" style="margin:0;font-size:17px;line-height:1.5">The odds, bets and verdicts live in one Gno realm. Open it in gnoweb to read every page and call every function yourself.</p></div>
        <a class="chip white" style="font-size:14px;padding:12px 16px;overflow-wrap:anywhere" href=${GNOWEB} target="_blank" rel="noopener">${shortRealm} ↗</a>
      </div>
    </section>
  </div>`;
}
