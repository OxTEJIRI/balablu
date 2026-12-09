import { useState } from 'preact/hooks';
import { html, Blu, Loading, useData, useEvent, toast, emit, navigate } from '../ui.js';
import { getState, walletCall, friendly } from '../data.js';
import * as wallet from '../wallet.js';

export function Propose() {
  const { data: s } = useData(() => getState());
  const [acct, setAcct] = useState(wallet.account());
  useEvent('wallet', setAcct);
  const [f, setF] = useState({ text: '', rule: '', slug: '', prior: 50, forecast: false, date: '', settleBy: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (!s) return html`<div class="wrap"><${Loading}/></div>`;
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const settles = f.forecast && f.date ? Math.floor(new Date(f.date + 'Z').getTime() / 1000) : 0;
      await walletCall('Propose', [f.text.trim(), f.rule.trim(), f.slug, Number(f.prior), settles, f.forecast ? f.settleBy.trim() : '']);
      emit('bet', {});
      const fresh = await getState(true);
      toast('Your claim is live!');
      navigate(`/claim/${fresh.claims.length}`);
    } catch (err) { toast(friendly(err.message), true); } finally { setBusy(false); }
  }
  return html`<div class="wrap stack" style="padding-top:40px;max-width:720px;gap:22px">
    <div class="row" style="flex-wrap:nowrap"><${Blu} face="magnifier" size=${72}/><div><h1 class="h2">Propose a claim</h1>
      <p class="serif muted" style="margin:6px 0 0;font-size:18px">One clear sentence that is either true or false, and a rule the council can check.</p></div></div>
    ${!acct && html`<div class="alertbox">Proposing a claim is saved under your name on-chain, so it needs your Adena wallet. <a href="/bets#wallet">Connect it on My bets</a>. You can have 3 open claims at a time.</div>`}
    <form class="card stack" onSubmit=${send}>
      <label class="stack" style="gap:6px"><b>The claim (8 to 200 characters)</b><input class="field" required minlength="8" maxlength="200" value=${f.text} onInput=${set('text')} placeholder="Honey never goes bad."/></label>
      <label class="stack" style="gap:6px"><b>How it will be judged</b><textarea class="field" rows="3" maxlength="400" value=${f.rule} onInput=${set('rule')} placeholder="FACT if … BALABLU if …"></textarea></label>
      <label class="stack" style="gap:6px"><b>Encyclopedia page (optional)</b><select class="field" value=${f.slug} onChange=${set('slug')}><option value="">None</option>${s.pages.map((p) => html`<option value=${p.slug}>${p.title}</option>`)}</select></label>
      <label class="row" style="gap:10px"><input type="checkbox" checked=${f.forecast} onChange=${(e) => setF({ ...f, forecast: e.target.checked })}/><b>It's a forecast</b> <span class="muted">(it settles on a date, from a named source)</span></label>
      ${f.forecast && html`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
        <label class="stack" style="gap:6px"><b>Settles at (UTC)</b><input class="field" type="datetime-local" required value=${f.date} onInput=${set('date')}/></label>
        <label class="stack" style="gap:6px"><b>Decided by</b><input class="field" required minlength="3" maxlength="120" value=${f.settleBy} onInput=${set('settleBy')} placeholder="e.g. CoinGecko daily close"/></label></div>`}
      <label class="stack" style="gap:6px"><b>Your starting guess: ${f.prior}% FACT</b><input type="range" min="1" max="99" value=${f.prior} onInput=${set('prior')}/></label>
      <button class="btn dark big" disabled=${busy || !acct}>${busy ? 'Approve it in Adena…' : 'Publish claim'}</button>
    </form>
  </div>`;
}
