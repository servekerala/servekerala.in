// ==========================================================
// SERVEKERALA.IN – EDGE MIDDLEWARE (SERVER-LEVEL SECURITY)
// ==========================================================
// The admin session cookie is issued by /api/admin/login (see api/_lib/admin-auth.js) as
// "<base64url(JSON {e: email, x: expiry})>.<base64url(HMAC-SHA256)>" keyed by ADMIN_SESSION_SECRET.

const SESSION_COOKIE = 'sk_admin_session';

function b64urlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function isValidAdminSession(cookieHeader) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) return false;
  const match = (cookieHeader || '').split(';').map(c => c.trim()).find(c => c.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return false;
  const [payload, sig] = match.slice(SESSION_COOKIE.length + 1).split('.');
  if (!payload || !sig) return false;
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('HMAC', key, b64urlToBytes(sig), enc.encode(payload));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(b64urlToBytes(payload)));
    const admins = (process.env.ADMIN_EMAILS || 'servekerala.in@gmail.com').split(',').map(s => s.trim().toLowerCase());
    return data.x > Math.floor(Date.now() / 1000) && admins.includes(String(data.e).toLowerCase());
  } catch {
    return false;
  }
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // 1. Vanity URL for /submit-event/
  if (pathname === '/submit-event' || pathname === '/submit-event/') {
    return Response.redirect(new URL('/events/submit/', request.url), 302);
  }

  // 2. Admin Route Protection
  if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin/index.html') {
    if (!(await isValidAdminSession(request.headers.get('cookie')))) {
      return Response.redirect(new URL('/admin/login/', request.url), 302);
    }
  }
}

export const config = {
  matcher: ['/admin', '/admin/', '/admin/index.html', '/submit-event', '/submit-event/']
};
