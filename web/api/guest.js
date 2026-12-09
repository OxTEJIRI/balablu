// Guest play (no wallet): our relayer key signs Guest* calls on the realm.
// The realm only lets this one relayer address act for "guest:<id>" accounts,
// and guests only ever hold practice points.
import '../lib/env.mjs';

const RPC = process.env.GNO_RPC || 'https://rpc.latest.testnets.gno.land:443';
const REALM = process.env.BALABLU_REALM || 'gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu/v3';
const GUEST = /^g[0-9a-f]{16}$/;
const FEE = { gas_wanted: 20_000_000n, gas_fee: '200000ugnot' };
const DEPOSIT = new Map([['ugnot', 2_000_000]]);

let walletP = null;
function relayer() {
  if (!process.env.RELAYER_MNEMONIC) throw new Error('relayer not configured');
  if (!walletP) {
    walletP = (async () => {
      // loaded on first use, so a problem loading the Gno client is reported instead of crashing the function
      const { GnoWallet, GnoJSONRPCProvider } = await import('../lib/gno.bundle.mjs');
      const w = await GnoWallet.fromMnemonic(process.env.RELAYER_MNEMONIC);
      w.connect(await GnoJSONRPCProvider.create(RPC));
      return w;
    })();
    walletP.catch(() => (walletP = null));
  }
  return walletP;
}

// one transaction at a time per instance: the relayer's account sequence must not race
let queue = Promise.resolve();
const serial = (f) => (queue = queue.then(f, f));

const recent = new Map(); // guest -> recent timestamps (per serverless instance)

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const { guest, action } = b;
  if (!GUEST.test(guest || '')) return res.status(400).json({ ok: false, error: 'bad guest id' });

  const now = Date.now();
  const hits = (recent.get(guest) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 15) return res.status(429).json({ ok: false, error: 'Whoa, slow down a little.' });
  hits.push(now);
  recent.set(guest, hits);

  const claim = Number(b.claim);
  const int = (v, max) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= max;
  const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
  const url = (v) => typeof v === 'string' && /^https:\/\/[^\s"<>]{3,290}$/.test(v);
  const okClaim = int(claim, 1e6);
  const corr = typeof b.correction === 'string' ? b.correction : '';
  let func;
  let args;
  if (action === 'join') { func = 'GuestJoin'; args = [guest]; }
  else if (action === 'daily') { func = 'GuestDaily'; args = [guest]; }
  else if (action === 'bet' && okClaim && typeof b.fact === 'boolean' && int(b.points, 500)) { func = 'GuestBet'; args = [guest, String(claim), String(b.fact), String(b.points)]; }
  else if (action === 'sell' && okClaim && typeof b.fact === 'boolean' && int(b.shares, 1e9)) { func = 'GuestSell'; args = [guest, String(claim), String(b.fact), String(b.shares)]; }
  else if (action === 'collect' && okClaim) { func = 'GuestCollect'; args = [guest, String(claim)]; }
  else if (action === 'challenge' && okClaim && typeof b.fact === 'boolean' && url(b.url) && text(b.quote, 10, 400) && corr.length <= 200) { func = 'GuestChallenge'; args = [guest, String(claim), String(b.fact), b.url, b.quote.trim(), corr.trim()]; }
  else if (action === 'object' && okClaim && url(b.url) && text(b.quote, 10, 400) && corr.length <= 200) { func = 'GuestObject'; args = [guest, String(claim), b.url, b.quote.trim(), corr.trim()]; }
  else if (action === 'finalize' && okClaim) { func = 'Finalize'; args = [String(claim)]; } // anyone may finalize; the relayer pays the fee
  else return res.status(400).json({ ok: false, error: 'bad request' });

  try {
    const w = await relayer();
    const { TransactionEndpoint } = await import('../lib/gno.bundle.mjs');
    const r = await serial(() => w.callMethod(REALM, func, args, TransactionEndpoint.BROADCAST_TX_COMMIT, undefined, DEPOSIT, FEE));
    return res.status(200).json({ ok: true, tx: r.hash, height: r.height });
  } catch (e) {
    const msg = String(e?.log || e?.message || e).replace(/\s+/g, ' ').slice(0, 300);
    return res.status(400).json({ ok: false, error: msg });
  }
}
