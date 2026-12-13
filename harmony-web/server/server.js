const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const cfg = require('./config');
const dbmod = require('./db');
const auth = require('./auth');
const data = require('./data');
const { seed } = require('./seed');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8' };

function createApp(db) {
  const send = (res, status, body, headers = {}) => {
    const isBuf = Buffer.isBuffer(body), payload = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': isBuf || typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
    res.end(payload);
  };
  const readJson = (req) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 14e6) { reject(new data.HttpError(413, 'That file is too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new data.HttpError(400, 'Bad request.')); } });
    req.on('error', reject);
  });
  const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c[0]).map(([k, ...v]) => [k, v.join('=')]));
  const cookie = (req, sid, maxAge) => `sid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${cfg.COOKIE_SECURE || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;

  async function currentUser(req) {
    const s = auth.getSession(cookies(req).sid);
    if (!s) return null;
    const u = (await db.all('SELECT u.user_id,u.username,u.role,u.member_id,m.status FROM users u JOIN members m ON m.member_id=u.member_id WHERE u.user_id=?', [s.user_id]))[0];
    return u && u.status === 'active' ? u : null;
  }
  const pub = (u) => ({ user_id: u.user_id, username: u.username, role: u.role, member_id: u.member_id });

  async function api(req, res, url) {
    const route = req.method + ' ' + url.pathname;
    if (route === 'POST /api/login') {
      const b = await readJson(req), name = String(b.username || '').trim(), key = name.toLowerCase() + '|' + req.socket.remoteAddress;
      if (auth.tooMany(key)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes and try again.' });
      const u = (await db.all('SELECT u.*,m.status FROM users u JOIN members m ON m.member_id=u.member_id WHERE u.username=?', [name]))[0];
      if (!u || !auth.checkPassword(String(b.password || ''), u.password_hash)) { auth.noteFail(key); return send(res, 401, { error: 'Invalid username or password.' }); }
      if (u.status !== 'active') return send(res, 403, { error: 'This account is inactive. Please contact an admin.' });
      auth.clearFails(key);
      return send(res, 200, { user: pub(u) }, { 'Set-Cookie': cookie(req, auth.newSession(u.user_id), 43200) });
    }
    if (route === 'POST /api/logout') { auth.endSession(cookies(req).sid); return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, '', 0) }); }
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'Please log in.' });
    if (route === 'GET /api/me') return send(res, 200, { user: pub(user) });
    if (route === 'GET /api/snapshot') return send(res, 200, await data.snapshot(db, user));
    if (route === 'GET /api/category-stats') { if (user.role !== 'admin') return send(res, 403, { error: 'You are not allowed to do that.' }); return send(res, 200, await data.categoryStats(db)); }
    if (route === 'POST /api/write') { const b = await readJson(req); return send(res, 200, await data.write(db, user, b.op, b.params)); }
    const f = url.pathname.match(/^\/api\/file\/(\d+)$/);
    if (req.method === 'GET' && f) {
      const id = +f[1];
      if (!(await data.canReadFile(db, user, id))) return send(res, 403, { error: 'Not allowed.' });
      const row = (await db.all('SELECT name,data FROM files WHERE file_id=?', [id]))[0];
      const m = row && row.data.match(/^data:([^;,]+);base64,(.*)$/s);
      if (!m) return send(res, 404, { error: 'File not found.' });
      return send(res, 200, Buffer.from(m[2], 'base64'), { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=86400' });
    }
    return send(res, 404, { error: 'Not found.' });
  }

  function serveStatic(req, res, url) {
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.resolve(ROOT, '.' + p), rel = path.relative(ROOT, file);
    if (rel.startsWith('..') || path.isAbsolute(rel) || /^(server|node_modules)([\\/]|$)/.test(rel) || rel.split(path.sep).some((s) => s.startsWith('.'))) return send(res, 404, 'Not found');
    fs.readFile(file, (err, buf) => {
      if (err) return send(res, 404, 'Not found');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : buf);
    });
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
      return serveStatic(req, res, url);
    } catch (e) {
      if (e instanceof data.HttpError) return send(res, e.status, { error: e.message });
      if (e && (e.code === 'ER_DUP_ENTRY' || /UNIQUE constraint/.test(e.message || ''))) return send(res, 409, { error: 'That already exists.' });
      console.error(e);
      return send(res, 500, { error: 'Something went wrong on the server.' });
    }
  });
}

async function main() {
  let db;
  try { db = await dbmod.open(cfg); }
  catch (e) {
    console.error('\nCould not connect to the database:\n  ' + (e.message || e));
    console.error('\nCheck that MySQL is running and that server/.env has the right DB_USER and DB_PASSWORD (see .env.example).');
    process.exit(1);
  }
  await seed(db);
  const server = createApp(db);
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE'
      ? `\nPort ${cfg.PORT} is already in use. Close the other Harmony window (or change PORT in server/.env) and try again.`
      : '\nServer error: ' + (e.message || e));
    process.exit(1);
  });
  server.listen(cfg.PORT, cfg.HOST, () => {
    console.log(`\nHarmony Chapter is running (${db.kind}${db.kind === 'mysql' ? ', database "' + cfg.DB_NAME + '"' : ''}).`);
    console.log(`  On this computer:  http://localhost:${cfg.PORT}`);
    Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).forEach((i) => console.log(`  On the same WiFi:  http://${i.address}:${cfg.PORT}`));
  });
}
if (require.main === module) main();
module.exports = { createApp };
