import { useState } from 'preact/hooks';
import { html, Blu, Loading, useData, useEvent, toast, emit, fmt, pct } from '../ui.js';
import { getPlayer, getState, getClaim, act, me, isGuest, friendly, quoteSell, short, badges, watched, STATUS_LABEL, statusClass } from '../data.js';
import * as wallet from '../wallet.js';
import { FAUCET } from '../config.js';
import { ClaimCard } from './home.js';

function Row({ p, claim, onDone }) {
  const [busy, setBusy] = useState(false);
  const side = p.yes > 0 && p.no === 0 ? 'FACT' : p.no > 0 && p.yes === 0 ? 'BALABLU' : 'BOTH';
  const settled = ['fact', 'balablu', 'void'].includes(p.status);
  const won = settled && p.value > 0;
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
    <td>${p.status === 'open' ? html`Open · ${claim ? pct(claim.odds_bp) : '?'}% FACT` : p.collected ? 'Collected' : p.status === 'void' ? 'Refund ready' : settled ? (won ? html`<b class="good">You won</b>` : 'Lost') : html`<span class=${'status ' + statusClass(p.status)}>${STATUS_LABEL[p.status]}</span>`}</td>
    <td>${p.status === 'open'
      ? html`<button class="btn small" disabled=${busy} onClick=${cashOut}>Cash out</button>`
      : settled && !p.collected && p.value > 0 ? html`<button class="btn small lime" disabled=${busy} onClick=${() => run('collect', { claim: p.id }, `Collected ${p.value} points!`)}>Collect ${fmt(p.value)}</button>` : ''}</td>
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
      <span style="font-size:14px">Each action asks for your approval and costs a tiny testnet fee. Out of GNOT? <a style="color:var(--lime)" href=${FAUCET} target="_blank" rel="noopener">faucet.gno.land</a></span>
      <button class="btn small" style="align-self:flex-start" onClick=${() => wallet.disconnect()}>Play as a guest instead</button>
    </div>`;
  }
  return html`<div id="wallet" class="card navy stack" style="flex:1 1 320px;gap:12px;justify-content:center">
    <b style="font-size:20px">Play with your own wallet</b>
    <span style="font-size:14px">Own your record on-chain, join the wallet leaderboard, propose claims and projects, and earn a council seat.</span>
    ${wallet.installed()
      ? html`<button class="btn lime big" disabled=${busy} onClick=${connect}>${busy ? 'Check the Adena pop-up…' : 'Connect Adena'}</button>`
      : html`<a class="btn lime big" href="https://adena.app" target="_blank" rel="noopener">Get Adena (free) ↗</a>`}
    <span style="font-size:14px">Needs a little free testnet GNOT for fees, from <a style="color:var(--lime)" href=${FAUCET} target="_blank" rel="noopener">faucet.gno.land</a>.</span>
  </div>`;
}

function TruthCard({ st }) {
  const b = badges(st);
  return html`<div class="card pop stack" style="gap:10px">
    <span class="kicker">Truth score</span>
    <div class="row" style="gap:14px;flex-wrap:nowrap"><b class="mono" style="font-size:52px;line-height:1">${st.truth_score}</b>
      <span class="muted" style="font-size:14px">${st.correct} right of ${st.settled} settled calls. Everyone starts at 50; it moves as your calls settle.</span></div>
    <div class="meter"><span style=${`width:${st.truth_score}%;background:var(--lime)`}></span></div>
    ${b.length > 0 && html`<div class="row" style="gap:8px">${b.map(([icon, name, why]) => html`<span class="chip white" title=${why}>${icon} ${name}</span>`)}</div>`}
    <span class="muted" style="font-size:13px">${st.settled >= 10 && st.truth_score >= 70 ? 'You qualify for a council seat: JoinCouncil, with a wallet.' : 'Score 70+ over 10+ settled calls to earn a council seat.'}</span>
  </div>`;
}

export function Me() {
  const { data, error } = useData(() => Promise.all([getPlayer(me()), getState()]));
  const [, refresh] = useState(0);
  if (error) return html`<div class="wrap" style="padding-top:40px"><div class="alertbox">Couldn’t reach the Gno.land testnet: ${error.message}</div></div>`;
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [p, s] = data;
  const st = p.stats;
  const byId = new Map(s.claims.map((c) => [c.id, c]));
  const ready = p.positions.filter((x) => ['fact', 'balablu', 'void'].includes(x.status) && !x.collected && x.value > 0).reduce((a, x) => a + x.value, 0);
  const watch = watched().map((id) => byId.get(id)).filter(Boolean);
  return html`<div class="wrap stack" style="padding-top:40px;gap:28px">
    <div class="row between" style="align-items:flex-end"><h1 class="h1" style="font-size:clamp(40px,5vw,56px)">My BalaBlu</h1><span class="mono muted">${short(me())}${p.council ? ' · council member' : ''}</span></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
      <div class="card stack" style="gap:4px;background:var(--lime)"><span class="kicker" style="color:var(--ink)">Free points</span><b class="mono" style="font-size:40px">${fmt(p.joined ? p.points : 1000)}</b>${!p.joined && html`<span style="font-size:14px">Yours on your first bet.</span>`}</div>
      <div class="card stack" style="gap:4px"><span class="kicker">Net worth</span><b class="mono" style="font-size:40px">${fmt(p.joined ? p.net_worth : 1000)}</b><span class="muted" style="font-size:14px">Points + open bets at today's odds</span></div>
      <div class="card stack" style="gap:4px"><span class="kicker">Season ${p.season}</span><b class="mono" style="font-size:40px">${p.season_score >= 0 ? '+' : ''}${fmt(p.season_score)}</b><span class="muted" style="font-size:14px">Realized profit this month</span></div>
      <div class="card stack" style="gap:4px"><span class="kicker">Streak</span><b class="mono" style="font-size:40px">🔥 ${st.streak}</b><span class="muted" style="font-size:14px">days · best ${st.best_streak}</span></div>
    </div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px">
      <${TruthCard} st=${st}/>
      <div class="card stack" style="gap:8px"><span class="kicker">Ready to collect</span><b class="mono good" style="font-size:40px">+${fmt(ready)}</b>
        <span class="muted" style="font-size:14px">Rulings won: ${st.rulings_won} · lost: ${st.rulings_lost} · sources added: ${st.sources} · claims proposed: ${st.proposed}</span></div>
    </div>
    <h2 class="h2" style="font-size:30px">Bets</h2>
    ${p.positions.length === 0
      ? html`<div class="card row" style="flex-wrap:nowrap"><${Blu} face="sleeping" size=${56}/><span>No bets yet. <a href="/play">Play the Daily Bla</a> or check a <a href="/projects">project</a>.</span></div>`
      : html`<div class="card" style="padding:0;overflow-x:auto"><table class="tbl" style="min-width:760px">
        <thead><tr><th scope="col">Claim</th><th scope="col">Your side</th><th scope="col">Shares</th><th scope="col">Worth now</th><th scope="col">Status</th><th scope="col"><span class="sr">Action</span></th></tr></thead>
        <tbody>${p.positions.map((x) => html`<${Row} p=${x} claim=${byId.get(x.id)} onDone=${() => refresh((n) => n + 1)}/>`)}</tbody></table></div>`}
    ${watch.length > 0 && html`<h2 class="h2" style="font-size:30px">Watching</h2><div class="grid cols-auto">${watch.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages} now=${s.now}/>`)}</div>`}
    <div class="row" style="gap:20px;align-items:stretch">
      ${isGuest(me()) && html`<div class="card row" style="flex:1 1 420px;flex-wrap:nowrap"><${Blu} face="stars" size=${64}/>
        <div class="stack" style="gap:6px"><b style="font-size:20px">You're playing as a guest</b>
        <span class="serif" style="font-size:17px;line-height:1.5">BalaBlu signs your bets for you, so your points belong to this browser. Connect a wallet to own your record on-chain.</span></div></div>`}
      <${WalletCard}/>
    </div>
  </div>`;
}
