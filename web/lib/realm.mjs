// Server-side reads of the BalaBlu realm (Render("api/…") over RPC).
export const RPC = process.env.GNO_RPC || 'https://rpc.latest.testnets.gno.land:443';
export const REALM = process.env.BALABLU_REALM || 'gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu/v3';
export const SITE = process.env.SITE_URL || 'https://balabluapp.vercel.app';

export async function realmApi(path) {
  const hex = Buffer.from(`${REALM}:api/${path}`).toString('hex');
  const j = await fetch(`${RPC}/abci_query?path=%22vm/qrender%22&data=0x${hex}`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.json());
  const base = j.result?.response?.ResponseBase;
  if (!base) throw new Error('bad RPC response');
  if (base.Error) throw new Error(base.Log || 'realm error');
  const out = JSON.parse(Buffer.from(base.Data, 'base64').toString('utf8'));
  if (out.error) throw new Error(out.error);
  return out;
}

const STOP = new Set('a an the is are was were be of in on to for and or by with its it has have had than that this will at as from does do did can could there any ever'.split(' '));
// question words -> the words claims use
const SYN = { cap: 'maximum', capped: 'maximum', max: 'maximum', limit: 'maximum', limited: 'maximum', hardcap: 'maximum',
  doxxed: 'identified', anonymous: 'identified', team: 'team', founder: 'team', founders: 'team',
  audited: 'audit', audits: 'audit', hacked: 'exploit', hack: 'exploit', exploited: 'exploit', rug: 'exploit',
  btc: 'bitcoin', eth: 'ethereum', ether: 'ethereum', sol: 'solana', usdt: 'tether', gnot: 'gnoland', gno: 'gno',
  opensource: 'open', minted: 'mint', minting: 'mint', mintable: 'mint', price: 'price', worth: 'price', ', ': '' };
function stem(w) {
  const k = w.match(/^(\d+)k$/);
  if (k) return k[1];
  if (SYN[w]) return SYN[w];
  if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return SYN[w] || w;
}
const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9$]+/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem);

/** Lexical match: claims sharing the most words with the question. */
export function search(state, q, n = 5) {
  const qw = new Set(words(q));
  const pages = new Map(state.pages.map((p) => [p.slug, p.title.toLowerCase()]));
  return state.claims
    .map((c) => {
      const cw = words(c.text + ' ' + (pages.get(c.page) || ''));
      const hits = cw.filter((w) => qw.has(w)).length;
      return { c, score: hits / Math.sqrt(cw.length + 1) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.c);
}

/** The public shape of a claim for the API and MCP. */
export function view(c, state) {
  const page = state.pages.find((p) => p.slug === c.page);
  return {
    id: c.id, claim: c.text, kind: c.kind, page: page ? page.title : null,
    status: c.status, chance_fact: c.status === 'void' ? null : c.status === 'fact' ? 1 : c.status === 'balablu' ? 0 : c.odds_bp / 10000,
    points_bet: c.volume, players: c.traders, sources: c.sources,
    settles: c.settles ? new Date(c.settles * 1000).toISOString() : null, settled_by: c.settle_by || null,
    corrected_by: c.corrected_by || null, url: `${SITE}/claim/${c.id}`,
  };
}
