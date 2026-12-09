// Quick health check: is the realm reachable, and how big is it?
const RPC = process.env.GNO_RPC || 'https://rpc.latest.testnets.gno.land:443';
const REALM = process.env.BALABLU_REALM || 'gno.land/r/g1986zaacwjeje2va73m4qcscsn4tzf37czfnlrj/balablu/v3';

export default async function handler(req, res) {
  const hex = Buffer.from(`${REALM}:api/state`).toString('hex');
  try {
    const j = await fetch(`${RPC}/abci_query?path=%22vm/qrender%22&data=0x${hex}`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.json());
    const base = j.result.response.ResponseBase;
    if (base.Error) throw new Error(base.Log || 'realm error');
    const s = JSON.parse(Buffer.from(base.Data, 'base64').toString('utf8'));
    res.setHeader('cache-control', 's-maxage=20');
    return res.status(200).json({ ok: true, node: process.version, realm: REALM, rpc: RPC, height: s.height, claims: s.claims.length, pages: s.pages.length, players: s.players, council: s.council, guest_play: Boolean(s.relayer) && Boolean(process.env.RELAYER_MNEMONIC) });
  } catch (e) {
    return res.status(503).json({ ok: false, realm: REALM, error: String(e.message || e) });
  }
}
