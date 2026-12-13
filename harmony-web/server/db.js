const fs = require('fs');
const path = require('path');

const clean = (p) => p.map((v) => (v === undefined ? null : v));
const readSchema = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/--.*$/gm, '');

async function openMysql(cfg) {
  let mysql;
  try { mysql = require('mysql2/promise'); } catch (e) { throw new Error('The "mysql2" package is missing. Open a terminal in the server folder and run: npm install'); }
  const base = { host: cfg.DB_HOST, port: cfg.DB_PORT, user: cfg.DB_USER, password: cfg.DB_PASSWORD, charset: 'utf8mb4', allowPublicKeyRetrieval: true };
  const boot = await mysql.createConnection(base);
  await boot.query(`CREATE DATABASE IF NOT EXISTS \`${cfg.DB_NAME.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await boot.end();
  const pool = mysql.createPool({ ...base, database: cfg.DB_NAME, dateStrings: true, waitForConnections: true, connectionLimit: 10 });
  const db = {
    kind: 'mysql',
    async all(sql, p = []) { const [rows] = await pool.query(sql, clean(p)); return rows; },
    async run(sql, p = []) { const [r] = await pool.query(sql, clean(p)); return { insertId: r.insertId, changes: r.affectedRows }; },
    async close() { await pool.end(); },
  };
  for (const stmt of readSchema('schema.mysql.sql').split(';').map((s) => s.trim()).filter(Boolean)) {
    if (/^(CREATE DATABASE|USE)\b/i.test(stmt)) continue;
    await pool.query(stmt);
  }
  const adv = fs.readFileSync(path.join(__dirname, 'advanced.mysql.sql'), 'utf8');
  for (const stmt of adv.split('$$').map((x) => x.trim()).filter(Boolean)) await pool.query(stmt);
  return db;
}

async function openSqlite(cfg) {
  const { DatabaseSync } = require('node:sqlite');
  const d = new DatabaseSync(cfg.SQLITE_FILE);
  d.exec('PRAGMA foreign_keys = ON');
  d.exec(readSchema('schema.sqlite.sql'));
  return {
    kind: 'sqlite',
    async all(sql, p = []) { return d.prepare(sql).all(...clean(p)).map((r) => ({ ...r })); },
    async run(sql, p = []) { const r = d.prepare(sql).run(...clean(p)); return { insertId: Number(r.lastInsertRowid), changes: r.changes }; },
    async close() { d.close(); },
  };
}

module.exports = { open: (cfg) => (cfg.DB_TYPE === 'sqlite' ? openSqlite(cfg) : openMysql(cfg)) };
