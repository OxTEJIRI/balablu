import { useState } from 'preact/hooks';
import { html, Blu, Loading, useData, fmt } from '../ui.js';
import { getLeaderboard, getState, me, short } from '../data.js';
import { GNOWEB } from '../config.js';

const TABS = [['season_top', 'This season'], ['wallets', 'All time'], ['guests', 'Guests']];

export function Leaderboard() {
  const [tab, setTab] = useState('season_top');
  const { data } = useData(() => Promise.all([getLeaderboard(), getState()]));
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const [lb, s] = data;
  const rows = lb[tab];
  const mine = me();
  return html`<div class="wrap" style="padding-top:40px">
    <div class="article" style="gap:40px">
      <div class="stack" style="flex:999 1 560px;min-width:0;gap:20px">
        <h1 class="h1" style="font-size:clamp(40px,5vw,56px)">Leaderboard</h1>
        <p class="serif" style="margin:0;font-size:19px;line-height:1.55">
          <b>Season ${lb.season}</b> ranks realized profit this month (cashed-out and collected bets, plus ruling bonds won). It resets on the 1st.
          <b>All time</b> ranks wallets by net worth.</p>
        <div class="seg" role="tablist" aria-label="Ranking" style="grid-template-columns:repeat(3,minmax(0,1fr));max-width:460px">
          ${TABS.map(([t, label]) => html`<button role="tab" aria-selected=${tab === t} class=${tab === t ? 'on' : ''} onClick=${() => setTab(t)}>${label}</button>`)}
        </div>
        <ol class="card lb" style="padding:0">
          ${rows.map((r, k) => html`<li class=${r.who === mine ? 'me' : ''}><b class="mono rank">${k + 1}</b>
            <a class="mono" style="flex:1;overflow-wrap:anywhere" href=${`${GNOWEB}:player/${r.who}`} target="_blank" rel="noopener">${r.who === mine ? 'you · ' : ''}${short(r.who)}</a>
            <span class="chip white" title="Truth score">🎯 ${r.truth_score}</span>
            <b class="mono">${tab === 'season_top' && r.score >= 0 ? '+' : ''}${fmt(r.score)} pts</b></li>`)}
          ${rows.length === 0 && html`<li style="padding:24px 20px"><${Blu} face="sleeping" size=${56}/><div class="stack" style="gap:4px"><b>The board is wide open.</b><span class="muted">${tab === 'season_top' ? 'Win a bet or a ruling this month to claim a spot.' : 'Place a bet to claim a spot.'}</span></div></li>`}
        </ol>
        ${lb.past_seasons.length > 0 && html`<section class="stack"><h2 class="h2" style="font-size:28px">Hall of fame</h2>
          ${lb.past_seasons.sort((a, b) => b.season.localeCompare(a.season)).map((p) => html`<div class="card row between"><b>Season ${p.season}</b><span class="mono">🏆 ${short(p.winner)} · +${fmt(p.score)}</span></div>`)}</section>`}
      </div>
      <aside class="stack" style="flex:1 1 340px;min-width:0;gap:18px" aria-label="Council">
        <section class="card pop stack">
          <b style="font-size:26px">The council</b>
          <p class="serif" style="margin:0;font-size:17px;line-height:1.5">The council decides rulings that drew three objections (${s.council_need} of ${s.council.length} needed), and can open a bond-free ruling anyone can object to. Players with 10+ settled calls and a truth score of 70+ can claim a seat.</p>
          ${s.council.map((a, k) => html`<div class="stack" style="gap:4px;padding:12px 14px;border:1.5px solid var(--ink);border-radius:12px;background:var(--paper)">
            <span style="font-size:13px;font-weight:700">MEMBER ${k + 1}${k === 0 ? ' · FOUNDER' : ''}</span><code class="mono" style="font-size:13px;overflow-wrap:anywhere">${a}</code></div>`)}
        </section>
        <a class="card navy stack" href="/rulings" style="gap:6px;color:#fff"><b style="font-size:20px">Rulings →</b><span style="font-size:15px">Every challenge, objection and verdict.</span></a>
      </aside>
    </div>
  </div>`;
}
