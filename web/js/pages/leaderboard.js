import { useState } from 'preact/hooks';
import { html, Blu, Loading, useData, fmt } from '../ui.js';
import { getLeaderboard, getState, me, short } from '../data.js';
import { GNOWEB } from '../config.js';

export function Leaderboard() {
  const [tab, setTab] = useState('wallets');
  const { data } = useData(() => Promise.all([getLeaderboard(), getState()]));
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [lb, s] = data;
  const rows = lb[tab];
  const mine = me();
  const open = s.claims.filter((c) => c.status === 'open');
  return html`<div class="wrap" style="padding-top:40px">
    <div class="article" style="gap:40px">
      <div class="stack" style="flex:999 1 560px;min-width:0;gap:22px">
        <h1 class="h1" style="font-size:clamp(40px,5vw,56px)">Leaderboard</h1>
        <p class="serif" style="margin:0;font-size:19px;line-height:1.55">Ranked by net worth: free points plus open bets at today's odds. Wallet players and guests are ranked apart.</p>
        <div class="seg" role="tablist" aria-label="Who to rank" style="max-width:320px">
          ${['wallets', 'guests'].map((t) => html`<button role="tab" aria-selected=${tab === t} class=${tab === t ? 'on' : ''} onClick=${() => setTab(t)}>${t === 'wallets' ? 'Wallets' : 'Guests'}</button>`)}
        </div>
        <ol class="card lb" style="padding:0">
          ${rows.map((r, k) => html`<li class=${r.who === mine ? 'me' : ''}><b class="mono rank">${k + 1}</b>
            <a class="mono" style="flex:1;overflow-wrap:anywhere" href=${`${GNOWEB}:player/${r.who}`} target="_blank" rel="noopener">${r.who === mine ? 'you · ' : ''}${short(r.who)}</a>
            <b class="mono">${fmt(r.net_worth)} pts</b></li>`)}
          ${rows.length === 0 && html`<li style="padding:24px 20px"><${Blu} face="sleeping" size=${56}/><div class="stack" style="gap:4px"><b>The board is wide open.</b><span class="muted">${tab === 'wallets' ? 'Connect Adena and place a bet to claim a spot.' : 'Place a bet to claim a spot.'}</span></div></li>`}
        </ol>
      </div>
      <aside class="stack" style="flex:1 1 340px;min-width:0;gap:18px" aria-label="Council">
        <section class="card pop stack">
          <b style="font-size:26px">The council</b>
          <p class="serif" style="margin:0;font-size:17px;line-height:1.5">Members settle each claim by its written rule. A claim is settled when ${s.council_need} of ${s.council.length} agree.</p>
          ${s.council.map((a, k) => html`<div class="stack" style="gap:4px;padding:12px 14px;border:1.5px solid var(--ink);border-radius:12px;background:var(--paper)">
            <span style="font-size:13px;font-weight:700">MEMBER ${k + 1}${k === 0 ? ' · FOUNDER' : ''}</span><code class="mono" style="font-size:13px;overflow-wrap:anywhere">${a}</code></div>`)}
        </section>
        <section class="card navy stack" style="gap:10px">
          <b style="font-size:20px">${open.length} claims waiting for a verdict</b>
          <span style="font-size:15px">Council members vote on each claim's page with their Adena wallet.</span>
          ${open.slice(0, 4).map((c) => html`<a style="color:var(--lime)" href=${`/claim/${c.id}`}>#${c.id} ${c.text}</a>`)}
        </section>
      </aside>
    </div>
  </div>`;
}
