// Daily Bla: five open claims a day, one tap each (50 points on your call).
import { useState } from 'preact/hooks';
import { html, Blu, Loading, OddsBar, useData, emit, toast, pct } from '../ui.js';
import { getState, act, friendly } from '../data.js';

const STAKE = 50;

function todays(claims, now) {
  const open = claims.filter((c) => c.status === 'open' && !(c.settles && now >= c.settles));
  const day = Math.floor(Date.now() / 86_400_000);
  // a stable shuffle per day
  const score = (id) => ((id * 2654435761 + day * 40503) >>> 0) % 1000;
  return [...open].sort((a, b) => score(a.id) - score(b.id)).slice(0, 5);
}

export function Play() {
  const { data: s } = useData(() => getState());
  const [i, setI] = useState(0);
  const [calls, setCalls] = useState([]);
  const [busy, setBusy] = useState(false);
  const [deck, setDeck] = useState(null);
  if (!s) return html`<div class="wrap"><${Loading}/></div>`;
  // freeze today's deck on first use, so odds moving under you don't reshuffle it
  const cards = deck || todays(s.claims, s.now);
  const pages = new Map(s.pages.map((p) => [p.slug, p.title]));

  if (!cards.length) return html`<div class="wrap" style="padding-top:40px"><div class="card row"><${Blu} face="sleeping" size=${56}/>No open claims today. Come back soon!</div></div>`;

  if (i >= cards.length) {
    const agree = calls.filter((c) => (c.fact ? c.bp >= 5000 : c.bp < 5000)).length;
    return html`<div class="wrap stack" style="padding-top:40px;max-width:640px;gap:20px">
      <div class="row" style="flex-wrap:nowrap"><${Blu} face="stars" size=${84}/><div><h1 class="h2">Done for today!</h1>
        <p class="serif" style="margin:6px 0 0;font-size:18px">You made ${calls.length} calls and agreed with the crowd on ${agree}. Results come in as the council settles each claim.</p></div></div>
      <div class="card stack">${calls.map((c) => html`<div class="row between"><a href=${`/claim/${c.id}`} class="serif" style="flex:1 1 300px">${c.text}</a><span class=${'status ' + (c.fact ? 'won' : 'lost')}>${c.fact ? 'FACT' : 'BALABLU'}</span></div>`)}</div>
      <div class="row"><a class="btn dark" href="/bets">See my bets</a><a class="btn" href="/wiki">Read the encyclopedia</a></div>
    </div>`;
  }

  const c = cards[i];
  async function call(fact) {
    if (!deck) setDeck(cards);
    setBusy(true);
    try {
      await act('bet', { claim: c.id, fact, points: STAKE });
      emit('bet', { claim: c.id });
      setCalls([...calls, { id: c.id, text: c.text, fact, bp: c.odds_bp }]);
      setI(i + 1);
    } catch (e) { toast(friendly(e.message), true); } finally { setBusy(false); }
  }

  return html`<div class="wrap stack" style="padding-top:36px;max-width:640px;gap:22px">
    <div class="row between"><h1 class="h2">Daily Bla</h1><span class="mono" style="font-weight:700">${i + 1} / ${cards.length}</span></div>
    <div class="dots" aria-hidden="true">${cards.map((_, k) => html`<span class=${k < i ? 'done' : k === i ? 'now' : ''}></span>`)}</div>
    <div class="playcard"><div class="back"></div><div class="front stack" style="gap:18px">
      <span class="kicker">${pages.get(c.page) || 'Claim'} · #${c.id}</span>
      <p class="quote" style="margin:0;flex:1">${c.text}</p>
      <${OddsBar} bps=${c.odds_bp}/>
      <div class="callpair">
        <button class="call fact" disabled=${busy} onClick=${() => call(true)}>FACT<small>${pct(c.odds_bp)}% agree</small></button>
        <button class="call bla" disabled=${busy} onClick=${() => call(false)}>BALABLU<small>${100 - pct(c.odds_bp)}% agree</small></button>
      </div>
    </div></div>
    <span class="muted" style="font-size:14px;text-align:center">${busy ? 'Placing your call…' : `Each call bets ${STAKE} practice points. `}<button class="linkbtn" disabled=${busy} onClick=${() => { if (!deck) setDeck(cards); setI(i + 1); }}>Skip this one</button></span>
  </div>`;
}
