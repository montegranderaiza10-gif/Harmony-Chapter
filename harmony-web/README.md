# Harmony Chapter System (HTML / CSS / JavaScript)

Chapter Contribution, Expense, and Attendance Management System
for **Tau Gamma Phi / Sigma – Libmanan Municipal Council – Harmony Chapter**.

Website (HTML / CSS / JavaScript) + a small **Node.js server** + **MySQL** database (viewable in MySQL Workbench).
Everyone logs in to the same server, so all admins and members see the same data.

## Setup (one time)

1. Install **MySQL Server** (it comes with MySQL Workbench) and **Node.js** (LTS). Remember your MySQL root password.
2. In the `server` folder, copy `.env.example` to `.env` and write your MySQL password after `DB_PASSWORD=`.
   (On Windows you can just double-click `start.bat`. It does steps 2 and 3 for you.)
3. Open a terminal in the `server` folder and run:
   ```
   npm install
   node server.js
   ```
   The server creates the database `harmony_chapter` and all tables by itself, adds the admin account and the chapter roster, then prints the address.
4. Open **http://localhost:3000** in the browser. Log in as **admin / admin123** and change the password in Members > Edit.
5. In MySQL Workbench, connect to your server and open the `harmony_chapter` schema to see the tables
   (`members`, `contributions`, `expenses`, `attendance`, ...). `server/schema.mysql.sql` is the full table design.

Other devices on the same WiFi can open the "On the same WiFi" address the server prints. Camera scanning needs `localhost` or HTTPS,
so use the admin's own computer (or put the site online with HTTPS) for scanning QR codes; phones can scan a photo or use manual entry.

Keep the server running while people use the site. To put it online later, host the `harmony-web` folder on a server with Node.js and MySQL
(same steps), and use HTTPS.

## Features (matches the project proposal)

| Proposal item | Where |
|---|---|
| Member records, Admin/Member accounts | Members |
| QR code per member, admin scans | Members > QR, My QR Code, Attendance > Start Camera |
| Excuse letters | Excuse Letters (approved = "excused" attendance) |
| Expense monitoring: photo, automatic extraction | Expenses (Tesseract.js reads the receipt, admin confirms) |
| Contribution with GCash QR, uploaded or pasted proof | Contributions (chapter GCash QR is built in, `assets/gcash-qr.jpg`; Ctrl+V pastes a screenshot) |
| Calendar of events | Events & Calendar |
| Facebook-style feed, captions, dates, one-click filter | Event Feed |
| Reports: contributions, expenses, balances, attendance | Reports (print + CSV) |
| Admin: update, post, scan. Member: view | Role-based access |

## Final assessment (IT108) additions

| Rubric item | Where |
|---|---|
| CSS framework, utility classes, mobile-first | Tailwind CSS (CDN) in `index.html`, used in the Categories page (grid, flex, spacing, `sm:` responsive classes) |
| JavaScript framework, reusable components, state management | Vue 3 (CDN), `js/pages-vue.js`: `CatForm`, `CatTable`, `StatCard`, reactive state |
| CRUD without page reload (Vue components) | Admin > Categories, Members, and Events & Calendar (Create, Read, Update, Delete) |
| SQL beyond CRUD: join, aggregation, view, function, procedure | `server/advanced.mysql.sql`: `v_category_spending`, `fn_share_pct()`, `sp_category_report(IN p_category_id)` |

## Interactive features added

| Feature | Where |
|---|---|
| Form validation (inline messages) | Every form: login, members, events, payments, excuse letters |
| Light / dark mode toggle (remembered) | Sidebar, top bar on phones, login page |
| Modal pop-ups | QR codes, GCash QR, proofs/receipts/photos, confirm dialogs |
| Live search / autocomplete | Members search, Attendance manual entry |
| Interactive charts | Dashboard (tabs + range filter), Reports (follows the event filter) |
| Progress bars | Contribution progress per event, attendance count, receipt reading |
| Accordion / collapsible sections | Help & FAQ page (`Accordion` Vue component, Expand all / Collapse all) |
| Skeleton loading screen | Shown while a page loads data (`skeletonPage()` in `js/features.js`) and on the Categories table |
| Drag-and-drop zone | Every file upload (receipts, payment proof, excuse letters, feed photos, GCash QR): drag files in or browse, see names and sizes, remove before submitting |
| Disabled past dates | New events cannot be set in the past (date picker and form), and past days on the calendar are greyed out; admins press + on a future day to add an event |

## Member roster

`server/roster.js` holds every batch and member (137 names, including transferees). On the first start they are added to the
`members` table automatically, each with a member code, a personal QR code, and a login: username `first.last`
(for example `jherome.villamer`), password `member123`. Ask members to change it. Members has a **Batch** column and filter,
plus an Export CSV button. To add more names in bulk, add a batch in `roster.js`, change `ROSTER_VERSION` (for example to `'v2'`)
and restart the server; names already in the database are skipped.

## Important notes

- Passwords are stored hashed (scrypt) in the `users` table. The website never sends SQL to the database: it can only ask the server
  for fixed actions, and the server checks the person's role first (members cannot add events, mark payments received, scan attendance, etc.).
- Members only receive the data they need: their own QR code, payments, proofs and excuse letters. Admins receive everything.
- Internet is needed on first load for the browser libraries (sql.js, QR, scanner, OCR). The browser caches them afterward.
- Receipt reading is not perfect. Always check the amount, date, and items before saving.
- Uploaded pictures are shrunk and stored in the `files` table. If MySQL refuses a very large upload, raise `max_allowed_packet` in MySQL.
- **Backup:** MySQL Workbench > Server > Data Export (choose `harmony_chapter`).

## Files

```
start.bat             Windows: one-click start
index.html            page shell and library links
css/style.css         gold theme, dark and light modes
assets/               chapter GCash QR image
js/features.js        drag-and-drop zone + skeleton loading
js/pages-extra.js     Accordion component, Help & FAQ page
js/                   the website (dashboard, members, events, attendance, contributions, expenses, excuse letters, feed, reports)
server/server.js      web server + API
server/data.js        all database reads/writes and permission checks
server/schema.mysql.sql   MySQL tables
server/roster.js      chapter roster (batches and members), added on first start
server/seed.js        admin account, categories, roster
server/.env           your MySQL password (create from .env.example)
```
