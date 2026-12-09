// /embed/ID: a compact live claim card for other websites (iframe).
import { html, OddsBar, Blu, useData } from '../ui.js';
import { getClaim, STATUS_LABEL } from '../data.js';

export function Embed({ id }) {
  const { data: d, error } = useData(() => getClaim(id), [id]);
  if (error) return html`<div class="embed">Claim not found.</div>`;
  if (!d) return html`<div class="embed muted">Loading…</div>`;
  const c = d.claim;
  return html`<a class="embed" href=${`${location.origin}/claim/${c.id}`} target="_blank" rel="noopener">
    <div class="row between"><span class="row" style="gap:6px"><${Blu} size=${26}/><b>BalaBlu</b></span><span class="kicker">${STATUS_LABEL[c.status]}</span></div>
    <span class="serif" style="font-size:18px;font-weight:600;line-height:1.3">${c.text}</span>
    <${OddsBar} bps=${c.odds_bp}/>
    <span class="muted" style="font-size:13px">Is it true? Bet on it, free →</span>
  </a>`;
}
