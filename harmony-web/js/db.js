const SCHEMA = `
CREATE TABLE IF NOT EXISTS members (
  member_id INTEGER PRIMARY KEY AUTOINCREMENT, member_code TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL, last_name TEXT NOT NULL, position TEXT NOT NULL DEFAULT 'Member',
  contact_number TEXT, date_joined TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  qr_code TEXT NOT NULL UNIQUE, batch TEXT, nickname TEXT, transferred_from TEXT);
CREATE TABLE IF NOT EXISTS users (
  user_id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  member_id INTEGER NOT NULL UNIQUE REFERENCES members(member_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'Meeting' CHECK (event_type IN ('Meeting','Event','Community Service')),
  event_date TEXT NOT NULL, venue TEXT, description TEXT, contribution_amount REAL NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS files (file_id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, data TEXT NOT NULL, owner_user_id INTEGER);
CREATE TABLE IF NOT EXISTS event_posts (
  post_id INTEGER PRIMARY KEY AUTOINCREMENT, event_id INTEGER REFERENCES events(event_id) ON DELETE SET NULL,
  post_type TEXT NOT NULL DEFAULT 'Event' CHECK (post_type IN ('Meeting','Event','Community Service')),
  title TEXT, caption TEXT NOT NULL, post_date TEXT NOT NULL,
  posted_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS post_photos (
  photo_id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL REFERENCES event_posts(post_id) ON DELETE CASCADE,
  file_path TEXT NOT NULL, upload_date TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contributions (
  contribution_id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  amount REAL NOT NULL CHECK (amount > 0), date_received TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash','GCash')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','received')), remarks TEXT);
CREATE TABLE IF NOT EXISTS payment_proofs (
  proof_id INTEGER PRIMARY KEY AUTOINCREMENT,
  contribution_id INTEGER NOT NULL REFERENCES contributions(contribution_id) ON DELETE CASCADE,
  gcash_reference_no TEXT, file_path TEXT, upload_date TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS expense_categories (
  category_id INTEGER PRIMARY KEY AUTOINCREMENT, category_name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS expenses (
  expense_id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES expense_categories(category_id) ON DELETE SET NULL,
  store_name TEXT, item_description TEXT, amount REAL NOT NULL CHECK (amount > 0),
  expense_date TEXT NOT NULL, purpose TEXT);
CREATE TABLE IF NOT EXISTS receipts (
  receipt_id INTEGER PRIMARY KEY AUTOINCREMENT,
  expense_id INTEGER NOT NULL REFERENCES expenses(expense_id) ON DELETE CASCADE,
  file_name TEXT, file_path TEXT NOT NULL, extracted_text TEXT, upload_date TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attendance (
  attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present','absent','excused')), time_in TEXT,
  scanned_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL, UNIQUE (member_id, event_id));
CREATE TABLE IF NOT EXISTS excuse_letters (
  excuse_id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(member_id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  reason TEXT NOT NULL, file_path TEXT, date_submitted TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  reviewed_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS settings (setting_key TEXT PRIMARY KEY, setting_value TEXT);
`;

const DB = (() => {
  let db = null, SQL = null, dirty = false, lastSync = 0, pending = null;
  const TABLES = ['members', 'users', 'events', 'event_posts', 'post_photos', 'expense_categories', 'settings', 'contributions',
    'payment_proofs', 'expenses', 'receipts', 'attendance', 'excuse_letters'];

  async function api(path, body) {
    let r;
    try {
      r = await fetch(path, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) { throw Object.assign(new Error('Cannot reach the Harmony server. Make sure it is running (node server.js) and try again.'), { offline: true }); }
    let j = null;
    try { j = await r.json(); } catch (e) {  }
    if (!r.ok) throw Object.assign(new Error((j && j.error) || 'Server error (' + r.status + ').'), { status: r.status });
    return j;
  }

  const clean = (p) => p.map((v) => (v === undefined ? null : v));
  const all = (sql, p = []) => {
    const st = db.prepare(sql);
    st.bind(clean(p));
    const rows = [];
    while (st.step()) rows.push(st.getAsObject());
    st.free();
    return rows;
  };
  const get = (sql, p = []) => all(sql, p)[0] || null;

  function load(snap) {
    const fresh = new SQL.Database();
    fresh.exec(SCHEMA);
    fresh.exec('BEGIN');
    TABLES.forEach((t) => {
      const rows = snap[t] || [];
      if (!rows.length) return;
      const cols = Object.keys(rows[0]);
      const st = fresh.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`);
      rows.forEach((r) => st.run(cols.map((c) => (r[c] === undefined ? null : r[c]))));
      st.free();
    });
    fresh.exec('COMMIT');
    const old = db;
    db = fresh;
    if (old) old.close();
  }

  function refresh() {
    if (!pending) pending = api('/api/snapshot').then((s) => { load(s); dirty = false; lastSync = Date.now(); }).finally(() => { pending = null; });
    return pending;
  }
  const needsRefresh = (maxAge = 8000) => dirty || !db || Date.now() - lastSync > maxAge;
  const refreshIfNeeded = async (maxAge = 8000) => { if (needsRefresh(maxAge)) await refresh(); };

  async function write(op, params = [], { refreshNow = false } = {}) {
    const r = await api('/api/write', { op, params });
    dirty = true;
    if (refreshNow) await refresh();
    return r;
  }

  const token = (code) => 'TGP-HARMONY|' + code + '|' + [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, '0')).join('');

  async function init() {
    SQL = await initSqlJs({ locateFile: (f) => `https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/${f}` });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && db) refresh().catch(() => {}); });
  }
  const login = (username, password) => api('/api/login', { username, password });
  const logout = async () => { try { await api('/api/logout', {}); } catch (e) {  } db = null; dirty = false; lastSync = 0; };
  const me = () => api('/api/me');

  return { init, all, get, write, refresh, refreshIfNeeded, needsRefresh, login, logout, me, token };
})();
