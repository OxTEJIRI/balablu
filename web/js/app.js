import { useState, useEffect } from 'preact/hooks';
import { html, Blu, mount, useLocation, useEvent, navigate, fmt } from './ui.js';
import { getPlayer, getState, me } from './data.js';
import { REPO, GNOWEB, FAUCET, START_POINTS } from './config.js';
import * as wallet from './wallet.js';
import { Home } from './pages/home.js';
import { Wiki, WikiIndex, Projects } from './pages/wiki.js';
import { Rulings, Upcoming, Trust } from './pages/rulings.js';
import { Embed } from './pages/embed.js';
import { Claim } from './pages/claim.js';
import { Play } from './pages/play.js';
import { Me } from './pages/me.js';
import { Leaderboard } from './pages/leaderboard.js';
import { Propose } from './pages/propose.js';
import { Docs } from './pages/docs.js';

const ROUTES = [
  [/^\/$/, () => html`<${Home}/>`],
  [/^\/wiki\/?$/, () => html`<${WikiIndex}/>`],
  [/^\/projects\/?$/, () => html`<${Projects}/>`],
  [/^\/rulings\/?$/, () => html`<${Rulings}/>`],
  [/^\/upcoming\/?$/, () => html`<${Upcoming}/>`],
  [/^\/trust\/?$/, () => html`<${Trust}/>`],
  [/^\/wiki\/([a-z0-9-]+)$/, (m) => html`<${Wiki} slug=${m[1]}/>`],
  [/^\/claim\/(\d+)$/, (m) => html`<${Claim} id=${Number(m[1])}/>`],
  [/^\/play$/, () => html`<${Play}/>`],
  [/^\/(bets|me)\/?$/, () => html`<${Me}/>`],
  [/^\/leaderboard\/?$/, () => html`<${Leaderboard}/>`],
  [/^\/council\/?$/, () => html`<${Leaderboard}/>`],
  [/^\/propose\/?$/, () => html`<${Propose}/>`],
  [/^\/(docs|whitepaper)\/?$/, () => html`<${Docs}/>`],
];

function Header({ path }) {
  const [pts, setPts] = useState(null);
  const [ready, setReady] = useState(false);
  const [acct, setAcct] = useState(wallet.account());
  const [q, setQ] = useState('');
  const refresh = () => getPlayer(me()).then((p) => {
    setPts(p.joined ? p.points : null);
    setReady(p.positions.some((x) => x.status !== 'open' && !x.collected && x.value > 0));
  }).catch(() => {});
  useEffect(refresh, []);
  useEvent('bet', refresh);
  useEvent('wallet', (a) => { setAcct(a); refresh(); });

  async function search(e) {
    e.preventDefault();
    const t = q.trim().toLowerCase();
    if (!t) return;
    const s = await getState().catch(() => null);
    const page = s && s.pages.find((p) => p.title.toLowerCase().includes(t));
    const claim = s && s.claims.find((c) => c.text.toLowerCase().includes(t));
    setQ('');
    navigate(page ? `/wiki/${page.slug}` : claim ? `/claim/${claim.id}` : '/wiki');
  }

  const nav = [['/projects', 'Projects'], ['/wiki', 'Encyclopedia'], ['/play', 'Daily Bla'], ['/rulings', 'Rulings'], ['/leaderboard', 'Leaderboard'], ['/bets', 'Me']];
  const on = (href) => path.startsWith(href) || (href === '/bets' && path === '/me');
  return html`<header class="top">
    <div class="wrap">
      <a class="brand" href="/" aria-label="BalaBlu home"><${Blu} size=${44}/><b>BalaBlu</b></a>
      <form class="search" role="search" onSubmit=${search}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <label class="sr" for="q">Search claims and pages</label>
        <input id="q" value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="Search claims and pages…" autocomplete="off"/>
      </form>
      <nav class="nav" aria-label="Main">
        ${nav.map(([href, label]) => html`<a href=${href} class=${on(href) ? 'on' : ''}>${label}</a>`)}
        <a class=${'pts' + (ready ? ' alert' : '')} href="/bets" title=${ready ? 'You have winnings to collect.' : 'Your practice points'}>
          <span class="coin" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#152E40" stroke-width="3" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/></svg></span>
          ${pts == null ? `${fmt(START_POINTS)} free pts` : `${fmt(pts)} pts`}</a>
        <a class="btn small dark" href="/bets#wallet">${acct ? `${acct.slice(0, 7)}…${acct.slice(-4)}` : 'Connect Adena'}</a>
      </nav>
    </div>
  </header>`;
}

function Footer() {
  return html`<footer class="foot">
    <div class="wrap">
      <div class="foot-grid">
        <div class="stack" style="gap:10px">
          <a class="brand" href="/" aria-label="BalaBlu home"><${Blu} size=${40}/><b>BalaBlu</b></a>
          <p class="muted" style="margin:0;font-size:14px;line-height:1.6;max-width:330px">The crypto encyclopedia where every fact has odds. Every page, bet and verdict lives in one Gno realm on Gno.land.</p>
          <span class="chip dark" style="align-self:flex-start">GNO.LAND TESTNET · PRACTICE POINTS</span>
        </div>
        <nav aria-label="Explore" class="foot-col"><b>Explore</b>
          <a href="/projects">Projects</a><a href="/wiki">Encyclopedia</a><a href="/upcoming">Upcoming</a><a href="/play">Daily Bla</a><a href="/rulings">Rulings</a><a href="/leaderboard">Leaderboard</a><a href="/propose">Propose a claim</a></nav>
        <nav aria-label="Learn" class="foot-col"><b>Learn</b>
          <a href="/docs">How BalaBlu works</a><a href="/trust">What you trust</a><a href="/docs#api-mcp-and-embed">API, MCP and embed</a><a href=${GNOWEB} target="_blank" rel="noopener">The realm in gnoweb</a><a href="/api/status" target="_blank" rel="noopener">Status (JSON)</a><a href=${FAUCET} target="_blank" rel="noopener">Testnet faucet</a></nav>
        <nav aria-label="Community" class="foot-col"><b>Community</b>
          <a href="https://x.com/balabluapp" target="_blank" rel="noopener">@balabluapp on X</a><a href=${REPO} target="_blank" rel="noopener">GitHub</a><a href=${`${REPO}/blob/main/README.md`} target="_blank" rel="noopener">README</a></nav>
      </div>
      <div class="foot-bottom">
        <span>© 2026 BalaBlu. Open source under the <a href=${`${REPO}/blob/main/LICENSE`} target="_blank" rel="noopener">MIT license</a>.</span>
        <span>Built on Gno.land for the Gnome Tavern hackathon.</span>
        <span>Testnet demo: practice points have no money value.</span>
      </div>
    </div>
  </footer>`;
}

function App() {
  const path = useLocation();
  useEffect(() => { wallet.watch(); }, []);
  const em = path.match(/^\/embed\/(\d+)$/);
  if (em) return html`<${Embed} id=${Number(em[1])}/>`;
  let page = null;
  for (const [re, f] of ROUTES) {
    const m = path.match(re);
    if (m) { page = f(m); break; }
  }
  return html`<a class="skip" href="#main">Skip to content</a><${Header} path=${path}/>
    <main id="main">${page || html`<div class="wrap row" style="padding:60px 0"><${Blu} face="shrug" size=${70}/><div><b style="font-size:24px">Nothing here.</b><p><a href="/">Back home</a></p></div></div>`}</main>
    <${Footer}/>`;
}

mount(App);
