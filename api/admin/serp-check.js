// /api/admin/serp-check  (admin only)
//   GET                                  -> { configured }  whether SERPER_API_KEY is set in Vercel
//   POST { keyword, competitors[] }      -> live Google India position of servekerala.in and competitors
// The Serper key lives only in the SERPER_API_KEY environment variable; it never reaches the browser.
const { readSessionCookie, verifySessionValue } = require('../_lib/admin-auth');

const OWN_DOMAIN = 'servekerala.in';
const DOMAIN_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const RESULTS_TO_SCAN = 100;

const serperKey = () => String(process.env.SERPER_API_KEY || '').trim();

function hostMatches(link, domain) {
  try {
    const host = new URL(link).hostname.toLowerCase().replace(/^www\./, '');
    return host === domain || host.endsWith(`.${domain}`);
  } catch {
    return false;
  }
}

module.exports = async (req, res) => {
  if (!verifySessionValue(readSessionCookie(req.headers && req.headers.cookie))) {
    return res.status(401).json({ success: false, error: 'NOT_ADMIN', message: 'Admin session expired. Please log in again.' });
  }

  if (req.method === 'GET') return res.status(200).json({ configured: !!serperKey() });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const key = serperKey();
  if (!key) {
    return res.status(503).json({
      success: false, error: 'SERPER_KEY_MISSING',
      message: 'Add SERPER_API_KEY in Vercel → Settings → Environment Variables, then redeploy.',
    });
  }

  const body = req.body || {};
  const keyword = typeof body.keyword === 'string' ? body.keyword.trim().replace(/\s+/g, ' ') : '';
  if (keyword.length < 2 || keyword.length > 120) {
    return res.status(400).json({ success: false, error: 'BAD_KEYWORD', message: 'Keyword must be 2–120 characters.' });
  }
  const competitors = (Array.isArray(body.competitors) ? body.competitors : [])
    .map(d => String(d || '').trim().toLowerCase().replace(/^www\./, ''))
    .filter(d => d.length <= 60 && DOMAIN_RE.test(d) && d !== OWN_DOMAIN)
    .slice(0, 8);

  let data;
  try {
    const r = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: keyword, gl: 'in', hl: 'en', num: RESULTS_TO_SCAN }),
      signal: AbortSignal.timeout(15000),
    });
    if (r.status === 401 || r.status === 403) {
      return res.status(502).json({ success: false, error: 'SERPER_KEY_REJECTED', message: 'Serper rejected the API key. Check SERPER_API_KEY in Vercel.' });
    }
    if (r.status === 429) {
      return res.status(502).json({ success: false, error: 'SERPER_LIMIT', message: 'Serper rate limit or credit limit reached.' });
    }
    if (!r.ok) {
      return res.status(502).json({ success: false, error: 'SERPER_ERROR', message: `Serper returned HTTP ${r.status}.` });
    }
    data = await r.json();
  } catch (err) {
    console.error('Serper request failed:', err.message);
    return res.status(502).json({ success: false, error: 'SERPER_UNREACHABLE', message: 'Could not reach Serper. Try again shortly.' });
  }

  const organic = Array.isArray(data.organic) ? data.organic : [];
  const findHit = domain => organic.find(o => o && typeof o.link === 'string' && hostMatches(o.link, domain));
  const positionOf = domain => {
    const hit = findHit(domain);
    return hit ? (Number(hit.position) || organic.indexOf(hit) + 1) : null;
  };

  const own = findHit(OWN_DOMAIN);
  return res.status(200).json({
    success: true,
    live: true,
    keyword,
    totalScanned: organic.length,
    position: positionOf(OWN_DOMAIN),
    url: own ? own.link : null,
    competitors: Object.fromEntries(competitors.map(d => [d, positionOf(d)])),
    checkedAt: new Date().toISOString(),
  });
};
