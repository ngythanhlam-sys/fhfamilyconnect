#!/usr/bin/env node
/**
 * FH Family Connect — application server.
 *
 * Zero external dependencies: Node's built-in HTTP server plus the built-in
 * SQLite driver. Start with `npm start` (or `node server.js`) and open
 * http://localhost:3000.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/*
 * Layout tolerance.
 *
 * Normally the server modules live in src/ and the client in public/. Some
 * upload routes (GitHub's web uploader, zip extraction) flatten everything
 * into a single directory, so resolve both shapes instead of crashing.
 */
const SRC = fs.existsSync(path.join(__dirname, 'src', 'db.js')) ? './src' : '.';
const PUBLIC_DIR = fs.existsSync(path.join(__dirname, 'public', 'index.html'))
  ? path.join(__dirname, 'public')
  : __dirname;
/** In a flat layout the server sources sit beside the client — serve only the client. */
const FLAT = PUBLIC_DIR === __dirname;
const CLIENT_FILES = new Set([
  'index.html', 'app.js', 'styles.css',
  'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png',
  // The link-preview card that WhatsApp, iMessage and email clients fetch.
  'notice.png',
]);

const { openDatabase, applySchema } = await import(`${SRC}/db.js`);
const { seed } = await import(`${SRC}/seed.js`);
const { createRouter } = await import(`${SRC}/api.js`);
const { runEngine } = await import(`${SRC}/logic.js`);

const PORT = Number(process.env.PORT) || 3000;

/* ----------------------------------------------------------- database ---- */

const db = openDatabase();
applySchema(db);
if (db.val('SELECT COUNT(*) AS n FROM users') === 0) {
  console.log('Empty database detected — seeding demo data...');
  seed(db);
}
const api = createRouter(db);

/* -------------------------------------------------------- static files --- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

const SHELL_PATH = path.join(PUBLIC_DIR, 'index.html');

/**
 * Open Graph / Twitter card tags for cascade links.
 *
 * A text deep link cannot carry an attachment, so this is how the notice
 * travels with the message: WhatsApp, Telegram, iMessage and email clients all
 * fetch these tags and render an image-and-summary preview card above the text.
 * The card is generated per invitation, so it names the sender.
 */
function ogTagsFor(pathname, origin) {
  const m = pathname.match(/^\/(?:healthhub\/fh-testing|invite)\/([^/]+)$/);
  if (!m) return '';

  let sender = 'A close relative';
  try {
    const row = db.get(
      `SELECT u.full_name FROM invitations i
         JOIN users u ON u.id = i.sender_user_id WHERE i.token = ?`, m[1]);
    if (row?.full_name) sender = row.full_name;
  } catch { /* fall back to the generic wording */ }

  const title = 'You may be at risk of Familial Hypercholesterolaemia';
  const desc = `${sender} has shared important health information with you. `
    + '1 in 2 first-degree relatives carry the same inherited variant. '
    + 'A subsidised blood test takes under 30 minutes. '
    + 'National FH Genetic Testing Programme · HealthHub.';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  return `
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="HealthHub · National FH Genetic Testing Programme">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${esc(origin)}/notice.png">
  <meta property="og:image:secure_url" content="${esc(origin)}/notice.png">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Official notice: 1 in 2 first-degree relatives carry the same FH variant. One subsidised blood test at a polyclinic.">
  <meta property="og:url" content="${esc(origin + pathname)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${esc(origin)}/notice.png">`;
}

function sendShell(res, pathname = '/', origin = '') {
  let html = fs.readFileSync(SHELL_PATH, 'utf8');
  const tags = ogTagsFor(pathname, origin);
  if (tags) html = html.replace('</head>', `${tags}\n</head>`);
  res.writeHead(200, { 'Content-Type': MIME['.html'] });
  res.end(html);
}

function serveStatic(pathname, res, origin = '') {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const safe = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safe);

  // Client-side routes (e.g. /healthhub/fh-testing/:token) fall back to the shell.
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return sendShell(res, pathname, origin);
  }
  // Flat layout: never hand out server sources that happen to sit alongside.
  if (FLAT && !CLIENT_FILES.has(path.basename(filePath))) return sendShell(res, pathname, origin);

  res.writeHead(200, {
    'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
    // The service worker must never be cached, or updates never reach devices.
    'Cache-Control': path.basename(filePath) === 'sw.js' ? 'no-store' : 'no-cache',
  });
  res.end(fs.readFileSync(filePath));
}

/* --------------------------------------------------------------- server -- */

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      // Voice and video notes need more headroom than a JSON form post.
      if (size > 9_000_000) {
        const err = new Error('Payload too large');
        err.status = 413;
        reject(err);
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');

  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    // An oversized body is answered properly rather than by dropping the
    // socket, so the client sees a real error instead of a connection reset.
    let body = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      try {
        body = await readBody(req);
      } catch (err) {
        res.writeHead(err.status || 400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'That upload is too large. Keep recordings under a minute.' }));
        return;
      }
    }
    const ctx = {
      method: req.method,
      pathname: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body,
      token: (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('token') || '',
      // Absolute origin, so cascade links work on localhost and on Render alike.
      // x-forwarded-proto is set by Render's load balancer.
      // PUBLIC_BASE_URL wins when set, so links use your own domain if you have one.
      origin: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '')
        || `${req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')}://${req.headers.host || `localhost:${PORT}`}`,
      json(status, data) {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(data));
      },
    };
    const handled = await api(req, res, ctx);
    if (!handled) ctx.json(404, { error: `No API route for ${req.method} ${url.pathname}` });
    return;
  }

  const origin = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '')
    || `${req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')}://${req.headers.host || `localhost:${PORT}`}`;
  serveStatic(url.pathname, res, origin);
});

/* Reminder engine: the logic statements run on a timer against live rows. */
const ENGINE_INTERVAL_MIN = Number(process.env.FH_ENGINE_MINUTES) || 30;
// setInterval overflows above 2^31-1 ms and would then fire immediately.
const ENGINE_MS = Math.min(ENGINE_INTERVAL_MIN * 60_000, 2_147_483_000);
setInterval(() => {
  try {
    const fired = runEngine(db);
    if (fired.length) console.log(`[engine] ${fired.length} reminder(s) generated`);
  } catch (err) {
    console.error('[engine]', err);
  }
}, ENGINE_MS).unref();

server.listen(PORT, () => {
  console.log(`
  ┌──────────────────────────────────────────────────────────────┐
  │  FH Family Connect                                           │
  │  Digital cascade screening for Singapore's FH programme      │
  └──────────────────────────────────────────────────────────────┘

  Running at   http://localhost:${PORT}
  Database     ${db.file}
  Driver       ${db.driver}
  Layout       ${FLAT ? 'flat (single directory)' : 'src/ + public/'}
  Users        ${db.val('SELECT COUNT(*) AS n FROM users')}
  Invitations  ${db.val('SELECT COUNT(*) AS n FROM invitations')}

  Demo accounts (password: demo1234)
    sarah.tan@demo.sg     Sarah Tan      diagnosed patient
    weiming.lim@demo.sg   Wei Ming Lim   relative, screened positive
    rachel.ng@demo.sg     Dr Rachel Ng   clinician dashboard
`);
});

process.on('SIGINT', () => { db.close(); process.exit(0); });
process.on('SIGTERM', () => { db.close(); process.exit(0); });

export { server, db };
