import { html, Blu, Loading, useData, fmt } from '../ui.js';
import { getRulings, getState, short, countdown, dateOf, STATUS_LABEL, statusClass } from '../data.js';
import { ClaimCard } from './home.js';
import { BASE_BOND, GNOWEB, REALM, DEPLOYER } from '../config.js';

export function Rulings() {
  const { data } = useData(() => getRulings());
  if (!data) return html`<div class="wrap"><${Loading}/></div>`;
  const now = data.now;
  const live = data.rulings.filter((r) => r.claim.status === 'challenged' || r.claim.status === 'escalated');
  const done = data.rulings.filter((r) => !live.includes(r));
  const row = (r) => {
    const c = r.claim;
    return html`<a class="card stack" href=${`/claim/${c.id}`} style="gap:10px">
      <div class="row between"><span class="kicker">Claim #${c.id}</span><span class=${'status ' + statusClass(c.status)}>${STATUS_LABEL[c.status]}</span></div>
      <span class="serif" style="font-size:19px;font-weight:600;line-height:1.35">${c.text}</span>
      ${c.status === 'challenged' && html`<span class="mono" style="font-size:14px;font-weight:700">Proposed ${c.ruling.proposed.toUpperCase()} · ${now >= c.ruling.deadline ? 'ready to finalize' : `window closes ${countdown(c.ruling.deadline, now)}`} · ${c.ruling.objections}/3 objections</span>`}
      ${c.status === 'escalated' && html`<span class="mono" style="font-size:14px;font-weight:700">With the council</span>`}
      ${c.resolved > 0 && html`<span class="muted" style="font-size:14px">Settled ${dateOf(c.resolved)}${c.corrected_by ? ` · corrected by #${c.corrected_by}` : ''}</span>`}
      <div class="row" style="gap:6px">${r.bonds.map((b) => html`<span class=${'status ' + (b.side === 'fact' ? 'won' : 'lost')} title=${short(b.who)}>${fmt(b.amount)} ${b.side === 'fact' ? 'FACT' : 'BLA'}</span>`)}${c.ruling.by_council && html`<span class="chip white">opened by the council</span>`}</div>
    </a>`;
  };
  return html`<div class="wrap stack" style="padding-top:40px;gap:24px">
    <h1 class="h1" style="font-size:clamp(40px,5vw,56px)">Rulings</h1>
    <p class="serif" style="margin:0;font-size:19px;line-height:1.55;max-width:860px">Anyone can challenge a claim with a source and a ${BASE_BOND}-point bond. Anyone can object by doubling the bond, which flips the proposal. The third objection sends it to the council. Otherwise, once the window passes, anyone can finalize it, and the losing bonds pay the winners.</p>
    <h2 class="h2" style="font-size:28px">Running now (${live.length})</h2>
    ${live.length ? html`<div class="grid cols-auto">${live.map(row)}</div>` : html`<div class="card row" style="flex-wrap:nowrap"><${Blu} face="sleeping" size=${52}/><span>No ruling is running. Know an answer? Open a claim and challenge it.</span></div>`}
    ${done.length > 0 && html`<h2 class="h2" style="font-size:28px">Settled (${done.length})</h2><div class="grid cols-auto">${done.map(row)}</div>`}
  </div>`;
}

export function Upcoming() {
  const { data: s } = useData(() => getState());
  if (!s) return html`<div class="wrap"><${Loading}/></div>`;
  const fc = s.claims.filter((c) => c.kind === 'forecast');
  const open = fc.filter((c) => c.status === 'open' && s.now < c.settles).sort((a, b) => a.settles - b.settles);
  const due = fc.filter((c) => c.status === 'open' && s.now >= c.settles);
  const rest = fc.filter((c) => c.status !== 'open');
  return html`<div class="wrap stack" style="padding-top:40px;gap:24px">
    <h1 class="h1" style="font-size:clamp(40px,5vw,56px)">Upcoming</h1>
    <p class="serif" style="margin:0;font-size:19px;line-height:1.55;max-width:860px">Forecasts settle on a date, from a named source. Bet until the date; after it, anyone can start a ruling with the answer.</p>
    ${due.length > 0 && html`<h2 class="h2" style="font-size:28px">Due: waiting for a ruling</h2><div class="grid cols-auto">${due.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages} now=${s.now}/>`)}</div>`}
    <h2 class="h2" style="font-size:28px">Open</h2>
    <div class="grid cols-auto">${open.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages} now=${s.now}/>`)}</div>
    ${!open.length && html`<p class="muted">No open forecasts. <a href="/propose">Propose one</a>.</p>`}
    ${rest.length > 0 && html`<h2 class="h2" style="font-size:28px">Ruled</h2><div class="grid cols-auto">${rest.map((c) => html`<${ClaimCard} c=${c} pages=${s.pages} now=${s.now}/>`)}</div>`}
  </div>`;
}

export function Trust() {
  const { data: s } = useData(() => getState());
  const T = (q, a) => html`<div class="card stack" style="gap:6px"><b style="font-size:18px">${q}</b><span class="serif" style="font-size:17px;line-height:1.55">${a}</span></div>`;
  return html`<div class="wrap stack" style="padding-top:40px;gap:20px;max-width:900px">
    <h1 class="h1" style="font-size:clamp(40px,5vw,56px)">What you trust</h1>
    <p class="serif" style="margin:0;font-size:19px;line-height:1.55">BalaBlu is one Gno realm, <a href=${GNOWEB} target="_blank" rel="noopener"><code>${REALM}</code></a>. Its code is public and can't be changed once published. Here is exactly who can do what.</p>
    ${T('Points have no money value.', 'Every balance is practice points. Nothing here can be bought, sold or cashed out.')}
    ${T('Nobody can move your points or positions.', 'Only your own transactions bet, sell or collect for your address. There is no admin function that edits balances.')}
    ${T('The council', html`Decides rulings that drew three objections, can open a bond-free ruling (which anyone can object to), can withdraw a broken claim (every stake is refunded), edits pages and sets the guest relayer. Members today: ${s ? s.council.length : '…'}. It can't settle a claim instantly, except on an escalated ruling.`)}
    ${T('The guest relayer', 'The BalaBlu server signs for visitors without a wallet. The realm only lets that one key act for accounts named "guest:…", and those only hold practice points. It can never act for a g1… wallet.')}
    ${T('Rulings', 'Anyone challenges with a bond and a source; anyone objects by doubling it; the window grows with the points at stake (10 minutes to 24 hours). Losing bonds pay winning bonds.')}
    ${T('What you still trust', 'That the council acts in good faith on escalated rulings, that sources are read honestly, and that the web app shows what the realm says. The last one you can check: every number on this site is also in gnoweb.')}
    ${T('Deployer', html`<code class="mono" style="overflow-wrap:anywhere">${DEPLOYER}</code>, the first council member.`)}
  </div>`;
}
