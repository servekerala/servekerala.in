const http = require('http');
const fs = require('fs');
const path = require('path');

// Load local secrets from the ignored .env.local file for local development.
const envPath = path.resolve(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !Object.prototype.hasOwnProperty.call(process.env, match[1])) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  });
}

const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(__dirname, '..');
const adminAuth = require('../api/_lib/admin-auth');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

function parseCookies(req) {
  const list = {};
  const rc = req.headers.cookie;
  if (rc) {
    rc.split(';').forEach(cookie => {
      const parts = cookie.split('=');
      list[parts.shift().trim()] = decodeURI(parts.join('='));
    });
  }
  return list;
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  let reqPath = parsedUrl.pathname;

  // 1. Auto Mithram 301 Redirects
  if (reqPath.startsWith('/auto-mithram') || reqPath.startsWith('/join-auto-mithram') || reqPath.startsWith('/auto/')) {
    let dest = 'https://www.automithram.com/';
    if (reqPath.startsWith('/join-auto-mithram')) dest = 'https://www.automithram.com/join/';
    else if (reqPath.startsWith('/auto/')) dest = 'https://www.automithram.com' + reqPath;
    res.writeHead(301, { 'Location': dest });
    res.end();
    return;
  }

  let pathname = decodeURIComponent(parsedUrl.pathname);

  // Cloudinary owner-image upload signature API (same handler as the deployed Vercel function).
  if (pathname === '/api/cloudinary-signature' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 16 * 1024) req.destroy();
    });
    req.on('end', async () => {
      try {
        req.body = JSON.parse(body || '{}');
        const handler = require('../api/cloudinary-signature');
        const response = {
          status(code) { res.statusCode = code; return this; },
          json(payload) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(payload));
          }
        };
        await handler(req, response);
      } catch (error) {
        res.writeHead(400, {'Content-Type': 'application/json; charset=utf-8'});
        res.end(JSON.stringify({error: 'Malformed request.'}));
      }
    });
    return;
  }

  // Live Google SERP Checker API Endpoint
  if (pathname === '/api/admin/serp-check' || pathname === '/api/admin/serp-check/') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 64 * 1024) req.destroy();
    });
    req.on('end', async () => {
      try {
        req.body = JSON.parse(body || '{}');
        const handler = require('../api/admin/serp-check');
        const response = {
          setHeader(k, v) { res.setHeader(k, v); },
          status(code) { res.statusCode = code; return this; },
          json(payload) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(payload));
          }
        };
        await handler(req, response);
      } catch (error) {
        res.writeHead(500, {'Content-Type': 'application/json; charset=utf-8'});
        res.end(JSON.stringify({ error: error.message || 'Server error.' }));
      }
    });
    return;
  }

  // 2. Server-Level Authentication API Endpoints (same handlers as the deployed Vercel functions)
  if (req.method === 'POST' && (pathname === '/api/admin/login' || pathname === '/api/admin/login/')) {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 16 * 1024) req.destroy();
    });
    req.on('end', async () => {
      const response = {
        status(code) { res.statusCode = code; return this; },
        setHeader(name, value) { res.setHeader(name, value); },
        json(payload) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(payload));
        }
      };
      try {
        req.body = JSON.parse(body || '{}');
      } catch {
        return response.status(400).json({ success: false, error: 'Malformed JSON.' });
      }
      try {
        await require('../api/admin/login')(req, response);
      } catch (err) {
        console.error('Admin login error:', err);
        response.status(500).json({ success: false, error: 'Server error.' });
      }
    });
    return;
  }

  if (pathname === '/api/admin/logout' || pathname === '/admin/logout' || pathname === '/admin/logout/') {
    res.writeHead(302, {
      'Location': '/admin/login/',
      'Set-Cookie': adminAuth.clearSessionCookieHeader()
    });
    res.end();
    return;
  }

  // 3. Server-Level Protection for /admin
  if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin/index.html') {
    const isAuthenticated = adminAuth.verifySessionValue(adminAuth.readSessionCookie(req.headers.cookie));

    if (!isAuthenticated) {
      res.writeHead(302, { 'Location': '/admin/login/' });
      res.end();
      return;
    } else {
      pathname = '/admin/index.html';
    }
  }

  // 4. Rewrites matching vercel.json
  if (pathname === '/submit-event' || pathname === '/submit-event/') {
    pathname = '/events/submit.html';
  } else if (pathname.startsWith('/biz/') && pathname !== '/biz/' && pathname !== '/biz/index.html') {
    const cleanP = pathname.replace(/\/$/, '');
    if (!fs.existsSync(path.join(ROOT, cleanP, 'index.html'))) {
      pathname = '/listing/index.html';
    }
  } else if (pathname.startsWith('/listing/') && pathname !== '/listing/' && pathname !== '/listing/index.html') {
    const cleanP = pathname.replace(/\/$/, '');
    if (!fs.existsSync(path.join(ROOT, cleanP, 'index.html'))) {
      pathname = '/listing/index.html';
    }
  } else if (pathname.startsWith('/business/') && pathname !== '/business/' && pathname !== '/business/index.html') {
    pathname = '/business/index.html';
  } else if (pathname === '/events/submit' || pathname === '/events/submit/' || pathname === '/events/submit/index.html') {
    pathname = '/events/submit.html';
  } else if (pathname.startsWith('/events/') && pathname !== '/events/' && pathname !== '/events/index.html' && pathname !== '/events/submit.html' && pathname !== '/events/detail.html') {
    pathname = '/events/detail.html';
  }

  let filePath = path.join(ROOT, pathname);

  // Check if target is a directory or needs index.html
  fs.stat(filePath, (err, stats) => {
    if (!err && stats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    } else if (err && !path.extname(filePath)) {
      if (fs.existsSync(filePath + '.html')) {
        filePath = filePath + '.html';
      } else if (fs.existsSync(path.join(filePath, 'index.html'))) {
        filePath = path.join(filePath, 'index.html');
      }
    }

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<h1>404 Not Found</h1><p>The requested path <code>${pathname}</code> was not found.</p><p><a href="/">Go to Home</a></p>`);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*'
      });
      res.end(content);
    });
  });
});

let currentPort = Number(PORT);

function startServer(port) {
  server.listen(port, () => {
    console.log(`\n=================================================`);
    console.log(`🚀 ServeKerala Local Server Running!`);
    console.log(`👉 Home:          http://localhost:${port}/`);
    console.log(`👉 Services:      http://localhost:${port}/services/`);
    console.log(`👉 Admin:         http://localhost:${port}/admin/`);
    console.log(`👉 Dashboard:     http://localhost:${port}/dashboard/`);
    console.log(`=================================================\n`);
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    currentPort += 1;
    console.warn(`⚠️ Port ${currentPort - 1} in use, trying http://localhost:${currentPort}/ ...`);
    setTimeout(() => {
      startServer(currentPort);
    }, 200);
  } else {
    console.error('Server error:', err);
  }
});

startServer(currentPort);
