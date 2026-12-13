(function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${p2(m + 1)}-${p2(d)}`;
  const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
  const parse = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  const CAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';

  let pop = null, owner = null;

  function close() {
    if (!pop) return;
    pop.remove(); pop = null;
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('mousedown', onOutside, true);
    window.removeEventListener('resize', close);
    if (owner) owner.btn.focus({ preventScroll: true });
    owner = null;
  }
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.hc-dd')) { e.stopPropagation(); close(); } };
  const onOutside = (e) => { if (pop && !(e.target.closest && e.target.closest('.hc-dd')) && !pop.contains(e.target) && !(owner && owner.btn.contains(e.target))) close(); };

  function place() {
    if (!owner || !pop) return;
    const r = owner.input.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const edge = 8;
    // Constrain the popup before measuring so narrow screens never force it off-canvas.
    pop.style.width = Math.min(316, Math.max(0, vw - edge * 2)) + 'px';
    pop.style.maxWidth = Math.max(0, vw - edge * 2) + 'px';
    pop.style.maxHeight = Math.max(0, vh - edge * 2) + 'px';
    pop.style.overflowY = 'auto';
    const rect = pop.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    const left = Math.max(edge, Math.min(r.left, vw - w - edge));
    const below = vh - r.bottom - edge - 6;
    const above = r.top - edge - 6;
    let top = r.bottom + 6;
    if (h > below && above > below) top = r.top - h - 6;
    top = Math.max(edge, Math.min(top, vh - h - edge));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function open(input, btn) {
    if (pop) { const same = owner && owner.input === input; close(); if (same) return; }
    owner = { input, btn };
    const min = input.min || '', max = input.max || '';
    const sel = parse(input.value), now = parse(todayIso());
    let view = { y: (sel || now).y, m: (sel || now).m };
    pop = document.createElement('div');
    pop.className = 'dp-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Choose a date');

    function draw() {
      const minY = min ? +min.slice(0, 4) : 1900, maxY = max ? +max.slice(0, 4) : 2100;
      const first = new Date(view.y, view.m, 1).getDay(), days = new Date(view.y, view.m + 1, 0).getDate();
      const prevOk = !min || iso(view.y, view.m, 1) > min, nextOk = !max || iso(view.y, view.m, days) < max;
      let cells = '';
      for (let i = 0; i < first; i++) cells += '<span class="dp-blank"></span>';
      for (let d = 1; d <= days; d++) {
        const v = iso(view.y, view.m, d), off = (min && v < min) || (max && v > max);
        cells += `<button type="button" class="dp-day${v === input.value ? ' sel' : ''}${v === todayIso() ? ' today' : ''}" data-v="${v}"${off ? ' disabled' : ''}>${d}</button>`;
      }
      const tOff = (min && todayIso() < min) || (max && todayIso() > max);
      pop.innerHTML = `<div class="dp-head">
        <button type="button" class="dp-nav" data-nav="-1" aria-label="Previous month"${prevOk ? '' : ' disabled'}>&#8249;</button>
        <select class="dp-month" aria-label="Month">${MONTHS.map((n, i) => `<option value="${i}"${i === view.m ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <input type="number" class="dp-year" aria-label="Year (type or use up/down arrows)" value="${view.y}" min="${minY}" max="${maxY}" step="1" inputmode="numeric">
        <button type="button" class="dp-nav" data-nav="1" aria-label="Next month"${nextOk ? '' : ' disabled'}>&#8250;</button></div>
        <div class="dp-grid">${DOW.map((d) => `<span class="dp-dow">${d}</span>`).join('')}${cells}</div>
        <div class="dp-foot"><button type="button" class="dp-link" data-today${tOff ? ' disabled' : ''}>Today</button>${input.required ? '' : '<button type="button" class="dp-link" data-clear>Clear</button>'}</div>`;
    }
    const setVal = (v) => {
      input.value = v;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      close();
    };
    pop.addEventListener('click', (e) => {
      const day = e.target.closest('.dp-day'), nav = e.target.closest('[data-nav]');
      if (day && !day.disabled) return setVal(day.dataset.v);
      if (nav && !nav.disabled) { const n = view.m + +nav.dataset.nav; view = { y: view.y + Math.floor(n / 12), m: ((n % 12) + 12) % 12 }; draw(); }
      else if (e.target.closest('[data-today]') && !e.target.closest('[data-today]').disabled) setVal(todayIso());
      else if (e.target.closest('[data-clear]')) setVal('');
    });
    pop.addEventListener('change', (e) => {
      if (e.target.classList.contains('dp-month')) view.m = +e.target.value;
      const isYear = e.target.classList.contains('dp-year');
      if (isYear) {
        const lo = min ? +min.slice(0, 4) : 1000, hi = max ? +max.slice(0, 4) : 9999;
        const y = parseInt(e.target.value, 10);
        if (Number.isFinite(y)) view.y = Math.min(Math.max(y, lo), hi);
      }
      draw();
      if (isYear) { const yi = pop.querySelector('.dp-year'); yi.focus({ preventScroll: true }); yi.select(); }
    });
    draw();
    document.body.appendChild(pop);
    place();
    const target = $('.dp-day.sel', pop) || $('.dp-day.today:not([disabled])', pop) || $('.dp-day:not([disabled])', pop);
    if (target) target.focus({ preventScroll: true });
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onOutside, true);
    window.addEventListener('resize', close);
  }

  function enhance(root = document) {
    root.querySelectorAll('input[type=date]:not([data-dp])').forEach((input) => {
      input.dataset.dp = '1';
      const wrap = document.createElement('span');
      wrap.className = 'dp-wrap';
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'dp-btn'; btn.setAttribute('aria-label', 'Open calendar'); btn.innerHTML = CAL_ICON;
      btn.addEventListener('click', () => { if (!input.disabled && !input.readOnly) open(input, btn); });
      wrap.appendChild(btn);
    });
  }
  window.enhanceDates = enhance;

  let queued = false;
  new MutationObserver(() => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; enhance(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => enhance());
})();
