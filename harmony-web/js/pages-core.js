const one = (sql, p = []) => DB.get(sql, p).n;

function collectionBar(e, mini = false) {
  if (!e.contribution_amount) return '<span class="muted">No fee set</span>';
  const target = e.contribution_amount * e.active_members;
  return progress({ label: `${e.paid_members} of ${e.active_members} paid`, value: e.collected, max: target, text: `${peso(e.collected)} / ${peso(target)}`, mini });
}

const RANGES = [['6', 'Last 6 events'], ['12', 'Last 12 events'], ['all', 'All events']];
function chartEvents(range) {
  let rows = DB.all(EVENT_SUMMARY + ' ORDER BY e.event_date DESC, e.event_id DESC');
  if (range !== 'all') rows = rows.slice(0, +range);
  return rows.reverse();
}
const evLabel = (e) => `${fdate(e.event_date).slice(0, 6)} ${e.title}`;
const ADMIN_TABS = {
  money: { label: 'Money', title: 'Collected vs expenses', draw(el, range) {
    const evs = chartEvents(range);
    Charts.bars(el, { title: 'Collected vs expenses per event', labels: evs.map(evLabel), fmt: peso,
      series: [{ name: 'Collected', values: evs.map((e) => e.collected) }, { name: 'Expenses', values: evs.map((e) => e.spent) }] });
  } },
  expenses: { label: 'Expenses', title: 'Where the money went', draw(el, range) {
    const ids = chartEvents(range).map((e) => e.event_id);
    const rows = ids.length ? DB.all(`SELECT COALESCE(k.category_name,'Uncategorized') AS label, SUM(x.amount) AS value FROM expenses x
      LEFT JOIN expense_categories k ON k.category_id=x.category_id WHERE x.event_id IN (${ids.map(() => '?').join(',')}) GROUP BY label ORDER BY value DESC`, ids) : [];
    Charts.donut(el, { title: 'Expenses by category', items: rows, fmt: peso, unit: 'Total spent' });
  } },
  attendance: { label: 'Attendance', title: 'Attendance per event', draw(el, range) {
    const evs = chartEvents(range), active = one("SELECT COUNT(*) n FROM members WHERE status='active'");
    const rows = evs.map((e) => DB.get("SELECT COALESCE(SUM(status='present'),0) p, COALESCE(SUM(status='excused'),0) x FROM attendance WHERE event_id=?", [e.event_id]));
    Charts.bars(el, { title: 'Attendance per event', labels: evs.map(evLabel),
      series: [{ name: 'Present', values: rows.map((r) => r.p), extra: rows.map((r) => `Attendance rate: ${active ? Math.round((r.p * 100) / active) : 0}%`) }, { name: 'Excused', values: rows.map((r) => r.x) }] });
  } },
};
const MEMBER_TABS = {
  contrib: { label: 'My contributions', draw(el, range) {
    const m = state.user.member_id;
    const evs = chartEvents(range).filter((e) => e.contribution_amount > 0 || DB.get("SELECT 1 x FROM contributions WHERE member_id=? AND event_id=? AND status='received'", [m, e.event_id]));
    const paid = evs.map((e) => one("SELECT COALESCE(SUM(amount),0) n FROM contributions WHERE member_id=? AND event_id=? AND status='received'", [m, e.event_id]));
    Charts.bars(el, { title: 'My contributions per event', labels: evs.map(evLabel), fmt: peso,
      series: [{ name: 'Amount due', values: evs.map((e) => e.contribution_amount) }, { name: 'I paid', values: paid }] });
  } },
  attend: { label: 'My attendance', draw(el, range) {
    const m = state.user.member_id;
    const evs = chartEvents(range).filter((e) => e.event_date <= today());
    let p = 0, x = 0;
    evs.forEach((e) => { const a = DB.get('SELECT status FROM attendance WHERE member_id=? AND event_id=?', [m, e.event_id]); if (a && a.status === 'present') p++; else if (a && a.status === 'excused') x++; });
    Charts.donut(el, { title: 'My attendance', unit: 'Past events', fmt: (v) => String(v),
      items: [{ label: 'Present', value: p }, { label: 'Excused', value: x }, { label: 'Absent / no record', value: evs.length - p - x }] });
  } },
};
function chartPanel(tabs, defaultTab) {
  return `<div class="card" id="chart-panel"><div class="chart-controls"><div class="seg" role="group" aria-label="Chart type">
    ${Object.entries(tabs).map(([k, t]) => `<button type="button" data-act="chartTab" data-id="${k}" aria-pressed="${(state.f.dashTab || defaultTab) === k}">${t.label}</button>`).join('')}</div>
    <label class="sr-only" for="chart-range">Events shown</label>
    <select id="chart-range" data-change="chartRange">${RANGES.map(([v, l]) => `<option value="${v}" ${(state.f.dashRange || '6') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div id="chart-area"></div></div>`;
}
function drawChart() {
  const tabs = isAdmin() ? ADMIN_TABS : MEMBER_TABS, key = tabs[state.f.dashTab] ? state.f.dashTab : Object.keys(tabs)[0];
  $$('#chart-panel .seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === key)));
  tabs[key].draw($('#chart-area'), state.f.dashRange || '6');
}
actions.chartTab = (id) => { state.f.dashTab = id; drawChart(); };
changes.chartRange = (el) => { state.f.dashRange = el.value; drawChart(); };

PAGES.dashboard = {
  render(main) {
    const u = state.user;
    const upcoming = DB.all('SELECT * FROM events WHERE event_date>=? ORDER BY event_date LIMIT 5', [today()]);
    let stats, extra = '', progressCard = '';
    if (isAdmin()) {
      const collected = one("SELECT COALESCE(SUM(amount),0) n FROM contributions WHERE status='received'");
      const spent = one('SELECT COALESCE(SUM(amount),0) n FROM expenses');
      stats = [['Active members', one("SELECT COUNT(*) n FROM members WHERE status='active'")], ['Total collected', peso(collected)],
        ['Total expenses', peso(spent)], ['Remaining balance', peso(collected - spent)],
        ['Payments to confirm', one("SELECT COUNT(*) n FROM contributions WHERE status='pending'")],
        ['Excuse letters to review', one("SELECT COUNT(*) n FROM excuse_letters WHERE status='pending'")]];
      const recent = DB.all(EVENT_SUMMARY + ' WHERE e.contribution_amount>0 ORDER BY e.event_date DESC LIMIT 4');
      progressCard = `<div class="card"><h2>Contribution progress</h2>${recent.length
        ? `<div class="grid-2">${recent.map((e) => `<div><h3><a href="#/event/${e.event_id}">${esc(e.title)}</a></h3><p class="muted" style="margin-bottom:8px">${fdate(e.event_date)}</p>${collectionBar(e)}</div>`).join('')}</div>`
        : '<p class="empty">Set a contribution amount on an event to track how much is collected.</p>'}</div>`;
      extra = `<div class="card"><h2>Data &amp; backup</h2>
        <p class="muted">All chapter data is saved in the MySQL database <strong>harmony_chapter</strong>. You can see and export it in MySQL Workbench (Server &gt; Data Export).</p></div>`;
    } else {
      const m = u.member_id;
      stats = [['My total contributions', peso(one("SELECT COALESCE(SUM(amount),0) n FROM contributions WHERE member_id=? AND status='received'", [m]))],
        ['Meetings/events attended', one("SELECT COUNT(*) n FROM attendance WHERE member_id=? AND status='present'", [m])],
        ['Excused absences', one("SELECT COUNT(*) n FROM attendance WHERE member_id=? AND status='excused'", [m])],
        ['Events so far', one('SELECT COUNT(*) n FROM events WHERE event_date<=?', [today()])]];
      const fees = DB.all('SELECT event_id,contribution_amount FROM events WHERE contribution_amount>0');
      const paidN = fees.filter((e) => one("SELECT COALESCE(SUM(amount),0) n FROM contributions WHERE member_id=? AND event_id=? AND status='received'", [m, e.event_id]) >= e.contribution_amount).length;
      const past = one('SELECT COUNT(*) n FROM events WHERE event_date<=?', [today()]), here = stats[1][1] + stats[2][1];
      progressCard = `<div class="grid-2" style="margin-bottom:24px"><div class="card"><h2>My contribution progress</h2>${fees.length
        ? progress({ label: 'Events fully paid', value: paidN, max: fees.length, text: `${paidN} of ${fees.length}` })
        : '<p class="muted">No contributions are required yet.</p>'}</div>
        <div class="card"><h2>My attendance</h2>${past ? progress({ label: 'Present or excused', value: Math.min(here, past), max: past, text: `${Math.min(here, past)} of ${past}` }) : '<p class="muted">No past events yet.</p>'}</div></div>`;
    }
    main.innerHTML = head('Welcome, Brod&Sis!', fdate(today()), isAdmin() ? '<a class="btn" href="#/attendance">' + icon('camera') + ' Scan attendance</a>' : '<a class="btn" href="#/qr">Show my QR code</a>') +
      `<div class="stats">${stats.map(([l, v]) => `<div class="stat"><span>${l}</span><strong>${v}</strong></div>`).join('')}</div>` +
      chartPanel(isAdmin() ? ADMIN_TABS : MEMBER_TABS, isAdmin() ? 'money' : 'contrib') +
      progressCard +
      `<div class="card"><h2>Upcoming events</h2>${tableWrap('<th>Date</th><th>Title</th><th>Type</th><th>Venue</th>',
        upcoming.map((e) => `<tr><td>${fdate(e.event_date)}</td><td><a href="#/event/${e.event_id}">${esc(e.title)}</a></td><td>${badge(e.event_type)}</td><td>${esc(e.venue || '-')}</td></tr>`).join(''), '', 'No upcoming events yet.', 4)}</div>${extra}`;
    drawChart();
  },
};

function makeQR(el, text, size = 200) {
  if (typeof QRCode === 'undefined') { el.innerHTML = '<span class="muted" style="line-height:1.4">QR library failed to load.<br>Check your internet connection.</span>'; return null; }
  return new QRCode(el, { text, width: size, height: size, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
}
function qrCardPNG(m) {
  const tmp = document.createElement('div');
  if (!makeQR(tmp, m.qr_code, 320)) return null;
  const qr = tmp.querySelector('canvas');
  const c = document.createElement('canvas');
  c.width = 420; c.height = 540;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, c.width, 64);
  g.fillStyle = '#d4af37'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center';
  g.fillText('TAU GAMMA PHI / SIGMA', 210, 29);
  g.font = '13px sans-serif'; g.fillText('Libmanan Municipal Council - Harmony Chapter', 210, 49);
  g.drawImage(qr, 50, 90, 320, 320);
  g.fillStyle = '#111'; g.font = 'bold 24px sans-serif';
  g.fillText(`${m.first_name} ${m.last_name}`, 210, 452, 380);
  g.fillStyle = '#80650f'; g.font = '16px sans-serif';
  g.fillText(`${m.member_code}${m.position ? ' - ' + m.position : ''}`, 210, 482, 380);
  g.fillStyle = '#666'; g.font = '12px sans-serif';
  g.fillText('Show this code to the admin to record your attendance', 210, 516);
  return c.toDataURL('image/png');
}
actions.dlQR = (id) => {
  const m = DB.get('SELECT * FROM members WHERE member_id=?', [id]);
  const url = m && qrCardPNG(m);
  if (!url) return toast('Could not create the QR image.', 'error');
  downloadDataURL(url, `QR-${m.member_code}-${m.last_name}.png`);
};
actions.showQR = (id) => {
  const m = DB.get('SELECT * FROM members WHERE member_id=?', [id]);
  if (!m) return;
  const dlg = openModal({ title: `${m.first_name} ${m.last_name}`, body: `<div class="qr-card" style="border:0;padding:0"><div class="qr-box"><div id="modal-qr"></div></div><strong>${esc(m.first_name)} ${esc(m.last_name)}</strong><span>${m.member_code}</span></div>`,
    foot: `<button class="btn outline" data-act="dlQR" data-id="${m.member_id}">${icon('download')} Download PNG</button><button class="btn ghost" data-close>Close</button>` });
  makeQR($('#modal-qr', dlg.el), m.qr_code, 260);
};

actions.csvMembers = () => {
  const rows = DB.all('SELECT m.member_code,m.first_name,m.nickname,m.last_name,m.batch,m.transferred_from,m.position,m.contact_number,m.date_joined,m.status,u.username FROM members m LEFT JOIN users u ON u.member_id=m.member_id ORDER BY m.member_id');
  downloadCSV('members.csv', ['Code', 'First name', 'Nickname', 'Last name', 'Batch', 'Transferred from', 'Position', 'Contact', 'Date joined', 'Status', 'Username'], rows.map((r) => Object.values(r)));
};

function qrPage(main, people, heading) {
  const single = people.length === 1;
  main.innerHTML = head(heading, 'Admins scan this code to record attendance.',
    `${isAdmin() ? '<a class="btn ghost" href="#/members">Back to members</a>' : ''}<button class="btn" onclick="window.print()">Print</button>`) +
    (single && !isAdmin() ? '<div class="flash no-print">Tip: download your QR code to your phone and turn up the screen brightness when the admin scans it.</div>' : '') +
    `<div class="qr-grid ${single ? 'qr-single' : ''}">${people.map((p) => `<div class="qr-card"><div class="qr-box"><div data-qr="${esc(p.qr_code)}"></div></div>
      <strong>${esc(p.first_name)} ${esc(p.last_name)}</strong><span>${p.member_code}${p.position ? ' · ' + esc(p.position) : ''}</span>
      <div class="actions no-print"><button class="btn outline sm" data-act="dlQR" data-id="${p.member_id}">${icon('download')} Download</button>
      <button class="btn ghost sm" data-act="showQR" data-id="${p.member_id}">${icon('expand')} Enlarge</button></div></div>`).join('')}</div>`;
  $$('[data-qr]', main).forEach((el) => makeQR(el, el.dataset.qr, 200));
}
PAGES.qr = {
  render(main, arg) {
    const id = isAdmin() && arg ? +arg : state.user.member_id;
    const m = DB.get('SELECT * FROM members WHERE member_id=?', [id]);
    qrPage(main, m ? [m] : [], id === state.user.member_id ? 'My QR Code' : m ? `QR Code: ${m.first_name} ${m.last_name}` : 'QR Code');
  },
};
PAGES['qr-sheet'] = { admin: true, render: (main) => qrPage(main, DB.all("SELECT * FROM members WHERE status='active' ORDER BY last_name,first_name"), 'Member QR Codes') };
