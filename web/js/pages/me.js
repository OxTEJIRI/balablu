import { useState } from 'preact/hooks';
import { html, Blu, Loading, useData, useEvent, toast, emit, fmt, pct } from '../ui.js';
import { getPlayer, getState, getClaim, act, me, isGuest, friendly, quoteSell, short } from '../data.js';
import * as wallet from '../wallet.js';
import { FAUCET } from '../config.js';

function Row({ p, claim, onDone }) {
  const [busy, setBusy] = useState(false);
  const side = p.yes > 0 && p.no === 0 ? 'FACT' : p.no > 0 && p.yes === 0 ? 'BALABLU' : 'BOTH';
  const won = p.status !== 'open' && p.value > 0;
  async function run(action, args, msg) {
    setBusy(true);
    try { await act(action, args); toast(msg); emit('bet', {}); onDone(); } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }
  async function cashOut() {
    const d = await getClaim(p.id);
    const fact = p.yes > 0;
    const shares = fact ? p.yes : p.no;
    const out = quoteSell(d, fact, shares);
    if (!confirm(`Sell your ${shares} ${fact ? 'FACT' : 'BALABLU'} shares for about ${out} points?`)) return;
    run('sell', { claim: p.id, fact, shares }, `Cashed out for about ${out} points.`);
  }
  return html`<tr>
    <td class="serif" style="font-size:17px;font-weight:600"><a href=${`/claim/${p.id}`}>#${p.id} ${claim ? claim.text : ''}</a></td>
    <td><span class=${'status ' + (side === 'FACT' ? 'won' : side === 'BALABLU' ? 'lost' : 'split')}>${side}</span></td>
    <td class="mono">${fmt(p.yes + p.no)}</td>
    <td class="mono" style="font-weight:700">${fmt(p.value)} pts</td>
    <td>${p.status === 'open' ? html`Open · ${claim ? pct(claim.odds_bp) : '?'}% FACT` : p.collected ? 'Collected' : won ? html`<b class="good">You won</b>` : 'Lost'}</td>
    <td>${p.status === 'open'
      ? html`<button class="btn small" disabled=${busy} onClick=${cashOut}>Cash out</button>`
      : !p.collected && won ? html`<button class="btn small lime" disabled=${busy} onClick=${() => run('collect', { claim: p.id }, `Collected ${p.value} points!`)}>Collect ${fmt(p.value)}</button>` : ''}</td>
  </tr>`;
}

function WalletCard() {
  const [acct, setAcct] = useState(wallet.account());
  const [busy, setBusy] = useState(false);
  useEvent('wallet', setAcct);
  async function connect() {
    setBusy(true);
    try { await wallet.connect(); toast('Wallet connected.'); } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }
  if (acct) {
    return html`<div id="wallet" class="card navy stack" style="flex:1 1 320px;gap:12px">
      <b style="font-size:20px">Playing with Adena</b>
      <code class="mono" style="overflow-wrap:anywhere;font-size:14px">${acct}</code>
      <span style="font-size:14px">Each bet asks for your approval and costs a tiny testnet fee. Out of GNOT? <a style="color:var(--lime)" href=${FAUCET} target="_blank" rel="noopener">faucet.gno.land</a></span>
      <button class="btn small" style="align-self:flex-start" onClick=${() => wallet.disconnect()}>Play as a guest instead</button>
    </div>`;
  }
  return html`<div id="wallet" class="card navy stack" style="flex:1 1 320px;gap:12px;justify-content:center">
    <b style="font-size:20px">Play with your own wallet</b>
    ${wallet.installed()
      ? html`<button class="btn lime big" disabled=${busy} onClick=${connect}>${busy ? 'Check the Adena pop-up…' : 'Connect Adena'}</button>`
      : html`<a class="btn lime big" href="https://adena.app" target="_blank" rel="noopener">Get Adena (free) ↗</a>`}
    <span style="font-size:14px">Needs a little free testnet GNOT for fees, from <a style="color:var(--lime)" href=${FAUCET} target="_blank" rel="noopener">faucet.gno.land</a>.</span>
  </div>`;
}

export function Me() {
  const { data, error } = useData(() => Promise.all([getPlayer(me()), getState()]));
  const [, refresh] = useState(0);
  if (error) return html`<div class="wrap" style="padding-top:40px"><div class="alertbox">Couldn’t reach the Gno.land testnet: ${error.message}</div></div>`;
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [p, s] = data;
  const byId = new Map(s.claims.map((c) => [c.id, c]));
  const ready = p.positions.filter((x) => x.status !== 'open' && !x.collected && x.value > 0).reduce((a, x) => a + x.value, 0);
  return html`<div class="wrap stack" style="padding-top:40px;gap:28px">
    <h1 class="h1" style="font-size:clamp(40px,5vw,56px)">My bets</h1>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
      <div class="card pop stack" style="gap:4px;background:var(--lime)"><span class="kicker" style="color:var(--ink)">Free points</span><b class="mono" style="font-size:40px">${p.joined ? fmt(p.points) : fmt(1000)}</b>${!p.joined && html`<span style="font-size:14px">Yours on your first bet.</span>`}</div>
      <div class="card stack" style="gap:4px"><span class="kicker">Net worth</span><b class="mono" style="font-size:40px">${fmt(p.joined ? p.net_worth : 1000)}</b><span class="muted" style="font-size:14px">Points + open bets at today's odds</span></div>
      <div class="card stack" style="gap:4px"><span class="kicker">Ready to collect</span><b class="mono good" style="font-size:40px">+${fmt(ready)}</b></div>
    </div>
    ${p.positions.length === 0
      ? html`<div class="card row" style="flex-wrap:nowrap"><${Blu} face="sleeping" size=${56}/><span>No bets yet. <a href="/play">Play the Daily Bla</a> or pick a claim from the <a href="/wiki">encyclopedia</a>.</span></div>`
      : html`<div class="card" style="padding:0;overflow-x:auto"><table class="tbl" style="min-width:760px">
        <thead><tr><th scope="col">Claim</th><th scope="col">Your side</th><th scope="col">Shares</th><th scope="col">Worth now</th><th scope="col">Status</th><th scope="col"><span class="sr">Action</span></th></tr></thead>
        <tbody>${p.positions.map((x) => html`<${Row} p=${x} claim=${byId.get(x.id)} onDone=${() => refresh((n) => n + 1)}/>`)}</tbody></table></div>`}
    <div class="row" style="gap:20px;align-items:stretch">
      ${isGuest(me()) && html`<div class="card row" style="flex:1 1 420px;flex-wrap:nowrap"><${Blu} face="stars" size=${64}/>
        <div class="stack" style="gap:6px"><b style="font-size:20px">You're playing as a guest (${short(me())})</b>
        <span class="serif" style="font-size:17px;line-height:1.5">BalaBlu signs your bets for you, so your points belong to this browser. Connect a wallet to own your bets on-chain and join the wallet leaderboard.</span></div></div>`}
      <${WalletCard}/>
    </div>
  </div>`;
}
