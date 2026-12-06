// POST /api/admin/login  { idToken }
// The browser signs in with Firebase Auth (email + password) and sends the fresh ID token.
// We verify it server-side and only then issue a signed, expiring admin session cookie.
const {
  verifyFirebaseIdToken, isAdminEmail, getSessionSecret, createSessionValue, sessionCookieHeader,
} = require('../_lib/admin-auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!getSessionSecret()) {
    console.error('ADMIN_SESSION_SECRET is missing or shorter than 32 characters.');
    return res.status(500).json({ success: false, error: 'Admin login is not configured on the server yet.' });
  }

  const { idToken } = req.body || {};
  let claims;
  try {
    claims = await verifyFirebaseIdToken(idToken);
  } catch (err) {
    console.warn('Admin login rejected:', err.message);
    return res.status(401).json({ success: false, error: 'Sign-in could not be verified. Please sign in again.' });
  }

  if (!isAdminEmail(claims.email)) {
    return res.status(403).json({ success: false, error: 'This account does not have admin access.' });
  }

  res.setHeader('Set-Cookie', sessionCookieHeader(createSessionValue(claims.email)));
  return res.status(200).json({ success: true, redirect: '/admin/' });
};
