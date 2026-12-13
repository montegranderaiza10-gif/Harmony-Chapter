const EVENT_SUMMARY = `SELECT e.*,
  COALESCE((SELECT SUM(amount) FROM contributions c WHERE c.event_id=e.event_id AND c.status='received'),0) AS collected,
  COALESCE((SELECT SUM(amount) FROM expenses x WHERE x.event_id=e.event_id),0) AS spent,
  (SELECT COUNT(DISTINCT member_id) FROM contributions c WHERE c.event_id=e.event_id AND c.status='received') AS paid_members,
  (SELECT COUNT(*) FROM members WHERE status='active') AS active_members FROM events e`;

const cal = { y: new Date().getFullYear(), m: new Date().getMonth() };
function drawCalendar(el) {
  const evs = DB.all('SELECT event_id,title,event_type,event_date FROM events');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const first = new Date(cal.y, cal.m, 1).getDay(), days = new Date(cal.y, cal.m + 1, 0).getDate(), prev = new Date(cal.y, cal.m, 0).getDate();
  let html = `<div class="cal-head"><h2>${MONTHS[cal.m]} ${cal.y}</h2><div class="actions">
    <button class="btn outline sm" data-act="calnav" data-id="-1" type="button">&larr; Prev</button>
    <button class="btn outline sm" data-act="calnav" data-id="0" type="button">Today</button>
    <button class="btn outline sm" data-act="calnav" data-id="1" type="button">Next &rarr;</button></div></div><div class="cal-grid">`;
  ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((d) => (html += `<div class="cal-dow">${d}</div>`));
  for (let i = 0; i < 42; i++) {
    let day = i - first + 1, y = cal.y, m = cal.m, cls = 'cal-day';
    if (day < 1) { day += prev; m--; cls += ' other'; } else if (day > days) { day -= days; m++; cls += ' other'; }
    if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
    const key = `${y}-${pad(m + 1)}-${pad(day)}`;
    if (key === today()) cls += ' today';
    const past = key < today();
    if (past) cls += ' past';
    const list = evs.filter((e) => e.event_date === key)
      .map((e) => `<a class="cal-ev ${e.event_type === 'Community Service' ? 'service' : ''}" href="#/event/${e.event_id}" title="${esc(e.title)} (${esc(e.event_type)})">${esc(e.title)}</a>`).join('');
    const addBtn = isAdmin() && !past ? `<button type="button" class="cal-add" data-act="calpick" data-id="${key}" aria-label="Add an event on ${fdate(key)}" title="Add an event on ${fdate(key)}">+</button>` : '';
    html += `<div class="${cls}"${past ? ' aria-disabled="true"' : ''}><span class="cal-num">${day}</span>${list}${addBtn}</div>`;
  }
  el.innerHTML = html + '</div>';
}
actions.calpick = (key) => document.dispatchEvent(new CustomEvent('cal-pick', { detail: key }));
actions.calnav = (n) => {
  const d = +n;
  if (d === 0) { cal.y = new Date().getFullYear(); cal.m = new Date().getMonth(); }
  else { cal.m += d; if (cal.m < 0) { cal.m = 11; cal.y--; } if (cal.m > 11) { cal.m = 0; cal.y++; } }
  drawCalendar($('#calendar'));
};

PAGES.event = {
  render(main, arg) {
    const e = DB.get(EVENT_SUMMARY + ' WHERE e.event_id=?', [arg]);
    if (!e) { main.innerHTML = head('Event not found'); return; }
    const present = one("SELECT COUNT(*) n FROM attendance WHERE event_id=? AND status='present'", [arg]);
    let admin = '';
    if (isAdmin()) {
      const contribs = DB.all('SELECT c.*,m.first_name,m.last_name FROM contributions c JOIN members m ON m.member_id=c.member_id WHERE c.event_id=? ORDER BY c.date_received', [arg]);
      const exps = DB.all('SELECT x.*,k.category_name FROM expenses x LEFT JOIN expense_categories k ON k.category_id=x.category_id WHERE x.event_id=? ORDER BY x.expense_date', [arg]);
      const unpaid = DB.all("SELECT * FROM members WHERE status='active' AND member_id NOT IN (SELECT member_id FROM contributions WHERE event_id=? AND status='received') ORDER BY last_name", [arg]);
      admin = `<div class="card"><h2>Contributions</h2>${tableWrap('<th>Date</th><th>Member</th><th>Method</th><th>Status</th><th class="num">Amount</th>',
        contribs.map((c) => `<tr><td>${fdate(c.date_received)}</td><td>${esc(c.first_name)} ${esc(c.last_name)}</td><td>${c.payment_method}</td><td>${badge(c.status, c.status === 'received' ? 'solid' : '')}</td><td class="num">${peso(c.amount)}</td></tr>`).join(''), '', 'No contributions recorded.', 5)}</div>
        <div class="card"><h2>Expenses</h2>${tableWrap('<th>Date</th><th>Category</th><th>Store</th><th>Items / purpose</th><th class="num">Amount</th>',
        exps.map((x) => `<tr><td>${fdate(x.expense_date)}</td><td>${esc(x.category_name || '-')}</td><td>${esc(x.store_name || '-')}</td><td>${esc(x.item_description || x.purpose || '-')}</td><td class="num">${peso(x.amount)}</td></tr>`).join(''), '', 'No expenses recorded.', 5)}</div>
        <div class="card"><h2>Members who have not contributed yet (${unpaid.length})</h2>${unpaid.length ? unpaid.map((m) => `<span class="badge dim" style="margin:0 4px 6px 0">${esc(m.first_name)} ${esc(m.last_name)}</span>`).join('') : '<p class="muted">Every active member has contributed.</p>'}</div>
        <div class="actions"><a class="btn" href="#/attendance" data-act="openAtt" data-id="${arg}">Open attendance</a></div>`;
    }
    main.innerHTML = head(e.title, `${e.event_type} · ${fdate(e.event_date)}${e.venue ? ' · ' + e.venue : ''}`, '<a class="btn ghost" href="#/events">Back to events</a>') +
      (e.description ? `<div class="card"><p>${esc(e.description)}</p></div>` : '') +
      `<div class="stats">${[['Total collected', peso(e.collected)], ['Total expenses', peso(e.spent)], ['Remaining balance', peso(e.collected - e.spent)], ['Members present', present]]
        .map(([l, v]) => `<div class="stat"><span>${l}</span><strong>${v}</strong></div>`).join('')}</div>` +
      (e.contribution_amount ? `<div class="card"><h2>Contribution progress &middot; ${peso(e.contribution_amount)} per member</h2>${collectionBar(e)}</div>` : '') + admin;
  },
};
actions.openAtt = (id) => { state.f.attEvent = id; };

async function setAttendance(memberId, eventId, status, timeIn) {
  await DB.write('attendance.set', [memberId, eventId, status, timeIn || null], { refreshNow: true });
}
async function scanCode(code, eventId) {
  code = (code || '').trim();
  const m = DB.get('SELECT * FROM members WHERE qr_code=? OR UPPER(member_code)=UPPER(?)', [code, code]);
  if (!eventId || !DB.get('SELECT 1 x FROM events WHERE event_id=?', [eventId])) return { ok: false, msg: 'Select an event first.' };
  if (!m) return { ok: false, msg: 'QR code not recognized.' };
  const name = `${m.first_name} ${m.last_name}`;
  if (m.status !== 'active') return { ok: false, msg: `${name} is inactive.` };
  const evRow = DB.get('SELECT event_date FROM events WHERE event_id=?', [eventId]);
  if (evRow.event_date > today()) return { ok: false, msg: `Attendance is not open yet. This event is on ${fdate(evRow.event_date)}.` };
  if (evRow.event_date < today()) return { ok: false, msg: 'This event has already ended. Scanning is closed.' };
  const ex = DB.get('SELECT status,time_in FROM attendance WHERE member_id=? AND event_id=?', [m.member_id, eventId]);
  if (ex && ex.status === 'present') return { ok: true, already: true, name, code: m.member_code, time: ftime(ex.time_in), msg: `${name} is already marked present.` };
  const stamp = nowStr();
  try { await setAttendance(m.member_id, eventId, 'present', stamp); } catch (e) { return { ok: false, msg: e.message }; }
  return { ok: true, name, code: m.member_code, time: ftime(stamp), msg: `${name} marked present.` };
}

PAGES.attendance = {
  render(main) {
    if (!isAdmin()) {
      const rows = DB.all(`SELECT e.title,e.event_date,e.event_type,a.status,a.time_in FROM events e LEFT JOIN attendance a ON a.event_id=e.event_id AND a.member_id=?
        WHERE e.event_date<=? ORDER BY e.event_date DESC`, [state.user.member_id, today()]);
      main.innerHTML = head('My Attendance', 'Your attendance record for past meetings and activities.') +
        tableWrap('<th>Date</th><th>Event</th><th>Type</th><th>Status</th><th>Time in</th>',
          rows.map((r) => `<tr><td>${fdate(r.event_date)}</td><td>${esc(r.title)}</td><td>${badge(r.event_type)}</td><td>${attBadge(r.status)}</td><td>${ftime(r.time_in)}</td></tr>`).join(''), '', 'No past events yet.', 5);
      return;
    }
    const evs = DB.all('SELECT * FROM events ORDER BY event_date DESC');
    if (!state.f.attEvent || !evs.some((e) => String(e.event_id) === String(state.f.attEvent))) {
      const near = DB.get('SELECT event_id FROM events WHERE event_date=?', [today()])
        || DB.get('SELECT event_id FROM events WHERE event_date>? ORDER BY event_date LIMIT 1', [today()])
        || DB.get('SELECT event_id FROM events ORDER BY event_date DESC LIMIT 1');
      state.f.attEvent = near ? near.event_id : '';
    }
    const ev = evs.find((e) => String(e.event_id) === String(state.f.attEvent));
    // Keep the native event menu within narrow screens: long event names can
    // otherwise make the browser's option popup wider than the phone viewport.
    const compactEventLabels = window.matchMedia('(max-width: 640px)').matches;
    const picker = `<div class="attendance-event-picker"><select data-change="filter" data-key="attEvent">${opts(evs, 'event_id', (e) => {
      const label = `${fdate(e.event_date)} - ${e.title}`;
      return compactEventLabels && label.length > 36 ? `${label.slice(0, 33)}...` : label;
    }, state.f.attEvent)}</select></div>`;
    if (!ev) { main.innerHTML = head('Attendance', 'Scan member QR codes to record attendance.') + '<div class="card"><p class="empty">Create an event first in Events &amp; Calendar.</p></div>'; return; }
    const rows = DB.all(`SELECT m.member_id,m.member_code,m.first_name,m.last_name,a.status,a.time_in FROM members m
      LEFT JOIN attendance a ON a.member_id=m.member_id AND a.event_id=? WHERE m.status='active' ORDER BY m.last_name,m.first_name`, [ev.event_id]);
    const activeN = rows.length;
    const phase = ev.event_date > today() ? 'upcoming' : ev.event_date < today() ? 'ended' : 'live';
    const presentN = rows.filter((r) => r.status === 'present').length;
    main.innerHTML = head('Attendance', 'Scan member QR codes to record attendance.', picker) +
      `<div class="card"><div class="card-head"><h2>QR scanner &mdash; ${esc(ev.title)}</h2><span class="muted">${fdate(ev.event_date)}</span></div>
        ${phase === 'upcoming' ? `<p class="empty">Attendance is not open yet. Scanning opens on the day of the event (${fdate(ev.event_date)}).</p>` : ''}
        ${phase === 'ended' ? `<p class="empty">This event has ended, so scanning is closed and the scanner has been reset. ${presentN} of ${activeN} members were recorded present. The records are saved below.</p>` : ''}
        ${phase !== 'live' ? '' : `<div class="scanner-box">
        <div><div class="viewfinder" id="viewfinder"><div id="reader"></div>
          <div class="placeholder">${icon('camera')}<strong>Camera is off</strong><span class="muted">Press Start Camera, then hold a member&rsquo;s QR code in front of it.</span></div>
          <div class="corners"><i></i><i></i><i></i><i></i></div><div class="scan-line"></div></div>
          <div class="actions" style="margin-top:16px"><button id="scan-toggle" class="btn" type="button">${icon('camera')} Start Camera</button>
          <button id="scan-flip" class="btn outline" type="button" disabled>Switch camera</button>
          <label class="btn ghost" style="margin:0">Scan a photo<input id="scan-file" type="file" accept="image/*" class="hidden"></label></div>
          <p class="hint" style="margin-top:8px">Allow camera access when asked. The camera works on localhost or HTTPS only.</p></div>
        <div><div id="scan-result" class="scan-result" aria-live="polite"><span class="muted">Scan result appears here.</span></div>
        <div id="att-progress"></div>
        <form id="manual-form" class="inline-form" style="margin-top:16px"><div class="ac"><label class="sr-only" for="manual-code">Member name or code</label>
          <input id="manual-code" placeholder="Type a name or code" autocomplete="off"></div><button class="btn outline" type="submit">Mark present</button></form>
        <h3 style="margin-top:20px">Recent scans</h3><ul class="recent" id="recent"><li class="muted">Nothing scanned yet.</li></ul></div></div>`}</div>
      <div class="card"><div class="toolbar" style="justify-content:space-between"><h2>Attendance list</h2><div class="actions no-print">
        <button class="btn outline sm" data-act="csvAtt" data-id="${ev.event_id}">Export CSV</button>
        ${phase === 'upcoming' ? '' : `<button class="btn ghost sm" data-act="absentRest" data-id="${ev.event_id}" data-confirm="Mark every member without a record as absent?" data-ok="Mark absent">Mark remaining as absent</button>`}</div></div>
        ${tableWrap('<th>Code</th><th>Member</th><th>Status</th><th>Time in</th><th class="no-print">Set manually</th>',
          rows.map((r) => `<tr data-member="${r.member_code}"><td>${r.member_code}</td><td>${esc(r.first_name)} ${esc(r.last_name)}</td><td class="att-status">${attBadge(r.status)}</td><td class="att-time">${ftime(r.time_in)}</td>
          <td class="no-print"><div class="inline-form"><select id="st-${r.member_id}" aria-label="Status for ${esc(r.first_name)} ${esc(r.last_name)}"><option value="present">Present</option><option value="absent">Absent</option><option value="excused">Excused</option></select>
          <button class="btn ghost sm" data-act="setAtt" data-id="${r.member_id}">Set</button></div></td></tr>`).join(''), '', 'No members.', 5)}</div>`;
    if (phase === 'live') mountScanner(ev.event_id, rows, activeN);
  },
};

function beep(ok = true) {
  try {
    const C = window.AudioContext || window.webkitAudioContext, ctx = new C(), o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination); o.start();
    setTimeout(() => { o.stop(); ctx.close(); }, ok ? 130 : 260);
  } catch (e) {  }
  if (navigator.vibrate) navigator.vibrate(ok ? 70 : [60, 40, 60]);
}
function cameraError(err) {
  const t = String((err && (err.name || err.message)) || err);
  if (!window.isSecureContext) return 'The camera only works on localhost or HTTPS. Open the site with Live Server, or use manual entry.';
  if (/NotAllowed|Permission/i.test(t)) return 'Camera permission is blocked. Click the camera/lock icon in the address bar, allow the camera, then press Start Camera again.';
  if (/NotFound|Devices/i.test(t)) return 'No camera was found on this device. Use manual entry, or scan a photo of the QR code.';
  if (/NotReadable|Track/i.test(t)) return 'The camera is being used by another app. Close it and try again.';
  return 'The camera could not start. You can still use manual entry or scan a photo.';
}

function mountScanner(eventId, members, activeN) {
  const result = $('#scan-result'), toggle = $('#scan-toggle'), flip = $('#scan-flip'), view = $('#viewfinder'), recent = $('#recent');
  let scanner = null, running = false, facing = 'environment', lastCode = '', lastAt = 0, log = [];
  const setLabel = () => { toggle.innerHTML = `${icon('camera')} ${running ? 'Stop Camera' : 'Start Camera'}`; flip.disabled = !running; view.classList.toggle('live', running); };
  const drawProgress = () => {
    const n = one("SELECT COUNT(*) n FROM attendance WHERE event_id=? AND status='present'", [eventId]);
    $('#att-progress').innerHTML = progress({ label: 'Members present', value: n, max: activeN, text: `${n} of ${activeN}` });
    animateBars($('#att-progress'));
  };
  const handle = async (code) => {
    const d = await scanCode(code, eventId);
    result.className = 'scan-result' + (d.ok ? ' ok' : ' bad');
    result.innerHTML = d.ok ? `<strong>${esc(d.name)}</strong>${esc(d.msg)}${d.time ? ' &middot; ' + d.time : ''}` : `<strong>Not recorded</strong>${esc(d.msg)}`;
    if (d.ok && !d.already) beep(true); else if (!d.ok) beep(false);
    if (d.ok) {
      const row = $(`[data-member="${d.code}"]`);
      if (row) { $('.att-status', row).innerHTML = attBadge('present'); $('.att-time', row).textContent = d.time || ''; }
      log = [{ name: d.name, time: d.time, already: d.already }, ...log].slice(0, 5);
      recent.innerHTML = log.map((l) => `<li><span>${esc(l.name)}</span><span class="muted">${l.already ? 'already present' : 'present'} ${l.time ? '· ' + l.time : ''}</span></li>`).join('');
    }
    drawProgress();
  };
  const startCam = async () => {
    if (typeof Html5Qrcode === 'undefined') { result.className = 'scan-result bad'; result.textContent = 'The scanner library did not load. Check your internet connection and refresh.'; return; }
    if (!navigator.mediaDevices || !window.isSecureContext) { result.className = 'scan-result bad'; result.textContent = cameraError(); return; }
    scanner = scanner || new Html5Qrcode('reader');
    try {
      await scanner.start({ facingMode: facing }, { fps: 10, aspectRatio: 1, qrbox: (w, h) => { const s = Math.floor(Math.min(w, h) * 0.7); return { width: s, height: s }; } }, (text) => {
        const t = Date.now();
        if (text === lastCode && t - lastAt < 3000) return;
        lastCode = text; lastAt = t; handle(text);
      }, () => {});
      running = true; setLabel();
      result.className = 'scan-result'; result.innerHTML = '<span class="muted">Camera is on. Hold a QR code inside the frame.</span>';
    } catch (err) { running = false; setLabel(); result.className = 'scan-result bad'; result.textContent = cameraError(err); }
  };
  const stopCam = async () => { try { await scanner.stop(); } catch (e) {  } running = false; setLabel(); };
  toggle.addEventListener('click', () => (running ? stopCam() : startCam()));
  flip.addEventListener('click', async () => { facing = facing === 'environment' ? 'user' : 'environment'; await stopCam(); await startCam(); });
  $('#scan-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (typeof Html5Qrcode === 'undefined') { result.className = 'scan-result bad'; result.textContent = 'The scanner library did not load.'; return; }
    if (running) await stopCam();
    scanner = scanner || new Html5Qrcode('reader');
    try { handle(await scanner.scanFile(file, false)); }
    catch (err) { result.className = 'scan-result bad'; result.textContent = 'No QR code was found in that photo. Try a clearer, closer picture.'; }
  });
  $('#manual-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#manual-code');
    if (i.value.trim()) handle(i.value);
    i.value = '';
  });
  autocomplete($('#manual-code'), (q) => members.filter((m) => `${m.first_name} ${m.last_name} ${m.member_code}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6)
    .map((m) => ({ label: `${m.first_name} ${m.last_name}`, sub: m.member_code, code: m.member_code })), (it, input) => { input.value = ''; handle(it.code); });
  state.cleanup = async () => { if (scanner && running) { try { await scanner.stop(); } catch (e) {  } } };
  setLabel(); drawProgress();
}

actions.setAtt = async (mid) => {
  const status = $(`#st-${mid}`).value;
  try { await setAttendance(+mid, +state.f.attEvent, status, status === 'present' ? nowStr() : null); } catch (e) { toast(e.message, 'error'); }
  route();
};
actions.absentRest = async (eid) => {
  try { await DB.write('attendance.absentRest', [eid]); toast('Members without a record were marked absent.'); } catch (e) { toast(e.message, 'error'); }
  route();
};
actions.csvAtt = (eid) => {
  const rows = DB.all(`SELECT e.title,e.event_date,m.first_name||' '||m.last_name AS name,a.status,a.time_in FROM attendance a
    JOIN members m ON m.member_id=a.member_id JOIN events e ON e.event_id=a.event_id WHERE a.event_id=? ORDER BY m.last_name`, [eid]);
  downloadCSV('attendance.csv', ['Event', 'Date', 'Member', 'Status', 'Time In'], rows.map((r) => [r.title, r.event_date, r.name, r.status, r.time_in]));
};
