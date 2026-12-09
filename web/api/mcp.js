// A minimal MCP server (Streamable HTTP, stateless JSON-RPC) so AI agents can
// ask BalaBlu how sure to be before they act on a claim.
//   claude mcp add --transport http balablu https://balabluapp.vercel.app/api/mcp
import { realmApi, search, view, REALM } from '../lib/realm.mjs';

const TOOLS = [
  { name: 'check_claim', description: 'Find BalaBlu claims matching a statement and return the crowd\'s chance that each is true, with status and sources count. Use before acting on a crypto fact.',
    inputSchema: { type: 'object', properties: { statement: { type: 'string', description: 'The statement to check' } }, required: ['statement'] } },
  { name: 'get_claim', description: 'Get one BalaBlu claim by id.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] } },
  { name: 'project_checklist', description: 'Get a crypto project\'s due-diligence checklist (audit, public team, capped supply, no admin mint, no recent exploit, open source) with the crowd\'s odds for each.',
    inputSchema: { type: 'object', properties: { project: { type: 'string', description: 'Project slug, e.g. bitcoin, ethereum, tether' } }, required: ['project'] } },
];

async function call(name, args) {
  const state = await realmApi('state');
  if (name === 'check_claim') return { results: search(state, String(args.statement || '')).map((c) => view(c, state)) };
  if (name === 'get_claim') {
    const c = state.claims.find((x) => x.id === Number(args.id));
    if (!c) throw new Error('no such claim');
    return view(c, state);
  }
  if (name === 'project_checklist') {
    const p = state.pages.find((x) => x.slug === String(args.project).toLowerCase());
    if (!p) throw new Error('no such project; projects: ' + state.pages.filter((x) => x.kind === 'project').map((x) => x.slug).join(', '));
    return { project: p.title, checklist_score: p.checklist ? p.checklist.score_bp / 10000 : null, items: state.claims.filter((c) => c.page === p.slug && c.kind === 'check').map((c) => view(c, state)) };
  }
  throw new Error('unknown tool');
}

export default async function handler(req, res) {
  res.setHeader('access-control-allow-origin', '*');
  if (req.method === 'GET') return res.status(200).json({ name: 'balablu', realm: REALM, transport: 'streamable-http (POST JSON-RPC)', tools: TOOLS.map((t) => t.name) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST JSON-RPC' });
  const msg = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const reply = (result) => res.status(200).json({ jsonrpc: '2.0', id: msg.id ?? null, result });
  const fail = (code, message) => res.status(200).json({ jsonrpc: '2.0', id: msg.id ?? null, error: { code, message } });
  if (msg.id === undefined) return res.status(202).end(); // notification
  switch (msg.method) {
    case 'initialize':
      return reply({ protocolVersion: msg.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'balablu', version: '1.0.0' }, instructions: 'BalaBlu prices crypto facts. chance_fact is the crowd\'s price from practice-point markets, not a guarantee.' });
    case 'tools/list':
      return reply({ tools: TOOLS });
    case 'tools/call':
      try {
        const out = await call(msg.params?.name, msg.params?.arguments || {});
        return reply({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out });
      } catch (e) {
        return reply({ content: [{ type: 'text', text: String(e.message || e) }], isError: true });
      }
    case 'ping':
      return reply({});
    default:
      return fail(-32601, 'method not found');
  }
}
