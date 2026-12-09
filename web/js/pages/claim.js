import { useState } from 'preact/hooks';
import { html, Loading, Empty, BetPanel, OddsBar, useData, toast, emit, pct, fmt } from '../ui.js';
import { getClaim, getState, walletCall, friendly, short } from '../data.js';
import * as wallet from '../wallet.js';
import { GNOWEB } from '../config.js';

function AddSource({ id }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [quote, setQuote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) return html`<button class="btn" style="align-self:flex-start" onClick=${() => setOpen(true)}>+ Add a source</button>`;
  if (!wallet.account()) return html`<div class="payout">Adding evidence is saved under your name on-chain, so it needs your Adena wallet. <a href="/bets#wallet">Connect it here</a>.</div>`;
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await walletCall('AddSource', [id, url.trim(), quote.trim()]);
      toast('Thanks! Your source is on the claim.');
      emit('bet', {});
      setOpen(false); setUrl(''); setQuote('');
    } catch (err) { toast(friendly(err.message), true); } finally { setBusy(false); }
  }
  return html`<form class="card stack" onSubmit=${send}>
    <label class="stack" style="gap:6px"><b>Link (https://…)</b><input class="field" required type="url" pattern="https://.*" value=${url} onInput=${(e) => setUrl(e.target.value)}/></label>
    <label class="stack" style="gap:6px"><b>Quote from that page (10 to 400 characters)</b><textarea class="field" required minlength="10" maxlength="400" rows="3" value=${quote} onInput=${(e) => setQuote(e.target.value)}></textarea></label>
    <div class="row"><button class="btn dark" disabled=${busy}>${busy ? 'Approve it in Adena…' : 'Add source'}</button><button type="button" class="btn" onClick=${() => setOpen(false)}>Cancel</button></div>
  </form>`;
}

function CouncilVote({ id }) {
  const [busy, setBusy] = useState(false);
  async function vote(fact) {
    setBusy(true);
    try {
      await walletCall('Vote', [id, fact]);
      toast(`Vote recorded: ${fact ? 'FACT' : 'BALABLU'}.`);
      emit('bet', {});
    } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }
  return html`<div class="callpair"><button class="call fact" disabled=${busy} onClick=${() => vote(true)}>Vote FACT</button><button class="call bla" disabled=${busy} onClick=${() => vote(false)}>Vote BALABLU</button></div>`;
}

export function Claim({ id }) {
  const { data, error } = useData(() => Promise.all([getClaim(id), getState()]), [id]);
  if (error) return html`<div class="wrap"><${Empty} text="No claim with that number."/></div>`;
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [d, s] = data;
  const c = d.claim;
  const page = s.pages.find((p) => p.slug === c.page);
  const acct = wallet.account();
  const isCouncil = acct && s.council.includes(acct);
  const settled = c.status !== 'open';

  return html`<div class="wrap" style="padding-top:36px">
    <div class="article" style="gap:40px">
      <div class="stack" style="flex:999 1 560px;min-width:0;gap:26px">
        <div class="row" style="gap:10px">
          <span class=${'status ' + (settled ? (c.status === 'fact' ? 'won' : 'lost') : 'open')}>${settled ? `SETTLED: ${c.status === 'fact' ? 'FACT' : 'BALABLU'}` : '● OPEN'}</span>
          <span class="chip white">CLAIM #${c.id}</span>
          ${page && html`<a class="chip white" href=${`/wiki/${page.slug}`}>PAGE: ${page.title.toUpperCase()}</a>`}
        </div>
        <h1 class="serif" style="font-size:clamp(34px,4.4vw,54px);line-height:1.15;font-weight:600;letter-spacing:-1px">${c.text}</h1>
        <div style="font-size:18px"><${OddsBar} bps=${c.odds_bp}/></div>
        ${d.rule && html`<section class="card stack" style="gap:8px"><span class="kicker">How it is judged</span><p class="serif" style="margin:0;font-size:19px;line-height:1.55">${d.rule}</p></section>`}

        <section id="evidence" class="stack">
          <h2 class="h2" style="font-size:28px">Evidence</h2>
          ${d.source_list.length === 0 && html`<p class="muted" style="margin:0">No sources yet. Be the first to add one.</p>`}
          ${d.source_list.map((x) => html`<figure class="card aqua stack" style="margin:0;gap:10px">
            <blockquote class="serif" style="margin:0;font-size:19px;line-height:1.55">“${x.quote}”</blockquote>
            <figcaption style="font-size:15px;font-weight:700"><a href=${x.url} target="_blank" rel="noopener nofollow">${x.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]} ↗</a> <span class="muted" style="font-weight:500">added by ${short(x.by)}</span></figcaption>
          </figure>`)}
          ${!settled && html`<${AddSource} id=${c.id}/>`}
        </section>

        <section class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
          <div class="card stack" style="gap:8px"><span class="kicker">Council</span>
            <b style="font-size:20px">${c.votes_fact} FACT · ${c.votes_balablu} BALABLU</b>
            <span class="muted" style="font-size:15px">${s.council_need} of ${s.council.length} votes settle it.</span>
            ${isCouncil && !settled && html`<${CouncilVote} id=${c.id}/>`}</div>
          <div class="card stack" style="gap:8px"><span class="kicker">On-chain</span>
            <b style="font-size:20px">Pool ${fmt(d.pool_yes)} / ${fmt(d.pool_no)}</b>
            <span class="muted" style="font-size:15px">${fmt(c.volume)} pts bet by ${c.traders} player${c.traders === 1 ? '' : 's'}. <a href=${`${GNOWEB}:claim/${c.id}`} target="_blank" rel="noopener">See it in gnoweb ↗</a></span></div>
        </section>

        ${d.holders.length > 0 && html`<section class="stack"><h2 class="h2" style="font-size:28px">Who holds what</h2>
          <div class="card" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th scope="col">Player</th><th scope="col">FACT shares</th><th scope="col">BALABLU shares</th></tr></thead>
          <tbody>${d.holders.map((h) => html`<tr><td class="mono">${short(h.who)}</td><td class="mono">${fmt(h.yes)}</td><td class="mono">${fmt(h.no)}</td></tr>`)}</tbody></table></div></section>`}
      </div>
      <aside class="card pop" style="flex:1 1 340px;min-width:0;position:sticky;top:92px" aria-label="Place a bet">
        <${BetPanel} detail=${d}/>
      </aside>
    </div>
  </div>`;
}
