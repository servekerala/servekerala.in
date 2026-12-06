const { clearSessionCookieHeader } = require('../_lib/admin-auth');

module.exports = async (req, res) => {
  res.setHeader('Set-Cookie', clearSessionCookieHeader());
  if (req.method === 'GET') {
    res.writeHead(302, { Location: '/admin/login/' });
    return res.end();
  }
  return res.status(200).json({ success: true, redirect: '/admin/login/' });
};
