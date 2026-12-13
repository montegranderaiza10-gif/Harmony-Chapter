const fs = require('fs');
const path = require('path');
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) {  }
const e = process.env;
module.exports = {
  DB_TYPE: e.DB_TYPE || 'mysql',
  DB_HOST: e.DB_HOST || '127.0.0.1',
  DB_PORT: +(e.DB_PORT || 3306),
  DB_USER: e.DB_USER || 'root',
  DB_PASSWORD: e.DB_PASSWORD || '',
  DB_NAME: e.DB_NAME || 'harmony_chapter',
  SQLITE_FILE: e.SQLITE_FILE || ':memory:',
  PORT: +(e.PORT || 3000),
  HOST: e.HOST || '0.0.0.0',
  COOKIE_SECURE: e.COOKIE_SECURE === '1',
};
