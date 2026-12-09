import { useState } from 'preact/hooks';
import { html, Blu, OddsBar, Loading, useData, fmt, toast, emit } from '../ui.js';
import { getState, getPlayer, me, act, friendly, countdown, statusClass, STATUS_LABEL, pct } from '../data.js';
import { START_POINTS, GNOWEB } from '../config.js';

export function ClaimCard({ c, pages, now }) {
  const page = pages.find((p) => p.slug === c.page);
  return html`<a class="card claimcard" href=${`/claim/${c.id}`}>
    <div class="row between mono" style="font-size:12px;font-weight:700"><span>#${c.id}${page ? ` · ${page.title}` : ''}</span>
      <span class=${'status ' + statusClass(c.status)}>${c.kind === 'forecast' && c.status === 'open' ? `🔮 ${countdown(c.settles, now)}` : STATUS_LABEL[c.status]}</span></div>
    <p class="serif" style="margin:0;font-size:20px;line-height:1.35;font-weight:600;flex:1">${c.text}</p>
    <${OddsBar} bps=${c.odds_bp}/>
  </a>`;
}

/** A project tile: name, category and the checklist score as a meter. */
export function ProjectTile({ p }) {
  const score = p.checklist ? pct(p.checklist.score_bp) : null;
  const tone = score == null ? 'var(--line)' : score >= 70 ? 'var(--lime)' : score >= 45 ? '#FFE08A' : 'var(--coral)';
  return html`<a class="card stack" style="gap:10px" href=${`/wiki/${p.slug}`}>
    <div class="row between"><b style="font-size:20px">${p.title}</b>${p.category && html`<span class="chip white">${p.category}</span>`}</div>
    ${score != null && html`<div class="stack" style="gap:6px">
      <div class="meter" role="img" aria-label=${`Checklist ${score}%`}><span style=${`width:${score}%;background:${tone}`}></span></div>
      <span class="mono" style="font-size:13px;font-weight:700">Checklist ${score}% · ${p.checklist.settled}/${p.checklist.total} settled</span></div>`}
  </a>`;
}

function DailyBanner() {
  const { data: p } = useData(() => getPlayer(me()));
  const [busy, setBusy] = useState(false);
  if (!p) return null;
  const today = Math.floor((p.now || Date.now() / 1000) / 86400);
  const took = p.stats.last_daily && Math.floor(p.stats.last_daily / 86400) === today;
  if (took) return null;
  const streak = p.stats.last_daily && Math.floor(p.stats.last_daily / 86400) === today - 1 ? p.stats.streak + 1 : 1;
  const bonus = 100 + Math.min(streak - 1, 10) * 10;
  async function take() {
    setBusy(true);
    try { await act('daily'); toast(`+${bonus} points! Come back tomorrow to keep the streak.`); emit('bet', {}); } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }
  return html`<div class="wrap" style="padding-top:18px"><div class="card lime row between" style="gap:14px">
    <span><b>🎁 Daily bonus: +${bonus} points.</b> ${streak > 1 ? `Day ${streak} of your streak!` : 'Come back every day: streaks pay more.'}</span>
    <button class="btn dark" disabled=${busy} onClick=${take}>${busy ? 'Adding…' : 'Take it'}</button></div></div>`;
}

export function Home() {
  const { data: s, error } = useData(() => getState());
  const now = s ? s.now : Date.now() / 1000;
  const claims = s ? s.claims : [];
  const open = claims.filter((c) => c.status === 'open' && !(c.settles && now >= c.settles));
  const hot = [...open].filter((c) => c.kind !== 'check').sort((a, b) => b.volume - a.volume || Math.abs(a.odds_bp - 5000) - Math.abs(b.odds_bp - 5000)).slice(0, 6);
  const upcoming = open.filter((c) => c.kind === 'forecast').sort((a, b) => a.settles - b.settles).slice(0, 4);
  const rulings = claims.filter((c) => c.status === 'challenged' || c.status === 'escalated');
  const projects = s ? s.pages.filter((p) => p.kind === 'project') : [];
  const hero = upcoming[0] || hot[0];
  return html`<div>
    <${DailyBanner}/>
    <section class="wrap hero">
      <div class="stack" style="flex:1 1 520px;min-width:0;gap:22px">
        <span class="chip white" style="align-self:flex-start">● LIVE ON THE GNO.LAND TESTNET</span>
        <h1 class="h1">The crypto encyclopedia where every fact has <span class="hl">odds.</span></h1>
        <p class="serif" style="margin:0;font-size:21px;line-height:1.55;max-width:580px">Before you trust a project, check BalaBlu. Every claim, from "the team is public" to "BTC closes the year above $55K", is priced by the crowd and settled with evidence. Back <b>FACT</b> or <b>BALABLU</b> with free points.</p>
        <div class="row" style="gap:14px">
          <a class="btn lime big" href="/projects">Check a project →</a>
          <a class="btn big" href="/play" style="box-shadow:4px 4px 0 var(--ink)">Play the Daily Bla</a>
        </div>
        <span class="muted" style="font-size:15px">No wallet needed: you start with ${fmt(START_POINTS)} practice points, plus a daily bonus. They have no money value.</span>
      </div>
      <div style="flex:1 1 380px;min-width:0;position:relative">
        ${hero ? html`<a class="card pop stack herocard" href=${`/claim/${hero.id}`}>
          <span class="kicker">${hero.kind === 'forecast' ? `🔮 Forecast · settles ${countdown(hero.settles, now)}` : `Claim #${hero.id}`}</span>
          <p class="quote" style="margin:0">${hero.text}</p>
          <${OddsBar} bps=${hero.odds_bp}/>
          <div class="callpair"><span class="call fact">FACT<small>${pct(hero.odds_bp)}%</small></span><span class="call bla">BALABLU<small>${100 - pct(hero.odds_bp)}%</small></span></div>
        </a>` : html`<div class="card pop"><${Loading}/></div>`}
        <div style="position:absolute;right:-14px;top:-50px"><${Blu} face="magnifier" size=${92}/></div>
      </div>
    </section>

    <section class="band">
      <div class="wrap band-grid mono">
        <div><b>${s ? projects.length : '…'}</b><span>projects checked</span></div>
        <div><b>${s ? claims.length : '…'}</b><span>claims with live odds</span></div>
        <div><b>${s ? fmt(s.players) : '…'}</b><span>players so far</span></div>
        <div><b>${s ? rulings.length : '…'}</b><span>rulings running now</span></div>
      </div>
    </section>

    ${error && html`<div class="wrap" style="padding-top:24px"><div class="alertbox">Couldn’t reach the Gno.land testnet just now (${error.message}). Try again in a moment.</div></div>`}

    <section class="wrap stack" style="padding-top:52px;gap:20px">
      <div class="row between" style="align-items:flex-end"><h2 class="h2">Projects</h2><a href="/projects">All projects and how scores work →</a></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">${s ? projects.map((p) => html`<${ProjectTile} p=${p}/>`) : html`<${Loading}/>`}</div>
    </section>

    ${upcoming.length > 0 && html`<section class="wrap stack" style="padding-top:48px;gap:20px">
      <div class="row between" style="align-items:flex-end"><h2 class="h2">Upcoming</h2><a href="/upcoming">Every forecast →</a></div>
      <div class="grid cols-auto">${upcoming.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages} now=${now}/>`)}</div>
    </section>`}

    <section class="wrap stack" style="padding-top:48px;gap:20px">
      <div class="row between" style="align-items:flex-end"><h2 class="h2">Hot claims</h2><span>The brighter the green, the surer the crowd.</span></div>
      <div class="grid cols-auto">${s ? hot.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages} now=${now}/>`) : html`<${Loading}/>`}</div>
    </section>

    <section class="wrap stack" style="padding-top:48px;gap:20px">
      <h2 class="h2">How it works</h2>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px">
        <div class="card stack" style="gap:8px"><span class="kicker">1 · Read</span><b style="font-size:22px">Every fact has odds</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">Project pages carry the same six checks: audit, team, supply, minting, exploits, open source.</p></div>
        <div class="card stack" style="gap:8px;background:var(--lime)"><span class="kicker" style="color:var(--ink)">2 · Bet</span><b style="font-size:22px">FACT or BALABLU</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">Back what you believe with free points. Against the crowd pays more. Cash out any time.</p></div>
        <div class="card stack" style="gap:8px"><span class="kicker">3 · Challenge</span><b style="font-size:22px">Prove it</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">Know the answer? Start a ruling with a source and a bond. Anyone can object; bonds go to whoever is right.</p></div>
        <div class="card stack" style="gap:8px"><span class="kicker">4 · Climb</span><b style="font-size:22px">Build a record</b><p class="serif" style="margin:0;font-size:17px;line-height:1.5">Your truth score tracks how often you're right. Top predictors earn a council seat.</p></div>
      </div>
    </section>

    <section class="gnoband">
      <div class="wrap row between" style="padding-top:36px;padding-bottom:36px;gap:24px">
        <div class="stack" style="flex:1 1 420px;gap:8px"><b style="font-size:26px">An open truth oracle on Gno.land</b>
          <p class="serif" style="margin:0;font-size:17px;line-height:1.5">Odds, bets and verdicts live in one Gno realm. Other realms can read BalaBlu's verdicts directly, and any app can use the <a href="/docs#api-mcp-and-embed">API</a>, the AI-agent connector or the embed.</p></div>
        <div class="row"><a class="btn" href=${GNOWEB} target="_blank" rel="noopener">Open the realm ↗</a><a class="btn" href="/trust">What you trust</a></div>
      </div>
    </section>
  </div>`;
}
