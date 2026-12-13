const { createMember } = require('./data');
const { hashPassword } = require('./auth');
const { ROSTER, ROSTER_VERSION } = require('./roster');

const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

async function seed(db, log = console.log) {
  if (!(await db.all('SELECT 1 x FROM users LIMIT 1')).length) {
    await createMember(db, { first_name: 'Chapter', last_name: 'Admin', position: 'Administrator', date_joined: new Date().toISOString().slice(0, 10), username: 'admin', role: 'admin', password: 'admin123' });
    for (const c of ['Food', 'Supplies', 'Transportation', 'Venue Rental', 'Printing', 'Others']) await db.run('INSERT INTO expense_categories(category_name) VALUES(?)', [c]);
    log('Created the admin account: admin / admin123 (please change the password).');
  }
  if ((await db.all("SELECT 1 x FROM settings WHERE setting_key='roster_version' AND setting_value=?", [ROSTER_VERSION])).length) return;
  log('Adding the chapter roster to the Members table...');
  const shared = hashPassword('member123');
  let added = 0;
  for (const g of ROSTER) {
    for (const [first, nick, last] of g.members) {
      if ((await db.all("SELECT 1 x FROM members WHERE LOWER(first_name)=LOWER(?) AND LOWER(last_name)=LOWER(?) AND COALESCE(batch,'')=?", [first, last, g.batch])).length) continue;
      const base = plain(first.split(' ')[0]) + '.' + plain(last.split(' ')[0]);
      let user = base, i = 2;
      while ((await db.all('SELECT 1 x FROM users WHERE username=?', [user])).length) user = base + i++;
      await createMember(db, { first_name: first, last_name: last, batch: g.batch, date_joined: g.date || null, transferred_from: g.from || null,
        nickname: nick && nick.toLowerCase() !== first.toLowerCase() ? nick : null, username: user, passwordHash: shared });
      added++;
    }
  }
  if ((await db.all("SELECT 1 x FROM settings WHERE setting_key='roster_version'")).length) await db.run("UPDATE settings SET setting_value=? WHERE setting_key='roster_version'", [ROSTER_VERSION]);
  else await db.run("INSERT INTO settings(setting_key,setting_value) VALUES('roster_version',?)", [ROSTER_VERSION]);
  log(`Added ${added} members. Their login: username first.last, password member123.`);
}
module.exports = { seed };
