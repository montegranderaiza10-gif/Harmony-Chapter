const PAGES = {};
const actions = {};
const forms = {};
const changes = {};
const state = { user: null, f: {}, cleanup: null };
const EVENT_TYPES = ['Meeting', 'Event', 'Community Service'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const peso = (v) => '₱' + Number(v || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nowStr = () => { const d = new Date(); return `${today()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const MONTHS_S = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fdate = (v) => { if (!v) return ''; const [y, m, d] = String(v).slice(0, 10).split('-'); return `${MONTHS_S[+m - 1]} ${d}, ${y}`; };
const ftime = (v) => { if (!v || !String(v).includes(' ')) return ''; const [h, mi] = v.split(' ')[1].split(':'); return `${pad(h % 12 || 12)}:${mi} ${h >= 12 ? 'PM' : 'AM'}`; };
const money = (v) => { const n = parseFloat(String(v ?? '').replace(/[₱,]/g, '')); return n > 0 ? n : null; };
const isAdmin = () => state.user && state.user.role === 'admin';

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  members: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4"/>',
  events: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  attendance: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 12l3 3 5-6"/>',
  contributions: '<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 10v.01M18 15v.01"/>',
  expenses: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  excuses: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  feed: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  reports: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

function toast(msg, type = 'info') {
  const t = document.createElement('div');
  t.className = 'toast' + (type === 'error' ? ' error' : '');
  t.textContent = msg;
  $('#toast').appendChild(t);
  setTimeout(() => t.remove(), 4600);
}

const Theme = {
  get() { return document.documentElement.getAttribute('data-theme') || 'dark'; },
  set(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('harmony-theme', t); } catch (e) {  }
    $$('.theme-btn').forEach((b) => { b.setAttribute('aria-pressed', String(t === 'dark')); b.title = t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'; });
    document.dispatchEvent(new Event('themechange'));
  },
  toggle() { Theme.set(Theme.get() === 'dark' ? 'light' : 'dark'); },
  init() {
    let t = 'dark';
    try { t = localStorage.getItem('harmony-theme') || 'dark'; } catch (e) {  }
    Theme.set(t === 'light' ? 'light' : 'dark');
  },
};
const themeBtn = (cls = 'btn ghost sm') =>
  `<button type="button" class="${cls} theme-btn" data-act="theme" aria-label="Toggle light or dark mode" aria-pressed="${Theme.get() === 'dark'}" title="Toggle light / dark mode">${icon('sun').replace('<svg', '<svg class="sun"')}${icon('moon').replace('<svg', '<svg class="moon"')}</button>`;
actions.theme = () => Theme.toggle();

const badge = (t, cls = '') => `<span class="badge ${cls}">${esc(t)}</span>`;
const attBadge = (s) => badge(s || 'no record', s === 'present' ? 'solid' : s ? '' : 'dim');
const head = (title, sub = '', act = '') =>
  `<div class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div><div class="actions">${act}</div></div>`;

let fieldSeq = 0;
function field(label, input, full = false) {
  const ctl = (input.match(/<(?:input|select|textarea)\b[^>]*>/) || [''])[0];
  let id = (ctl.match(/\sid="([^"]+)"/) || [])[1];
  if (!id) { id = 'fld' + ++fieldSeq; input = input.replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`); }
  const req = /\srequired\b/.test(ctl) ? '<span class="req" aria-hidden="true"> *</span>' : '';
  return `<div class="field ${full ? 'full' : ''}"><label for="${id}">${label}${req}</label>${input}<span class="field-error" role="alert"></span></div>`;
}
const opts = (rows, val, label, sel) =>
  rows.map((r) => `<option value="${esc(r[val])}" ${String(r[val]) === String(sel) ? 'selected' : ''}>${esc(label(r))}</option>`).join('');
const tableWrap = (headHtml, bodyHtml, foot = '', empty = '', cols = 1) =>
  `<div class="table-wrap"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml || `<tr><td colspan="${cols}" class="empty">${empty}</td></tr>`}</tbody>${foot ? `<tfoot>${foot}</tfoot>` : ''}</table></div>`;
const highlight = (text, q) => {
  const s = esc(text);
  if (!q) return s;
  const i = String(text).toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return s;
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
};

function labelTables(root = document) {
  $$('.table-wrap > table', root).forEach((t) => {
    if (t.closest('.table-view')) return;
    t.classList.add('stack');
    const heads = $$('thead th', t).map((th) => th.textContent.trim());
    $$('tbody tr, tfoot tr', t).forEach((tr) => {
      let col = 0;
      [...tr.children].forEach((td) => {
        if (heads[col] && td.colSpan === 1) td.setAttribute('data-label', heads[col]);
        col += td.colSpan || 1;
      });
    });
  });
}

function progress({ label, value, max, text, mini = false }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return `<div class="progress${mini ? ' mini' : ''}${pct >= 100 ? ' done' : ''}" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
    <div class="progress-top"><span>${esc(label)}</span><strong>${text != null ? esc(text) : pct + '%'}</strong></div>
    <div class="progress-track"><div class="progress-fill" data-pct="${pct}"></div></div></div>`;
}
function animateBars(root = document) {
  requestAnimationFrame(() => requestAnimationFrame(() => $$('.progress-fill[data-pct]', root).forEach((b) => { b.style.width = b.dataset.pct + '%'; })));
}

const modals = [];
function openModal({ title = '', body = '', foot = '', wide = false, onClose } = {}) {
  const prev = document.activeElement;
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `<div class="modal-dialog${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1">
    <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="modal-x" aria-label="Close">&times;</button></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  const dlg = $('.modal-dialog', el);
  const api = {
    el, dlg,
    close() {
      if (!el.isConnected) return;
      el.remove();
      modals.splice(modals.indexOf(api), 1);
      if (!modals.length) document.body.style.overflow = '';
      if (prev && prev.focus) prev.focus();
      if (onClose) onClose();
    },
  };
  modals.push(api);
  el.addEventListener('mousedown', (e) => { if (e.target === el) api.close(); });
  $('.modal-x', el).addEventListener('click', api.close);
  $$('[data-close]', el).forEach((b) => b.addEventListener('click', api.close));
  (($('[data-autofocus]', el)) || dlg).focus();
  animateBars(el);
  return api;
}
document.addEventListener('keydown', (e) => {
  const m = modals[modals.length - 1];
  if (!m) return;
  if (e.key === 'Escape') { e.preventDefault(); m.close(); }
  if (e.key === 'Tab') {
    const f = $$('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])', m.dlg).filter((x) => !x.disabled);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === m.dlg)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
function confirmModal(message, { okText = 'Confirm', title = 'Please confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    let answer = false;
    const m = openModal({
      title, body: `<p>${esc(message)}</p>`,
      foot: `<button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn ${danger ? 'danger' : ''}" data-ok data-autofocus>${esc(okText)}</button>`,
      onClose: () => resolve(answer),
    });
    $('[data-ok]', m.el).addEventListener('click', () => { answer = true; m.close(); });
  });
}
function showImage(src, title = 'Preview', name = 'image', pdf = src.startsWith('data:application/pdf')) {
  openModal({
    title, wide: true, body: pdf ? `<iframe src="${src}" title="${esc(title)}"></iframe>` : `<img src="${src}" alt="${esc(title)}">`,
    foot: `<a class="btn outline" href="${src}" download="${esc(name)}">${icon('download')} Download</a><button type="button" class="btn ghost" data-close>Close</button>`,
  });
}

function fileToDataURL(file, maxW = 1100) {
  return new Promise((resolve) => {
    if (!file || !file.size) return resolve(null);
    if (!file.type.startsWith('image/')) {
      if (file.size > 4e6) { toast('PDF is too large (max 4 MB).', 'error'); return resolve(null); }
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.readAsDataURL(file);
      return;
    }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
async function saveFile(file) {
  const data = await fileToDataURL(file);
  if (!data) return null;
  return 'f' + (await DB.write('file.add', [file.name || 'file', data])).id;
}
const fileUrl = (id) => (id ? '/api/file/' + String(id).replace(/^f/, '') : null);
const hydrate = (root = document) => $$('[data-file]', root).forEach((img) => { const u = fileUrl(img.dataset.file); if (u) img.src = u; });
const viewLink = (id) => (id ? `<a href="#" data-view="${esc(id)}">View</a>` : '-');
async function viewFile(id) {
  const u = fileUrl(id);
  try {
    const r = await fetch(u, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('missing');
    const type = r.headers.get('Content-Type') || '';
    showImage(u, 'Attachment', 'harmony-file', type.includes('pdf'));
  } catch (e) { toast('File not found.', 'error'); }
}

function downloadCSV(name, header, rows) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
}
function downloadDataURL(url, name) {
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

const RULES = {
  name: { ok: (v) => /^[\p{L} .'-]{2,}$/u.test(v), msg: 'Use letters only (at least 2 characters).' },
  phone: { ok: (v) => /^(\+?63|0)9\d{9}$/.test(v.replace(/[\s-]/g, '')), msg: 'Enter a valid mobile number, e.g. 09171234567.' },
  username: { ok: (v) => /^[A-Za-z0-9_.-]{3,30}$/.test(v), msg: 'Use 3-30 letters, numbers, dot, dash or underscore (no spaces).' },
  password: { ok: (v) => v.length >= 6, msg: 'Password must be at least 6 characters.' },
  ref: { ok: (v) => v.replace(/\s/g, '').length === 13 && /^[0-9 ]+$/.test(v), msg: 'The GCash reference number has 13 digits.' },
  reason: { ok: (v) => v.trim().length >= 10, msg: 'Please write at least 10 characters.' },
  notfuture: { ok: (v) => v <= today(), msg: 'This date has not happened yet. Choose today or an earlier date.' },
  future: { ok: (v) => v >= today(), msg: 'Past dates are not allowed.' },
};
function fieldMessage(el) {
  if (el.disabled || el.type === 'hidden') return '';
  const v = el.type === 'file' ? '' : String(el.value ?? '');
  if (el.type === 'file') {
    const f = el.files && el.files[0];
    if (el.required && !f) return el.dataset.msgRequired || 'Please choose a file.';
    if (f && /image/.test(el.accept || '') && !/pdf/.test(el.accept || '') && !f.type.startsWith('image/')) return 'This file must be an image.';
    if (f && f.size > 10e6) return 'This file is too large (max 10 MB).';
    return '';
  }
  if (el.required && !v.trim()) return el.dataset.msgRequired || (el.tagName === 'SELECT' ? 'Please choose an option.' : 'This field is required.');
  if (!v.trim()) return '';
  if (el.type === 'number') {
    const n = parseFloat(v);
    if (isNaN(n)) return 'Enter a valid number.';
    if (el.min !== '' && n < +el.min) return +el.min === 0 ? 'Enter a value of 0 or more.' : el.step === '0.01' ? 'Enter an amount greater than 0.' : `Enter at least ${el.min}.`;
    if (el.max !== '' && n > +el.max) return `Enter at most ${el.max}.`;
  }
  const r = RULES[el.dataset.rule];
  if (r && !r.ok(v)) return el.dataset.msg || r.msg;
  return '';
}
function setFieldError(el, msg) {
  const box = el.closest('.field');
  if (!box) return;
  const err = $('.field-error', box);
  box.classList.toggle('invalid', !!msg);
  box.classList.toggle('valid', !msg && !!String(el.value || '').trim());
  if (err) err.textContent = msg || '';
  if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
}
function validateForm(form) {
  let first = null;
  $$('input, select, textarea', form).forEach((el) => {
    const msg = fieldMessage(el);
    setFieldError(el, msg);
    if (msg && !first) first = el;
  });
  if (first) {
    first.scrollIntoView({ block: 'center', behavior: 'smooth' });
    first.focus({ preventScroll: true });
    toast('Please fix the highlighted fields.', 'error');
  }
  return !first;
}
const prepForms = (root = document) => $$('form[data-form]', root).forEach((f) => { f.noValidate = true; });
['input', 'change', 'focusout'].forEach((ev) => document.addEventListener(ev, (e) => {
  const el = e.target;
  if (!el.closest || !el.closest('form[data-form]') || !el.closest('.field')) return;
  if (ev === 'focusout' && !el.dataset.touched && !el.value) return;
  if (ev === 'input') el.dataset.touched = '1';
  if (ev === 'focusout' || el.closest('.field').classList.contains('invalid') || el.dataset.touched) setFieldError(el, fieldMessage(el));
}));

function autocomplete(input, search, onPick, { empty = 'No matches found' } = {}) {
  const list = document.createElement('ul');
  list.className = 'ac-list hidden';
  list.id = 'ac-' + Math.random().toString(36).slice(2, 8);
  list.setAttribute('role', 'listbox');
  input.parentNode.appendChild(list);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  input.autocomplete = 'off';
  let items = [], idx = -1;
  const close = () => { list.classList.add('hidden'); input.setAttribute('aria-expanded', 'false'); idx = -1; };
  const mark = () => $$('li[role=option]', list).forEach((li, i) => { li.setAttribute('aria-selected', String(i === idx)); if (i === idx) li.scrollIntoView({ block: 'nearest' }); });
  const pick = (i) => { const it = items[i]; if (!it) return; close(); onPick(it, input); };
  const show = () => {
    const q = input.value.trim();
    items = q ? search(q) : [];
    if (!q) return close();
    list.innerHTML = items.length
      ? items.map((it, i) => `<li role="option" data-i="${i}" aria-selected="false"><span>${highlight(it.label, q)}</span><small>${highlight(it.sub || '', q)}</small></li>`).join('')
      : `<li class="none">${esc(empty)}</li>`;
    list.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
    idx = items.length ? 0 : -1;
    mark();
  };
  input.addEventListener('input', show);
  input.addEventListener('focus', () => { if (input.value.trim()) show(); });
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', (e) => {
    if (list.classList.contains('hidden')) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(idx + 1, items.length - 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(idx - 1, 0); mark(); }
    else if (e.key === 'Enter' && idx >= 0) { e.preventDefault(); pick(idx); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  list.addEventListener('mousedown', (e) => { e.preventDefault(); const li = e.target.closest('li[data-i]'); if (li) pick(+li.dataset.i); });
  return { close };
}

document.addEventListener('click', async (e) => {
  const v = e.target.closest('[data-view]');
  if (v) { e.preventDefault(); return viewFile(v.dataset.view); }
  const z = e.target.closest('[data-zoom]');
  if (z) { return showImage(z.dataset.zoom === 'self' ? z.src : z.dataset.zoom, z.dataset.title || 'Preview', z.dataset.name || 'image'); }
  const im = e.target.closest('img[data-file]');
  if (im && im.src && !im.closest('.fb-photos')) return showImage(im.src, 'Photo', 'harmony-photo');
  const b = e.target.closest('[data-act]');
  if (!b || !actions[b.dataset.act]) return;
  if (b.dataset.confirm && !(await confirmModal(b.dataset.confirm, { danger: true, okText: b.dataset.ok || 'Yes, continue' }))) return;
  await actions[b.dataset.act](b.dataset.id, b);
});
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  if (f.dataset.busy || !validateForm(f)) return;
  const btn = $('[type=submit]', f);
  f.dataset.busy = '1';
  if (btn) btn.disabled = true;
  try { if (forms[f.dataset.form]) await forms[f.dataset.form](f); }
  finally { delete f.dataset.busy; if (btn && btn.isConnected) btn.disabled = false; }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.change && changes[t.dataset.change]) await changes[t.dataset.change](t);
  if (t.dataset && t.dataset.preview && t.files && t.files[0] && t.files[0].type.startsWith('image/')) {
    const img = document.getElementById(t.dataset.preview);
    img.src = URL.createObjectURL(t.files[0]);
    img.style.display = 'block';
  }
});
changes.filter = (el) => { state.f[el.dataset.key] = el.value; route(); };
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
