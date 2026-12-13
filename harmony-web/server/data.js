const crypto = require('crypto');
const { hashPassword } = require('./auth');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (msg) => new HttpError(400, msg);
const forbid = () => new HttpError(403, 'You are not allowed to do that.');

const nul = (v) => (v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim());
const int = (v, what = 'id') => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw bad(`Invalid ${what}.`); return n; };
const money = (v) => { const n = Number(String(v ?? '').replace(/[₱,]/g, '')); if (!(n > 0) || n > 1e9) throw bad('Enter a valid amount greater than 0.'); return Math.round(n * 100) / 100; };
const date = (v, req = false) => { const s = nul(v); if (!s) { if (req) throw bad('A date is required.'); return null; } if (!/^\d{4}-\d{2}-\d{2}/.test(s)) throw bad('Invalid date.'); return s.slice(0, 10); };
const stamp = (v) => { const s = nul(v); if (!s) return new Date().toISOString().slice(0, 19).replace('T', ' '); if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) throw bad('Invalid time.'); return s; };
const oneOf = (v, list, what) => { if (!list.includes(v)) throw bad(`Invalid ${what}.`); return v; };
const text = (v, max, req = false, what = 'This field') => { const s = nul(v); if (req && !s) throw bad(`${what} is required.`); if (s && s.length > max) throw bad(`${what} is too long.`); return s; };
const EVENT_TYPES = ['Meeting', 'Event', 'Community Service'];

const token = (code) => 'TGP-HARMONY|' + code + '|' + crypto.randomBytes(6).toString('hex');
async function nextCode(db) {
  const rows = await db.all('SELECT member_code FROM members');
  return 'TGP-' + String(rows.reduce((mx, r) => Math.max(mx, parseInt(String(r.member_code).slice(4), 10) || 0), 0) + 1).padStart(4, '0');
}
async function createMember(db, f) {
  const code = await nextCode(db);
  const username = (f.username || code.toLowerCase()).trim();
  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) throw bad('Username: 3-30 letters, numbers, dot, dash or underscore.');
  if ((await db.all('SELECT 1 x FROM users WHERE username=?', [username])).length) throw new HttpError(409, 'That username is already taken.');
  const pw = f.passwordHash || hashPassword(f.password || 'member123');
  const m = await db.run("INSERT INTO members(member_code,first_name,last_name,`position`,contact_number,date_joined,status,qr_code,batch,nickname,transferred_from) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    [code, f.first_name, f.last_name, f.position || 'Member', f.contact_number || null, f.date_joined || null, 'active', token(code), f.batch || null, f.nickname || null, f.transferred_from || null]);
  try {
    await db.run('INSERT INTO users(username,password_hash,role,member_id) VALUES(?,?,?,?)', [username, pw, f.role === 'admin' ? 'admin' : 'member', m.insertId]);
  } catch (e) { await db.run('DELETE FROM members WHERE member_id=?', [m.insertId]); throw e; }
  return { id: m.insertId, code, username };
}

async function setAttendance(db, memberId, eventId, status, timeIn, byUser) {
  oneOf(status, ['present', 'absent', 'excused'], 'status');
  const t = status === 'present' ? stamp(timeIn) : null;
  const ex = await db.all('SELECT attendance_id FROM attendance WHERE member_id=? AND event_id=?', [memberId, eventId]);
  if (ex.length) await db.run('UPDATE attendance SET status=?,time_in=?,scanned_by=? WHERE member_id=? AND event_id=?', [status, t, byUser, memberId, eventId]);
  else await db.run('INSERT INTO attendance(member_id,event_id,status,time_in,scanned_by) VALUES(?,?,?,?,?)', [memberId, eventId, status, t, byUser]);
}
const localToday = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
async function eventDate(db, eventId) {
  const r = (await db.all('SELECT event_date FROM events WHERE event_id=?', [eventId]))[0];
  if (!r) throw bad('Event not found.');
  return String(r.event_date instanceof Date ? localDateStr(r.event_date) : r.event_date).slice(0, 10);
}
function localDateStr(d) { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
async function assertEventToday(db, eventId) {
  const d = await eventDate(db, eventId), t = localToday();
  if (d > t) throw bad('Attendance is not open yet. It can only be recorded on the day of the event.');
  if (d < t) throw bad('This event has already ended, so scanning is closed. The saved records are kept.');
}
async function assertEventStarted(db, eventId) {
  if ((await eventDate(db, eventId)) > localToday()) throw bad('This event has not happened yet.');
}
async function setSetting(db, key, value) {
  if ((await db.all('SELECT 1 x FROM settings WHERE setting_key=?', [key])).length) await db.run('UPDATE settings SET setting_value=? WHERE setting_key=?', [value, key]);
  else await db.run('INSERT INTO settings(setting_key,setting_value) VALUES(?,?)', [key, value]);
}

const A = (run) => ({ admin: true, run });
const M = (run) => ({ admin: false, run });
const ops = {
  'member.add': A(async ({ db }, [f]) => {
    f = f || {};
    return createMember(db, {
      first_name: text(f.first_name, 100, true, 'First name'), last_name: text(f.last_name, 100, true, 'Last name'), position: text(f.position, 60),
      contact_number: text(f.contact_number, 30), date_joined: date(f.date_joined), batch: text(f.batch, 100), nickname: text(f.nickname, 60),
      transferred_from: text(f.transferred_from, 100), username: nul(f.username), role: f.role,
      password: f.password ? (String(f.password).length >= 6 ? String(f.password) : (() => { throw bad('Password must be at least 6 characters.'); })()) : null,
    });
  }),
  'member.update': A(async ({ db, user }, [first, last, position, contact, joined, status, batch, nick, from, mid]) => {
    mid = int(mid, 'member');
    if (mid === user.member_id && status === 'inactive') throw bad('You cannot deactivate your own account.');
    await db.run('UPDATE members SET first_name=?,last_name=?,`position`=?,contact_number=?,date_joined=?,status=?,batch=?,nickname=?,transferred_from=? WHERE member_id=?',
      [text(first, 100, true, 'First name'), text(last, 100, true, 'Last name'), text(position, 60) || 'Member', text(contact, 30), date(joined), oneOf(status, ['active', 'inactive'], 'status'), text(batch, 100), text(nick, 60), text(from, 100), mid]);
  }),
  'member.delete': A(async ({ db, user }, [mid]) => {
    mid = int(mid, 'member');
    if (mid === user.member_id) throw bad('You cannot delete your own account.');
    await db.run('DELETE FROM members WHERE member_id=?', [mid]);
  }),
  'user.update': A(async ({ db, user }, [username, role, mid]) => {
    mid = int(mid, 'member'); oneOf(role, ['admin', 'member'], 'role');
    if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username || '')) throw bad('Username: 3-30 letters, numbers, dot, dash or underscore.');
    if (mid === user.member_id && role !== 'admin') throw bad('You cannot remove your own admin role.');
    if ((await db.all('SELECT 1 x FROM users WHERE username=? AND member_id<>?', [username, mid])).length) throw new HttpError(409, 'That username is already taken.');
    await db.run('UPDATE users SET username=?,role=? WHERE member_id=?', [username, role, mid]);
  }),
  'user.password': A(async ({ db }, [pw, mid]) => {
    if (String(pw || '').length < 6) throw bad('Password must be at least 6 characters.');
    await db.run('UPDATE users SET password_hash=? WHERE member_id=?', [hashPassword(String(pw)), int(mid, 'member')]);
  }),

  'event.add': A(async ({ db }, [title, type, d, venue, desc, amount]) => ({ id: (await db.run('INSERT INTO events(title,event_type,event_date,venue,description,contribution_amount) VALUES(?,?,?,?,?,?)',
    [text(title, 200, true, 'Title'), oneOf(type, EVENT_TYPES, 'type'), date(d, true), text(venue, 200), nul(desc), Number(amount) > 0 ? money(amount) : 0])).insertId })),
  'event.update': A(async ({ db }, [title, type, d, venue, desc, amount, id]) => { await db.run('UPDATE events SET title=?,event_type=?,event_date=?,venue=?,description=?,contribution_amount=? WHERE event_id=?',
    [text(title, 200, true, 'Title'), oneOf(type, EVENT_TYPES, 'type'), date(d, true), text(venue, 200), nul(desc), Number(amount) > 0 ? money(amount) : 0, int(id, 'event')]); }),
  'event.delete': A(async ({ db }, [id]) => { await db.run('DELETE FROM events WHERE event_id=?', [int(id, 'event')]); }),

  'attendance.set': A(async ({ db, user }, [mid, eid, status, timeIn]) => {
    eid = int(eid, 'event');
    if (status === 'present') await assertEventToday(db, eid);
    await setAttendance(db, int(mid, 'member'), eid, status, timeIn, user.user_id);
  }),
  'attendance.absentRest': A(async ({ db, user }, [eid]) => {
    eid = int(eid, 'event');
    await assertEventStarted(db, eid);
    await db.run("INSERT INTO attendance(member_id,event_id,status,scanned_by) SELECT member_id,?,'absent',? FROM members WHERE status='active' AND member_id NOT IN (SELECT member_id FROM attendance WHERE event_id=?)", [eid, user.user_id, eid]);
  }),

  'contribution.add': A(async ({ db }, [mid, eid, amount, d, method, status, remarks]) => ({ id: (await db.run('INSERT INTO contributions(member_id,event_id,amount,date_received,payment_method,status,remarks) VALUES(?,?,?,?,?,?,?)',
    [int(mid, 'member'), int(eid, 'event'), money(amount), date(d) || new Date().toISOString().slice(0, 10), oneOf(method, ['Cash', 'GCash'], 'method'), oneOf(status, ['pending', 'received'], 'status'), text(remarks, 500)])).insertId })),
  'contribution.submit': M(async ({ db, user }, [eid, amount, remarks]) => ({ id: (await db.run('INSERT INTO contributions(member_id,event_id,amount,date_received,payment_method,status,remarks) VALUES(?,?,?,?,?,?,?)',
    [user.member_id, int(eid, 'event'), money(amount), new Date().toISOString().slice(0, 10), 'GCash', 'pending', text(remarks, 500)])).insertId })),
  'proof.add': M(async ({ db, user }, [cid, ref, fileId, uploaded]) => {
    cid = int(cid, 'contribution');
    const c = (await db.all('SELECT member_id FROM contributions WHERE contribution_id=?', [cid]))[0];
    if (!c) throw bad('Contribution not found.');
    if (user.role !== 'admin' && c.member_id !== user.member_id) throw forbid();
    await db.run('INSERT INTO payment_proofs(contribution_id,gcash_reference_no,file_path,upload_date) VALUES(?,?,?,?)', [cid, text(ref, 30), text(fileId, 30), stamp(uploaded)]);
  }),
  'contribution.toggle': A(async ({ db }, [id]) => { await db.run("UPDATE contributions SET status=CASE status WHEN 'received' THEN 'pending' ELSE 'received' END WHERE contribution_id=?", [int(id, 'contribution')]); }),
  'contribution.delete': A(async ({ db }, [id]) => { await db.run('DELETE FROM contributions WHERE contribution_id=?', [int(id, 'contribution')]); }),
  'gcash.set': A(async ({ db }, [fileId]) => { await setSetting(db, 'gcash_qr', text(fileId, 30, true, 'File')); }),
  'gcash.reset': A(async ({ db }) => { await db.run("DELETE FROM settings WHERE setting_key='gcash_qr'"); }),

  'category.add': A(async ({ db }, [name]) => {
    name = text(name, 100, true, 'Category name');
    if ((await db.all('SELECT 1 x FROM expense_categories WHERE LOWER(category_name)=LOWER(?)', [name])).length) throw bad('That category already exists.');
    return { id: (await db.run('INSERT INTO expense_categories(category_name) VALUES(?)', [name])).insertId };
  }),
  'category.update': A(async ({ db }, [id, name]) => {
    name = text(name, 100, true, 'Category name'); id = int(id, 'category');
    if ((await db.all('SELECT 1 x FROM expense_categories WHERE LOWER(category_name)=LOWER(?) AND category_id<>?', [name, id])).length) throw bad('That category already exists.');
    await db.run('UPDATE expense_categories SET category_name=? WHERE category_id=?', [name, id]);
  }),
  'category.delete': A(async ({ db }, [id]) => { await db.run('DELETE FROM expense_categories WHERE category_id=?', [int(id, 'category')]); }),

  'expense.add': A(async ({ db }, [eid, cat, store, items, amount, d, purpose]) => ({ id: (await db.run('INSERT INTO expenses(event_id,category_id,store_name,item_description,amount,expense_date,purpose) VALUES(?,?,?,?,?,?,?)',
    [int(eid, 'event'), cat ? int(cat, 'category') : null, text(store, 200), nul(items), money(amount), date(d, true), text(purpose, 300)])).insertId })),
  'expense.update': A(async ({ db }, [eid, cat, store, items, amount, d, purpose, id]) => { await db.run('UPDATE expenses SET event_id=?,category_id=?,store_name=?,item_description=?,amount=?,expense_date=?,purpose=? WHERE expense_id=?',
    [int(eid, 'event'), cat ? int(cat, 'category') : null, text(store, 200), nul(items), money(amount), date(d, true), text(purpose, 300), int(id, 'expense')]); }),
  'expense.delete': A(async ({ db }, [id]) => { await db.run('DELETE FROM expenses WHERE expense_id=?', [int(id, 'expense')]); }),
  'receipt.add': A(async ({ db }, [eid, name, fileId, extracted, uploaded]) => { await db.run('INSERT INTO receipts(expense_id,file_name,file_path,extracted_text,upload_date) VALUES(?,?,?,?,?)',
    [int(eid, 'expense'), text(name, 255), text(fileId, 30, true, 'File'), nul(extracted), stamp(uploaded)]); }),

  'excuse.add': M(async ({ db, user }, [, eid, reason, fileId, submitted]) => {
    const r = text(reason, 5000, true, 'Reason');
    if (r.length < 10) throw bad('Please write at least 10 characters.');
    return { id: (await db.run('INSERT INTO excuse_letters(member_id,event_id,reason,file_path,date_submitted) VALUES(?,?,?,?,?)', [user.member_id, int(eid, 'event'), r, text(fileId, 30), stamp(submitted)])).insertId };
  }),
  'excuse.review': A(async ({ db, user }, [status, , id]) => {
    id = int(id, 'excuse letter');
    await db.run('UPDATE excuse_letters SET status=?,reviewed_by=? WHERE excuse_id=?', [oneOf(status, ['approved', 'declined'], 'decision'), user.user_id, id]);
    if (status === 'approved') {
      const ex = (await db.all('SELECT member_id,event_id FROM excuse_letters WHERE excuse_id=?', [id]))[0];
      if (ex) await setAttendance(db, ex.member_id, ex.event_id, 'excused', null, user.user_id);
    }
  }),

  'post.add': A(async ({ db, user }, [eid, type, title, caption, d]) => ({ id: (await db.run('INSERT INTO event_posts(event_id,post_type,title,caption,post_date,posted_by) VALUES(?,?,?,?,?,?)',
    [eid ? int(eid, 'event') : null, oneOf(type, EVENT_TYPES, 'category'), text(title, 200), text(caption, 10000, true, 'Caption'), date(d) || new Date().toISOString().slice(0, 10), user.user_id])).insertId })),
  'photo.add': A(async ({ db }, [pid, fileId, uploaded]) => { await db.run('INSERT INTO post_photos(post_id,file_path,upload_date) VALUES(?,?,?)', [int(pid, 'post'), text(fileId, 30, true, 'File'), stamp(uploaded)]); }),
  'post.delete': A(async ({ db }, [id]) => { await db.run('DELETE FROM event_posts WHERE post_id=?', [int(id, 'post')]); }),

  'file.add': M(async ({ db, user }, [name, data]) => {
    if (typeof data !== 'string' || !/^data:[\w.+\/-]+;base64,/.test(data)) throw bad('Invalid file.');
    if (!/^data:(image\/(jpeg|png|gif|webp)|application\/pdf);/.test(data)) throw bad('Only pictures and PDF files are allowed.');
    return { id: (await db.run('INSERT INTO files(name,data,owner_user_id) VALUES(?,?,?)', [text(name, 255) || 'file', data, user.user_id])).insertId };
  }),
};

async function write(db, user, op, params) {
  const o = Object.prototype.hasOwnProperty.call(ops, op) ? ops[op] : null;
  if (!o) throw bad('Unknown action.');
  if (o.admin && user.role !== 'admin') throw forbid();
  if (!Array.isArray(params)) throw bad('Bad request.');
  const r = await o.run({ db, user }, params);
  return r || {};
}

async function snapshot(db, user) {
  const admin = user.role === 'admin', me = user.member_id, A_ = (sql, p) => db.all(sql, p);
  const nums = (rows, cols) => rows.map((r) => { cols.forEach((c) => { if (r[c] != null) r[c] = Number(r[c]); }); return r; });
  const s = {};
  s.members = (await A_('SELECT * FROM members ORDER BY member_id')).map((m) => (admin || m.member_id === me ? m : { ...m, contact_number: null, qr_code: 'x' + m.member_id }));
  s.users = (await (admin ? A_('SELECT user_id,username,role,member_id FROM users') : A_('SELECT user_id,username,role,member_id FROM users WHERE user_id=?', [user.user_id])))
    .map((u) => ({ ...u, password_hash: '' }));
  s.events = nums(await A_('SELECT * FROM events'), ['contribution_amount']);
  s.event_posts = await A_('SELECT * FROM event_posts');
  s.post_photos = await A_('SELECT * FROM post_photos');
  s.expense_categories = await A_('SELECT * FROM expense_categories');
  s.settings = await A_("SELECT * FROM settings WHERE setting_key='gcash_qr'");
  const contribs = nums(await A_('SELECT * FROM contributions'), ['amount']);
  s.contributions = admin ? contribs : contribs.map((c) => ({ ...c, remarks: null }));
  s.payment_proofs = await (admin ? A_('SELECT * FROM payment_proofs') : A_('SELECT * FROM payment_proofs WHERE contribution_id IN (SELECT contribution_id FROM contributions WHERE member_id=?)', [me]));
  const exps = nums(await A_('SELECT * FROM expenses'), ['amount']);
  s.expenses = admin ? exps : exps.map((x) => ({ ...x, store_name: null, item_description: null, purpose: null }));
  s.receipts = admin ? await A_('SELECT receipt_id,expense_id,file_name,file_path,extracted_text,upload_date FROM receipts') : [];
  const att = await A_('SELECT * FROM attendance');
  s.attendance = admin ? att : att.map((a) => ({ ...a, scanned_by: null }));
  s.excuse_letters = await (admin ? A_('SELECT * FROM excuse_letters') : A_('SELECT * FROM excuse_letters WHERE member_id=?', [me]));
  return s;
}

async function categoryStats(db) {
  let rows;
  if (db.kind === 'mysql') { const r = await db.all('CALL sp_category_report(?)', [null])  ; rows = Array.isArray(r[0]) ? r[0] : r; }
  else {
    rows = await db.all(`SELECT k.category_id,k.category_name,COUNT(x.expense_id) expense_count,COALESCE(SUM(x.amount),0) total_spent
      FROM expense_categories k LEFT JOIN expenses x ON x.category_id=k.category_id GROUP BY k.category_id,k.category_name ORDER BY total_spent DESC`);
    const g = rows.reduce((a, r) => a + Number(r.total_spent), 0);
    rows.forEach((r) => { r.share_pct = g ? Math.round(Number(r.total_spent) * 10000 / g) / 100 : 0; });
  }
  return rows.map((r) => ({ ...r, expense_count: Number(r.expense_count), total_spent: Number(r.total_spent), share_pct: Number(r.share_pct) }));
}

async function canReadFile(db, user, id) {
  if (user.role === 'admin') return true;
  const f = 'f' + id;
  const own = await db.all('SELECT 1 x FROM files WHERE file_id=? AND owner_user_id=?', [id, user.user_id]);
  if (own.length) return true;
  return (await db.all('SELECT 1 x FROM post_photos WHERE file_path=?', [f])).length > 0 || (await db.all("SELECT 1 x FROM settings WHERE setting_key='gcash_qr' AND setting_value=?", [f])).length > 0;
}

module.exports = { HttpError, write, snapshot, categoryStats, canReadFile, createMember };
