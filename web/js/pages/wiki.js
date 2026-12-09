import { useState } from 'preact/hooks';
import { html, Blu, Loading, Empty, Sheet, BetPanel, OddsBar, hlColor, useData, pct } from '../ui.js';
import { getState, getPage, getClaim } from '../data.js';
import { renderPage } from '../md.js';
import { GNOWEB } from '../config.js';

export function WikiIndex() {
  const { data: s } = useData(() => getState());
  if (!s) return html`<div class="wrap"><${Loading}/></div>`;
  return html`<div class="wrap stack" style="padding-top:36px;gap:22px">
    <h1 class="h2">The encyclopedia</h1>
    <p class="serif muted" style="margin:0;font-size:19px">Every page lives in the BalaBlu realm on Gno.land. Highlighted lines are claims with live odds.</p>
    <div class="grid cols-auto">
      ${s.pages.map((p) => html`<a class="card stack" style="gap:8px" href=${`/wiki/${p.slug}`}>
        <b style="font-size:22px">${p.title}</b>
        ${s.claims.filter((c) => c.page === p.slug).slice(0, 3).map((c) => html`<span class="serif" style=${`font-size:15px;padding:1px 4px;border-radius:4px;background:${c.status === 'balablu' ? 'none' : hlColor(c.odds_bp)};${c.status === 'balablu' ? 'text-decoration:line-through;text-decoration-color:var(--coral)' : ''}`}>${c.text}</span>`)}
      </a>`)}
    </div>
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
      <a href=${`/claim/${d.claim.id}`} onClick=${onClose}>Open the claim page: rule, evidence, council</a>
    </div>`}
  <//>`;
}

export function Wiki({ slug }) {
  const [sheet, setSheet] = useState(null);
  const { data, error } = useData(() => Promise.all([getPage(slug), getState()]), [slug]);
  if (error) return html`<div class="wrap"><${Empty} text="No page here yet."/></div>`;
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [page, s] = data;
  const claims = s.claims.filter((c) => c.page === slug);
  const cards = new Map(s.claims.map((c) => [c.id, c]));
  const { sections, body } = renderPage(page.body, cards, (c) => setSheet(c.id));

  return html`<div class="wrap" style="padding-top:28px">
    <div class="row" style="gap:10px;margin-bottom:14px">
      <span class="chip white">VERSION ${page.version}</span><span class="chip white">${claims.length} CLAIMS</span>
      <a class="chip aqua" href=${`${GNOWEB}:page/${slug}`} target="_blank" rel="noopener">STORED ON GNO.LAND ↗</a>
    </div>
    <h1 style="font-weight:800;font-size:clamp(44px,6vw,72px);letter-spacing:-2px;line-height:1;margin-bottom:18px">${page.title}</h1>
    <div class="article">
      <article class="body" aria-live="polite">
        ${body}
        <div class="legend row" style="margin-top:18px;font-family:var(--display);align-items:flex-start">
          <div style="flex:1 1 280px"><b>How to read this page</b><br/>Highlighted words are claims. Brighter green = the crowd is surer it is a FACT. Struck through = settled BALABLU. Tap any highlight to bet.</div>
          ${sections.length > 1 && html`<nav class="toc" aria-label="Contents" style="flex:0 1 200px"><b class="kicker">Contents</b>${sections.map((x) => html`<a href=${'#' + x.id} onClick=${(e) => { e.preventDefault(); document.getElementById(x.id)?.scrollIntoView({ behavior: 'smooth' }); }}>${x.title}</a>`)}</nav>`}
        </div>
      </article>
      <aside class="stack" aria-label="Claims on this page">
        <b style="font-size:20px">Claims on this page</b>
        ${claims.map((c) => html`<a class="card stack" style="gap:10px;box-shadow:4px 4px 0 var(--ink)" href=${`/claim/${c.id}`}>
          <span class="kicker">#${c.id} · ${c.sources} source${c.sources === 1 ? '' : 's'} · ${c.status}</span>
          <span class="serif" style="font-size:19px;font-weight:600;line-height:1.35">${c.text}</span>
          <${OddsBar} bps=${c.odds_bp}/>
        </a>`)}
        <div class="card navy row" style="flex-wrap:nowrap;align-items:center">
          <${Blu} face="shrug" size=${56}/>
          <div class="stack" style="gap:4px"><b>Know something Blu doesn't?</b><a href=${claims[0] ? `/claim/${claims[0].id}#evidence` : '/propose'} style="color:var(--lime);font-weight:700">Add evidence or propose a claim →</a></div>
        </div>
      </aside>
    </div>
    ${sheet && html`<${ClaimSheet} id=${sheet} onClose=${() => setSheet(null)}/>`}
  </div>`;
}
