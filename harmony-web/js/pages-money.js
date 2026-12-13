
async function addContribution(memberId, eventId, amount, method, status, remarks, refNo, proofId, dateReceived) {
  const cid = isAdmin()
    ? (await DB.write('contribution.add', [memberId, eventId, amount, dateReceived || today(), method, status, remarks])).id
    : (await DB.write('contribution.submit', [eventId, amount, remarks])).id;
  if (proofId || refNo) await DB.write('proof.add', [cid, refNo, proofId, nowStr()]);
}

PAGES.contributions = {
  render(main) {
    const admin = isAdmin(), ev = state.f.contribEvent || '';
    let sql = `SELECT c.*,m.first_name,m.last_name,e.title,p.gcash_reference_no,p.file_path FROM contributions c
      JOIN members m ON m.member_id=c.member_id JOIN events e ON e.event_id=c.event_id
      LEFT JOIN payment_proofs p ON p.contribution_id=c.contribution_id WHERE 1=1`;
    const args = [];
    if (!admin) { sql += ' AND c.member_id=?'; args.push(state.user.member_id); }
    if (ev) { sql += ' AND c.event_id=?'; args.push(ev); }
    const rows = DB.all(sql + ' ORDER BY c.date_received DESC, c.contribution_id DESC', args);
    const total = rows.filter((r) => r.status === 'received').reduce((s, r) => s + r.amount, 0);
    const events = DB.all('SELECT event_id,title,event_date,contribution_amount FROM events ORDER BY event_date DESC');
    const members = DB.all("SELECT member_id,member_code,first_name,last_name FROM members WHERE status='active' ORDER BY last_name");
    const gq = DB.get("SELECT setting_value AS value FROM settings WHERE setting_key='gcash_qr'");

    const gcashImg = gq ? `<img class="gcash-qr" data-file="${esc(gq.value)}" alt="Chapter GCash QR code" title="Click to enlarge">`
      : `<img class="gcash-qr" src="assets/gcash-qr.jpg" data-zoom="self" data-title="Chapter GCash QR code" alt="Chapter GCash QR code" title="Click to enlarge">`;
    const gcashCard = `<div class="card"><h2>Pay with GCash</h2>${gcashImg}
      <div class="actions" style="justify-content:center"><button class="btn outline sm" type="button" data-act="bigGcash">${icon('expand')} Enlarge</button>
        <button class="btn outline sm" type="button" data-act="dlGcash">${icon('download')} Save QR</button></div>
      ${admin ? '' : `<ol class="steps"><li><span>Open <strong>GCash</strong> and tap <strong>Pay QR</strong> (or <strong>Send &gt; QR</strong>). Scan this QR code, or tap <em>Upload QR</em> and pick the saved image.</span></li>
        <li><span>Enter the amount for your event and send it.</span></li><li><span>Screenshot the GCash receipt and submit it in <strong>Submit payment proof</strong>.</span></li></ol>`}
      ${admin ? `<form data-form="gcashQr" style="margin-top:16px">${field('Upload a new GCash QR image', '<input type="file" name="qr" accept="image/*" required>')}
        <div class="form-actions"><button class="btn outline" type="submit">Save new QR</button>${gq ? '<button class="btn ghost" type="button" data-act="resetGcash" data-confirm="Go back to the default GCash QR code?" data-ok="Use default">Use default QR</button>' : ''}</div></form>` : ''}</div>`;

    const formCard = admin
      ? `<div class="card"><h2>Record contribution</h2><form data-form="contribAdd"><div class="form-grid">
          ${field('Member', '<input id="pay-member" name="member_name" required placeholder="Type a name or member code" autocomplete="off"><input type="hidden" name="member_id">')}
          ${field('Event type', `<input name="event_type" list="pay-types" required placeholder="Type or pick one" autocomplete="off" data-etype data-change="typeAmount">
          <datalist id="pay-types">${EVENT_TYPES.map((t) => `<option value="${t}">`).join('')}</datalist><span class="hint">Only Community Service, Event, or Meeting.</span>
          <div class="due-box hidden" id="due-box"></div>`)}
          ${field('Amount (₱)', '<input type="number" step="0.01" min="0.01" name="amount" required id="pay-amount">')}
          ${field('Date received', `<input type="date" name="date_received" value="${today()}" max="${today()}" data-rule="notfuture">`)}
          ${field('Method', '<select name="payment_method"><option>Cash</option><option>GCash</option></select>')}
          ${field('Status', '<select name="status"><option value="received">Received</option><option value="pending">Pending</option></select>')}
          ${field('GCash reference no.', '<input name="reference_no" data-rule="ref" inputmode="numeric" placeholder="13 digits (optional)">')}
          ${field('Proof (optional)', '<input type="file" name="proof" accept="image/*,.pdf">')}
          ${field('Remarks', '<input name="remarks">', true)}
        </div><div class="form-actions"><button class="btn" type="submit">Save contribution</button></div></form></div>`
      : `<div class="card"><h2>Submit payment proof</h2><form data-form="contribPay"><div class="form-grid">
          ${field('Event type', `<input name="event_type" list="pay-types" required placeholder="Type or pick one" autocomplete="off" data-etype data-change="typeAmount">
          <datalist id="pay-types">${EVENT_TYPES.map((t) => `<option value="${t}">`).join('')}</datalist><span class="hint">Only Community Service, Event, or Meeting.</span>
          <div class="due-box hidden" id="due-box"></div>`, true)}
          ${field('Amount paid (₱)', '<input type="number" step="0.01" min="0.01" name="amount" id="pay-amount" required>')}
          ${field('GCash reference no.', '<input name="reference_no" data-rule="ref" inputmode="numeric" placeholder="13 digits (optional)">')}
          ${field('Payment screenshot', `<input type="file" name="proof" id="proof-input" accept="image/*" data-preview="proof-preview" required>
            <span class="hint">Choose a file, or press Ctrl+V to paste a copied screenshot. <span id="paste-note" class="gold"></span></span>
            <img id="proof-preview" class="preview" alt="Proof preview">`, true)}
          ${field('Remarks (optional)', '<input name="remarks">', true)}
        </div><div class="form-actions"><button class="btn" type="submit">Submit proof</button></div></form></div>`;

    main.innerHTML = head(admin ? 'Contributions' : 'My Contributions', 'Payments for chapter events, with proof of payment.') +
      `<div class="grid-2" style="margin-bottom:24px">${gcashCard}${formCard}</div>
      <div class="toolbar"><select data-change="filter" data-key="contribEvent"><option value="">All events</option>${opts(events, 'event_id', (e) => e.title, ev)}</select>
        ${admin ? '<button class="btn outline sm" data-act="csvContrib">Export CSV</button>' : ''}</div>` +
      tableWrap(`<th>Date</th>${admin ? '<th>Member</th>' : ''}<th>Event</th><th>Method</th><th>Reference</th><th>Proof</th><th>Status</th><th class="num">Amount</th>${admin ? '<th></th>' : ''}`,
        rows.map((c) => `<tr><td>${fdate(c.date_received)}</td>${admin ? `<td>${esc(c.first_name)} ${esc(c.last_name)}</td>` : ''}<td>${esc(c.title)}</td><td>${c.payment_method}</td>
          <td>${esc(c.gcash_reference_no || '-')}</td><td>${viewLink(c.file_path)}</td><td>${badge(c.status, c.status === 'received' ? 'solid' : '')}</td><td class="num">${peso(c.amount)}</td>
          ${admin ? `<td class="actions-cell"><button class="btn outline sm" data-act="togglePay" data-id="${c.contribution_id}">${c.status === 'received' ? 'Mark pending' : 'Mark received'}</button>
          <button class="btn ghost sm" data-act="delPay" data-id="${c.contribution_id}" data-confirm="Delete this contribution?" data-ok="Delete">Delete</button></td>` : ''}</tr>`).join(''),
        `<tr><td colspan="${admin ? 7 : 6}">Total received</td><td class="num">${peso(total)}</td>${admin ? '<td></td>' : ''}</tr>`, 'No contributions yet.', admin ? 9 : 7);

    const pm = $('#pay-member');
    if (admin && pm) {
      const hid = $('[name=member_id]', pm.closest('form'));
      pm.addEventListener('input', () => { hid.value = ''; });
      autocomplete(pm, (q) => members.filter((m) => `${m.last_name} ${m.first_name} ${m.member_code}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8)
        .map((m) => ({ id: m.member_id, label: `${m.last_name}, ${m.first_name}`, sub: m.member_code })), (it) => { pm.value = it.label; hid.value = it.id; setFieldError(pm, ''); });
    }

    const input = $('#proof-input');
    if (input) {
      const onPaste = (e) => {
        const f = [...(e.clipboardData ? e.clipboardData.files : [])].find((x) => x.type.startsWith('image/'));
        if (!f) return;
        const dt = new DataTransfer();
        dt.items.add(new File([f], `pasted-${Date.now()}.png`, { type: f.type }));
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        $('#paste-note').textContent = 'Screenshot pasted.';
      };
      document.addEventListener('paste', onPaste);
      state.cleanup = () => document.removeEventListener('paste', onPaste);
    }
  },
};
function eventForType(typed) {
  const type = EVENT_TYPES.find((x) => x.toLowerCase() === String(typed || '').trim().toLowerCase());
  if (!type) return { type: null, event: null };
  const event = DB.get('SELECT event_id,title,contribution_amount FROM events WHERE event_type=? AND event_date>=? ORDER BY event_date ASC, event_id ASC LIMIT 1', [type, today()])
    || DB.get('SELECT event_id,title,contribution_amount FROM events WHERE event_type=? ORDER BY event_date DESC, event_id DESC LIMIT 1', [type]);
  return { type, event };
}
changes.typeAmount = (inp) => {
  const { event } = eventForType(inp.value), amt = event && event.contribution_amount, box = $('#due-box'), input = $('#pay-amount');
  if (amt && input) input.value = amt;
  if (box) { box.classList.toggle('hidden', !amt); box.innerHTML = amt ? `Amount due for ${esc(event.title)}: <strong>${peso(amt)}</strong>` : ''; }
  if (input && input.closest('.field').classList.contains('invalid')) setFieldError(input, fieldMessage(input));
};
actions.bigGcash = () => { const i = $('.gcash-qr'); if (i) showImage(i.src, 'Chapter GCash QR code', 'Harmony-GCash-QR.jpg'); };
actions.dlGcash = () => { const i = $('.gcash-qr'); if (i) downloadDataURL(i.src, 'Harmony-GCash-QR.jpg'); };
actions.resetGcash = async () => { try { await DB.write('gcash.reset'); toast('Default GCash QR restored.'); } catch (e) { toast(e.message, 'error'); } route(); };
forms.gcashQr = async (f) => {
  const id = await saveFile(new FormData(f).get('qr'));
  if (!id) return toast('Please choose an image file.', 'error');
  try { await DB.write('gcash.set', [id]); toast('GCash QR code updated.'); } catch (e) { toast(e.message, 'error'); }
  route();
};
forms.contribAdd = async (f) => {
  const fd = new FormData(f), amount = money(fd.get('amount'));
  if (!amount) return toast('Enter a valid amount.', 'error');
  if (!fd.get('member_id')) { setFieldError($('#pay-member', f), 'Please pick a member from the list.'); return toast('Please pick a member from the list.', 'error'); }
  const pick = eventForType(fd.get('event_type'));
  if (!pick.type) return toast('Event type must be Community Service, Event, or Meeting.', 'error');
  if (!pick.event) return toast(`There is no "${pick.type}" yet. Add one in Events & Calendar first.`, 'error');
  try {
    await addContribution(+fd.get('member_id'), pick.event.event_id, amount, fd.get('payment_method') === 'GCash' ? 'GCash' : 'Cash',
      fd.get('status') === 'pending' ? 'pending' : 'received', fd.get('remarks'), fd.get('reference_no'), await saveFile(fd.get('proof')), fd.get('date_received'));
    toast('Contribution recorded.');
  } catch (e) { toast(e.message, 'error'); }
  route();
};
forms.contribPay = async (f) => {
  const fd = new FormData(f), amount = money(fd.get('amount')), file = fd.get('proof');
  if (!amount || !file || !file.size) return toast('Enter the amount and upload or paste your GCash screenshot.', 'error');
  const pick = eventForType(fd.get('event_type'));
  if (!pick.type) return toast('Event type must be Community Service, Event, or Meeting.', 'error');
  if (!pick.event) return toast(`There is no "${pick.type}" yet. Please ask an admin to add one.`, 'error');
  try {
    await addContribution(state.user.member_id, pick.event.event_id, amount, 'GCash', 'pending', fd.get('remarks'), fd.get('reference_no'), await saveFile(file));
    toast('Payment proof submitted. An admin will mark it as received.');
  } catch (e) { toast(e.message, 'error'); }
  route();
};
actions.togglePay = async (id) => { try { await DB.write('contribution.toggle', [id]); } catch (e) { toast(e.message, 'error'); } route(); };
actions.delPay = async (id) => { try { await DB.write('contribution.delete', [id]); toast('Contribution deleted.'); } catch (e) { toast(e.message, 'error'); } route(); };
actions.csvContrib = () => {
  const rows = DB.all(`SELECT c.date_received,m.first_name||' '||m.last_name AS name,e.title,c.amount,c.payment_method,c.status,p.gcash_reference_no FROM contributions c
    JOIN members m ON m.member_id=c.member_id JOIN events e ON e.event_id=c.event_id LEFT JOIN payment_proofs p ON p.contribution_id=c.contribution_id ORDER BY c.date_received`);
  downloadCSV('contributions.csv', ['Date', 'Member', 'Event', 'Amount', 'Method', 'Status', 'Reference No.'], rows.map((r) => Object.values(r)));
};

PAGES.expenses = {
  admin: true,
  render(main, arg) {
    const ex = arg ? DB.get('SELECT * FROM expenses WHERE expense_id=?', [arg]) : null;
    const ev = state.f.expEvent || '';
    const events = DB.all('SELECT event_id,title,event_date,event_type FROM events ORDER BY event_date DESC');
    const curType = ex ? (events.find((e) => e.event_id === ex.event_id) || {}).event_type || '' : '';
    const cats = DB.all('SELECT * FROM expense_categories ORDER BY category_name');
    const rows = DB.all(`SELECT x.*,e.title,k.category_name FROM expenses x JOIN events e ON e.event_id=x.event_id
      LEFT JOIN expense_categories k ON k.category_id=x.category_id ${ev ? 'WHERE x.event_id=?' : ''} ORDER BY x.expense_date DESC, x.expense_id DESC`, ev ? [ev] : []);
    const rc = {};
    DB.all('SELECT * FROM receipts').forEach((r) => (rc[r.expense_id] = (rc[r.expense_id] || []).concat(r)));
    const v = (k, d = '') => esc(ex && ex[k] != null ? ex[k] : d);
    const saved = ex ? (rc[ex.expense_id] || []) : [];
    main.innerHTML = head(ex ? 'Edit Expense' : 'Expenses', 'Upload a receipt photo and the details are filled in automatically.') +
      `<div class="card"><h2>${ex ? 'Expense details' : 'Add expense from receipt'}</h2><form data-form="expense"><input type="hidden" name="id" value="${ex ? ex.expense_id : ''}"><input type="hidden" name="event_id" value="${ex ? ex.event_id : ''}"><input type="hidden" name="orig_type" value="${esc(curType)}">
        <input type="hidden" id="extracted_text" name="extracted_text"><div class="form-grid">
        ${field(`Receipt photo${ex ? ' (add another)' : ''}`, `<input type="file" id="receipt-input" name="receipts" accept="image/*,.pdf" multiple data-change="ocr" data-preview="receipt-preview">
          <div id="ocr-status" class="ocr-status"></div><img id="receipt-preview" class="preview" alt="Receipt preview">
          <span class="hint">The first image is read automatically. Always check the amount, date, and items before saving.</span>`, true)}
        ${field('Event type', `<input id="exp-type" name="event_type" list="exp-types" required value="${esc(curType)}" placeholder="Type or pick one" autocomplete="off" data-etype>
          <datalist id="exp-types">${EVENT_TYPES.map((t) => `<option value="${t}">`).join('')}</datalist><span class="hint">Only Community Service, Event, or Meeting.</span>`)}
        ${field('Category', `<input id="exp-cat" name="category_name" list="exp-cats" value="${esc((cats.find((c) => ex && c.category_id === ex.category_id) || {}).category_name || '')}" placeholder="Type or pick one" autocomplete="off" data-ecat>
          <datalist id="exp-cats">${cats.map((c) => `<option value="${esc(c.category_name)}">`).join('')}</datalist><span class="hint">Optional. Pick from the list.</span>`)}
        ${field('Store / seller', `<input id="store_name" name="store_name" value="${v('store_name')}">`)}
        ${field('Date', `<input type="date" id="expense_date" name="expense_date" value="${v('expense_date', today())}" required>`)}
        ${field('Total amount (₱)', `<input type="number" step="0.01" min="0.01" id="amount" name="amount" value="${v('amount')}" required>`)}
        ${field('Purpose', `<input name="purpose" value="${v('purpose')}">`)}
        ${field('Items purchased', `<textarea id="item_description" name="item_description">${v('item_description')}</textarea>`, true)}
        </div>${saved.length ? `<p class="hint" style="margin-top:16px">Saved receipts: ${saved.map((r, i) => `<a href="#" data-view="${esc(r.file_path)}">Receipt ${i + 1}</a>`).join(', ')}</p>` : ''}
        <div class="form-actions"><button class="btn" type="submit">${ex ? 'Save changes' : 'Save expense'}</button>${ex ? '<a class="btn ghost" href="#/expenses">Cancel</a>' : ''}</div></form></div>` +
      (ex ? '' : `<div class="toolbar"><select data-change="filter" data-key="expEvent"><option value="">All events</option>${opts(events, 'event_id', (e) => e.title, ev)}</select>
        <button class="btn outline sm" data-act="csvExp">Export CSV</button></div>` +
        tableWrap('<th>Date</th><th>Event</th><th>Category</th><th>Store</th><th>Items / purpose</th><th>Receipt</th><th class="num">Amount</th><th></th>',
          rows.map((r) => `<tr><td>${fdate(r.expense_date)}</td><td>${esc(r.title)}</td><td>${esc(r.category_name || '-')}</td><td>${esc(r.store_name || '-')}</td>
            <td>${esc(r.item_description || '-')}${r.purpose ? `<br><span class="muted">${esc(r.purpose)}</span>` : ''}</td>
            <td>${(rc[r.expense_id] || []).map((x) => viewLink(x.file_path)).join(' ') || '-'}</td><td class="num">${peso(r.amount)}</td>
            <td class="actions-cell"><a class="btn ghost sm" href="#/expenses/${r.expense_id}">Edit</a>
            <button class="btn ghost sm" data-act="delExp" data-id="${r.expense_id}" data-confirm="Delete this expense and its receipts?" data-ok="Delete">Delete</button></td></tr>`).join(''),
          `<tr><td colspan="6">Total expenses</td><td class="num">${peso(rows.reduce((s, r) => s + r.amount, 0))}</td><td></td></tr>`, 'No expenses recorded yet.', 8));
  },
};
document.addEventListener('input', (e) => {
  const t = e.target.closest && e.target.closest('[data-etype]');
  if (!t) return;
  const type = EVENT_TYPES.find((x) => x.toLowerCase() === t.value.trim().toLowerCase());
  setFieldError(t, t.value.trim() && !type ? 'Choose Community Service, Event, or Meeting only.' : '');
});
document.addEventListener('input', (e) => {
  const t = e.target.closest && e.target.closest('[data-ecat]');
  if (!t) return;
  const ok = !t.value.trim() || DB.get('SELECT 1 x FROM expense_categories WHERE LOWER(category_name)=LOWER(?)', [t.value.trim()]);
  setFieldError(t, ok ? '' : 'Please choose a category from the list.');
});
forms.expense = async (f) => {
  const fd = new FormData(f), amount = money(fd.get('amount'));
  const typed = String(fd.get('event_type') || '').trim();
  if (typed && !EVENT_TYPES.some((x) => x.toLowerCase() === typed.toLowerCase())) return toast('Event type must be Community Service, Event, or Meeting.', 'error');
  const type = EVENT_TYPES.find((x) => x.toLowerCase() === typed.toLowerCase());
  if (!type) return toast('Please choose an event type: Community Service, Event, or Meeting.', 'error');
  const catName = String(fd.get('category_name') || '').trim();
  const cat = catName ? DB.get('SELECT category_id FROM expense_categories WHERE LOWER(category_name)=LOWER(?)', [catName]) : null;
  if (catName && !cat) return toast('Please choose a category from the list.', 'error');
  let eventId = fd.get('event_id');
  if (!eventId || type !== fd.get('orig_type')) {
    const e = DB.get('SELECT event_id FROM events WHERE event_type=? ORDER BY event_date DESC, event_id DESC LIMIT 1', [type]);
    if (!e) return toast(`There is no "${type}" yet. Add one in Events & Calendar first.`, 'error');
    eventId = e.event_id;
  }
  if (!amount || !fd.get('expense_date')) return toast('Date and a valid amount are required.', 'error');
  const p = [+eventId, cat ? cat.category_id : null, fd.get('store_name'), fd.get('item_description'), amount, fd.get('expense_date'), fd.get('purpose')];
  let id = fd.get('id');
  try {
    if (id) await DB.write('expense.update', [...p, id]);
    else id = (await DB.write('expense.add', p)).id;
    let first = true;
    for (const file of fd.getAll('receipts')) {
      const fid = await saveFile(file);
      if (fid) { await DB.write('receipt.add', [id, file.name, fid, first ? fd.get('extracted_text') : null, nowStr()]); first = false; }
    }
    toast(fd.get('id') ? 'Expense updated.' : 'Expense saved.');
  } catch (e) { return toast(e.message, 'error'); }
  go('#/expenses');
};
actions.delExp = async (id) => { try { await DB.write('expense.delete', [id]); toast('Expense deleted.'); } catch (e) { toast(e.message, 'error'); } route(); };
actions.csvExp = () => {
  const rows = DB.all(`SELECT x.expense_date,e.title,k.category_name,x.store_name,x.item_description,x.amount,x.purpose FROM expenses x
    JOIN events e ON e.event_id=x.event_id LEFT JOIN expense_categories k ON k.category_id=x.category_id ORDER BY x.expense_date`);
  downloadCSV('expenses.csv', ['Date', 'Event', 'Category', 'Store', 'Items', 'Amount', 'Purpose'], rows.map((r) => Object.values(r)));
};

changes.ocr = async (input) => {
  const file = input.files[0], status = $('#ocr-status');
  if (!file || !file.type.startsWith('image/')) return;
  if (typeof Tesseract === 'undefined') { status.textContent = 'OCR library failed to load. Please fill in the details manually.'; return; }
  const bar = (p) => { status.innerHTML = progress({ label: 'Reading receipt...', value: p, max: 100, text: p + '%' }); animateBars(status); };
  bar(0);
  try {
    const { data } = await Tesseract.recognize(file, 'eng', { logger: (m) => { if (m.status === 'recognizing text') bar(Math.round(m.progress * 100)); } });
    const info = parseReceipt(data.text);
    [['store_name', info.store], ['amount', info.amount], ['expense_date', info.date], ['item_description', info.items]].forEach(([id, val]) => { if (val) $('#' + id).value = val; });
    $('#extracted_text').value = data.text;
    status.textContent = 'Done. Please check the filled-in details and correct them if needed before saving.';
  } catch (e) { status.textContent = 'Could not read the receipt. Please fill in the details manually.'; }
};
function parseReceipt(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const store = (lines.find((l) => /[A-Za-z]{3,}/.test(l)) || '').replace(/[^A-Za-z0-9 &'.\-]/g, '').trim();
  const num = (s) => parseFloat(s.replace(/,/g, ''));
  let amount = '';
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/(grand\s*total|total\s*due|amount\s*due|total|amount)[^0-9]{0,15}([\d,]+\.\d{2})/i);
    if (m && !/sub\s*total/i.test(lines[i])) { amount = num(m[2]); break; }
  }
  if (!amount) { const all = (text.match(/\d[\d,]*\.\d{2}/g) || []).map(num).filter((n) => !isNaN(n)); if (all.length) amount = Math.max(...all); }
  const items = lines.filter((l) => /\d[\d,]*\.\d{2}\s*$/.test(l) && !/total|cash|change|tax|vat|tender|amount|discount/i.test(l)).map((l) => l.replace(/\s+/g, ' ')).slice(0, 12).join('; ');
  return { store, amount: amount ? Number(amount).toFixed(2) : '', date: findDate(text), items };
}
function findDate(text) {
  const mon = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  let m = text.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = text.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
  if (m) { let a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000; if (a > 12) [a, b] = [b, a]; return `${y}-${pad(a)}-${pad(b)}`; }
  m = text.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i);
  return m ? `${m[3]}-${pad(mon[m[1].toLowerCase()])}-${pad(m[2])}` : '';
}
