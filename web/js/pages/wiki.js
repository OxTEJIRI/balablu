import { useState } from 'preact/hooks';
import { html, Blu, Loading, Empty, Sheet, BetPanel, OddsBar, hlColor, useData, pct, toast, emit, navigate } from '../ui.js';
import { getState, getPage, getClaim, walletCall, friendly, statusClass, STATUS_LABEL } from '../data.js';
import { renderPage } from '../md.js';
import { GNOWEB, PROJECT_COST } from '../config.js';
import * as wallet from '../wallet.js';
import { ProjectTile } from './home.js';

export function WikiIndex() {
  const { data: s } = useData(() => getState());
  if (!s) return html`<div class="wrap"><${Loading}/></div>`;
  return html`<div class="wrap stack" style="padding-top:36px;gap:22px">
    <h1 class="h2">The encyclopedia</h1>
    <p class="serif muted" style="margin:0;font-size:19px">Every page lives in the BalaBlu realm on Gno.land. Highlighted lines are claims with live odds. Looking for tokens and protocols? See <a href="/projects">Projects</a>.</p>
    <div class="grid cols-auto">
      ${s.pages.map((p) => html`<a class="card stack" style="gap:8px" href=${`/wiki/${p.slug}`}>
        <div class="row between"><b style="font-size:22px">${p.title}</b><span class="chip white">${p.kind === 'project' ? 'PROJECT' : p.category || 'TOPIC'}</span></div>
        ${s.claims.filter((c) => c.page === p.slug && c.kind !== 'check').slice(0, 3).map((c) => html`<span class="serif" style=${`font-size:15px;padding:1px 4px;border-radius:4px;background:${c.status === 'balablu' ? 'none' : hlColor(c.odds_bp)};${c.status === 'balablu' ? 'text-decoration:line-through;text-decoration-color:var(--coral)' : ''}`}>${c.text}</span>`)}
      </a>`)}
    </div>
  </div>`;
}

function AddProject({ onDone }) {
  const [f, setF] = useState({ slug: '', title: '', category: '', about: '', touched: false });
  const [busy, setBusy] = useState(false);
  const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  if (!wallet.account()) return html`<div class="payout">Opening a project page is saved under your name and costs ${PROJECT_COST} points, so it needs your Adena wallet. <a href="/bets#wallet">Connect it on My bets</a>.</div>`;
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await walletCall('ProposeProject', [f.slug, f.title.trim(), f.category.trim(), f.about.trim()]);
      emit('bet', {});
      toast('Project page created, with its checklist!');
      onDone && onDone();
      navigate(`/wiki/${f.slug}`);
    } catch (err) { toast(friendly(err.message), true); } finally { setBusy(false); }
  }
  return html`<form class="card stack" onSubmit=${send}>
    <b style="font-size:20px">Add a project</b>
    <span class="muted">It gets the standard six-item checklist. Costs ${PROJECT_COST} points (keeps spam out).</span>
    <label class="stack" style="gap:6px"><b>Name</b><input class="field" required minlength="2" maxlength="40" value=${f.title} onInput=${(e) => setF({ ...f, title: e.target.value, slug: f.touched ? f.slug : slugify(e.target.value) })} placeholder="e.g. GnoSwap"/></label>
    <label class="stack" style="gap:6px"><b>Page address</b><input class="field mono" required pattern="[a-z0-9-]{2,40}" value=${f.slug} onInput=${(e) => setF({ ...f, slug: e.target.value, touched: true })}/></label>
    <label class="stack" style="gap:6px"><b>Category</b><input class="field" maxlength="40" value=${f.category} onInput=${(e) => setF({ ...f, category: e.target.value })} placeholder="DEX, Layer 1, Stablecoin…"/></label>
    <label class="stack" style="gap:6px"><b>What it is (20 to 1500 characters)</b><textarea class="field" required minlength="20" maxlength="1500" rows="4" value=${f.about} onInput=${(e) => setF({ ...f, about: e.target.value })}></textarea></label>
    <button class="btn dark big" disabled=${busy}>${busy ? 'Approve it in Adena…' : `Create page (${PROJECT_COST} pts)`}</button>
  </form>`;
}

export function Projects() {
  const { data: s } = useData(() => getState());
  const [adding, setAdding] = useState(false);
  if (!s) return html`<div class="wrap"><${Loading}/></div>`;
  const projects = s.pages.filter((p) => p.kind === 'project');
  return html`<div class="wrap stack" style="padding-top:36px;gap:22px">
    <div class="row between" style="align-items:flex-end"><h1 class="h2">Projects</h1><button class="btn lime" onClick=${() => setAdding(!adding)}>${adding ? 'Close' : '+ Add a project'}</button></div>
    <p class="serif" style="margin:0;font-size:19px;line-height:1.55;max-width:820px">Every project gets the same six checks. The <b>checklist score</b> is how much of it the crowd believes is true right now: settled FACT counts fully, settled BALABLU counts zero, and open items count at their odds. It is a crowd signal, not financial advice.</p>
    ${adding && html`<${AddProject} onDone=${() => setAdding(false)}/>`}
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">${projects.map((p) => html`<${ProjectTile} p=${p}/>`)}</div>
  </div>`;
}

/** A bet sheet that loads the claim's pools first. */
export function ClaimSheet({ id, onClose }) {
  const { data: d } = useData(() => getClaim(id), [id]);
  return html`<${Sheet} onClose=${onClose} label="Bet on this claim">
    ${!d ? html`<${Loading}/>` : html`<div class="stack">
      <span class="kicker">Claim #${d.claim.id}</span>
      <p class="quote" style="margin:0;font-size:22px">“${d.claim.text}”</p>
      <${OddsBar} bps=${d.claim.odds_bp}/>
      <${BetPanel} detail=${d} onDone=${onClose}/>
      <a href=${`/claim/${d.claim.id}`} onClick=${onClose}>Open the claim page: rule, evidence, ruling</a>
    </div>`}
  <//>`;
}

function Checklist({ claims, page }) {
  const items = claims.filter((c) => c.kind === 'check');
  if (!items.length) return null;
  const score = page.checklist ? pct(page.checklist.score_bp) : 50;
  return html`<section class="card pop stack" style="gap:12px" aria-label="Due-diligence checklist">
    <div class="row between"><b style="font-size:20px">Checklist</b><b class="mono" style="font-size:22px">${score}%</b></div>
    <div class="meter"><span style=${`width:${score}%;background:${score >= 70 ? 'var(--lime)' : score >= 45 ? '#FFE08A' : 'var(--coral)'}`}></span></div>
    ${items.map((c) => html`<a href=${`/claim/${c.id}`} class="row" style="flex-wrap:nowrap;gap:10px;color:var(--ink);text-decoration:none;padding:6px 0;border-top:1px solid var(--line)">
      <span class=${'status ' + statusClass(c.status)} style="min-width:64px;text-align:center">${c.status === 'open' ? `${pct(c.odds_bp)}%` : STATUS_LABEL[c.status]}</span>
      <span style="font-size:15px">${c.text}</span></a>`)}
    <span class="muted" style="font-size:13px">Know an answer? Open the item and start a ruling with a source.</span>
  </section>`;
}

export function Wiki({ slug }) {
  const [sheet, setSheet] = useState(null);
  const { data, error } = useData(() => Promise.all([getPage(slug), getState()]), [slug]);
  if (error) return html`<div class="wrap"><${Empty} text="No page here yet."/></div>`;
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [pg, s] = data;
  const page = pg.page;
  const claims = s.claims.filter((c) => c.page === slug);
  const cards = new Map(s.claims.map((c) => [c.id, c]));
  // the checklist renders in its own panel, so drop it from the body
  const body = page.kind === 'project' ? pg.body.split('## Due-diligence checklist')[0] : pg.body;
  const { sections, body: nodes } = renderPage(body, cards, (c) => setSheet(c.id));
  const forecasts = claims.filter((c) => c.kind === 'forecast');
  const facts = claims.filter((c) => c.kind === 'fact');

  return html`<div class="wrap" style="padding-top:28px">
    <div class="row" style="gap:10px;margin-bottom:14px">
      <span class="chip white">${page.kind === 'project' ? 'PROJECT' : 'TOPIC'}</span>
      ${page.category && html`<span class="chip white">${page.category.toUpperCase()}</span>`}
      <span class="chip white">VERSION ${page.version}</span>
      <a class="chip aqua" href=${`${GNOWEB}:page/${slug}`} target="_blank" rel="noopener">STORED ON GNO.LAND ↗</a>
    </div>
    <h1 style="font-weight:800;font-size:clamp(44px,6vw,72px);letter-spacing:-2px;line-height:1;margin-bottom:18px">${page.title}</h1>
    <div class="article">
      <article class="body" aria-live="polite">
        ${nodes}
        ${forecasts.length > 0 && html`<h2>Forecasts</h2>${forecasts.map((c) => html`<p><a href=${`/claim/${c.id}`}>${c.text}</a> <sup class="odds-sup">${pct(c.odds_bp)}%</sup></p>`)}`}
        <div class="legend row" style="margin-top:18px;font-family:var(--display);align-items:flex-start">
          <div style="flex:1 1 280px"><b>How to read this page</b><br/>Highlighted words are claims. Brighter green = the crowd is surer it is a FACT. Struck through = settled BALABLU. Tap any highlight to bet.</div>
          ${sections.length > 1 && html`<nav class="toc" aria-label="Contents" style="flex:0 1 200px"><b class="kicker">Contents</b>${sections.map((x) => html`<a href=${'#' + x.id} onClick=${(e) => { e.preventDefault(); document.getElementById(x.id)?.scrollIntoView({ behavior: 'smooth' }); }}>${x.title}</a>`)}</nav>`}
        </div>
      </article>
      <aside class="stack" aria-label="Claims on this page">
        <${Checklist} claims=${claims} page=${page}/>
        ${facts.length > 0 && html`<b style="font-size:20px">Facts on this page</b>`}
        ${facts.map((c) => html`<a class="card stack" style="gap:10px;box-shadow:4px 4px 0 var(--ink)" href=${`/claim/${c.id}`}>
          <span class="kicker">#${c.id} · ${c.sources} source${c.sources === 1 ? '' : 's'} · ${STATUS_LABEL[c.status]}</span>
          <span class="serif" style=${`font-size:19px;font-weight:600;line-height:1.35;${c.status === 'balablu' ? 'text-decoration:line-through;text-decoration-color:var(--coral)' : ''}`}>${c.text}</span>
          <${OddsBar} bps=${c.odds_bp}/>
        </a>`)}
        <div class="card navy row" style="flex-wrap:nowrap;align-items:center">
          <${Blu} face="shrug" size=${56}/>
          <div class="stack" style="gap:4px"><b>Know something Blu doesn't?</b><a href="/propose" style="color:var(--lime);font-weight:700">Propose a claim →</a></div>
        </div>
      </aside>
    </div>
    ${sheet && html`<${ClaimSheet} id=${sheet} onClose=${() => setSheet(null)}/>`}
  </div>`;
}
