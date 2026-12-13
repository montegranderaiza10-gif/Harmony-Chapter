PAGES.reports = {
  admin: true,
  render(main) {
    const ev = state.f.repEvent || '';
    const events = DB.all('SELECT event_id,title,event_date FROM events ORDER BY event_date DESC');
    const summary = DB.all(EVENT_SUMMARY + (ev ? ' WHERE e.event_id=?' : '') + ' ORDER BY e.event_date DESC', ev ? [ev] : []);
    const totalEvents = ev ? 1 : one('SELECT COUNT(*) n FROM events WHERE event_date<=?', [today()]);
    const att = DB.all(`SELECT m.member_code,m.first_name,m.last_name,COALESCE(SUM(a.status='present'),0) p,COALESCE(SUM(a.status='excused'),0) ex
      FROM members m LEFT JOIN attendance a ON a.member_id=m.member_id AND ${ev ? 'a.event_id=?' : 'a.event_id IN (SELECT event_id FROM events WHERE event_date<=?)'}
      WHERE m.status='active' GROUP BY m.member_id ORDER BY m.last_name`, [ev || today()]);
    const collected = summary.reduce((s, r) => s + r.collected, 0), spent = summary.reduce((s, r) => s + r.spent, 0);
    main.innerHTML = head('Reports', 'Contributions, expenses, remaining balances, and attendance.', '<button class="btn" onclick="window.print()">Print report</button>') +
      `<div class="toolbar no-print"><select data-change="filter" data-key="repEvent"><option value="">All events</option>${opts(events, 'event_id', (e) => `${fdate(e.event_date)} - ${e.title}`, ev)}</select>
        <button class="btn outline sm" data-act="csvContrib">Contributions CSV</button><button class="btn outline sm" data-act="csvExp">Expenses CSV</button>
        ${ev ? `<button class="btn outline sm" data-act="csvAtt" data-id="${ev}">Attendance CSV</button>` : ''}</div>
      <div class="stats">${[['Total collected', peso(collected)], ['Total expenses', peso(spent)], ['Remaining balance', peso(collected - spent)]]
        .map(([l, v]) => `<div class="stat"><span>${l}</span><strong>${v}</strong></div>`).join('')}</div>
      <div class="grid-2" style="margin-bottom:24px"><div class="card"><h2>Expenses by category</h2><div id="rep-exp"></div></div>
        <div class="card"><h2>Attendance</h2><div id="rep-att"></div></div></div>
      <div class="card"><h2>Financial summary per event</h2>${tableWrap('<th>Date</th><th>Event</th><th>Type</th><th class="num">Collected</th><th class="num">Expenses</th><th class="num">Balance</th>',
        summary.map((s) => `<tr><td>${fdate(s.event_date)}</td><td>${esc(s.title)}</td><td>${badge(s.event_type)}</td><td class="num">${peso(s.collected)}</td><td class="num">${peso(s.spent)}</td><td class="num">${peso(s.collected - s.spent)}</td></tr>`).join(''),
        `<tr><td colspan="3">Total</td><td class="num">${peso(collected)}</td><td class="num">${peso(spent)}</td><td class="num">${peso(collected - spent)}</td></tr>`, 'No events yet.', 6)}</div>
      <div class="card"><h2>Attendance summary per member (${totalEvents} event${totalEvents === 1 ? '' : 's'})</h2>${tableWrap('<th>Code</th><th>Member</th><th class="num">Present</th><th class="num">Excused</th><th class="num">Absent</th><th class="num">Rate</th>',
        att.map((r) => `<tr><td>${r.member_code}</td><td>${esc(r.first_name)} ${esc(r.last_name)}</td><td class="num">${r.p}</td><td class="num">${r.ex}</td>
          <td class="num">${Math.max(totalEvents - r.p - r.ex, 0)}</td><td class="num">${totalEvents ? Math.round((r.p * 100) / totalEvents) : 0}%</td></tr>`).join(''), '', 'No members yet.', 6)}</div>`;
    const cats = DB.all(`SELECT COALESCE(k.category_name,'Uncategorized') AS label, SUM(x.amount) AS value FROM expenses x
      LEFT JOIN expense_categories k ON k.category_id=x.category_id ${ev ? 'WHERE x.event_id=?' : ''} GROUP BY label ORDER BY value DESC`, ev ? [ev] : []);
    Charts.donut($('#rep-exp'), { title: 'Expenses by category', items: cats, fmt: peso, unit: 'Total spent' });
    const tp = att.reduce((s, r) => s + r.p, 0), tx = att.reduce((s, r) => s + r.ex, 0);
    Charts.donut($('#rep-att'), { title: 'Attendance', unit: 'Records', fmt: String,
      items: [{ label: 'Present', value: tp }, { label: 'Excused', value: tx }, { label: 'Absent / no record', value: Math.max(totalEvents * att.length - tp - tx, 0) }] });
  },
};
