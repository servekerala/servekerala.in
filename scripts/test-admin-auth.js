// Tests for the admin login gate: Firebase ID token checks, signed session cookie,
// /api/admin/login and the edge middleware.  Run: node scripts/test-admin-auth.js
// Google's certificate endpoint is replaced by a local test key, so no network is needed.
const crypto = require('crypto');
const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { pathToFileURL } = require('url');

process.env.ADMIN_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
delete process.env.VERCEL;

// ---- Fake Google certificate endpoint ----
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'test-kid';
https.get = (url, cb) => {
  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = { 'cache-control': 'public, max-age=3600' };
  process.nextTick(() => {
    cb(res);
    res.emit('data', JSON.stringify({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }));
    res.emit('end');
  });
  return { on() { return this; } };
};

const auth = require('../api/_lib/admin-auth');
const login = require('../api/admin/login');

const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
function makeToken(overrides = {}, { alg = 'RS256', kid = KID, key = privateKey } = {}) {
  const claims = {
    iss: 'https://securetoken.google.com/servekerala2026', aud: 'servekerala2026',
    sub: 'uid123', email: 'servekerala.in@gmail.com', iat: now() - 5, exp: now() + 3600, auth_time: now() - 5,
    ...overrides,
  };
  const head = b64({ alg, kid, typ: 'JWT' });
  const body = b64(claims);
  const sig = alg === 'none' ? '' : crypto.createSign('RSA-SHA256').update(`${head}.${body}`).sign(key).toString('base64url');
  return `${head}.${body}.${sig}`;
}

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failures++; };
const rejects = async (p, msg) => { try { await p; ok(false, msg); } catch { ok(true, msg); } };

function callLogin(body) {
  return new Promise(resolve => {
    const out = { headers: {} };
    const res = {
      setHeader(k, v) { out.headers[k.toLowerCase()] = v; },
      status(c) { out.status = c; return this; },
      json(p) { out.body = p; resolve(out); },
    };
    login({ method: 'POST', body }, res);
  });
}

(async () => {
  // --- ID token verification ---
  ok((await auth.verifyFirebaseIdToken(makeToken())).email === 'servekerala.in@gmail.com', 'valid admin token is accepted');
  await rejects(auth.verifyFirebaseIdToken(makeToken({ aud: 'other-project' })), 'token for another Firebase project is rejected');
  await rejects(auth.verifyFirebaseIdToken(makeToken({ iss: 'https://evil.example' })), 'wrong issuer is rejected');
  await rejects(auth.verifyFirebaseIdToken(makeToken({ exp: now() - 10 })), 'expired token is rejected');
  await rejects(auth.verifyFirebaseIdToken(makeToken({ auth_time: now() - 3600 })), 'old sign-in (over 10 min) is rejected');
  await rejects(auth.verifyFirebaseIdToken(makeToken({}, { alg: 'none' })), 'unsigned token (alg none) is rejected');
  await rejects(auth.verifyFirebaseIdToken(makeToken({}, { kid: 'unknown' })), 'unknown signing key is rejected');
  const otherKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  await rejects(auth.verifyFirebaseIdToken(makeToken({}, { key: otherKey })), 'token signed by an attacker key is rejected');
  const [h, , s] = makeToken().split('.');
  await rejects(auth.verifyFirebaseIdToken(`${h}.${b64({ email: 'servekerala.in@gmail.com', aud: 'servekerala2026' })}.${s}`), 'tampered claims are rejected');
  await rejects(auth.verifyFirebaseIdToken('x'), 'garbage token is rejected');

  // --- Session cookie ---
  const value = auth.createSessionValue('servekerala.in@gmail.com');
  ok(auth.verifySessionValue(value), 'fresh session cookie is valid');
  ok(!auth.verifySessionValue('sk_sec_servekerala_admin_2026'), 'old hard-coded cookie value no longer works');
  const [p1, sig1] = value.split('.');
  const forged = b64({ e: 'servekerala.in@gmail.com', x: now() + 999999 });
  ok(!auth.verifySessionValue(`${forged}.${sig1}`), 'cookie with edited expiry is rejected');
  ok(!auth.verifySessionValue(`${p1}.${sig1.slice(0, -2)}AA`), 'cookie with altered signature is rejected');
  const expiredPayload = b64({ e: 'servekerala.in@gmail.com', x: now() - 1 });
  const expiredSig = crypto.createHmac('sha256', process.env.ADMIN_SESSION_SECRET).update(expiredPayload).digest('base64url');
  ok(!auth.verifySessionValue(`${expiredPayload}.${expiredSig}`), 'expired session is rejected');
  const nonAdminPayload = b64({ e: 'someone@gmail.com', x: now() + 3600 });
  const nonAdminSig = crypto.createHmac('sha256', process.env.ADMIN_SESSION_SECRET).update(nonAdminPayload).digest('base64url');
  ok(!auth.verifySessionValue(`${nonAdminPayload}.${nonAdminSig}`), 'validly signed session for a non-admin is rejected');
  ok(/HttpOnly/.test(auth.sessionCookieHeader(value)) && /SameSite=Strict/.test(auth.sessionCookieHeader(value)), 'cookie is HttpOnly + SameSite=Strict');

  // --- /api/admin/login ---
  let r = await callLogin({ fbAuthSuccess: true, fbToken: 'anything' });
  ok(r.status === 401 && !r.headers['set-cookie'], 'old bypass {fbAuthSuccess:true} is refused');
  r = await callLogin({ username: 'admin', password: 'servekerala2026' });
  ok(r.status === 401 && !r.headers['set-cookie'], 'old default password is refused');
  r = await callLogin({ idToken: makeToken({ email: 'owner@gmail.com' }) });
  ok(r.status === 403 && !r.headers['set-cookie'], 'valid token for a non-admin account gets 403');
  r = await callLogin({ idToken: makeToken() });
  const cookie = (r.headers['set-cookie'] || '').split(';')[0];
  ok(r.status === 200 && auth.verifySessionValue(cookie.split('=')[1]), 'admin token gets a valid session cookie');

  // --- Edge middleware (ESM) ---
  const tmp = path.join(os.tmpdir(), `sk-middleware-${process.pid}.mjs`);
  fs.copyFileSync(path.resolve(__dirname, '../middleware.js'), tmp);
  const { default: middleware } = await import(pathToFileURL(tmp).href);
  const hit = c => middleware(new Request('https://servekerala.in/admin/', { headers: c ? { cookie: c } : {} }));
  ok((await hit(cookie)) === undefined, 'middleware lets a valid admin session through');
  ok((await hit(''))?.status === 302, 'middleware redirects without a cookie');
  ok((await hit('sk_admin_session=sk_sec_servekerala_admin_2026'))?.status === 302, 'middleware redirects the old hard-coded cookie');
  ok((await hit(`sk_admin_session=${forged}.${sig1}`))?.status === 302, 'middleware redirects a forged cookie');
  const realSecret = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
  ok((await hit(cookie))?.status === 302, 'cookie signed with a different secret is rejected');
  delete process.env.ADMIN_SESSION_SECRET;
  ok((await hit(cookie))?.status === 302, 'middleware fails closed when the secret is missing');
  process.env.ADMIN_SESSION_SECRET = realSecret;
  fs.rmSync(tmp, { force: true });

  // --- Production without a secret ---
  delete process.env.ADMIN_SESSION_SECRET;
  process.env.VERCEL = '1';
  r = await callLogin({ idToken: makeToken() });
  ok(r.status === 500 && !r.headers['set-cookie'], 'production login refuses to run without ADMIN_SESSION_SECRET');

  console.log(failures ? `\n${failures} FAILED` : '\nAll admin auth tests passed.');
  process.exit(failures ? 1 : 0);
})();
