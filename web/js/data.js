// Reads the BalaBlu realm straight from a Gno.land RPC node (vm/qrender of
// Render("api/…"), which returns JSON), and sends actions: through the
// player's Adena wallet, or for guests through /api/guest (our relayer signs).
import { RPC, REALM } from './config.js';
import * as wallet from './wallet.js';

const hex = (s) => '0x' + [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** The realm's Render(path) output. */
export async function render(path) {
  const url = `${RPC}/abci_query?path=%22vm/qrender%22&data=${hex(`${REALM}:${path}`)}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      const j = await r.json();
      const res = j.result?.response?.ResponseBase;
      if (!res) throw new Error(j.error?.message || 'bad RPC response');
      if (res.Error) throw new Error(res.Log || JSON.stringify(res.Error));
      return res.Data ? b64(res.Data) : '';
    } catch (e) {
      if (attempt >= 2) throw e;
      await new Promise((ok) => setTimeout(ok, 700 * (attempt + 1)));
    }
  }
}

/** JSON views: state, claim/ID, page/SLUG, player/ADDR, leaderboard. */
export async function api(path) {
  const j = JSON.parse(await render(`api/${path}`));
  if (j.error) throw new Error(j.error);
  return j;
}

let stateCache = { at: 0, p: null };
export function getState(force = false) {
  if (force || !stateCache.p || Date.now() - stateCache.at > 6000) {
    stateCache = { at: Date.now(), p: api('state') };
    stateCache.p.catch(() => (stateCache.p = null));
  }
  return stateCache.p;
}
export const getClaim = (id) => api(`claim/${id}`);
export const getPage = (slug) => api(`page/${slug}`);
export const getPlayer = (who) => api(`player/${who}`);
export const getLeaderboard = () => api('leaderboard');
export const getRulings = () => api('rulings');

// ---------- who is playing ----------
export function guestId() {
  let g = null;
  try { g = localStorage.getItem('balablu.gnoguest'); } catch { /* private mode */ }
  if (!g || !/^g[0-9a-f]{16}$/.test(g)) {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    g = 'g' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('balablu.gnoguest', g); } catch { /* keep in memory */ }
  }
  return g;
}
export const guestAddr = () => `guest:${guestId()}`;
/** The account the app acts for: the connected wallet, else this browser's guest. */
export const me = () => wallet.account() || guestAddr();
export const isGuest = (a) => String(a).startsWith('guest:');

// ---------- actions ----------
// action -> [wallet function, guest function, argument builder]
const ACTIONS = {
  join: ['Join', 'GuestJoin', () => []],
  daily: ['Daily', 'GuestDaily', () => []],
  bet: ['Bet', 'GuestBet', (a) => [a.claim, a.fact, a.points]],
  sell: ['Sell', 'GuestSell', (a) => [a.claim, a.fact, a.shares]],
  collect: ['Collect', 'GuestCollect', (a) => [a.claim]],
  challenge: ['Challenge', 'GuestChallenge', (a) => [a.claim, a.fact, a.url, a.quote, a.correction || '']],
  object: ['Object', 'GuestObject', (a) => [a.claim, a.url, a.quote, a.correction || '']],
  finalize: ['Finalize', null, (a) => [a.claim]],
};

/** Run a player action as whoever is playing (wallet, or guest via the relayer). */
export async function act(action, args = {}) {
  const spec = ACTIONS[action];
  if (!spec) throw new Error('unknown action ' + action);
  const a = wallet.account();
  if (a) {
    if (action !== 'join' && action !== 'finalize') await ensureJoined(a);
    return wallet.call(spec[0], spec[2](args));
  }
  const r = await fetch('/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ guest: guestId(), action, ...args }) });
  const j = await r.json().catch(() => ({ ok: false, error: 'server error' }));
  if (!j.ok) throw new Error(friendly(j.error));
  return j;
}

/** Wallet-only actions (propose, sources, projects, council). */
export const walletCall = (func, args) => wallet.call(func, args);

async function ensureJoined(addr) {
  const p = await getPlayer(addr).catch(() => null);
  if (p && !p.joined) await wallet.call('Join', []);
}

// ---------- claim state helpers ----------
export const isOpen = (c) => c.status === 'open';
export const isSettled = (c) => ['fact', 'balablu', 'void'].includes(c.status);
export const bettingClosed = (c, now) => !isOpen(c) || (c.settles && now >= c.settles);
export const STATUS_LABEL = { open: 'OPEN', challenged: 'RULING', escalated: 'COUNCIL', fact: 'FACT', balablu: 'BALABLU', void: 'WITHDRAWN' };
export const statusClass = (s) => ({ open: 'open', challenged: 'jury', escalated: 'jury', fact: 'won', balablu: 'lost', void: 'split' }[s] || 'open');

/** "in 3d 4h", "in 12m", "now" */
export function countdown(to, now = Date.now() / 1000) {
  let s = Math.max(0, Math.round(to - now));
  if (s === 0) return 'now';
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.ceil(s / 60);
  return 'in ' + (d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`);
}
export const dateOf = (t) => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';

/** Badges earned from a player's stats. */
export function badges(st) {
  const out = [];
  if (st.settled >= 10 && st.truth_score >= 70) out.push(['🎯', 'Sharp', 'Truth score 70+ over 10+ settled calls']);
  if (st.rulings_won >= 1) out.push(['⚖️', 'Myth-buster', 'Won a ruling']);
  if (st.rulings_won >= 5) out.push(['🏛️', 'Judge', 'Won 5 rulings']);
  if (st.sources >= 5) out.push(['🔎', 'Source hunter', 'Added 5+ sources']);
  if (st.best_streak >= 7) out.push(['🔥', 'Regular', '7-day streak']);
  if (st.proposed >= 3) out.push(['💡', 'Curious', 'Proposed 3+ claims']);
  return out;
}

// ---------- watchlist (this browser) ----------
const WKEY = 'balablu.watch2';
export function watched() { try { return JSON.parse(localStorage.getItem(WKEY) || '[]'); } catch { return []; } }
export function toggleWatch(id) {
  const w = new Set(watched());
  w.has(id) ? w.delete(id) : w.add(id);
  try { localStorage.setItem(WKEY, JSON.stringify([...w])); } catch { /* private mode */ }
  return w.has(id);
}

// ---------- market math (same as realm/market.gno) ----------
export function quoteBuy(c, fact, amt) {
  const Y = c.pool_yes, N = c.pool_no, k = Y * N;
  let ny, nn, shares;
  if (fact) { nn = N + amt; ny = Math.ceil(k / nn); shares = Y + amt - ny; } else { ny = Y + amt; nn = Math.ceil(k / ny); shares = N + amt - nn; }
  return { shares, after: Math.floor((nn * 10000) / (ny + nn)) };
}
export function quoteSell(c, fact, shares) {
  const k = c.pool_yes * c.pool_no;
  let a = c.pool_yes, b = c.pool_no;
  if (fact) a += shares; else b += shares;
  const d = a - b, disc = d * d + 4 * k;
  let r = Math.floor(Math.sqrt(disc));
  while (r * r < disc) r++;
  let out = Math.floor((a + b - r) / 2);
  while (out > 0 && (a - out) * (b - out) < k) out--;
  return Math.max(out, 0);
}

// ---------- formatting ----------
export const pct = (bp) => Math.floor(bp / 100);
export const fmt = (n) => Number(n).toLocaleString('en-US');
export const short = (a) => (isGuest(a) ? `guest ${String(a).slice(6, 12)}` : String(a).length > 14 ? `${String(a).slice(0, 8)}…${String(a).slice(-4)}` : String(a));

export function friendly(msg = '') {
  if (/rejected|denied|cancel/i.test(msg)) return 'You cancelled it in your wallet, so nothing was sent.';
  if (/insufficient|not enough funds|insufficient fees/i.test(msg)) return 'Your wallet needs a little testnet GNOT for fees. Get some free at faucet.gno.land.';
  if (/not enough points/.test(msg)) return "You don't have enough points for that.";
  if (/already settled/.test(msg)) return 'This claim is already settled.';
  if (/trading is paused/.test(msg)) return 'A ruling is running on this claim, so betting is paused.';
  if (/already took today/.test(msg)) return 'You already took today’s bonus. Come back tomorrow!';
  if (/not settled|has not settled/.test(msg)) return 'This claim has not settled yet.';
  if (/already collected/.test(msg)) return 'You already collected this one.';
  if (/relayer only/.test(msg)) return 'Guest play is not set up on the server yet.';
  return msg.replace(/^.*?panic: /, '').replace(/\s+\(code=.*$/, '') || 'Something went wrong.';
}
