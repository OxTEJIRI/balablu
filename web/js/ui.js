import { h, render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import htm from 'htm';
import { act, quoteBuy, pct, fmt, friendly, me, isGuest, bettingClosed, countdown } from './data.js';
import { on, emit } from './bus.js';
import * as wallet from './wallet.js';
import { MAX_BET } from './config.js';

export const html = htm.bind(h);
export { on, emit };

// ---------- router ----------
const listeners = new Set();
export function navigate(path) {
  if (path === location.pathname + location.search + location.hash) return;
  history.pushState({}, '', path);
  listeners.forEach((f) => f());
  if (location.hash) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 80);
  else window.scrollTo(0, 0);
}
export function useLocation() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    listeners.add(f);
    window.addEventListener('popstate', f);
    return () => { listeners.delete(f); window.removeEventListener('popstate', f); };
  }, []);
  return location.pathname;
}
/** Intercept internal links. */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const href = a.getAttribute('href');
  if (href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/api/')) {
    e.preventDefault();
    navigate(href);
  }
});

export function useEvent(ev, f) { useEffect(() => on(ev, f), []); }

/** Load async data, reloading when deps change or a bet lands. */
export function useData(load, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEvent('bet', () => setTick((t) => t + 1));
  useEvent('wallet', () => setTick((t) => t + 1));
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true }));
    load().then((data) => live && set({ data, error: null, loading: false }), (error) => live && set({ data: null, error, loading: false }));
    return () => { live = false; };
  }, [...deps, tick]);
  return state;
}

// ---------- toasts ----------
let toastEl;
export function toast(msg, err = false) {
  toastEl?.remove();
  toastEl = document.createElement('div');
  toastEl.className = 'toast' + (err ? ' err' : '');
  toastEl.setAttribute('role', 'status');
  toastEl.textContent = msg;
  document.body.appendChild(toastEl);
  const el = toastEl;
  setTimeout(() => el.remove(), 3800);
}

// ---------- Blu ----------
const BODY = 'M38 16H82A28 28 0 0 1 110 44V58A28 28 0 0 1 82 86H52L26 106L32 85A28 28 0 0 1 10 58V44A28 28 0 0 1 38 16Z';
const CAP = 'M28 25C38 5 76 2 93 19L99 25Z';
const FACES = {
  squint: html`<ellipse cx="44" cy="51" rx="9" ry="10" fill="#fff"/><circle cx="46" cy="53" r="4.5" fill="#152E40"/><ellipse cx="76" cy="53" rx="9" ry="5" fill="#fff"/><circle cx="77" cy="54" r="3.5" fill="#152E40"/><path d="M66 42L87 38" stroke="#CEFF52" stroke-width="3.5" stroke-linecap="round"/><path d="M50 70Q60 76 72 67" stroke="#CEFF52" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  magnifier: html`<ellipse cx="44" cy="51" rx="8" ry="9" fill="#fff"/><circle cx="46" cy="52" r="4" fill="#152E40"/><circle cx="78" cy="52" r="15" fill="#5CE1D6" fill-opacity="0.35" stroke="#5CE1D6" stroke-width="4"/><circle cx="78" cy="52" r="8" fill="#fff"/><circle cx="79" cy="53" r="5" fill="#152E40"/><path d="M89 63L104 79" stroke="#5CE1D6" stroke-width="6" stroke-linecap="round"/><circle cx="56" cy="72" r="4" fill="#CEFF52"/>`,
  raspberry: html`<path d="M37 45L49 51L37 57M83 45L71 51L83 57" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 68Q54 84 61 84Q68 84 68 68Z" fill="#FF7A66"/><path d="M46 68H76" stroke="#CEFF52" stroke-width="3.5" stroke-linecap="round"/>`,
  stars: html`<polygon points="44.0,40.0 46.7,47.3 54.5,47.6 48.4,52.4 50.5,59.9 44.0,55.6 37.5,59.9 39.6,52.4 33.5,47.6 41.3,47.3" fill="#CEFF52"/><polygon points="76.0,40.0 78.7,47.3 86.5,47.6 80.4,52.4 82.5,59.9 76.0,55.6 69.5,59.9 71.6,52.4 65.5,47.6 73.3,47.3" fill="#CEFF52"/><path d="M47 66Q60 80 74 66Z" fill="#fff" stroke="#CEFF52" stroke-width="3" stroke-linejoin="round"/>`,
  shrug: html`<path d="M37 50H51M69 50H83" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M47 70Q53 65 59 70Q65 75 71 70" stroke="#CEFF52" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  sleeping: html`<path d="M37 50Q44 57 51 50M69 50Q76 57 83 50" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="60" cy="71" r="3.5" fill="#CEFF52"/>`,
};
export function Blu({ face = 'squint', size = 48, label, cls = '' }) {
  return html`<svg class=${cls} width=${size} height=${Math.round(size * 0.93)} viewBox="0 0 120 112" role=${label ? 'img' : null} aria-label=${label || null} aria-hidden=${label ? null : 'true'}>
    <path d=${BODY} fill="#152E40" stroke="#CEFF52" stroke-width="4" stroke-linejoin="round"/>
    <path d=${CAP} fill="#CEFF52" stroke="#152E40" stroke-width="3" stroke-linejoin="round"/>
    ${FACES[face] || FACES.squint}
  </svg>`;
}

// ---------- small pieces ----------
export function OddsBar({ bps, labels = true }) {
  const p = pct(bps);
  return html`<div>
    <div class="bar" role="img" aria-label=${`${p}% fact, ${100 - p}% BalaBlu`}><span style=${`width:${p}%`}></span></div>
    ${labels && html`<div class="barlabels"><span>${p}% FACT</span><span>${100 - p}% BALABLU</span></div>`}
  </div>`;
}

export function Verdict({ outcome }) {
  if (outcome === 'Balablu') return html`<span class="tag" style="background:var(--coral)">BALABLU’D</span>`;
  if (outcome === 'Fact') return html`<span class="tag" style="background:var(--lime)">JURY: FACT</span>`;
  if (outcome === 'Unresolvable') return html`<span class="tag">JURY SPLIT</span>`;
  return null;
}

/** Lime highlight strength: brighter = surer. */
export function hlColor(bps) {
  const p = bps / 100;
  if (p >= 85) return '#CEFF52';
  if (p >= 65) return '#DFF79A';
  if (p >= 45) return '#EEFBC9';
  return '#F6F8EF';
}

export function Loading({ text = 'Blu is sniffing around…' }) {
  return html`<div class="row" style="padding:40px 0;justify-content:center"><${Blu} face="magnifier" size=${56} cls="bob"/><span class="muted">${text}</span></div>`;
}

export function Empty({ text }) {
  return html`<div class="row" style="padding:28px 0"><${Blu} face="sleeping" size=${50}/><span class="muted">${text}</span></div>`;
}

// ---------- bet panel ----------
const AMOUNTS = [10, 50, 100, 500];

/** detail = the claim's JSON from api/claim/ID (has pools). */
export function BetPanel({ detail, initialFact = true, onDone }) {
  const c = detail.claim;
  const [fact, setFact] = useState(initialFact);
  const [amount, setAmount] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [acct, setAcct] = useState(wallet.account());
  useEvent('wallet', setAcct);
  const word = fact ? 'FACT' : 'BALABLU';
  const q = quoteBuy(detail, fact, amount);
  const profit = q.shares - amount;

  const now = detail.now || Date.now() / 1000;
  if (bettingClosed(c, now)) {
    const why = c.status === 'fact' || c.status === 'balablu'
      ? html`<b style="font-size:22px">Settled: ${c.status === 'fact' ? 'FACT' : 'BALABLU'}</b><p class="muted" style="margin:0">Winners collect 1 point per share from <a href="/bets">My bets</a>.</p>`
      : c.status === 'void'
        ? html`<b style="font-size:22px">Withdrawn</b><p class="muted" style="margin:0">The council withdrew this claim. Every stake is refunded: collect it from <a href="/bets">My bets</a>.</p>`
        : c.status === 'open'
          ? html`<b style="font-size:22px">Betting has closed</b><p class="muted" style="margin:0">This forecast's date has passed. Anyone can now start a ruling with the answer from its source.</p>`
          : html`<b style="font-size:22px">Betting is paused</b><p class="muted" style="margin:0">A ruling is running on this claim. See it below.</p>`;
    return html`<div class="stack">${why}</div>`;
  }

  async function go() {
    setError(null); setBusy(true);
    try {
      const r = await act('bet', { claim: c.id, fact, points: amount });
      emit('bet', { claim: c.id });
      setReceipt({ word, amount, shares: q.shares, tx: r.tx });
    } catch (e) {
      setError(friendly(e.message));
    } finally { setBusy(false); }
  }

  if (receipt) {
    return html`<div class="stack" role="status">
      <div class="row" style="gap:10px;flex-wrap:nowrap"><span class="dot big">✓</span><b style="font-size:22px">Your bet is in!</b></div>
      <div class="payout">You bet <b class="mono">${receipt.amount} pts</b> on <b>${receipt.word}</b> and got about <b class="mono">${receipt.shares} shares</b>.<br/>
        If the council agrees, you get <b class="mono hl">${receipt.shares} pts</b>. You can cash out early from My bets.</div>
      <div class="row" style="gap:8px"><a class="btn dark" href="/bets" onClick=${() => onDone && onDone()}>See my bets</a>
        <button class="btn" onClick=${() => setReceipt(null)}>Bet again</button></div>
    </div>`;
  }

  return html`<div class="stack">
    <b style="font-size:22px">Place a bet</b>
    ${c.settles ? html`<span class="chip aqua" style="align-self:flex-start">Betting closes ${countdown(c.settles, now)}</span>` : ''}
    <div class="callpair" role="radiogroup" aria-label="Side">
      <button role="radio" class=${'call fact' + (fact ? ' picked' : '')} aria-checked=${fact} onClick=${() => setFact(true)}>FACT<small>${pct(c.odds_bp)}%</small></button>
      <button role="radio" class=${'call bla' + (!fact ? ' picked' : '')} aria-checked=${!fact} onClick=${() => setFact(false)}>BALABLU<small>${100 - pct(c.odds_bp)}%</small></button>
    </div>
    <span style="font-weight:700;font-size:15px">Amount (points)</span>
    <div class="amounts">${AMOUNTS.filter((a) => a <= MAX_BET).map((a) => html`<button class=${amount === a ? 'on' : ''} aria-pressed=${amount === a} onClick=${() => setAmount(a)}>${a}</button>`)}</div>
    <div class="payout">
      <div class="row between"><span>You get</span><b class="mono">${q.shares} shares</b></div>
      <div class="row between"><span>If ${word} wins</span><b class="mono good">${q.shares} pts (${profit >= 0 ? '+' : ''}${profit})</b></div>
      <div class="row between"><span>Odds after your bet</span><b class="mono">${pct(q.after)}% FACT</b></div>
    </div>
    ${error && html`<div class="alertbox" role="alert"><b>That didn’t go through.</b> ${error} Nothing was bet.</div>`}
    <button class="btn lime big" disabled=${busy} onClick=${go}>${busy ? (acct ? 'Approve it in Adena…' : 'Placing your bet…') : `Bet ${amount} pts on ${word}`}</button>
    <span class="muted" style="font-size:14px;line-height:1.5">${acct
      ? html`Playing with your wallet <b>${acct.slice(0, 8)}…${acct.slice(-4)}</b>. Adena asks you to approve each bet.`
      : html`Playing as a guest: no wallet needed. <a href="/bets#wallet">Use Adena instead</a>.`}</span>
  </div>`;
}

export function Sheet({ onClose, children, label }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  return html`<div class="sheet-bg" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label=${label}>
      <div class="row" style="justify-content:flex-end;margin:-6px -6px 0 0"><button class="btn small" onClick=${onClose} aria-label="Close">✕</button></div>
      ${children}
    </div>
  </div>`;
}

export function mount(App) {
  render(html`<${App}/>`, document.getElementById('app'));
}

export { pct, fmt, me, isGuest };
