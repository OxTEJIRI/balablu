// Public odds API.
//   GET /api/v1/odds?q=does bitcoin have a supply cap   best-matching claims
//   GET /api/v1/odds?id=12                              one claim
//   GET /api/v1/odds?project=bitcoin                    a project's checklist
import { realmApi, search, view, REALM } from '../../lib/realm.mjs';

export default async function handler(req, res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('cache-control', 's-maxage=15, stale-while-revalidate=60');
  const { q, id, project } = req.query || {};
  try {
    const state = await realmApi('state');
    if (id) {
      const c = state.claims.find((x) => x.id === Number(id));
      if (!c) return res.status(404).json({ error: 'no such claim' });
      return res.status(200).json({ realm: REALM, result: view(c, state) });
    }
    if (project) {
      const p = state.pages.find((x) => x.slug === String(project));
      if (!p) return res.status(404).json({ error: 'no such project' });
      const items = state.claims.filter((c) => c.page === p.slug && c.kind === 'check').map((c) => view(c, state));
      return res.status(200).json({ realm: REALM, project: p.title, category: p.category, checklist_score: p.checklist ? p.checklist.score_bp / 10000 : null, items });
    }
    if (!q || String(q).length < 3) return res.status(400).json({ error: 'pass ?q=your question, ?id=claim or ?project=slug' });
    return res.status(200).json({ realm: REALM, query: q, results: search(state, String(q)).map((c) => view(c, state)), note: 'chance_fact is the crowd\'s price, not a guarantee.' });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
