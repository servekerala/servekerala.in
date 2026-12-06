// Tests for /api/admin/serp-check with a fake Serper (no network, no credits).
// Run: node scripts/test-serp-check.js
const crypto = require('crypto');
process.env.ADMIN_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
delete process.env.VERCEL;
delete process.env.SERPER_API_KEY;

const auth = require('../api/_lib/admin-auth');
const handler = require('../api/admin/serp-check');

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failures++; };

let serperCalls = [];
let serperReply = { status: 200, body: {} };
global.fetch = async (url, opts) => {
  serperCalls.push({ url, opts });
  if (serperReply.throw) throw new Error('network down');
  return { ok: serperReply.status < 300, status: serperReply.status, json: async () => serperReply.body };
};

const adminCookie = `sk_admin_session=${auth.createSessionValue('servekerala.in@gmail.com')}`;
function call(method, body, cookie = adminCookie) {
  return new Promise(resolve => {
    const out = { headers: {} };
    handler({ method, body, headers: { cookie } }, {
      setHeader(k, v) { out.headers[k] = v; },
      status(c) { out.status = c; return this; },
      json(p) { out.body = p; resolve(out); },
    });
  });
}

(async () => {
  let r = await call('GET', null, '');
  ok(r.status === 401, 'no admin cookie → 401');
  r = await call('POST', { keyword: 'plumber kottayam' }, 'sk_admin_session=forged.value');
  ok(r.status === 401 && serperCalls.length === 0, 'forged cookie → 401 and Serper is never called');

  r = await call('GET');
  ok(r.status === 200 && r.body.configured === false, 'GET reports key not configured');
  r = await call('POST', { keyword: 'plumber kottayam' });
  ok(r.status === 503 && r.body.error === 'SERPER_KEY_MISSING', 'POST without key → 503 with setup hint');

  process.env.SERPER_API_KEY = 'test-secret-key-123';
  r = await call('GET');
  ok(r.body.configured === true && !JSON.stringify(r.body).includes('test-secret-key-123'), 'GET reports configured, never returns the key');

  r = await call('POST', { keyword: 'x' });
  ok(r.status === 400, 'too-short keyword → 400');
  r = await call('POST', { keyword: 'a'.repeat(200) });
  ok(r.status === 400, 'too-long keyword → 400');
  r = await call('DELETE');
  ok(r.status === 405, 'other methods → 405');

  serperCalls = [];
  serperReply = { status: 200, body: { organic: [
    { position: 1, link: 'https://www.justdial.com/Kottayam/Plumbers' },
    { position: 2, link: 'https://evil-servekerala.in.example.com/' },
    { position: 3, link: 'https://www.servekerala.in/kottayam/plumber/' },
    { position: 4, link: 'https://m.sulekha.com/plumbers/kottayam' },
    { position: 5, link: 'not a url' },
  ] } };
  r = await call('POST', { keyword: '  plumber   kottayam ', competitors: ['justdial.com', 'www.sulekha.com', 'indiamart.com', '<script>', 'servekerala.in'] });
  const sent = JSON.parse(serperCalls[0].opts.body);
  ok(serperCalls[0].url === 'https://google.serper.dev/search' && serperCalls[0].opts.headers['X-API-KEY'] === 'test-secret-key-123', 'key is sent to Serper in the header');
  ok(sent.q === 'plumber kottayam' && sent.gl === 'in', 'keyword is normalised and searched in India');
  ok(r.status === 200 && r.body.live === true && r.body.position === 3, 'own position found (www. prefix handled)');
  ok(r.body.url === 'https://www.servekerala.in/kottayam/plumber/', 'ranking URL returned');
  ok(r.body.competitors['justdial.com'] === 1 && r.body.competitors['sulekha.com'] === 4 && r.body.competitors['indiamart.com'] === null, 'competitor positions (subdomain counts, absent → null)');
  ok(!('<script>' in r.body.competitors) && !('servekerala.in' in r.body.competitors), 'junk and own domain are dropped from competitors');
  ok(!JSON.stringify(r.body).includes('test-secret-key-123'), 'response never contains the key');

  serperReply = { status: 200, body: { organic: [{ position: 1, link: 'https://notservekerala.in/' }] } };
  r = await call('POST', { keyword: 'plumber kottayam' });
  ok(r.body.position === null, 'look-alike domain is not counted as ours');

  serperReply = { status: 403, body: {} };
  r = await call('POST', { keyword: 'plumber kottayam' });
  ok(r.status === 502 && r.body.error === 'SERPER_KEY_REJECTED', 'rejected key → clear error');
  serperReply = { status: 429, body: {} };
  r = await call('POST', { keyword: 'plumber kottayam' });
  ok(r.status === 502 && r.body.error === 'SERPER_LIMIT', 'credits/rate limit → clear error');
  serperReply = { throw: true };
  r = await call('POST', { keyword: 'plumber kottayam' });
  ok(r.status === 502 && r.body.error === 'SERPER_UNREACHABLE', 'network failure → clear error');

  console.log(failures ? `\n${failures} FAILED` : '\nAll SERP check tests passed.');
  process.exit(failures ? 1 : 0);
})();
