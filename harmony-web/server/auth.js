const crypto = require('crypto');

const hashPassword = (pw) => {
  const salt = crypto.randomBytes(12).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
};
const checkPassword = (pw, stored) => {
  const [alg, salt, hash] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const a = crypto.scryptSync(pw, salt, 32), b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const sessions = new Map();
const TTL = 12 * 3600 * 1000;
const newSession = (userId) => { const sid = crypto.randomBytes(24).toString('hex'); sessions.set(sid, { user_id: userId, exp: Date.now() + TTL }); return sid; };
const getSession = (sid) => { const s = sessions.get(sid); if (!s) return null; if (s.exp < Date.now()) { sessions.delete(sid); return null; } s.exp = Date.now() + TTL; return s; };
const endSession = (sid) => sessions.delete(sid);

const fails = new Map();
const tooMany = (key) => { const f = fails.get(key); return !!f && f.n >= 8 && Date.now() - f.t < 600000; };
const noteFail = (key) => { const f = fails.get(key); fails.set(key, !f || Date.now() - f.t >= 600000 ? { n: 1, t: Date.now() } : { n: f.n + 1, t: f.t }); };
const clearFails = (key) => fails.delete(key);

module.exports = { hashPassword, checkPassword, newSession, getSession, endSession, tooMany, noteFail, clearFails };
