// api/_lib/admin-auth.js
// Server-side admin authentication helpers (Node runtime: Vercel functions + local dev server).
// Files under api/_lib are not exposed as API routes by Vercel.
//
// 1. verifyFirebaseIdToken(): checks a Firebase Auth ID token's RS256 signature against Google's
//    public certificates and validates its claims, with no extra dependencies.
// 2. Signed admin session cookie: "<base64url(JSON {e: email, x: expiry})>.<base64url(HMAC-SHA256)>",
//    keyed by ADMIN_SESSION_SECRET. middleware.js verifies the same format at the edge.
const crypto = require('crypto');
const https = require('https');

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'servekerala2026';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || 'servekerala.in@gmail.com')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const CERT_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SESSION_COOKIE = 'sk_admin_session';
const SESSION_TTL_SECONDS = 12 * 60 * 60;   // admin must sign in again after 12 hours
const MAX_SIGN_IN_AGE_SECONDS = 10 * 60;    // the Firebase sign-in must have just happened
const CLOCK_SKEW_SECONDS = 60;

const b64urlEncode = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlDecode = str => Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

// ---------- Firebase ID token verification ----------
let certCache = { certs: null, expiresAt: 0 };

function fetchCerts() {
  return new Promise((resolve, reject) => {
    https.get(CERT_URL, res => {
      let body = '';
      res.on('data', c => { body += c; });
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`Certificate fetch failed (${res.statusCode})`));
        try {
          const maxAge = Number((/max-age=(\d+)/.exec(res.headers['cache-control'] || '') || [])[1]) || 3600;
          certCache = { certs: JSON.parse(body), expiresAt: Date.now() + maxAge * 1000 };
          resolve(certCache.certs);
        } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function getCert(kid) {
  if (!certCache.certs || Date.now() > certCache.expiresAt) await fetchCerts();
  if (!certCache.certs[kid]) await fetchCerts(); // Google may have rotated keys
  return certCache.certs[kid];
}

async function verifyFirebaseIdToken(token) {
  if (typeof token !== 'string' || token.length > 4096) throw new Error('Missing token');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const header = JSON.parse(b64urlDecode(parts[0]).toString('utf8'));
  const payload = JSON.parse(b64urlDecode(parts[1]).toString('utf8'));
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Unexpected token algorithm');

  const cert = await getCert(header.kid);
  if (!cert) throw new Error('Unknown signing key');
  const validSignature = crypto.createVerify('RSA-SHA256')
    .update(`${parts[0]}.${parts[1]}`)
    .verify(cert, b64urlDecode(parts[2]));
  if (!validSignature) throw new Error('Bad signature');

  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== PROJECT_ID) throw new Error('Wrong audience');
  if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) throw new Error('Wrong issuer');
  if (!(payload.exp > now)) throw new Error('Token expired');
  if (!(payload.iat <= now + CLOCK_SKEW_SECONDS)) throw new Error('Token issued in the future');
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) throw new Error('Bad subject');
  if (!(payload.auth_time <= now + CLOCK_SKEW_SECONDS)) throw new Error('Bad auth_time');
  if (now - payload.auth_time > MAX_SIGN_IN_AGE_SECONDS) throw new Error('Sign-in is too old');
  return payload;
}

const isAdminEmail = email => typeof email === 'string' && ADMIN_EMAILS.includes(email.toLowerCase());

// ---------- Signed session cookie ----------
let devSecret = null;
/** The HMAC secret. In production it must come from ADMIN_SESSION_SECRET; locally a random one is used. */
function getSessionSecret() {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.VERCEL) return null; // never fall back to a guessable secret in production
  devSecret = devSecret || crypto.randomBytes(32).toString('hex');
  return devSecret;
}

function sign(payloadB64, secret) {
  return b64urlEncode(crypto.createHmac('sha256', secret).update(payloadB64).digest());
}

function createSessionValue(email) {
  const secret = getSessionSecret();
  if (!secret) throw new Error('ADMIN_SESSION_SECRET is not set');
  const payload = b64urlEncode(JSON.stringify({ e: email.toLowerCase(), x: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }));
  return `${payload}.${sign(payload, secret)}`;
}

function verifySessionValue(value) {
  const secret = getSessionSecret();
  if (!secret || typeof value !== 'string') return false;
  const [payload, sig] = value.split('.');
  if (!payload || !sig) return false;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  try {
    const data = JSON.parse(b64urlDecode(payload).toString('utf8'));
    return data.x > Math.floor(Date.now() / 1000) && isAdminEmail(data.e);
  } catch { return false; }
}

const secureFlag = () => (process.env.VERCEL ? '; Secure' : '');
const sessionCookieHeader = value =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secureFlag()}`;
const clearSessionCookieHeader = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureFlag()}`;

function readSessionCookie(cookieHeader) {
  const match = String(cookieHeader || '').split(';').map(c => c.trim()).find(c => c.startsWith(`${SESSION_COOKIE}=`));
  return match ? match.slice(SESSION_COOKIE.length + 1) : '';
}

module.exports = {
  verifyFirebaseIdToken, isAdminEmail, getSessionSecret,
  createSessionValue, verifySessionValue, sessionCookieHeader, clearSessionCookieHeader, readSessionCookie,
};
