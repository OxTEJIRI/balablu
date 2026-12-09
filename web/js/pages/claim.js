import { useState } from 'preact/hooks';
import { html, Loading, Empty, BetPanel, OddsBar, useData, toast, emit, fmt } from '../ui.js';
import { getClaim, getState, walletCall, friendly, short, STATUS_LABEL, statusClass, isSettled, dateOf, countdown, watched, toggleWatch } from '../data.js';
import { RulingPanel } from '../ruling.js';
import { shareClaim } from '../share.js';
import * as wallet from '../wallet.js';
import { GNOWEB } from '../config.js';

function AddSource({ id }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [quote, setQuote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) return html`<button class="btn" style="align-self:flex-start" onClick=${() => setOpen(true)}>+ Add a source</button>`;
  if (!wallet.account()) return html`<div class="payout">Adding evidence is saved under your name on-chain, so it needs your Adena wallet. <a href="/bets#wallet">Connect it here</a>. Or start a ruling below: that works as a guest too.</div>`;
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

function CouncilTools({ c }) {
  const [busy, setBusy] = useState(false);
  async function run(func, args, msg) {
    setBusy(true);
    try { await walletCall(func, args); toast(msg); emit('bet', {}); } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }
  const escalated = c.status === 'escalated';
  return html`<div class="card navy stack" style="gap:10px">
    <b>Council tools</b>
    <span style="font-size:14px">${escalated ? 'This ruling drew three objections. Your vote counts toward the majority.' : 'Open a ruling without a bond. It runs the normal window, and anyone can object.'}</span>
    <div class="callpair">
      <button class="call fact" disabled=${busy} onClick=${() => run('Vote', [c.id, true], escalated ? 'Vote recorded: FACT.' : 'Ruling opened: FACT.')}>${escalated ? 'Vote' : 'Rule'} FACT</button>
      <button class="call bla" disabled=${busy} onClick=${() => run('Vote', [c.id, false], escalated ? 'Vote recorded: BALABLU.' : 'Ruling opened: BALABLU.')}>${escalated ? 'Vote' : 'Rule'} BALABLU</button>
    </div>
    <button class="btn small" disabled=${busy} onClick=${() => confirm('Withdraw this claim and refund every stake?') && run('Void', [c.id], 'Claim withdrawn; stakes refunded.')}>Withdraw claim (refund all)</button>
  </div>`;
}

export function Claim({ id }) {
  const { data, error } = useData(() => Promise.all([getClaim(id), getState()]), [id]);
  const [w, setW] = useState(null);
  if (error) return html`<div class="wrap"><${Empty} text="No claim with that number."/></div>`;
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [d, s] = data;
  const c = d.claim;
  const page = s.pages.find((p) => p.slug === c.page);
  const acct = wallet.account();
  const isCouncil = acct && s.council.includes(acct);
  const isWatched = w ?? watched().includes(c.id);

  return html`<div class="wrap" style="padding-top:36px">
    <div class="article" style="gap:40px">
      <div class="stack" style="flex:999 1 560px;min-width:0;gap:24px">
        <div class="row" style="gap:10px">
          <span class=${'status ' + statusClass(c.status)}>${c.status === 'open' ? '● OPEN' : STATUS_LABEL[c.status]}</span>
          <span class="chip white">CLAIM #${c.id}</span>
          ${c.kind === 'forecast' && html`<span class="chip aqua">🔮 FORECAST</span>`}
          ${c.kind === 'check' && html`<span class="chip">✔ CHECKLIST</span>`}
          ${page && html`<a class="chip white" href=${`/wiki/${page.slug}`}>${page.title.toUpperCase()}</a>`}
          <span class="spacer"></span>
          <button class="btn small" aria-pressed=${isWatched} onClick=${() => setW(toggleWatch(c.id))}>${isWatched ? '★ Watching' : '☆ Watch'}</button>
          <button class="btn small" onClick=${() => shareClaim(c)}>Share</button>
        </div>
        <h1 class="serif" style=${`font-size:clamp(32px,4.2vw,52px);line-height:1.15;font-weight:600;letter-spacing:-1px;${c.status === 'balablu' ? 'text-decoration:line-through;text-decoration-color:var(--coral);text-decoration-thickness:4px' : ''}`}>${c.text}</h1>
        ${c.corrected_by > 0 && html`<a class="card lime row" href=${`/claim/${c.corrected_by}`} style="flex-wrap:nowrap"><b>✎ Corrected.</b> A ruling found this line false; the corrected line is claim #${c.corrected_by} →</a>`}
        ${c.corrects > 0 && html`<a class="card aqua" href=${`/claim/${c.corrects}`}>This line corrects claim #${c.corrects}, which a ruling found false →</a>`}
        <div style="font-size:18px"><${OddsBar} bps=${c.odds_bp}/></div>
        ${c.settles > 0 && html`<div class="card aqua stack" style="gap:4px"><span class="kicker">Settles</span>
          <b style="font-size:19px">${dateOf(c.settles)} · ${countdown(c.settles, d.now)}</b><span>Decided by: ${c.settle_by}</span></div>`}
        ${d.rule && html`<section class="card stack" style="gap:8px"><span class="kicker">How it is judged</span><p class="serif" style="margin:0;font-size:19px;line-height:1.55">${d.rule}</p></section>`}

        <${RulingPanel} detail=${d}/>

        <section id="evidence" class="stack">
          <h2 class="h2" style="font-size:28px">Evidence</h2>
          ${d.source_list.length === 0 && html`<p class="muted" style="margin:0">No sources yet. Be the first to add one.</p>`}
          ${d.source_list.map((x) => html`<figure class="card aqua stack" style="margin:0;gap:10px">
            <blockquote class="serif" style="margin:0;font-size:19px;line-height:1.55">“${x.quote}”</blockquote>
            <figcaption style="font-size:15px;font-weight:700"><a href=${x.url} target="_blank" rel="noopener nofollow">${x.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]} ↗</a> <span class="muted" style="font-weight:500">added by ${short(x.by)}</span></figcaption>
          </figure>`)}
          ${!isSettled(c) && html`<${AddSource} id=${c.id}/>`}
        </section>

        <section class="card stack" style="gap:8px"><span class="kicker">On-chain</span>
          <b style="font-size:20px">Pool ${fmt(d.pool_yes)} FACT / ${fmt(d.pool_no)} BALABLU</b>
          <span class="muted" style="font-size:15px">${fmt(c.volume)} pts bet by ${c.traders} player${c.traders === 1 ? '' : 's'} · proposed by ${short(d.author)}. <a href=${`${GNOWEB}:claim/${c.id}`} target="_blank" rel="noopener">See it in gnoweb ↗</a></span></section>

        ${d.holders.length > 0 && html`<section class="stack"><h2 class="h2" style="font-size:28px">Who holds what</h2>
          <div class="card" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th scope="col">Player</th><th scope="col">FACT shares</th><th scope="col">BALABLU shares</th></tr></thead>
          <tbody>${d.holders.map((h) => html`<tr><td class="mono">${short(h.who)}</td><td class="mono">${fmt(h.yes)}</td><td class="mono">${fmt(h.no)}</td></tr>`)}</tbody></table></div></section>`}
      </div>
      <aside class="stack" style="flex:1 1 340px;min-width:0;position:sticky;top:92px;gap:18px" aria-label="Place a bet">
        <div class="card pop"><${BetPanel} detail=${d}/></div>
        ${isCouncil && !isSettled(c) && (c.status === 'open' || c.status === 'escalated') && html`<${CouncilTools} c=${c}/>`}
      </aside>
    </div>
  </div>`;
}
